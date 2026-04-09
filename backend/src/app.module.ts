import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './modules/users/users.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { validationSchema } from './config/env.config';
import oauthConfig from './config/oauth.config';
import { I18nModule, QueryResolver, AcceptLanguageResolver } from 'nestjs-i18n';
import { join } from 'path';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailModule } from './modules/email/email.module';
import { AuthModule } from './modules/auth/auth.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { RedisModule } from './modules/redis/redis.module';
import * as path from 'path';
// Entities
import { User } from './modules/users/entities/user.entity';
import { Role } from './modules/users/entities/role.entity';
import { UserSettings } from './modules/users/entities/user-settings.entity';
import { Session } from './modules/sessions/entities/session.entity';
import { ActivityLog } from './modules/auth/entites/activity-log.entity';
import { Token } from './modules/auth/entites/token.entity';
import { RefreshToken } from './modules/auth/entites/refresh-token.entity';
import { OtpToken } from './modules/auth/entites/otp-token.entity';
import { M2FA } from './modules/auth/entites/m2fa.entity';
import { APP_GUARD } from '@nestjs/core';
import { GlobalGuard } from './common/guards/global.guard';
import { CommonModule } from './common/common.module';
import { BullModule } from '@nestjs/bullmq';
import { OauthModule } from './modules/oauth/oauth.module';
import { OAuthAccount } from './modules/oauth/entities/oauth_account.entity';
import { FilesModule } from './modules/files/files.module';
import { FilesModuleOptions } from './modules/files/types/files.types';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { FileReference } from './modules/files/entities/file.entity';
import { AppConfigModule } from './modules/app-config/app-config.module';
import { AppConfig } from './modules/app-config/entities/app-config.entity';
import { InvoiceModule } from './modules/invoice/invoice.module';
import { CustomersModule } from './modules/customers/customers.module';
import { ProductsModule } from './modules/products/products.module';
import { Invoice } from './modules/invoice/entities/invoice.entity';
import { Customer } from './modules/customers/entities/customers.entity';
import { Product } from './modules/products/entities/product.entity';
import { InvoiceItem } from './modules/invoice/entities/invoice-item.entity';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
      load: [oauthConfig],
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(process.cwd(), 'src/i18n/'),
        watch: true,
      },

      viewEngine: 'hbs',
      typesOutputPath: join(
        __dirname,
        '../src/i18n/generated/i18n.generated.ts',
      ),
      resolvers: [new QueryResolver(['lang']), new AcceptLanguageResolver()],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        return {
          type: 'postgres',
          host: configService.getOrThrow<string>('DATABASE_HOST'),
          port: configService.getOrThrow<number>('DATABASE_PORT'),
          username: configService.getOrThrow<string>('DATABASE_USER'),
          password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
          database: configService.getOrThrow<string>('DATABASE_NAME'),
          entities: [
            User,
            Role,
            UserSettings,
            Session,
            ActivityLog,
            Token,
            RefreshToken,
            OtpToken,
            M2FA,
            OAuthAccount,
            FileReference,
            AppConfig,
            Invoice,
            InvoiceItem,
            Customer,
            Product,
          ],
          synchronize:
            configService.getOrThrow<string>('NODE_ENV') !== 'production',
          ssl:
            configService.getOrThrow<string>('NODE_ENV') === 'production'
              ? { rejectUnauthorized: false }
              : false,
          cache: {
            type: 'ioredis',
            options: {
              host: configService.getOrThrow<string>('REDIS_HOST'),
              port: configService.getOrThrow<number>('REDIS_PORT'),
              password: configService.getOrThrow<string>('REDIS_PASSWORD'),
            },
          },
        };
      },
    }),
    FilesModule.registerAsync({
      useFactory: (configService: ConfigService): FilesModuleOptions => ({
        provider: configService.getOrThrow<'s3' | 'minio' | 'rustfs'>(
          'S3_PROVIDER',
        ),
      }),
      inject: [ConfigService],
    }),
    BullModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        return {
          connection: {
            host: configService.getOrThrow<string>('BULLMQ_REDIS_HOST'),
            port: configService.getOrThrow<number>('BULLMQ_REDIS_PORT'),
            password: configService.getOrThrow<string>('BULLMQ_REDIS_PASSWORD'),
            db: configService.getOrThrow<number>('BULLMQ_REDIS_DB'),
          },
        };
      },
      inject: [ConfigService],
    }),
    UsersModule,
    EmailModule,
    AuthModule,
    SessionsModule,
    RedisModule,
    OauthModule,
    CommonModule,
    FilesModule,
    AppConfigModule,
    InvoiceModule,
    CustomersModule,
    ProductsModule,
    AnalyticsModule,
    ScheduleModule.forRoot({}),
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: GlobalGuard,
    },

    AppService,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
