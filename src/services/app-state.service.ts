import { Injectable, computed, inject, signal } from '@angular/core';
import { APP_TABS, AppTab, Book, DailyReadingStat } from '../models/domain';
import { YearData } from './calendar-processor.service';
import { AggregatedStats, StatsProcessorService } from './stats-processor.service';
import { AllTimeYearDiagrams, RecapService, YearRecap } from './recap.service';
import { filterStatsForYear } from '../utils/stats.utils';

export interface ViewState {
  year: number;
  monthIndex: number;
}

const MAX_HISTORY_SIZE = 50;

@Injectable({
  providedIn: 'root'
})
export class AppStateService {
  private readonly statsProcessor = inject(StatsProcessorService);
  private readonly recapService = inject(RecapService);

  readonly rawStats = signal<DailyReadingStat[]>([]);
  readonly yearsData = signal<YearData[]>([]);
  readonly aggregatedStats = signal<AggregatedStats | null>(null);

  readonly activeTab = signal<AppTab>('calendar');
  readonly showUploadModal = signal<boolean>(false);
  readonly viewState = signal<ViewState | null>(null);
  readonly selectedYear = signal<number | null>(null);
  readonly isAllTime = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  private historyStack: ViewState[] = [];
  readonly canGoBack = signal<boolean>(false);
  readonly scrollToTopRequest = signal<number>(0);

  readonly hasData = computed(() => this.yearsData().length > 0);
  readonly availableYears = computed<number[]>(() => this.yearsData().map(y => y.year));

  readonly showYearFilter = computed(() => {
    const active = this.activeTab();
    return this.hasData() && (APP_TABS.find(tab => tab.id === active)?.usesYearFilter ?? true);
  });

  readonly scopeLabel = computed(() => {
    if (this.isAllTime()) return 'All Time';
    const year = this.selectedYear();
    return year !== null ? String(year) : 'All Time';
  });

  readonly filteredRawStats = computed<DailyReadingStat[]>(() => {
    const raw = this.rawStats();
    const year = this.selectedYear();
    if (!raw.length) return [];
    if (this.isAllTime() || year === null) return raw;
    return filterStatsForYear(raw, year);
  });

  readonly filteredAggregatedStats = computed<AggregatedStats | null>(() => {
    const raw = this.rawStats();
    if (!raw.length) return null;
    if (this.isAllTime() || this.selectedYear() === null) {
      return this.aggregatedStats();
    }
    return this.statsProcessor.process(this.filteredRawStats());
  });

  readonly yearRecap = computed<YearRecap | null>(() => {
    const raw = this.rawStats();
    if (!raw.length) return null;
    return this.recapService.computeRecap(raw, this.selectedYear(), this.isAllTime());
  });

  readonly allTimeRecap = computed<YearRecap | null>(() => {
    const raw = this.rawStats();
    if (!raw.length) return null;
    return this.recapService.computeRecap(raw, null, true);
  });

  readonly allTimeYearDiagrams = computed<AllTimeYearDiagrams | null>(() => {
    const raw = this.rawStats();
    if (!raw.length) return null;
    return this.recapService.computeAllTimeYearDiagrams(raw);
  });

  readonly currentYearData = computed(() => {
    const state = this.viewState();
    const years = this.yearsData();
    if (!state || !years.length) return null;
    return years.find(y => y.year === state.year) ?? null;
  });

  readonly currentMonthData = computed(() => {
    const yearData = this.currentYearData();
    const state = this.viewState();
    if (!yearData || !state) return null;
    return yearData.months[state.monthIndex] ?? null;
  });

  readonly currentMonthBooks = computed<Book[]>(() => {
    const state = this.viewState();
    const raw = this.rawStats();
    const globalStats = this.aggregatedStats();
    if (!state || !raw.length || !globalStats) return [];

    const monthlyStats = raw.filter(
      s => s.date.getFullYear() === state.year && s.date.getMonth() === state.monthIndex
    );
    if (!monthlyStats.length) return [];

    return this.statsProcessor.buildMonthBooks(monthlyStats, globalStats.books, state.year, state.monthIndex);
  });

  readonly hasPrev = computed(() => {
    const years = this.yearsData();
    const state = this.viewState();
    if (!years.length || !state) return false;
    return !(state.year === years[0].year && state.monthIndex === 0);
  });

  readonly hasNext = computed(() => {
    const years = this.yearsData();
    const state = this.viewState();
    if (!years.length || !state) return false;
    return !(state.year === years[years.length - 1].year && state.monthIndex === 11);
  });

  setData(raw: DailyReadingStat[], years: YearData[], stats: AggregatedStats): void {
    this.rawStats.set(raw);
    this.yearsData.set(years);
    this.aggregatedStats.set(stats);

    this.historyStack = [];
    this.canGoBack.set(false);

    if (years.length > 0) {
      this.selectedYear.set(years[years.length - 1].year);
      this.isAllTime.set(false);
      this.jumpToEndInternal(false);
    } else {
      this.selectedYear.set(null);
      this.viewState.set(null);
    }
  }

