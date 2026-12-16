import { Injectable, signal } from '@angular/core';
import { TooltipItem, TooltipValueType } from '../models/domain';
import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from '../utils/date.utils';
import { formatHoursFromSeconds, formatMinutesFromSeconds, formatValue } from '../utils/format.utils';

export interface TooltipEntry {
  label: string;
  value: string;
  detail?: string;
}

export interface TooltipState {
  visible: boolean;
  mouseX: number;
  mouseY: number;
  title: string;
  color: string;
  empty: boolean;
  entries: TooltipEntry[];
}

function buildDurationEntry(label: string, totalSeconds: number): TooltipEntry {
  return {
    label,
    value: formatMinutesFromSeconds(totalSeconds),
    detail: `(${formatHoursFromSeconds(totalSeconds)})`
  };
}

const TOOLTIP_FORMATTERS: Record<
  Exclude<TooltipValueType, 'text'>,
  (label: string, value: number) => TooltipEntry
> = {
  duration: (label, seconds) => buildDurationEntry(label, seconds),
  hours: (label, hours) => buildDurationEntry(label, hours * SECONDS_PER_HOUR),
  minutes: (label, minutes) => buildDurationEntry(label, minutes * SECONDS_PER_MINUTE),
  pages: (label, pages) => ({ label, value: formatValue(pages, 'pages') }),
  days: (label, days) => ({ label, value: formatValue(days, 'days') }),
  number: (label, num) => ({ label, value: formatValue(num, 'number') })
};

const INITIAL_STATE: TooltipState = {
  visible: false,
  mouseX: 0,
  mouseY: 0,
  title: '',
  color: '',
  empty: false,
  entries: []
};

@Injectable({
  providedIn: 'root'
})
export class ChartTooltipService {
  readonly state = signal<TooltipState>(INITIAL_STATE);

  show(event: MouseEvent | PointerEvent, title: string, color: string, items: TooltipItem[]): void {
    const { x, y } = this.extractCoords(event);
    this.state.set({
      visible: true,
      mouseX: x,
      mouseY: y,
      title,
      color,
      empty: false,
      entries: items.map(item => this.formatEntry(item))
    });
  }

  showEmpty(event: MouseEvent | PointerEvent, title: string): void {
    const { x, y } = this.extractCoords(event);
    this.state.set({
      visible: true,
      mouseX: x,
      mouseY: y,
      title,
      color: '',
      empty: true,
      entries: []
    });
  }

  move(event: MouseEvent | PointerEvent): void {
    const { x, y } = this.extractCoords(event);
    this.state.update(prev => (prev.visible ? { ...prev, mouseX: x, mouseY: y } : prev));
  }

  hide(): void {
    this.state.update(prev => (prev.visible ? { ...prev, visible: false } : prev));
  }

  private extractCoords(event: MouseEvent | PointerEvent): { x: number; y: number } {
    const source = (event as { sourceEvent?: MouseEvent }).sourceEvent ?? event;
    return { x: source.clientX, y: source.clientY };
  }

  private formatEntry(item: TooltipItem): TooltipEntry {
    const label = item.label ?? '';
    if (item.type && item.type !== 'text' && typeof item.value === 'number') {
      return TOOLTIP_FORMATTERS[item.type](label, item.value);
    }
    return { label, value: String(item.value) };
  }
}
