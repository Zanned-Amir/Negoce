import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { User } from 'src/modules/users/entities/user.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  Transaction,
} from 'typeorm';
import { PaymentTransaction } from './transaction.entity';

@Entity({
  name: 'invoices',
})
export class Invoice extends NumericSoftDeleteEntity {
  @Column({ type: 'bigint' })
  user_id: number;

  @Column({ type: 'bigint', unique: true })
  transaction_id: number;

  @Column({ type: 'jsonb', nullable: true })
  items: Record<string, any>[] | null;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  total_amount: number;

  @Column({ type: 'varchar' })
  currency: string;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Column({ type: 'timestamp', nullable: true })
  due_date: Date | null;

  @Column({ type: 'varchar', nullable: true })
  status: string | null;

  @ManyToOne(() => User, (user) => user.invoices)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @OneToOne(() => PaymentTransaction, (transaction) => transaction.invoice, {
    nullable: true,
  })
  @JoinColumn({ name: 'transaction_id' })
  transaction: PaymentTransaction;
}