  setTab(tab: AppTab): void {
    this.activeTab.set(tab);
  }

  setSelectedYear(year: number): boolean {
    if (!this.availableYears().includes(year)) return false;
    this.selectedYear.set(year);
    this.isAllTime.set(false);
    const currentView = this.viewState();
    if (currentView && currentView.year !== year) {
      this.updateView(year, currentView.monthIndex);
    }
    return true;
  }

  stepSelectedYear(delta: number): void {
    const targetYear = this.resolveAdjacentYear(this.selectedYear(), delta);
    if (targetYear !== null) {
      this.setSelectedYear(targetYear);
    }
  }

  setAllTime(val: boolean): void {
    this.isAllTime.set(val);
    if (!val && this.selectedYear() === null) {
      const years = this.availableYears();
      if (years.length > 0) {
        this.selectedYear.set(years[years.length - 1]);
      }
    }
  }

  setUploadModalVisibility(visible: boolean): void {
    this.showUploadModal.set(visible);
  }

  setError(message: string | null): void {
    this.error.set(message);
  }

  navigate(delta: number): void {
    const state = this.viewState();
    const years = this.yearsData();
    if (!state || !years.length) return;

    const currentYearIndex = years.findIndex(y => y.year === state.year);
    if (currentYearIndex === -1) return;

    const newMonthIndex = state.monthIndex + delta;
    if (newMonthIndex >= 0 && newMonthIndex <= 11) {
      this.updateView(state.year, newMonthIndex);
      return;
    }

    const nextYearIndex = currentYearIndex + (delta > 0 ? 1 : -1);
    if (nextYearIndex >= 0 && nextYearIndex < years.length) {
      this.updateView(years[nextYearIndex].year, delta > 0 ? 0 : 11);
    }
  }

  jumpToYear(year: number): boolean {
    if (!this.availableYears().includes(year)) return false;
    this.updateView(year, this.viewState()?.monthIndex ?? 0);
    return true;
  }

  stepCalendarYear(delta: number): void {
    const targetYear = this.resolveAdjacentYear(this.viewState()?.year ?? this.selectedYear(), delta);
    if (targetYear !== null) {
      this.jumpToYear(targetYear);
    }
  }

  jumpToMonth(monthIndex: number): void {
    const state = this.viewState();
    if (state) {
      this.updateView(state.year, monthIndex);
    }
  }

  jumpToStart(): void {
    const years = this.yearsData();
    if (!years.length) return;
    const firstYear = years[0];
    this.updateView(firstYear.year, this.findActiveMonthIndex(firstYear, false));
  }

  jumpToEnd(): void {
    this.jumpToEndInternal(true);
  }

  navigateToDate(date: Date): void {
    const year = date.getFullYear();
    if (!this.availableYears().includes(year)) return;
    this.updateView(year, date.getMonth());
    this.activeTab.set('calendar');
    this.scrollToTopRequest.update(n => n + 1);
  }

  openYearStats(year: number): void {
    if (!this.setSelectedYear(year)) return;
    this.activeTab.set('stats');
    this.scrollToTopRequest.update(n => n + 1);
  }

  goBack(): void {
    const prev = this.historyStack.pop();
    if (!prev) return;
    this.viewState.set(prev);
    this.selectedYear.set(prev.year);
    this.canGoBack.set(this.historyStack.length > 0);
  }

  private updateView(year: number, monthIndex: number): void {
    const current = this.viewState();
    if (current && current.year === year && current.monthIndex === monthIndex) {
      return;
    }
    if (current) {
      this.historyStack.push({ year: current.year, monthIndex: current.monthIndex });
      if (this.historyStack.length > MAX_HISTORY_SIZE) {
        this.historyStack.shift();
      }
      this.canGoBack.set(true);
    }
    this.viewState.set({ year, monthIndex });
    this.selectedYear.set(year);
  }

  private resolveAdjacentYear(current: number | null, delta: number): number | null {
    const years = this.availableYears();
    if (!years.length) return null;
    const idx = current !== null ? years.indexOf(current) : years.length - 1;
    const nextIdx = Math.max(0, Math.min(years.length - 1, idx + delta));
    return years[nextIdx];
  }

  private findActiveMonthIndex(yearData: YearData, fromEnd: boolean): number {
    if (fromEnd) {
      for (let i = 11; i >= 0; i--) {
        if (yearData.months[i].totalMinutes > 0) return i;
      }
      return 0;
    }
    for (let i = 0; i < 12; i++) {
      if (yearData.months[i].totalMinutes > 0) return i;
    }
    return 0;
  }

  private jumpToEndInternal(recordHistory: boolean): void {
    const years = this.yearsData();
    if (!years.length) return;
    const lastYear = years[years.length - 1];
    const targetMonthIndex = this.findActiveMonthIndex(lastYear, true);

    if (recordHistory) {
      this.updateView(lastYear.year, targetMonthIndex);
    } else {
      this.viewState.set({ year: lastYear.year, monthIndex: targetMonthIndex });
    }
  }
}
