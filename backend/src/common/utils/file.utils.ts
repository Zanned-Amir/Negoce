import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as path from 'path';
import type { FileOptions } from 'src/modules/files/types/files.types';

export function generateFileName(file: Express.Multer.File): string {
  const hash = crypto.randomBytes(3).toString('hex');
  const ext = path.extname(file.originalname).toLowerCase();
  const baseName = path
    .basename(file.originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_') // sanitize
    .toLowerCase();

  return `${Date.now()}-${hash}-${baseName}${ext}`;
}

export function getFileOptions(
  file: Express.Multer.File,
  prefix?: string,
  entity_type = 'unknown',
  entity_id = 'unknown',
): FileOptions {
  const key = generateFileName(file);
  return {
    file,
    key: prefix ? `${prefix}/${key}` : key,
    file_name: key,
    entity_type,
    entity_id,
  };
}

export function getMultipleFileOptions(
  files: Express.Multer.File[],
  prefix?: string,
  entity_type = 'unknown',
  entity_id = 'unknown',
): FileOptions[] {
  return files.map((file) =>
    getFileOptions(file, prefix, entity_type, entity_id),
  );
}

export function createFileFilter(allowedExtensions: string[]) {
  // Build a regex dynamically from allowed extensions
  const regex = new RegExp(`\\.(${allowedExtensions.join('|')})$`, 'i');

  return (
    req: Request,
    file: Express.Multer.File,
    cb: (error: any, acceptFile: boolean) => void,
  ) => {
    if (!file.originalname || !regex.test(file.originalname)) {
      return cb(
        new BadRequestException(
          `File must be one of types: ${allowedExtensions.join(', ')}`,
        ),
        false,
      );
    }
    cb(null, true);
  };
}

export const filterImage = createFileFilter(['jpeg', 'jpg', 'png', 'gif']);
