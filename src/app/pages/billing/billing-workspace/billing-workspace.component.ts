import { Component, OnInit, Optional } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Banknote,
  Building2,
  Calendar,
  CarFront,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  ExternalLink,
  FileText,
  Info,
  PackagePlus,
  Printer,
  QrCode,
  Receipt,
  RotateCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  Wallet,
  Wrench,
  X,
} from 'lucide-angular';

import { RESPONSE } from '../../../shared/enum/response.enum';
import { AppointmentType, ICreateAppointmentRequest } from '../../../shared/interface/appointment.interface';
import { IAppointmentFormModel } from '../../../shared/components/appointment-modal/appointment-modal.component';
import { IProvince, PROVINCES } from '../../../shared/constant/province.constant';
import { ICustomerVehicle } from '../../../shared/interface/table-vehicle.interface';
import {
  EInvoiceStatus,
  EPaymentMethod,
  IInvoice,
  IReadyToInvoiceWorkOrder,
  IWorkOrderPayment,
} from '../../../shared/interface/billing.interface';
import { BillingService } from '../../../shared/services/billing.service';
import { AppointmentService } from '../../../shared/services/appointment.service';
import { VehicleManagementService } from '../../../shared/services/vehicle-management.service';
import { clearIdempotencyKey, getIdempotencyKey } from '../../../shared/utils/idempotency.util';
import { PermissionService } from '../../../shared/services/permission.service';

export type TQueueFilterTab = 'ALL' | 'READY' | 'UNPAID' | 'COMPLETED';

@Component({
  selector: 'app-billing-workspace',
  standalone: false,
  templateUrl: './billing-workspace.component.html',
  styleUrl: './billing-workspace.component.scss',
})
export class BillingWorkspaceComponent implements OnInit {
  readonly appointmentTypeLabels: Record<AppointmentType, string> = {
    CUSTOMER_APPOINTMENT: 'นัดหมายลูกค้า',
    VEHICLE_DROPOFF: 'รับรถเข้า',
    VEHICLE_PICKUP: 'นัดลูกค้ารับรถ',
  };
  readonly appointmentTypeDescriptions: Record<AppointmentType, string> = {
    CUSTOMER_APPOINTMENT: 'บันทึกนัดคุยหรือนัดเข้ารับบริการ ยังไม่ออกคิว',
    VEHICLE_DROPOFF: 'วันที่รถเข้ามาถึงอู่ แล้วเช็กอินเพื่อรับหมายเลขคิว',
    VEHICLE_PICKUP: 'กำหนดวันที่ลูกค้าเข้ามารับรถ ไม่ออกคิวรับรถเข้า',
  };
  readonly provinces: IProvince[] = PROVINCES;
  readonly durationPresets = [15, 30, 60, 90, 120, 180];

  invoices: IInvoice[] = [];
  readyWorkOrders: IReadyToInvoiceWorkOrder[] = [];
  selectedInvoice: IInvoice | null = null;
  selectedWorkOrder: IReadyToInvoiceWorkOrder | null = null;
  isLoading = true;
  isCreatingInvoice = false;
  isReceivingPayment = false;
  private paymentAttempt: { invoiceId: string; idempotencyKey: string } | null = null;
  isPaymentModalOpen = false;
  isRefundModalOpen = false;
  isRefunding = false;
  isCreditModalOpen = false;
  isCrediting = false;
  prepayments: IWorkOrderPayment[] = [];
  selectedRefundPayment: IWorkOrderPayment | null = null;
  selectedCreditPayment: IWorkOrderPayment | null = null;
  feedback = '';
  feedbackIsError = false;
  keyword = '';
  requestedWorkOrderNo = '';
  activeTab: TQueueFilterTab = 'ALL';
  copiedText = '';
  isAppointmentModalOpen = false;
  isAppointmentSaving = false;
  showAppointmentAdvancedFields = true;
  appointmentForm: IAppointmentFormModel = this.createPickupAppointmentForm('');
  vehicleLookupState: 'idle' | 'loading' | 'found' | 'not-found' | 'error' = 'idle';
  vehicleLookupMessage = '';
  vehicleSuggestions: ICustomerVehicle[] = [];
  isVehicleSearchLoading = false;

  private vehicleSearchTimer: ReturnType<typeof setTimeout> | null = null;
  private vehicleSearchRequestId = 0;

  paymentForm = {
    amount: 0,
    method: EPaymentMethod.QR,
    reference: '',
    note: '',
  };

  refundForm = {
    amount: 0,
    method: EPaymentMethod.CASH,
    reason: '',
  };

  creditForm = { amount: 0 };

  readonly invoiceStatuses = EInvoiceStatus;
  readonly paymentMethods = Object.values(EPaymentMethod);
  readonly paymentMethodsEnum = EPaymentMethod;

