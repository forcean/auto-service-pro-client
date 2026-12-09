import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CommonLayoutPagesComponent } from './common-layout-pages.component';

describe('CommonLayoutPagesComponent', () => {
  let component: CommonLayoutPagesComponent;
  let fixture: ComponentFixture<CommonLayoutPagesComponent>;

  beforeEach(async () => {
    localStorage.removeItem('asp-sidebar-collapsed');
    await TestBed.configureTestingModule({
      declarations: [CommonLayoutPagesComponent],
      providers: [provideRouter([])],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CommonLayoutPagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem('asp-sidebar-collapsed'));

  it('should create and lock page scroll to the shell', () => {
    expect(component).toBeTruthy();
    expect(document.documentElement.classList).toContain('app-shell-active');
  });

  it('on desktop, toggling collapses to the rail and remembers it', () => {
    component.isUseOffcanvas = false;
    component.toggleSidebar();
    expect(component.isRail).toBeTrue();
    expect(localStorage.getItem('asp-sidebar-collapsed')).toBe('true');
  });

  it('on mobile, toggling opens the drawer and a sidebar navigation closes it', () => {
    component.isUseOffcanvas = true;
    component.toggleSidebar();
    expect(component.isSidebarOverlayOpen).toBeTrue();
    component.onSidebarToggled(true);
    expect(component.isSidebarOverlayOpen).toBeFalse();
  });

  it('removes the scroll lock when destroyed', () => {
    fixture.destroy();
    expect(document.documentElement.classList).not.toContain('app-shell-active');
  });
});
