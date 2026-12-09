import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  INVOICE_STATUS,
  INVOICE_STATUS_DB,
  type InvoiceStatusDbType,
} from '../types/invoice.types';
import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { InvoiceItem } from './invoice-item.entity';
import { Customer } from 'src/modules/customers/entities/customers.entity';

@Entity('invoices')
export class Invoice extends NumericSoftDeleteEntity {
  @Column({ name: 'bl_number', unique: true })
  bl_number: string;

  /** Formatted invoice number, e.g. "FA 2026/001" (format set in app config) */
  @Column({ name: 'invoice_number', type: 'varchar', nullable: true })
  invoice_number: string | null;

  @Column({ name: 'invoice_seq', type: 'int', nullable: true })
  invoice_seq: number | null;

  @Column({ name: 'invoice_year', type: 'int', nullable: true })
  invoice_year: number | null;

  @Column({
    name: 'total_remise',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 0,
  })
  total_remise: number;

  @Column({ name: 'date', type: 'date' })
  date: Date;

  @Column({ name: 'commercial', nullable: true })
  commercial: string;

  @Column({ name: 'commercial_code', nullable: true })
  commercial_code: string;

  @Column({ name: 'sous_societe', nullable: true })
  sous_societe: string;

  @Column({
    name: 'total_ht',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 0,
  })
  total_ht: number;

  @Column({
    name: 'total_tva',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 0,
  })
  total_tva: number;

  @Column({
    name: 'total_ttc',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 0,
  })
  total_ttc: number;

  @Column({
    name: 'timbre_fiscal',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 1,
  })
  timbre_fiscal: number;

  @Column({
    name: 'net_a_payer',
    type: 'decimal',
    precision: 12,
    scale: 3,
    default: 0,
  })
  net_a_payer: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: INVOICE_STATUS_DB,
    default: INVOICE_STATUS.ACTIVE,
  })
  status: InvoiceStatusDbType;

  @Column({ name: 'date_echeance', type: 'date', nullable: true })
  date_echeance: Date | null;

  @Column({ name: 'customer_id', type: 'bigint', nullable: true })
  customer_id: number;

  @Column({ name: 'commercial_gsm', nullable: true })
  commercial_gsm: string;

  @Column({ name: 'v_matricule', nullable: true })
  v_matricule: string;

  @ManyToOne(() => Customer, (customer) => customer.invoices, {
    eager: false,
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'customer_id' })
  customer?: Customer | null;

  @OneToMany(() => InvoiceItem, (item) => item.invoice, {
    cascade: true,
    eager: true,
  })
  items: InvoiceItem[];
}
