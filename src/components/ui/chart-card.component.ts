import { Component, input } from '@angular/core';
import { ScopeTagComponent } from './scope-tag.component';

export interface StatPill {
  prefix?: string;
  value: string;
  suffix?: string;
  title?: string;
}

@Component({
  selector: 'app-chart-card',
  imports: [ScopeTagComponent],
  templateUrl: './chart-card.component.html',
  styleUrl: './chart-card.component.css'
})
export class ChartCardComponent {
  readonly title = input.required<string>();
  readonly scope = input<string | null>(null);
  readonly pills = input<StatPill[]>([]);
  readonly compact = input<boolean>(false);
  readonly scrollable = input<boolean>(false);
  readonly empty = input<boolean>(false);
  readonly emptyMessage = input<string>('');
}
