import { Component, computed, input, output } from '@angular/core';
import { MetricComparison } from '../../models/domain';
import { YearRecap } from '../../services/recap.service';
import { AppDatePipe } from '../../pipes/app-format.pipes';
import { DeltaBadgeComponent } from '../ui/delta-badge.component';
import {
  ComparisonBadge,
  buildDurationComparisonBadge,
  buildIntegerComparisonBadge,
  buildMinutesComparisonBadge,
  buildPagesComparisonBadge
} from '../../utils/comparison.utils';
import {
  formatDate,
  formatDateRange,
  formatDays,
  formatHoursFromSeconds,
  formatMinutesFromSeconds,
  formatNumber,
  formatPages,
  formatPercent
} from '../../utils/format.utils';

interface RecapKpiCard {
  label: string;
  value: string;
  secondaryValue?: string;
  sub: string;
  badge: ComparisonBadge | null;
}

interface HighlightTile {
  id: string;
  label: string;
  value: string;
  meta: string;
  clickDate: Date | null;
  title?: string;
  bookColor?: string;
  bookTitle?: string;
  badge: ComparisonBadge | null;
}

@Component({
  selector: 'app-recap',
  imports: [DeltaBadgeComponent, AppDatePipe],
  templateUrl: './recap.component.html',
  styleUrl: './recap.component.css'
})
export class RecapComponent {
  readonly recap = input.required<YearRecap>();
  readonly dateClick = output<Date>();

  protected readonly activeRateLabel = computed(() => {
    const r = this.recap();
    return r.totalDaysInPeriod === 0 ? '0%' : formatPercent(r.activeDays / r.totalDaysInPeriod);
  });

  protected readonly recapKpiCards = computed<RecapKpiCard[]>(() => {
    const r = this.recap();
    const avgHoursPerBook = r.booksRead > 0 ? formatHoursFromSeconds(r.totalSeconds / r.booksRead) : '0h';
    const avgPagesPerActiveDay = r.activeDays > 0 ? formatNumber(Math.round(r.totalPages / r.activeDays)) : '0';
    const comp = r.comparisons;
    const prevYear = r.prevYear;

    return [
      {
        label: 'Avg Time Read',
        value: formatMinutesFromSeconds(r.avgSecondsPerActiveDay),
        sub: `Per active day · ${formatMinutesFromSeconds(r.avgSecondsPerCalendarDay)} / day overall`,
        badge: comp.avgActiveDaySeconds && prevYear !== null
          ? buildMinutesComparisonBadge(r.avgSecondsPerActiveDay, comp.avgActiveDaySeconds.prevValue, prevYear)
          : null
      },
      {
        label: 'Total Time Read',
        value: formatHoursFromSeconds(r.totalSeconds),
        sub: `${formatMinutesFromSeconds(r.totalSeconds)} total`,
        badge: this.buildDurationBadge(r.totalSeconds, comp.totalSeconds, prevYear)
      },
      {
        label: 'Books Read',
        value: formatNumber(r.booksRead),
        secondaryValue: r.booksNotFinished > 0 ? `, not finished: ${formatNumber(r.booksNotFinished)}` : undefined,
        sub: `Avg ${avgHoursPerBook} per book`,
        badge: comp.booksRead && prevYear !== null
          ? buildIntegerComparisonBadge(comp.booksRead.delta, prevYear, 'more', 'less')
          : null
      },
      {
        label: 'Pages Read',
        value: formatPages(r.totalPages),
        sub: `~${avgPagesPerActiveDay} p per active day`,
        badge: comp.totalPages && prevYear !== null
          ? buildPagesComparisonBadge(comp.totalPages, prevYear)
          : null
      },
      {
        label: 'Active Days',
        value: formatNumber(r.activeDays),
        sub: `${this.activeRateLabel()} of ${r.totalDaysInPeriod} days`,
        badge: comp.activeDays && prevYear !== null
          ? buildIntegerComparisonBadge(comp.activeDays.delta, prevYear, 'more', 'less', 'd')
          : null
      }
    ];
  });

  protected readonly highlightTiles = computed<HighlightTile[]>(() => {
    const r = this.recap();
    const prevYear = r.prevYear;
    const comp = r.comparisons;
    const tiles: HighlightTile[] = [];

    if (r.longestStreak > 0) {
      tiles.push({
        id: 'streak',
        label: 'Longest Streak',
        value: formatDays(r.longestStreak),
        meta: formatDateRange(r.longestStreakStart, r.longestStreakEnd, 'short'),
        clickDate: r.longestStreakStart,
        title: 'Jump to streak start',
        badge: comp.longestStreak && prevYear !== null
          ? buildIntegerComparisonBadge(comp.longestStreak.delta, prevYear, 'longer', 'shorter', 'd')
          : null
      });
    }

    if (r.bestDay) {
      tiles.push({
        id: 'best-day',
        label: 'Best Day',
        value: `${formatHoursFromSeconds(r.bestDay.totalSeconds)} · ${formatPages(r.bestDay.totalPages)}`,
        meta: formatDate(r.bestDay.date),
        clickDate: r.bestDay.date,
        title: 'Open in Calendar',
        badge: this.buildDurationBadge(r.bestDay.totalSeconds, comp.bestDaySeconds, prevYear)
      });
    }

    if (r.bestMonth) {
      tiles.push({
        id: 'best-month',
        label: 'Best Month',
        value: r.bestMonth.label,
        meta: `${formatHoursFromSeconds(r.bestMonth.totalSeconds)} read`,
        clickDate: r.bestMonth.date,
        title: 'Open month in Calendar',
        badge: this.buildDurationBadge(r.bestMonth.totalSeconds, comp.bestMonthSeconds, prevYear)
      });
    }

    if (r.worstMonth) {
      tiles.push({
        id: 'worst-month',
        label: 'Worst Month',
        value: r.worstMonth.label,
        meta: `${formatHoursFromSeconds(r.worstMonth.totalSeconds)} read`,
        clickDate: r.worstMonth.date,
        title: 'Open month in Calendar',
        badge: this.buildDurationBadge(r.worstMonth.totalSeconds, comp.worstMonthSeconds, prevYear)
      });
    }

    if (r.topBook) {
      tiles.push({
        id: 'top-book',
        label: 'Most Read Book',
        value: r.topBook.title,
        meta: `${formatHoursFromSeconds(r.topBook.totalSeconds)} · ${formatPages(r.topBook.totalPages)}`,
        clickDate: null,
        bookColor: r.topBook.color,
        bookTitle: r.topBook.title,
        badge: null
      });
    }

    return tiles;
  });

  protected onDateClick(date: Date): void {
    this.dateClick.emit(date);
  }

  private buildDurationBadge(
    currentSeconds: number,
    comp: MetricComparison | null,
    prevYear: number | null
  ): ComparisonBadge | null {
    if (!comp || prevYear === null) return null;
    return buildDurationComparisonBadge(currentSeconds, comp, prevYear);
  }
}
