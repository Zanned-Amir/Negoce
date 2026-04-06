import { Body, Controller, Get, Patch } from '@nestjs/common';
import { AppConfigService } from './app-config.service';
import { UpdateAppConfigDto } from './dto/update-app-config.dto';
import { Public } from 'src/common/decorator/public.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { Permissions } from 'src/common/decorator/permissions.decorator';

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
}
