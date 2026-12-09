import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WorkOrderComponent } from './work-order/work-order.component';
import { WorkOrderDetailComponent } from './work-order-detail/work-order-detail.component';
import { QuotationCreateComponent } from './quotation-create/quotation-create.component';
import { QuotationComponent } from './quotation/quotation.component';
import { QuotationApprovalComponent } from './quotation-approval/quotation-approval.component';
import { TeamAssignmentComponent } from './team-assignment/team-assignment.component';
import { MyAssignmentComponent } from './my-assignment/my-assignment.component';
import { QuotationPresetComponent } from './quotation-preset/quotation-preset.component';

const routes: Routes = [
  { 
    path: 'work-orders', 
    component: WorkOrderComponent,
    data: { permission: 'view:work-orders' },
  },
  { 
    path: 'work-orders/:id', 
    component: WorkOrderDetailComponent,
    data: { permission: 'view:work-orders' },
  },
  {
    path: 'team-assignment',
    component: TeamAssignmentComponent,
    data: { permission: 'menu:team-assignment' },
  },
  {
    path: 'team-assignment/:id',
    component: TeamAssignmentComponent,
    data: { permission: 'menu:team-assignment' },
  },
  {
    path: 'my-assignment',
    component: MyAssignmentComponent,
    data: { permission: 'view:tasks' },
  },
  { 
    path: 'quotation/create', 
    component: QuotationCreateComponent,
    data: { permission: 'create:quotation' },
  },
  {
    path: 'quotation/:quotationNo/approval',
    component: QuotationApprovalComponent,
    data: { permission: 'view:quotations' },
  },
  {
    path: 'presets',
    component: QuotationPresetComponent,
    data: { permission: 'view:quotations' },
  },
  { 
    path: 'quotation', 
    component: QuotationComponent,
    data: { permission: 'view:quotations' },
  },

];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RepairManagementRoutingModule {}
