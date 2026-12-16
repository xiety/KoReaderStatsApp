import { Injectable } from '@angular/core';
import { Book, DailyReadingStat } from '../models/domain';
import { getOrCreate, incrementMap, sumBy } from '../utils/collection.utils';
import { SECONDS_PER_MINUTE, dayjs, getMonBasedWeekday, getMondayTimestamp, toMonthKey } from '../utils/date.utils';
import { formatDate } from '../utils/format.utils';

export interface BookStat {
  book: Book;
  totalSeconds: number;
  displayMinutes: number;
  totalPages: number;
  firstStart: Date;
  lastEnd: Date;
}

export type CellType = 'empty' | 'day' | 'week-total' | 'padding-day';

export interface CalendarCell {
  type: CellType;
  dayNum?: number;
  totalMinutes?: number;
  fullWeekMinutes?: number;
  books?: BookStat[];
  intensity: number;
  localIntensity: number;
}

export interface MonthData {
  name: string;
  monthLabel: string;
  totalMinutes: number;
  intensity: number;
  localIntensity: number;
  gridCells: CalendarCell[];
}

export interface YearData {
  year: number;
  months: MonthData[];
}

type DataTree = Map<number, Map<string, Map<number, BookStat[]>>>;

@Injectable({
  providedIn: 'root'
})
export class CalendarProcessorService {
  process(stats: DailyReadingStat[]): YearData[] {
    if (!stats.length) return [];

    const weekTotals = this.computeWeekTotals(stats);
    const dataTree = this.buildDataTree(stats);
    const sortedYears = Array.from(dataTree.keys()).sort((a, b) => a - b);

    const allDays: CalendarCell[] = [];
    const allWeeks: CalendarCell[] = [];
    const allMonths: MonthData[] = [];
    const result: YearData[] = [];

    for (const year of sortedYears) {
      const monthsData: MonthData[] = [];

      for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
        const built = this.buildMonthData(year, monthIndex, dataTree, weekTotals);
        monthsData.push(built.monthData);
        allMonths.push(built.monthData);
        allDays.push(...built.activeDays);
        allWeeks.push(...built.weekCells);
      }

      const maxMonthInYear = Math.max(...monthsData.map(m => m.totalMinutes), 0);
      for (const month of monthsData) {
        month.localIntensity = this.calculateRelativeIntensity(month.totalMinutes, maxMonthInYear);
      }

      result.push({ year, months: monthsData });
    }

