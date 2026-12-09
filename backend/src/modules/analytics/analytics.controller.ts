import { Controller, Get, Query } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import type { InvoiceStatusType } from '../invoice/types/invoice.types';

type AnalyticsPeriod = 'daily' | 'monthly' | 'yearly';
type StatusFilter = 'all' | InvoiceStatusType;

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('invoices/kpis')
  async getInvoicesKpis(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status: StatusFilter = 'all',
  ) {
    return await this.analyticsService.getInvoiceKpis(from, to, status);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('invoices/trend')
  async getInvoicesTrend(
    @Query('period') period: AnalyticsPeriod = 'monthly',
    @Query('status') status: StatusFilter = 'all',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return await this.analyticsService.getInvoiceTrend(period, status, from, to);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('invoices/summary')
  async getInvoicesSummary(
    @Query('period') period: AnalyticsPeriod = 'monthly',
    @Query('status') status: StatusFilter = 'all',
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return await this.analyticsService.getInvoiceSummary(period, status, from, to);
  }
}