  // Lucide Icons
  readonly IconReceipt = Receipt;
  readonly IconRefresh = RotateCw;
  readonly IconSearch = Search;
  readonly IconCheckCircle = CheckCircle2;
  readonly IconClock = Clock;
  readonly IconAlertCircle = AlertCircle;
  readonly IconWallet = Wallet;
  readonly IconPrinter = Printer;
  readonly IconFileText = FileText;
  readonly IconCar = CarFront;
  readonly IconUser = User;
  readonly IconFilter = SlidersHorizontal;
  readonly IconCheck = Check;
  readonly IconActivity = Activity;
  readonly IconShieldCheck = ShieldCheck;
  readonly IconCreditCard = CreditCard;
  readonly IconArrowUpRight = ArrowUpRight;
  readonly IconQrCode = QrCode;
  readonly IconBanknote = Banknote;
  readonly IconBuilding = Building2;
  readonly IconClose = X;
  readonly IconCopy = Copy;
  readonly IconExternalLink = ExternalLink;
  readonly IconDollarSign = DollarSign;
  readonly IconPlus = PackagePlus;
  readonly IconInfo = Info;
  readonly IconCalendar = Calendar;
  readonly IconWrench = Wrench;
  readonly IconSparkles = Sparkles;

  constructor(
    private readonly billingService: BillingService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly permissionService: PermissionService,
    @Optional() private readonly appointmentService?: AppointmentService,
    @Optional() private readonly vehicleManagementService?: VehicleManagementService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.route.queryParamMap.subscribe((params) => {
      this.requestedWorkOrderNo = params.get('workOrderNo') ?? '';
      void this.loadWorkspace();
    });
  }

