import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { CustomerCrmRoutingModule } from './customer-crm-routing.module';
import { SharedModule } from '../../shared/shared.module';
import { ProvincePipe } from '../../shared/pipes/province.pipe';
import { CustomerCrmComponent } from './customer-crm.component';

@NgModule({
  declarations: [CustomerCrmComponent],
  imports: [CommonModule, FormsModule, SharedModule, CustomerCrmRoutingModule, ProvincePipe],
})
export class CustomerCrmModule {}
