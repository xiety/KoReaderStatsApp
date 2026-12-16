import { Component, computed, inject } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { CalendarHeatmapComponent } from '../charts/calendar-heatmap.component';
import { ChartCardComponent } from '../ui/chart-card.component';

@Component({
  selector: 'app-heatmap-view',
  imports: [CalendarHeatmapComponent, ChartCardComponent],
  template: `
    <div class="view-container">
      <app-chart-card title="Reading Frequency" [scrollable]="true">
        <app-calendar-heatmap [data]="dailyHistory()" (cellClick)="onDateClick($event)" />
      </app-chart-card>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `
})
export class HeatmapViewComponent {
  private readonly state = inject(AppStateService);
  protected readonly dailyHistory = computed(() => this.state.aggregatedStats()?.dailyHistory ?? []);

  protected onDateClick(date: Date): void {
    this.state.navigateToDate(date);
  }
}
