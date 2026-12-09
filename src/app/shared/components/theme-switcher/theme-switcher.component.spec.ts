import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ThemeSwitcherComponent } from './theme-switcher.component';
import { THEME_STORAGE_KEY } from '../../../core/services/theme/theme.service';

describe('ThemeSwitcherComponent', () => {
  let fixture: ComponentFixture<ThemeSwitcherComponent>;

  beforeEach(async () => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    await TestBed.configureTestingModule({
      declarations: [ThemeSwitcherComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(ThemeSwitcherComponent);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem(THEME_STORAGE_KEY));

  it('renders three options with the system option pressed by default', () => {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons.length).toBe(3);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
  });

  it('switches theme when an option is clicked', () => {
    const dark: HTMLButtonElement = fixture.nativeElement.querySelectorAll('button')[1];
    dark.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(dark.getAttribute('aria-pressed')).toBe('true');
  });
});
