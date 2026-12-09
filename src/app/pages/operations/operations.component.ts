import { Component, OnInit } from '@angular/core';

import { RESPONSE } from '../../shared/enum/response.enum';
import { IDailyManagementReport, PaymentMethod } from '../../shared/interface/operations.interface';
import { OperationsService } from '../../shared/services/operations.service';
import { ToastService } from '../../shared/services/toast.service';
import { PermissionService } from '../../shared/services/permission.service';

@Component({
  selector: 'app-operations',
  standalone: false,
  templateUrl: './operations.component.html',
  styleUrl: './operations.component.scss',
})
export class OperationsComponent implements OnInit {
  /** Same colour per method as the control-center donut, so both pages read alike. */
  readonly paymentMethods: Array<{ key: PaymentMethod; label: string; tone: string }> = [
    { key: 'CASH', label: 'เงินสด', tone: 'bg-amber-500' },
    { key: 'TRANSFER', label: 'โอน', tone: 'bg-sky-500' },
    { key: 'CARD', label: 'บัตร', tone: 'bg-violet-500' },
    { key: 'QR', label: 'QR', tone: 'bg-emerald-500' },
    { key: 'OTHER', label: 'อื่น ๆ', tone: 'bg-slate-400' },
  ];

  /** Sales split shown as one stacked bar (parts / labour / service). */
  readonly salesParts: Array<{ key: 'partSales' | 'laborSales' | 'serviceSales'; label: string; tone: string }> = [
    { key: 'partSales', label: 'อะไหล่', tone: 'bg-primary' },
    { key: 'laborSales', label: 'ค่าแรง', tone: 'bg-info' },
    { key: 'serviceSales', label: 'บริการ', tone: 'bg-warning' },
  ];

  date = this.bangkokDate();
  report: IDailyManagementReport | null = null;
  openingCash = 0;
  declaredCash = 0;
  closeNote = '';
  isLoading = false;
  isClosing = false;

  constructor(
    private readonly permissionService: PermissionService,
    private readonly operationsService: OperationsService,
    private readonly toastService: ToastService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.loadReport();
  }

  async loadReport(): Promise<void> {
    this.isLoading = true;
    try {
      const response = await this.operationsService.getDailyReport(this.date);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'โหลดรายงานประจำวันไม่สำเร็จ');
        return;
      }
      this.report = response.resultData;
      if (this.report.closing) {
        this.openingCash = this.report.closing.openingCash;
        this.declaredCash = this.report.closing.declaredCash;
        this.closeNote = this.report.closing.note ?? '';
      }
    } catch (error) {
      console.error(error);
      this.toastService.error('โหลดรายงานประจำวันไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isLoading = false;
    }
  }

  async closeDay(): Promise<void> {
    if (!this.report || this.report.closing) return;
    this.isClosing = true;
    try {
      const response = await this.operationsService.closeDaily({
        date: this.date,
        openingCash: Number(this.openingCash),
        declaredCash: Number(this.declaredCash),
        note: this.closeNote.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.toastService.error(response.developerMessage || 'ปิดยอดไม่สำเร็จ');
        return;
      }
      this.report = { ...this.report, closing: response.resultData.closing };
      this.toastService.success('บันทึกปิดยอดประจำวันแล้ว');
    } catch (error) {
      console.error(error);
      this.toastService.error('ปิดยอดไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isClosing = false;
    }
  }

  money(value: number | undefined): string {
    return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB', maximumFractionDigits: 0 }).format(value ?? 0);
  }

  minutes(value: number): string {
    const hours = Math.floor(value / 60);
    return hours ? `${hours} ชม. ${value % 60} นาที` : `${value} นาที`;
  }

  /** Share of a part in a total, 0–100, for bars and legends. */
  share(amount: number | undefined, total: number): number {
    return total > 0 ? Math.round(((amount ?? 0) / total) * 1000) / 10 : 0;
  }

  salesPartsTotal(): number {
    if (!this.report) return 0;
    return this.report.sales.partSales + this.report.sales.laborSales + this.report.sales.serviceSales;
  }

  initials(name: string): string {
    return (name ?? '').trim().slice(0, 1) || '?';
  }

  expectedCash(): number {
    if (!this.report) return 0;
    return Number(this.openingCash) + this.report.cashDrawer.cashPayments - this.report.cashDrawer.cashRefunds;
  }

  variance(): number {
    return Number(this.declaredCash) - this.expectedCash();
  }

  absolute(value: number): number {
    return Math.abs(value);
  }

  private bangkokDate(): string {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
}
