import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesService } from './files.service';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  filterImage,
  getMultipleFileOptions,
} from 'src/common/utils/file.utils';
import type { FileDto } from './dto/file.dto';
import { MAX_FILE_SIZE, MAX_FILES_COUNT } from './constant/files.constant';

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get('urls')
  async getFilesUrls(@Body() dto: FileDto) {
    return await this.filesService.getFilesUrls(dto.file_ids);
  }

  @Get()
  async getFiles(@Paginate() query: PaginateQuery) {
    return await this.filesService.getFiles(query);
  }

  @Get(':id')
  async getFileById(@Param('id', ParseIntPipe) id: number) {
    return await this.filesService.getFileById(id);
  }

  @Post('upload')
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES_COUNT, {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  async uploadFiles(@UploadedFiles() files: Express.Multer.File[]) {
    const filesOptions = getMultipleFileOptions(files, 'admin/uploads');

    return await this.filesService.createFilesWithUrls(filesOptions);
  }

  @Delete()
  async deleteFiles(@Body() dto: FileDto) {
    return await this.filesService.deleteFilesByIds(dto.file_ids);
  }
}
