import { InjectRepository } from '@nestjs/typeorm';
import { OtpToken } from './entites/otp-token.entity';
import { DataSource, LessThan, Repository } from 'typeorm';
import { Injectable, Logger } from '@nestjs/common';
import { RefreshToken } from './entites/refresh-token.entity';
import { Token } from './entites/token.entity';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class AuthCron {
  private logger = new Logger(AuthCron.name);
  constructor(
    @InjectRepository(OtpToken)
    private readonly OtpTokenRepository: Repository<OtpToken>,
    @InjectRepository(RefreshToken)
    private readonly RefreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(Token)
    private readonly TokenRepository: Repository<Token>,

    private readonly dataSource: DataSource,
  ) {}

  @Cron('0 0 * * *', {
    timeZone: 'Africa/Tunis',
  }) // Runs every day at midnight
  async DailyCleanup() {
    const now = new Date();
    await this.dataSource.transaction(async (manager) => {
      const res1 = await manager.delete(OtpToken, {
        expires_at: LessThan(now),
      });
      const res2 = await manager.delete(RefreshToken, {
        expires_at: LessThan(now),
      });
      const res3 = await manager.delete(Token, {
        expires_at: LessThan(now),
      });

      this.logger.log(
        `Daily cleanup completed: ${res1.affected} OTP tokens, ${res2.affected} refresh tokens, ${res3.affected} access tokens removed.`,
      );
    });
  }
}
