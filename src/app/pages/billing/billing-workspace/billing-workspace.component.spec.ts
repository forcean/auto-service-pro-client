import {
  EInvoiceStatus,
  EPaymentMethod,
  EWorkOrderPaymentType,
} from '../../../shared/interface/billing.interface';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { BillingWorkspaceComponent } from './billing-workspace.component';

describe('BillingWorkspaceComponent', () => {
  const createComponent = (appointmentService?: unknown, billingService?: unknown) => {
    const router = { navigate: jasmine.createSpy().and.resolveTo(true) };
    const component = new BillingWorkspaceComponent(
      (billingService ?? {}) as any,
      {} as any,
      router as any,
      {} as any,
      appointmentService as any,
    );

    return { component, router };
  };

  it('opens the shared pickup appointment modal for a paid ready-to-deliver work order', () => {
    const { component, router } = createComponent();
    component.selectedInvoice = {
      status: EInvoiceStatus.PAID,
      invoiceNo: 'IV-1',
      billingParty: { name: 'สมชาย ใจดี', phone: '0812345678' },
      vehicleSnapshot: { licensePlate: 'กข-1234', province: 'BKK' },
    } as any;
    component.selectedWorkOrder = {
      status: 'READY_DELIVERY',
    } as any;

    component.schedulePickupAppointment('WO-20261117-001');

    expect(component.isAppointmentModalOpen).toBeTrue();
    expect(component.appointmentForm.appointmentType).toBe('VEHICLE_PICKUP');
    expect(component.appointmentForm.workOrderNo).toBe('WO-20261117-001');
    expect(component.appointmentForm.customerName).toBe('สมชาย ใจดี');
    expect(component.appointmentForm.licensePlate).toBe('กข-1234');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('creates a pickup appointment from Billing and keeps the work-order number linked', async () => {
    const appointmentService = {
      createAppointment: jasmine.createSpy().and.resolveTo({
        resultCode: '2001',
        resultData: { id: 'AP-1' },
      }),
    };
    const { component } = createComponent(appointmentService);
    component.selectedInvoice = {
      status: EInvoiceStatus.PAID,
      workOrderNo: 'WO-20261117-001',
      billingParty: { name: 'สมชาย ใจดี', phone: '0812345678' },
      vehicleSnapshot: { licensePlate: 'กข-1234', province: 'BKK' },
    } as any;
    component.selectedWorkOrder = { status: 'READY_DELIVERY' } as any;
    component.schedulePickupAppointment('WO-20261117-001');
    component.loadWorkspace = jasmine.createSpy().and.resolveTo();

    await component.savePickupAppointment();

    expect(appointmentService.createAppointment).toHaveBeenCalledWith(
      jasmine.objectContaining({
        appointmentType: 'VEHICLE_PICKUP',
        workOrderNo: 'WO-20261117-001',
        licensePlate: 'กข-1234',
        province: 'BKK',
        serviceType: 'ส่งมอบรถ',
      }),
    );
    expect(component.isAppointmentModalOpen).toBeFalse();
  });

  it('does not schedule pickup before the invoice is paid or after work-order delivery', () => {
    const { component, router } = createComponent();
    component.selectedInvoice = {
      status: EInvoiceStatus.ISSUED,
    } as any;
    component.selectedWorkOrder = {
      status: 'READY_DELIVERY',
    } as any;

    component.schedulePickupAppointment('WO-20261117-001');
    expect(router.navigate).not.toHaveBeenCalled();

    component.selectedInvoice = {
      status: EInvoiceStatus.PAID,
    } as any;
    component.selectedWorkOrder = {
      status: 'COMPLETED',
    } as any;
    component.schedulePickupAppointment('WO-20261117-001');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shows a clear message when part issues are still pending before invoicing', () => {
    const { component } = createComponent();

    expect(component.blockerLabel('PART_ISSUES_PENDING')).toBe(
      'ยังมีใบเบิกอะไหล่ที่รอจ่ายหรือยกเลิก',
    );
  });

  it('offers the full unused prepayment balance as a customer refund', () => {
    const { component } = createComponent();
    const payment = {
      paymentNo: 'PAY-1',
      type: EWorkOrderPaymentType.DEPOSIT,
      amount: 1200,
      allocatedAmount: 1000,
      refundedAmount: 50,
      creditedAmount: 0,
      method: EPaymentMethod.TRANSFER,
      refunds: [],
    } as any;
    component.selectedInvoice = { invoiceNo: 'INV-1' } as any;
    component.prepayments = [payment];

    expect(component.totalPrepaymentDispositionDue).toBe(150);
    component.openPrepaymentRefundModal(payment);

    expect(component.isRefundModalOpen).toBeTrue();
    expect(component.refundForm.amount).toBe(150);
    expect(component.refundForm.method).toBe(EPaymentMethod.TRANSFER);
    expect(component.refundForm.reason).toContain('INV-1');
  });

  it('reuses an idempotency key for a prepayment refund request and clears it after success', async () => {
    const payment = {
      paymentNo: 'PAY-3',
      amount: 1200,
      allocatedAmount: 1000,
      refundedAmount: 0,
      creditedAmount: 0,
      method: EPaymentMethod.TRANSFER,
      refunds: [],
    } as any;
    const billingService = {
      refundWorkOrderPrepayment: jasmine.createSpy().and.resolveTo({
        resultCode: RESPONSE.SUCCESS,
        resultData: { paymentNo: 'PAY-3' },
      }),
    };
    const { component } = createComponent(undefined, billingService);
    const storageKey = 'refund:prepayment:WO-3:PAY-3';
    sessionStorage.removeItem(storageKey);
    component.selectedInvoice = { invoiceNo: 'INV-3', workOrderNo: 'WO-3' } as any;
    component.prepayments = [payment];
    component.openPrepaymentRefundModal(payment);
    component.loadWorkspace = jasmine.createSpy().and.resolveTo();

    await component.refundPrepayment();

    const [workOrderNo, paymentNo, request] = billingService.refundWorkOrderPrepayment.calls.mostRecent().args;
    expect(workOrderNo).toBe('WO-3');
    expect(paymentNo).toBe('PAY-3');
    expect(request.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/i);
    expect(request.amount).toBe(200);
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it('offers the full remaining excess as customer credit for a future visit', () => {
    const { component } = createComponent();
    const payment = {
      paymentNo: 'PAY-2',
      amount: 1200,
      allocatedAmount: 1000,
      refundedAmount: 50,
      creditedAmount: 0,
      creditTransfers: [],
    } as any;
    component.selectedInvoice = { invoiceNo: 'INV-2' } as any;

    component.openCustomerCreditModal(payment);

    expect(component.isCreditModalOpen).toBeTrue();
    expect(component.creditForm.amount).toBe(150);
  });

  it('allows collecting the remaining balance after an invoice refund', () => {
    const { component } = createComponent();
    component.selectedInvoice = {
      status: EInvoiceStatus.REFUNDED,
      grandTotal: 1000,
      paidAmount: 1000,
      refundedAmount: 1000,
    } as any;

    component.openPaymentModal();

    expect(component.outstandingAmount).toBe(1000);
    expect(component.isPaymentModalOpen).toBeTrue();
    expect(component.paymentForm.amount).toBe(1000);
  });

  it('computes the remaining balance using net payments after a partial refund', () => {
    const { component } = createComponent();
    component.selectedInvoice = {
      grandTotal: 1000,
      paidAmount: 1000,
      refundedAmount: 250,
    } as any;

    expect(component.outstandingAmount).toBe(250);
  });
});
