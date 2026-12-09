import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { WarrantyClaimComponent } from './warranty-claim.component';

const routes: Routes = [{
  path: '',
  component: WarrantyClaimComponent,
  data: { permission: 'view:warranty-claims' },
}];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class WarrantyClaimRoutingModule {}
