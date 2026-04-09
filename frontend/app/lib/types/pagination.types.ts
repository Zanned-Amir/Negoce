export type PaginatedMeta = {
  itemsPerPage: number;
  totalItems: number;
  currentPage: number;
  totalPages: number;
  sortBy: [string, "ASC" | "DESC"][];
};

export type PaginatedLinks = {
  current: string;
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
};

export type PaginatedResponse<T> = {
  data: T[];
  meta: PaginatedMeta;
  links: PaginatedLinks;
};

export type ApiResponse<T> = {
  data: T;
  server_meta: {
    success: boolean;
    statusCode: number;
    timestamp: string;
  };
};
