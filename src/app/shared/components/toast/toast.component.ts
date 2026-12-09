import { Component } from '@angular/core';
import { CircleAlert, CircleCheck, CircleX, Info, LucideIconData, X } from 'lucide-angular';
import { IToast, ToastService } from '../../services/toast.service';

const TONES: Record<IToast['type'], { icon: LucideIconData; cls: string }> = {
  success: { icon: CircleCheck, cls: 'bg-success-soft text-success' },
  error: { icon: CircleX, cls: 'bg-danger-soft text-danger' },
  warning: { icon: CircleAlert, cls: 'bg-warning-soft text-warning' },
  info: { icon: Info, cls: 'bg-info-soft text-info' },
};

@Component({
  selector: 'app-toast',
  standalone: false,
  templateUrl: './toast.component.html',
})
export class ToastComponent {
  readonly closeIcon = X;

  constructor(private readonly toastService: ToastService) {}

  get toasts$() {
    return this.toastService.toasts$;
  }

  dismiss(toast: IToast): void {
    this.toastService.dismiss(toast.id);
  }

  tone(type: IToast['type']): { icon: LucideIconData; cls: string } {
    return TONES[type] ?? TONES.info;
  }

  trackByToastId(_: number, toast: IToast): number {
    return toast.id;
  }
}
