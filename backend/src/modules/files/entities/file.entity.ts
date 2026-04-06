import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, OneToOne } from 'typeorm';

@Entity('files')
export class FileReference extends NumericTimestampedEntity {
  @Column({ type: 'varchar' })
  file_name: string;

  @Column({ type: 'varchar', default: 'unknown' })
  entity_type: string; // e.g., 'user', 'invoice', etc.

  @Column({ type: 'varchar', nullable: true })
  entity_id: string;

  @Column({ type: 'varchar' })
  original_name: string;

  @Column({ type: 'varchar' })
  path: string;

  @Column({ type: 'varchar' })
  content_type: string;

  @Column({ type: 'bigint' })
  size_bytes: number;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;
}
