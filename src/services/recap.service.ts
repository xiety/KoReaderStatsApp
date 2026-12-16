import { Injectable, inject } from '@angular/core';
import { Book, ChartDataPoint, DailyReadingStat, MetricComparison } from '../models/domain';
import { AggregatedStats, StatsProcessorService } from './stats-processor.service';
import { groupBy } from '../utils/collection.utils';
import {
  MS_PER_DAY,
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE,
  dayjs,
  diffCalendarDays,
  getDaysInYear,
  toMonthKey
} from '../utils/date.utils';
import { formatDate, formatDateRange } from '../utils/format.utils';
import { buildBookLastYearMap, filterStatsByMinYearBookDuration } from '../utils/stats.utils';

export interface RecapHighlightDay {
  date: Date;
  totalSeconds: number;
  totalPages: number;
}

export interface RecapHighlightPeriod {
  label: string;
  date: Date;
  totalSeconds: number;
}

export interface YearRecap {
  year: number | null;
  isAllTime: boolean;
  prevYear: number | null;
  hasPrevYearData: boolean;
  totalSeconds: number;
  totalPages: number;
  booksRead: number;
  booksNotFinished: number;
  activeDays: number;
  totalDaysInPeriod: number;
  avgSecondsPerActiveDay: number;
  avgSecondsPerCalendarDay: number;
  longestStreak: number;
  longestStreakStart: Date | null;
  longestStreakEnd: Date | null;
  bestDay: RecapHighlightDay | null;
  bestMonth: RecapHighlightPeriod | null;
  worstMonth: RecapHighlightPeriod | null;
  topBook: Book | null;
  yearsTracked: number;
  firstDate: Date | null;
  lastDate: Date | null;
  comparisons: {
    totalSeconds: MetricComparison | null;
    avgActiveDaySeconds: MetricComparison | null;
    avgCalendarDaySeconds: MetricComparison | null;
    booksRead: MetricComparison | null;
    totalPages: MetricComparison | null;
    activeDays: MetricComparison | null;
    longestStreak: MetricComparison | null;
    bestDaySeconds: MetricComparison | null;
    bestMonthSeconds: MetricComparison | null;
    worstMonthSeconds: MetricComparison | null;
  };
}

export interface AllTimeYearDiagrams {
  totalDuration: ChartDataPoint[];
  avgActiveDayMinutes: ChartDataPoint[];
  booksRead: ChartDataPoint[];
  pagesRead: ChartDataPoint[];
  activeDays: ChartDataPoint[];
  longestStreak: ChartDataPoint[];
  bestDayHours: ChartDataPoint[];
  bestMonthHours: ChartDataPoint[];
  worstMonthHours: ChartDataPoint[];
}

interface DayTotalEntry {
  date: Date;
  dayIndex: number;
  totalSeconds: number;
  totalPages: number;
}

interface MonthTotalEntry {
  date: Date;
  totalSeconds: number;
}

interface PeriodMetrics {
  totalSeconds: number;
  totalPages: number;
  booksRead: number;
  booksNotFinished: number;
  activeDays: number;
  totalDaysInPeriod: number;
  avgSecondsPerActiveDay: number;
  avgSecondsPerCalendarDay: number;
  longestStreak: number;
  longestStreakStart: Date | null;
  longestStreakEnd: Date | null;
  bestDay: RecapHighlightDay | null;
  bestMonth: RecapHighlightPeriod | null;
  worstMonth: RecapHighlightPeriod | null;
  topBook: Book | null;
  yearsTracked: number;
  firstDate: Date | null;
  lastDate: Date | null;
}

const YEAR_PALETTE = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#6366f1',
  '#14b8a6',
  '#ef4444'
];

@Injectable({
  providedIn: 'root'
})
export class RecapService {
  private readonly statsProcessor = inject(StatsProcessorService);

