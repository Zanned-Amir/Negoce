import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';

@Entity({ name: 'app-config' })
export class AppConfig extends NumericTimestampedEntity {
  @Column({ type: 'varchar', default: 'My Store' })
  app_name: string;

  @Column({ type: 'varchar', nullable: true })
  tva_number: string;

  @Column({ type: 'varchar', nullable: true })
  email: string;

  @Column({ type: 'varchar', nullable: true })
  phone_number: string;

  @Column({ type: 'varchar', nullable: true })
  adresse: string;

  @Column({ type: 'boolean', default: false })
  is_under_maintenance: boolean;
}
