import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BadgePopup } from './presentation/shell/badge-popup';
import { UpdateBanner } from './presentation/shell/update-banner';
import { ThemeStore } from './presentation/state/theme-store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, UpdateBanner, BadgePopup],
  template: '<app-update-banner /><router-outlet /><app-badge-popup />',
})
export class App {
  constructor() {
    inject(ThemeStore); // applies the chosen look (cute or dark) as the app starts
  }
}
