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
import { DataSource, Repository } from 'typeorm';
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
  ) {}

  async onModuleInit() {}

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

  private parseMoneyToMill(value: unknown): number {
    if (value == null) return 0;
    const text = String(value)
      .trim()
      .replace(/\s/g, '')
      .replace(/,/g, '.')
      .replace(/[^\d.-]/g, '');
    if (!text) return 0;
    const n = Number(text);
    return Number.isFinite(n) ? Math.round(n * 1000) : 0;
  }

  private parseNumber(value: unknown): number {
    if (value == null) return 0;
    const text = String(value)
      .trim()
      .replace(/\s/g, '')
      .replace(/,/g, '.')
      .replace(/[^\d.-]/g, '');
    if (!text) return 0;
    const n = Number(text);
    return Number.isFinite(n) ? n : 0;
  }

  private millToMoney(mill: number): number {
    return Math.round(mill) / 1000;
  }

  private roundMill(value: number): number {
    return Math.round(value);
  }

  async createInvoice(createInvoiceDto: CreateInvoiceDto) {
    this.logger.debug(
      `Received createInvoiceDto: ${JSON.stringify(createInvoiceDto)}`,
    );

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

      const parseNumber = (value: unknown): number => {
        if (value == null) return 0;
        const text = String(value)
          .trim()
          .replace(/\s/g, '')
          .replace(/,/g, '.')
          .replace(/[^\d.-]/g, '');
        if (!text) return 0;
        const n = Number(text);
        return Number.isFinite(n) ? n : 0;
      };

      const toMill = (v: number): number => Math.round(v * 1000);
      const fromMill = (v: number): number => v / 1000;

      const invoiceItems: InvoiceItem[] = [];
      let computedTotalHtMill = 0; // integer — no drift
      let computedTotalTvaExact = 0; // float accumulation of exact line TVAs — rounded ONCE at the end

      for (const itemDto of createInvoiceDto.items) {
        let product = await manager.findOne(Product, {
          where: { code: itemDto.code },
        });

        const qty = parseNumber(itemDto.qty);
        const puHT = parseNumber(itemDto.pu_ht);
        const tvaRate = parseNumber(itemDto.tva);
        const remisePct =
          typeof itemDto.taux === 'string' && itemDto.taux.trim()
            ? parseNumber(itemDto.taux.replace('%', '').trim())
            : parseNumber(itemDto.remise);

        // Use frontend-validated total_ht as source of truth for the line base
        const sentTotalHT = parseNumber(itemDto.total_ht);
        const totalHT_mill =
          sentTotalHT > 0
            ? toMill(sentTotalHT)
            : Math.round(toMill(puHT) * (1 - remisePct / 100) * qty);

        // Compute exact (unrounded) TVA for this line — accumulate without rounding
        // This mirrors the frontend which sums rowTotalHT × rate then rounds once at end
        const tvaMontantExact = totalHT_mill * (tvaRate / 100);

        // Round per-item TVA only for storing on the InvoiceItem row (display purposes)
        const tvaMontant_mill_rounded = Math.round(tvaMontantExact);
        const totalTTC_mill = totalHT_mill + tvaMontant_mill_rounded;

        // Per-unit values for storage
        const puNetHT_mill = Math.round(toMill(puHT) * (1 - remisePct / 100));
        const puTTC_mill = Math.round(puNetHT_mill * (1 + tvaRate / 100));
        const remiseMontant_mill = Math.round(toMill(puHT) * (remisePct / 100));

        // Accumulate HT in integer mills, TVA as exact float (rounded once below)
        computedTotalHtMill += totalHT_mill;
        computedTotalTvaExact += tvaMontantExact;

        if (!product) {
          product = manager.create(Product, {
            code: itemDto.code,
            name: itemDto.produit,
            brand: itemDto.brand,
            famille: itemDto.famille,
            pu_ht: fromMill(toMill(puHT)),
            pu_ttc: fromMill(puTTC_mill),
            tva_rate: tvaRate,
          });
          product = await manager.save(Product, product);
        }

        const invoiceItem = manager.create(InvoiceItem, {
          product,
          product_code: itemDto.code,
          designation: itemDto.produit,
          quantity: qty,
          pu_ht: fromMill(puNetHT_mill),
          pu_ttc: fromMill(puTTC_mill),
          tva_rate: tvaRate,
          tva_montant: fromMill(tvaMontant_mill_rounded),
          remise_pct: remisePct,
          remise_montant: fromMill(remiseMontant_mill),
          total_ht: fromMill(totalHT_mill),
          total_ttc: fromMill(totalTTC_mill),
        });

        invoiceItems.push(invoiceItem);
      }

      // Round accumulated TVA ONCE — same as frontend behavior
      // e.g. 4311.48 × 3 + 8622.96 + ... = 57193.99 → Math.round → 57194 mills = 57.194 ✅
      const totalTvaMill = Math.round(computedTotalTvaExact);

      const totalHtRounded = fromMill(computedTotalHtMill);
      const totalTvaRounded = fromMill(totalTvaMill);
      const totalTtcRounded = fromMill(computedTotalHtMill + totalTvaMill);
      const timbreFiscal = 1.0;
      const netAPayer = fromMill(
        computedTotalHtMill + totalTvaMill + toMill(timbreFiscal),
      );

      this.logger.debug(
        JSON.stringify(
          {
            items: invoiceItems.map((i) => ({
              code: i.product_code,
              quantity: i.quantity,
              pu_ht: i.pu_ht,
              pu_ttc: i.pu_ttc,
              tva_rate: i.tva_rate,
              tva_montant: i.tva_montant,
              remise_pct: i.remise_pct,
              remise_montant: i.remise_montant,
              total_ht: i.total_ht,
              total_ttc: i.total_ttc,
            })),
            invoice: {
              total_ht: totalHtRounded,
              total_tva: totalTvaRounded,
              total_ttc: totalTtcRounded,
              net_a_payer: netAPayer,
            },
          },
          null,
          2,
        ),
      );

      const invoice = manager.create(Invoice, {
        bl_number: createInvoiceDto.bl_number,
        date: new Date(createInvoiceDto.date),
        commercial: createInvoiceDto.commercial,
        commercial_code: createInvoiceDto.commercial_code,
        sous_societe: createInvoiceDto.sous_societe,
        total_ht: totalHtRounded,
        total_tva: totalTvaRounded,
        total_ttc: totalTtcRounded,
        timbre_fiscal: timbreFiscal,
        net_a_payer: netAPayer,
        date_echeance: createInvoiceDto.date_echeance
          ? new Date(createInvoiceDto.date_echeance)
          : null,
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
}
