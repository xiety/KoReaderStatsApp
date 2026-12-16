import { Component, computed, inject } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { GanttChartComponent } from '../charts/gantt-chart.component';
import { ChartCardComponent, StatPill } from '../ui/chart-card.component';
import { MIN_TIMELINE_SECONDS } from '../../utils/stats.utils';

@Component({
  selector: 'app-timeline-view',
  imports: [GanttChartComponent, ChartCardComponent],
  template: `
    <div class="view-container">
      <app-chart-card title="Book Reading Timeline" [scope]="scopeLabel()" [pills]="pills()" [scrollable]="true"
        [empty]="visibleTimelineBooksCount() === 0"
        [emptyMessage]="'No books with at least 15 minutes of reading in ' + scopeLabel() + '.'">
        <app-gantt-chart [books]="displayedBooks()" [dailyStats]="rawStats()" />
      </app-chart-card>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `
})
export class TimelineViewComponent {
  protected readonly state = inject(AppStateService);

  protected readonly displayedBooks = computed(() => this.state.filteredAggregatedStats()?.books ?? []);
  protected readonly visibleTimelineBooksCount = computed(
    () => this.displayedBooks().filter(b => b.totalSeconds >= MIN_TIMELINE_SECONDS).length
  );
  protected readonly pills = computed<StatPill[]>(() => {
    const count = this.visibleTimelineBooksCount();
    if (count === 0) return [];
    return [{ prefix: 'Books (15m+):', value: String(count) }];
  });
  protected readonly rawStats = computed(() => this.state.filteredRawStats());
  protected readonly scopeLabel = this.state.scopeLabel;
}
