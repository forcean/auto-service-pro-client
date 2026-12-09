import { Component, inject } from '@angular/core';
import { LucideIconData, Monitor, Moon, Sun } from 'lucide-angular';
import { ThemePreference, ThemeService } from '../../../core/services/theme/theme.service';

interface ThemeOption {
  value: ThemePreference;
  label: string;
  icon: LucideIconData;
}

/** Light / Dark / System segmented control for the application header. */
@Component({
  selector: 'app-theme-switcher',
  standalone: false,
  templateUrl: './theme-switcher.component.html',
})
export class ThemeSwitcherComponent {
  readonly theme = inject(ThemeService);

  readonly options: readonly ThemeOption[] = [
    { value: 'light', label: 'โหมดสว่าง', icon: Sun },
    { value: 'dark', label: 'โหมดมืด', icon: Moon },
    { value: 'system', label: 'ตามระบบ', icon: Monitor },
  ];

  select(value: ThemePreference): void {
    this.theme.setPreference(value);
  }
}
