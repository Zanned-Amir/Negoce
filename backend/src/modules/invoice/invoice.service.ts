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

  async onModuleInit() {
    // Convert legacy statuses to the new model after DB bootstrap.
    await this.invoiceRepo
      .createQueryBuilder()
      .update(Invoice)
      .set({ status: INVOICE_STATUS.ACTIVE })
      .where('status IN (:...legacyStatuses)', {
        legacyStatuses: [INVOICE_STATUS_DB.PENDING, INVOICE_STATUS_DB.PAID],
      })
      .execute();

    this.logger.log('Invoice status compatibility migration applied.');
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

      let customer = await manager.findOne(Customer, {
        where: { code: createInvoiceDto.customer_code },
      });

      if (!customer) {
        customer = manager.create(Customer, {
          code: createInvoiceDto.customer_code,
          name: createInvoiceDto.customer_name,
          magasin: createInvoiceDto.magasin,
          adresse: createInvoiceDto.adresse,
          localite: createInvoiceDto.localite,
          gouvernorat: createInvoiceDto.gouvernorat,
        });

        customer = await manager.save(Customer, customer);
      }

      // if invoice exists and overwrite_existing is true, delete it along with its items before creating the new one
      if (existingInvoice && createInvoiceDto.overwrite_existing) {
        await manager.remove(Invoice, existingInvoice);
      }

      const invoiceItems: InvoiceItem[] = [];

      for (const itemDto of createInvoiceDto.items) {
        let product = await manager.findOne(Product, {
          where: { code: itemDto.code },
        });

        if (!product) {
          product = manager.create(Product, {
            code: itemDto.code,
            name: itemDto.produit,
            brand: itemDto.brand,
            famille: itemDto.famille,
            pu_ht: itemDto.pu_ht,
            pu_ttc: itemDto.pu_ttc,
            tva_rate: itemDto.tva,
          });

          product = await manager.save(Product, product);
        }

        const remisePct =
          typeof itemDto.taux === 'string'
            ? Number.parseFloat(itemDto.taux.replace('%', '').trim()) || 0
            : 0;

        const invoiceItem = manager.create(InvoiceItem, {
          product,
          product_code: itemDto.code,
          designation: itemDto.produit,
          quantity: itemDto.qty,
          pu_ht: itemDto.pu_ht,
          pu_ttc: itemDto.pu_ttc,
          tva_rate: itemDto.tva,
          tva_montant: Number(itemDto.p_tva) * Number(itemDto.qty),
          remise_pct: remisePct,
          remise_montant: itemDto.remise,
          total_ht: itemDto.total_ht,
          total_ttc: itemDto.total,
        });

        invoiceItems.push(invoiceItem);
      }

      const computedTotalHt = invoiceItems.reduce(
        (sum, item) => sum + Number(item.total_ht),
        0,
      );

      const computedTotalTtc = invoiceItems.reduce(
        (sum, item) => sum + Number(item.total_ttc),
        0,
      );

      const computedTotalTva = invoiceItems.reduce(
        (sum, item) => sum + Number(item.tva_montant),
        0,
      );

      if (Math.abs(computedTotalHt - createInvoiceDto.total_ht) > 0.01) {
        throw new BadRequestException(
          `totalHt mismatch: sent ${createInvoiceDto.total_ht}, computed ${computedTotalHt.toFixed(3)}`,
        );
      }

      if (Math.abs(computedTotalTtc - createInvoiceDto.total_ttc) > 0.01) {
        throw new BadRequestException(
          `totalTtc mismatch: sent ${createInvoiceDto.total_ttc}, computed ${computedTotalTtc.toFixed(3)}`,
        );
      }

      if (Math.abs(computedTotalTva - createInvoiceDto.total_tva) > 0.01) {
        throw new BadRequestException(
          `totalTva mismatch: sent ${createInvoiceDto.total_tva}, computed ${computedTotalTva.toFixed(3)}`,
        );
      }

      const timbreFiscal = 1;
      const netAPayer = Number(createInvoiceDto.total_ttc) + timbreFiscal;

      const invoice = manager.create(Invoice, {
        bl_number: createInvoiceDto.bl_number,
        date: new Date(createInvoiceDto.date),
        commercial: createInvoiceDto.commercial,
        commercial_code: createInvoiceDto.commercial_code,
        sous_societe: createInvoiceDto.sous_societe,
        total_ht: createInvoiceDto.total_ht,
        total_tva: createInvoiceDto.total_tva,
        total_ttc: createInvoiceDto.total_ttc,
        timbre_fiscal: timbreFiscal,
        net_a_payer: netAPayer,
        status: INVOICE_STATUS.ACTIVE,
        customer,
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

      const is_overwrite =
        !!existingInvoice && createInvoiceDto.overwrite_existing;
      return {
        ...createdInvoice,
        message: is_overwrite,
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

  async updateInvoiceStatus(
    id: number,
    status: InvoiceStatusType,
  ): Promise<Invoice> {
    const invoice = await this.findInvoiceById(id);
    invoice.status = status;
    return await this.invoiceRepo.save(invoice);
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

    if (dto.date) {
      invoice.date = new Date(dto.date);
    }

    await this.invoiceRepo.save(invoice);

    return await this.findInvoiceById(id);
  }

  async deleteInvoice(id: number): Promise<void> {
    const invoice = await this.findInvoiceById(id);
    await this.invoiceRepo.remove(invoice);
  }
}
