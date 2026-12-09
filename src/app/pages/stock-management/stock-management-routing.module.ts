import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PartTransactionComponent } from './part-transaction/part-transaction.component';
import { PartIssueQueueComponent } from './part-issue-queue/part-issue-queue.component';
import { StockNotificationsComponent } from './stock-notifications/stock-notifications.component';
import { TypeBrandComponent } from './type-brand/type-brand.component';
import { PurchaseOrdersComponent } from './purchase-orders/purchase-orders.component';
import { StockCountComponent } from './stock-count/stock-count.component';

const routes: Routes = [
  {
    path: 'part-transaction',
    component: PartTransactionComponent,
    data: { permission: 'view:stock-detail' },
  }
  ,{
    path: 'part-issues',
    component: PartIssueQueueComponent,
    data: { permission: 'view:issue' },
  },
  {
    path: 'notifications',
    component: StockNotificationsComponent,
    data: { permission: 'view:stock-detail' },
  },
  {
    path: 'purchase-orders',
    component: PurchaseOrdersComponent,
    data: { permission: 'purchase-orders' },
  },
  {
    path: 'stock-counts',
    component: StockCountComponent,
    data: { permission: 'stock-counts' },
  },
  {
    path: 'type-brand',
    component: TypeBrandComponent,
    data: { permission: 'create:product' },
  }
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class StockManagementRoutingModule { }
