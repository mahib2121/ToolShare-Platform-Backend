import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Brackets,
  DataSource,
  EntityManager,
  SelectQueryBuilder,
} from 'typeorm';

import { OrderList, OrderStatus } from '../renter/entity/orderlist.entity';
import { todayIn } from './booking-dates';

// "Single booking": a tool can only be held by one order on any given day.
// An order holds its tools while it is ACTIVE (paid), or APPROVED and still
// inside its payment window. PENDING requests hold nothing; when the owner
// approves one, the overlapping pending requests are rejected.
@Injectable()
export class BookingService {
  readonly timeZone: string;
  readonly paymentWindowHours: number;

  constructor(
    config: ConfigService,
    private readonly dataSource: DataSource,
  ) {
    this.timeZone = config.get<string>('APP_TIMEZONE') ?? 'Asia/Dhaka';
    this.paymentWindowHours = Number(
      config.get<string>('PAYMENT_WINDOW_HOURS') ?? 24,
    );
  }

  today(): string {
    return todayIn(this.timeZone);
  }

  paymentDeadline(from = new Date()): Date {
    return new Date(from.getTime() + this.paymentWindowHours * 3_600_000);
  }

  // Orders that already hold any of these tools on any of these days.
  // Each returned order carries only the overlapping tools.
  // Pass a transaction's manager to read inside that transaction.
  findBlockingOrders(
    toolIds: number[],
    start: string,
    end: string,
    excludeOrderId?: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<OrderList[]> {
    return this.overlapping(manager, toolIds, start, end, excludeOrderId)
      .andWhere(
        new Brackets((qb) =>
          qb
            .where('o.status = :active', { active: OrderStatus.ACTIVE })
            .orWhere(
              '(o.status = :approved AND (o.payment_due_at IS NULL OR o.payment_due_at > now()))',
              { approved: OrderStatus.APPROVED },
            ),
        ),
      )
      .getMany();
  }

  // Upcoming booked periods for one tool, for the frontend's date picker.
  async bookedDates(toolId: number) {
    const orders = await this.findBlockingOrders(
      [toolId],
      this.today(),
      '9999-12-31',
    );

    return orders
      .map(({ start_date, end_date }) => ({ start_date, end_date }))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
  }

  // Rejects pending requests that want the same tools on overlapping days.
  async rejectOverlappingPending(
    manager: EntityManager,
    toolIds: number[],
    start: string,
    end: string,
    excludeOrderId: number,
  ): Promise<number[]> {
    const pending = await this.overlapping(
      manager,
      toolIds,
      start,
      end,
      excludeOrderId,
    )
      .andWhere('o.status = :pending', { pending: OrderStatus.PENDING })
      .getMany();

    const ids = pending.map((order) => order.id);
    if (ids.length) {
      await manager.update(OrderList, ids, { status: OrderStatus.REJECTED });
    }
    return ids;
  }

  private overlapping(
    manager: EntityManager,
    toolIds: number[],
    start: string,
    end: string,
    excludeOrderId?: number,
  ): SelectQueryBuilder<OrderList> {
    const qb = manager
      .getRepository(OrderList)
      .createQueryBuilder('o')
      .innerJoinAndSelect('o.tools', 't', 't.id IN (:...toolIds)', { toolIds })
      .where('o.start_date < :end AND o.end_date > :start', { start, end });

    if (excludeOrderId) {
      qb.andWhere('o.id <> :excludeOrderId', { excludeOrderId });
    }
    return qb;
  }
}
