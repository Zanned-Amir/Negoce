import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { User } from 'src/modules/users/entities/user.entity';
import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  OneToOne,
  Index,
} from 'typeorm';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_STATUS,
  type PaymentStatus,
  type PaymentProvider,
} from '../types/payments.types';
import { Invoice } from './invoice.entity';

@Entity({ name: 'payment_transactions' })
export class PaymentTransaction extends NumericSoftDeleteEntity {
  @Column({ type: 'bigint' })
  user_id: number;

  // ─── Provider ─────────────────────────────────────────────────────────────

  @Column({ type: 'enum', enum: PAYMENT_PROVIDERS })
  payment_provider: PaymentProvider;

  @Column({ type: 'varchar', unique: true })
  payment_id: string;

  //
  @Column({ type: 'varchar', nullable: true, unique: true })
  payment_stripe_intent_id: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({
    type: 'enum',
    enum: PAYMENT_STATUS,
    default: PAYMENT_STATUS.pending,
  })
  status: PaymentStatus;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any> | null;

  @ManyToOne(() => User, (user) => user.transactions)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @OneToOne(() => Invoice, (invoice) => invoice.transaction, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  invoice: Invoice | null;
}
