import { Component, ElementRef, inject, input, viewChild } from '@angular/core';
import * as d3 from 'd3';
import { ChartDataPoint } from '../../models/domain';
import { ChartTooltipService } from '../../services/chart-tooltip.service';
import { ChartMargin, ElementSize, clearChart, createChartSvg, setupChartRenderer } from '../../utils/chart.utils';
import { SECONDS_PER_HOUR, offsetNoonDate } from '../../utils/date.utils';

@Component({
  selector: 'app-combo-chart',
  styleUrl: './combo-chart.component.css',
  template: `
    <div class="chart-wrapper">
      <div #chartContainer class="chart-drawing-area"></div>
    </div>
  `
})
export class ComboChartComponent {
  readonly data = input.required<ChartDataPoint[]>();
  readonly barColor = input<string>('#94a3b8');
  readonly lineColor = input<string>('#10b981');

  readonly chartContainer = viewChild<ElementRef<HTMLElement>>('chartContainer');
  private readonly tooltipService = inject(ChartTooltipService);

  constructor() {
    setupChartRenderer(this.chartContainer, (element, size) => this.renderChart(element, size));
  }

  private renderChart(element: HTMLElement, size: ElementSize): void {
    const data = this.data();
    const barColor = this.barColor();
    const lineColor = this.lineColor();

    clearChart(element);
    if (!data.length) return;

    const validData = data.filter((d): d is ChartDataPoint & { date: Date } => d.date instanceof Date);
    if (!validData.length) return;

    const margin: ChartMargin = { top: 20, right: 50, bottom: 40, left: 50 };
    const width = size.width - margin.left - margin.right;
    const height = size.height - margin.top - margin.bottom;
    if (width <= 0 || height <= 0) return;

    const svg = createChartSvg(element, width, height, margin);

    const minDate = d3.min(validData, d => d.date);
    const maxDate = d3.max(validData, d => d.date);
    if (!minDate || !maxDate) return;

    const x = d3.scaleTime()
      .domain([offsetNoonDate(minDate, -1), offsetNoonDate(maxDate, 0)])
      .range([0, width]);

    svg.append('g')
      .attr('class', 'axis x-axis')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(5));

    const maxDaily = d3.max(validData, d => d.secondaryValue ?? 0) ?? 0;
    const y1 = d3.scaleLinear().domain([0, maxDaily * 1.2]).range([height, 0]);

    svg.append('g')
      .attr('class', 'axis y-axis-left')
      .call(d3.axisLeft(y1).ticks(5))
      .style('color', barColor);

    svg.append('text')
      .attr('class', 'axis-title')
      .attr('transform', 'rotate(-90)')
      .attr('y', -35)
      .attr('x', -height / 2)
      .style('fill', barColor)
      .text('Daily Hours');

    const maxTotal = d3.max(validData, d => d.value) ?? 0;
    const y2 = d3.scaleLinear().domain([0, maxTotal * 1.05]).range([height, 0]);

    svg.append('g')
      .attr('class', 'axis y-axis-right')
      .attr('transform', `translate(${width}, 0)`)
      .call(d3.axisRight(y2).ticks(5))
      .style('color', lineColor);

    svg.append('text')
      .attr('class', 'axis-title')
      .attr('transform', 'rotate(-90)')
      .attr('y', width + 35)
      .attr('x', -height / 2)
      .style('fill', lineColor)
      .text('Cumulative Hours');

    svg.append('g')
      .attr('class', 'grid')
      .call(d3.axisRight(y2).tickSize(-width).tickFormat(() => ''));

    svg.selectAll('rect.combo-bar')
      .data(validData)
      .join('rect')
      .attr('class', 'combo-bar')
      .attr('x', d => Math.round(x(offsetNoonDate(d.date, -1))))
      .attr('y', d => y1(d.secondaryValue ?? 0))
      .attr('width', d => {
        const startX = Math.round(x(offsetNoonDate(d.date, -1)));
        const endX = Math.round(x(offsetNoonDate(d.date, 0)));
        return Math.max(1, endX - startX);
      })
      .attr('height', d => height - y1(d.secondaryValue ?? 0))
      .attr('fill', barColor);

    const area = d3.area<ChartDataPoint & { date: Date }>()
      .x(d => x(d.date))
      .y0(height)
      .y1(d => y2(d.value));

    svg.append('path')
      .datum(validData)
      .attr('class', 'chart-area')
      .attr('fill', lineColor)
      .attr('d', area);

    const line = d3.line<ChartDataPoint & { date: Date }>()
      .x(d => x(d.date))
      .y(d => y2(d.value));

    svg.append('path')
      .datum(validData)
      .attr('class', 'chart-line')
      .attr('stroke', lineColor)
      .attr('d', line);

    const bisect = d3.bisector<ChartDataPoint & { date: Date }, Date>(d => d.date).left;
    const hoverLine = svg.append('line').attr('class', 'hover-line').attr('y1', 0).attr('y2', height);
    const focusCircle = svg.append('circle')
      .style('display', 'none')
      .attr('r', 4)
      .attr('fill', lineColor)
      .attr('stroke', 'white')
      .attr('stroke-width', 2);

    svg.append('rect')
      .attr('class', 'hover-overlay')
      .attr('width', width)
      .attr('height', height)
      .on('pointerenter', () => {
        hoverLine.classed('active', true);
        focusCircle.style('display', null);
      })
      .on('pointerleave', () => {
        hoverLine.classed('active', false);
        focusCircle.style('display', 'none');
        this.tooltipService.hide();
      })
      .on('pointermove', (event: PointerEvent) => {
        const [mx] = d3.pointer(event, element);
        const chartX = mx - margin.left;
        if (chartX < 0 || chartX > width) return;

        const x0 = x.invert(chartX);
        const i = bisect(validData, x0, 1);
        const d0 = validData[i - 1];
        const d1 = validData[i];
        const point = d1 && d0
          ? (x0.getTime() - d0.date.getTime() > d1.date.getTime() - x0.getTime() ? d1 : d0)
          : (d0 ?? d1);
        if (!point) return;

        const xPos = x(point.date);
        const yPos = y2(point.value);
        hoverLine.attr('x1', xPos).attr('x2', xPos);
        focusCircle.attr('cx', xPos).attr('cy', yPos);

        this.tooltipService.show(event, point.label, lineColor, [
          { label: 'Daily', value: (point.secondaryValue ?? 0) * SECONDS_PER_HOUR, type: 'duration' },
          { label: 'Total', value: point.value * SECONDS_PER_HOUR, type: 'duration' },
          { label: 'Pages', value: point.pages ?? 0, type: 'pages' }
        ]);
      });
  }
}
