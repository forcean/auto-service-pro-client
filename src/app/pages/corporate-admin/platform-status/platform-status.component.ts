import { Component, OnInit } from '@angular/core';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { IAuditLog, IPlatformOverview, IPlatformStatus } from '../../../shared/interface/platform-admin.interface';
import { PlatformAdminService } from '../../../shared/services/platform-admin.service';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-platform-status',
  standalone: false,
  templateUrl: './platform-status.component.html',
})
export class PlatformStatusComponent implements OnInit {
  status?: IPlatformStatus;
  overview?: IPlatformOverview;
  auditLogs: IAuditLog[] = [];
  auditPage = 1;
  readonly auditPageSize = 20;
  auditTotal = 0;
  auditTotalPages = 0;
  auditActor = '';
  auditAction = '';
  auditRequestId = '';
  auditOutcome: '' | 'SUCCESS' | 'FAILURE' = '';
  auditStartDate = '';
  auditEndDate = '';
  auditLoading = false;
  auditErrorMessage = '';
  loading = false;
  overviewLoading = false;
  errorMessage = '';
  overviewErrorMessage = '';

  constructor(private readonly permissionService: PermissionService, private readonly platform: PlatformAdminService) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.refresh();
  }

  async refresh(): Promise<void> {
    await Promise.all([this.refreshStatus(), this.refreshOverview(), this.refreshAuditLogs()]);
  }

  private async refreshStatus(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      const response = await this.platform.status();
      if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
        this.errorMessage = response.developerMessage || 'อ่านสถานะแพลตฟอร์มไม่สำเร็จ';
        return;
      }
      this.status = response.resultData;
    } catch {
      this.errorMessage = 'เชื่อมต่อบริการสถานะแพลตฟอร์มไม่สำเร็จ';
    } finally {
      this.loading = false;
    }
  }

  private async refreshOverview(): Promise<void> {
    this.overviewLoading = true;
    this.overviewErrorMessage = '';
    try {
      const response = await this.platform.overview();
      if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
        this.overviewErrorMessage = response.developerMessage || 'อ่านภาพรวมการใช้งานไม่สำเร็จ';
        return;
      }
      this.overview = response.resultData;
    } catch {
      this.overviewErrorMessage = 'เชื่อมต่อข้อมูลภาพรวมการใช้งานไม่สำเร็จ';
    } finally {
      this.overviewLoading = false;
    }
  }

  async applyAuditFilters(): Promise<void> {
    if (this.auditStartDate && this.auditEndDate && this.auditStartDate > this.auditEndDate) {
      this.auditErrorMessage = 'วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด';
      return;
    }
    this.auditPage = 1;
    await this.refreshAuditLogs();
  }

  async changeAuditPage(page: number): Promise<void> {
    if (page < 1 || (this.auditTotalPages > 0 && page > this.auditTotalPages)) return;
    this.auditPage = page;
    await this.refreshAuditLogs();
  }

  private async refreshAuditLogs(): Promise<void> {
    this.auditLoading = true;
    this.auditErrorMessage = '';
    try {
      const response = await this.platform.auditLogs({
        page: this.auditPage,
        limit: this.auditPageSize,
        actorPublicId: this.auditActor.trim() || undefined,
        action: this.auditAction.trim() || undefined,
        requestId: this.auditRequestId.trim() || undefined,
        outcome: this.auditOutcome || undefined,
        startDate: this.auditStartDate || undefined,
        endDate: this.auditEndDate || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
        this.auditErrorMessage = response.developerMessage || 'อ่าน Audit Log ไม่สำเร็จ';
        return;
      }
      this.auditLogs = response.resultData.data ?? [];
      this.auditTotal = response.resultData.total ?? 0;
      this.auditTotalPages = response.resultData.totalPages ?? 0;
    } catch {
      this.auditErrorMessage = 'เชื่อมต่อ Audit Log ไม่สำเร็จ';
    } finally {
      this.auditLoading = false;
    }
  }
}
