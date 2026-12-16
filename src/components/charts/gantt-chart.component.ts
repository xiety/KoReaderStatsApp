import { Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { Book, DailyReadingStat } from '../../models/domain';
import { ChartTooltipService } from '../../services/chart-tooltip.service';
import { ChartMargin, ElementSize, SvgGroupSelection, clearChart, createChartSvg, setupChartRenderer } from '../../utils/chart.utils';
import { groupBy } from '../../utils/collection.utils';
import { withOpacity } from '../../utils/color.utils';
import { diffCalendarDays } from '../../utils/date.utils';
import { formatDate } from '../../utils/format.utils';
import { MIN_TIMELINE_SECONDS } from '../../utils/stats.utils';

@Component({
  selector: 'app-gantt-chart',
  styleUrl: './gantt-chart.component.css',
  template: `
    <div class="chart-wrapper">
      <div #chartContainer class="chart-drawing-area"></div>
    </div>
  `
})
export class GanttChartComponent {
  readonly books = input.required<Book[]>();
  readonly dailyStats = input.required<DailyReadingStat[]>();

  readonly chartContainer = viewChild<ElementRef<HTMLElement>>('chartContainer');
  private readonly tooltipService = inject(ChartTooltipService);

  readonly sortedBooks = computed(() =>
    this.books()
      .filter(b => b.totalSeconds >= MIN_TIMELINE_SECONDS)
      .sort((a, b) => b.lastRead.getTime() - a.lastRead.getTime())
  );

  readonly statsByBookId = computed(() => groupBy(this.dailyStats(), stat => stat.book.id));

  constructor() {
    setupChartRenderer(this.chartContainer, (element, size) => this.renderChart(element, size));
  }

  private renderChart(element: HTMLElement, size: ElementSize): void {
    const books = this.sortedBooks();
    const dailyStatsMap = this.statsByBookId();
    clearChart(element);
    if (!books.length) return;

    const margin: ChartMargin = { top: 20, right: 30, bottom: 40, left: 200 };
    const barHeight = 20;
    const barPadding = 8;
    const innerHeight = books.length * (barHeight + barPadding);
    const height = innerHeight + margin.top + margin.bottom;
    const width = size.width - margin.left - margin.right;
    if (width <= 0) return;

    element.style.height = `${height}px`;
    const svg = createChartSvg(element, width, innerHeight, margin);

    const minDate = d3.min(books, b => b.firstRead);
    const maxDate = d3.max(books, b => b.lastRead);
    if (!minDate || !maxDate) return;

    const x = d3.scaleTime()
      .domain([d3.timeMonth.floor(minDate), d3.timeMonth.ceil(maxDate)])
      .range([0, width]);

    const y = d3.scaleBand<string>()
      .domain(books.map(b => String(b.id)))
      .range([0, innerHeight])
      .padding(0.1);

    const titleById = new Map<string, string>(books.map(b => [String(b.id), b.title]));
    this.renderAxesAndGrid(svg, x, y, titleById, minDate, maxDate, innerHeight, margin.left - 10);
    this.renderBookGroups(svg, books, dailyStatsMap, x, y, barHeight);
  }

  private renderAxesAndGrid(
    svg: SvgGroupSelection,
    x: d3.ScaleTime<number, number>,
    y: d3.ScaleBand<string>,
    titleById: Map<string, string>,
    minDate: Date,
    maxDate: Date,
    innerHeight: number,
    maxLabelWidth: number
  ): void {
    const { tickInterval, tickFormatString } = this.resolveTimeAxisTicks(minDate, maxDate);
    const format = d3.timeFormat(tickFormatString);

    svg.append('g')
      .attr('class', 'axis x-axis')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(d3.axisBottom<Date>(x).ticks(tickInterval).tickFormat(d => format(d)));

    const yAxis = svg.append('g')
      .attr('class', 'axis y-axis')
      .call(d3.axisLeft(y).tickSize(0).tickFormat(id => titleById.get(id) ?? ''));

    yAxis.selectAll('.tick text')
      .attr('class', 'y-axis-label')
      .call(selection => this.truncateYAxisLabels(selection, maxLabelWidth));

    svg.append('g')
      .attr('class', 'grid')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(-innerHeight).tickFormat(() => ''));
  }

  private resolveTimeAxisTicks(minDate: Date, maxDate: Date): {
    tickInterval: d3.TimeInterval;
    tickFormatString: string;
  } {
    const yearsDiff = diffCalendarDays(minDate, maxDate) / 365;
    if (yearsDiff > 3) {
      return { tickInterval: d3.timeYear.every(1) ?? d3.timeYear, tickFormatString: '%Y' };
    }
    if (yearsDiff > 1) {
      return { tickInterval: d3.timeMonth.every(3) ?? d3.timeMonth, tickFormatString: '%b %Y' };
    }
    if (yearsDiff > 0.5) {
      return { tickInterval: d3.timeMonth.every(2) ?? d3.timeMonth, tickFormatString: '%b %Y' };
    }
    return { tickInterval: d3.timeMonth.every(1) ?? d3.timeMonth, tickFormatString: '%b %Y' };
  }

  private renderBookGroups(
    svg: SvgGroupSelection,
    books: Book[],
    dailyStatsMap: Map<number, DailyReadingStat[]>,
    x: d3.ScaleTime<number, number>,
    y: d3.ScaleBand<string>,
    barHeight: number
  ): void {
    const bookGroups = svg.selectAll<SVGGElement, Book>('.book-group')
      .data(books, d => String(d.id))
      .enter()
      .append('g')
      .attr('class', 'book-group')
      .attr('transform', d => `translate(0, ${y(String(d.id)) ?? 0})`);

    bookGroups.append('rect')
      .attr('class', 'gantt-bar')
      .attr('x', d => x(d.firstRead))
      .attr('width', d => Math.max(2, x(d.lastRead) - x(d.firstRead)))
      .attr('height', barHeight)
      .attr('rx', 3)
      .attr('ry', 3)
      .style('fill', d => withOpacity(d.color, 0.3));

    bookGroups.each((book, i, nodes) => {
      const group = d3.select(nodes[i]);
      const activityBlocks = this.buildActivityBlocks(dailyStatsMap.get(book.id) ?? []);

      group.selectAll('.activity-block')
        .data(activityBlocks)
        .enter()
        .append('rect')
        .attr('class', 'activity-block')
        .attr('x', d => x(d.start))
        .attr('width', d => Math.max(1, x(d3.timeDay.offset(d.end, 1)) - x(d.start)))
        .attr('height', barHeight)
        .style('fill', book.color);
    });

    bookGroups.append('rect')
      .attr('class', 'tooltip-rect')
      .attr('x', d => x(d.firstRead))
      .attr('width', d => Math.max(2, x(d.lastRead) - x(d.firstRead)))
      .attr('height', barHeight)
      .attr('fill', 'transparent')
      .on('mouseover', (event: MouseEvent, d: Book) => {
        this.tooltipService.show(event, d.title, d.color, [
          { label: 'Started', value: formatDate(d.firstRead), type: 'text' },
          { label: 'Finished', value: formatDate(d.lastRead), type: 'text' },
          { label: 'Duration', value: d.totalSeconds, type: 'duration' },
          { label: 'Active Days', value: d.activeDays, type: 'text' }
        ]);
      })
      .on('mousemove', (event: MouseEvent) => this.tooltipService.move(event))
      .on('mouseout', () => this.tooltipService.hide());
  }

  private buildActivityBlocks(bookStats: DailyReadingStat[]): { start: Date; end: Date }[] {
    const uniqueDates = Array.from(new Set(bookStats.map(s => s.date.getTime()))).sort((a, b) => a - b);
    if (!uniqueDates.length) return [];

    const blocks: { start: Date; end: Date }[] = [];
    let current = { start: new Date(uniqueDates[0]), end: new Date(uniqueDates[0]) };

    for (let i = 1; i < uniqueDates.length; i++) {
      const currentDate = new Date(uniqueDates[i]);
      const prevDate = new Date(uniqueDates[i - 1]);
      if (diffCalendarDays(prevDate, currentDate) <= 7) {
        current.end = currentDate;
      } else {
        blocks.push(current);
        current = { start: currentDate, end: currentDate };
      }
    }
    blocks.push(current);
    return blocks;
  }

  private truncateYAxisLabels(selection: d3.Selection<d3.BaseType, unknown, SVGGElement, unknown>, width: number): void {
    selection.each((_, i, nodes) => {
      const textElement = d3.select(nodes[i] as SVGTextElement);
      const originalText = textElement.text();
      const textNode = textElement.node();
      if (!textNode) return;

      textElement.select('title').remove();

      let textLength = textNode.getComputedTextLength();
      if (textLength > width) {
        let truncatedText = originalText;
        while (textLength > width && truncatedText.length > 3) {
          truncatedText = truncatedText.slice(0, -1);
          textElement.text(`${truncatedText}…`);
          textLength = textNode.getComputedTextLength();
        }
        textElement.append('title').text(originalText);
      }
    });
  }
}
