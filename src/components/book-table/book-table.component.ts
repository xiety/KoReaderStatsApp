import { Component, computed, inject, input, signal } from '@angular/core';
import { Book } from '../../models/domain';
import { AppStateService } from '../../services/app-state.service';
import { GaugeBarComponent } from '../gauge-bar/gauge-bar.component';
import { IconComponent } from '../ui/icon.component';
import { AppDatePipe, AppFormatPipe } from '../../pipes/app-format.pipes';

type SortDirection = 'asc' | 'desc';
type SortColumn = keyof Pick<
  Book,
  'title' | 'firstRead' | 'lastRead' | 'activeDays' | 'spanDays' | 'speed' | 'totalSeconds' | 'totalPages'
>;

interface TableColumn {
  key: SortColumn;
  label: string;
  cssClass: string;
  alignRight?: boolean;
  title?: string;
}

const BOOK_TABLE_COLUMNS: readonly TableColumn[] = [
  { key: 'title', label: 'Title', cssClass: 'col-title' },
  { key: 'firstRead', label: 'Date From', cssClass: 'col-date' },
  { key: 'lastRead', label: 'Date To', cssClass: 'col-date' },
  { key: 'activeDays', label: 'Days Read', cssClass: 'col-stat', alignRight: true },
  { key: 'spanDays', label: 'Days Total', cssClass: 'col-stat', alignRight: true },
  { key: 'speed', label: 'Speed', cssClass: 'col-stat', alignRight: true, title: 'Minutes per Page' },
  { key: 'totalSeconds', label: 'Duration', cssClass: 'col-stat', alignRight: true },
  { key: 'totalPages', label: 'Pages', cssClass: 'col-stat', alignRight: true }
];

@Component({
  selector: 'app-book-table',
  imports: [GaugeBarComponent, IconComponent, AppDatePipe, AppFormatPipe],
  templateUrl: './book-table.component.html',
  styleUrl: './book-table.component.css'
})
export class BookTableComponent {
  readonly books = input.required<Book[]>();
  protected readonly columns = BOOK_TABLE_COLUMNS;

  private readonly state = inject(AppStateService);

  protected readonly searchTerm = signal<string>('');
  protected readonly sortColumn = signal<SortColumn>('totalSeconds');
  protected readonly sortDirection = signal<SortDirection>('desc');

  protected readonly filteredBooks = computed(() => {
    const term = this.searchTerm().toLowerCase().trim();
    const list = this.books();
    if (!term) return list;
    return list.filter(b => b.title.toLowerCase().includes(term));
  });

  protected readonly sortedBooks = computed(() => {
    const list = [...this.filteredBooks()];
    const col = this.sortColumn();
    const factor = this.sortDirection() === 'asc' ? 1 : -1;

    return list.sort((a, b) => {
      const valA = this.getSortValue(a, col);
      const valB = this.getSortValue(b, col);
      if (valA === valB) return 0;
      return (valA < valB ? -1 : 1) * factor;
    });
  });

  protected readonly maxDuration = computed(() => {
    const list = this.filteredBooks();
    if (!list.length) return 0;
    return Math.max(...list.map(b => b.totalSeconds));
  });

  protected updateSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected toggleSort(col: SortColumn): void {
    if (this.sortColumn() === col) {
      this.sortDirection.update(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortColumn.set(col);
      this.sortDirection.set(col === 'title' ? 'asc' : 'desc');
    }
  }

  protected onDateClick(date: Date): void {
    this.state.navigateToDate(date);
  }

  private getSortValue(item: Book, col: SortColumn): string | number {
    switch (col) {
      case 'firstRead':
        return item.firstRead.getTime();
      case 'lastRead':
        return item.lastRead.getTime();
      case 'title':
        return item.title.toLowerCase();
      default:
        return item[col];
    }
  }
}
