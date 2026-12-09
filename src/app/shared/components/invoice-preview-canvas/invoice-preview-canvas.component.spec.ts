import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EInvoiceStatus, IInvoice } from '../../interface/billing.interface';
import { InvoicePreviewCanvasComponent } from './invoice-preview-canvas.component';

describe('InvoicePreviewCanvasComponent', () => {
  let component: InvoicePreviewCanvasComponent;
  let fixture: ComponentFixture<InvoicePreviewCanvasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [InvoicePreviewCanvasComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(InvoicePreviewCanvasComponent);
    component = fixture.componentInstance;
  });

  it('renders invoice data through the FE preview model', () => {
    const invoice: IInvoice = {
      _id: 'invoice-id',
      invoiceNo: 'IV2026000003',
      workOrderId: 'work-order-id',
      quotationId: 'quotation-id',
      workOrderNo: 'WO2026000005',
      status: EInvoiceStatus.PAID,
      billingParty: { name: 'สมชาย ใจดี', phone: '0987657653' },
      vehicleSnapshot: { licensePlate: 'กจ-21312', province: 'NPT', brand: 'Volkswagen', model: 'Golf' },
      items: [],
      partTotal: 0,
      laborTotal: 0,
      serviceTotal: 0,
      discountAmount: 0,
      vatAmount: 0,
      grandTotal: 0,
      paidAmount: 0,
      refundedAmount: 0,
      prepaymentAppliedAmount: 0,
      appliedPrepayments: [],
      customerCreditAppliedAmount: 0,
      appliedCustomerCredits: [],
      payments: [],
    };

    component.invoice = invoice;
    fixture.detectChanges();

    expect(component.documentNo).toBe('IV2026000003');
    expect(component.documentWorkOrderNo).toBe('WO2026000005');
    expect(component.vehicleDescription).toBe('Volkswagen Golf');
    expect(component.statusLabel).toBe('ชำระครบแล้ว');
  });
});
