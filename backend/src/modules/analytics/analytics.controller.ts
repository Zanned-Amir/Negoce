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
  async getInvoicesKpis() {
    return await this.analyticsService.getInvoiceKpis();
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('invoices/trend')
  async getInvoicesTrend(
    @Query('period') period: AnalyticsPeriod = 'monthly',
    @Query('status') status: StatusFilter = 'all',
  ) {
    return await this.analyticsService.getInvoiceTrend(period, status);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('invoices/summary')
  async getInvoicesSummary(
    @Query('period') period: AnalyticsPeriod = 'monthly',
    @Query('status') status: StatusFilter = 'all',
  ) {
    return await this.analyticsService.getInvoiceSummary(period, status);
  }
}
