export interface Book {
  id: number;
  title: string;
  color: string;
  totalSeconds: number;
  totalPages: number;
  firstRead: Date;
  lastRead: Date;
  activeDays: number;
  spanDays: number;
  speed: number;
}

export interface DailyReadingStat {
  book: Book;
  totalSeconds: number;
  totalPages: number;
  firstStart: Date;
  lastEnd: Date;
  date: Date;
}

export type TooltipValueType = 'text' | 'duration' | 'hours' | 'minutes' | 'pages' | 'days' | 'number';

export interface TooltipItem {
  label?: string;
  value: number | string;
  type?: TooltipValueType;
}

export interface MetricComparison {
  delta: number;
  percentChange: number | null;
  prevValue: number;
}

export interface ChartSegment {
  label: string;
  value: number;
  color: string;
  pages?: number;
  bookId: number;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  date?: Date;
  color?: string;
  secondaryValue?: number;
  pages?: number;
  subLabel?: string;
  tooltipDetails?: TooltipItem[];
  segments?: ChartSegment[];
}

export type AppTab = 'calendar' | 'stats' | 'charts' | 'books' | 'timeline' | 'heatmap';

export interface AppTabConfig {
  id: AppTab;
  label: string;
  usesYearFilter: boolean;
}

export const APP_TABS: readonly AppTabConfig[] = [
  { id: 'calendar', label: 'Calendar', usesYearFilter: true },
  { id: 'stats', label: 'Stats', usesYearFilter: true },
  { id: 'charts', label: 'Charts', usesYearFilter: false },
  { id: 'books', label: 'Books', usesYearFilter: true },
  { id: 'timeline', label: 'Timeline', usesYearFilter: true },
  { id: 'heatmap', label: 'Heatmap', usesYearFilter: false }
];
