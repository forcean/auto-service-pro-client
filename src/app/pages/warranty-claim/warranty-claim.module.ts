import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SharedModule } from '../../shared/shared.module';
import { WarrantyClaimComponent } from './warranty-claim.component';
import { WarrantyClaimRoutingModule } from './warranty-claim-routing.module';

@NgModule({ declarations: [WarrantyClaimComponent], imports: [CommonModule, FormsModule, SharedModule, WarrantyClaimRoutingModule] })
export class WarrantyClaimModule {}
