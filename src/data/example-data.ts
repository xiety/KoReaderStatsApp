import { ProtoDailyStat } from '../services/database.service';
import { getOrCreate } from '../utils/collection.utils';
import { MS_PER_DAY, SECONDS_PER_HOUR, SECONDS_PER_MINUTE, dayjs } from '../utils/date.utils';

interface SimBookState {
  id: number;
  title: string;
  totalPages: number;
  currentPage: number;
  isFinished: boolean;
}

interface SimPageStat {
  bookId: number;
  bookTitle: string;
  page: number;
  startTime: number;
  duration: number;
}

const LIBRARY_SOURCE: readonly { title: string; pages: number }[] = [
  { title: 'Hyperion', pages: 1450 }, { title: 'The Fall of Hyperion', pages: 1600 },
  { title: 'Dune', pages: 2100 }, { title: 'Dune Messiah', pages: 900 },
  { title: 'Project Hail Mary', pages: 1350 }, { title: 'The Martian', pages: 1100 },
  { title: 'The Three-Body Problem', pages: 1250 }, { title: 'The Dark Forest', pages: 1600 },
  { title: "Death's End", pages: 1900 }, { title: 'Atomic Habits', pages: 850 },
  { title: 'Deep Work', pages: 900 }, { title: 'Thinking, Fast and Slow', pages: 1500 },
  { title: 'Sapiens', pages: 1400 }, { title: 'Homo Deus', pages: 1300 },
  { title: 'Steve Jobs', pages: 2000 }, { title: 'The Hobbit', pages: 950 },
  { title: 'Mistborn', pages: 1600 }, { title: 'The Hero of Ages', pages: 1750 },
  { title: 'The Name of the Wind', pages: 1800 }, { title: "The Wise Man's Fear", pages: 2400 },
  { title: 'Educated', pages: 1100 }, { title: '1984', pages: 900 },
  { title: 'Brave New World', pages: 850 }, { title: 'Fahrenheit 451', pages: 650 },
  { title: 'Dark Matter', pages: 1050 }, { title: 'Recursion', pages: 1100 },
  { title: 'Clean Code', pages: 1300 }, { title: 'Neuromancer', pages: 950 },
  { title: 'Snow Crash', pages: 1400 }, { title: 'Cryptonomicon', pages: 2800 }
];

const MAX_ACTIVE_BOOKS = 4;
const NEW_BOOK_CHANCE = 0.05;
const MIN_PAGE_SECONDS = 10;
const MAX_PAGE_SECONDS = 180;
const EVENING_HOURS = [19, 20, 21, 22, 23];
const MORNING_HOURS = [7, 8, 9];

function createLibrary(): SimBookState[] {
  return LIBRARY_SOURCE.map((src, index) => ({
    id: 100 + index,
    title: src.title,
    totalPages: Math.floor(src.pages * (0.95 + Math.random() * 0.1)),
    currentPage: 0,
    isFinished: false
  }));
}

export function getExampleData(): ProtoDailyStat[] {
  return simulateMultiYear().sort((a, b) => a.dateStr.localeCompare(b.dateStr));
}

function getLogicalDateStr(unixTimestamp: number): string {
  return dayjs((unixTimestamp - 4 * SECONDS_PER_HOUR) * 1000).format('YYYY-MM-DD');
}

function simulateMultiYear(): ProtoDailyStat[] {
  const generatedStats: ProtoDailyStat[] = [];
  const today = new Date();
  const currentYear = today.getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear];
  const library = shuffle(createLibrary());
  const activeBooks: SimBookState[] = [];

  ensureActiveBooks(library, activeBooks, 2, MAX_ACTIVE_BOOKS);

  years.forEach((year, yIdx) => {
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = year === currentYear ? today : new Date(year, 11, 31);
    const totalDays = Math.floor((endOfYear.getTime() - startOfYear.getTime()) / MS_PER_DAY) + 1;
    const dailyChance = 0.72 + yIdx * 0.05;
    const meanDurationBoost = yIdx * 5;

    for (let day = 0; day < totalDays; day++) {
      const date = new Date(year, 0, 1 + day);
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;

      if (Math.random() > (isWeekend ? Math.min(0.95, dailyChance + 0.12) : dailyChance)) continue;

      if (!activeBooks.length) {
        ensureActiveBooks(library, activeBooks, 1, MAX_ACTIVE_BOOKS);
        if (!activeBooks.length) break;
      }

      if (Math.random() < NEW_BOOK_CHANCE) {
        ensureActiveBooks(library, activeBooks, activeBooks.length + 1, MAX_ACTIVE_BOOKS);
      }

      const numBooksToRead = Math.round(randomNormal(1.5, 1, 0, Math.min(MAX_ACTIVE_BOOKS, activeBooks.length)));
      if (numBooksToRead === 0) continue;

      const booksForToday = shuffle(activeBooks).slice(0, numBooksToRead);
      const sessionTimes = pickSessionTimes(date, booksForToday.length);
      const dailyPageStats = booksForToday.flatMap((book, i) =>
        simulateReadingSession(sessionTimes[i], book, isWeekend, meanDurationBoost)
      );

      if (dailyPageStats.length > 0) {
        generatedStats.push(...aggregateDailyStats(dailyPageStats));
      }

      replaceFinishedBooks(library, activeBooks);
    }
  });

  return generatedStats;
}

