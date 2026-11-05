import { ROLE } from '../../shared/enum/role.enum';
import { IWarrantyClaim } from '../../shared/interface/operations.interface';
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

  const createComponent = (role: ROLE) => new WarrantyClaimComponent(
    {} as any,
    {} as any,
    { getRole: () => role } as any,
  );

  it('allows only management roles to review claims', () => {
    expect(createComponent(ROLE.MNG).canManageClaims).toBeTrue();
    expect(createComponent(ROLE.ADM).canManageClaims).toBeTrue();
    expect(createComponent(ROLE.SAL).canManageClaims).toBeFalse();
  });

  it('uses the expiry date as the source of truth for warranty eligibility', () => {
    const component = createComponent(ROLE.MNG);

    expect(component.isWithinWarranty(claim)).toBeTrue();
    expect(component.isWithinWarranty({ ...claim, warrantyExpiresAt: '2000-01-01T00:00:00.000Z' })).toBeFalse();
  });
});
