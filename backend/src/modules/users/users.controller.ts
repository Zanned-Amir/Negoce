import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { Paginate } from 'nestjs-paginate';
import { OptionUserAdminDto, OptionUserDto } from './dto/option-user.dto';
import { CreateUserBulkDto, CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SuspendUserDto } from './dto/suspend.dto';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { User } from './entities/user.entity';
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get()
  async findUsers(
    @Paginate() query,
    @Query(
      new ValidationPipe({
        transform: true,
        whitelist: false,
        forbidNonWhitelisted: false,
      }),
    )
    dto: OptionUserAdminDto,
  ) {
    return await this.usersService.findUsers(query, dto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get('roles')
  async findRoles() {
    return await this.usersService.findRoles();
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.create] }])
  @Post()
  async createUser(@Body() createUserDto: CreateUserDto) {
    return await this.usersService.createUser(createUserDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.create] }])
  @Post('bulk')
  async createUsersBulk(@Body() createUserBulkDto: CreateUserBulkDto) {
    return await this.usersService.createUsersBulk(createUserBulkDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get(':id')
  async findUserById(
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: OptionUserDto,
  ) {
    return await this.usersService.findUserById(id, dto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @Patch(':id')
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return await this.usersService.updateUser(id, updateUserDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Delete('soft/:id')
  async softDeleteUser(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.softDeleteUser(id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.restore] }])
  @Post('restore/:id')
  async restoreUser(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.restoreUser(id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.suspend] }])
  @Post(':id/suspend')
  async suspendUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() suspendUserDto: SuspendUserDto,
  ) {
    return await this.usersService.suspendUser(id, suspendUserDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.unsuspend] }])
  @Post(':id/unsuspend')
  async unsuspendUser(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.unsuspendUser(id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @Post(':id/reset-password')
  async resetUserPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() resetUserPasswordDto: ResetUserPasswordDto,
  ) {
    return await this.usersService.resetUserPassword(id, resetUserPasswordDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Delete(':id')
  async deleteUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    return await this.usersService.deleteUser(id, user.id);
  }
}
