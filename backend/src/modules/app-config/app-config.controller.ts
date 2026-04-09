import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { AppConfigService } from './app-config.service';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { Public } from 'src/common/decorator/public.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { FileInterceptor } from '@nestjs/platform-express';
import { filterImage } from 'src/common/utils/file.utils';
import { MAX_FILE_SIZE } from '../files/constant/files.constant';

@Controller('config')
export class AppConfigController {
  constructor(private readonly appConfigService: AppConfigService) {}

  @Permissions([{ resource: RESSOURCE.app_config, actions: [ACTION.read] }])
  @Get()
  async getConfig() {
    return this.appConfigService.getConfig();
  }

  @Public()
  @Get('p')
  async getPublicConfig() {
    return this.appConfigService.getPublicConfig();
  }

  @Permissions([{ resource: RESSOURCE.app_config, actions: [ACTION.update] }])
  @Patch()
  async updateConfig(@Body() dto: UpdateAppConfigDto) {
    return await this.appConfigService.updateConfig(dto);
  }

  @Permissions([{ resource: RESSOURCE.app_config, actions: [ACTION.update] }])
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  @Patch('logo/upload')
  async uploadLogo(@UploadedFile() file: Express.Multer.File) {
    return await this.appConfigService.setCompLogo(file);
  }

  @Delete('logo')
  @Permissions([{ resource: RESSOURCE.app_config, actions: [ACTION.update] }])
  async deleteLogo() {
    return await this.appConfigService.deleteCompLogo();
  }
}
