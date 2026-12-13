import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Renter } from './entity/renter.entity';
import { RenterController } from './renter.controller';
import { RenterService } from './renter.service';
import { OrderList } from './entity/orderlist.entity';
import { ToolEntity } from '../owner/entity/tool.entity';
import { OrderListService } from './orderlist.service';
import { BookingModule } from '../booking/booking.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Renter, OrderList, ToolEntity]),
    BookingModule,

  ],

  controllers: [RenterController],

  providers: [RenterService, OrderListService],

  exports: [RenterService, OrderListService],
})
export class RenterModule {}
