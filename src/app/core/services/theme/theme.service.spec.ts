import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;
  let previousTheme: string | null;

  beforeEach(() => {
    previousTheme = root.getAttribute('data-theme');
    localStorage.removeItem(THEME_STORAGE_KEY);
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    if (previousTheme) root.setAttribute('data-theme', previousTheme);
  });

  it('defaults to following the system preference', () => {
    const service = TestBed.inject(ThemeService);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    expect(service.preference()).toBe('system');
    expect(service.resolved()).toBe(systemDark ? 'dark' : 'light');
    expect(root.getAttribute('data-theme')).toBe(service.resolved());
  });

  it('applies and persists an explicit choice', () => {
    const service = TestBed.inject(ThemeService);
    service.setPreference('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    service.setPreference('light');
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(service.resolved()).toBe('light');
  });

  it('restores the stored preference and ignores invalid values', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(TestBed.inject(ThemeService).preference()).toBe('dark');

    TestBed.resetTestingModule();
    localStorage.setItem(THEME_STORAGE_KEY, 'neon');
    expect(TestBed.inject(ThemeService).preference()).toBe('system');
  });
});
