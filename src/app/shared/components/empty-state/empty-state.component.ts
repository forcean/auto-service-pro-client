import { Component, Input } from '@angular/core';
import { Inbox, LucideIconData } from 'lucide-angular';

/** Empty / no-result placeholder for tables, lists and panels. Actions go in the content slot. */
@Component({
  selector: 'app-empty-state',
  standalone: false,
  template: `
    <div class="ds-empty" [class.py-8]="compact" role="status">
      <span class="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-content-muted" aria-hidden="true">
        <lucide-icon [img]="icon" class="h-6 w-6"></lucide-icon>
      </span>
      <p class="ds-empty-title">{{ title }}</p>
      <p *ngIf="description" class="ds-empty-text">{{ description }}</p>
      <div class="mt-2 flex flex-wrap justify-center gap-2"><ng-content></ng-content></div>
    </div>
  `,
})
export class EmptyStateComponent {
  @Input() title = 'ไม่พบข้อมูล';
  @Input() description = '';
  @Input() icon: LucideIconData = Inbox;
  @Input() compact = false;
}
