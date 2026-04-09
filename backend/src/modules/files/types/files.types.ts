export interface FilesModuleOptions {
  provider: 's3' | 'minio' | 'rustfs';
}

export type FileOptions = {
  file: Express.Multer.File;
  file_name: string;
  entity_type: string;
  entity_id: string;
  key: string;
  metadata?: Record<string, any>;
  tags?: Record<string, string>;
};

export const FileEntityName = {
  user: 'user',
} as const;

export type FileEntityName =
  (typeof FileEntityName)[keyof typeof FileEntityName];

export const ENTITES_TYPES = {
  APP_CONFIG: 'app_config',
  USER: 'user',
  PRODUCT: 'product',
  CATEGORY: 'category',
  ORDER: 'order',
  INVOICE: 'invoice',
} as const;

export type EntityType = (typeof ENTITES_TYPES)[keyof typeof ENTITES_TYPES];
