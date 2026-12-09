import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-angular';
import { Subscription, filter } from 'rxjs';
import { IMenu } from '../shared/interface/sidebar.interface';

const SIDEBAR_COLLAPSED_KEY = 'asp-sidebar-collapsed';
const DESKTOP_MIN_WIDTH = 1024;

/**
 * Authenticated application shell.
 *
 * ≥ 1024px: persistent sidebar, collapsible to an icon rail (remembered).
 * < 1024px: off-canvas drawer opened from the header menu button.
 */
@Component({
  selector: 'app-common-layout-pages',
  standalone: false,
  templateUrl: './common-layout-pages.component.html',
  styleUrl: './common-layout-pages.component.scss'
})
export class CommonLayoutPagesComponent implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly subscriptions = new Subscription();

  readonly icons = { close: X, collapse: PanelLeftClose, expand: PanelLeftOpen };

  /** Viewport is below the desktop breakpoint: sidebar behaves as a drawer. */
  isUseOffcanvas = false;
  /** Drawer is open (mobile / tablet only). */
  isSidebarOverlayOpen = false;
  /** Desktop sidebar collapsed to the icon rail. */
  isDesktopCollapsed = this.readCollapsed();
  menus: IMenu[] = [];

  @ViewChild('mainContent', { static: false }) mainContent!: ElementRef<HTMLElement>;

  get isRail(): boolean {
    return !this.isUseOffcanvas && this.isDesktopCollapsed;
  }

  ngOnInit(): void {
    this.document.documentElement.classList.add('app-shell-active');
    this.checkWindowSize();
    this.subscriptions.add(
      this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe(() => {
          this.scrollToTop();
          this.closeSidebar();
        }),
    );
  }

  ngOnDestroy(): void {
    this.document.documentElement.classList.remove('app-shell-active');
    this.subscriptions.unsubscribe();
  }

  /** Header menu button / rail toggle. */
  toggleSidebar(): void {
    if (this.isUseOffcanvas) {
      this.isSidebarOverlayOpen = !this.isSidebarOverlayOpen;
    } else {
      this.setDesktopCollapsed(!this.isDesktopCollapsed);
    }
  }

  /**
   * Sidebar asks to collapse (true) or expand (false): on mobile after a
   * navigation, on desktop when a parent item is clicked in rail mode.
   */
  onSidebarToggled(isMinibar: boolean): void {
    if (this.isUseOffcanvas) {
      this.isSidebarOverlayOpen = !isMinibar;
    } else {
      this.setDesktopCollapsed(isMinibar);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkWindowSize();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeSidebar();
  }

  closeSidebar(): void {
    this.isSidebarOverlayOpen = false;
  }

  scrollToTop(): void {
    this.mainContent?.nativeElement.scrollTo(0, 0);
  }

  scrollToBottom(): void {
    const el = this.mainContent?.nativeElement;
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }

  private checkWindowSize(): void {
    const isMobile = window.innerWidth < DESKTOP_MIN_WIDTH;
    if (isMobile !== this.isUseOffcanvas) {
      this.isUseOffcanvas = isMobile;
      this.isSidebarOverlayOpen = false;
    }
  }

  private setDesktopCollapsed(collapsed: boolean): void {
    this.isDesktopCollapsed = collapsed;
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Storage unavailable: preference lasts for this session only.
    }
  }

  private readCollapsed(): boolean {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
