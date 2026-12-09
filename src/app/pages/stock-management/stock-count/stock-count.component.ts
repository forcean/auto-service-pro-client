import { Component, OnInit } from '@angular/core';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { IStockCount, IStockCountItem } from '../../../shared/interface/stock-count.interface';
import { StockCountService } from '../../../shared/services/stock-count.service';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-stock-count',
  standalone: false,
  templateUrl: './stock-count.component.html',
})
export class StockCountComponent implements OnInit {
  current?: IStockCount | null;
  selectedHistory?: IStockCount;
  history: Array<Pick<IStockCount,
    'countNo' | 'status' | 'itemCount' | 'startedAt' | 'startedBy' |
    'completedAt' | 'completedBy' | 'cancelledAt' | 'cancelledBy'>> = [];
  quantities: Record<string, number | null> = {};
  remarks: Record<string, string> = {};
  loading = false;
  savingProductId = '';
  errorMessage = '';
  successMessage = '';

  constructor(
    private readonly permissionService: PermissionService,
    private readonly stockCounts: StockCountService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    await this.reload();
  }

  get canManage(): boolean { return this.permissionService.isManageStockCount; }

  get countedItems(): number {
    return this.current?.items.filter((item) => item.countedAt && item.actualQuantity !== null && item.actualQuantity !== undefined).length ?? 0;
  }

  async reload(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      const [current, history] = await Promise.all([
        this.stockCounts.current(),
        this.stockCounts.list({ page: 1, limit: 10 }),
      ]);
      if (current.resultCode !== RESPONSE.SUCCESS || history.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Cannot load stock count data');
      }
      this.current = current.resultData ?? null;
      this.history = history.resultData?.data ?? [];
      this.quantities = {};
      this.remarks = {};
      for (const item of this.current?.items ?? []) {
        this.quantities[item.productId] = item.actualQuantity ?? null;
        this.remarks[item.productId] = item.remark ?? '';
      }
    } catch {
      this.errorMessage = 'โหลดข้อมูลรอบนับสต็อกไม่สำเร็จ';
    } finally {
      this.loading = false;
    }
  }

  async start(): Promise<void> {
    if (!window.confirm('เริ่มนับสต็อกสินค้าทั้งคลังหรือไม่? ระบบจะบันทึกยอดตั้งต้น ณ เวลานี้')) return;
    const response = await this.stockCounts.start();
    if (response.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = response.developerMessage || 'เริ่มรอบนับสต็อกไม่สำเร็จ';
      return;
    }
    this.successMessage = `เริ่มรอบ ${response.resultData.countNo} แล้ว`;
    await this.reload();
  }

  async save(item: IStockCountItem): Promise<void> {
    const value = this.quantities[item.productId];
    if (value === null || value === undefined || !Number.isInteger(Number(value)) || Number(value) < 0) {
      this.errorMessage = 'ยอดนับต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป';
      return;
    }
    this.savingProductId = item.productId;
    const response = await this.stockCounts.saveLine(
      this.current!.countNo,
      item.productId,
      Number(value),
      this.remarks[item.productId]?.trim() || undefined,
    );
    this.savingProductId = '';
    if (response.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = response.developerMessage || `บันทึกยอด ${item.sku} ไม่สำเร็จ`;
      return;
    }
    item.actualQuantity = response.resultData?.actualQuantity ?? Number(value);
    item.countedAt = response.resultData?.countedAt ?? new Date().toISOString();
    item.remark = response.resultData?.remark;
    this.errorMessage = '';
    this.successMessage = `บันทึกยอด ${item.sku} แล้ว`;
  }

  async clear(item: IStockCountItem): Promise<void> {
    const response = await this.stockCounts.saveLine(this.current!.countNo, item.productId, null);
    if (response.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = response.developerMessage || `ล้างยอด ${item.sku} ไม่สำเร็จ`;
      return;
    }
    item.actualQuantity = null;
    item.countedAt = undefined;
    item.remark = undefined;
    this.quantities[item.productId] = null;
    this.remarks[item.productId] = '';
    this.successMessage = `ล้างยอด ${item.sku} แล้ว`;
  }

  async complete(): Promise<void> {
    if (!this.current || this.countedItems !== this.current.items.length) {
      this.errorMessage = 'ต้องบันทึกยอดนับให้ครบทุกสินค้าก่อนปิดรอบ';
      return;
    }
    if (!window.confirm('ยืนยันปิดรอบนับและปรับยอดคงเหลือตามผลนับจริงหรือไม่?')) return;
    const response = await this.stockCounts.complete(this.current.countNo);
    if (response.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = response.developerMessage || 'ปิดรอบนับไม่สำเร็จ';
      return;
    }
    this.successMessage = `ปิดรอบ ${this.current.countNo} และปรับยอดคงเหลือเรียบร้อย`;
    await this.reload();
  }

  async cancel(): Promise<void> {
    if (!this.current || !window.confirm(`ยกเลิกรอบ ${this.current.countNo} หรือไม่?`)) return;
    const response = await this.stockCounts.cancel(this.current.countNo);
    if (response.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = response.developerMessage || 'ยกเลิกรอบนับไม่สำเร็จ';
      return;
    }
    this.successMessage = `ยกเลิกรอบ ${this.current.countNo} แล้ว`;
    await this.reload();
  }

  async viewHistory(countNo: string): Promise<void> {
    this.errorMessage = '';
    const response = await this.stockCounts.get(countNo);
    if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
      this.errorMessage = response.developerMessage || 'โหลดรายละเอียดรอบนับไม่สำเร็จ';
      return;
    }
    this.selectedHistory = response.resultData;
  }
}
