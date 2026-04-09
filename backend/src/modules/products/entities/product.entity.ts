import { NumericBaseEntity } from 'src/database/base.entity';
import { InvoiceItem } from 'src/modules/invoice/entities/invoice-item.entity';
import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';

@Entity('products')
export class Product extends NumericBaseEntity {
  @Column({ name: 'code', unique: true })
  code: string;

  @Column({ name: 'code_erp', nullable: true })
  code_erp: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'brand', nullable: true })
  brand: string;

  @Column({ name: 'gamme', nullable: true })
  gamme: string;

  @Column({ name: 'famille', nullable: true })
  famille: string;

  @Column({ name: 'sous_famille', nullable: true })
  sous_famille: string;

  @Column({
    name: 'pu_ht',
    type: 'decimal',
    precision: 10,
    scale: 3,
    default: 0,
  })
  pu_ht: number;

  @Column({
    name: 'pu_ttc',
    type: 'decimal',
    precision: 10,
    scale: 3,
    default: 0,
  })
  pu_ttc: number;

  @Column({ name: 'tva_rate', type: 'int', default: 19 })
  tva_rate: number;

  @OneToMany(() => InvoiceItem, (item) => item.product)
  invoice_items: InvoiceItem[];
}
