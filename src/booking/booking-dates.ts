// Rental dates are plain calendar days ('YYYY-MM-DD'), as Postgres `date`
// columns store them. A rental runs from start_date up to end_date, which is
// the return day, so back-to-back bookings (end = next start) don't overlap.

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})/;
const DAY_MS = 24 * 60 * 60 * 1000;

// Accepts '2026-12-20' or a full ISO string; returns '2026-12-20' or null.
export function toDateOnly(value: string): string | null {
  const match = DATE_ONLY.exec(value ?? '');
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  // Rejects dates like 2026-02-31
  if (date.getUTCMonth() !== +m - 1 || date.getUTCDate() !== +d) return null;
  return `${y}-${m}-${d}`;
}

// Today's date in the given time zone, as 'YYYY-MM-DD'.
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
}

export function daysBetween(start: string, end: string): number {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      DAY_MS,
  );
}

// Stripe Checkout sessions must expire between 30 minutes and 24 hours from
// creation. Aim for the order's payment deadline, kept inside that range.
export function checkoutExpiry(paymentDueAt: Date, now = new Date()): Date {
  const min = now.getTime() + 31 * 60 * 1000;
  const max = now.getTime() + 23 * 60 * 60 * 1000;
  return new Date(Math.min(Math.max(paymentDueAt.getTime(), min), max));
}
