import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

/** Must match the inline pre-boot script in src/index.html. */
export const THEME_STORAGE_KEY = 'asp-theme';

const PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

/**
 * Central light/dark theme state.
 *
 * The theme is applied as `data-theme` on <html>; all colours come from CSS
 * variables (src/assets/styles/_tokens.scss), so switching never re-renders
 * components or reloads the page. index.html applies the stored theme before
 * Angular boots to avoid a flash of the wrong theme.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)') ?? null;

  private readonly systemDark = signal(this.media?.matches ?? false);
  readonly preference = signal<ThemePreference>(this.readStoredPreference());
  readonly resolved = computed<ResolvedTheme>(() => {
    const pref = this.preference();
    if (pref === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return pref;
  });

  private readonly onSystemChange = (event: MediaQueryListEvent): void => {
    this.systemDark.set(event.matches);
    this.apply(false);
  };

  constructor() {
    this.media?.addEventListener('change', this.onSystemChange);
    this.apply(false);
  }

  ngOnDestroy(): void {
    this.media?.removeEventListener('change', this.onSystemChange);
  }

  setPreference(preference: ThemePreference): void {
    this.preference.set(preference);
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Storage unavailable (private mode / policy): theme still applies for this session.
    }
    this.apply(true);
  }

  private apply(animate: boolean): void {
    const root = this.document.documentElement;
    const theme = this.resolved();

    if (animate) {
      root.classList.add('theme-transition');
      this.document.defaultView?.setTimeout(() => root.classList.remove('theme-transition'), 250);
    }

    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  }

  private readStoredPreference(): ThemePreference {
    try {
      const stored = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return PREFERENCES.includes(stored as ThemePreference) ? (stored as ThemePreference) : 'system';
    } catch {
      return 'system';
    }
  }
}
