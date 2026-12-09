import { NavigationEnd, NavigationStart } from '@angular/router';
import { Subject } from 'rxjs';

import { RESPONSE } from '../enum/response.enum';
import { PermissionService } from './permission.service';

describe('PermissionService', () => {
  let events: Subject<unknown>;
  let getUserPermission: jasmine.Spy;
  let routeData: Array<Record<string, unknown>>;
  let router: {
    events: Subject<unknown>;
    navigate: jasmine.Spy;
    routerState: { snapshot: { root: unknown } };
  };
  let service: PermissionService;

  const ok = (permissions: string[]) => ({
    resultCode: RESPONSE.SUCCESS,
    resultData: { permissions },
  });

  /** The route tree as nested snapshots, from the root down: one entry per level. */
  const tree = () =>
    routeData.reduceRight<unknown>((child, data) => ({ data, firstChild: child }), null);

  beforeEach(() => {
    events = new Subject();
    getUserPermission = jasmine.createSpy('getUserPermission').and.resolveTo(ok(['view:list-users']));
    routeData = [{}, {}, { permission: 'view:list-users' }];
    router = {
      events,
      navigate: jasmine.createSpy('navigate').and.resolveTo(true),
      routerState: {
        get snapshot() {
          return { root: tree() };
        },
      },
    };
    service = new PermissionService({ getUserPermission } as any, router as any);
  });

  describe('loadPage', () => {
    it('opens the page when the route permission is in the list', async () => {
      expect(await service.loadPage()).toBeTrue();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('sends the user to not-found without the route permission', async () => {
      routeData = [{}, { permission: 'create:user' }];

      expect(await service.loadPage()).toBeFalse();
      expect(router.navigate).toHaveBeenCalledWith(['/not-found']);
    });

    it('reads the permission of the deepest route', async () => {
      routeData = [{ permission: 'view:list-users' }, {}, { permission: 'create:user' }];

      expect(await service.loadPage()).toBeFalse();
    });

    it('opens a page whose route declares no permission', async () => {
      routeData = [{}, {}];
      getUserPermission.and.resolveTo(ok([]));

      expect(await service.loadPage()).toBeTrue();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('does not open the page when the permissions cannot be loaded', async () => {
      getUserPermission.and.rejectWith(new Error('504'));

      expect(await service.loadPage()).toBeFalse();
      expect(router.navigate).toHaveBeenCalledWith(['/not-found']);
    });

    it('lets child components reuse the page load', async () => {
      await service.loadPage();
      await service.permissions();

      expect(getUserPermission).toHaveBeenCalledTimes(1);
    });
  });

  it('shares a request that is still in flight', async () => {
    await Promise.all([service.permissions(), service.permissions()]);

    expect(getUserPermission).toHaveBeenCalledTimes(1);
  });

  it('loads again on the next navigation', async () => {
    await service.permissions();
    events.next(new NavigationEnd(1, '/a', '/a'));
    await service.permissions();
    expect(getUserPermission).toHaveBeenCalledTimes(1);

    events.next(new NavigationStart(2, '/b'));
    getUserPermission.and.resolveTo(ok([]));
    await service.permissions();

    expect(getUserPermission).toHaveBeenCalledTimes(2);
    expect(service.isViewUserList).toBeFalse();
  });

  it('reloads when forced', async () => {
    await service.permissions();
    await service.permissions(true);

    expect(getUserPermission).toHaveBeenCalledTimes(2);
  });

  it('clears the list and tries again after a failed load', async () => {
    await service.permissions();
    expect(service.isViewUserList).toBeTrue();

    getUserPermission.and.rejectWith(new Error('504'));
    await service.permissions(true).catch(() => undefined);
    expect(service.isViewUserList).toBeFalse();

    getUserPermission.and.resolveTo(ok(['view:list-users']));
    await service.permissions();
    expect(getUserPermission).toHaveBeenCalledTimes(3);
    expect(service.isViewUserList).toBeTrue();
  });

  it('sends the user to not-found when the backend rejects the permission request', async () => {
    getUserPermission.and.resolveTo({ resultCode: RESPONSE.INVALID_PERMISSION });

    await service.permissions();

    expect(service.permissionsList).toEqual([]);
    expect(router.navigate).toHaveBeenCalledWith(['/not-found']);
  });

  it('maps every flag to its permission key', () => {
    const flags: Array<[keyof PermissionService, string]> = [
      ['isViewUserList', 'view:list-users'],
      ['isViewUserDetail', 'view:user'],
      ['isCreateUser', 'create:user'],
      ['isUpdateUser', 'update:user'],
      ['isDeleteUser', 'delete:user-account'],
      ['isResetPassword', 'reset:user-password'],
      ['isViewAppointments', 'view:appointments'],
      ['isManageAppointments', 'manage:appointments'],
      ['isNotifyCustomer', 'notify:customer'],
      ['isViewMyWorkOrders', 'view:my-work-orders'],
      ['isViewCustomerPhone', 'view:customer-phone'],
      ['isMenuTeamAssignment', 'menu:team-assignment'],
      ['isApproveRepair', 'approve:repair'],
      ['isManageAdditionalProblems', 'manage:additional-problems'],
      ['isExemptQuotationVat', 'exempt-vat:quotation'],
      ['isViewWarrantyClaims', 'view:warranty-claims'],
      ['isCreateWarrantyClaim', 'create:warranty-claim'],
      ['isManageWarrantyClaims', 'update:warranty-claim'],
      ['isCreateVehicle', 'create-vehicle'],
      ['isViewVehicleServiceHistory', 'view:vehicle-service-history'],
      ['isViewVehicleFinancials', 'view:vehicle-financials'],
      ['isViewInternalNote', 'view:internal-note'],
      ['isViewInvoices', 'view:invoices'],
      ['isManageAccounting', 'manage:accounting'],
      ['isApproveExpenses', 'approve:expense'],
      ['isViewPurchaseOrders', 'purchase-orders'],
      ['isCreatePurchaseOrder', 'create:purchase-order'],
      ['isApprovePurchaseOrder', 'approve:purchase-order'],
      ['isPayPurchaseOrder', 'pay:purchase-order'],
      ['isManageStockCount', 'manage:stock-count'],
    ];

    for (const [flag, key] of flags) {
      service.setPermissions([key]);
      const granted = flags.filter(([name]) => service[name] === true).map(([name]) => name);
      expect(granted).withContext(key).toEqual([flag]);
    }

    service.setPermissions([]);
    expect(flags.some(([name]) => service[name] === true)).toBeFalse();
  });
});
