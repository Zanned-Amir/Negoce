import { Module } from '@nestjs/common';
import { InvoiceController } from './invoice.controller';
import { Invoice } from './entities/invoice.entity';
import { ProductsModule } from '../products/products.module';
import { CustomersModule } from '../customers/customers.module';
import { InvoiceItem } from './entities/invoice-item.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvoiceService } from './invoice.service';
import { Customer } from '../customers/entities/customers.entity';
import { Product } from '../products/entities/product.entity';
import { AppConfigModule } from '../app-config/app-config.module';
@Module({
  imports: [
    TypeOrmModule.forFeature([Invoice, InvoiceItem, Customer, Product]),
    CustomersModule,
    ProductsModule,
    AppConfigModule,
  ],
  providers: [InvoiceService],
  controllers: [InvoiceController],
})
export class InvoiceModule {}
