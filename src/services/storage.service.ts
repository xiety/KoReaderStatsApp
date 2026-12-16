import { Injectable } from '@angular/core';
import { Book, DailyReadingStat } from '../models/domain';
import { parseDateKey, toDateKey } from '../utils/date.utils';

interface StorageBook {
  id: number;
  t: string;
  c: string;
  ts: number;
  tp: number;
  fr: number;
  lr: number;
  ad: number;
  sd: number;
  sp: number;
}

interface StorageStat {
  bid: number;
  s: number;
  p: number;
  st: number;
  en: number;
  d: string;
}

interface StorageSchema {
  v: number;
  b: StorageBook[];
  s: StorageStat[];
}

const STORAGE_VERSION = 4;
const STORAGE_KEY = 'koreader_stats_v4';

@Injectable({
  providedIn: 'root'
})
export class StorageService {
  saveData(stats: DailyReadingStat[]): void {
    try {
      const uniqueBooks = new Set<Book>(stats.map(s => s.book));
      const payload: StorageSchema = {
        v: STORAGE_VERSION,
        b: Array.from(uniqueBooks, b => this.toStorageBook(b)),
        s: stats.map(s => this.toStorageStat(s))
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('Storage quota exceeded', e);
    }
  }

  loadData(): { stats: DailyReadingStat[]; books: Book[] } | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return null;

      const data = JSON.parse(stored) as Partial<StorageSchema>;
      if (!Array.isArray(data.b) || !Array.isArray(data.s)) return null;

      const books = data.b.map(dto => this.fromStorageBook(dto));
      const bookMap = new Map<number, Book>(books.map(b => [b.id, b]));
      const stats: DailyReadingStat[] = [];

      for (const dto of data.s) {
        const book = bookMap.get(dto.bid);
        if (!book) continue;
        stats.push(this.fromStorageStat(dto, book));
      }

      return { stats, books };
    } catch (e) {
      console.error('Error loading data', e);
      return null;
    }
  }

  clearData(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  private toStorageBook(book: Book): StorageBook {
    return {
      id: book.id,
      t: book.title,
      c: book.color,
      ts: book.totalSeconds,
      tp: book.totalPages,
      fr: book.firstRead.getTime(),
      lr: book.lastRead.getTime(),
      ad: book.activeDays,
      sd: book.spanDays,
      sp: book.speed
    };
  }

  private fromStorageBook(dto: StorageBook): Book {
    return {
      id: dto.id,
      title: dto.t,
      color: dto.c,
      totalSeconds: dto.ts,
      totalPages: dto.tp,
      firstRead: new Date(dto.fr),
      lastRead: new Date(dto.lr),
      activeDays: dto.ad,
      spanDays: dto.sd,
      speed: dto.sp
    };
  }

  private toStorageStat(stat: DailyReadingStat): StorageStat {
    return {
      bid: stat.book.id,
      s: stat.totalSeconds,
      p: stat.totalPages,
      st: stat.firstStart.getTime(),
      en: stat.lastEnd.getTime(),
      d: toDateKey(stat.date)
    };
  }

  private fromStorageStat(dto: StorageStat, book: Book): DailyReadingStat {
    return {
      book,
      totalSeconds: dto.s,
      totalPages: dto.p,
      firstStart: new Date(dto.st),
      lastEnd: new Date(dto.en),
      date: parseDateKey(dto.d)
    };
  }
}
