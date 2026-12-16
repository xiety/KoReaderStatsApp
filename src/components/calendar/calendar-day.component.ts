import { Component, computed, inject, input } from '@angular/core';
import { BookStat, CalendarCell } from '../../services/calendar-processor.service';
import { GaugeBarComponent } from '../gauge-bar/gauge-bar.component';
import { AppStateService } from '../../services/app-state.service';
import { ChartTooltipService } from '../../services/chart-tooltip.service';
import { AppFormatPipe } from '../../pipes/app-format.pipes';
import { formatDate } from '../../utils/format.utils';

@Component({
  selector: 'app-calendar-day',
  imports: [GaugeBarComponent, AppFormatPipe],
  templateUrl: './calendar-day.component.html',
  styleUrl: './calendar-day.component.css'
})
export class CalendarDayComponent {
  readonly cell = input.required<CalendarCell>();
  protected readonly state = inject(AppStateService);
  private readonly tooltipService = inject(ChartTooltipService);

  protected readonly hasBooks = computed(() => (this.cell().books?.length ?? 0) > 0);

  protected readonly shouldShowMinutes = computed(() => {
    const c = this.cell();
    return c.totalMinutes !== undefined && (c.totalMinutes > 0 || this.hasBooks());
  });

  protected readonly weekMinutes = computed(() => {
    const c = this.cell();
    return c.fullWeekMinutes ?? c.totalMinutes ?? 0;
  });

  protected onBookHover(event: MouseEvent, bookStat: BookStat): void {
    const timeRange = `${formatDate(bookStat.firstStart, 'time')} - ${formatDate(bookStat.lastEnd, 'time')}`;
    this.tooltipService.show(event, bookStat.book.title, bookStat.book.color, [
      { label: 'Time', value: timeRange, type: 'text' },
      { label: 'Duration', value: bookStat.totalSeconds, type: 'duration' },
      { label: 'Pages', value: bookStat.totalPages, type: 'pages' }
    ]);
  }

  protected onBookMove(event: MouseEvent): void {
    this.tooltipService.move(event);
  }

  protected onBookLeave(): void {
    this.tooltipService.hide();
  }
}
