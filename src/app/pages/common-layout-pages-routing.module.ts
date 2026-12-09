import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CommonLayoutPagesComponent } from './common-layout-pages.component';
import { LandingComponent } from './landing/landing.component';
import { AuthGuard } from '../core/guards/auth.guard';

const routes: Routes = [
  {
    path: '',
    component: CommonLayoutPagesComponent,
    children: [
      {
        path: 'landing',
        component: LandingComponent,
        data: { permission: 'view:home' },
      },
      {
        path: 'corporate-admin',
        // canActivate: [AuthGuard],
        loadChildren: async () => {
          try {
            return await import('./corporate-admin/corporate-admin.module').then(
              (m) => m.CorporateAdminModule,
            );
          } catch (error) {
            throw new Error('Failed to load CorporateAdminModule');
          }
        },
      },
      {
        path: 'user',
        loadChildren: async () => {
          try {
            return await import('./user-profile/user-profile.module').then(
              (m) => m.UserProfileModule,
            );
          } catch (error) {
            throw new Error('Failed to load UserProfileModule');
          }
        },
      },
      {
        path: 'product',
        // canActivate: [AuthGuard],
        loadChildren: async () => {
          try {
            return await import('./product/product.module').then(
              (m) => m.ProductModule,
            );
          } catch (error) {
            throw new Error('Failed to load StockManagementModule');
          }
        },
      },
      {
        path: 'stock',
        // canActivate: [AuthGuard],
        loadChildren: async () => {
          try {
            return await import('./stock-management/stock-management.module').then(
              (m) => m.StockManagementModule,
            );
          } catch (error) {
            throw new Error('Failed to load StockManagementModule');
          }
        },
      },
      {
        path: 'vehicle',
        // canActivate: [AuthGuard],
        loadChildren: async () => {
          try {
            return await import('./vehicle/vehicle.module').then(
              (m) => m.VehicleModule,
            );
          } catch (error) {
            throw new Error('Failed to load VehicleModule');
          }
        },
      },
      {
        path: 'repair',
        // canActivate: [AuthGuard],
        loadChildren: async () => {
          try {
            return await import('./repair-management/repair-management.module').then(
              (m) => m.RepairManagementModule,
            );
          } catch (error) {
            throw new Error('Failed to load RepairManagementModule');
          }
        },
      },
      {
        path: 'billing',
        loadChildren: async () => {
          try {
            return await import('./billing/billing.module').then((m) => m.BillingModule);
          } catch (error) {
            throw new Error('Failed to load BillingModule');
          }
        },
      },
      {
        path: 'customers',
        loadChildren: () => import('./customer-crm/customer-crm.module').then((m) => m.CustomerCrmModule),
      },
      {
        path: 'operations',
        loadChildren: () => import('./operations/operations.module').then((m) => m.OperationsModule),
      },
      {
        path: 'warranty',
        loadChildren: () => import('./warranty-claim/warranty-claim.module').then((m) => m.WarrantyClaimModule),
      },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CommonLayoutPagesRoutingModule {}
