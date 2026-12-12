import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { paginate, PaginateQuery } from 'nestjs-paginate';

import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { Customer } from '../customers/entities/customers.entity';
import { Product } from '../products/entities/product.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { Invoice } from './entities/invoice.entity';
import {
  INVOICE_STATUS,
  INVOICE_STATUS_DB,
  InvoiceStatusType,
} from './types/invoice.types';
import { invoicePaginationConfig } from './pagination/invoice.pagination';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { AppConfigService } from '../app-config/app-config.service';
import {
  computeLine,
  computeTotals,
  fromMill,
  parseNumber,
} from './utils/invoice-calc.util';
import { extractSeq, formatInvoiceNumber } from './utils/invoice-number.util';

@Injectable()
export class InvoiceService implements OnModuleInit {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(
    @InjectRepository(Invoice)
    private readonly invoiceRepo: Repository<Invoice>,
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    private readonly dataSource: DataSource,
    private readonly appConfigService: AppConfigService,
  ) {}

  async onModuleInit() {
    await this.ensureSchema();
    await this.backfillInvoiceNumbers();
  }

  // ─── Add new columns when synchronize is off (production) ─────

  private async ensureSchema() {
    try {
      await this.dataSource.query(`
        ALTER TABLE "invoices"
          ADD COLUMN IF NOT EXISTS "invoice_number" varchar NULL,
          ADD COLUMN IF NOT EXISTS "invoice_seq" integer NULL,
          ADD COLUMN IF NOT EXISTS "invoice_year" integer NULL,
          ADD COLUMN IF NOT EXISTS "total_remise" numeric(12,3) NOT NULL DEFAULT 0
      `);
      await this.dataSource.query(`
        ALTER TABLE "invoice_items"
          ADD COLUMN IF NOT EXISTS "code_barre" varchar NULL,
          ADD COLUMN IF NOT EXISTS "colisage" numeric(10,3) NULL
      `);
    } catch (error) {
      this.logger.warn(`invoices schema check skipped: ${error.message}`);
    }
  }

  // ─── Invoice numbering ────────────────────────────────────────

  private async nextSequence(
    manager: EntityManager,
    year: number,
  ): Promise<number> {
    const cfg = this.appConfigService.getInvoiceNumberingConfig();
    const qb = manager
      .createQueryBuilder(Invoice, 'invoice')
      .withDeleted()
      .select('MAX(invoice.invoice_seq)', 'max');
    if (cfg.resetYearly) {
      qb.where('invoice.invoice_year = :year', { year });
    }
    const raw = await qb.getRawOne<{ max: string | null }>();
    const max = raw?.max != null ? Number(raw.max) : 0;
    return Math.max(max + 1, cfg.start);
  }

  async getNextInvoiceNumber(dateText?: string) {
    const date =
      dateText && !Number.isNaN(new Date(dateText).getTime())
        ? new Date(dateText)
        : new Date();
    const seq = await this.nextSequence(this.dataSource.manager, date.getFullYear());
    const cfg = this.appConfigService.getInvoiceNumberingConfig();
    return {
      invoice_number: formatInvoiceNumber(cfg, seq, date),
      invoice_seq: seq,
      invoice_year: date.getFullYear(),
    };
  }

  /** Give a number to invoices created before numbering existed (by date, id). */
  private async backfillInvoiceNumbers() {
    try {
      const pending = await this.invoiceRepo.find({
        where: { invoice_number: IsNull() },
        withDeleted: true,
        order: { date: 'ASC', id: 'ASC' },
        relations: { items: false },
        loadEagerRelations: false,
      });
      if (!pending.length) return;

      const cfg = this.appConfigService.getInvoiceNumberingConfig();
      for (const invoice of pending) {
        const date = new Date(invoice.date);
        const year = date.getFullYear();
        const seq = await this.nextSequence(this.dataSource.manager, year);
        await this.invoiceRepo.update(invoice.id, {
          invoice_seq: seq,
          invoice_year: year,
          invoice_number: formatInvoiceNumber(cfg, seq, date),
        });
      }
      this.logger.log(`Assigned invoice numbers to ${pending.length} invoice(s)`);
    } catch (error) {
      this.logger.error(`Invoice number backfill failed: ${error.message}`);
    }
  }

