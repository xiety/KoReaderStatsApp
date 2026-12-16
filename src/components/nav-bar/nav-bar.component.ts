import { Component, inject } from '@angular/core';
import { APP_TABS, AppTab } from '../../models/domain';
import { AppStateService } from '../../services/app-state.service';
import { IconComponent } from '../ui/icon.component';

@Component({
  selector: 'app-nav-bar',
  imports: [IconComponent],
  templateUrl: './nav-bar.component.html',
  styleUrl: './nav-bar.component.css'
})
export class NavBarComponent {
  protected readonly state = inject(AppStateService);
  protected readonly tabs = APP_TABS;

  protected onTabClick(tab: AppTab): void {
    this.state.setTab(tab);
  }

  protected onReset(): void {
    this.state.setUploadModalVisibility(true);
  }
}
