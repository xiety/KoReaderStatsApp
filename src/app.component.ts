import { Component, OnInit, afterRenderEffect, inject } from '@angular/core';
import { AppStateService } from './services/app-state.service';
import { DataService } from './services/data.service';
import { FileUploadComponent } from './components/file-upload/file-upload.component';
import { NavBarComponent } from './components/nav-bar/nav-bar.component';
import { YearFilterBarComponent } from './components/year-filter-bar/year-filter-bar.component';
import { StatsViewComponent } from './components/stats-view/stats-view.component';
import { CalendarViewComponent } from './components/calendar/calendar-view.component';
import { BooksViewComponent } from './components/books-view/books-view.component';
import { ChartTooltipComponent } from './components/ui/chart-tooltip.component';
import { TimelineViewComponent } from './components/timeline-view/timeline-view.component';
import { HeatmapViewComponent } from './components/heatmap-view/heatmap-view.component';
import { ChartsViewComponent } from './components/charts-view/charts-view.component';

@Component({
  selector: 'app-root',
  imports: [
    FileUploadComponent,
    NavBarComponent,
    YearFilterBarComponent,
    StatsViewComponent,
    CalendarViewComponent,
    BooksViewComponent,
    ChartTooltipComponent,
    TimelineViewComponent,
    HeatmapViewComponent,
    ChartsViewComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  protected readonly state = inject(AppStateService);
  private readonly dataService = inject(DataService);

  constructor() {
    afterRenderEffect(() => {
      if (this.state.scrollToTopRequest() > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  ngOnInit(): void {
    this.dataService.loadInitialData();
  }

  protected onFileSelected(file: File): void {
    this.dataService.loadDataFromFile(file);
  }

  protected onLoadExample(): void {
    this.dataService.loadExampleData();
  }

  protected onCloseUploadModal(): void {
    if (this.state.hasData()) {
      this.state.setUploadModalVisibility(false);
    }
  }
}
