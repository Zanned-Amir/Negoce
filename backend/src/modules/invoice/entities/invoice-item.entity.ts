import { NumericBaseEntity } from 'src/database/base.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { Invoice } from './invoice.entity';
import { Product } from 'src/modules/products/entities/product.entity';

@Entity('invoice_items')
export class InvoiceItem extends NumericBaseEntity {
  @Column({ name: 'invoice_id', type: 'bigint' })
  invoice_id: number;

  @ManyToOne(() => Invoice, (inv) => inv.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoice_id' })
  invoice: Invoice;

  @Column({ name: 'product_id', type: 'bigint', nullable: true })
  product_id: number;

  @ManyToOne(() => Product, {
    eager: true,
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  // snapshot columns — preserved even if product changes later
  @Column({ name: 'product_code' })
  product_code: string;

  /** EAN / barcode from the BL (shown as "Ref" on the invoice) */
  @Column({ name: 'code_barre', type: 'varchar', nullable: true })
  code_barre: string | null;

  /** units per box (colisage) — boxes = quantity / colisage */
  @Column({
    name: 'colisage',
    type: 'decimal',
    precision: 10,
    scale: 3,
    nullable: true,
  })
  colisage: number | null;

  @Column({ name: 'designation' })
  designation: string;

  @Column({ name: 'quantity', type: 'decimal', precision: 10, scale: 3 })
  quantity: number;

  @Column({ name: 'pu_ht', type: 'decimal', precision: 10, scale: 3 })
  pu_ht: number;

  @Column({ name: 'pu_ttc', type: 'decimal', precision: 10, scale: 3 })
  pu_ttc: number;

  @Column({ name: 'tva_rate', type: 'int', default: 19 })
  tva_rate: number;

  @Column({
    name: 'tva_montant',
    type: 'decimal',
    precision: 10,
    scale: 3,
    default: 0,
  })
  tva_montant: number;

  @Column({
    name: 'remise_pct',
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 0,
  })
  remise_pct: number;

  @Column({
    name: 'remise_montant',
    type: 'decimal',
    precision: 10,
    scale: 3,
    default: 0,
  })
  remise_montant: number;

  @Column({ name: 'total_ht', type: 'decimal', precision: 10, scale: 3 })
  total_ht: number;

  @Column({ name: 'total_ttc', type: 'decimal', precision: 10, scale: 3 })
  total_ttc: number;
}
