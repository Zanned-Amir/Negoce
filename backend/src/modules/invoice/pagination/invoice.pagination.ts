import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { Invoice } from '../entities/invoice.entity';

export const invoicePaginationConfig: PaginateConfig<Invoice> = {
  sortableColumns: [
    'id',
    'bl_number',
    'date',
    'status',
    'total_ht',
    'total_tva',
    'total_ttc',
    'created_at',
    'updated_at',
  ],
  searchableColumns: ['bl_number', 'commercial', 'commercial_code'],
  defaultSortBy: [['created_at', 'DESC']],
  filterableColumns: {
    id: [FilterOperator.EQ, FilterOperator.IN],
    status: [FilterOperator.EQ, FilterOperator.IN],
    customer_id: [FilterOperator.EQ, FilterOperator.IN],
    bl_number: [FilterOperator.EQ, FilterOperator.ILIKE],
    date: [
      FilterOperator.EQ,
      FilterOperator.GTE,
      FilterOperator.LTE,
      FilterOperator.BTW,
    ],
    total_ht: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    total_tva: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    total_ttc: [FilterOperator.EQ, FilterOperator.GTE, FilterOperator.LTE],
    created_at: [FilterOperator.GTE, FilterOperator.LTE],
    updated_at: [FilterOperator.GTE, FilterOperator.LTE],
    deleted_at: [FilterOperator.GTE, FilterOperator.LTE],
  },
  maxLimit: 100,
  relations: ['customer', 'items', 'items.product'],
};
