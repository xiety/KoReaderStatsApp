import { Component, input } from '@angular/core';

@Component({
  selector: 'app-scope-tag',
  template: `<span class="scope-tag">{{ label() }}</span>`,
  styles: `
    .scope-tag {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      color: var(--color-sky-700);
      background: var(--color-sky-50);
      border: 1px solid var(--color-sky-200);
      padding: 2px 8px;
      border-radius: 999px;
      white-space: nowrap;
    }
  `
})
export class ScopeTagComponent {
  readonly label = input.required<string>();
}
