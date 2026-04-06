import {
  Injectable,
  Optional,
  Inject,
  Logger,
  RawBodyRequest,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import Stripe from 'stripe';
import { STRIPE_CLIENT } from './constant/payments.constant';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PaymentTransaction } from './entities/transaction.entity';
import { DataSource, Repository } from 'typeorm';
import { PAYMENT_STATUS, PaymentStatus } from './types/payments.types';

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);

  constructor(
    @Optional() @Inject(STRIPE_CLIENT) private readonly stripe: Stripe | null,
    @InjectRepository(PaymentTransaction)
    private transactionRepository: Repository<PaymentTransaction>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {
    if (!this.stripe) {
      this.logger.warn('Stripe is disabled. STRIPE_ENABLED=false');
    }
  }

  // ─── Webhook ────────────────────────────────────────────────────────────────

  async processWebhook(req: RawBodyRequest<Request>, sig: string) {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe is not configured');
    }

    if (!req.rawBody) {
      throw new InternalServerErrorException(
        'Missing raw body — ensure rawBody middleware is enabled in main.ts',
      );
    }

    const event = this.stripe.webhooks.constructEvent(
      req.rawBody,
      sig,
      this.configService.getOrThrow<string>('STRIPE_WEBHOOK_SECRET'),
    );

    this.logger.debug(`Received Stripe webhook event: ${event.type}`);

    switch (event.type) {
      // ─── Checkout Session Lifecycle ──────────────────────────────────────

      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.markTransactionStatus(
          session.id,
          session.payment_intent as string,
          PAYMENT_STATUS.completed,
        );
        // TODO: create Invoice, grant access, send receipt
        break;
      }

      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.markTransactionStatus(
          session.id,
          session.payment_intent as string,
          PAYMENT_STATUS.failed,
        );
        // TODO: notify user
        break;
      }

      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session;
        await this.markTransactionStatus(
          session.id,
          null,
          PAYMENT_STATUS.expired,
        );
        break;
      }

      // ─── Refund Events ───────────────────────────────────────────────────

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        await this.markTransactionStatusByPaymentIntent(
          charge.payment_intent as string,
          PAYMENT_STATUS.refunded,
        );
        // TODO: update Invoice status to refunded, notify user
        break;
      }

      case 'refund.failed': {
        const refund = event.data.object as Stripe.Refund;
        this.logger.error(
          `Refund failed: ${refund.id} — reason: ${refund.failure_reason}`,
        );
        // Refund didn't go through — revert transaction back to completed
        await this.markTransactionStatusByPaymentIntent(
          refund.payment_intent as string,
          PAYMENT_STATUS.completed,
        );
        // TODO: alert your team to reprocess manually
        break;
      }

      // ─── Ignored (covered by session events above) ───────────────────────

      case 'charge.succeeded':
      case 'charge.failed':
      case 'charge.expired':
      case 'charge.captured':
      case 'refund.created':
      case 'refund.updated':
        this.logger.verbose(`Intentionally ignored event: ${event.type}`);
        break;

      // ─── Disputes (log only) ─────────────────────────────────────────────

      case 'charge.dispute.created': {
        const dispute = event.data.object as Stripe.Dispute;
        this.logger.warn(
          `Dispute created: ${dispute.id} — charge: ${dispute.charge}`,
        );
        // TODO: gather evidence and respond before due date
        break;
      }

      case 'charge.dispute.closed': {
        const dispute = event.data.object as Stripe.Dispute;
        this.logger.log(
          `Dispute closed: ${dispute.id} — status: ${dispute.status}`,
        );
        break;
      }

      default:
        this.logger.verbose(`Unhandled Stripe event type: ${event.type}`);
        break;
    }
  }

  // ─── Status Update Methods ───────────────────────────────────────────────────

  /**
   * Looks up transaction by session ID (payment_id column).
   * Also stores payment_stripe_intent_id on first completion for future refund lookups.
   */
  private async markTransactionStatus(
    session_id: string,
    payment_stripe_intent_id: string | null,
    status: PaymentStatus,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const tx = await queryRunner.manager
        .createQueryBuilder(PaymentTransaction, 'tx')
        .setLock('pessimistic_write')
        .where('tx.payment_id = :session_id', { session_id })
        .getOne();

      if (!tx) {
        this.logger.warn(`Transaction not found for session: ${session_id}`);
        await queryRunner.rollbackTransaction();
        return;
      }

      // Idempotency guard — skip if already in target status
      if (tx.status === status) {
        this.logger.verbose(
          `Transaction ${session_id} already has status "${status}", skipping.`,
        );
        await queryRunner.rollbackTransaction();
        return;
      }

      tx.status = status;

      // Store payment_stripe_intent_id so charge/refund events can find this row later
      if (payment_stripe_intent_id && !tx.payment_stripe_intent_id) {
        tx.payment_stripe_intent_id = payment_stripe_intent_id;
      }

      await queryRunner.manager.save(PaymentTransaction, tx);
      await queryRunner.commitTransaction();

      this.logger.log(
        `Transaction ${session_id} status updated to "${status}"`,
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to update transaction status for session ${session_id}`,
        error,
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Looks up transaction by payment_stripe_intent_id.
   * Used by charge.refunded and refund.failed events.
   */
  private async markTransactionStatusByPaymentIntent(
    payment_stripe_intent_id: string,
    status: PaymentStatus,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const tx = await queryRunner.manager
        .createQueryBuilder(PaymentTransaction, 'tx')
        .setLock('pessimistic_write')
        .where('tx.payment_stripe_intent_id = :payment_stripe_intent_id', {
          payment_stripe_intent_id,
        })
        .getOne();

      if (!tx) {
        this.logger.warn(
          `Transaction not found for payment_intent: ${payment_stripe_intent_id}`,
        );
        await queryRunner.rollbackTransaction();
        return;
      }

      if (tx.status === status) {
        this.logger.verbose(
          `Transaction ${payment_stripe_intent_id} already has status "${status}", skipping.`,
        );
        await queryRunner.rollbackTransaction();
        return;
      }

      tx.status = status;
      await queryRunner.manager.save(PaymentTransaction, tx);
      await queryRunner.commitTransaction();

      this.logger.log(
        `Transaction (intent: ${payment_stripe_intent_id}) status updated to "${status}"`,
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to update transaction status for intent ${payment_stripe_intent_id}`,
        error,
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ─── Checkout Session CRUD ───────────────────────────────────────────────────

  async createCheckoutSession(
    params: Stripe.Checkout.SessionCreateParams,
  ): Promise<Stripe.Checkout.Session> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe is not configured');
    }
    try {
      return await this.stripe.checkout.sessions.create(params);
    } catch (error) {
      this.logger.error('Error creating Stripe Checkout Session', error);
      throw error;
    }
  }

  async getCheckoutSession(
    session_id: string,
  ): Promise<Stripe.Checkout.Session> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe is not configured');
    }
    try {
      return await this.stripe.checkout.sessions.retrieve(session_id);
    } catch (error) {
      this.logger.error(
        `Error retrieving Stripe Checkout Session: ${session_id}`,
        error,
      );
      throw error;
    }
  }

  async expireCheckoutSession(
    session_id: string,
  ): Promise<Stripe.Checkout.Session> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe is not configured');
    }
    try {
      return await this.stripe.checkout.sessions.expire(session_id);
    } catch (error) {
      this.logger.error(
        `Error expiring Stripe Checkout Session: ${session_id}`,
        error,
      );
      throw error;
    }
  }

  // ─── Refund ──────────────────────────────────────────────────────────────────

  async refundPayment(
    params: Stripe.RefundCreateParams,
  ): Promise<Stripe.Refund> {
    if (!this.stripe) {
      throw new InternalServerErrorException('Stripe is not configured');
    }
    try {
      return await this.stripe.refunds.create(params);
    } catch (error) {
      this.logger.error('Error creating Stripe refund', error);
      throw error;
    }
  }

  get isEnabled(): boolean {
    return this.stripe !== null;
  }
}
