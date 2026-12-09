import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';

import { SharedModule } from '../../shared/shared.module';
import { OperationsComponent } from './operations.component';
import { ManagementControlCenterComponent } from './management-control-center.component';
import { OperationsRoutingModule } from './operations-routing.module';

@NgModule({
  declarations: [OperationsComponent, ManagementControlCenterComponent],
  imports: [CommonModule, FormsModule, NgApexchartsModule, SharedModule, OperationsRoutingModule],
})
export class OperationsModule {}