  computeRecap(allStats: DailyReadingStat[], selectedYear: number | null, isAllTime: boolean): YearRecap | null {
    const qualifyingStats = filterStatsByMinYearBookDuration(allStats);
    if (!qualifyingStats.length) return null;

    const bookLastYearMap = buildBookLastYearMap(qualifyingStats);
    const byYear = groupBy(qualifyingStats, s => s.date.getFullYear());
    const targetStats = (!isAllTime && selectedYear !== null)
      ? (byYear.get(selectedYear) ?? [])
      : qualifyingStats;

    const currentMetrics = this.computePeriodMetrics(
      targetStats,
      isAllTime ? null : selectedYear,
      bookLastYearMap
    );

    if (isAllTime || selectedYear === null) {
      return {
        year: null,
        isAllTime: true,
        prevYear: null,
        hasPrevYearData: false,
        ...currentMetrics,
        comparisons: this.emptyComparisons()
      };
    }

    const prevYear = selectedYear - 1;
    const prevStats = byYear.get(prevYear) ?? [];
    if (!prevStats.length) {
      return {
        year: selectedYear,
        isAllTime: false,
        prevYear,
        hasPrevYearData: false,
        ...currentMetrics,
        comparisons: this.emptyComparisons()
      };
    }

    const prevMetrics = this.computePeriodMetrics(prevStats, prevYear, bookLastYearMap);

    return {
      year: selectedYear,
      isAllTime: false,
      prevYear,
      hasPrevYearData: true,
      ...currentMetrics,
      comparisons: this.buildComparisons(currentMetrics, prevMetrics)
    };
  }

  computeAllTimeYearDiagrams(allStats: DailyReadingStat[]): AllTimeYearDiagrams {
    const qualifyingStats = filterStatsByMinYearBookDuration(allStats);
    const bookLastYearMap = buildBookLastYearMap(qualifyingStats);
    const byYearStats = groupBy(qualifyingStats, s => s.date.getFullYear());
    const years = Array.from(byYearStats.keys()).sort((a, b) => a - b);

    const diagrams: AllTimeYearDiagrams = {
      totalDuration: [],
      avgActiveDayMinutes: [],
      booksRead: [],
      pagesRead: [],
      activeDays: [],
      longestStreak: [],
      bestDayHours: [],
      bestMonthHours: [],
      worstMonthHours: []
    };

    years.forEach((year, i) => {
      const stats = byYearStats.get(year);
      if (!stats?.length) return;
      this.appendYearDiagramPoints(
        diagrams,
        year,
        YEAR_PALETTE[i % YEAR_PALETTE.length],
        stats,
        bookLastYearMap
      );
    });

    return diagrams;
  }

  private appendYearDiagramPoints(
    diagrams: AllTimeYearDiagrams,
    year: number,
    color: string,
    stats: DailyReadingStat[],
    bookLastYearMap: Map<number, number>
  ): void {
    const processed = this.statsProcessor.process(stats);
    const metrics = this.computePeriodMetrics(stats, year, bookLastYearMap, processed);
    const date = new Date(year, 0, 1);
    const label = String(year);

    diagrams.totalDuration.push({
      label,
      value: processed.totalSeconds / SECONDS_PER_HOUR,
      date,
      color,
      segments: processed.byYear[0]?.segments
    });
    diagrams.avgActiveDayMinutes.push({
      label,
      value: metrics.avgSecondsPerActiveDay / SECONDS_PER_MINUTE,
      date,
      color
    });
    diagrams.booksRead.push({
      label,
      value: metrics.booksRead,
      date,
      color,
      tooltipDetails: metrics.booksNotFinished > 0
        ? [{ label: 'Not finished', value: metrics.booksNotFinished, type: 'number' }]
        : undefined
    });
    diagrams.pagesRead.push({ label, value: metrics.totalPages, date, color });
    diagrams.activeDays.push({ label, value: metrics.activeDays, date, color });
    diagrams.longestStreak.push({
      label,
      value: metrics.longestStreak,
      date,
      color,
      subLabel: formatDateRange(metrics.longestStreakStart, metrics.longestStreakEnd, 'short') || undefined
    });
    diagrams.bestDayHours.push({
      label,
      value: metrics.bestDay ? metrics.bestDay.totalSeconds / SECONDS_PER_HOUR : 0,
      date,
      color,
      pages: metrics.bestDay?.totalPages,
      subLabel: metrics.bestDay ? formatDate(metrics.bestDay.date) : undefined
    });
    diagrams.bestMonthHours.push({
      label,
      value: metrics.bestMonth ? metrics.bestMonth.totalSeconds / SECONDS_PER_HOUR : 0,
      date,
      color,
      subLabel: metrics.bestMonth?.label
    });
    diagrams.worstMonthHours.push({
      label,
      value: metrics.worstMonth ? metrics.worstMonth.totalSeconds / SECONDS_PER_HOUR : 0,
      date,
      color,
      subLabel: metrics.worstMonth?.label
    });
  }

