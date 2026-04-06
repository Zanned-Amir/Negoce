import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { PaymentTransaction } from '../entities/transaction.entity';
import { Invoice } from '../entities/invoice.entity';

export const transactionPaginationConfig: PaginateConfig<PaymentTransaction> = {
  sortableColumns: ['created_at', 'updated_at', 'amount'],
  searchableColumns: ['payment_id', 'currency'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ],
    user_id: [FilterOperator.EQ],
    payment_provider: [FilterOperator.EQ],
    payment_id: [FilterOperator.EQ, FilterOperator.ILIKE],
    amount: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    currency: [FilterOperator.EQ, FilterOperator.ILIKE],
    status: [FilterOperator.EQ],
    description: [FilterOperator.EQ, FilterOperator.ILIKE],
    'user.id': [FilterOperator.EQ],
    'user.email': [FilterOperator.EQ, FilterOperator.ILIKE],
  },
  maxLimit: 100,
  relations: ['user', 'invoice'],
};

export const invoicePaginationConfig: PaginateConfig<Invoice> = {
  sortableColumns: ['created_at', 'updated_at', 'total_amount', 'due_date'],
  searchableColumns: ['description', 'currency'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ],
    user_id: [FilterOperator.EQ],
    transaction_id: [FilterOperator.EQ],
    description: [FilterOperator.EQ, FilterOperator.ILIKE],
    currency: [FilterOperator.EQ, FilterOperator.ILIKE],
    total_amount: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    due_date: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    status: [FilterOperator.EQ, FilterOperator.ILIKE],
    'user.id': [FilterOperator.EQ],
    'user.email': [FilterOperator.EQ, FilterOperator.ILIKE],
    'transaction.payment_id': [FilterOperator.EQ, FilterOperator.ILIKE],
  },
  maxLimit: 100,
};
