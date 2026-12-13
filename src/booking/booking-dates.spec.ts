import {
  checkoutExpiry,
  daysBetween,
  toDateOnly,
  todayIn,
} from './booking-dates';

describe('booking dates', () => {
  it('normalizes dates and rejects impossible ones', () => {
    expect(toDateOnly('2026-12-20')).toBe('2026-12-20');
    expect(toDateOnly('2026-12-20T18:30:00.000Z')).toBe('2026-12-20');
    expect(toDateOnly('2026-02-31')).toBeNull();
    expect(toDateOnly('20-12-2026')).toBeNull();
  });

  it('counts rental days, return day excluded', () => {
    expect(daysBetween('2026-12-20', '2026-12-21')).toBe(1);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    // across a DST change elsewhere still whole days
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
  });

  it("uses the app's time zone for today", () => {
    // 20:00 UTC on the 13th is already the 14th in Dhaka (UTC+6)
    const now = new Date('2026-12-13T20:00:00Z');
    expect(todayIn('Asia/Dhaka', now)).toBe('2026-12-14');
    expect(todayIn('UTC', now)).toBe('2026-12-13');
  });

  describe('checkoutExpiry', () => {
    const now = new Date('2026-12-13T10:00:00Z');
    const inMinutes = (m: number) => new Date(now.getTime() + m * 60_000);

    it('uses the payment deadline when Stripe allows it', () => {
      expect(checkoutExpiry(inMinutes(120), now)).toEqual(inMinutes(120));
    });

    it('waits at least 31 minutes (Stripe minimum is 30)', () => {
      expect(checkoutExpiry(inMinutes(5), now)).toEqual(inMinutes(31));
    });

    it('stays under Stripe’s 24-hour maximum', () => {
      expect(checkoutExpiry(inMinutes(48 * 60), now)).toEqual(
        inMinutes(23 * 60),
      );
    });
  });
});
