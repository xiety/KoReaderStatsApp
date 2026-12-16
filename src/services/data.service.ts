import { Injectable, inject } from '@angular/core';
import { Book, DailyReadingStat } from '../models/domain';
import { getExampleData } from '../data/example-data';
import { getOrCreate } from '../utils/collection.utils';
import { stringToColor } from '../utils/color.utils';
import { parseDateKey } from '../utils/date.utils';
import { filterStatsByMinYearBookDuration } from '../utils/stats.utils';
import { AppStateService } from './app-state.service';
import { CalendarProcessorService } from './calendar-processor.service';
import { DatabaseService, ProtoDailyStat } from './database.service';
import { StatsProcessorService } from './stats-processor.service';
import { StorageService } from './storage.service';

@Injectable({
  providedIn: 'root'
})
export class DataService {
  private readonly dbService = inject(DatabaseService);
  private readonly storageService = inject(StorageService);
  private readonly state = inject(AppStateService);
  private readonly calendarProcessor = inject(CalendarProcessorService);
  private readonly statsProcessor = inject(StatsProcessorService);

  loadInitialData(): void {
    const savedData = this.storageService.loadData();
    if (savedData && savedData.stats.length > 0) {
      const filtered = filterStatsByMinYearBookDuration(savedData.stats);
      if (filtered.length > 0) {
        this.applyFilteredData(filtered);
        return;
      }
    }
    this.state.setUploadModalVisibility(true);
  }

  async loadDataFromFile(file: File): Promise<void> {
    this.state.setError(null);
    try {
      await this.dbService.loadDatabaseFromFile(file);
      const rawStats = this.dbService.getDailyStats();
      if (!rawStats.length) {
        this.state.setError('No reading statistics were found in this database.');
        return;
      }
      const stats = filterStatsByMinYearBookDuration(this.buildDomainModels(rawStats));
      if (!stats.length) {
        this.state.setError('No books with at least 1 hour of reading time per year were found.');
        return;
      }
      this.storageService.saveData(stats);
      this.applyFilteredData(stats);
    } catch (e: unknown) {
      console.error('Data loading failed', e);
      this.state.setError(e instanceof Error ? e.message : 'Failed to load database.');
    }
  }

  loadExampleData(): void {
    this.state.setError(null);
    const stats = filterStatsByMinYearBookDuration(this.buildDomainModels(getExampleData()));
    this.applyFilteredData(stats);
  }

  private applyFilteredData(filtered: DailyReadingStat[]): void {
    const processedStats = this.statsProcessor.process(filtered);
    const processedCalendar = this.calendarProcessor.process(filtered);
    this.state.setData(filtered, processedCalendar, processedStats);
    this.state.setUploadModalVisibility(false);
  }

  private buildDomainModels(rawStats: ProtoDailyStat[]): DailyReadingStat[] {
    const stats: DailyReadingStat[] = [];
    const bookIdentityMap = new Map<number, Book>();

    for (const raw of rawStats) {
      const book = getOrCreate(bookIdentityMap, raw.bookId, () => ({
        id: raw.bookId,
        title: raw.bookTitle,
        color: stringToColor(raw.bookTitle),
        totalSeconds: 0,
        totalPages: 0,
        firstRead: new Date(),
        lastRead: new Date(),
        activeDays: 0,
        spanDays: 0,
        speed: 0
      }));

      stats.push({
        book,
        totalSeconds: raw.totalSeconds,
        totalPages: raw.totalPages,
        firstStart: new Date(raw.firstStartTs * 1000),
        lastEnd: new Date(raw.lastEndTs * 1000),
        date: parseDateKey(raw.dateStr)
      });
    }

    return stats;
  }
}
