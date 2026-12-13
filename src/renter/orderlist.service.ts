import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { OrderList, OrderStatus } from './entity/orderlist.entity';

import { ToolEntity, ToolStatus } from '../owner/entity/tool.entity';
import { Renter } from './entity/renter.entity';

import { CreateOrderListDto } from './dto/create-orderlist.dto';
import { BookingService } from '../booking/booking.service';
import { daysBetween, toDateOnly } from '../booking/booking-dates';

@Injectable()
export class OrderListService {
  constructor(
    @InjectRepository(OrderList)
    private readonly orderRepository: Repository<OrderList>,

    @InjectRepository(ToolEntity)
    private readonly toolRepository: Repository<ToolEntity>,

    @InjectRepository(Renter)
    private readonly renterRepository: Repository<Renter>,

    private readonly booking: BookingService,
  ) {}

  // CREATE ORDER (a rental request; the owner approves or rejects it)
  async create(renterId: number, dto: CreateOrderListDto) {
    const { tool_ids, message } = dto;

    if (!tool_ids?.length) {
      throw new BadRequestException('At least one tool_id is required');
    }

    // Dates
    const start = toDateOnly(dto.start_date);
    const end = toDateOnly(dto.end_date);

    if (!start) throw new BadRequestException('Invalid start_date');
    if (!end) throw new BadRequestException('Invalid end_date');

    if (start < this.booking.today()) {
      throw new BadRequestException('start_date cannot be in the past');
    }

    if (end <= start) {
      throw new BadRequestException('end_date must be after start_date');
    }

    const durationDays = daysBetween(start, end);

    // Renter
    const renterExists = await this.renterRepository.exists({
      where: { renterId },
    });

    if (!renterExists) {
      throw new NotFoundException('Renter not found');
    }

    // Tools: must exist and be approved by an admin
    const uniqueToolIds = [...new Set(tool_ids)];

    const tools = await this.toolRepository.find({
      where: {
        id: In(uniqueToolIds),
        status: ToolStatus.APPROVED,
      },
    });

    if (tools.length !== uniqueToolIds.length) {
      const found = new Set(tools.map((tool) => tool.id));
      const missing = uniqueToolIds.filter((id) => !found.has(id));

      throw new NotFoundException(
        `Tool(s) not found or not open for rent: ${missing.join(', ')}`,
      );
    }

    // Single booking: no tool can be held by another order on these days
    const blocking = await this.booking.findBlockingOrders(
      uniqueToolIds,
      start,
      end,
    );

    if (blocking.length) {
      const bookedIds = [
        ...new Set(blocking.flatMap((o) => o.tools.map((t) => t.id))),
      ];

      throw new ConflictException(
        `Tool(s) already booked for these dates: ${bookedIds.join(', ')}`,
      );
    }

    // Price
    let totalAmount = 0;

    for (const tool of tools) {
      const pricePerDay = Number(tool.rental_price_per_day);

      if (isNaN(pricePerDay)) {
        throw new BadRequestException(
          `Invalid rental price for tool ID ${tool.id}`,
        );
      }

      totalAmount += pricePerDay * durationDays;
    }

    const order = this.orderRepository.create({
      renter_id: renterId,
      tools,
      start_date: start,
      end_date: end,
      duration_days: durationDays,
      total_amount: totalAmount,
      status: OrderStatus.PENDING,
      message: message ?? null,
    });

    return this.orderRepository.save(order);
  }

  // GET MY ORDERS
  async getMyOrders(renterId: number) {
    return this.orderRepository.find({
      where: {
        renter_id: renterId,
      },

      relations: {
        tools: true,
        renter: true,
      },

      order: {
        created_at: 'DESC',
      },
    });
  }
}
