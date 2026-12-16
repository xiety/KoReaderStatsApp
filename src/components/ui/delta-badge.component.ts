import { Component, input } from '@angular/core';
import { ComparisonBadge } from '../../utils/comparison.utils';

@Component({
  selector: 'app-delta-badge',
  template: `
    <span class="delta-badge"
      [class.up]="badge().direction === 'up'"
      [class.down]="badge().direction === 'down'"
      [class.flat]="badge().direction === 'flat'">
      {{ badge().text }}
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-self: flex-start;
      margin-top: 6px;
    }

    .delta-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .delta-badge.up {
      background: #dcfce7;
      color: #15803d;
    }

    .delta-badge.down {
      background: #ffe4e6;
      color: #be123c;
    }

    .delta-badge.flat {
      background: var(--color-slate-100);
      color: var(--color-slate-600);
    }
  `
})
export class DeltaBadgeComponent {
  readonly badge = input.required<ComparisonBadge>();
}
