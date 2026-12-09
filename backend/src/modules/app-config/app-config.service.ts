import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { Redis } from 'ioredis';
import {
  REDIS_CLIENT,
  REDIS_SUBSCRIBER,
} from 'src/modules/redis/constant/redis.constant';
import { AppConfig } from './entities/app-config.entity';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { FilesService } from '../files/files.service';
import { getFileOptions } from 'src/common/utils/file.utils';
import { ENTITES_TYPES } from '../files/types/files.types';
import { FileReference } from '../files/entities/file.entity';
import {
  DEFAULT_INVOICE_NUMBERING,
  type InvoiceNumberingConfig,
} from '../invoice/utils/invoice-number.util';

const CONFIG_RELOAD_CHANNEL = 'config:reload';

@Injectable()
export class AppConfigService implements OnModuleInit {
  private config: AppConfig;
  private readonly logger = new Logger(AppConfigService.name);

  constructor(
    @InjectRepository(AppConfig)
    private readonly configRepository: Repository<AppConfig>,
    @Inject(REDIS_CLIENT) private readonly publisher: Redis,
    @Inject(REDIS_SUBSCRIBER) private readonly subscriber: Redis,
    @InjectRepository(FileReference)
    private readonly fileRefRepository: Repository<FileReference>,
    private readonly filesService: FilesService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Load once at app start ───────────────────────────────────

  async onModuleInit() {
    await this.ensureSchema();
    await this.loadConfig();
    await this.subscribeToReload();
  }

  // ─── Add new columns when synchronize is off (production) ─────

  private async ensureSchema() {
    try {
      await this.dataSource.query(`
        ALTER TABLE "app-config"
          ADD COLUMN IF NOT EXISTS "invoice_number_format" varchar NOT NULL DEFAULT 'FA {YYYY}/{SEQ}',
          ADD COLUMN IF NOT EXISTS "invoice_seq_padding" integer NOT NULL DEFAULT 3,
          ADD COLUMN IF NOT EXISTS "invoice_seq_reset_yearly" boolean NOT NULL DEFAULT true,
          ADD COLUMN IF NOT EXISTS "invoice_seq_start" integer NOT NULL DEFAULT 1
      `);
    } catch (error) {
      this.logger.warn(`app-config schema check skipped: ${error.message}`);
    }
  }

  // ─── Invoice numbering settings (zero DB hit) ─────────────────

  getInvoiceNumberingConfig(): InvoiceNumberingConfig {
    const c = this.config;
    if (!c) return DEFAULT_INVOICE_NUMBERING;
    return {
      format: c.invoice_number_format || DEFAULT_INVOICE_NUMBERING.format,
      padding: c.invoice_seq_padding || DEFAULT_INVOICE_NUMBERING.padding,
      resetYearly: c.invoice_seq_reset_yearly ?? true,
      start: c.invoice_seq_start || DEFAULT_INVOICE_NUMBERING.start,
    };
  }

  // ─── Load from DB into memory ─────────────────────────────────

  private async loadConfig() {
    let config = await this.configRepository.findOneBy({ id: 1 });
    if (!config) {
      config = await this.configRepository.save(
        this.configRepository.create({ id: 1 }),
      );
    }
    this.config = config;
    this.logger.log('Store config loaded into memory');
  }

  // ─── Listen for reload signals from other instances ──────────

  private async subscribeToReload() {
    await this.subscriber.subscribe(CONFIG_RELOAD_CHANNEL);
    this.subscriber.on('message', async (channel: string) => {
      if (channel === CONFIG_RELOAD_CHANNEL) {
        this.logger.log('Reload signal received — reloading config...');
        await this.loadConfig();
      }
    });
  }

  // ─── Zero DB hit getter ───────────────────────────────────────

  async getConfig() {
    const logo = await this.fileRefRepository.findOne({
      where: {
        entity_type: ENTITES_TYPES.APP_CONFIG,
        entity_id: this.config.id.toString(),
      },
    });

    const logoUrl = logo
      ? await this.filesService.getFileUrlById(logo.id)
      : null;

    return {
      ...this.config,
      logo_url: logoUrl?.url ?? null,
    };
  }

  async getPublicConfig() {
    const {
      app_name,
      is_under_maintenance,
      tva_number,
      email,
      phone_number,
      adresse,
      app_description,
    } = this.config;

    const logo = await this.fileRefRepository.findOne({
      where: {
        entity_type: ENTITES_TYPES.APP_CONFIG,
        entity_id: this.config.id.toString(),
      },
    });

    const logoUrl = logo
      ? await this.filesService.getFileUrlById(logo.id)
      : null;

    return {
      app_name,
      app_description,
      tva_number,
      email,
      phone_number,
      adresse,
      logo_url: logoUrl?.url ?? null,
      is_under_maintenance,
    };
  }

  // ─── Update + broadcast to all instances ─────────────────────

  async updateConfig(dto: UpdateAppConfigDto): Promise<AppConfig> {
    await this.configRepository.update(1, dto);
    await this.loadConfig();
    await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');
    return this.config;
  }

  // ───  set company logo file  ────────────────────────────────────

  async setCompLogo(file: Express.Multer.File) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const config = await manager.findOne(AppConfig, { where: { id: 1 } });
      if (!config) {
        throw new NotFoundException('AppConfig not found');
      }

      // check if there's an existing logo and delete it

      const existingLogo = await this.fileRefRepository.findOne({
        where: {
          entity_type: ENTITES_TYPES.APP_CONFIG,
          entity_id: config.id.toString(),
        },
      });

      if (existingLogo) {
        await this.filesService.deleteFile(existingLogo.id, queryRunner);
        await manager.delete(FileReference, existingLogo.id);
      }

      const fileOptions = getFileOptions(
        file,
        `admin/company-logo`,
        ENTITES_TYPES.APP_CONFIG,
        config.id.toString(),
      );
      const uploadedFile = await this.filesService.createFile(
        fileOptions,
        queryRunner,
      );

      await queryRunner.commitTransaction();
      await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');
      await this.loadConfig();

      return await this.filesService.getFileUrlById(uploadedFile.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Failed to set company logo', error.stack);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteCompLogo() {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const config = await manager.findOne(AppConfig, { where: { id: 1 } });
      if (!config) {
        throw new NotFoundException('AppConfig not found');
      }

      const existingLogo = await this.fileRefRepository.findOne({
        where: {
          entity_type: ENTITES_TYPES.APP_CONFIG,
          entity_id: config.id.toString(),
        },
      });

      if (!existingLogo) {
        throw new NotFoundException('Company logo not found');
      }

      await this.filesService.deleteFile(existingLogo.id, queryRunner);
      await manager.delete(FileReference, existingLogo.id);

      await queryRunner.commitTransaction();
      await this.publisher.publish(CONFIG_RELOAD_CHANNEL, '1');
      await this.loadConfig();

      return { success: true };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Failed to delete company logo', error.stack);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
