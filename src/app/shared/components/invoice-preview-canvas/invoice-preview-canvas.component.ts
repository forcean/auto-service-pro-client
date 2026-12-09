import {
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { EInvoiceStatus, EPaymentMethod, IInvoice, IInvoiceItem } from '../../interface/billing.interface';
import { sumMoney } from '../../utils/money.util';

@Component({
  selector: 'app-invoice-preview-canvas',
  standalone: false,
  templateUrl: './invoice-preview-canvas.component.html',
})
export class InvoicePreviewCanvasComponent {
  @Input() invoice?: IInvoice;
  @Input() invoiceHtml = '';
  @Input() workOrderNo = '';

  @Output() closed = new EventEmitter<void>();

  close(): void {
    this.closed.emit();
  }

  get documentNo(): string {
    return this.invoice?.invoiceNo || '-';
  }

  get documentWorkOrderNo(): string {
    return this.invoice?.workOrderNo || this.workOrderNo || '-';
  }

  get vehicleDescription(): string {
    const vehicle = this.invoice?.vehicleSnapshot;
    return [vehicle?.brand, vehicle?.model].filter((value): value is string => Boolean(value)).join(' ') || 'ไม่ระบุรุ่นรถ';
  }

  get statusLabel(): string {
    const labels: Record<EInvoiceStatus, string> = {
      [EInvoiceStatus.ISSUED]: 'รอชำระเงิน',
      [EInvoiceStatus.PARTIALLY_PAID]: 'ชำระบางส่วน',
      [EInvoiceStatus.PAID]: 'ชำระครบแล้ว',
      [EInvoiceStatus.VOID]: 'ยกเลิกเอกสาร',
      [EInvoiceStatus.PARTIALLY_REFUNDED]: 'คืนเงินบางส่วน',
      [EInvoiceStatus.REFUNDED]: 'คืนเงินแล้ว',
    };
    return this.invoice?.status ? labels[this.invoice.status] || this.invoice.status : '-';
  }

  get statusClass(): string {
    switch (this.invoice?.status) {
      case EInvoiceStatus.PAID:
        return 'badge-success';
      case EInvoiceStatus.PARTIALLY_PAID:
        return 'badge-warning';
      case EInvoiceStatus.VOID:
      case EInvoiceStatus.REFUNDED:
      case EInvoiceStatus.PARTIALLY_REFUNDED:
        return 'badge-danger';
      default:
        return 'badge-info';
    }
  }

  get subtotal(): number {
    const invoice = this.invoice;
    return invoice ? sumMoney([invoice.partTotal, invoice.laborTotal, invoice.serviceTotal]) : 0;
  }

  get outstandingAmount(): number {
    const invoice = this.invoice;
    return invoice
      ? Math.max(0, invoice.grandTotal - invoice.paidAmount + (invoice.refundedAmount ?? 0))
      : 0;
  }

  itemTypeLabel(item: IInvoiceItem): string {
    const labels: Record<IInvoiceItem['itemType'], string> = {
      PART: 'อะไหล่',
      LABOR: 'ค่าแรง',
      SERVICE: 'บริการ',
    };
    return labels[item.itemType] || item.itemType;
  }

  itemTypeClass(item: IInvoiceItem): string {
    switch (item.itemType) {
      case 'PART':
        return 'badge-info';
      case 'LABOR':
        return 'bg-violet-50 text-violet-700 ring-violet-200';
      default:
        return 'badge-warning';
    }
  }

  paymentMethodLabel(method: EPaymentMethod): string {
    const labels: Record<EPaymentMethod, string> = {
      [EPaymentMethod.CASH]: 'เงินสด',
      [EPaymentMethod.TRANSFER]: 'โอนเงิน',
      [EPaymentMethod.CARD]: 'บัตร',
      [EPaymentMethod.QR]: 'QR PromptPay',
      [EPaymentMethod.OTHER]: 'อื่น ๆ',
    };
    return labels[method] || method;
  }

  formatCurrency(value: number | undefined): string {
    return Number(value ?? 0).toLocaleString('th-TH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  formatDate(value: string | undefined): string {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  openInNewTab(): void {
    if (!this.invoiceHtml) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.open();
    printWindow.document.write(this.invoiceHtml);
    printWindow.document.close();
    printWindow.focus();
  }
}
