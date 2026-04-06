import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserSettings } from './entities/user-settings.entity';
import { Role } from './entities/role.entity';
import { User } from './entities/user.entity';
import { BullModule } from '@nestjs/bullmq';
import { EMAIL_QUEUE } from '../email/types/email.types';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Role, UserSettings]),
    BullModule.registerQueue({
      name: EMAIL_QUEUE,
    }),
  ],
  providers: [UsersService],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
