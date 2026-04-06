import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PaymentTransaction } from './entities/transaction.entity';
import { Invoice } from './entities/invoice.entity';
import { paginate, PaginateQuery } from 'nestjs-paginate';
import {
  invoicePaginationConfig,
  transactionPaginationConfig,
} from './pagination/payments.pagination';
import { FlouciService } from './flouci.service';
import { StripeService } from './stripe.service';
import {
  flouciResponse,
  PAYMENT_PROVIDERS,
  PaymentResult,
} from './types/payments.types';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { CreatePaymentDto } from './dto/create-transaction.dto';
import { toStripeAmount, toFlouciAmount } from 'src/common/utils/payment.utils';

@Injectable()
export class PaymentsService {
  providersInfo: Record<string, any>;

  constructor(
    @InjectRepository(PaymentTransaction)
    private transactionRepository: Repository<PaymentTransaction>,
    @InjectRepository(Invoice)
    private invoiceRepository: Repository<Invoice>,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    private readonly stripeService: StripeService,
    private readonly flouciService: FlouciService,
  ) {
    this.providersInfo = {
      [PAYMENT_PROVIDERS.stripe]: {
        enabled: this.configService.getOrThrow<boolean>('STRIPE_ENABLED'),
      },
      [PAYMENT_PROVIDERS.flouci]: {
        enabled: this.configService.getOrThrow<boolean>('FLOUCI_ENABLED'),
      },
    };
  }

  // ─── Transactions ────────────────────────────────────────────────────────────

  async getTransactions(query: PaginateQuery) {
    return paginate(
      query,
      this.transactionRepository,
      transactionPaginationConfig,
    );
  }

  async getTransactionById(id: number) {
    const transaction = await this.transactionRepository.findOne({
      where: { id },
      relations: ['user', 'invoice'],
    });
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    return transaction;
  }

  // ─── Invoices ────────────────────────────────────────────────────────────────

  async getInvoices(query: PaginateQuery) {
    return paginate(query, this.invoiceRepository, invoicePaginationConfig);
  }

  async getInvoiceById(id: number) {
    const invoice = await this.invoiceRepository.findOne({
      where: { id },
      relations: ['user', 'transaction'],
    });
    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }
    return invoice;
  }

  // ─── Create Payment ──────────────────────────────────────────────────────────

  async createPaymentTransaction(
    dto: CreatePaymentDto,
    user_id: number,
  ): Promise<PaymentResult> {
    const { provider } = dto;

    const success_url = this.configService.getOrThrow<string>(
      'PAYMENT_SUCCESS_URL',
    );
    const cancel_url =
      this.configService.getOrThrow<string>('PAYMENT_FAIL_URL');
    const expires_in_s = 30 * 60;

    // Derive total amount from line_items
    const total_human = dto.line_items.reduce(
      (sum, item) => sum + item.unit_amount * item.quantity,
      0,
    );

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let payment_id: string;
      let payment_url: string;

      if (
        provider === PAYMENT_PROVIDERS.stripe &&
        this.providersInfo[PAYMENT_PROVIDERS.stripe].enabled
      ) {
        const session = await this.stripeService.createCheckoutSession({
          payment_method_types: ['card'],
          mode: 'payment',
          line_items: dto.line_items.map((item) => ({
            price_data: {
              currency: dto.currency,
              product_data: {
                name: item.name,
                ...(item.description && { description: item.description }),
              },
              unit_amount: toStripeAmount(item.unit_amount, dto.currency),
            },
            quantity: item.quantity,
          })),
          success_url,
          cancel_url,
          expires_at: Math.floor(Date.now() / 1000) + expires_in_s,
          metadata: {
            ...(dto.metadata ?? {}),
            user_id: String(user_id),
          },
          client_reference_id: `user_${user_id}_payment_${Date.now()}`,
        });

        payment_id = session.id;
        payment_url = session.url!;

        await queryRunner.manager.save(PaymentTransaction, {
          user_id: user_id,
          payment_provider: provider,
          payment_id,
          amount: total_human,
          currency: dto.currency,
          metadata: dto.metadata,
        });
      } else if (
        provider === PAYMENT_PROVIDERS.flouci &&
        this.providersInfo[PAYMENT_PROVIDERS.flouci].enabled
      ) {
        // Flouci only accepts a single flat amount — pass the derived total
        const flouciTx = (await this.flouciService.createPayment({
          amount: toFlouciAmount(total_human),
          success_link: success_url,
          fail_link: cancel_url,
          session_timeout_secs: expires_in_s,
          accept_card: true,
          developer_tracking_id: `user_${user_id}_payment_${Date.now()}`,
        })) as flouciResponse;

        payment_id = flouciTx.result.payment_id;
        payment_url = flouciTx.result.link;

        await queryRunner.manager.save(PaymentTransaction, {
          user_id: user_id,
          payment_provider: provider,
          payment_id,
          amount: total_human,
          currency: dto.currency,
          metadata: dto.metadata,
        });
      } else {
        throw new NotFoundException(
          `Payment provider "${provider}" not supported or disabled`,
        );
      }

      await queryRunner.commitTransaction();
      return {
        payment_id,
        payment_url,
        provider,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
