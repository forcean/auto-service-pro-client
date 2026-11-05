import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { CustomerCrmComponent } from './customer-crm.component';

const routes: Routes = [{ path: '', component: CustomerCrmComponent }];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class CustomerCrmRoutingModule {}
