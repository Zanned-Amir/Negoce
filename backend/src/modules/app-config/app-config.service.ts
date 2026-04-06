import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Redis } from 'ioredis';
import {
  REDIS_CLIENT,
  REDIS_SUBSCRIBER,
} from 'src/modules/redis/constant/redis.constant';
import { AppConfig } from './entities/app-config.entity';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';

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
  ) {}

  // ─── Load once at app start ───────────────────────────────────

  async onModuleInit() {
    await this.loadConfig();
    await this.subscribeToReload();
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

  getConfig(): AppConfig {
    return this.config;
  }

  getPublicConfig() {
    const { app_name, currency, is_under_maintenance } = this.config;

    return {
      app_name,
      currency,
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
}
