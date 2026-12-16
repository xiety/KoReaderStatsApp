import { Injectable } from '@angular/core';
import { Book, ChartDataPoint, ChartSegment, DailyReadingStat } from '../models/domain';
import { getOrCreate, incrementMap } from '../utils/collection.utils';
import { SECONDS_PER_HOUR, WEEKDAYS_LONG, diffCalendarDays, toDateKey, toMonthKey } from '../utils/date.utils';
import { formatDate } from '../utils/format.utils';
import { MIN_MONTH_CHART_SECONDS, computeReadingSpeed } from '../utils/stats.utils';

export interface AggregatedStats {
  byYear: ChartDataPoint[];
  byMonth: ChartDataPoint[];
  byWeekday: ChartDataPoint[];
  dailyHistory: ChartDataPoint[];
  books: Book[];
  totalSeconds: number;
  totalPages: number;
  totalBooks: number;
}

interface AggregateBookEntry {
  dur: number;
  pages: number;
  book: Book;
}

interface BookTotalEntry {
  sec: number;
  pg: number;
  start: Date;
  end: Date;
  book: Book;
}

interface DailyTotalEntry {
  date: Date;
  dur: number;
  pages: number;
}

interface AggregationBuckets {
  yearMap: Map<number, number>;
  monthMap: Map<string, number>;
  weekdayMap: Map<number, number>;
  dailyMap: Map<string, DailyTotalEntry>;
  yearBookMap: Map<number, Map<number, AggregateBookEntry>>;
  monthBookMap: Map<string, Map<number, AggregateBookEntry>>;
  bookActiveDates: Map<number, Set<string>>;
  bookTotals: Map<number, BookTotalEntry>;
  totalPages: number;
}

@Injectable({
  providedIn: 'root'
})
export class StatsProcessorService {
  process(stats: DailyReadingStat[]): AggregatedStats {
    const buckets = this.collectBuckets(stats);
    const books = this.buildFinalBooks(buckets.bookTotals, buckets.bookActiveDates);
    const { historyPoints, totalSeconds } = this.buildDailyHistory(buckets.dailyMap);

    return {
      byYear: this.buildYearPoints(buckets.yearMap, buckets.yearBookMap),
      byMonth: this.buildMonthPoints(buckets.monthMap, buckets.monthBookMap),
      byWeekday: this.buildWeekdayPoints(buckets.weekdayMap),
      dailyHistory: historyPoints,
      books,
      totalSeconds,
      totalPages: buckets.totalPages,
      totalBooks: books.length
    };
  }

  buildMonthBooks(
    monthlyStats: DailyReadingStat[],
    allBooks: Book[],
    targetYear: number,
    targetMonthIndex: number
  ): Book[] {
    const bookMap = new Map<string, { seconds: number; pages: number; activeDays: Set<string>; book: Book }>();

    for (const s of monthlyStats) {
      const entry = getOrCreate(bookMap, s.book.title, () => ({
        seconds: 0,
        pages: 0,
        activeDays: new Set<string>(),
        book: s.book
      }));
      entry.seconds += s.totalSeconds;
      entry.pages += s.totalPages;
      entry.activeDays.add(toDateKey(s.date));
    }

    const globalBooks = new Map(allBooks.map(b => [b.title, b]));
    const fallbackStart = new Date(targetYear, targetMonthIndex, 1);
    const fallbackEnd = new Date(targetYear, targetMonthIndex + 1, 0);
    const results: Book[] = [];

    bookMap.forEach((val, title) => {
      const global = globalBooks.get(title);
      results.push({
        id: val.book.id,
        title: val.book.title,
        color: val.book.color,
        totalSeconds: val.seconds,
        totalPages: val.pages,
        firstRead: global ? global.firstRead : fallbackStart,
        lastRead: global ? global.lastRead : fallbackEnd,
        activeDays: val.activeDays.size,
        spanDays: global ? global.spanDays : 1,
        speed: computeReadingSpeed(val.seconds, val.pages)
      });
    });

    return results.sort((a, b) => b.totalSeconds - a.totalSeconds);
  }

  private collectBuckets(stats: DailyReadingStat[]): AggregationBuckets {
    const buckets: AggregationBuckets = {
      yearMap: new Map(),
      monthMap: new Map(),
      weekdayMap: new Map(),
      dailyMap: new Map(),
      yearBookMap: new Map(),
      monthBookMap: new Map(),
      bookActiveDates: new Map(),
      bookTotals: new Map(),
      totalPages: 0
    };

    const sortedStats = [...stats].sort((a, b) => a.date.getTime() - b.date.getTime());

    for (const stat of sortedStats) {
      const year = stat.date.getFullYear();
      const monthKey = toMonthKey(stat.date);
      const dayKey = toDateKey(stat.date);
      const dayOfWeek = stat.date.getDay();

      incrementMap(buckets.yearMap, year, stat.totalSeconds);
      incrementMap(buckets.monthMap, monthKey, stat.totalSeconds);
      incrementMap(buckets.weekdayMap, dayOfWeek, stat.totalSeconds);

      const daily = getOrCreate(buckets.dailyMap, dayKey, () => ({
        date: stat.date,
        dur: 0,
        pages: 0
      }));
      daily.dur += stat.totalSeconds;
      daily.pages += stat.totalPages;

      buckets.totalPages += stat.totalPages;

      this.addToNestedBookMap(buckets.yearBookMap, year, stat);
      this.addToNestedBookMap(buckets.monthBookMap, monthKey, stat);
      this.accumulateBookTotals(buckets.bookTotals, buckets.bookActiveDates, stat, dayKey);
    }

    return buckets;
  }

