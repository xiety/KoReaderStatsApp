import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE, dayjs } from './date.utils';

export type DateFormatPreset = 'date' | 'short' | 'month' | 'monthLong' | 'monthShort' | 'time';

const DATE_FORMAT_PATTERNS: Record<DateFormatPreset, string> = {
  date: 'MMM D, YYYY',
  short: 'MMM D',
  month: 'MMM YY',
  monthLong: 'MMMM YYYY',
  monthShort: 'MMM',
  time: 'HH:mm'
};

export function formatDate(date: Date | string | number, preset: DateFormatPreset = 'date'): string {
  return dayjs(date).format(DATE_FORMAT_PATTERNS[preset]);
}

export function formatDateRange(
  start: Date | string | number | null,
  end: Date | string | number | null,
  preset: DateFormatPreset = 'short'
): string {
  if (!start || !end) return '';
  const startLabel = formatDate(start, preset);
  const endLabel = formatDate(end, preset);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

const numberFormatterCache = new Map<number, Intl.NumberFormat>();

function getNumberFormatter(fractionDigits: number): Intl.NumberFormat {
  let formatter = numberFormatterCache.get(fractionDigits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      minimumIntegerDigits: 1,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
      useGrouping: true
    });
    numberFormatterCache.set(fractionDigits, formatter);
  }
  return formatter;
}

export function formatNumber(value: number, fractionDigits = 0): string {
  return getNumberFormatter(fractionDigits)
    .formatToParts(value)
    .map(part => (part.type === 'group' ? ' ' : part.value))
    .join('');
}

export function formatMinutes(minutes: number): string {
  return `${formatNumber(Math.round(minutes))}m`;
}

export function formatHours(hours: number): string {
  return `${formatNumber(hours, 1)}h`;
}

export function formatMinutesFromSeconds(totalSeconds: number): string {
  return formatMinutes(totalSeconds / SECONDS_PER_MINUTE);
}

export function formatHoursFromSeconds(totalSeconds: number): string {
  return formatHours(totalSeconds / SECONDS_PER_HOUR);
}

export function formatDuration(totalSeconds: number): string {
  return totalSeconds >= SECONDS_PER_HOUR
    ? formatHoursFromSeconds(totalSeconds)
    : formatMinutesFromSeconds(totalSeconds);
}

export function formatPages(pages: number): string {
  return `${formatNumber(Math.round(pages))} p`;
}

export function formatSpeed(pagesPerMinute: number): string {
  return formatNumber(pagesPerMinute, 1);
}

export function formatPercent(ratio: number): string {
  return `${formatNumber(ratio * 100)}%`;
}

export function formatDays(days: number): string {
  return `${formatNumber(Math.round(days))}d`;
}

export type ValueFormat =
  | 'hours'
  | 'minutes'
  | 'minutes-hour'
  | 'seconds-hour'
  | 'seconds-min'
  | 'duration'
  | 'pages'
  | 'pages-compact'
  | 'days'
  | 'speed'
  | 'percent'
  | 'number';

const VALUE_FORMATTERS: Record<ValueFormat, (value: number) => string> = {
  'hours': formatHours,
  'minutes': formatMinutes,
  'minutes-hour': minutes => formatHours(minutes / 60),
  'seconds-hour': formatHoursFromSeconds,
  'seconds-min': formatMinutesFromSeconds,
  'duration': formatDuration,
  'pages': formatPages,
  'pages-compact': pages => formatNumber(Math.round(pages)),
  'days': formatDays,
  'speed': formatSpeed,
  'percent': formatPercent,
  'number': value => formatNumber(Math.round(value))
};

export function formatValue(value: number, format: ValueFormat): string {
  return VALUE_FORMATTERS[format](value);
}
