import { DailyReadingStat } from '../models/domain';
import { incrementMap } from './collection.utils';
import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from './date.utils';

export const MIN_BOOK_YEAR_SECONDS = SECONDS_PER_HOUR;
export const MIN_TIMELINE_SECONDS = 15 * SECONDS_PER_MINUTE;
export const MIN_MONTH_CHART_SECONDS = 3 * SECONDS_PER_MINUTE;

function getYearBookKey(stat: DailyReadingStat): string {
  return `${stat.date.getFullYear()}:${stat.book.id}`;
}

export function filterStatsByMinYearBookDuration(
  stats: DailyReadingStat[],
  minSeconds: number = MIN_BOOK_YEAR_SECONDS
): DailyReadingStat[] {
  if (!stats.length) return [];
  const totalsByYearBook = new Map<string, number>();
  for (const stat of stats) {
    incrementMap(totalsByYearBook, getYearBookKey(stat), stat.totalSeconds);
  }
  return stats.filter(stat => (totalsByYearBook.get(getYearBookKey(stat)) ?? 0) >= minSeconds);
}

export function filterStatsForYear(stats: DailyReadingStat[], year: number): DailyReadingStat[] {
  return filterStatsByMinYearBookDuration(stats.filter(s => s.date.getFullYear() === year));
}

export function buildBookLastYearMap(stats: DailyReadingStat[]): Map<number, number> {
  const lastYearByBook = new Map<number, number>();
  for (const stat of stats) {
    const year = stat.date.getFullYear();
    const bookId = stat.book.id;
    const currentMax = lastYearByBook.get(bookId);
    if (currentMax === undefined || year > currentMax) {
      lastYearByBook.set(bookId, year);
    }
  }
  return lastYearByBook;
}

export function computeReadingSpeed(totalSeconds: number, totalPages: number): number {
  return totalPages > 0 ? (totalSeconds / SECONDS_PER_MINUTE) / totalPages : 0;
}
