import { Component, EventEmitter, HostBinding, Input, Output } from '@angular/core';
import { ArrowDown, ArrowUp, ArrowUpDown, LucideIconData } from 'lucide-angular';

/**
 * Table header cell with an accessible sort control.
 * Usage: <th appSortHeader [label]="..." [field]="key" [sortable]="true"
 *            [activeField]="sortField" [direction]="sortDirection" (sort)="onSort($event)"></th>
 */
@Component({
  selector: 'th[appSortHeader]',
  standalone: false,
  template: `
    <button *ngIf="sortable; else plain" type="button" class="th-sort" (click)="sort.emit(field)">
      {{ label }}
      <lucide-icon [img]="icon" class="th-sort-icon" [class.is-active]="isActive" aria-hidden="true"></lucide-icon>
    </button>
    <ng-template #plain>{{ label }}</ng-template>
  `,
})
export class SortHeaderComponent {
  @Input() label = '';
  @Input() field = '';
  @Input() sortable = false;
  @Input() activeField: string | null = null;
  @Input() direction: 'asc' | 'desc' | string | null = null;
  @Output() sort = new EventEmitter<string>();

  @HostBinding('attr.scope') readonly scope = 'col';

  @HostBinding('attr.aria-sort')
  get ariaSort(): string | null {
    if (!this.sortable) return null;
    if (!this.isActive) return 'none';
    return this.direction === 'asc' ? 'ascending' : 'descending';
  }

  get isActive(): boolean {
    return this.sortable && this.activeField === this.field;
  }

  get icon(): LucideIconData {
    if (!this.isActive) return ArrowUpDown;
    return this.direction === 'asc' ? ArrowUp : ArrowDown;
  }
}