  private computePeriodMetrics(
    stats: DailyReadingStat[],
    year: number | null,
    bookLastYearMap: Map<number, number>,
    precomputed?: AggregatedStats
  ): PeriodMetrics {
    const processed = precomputed ?? this.statsProcessor.process(stats);
    const activeDays = processed.dailyHistory.length;
    const avgSecondsPerActiveDay = activeDays > 0 ? processed.totalSeconds / activeDays : 0;
    const booksRead = year !== null
      ? processed.books.filter(book => bookLastYearMap.get(book.id) === year).length
      : processed.totalBooks;
    const booksNotFinished = year !== null ? processed.totalBooks - booksRead : 0;

    const { dayTotals, monthTotals, yearsTracked, firstDate, lastDate } = this.aggregatePeriodBuckets(stats);
    const totalDaysInPeriod = this.computeTotalDaysInPeriod(year, firstDate, lastDate);
    const streak = this.computeLongestStreak(dayTotals);
    const bestDay = this.findBestDay(dayTotals);
    const { bestMonth, worstMonth } = this.findMonthHighlights(monthTotals, year !== null);

    return {
      totalSeconds: processed.totalSeconds,
      totalPages: processed.totalPages,
      booksRead,
      booksNotFinished,
      activeDays,
      totalDaysInPeriod,
      avgSecondsPerActiveDay,
      avgSecondsPerCalendarDay: processed.totalSeconds / totalDaysInPeriod,
      ...streak,
      bestDay,
      bestMonth,
      worstMonth,
      topBook: processed.books[0] ?? null,
      yearsTracked,
      firstDate,
      lastDate
    };
  }

  private aggregatePeriodBuckets(stats: DailyReadingStat[]): {
    dayTotals: Map<number, DayTotalEntry>;
    monthTotals: Map<string, MonthTotalEntry>;
    yearsTracked: number;
    firstDate: Date | null;
    lastDate: Date | null;
  } {
    const dayTotals = new Map<number, DayTotalEntry>();
    const monthTotals = new Map<string, MonthTotalEntry>();
    const yearsSet = new Set<number>();
    let firstDate: Date | null = null;
    let lastDate: Date | null = null;

    for (const stat of stats) {
      const dayStart = dayjs(stat.date).startOf('day');
      const dayDate = dayStart.toDate();
      const dayIndex = Math.floor(Date.UTC(dayDate.getFullYear(), dayDate.getMonth(), dayDate.getDate()) / MS_PER_DAY);
      yearsSet.add(dayDate.getFullYear());

      if (!firstDate || dayDate < firstDate) firstDate = dayDate;
      if (!lastDate || dayDate > lastDate) lastDate = dayDate;

      const existingDay = dayTotals.get(dayIndex);
      if (existingDay) {
        existingDay.totalSeconds += stat.totalSeconds;
        existingDay.totalPages += stat.totalPages;
      } else {
        dayTotals.set(dayIndex, {
          date: dayDate,
          dayIndex,
          totalSeconds: stat.totalSeconds,
          totalPages: stat.totalPages
        });
      }

      const monthKey = toMonthKey(dayDate);
      const existingMonth = monthTotals.get(monthKey);
      if (existingMonth) {
        existingMonth.totalSeconds += stat.totalSeconds;
      } else {
        monthTotals.set(monthKey, {
          date: dayStart.startOf('month').toDate(),
          totalSeconds: stat.totalSeconds
        });
      }
    }

    return { dayTotals, monthTotals, yearsTracked: yearsSet.size, firstDate, lastDate };
  }

  private computeTotalDaysInPeriod(year: number | null, firstDate: Date | null, lastDate: Date | null): number {
    if (year !== null) {
      const daysInFullYear = getDaysInYear(year);
      if (year !== dayjs().year()) {
        return daysInFullYear;
      }
      const yearStart = new Date(year, 0, 1);
      const elapsedToday = diffCalendarDays(yearStart, new Date()) + 1;
      const maxDataDay = lastDate ? diffCalendarDays(yearStart, lastDate) + 1 : 0;
      return Math.max(1, Math.min(daysInFullYear, Math.max(elapsedToday, maxDataDay)));
    }
    if (firstDate && lastDate) {
      return Math.max(1, diffCalendarDays(firstDate, lastDate) + 1);
    }
    return 1;
  }

