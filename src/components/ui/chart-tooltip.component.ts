import { Component, ElementRef, afterRenderEffect, inject, viewChild } from '@angular/core';
import { ChartTooltipService } from '../../services/chart-tooltip.service';

@Component({
  selector: 'app-chart-tooltip',
  templateUrl: './chart-tooltip.component.html',
  styleUrl: './chart-tooltip.component.css'
})
export class ChartTooltipComponent {
  protected readonly tooltipService = inject(ChartTooltipService);
  readonly tooltipRef = viewChild<ElementRef<HTMLElement>>('tooltipRef');

  constructor() {
    afterRenderEffect({
      earlyRead: () => {
        const state = this.tooltipService.state();
        const el = this.tooltipRef()?.nativeElement;
        if (!state.visible || !el) return null;

        const width = el.offsetWidth;
        const height = el.offsetHeight;
        const padding = 12;
        const viewportWidth = document.documentElement.clientWidth;
        const viewportHeight = document.documentElement.clientHeight;

        let x = state.mouseX + padding;
        let y = state.mouseY + padding;

        if (x + width > viewportWidth) {
          x = state.mouseX - width - padding;
        }
        if (y + height > viewportHeight) {
          y = state.mouseY - height - padding;
        }

        return { el, x: Math.max(4, x), y: Math.max(4, y) };
      },
      write: layout => {
        const result = layout();
        if (!result) return;
        result.el.style.left = `${result.x}px`;
        result.el.style.top = `${result.y}px`;
      }
    });
  }
}
