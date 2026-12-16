import { Component, ElementRef, afterRenderEffect, inject, input, output, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { ChartDataPoint, ChartSegment, TooltipItem } from '../../models/domain';
import { ChartTooltipService } from '../../services/chart-tooltip.service';
import { ChartMargin, ElementSize, SvgGroupSelection, clearChart, createChartSvg, setupChartRenderer } from '../../utils/chart.utils';
import { SECONDS_PER_HOUR } from '../../utils/date.utils';
import { formatValue } from '../../utils/format.utils';

export type BarValueFormat = 'hours' | 'minutes' | 'number' | 'pages' | 'days';

type BarGroups = d3.Selection<d3.BaseType | SVGGElement, ChartDataPoint, SVGGElement, unknown>;

@Component({
  selector: 'app-bar-chart',
  styleUrl: './bar-chart.component.css',
  template: `
    <div class="chart-wrapper">
      <div #chartContainer class="chart-drawing-area"></div>
    </div>
  `
})
export class BarChartComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly color = input<string>('#3b82f6');
  readonly showTotalLabel = input<boolean>(false);
  readonly highlightedBookId = input<number | null>(null);
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
  readonly valueFormat = input<BarValueFormat>('hours');
  readonly tooltipLabel = input<string>('Total Duration');

  readonly barClick = output<ChartDataPoint>();
  readonly segmentHover = output<ChartSegment | null>();

  readonly chartContainer = viewChild<ElementRef<HTMLElement>>('chartContainer');

  private readonly tooltipService = inject(ChartTooltipService);

  constructor() {
    setupChartRenderer(this.chartContainer, (element, size) => this.renderChart(element, size));

    afterRenderEffect(() => {
      const id = this.highlightedBookId();
      const el = this.chartContainer()?.nativeElement;
      if (!el) return;
      const svg = d3.select(el).select('svg');
      if (!svg.empty()) {
        svg.selectAll<SVGRectElement, ChartSegment>('.bar-segment')
          .classed('dimmed', d => id !== null && id !== d.bookId);
      }
    });
  }

  private renderChart(element: HTMLElement, size: ElementSize): void {
    const data = this.data();
    const orientation = this.orientation();
    this.color();
    this.showTotalLabel();
    this.valueFormat();
    this.tooltipLabel();

    clearChart(element);
    if (!data.length) return;

    if (orientation === 'vertical') {
      this.renderVerticalChart(element, data, size);
    } else {
      this.renderHorizontalChart(element, data, size);
    }
  }

  private renderHorizontalChart(element: HTMLElement, data: ChartDataPoint[], size: ElementSize): void {
    if (element.parentElement) {
      element.parentElement.style.height = '';
    }

    const margin: ChartMargin = { top: this.showTotalLabel() ? 30 : 20, right: 20, bottom: 40, left: 50 };
    const width = size.width - margin.left - margin.right;
    const height = size.height - margin.top - margin.bottom;
    if (width <= 0 || height <= 0) return;

    const svg = createChartSvg(element, width, height, margin);

    const x = d3.scaleBand<string>()
      .range([0, width])
      .domain(data.map(d => d.label))
      .padding(0.2);

    svg.append('g')
      .attr('class', 'axis x-axis')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll('text')
      .attr('class', 'axis-text x-axis-text')
      .attr('transform', 'translate(-10,0)rotate(-45)');

    const yMax = d3.max(data, d => d.value) ?? 0;
    const safeYMax = yMax > 0 ? yMax * (this.showTotalLabel() ? 1.15 : 1) : 1;
    const y = d3.scaleLinear().domain([0, safeYMax]).range([height, 0]);

    svg.append('g').attr('class', 'axis y-axis').call(d3.axisLeft(y).ticks(5));
    svg.append('g').attr('class', 'grid').call(d3.axisLeft(y).tickSize(-width).tickFormat(() => ''));

    const groups = svg.selectAll('.bar-group')
      .data(data)
      .join('g')
      .attr('class', 'bar-group')
      .attr('transform', d => `translate(${x(d.label) ?? 0}, 0)`);

    this.drawHorizontalBars(groups, x, y, height);

    if (this.showTotalLabel()) {
      groups.append('text')
        .attr('class', 'bar-total-label')
        .attr('x', x.bandwidth() / 2)
        .attr('y', d => y(d.value) - 6)
        .attr('text-anchor', 'middle')
        .text(d => this.formatBarValue(d.value));
    }
  }

  private renderVerticalChart(element: HTMLElement, data: ChartDataPoint[], size: ElementSize): void {
    const margin: ChartMargin = { top: 10, right: 80, bottom: 30, left: 120 };
    const barHeight = 16;
    const barPadding = 4;
    const dynamicHeight = data.length * (barHeight + barPadding) + margin.top + margin.bottom;
    const height = dynamicHeight - margin.top - margin.bottom;
    const width = size.width - margin.left - margin.right;
    if (width <= 0 || height <= 0) return;

    if (element.parentElement) {
      element.parentElement.style.height = `${dynamicHeight}px`;
    }

    const svg = createChartSvg(element, width, height, margin);

    const xMax = d3.max(data, d => d.value) ?? 0;
    const x = d3.scaleLinear().domain([0, xMax * 1.05]).range([0, width]);

    svg.append('g')
      .attr('class', 'axis x-axis')
      .attr('transform', `translate(0, ${height})`)
      .call(d3.axisBottom(x).ticks(5));

    const y = d3.scaleBand<string>()
      .range([0, height])
      .domain(data.map(d => d.label).reverse())
      .padding(0.3);

    svg.append('g').attr('class', 'axis y-axis').call(d3.axisLeft(y));
    svg.append('g').attr('class', 'grid').call(d3.axisLeft(y).tickSize(-width).tickFormat(() => ''));

    const groups = svg.selectAll('.bar-group')
      .data(data)
      .join('g')
      .attr('class', 'bar-group')
      .attr('transform', d => `translate(0, ${y(d.label) ?? 0})`);

    this.drawVerticalBars(groups, x, y);

    if (this.showTotalLabel()) {
      groups.append('text')
        .attr('class', 'bar-total-label')
        .attr('x', d => x(d.value) + 6)
        .attr('y', y.bandwidth() / 2)
        .attr('text-anchor', 'start')
        .attr('dominant-baseline', 'middle')
        .text(d => this.formatBarValue(d.value));
    }
  }

  private drawHorizontalBars(
    groups: BarGroups,
    x: d3.ScaleBand<string>,
    y: d3.ScaleLinear<number, number>,
    height: number
  ): void {
    groups.each((d, i, nodes) => {
      const g = d3.select(nodes[i] as SVGGElement);
      if (d.segments?.length) {
        let current = 0;
        for (const seg of d.segments) {
          const next = current + seg.value;
          const barHeight = y(current) - y(next);
          if (barHeight > 0) {
            this.appendSegmentRect(g, d, seg, 0, y(next), x.bandwidth(), barHeight);
          }
          current = next;
        }
        return;
      }
      this.appendSingleRect(g, d, x.bandwidth(), y(d.value), height - y(d.value));
    });
  }

  private drawVerticalBars(
    groups: BarGroups,
    x: d3.ScaleLinear<number, number>,
    y: d3.ScaleBand<string>
  ): void {
    groups.each((d, i, nodes) => {
      const g = d3.select(nodes[i] as SVGGElement);
      if (d.segments?.length) {
        let current = 0;
        for (const seg of d.segments) {
          const next = current + seg.value;
          const barWidth = x(next) - x(current);
          if (barWidth > 0) {
            this.appendSegmentRect(g, d, seg, x(current), 0, barWidth, y.bandwidth());
          }
          current = next;
        }
        return;
      }
      this.appendSingleRect(g, d, x(d.value), 0, y.bandwidth());
    });
  }

  private appendSingleRect(
    g: SvgGroupSelection,
    d: ChartDataPoint,
    width: number,
    y: number,
    height: number
  ): void {
    const color = d.color || this.color();
    const rect = g.append('rect')
      .attr('x', 0)
      .attr('y', y)
      .attr('width', width)
      .attr('height', height)
      .attr('fill', color)
      .attr('rx', 4)
      .style('cursor', 'pointer');

    this.bindBarInteractions(rect, d, {
      onEnter: event => {
        d3.select(event.currentTarget as Element).classed('bar-hover', true);
        this.tooltipService.show(event, d.label, color, this.buildTooltipItems(d));
      },
      onLeave: event => {
        d3.select(event.currentTarget as Element).classed('bar-hover', false);
      }
    });
  }

  private appendSegmentRect(
    g: SvgGroupSelection,
    parent: ChartDataPoint,
    seg: ChartSegment,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const rect = g.append('rect')
      .datum(seg)
      .attr('class', 'bar-segment')
      .attr('x', x)
      .attr('width', width)
      .attr('y', y)
      .attr('height', height)
      .attr('fill', seg.color)
      .attr('rx', 1)
      .style('cursor', 'pointer');

    this.bindBarInteractions(rect, parent, {
      onEnter: event => {
        this.segmentHover.emit(seg);
        this.tooltipService.show(event, seg.label, seg.color, [
          { label: 'Duration', value: seg.value * SECONDS_PER_HOUR, type: 'duration' },
          { label: 'Pages', value: seg.pages ?? 0, type: 'pages' }
        ]);
      },
      onLeave: () => {
        this.segmentHover.emit(null);
      }
    });
  }

  private bindBarInteractions<TDatum>(
    rect: d3.Selection<SVGRectElement, TDatum, null, undefined>,
    clickTarget: ChartDataPoint,
    handlers: {
      onEnter: (event: MouseEvent) => void;
      onLeave: (event: MouseEvent) => void;
    }
  ): void {
    rect
      .on('mouseover', (event: MouseEvent) => handlers.onEnter(event))
      .on('mousemove', (event: MouseEvent) => this.tooltipService.move(event))
      .on('mouseout', (event: MouseEvent) => {
        handlers.onLeave(event);
        this.tooltipService.hide();
      })
      .on('click', (event: MouseEvent) => {
        event.stopPropagation();
        this.barClick.emit(clickTarget);
      });
  }

  private formatBarValue(value: number): string {
    const format = this.valueFormat();
    return formatValue(value, format === 'pages' ? 'pages-compact' : format);
  }

  private buildTooltipItems(d: ChartDataPoint): TooltipItem[] {
    const format = this.valueFormat();
    const items: TooltipItem[] = [{ label: this.tooltipLabel(), value: d.value, type: format }];

    if (d.pages && format !== 'pages') {
      items.push({ label: 'Pages', value: d.pages, type: 'pages' });
    }
    if (d.subLabel) {
      items.push({ label: 'Period', value: d.subLabel, type: 'text' });
    }
    if (d.tooltipDetails?.length) {
      items.push(...d.tooltipDetails);
    }
    return items;
  }
}
