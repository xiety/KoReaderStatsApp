import dayjs from 'dayjs/esm';
import isoWeek from 'dayjs/esm/plugin/isoWeek';
import isLeapYear from 'dayjs/esm/plugin/isLeapYear';

dayjs.extend(isoWeek);
dayjs.extend(isLeapYear);

export { dayjs };

export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 3600;
export const MS_PER_DAY = 86_400_000;

export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function toDateKey(date: Date): string {
  return dayjs(date).format('YYYY-MM-DD');
}

export function toMonthKey(date: Date): string {
  return dayjs(date).format('YYYY-MM');
}

export function parseDateKey(key: string): Date {
  const parsed = dayjs(key);
  return parsed.isValid() ? parsed.startOf('day').toDate() : new Date(key);
}

export function getMonBasedWeekday(date: Date): number {
  return dayjs(date).isoWeekday() - 1;
}

export function getMondayTimestamp(date: Date): number {
  return dayjs(date).startOf('isoWeek').valueOf();
}

export function getDaysInYear(year: number): number {
  return dayjs(new Date(year, 0, 1)).isLeapYear() ? 366 : 365;
}

export function diffCalendarDays(start: Date, end: Date): number {
  return dayjs(end).startOf('day').diff(dayjs(start).startOf('day'), 'day');
}

export function offsetNoonDate(date: Date, dayOffset = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, 12, 0, 0);
}
