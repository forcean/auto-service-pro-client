import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SharedModule } from '../../shared/shared.module';
import { BillingRoutingModule } from './billing-routing.module';
import { BillingWorkspaceComponent } from './billing-workspace/billing-workspace.component';
import { BillingPaymentComponent } from './billing-payment/billing-payment.component';
import { ProvincePipe } from '../../shared/pipes/province.pipe';
import { AccountingWorkspaceComponent } from './accounting-workspace/accounting-workspace.component';

@NgModule({
  declarations: [BillingWorkspaceComponent, BillingPaymentComponent, AccountingWorkspaceComponent],
  imports: [CommonModule, FormsModule, SharedModule, BillingRoutingModule, ProvincePipe],
})
export class BillingModule {}