  private async resolveInvoiceNumber(
    manager: EntityManager,
    date: Date,
    requested: string | undefined,
    previous: Invoice | null,
  ) {
    const year = date.getFullYear();
    const wanted = requested?.trim();

    if (wanted) {
      const clash = await manager.findOne(Invoice, {
        where: { invoice_number: wanted },
        withDeleted: true,
      });
      if (clash && clash.id !== previous?.id) {
        throw new ConflictException(
          `Invoice number "${wanted}" is already used (BL ${clash.bl_number})`,
        );
      }
      return {
        invoice_number: wanted,
        invoice_seq: extractSeq(wanted),
        invoice_year: year,
      };
    }

    // overwriting a BL keeps its invoice number
    if (previous?.invoice_number) {
      return {
        invoice_number: previous.invoice_number,
        invoice_seq: previous.invoice_seq,
        invoice_year: previous.invoice_year,
      };
    }

    const cfg = this.appConfigService.getInvoiceNumberingConfig();
    const seq = await this.nextSequence(manager, year);
    return {
      invoice_number: formatInvoiceNumber(cfg, seq, date),
      invoice_seq: seq,
      invoice_year: year,
    };
  }

  private async findOrCreateCustomer(
    manager: DataSource['manager'],
    dto: CreateInvoiceDto | UpdateInvoiceDto,
    invoiceIdForFallback: number,
    existingCustomer?: Customer | null,
  ) {
    const hasCustomerData =
      dto.customer_code !== undefined ||
      dto.customer_name !== undefined ||
      dto.magasin !== undefined ||
      dto.adresse !== undefined ||
      dto.localite !== undefined ||
      dto.gouvernorat !== undefined ||
      dto.matricule_fiscale !== undefined ||
      dto.rc !== undefined;

    if (!hasCustomerData && !existingCustomer) return null;
    if (!hasCustomerData && existingCustomer) return existingCustomer;

    const customer =
      existingCustomer ??
      manager.create(Customer, {
        code: dto.customer_code?.trim() || `CUST-${invoiceIdForFallback}`,
        name: dto.customer_name?.trim() || '',
      });

    if (dto.customer_code !== undefined && dto.customer_code.trim()) {
      customer.code = dto.customer_code.trim();
    }
    if (dto.customer_name !== undefined) customer.name = dto.customer_name;
    if (dto.magasin !== undefined) customer.magasin = dto.magasin;
    if (dto.adresse !== undefined) customer.adresse = dto.adresse;
    if (dto.localite !== undefined) customer.localite = dto.localite;
    if (dto.gouvernorat !== undefined) customer.gouvernorat = dto.gouvernorat;
    if (dto.matricule_fiscale !== undefined) {
      customer.matricule_fiscale = dto.matricule_fiscale;
    }
    if (dto.rc !== undefined) customer.rc = dto.rc;

    return await this.customerRepo.save(customer);
  }

