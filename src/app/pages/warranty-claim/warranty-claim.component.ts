import { Component, HostListener, OnInit } from '@angular/core';

import { RESPONSE } from '../../shared/enum/response.enum';
import { IWarrantyClaim, IWarrantyPeriodDays } from '../../shared/interface/operations.interface';
import { OperationsService } from '../../shared/services/operations.service';
import { PermissionService } from '../../shared/services/permission.service';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-warranty-claim',
  standalone: false,
  templateUrl: './warranty-claim.component.html',
  styleUrl: './warranty-claim.component.scss',
})
export class WarrantyClaimComponent implements OnInit {
  claims: IWarrantyClaim[] = [];
  filter = '';
  isLoading = false;
  isSaving = false;
  approvalMileage: Record<string, number | null | undefined> = {};
  readonly warrantyPeriodOptions: readonly IWarrantyPeriodDays[] = [30, 60, 90];
  form: { workOrderNo: string; description: string; warrantyDays: IWarrantyPeriodDays } = {
    workOrderNo: '',
    description: '',
    warrantyDays: 90,
  };
  constructor(
    private readonly operationsService: OperationsService,
    private readonly toastService: ToastService,
    private readonly permissionService: PermissionService,
  ) {}

  get canReadClaims(): boolean {
    return this.permissionService.isViewWarrantyClaims;
  }

  get canCreateClaims(): boolean {
    return this.permissionService.isCreateWarrantyClaim;
  }

