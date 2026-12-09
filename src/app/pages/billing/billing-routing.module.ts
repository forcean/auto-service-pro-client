import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { BillingWorkspaceComponent } from './billing-workspace/billing-workspace.component';
import { BillingPaymentComponent } from './billing-payment/billing-payment.component';
import { AccountingWorkspaceComponent } from './accounting-workspace/accounting-workspace.component';

const routes: Routes = [
  {
    path: '', pathMatch: 'full', component: BillingWorkspaceComponent,
    data: { permission: 'view:invoices' },
  },
  {
    path: 'payment', component: BillingPaymentComponent,
    data: { permission: 'view:invoices' },
  },
  {
    path: 'accounting', component: AccountingWorkspaceComponent,
    data: { permission: 'accounting-ledger' },
  },
  // {
  //   path: 'accounting', component: AccountingWorkspaceComponent,
  //   data: { permission: 'accounting-ledger' },
  // },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BillingRoutingModule {}