  async createInvoice(createInvoiceDto: CreateInvoiceDto) {
    const existingInvoice = await this.invoiceRepo.findOne({
      where: { bl_number: createInvoiceDto.bl_number },
    });

    if (existingInvoice && !createInvoiceDto.overwrite_existing) {
      throw new ConflictException(
        `Invoice with BL number "${createInvoiceDto.bl_number}" already exists`,
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;

      if (existingInvoice && createInvoiceDto.overwrite_existing) {
        await manager.remove(Invoice, existingInvoice);
      }

      let customer = await manager.findOne(Customer, {
        where: { code: createInvoiceDto.customer_code },
      });

      customer = await this.findOrCreateCustomer(
        manager as any,
        createInvoiceDto,
        0,
        customer,
      );

      const invoiceDate = new Date(createInvoiceDto.date);
      const numbering = await this.resolveInvoiceNumber(
        manager,
        invoiceDate,
        createInvoiceDto.invoice_number,
        existingInvoice,
      );

      // Totals are ALWAYS recomputed here from qty / PU TTC / remise % / TVA %.
      const invoiceItems: InvoiceItem[] = [];
      const lines: ReturnType<typeof computeLine>[] = [];

      for (const itemDto of createInvoiceDto.items) {
        const remisePct =
          parseNumber(itemDto.remise_pct) ??
          parseNumber(
            typeof itemDto.taux === 'string' ? itemDto.taux : undefined,
          ) ??
          0;

        const line = computeLine({
          qty: itemDto.qty,
          pu_ht: itemDto.pu_ht,
          pu_ttc: itemDto.pu_ttc,
          tva: itemDto.tva,
          remise_pct: remisePct,
        });
        lines.push(line);

        let product = await manager.findOne(Product, {
          where: { code: itemDto.code },
        });
        if (!product) {
          product = manager.create(Product, {
            code: itemDto.code,
            name: itemDto.produit,
            brand: itemDto.brand,
            famille: itemDto.famille,
            pu_ht: fromMill(line.puHtMill),
            pu_ttc: fromMill(line.puTtcBrutMill),
            tva_rate: line.tvaRate,
          });
          product = await manager.save(Product, product);
        }

        invoiceItems.push(
          manager.create(InvoiceItem, {
            product,
            product_code: itemDto.code,
            designation: itemDto.produit,
            code_barre: itemDto.code_barre?.trim() || null,
            colisage:
              itemDto.colisage && itemDto.colisage > 0 ? itemDto.colisage : null,
            quantity: line.qty,
            pu_ht: fromMill(line.puHtMill), // gross unit price HT
            pu_ttc: fromMill(line.puTtcMill), // net unit price TTC
            tva_rate: line.tvaRate,
            tva_montant: fromMill(line.tvaMill),
            remise_pct: line.remisePct,
            remise_montant: fromMill(line.remiseMill),
            total_ht: fromMill(line.netHtMill), // net line HT
            total_ttc: fromMill(line.ttcMill),
          }),
        );
      }

      const totals = computeTotals(lines);

      const invoice = manager.create(Invoice, {
        bl_number: createInvoiceDto.bl_number,
        ...numbering,
        date: invoiceDate,
        commercial: createInvoiceDto.commercial,
        commercial_code: createInvoiceDto.commercial_code,
        sous_societe: createInvoiceDto.sous_societe,
        total_remise: totals.totalRemise,
        total_ht: totals.totalHt,
        total_tva: totals.totalTva,
        total_ttc: totals.totalTtc,
        timbre_fiscal: totals.timbre,
        net_a_payer: totals.netAPayer,
        date_echeance: createInvoiceDto.date_echeance
          ? new Date(createInvoiceDto.date_echeance)
          : null,
        commercial_gsm: createInvoiceDto.commercial_gsm,
        v_matricule: createInvoiceDto.v_matricule,
        status: INVOICE_STATUS.ACTIVE,
        customer: customer ?? null,
        items: invoiceItems,
      });

      const savedInvoice = await manager.save(Invoice, invoice);
      await queryRunner.commitTransaction();

      const createdInvoice = await this.invoiceRepo.findOne({
        where: { id: savedInvoice.id },
        relations: {
          customer: true,
          items: {
            product: true,
          },
        },
      });

      if (!createdInvoice) {
        throw new NotFoundException(
          `Invoice #${savedInvoice.id} not found after creation`,
        );
      }

      return {
        ...createdInvoice,
        message: !!existingInvoice && createInvoiceDto.overwrite_existing,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();

      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      throw new InternalServerErrorException(
        `Failed to create invoice: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  async findInvoices(query: PaginateQuery) {
    const baseQuery = this.invoiceRepo.createQueryBuilder('invoice');
    invoicePaginationConfig.relations = ['customer', 'items', 'items.product'];

    const paginated = await paginate(
      query,
      baseQuery.clone(),
      invoicePaginationConfig,
    );

    const amounts = await this.findAndCountAmounts(baseQuery.clone(), query);

    return {
      ...paginated,
      amounts: amounts.amounts,
      grouped_by_status: amounts.grouped_by_status,
    };
  }

  async findAndCountAmounts(baseQuery: any, _query: PaginateQuery) {
    const totalsRaw = await baseQuery
      .clone()
      .select('COUNT(DISTINCT invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.total_ht), 0)', 'total_ht')
      .addSelect('COALESCE(SUM(invoice.total_tva), 0)', 'total_tva')
      .addSelect('COALESCE(SUM(invoice.total_ttc), 0)', 'total_ttc')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'net_a_payer')
      .getRawOne();

    const groupedByStatusRaw = await baseQuery
      .clone()
      .select('invoice.status', 'status')
      .addSelect('COUNT(DISTINCT invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.total_ht), 0)', 'total_ht')
      .addSelect('COALESCE(SUM(invoice.total_tva), 0)', 'total_tva')
      .addSelect('COALESCE(SUM(invoice.total_ttc), 0)', 'total_ttc')
      .addSelect('COALESCE(SUM(invoice.net_a_payer), 0)', 'net_a_payer')
      .groupBy('invoice.status')
      .getRawMany();

    return {
      amounts: {
        count: Number(totalsRaw?.count ?? 0),
        total_ht: Number(totalsRaw?.total_ht ?? 0),
        total_tva: Number(totalsRaw?.total_tva ?? 0),
        total_ttc: Number(totalsRaw?.total_ttc ?? 0),
        net_a_payer: Number(totalsRaw?.net_a_payer ?? 0),
      },
      grouped_by_status: groupedByStatusRaw.map((row) => ({
        status: row.status,
        count: Number(row.count ?? 0),
        total_ht: Number(row.total_ht ?? 0),
        total_tva: Number(row.total_tva ?? 0),
        total_ttc: Number(row.total_ttc ?? 0),
        net_a_payer: Number(row.net_a_payer ?? 0),
      })),
    };
  }

  async findInvoiceById(id: number): Promise<Invoice> {
    const invoice = await this.invoiceRepo.findOne({
      where: { id },
      relations: {
        customer: true,
        items: {
          product: true,
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice #${id} not found`);
    }

    return invoice;
  }

  async findInvoiceByBlNumber(blNumber: string): Promise<Invoice> {
    const invoice = await this.invoiceRepo.findOne({
      where: { bl_number: blNumber },
      relations: {
        customer: true,
        items: {
          product: true,
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(
        `Invoice with BL number "${blNumber}" not found`,
      );
    }

    return invoice;
  }

  async updateInvoice(id: number, dto: UpdateInvoiceDto): Promise<Invoice> {
    const invoice = await this.findInvoiceById(id);

    if (typeof dto.bl_number === 'string') {
      const nextBlNumber = dto.bl_number.trim();

      if (!nextBlNumber) {
        throw new BadRequestException('BL number cannot be empty');
      }

      if (nextBlNumber !== invoice.bl_number) {
        const existingInvoice = await this.invoiceRepo.findOne({
          where: { bl_number: nextBlNumber },
        });

        if (existingInvoice && existingInvoice.id !== invoice.id) {
          throw new ConflictException(
            `Invoice with BL number "${nextBlNumber}" already exists`,
          );
        }

        invoice.bl_number = nextBlNumber;
      }
    }

    if (dto.date !== undefined && dto.date !== '') {
      invoice.date = new Date(dto.date);
    }

    if (typeof dto.invoice_number === 'string' && dto.invoice_number.trim()) {
      const wanted = dto.invoice_number.trim();
      if (wanted !== invoice.invoice_number) {
        const clash = await this.invoiceRepo.findOne({
          where: { invoice_number: wanted },
          withDeleted: true,
        });
        if (clash && clash.id !== invoice.id) {
          throw new ConflictException(
            `Invoice number "${wanted}" is already used (BL ${clash.bl_number})`,
          );
        }
        invoice.invoice_number = wanted;
        invoice.invoice_seq = extractSeq(wanted);
        invoice.invoice_year = new Date(invoice.date).getFullYear();
      }
    }

    if (dto.date_echeance !== undefined) {
      invoice.date_echeance = dto.date_echeance
        ? new Date(dto.date_echeance)
        : null;
    }

    if (dto.commercial !== undefined) invoice.commercial = dto.commercial;
    if (dto.commercial_code !== undefined)
      invoice.commercial_code = dto.commercial_code;
    if (dto.sous_societe !== undefined) invoice.sous_societe = dto.sous_societe;

    const hasCustomerData =
      dto.customer_code !== undefined ||
      dto.customer_name !== undefined ||
      dto.magasin !== undefined ||
      dto.adresse !== undefined ||
      dto.localite !== undefined ||
      dto.gouvernorat !== undefined ||
      dto.matricule_fiscale !== undefined ||
      dto.rc !== undefined;

    if (hasCustomerData) {
      const customer = invoice.customer
        ? invoice.customer
        : this.customerRepo.create({
            code: dto.customer_code?.trim() || `CUST-${invoice.id}`,
            name: dto.customer_name?.trim() || '',
          });

      if (dto.customer_code !== undefined && dto.customer_code.trim()) {
        customer.code = dto.customer_code.trim();
      }
      if (dto.customer_name !== undefined) customer.name = dto.customer_name;
      if (dto.magasin !== undefined) customer.magasin = dto.magasin;
      if (dto.adresse !== undefined) customer.adresse = dto.adresse;
      if (dto.localite !== undefined) customer.localite = dto.localite;
      if (dto.gouvernorat !== undefined) customer.gouvernorat = dto.gouvernorat;
      if (dto.matricule_fiscale !== undefined)
        customer.matricule_fiscale = dto.matricule_fiscale;
      if (dto.rc !== undefined) customer.rc = dto.rc;

      if (dto.commercial_gsm !== undefined)
        invoice.commercial_gsm = dto.commercial_gsm;
      if (dto.v_matricule !== undefined) invoice.v_matricule = dto.v_matricule;

      invoice.customer = await this.customerRepo.save(customer);
    }

    await this.invoiceRepo.save(invoice);

    return await this.findInvoiceById(id);
  }

  async deleteInvoice(id: number): Promise<void> {
    const invoice = await this.findInvoiceById(id);
    await this.invoiceRepo.remove(invoice);
  }

  async updateInvoiceStatus(
    id: number,
    status: InvoiceStatusType,
  ): Promise<Invoice> {
    const invoice = await this.findInvoiceById(id);
    invoice.status = status;
    await this.invoiceRepo.save(invoice);
    return await this.findInvoiceById(id);
  }

  // ─── Bulk actions ─────────────────────────────────────────────
  // Each id is processed on its own, so a batch can partially succeed.

  private async runBulk(
    ids: number[],
    action: (id: number) => Promise<unknown>,
  ): Promise<BulkActionResult> {
    const result: BulkActionResult = { succeeded: [], failed: [] };
    for (const id of [...new Set(ids)]) {
      try {
        await action(id);
        result.succeeded.push(id);
      } catch (error) {
        result.failed.push({
          id,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return result;
  }

  async bulkDeleteInvoices(ids: number[]): Promise<BulkActionResult> {
    return this.runBulk(ids, (id) => this.deleteInvoice(id));
  }

  async bulkUpdateInvoiceStatus(
    ids: number[],
    status: InvoiceStatusType,
  ): Promise<BulkActionResult> {
    return this.runBulk(ids, (id) => this.updateInvoiceStatus(id, status));
  }
}

export interface BulkActionResult {
  succeeded: number[];
  failed: { id: number; reason: string }[];
}
