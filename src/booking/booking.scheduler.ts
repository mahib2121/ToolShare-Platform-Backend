import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, EntityManager } from 'typeorm';

import { BookingService } from './booking.service';

type UpdateResult<T = unknown> = [T[], number];

// Keeps orders and tools in step with the calendar. The booking rules are
// enforced when orders are created, approved and paid, so a missed run
// (e.g. while Render's free tier is asleep) breaks nothing; this tidies up.
@Injectable()
export class BookingScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(BookingScheduler.name);
  private running = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly booking: BookingService,
  ) {}

  // Catch up straight away after a restart or cold start.
  onApplicationBootstrap() {
    void this.run();
  }

  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'booking-maintenance' })
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;

    try {
      const today = this.booking.today();

      const summary = await this.dataSource.transaction(async (manager) => ({
        expiredUnpaid: await this.expireUnpaidOrders(manager),
        expiredRequests: await this.expireUnansweredRequests(manager, today),
        completed: await this.completeFinishedRentals(manager, today),
        toolsUpdated: await this.syncToolAvailability(manager, today),
      }));

      if (Object.values(summary).some((count) => count > 0)) {
        this.logger.log(`Booking maintenance: ${JSON.stringify(summary)}`);
      }
    } catch (error) {
      this.logger.error('Booking maintenance failed', (error as Error).stack);
    } finally {
      this.running = false;
    }
  }

  // APPROVED but not paid in time: release the dates.
  private async expireUnpaidOrders(manager: EntityManager): Promise<number> {
    // Orders approved before payment deadlines existed get one now
    await manager.query(
      `UPDATE order_list
          SET payment_due_at = updated_at + make_interval(hours => $1)
        WHERE status = 'approved' AND payment_due_at IS NULL`,
      [this.booking.paymentWindowHours],
    );

    const [rows] = await manager.query<UpdateResult<{ id: number }>>(
      `UPDATE order_list o
          SET status = 'expired', updated_at = now()
        WHERE o.status = 'approved'
          AND o.payment_due_at < now()
          AND NOT EXISTS (
            SELECT 1 FROM payment p
             WHERE p.order_id = o.id AND p.status = 'paid')
       RETURNING o.id`,
    );

    const ids = rows.map((row) => row.id);
    if (ids.length) {
      await manager.query(
        `UPDATE payment SET status = 'cancelled', updated_at = now()
          WHERE order_id = ANY($1) AND status = 'pending'`,
        [ids],
      );
    }
    return ids.length;
  }

  // The owner never answered and the start date has passed.
  private async expireUnansweredRequests(
    manager: EntityManager,
    today: string,
  ): Promise<number> {
    const [, count] = await manager.query<UpdateResult>(
      `UPDATE order_list SET status = 'expired', updated_at = now()
        WHERE status = 'pending' AND start_date < $1::date`,
      [today],
    );
    return count;
  }

  // Paid rentals whose return day has passed.
  private async completeFinishedRentals(
    manager: EntityManager,
    today: string,
  ): Promise<number> {
    const [, count] = await manager.query<UpdateResult>(
      `UPDATE order_list SET status = 'completed', updated_at = now()
        WHERE status = 'active' AND end_date < $1::date`,
      [today],
    );
    return count;
  }

  // is_available means "not out on rent today". It is for display only:
  // bookings are checked by date, so a tool rented this week can still be
  // booked for next week.
  private async syncToolAvailability(
    manager: EntityManager,
    today: string,
  ): Promise<number> {
    const [, count] = await manager.query<UpdateResult>(
      `UPDATE tool t
          SET is_available = NOT busy.rented
         FROM (
           SELECT t2.id, EXISTS (
             SELECT 1 FROM order_tools ot
               JOIN order_list o ON o.id = ot.order_id
              WHERE ot.tool_id = t2.id
                AND o.status = 'active'
                AND o.start_date <= $1::date
                AND o.end_date >= $1::date
           ) AS rented
           FROM tool t2
         ) busy
        WHERE busy.id = t.id AND t.is_available = busy.rented`,
      [today],
    );
    return count;
  }
}
