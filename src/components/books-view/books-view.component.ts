import { Component, computed, inject } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { BookTableComponent } from '../book-table/book-table.component';
import { AppFormatPipe } from '../../pipes/app-format.pipes';
import { ScopeTagComponent } from '../ui/scope-tag.component';

@Component({
  selector: 'app-books-view',
  imports: [BookTableComponent, ScopeTagComponent, AppFormatPipe],
  templateUrl: './books-view.component.html',
  styleUrl: './books-view.component.css'
})
export class BooksViewComponent {
  protected readonly state = inject(AppStateService);

  protected readonly filteredStats = computed(() => this.state.filteredAggregatedStats());
  protected readonly yearRecap = computed(() => this.state.yearRecap());
  protected readonly displayedBooks = computed(() => this.filteredStats()?.books ?? []);
  protected readonly scopeLabel = this.state.scopeLabel;
  protected readonly finishedBooksCount = computed(() => this.yearRecap()?.booksRead ?? this.filteredStats()?.totalBooks ?? 0);
  protected readonly notFinishedBooksCount = computed(() => this.yearRecap()?.booksNotFinished ?? 0);
}
