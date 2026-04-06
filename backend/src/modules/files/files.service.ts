import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, type QueryRunner, Repository } from 'typeorm';
import { FileReference } from './entities/file.entity';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import {
  S3_CLIENT,
  S3_PRESIGNED_URL_EXPIRATION,
} from './constant/files.constant';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
  PutObjectTaggingCommand,
  GetObjectTaggingCommand,
  DeleteObjectTaggingCommand,
} from '@aws-sdk/client-s3';
import type { FileOptions } from './types/files.types';
import { ConfigService } from '@nestjs/config';
import { filesPaginationConfig } from './pagination/files.pagination';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class FilesService {
  private readonly bucket: string;
  private readonly logger = new Logger(FilesService.name);

  constructor(
    @InjectRepository(FileReference)
    private readonly fileRepository: Repository<FileReference>,
    private readonly configService: ConfigService,
    @Inject(S3_CLIENT) private readonly s3Client: S3Client,
    private readonly dataSource: DataSource,
  ) {
    this.bucket = this.configService.getOrThrow<string>('S3_BUCKET');
  }

  // ─────────────────────────────────────────────
  // CREATE
  // ─────────────────────────────────────────────

  async createFile(
    file: FileOptions,
    queryRunner: QueryRunner,
  ): Promise<FileReference> {
    const {
      file: multerFile,
      key,
      metadata,
      tags,
      entity_type,
      entity_id,
    } = file;
    const { mimetype, buffer, originalname } = multerFile;

    await this.uploadToS3(key, buffer, mimetype, metadata);

    try {
      return await queryRunner.manager.save(FileReference, {
        file_name: file.file_name,
        original_name: originalname,
        path: key,
        content_type: mimetype,
        size_bytes: multerFile.size,
        metadata,
        tags,
        entity_type,
        entity_id,
      });
    } catch (error) {
      // DB failed → rollback S3
      await this.deleteFromS3(key);
      throw error;
    }
  }

  async createFiles(
    files: FileOptions[],
    queryRunner: QueryRunner,
  ): Promise<FileReference[]> {
    const uploadedKeys: string[] = [];

    try {
      // 1. Upload all to S3 in parallel, track uploaded keys
      await Promise.all(
        files.map(async ({ file: multerFile, key, metadata }) => {
          await this.uploadToS3(
            key,
            multerFile.buffer,
            multerFile.mimetype,
            metadata,
          );
          uploadedKeys.push(key);
        }),
      );

      // 2. Prepare entities
      const filesToSave = files.map(
        ({
          file: multerFile,
          key,
          metadata,
          tags,
          file_name,
          entity_type,
          entity_id,
        }) =>
          queryRunner.manager.create(FileReference, {
            file_name: file_name,
            original_name: multerFile.originalname,
            path: key,
            content_type: multerFile.mimetype,
            size_bytes: multerFile.size,
            metadata,
            tags,
            entity_type,
            entity_id,
          }),
      );

      // 3. Save to DB (transactional)
      return await queryRunner.manager.save(FileReference, filesToSave);
    } catch (error) {
      // DB failed or partial S3 upload → rollback all uploaded S3 files
      if (uploadedKeys.length > 0) {
        this.logger.warn(`Rolling back ${uploadedKeys.length} S3 uploads...`);
        await Promise.allSettled(
          uploadedKeys.map((key) => this.deleteFromS3(key)),
        );
      }
      throw error;
    }
  }

  async createFilesWithUrls(files: FileOptions[]) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const createdFiles = await this.createFiles(files, queryRunner);
      const fileIds = createdFiles.map((f) => f.id);
      await queryRunner.commitTransaction();
      return await this.getFilesUrls(fileIds);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteFilesByIds(file_ids: number[]): Promise<{ count: number }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const result = await this.deleteFiles(file_ids, queryRunner);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ─────────────────────────────────────────────
  // DELETE
  // ─────────────────────────────────────────────

  async deleteFile(file_id: number, queryRunner: QueryRunner): Promise<void> {
    const file = await queryRunner.manager.findOneBy(FileReference, {
      id: file_id,
    });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    // 1. Soft delete in DB first (transactional)
    await queryRunner.manager.delete(FileReference, { id: file_id });

    // 2. Delete from S3 (outside transaction)
    const result = await Promise.allSettled([this.deleteFromS3(file.path)]);

    if (result[0].status === 'rejected') {
      this.logger.error(
        `S3 delete failed for key "${file.path}" — manual cleanup required`,
        result[0].reason,
      );
    }
  }

  async deleteFiles(
    file_ids: number[],
    queryRunner: QueryRunner,
  ): Promise<{ count: number }> {
    const files = await queryRunner.manager.find(FileReference, {
      where: { id: In(file_ids) },
    });

    if (files.length !== file_ids.length) {
      const foundIds = files.map((f) => f.id);
      const missing = file_ids.filter((id) => !foundIds.includes(id));
      throw new NotFoundException(
        `Files not found for IDs: [${missing.join(', ')}]`,
      );
    }

    // 1. Delete from DB first (transactional)
    await queryRunner.manager.delete(FileReference, { id: In(file_ids) });

    // 2. Delete from S3 in parallel (outside transaction)
    const results = await Promise.allSettled(
      files.map((file) => this.deleteFromS3(file.path)),
    );

    // 3. Log S3 failures for manual cleanup or async retry
    const failed = results
      .map((r, i) => ({ result: r, file: files[i] }))
      .filter(({ result }) => result.status === 'rejected');

    if (failed.length > 0) {
      this.logger.error(
        `S3 delete failed for ${failed.length}/${files.length} files — manual cleanup required`,
        failed.map(({ file, result }) => ({
          id: file.id,
          key: file.path,
          reason: (result as PromiseRejectedResult).reason,
        })),
      );
    }

    return { count: files.length };
  }

  // ─────────────────────────────────────────────
  // READ
  // ─────────────────────────────────────────────

  async getFiles(query: PaginateQuery) {
    return await paginate(query, this.fileRepository, filesPaginationConfig);
  }

  async getFileById(file_id: number): Promise<FileReference> {
    const file = await this.fileRepository.findOneBy({ id: file_id });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    return file;
  }

  async getFilesUrls(
    file_ids: number[],
  ): Promise<{ id: number; url: string }[]> {
    const files = await this.fileRepository.find({
      where: { id: In(file_ids) },
      select: ['id', 'path'],
    });

    return await Promise.all(
      files.map(async (file) => ({
        id: file.id,
        url: await this.getPresignedUrl(file.path),
      })),
    );
  }

  async getFileUrlsByEntity(
    entity_type: string,
    entity_id: string,
  ): Promise<{ id: number; url: string }[]> {
    const files = await this.fileRepository.find({
      where: { entity_type, entity_id },
      select: ['id', 'path'],
    });

    return await Promise.all(
      files.map(async (file) => ({
        id: file.id,
        url: await this.getPresignedUrl(file.path),
      })),
    );
  }

  async getFileUrlById(file_id: number): Promise<{ id: number; url: string }> {
    const file = await this.fileRepository.findOneBy({ id: file_id });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    return {
      id: file.id,
      url: await this.getPresignedUrl(file.path),
    };
  }

  // ─────────────────────────────────────────────
  // PRIVATE HELPERS
  // ─────────────────────────────────────────────

  private async uploadToS3(
    key: string,
    buffer: Buffer,
    mimetype: string,
    metadata?: Record<string, string>,
    tags?: Record<string, string>,
  ): Promise<void> {
    // SDK v3 throws automatically on failure — no manual status check needed
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimetype,
        ACL: 'private',
        Metadata: metadata,
        Tagging: tags ? this.buildS3Tags(tags) : undefined,
      }),
    );
  }

  private async deleteFromS3(key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  private async getPresignedUrl(key: string): Promise<string> {
    return await getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: S3_PRESIGNED_URL_EXPIRATION },
    );
  }

  private async getObjectTags(key: string): Promise<Record<string, string>> {
    const result = await this.s3Client.send(
      new GetObjectTaggingCommand({ Bucket: this.bucket, Key: key }),
    );

    return Object.fromEntries(
      result.TagSet?.map(({ Key, Value }) => [Key, Value]) ?? [],
    );
  }

  private async setObjectTags(key: string, tags: Record<string, string>) {
    return await this.s3Client.send(
      new PutObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
        Tagging: {
          TagSet: Object.entries(tags).map(([Key, Value]) => ({ Key, Value })),
        },
      }),
    );
  }

  private async deleteObjectTags(key: string) {
    return await this.s3Client.send(
      new DeleteObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  private buildS3Tags(tags?: Record<string, string>): string {
    if (!tags) return '';
    return Object.entries(tags)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
  }
}