  private computeLongestStreak(dayTotals: Map<number, DayTotalEntry>): {
    longestStreak: number;
    longestStreakStart: Date | null;
    longestStreakEnd: Date | null;
  } {
    const sorted = Array.from(dayTotals.values()).sort((a, b) => a.dayIndex - b.dayIndex);
    let longestStreak = 0;
    let longestStreakStart: Date | null = null;
    let longestStreakEnd: Date | null = null;
    let currentStreak = 0;
    let currentStartDate: Date | null = null;

    for (let i = 0; i < sorted.length; i++) {
      const entry = sorted[i];
      if (i > 0 && entry.dayIndex === sorted[i - 1].dayIndex + 1) {
        currentStreak++;
      } else {
        currentStreak = 1;
        currentStartDate = entry.date;
      }
      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
        longestStreakStart = currentStartDate;
        longestStreakEnd = entry.date;
      }
    }

    return { longestStreak, longestStreakStart, longestStreakEnd };
  }

  private findBestDay(dayTotals: Map<number, DayTotalEntry>): RecapHighlightDay | null {
    let bestDay: RecapHighlightDay | null = null;
    for (const entry of dayTotals.values()) {
      if (!bestDay || entry.totalSeconds > bestDay.totalSeconds) {
        bestDay = {
          date: entry.date,
          totalSeconds: entry.totalSeconds,
          totalPages: entry.totalPages
        };
      }
    }
    return bestDay;
  }

  private findMonthHighlights(
    monthTotals: Map<string, MonthTotalEntry>,
    includeWorst: boolean
  ): { bestMonth: RecapHighlightPeriod | null; worstMonth: RecapHighlightPeriod | null } {
    let bestMonth: RecapHighlightPeriod | null = null;
    let worstMonth: RecapHighlightPeriod | null = null;

    for (const entry of monthTotals.values()) {
      if (!bestMonth || entry.totalSeconds > bestMonth.totalSeconds) {
        bestMonth = {
          label: formatDate(entry.date, 'monthLong'),
          date: entry.date,
          totalSeconds: entry.totalSeconds
        };
      }
      if (includeWorst && entry.totalSeconds > 0 && (!worstMonth || entry.totalSeconds < worstMonth.totalSeconds)) {
        worstMonth = {
          label: formatDate(entry.date, 'monthLong'),
          date: entry.date,
          totalSeconds: entry.totalSeconds
        };
      }
    }

    return { bestMonth, worstMonth };
  }

  private emptyComparisons(): YearRecap['comparisons'] {
    return {
      totalSeconds: null,
      avgActiveDaySeconds: null,
      avgCalendarDaySeconds: null,
      booksRead: null,
      totalPages: null,
      activeDays: null,
      longestStreak: null,
      bestDaySeconds: null,
      bestMonthSeconds: null,
      worstMonthSeconds: null
    };
  }

  private buildComparisons(current: PeriodMetrics, prev: PeriodMetrics): YearRecap['comparisons'] {
    return {
      totalSeconds: this.buildComparison(current.totalSeconds, prev.totalSeconds),
      avgActiveDaySeconds: this.buildComparison(current.avgSecondsPerActiveDay, prev.avgSecondsPerActiveDay),
      avgCalendarDaySeconds: this.buildComparison(current.avgSecondsPerCalendarDay, prev.avgSecondsPerCalendarDay),
      booksRead: this.buildComparison(current.booksRead, prev.booksRead),
      totalPages: this.buildComparison(current.totalPages, prev.totalPages),
      activeDays: this.buildComparison(current.activeDays, prev.activeDays),
      longestStreak: this.buildComparison(current.longestStreak, prev.longestStreak),
      bestDaySeconds: this.buildOptionalComparison(current.bestDay?.totalSeconds, prev.bestDay?.totalSeconds),
      bestMonthSeconds: this.buildOptionalComparison(current.bestMonth?.totalSeconds, prev.bestMonth?.totalSeconds),
      worstMonthSeconds: this.buildOptionalComparison(current.worstMonth?.totalSeconds, prev.worstMonth?.totalSeconds)
    };
  }

  private buildOptionalComparison(current?: number, prev?: number): MetricComparison | null {
    return current !== undefined && prev !== undefined ? this.buildComparison(current, prev) : null;
  }

  private buildComparison(current: number, prev: number): MetricComparison {
    const delta = current - prev;
    return {
      delta,
      percentChange: prev > 0 ? (delta / prev) * 100 : null,
      prevValue: prev
    };
  }
}
