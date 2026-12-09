import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { OperationsComponent } from './operations.component';
import { ManagementControlCenterComponent } from './management-control-center.component';

const routes: Routes = [
  {
    path: 'control-center',
    component: ManagementControlCenterComponent,
    data: { permission: 'view:executive-report' },
  },
  {
    path: '',
    component: OperationsComponent,
    data: { permission: 'view:operations-daily' },
  },
];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class OperationsRoutingModule {}
