import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';

@Entity({ name: 'app-config' })
export class AppConfig extends NumericTimestampedEntity {
  @Column({ type: 'varchar', default: 'My Store' })
  app_name: string;

  @Column({
    type: 'varchar',
    nullable: true,
    default:
      'Welcome to My Store! We offer a wide range of products to meet all your needs. Shop with us for quality, affordability, and excellent customer service.',
  })
  app_description: string;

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
