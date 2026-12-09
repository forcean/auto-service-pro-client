import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';

import { IUpdateTaskRequest, IWorkOrderTask } from '../../interface/repair-flow.interface';
import { UserList } from '../../interface/table-user-management.interface';

@Component({
  selector: 'app-task-edit-modal',
  standalone: false,
  templateUrl: './task-edit-modal.component.html',
  styleUrl: './task-edit-modal.component.scss',
})
export class TaskEditModalComponent implements OnChanges {
  @Input() isOpen = false;
  @Input() task: IWorkOrderTask | null = null;
  @Input() mechanics: UserList[] = [];
  @Input() taskGroups: IWorkOrderTask[] = [];
  @Input() isSubmitting = false;
  @Input() isMechanicMode = false;

  @Output() close = new EventEmitter<void>();
  @Output() save = new EventEmitter<IUpdateTaskRequest>();

  form: IUpdateTaskRequest = {};
  mechanicIds: string[] = [];
  readonly priorities = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

  get estimateHoursPart(): number {
    return Math.floor(Number(this.form.estimateMinute || 0) / 60);
  }

  get estimateRemainderPart(): number {
    return Number(this.form.estimateMinute || 0) % 60;
  }

  get actualHoursPart(): number {
    return Math.floor(Number(this.form.actualMinute || 0) / 60);
  }

  get actualRemainderPart(): number {
    return Number(this.form.actualMinute || 0) % 60;
  }

  get hasMechanicAssignmentChanged(): boolean {
    if (!this.task) return false;
    const current = (this.task.mechanics ?? []).map((mechanic) => mechanic.mechanicId).sort();
    const next = [...this.mechanicIds].sort();
    return current.length !== next.length || current.some((id, index) => id !== next[index]);
  }

  formatMechanics(mechanics: Array<{ mechanicId: string; mechanicName?: string }> | undefined): string {
    const names = mechanics?.map((mechanic) => mechanic.mechanicName || mechanic.mechanicId) ?? [];
    return names.length ? names.join(', ') : 'ยังไม่มีผู้รับผิดชอบ';
  }

  setDuration(
    field: 'estimateMinute' | 'actualMinute',
    hours: unknown,
    minutes: unknown,
  ): void {
    const hoursValue = this.safeNonNegativeInteger(hours);
    const minutesValue = Math.min(59, this.safeNonNegativeInteger(minutes));
    this.form[field] = hoursValue * 60 + minutesValue;
  }

  formatDuration(minutes: number | undefined): string {
    const value = Math.max(0, Number(minutes) || 0);
    const hours = Math.floor(value / 60);
    const remainder = value % 60;
    if (!hours) return `${remainder} นาที`;
    if (!remainder) return `${hours} ชั่วโมง`;
    return `${hours} ชั่วโมง ${remainder} นาที`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['task'] && this.task) {
      this.form = {
        title: this.task.title,
        description: this.task.description,
        priority: this.task.priority,
        estimateMinute: this.task.estimateMinute,
        actualMinute: this.task.actualMinute,
        plannedStartDate: this.toDateTimeLocal(this.task.plannedStartDate),
        plannedFinishDate: this.toDateTimeLocal(this.task.plannedFinishDate),
        progress: this.task.progress,
        mechanics: this.task.mechanics,
        remark: this.task.remark,
        parentTaskNo: this.task.parentTaskNo ?? null,
        isRequired: this.task.isRequired !== false,
        dependsOn: this.task.dependsOn,
        sortOrder: this.task.sortOrder,
      };
      this.mechanicIds = this.task.mechanics?.map((mechanic) => mechanic.mechanicId) ?? [];
    }
  }

  onSave(): void {
    const title = this.form.title?.trim();
    if (!title) return;

    const assignedMechanics = this.isMechanicMode
      ? (this.task?.mechanics ?? [])
      : this.mechanics.length > 0
        ? this.mechanics
            .filter((mechanic) => this.mechanicIds.includes(mechanic.id))
            .map((mechanic) => ({
              mechanicId: mechanic.id,
              mechanicName: [mechanic.firstname, mechanic.lastname].filter(Boolean).join(' ') || mechanic.publicId,
            }))
        : (this.task?.mechanics ?? []);

    this.save.emit({
      ...this.form,
      title,
      description: this.form.description?.trim() || undefined,
      estimateMinute: Number(this.form.estimateMinute) || 0,
      actualMinute: Number(this.form.actualMinute) || 0,
      progress: Math.min(100, Math.max(0, Number(this.form.progress) || 0)),
      plannedStartDate: this.form.plannedStartDate || undefined,
      plannedFinishDate: this.form.plannedFinishDate || undefined,
      remark: this.form.remark?.trim() || undefined,
      handoffNote: this.hasMechanicAssignmentChanged ? this.form.handoffNote?.trim() || undefined : undefined,
      parentTaskNo: this.form.parentTaskNo || null,
      isRequired: this.form.isRequired !== false,
      dependsOn: this.form.dependsOn?.filter(Boolean) ?? [],
      sortOrder: Math.max(0, Number(this.form.sortOrder) || 0),
      mechanics: assignedMechanics,
    });
  }

  onBackdropClick(): void {
    if (!this.isSubmitting) this.close.emit();
  }

  isMechanicSelected(id: string): boolean {
    return this.mechanicIds.includes(id);
  }

  toggleMechanic(id: string): void {
    if (this.isMechanicMode) return;
    if (this.isMechanicSelected(id)) {
      this.mechanicIds = this.mechanicIds.filter((mId) => mId !== id);
    } else {
      this.mechanicIds = [...this.mechanicIds, id];
    }
  }

  removeMechanic(id: string, event?: Event): void {
    event?.stopPropagation();
    if (this.isMechanicMode) return;
    this.mechanicIds = this.mechanicIds.filter((mId) => mId !== id);
  }

  getMechanicInitials(name?: string): string {
    if (!name?.trim()) return 'M';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  private toDateTimeLocal(value?: string): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return offsetDate.toISOString().slice(0, 16);
  }

  private safeNonNegativeInteger(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  }
}
