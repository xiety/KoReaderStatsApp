import { Component, inject } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { BookTableComponent } from '../book-table/book-table.component';
import { CalendarGridComponent } from './calendar-grid.component';

@Component({
  selector: 'app-calendar-view',
  imports: [CalendarGridComponent, BookTableComponent],
  template: `
    @if (state.currentMonthData(); as month) {
    <div class="calendar-tab-container">
      <app-calendar-grid [month]="month" />

      @if (state.currentMonthBooks().length > 0) {
      <app-book-table [books]="state.currentMonthBooks()" />
      }
    </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .calendar-tab-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
  `
})
export class CalendarViewComponent {
  protected readonly state = inject(AppStateService);
}
