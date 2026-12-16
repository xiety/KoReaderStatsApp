import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ChartDataPoint, ChartSegment } from '../../models/domain';
import { BarChartComponent } from '../charts/bar-chart.component';
import { ComboChartComponent } from '../charts/combo-chart.component';
import { AppStateService } from '../../services/app-state.service';
import { ChartCardComponent, StatPill } from '../ui/chart-card.component';
import { RecapComponent } from '../recap/recap.component';
import { findExtreme, sumBy } from '../../utils/collection.utils';
import { SECONDS_PER_HOUR } from '../../utils/date.utils';
import {
  formatDuration,
  formatHours,
  formatHoursFromSeconds,
  formatMinutesFromSeconds
} from '../../utils/format.utils';

@Component({
  selector: 'app-stats-view',
  imports: [BarChartComponent, ComboChartComponent, ChartCardComponent, RecapComponent],
  templateUrl: './stats-view.component.html',
  styleUrl: './stats-view.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatsViewComponent {
  protected readonly state = inject(AppStateService);

  protected readonly highlightedBookId = signal<number | null>(null);

  protected readonly stats = computed(() => this.state.filteredAggregatedStats());
  protected readonly recap = computed(() => this.state.yearRecap());
  protected readonly scopeLabel = this.state.scopeLabel;

  protected readonly monthPills = computed<StatPill[]>(() => {
    const months = this.stats()?.byMonth;
    if (!months?.length) return [];
    const totalHoursNum = sumBy(months, m => m.value);
    const maxHoursNum = Math.max(...months.map(m => m.value));
    return [
      { value: String(months.length), suffix: 'mo' },
      { prefix: 'Avg', value: formatHours(totalHoursNum / months.length), suffix: '/ mo' },
      { prefix: 'Max', value: formatHours(maxHoursNum) },
      { prefix: 'Total', value: formatHours(totalHoursNum) }
    ];
  });

  protected readonly historyPills = computed<StatPill[]>(() => {
    const data = this.stats();
    const days = data?.dailyHistory;
    if (!data || !days?.length) return [];
    const maxPoint = findExtreme(days, d => d.secondaryValue ?? 0, 'max');
    if (!maxPoint) return [];
    return [
      { value: String(days.length), suffix: 'days' },
      { prefix: 'Avg', value: formatMinutesFromSeconds(data.totalSeconds / days.length), suffix: '/ day' },
      { prefix: 'Max', value: formatDuration((maxPoint.secondaryValue ?? 0) * SECONDS_PER_HOUR), title: maxPoint.label },
      { prefix: 'Total', value: formatHoursFromSeconds(data.totalSeconds) }
    ];
  });

  protected readonly weekdayPills = computed<StatPill[]>(() => {
    const list = this.stats()?.byWeekday;
    if (!list?.length) return [];
    const best = findExtreme(list, d => d.value, 'max');
    const worst = findExtreme(list, d => d.value, 'min');
    if (!best || !worst) return [];
    const totalHoursNum = sumBy(list, d => d.value);
    const weekdayHours = sumBy(list.slice(0, 5), d => d.value) / 5;
    const weekendHours = sumBy(list.slice(5, 7), d => d.value) / 2;
    return [
      { prefix: 'Best', value: `${best.label.slice(0, 3)} (${formatHours(best.value)})` },
      { prefix: 'Worst', value: `${worst.label.slice(0, 3)} (${formatHours(worst.value)})` },
      { prefix: 'Mon–Fri avg', value: formatHours(weekdayHours) },
      { prefix: 'Sat–Sun avg', value: formatHours(weekendHours) },
      { prefix: 'Total', value: formatHours(totalHoursNum) }
    ];
  });

  protected onBarClick(point: ChartDataPoint): void {
    if (point.date) {
      this.onDateClick(point.date);
    }
  }

  protected onDateClick(date: Date): void {
    this.state.navigateToDate(date);
  }

  protected onBookSegmentHover(segment: ChartSegment | null): void {
    this.highlightedBookId.set(segment ? segment.bookId : null);
  }
}
