import { Component, inject, input } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { GaugeBarComponent } from '../gauge-bar/gauge-bar.component';
import { CalendarDayComponent } from './calendar-day.component';
import { MonthData } from '../../services/calendar-processor.service';
import { AppFormatPipe } from '../../pipes/app-format.pipes';
import { WEEKDAYS_SHORT } from '../../utils/date.utils';

@Component({
  selector: 'app-calendar-grid',
  imports: [GaugeBarComponent, CalendarDayComponent, AppFormatPipe],
  templateUrl: './calendar-grid.component.html',
  styleUrl: './calendar-grid.component.css'
})
export class CalendarGridComponent {
  readonly month = input.required<MonthData>();
  protected readonly state = inject(AppStateService);
  protected readonly weekdays = WEEKDAYS_SHORT;
}
