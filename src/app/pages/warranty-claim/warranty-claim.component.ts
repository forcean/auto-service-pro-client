import { Component, OnInit } from '@angular/core';

import { HandleTokenService } from '../../core/services/handle-token-service/handle-token.service';
import { ROLE } from '../../shared/enum/role.enum';
import { RESPONSE } from '../../shared/enum/response.enum';
import { IWarrantyClaim } from '../../shared/interface/operations.interface';
import { OperationsService } from '../../shared/services/operations.service';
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
  approvalMileage: Record<string, number | undefined> = {};
  form = { workOrderNo: '', description: '', warrantyDays: 90 };
  readonly canManageClaims: boolean;

  constructor(
    private readonly operationsService: OperationsService,
    private readonly toastService: ToastService,
    private readonly handleTokenService: HandleTokenService,
  ) {
    this.canManageClaims = [ROLE.SO, ROLE.ADM, ROLE.MNG].includes(
      this.handleTokenService.getRole() as ROLE,
    );
  }

  ngOnInit(): void {
    void this.loadClaims();
  }

  async loadClaims(): Promise<void> {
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
    if (!this.form.workOrderNo.trim() || !this.form.description.trim()) {
      this.toastService.warning('กรอกเลขที่ใบงานเดิมและอาการที่พบให้ครบ');
      return;
    }
    const warrantyDays = Number(this.form.warrantyDays);
    if (!Number.isInteger(warrantyDays) || warrantyDays < 1) {
      this.toastService.warning('ระบุระยะรับประกันเป็นจำนวนวันอย่างน้อย 1 วัน');
      return;
    }
    this.isSaving = true;
    try {
      const response = await this.operationsService.createWarrantyClaim({
        workOrderNo: this.form.workOrderNo.trim(),
        description: this.form.description.trim(),
        warrantyDays,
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
    if (!this.isWithinWarranty(claim)) {
      this.toastService.warning('ไม่สามารถอนุมัติรายการที่หมดระยะรับประกันแล้ว');
      return;
    }
    const mileage = Number(this.approvalMileage[claim._id]);
    if (!Number.isFinite(mileage) || mileage < 0) {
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

  date(value: string): string {
    return new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' }).format(new Date(value));
  }

  statusLabel(status: IWarrantyClaim['status']): string {
    return { OPEN: 'รอตรวจสอบ', APPROVED: 'อนุมัติ / เปิดงานแล้ว', REJECTED: 'ไม่อนุมัติ', CLOSED: 'ปิดเคลมแล้ว' }[status];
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
