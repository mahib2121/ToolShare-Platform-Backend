import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ToolController } from './tool.controller';
import { ToolService } from './tool.service';

import { ToolEntity } from '../owner/entity/tool.entity';
import { BookingModule } from '../booking/booking.module';

@Module({
  imports: [TypeOrmModule.forFeature([ToolEntity]), BookingModule],

  controllers: [ToolController],

  providers: [ToolService],

  exports: [ToolService],
})
export class ToolModule {}
