import { Component, computed, input } from '@angular/core';

export type IconName =
  | 'folder'
  | 'close'
  | 'upload'
  | 'rocket'
  | 'alert'
  | 'search'
  | 'clear'
  | 'arrow-left'
  | 'chevrons-left'
  | 'chevrons-right'
  | 'chevron-left'
  | 'chevron-right';

interface IconDefinition {
  viewBox: string;
  mode: 'stroke' | 'fill';
  strokeWidth?: string;
  path: string;
  clipRule?: string;
}

const ICONS: Record<IconName, IconDefinition> = {
  folder: {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '1.75',
    path: 'M3.75 9.776c.112-.017.227-.026.344-.026h15.812c.117 0 .232.009.344.026m-16.5 0a2.25 2.25 0 0 0-1.883 2.542l.857 6a2.25 2.25 0 0 0 2.227 1.932H19.05a2.25 2.25 0 0 0 2.227-1.932l.857-6a2.25 2.25 0 0 0-1.883-2.542m-16.5 0V6A2.25 2.25 0 0 1 6 3.75h3.879a1.5 1.5 0 0 1 1.06.44l2.122 2.12a1.5 1.5 0 0 0 1.06.44H18A2.25 2.25 0 0 1 20.25 9v.776'
  },
  close: {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '2',
    path: 'M6 18L18 6M6 6l12 12'
  },
  upload: {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '1.5',
    path: 'M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5'
  },
  rocket: {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '2',
    path: 'M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z'
  },
  alert: {
    viewBox: '0 0 20 20',
    mode: 'fill',
    clipRule: 'evenodd',
    path: 'M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z'
  },
  search: {
    viewBox: '0 0 20 20',
    mode: 'fill',
    clipRule: 'evenodd',
    path: 'M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z'
  },
  clear: {
    viewBox: '0 0 20 20',
    mode: 'fill',
    path: 'M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z'
  },
  'arrow-left': {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '2.5',
    path: 'M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18'
  },
  'chevrons-left': {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '2',
    path: 'M18.75 19.5l-7.5-7.5 7.5-7.5m-6 15L5.25 12l7.5-7.5'
  },
  'chevrons-right': {
    viewBox: '0 0 24 24',
    mode: 'stroke',
    strokeWidth: '2',
    path: 'M11.25 4.5l7.5 7.5-7.5 7.5m-6-15l7.5 7.5-7.5 7.5'
  },
  'chevron-left': {
    viewBox: '0 0 24 24',
    mode: 'fill',
    clipRule: 'evenodd',
    path: 'M7.72 12.53a.75.75 0 010-1.06l7.5-7.5a.75.75 0 111.06 1.06L9.31 12l6.97 6.97a.75.75 0 11-1.06 1.06l-7.5-7.5z'
  },
  'chevron-right': {
    viewBox: '0 0 24 24',
    mode: 'fill',
    clipRule: 'evenodd',
    path: 'M16.28 11.47a.75.75 0 010 1.06l-7.5 7.5a.75.75 0 01-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 011.06-1.06l7.5 7.5z'
  }
};

@Component({
  selector: 'app-icon',
  template: `
    <svg xmlns="http://www.w3.org/2000/svg"
      [attr.viewBox]="def().viewBox"
      [attr.fill]="def().mode === 'fill' ? 'currentColor' : 'none'"
      [attr.stroke]="def().mode === 'stroke' ? 'currentColor' : 'none'"
      [attr.stroke-width]="def().mode === 'stroke' ? (strokeWidth() ?? def().strokeWidth) : null"
      [style.width.px]="size()"
      [style.height.px]="size()">
      <path
        [attr.d]="def().path"
        [attr.fill-rule]="def().clipRule ?? null"
        [attr.clip-rule]="def().clipRule ?? null"
        [attr.stroke-linecap]="def().mode === 'stroke' ? 'round' : null"
        [attr.stroke-linejoin]="def().mode === 'stroke' ? 'round' : null" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      line-height: 0;
    }
  `
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(16);
  readonly strokeWidth = input<string | null>(null);

  protected readonly def = computed(() => ICONS[this.name()]);
}
