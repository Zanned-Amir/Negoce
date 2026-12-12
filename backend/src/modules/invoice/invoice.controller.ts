import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { InvoiceService } from './invoice.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { BulkInvoiceIdsDto, BulkInvoiceStatusDto } from './dto/bulk-invoice.dto';
import { UpdateInvoiceStatusDto } from './dto/update-status.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';

@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.create] }])
  @Post()
  async createInvoice(@Body() createInvoiceDto: CreateInvoiceDto) {
    return await this.invoiceService.createInvoice(createInvoiceDto);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get()
  async findInvoices(@Paginate() query: PaginateQuery) {
    return await this.invoiceService.findInvoices(query);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.delete] }])
  @Post('bulk/delete')
  async bulkDeleteInvoices(@Body() dto: BulkInvoiceIdsDto) {
    return await this.invoiceService.bulkDeleteInvoices(dto.ids);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.update] }])
  @Post('bulk/status')
  async bulkUpdateInvoiceStatus(@Body() dto: BulkInvoiceStatusDto) {
    return await this.invoiceService.bulkUpdateInvoiceStatus(
      dto.ids,
      dto.status,
    );
  }

  @Get('next-number')
  async getNextInvoiceNumber(@Query('date') date?: string) {
    return await this.invoiceService.getNextInvoiceNumber(date);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get(':id')
  async findInvoiceById(@Param('id', ParseIntPipe) id: number) {
    return await this.invoiceService.findInvoiceById(id);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.read] }])
  @Get('by-bl/:blNumber')
  async findInvoiceByBlNumber(@Param('blNumber') blNumber: string) {
    return await this.invoiceService.findInvoiceByBlNumber(blNumber);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.update] }])
  @Patch(':id/status')
  async updateInvoiceStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceStatusDto,
  ) {
    return await this.invoiceService.updateInvoiceStatus(id, dto.status);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.update] }])
  @Patch(':id')
  async updateInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return await this.invoiceService.updateInvoice(id, dto);
  }

  @Permissions([{ resource: RESSOURCE.invoice, actions: [ACTION.delete] }])
  @Delete(':id')
  async deleteInvoice(@Param('id', ParseIntPipe) id: number) {
    return await this.invoiceService.deleteInvoice(id);
  }
}