  get visibleWorkOrders(): IReadyToInvoiceWorkOrder[] {
    let list = [...this.readyWorkOrders];

    if (this.activeTab === 'READY') {
      list = list.filter((item) => item.canCreateInvoice && item.status !== 'COMPLETED');
    } else if (this.activeTab === 'UNPAID') {
      list = list.filter((item) => {
        const inv = this.invoices.find((i) => i.workOrderNo === item.workOrderNo);
        return inv && [
          EInvoiceStatus.ISSUED,
          EInvoiceStatus.PARTIALLY_PAID,
          EInvoiceStatus.PARTIALLY_REFUNDED,
          EInvoiceStatus.REFUNDED,
        ].includes(inv.status);
      });
    } else if (this.activeTab === 'COMPLETED') {
      list = list.filter((item) => item.status === 'COMPLETED');
    }

    const keyword = this.keyword.trim().toLowerCase();
    if (!keyword) return list;

    return list.filter((workOrder) =>
      [
        workOrder.workOrderNo,
        workOrder.vehicle?.licensePlate,
        workOrder.vehicle?.province,
        workOrder.vehicle?.firstname,
        workOrder.vehicle?.lastname,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }

  get readyToInvoiceCount(): number {
    return this.readyWorkOrders.filter((item) => item.status === 'READY_DELIVERY' && item.canCreateInvoice).length;
  }

  get issuedCount(): number {
    return this.invoices.filter(
      (item) => [
        EInvoiceStatus.ISSUED,
        EInvoiceStatus.PARTIALLY_PAID,
        EInvoiceStatus.PARTIALLY_REFUNDED,
        EInvoiceStatus.REFUNDED,
      ].includes(item.status),
    ).length;
  }

  get paidCount(): number {
    return this.invoices.filter((item) => item.status === EInvoiceStatus.PAID).length;
  }

  get outstandingAmount(): number {
    return Math.max(
      0,
      (this.selectedInvoice?.grandTotal ?? 0) -
        (this.selectedInvoice?.paidAmount ?? 0) +
        (this.selectedInvoice?.refundedAmount ?? 0),
    );
  }

  setActiveTab(tab: TQueueFilterTab): void {
    this.activeTab = tab;
  }

  async loadWorkspace(): Promise<void> {
    this.isLoading = true;
    try {
      const [invoiceResponse, workOrderResponse] = await Promise.all([
        this.billingService.getInvoices({ page: 1, limit: 100 }),
        this.billingService.getReadyWorkOrders(),
      ]);
      if (invoiceResponse.resultCode !== RESPONSE.SUCCESS) {
        this.showFeedback(this.errorMessage(invoiceResponse), true);
        return;
      }
      if (workOrderResponse.resultCode !== RESPONSE.SUCCESS) {
        this.showFeedback(this.errorMessage(workOrderResponse), true);
        return;
      }

      this.invoices = invoiceResponse.resultData.data;
      this.readyWorkOrders = workOrderResponse.resultData;
      this.restoreSelection();
      await this.loadSelectedPrepayments();
    } catch {
      this.showFeedback('ไม่สามารถโหลดข้อมูล Billing ได้ กรุณาลองใหม่อีกครั้ง', true);
    } finally {
      this.isLoading = false;
    }
  }

  selectWorkOrder(workOrder: IReadyToInvoiceWorkOrder): void {
    this.selectedWorkOrder = workOrder;
    this.selectedInvoice = this.invoices.find((invoice) => invoice.workOrderNo === workOrder.workOrderNo) ?? null;
    this.syncQuery(workOrder.workOrderNo);
    void this.loadSelectedPrepayments();
  }

  selectInvoice(invoice: IInvoice): void {
    this.selectedInvoice = invoice;
    this.selectedWorkOrder = this.readyWorkOrders.find((item) => item.workOrderNo === invoice.workOrderNo) ?? null;
    this.syncQuery(invoice.workOrderNo);
    void this.loadSelectedPrepayments();
  }

  get totalPrepaymentDispositionDue(): number {
    return this.prepayments.reduce(
      (total, payment) => total + this.prepaymentDispositionRemaining(payment),
      0,
    );
  }

  prepaymentDispositionRemaining(payment: IWorkOrderPayment): number {
    return Math.max(
      0,
      Number(payment.amount ?? 0) -
        Number(payment.allocatedAmount ?? 0) -
        Number(payment.refundedAmount ?? 0) -
        Number(payment.creditedAmount ?? 0),
    );
  }

  openPrepaymentRefundModal(payment: IWorkOrderPayment): void {
    const refundableAmount = this.prepaymentDispositionRemaining(payment);
    if (!this.selectedInvoice || refundableAmount <= 0 || this.isRefunding) return;
    this.selectedRefundPayment = payment;
    this.refundForm = {
      amount: Math.round(refundableAmount * 100) / 100,
      method: payment.method,
      reason: `คืนเงินรับล่วงหน้าส่วนเกินจาก Invoice ${this.selectedInvoice.invoiceNo}`,
    };
    this.isRefundModalOpen = true;
  }

  closePrepaymentRefundModal(): void {
    if (!this.isRefunding) this.isRefundModalOpen = false;
  }

  async refundPrepayment(): Promise<void> {
    const invoice = this.selectedInvoice;
    const payment = this.selectedRefundPayment;
    const amount = Number(this.refundForm.amount);
    if (!invoice || !payment || this.isRefunding) return;
    const refundableAmount = this.prepaymentDispositionRemaining(payment);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > refundableAmount + 0.005 ||
      !this.refundForm.reason.trim()
    ) {
      this.showFeedback(
        `จำนวนเงินคืนต้องมากกว่า 0 และไม่เกิน ${this.currency(refundableAmount)} บาท พร้อมระบุเหตุผล`,
        true,
      );
      return;
    }

    this.isRefunding = true;
    try {
      const response = await this.billingService.refundWorkOrderPrepayment(
        invoice.workOrderNo,
        payment.paymentNo,
        {
          idempotencyKey: getIdempotencyKey(`refund:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`),
          amount,
          method: this.refundForm.method,
          reason: this.refundForm.reason.trim(),
        },
      );
      if (response.resultCode !== RESPONSE.SUCCESS) {
        if (response.resultCode === RESPONSE.CONFLICT) {
          clearIdempotencyKey(`refund:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`);
          this.isRefundModalOpen = false;
          await this.loadWorkspace();
          this.showFeedback(
            'ยอดเงินรับล่วงหน้าเปลี่ยนแปลงระหว่างทำรายการ ระบบโหลดข้อมูลล่าสุดแล้ว กรุณาตรวจยอดและบันทึกคืนเงินอีกครั้ง',
            true,
          );
          return;
        }
        this.showFeedback(this.errorMessage(response), true);
        return;
      }
      clearIdempotencyKey(`refund:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`);
      this.isRefundModalOpen = false;
      this.showFeedback(
        `บันทึกคืนเงิน ${response.resultData.paymentNo} จำนวน ฿${this.currency(amount)} แล้ว`,
        false,
      );
      await this.loadWorkspace();
    } catch {
      this.showFeedback('บันทึกคืนเงินไม่สำเร็จ กรุณาตรวจสอบรายการแล้วลองอีกครั้ง', true);
    } finally {
      this.isRefunding = false;
    }
  }

  openCustomerCreditModal(payment: IWorkOrderPayment): void {
    const availableAmount = this.prepaymentDispositionRemaining(payment);
    if (!this.selectedInvoice || availableAmount <= 0 || this.isCrediting) return;
    this.selectedCreditPayment = payment;
    this.creditForm = { amount: Math.round(availableAmount * 100) / 100 };
    this.isCreditModalOpen = true;
  }

  closeCustomerCreditModal(): void {
    if (!this.isCrediting) this.isCreditModalOpen = false;
  }

  async carryPrepaymentToCustomerCredit(): Promise<void> {
    const invoice = this.selectedInvoice;
    const payment = this.selectedCreditPayment;
    const amount = Number(this.creditForm.amount);
    if (!invoice || !payment || this.isCrediting) return;
    const availableAmount = this.prepaymentDispositionRemaining(payment);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > availableAmount + 0.005
    ) {
      this.showFeedback(
        `เครดิตที่เก็บได้ต้องมากกว่า 0 และไม่เกิน ${this.currency(availableAmount)} บาท`,
        true,
      );
      return;
    }

    this.isCrediting = true;
    try {
      const response = await this.billingService.carryPrepaymentToCustomerCredit(
        invoice.workOrderNo,
        payment.paymentNo,
        {
          idempotencyKey: getIdempotencyKey(`credit:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`),
          amount,
        },
      );
      if (response.resultCode !== RESPONSE.SUCCESS) {
        if (response.resultCode === RESPONSE.CONFLICT) {
          clearIdempotencyKey(`credit:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`);
          this.isCreditModalOpen = false;
          await this.loadWorkspace();
          this.showFeedback(
            'ยอดเงินรับล่วงหน้าเปลี่ยนแปลงระหว่างทำรายการ ระบบโหลดข้อมูลล่าสุดแล้ว กรุณาตรวจยอดและบันทึกเครดิตอีกครั้ง',
            true,
          );
          return;
        }
        this.showFeedback(this.errorMessage(response), true);
        return;
      }
      clearIdempotencyKey(`credit:prepayment:${invoice.workOrderNo}:${payment.paymentNo}`);
      this.isCreditModalOpen = false;
      const transfers = response.resultData.creditTransfers;
      const creditNo = transfers[transfers.length - 1]?.creditNo ?? '';
      this.showFeedback(
        `เก็บยอด ฿${this.currency(amount)} เป็นเครดิตลูกค้า ${creditNo} แล้ว`,
        false,
      );
      await this.loadWorkspace();
    } catch {
      this.showFeedback('เก็บเครดิตลูกค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', true);
    } finally {
      this.isCrediting = false;
    }
  }

