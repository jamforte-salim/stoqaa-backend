import { ManagerReportPeriod } from '@app/dto';

export interface PeriodRange {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
  label: string;
}

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export function resolvePeriodRange(
  period: ManagerReportPeriod,
  ref = new Date(),
): PeriodRange {
  const end = new Date(ref);
  let start: Date;
  let previousStart: Date;
  let previousEnd: Date;
  let label: string;

  switch (period) {
    case ManagerReportPeriod.ALL: {
      start = new Date(0);
      previousStart = new Date(0);
      previousEnd = new Date(end);
      label = 'All time';
      break;
    }
    case ManagerReportPeriod.WEEKLY: {
      start = startOfWeek(end);
      previousEnd = new Date(start);
      previousStart = new Date(previousEnd);
      previousStart.setDate(previousStart.getDate() - 7);
      label = formatRangeLabel(start, end);
      break;
    }
    case ManagerReportPeriod.MONTHLY: {
      start = new Date(end.getFullYear(), end.getMonth(), 1);
      previousEnd = new Date(start);
      previousStart = new Date(end.getFullYear(), end.getMonth() - 1, 1);
      label = end.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      break;
    }
    default: {
      start = startOfDay(end);
      previousEnd = new Date(start);
      previousStart = new Date(start);
      previousStart.setDate(previousStart.getDate() - 1);
      label = 'Today';
      break;
    }
  }

  return { start, end, previousStart, previousEnd, label };
}

export function periodToDays(period: ManagerReportPeriod): number {
  switch (period) {
    case ManagerReportPeriod.ALL:
      return 365;
    case ManagerReportPeriod.WEEKLY:
      return 7;
    case ManagerReportPeriod.MONTHLY:
      return 30;
    default:
      return 1;
  }
}

export function percentChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export function dayAbbreviation(date: Date): string {
  return DAY_LABELS[date.getDay()];
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatRangeLabel(from: Date, to: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${from.toLocaleDateString('en-US', opts)} - ${to.toLocaleDateString('en-US', opts)}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x;
}

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case 'CASH':
      return 'Cash';
    case 'BANK_TRANSFER':
      return 'Transfer';
    case 'CARD':
      return 'Debit Card';
    case 'SPLIT':
      return 'Split';
    default:
      return method;
  }
}

/** Accountant UI uses "POS" instead of "Debit Card". */
export function paymentMethodLabelAccountant(method: string): string {
  if (method === 'CARD') return 'POS';
  return paymentMethodLabel(method);
}
