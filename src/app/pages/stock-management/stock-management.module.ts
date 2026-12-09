import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { StockManagementRoutingModule } from './stock-management-routing.module';
import { PartTransactionComponent } from './part-transaction/part-transaction.component';
import { PartIssueQueueComponent } from './part-issue-queue/part-issue-queue.component';
import { StockNotificationsComponent } from './stock-notifications/stock-notifications.component';
import { TypeBrandComponent } from './type-brand/type-brand.component';
import { PurchaseOrdersComponent } from './purchase-orders/purchase-orders.component';
import { StockCountComponent } from './stock-count/stock-count.component';
import { SharedModule } from '../../shared/shared.module';

@NgModule({
  declarations: [PartTransactionComponent, PartIssueQueueComponent, StockNotificationsComponent, TypeBrandComponent, PurchaseOrdersComponent, StockCountComponent],
  imports: [
    CommonModule,
    FormsModule,
    StockManagementRoutingModule,
    SharedModule,
  ],
})
export class StockManagementModule {}