  get canManageClaims(): boolean {
    return this.permissionService.isManageWarrantyClaims;
  }

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    if (this.canReadClaims) void this.loadClaims();
  }

  @HostListener('window:focus')
  refreshClaimsOnFocus(): void {
    if (!this.isLoading) void this.loadClaims();
  }

  async loadClaims(): Promise<void> {
    if (!this.canReadClaims) return;
    this.isLoading = true;
    try {
      const response = await this.operationsService.getWarrantyClaims(this.filter || undefined);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'โหลดรายการเคลมไม่สำเร็จ');
        return;
      }
      this.claims = response.resultData ?? [];
    } catch (error) {
      console.error(error);
      this.toastService.error('โหลดรายการเคลมไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isLoading = false;
    }
  }

  async createClaim(): Promise<void> {
    if (!this.canCreateClaims) {
      this.toastService.warning('Role นี้ไม่มีสิทธิ์เปิดเคลมรับประกัน');
      return;
    }
    if (!this.form.workOrderNo.trim() || !this.form.description.trim()) {
      this.toastService.warning('กรอกเลขที่ใบงานเดิมและอาการที่พบให้ครบ');
      return;
    }
    this.isSaving = true;
    try {
      const response = await this.operationsService.createWarrantyClaim({
        workOrderNo: this.form.workOrderNo.trim(),
        description: this.form.description.trim(),
        warrantyDays: this.form.warrantyDays,
      });
      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.toastService.error(response.developerMessage || 'เปิดเคลมไม่สำเร็จ');
        return;
      }
      this.claims = [response.resultData, ...this.claims];
      this.form = { workOrderNo: '', description: '', warrantyDays: 90 };
      this.toastService.success('เปิดรายการเคลมรับประกันแล้ว');
    } catch (error) {
      console.error(error);
      this.toastService.error('เปิดเคลมไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  async approveClaim(claim: IWarrantyClaim): Promise<void> {
    if (!this.canManageClaims) {
      this.toastService.warning('เฉพาะผู้จัดการหรือผู้ดูแลระบบเท่านั้นที่อนุมัติเคลมได้');
      return;
    }
    if (!this.isEligibleForWarrantyClaim(claim)) {
      this.toastService.warning('ไม่สามารถอนุมัติเคลมที่ยื่นหลังหมดระยะรับประกันได้');
      return;
    }
    const mileage = this.approvalMileage[claim._id];
    if (mileage == null || !Number.isInteger(mileage) || mileage < 0) {
      this.toastService.warning('ระบุเลขไมล์ ณ วันที่นำรถกลับมาให้ครบก่อนอนุมัติ');
      return;
    }
    this.isSaving = true;
    try {
      const response = await this.operationsService.approveWarrantyClaim(claim._id, mileage);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(this.claimActionError(response, 'อนุมัติเคลมไม่สำเร็จ'));
        return;
      }
      this.replaceClaim(response.resultData);
      this.toastService.success(`อนุมัติแล้ว เปิดใบงาน ${response.resultData.followUpWorkOrderNo}`);
    } catch (error) {
      console.error(error);
      this.toastService.error('อนุมัติเคลมไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  async rejectClaim(claim: IWarrantyClaim): Promise<void> {
    if (!this.canManageClaims) {
      this.toastService.warning('เฉพาะผู้จัดการหรือผู้ดูแลระบบเท่านั้นที่ปฏิเสธเคลมได้');
      return;
    }
    const reason = window.prompt('ระบุเหตุผลที่ไม่อนุมัติเคลม');
    if (!reason?.trim()) return;
    await this.changeClaim(claim._id, () => this.operationsService.rejectWarrantyClaim(claim._id, reason.trim()), 'ปฏิเสธรายการเคลมแล้ว');
  }

  async closeClaim(claim: IWarrantyClaim): Promise<void> {
    if (!this.canManageClaims) {
      this.toastService.warning('เฉพาะผู้จัดการหรือผู้ดูแลระบบเท่านั้นที่ปิดเคลมได้');
      return;
    }
    await this.changeClaim(claim._id, () => this.operationsService.closeWarrantyClaim(claim._id), 'ปิดรายการเคลมแล้ว');
  }

  isWithinWarranty(claim: IWarrantyClaim): boolean {
    return new Date(claim.warrantyExpiresAt).getTime() >= Date.now();
  }

  isEligibleForWarrantyClaim(claim: IWarrantyClaim): boolean {
    const createdAt = new Date(claim.createdAt).getTime();
    const warrantyExpiresAt = new Date(claim.warrantyExpiresAt).getTime();
    return Number.isFinite(createdAt) && Number.isFinite(warrantyExpiresAt) && createdAt <= warrantyExpiresAt;
  }

  date(value: string): string {
    return new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(value));
  }

  statusLabel(status: IWarrantyClaim['status']): string {
    return { OPEN: 'รอตรวจสอบ', APPROVED: 'อนุมัติ / เปิดงานแล้ว', REJECTED: 'ไม่อนุมัติ', CLOSED: 'ปิดเคลมแล้ว' }[status];
  }

  /** Display only: badge tone per claim status. */
  claimBadge(status: IWarrantyClaim['status']): string {
    return { OPEN: 'badge-warning', APPROVED: 'badge-success', REJECTED: 'badge-danger', CLOSED: 'badge-neutral' }[status] ?? 'badge-neutral';
  }

  claimStatusLabel(claim: IWarrantyClaim): string {
    if (claim.status === 'APPROVED' && claim.followUpWorkOrderStatus === 'COMPLETED') {
      return 'งานเสร็จแล้ว · รอปิดเคลม';
    }
    return this.statusLabel(claim.status);
  }

  private async changeClaim(id: string, call: () => Promise<import('../../shared/interface/base-http.interface').IBaseResponse<IWarrantyClaim>>, success: string): Promise<void> {
    this.isSaving = true;
    try {
      const response = await call();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(this.claimActionError(response, 'บันทึกรายการเคลมไม่สำเร็จ'));
        return;
      }
      this.replaceClaim(response.resultData);
      await this.loadClaims();
      this.toastService.success(success);
    } catch (error) {
      console.error(error);
      this.toastService.error('บันทึกรายการเคลมไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  private replaceClaim(claim: IWarrantyClaim): void {
    this.claims = this.claims.map((item) => item._id === claim._id ? claim : item);
  }

  private claimActionError(
    response: import('../../shared/interface/base-http.interface').IBaseResponse<unknown>,
    fallback: string,
  ): string {
    if (response.resultCode === RESPONSE.FORBIDDEN) {
      return 'เฉพาะผู้จัดการหรือผู้ดูแลระบบเท่านั้นที่ทำรายการนี้ได้';
    }
    return response.developerMessage || fallback;
  }
}
