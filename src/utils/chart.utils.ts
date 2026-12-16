import { DestroyRef, ElementRef, Signal, afterNextRender, afterRenderEffect, inject } from '@angular/core';
import * as d3 from 'd3';
import { ChartTooltipService } from '../services/chart-tooltip.service';

export interface ChartMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ElementSize {
  width: number;
  height: number;
}

export type SvgGroupSelection = d3.Selection<SVGGElement, unknown, null, undefined>;

export function clearChart(element: HTMLElement): void {
  d3.select(element).selectAll('*').remove();
}

export function createChartSvg(
  element: HTMLElement,
  width: number,
  height: number,
  margin: ChartMargin
): SvgGroupSelection {
  return d3.select(element)
    .append('svg')
    .attr('width', width + margin.left + margin.right)
    .attr('height', height + margin.top + margin.bottom)
    .style('display', 'block')
    .append('g')
    .attr('transform', `translate(${margin.left},${margin.top})`);
}

export function setupChartRenderer(
  container: Signal<ElementRef<HTMLElement> | undefined>,
  render: (element: HTMLElement, size: ElementSize) => void
): void {
  const tooltipService = inject(ChartTooltipService);
  const destroyRef = inject(DestroyRef);
  let renderedWidth: number | undefined;

  afterRenderEffect({
    earlyRead: () => {
      const element = container()?.nativeElement;
      if (!element) return null;
      const { width, height } = element.getBoundingClientRect();
      return { element, width: Math.round(width), height: Math.round(height) };
    },
    write: layout => {
      const current = layout();
      if (!current || current.width <= 0) return;
      renderedWidth = current.width;
      render(current.element, { width: current.width, height: current.height });
    }
  });

  afterNextRender(() => {
    const element = container()?.nativeElement;
    if (!element) return;

    let rafId: number | null = null;
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width <= 0 || width === renderedWidth) return;
      renderedWidth = width;

      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        render(element, { width, height });
      });
    });

    observer.observe(element);
    destroyRef.onDestroy(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
    });
  });

  destroyRef.onDestroy(() => tooltipService.hide());
}
