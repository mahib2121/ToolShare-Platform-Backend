import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ToolService } from './tool.service';
import { BookingService } from '../booking/booking.service';

@Controller('tools')
export class ToolController {
  constructor(
    private readonly toolService: ToolService,
    private readonly booking: BookingService,
  ) {}

  // GET http://localhost:7000/tools
  @Get()
  getPublicTools() {
    return this.toolService.getPublicTools();
  }

  // GET http://localhost:7000/tools/1/booked-dates
  // Periods from today on when the tool is taken: [{ start_date, end_date }].
  // end_date is the return day, so a new booking may start on it.
  @Get(':id/booked-dates')
  async getBookedDates(@Param('id', ParseIntPipe) id: number) {
    await this.toolService.getPublicToolById(id); // 404 unless listed
    return this.booking.bookedDates(id);
  }

  // GET http://localhost:7000/tools/1
  @Get(':id')
  getPublicToolById(@Param('id', ParseIntPipe) id: number) {
    return this.toolService.getPublicToolById(id);
  }
}
