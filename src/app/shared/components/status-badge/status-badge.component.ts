import { Component, Input } from '@angular/core';
import { WORK_ORDER_STATUS_CONFIG } from '../../constant/work-order-status.constant';

type StatusKey = keyof typeof WORK_ORDER_STATUS_CONFIG;

/**
 * Work-order status pill. Colours come from WORK_ORDER_STATUS_CONFIG so every
 * screen shows a status the same way; `label` overrides the default wording.
 */
@Component({
  selector: 'app-status-badge',
  standalone: false,
  template: `<span class="badge badge-dot" [ngClass]="tone">{{ text }}</span>`,
})
export class StatusBadgeComponent {
  @Input({ required: true }) status = '';
  @Input() label = '';

  get tone(): string {
    return WORK_ORDER_STATUS_CONFIG[this.status as StatusKey]?.badge ?? 'border-line bg-surface-muted text-content-secondary';
  }

  get text(): string {
    return this.label || WORK_ORDER_STATUS_CONFIG[this.status as StatusKey]?.label || this.status.replaceAll('_', ' ');
  }
}