  async createInvoice(): Promise<void> {
    if (!this.selectedWorkOrder || !this.selectedWorkOrder.canCreateInvoice || this.isCreatingInvoice) return;
    this.isCreatingInvoice = true;
    try {
      const response = await this.billingService.createInvoice(this.selectedWorkOrder._id);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.showFeedback(this.errorMessage(response), true);
        return;
      }
      this.selectedInvoice = response.resultData;
      this.showFeedback(
        response.resultData.status === EInvoiceStatus.PAID
          ? `สร้างใบแจ้งหนี้ ${response.resultData.invoiceNo} แล้ว เครดิตชำระครบ กรุณานัดส่งรถเพื่อปิดใบงาน`
          : `สร้างใบแจ้งหนี้ ${response.resultData.invoiceNo} แล้ว`,
        false,
      );
      await this.loadWorkspace();
    } catch {
      this.showFeedback('สร้างใบแจ้งหนี้ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', true);
    } finally {
      this.isCreatingInvoice = false;
    }
  }

  openPaymentModal(): void {
    if (!this.selectedInvoice || this.outstandingAmount <= 0 || this.isTerminalInvoice(this.selectedInvoice)) return;
    if (this.paymentAttempt?.invoiceId !== this.selectedInvoice._id) {
      this.paymentAttempt = {
        invoiceId: this.selectedInvoice._id,
        idempotencyKey: getIdempotencyKey(`payment:invoice:${this.selectedInvoice._id}`),
      };
    }
    this.paymentForm = { amount: this.outstandingAmount, method: EPaymentMethod.QR, reference: '', note: '' };
    this.isPaymentModalOpen = true;
  }

  closePaymentModal(): void {
    if (!this.isReceivingPayment) this.isPaymentModalOpen = false;
  }

  selectPaymentMethod(method: EPaymentMethod | string): void {
    this.paymentForm.method = method as EPaymentMethod;
  }

  setFullPaymentAmount(): void {
    this.paymentForm.amount = this.outstandingAmount;
  }

  setHalfPaymentAmount(): void {
    this.paymentForm.amount = Math.round((this.outstandingAmount / 2) * 100) / 100;
  }

  async receivePayment(): Promise<void> {
    const invoice = this.selectedInvoice;
    const amount = Number(this.paymentForm.amount);
    if (!invoice || this.isReceivingPayment) return;
    if (!Number.isFinite(amount) || amount <= 0 || amount > this.outstandingAmount + 0.005) {
      this.showFeedback(`จำนวนรับชำระต้องมากกว่า 0 และไม่เกิน ${this.currency(this.outstandingAmount)} บาท`, true);
      return;
    }

    this.isReceivingPayment = true;
    try {
      if (this.paymentAttempt?.invoiceId !== invoice._id) {
        this.paymentAttempt = {
          invoiceId: invoice._id,
          idempotencyKey: getIdempotencyKey(`payment:invoice:${invoice._id}`),
        };
      }
      const response = await this.billingService.receivePayment(invoice._id, {
        idempotencyKey: this.paymentAttempt.idempotencyKey,
        amount,
        method: this.paymentForm.method,
        reference: this.paymentForm.reference.trim() || undefined,
        note: this.paymentForm.note.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.showFeedback(this.errorMessage(response), true);
        return;
      }
      clearIdempotencyKey(`payment:invoice:${invoice._id}`);
      this.paymentAttempt = null;
      this.selectedInvoice = response.resultData;
      this.isPaymentModalOpen = false;
      const isFullyPaid = response.resultData.status === EInvoiceStatus.PAID;
      this.showFeedback(
        isFullyPaid
          ? 'รับชำระครบแล้ว กรุณานัดส่งรถเพื่อปิดใบงานและบันทึกประวัติซ่อม'
          : 'บันทึกรับชำระบางส่วนแล้ว',
        false,
      );
      await this.loadWorkspace();
    } catch {
      this.showFeedback('บันทึกรับชำระไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', true);
    } finally {
      this.isReceivingPayment = false;
    }
  }

  goToWorkOrder(): void {
    const workOrderNo = this.selectedInvoice?.workOrderNo ?? this.selectedWorkOrder?.workOrderNo;
    if (workOrderNo) void this.router.navigate(['/portal/repair/work-orders', workOrderNo]);
  }

  schedulePickupAppointment(workOrderNo: string): void {
    if (
      this.selectedInvoice?.status !== EInvoiceStatus.PAID ||
      this.selectedWorkOrder?.status !== 'READY_DELIVERY' ||
      this.selectedWorkOrder.pickupAppointmentId
    ) {
      return;
    }

    const invoice = this.selectedInvoice;
    const workOrder = this.selectedWorkOrder;
    const billingName = invoice.billingParty?.name?.trim() ?? '';
    const fallbackName = [workOrder.vehicle?.firstname, workOrder.vehicle?.lastname]
      .filter(Boolean)
      .join(' ')
      .trim();
    const vehicleSnapshot = invoice.vehicleSnapshot;
    const vehicle = workOrder.vehicle;

    this.appointmentForm = {
      ...this.createPickupAppointmentForm(workOrderNo),
      customerName: billingName || fallbackName,
      phoneNumber: invoice.billingParty?.phone?.trim() ?? '',
      licensePlate: vehicleSnapshot?.licensePlate ?? vehicle?.licensePlate ?? '',
      province: this.normalizeProvinceCode(vehicleSnapshot?.province ?? vehicle?.province) ?? '',
      note: invoice.invoiceNo ? `นัดส่งรถจาก Invoice ${invoice.invoiceNo}` : '',
    };
    this.showAppointmentAdvancedFields = true;
    this.resetVehicleLookup();
    this.isAppointmentModalOpen = true;
  }

  closeAppointmentModal(force = false): void {
    if (this.isAppointmentSaving && !force) return;
    this.isAppointmentModalOpen = false;
    this.showAppointmentAdvancedFields = true;
    this.resetVehicleLookup();
  }

  toggleAppointmentAdvancedFields(): void {
    this.showAppointmentAdvancedFields = !this.showAppointmentAdvancedFields;
  }

  onAppointmentTypeChanged(): void {
    // Billing opens this modal exclusively for delivery appointments.
    this.appointmentForm.appointmentType = 'VEHICLE_PICKUP';
    this.appointmentForm.serviceType = 'ส่งมอบรถ';
  }

  async savePickupAppointment(): Promise<void> {
    if (!this.appointmentService) {
      this.showFeedback('ระบบนัดหมายยังไม่พร้อมใช้งาน กรุณารีเฟรชแล้วลองใหม่', true);
      return;
    }
    if (!this.isValidPickupAppointmentForm()) {
      this.showFeedback('กรอกชื่อลูกค้า เบอร์โทร ทะเบียนรถ วันนัด และระยะเวลาให้ครบ', true);
      return;
    }

    const appointmentAt = new Date(this.appointmentForm.appointmentAt);
    if (Number.isNaN(appointmentAt.getTime())) {
      this.showFeedback('วันและเวลานัดไม่ถูกต้อง', true);
      return;
    }

    this.isAppointmentSaving = true;
    try {
      const response = await this.appointmentService.createAppointment(
        this.toPickupAppointmentPayload(appointmentAt),
      );
      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.showFeedback(this.errorMessage(response), true);
        return;
      }

      this.closeAppointmentModal(true);
      this.showFeedback('บันทึกนัดส่งรถแล้ว เมื่อถึงเวลานัดให้กดส่งมอบรถเพื่อปิดใบงาน', false);
      await this.loadWorkspace();
    } catch {
      this.showFeedback('บันทึกนัดส่งรถไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', true);
    } finally {
      this.isAppointmentSaving = false;
    }
  }

  onLicensePlateChanged(value: unknown): void {
    const licensePlate = String(value ?? '');
    this.appointmentForm.licensePlate = licensePlate;
    this.appointmentForm.vehicleId = undefined;
    this.vehicleLookupState = 'idle';
    this.vehicleLookupMessage = '';
    this.vehicleSuggestions = [];
    this.vehicleSearchRequestId += 1;
    if (this.vehicleSearchTimer) clearTimeout(this.vehicleSearchTimer);
    if (licensePlate.trim().length < 2 || !this.vehicleManagementService) return;
    this.vehicleSearchTimer = setTimeout(() => void this.searchVehicleSuggestions(licensePlate), 250);
  }

  async lookupVehicle(): Promise<void> {
    const licensePlate = this.appointmentForm.licensePlate.trim();
    const province = this.normalizeProvinceCode(this.appointmentForm.province);
    if (!licensePlate || !province || !this.vehicleManagementService) {
      this.resetVehicleLookup(licensePlate ? 'เลือกจังหวัดเพื่อค้นข้อมูลรถ' : '');
      return;
    }

    this.vehicleLookupState = 'loading';
    this.vehicleLookupMessage = 'กำลังค้นข้อมูลรถในระบบ...';
    try {
      const response = await this.vehicleManagementService.getVehicleDetail(licensePlate, province);
      if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
        this.appointmentForm.vehicleId = undefined;
        this.vehicleLookupState = 'not-found';
        this.vehicleLookupMessage = 'ไม่พบทะเบียนในระบบ — กรุณาตรวจสอบทะเบียนกับใบงาน';
        return;
      }
      const vehicle = response.resultData;
      this.appointmentForm.vehicleId = vehicle._id;
      this.appointmentForm.province = this.normalizeProvinceCode(vehicle.province) ?? province;
      if (!this.appointmentForm.customerName.trim()) {
        this.appointmentForm.customerName = `${vehicle.firstname} ${vehicle.lastname}`.trim();
      }
      if (!this.appointmentForm.phoneNumber.trim()) this.appointmentForm.phoneNumber = vehicle.phoneNumber;
      this.vehicleLookupState = 'found';
      this.vehicleLookupMessage = `พบรถของ ${this.appointmentForm.customerName || 'ลูกค้าในระบบ'}`;
    } catch {
      this.appointmentForm.vehicleId = undefined;
      this.vehicleLookupState = 'error';
      this.vehicleLookupMessage = 'ค้นข้อมูลรถไม่สำเร็จ แต่ยังบันทึกนัดหมายได้';
    }
  }

  selectVehicleSuggestion(vehicle: ICustomerVehicle): void {
    if (this.vehicleSearchTimer) clearTimeout(this.vehicleSearchTimer);
    this.vehicleSearchRequestId += 1;
    this.appointmentForm.licensePlate = vehicle.licensePlate;
    this.appointmentForm.province = this.normalizeProvinceCode(vehicle.province) ?? vehicle.province;
    this.appointmentForm.vehicleId = vehicle._id;
    if (!this.appointmentForm.customerName.trim()) {
      this.appointmentForm.customerName = `${vehicle.firstname} ${vehicle.lastname}`.trim();
    }
    if (!this.appointmentForm.phoneNumber.trim()) this.appointmentForm.phoneNumber = vehicle.phoneNumber;
    this.vehicleSuggestions = [];
    this.vehicleLookupState = 'found';
    this.vehicleLookupMessage = `พบรถของ ${this.appointmentForm.customerName || 'ลูกค้าในระบบ'}`;
  }

  async printInvoice(): Promise<void> {
    const invoice = this.selectedInvoice;
    if (!invoice) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.showFeedback('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต pop-up แล้วลองอีกครั้ง', true);
      return;
    }

    try {
      const printableHtml = await this.billingService.getPrintableInvoice(invoice._id);
      printWindow.document.open();
      printWindow.document.write(printableHtml);
      printWindow.document.close();
      printWindow.focus();
    } catch {
      printWindow.close();
      this.showFeedback('ไม่สามารถเปิดเอกสาร Invoice สำหรับพิมพ์ได้', true);
    }
  }

  copyToClipboard(text: string): void {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    this.copiedText = text;
    setTimeout(() => {
      if (this.copiedText === text) this.copiedText = '';
    }, 2000);
  }

  invoiceStatusLabel(status: EInvoiceStatus): string {
    return {
      [EInvoiceStatus.ISSUED]: 'รอชำระเงิน',
      [EInvoiceStatus.PARTIALLY_PAID]: 'ชำระบางส่วน',
      [EInvoiceStatus.PAID]: 'ชำระครบแล้ว',
      [EInvoiceStatus.VOID]: 'ยกเลิกใบแจ้งหนี้',
      [EInvoiceStatus.PARTIALLY_REFUNDED]: 'คืนเงินบางส่วน',
      [EInvoiceStatus.REFUNDED]: 'คืนเงินแล้ว',
    }[status] ?? status;
  }

  invoiceStatusClass(status: EInvoiceStatus): string {
    return {
      [EInvoiceStatus.ISSUED]: 'bg-amber-50 text-amber-700 ring-amber-200 border-amber-200',
      [EInvoiceStatus.PARTIALLY_PAID]: 'bg-sky-50 text-sky-700 ring-sky-200 border-sky-200',
      [EInvoiceStatus.PAID]: 'bg-emerald-50 text-emerald-700 ring-emerald-200 border-emerald-200',
      [EInvoiceStatus.VOID]: 'bg-slate-100 text-slate-600 ring-slate-200 border-slate-200',
      [EInvoiceStatus.PARTIALLY_REFUNDED]: 'bg-violet-50 text-violet-700 ring-violet-200 border-violet-200',
      [EInvoiceStatus.REFUNDED]: 'bg-slate-100 text-slate-600 ring-slate-200 border-slate-200',
    }[status] ?? 'bg-slate-100 text-slate-600 ring-slate-200 border-slate-200';
  }

  paymentMethodLabel(method: EPaymentMethod): string {
    return { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', CARD: 'บัตรเครดิต/เดบิต', QR: 'PromptPay QR', OTHER: 'อื่น ๆ' }[method];
  }

  blockerLabel(blocker: string): string {
    return {
      INVOICE_ALREADY_EXISTS: 'ใบงานนี้มี Invoice แล้ว',
      NO_TASKS: 'ยังไม่มีรายการงานซ่อม',
      TASKS_NOT_FINISHED: 'งานซ่อมยังทำไม่เสร็จทั้งหมด',
      NO_QUOTATION: 'ยังไม่มีใบเสนอราคาที่อนุมัติ',
      QUOTATION_NOT_APPROVED: 'ใบเสนอราคายังไม่ได้รับอนุมัติ',
      QUOTATION_NOT_FOUND: 'ไม่พบใบเสนอราคาปัจจุบัน',
      PART_ISSUES_PENDING: 'ยังมีใบเบิกอะไหล่ที่รอจ่ายหรือยกเลิก',
      PART_ISSUES_DO_NOT_MATCH_QUOTATION: 'อะไหล่ที่จ่ายจริงไม่ตรงกับใบเสนอราคาที่อนุมัติ',
    }[blocker] ?? blocker;
  }

  workOrderQueueStatusLabel(workOrder: IReadyToInvoiceWorkOrder): string {
    if (workOrder.status === 'COMPLETED') return 'ปิดงานแล้ว';
    const invoice = this.invoiceForWorkOrder(workOrder.workOrderNo);
    if (invoice) return this.invoiceStatusLabel(invoice.status);
    return workOrder.canCreateInvoice ? 'พร้อมออกบิล' : 'ติดเงื่อนไข';
  }

  workOrderQueueStatusClass(workOrder: IReadyToInvoiceWorkOrder): string {
    if (workOrder.status === 'COMPLETED') {
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    }
    const invoice = this.invoiceForWorkOrder(workOrder.workOrderNo);
    if (invoice) return this.invoiceStatusClass(invoice.status);
    return workOrder.canCreateInvoice
      ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
      : 'border-amber-200 bg-amber-50 text-amber-800';
  }

  workOrderQueueBlockers(workOrder: IReadyToInvoiceWorkOrder): string[] {
    if (workOrder.status === 'COMPLETED') return [];
    const hasInvoice = Boolean(this.invoiceForWorkOrder(workOrder.workOrderNo));
    return workOrder.blockers
      .filter((blocker) => !(hasInvoice && blocker === 'INVOICE_ALREADY_EXISTS'))
      .map((blocker) => this.blockerLabel(blocker));
  }

  currency(value: number): string {
    return new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);
  }

  private invoiceForWorkOrder(workOrderNo: string): IInvoice | null {
    return this.invoices.find((invoice) => invoice.workOrderNo === workOrderNo) ?? null;
  }

  private restoreSelection(): void {
    const workOrderNo = this.requestedWorkOrderNo || this.selectedInvoice?.workOrderNo || this.selectedWorkOrder?.workOrderNo;
    if (!workOrderNo) return;
    this.selectedWorkOrder = this.readyWorkOrders.find((item) => item.workOrderNo === workOrderNo) ?? null;
    this.selectedInvoice = this.invoices.find((item) => item.workOrderNo === workOrderNo) ?? null;
  }

  private async loadSelectedPrepayments(): Promise<void> {
    const workOrderNo =
      this.selectedInvoice?.workOrderNo ?? this.selectedWorkOrder?.workOrderNo;
    if (!workOrderNo) {
      this.prepayments = [];
      return;
    }
    try {
      const response = await this.billingService.getWorkOrderPayments(workOrderNo);
      this.prepayments =
        response.resultCode === RESPONSE.SUCCESS ? response.resultData : [];
    } catch {
      this.prepayments = [];
    }
  }

  private syncQuery(workOrderNo: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { workOrderNo }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private isTerminalInvoice(invoice: IInvoice): boolean {
    return invoice.status === EInvoiceStatus.VOID;
  }

  private errorMessage(response: { developerMessage?: string }): string {
    return response.developerMessage || 'ระบบไม่สามารถทำรายการได้';
  }

  private showFeedback(message: string, isError: boolean): void {
    this.feedback = message;
    this.feedbackIsError = isError;
  }

  private createPickupAppointmentForm(workOrderNo: string): IAppointmentFormModel {
    const nextSlot = new Date();
    nextSlot.setMinutes(Math.ceil(nextSlot.getMinutes() / 30) * 30, 0, 0);
    if (nextSlot.getHours() < 8) nextSlot.setHours(9, 0, 0, 0);
    return {
      appointmentType: 'VEHICLE_PICKUP',
      customerName: '',
      phoneNumber: '',
      licensePlate: '',
      province: '',
      serviceType: 'ส่งมอบรถ',
      appointmentAt: this.toDateTimeLocalValue(nextSlot),
      durationMinutes: 30,
      status: 'BOOKED',
      notificationStatus: 'NOT_NOTIFIED',
      workOrderNo,
      note: '',
    };
  }

  private isValidPickupAppointmentForm(): boolean {
    return Boolean(
      this.appointmentForm.appointmentType === 'VEHICLE_PICKUP' &&
      this.appointmentForm.customerName.trim() &&
      this.appointmentForm.phoneNumber.trim() &&
      this.appointmentForm.licensePlate.trim() &&
      this.appointmentForm.workOrderNo.trim() &&
      this.appointmentForm.serviceType.trim() &&
      this.appointmentForm.appointmentAt &&
      Number(this.appointmentForm.durationMinutes) >= 15,
    );
  }

  private toPickupAppointmentPayload(appointmentAt: Date): ICreateAppointmentRequest {
    return {
      customerName: this.appointmentForm.customerName.trim(),
      phoneNumber: this.appointmentForm.phoneNumber.trim(),
      licensePlate: this.optionalText(this.appointmentForm.licensePlate),
      vehicleId: this.optionalText(this.appointmentForm.vehicleId),
      province: this.normalizeProvinceCode(this.appointmentForm.province),
      workOrderNo: this.optionalText(this.appointmentForm.workOrderNo),
      serviceType: 'ส่งมอบรถ',
      appointmentType: 'VEHICLE_PICKUP',
      appointmentAt: appointmentAt.toISOString(),
      durationMinutes: Number(this.appointmentForm.durationMinutes),
      notificationStatus: this.appointmentForm.notificationStatus,
      note: this.optionalText(this.appointmentForm.note),
    };
  }

  private async searchVehicleSuggestions(value: string): Promise<void> {
    if (!this.vehicleManagementService || value.trim().length < 2) return;
    const requestId = ++this.vehicleSearchRequestId;
    this.isVehicleSearchLoading = true;
    try {
      const response = await this.vehicleManagementService.getListVehicle({
        page: 1,
        limit: 8,
        licensePlate: value.trim(),
        province: this.normalizeProvinceCode(this.appointmentForm.province),
      });
      if (requestId !== this.vehicleSearchRequestId) return;
      this.vehicleSuggestions = response.resultCode === RESPONSE.SUCCESS
        ? (response.resultData?.data ?? response.resultData?.vehicles ?? [])
        : [];
    } catch {
      if (requestId === this.vehicleSearchRequestId) this.vehicleSuggestions = [];
    } finally {
      if (requestId === this.vehicleSearchRequestId) this.isVehicleSearchLoading = false;
    }
  }

  private resetVehicleLookup(message = ''): void {
    if (this.vehicleSearchTimer) {
      clearTimeout(this.vehicleSearchTimer);
      this.vehicleSearchTimer = null;
    }
    this.vehicleSearchRequestId += 1;
    this.vehicleLookupState = 'idle';
    this.vehicleLookupMessage = message;
    this.vehicleSuggestions = [];
    this.isVehicleSearchLoading = false;
  }

  private normalizeProvinceCode(value: string | undefined): string | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    return this.provinces.find((province) =>
      province.code.toLowerCase() === normalized || province.nameTH.toLowerCase() === normalized,
    )?.code;
  }

  private toDateTimeLocalValue(value: Date | string): string {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  private optionalText(value: string | undefined): string | undefined {
    return value?.trim() || undefined;
  }
}
