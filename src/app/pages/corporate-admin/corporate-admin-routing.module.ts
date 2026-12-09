import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CorporateAdminListComponent } from './corporate-admin-list/corporate-admin-list.component';
import { FormCreateUserComponent } from './form-create-user/form-create-user.component';
import { FormDetailUserComponent } from './form-detail-user/form-detail-user.component';
import { PlatformStatusComponent } from './platform-status/platform-status.component';

const routes: Routes = [
  {
    path: 'account',
    component: CorporateAdminListComponent,
    data: { permission: 'view:list-users' },
  },
  {
    path: 'account/create',
    component: FormCreateUserComponent,
    data: { permission: 'create:user' },
  },
  {
    path: 'account/detail/:id',
    component: FormDetailUserComponent,
    data: { permission: 'view:user' },
  },
  {
    path: 'platform-status',
    component: PlatformStatusComponent,
    data: { permission: 'platform-status' },
  },
  // {
  //   path: 'account/edit/:id',
  //   // component: FormEditAdminComponent,
  // },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CorporateAdminRoutingModule { }
