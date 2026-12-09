import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { VehicleListComponent } from './vehicle-list/vehicle-list.component';
import { VehicleDetailComponent } from './vehicle-detail/vehicle-detail.component';
import { VehicleFormComponent } from './vehicle-form/vehicle-form.component';
import { VehicleCatalogComponent } from './vehicle-catalog/vehicle-catalog.component';

const routes: Routes = [
  {
    path: '',
    component: VehicleListComponent,
    data: { permission: 'view:customer-vehicle' },
  },
  {
    path: 'create',
    component: VehicleFormComponent,
    data: { permission: 'create:customer-vehicle' },
  },
  {
    path: 'catalog',
    component: VehicleCatalogComponent,
    data: { permission: 'create-vehicle' },
  },
  {
    path: ':licensePlate/:province',
    component: VehicleDetailComponent,
    data: { permission: 'view:customer-vehicle' },
  },
  {
    path: ':licensePlate/:province/edit',
    component: VehicleFormComponent,
    data: { permission: 'update:customer-vehicle' },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class VehicleRoutingModule {}
