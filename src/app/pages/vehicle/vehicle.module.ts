import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { VehicleRoutingModule } from './vehicle-routing.module';
import { VehicleListComponent } from './vehicle-list/vehicle-list.component';
import { VehicleDetailComponent } from './vehicle-detail/vehicle-detail.component';
import { VehicleFormComponent } from './vehicle-form/vehicle-form.component';
import { VehicleCatalogComponent } from './vehicle-catalog/vehicle-catalog.component';
import { SharedModule } from '../../shared/shared.module';
import { ReactiveFormsModule } from '@angular/forms';
import { ProvincePipe } from "../../shared/pipes/province.pipe";

@NgModule({
  declarations: [
    VehicleListComponent,
    VehicleDetailComponent,
    VehicleFormComponent,
    VehicleCatalogComponent,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    VehicleRoutingModule,
    SharedModule,
    ProvincePipe
  ],
})
export class VehicleModule {}
