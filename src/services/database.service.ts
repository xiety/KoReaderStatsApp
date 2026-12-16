import { Injectable, signal } from '@angular/core';
import type { Database, InitSqlJsStatic } from 'sql.js';

declare const initSqlJs: InitSqlJsStatic;
declare const SQL_WASM_PATH: string | undefined;

const DEFAULT_SQL_WASM_PATH = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.17.0/';

const DAILY_STATS_QUERY = `
  SELECT
    b.id,
    b.title,
    SUM(CASE WHEN p.duration > 180 THEN 180 ELSE p.duration END) as total_duration,
    COUNT(DISTINCT p.page) as total_pages,
    MIN(p.start_time) as first_start_ts,
    MAX(p.start_time + p.duration) as last_end_ts,
    date(p.start_time, 'unixepoch', 'localtime', '-4 hours') as logical_date_str
  FROM page_stat_data AS p
  JOIN book AS b ON p.id_book = b.id
  WHERE p.duration >= 10
  GROUP BY logical_date_str, b.id
  ORDER BY logical_date_str ASC
`;

export interface ProtoDailyStat {
  bookId: number;
  bookTitle: string;
  totalSeconds: number;
  totalPages: number;
  firstStartTs: number;
  lastEndTs: number;
  dateStr: string;
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private db: Database | null = null;
  readonly isReady = signal<boolean>(false);

  async loadDatabaseFromFile(userDbFile: File): Promise<void> {
    this.reset();

    try {
      const wasmPath = typeof SQL_WASM_PATH !== 'undefined' ? SQL_WASM_PATH : DEFAULT_SQL_WASM_PATH;
      const SQL = await initSqlJs({ locateFile: (file: string) => `${wasmPath}${file}` });
      const buffer = await userDbFile.arrayBuffer();
      this.db = new SQL.Database(new Uint8Array(buffer));
      this.isReady.set(true);
    } catch (e: unknown) {
      console.error('Failed to load DB from file', e);
      throw new Error("Failed to load database. Is it a valid 'statistics.sqlite3' file?");
    }
  }

  getDailyStats(): ProtoDailyStat[] {
    if (!this.db) {
      throw new Error('Database is not loaded.');
    }

    try {
      const result = this.db.exec(DAILY_STATS_QUERY);
      if (!result.length) return [];

      return result[0].values.map(row => ({
        bookId: Number(row[0]),
        bookTitle: String(row[1] ?? ''),
        totalSeconds: Number(row[2]),
        totalPages: Number(row[3]),
        firstStartTs: Number(row[4]),
        lastEndTs: Number(row[5]),
        dateStr: String(row[6] ?? '')
      }));
    } catch (e: unknown) {
      console.error('Query error:', e);
      throw new Error('Query failed. The database might have an unexpected schema.');
    }
  }

  reset(): void {
    this.closeDb();
    this.isReady.set(false);
  }

  private closeDb(): void {
    if (!this.db) return;
    try {
      this.db.close();
    } catch {
      void 0;
    }
    this.db = null;
  }
}
