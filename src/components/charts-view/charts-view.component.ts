import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ChartDataPoint } from '../../models/domain';
import { AppStateService } from '../../services/app-state.service';
import { AppDatePipe } from '../../pipes/app-format.pipes';
import { BarChartComponent } from '../charts/bar-chart.component';
import { ChartCardComponent } from '../ui/chart-card.component';
import {
  YEAR_CHART_FILTERS,
  YearChartCategory,
  YearChartGroup,
  buildYearChartGroups
} from '../../utils/year-charts.utils';

@Component({
  selector: 'app-charts-view',
  imports: [BarChartComponent, ChartCardComponent, AppDatePipe],
  templateUrl: './charts-view.component.html',
  styleUrl: './charts-view.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChartsViewComponent {
  private readonly state = inject(AppStateService);

  protected readonly filters = YEAR_CHART_FILTERS;
  protected readonly activeFilter = signal<'all' | YearChartCategory>('all');
  protected readonly recap = this.state.allTimeRecap;

  protected readonly allGroups = computed<YearChartGroup[]>(() => {
    const diagrams = this.state.allTimeYearDiagrams();
    const recap = this.recap();
    if (!diagrams || !recap) return [];
    return buildYearChartGroups(diagrams, recap);
  });

  protected readonly visibleGroups = computed<YearChartGroup[]>(() => {
    const filter = this.activeFilter();
    const groups = this.allGroups();
    if (filter === 'all') return groups;
    return groups.filter(group => group.id === filter);
  });

  protected readonly totalChartCount = computed(() =>
    this.allGroups().reduce((sum, group) => sum + group.charts.length, 0)
  );

  protected setFilter(filter: 'all' | YearChartCategory): void {
    this.activeFilter.set(filter);
  }

  protected onYearBarClick(point: ChartDataPoint): void {
    if (point.date) {
      this.state.openYearStats(point.date.getFullYear());
    }
  }
}
