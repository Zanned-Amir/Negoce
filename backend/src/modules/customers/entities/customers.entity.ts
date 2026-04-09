import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Invoice } from 'src/modules/invoice/entities/invoice.entity';
import { Column, Entity, OneToMany } from 'typeorm';

@Entity('customers')
export class Customer extends NumericTimestampedEntity {
  @Column({ name: 'code', unique: true })
  code: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'magasin', nullable: true })
  magasin: string;

  @Column({ name: 'adresse', nullable: true })
  adresse: string;

  @Column({ name: 'localite', nullable: true })
  localite: string;

  @Column({ name: 'gouvernorat', nullable: true })
  gouvernorat: string;

  @Column({ name: 'matricule_fiscale', nullable: true })
  matricule_fiscale: string;

  @Column({ name: 'rc', nullable: true })
  rc: string;

  @Column({ type: 'varchar', name: 'phone_number', nullable: true })
  phone_number: string | null;

  @OneToMany(() => Invoice, (invoice) => invoice.customer)
  invoices: Invoice[];
}
