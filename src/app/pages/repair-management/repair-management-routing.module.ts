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
    component: WorkOrderComponent 
  },
  { 
    path: 'work-orders/:id', 
    component: WorkOrderDetailComponent
  },
  {
    path: 'team-assignment',
    component: TeamAssignmentComponent,
  },
  {
    path: 'team-assignment/:id',
    component: TeamAssignmentComponent,
  },
  {
    path: 'my-assignment',
    component: MyAssignmentComponent,
  },
  { 
    path: 'quotation/create', 
    component: QuotationCreateComponent
  },
  {
    path: 'quotation/:quotationNo/approval',
    component: QuotationApprovalComponent,
  },
  {
    path: 'presets',
    component: QuotationPresetComponent,
  },
  { 
    path: 'quotation', 
    component: QuotationComponent
  },

];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RepairManagementRoutingModule {}
