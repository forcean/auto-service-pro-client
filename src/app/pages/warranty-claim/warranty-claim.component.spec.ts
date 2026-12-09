import { EMPTY } from 'rxjs';
import { IWarrantyClaim } from '../../shared/interface/operations.interface';
import { PermissionService } from '../../shared/services/permission.service';
import { WarrantyClaimComponent } from './warranty-claim.component';

describe('WarrantyClaimComponent', () => {
  const claim: IWarrantyClaim = {
    _id: 'claim-1',
    claimNo: 'WC2026001',
    originalWorkOrderNo: 'WO2026001',
    description: 'ตรวจซ้ำ',
    warrantyDays: 90,
    warrantyExpiresAt: '2099-01-01T00:00:00.000Z',
    isWithinWarranty: true,
    status: 'OPEN',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  // Real PermissionService so the key-to-flag mapping is exercised too.
  const permissionsFor = (permissions: string[]) => {
    const service = new PermissionService({} as any, { events: EMPTY } as any);
    service.setPermissions(permissions);
    return service;
  };

  const MANAGER = ['view:warranty-claims', 'create:warranty-claim', 'update:warranty-claim'];

  const createComponent = (permissions: string[] = MANAGER) => new WarrantyClaimComponent(
    {} as any,
    {} as any,
    permissionsFor(permissions),
  );

  it('lets only users with update:warranty-claim review claims', () => {
    expect(createComponent().canManageClaims).toBeTrue();
    expect(createComponent(['view:warranty-claims', 'create:warranty-claim']).canManageClaims).toBeFalse();
  });

  it('uses the expiry date as the source of truth for warranty eligibility', () => {
    const component = createComponent();

    expect(component.isWithinWarranty(claim)).toBeTrue();
    expect(component.isWithinWarranty({ ...claim, warrantyExpiresAt: '2000-01-01T00:00:00.000Z' })).toBeFalse();
  });

  it('keeps a claim filed before expiry eligible after the warranty period ends', () => {
    const component = createComponent();
    const timelyClaim = {
      ...claim,
      createdAt: '2025-01-01T00:00:00.000Z',
      warrantyExpiresAt: '2025-01-02T00:00:00.000Z',
    };

    expect(component.isWithinWarranty(timelyClaim)).toBeFalse();
    expect(component.isEligibleForWarrantyClaim(timelyClaim)).toBeTrue();
    expect(component.isEligibleForWarrantyClaim({
      ...timelyClaim,
      createdAt: '2025-01-03T00:00:00.000Z',
    })).toBeFalse();
  });

  it('offers only the supported warranty policy periods', () => {
    expect(createComponent().warrantyPeriodOptions).toEqual([30, 60, 90]);
  });

  it('does not approve a claim when mileage is blank', async () => {
    const approveWarrantyClaim = jasmine.createSpy('approveWarrantyClaim');
    const warning = jasmine.createSpy('warning');
    const component = new WarrantyClaimComponent(
      { approveWarrantyClaim } as any,
      { warning } as any,
      permissionsFor(MANAGER),
    );
    component.approvalMileage[claim._id] = null;

    await component.approveClaim(claim);

    expect(approveWarrantyClaim).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalled();
  });
});
