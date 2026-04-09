import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Invoice } from '../invoice/entities/invoice.entity';
import { Repository } from 'typeorm';
import {
  INVOICE_STATUS,
  type InvoiceStatusType,
} from '../invoice/types/invoice.types';

type AnalyticsPeriod = 'daily' | 'monthly' | 'yearly';
type StatusFilter = 'all' | InvoiceStatusType;

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Invoice) private invoiceRepository: Repository<Invoice>,
  ) {}

  private normalizePeriod(period: string): AnalyticsPeriod {
    if (period === 'daily' || period === 'monthly' || period === 'yearly') {
      return period;
    }
    return 'monthly';
  }

  private normalizeStatus(status: string): StatusFilter {
    if (status === 'all') return 'all';
    if (Object.values(INVOICE_STATUS).includes(status as InvoiceStatusType)) {
      return status as InvoiceStatusType;
    }
    return 'all';
  }

  private getWindowStart(period: AnalyticsPeriod): Date {
    const now = new Date();
    const copy = new Date(now);

    if (period === 'daily') {
      copy.setDate(copy.getDate() - 30);
      return copy;
    }

    if (period === 'monthly') {
      copy.setMonth(copy.getMonth() - 24);
      return copy;
    }

    copy.setFullYear(copy.getFullYear() - 10);
    return copy;
  }

  private getBucketSql(period: AnalyticsPeriod) {
    if (period === 'daily') {
      return {
        key: "date_trunc('day', invoice.date)",
        label: "to_char(date_trunc('day', invoice.date), 'YYYY-MM-DD')",
      };
    }

    if (period === 'yearly') {
      return {
        key: "date_trunc('year', invoice.date)",
        label: "to_char(date_trunc('year', invoice.date), 'YYYY')",
      };
    }

    return {
      key: "date_trunc('month', invoice.date)",
      label: "to_char(date_trunc('month', invoice.date), 'YYYY-MM')",
    };
  }

  async getInvoiceKpis() {
    const totalsRaw = await this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('COUNT(invoice.id)', 'total_invoices')
      .addSelect('COALESCE(SUM(invoice.total_ht), 0)', 'revenue_ht')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'net_a_payer')
      .getRawOne();

    const paidRaw = await this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('COUNT(invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'amount')
      .where('invoice.status = :status', { status: INVOICE_STATUS.PAID })
      .getRawOne();

    const pendingRaw = await this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('COUNT(invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'amount')
      .where('invoice.status = :status', { status: INVOICE_STATUS.PENDING })
      .getRawOne();

    const cancelledRaw = await this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('COUNT(invoice.id)', 'count')
      .where('invoice.status = :status', { status: INVOICE_STATUS.CANCELLED })
      .getRawOne();

    return {
      total_invoices: Number(totalsRaw?.total_invoices ?? 0),
      revenue_ht: Number(totalsRaw?.revenue_ht ?? 0),
      net_a_payer: Number(totalsRaw?.net_a_payer ?? 0),
      paid: {
        count: Number(paidRaw?.count ?? 0),
        amount: Number(paidRaw?.amount ?? 0),
      },
      pending: {
        count: Number(pendingRaw?.count ?? 0),
        amount: Number(pendingRaw?.amount ?? 0),
      },
      cancelled: {
        count: Number(cancelledRaw?.count ?? 0),
      },
    };
  }

  async getInvoiceTrend(rawPeriod: string, rawStatus: string) {
    const period = this.normalizePeriod(rawPeriod);
    const status = this.normalizeStatus(rawStatus);
    const startDate = this.getWindowStart(period);
    const bucket = this.getBucketSql(period);

    const query = this.invoiceRepository
      .createQueryBuilder('invoice')
      .select(bucket.label, 'label')
      .addSelect(bucket.key, 'bucket_key')
      .addSelect('COUNT(invoice.id)', 'invoice_count')
      .addSelect('COALESCE(SUM(invoice.total_ht), 0)', 'total_ht')
      .addSelect('COALESCE(SUM(invoice.total_tva), 0)', 'total_tva')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'net_a_payer')
      .addSelect('COALESCE(AVG(invoice.net_a_payer), 0)', 'avg_invoice_value')
      .where('invoice.date >= :startDate', { startDate })
      .groupBy('label')
      .addGroupBy('bucket_key')
      .orderBy('bucket_key', 'ASC');

    if (status !== 'all') {
      query.andWhere('invoice.status = :status', { status });
    }

    const rows = await query.getRawMany();

    return {
      period,
      status,
      series: rows.map((row) => ({
        label: row.label,
        invoice_count: Number(row.invoice_count ?? 0),
        total_ht: Number(row.total_ht ?? 0),
        total_tva: Number(row.total_tva ?? 0),
        net_a_payer: Number(row.net_a_payer ?? 0),
        avg_invoice_value: Number(row.avg_invoice_value ?? 0),
      })),
    };
  }

  async getInvoiceSummary(rawPeriod: string, rawStatus: string) {
    const period = this.normalizePeriod(rawPeriod);
    const status = this.normalizeStatus(rawStatus);
    const startDate = this.getWindowStart(period);

    const distQuery = this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('invoice.status', 'status')
      .addSelect('COUNT(invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'amount')
      .where('invoice.date >= :startDate', { startDate })
      .groupBy('invoice.status');

    if (status !== 'all') {
      distQuery.andWhere('invoice.status = :status', { status });
    }

    const distributionRows = await distQuery.getRawMany();

    const distributionMap = new Map(
      distributionRows.map((row) => [row.status as InvoiceStatusType, row]),
    );

    const distribution = [
      INVOICE_STATUS.PAID,
      INVOICE_STATUS.PENDING,
      INVOICE_STATUS.CANCELLED,
    ].map((invoiceStatus) => ({
      status: invoiceStatus,
      count: Number(distributionMap.get(invoiceStatus)?.count ?? 0),
      amount: Number(distributionMap.get(invoiceStatus)?.amount ?? 0),
    }));

    const recentQuery = this.invoiceRepository
      .createQueryBuilder('invoice')
      .leftJoinAndSelect('invoice.customer', 'customer')
      .where('invoice.date >= :startDate', { startDate })
      .orderBy('invoice.date', 'DESC')
      .addOrderBy('invoice.created_at', 'DESC')
      .take(10);

    if (status !== 'all') {
      recentQuery.andWhere('invoice.status = :status', { status });
    }

    const recentInvoices = await recentQuery.getMany();

    const totalCount = distribution.reduce((sum, item) => sum + item.count, 0);

    return {
      period,
      status,
      distribution,
      recent_invoices: recentInvoices.map((invoice) => ({
        id: invoice.id,
        bl_number: invoice.bl_number,
        date: invoice.date,
        customer: {
          id: invoice.customer?.id,
          name: invoice.customer?.name,
          code: invoice.customer?.code,
          phone_number: invoice.customer?.phone_number,
        },
        total_ht: Number(invoice.total_ht ?? 0),
        total_tva: Number(invoice.total_tva ?? 0),
        net_a_payer: Number(invoice.net_a_payer ?? 0),
        status: invoice.status,
      })),
      total_count: totalCount,
    };
  }
}
