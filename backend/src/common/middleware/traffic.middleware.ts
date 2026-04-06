import { Inject, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import Redis from 'ioredis';
import * as requestIp from 'request-ip';
import { createHash } from 'node:crypto';
import { REDIS_CLIENT } from 'src/modules/redis/constant/redis.constant';

@Injectable()
export class TrafficMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TrafficMiddleware.name);
  private readonly perDayMetricTtlSeconds = 60 * 60 * 24 * 45;

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  use(req: Request, res: Response, next: NextFunction) {
    if (!this.shouldTrack(req)) {
      return next();
    }

    const date = this.formatDate(new Date());
    const visitorId = this.resolveVisitorId(req);
    const visitorHash = this.hash(visitorId);

    res.on('finish', () => {
      void this.trackVisit(date, visitorHash);
    });

    next();
  }

  private async trackVisit(date: string, visitorHash: string) {
    const keys = this.getRedisKeys(date);

    try {
      const firstPipeline = this.redis.pipeline();
      firstPipeline.pfadd(keys.uniqueVisitors, visitorHash);
      firstPipeline.expire(keys.uniqueVisitors, this.perDayMetricTtlSeconds);
      firstPipeline.sadd(keys.seenVisitorsToday, visitorHash);
      firstPipeline.expire(keys.seenVisitorsToday, this.perDayMetricTtlSeconds);

      const firstResult = await firstPipeline.exec();
      const isNewVisitor = Number(firstResult?.[2]?.[1] ?? 0) === 1;

      if (!isNewVisitor) {
        return;
      }

      const secondPipeline = this.redis.pipeline();
      secondPipeline.pfadd(keys.newVisitors, visitorHash);
      secondPipeline.expire(keys.newVisitors, this.perDayMetricTtlSeconds);
      await secondPipeline.exec();
    } catch (error) {
      this.logger.warn(`Failed to track traffic: ${(error as Error).message}`);
    }
  }

  private shouldTrack(req: Request): boolean {
    if (req.method !== 'GET') return false;

    const path = req.originalUrl.split('?')[0].toLowerCase();

    const excludedPrefixes = [
      '/api/docs',
      '/api/scaler',
      '/favicon',
      '/api/analytics',
      '/api/v1/analytics',
    ];

    if (excludedPrefixes.some((prefix) => path.startsWith(prefix))) {
      return false;
    }

    return true;
  }

  private resolveVisitorId(req: Request): string {
    const fingerprint =
      (req.headers['x-device-fingerprint'] as string | undefined) ?? null;
    if (fingerprint) return fingerprint;

    const ip = requestIp.getClientIp(req) || 'unknown-ip';
    const ua = req.headers['user-agent'] || 'unknown-ua';
    return `${ip}:${ua}`;
  }

  private hash(value: string): string {
    return createHash('sha1').update(value).digest('hex');
  }

  private formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private getRedisKeys(date: string) {
    return {
      uniqueVisitors: `traffic:hll:visitors:${date}`,
      newVisitors: `traffic:hll:new-visitors:${date}`,
      seenVisitorsToday: `traffic:set:seen-visitors:${date}`,
    };
  }
}
