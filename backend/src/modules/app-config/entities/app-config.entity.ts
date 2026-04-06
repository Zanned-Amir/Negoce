import { NumericTimestampedEntity } from 'src/database/base.entity';
import { CURRENCY } from 'src/modules/payments/types/payments.types';
import { Column, Entity } from 'typeorm';

@Entity({ name: 'app-config' })
export class AppConfig extends NumericTimestampedEntity {
  @Column({ type: 'varchar', default: 'My Store' })
  app_name: string;

  @Column({ type: 'enum', enum: CURRENCY, default: CURRENCY.tnd })
  currency: string;

  @Column({ type: 'boolean', default: false })
  is_under_maintenance: boolean;
}
