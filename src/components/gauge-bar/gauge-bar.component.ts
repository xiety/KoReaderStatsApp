import { Component, computed, input } from '@angular/core';
import { ratioToHueColor } from '../../utils/color.utils';

@Component({
  selector: 'app-gauge-bar',
  styleUrl: './gauge-bar.component.css',
  template: `
    <div class="gauge-root" [title]="tooltip()">
      <div class="track">
        <div class="bar" [style.width.%]="activePercent()" [style.background-color]="activeColor()"></div>
      </div>
    </div>
  `
})
export class GaugeBarComponent {
  readonly localRel = input<number>(0);
  readonly globalRel = input<number>(0);
  readonly localLabel = input<string>('Local');
  readonly globalLabel = input<string>('Global');
  readonly showGlobal = input<boolean>(false);

  protected readonly localPercent = computed(() => Math.min(100, Math.max(0, this.localRel() * 100)));
  protected readonly globalPercent = computed(() => Math.min(100, Math.max(0, this.globalRel() * 100)));
  protected readonly activePercent = computed(() => (this.showGlobal() ? this.globalPercent() : this.localPercent()));
  protected readonly activeColor = computed(() => ratioToHueColor(this.showGlobal() ? this.globalRel() : this.localRel()));
  protected readonly tooltip = computed(
    () => `${this.localLabel()}: ${Math.round(this.localPercent())}%\n${this.globalLabel()}: ${Math.round(this.globalPercent())}%`
  );
}
