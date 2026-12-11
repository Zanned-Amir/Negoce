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
    const allowedStatuses: InvoiceStatusType[] = [
      INVOICE_STATUS.ACTIVE,
      INVOICE_STATUS.CANCELLED,
    ];

    if (allowedStatuses.includes(status as InvoiceStatusType)) {
      return status as InvoiceStatusType;
    }
    return 'all';
  }

  private parseDay(value?: string): string | null {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    return Number.isNaN(new Date(value).getTime()) ? null : value;
  }

  /** Inclusive [from, to] range as YYYY-MM-DD; defaults to the period window. */
  private resolveRange(period: AnalyticsPeriod, from?: string, to?: string) {
    const start =
      this.parseDay(from) ??
      this.getWindowStart(period).toISOString().slice(0, 10);
    const end = this.parseDay(to);
    return { from: start, to: end };
  }

  private applyRange(
    query: ReturnType<Repository<Invoice>['createQueryBuilder']>,
    range: { from: string | null; to: string | null },
  ) {
    if (range.from) query.andWhere('invoice.date >= :from', { from: range.from });
    if (range.to) query.andWhere('invoice.date <= :to', { to: range.to });
    return query;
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

  async getInvoiceKpis(from?: string, to?: string, rawStatus = 'all') {
    const status = this.normalizeStatus(rawStatus);
    const range = {
      from: this.parseDay(from),
      to: this.parseDay(to),
    };

    const totalsQuery = this.applyRange(
      this.invoiceRepository
        .createQueryBuilder('invoice')
        .select('COUNT(invoice.id)', 'total_invoices')
        .addSelect('COALESCE(SUM(invoice.total_ht), 0)', 'revenue_ht')
        .addSelect('COALESCE(SUM(invoice.total_tva), 0)', 'total_tva')
        .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'net_a_payer'),
      range,
    );
    if (status !== 'all') {
      totalsQuery.andWhere('invoice.status = :status', { status });
    }
    const totalsRaw = await totalsQuery.getRawOne();

    const byStatus = async (s: InvoiceStatusType) =>
      this.applyRange(
        this.invoiceRepository
          .createQueryBuilder('invoice')
          .select('COUNT(invoice.id)', 'count')
          .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'amount')
          .where('invoice.status = :s', { s }),
        range,
      ).getRawOne();

    const activeRaw = await byStatus(INVOICE_STATUS.ACTIVE);
    const cancelledRaw = await byStatus(INVOICE_STATUS.CANCELLED);

    return {
      total_invoices: Number(totalsRaw?.total_invoices ?? 0),
      revenue_ht: Number(totalsRaw?.revenue_ht ?? 0),
      total_tva: Number(totalsRaw?.total_tva ?? 0),
      net_a_payer: Number(totalsRaw?.net_a_payer ?? 0),
      active: {
        count: Number(activeRaw?.count ?? 0),
        amount: Number(activeRaw?.amount ?? 0),
      },
      cancelled: {
        count: Number(cancelledRaw?.count ?? 0),
        amount: Number(cancelledRaw?.amount ?? 0),
      },
    };
  }

  async getInvoiceTrend(
    rawPeriod: string,
    rawStatus: string,
    from?: string,
    to?: string,
  ) {
    const period = this.normalizePeriod(rawPeriod);
    const status = this.normalizeStatus(rawStatus);
    const range = this.resolveRange(period, from, to);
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
      .where('1 = 1')
      .groupBy('label')
      .addGroupBy('bucket_key')
      .orderBy('bucket_key', 'ASC');

    this.applyRange(query, range);
    if (status !== 'all') {
      query.andWhere('invoice.status = :status', { status });
    }

    const rows = await query.getRawMany();

    return {
      period,
      status,
      from: range.from,
      to: range.to,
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

  async getInvoiceSummary(
    rawPeriod: string,
    rawStatus: string,
    from?: string,
    to?: string,
  ) {
    const period = this.normalizePeriod(rawPeriod);
    const status = this.normalizeStatus(rawStatus);
    const range = this.resolveRange(period, from, to);

    const distQuery = this.invoiceRepository
      .createQueryBuilder('invoice')
      .select('invoice.status', 'status')
      .addSelect('COUNT(invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'amount')
      .where('1 = 1')
      .groupBy('invoice.status');
    this.applyRange(distQuery, range);

    if (status !== 'all') {
      distQuery.andWhere('invoice.status = :status', { status });
    }

    const distributionRows = await distQuery.getRawMany();

    const distributionMap = new Map(
      distributionRows.map((row) => [row.status as InvoiceStatusType, row]),
    );

    const distribution = [INVOICE_STATUS.ACTIVE, INVOICE_STATUS.CANCELLED].map(
      (invoiceStatus) => ({
        status: invoiceStatus,
        count: Number(distributionMap.get(invoiceStatus)?.count ?? 0),
        amount: Number(distributionMap.get(invoiceStatus)?.amount ?? 0),
      }),
    );

    const recentQuery = this.invoiceRepository
      .createQueryBuilder('invoice')
      .leftJoinAndSelect('invoice.customer', 'customer')
      .where('1 = 1')
      .orderBy('invoice.date', 'DESC')
      .addOrderBy('invoice.created_at', 'DESC')
      .take(10);
    this.applyRange(recentQuery, range);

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
        invoice_number: invoice.invoice_number,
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