function aggregateDailyStats(dailyPageStats: SimPageStat[]): ProtoDailyStat[] {
  const dailyAggregates = new Map<number, { title: string; stats: SimPageStat[] }>();
  for (const stat of dailyPageStats) {
    const entry = getOrCreate(dailyAggregates, stat.bookId, () => ({
      title: stat.bookTitle,
      stats: []
    }));
    entry.stats.push(stat);
  }

  const results: ProtoDailyStat[] = [];
  dailyAggregates.forEach((data, bookId) => {
    let totalSeconds = 0;
    let minStartTime = Infinity;
    let maxEndTime = -Infinity;
    const distinctPages = new Set<number>();

    for (const item of data.stats) {
      if (item.duration < MIN_PAGE_SECONDS) continue;
      totalSeconds += Math.min(item.duration, MAX_PAGE_SECONDS);
      minStartTime = Math.min(minStartTime, item.startTime);
      maxEndTime = Math.max(maxEndTime, item.startTime + item.duration);
      distinctPages.add(item.page);
    }

    if (totalSeconds > 0) {
      results.push({
        bookId,
        bookTitle: data.title,
        totalSeconds,
        totalPages: distinctPages.size,
        firstStartTs: minStartTime,
        lastEndTs: maxEndTime,
        dateStr: getLogicalDateStr(minStartTime)
      });
    }
  });

  return results;
}

function replaceFinishedBooks(library: SimBookState[], activeBooks: SimBookState[]): void {
  let finishedCount = 0;
  for (let i = activeBooks.length - 1; i >= 0; i--) {
    if (activeBooks[i].isFinished) {
      activeBooks.splice(i, 1);
      finishedCount++;
    }
  }
  if (finishedCount > 0) {
    ensureActiveBooks(library, activeBooks, activeBooks.length + finishedCount, MAX_ACTIVE_BOOKS);
  }
}

function simulateReadingSession(
  sessionStart: Date,
  book: SimBookState,
  isWeekend: boolean,
  durationBoost: number
): SimPageStat[] {
  const sessionStats: SimPageStat[] = [];
  let sessionTimestamp = Math.floor(sessionStart.getTime() / 1000);

  const meanDuration = (isWeekend ? 45 : 35) + durationBoost;
  const durationMins = randomNormal(meanDuration, 14, 15, 95);
  const secondsPerPage = randomNormal(45, 10, 20, 80);
  const pagesToRead = Math.floor((durationMins * SECONDS_PER_MINUTE) / secondsPerPage);

  for (let i = 0; i < pagesToRead; i++) {
    if (book.currentPage >= book.totalPages) {
      book.isFinished = true;
      break;
    }
    book.currentPage++;

    const pageDuration = Math.round(randomNormal(secondsPerPage, 5, MIN_PAGE_SECONDS, 120));
    sessionStats.push({
      bookId: book.id,
      bookTitle: book.title,
      page: book.currentPage,
      startTime: sessionTimestamp,
      duration: pageDuration
    });
    sessionTimestamp += pageDuration;
  }
  return sessionStats;
}

function ensureActiveBooks(
  library: SimBookState[],
  activeBooks: SimBookState[],
  count: number,
  max: number
): void {
  while (activeBooks.length < count && activeBooks.length < max) {
    const nextBook = library.find(b => !b.isFinished && !activeBooks.some(ab => ab.id === b.id));
    if (!nextBook) break;
    activeBooks.push(nextBook);
  }
}

function pickSessionTimes(day: Date, count: number): Date[] {
  const times: Date[] = [];
  const usedHours = new Set<number>();

  for (let i = 0; i < count; i++) {
    const pool = i === 0 && Math.random() < 0.8 ? EVENING_HOURS : MORNING_HOURS;
    let hour = pool[Math.floor(Math.random() * pool.length)];
    if (usedHours.has(hour)) hour = (hour + 1) % 24;
    usedHours.add(hour);

    const sessionTime = new Date(day);
    sessionTime.setHours(hour, Math.floor(Math.random() * 60));
    times.push(sessionTime);
  }

  return times.sort((a, b) => a.getTime() - b.getTime());
}

function shuffle<T>(array: readonly T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomStandardNormal(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function randomNormal(mean: number, stdDev: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, randomStandardNormal() * stdDev + mean));
}