    this.applyGlobalIntensities(allDays, allWeeks, allMonths);
    return result;
  }

  private buildMonthData(
    year: number,
    monthIndex: number,
    dataTree: DataTree,
    weekTotals: Map<number, number>
  ): { monthData: MonthData; activeDays: CalendarCell[]; weekCells: CalendarCell[] } {
    const startOfMonth = dayjs(new Date(year, monthIndex, 1));
    const startDate = startOfMonth.toDate();
    const daysInMonth = startOfMonth.daysInMonth();
    const monStartOffset = getMonBasedWeekday(startDate);

    const gridCells: CalendarCell[] = [];
    const activeDays: CalendarCell[] = [];
    const weekCells: CalendarCell[] = [];

    let monthTotalSec = 0;
    let currentWeekTotalSec = 0;
    let maxDayMinsInMonth = 0;
    let maxWeekMinsInMonth = 0;

    this.appendLeadingPaddingCells(year, monthIndex, monStartOffset, dataTree, gridCells);

    for (let day = 1; day <= daysInMonth; day++) {
      const cell = this.createDayCell('day', year, monthIndex, day, dataTree);
      const sec = cell.books ? sumBy(cell.books, b => b.totalSeconds) : 0;
      monthTotalSec += sec;
      currentWeekTotalSec += sec;

      maxDayMinsInMonth = Math.max(maxDayMinsInMonth, cell.totalMinutes ?? 0);
      gridCells.push(cell);
      if (sec > 0) activeDays.push(cell);

      const dayDate = new Date(year, monthIndex, day);
      if (getMonBasedWeekday(dayDate) === 6) {
        const weekMinutes = this.appendWeekCell(dayDate, currentWeekTotalSec, weekTotals, gridCells, weekCells);
        maxWeekMinsInMonth = Math.max(maxWeekMinsInMonth, weekMinutes);
        currentWeekTotalSec = 0;
      }
    }

    const lastDayDate = new Date(year, monthIndex, daysInMonth);
    const lastDayIndex = getMonBasedWeekday(lastDayDate);
    if (lastDayIndex < 6) {
      const daysRemaining = 6 - lastDayIndex;
      for (let i = 1; i <= daysRemaining; i++) {
        gridCells.push(this.createDayCell('padding-day', year, monthIndex + 1, i, dataTree));
      }
      const weekMinutes = this.appendWeekCell(lastDayDate, currentWeekTotalSec, weekTotals, gridCells, weekCells);
      maxWeekMinsInMonth = Math.max(maxWeekMinsInMonth, weekMinutes);
    }

    this.applyLocalIntensity(gridCells, maxDayMinsInMonth, maxWeekMinsInMonth);

    return {
      monthData: {
        name: formatDate(startDate, 'monthLong'),
        monthLabel: startOfMonth.format('MMMM'),
        totalMinutes: Math.round(monthTotalSec / SECONDS_PER_MINUTE),
        intensity: 0,
        localIntensity: 0,
        gridCells
      },
      activeDays,
      weekCells
    };
  }

  private appendLeadingPaddingCells(
    year: number,
    monthIndex: number,
    monStartOffset: number,
    dataTree: DataTree,
    gridCells: CalendarCell[]
  ): void {
    if (monStartOffset <= 0) return;
    const prevMonthLastDay = dayjs(new Date(year, monthIndex, 1)).subtract(1, 'month').daysInMonth();
    for (let i = 0; i < monStartOffset; i++) {
      const dayNum = prevMonthLastDay - monStartOffset + 1 + i;
      gridCells.push(this.createDayCell('padding-day', year, monthIndex - 1, dayNum, dataTree));
    }
  }

  private appendWeekCell(
    date: Date,
    partialWeekSec: number,
    weekTotals: Map<number, number>,
    gridCells: CalendarCell[],
    weekCells: CalendarCell[]
  ): number {
    const weekCell = this.createWeekCell(date, partialWeekSec, weekTotals);
    gridCells.push(weekCell);
    const minutes = this.getCellWeekMinutes(weekCell);
    if (minutes > 0) weekCells.push(weekCell);
    return minutes;
  }

  private getCellWeekMinutes(cell: CalendarCell): number {
    return cell.fullWeekMinutes ?? cell.totalMinutes ?? 0;
  }

  private calculateRelativeIntensity(value: number, max: number): number {
    if (value <= 0 || max <= 0) return 0;
    return Math.min(1, Math.max(0, value / max));
  }

  private computeWeekTotals(stats: DailyReadingStat[]): Map<number, number> {
    const map = new Map<number, number>();
    for (const stat of stats) {
      incrementMap(map, getMondayTimestamp(stat.date), stat.totalSeconds);
    }
    return map;
  }

  private buildDataTree(stats: DailyReadingStat[]): DataTree {
    const tree: DataTree = new Map();

    for (const stat of stats) {
      const yearMap = getOrCreate(tree, stat.date.getFullYear(), () => new Map());
      const monthMap = getOrCreate(yearMap, toMonthKey(stat.date), () => new Map());
      const dayList = getOrCreate(monthMap, stat.date.getDate(), (): BookStat[] => []);

      dayList.push({
        book: stat.book,
        totalSeconds: stat.totalSeconds,
        displayMinutes: Math.round(stat.totalSeconds / SECONDS_PER_MINUTE),
        totalPages: stat.totalPages,
        firstStart: stat.firstStart,
        lastEnd: stat.lastEnd
      });
    }

    return tree;
  }

  private createDayCell(
    type: CellType,
    year: number,
    monthIndex: number,
    dayNum: number,
    tree: DataTree
  ): CalendarCell {
    const d = new Date(year, monthIndex, dayNum);
    const dayBooks = tree.get(d.getFullYear())?.get(toMonthKey(d))?.get(d.getDate());
    const books: BookStat[] = dayBooks ? [...dayBooks].sort((a, b) => b.totalSeconds - a.totalSeconds) : [];
    const totalSec = sumBy(books, b => b.totalSeconds);

    return {
      type,
      dayNum,
      books,
      totalMinutes: Math.round(totalSec / SECONDS_PER_MINUTE),
      intensity: 0,
      localIntensity: 0
    };
  }

  private createWeekCell(
    currentDate: Date,
    partialWeekSec: number,
    totalsMap: Map<number, number>
  ): CalendarCell {
    const globalTotalSec = totalsMap.get(getMondayTimestamp(currentDate)) ?? 0;
    const isSplit = globalTotalSec > partialWeekSec + SECONDS_PER_MINUTE;

    return {
      type: 'week-total',
      totalMinutes: Math.round(partialWeekSec / SECONDS_PER_MINUTE),
      fullWeekMinutes: isSplit ? Math.round(globalTotalSec / SECONDS_PER_MINUTE) : undefined,
      intensity: 0,
      localIntensity: 0
    };
  }

  private applyLocalIntensity(cells: CalendarCell[], maxDay: number, maxWeek: number): void {
    for (const cell of cells) {
      if (cell.type === 'day' || cell.type === 'padding-day') {
        cell.localIntensity = this.calculateRelativeIntensity(cell.totalMinutes ?? 0, maxDay);
      } else if (cell.type === 'week-total') {
        cell.localIntensity = this.calculateRelativeIntensity(this.getCellWeekMinutes(cell), maxWeek);
      }
    }
  }

  private applyGlobalIntensities(days: CalendarCell[], weeks: CalendarCell[], months: MonthData[]): void {
    const maxDay = days.length ? Math.max(...days.map(d => d.totalMinutes ?? 0)) : 0;
    const maxWeek = weeks.length ? Math.max(...weeks.map(w => this.getCellWeekMinutes(w))) : 0;
    const maxMonth = months.length ? Math.max(...months.map(m => m.totalMinutes)) : 0;

    for (const day of days) {
      day.intensity = this.calculateRelativeIntensity(day.totalMinutes ?? 0, maxDay);
    }
    for (const week of weeks) {
      week.intensity = this.calculateRelativeIntensity(this.getCellWeekMinutes(week), maxWeek);
    }
    for (const month of months) {
      month.intensity = this.calculateRelativeIntensity(month.totalMinutes, maxMonth);
    }
  }
}
