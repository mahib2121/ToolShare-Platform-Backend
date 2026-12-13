import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';

import { BookingService } from '../booking/booking.service';
import { ToolEntity } from '../owner/entity/tool.entity';
import { OrderList } from './entity/orderlist.entity';
import { Renter } from './entity/renter.entity';
import { OrderListService } from './orderlist.service';

describe('OrderListService.create (single booking)', () => {
  const tools = [
    { id: 1, rental_price_per_day: '100.00' },
    { id: 2, rental_price_per_day: '50.00' },
  ] as unknown as ToolEntity[];

  let orderRepo: { create: jest.Mock; save: jest.Mock };
  let toolRepo: { find: jest.Mock };
  let renterRepo: { exists: jest.Mock };
  let booking: { today: jest.Mock; findBlockingOrders: jest.Mock };
  let service: OrderListService;

  beforeEach(() => {
    orderRepo = {
      create: jest.fn((data: object) => data),
      save: jest.fn((data: object) => Promise.resolve({ id: 10, ...data })),
    };
    toolRepo = { find: jest.fn().mockResolvedValue(tools) };
    renterRepo = { exists: jest.fn().mockResolvedValue(true) };
    booking = {
      today: jest.fn().mockReturnValue('2026-12-13'),
      findBlockingOrders: jest.fn().mockResolvedValue([]),
    };
    service = new OrderListService(
      orderRepo as unknown as Repository<OrderList>,
      toolRepo as unknown as Repository<ToolEntity>,
      renterRepo as unknown as Repository<Renter>,
      booking as unknown as BookingService,
    );
  });

  const order = (start: string, end: string, tool_ids = [1, 2]) =>
    service.create(7, { tool_ids, start_date: start, end_date: end });

  it('creates a pending order with days and price from the dates', async () => {
    const saved = await order('2026-12-20', '2026-12-23');

    expect(saved).toMatchObject({
      renter_id: 7,
      start_date: '2026-12-20',
      end_date: '2026-12-23',
      duration_days: 3,
      total_amount: 450,
      status: 'pending',
    });
    expect(booking.findBlockingOrders).toHaveBeenCalledWith(
      [1, 2],
      '2026-12-20',
      '2026-12-23',
    );
  });

  it('refuses dates that another order already holds', async () => {
    booking.findBlockingOrders.mockResolvedValue([
      { id: 3, tools: [{ id: 2 }] },
    ]);

    await expect(order('2026-12-20', '2026-12-23')).rejects.toThrow(
      new ConflictException('Tool(s) already booked for these dates: 2'),
    );
    expect(orderRepo.save).not.toHaveBeenCalled();
  });

  it('refuses a start date in the past', async () => {
    await expect(order('2026-12-12', '2026-12-15')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses an end date that is not after the start date', async () => {
    await expect(order('2026-12-20', '2026-12-20')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses tools that are missing or not approved by an admin', async () => {
    toolRepo.find.mockResolvedValue([tools[0]]);

    await expect(order('2026-12-20', '2026-12-21')).rejects.toThrow(
      new NotFoundException('Tool(s) not found or not open for rent: 2'),
    );
  });
});
