import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { CustomerCrmComponent } from './customer-crm.component';

const routes: Routes = [{
  path: '',
  component: CustomerCrmComponent,
  data: { permission: 'view:customer-crm' },
}];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class CustomerCrmRoutingModule {}
