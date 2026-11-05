import { Component, OnInit } from '@angular/core';

import { RESPONSE } from '../../shared/enum/response.enum';
import { IDailyManagementReport, PaymentMethod } from '../../shared/interface/operations.interface';
import { OperationsService } from '../../shared/services/operations.service';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-operations',
  standalone: false,
  templateUrl: './operations.component.html',
  styleUrl: './operations.component.scss',
})
export class OperationsComponent implements OnInit {
  readonly paymentMethods: Array<{ key: PaymentMethod; label: string; tone: string }> = [
    { key: 'CASH', label: 'เงินสด', tone: 'bg-emerald-500' },
    { key: 'QR', label: 'QR', tone: 'bg-violet-500' },
    { key: 'TRANSFER', label: 'โอน', tone: 'bg-sky-500' },
    { key: 'CARD', label: 'บัตร', tone: 'bg-amber-500' },
    { key: 'OTHER', label: 'อื่น ๆ', tone: 'bg-slate-400' },
  ];

  date = this.bangkokDate();
  report: IDailyManagementReport | null = null;
  openingCash = 0;
  declaredCash = 0;
  closeNote = '';
  isLoading = false;
  isClosing = false;

  constructor(
    private readonly operationsService: OperationsService,
    private readonly toastService: ToastService,
  ) {}

  ngOnInit(): void {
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

  methodWidth(amount: number): number {
    const total = this.report?.receipts.totalReceived ?? 0;
    return total ? Math.max(3, Math.round((amount / total) * 100)) : 0;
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
