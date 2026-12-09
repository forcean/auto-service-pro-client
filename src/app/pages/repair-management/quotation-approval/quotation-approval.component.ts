import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Car,
  CircleCheck,
  CircleX,
  ExternalLink,
  FileText,
  History,
  ListChecks,
  Package,
  Phone,
  Printer,
  Send,
  Sparkles,
  StickyNote,
  User,
  Wrench,
} from 'lucide-angular';

import { RESPONSE } from '../../../shared/enum/response.enum';
import {
  EQuotationItemType,
  EQuotationStatus,
  IApproveQuotationRequest,
  IQuotationItemRequest,
  IQuotationListItem,
} from '../../../shared/interface/quotation.interface';
import { IWorkOrder } from '../../../shared/interface/work-order.interface';
import { QuotationService } from '../../../shared/services/quotation.service';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import {
  workOrderCustomerName,
  workOrderCustomerPhone,
  workOrderVehicleModel,
} from '../../../shared/utils/work-order-display.util';
import { PermissionService } from '../../../shared/services/permission.service';

/** Which customer answer the decision panel is recording. UI state only. */
export type QuotationDecisionMode = 'approve' | 'partial' | 'reject';

export interface IQuotationStep {
  label: string;
  state: 'done' | 'current' | 'upcoming' | 'approved' | 'rejected';
}

@Component({
  selector: 'app-quotation-approval',
  standalone: false,
  templateUrl: './quotation-approval.component.html',
  styleUrl: './quotation-approval.component.scss',
})
export class QuotationApprovalComponent implements OnInit {
  readonly approvalMethods: Array<{
    value: IApproveQuotationRequest['method'];
    label: string;
  }> = [
    { value: 'PHONE', label: 'โทรศัพท์' },
    { value: 'LINE', label: 'LINE' },
    { value: 'FACEBOOK', label: 'Facebook' },
    { value: 'IN_PERSON', label: 'พบลูกค้าด้วยตนเอง' },
  ];

  readonly icons = {
    Car, CircleCheck, CircleX, ExternalLink, FileText, History, ListChecks, Package, Phone, Printer, Send, Sparkles,
    StickyNote, User, Wrench,
  };

  readonly decisionModes: Array<{ value: QuotationDecisionMode; label: string; hint: string }> = [
    { value: 'approve', label: 'อนุมัติทั้งหมด', hint: 'ทำทุกรายการตามใบเสนอราคา' },
    { value: 'partial', label: 'อนุมัติบางรายการ', hint: 'สร้างฉบับแก้ไขจากรายการที่ลูกค้าเลือก' },
    { value: 'reject', label: 'ไม่อนุมัติ', hint: 'บันทึกเหตุผล แล้วจัดทำฉบับใหม่ได้' },
  ];

  decisionMode: QuotationDecisionMode = 'approve';
  quotationNo = '';
  quotation?: IQuotationListItem;
  workOrder?: IWorkOrder;
  isLoading = true;
  isSubmitting = false;
  errorMessage = '';
  exportErrorMessage = '';
  successMessage = '';
  rejectReason = '';
  approvalForm: IApproveQuotationRequest = {
    customerName: '',
    method: 'PHONE',
    note: '',
  };
  selectedItemIndexes = new Set<number>();

  constructor(
    private readonly permissionService: PermissionService,
    private route: ActivatedRoute,
    private router: Router,
    private quotationService: QuotationService,
    private workOrderService: WorkOrderService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.quotationNo = this.route.snapshot.paramMap.get('quotationNo') ?? '';

    if (!this.quotationNo) {
      void this.backToQuotations();
      return;
    }

    void this.loadQuotation();
  }

  get canApprove(): boolean {
    return this.quotation?.status === EQuotationStatus.PENDING_APPROVAL;
  }

  get isDraft(): boolean {
    return this.quotation?.status === EQuotationStatus.DRAFT;
  }

  get isApproved(): boolean {
    return this.quotation?.status === EQuotationStatus.APPROVED;
  }

