import { Component, Input } from '@angular/core';

/**
 * Standard page header: optional eyebrow / back link slot, title, subtitle and
 * a right-aligned actions slot (`<ng-container actions>`), stacking on mobile.
 */
@Component({
  selector: 'app-page-header',
  standalone: false,
  template: `
    <header class="ds-page-header">
      <div class="min-w-0">
        <ng-content select="[eyebrow]"></ng-content>
        <h1 class="ds-page-title">{{ title }}</h1>
        <p *ngIf="subtitle" class="ds-page-subtitle">{{ subtitle }}</p>
        <ng-content></ng-content>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <ng-content select="[actions]"></ng-content>
      </div>
    </header>
  `,
})
export class PageHeaderComponent {
  @Input({ required: true }) title = '';
  @Input() subtitle = '';
}
