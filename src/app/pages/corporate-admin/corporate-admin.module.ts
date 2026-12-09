import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CorporateAdminListComponent } from './corporate-admin-list/corporate-admin-list.component';
import { CorporateAdminRoutingModule } from './corporate-admin-routing.module';
import { SharedModule } from '../../shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SortableDirective } from "../../shared/directive/sortable.directive";
import { FormCreateUserComponent } from './form-create-user/form-create-user.component';
import { FormDetailUserComponent } from './form-detail-user/form-detail-user.component';
import { PlatformStatusComponent } from './platform-status/platform-status.component';

@NgModule({
  declarations: [
    CorporateAdminListComponent,
    FormCreateUserComponent,
    FormDetailUserComponent,
    PlatformStatusComponent,
  ],
  imports: [
    CommonModule,
    CorporateAdminRoutingModule,
    SharedModule,
    FormsModule,
    ReactiveFormsModule,
    SortableDirective,
  ]
})
export class CorporateAdminModule { }
