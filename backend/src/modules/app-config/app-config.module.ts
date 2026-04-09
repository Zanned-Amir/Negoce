import { Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from './app-config.service';
import { AppConfigController } from './app-config.controller';
import { AppConfig } from './entities/app-config.entity';
import { FilesModule } from '../files/files.module';
import { FileReference } from '../files/entities/file.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AppConfig, FileReference]),
    RedisModule,
    FilesModule,
  ],
  providers: [AppConfigService],
  controllers: [AppConfigController],
  exports: [AppConfigService],
})
export class AppConfigModule {}