  private accumulateBookTotals(
    bookTotals: Map<number, BookTotalEntry>,
    bookActiveDates: Map<number, Set<string>>,
    stat: DailyReadingStat,
    dayKey: string
  ): void {
    const bookId = stat.book.id;
    const entry = getOrCreate(bookTotals, bookId, () => ({
      sec: 0,
      pg: 0,
      start: stat.firstStart,
      end: stat.lastEnd,
      book: stat.book
    }));

    entry.sec += stat.totalSeconds;
    entry.pg += stat.totalPages;
    if (stat.firstStart < entry.start) entry.start = stat.firstStart;
    if (stat.lastEnd > entry.end) entry.end = stat.lastEnd;

    getOrCreate(bookActiveDates, bookId, () => new Set()).add(dayKey);
  }

  private buildFinalBooks(
    bookTotals: Map<number, BookTotalEntry>,
    bookActiveDates: Map<number, Set<string>>
  ): Book[] {
    const books: Book[] = [];

    bookTotals.forEach((val, id) => {
      const spanDays = Math.max(1, Math.abs(diffCalendarDays(val.start, val.end)));
      books.push({
        id: val.book.id,
        title: val.book.title,
        color: val.book.color,
        totalSeconds: val.sec,
        totalPages: val.pg,
        firstRead: val.start,
        lastRead: val.end,
        activeDays: bookActiveDates.get(id)?.size ?? 0,
        spanDays,
        speed: computeReadingSpeed(val.sec, val.pg)
      });
    });

    return books.sort((a, b) => b.totalSeconds - a.totalSeconds);
  }

  private buildDailyHistory(dailyMap: Map<string, DailyTotalEntry>): {
    historyPoints: ChartDataPoint[];
    totalSeconds: number;
  } {
    const entries = Array.from(dailyMap.entries())
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB));
    const historyPoints: ChartDataPoint[] = [];
    let cumulativeSeconds = 0;

    for (const [, data] of entries) {
      cumulativeSeconds += data.dur;
      historyPoints.push({
        label: formatDate(data.date),
        value: cumulativeSeconds / SECONDS_PER_HOUR,
        secondaryValue: data.dur / SECONDS_PER_HOUR,
        pages: data.pages,
        date: data.date
      });
    }

    return { historyPoints, totalSeconds: cumulativeSeconds };
  }

  private buildYearPoints(
    yearMap: Map<number, number>,
    yearBookMap: Map<number, Map<number, AggregateBookEntry>>
  ): ChartDataPoint[] {
    return Array.from(yearMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([y, dur]) => ({
        label: String(y),
        value: dur / SECONDS_PER_HOUR,
        date: new Date(y, 0, 1),
        segments: this.buildSegments(yearBookMap.get(y))
      }));
  }

  private buildMonthPoints(
    monthMap: Map<string, number>,
    monthBookMap: Map<string, Map<number, AggregateBookEntry>>
  ): ChartDataPoint[] {
    return Array.from(monthMap.entries())
      .filter(([, dur]) => dur >= MIN_MONTH_CHART_SECONDS)
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      .map(([m, dur]) => {
        const [y, mon] = m.split('-').map(Number);
        const date = new Date(y, mon - 1, 1);
        return {
          label: formatDate(date, 'month'),
          value: dur / SECONDS_PER_HOUR,
          date,
          segments: this.buildSegments(monthBookMap.get(m))
        };
      });
  }

  private buildWeekdayPoints(weekdayMap: Map<number, number>): ChartDataPoint[] {
    return [1, 2, 3, 4, 5, 6, 0].map(dayIndex => ({
      label: WEEKDAYS_LONG[dayIndex],
      value: (weekdayMap.get(dayIndex) ?? 0) / SECONDS_PER_HOUR
    }));
  }

  private addToNestedBookMap<K>(
    map: Map<K, Map<number, AggregateBookEntry>>,
    key: K,
    stat: DailyReadingStat
  ): void {
    const inner = getOrCreate(map, key, () => new Map());
    const entry = getOrCreate(inner, stat.book.id, () => ({
      dur: 0,
      pages: 0,
      book: stat.book
    }));
    entry.dur += stat.totalSeconds;
    entry.pages += stat.totalPages;
  }

  private buildSegments(map?: Map<number, AggregateBookEntry>): ChartSegment[] {
    if (!map) return [];
    const segs: ChartSegment[] = [];
    map.forEach(val => {
      if (val.dur > 0) {
        segs.push({
          bookId: val.book.id,
          label: val.book.title,
          value: val.dur / SECONDS_PER_HOUR,
          pages: val.pages,
          color: val.book.color
        });
      }
    });
    return segs.sort((a, b) => b.value - a.value);
  }
}
