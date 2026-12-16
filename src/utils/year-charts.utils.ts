import { ChartDataPoint } from '../models/domain';
import { BarValueFormat } from '../components/charts/bar-chart.component';
import { StatPill } from '../components/ui/chart-card.component';
import { AllTimeYearDiagrams, YearRecap } from '../services/recap.service';
import { findExtreme } from './collection.utils';
import {
  formatDays,
  formatHours,
  formatHoursFromSeconds,
  formatMinutesFromSeconds,
  formatNumber,
  formatPages
} from './format.utils';

export type YearChartCategory = 'volume' | 'consistency' | 'peaks';

export interface YearChartFilterOption {
  id: 'all' | YearChartCategory;
  label: string;
}

export interface YearChartDefinition {
  id: string;
  title: string;
  category: YearChartCategory;
  data: ChartDataPoint[];
  color: string;
  valueFormat: BarValueFormat;
  tooltipLabel: string;
  pills: StatPill[];
}

export interface YearChartGroup {
  id: YearChartCategory;
  title: string;
  description: string;
  charts: YearChartDefinition[];
}

export const YEAR_CHART_FILTERS: readonly YearChartFilterOption[] = [
  { id: 'all', label: 'All charts' },
  { id: 'volume', label: 'Volume' },
  { id: 'consistency', label: 'Consistency' },
  { id: 'peaks', label: 'Peaks & Lows' }
];

const GROUP_META: Record<YearChartCategory, { title: string; description: string }> = {
  volume: {
    title: 'Volume',
    description: 'Total reading output across every tracked year'
  },
  consistency: {
    title: 'Consistency',
    description: 'Daily pace, reading frequency, and longest streaks'
  },
  peaks: {
    title: 'Peaks & Lows',
    description: 'Best days and monthly highs and lows by year'
  }
};

const GROUP_ORDER: readonly YearChartCategory[] = ['volume', 'consistency', 'peaks'];

function buildExtremePill(
  points: ChartDataPoint[],
  prefix: string,
  mode: 'max' | 'min',
  format: (value: number) => string
): StatPill[] {
  const extreme = findExtreme(points, point => point.value, mode);
  if (!extreme) return [];
  return [{ prefix, value: format(extreme.value), title: extreme.label }];
}

export function buildYearChartGroups(
  diagrams: AllTimeYearDiagrams,
  recap: YearRecap
): YearChartGroup[] {
  const charts: YearChartDefinition[] = [
    {
      id: 'total-duration',
      title: 'Total Time Read',
      category: 'volume',
      data: diagrams.totalDuration,
      color: '#0284c7',
      valueFormat: 'hours',
      tooltipLabel: 'Total Duration',
      pills: [{ prefix: 'Total', value: formatHoursFromSeconds(recap.totalSeconds) }]
    },
    {
      id: 'books-read',
      title: 'Books Read',
      category: 'volume',
      data: diagrams.booksRead,
      color: '#6366f1',
      valueFormat: 'number',
      tooltipLabel: 'Books Read',
      pills: [{ prefix: 'All Time', value: formatNumber(recap.booksRead) }]
    },
    {
      id: 'pages-read',
      title: 'Pages Read',
      category: 'volume',
      data: diagrams.pagesRead,
      color: '#10b981',
      valueFormat: 'pages',
      tooltipLabel: 'Pages Read',
      pills: [{ prefix: 'Total', value: formatPages(recap.totalPages) }]
    },
    {
      id: 'avg-active-day',
      title: 'Avg Time Read / Active Day',
      category: 'consistency',
      data: diagrams.avgActiveDayMinutes,
      color: '#0ea5e9',
      valueFormat: 'minutes',
      tooltipLabel: 'Avg / Active Day',
      pills: [{ prefix: 'Avg', value: formatMinutesFromSeconds(recap.avgSecondsPerActiveDay) }]
    },
    {
      id: 'active-days',
      title: 'Active Days',
      category: 'consistency',
      data: diagrams.activeDays,
      color: '#14b8a6',
      valueFormat: 'days',
      tooltipLabel: 'Active Days',
      pills: [{ prefix: 'Total', value: formatDays(recap.activeDays) }]
    },
    {
      id: 'longest-streak',
      title: 'Longest Streak',
      category: 'consistency',
      data: diagrams.longestStreak,
      color: '#f97316',
      valueFormat: 'days',
      tooltipLabel: 'Longest Streak',
      pills: [{ prefix: 'Best', value: formatDays(recap.longestStreak) }]
    },
    {
      id: 'best-day',
      title: 'Best Day',
      category: 'peaks',
      data: diagrams.bestDayHours,
      color: '#ec4899',
      valueFormat: 'hours',
      tooltipLabel: 'Best Day',
      pills: recap.bestDay ? [{ prefix: 'Peak', value: formatHoursFromSeconds(recap.bestDay.totalSeconds) }] : []
    },
    {
      id: 'best-month',
      title: 'Best Month',
      category: 'peaks',
      data: diagrams.bestMonthHours,
      color: '#f59e0b',
      valueFormat: 'hours',
      tooltipLabel: 'Best Month',
      pills: buildExtremePill(diagrams.bestMonthHours, 'Peak', 'max', formatHours)
    },
    {
      id: 'worst-month',
      title: 'Worst Month',
      category: 'peaks',
      data: diagrams.worstMonthHours,
      color: '#64748b',
      valueFormat: 'hours',
      tooltipLabel: 'Worst Month',
      pills: buildExtremePill(diagrams.worstMonthHours, 'Lowest', 'min', formatHours)
    }
  ];

  return GROUP_ORDER.map(category => ({
    id: category,
    title: GROUP_META[category].title,
    description: GROUP_META[category].description,
    charts: charts.filter(chart => chart.category === category)
  })).filter(group => group.charts.length > 0);
}
