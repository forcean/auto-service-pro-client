import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SharedModule } from '../../shared/shared.module';
import { OperationsComponent } from './operations.component';
import { OperationsRoutingModule } from './operations-routing.module';

@NgModule({ declarations: [OperationsComponent], imports: [CommonModule, FormsModule, SharedModule, OperationsRoutingModule] })
export class OperationsModule {}