  get isRejected(): boolean {
    return this.quotation?.status === EQuotationStatus.REJECTED;
  }

  get canCreateRevision(): boolean {
    return this.isRejected && this.quotation?.isLatest === true;
  }

  get canCreatePartialRevision(): boolean {
    return this.canApprove &&
      this.selectedItemIndexes.size > 0 &&
      this.selectedItemIndexes.size < (this.quotation?.items.length ?? 0);
  }

  /** Item checkboxes only matter when recording a partial approval. */
  get showItemSelection(): boolean {
    return this.canApprove && this.decisionMode === 'partial';
  }

  setDecisionMode(mode: QuotationDecisionMode): void {
    this.decisionMode = mode;
    this.errorMessage = '';
  }

  /** Draft → with the customer → customer's answer. Empty for expired / cancelled. */
  get steps(): IQuotationStep[] {
    const status = this.quotation?.status;
    const waiting = status === EQuotationStatus.WAITING_APPROVAL || status === EQuotationStatus.PENDING_APPROVAL;
    if (!this.isDraft && !waiting && !this.isApproved && !this.isRejected) return [];

    return [
      { label: 'จัดทำใบเสนอราคา', state: this.isDraft ? 'current' : 'done' },
      { label: 'รอลูกค้าตัดสินใจ', state: waiting ? 'current' : this.isDraft ? 'upcoming' : 'done' },
      {
        label: this.isApproved ? 'ลูกค้าอนุมัติ' : this.isRejected ? 'ลูกค้าไม่อนุมัติ' : 'ผลจากลูกค้า',
        state: this.isApproved ? 'approved' : this.isRejected ? 'rejected' : 'upcoming',
      },
    ];
  }

  get latestDecision(): IQuotationListItem['approvalHistory'][number] | undefined {
    const history = this.quotation?.approvalHistory ?? [];
    return history[history.length - 1];
  }

  get customerName(): string {
    return workOrderCustomerName(this.workOrder);
  }

  get customerPhone(): string {
    return workOrderCustomerPhone(this.workOrder);
  }

  get vehicleModel(): string {
    return workOrderVehicleModel(this.workOrder);
  }

  get itemTypeCounts(): { part: number; labor: number; service: number } {
    const items = this.quotation?.items ?? [];
    return {
      part: items.filter((item) => item.itemType === EQuotationItemType.PART).length,
      labor: items.filter((item) => item.itemType === EQuotationItemType.LABOR).length,
      service: items.filter((item) => item.itemType !== EQuotationItemType.PART && item.itemType !== EQuotationItemType.LABOR).length,
    };
  }

  itemTypeLabel(type: EQuotationItemType | string): string {
    return type === EQuotationItemType.PART ? 'อะไหล่' : type === EQuotationItemType.LABOR ? 'ค่าแรง' : 'บริการ';
  }

  methodLabel(method?: string): string {
    return this.approvalMethods.find((item) => item.value === method)?.label ?? method ?? '';
  }

  isItemSelected(index: number): boolean {
    return this.selectedItemIndexes.has(index);
  }

  toggleItemSelection(index: number): void {
    if (this.selectedItemIndexes.has(index)) {
      this.selectedItemIndexes.delete(index);
    } else {
      this.selectedItemIndexes.add(index);
    }
  }

  selectAllItems(): void {
    this.selectedItemIndexes = new Set(this.quotation?.items.map((_, index) => index) ?? []);
  }

  async loadQuotation(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const response = await this.quotationService.getQuotationDetail(this.quotationNo);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถโหลดใบเสนอราคาได้';
        return;
      }

