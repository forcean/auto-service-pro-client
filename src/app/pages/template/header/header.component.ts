import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Maximize, Menu, Minimize } from 'lucide-angular';
import { Subscription, filter } from 'rxjs';
import { IMenu } from '../../../shared/interface/sidebar.interface';

interface PageContext {
  section: string | null;
  title: string;
}

@Component({
  selector: 'app-header',
  standalone: false,
  templateUrl: './header.component.html',
})
export class HeaderComponent implements OnInit, OnChanges, OnDestroy {
  private readonly router = inject(Router);
  private readonly subscriptions = new Subscription();

  /** Role-based menu tree (from the sidebar), used to name the current page. */
  @Input() menus: IMenu[] = [];
  @Input() isMobile = false;
  @Input() isSidebarOpen = false;
  @Output() menuToggled = new EventEmitter<void>();

  readonly icons = { menu: Menu, maximize: Maximize, minimize: Minimize };

  context: PageContext | null = null;
  isFullscreen = false;

  ngOnInit(): void {
    this.updateContext();
    this.subscriptions.add(
      this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe(() => this.updateContext()),
    );
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
  }

  ngOnChanges(): void {
    this.updateContext();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
  }

  toggleFullScreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err: Error) => {
        console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
      });
    } else {
      void document.exitFullscreen();
    }
  }

  private readonly onFullscreenChange = (): void => {
    this.isFullscreen = !!document.fullscreenElement;
  };

  /** Finds the most specific menu entry matching the current URL. */
  private updateContext(): void {
    const url = this.router.url.split('?')[0].split('#')[0];
    let best: { item: IMenu; parent: IMenu | null; length: number } | null = null;

    const consider = (item: IMenu, parent: IMenu | null): void => {
      const target = this.normalize(item.endpoint);
      if (target && (url === target || url.startsWith(`${target}/`)) && (!best || target.length > best.length)) {
        best = { item, parent, length: target.length };
      }
    };

    for (const menu of this.menus) {
      consider(menu, null);
      for (const child of menu.children) {
        consider(child, menu);
      }
    }

    const match = best as { item: IMenu; parent: IMenu | null } | null;
    this.context = match
      ? { section: match.parent?.displayName ?? null, title: match.item.displayName }
      : null;
  }

  private normalize(endpoint: string | null): string {
    if (!endpoint) return '';
    if (endpoint.startsWith('/portal')) return endpoint;
    return `/portal${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  }
}
