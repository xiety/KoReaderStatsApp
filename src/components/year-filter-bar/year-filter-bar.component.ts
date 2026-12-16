import { Component, computed, inject, linkedSignal } from '@angular/core';
import { AppStateService } from '../../services/app-state.service';
import { IconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-year-filter-bar',
  imports: [IconComponent],
  templateUrl: './year-filter-bar.component.html',
  styleUrl: './year-filter-bar.component.css'
})
export class YearFilterBarComponent {
  protected readonly state = inject(AppStateService);

  protected readonly isCalendarTab = computed(() => this.state.activeTab() === 'calendar');

  protected readonly activeYear = computed<number | null>(() => {
    if (this.isCalendarTab()) {
      return this.state.viewState()?.year ?? this.state.selectedYear();
    }
    return this.state.selectedYear();
  });

  protected readonly inputText = linkedSignal<string>(() => {
    const year = this.activeYear();
    return year !== null ? String(year) : '';
  });

  protected readonly invalidMessage = linkedSignal<number | null, string | null>({
    source: this.activeYear,
    computation: () => null
  });

  protected readonly isYearInputDisabled = computed(() => !this.isCalendarTab() && this.state.isAllTime());

  private readonly activeYearIndex = computed(() => {
    const year = this.activeYear();
    return year !== null ? this.state.availableYears().indexOf(year) : -1;
  });

  protected readonly canPrevYear = computed(() => !this.isYearInputDisabled() && this.activeYearIndex() > 0);

  protected readonly canNextYear = computed(() => {
    if (this.isYearInputDisabled()) return false;
    const idx = this.activeYearIndex();
    return idx >= 0 && idx < this.state.availableYears().length - 1;
  });

  protected readonly yearRangeLabel = computed(() => {
    const years = this.state.availableYears();
    if (!years.length) return '';
    return years.length === 1 ? String(years[0]) : `${years[0]}–${years[years.length - 1]}`;
  });

  protected onBack(): void {
    this.state.goBack();
  }

  protected onJumpStart(): void {
    this.state.jumpToStart();
  }

  protected onJumpEnd(): void {
    this.state.jumpToEnd();
  }

  protected onNavigateMonth(delta: number): void {
    this.state.navigate(delta);
  }

  protected onMonthChange(event: Event): void {
    const val = parseInt((event.target as HTMLSelectElement).value, 10);
    this.state.jumpToMonth(val);
  }

  protected stepYear(delta: number): void {
    this.invalidMessage.set(null);
    if (this.isCalendarTab()) {
      this.state.stepCalendarYear(delta);
    } else {
      this.state.stepSelectedYear(delta);
    }
  }

  protected onYearInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const raw = inputEl.value.replace(/\D/g, '').slice(0, 4);
    inputEl.value = raw;
    this.inputText.set(raw);
    this.invalidMessage.set(null);

    if (raw.length === 4) {
      const parsed = parseInt(raw, 10);
      if (this.state.availableYears().includes(parsed)) {
        this.applyYear(parsed);
      } else {
        this.invalidMessage.set(`No data for ${parsed}`);
      }
    }
  }

  protected onYearKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.commitInput();
      (event.target as HTMLInputElement).blur();
    } else if (event.key === 'Escape') {
      this.resetInputToSelected();
      (event.target as HTMLInputElement).blur();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (this.canNextYear()) this.stepYear(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (this.canPrevYear()) this.stepYear(-1);
    }
  }

  protected onYearBlur(): void {
    this.commitInput();
  }

  protected onQuickSelectYear(year: number): void {
    this.invalidMessage.set(null);
    this.applyYear(year);
  }

  protected onToggleAllTime(event: Event): void {
    this.invalidMessage.set(null);
    this.state.setAllTime((event.target as HTMLInputElement).checked);
  }

  private applyYear(year: number): boolean {
    return this.isCalendarTab()
      ? this.state.jumpToYear(year)
      : this.state.setSelectedYear(year);
  }

  private commitInput(): void {
    const raw = this.inputText().trim();
    if (raw.length === 4 && this.applyYear(parseInt(raw, 10))) {
      this.invalidMessage.set(null);
      return;
    }
    this.resetInputToSelected();
  }

  private resetInputToSelected(): void {
    const y = this.activeYear();
    this.inputText.set(y !== null ? String(y) : '');
    this.invalidMessage.set(null);
  }
}
