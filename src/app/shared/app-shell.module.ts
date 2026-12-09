import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { House, LucideAngularModule, MapPinOff } from 'lucide-angular';
import { ModalCommonComponent } from './components/modal-common/modal-common.component';
import { ToastComponent } from './components/toast/toast.component';

/**
 * The few shared pieces the root (AppModule) needs: the global modal and toast
 * outlets plus the icons used by the eagerly loaded not-found page.
 *
 * Kept separate from SharedModule so the initial bundle does not pull in every
 * shared component and ApexCharts; SharedModule re-exports this module, so
 * lazy feature modules see the same declarations as before.
 */
@NgModule({
  declarations: [ModalCommonComponent, ToastComponent],
  imports: [CommonModule, LucideAngularModule.pick({ House, MapPinOff })],
  exports: [ModalCommonComponent, ToastComponent, LucideAngularModule],
})
export class AppShellModule {}