      this.quotation = response.resultData;
      this.selectAllItems();
      this.workOrder = undefined;
      if (this.quotation.workOrderNo) {
        try {
          const workOrderResponse = await this.workOrderService.getWorkOrderDetail(
            this.quotation.workOrderNo,
          );
          if (workOrderResponse.resultCode === RESPONSE.SUCCESS) {
            this.workOrder = workOrderResponse.resultData;
          }
        } catch (error) {
          console.error('Failed to load work order for quotation export:', error);
        }
      }
    } catch (error) {
      console.error('Failed to load quotation for approval:', error);
      this.errorMessage = 'ไม่สามารถโหลดใบเสนอราคาได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isLoading = false;
    }
  }

  async approve(): Promise<void> {
    if (!this.canApprove || this.isSubmitting) return;

    const customerName = this.approvalForm.customerName.trim();
    if (!customerName) {
      this.errorMessage = 'กรุณาระบุชื่อผู้ที่ยืนยันการอนุมัติ';
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.quotationService.approveQuotation(this.quotationNo, {
        customerName,
        method: this.approvalForm.method,
        ...(this.approvalForm.note?.trim()
          ? { note: this.approvalForm.note.trim() }
          : {}),
      });

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถบันทึกการอนุมัติได้';
        return;
      }

      await this.loadQuotation();
      this.successMessage = 'บันทึกการอนุมัติแล้ว สามารถดำเนินการจัดทีมซ่อมต่อได้';
    } catch (error) {
      console.error('Failed to approve quotation:', error);
      this.errorMessage = 'ไม่สามารถบันทึกการอนุมัติได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isSubmitting = false;
    }
  }

  async submitForApproval(): Promise<void> {
    if (!this.isDraft || this.isSubmitting) return;

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.quotationService.submitForApproval(this.quotationNo);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถส่งใบเสนอราคาให้ลูกค้าพิจารณาได้';
        return;
      }

      await this.loadQuotation();
      this.successMessage = 'ส่งใบเสนอราคาให้ลูกค้าพิจารณาแล้ว กรุณาบันทึกผลการตัดสินใจเมื่อลูกค้าตอบกลับ';
    } catch (error) {
      console.error('Failed to submit quotation for approval:', error);
      this.errorMessage = 'ไม่สามารถส่งใบเสนอราคาให้ลูกค้าพิจารณาได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isSubmitting = false;
    }
  }

  async reject(): Promise<void> {
    if (!this.canApprove || this.isSubmitting) return;

    const customerName = this.approvalForm.customerName.trim();
    if (!customerName) {
      this.errorMessage = 'กรุณาระบุชื่อผู้ที่แจ้งผลการไม่อนุมัติ';
      return;
    }
    const reason = this.rejectReason.trim();
    if (!reason) {
      this.errorMessage = 'กรุณาระบุเหตุผลที่ลูกค้าไม่อนุมัติ';
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    try {
      const response = await this.quotationService.rejectQuotation(
        this.quotationNo, reason, customerName, this.approvalForm.method,
      );

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถบันทึกการปฏิเสธได้';
        return;
      }

      await this.loadQuotation();
      this.successMessage = 'บันทึกว่าลูกค้าไม่อนุมัติแล้ว สามารถสร้างฉบับแก้ไขได้';
    } catch (error) {
      console.error('Failed to reject quotation:', error);
      this.errorMessage = 'ไม่สามารถบันทึกการปฏิเสธได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isSubmitting = false;
    }
  }

  async createPartialRevision(): Promise<void> {
    if (!this.canCreatePartialRevision || this.isSubmitting || !this.quotation) return;

    const customerName = this.approvalForm.customerName.trim();
    if (!customerName) {
      this.errorMessage = 'กรุณาระบุชื่อผู้ที่ยืนยันการอนุมัติบางรายการ';
      return;
    }

    const items: IQuotationItemRequest[] = Array.from(this.selectedItemIndexes)
      .sort((left, right) => left - right)
      .map((index) => {
        const item = this.quotation!.items[index];
        if (item.itemType === EQuotationItemType.PART) {
          return {
            itemType: EQuotationItemType.PART,
            productId: item.productId ?? '',
            sku: item.sku ?? '',
            quantity: item.quantity,
            ...(item.discountAmount ? { discountAmount: item.discountAmount } : {}),
            ...(item.remark ? { remark: item.remark } : {}),
          };
        }
        return {
          itemType: item.itemType,
          description: item.description ?? '',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          ...(item.discountAmount ? { discountAmount: item.discountAmount } : {}),
          ...(item.remark ? { remark: item.remark } : {}),
        };
      });

    this.isSubmitting = true;
    this.errorMessage = '';
    try {
      const response = await this.quotationService.createRevision(this.quotationNo, {
        items,
        customerName,
        method: this.approvalForm.method,
        ...(this.approvalForm.note?.trim() ? { note: this.approvalForm.note.trim() } : {}),
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถสร้างใบเสนอราคาฉบับแก้ไขได้';
        return;
      }
      await this.router.navigate(['/portal/repair/quotation/create'], {
        queryParams: { quotationNo: response.resultData.quotationNo },
      });
    } catch (error) {
      console.error('Failed to create partial approval revision:', error);
      this.errorMessage = 'ไม่สามารถสร้างใบเสนอราคาฉบับแก้ไขได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isSubmitting = false;
    }
  }

  async createRevision(): Promise<void> {
    if (!this.canCreateRevision || this.isSubmitting) return;

    this.isSubmitting = true;
    this.errorMessage = '';

    try {
      const response = await this.quotationService.createRevision(this.quotationNo);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถสร้างใบเสนอราคาฉบับแก้ไขได้';
        return;
      }

      await this.router.navigate(['/portal/repair/quotation/create'], {
        queryParams: { quotationNo: response.resultData.quotationNo },
      });
    } catch (error) {
      console.error('Failed to create quotation revision:', error);
      this.errorMessage = 'ไม่สามารถสร้างใบเสนอราคาฉบับแก้ไขได้ โปรดลองใหม่อีกครั้ง';
    } finally {
      this.isSubmitting = false;
    }
  }

  async continueToWorkOrder(): Promise<void> {
    if (!this.quotation?.workOrderNo) return;
    await this.router.navigate(['/portal/repair/work-orders', this.quotation.workOrderNo]);
  }

  async continueAfterApproval(): Promise<void> {
    if (this.isApproved && this.quotation?.additionalProblemId && this.quotation.workOrderNo) {
      await this.router.navigate(['/portal/repair/team-assignment', this.quotation.workOrderNo]);
      return;
    }
    await this.continueToWorkOrder();
  }

  exportQuotation(includeInternalRemark = false): void {
    const quotation = this.quotation;
    if (!quotation) return;

    this.exportErrorMessage = '';
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.exportErrorMessage = 'เบราว์เซอร์บล็อกหน้าต่างเอกสาร กรุณาอนุญาต pop-up แล้วลองอีกครั้ง';
      return;
    }

    printWindow.document.open();
    printWindow.document.write(this.buildPrintableQuotation(quotation, includeInternalRemark));
    printWindow.document.close();
    printWindow.focus();
    printWindow.setTimeout(() => {
      if (!printWindow.closed) printWindow.print();
    }, 250);
  }

  private buildPrintableQuotation(
    quotation: IQuotationListItem,
    includeInternalRemark: boolean,
  ): string {
    const escape = (value: unknown): string => this.escapeHtml(value);
    const subtotal = quotation.partTotal + quotation.laborTotal + quotation.serviceTotal;
    const beforeVat = Math.max(0, subtotal - quotation.discountAmount);
    const customerName = this.workOrder?.vehicle?.billingName ||
      this.workOrder?.customer?.name ||
      [this.workOrder?.vehicle?.firstname, this.workOrder?.vehicle?.lastname].filter(Boolean).join(' ') ||
      '-';
    const customerPhone = this.workOrder?.customer?.phone || this.workOrder?.vehicle?.phoneNumber || '-';
    const vehicleName = [this.workOrder?.vehicle?.vehicle?.brand, this.workOrder?.vehicle?.vehicle?.model]
      .filter(Boolean)
      .join(' ') || '-';
    const vehiclePlate = [this.workOrder?.vehicle?.licensePlate, this.workOrder?.vehicle?.province]
      .filter(Boolean)
      .join(' ') || '-';
    const itemRows = (quotation.items ?? []).map((item, index) => `
      <tr>
        <td class="center">${index + 1}</td>
        <td><strong>${escape(item.description || item.sku || '-')}</strong>${item.sku ? `<div class="muted">SKU: ${escape(item.sku)}</div>` : ''}${includeInternalRemark && item.remark ? `<div class="internal-note">บันทึกรายการ: ${escape(item.remark)}</div>` : ''}</td>
        <td class="right">${this.formatNumber(item.quantity)}</td>
        <td class="right">${this.formatCurrency(item.unitPrice)}</td>
        <td class="right">${this.formatCurrency(item.discountAmount)}</td>
        <td class="right">${this.formatCurrency(item.totalAmount)}</td>
      </tr>`).join('');
    const notes = `
      <section class="note-box">
        <h2>หมายเหตุถึงลูกค้า</h2>
        <p>${escape(quotation.customerRemark || 'ไม่มีหมายเหตุ')}</p>
      </section>
      ${includeInternalRemark ? `<section class="note-box internal-box"><h2>บันทึกภายใน · ไม่ส่งให้ลูกค้า</h2><p>${escape(quotation.internalRemark || 'ไม่มีบันทึกภายใน')}</p></section>` : ''}`;

    return `<!doctype html>
      <html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>ใบเสนอราคา ${escape(quotation.quotationNo)}</title>
      <style>
        @page { size: A4; margin: 14mm; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #172033; font: 14px/1.55 Arial, "Noto Sans Thai", sans-serif; }
        header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #26364f; padding-bottom: 18px; }
        h1, h2, p { margin: 0; }
        h1 { font-size: 25px; }
        h2 { font-size: 15px; margin-bottom: 7px; }
        .brand { font-size: 19px; font-weight: 800; }
        .doc-title { text-align: right; }
        .doc-title strong { display: block; font-size: 20px; }
        .meta { margin-top: 4px; color: #64748b; font-size: 12px; }
        .internal-banner { margin: 14px 0 0; padding: 9px 12px; background: #fff7ed; border: 1px solid #fdba74; color: #9a3412; font-weight: 700; }
        .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 20px 0; }
        .box, .note-box { border: 1px solid #dbe2ec; border-radius: 8px; padding: 12px; }
        .muted { color: #64748b; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
        th { background: #f1f5f9; color: #334155; text-align: left; }
        th, td { border: 1px solid #dbe2ec; padding: 8px; vertical-align: top; }
        .right { text-align: right; white-space: nowrap; }
        .center { text-align: center; }
        .totals { width: 310px; margin: 14px 0 0 auto; }
        .total-line { display: flex; justify-content: space-between; gap: 16px; padding: 4px 0; }
        .grand-total { border-top: 2px solid #26364f; margin-top: 5px; padding-top: 8px; font-size: 17px; font-weight: 800; }
        .notes { display: grid; gap: 10px; margin-top: 22px; }
        .note-box p { white-space: pre-wrap; min-height: 20px; }
        .internal-box { background: #fff7ed; border-color: #fdba74; }
        .internal-note { margin-top: 4px; color: #9a3412; font-size: 11px; }
        .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-top: 55px; text-align: center; }
        .signature { border-top: 1px solid #64748b; padding-top: 7px; }
        footer { margin-top: 24px; border-top: 1px solid #dbe2ec; padding-top: 9px; color: #64748b; font-size: 10px; text-align: center; }
        tr { break-inside: avoid; }
      </style></head><body>
      <header><div><div class="brand">AutoServicePro</div><p class="meta">เอกสารประเมินราคาอะไหล่และบริการ</p></div>
        <div class="doc-title"><h1>ใบเสนอราคา</h1><strong>${escape(quotation.quotationNo)}</strong><p class="meta">เวอร์ชัน ${escape(quotation.version)} · วันที่ ${escape(this.formatDocumentDate(quotation.createdAt))}</p><p class="meta">ใช้ได้ถึง ${escape(this.formatDocumentDate(quotation.validUntil))}</p></div>
      </header>
      ${includeInternalRemark ? '<div class="internal-banner">สำเนาภายใน · ตรวจสอบก่อนส่งเอกสารให้ลูกค้า</div>' : ''}
      <section class="parties">
        <div class="box"><h2>ลูกค้า</h2><p><strong>${escape(customerName)}</strong></p><p>${escape(customerPhone)}</p></div>
        <div class="box"><h2>รถและใบงาน</h2><p><strong>${escape(vehicleName)}</strong></p><p>${escape(vehiclePlate)}</p><p class="muted">เลขที่ใบงาน ${escape(quotation.workOrderNo || '-')}</p></div>
      </section>
      <h2>รายการเสนอราคา</h2>
      <table><thead><tr><th class="center">#</th><th>รายละเอียด</th><th class="right">จำนวน</th><th class="right">ราคาต่อหน่วย</th><th class="right">ส่วนลด</th><th class="right">รวม</th></tr></thead>
        <tbody>${itemRows || '<tr><td colspan="6" class="center">ไม่มีรายการ</td></tr>'}</tbody>
      </table>
      <section class="totals">
        <div class="total-line"><span>ยอดรวมสินค้า/บริการ</span><strong>${this.formatCurrency(subtotal)} บาท</strong></div>
        <div class="total-line"><span>ส่วนลดท้ายบิล</span><span>-${this.formatCurrency(quotation.discountAmount)} บาท</span></div>
        <div class="total-line"><span>ยอดก่อน VAT</span><span>${this.formatCurrency(beforeVat)} บาท</span></div>
        <div class="total-line"><span>VAT ${quotation.includeVat ? `(${this.formatNumber(quotation.taxPercent)}%)` : '(ไม่คิด VAT)'}</span><span>${this.formatCurrency(quotation.vatAmount)} บาท</span></div>
        <div class="total-line grand-total"><span>ยอดสุทธิ</span><span>${this.formatCurrency(quotation.grandTotal)} บาท</span></div>
      </section>
      <section class="notes">${notes}</section>
      <section class="signatures"><div class="signature">ลงชื่อผู้เสนอราคา</div><div class="signature">ลงชื่อผู้อนุมัติ / ลูกค้า</div></section>
      <footer>เอกสารนี้เป็นใบเสนอราคา ยังไม่ใช่ใบแจ้งหนี้หรือใบเสร็จรับเงิน</footer>
      </body></html>`;
  }

  private escapeHtml(value: unknown): string {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character] ?? character);
  }

  private formatCurrency(value: number | undefined): string {
    const amount = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    return amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  private formatNumber(value: number | undefined): string {
    const amount = typeof value === 'number' && Number.isFinite(value) ? value : 0;
    return amount.toLocaleString('th-TH', { maximumFractionDigits: 2 });
  }

  formatDocumentDate(value?: string): string {
    if (!value) return 'ไม่ระบุ';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'ไม่ระบุ';
    return new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'Asia/Bangkok' }).format(date);
  }

  async backToQuotations(): Promise<void> {
    await this.router.navigate(['/portal/repair/quotation']);
  }

  statusLabel(status?: EQuotationStatus): string {
    const labels: Record<EQuotationStatus, string> = {
      [EQuotationStatus.DRAFT]: 'ฉบับร่าง',
      [EQuotationStatus.WAITING_APPROVAL]: 'รอลูกค้าพิจารณา',
      [EQuotationStatus.PENDING_APPROVAL]: 'รอบันทึกการอนุมัติ',
      [EQuotationStatus.APPROVED]: 'อนุมัติแล้ว',
      [EQuotationStatus.REJECTED]: 'ไม่อนุมัติ',
      [EQuotationStatus.EXPIRED]: 'หมดอายุ',
      [EQuotationStatus.CANCELLED]: 'ยกเลิก',
    };

    return status ? labels[status] : '-';
  }
}
