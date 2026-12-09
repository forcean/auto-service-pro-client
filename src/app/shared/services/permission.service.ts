import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { UserService } from './user.service';
import { RESPONSE } from '../enum/response.enum';

/**
 * What the signed-in user may do, read only from the permission list the backend returns
 * (`GET /users/permissions`). No flag looks at the user's role.
 *
 * Every page calls `loadPage()` from its own `ngOnInit`: it loads the list once for the page
 * visit and sends the user to /not-found when the route's `data.permission` is not in it.
 * Child components and later calls in the same visit reuse that load. The load is dropped
 * on the next navigation, so a permission change in the database applies from the next
 * page the user opens.
 */
@Injectable({
  providedIn: 'root',
})
export class PermissionService {
  permissionsList: string[] = [];

  /** The load for the current page visit; cleared on every navigation. */
  private request: Promise<this> | null = null;

  constructor(
    private userService: UserService,
    private router: Router,
  ) {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe(() => {
        this.request = null;
      });
  }

  /**
   * For a page's `ngOnInit`: loads the permissions for this page visit and checks the
   * permission the route declares in `data.permission`. Resolves `false`, after sending the
   * user to /not-found, when the permission is missing or cannot be loaded; the page then
   * loads nothing. Run it before the page loads its data.
   */
  async loadPage(): Promise<boolean> {
    const required = this.routePermission();
    try {
      await this.permissions();
    } catch {
      if (!required) return true;
      // A permission lookup failure must not open the page.
      void this.router.navigate(['/not-found']);
      return false;
    }
    if (!required || this.hasPermission(required)) return true;
    void this.router.navigate(['/not-found']);
    return false;
  }

  /**
   * Loads the permission list for the current page visit. Later calls in the same visit
   * reuse that request. Pass `force` to reload, for example after the user's permissions
   * were updated.
   */
  permissions(force = false): Promise<this> {
    if (force || !this.request) {
      const request = this.load();
      this.request = request;
      // A failed load must not be reused: the next call tries again.
      request.catch(() => {
        if (this.request === request) this.request = null;
      });
    }
    return this.request;
  }

  private async load(): Promise<this> {
    try {
      const respPermission = await this.userService.getUserPermission();
      if (respPermission.resultCode === RESPONSE.INVALID_PERMISSION) {
        this.setPermissions([]);
        this.router.navigate(['/not-found']);
        return this;
      } else if (respPermission.resultCode !== RESPONSE.SUCCESS) {
        this.setPermissions([]);
        return this;
      }
      this.setPermissions(respPermission.resultData.permissions);
    } catch (error) {
      // Never keep the previous user's flags after a failed load.
      this.setPermissions([]);
      throw error;
    }
    return this;
  }

  /** Keeps the cached permission list in sync after a permission update. */
  setPermissions(permissions: string[]): void {
    this.permissionsList = permissions;
  }

  hasPermission(permission: string): boolean {
    return this.permissionsList.includes(permission);
  }

  /** `data.permission` of the deepest route that is active now. */
  private routePermission(): string | undefined {
    let route: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let permission: string | undefined;
    while (route) {
      const value = route.data['permission'];
      if (typeof value === 'string' && value) permission = value;
      route = route.firstChild;
    }
    return permission;
  }

  // ---- Users ----
  get isViewUserList(): boolean { return this.hasPermission('view:list-users'); }
  get isViewUserDetail(): boolean { return this.hasPermission('view:user'); }
  get isCreateUser(): boolean { return this.hasPermission('create:user'); }
  get isUpdateUser(): boolean { return this.hasPermission('update:user'); }
  get isDeleteUser(): boolean { return this.hasPermission('delete:user-account'); }
  get isResetPassword(): boolean { return this.hasPermission('reset:user-password'); }

  // ---- Appointments and work orders ----
  get isViewAppointments(): boolean { return this.hasPermission('view:appointments'); }
  get isManageAppointments(): boolean { return this.hasPermission('manage:appointments'); }
  get isNotifyCustomer(): boolean { return this.hasPermission('notify:customer'); }
  /** The "my work orders" filter on the work order list. */
  get isViewMyWorkOrders(): boolean { return this.hasPermission('view:my-work-orders'); }
  get isViewCustomerPhone(): boolean { return this.hasPermission('view:customer-phone'); }
  get isMenuTeamAssignment(): boolean { return this.hasPermission('menu:team-assignment'); }
  get isApproveRepair(): boolean { return this.hasPermission('approve:repair'); }
  get isManageAdditionalProblems(): boolean { return this.hasPermission('manage:additional-problems'); }
  /** The VAT-exempt choice on a quotation. */
  get isExemptQuotationVat(): boolean { return this.hasPermission('exempt-vat:quotation'); }

  // ---- Warranty claims ----
  get isViewWarrantyClaims(): boolean { return this.hasPermission('view:warranty-claims'); }
  get isCreateWarrantyClaim(): boolean { return this.hasPermission('create:warranty-claim'); }
  get isManageWarrantyClaims(): boolean { return this.hasPermission('update:warranty-claim'); }

  // ---- Vehicles ----
  /** Vehicle catalog (brands and models). */
  get isCreateVehicle(): boolean { return this.hasPermission('create-vehicle'); }
  get isViewVehicleServiceHistory(): boolean { return this.hasPermission('view:vehicle-service-history'); }
  get isViewVehicleFinancials(): boolean { return this.hasPermission('view:vehicle-financials'); }
  get isViewInternalNote(): boolean { return this.hasPermission('view:internal-note'); }

  // ---- Billing and accounting ----
  get isViewInvoices(): boolean { return this.hasPermission('view:invoices'); }
  /** Accounting operations: activation, opening stock, journals, expenses, period close. */
  get isManageAccounting(): boolean { return this.hasPermission('manage:accounting'); }
  get isApproveExpenses(): boolean { return this.hasPermission('approve:expense'); }

  // ---- Stock and purchasing ----
  get isViewPurchaseOrders(): boolean { return this.hasPermission('purchase-orders'); }
  get isCreatePurchaseOrder(): boolean { return this.hasPermission('create:purchase-order'); }
  get isApprovePurchaseOrder(): boolean { return this.hasPermission('approve:purchase-order'); }
  get isPayPurchaseOrder(): boolean { return this.hasPermission('pay:purchase-order'); }
  get isManageStockCount(): boolean { return this.hasPermission('manage:stock-count'); }
}
