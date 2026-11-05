import { Component, OnInit } from '@angular/core';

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

  constructor(
    private readonly operationsService: OperationsService,
    private readonly toastService: ToastService,
  ) {}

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
    this.isSaving = true;
    try {
      const response = await this.operationsService.createWarrantyClaim({
        workOrderNo: this.form.workOrderNo.trim(),
        description: this.form.description.trim(),
        warrantyDays: Number(this.form.warrantyDays),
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
    const mileage = Number(this.approvalMileage[claim._id]);
    if (!Number.isFinite(mileage) || mileage < 0) {
      this.toastService.warning('ระบุเลขไมล์ ณ วันที่นำรถกลับมาให้ครบก่อนอนุมัติ');
      return;
    }
    this.isSaving = true;
    try {
      const response = await this.operationsService.approveWarrantyClaim(claim._id, mileage);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'อนุมัติเคลมไม่สำเร็จ');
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
    const reason = window.prompt('ระบุเหตุผลที่ไม่อนุมัติเคลม');
    if (!reason?.trim()) return;
    await this.changeClaim(claim._id, () => this.operationsService.rejectWarrantyClaim(claim._id, reason.trim()), 'ปฏิเสธรายการเคลมแล้ว');
  }

  async closeClaim(claim: IWarrantyClaim): Promise<void> {
    await this.changeClaim(claim._id, () => this.operationsService.closeWarrantyClaim(claim._id), 'ปิดรายการเคลมแล้ว');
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
        this.toastService.error(response.developerMessage || 'บันทึกรายการเคลมไม่สำเร็จ');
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
}
