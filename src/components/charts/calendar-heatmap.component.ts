import { Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { ChartDataPoint } from '../../models/domain';
import { ChartTooltipService } from '../../services/chart-tooltip.service';
import { ElementSize, SvgGroupSelection, clearChart, setupChartRenderer } from '../../utils/chart.utils';
import { SECONDS_PER_HOUR, WEEKDAYS_SHORT, getMonBasedWeekday, toDateKey } from '../../utils/date.utils';
import { formatDate } from '../../utils/format.utils';

interface HeatmapDayValue {
  val: number;
  pages: number;
}

const ACTIVE_COLORS = ['#bef264', '#84cc16', '#22c55e', '#15803d'];
const CELL_SIZE = 11;
const CELL_GAP = 3;
const MONTH_SHIFT = 5;
const LEFT_MARGIN = 30;
const TOP_MARGIN = 30;
const MONTH_LABEL_OFFSET = 11;

@Component({
  selector: 'app-calendar-heatmap',
  styleUrl: './calendar-heatmap.component.css',
  template: `
    <div class="heatmap-wrapper">
      <div #chartContainer class="chart-container"></div>
    </div>
  `
})
export class CalendarHeatmapComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly cellClick = output<Date>();

  readonly chartContainer = viewChild<ElementRef<HTMLElement>>('chartContainer');
  private readonly tooltipService = inject(ChartTooltipService);

  constructor() {
    setupChartRenderer(this.chartContainer, (element, size) => this.renderChart(element, size));
  }

  private renderChart(element: HTMLElement, size: ElementSize): void {
    const rawData = this.data();
    clearChart(element);
    if (!rawData.length) return;

    const { dateMap, years } = this.indexHeatmapData(rawData);
    if (!years.length) return;

    const daysHeight = 7 * (CELL_SIZE + CELL_GAP);
    const blockHeight = daysHeight + 30;
    const estWidth = LEFT_MARGIN + (53 * (CELL_SIZE + CELL_GAP)) + (11 * MONTH_SHIFT) + 50;
    const width = Math.max(size.width, estWidth);
    if (width <= 0) return;

    const totalHeight = years.length * blockHeight + TOP_MARGIN;
    const maxValue = d3.max(rawData, d => d.secondaryValue ?? 0) ?? 1;
    const colorScale = d3.scaleQuantile<string>()
      .domain([0.1, maxValue])
      .range(ACTIVE_COLORS);

    const svg = d3.select(element)
      .append('svg')
      .attr('width', width)
      .attr('height', totalHeight)
      .style('display', 'block')
      .append('g')
      .attr('transform', `translate(${LEFT_MARGIN}, ${TOP_MARGIN})`);

    years.forEach((year, index) => {
      const yearGroup = svg.append('g')
        .attr('transform', `translate(0, ${index * blockHeight})`);
      this.renderYearBlock(yearGroup, year, dateMap, colorScale);
    });
  }

  private indexHeatmapData(rawData: ChartDataPoint[]): {
    dateMap: Map<string, HeatmapDayValue>;
    years: number[];
  } {
    const dateMap = new Map<string, HeatmapDayValue>();
    const validYears = new Set<number>();

    for (const d of rawData) {
      if (d.date && !isNaN(d.date.getTime())) {
        dateMap.set(toDateKey(d.date), {
          val: d.secondaryValue ?? 0,
          pages: d.pages ?? 0
        });
        validYears.add(d.date.getFullYear());
      }
    }

    return {
      dateMap,
      years: Array.from(validYears).sort((a, b) => b - a)
    };
  }

  private renderYearBlock(
    yearGroup: SvgGroupSelection,
    year: number,
    dateMap: Map<string, HeatmapDayValue>,
    colorScale: d3.ScaleQuantile<string>
  ): void {
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year + 1, 0, 1);
    const daysInYear = d3.timeDays(startOfYear, endOfYear);

    const getCellX = (date: Date) =>
      (d3.timeMonday.count(startOfYear, date) * (CELL_SIZE + CELL_GAP)) + (date.getMonth() * MONTH_SHIFT);

    yearGroup.append('text')
      .attr('class', 'hm-year-label')
      .attr('x', -LEFT_MARGIN)
      .attr('y', -8)
      .text(year);

    WEEKDAYS_SHORT.forEach((dayLabel, i) => {
      yearGroup.append('text')
        .attr('class', 'hm-day-label')
        .attr('x', -6)
        .attr('y', i * (CELL_SIZE + CELL_GAP) + CELL_SIZE - 2)
        .text(dayLabel);
    });

    yearGroup.selectAll('rect')
      .data(daysInYear)
      .join('rect')
      .attr('width', CELL_SIZE)
      .attr('height', CELL_SIZE)
      .attr('rx', 2)
      .attr('ry', 2)
      .attr('x', d => getCellX(d))
      .attr('y', d => getMonBasedWeekday(d) * (CELL_SIZE + CELL_GAP))
      .attr('fill', d => {
        const item = dateMap.get(toDateKey(d));
        return !item || item.val === 0 ? '#e2e8f0' : colorScale(item.val);
      })
      .on('click', (_, d) => this.cellClick.emit(d))
      .on('mouseover', (event: MouseEvent, d: Date) => {
        const item = dateMap.get(toDateKey(d));
        const dateStr = formatDate(d);
        if (item && item.val > 0) {
          this.tooltipService.show(event, dateStr, colorScale(item.val), [
            { label: 'Duration', value: item.val * SECONDS_PER_HOUR, type: 'duration' },
            { label: 'Pages', value: item.pages, type: 'pages' }
          ]);
        } else {
          this.tooltipService.showEmpty(event, dateStr);
        }
      })
      .on('mousemove', (event: MouseEvent) => this.tooltipService.move(event))
      .on('mouseout', () => this.tooltipService.hide());

    yearGroup.selectAll('text.month-label')
      .data(d3.timeMonths(startOfYear, endOfYear))
      .join('text')
      .attr('class', 'hm-month-label')
      .attr('x', d => getCellX(d) + MONTH_LABEL_OFFSET)
      .attr('y', -8)
      .text(d => formatDate(d, 'monthShort'));
  }
}
