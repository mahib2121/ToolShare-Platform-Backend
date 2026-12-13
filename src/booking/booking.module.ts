import { Module } from '@nestjs/common';

import { BookingScheduler } from './booking.scheduler';
import { BookingService } from './booking.service';

@Module({
  providers: [BookingService, BookingScheduler],
  exports: [BookingService],
})
export class BookingModule {}
