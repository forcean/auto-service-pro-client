import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Optional, Output, SimpleChanges, ViewChild } from '@angular/core';
import { Router } from '@angular/router';

import { PROVINCES } from '../../../shared/constant/province.constant';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import type { ICreateAppointmentRequest } from '../../../shared/interface/appointment.interface';
import { IProducts } from '../../../shared/interface/product-list.interface';
import {
  ETaskBlockedReason,
  ETaskPriority,
  ETaskQcResult,
  ETaskStatus,
  ETaskType,
  IPartIssue,
  IAdditionalProblem,
  IQuotationPartAvailability,
  IUpdateTaskRequest,
  ITaskQcReview,
  IWorkOrderTask,
} from '../../../shared/interface/repair-flow.interface';
import { UserList } from '../../../shared/interface/table-user-management.interface';
import { IWorkOrder } from '../../../shared/interface/work-order.interface';
import { EQuotationStatus, IQuotationListItem } from '../../../shared/interface/quotation.interface';
import {
  ICreateWorkOrderPaymentRequest,
  EPaymentMethod,
  EWorkOrderPaymentType,
  IWorkOrderPayment,
} from '../../../shared/interface/billing.interface';
import { BillingService } from '../../../shared/services/billing.service';
import { PartIssueService } from '../../../shared/services/part-issue.service';
import { QuotationService } from '../../../shared/services/quotation.service';
import { ProductService } from '../../../shared/services/product.service';
import { TaskService } from '../../../shared/services/task.service';
import { ToastService } from '../../../shared/services/toast.service';
import { UserManagementService } from '../../../shared/services/user-management.service';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import { AppointmentService } from '../../../shared/services/appointment.service';
import type { IAppointmentFormModel } from '../../../shared/components/appointment-modal/appointment-modal.component';
import { normalizeLicensePlate } from '../../../shared/utils/license-plate.util';
import { clearIdempotencyKey, getIdempotencyKey } from '../../../shared/utils/idempotency.util';

interface IWorkflowStep {
  label: string;
  shortLabel: string;
}

interface ITaskBoardColumn {
  label: string;
  hint: string;
  status: ETaskStatus;
  accentClass: string;
}

type PartRequestMode = 'QUOTED' | 'COMPLIMENTARY' | 'CHARGED';

@Component({
  selector: 'app-work-order-flow',
  standalone: false,
  templateUrl: './work-order-flow.component.html',
  styleUrl: './work-order-flow.component.scss',
})
export class WorkOrderFlowComponent implements OnChanges {
  @Input({ required: true }) workOrder!: IWorkOrder;
  @Input() canManageTeamAssignment = false;
  @Input() canApproveRepair = false;
  @Output() flowChanged = new EventEmitter<void>();
  @ViewChild('taskBoardScroller') private taskBoardScroller?: ElementRef<HTMLElement>;

  readonly statuses = EWorkOrderStatus;
  readonly taskStatuses = ETaskStatus;
  readonly qcResults = ETaskQcResult;
  readonly taskTypes = ETaskType;
  readonly blockerOptions = Object.values(ETaskBlockedReason);
  private readonly blockerLabels: Record<ETaskBlockedReason, string> = {
    [ETaskBlockedReason.WAITING_PARTS]: 'รออะไหล่',
    [ETaskBlockedReason.WAITING_APPROVAL]: 'รออนุมัติ',
    [ETaskBlockedReason.WAITING_CUSTOMER]: 'รอลูกค้า',
    [ETaskBlockedReason.OTHER]: 'อื่น ๆ',
  };
  readonly priorities = Object.values(ETaskPriority);
  readonly workflowSteps: IWorkflowStep[] = [
    { label: 'รับรถและตรวจเช็ค', shortLabel: 'ตรวจเช็ค' },
    { label: 'เสนอราคา', shortLabel: 'เสนอราคา' },
    { label: 'มอบหมายทีม', shortLabel: 'มอบหมาย' },
    { label: 'ดำเนินการซ่อม', shortLabel: 'ซ่อม' },
    { label: 'ตรวจสอบคุณภาพ', shortLabel: 'QC' },
    { label: 'QC ผ่าน', shortLabel: 'ผ่าน' },
    { label: 'พร้อมส่งมอบ', shortLabel: 'ส่งมอบ' },
    { label: 'ปิดงาน', shortLabel: 'ปิดงาน' },
  ];
  readonly taskBoardColumns: ITaskBoardColumn[] = [
    {
      label: 'รอมอบหมาย',
      hint: 'Waiting',
      status: ETaskStatus.WAITING,
      accentClass: 'border-slate-200 bg-slate-50',
    },
    {
      label: 'พร้อมเริ่มงาน',
      hint: 'Assigned',
      status: ETaskStatus.ASSIGNED,
      accentClass: 'border-indigo-200 bg-indigo-50/60',
    },
    {
      label: 'กำลังดำเนินการ',
      hint: 'In progress',
      status: ETaskStatus.IN_PROGRESS,
      accentClass: 'border-amber-200 bg-amber-50/60',
    },
    {
      label: 'ติดปัญหา',
      hint: 'Paused',
      status: ETaskStatus.PAUSED,
      accentClass: 'border-rose-200 bg-rose-50/60',
    },
    {
      label: 'รอ QC',
      hint: 'Quality check',
      status: ETaskStatus.QUALITY_CHECK,
      accentClass: 'border-violet-200 bg-violet-50/60',
    },
    {
      label: 'เสร็จแล้ว',
      hint: 'Finished',
      status: ETaskStatus.FINISHED,
      accentClass: 'border-emerald-200 bg-emerald-50/60',
    },
  ];

  tasks: IWorkOrderTask[] = [];
  mechanics: UserList[] = [];
  productResults: IProducts[] = [];
  quotationParts: IQuotationPartAvailability[] = [];
  selectedPartTask: IWorkOrderTask | null = null;
  selectedProduct: IProducts | null = null;
  selectedProducts: IProducts[] = [];
  productQuantities: Record<string, number> = {};
  selectedQuotationParts: IQuotationPartAvailability[] = [];
  partQuantities: Record<string, number> = {};
  loadedIssue: IPartIssue | null = null;
  isLoadingTasks = false;
  currentQuotation: IQuotationListItem | null = null;
  isLoadingMechanics = false;
  isSearchingProducts = false;
  isLoadingQuotationParts = false;
  isSubmitting = false;
  productSearch = '';
  partRequestMode: PartRequestMode = 'QUOTED';
  qcFailureReasons: Record<string, string> = {};
  partIssueCancelRemark = '';
  additionalProblemText: Record<string, string> = {};
  additionalProblemRejectionReasons: Record<string, string> = {};
  editingTaskNo: string | null = null;
  draggedTask: IWorkOrderTask | null = null;
  showBoardGuide = false;
  isCreateTaskModalOpen = false;
  isPrepaymentModalOpen = false;
  private prepaymentAttempt: { workOrderNo: string; idempotencyKey: string } | null = null;
  isWarrantyPickupModalOpen = false;
  isSavingWarrantyPickup = false;
  isLoadingPrepayments = false;
  prepayments: IWorkOrderPayment[] = [];
  appointmentForm!: IAppointmentFormModel;
  readonly provinces = PROVINCES;

  openCreateTaskModal(): void {
    if (!this.canManageTeamAssignment || this.isAdditionalProblemHold) return;
    this.isCreateTaskModalOpen = true;
  }

  closeCreateTaskModal(): void {
    this.isCreateTaskModalOpen = false;
  }

  toggleBoardGuide(event: MouseEvent): void {
    event.stopPropagation();
    this.showBoardGuide = !this.showBoardGuide;
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.showBoardGuide) {
      this.showBoardGuide = false;
    }
  }

  taskForm = {
    title: '',
    description: '',
    priority: ETaskPriority.NORMAL,
    taskType: ETaskType.EXECUTION,
    parentTaskNo: '',
    isRequired: true,
    estimateMinute: 0,
    actualMinute: 0,
    plannedStartDate: '',
    plannedFinishDate: '',
    remark: '',
    mechanicIds: [] as string[],
  };
  partForm = { requestedQty: 1, isAdditionalCharge: false, remark: '' };

  get estimateHoursPart(): number {
    return Math.floor(Number(this.taskForm.estimateMinute || 0) / 60);
  }

  get estimateRemainderPart(): number {
    return Number(this.taskForm.estimateMinute || 0) % 60;
  }

  get actualHoursPart(): number {
    return Math.floor(Number(this.taskForm.actualMinute || 0) / 60);
  }

  get actualRemainderPart(): number {
    return Number(this.taskForm.actualMinute || 0) % 60;
  }

  setTaskDuration(
    field: 'estimateMinute' | 'actualMinute',
    hours: unknown,
    minutes: unknown,
  ): void {
    const hoursValue = this.safeNonNegativeInteger(hours);
    const minutesValue = Math.min(59, this.safeNonNegativeInteger(minutes));
    this.taskForm[field] = hoursValue * 60 + minutesValue;
  }

  formatDuration(minutes: number | undefined): string {
    const value = Math.max(0, Number(minutes) || 0);
    const hours = Math.floor(value / 60);
    const remainder = value % 60;
    if (!hours) return `${remainder} นาที`;
    if (!remainder) return `${hours} ชั่วโมง`;
    return `${hours} ชั่วโมง ${remainder} นาที`;
  }

  blockedReasonLabel(reason: ETaskBlockedReason): string {
    return this.blockerLabels[reason];
  }

  additionalProblemStatusLabel(status: IAdditionalProblem['status']): string {
    return {
      PENDING: 'รอผู้จัดการพิจารณา',
      APPROVED: 'อนุมัติรายการเพิ่มแล้ว',
      REJECTED: 'ปิดเรื่องและทำงานเดิมต่อ',
    }[status];
  }

  private safeNonNegativeInteger(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  }

  constructor(
    private readonly workOrderService: WorkOrderService,
    private readonly taskService: TaskService,
    private readonly partIssueService: PartIssueService,
    private readonly productService: ProductService,
    private readonly userManagementService: UserManagementService,
    private readonly billingService: BillingService,
    private readonly toastService: ToastService,
    private readonly router: Router,
    private readonly quotationService: QuotationService,
    @Optional() private readonly appointmentService?: AppointmentService,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['workOrder']?.currentValue?.workOrderNo) {
      void this.refreshWorkspace();
    }
  }

  get currentStageIndex(): number {
    switch (this.workOrder.status) {
      case EWorkOrderStatus.OPEN:
      case EWorkOrderStatus.INSPECTING:
        return 0;
      case EWorkOrderStatus.WAITING_QUOTATION:
      case EWorkOrderStatus.WAITING_APPROVAL:
        return 1;
      case EWorkOrderStatus.WAITING_ASSIGNMENT:
        return 2;
      case EWorkOrderStatus.IN_PROGRESS:
      case EWorkOrderStatus.WAITING_ADDITIONAL_APPROVAL:
      case EWorkOrderStatus.HOLD:
      case EWorkOrderStatus.REWORK:
        return 3;
      case EWorkOrderStatus.WAITING_QC:
        return 4;
      case EWorkOrderStatus.QC_APPROVED:
        return 5;
      case EWorkOrderStatus.READY_DELIVERY:
        return 6;
      case EWorkOrderStatus.COMPLETED:
        return 7;
      default:
        return 0;
    }
  }

  get selectedMechanics(): UserList[] {
    return this.mechanics.filter((mechanic) => this.taskForm.mechanicIds.includes(mechanic.id));
  }

  get taskSummary(): string {
    const executable = this.requiredExecutionTasks;
    const finished = executable.filter((task) => task.status === ETaskStatus.FINISHED).length;
    return `${finished}/${executable.length} งานซ่อมเสร็จแล้ว`;
  }

  get taskGroups(): IWorkOrderTask[] {
    return this.tasks.filter((task) => this.isGroupTask(task));
  }

  get requiredExecutionTasks(): IWorkOrderTask[] {
    return this.tasks.filter((task) => this.isExecutionTask(task) && task.isRequired !== false);
  }

  get hasTasksAwaitingQcDecision(): boolean {
    return this.tasks.some(
      (task) => this.isExecutionTask(task) && task.status === ETaskStatus.QUALITY_CHECK,
    );
  }

  get hasPendingAdditionalProblems(): boolean {
    return this.tasks.some((task) =>
      task.additionalProblems?.some((problem) => problem.status === 'PENDING'),
    );
  }

  get isAdditionalProblemHold(): boolean {
    return this.workOrder.status === EWorkOrderStatus.WAITING_ADDITIONAL_APPROVAL ||
      this.workOrder.status === EWorkOrderStatus.HOLD;
  }

  hasPendingAdditionalProblem(task: IWorkOrderTask): boolean {
    return task.additionalProblems?.some((problem) => problem.status === 'PENDING') ?? false;
  }

  isTaskMutationBlocked(task: IWorkOrderTask): boolean {
    return this.isAdditionalProblemHold || this.hasPendingAdditionalProblem(task);
  }

  get canReviewAdditionalProblems(): boolean {
    return this.canApproveRepair && this.hasPendingAdditionalProblems && (
      this.isAdditionalProblemHold ||
      this.workOrder.status === EWorkOrderStatus.IN_PROGRESS ||
      this.workOrder.status === EWorkOrderStatus.REWORK
    );
  }

  get canFinalizeQualityCheck(): boolean {
    if (!this.canApproveRepair) return false;
    if (this.hasPendingAdditionalProblems) return false;
    const requiredTasks = this.requiredExecutionTasks.filter(
      (task) => task.status !== ETaskStatus.CANCELLED,
    );
    const hasUnreviewedTasks = this.tasks.some(
      (task) => this.isExecutionTask(task) && task.status === ETaskStatus.QUALITY_CHECK,
    );
    return requiredTasks.length > 0 &&
      requiredTasks.every((task) => task.status === ETaskStatus.FINISHED) &&
      !hasUnreviewedTasks;
  }

  get calculatedProgress(): number {
    const active = this.requiredExecutionTasks.filter((task) => task.status !== ETaskStatus.CANCELLED);
    return this.aggregateProgress(active);
  }

  get canRecordPrepayment(): boolean {
    return this.canManageTeamAssignment && !this.workOrder.billingExempt && [
      EWorkOrderStatus.WAITING_ASSIGNMENT,
      EWorkOrderStatus.IN_PROGRESS,
      EWorkOrderStatus.WAITING_QC,
      EWorkOrderStatus.REWORK,
      EWorkOrderStatus.QC_APPROVED,
    ].includes(this.workOrder.status);
  }

  get canScheduleWarrantyPickup(): boolean {
    return this.canManageTeamAssignment &&
      this.workOrder?.billingExempt === true &&
      this.workOrder.status === EWorkOrderStatus.READY_DELIVERY &&
      !this.workOrder.pickupAppointmentId;
  }

  openWarrantyPickupModal(): void {
    if (!this.canScheduleWarrantyPickup) return;

    const vehicle = this.workOrder.vehicle;
    const customerName = vehicle?.billingName?.trim() ||
      this.workOrder.customer?.name?.trim() ||
      [vehicle?.firstname, vehicle?.lastname].filter(Boolean).join(' ').trim();

    this.appointmentForm = {
      appointmentType: 'VEHICLE_PICKUP',
      customerName,
      phoneNumber: vehicle?.phoneNumber?.trim() || this.workOrder.customer?.phone?.trim() || '',
      licensePlate: vehicle?.licensePlate?.trim() || '',
      province: this.normalizeProvinceCode(vehicle?.province) ?? '',
      serviceType: 'ส่งมอบรถ (งานรับประกัน)',
      appointmentAt: this.toDateTimeLocalValue(this.nextAppointmentSlot()),
      durationMinutes: 30,
      status: 'BOOKED',
      notificationStatus: 'NOT_NOTIFIED',
      workOrderNo: this.workOrder.workOrderNo,
      note: `นัดส่งมอบรถจากงานรับประกัน ${this.workOrder.workOrderNo}`,
      vehicleId: vehicle?._id ?? this.workOrder.vehicleId,
    };
    this.isWarrantyPickupModalOpen = true;
  }

  closeWarrantyPickupModal(): void {
    if (!this.isSavingWarrantyPickup) this.isWarrantyPickupModalOpen = false;
  }

  async saveWarrantyPickupAppointment(): Promise<void> {
    if (!this.appointmentService) {
      this.toastService.error('ระบบนัดหมายยังไม่พร้อมใช้งาน กรุณารีเฟรชแล้วลองใหม่');
      return;
    }
    if (this.appointmentForm.workOrderNo.trim() !== this.workOrder.workOrderNo) {
      this.toastService.error('เลขที่ใบงานนัดรับรถต้องตรงกับใบงานรับประกันนี้');
      return;
    }
    if (
      normalizeLicensePlate(this.appointmentForm.licensePlate) !==
      normalizeLicensePlate(this.workOrder.vehicle?.licensePlate)
    ) {
      this.toastService.error('ทะเบียนรถนัดรับต้องตรงกับทะเบียนในใบงานรับประกัน');
      return;
    }
    const originalProvince = this.normalizeProvinceCode(this.workOrder.vehicle?.province);
    if (
      originalProvince &&
      this.normalizeProvinceCode(this.appointmentForm.province) !== originalProvince
    ) {
      this.toastService.error('จังหวัดรถนัดรับต้องตรงกับข้อมูลในใบงานรับประกัน');
      return;
    }
    if (!this.isValidWarrantyPickupForm()) {
      this.toastService.error('กรอกชื่อลูกค้า เบอร์โทร ทะเบียนรถ วันนัด และระยะเวลาให้ครบ');
      return;
    }

    const appointmentAt = new Date(this.appointmentForm.appointmentAt);
    if (Number.isNaN(appointmentAt.getTime())) {
      this.toastService.error('วันและเวลานัดไม่ถูกต้อง');
      return;
    }

    this.isSavingWarrantyPickup = true;
    try {
      const response = await this.appointmentService.createAppointment(
        this.toWarrantyPickupPayload(appointmentAt),
      );
      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.toastService.error(response.developerMessage || 'บันทึกนัดรับรถไม่สำเร็จ');
        return;
      }

      this.isWarrantyPickupModalOpen = false;
      this.workOrder.pickupAppointmentId = response.resultData.id;
      this.toastService.success('บันทึกนัดรับรถแล้ว เมื่อถึงวันนัดให้ยืนยันส่งมอบที่หน้าแรกเพื่อปิดใบงานและเคลม');
    } catch {
      this.toastService.error('บันทึกนัดรับรถไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSavingWarrantyPickup = false;
    }
  }

  private isValidWarrantyPickupForm(): boolean {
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

  private toWarrantyPickupPayload(appointmentAt: Date): ICreateAppointmentRequest {
    return {
      customerName: this.appointmentForm.customerName.trim(),
      phoneNumber: this.appointmentForm.phoneNumber.trim(),
      licensePlate: this.appointmentForm.licensePlate.trim(),
      vehicleId: this.workOrder.vehicle?._id ?? this.workOrder.vehicleId,
      province: this.normalizeProvinceCode(this.appointmentForm.province),
      workOrderNo: this.appointmentForm.workOrderNo.trim(),
      serviceType: this.appointmentForm.serviceType.trim(),
      appointmentType: 'VEHICLE_PICKUP',
      appointmentAt: appointmentAt.toISOString(),
      durationMinutes: Number(this.appointmentForm.durationMinutes),
      notificationStatus: this.appointmentForm.notificationStatus,
      note: this.appointmentForm.note.trim() || undefined,
    };
  }

  private nextAppointmentSlot(): Date {
    const nextSlot = new Date();
    nextSlot.setMinutes(Math.ceil(nextSlot.getMinutes() / 30) * 30, 0, 0);
    if (nextSlot.getHours() < 8) nextSlot.setHours(9, 0, 0, 0);
    return nextSlot;
  }

  private toDateTimeLocalValue(value: Date): string {
    return new Date(value.getTime() - value.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }

  private normalizeProvinceCode(value: string | undefined): string | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    return this.provinces.find((province) =>
      province.code.toLowerCase() === normalized || province.nameTH.toLowerCase() === normalized,
    )?.code;
  }

  get totalPrepayment(): number {
    return this.prepayments.reduce((total, payment) => total + payment.amount, 0);
  }

  get availablePrepayment(): number {
    return this.prepayments.reduce(
      (total, payment) => total + Math.max(
        0,
        payment.amount - payment.allocatedAmount -
          (payment.refundedAmount ?? 0) - (payment.creditedAmount ?? 0),
      ),
      0,
    );
  }

  get editingTask(): IWorkOrderTask | null {
    return this.tasks.find((task) => task.taskNo === this.editingTaskNo) ?? null;
  }

  tasksForColumn(column: ITaskBoardColumn): IWorkOrderTask[] {
    return this.tasks
      .filter((task) => this.isExecutionTask(task) && task.status === column.status)
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
  }

  canReviewTaskQc(task: IWorkOrderTask): boolean {
    if (!this.canApproveRepair) return false;
    if (this.isAdditionalProblemHold && this.hasPendingAdditionalProblems) return false;
    const canReviewInCurrentStatus =
      this.workOrder.status === EWorkOrderStatus.WAITING_QC ||
      this.workOrder.status === EWorkOrderStatus.REWORK ||
      (this.workOrder.status === EWorkOrderStatus.IN_PROGRESS && this.hasPendingAdditionalProblems);
    return this.isExecutionTask(task) &&
      task.status === ETaskStatus.QUALITY_CHECK &&
      canReviewInCurrentStatus;
  }

  canConfirmAdditionalProblem(problem: IAdditionalProblem): boolean {
    if (!this.canReviewAdditionalProblems || problem.status !== 'PENDING' ||
        this.currentQuotation?.status !== EQuotationStatus.APPROVED ||
        !this.currentQuotation.isLatest) {
      return false;
    }
    if (this.currentQuotation.additionalProblemId === problem._id) return true;
    return this.workOrder.status === EWorkOrderStatus.WAITING_ADDITIONAL_APPROVAL &&
      !this.currentQuotation.additionalProblemId;
  }

  canCreateAdditionalQuotation(problem: IAdditionalProblem): boolean {
    if (!this.hasPendingAdditionalProblems || problem.status !== 'PENDING' ||
        !this.currentQuotation?.isLatest) {
      return false;
    }
    if (this.currentQuotation.status === EQuotationStatus.APPROVED) return true;
    return this.currentQuotation.status === EQuotationStatus.REJECTED &&
      this.currentQuotation.additionalProblemId === problem._id;
  }

  get visibleTaskBoardColumns(): ITaskBoardColumn[] {
    return this.taskBoardColumns.filter((column) =>
      column.status !== ETaskStatus.QUALITY_CHECK ||
      this.workOrder.status !== EWorkOrderStatus.REWORK ||
      this.tasksForColumn(column).length > 0,
    );
  }

  childTasks(group: IWorkOrderTask): IWorkOrderTask[] {
    return this.tasks.filter((task) => task.parentTaskNo === group.taskNo && this.isExecutionTask(task));
  }

  groupProgressSummary(group: IWorkOrderTask): string {
    const children = this.childTasks(group);
    const requiredChildren = children.filter(
      (child) => child.isRequired !== false && child.status !== ETaskStatus.CANCELLED,
    );
    const completed = requiredChildren.filter((child) => child.status === ETaskStatus.FINISHED).length;
    return `${completed}/${requiredChildren.length} งานย่อยจำเป็นเสร็จแล้ว · ${this.taskProgress(group)}%`;
  }

  parentTaskTitle(task: IWorkOrderTask): string | null {
    if (!task.parentTaskNo) return null;
    return this.taskGroups.find((group) => group.taskNo === task.parentTaskNo)?.title ?? task.parentTaskNo;
  }

  taskProgress(task: IWorkOrderTask): number {
    if (!this.isGroupTask(task)) {
      if (task.status === ETaskStatus.FINISHED) return 100;
      return Math.min(100, Math.max(0, Number(task.progress) || 0));
    }
    const children = this.childTasks(task).filter(
      (child) => child.isRequired !== false && child.status !== ETaskStatus.CANCELLED,
    );
    return this.aggregateProgress(children);
  }

  private aggregateProgress(tasks: IWorkOrderTask[]): number {
    if (!tasks.length) return 0;

    const estimates = tasks.map((task) => Number(task.estimateMinute));
    const allTasksHaveEstimates = estimates.every((estimate) => Number.isFinite(estimate) && estimate > 0);
    const progress = allTasksHaveEstimates
      ? tasks.reduce((total, task, index) => total + this.taskProgress(task) * estimates[index], 0) /
        estimates.reduce((total, estimate) => total + estimate, 0)
      : tasks.reduce((total, task) => total + this.taskProgress(task), 0) / tasks.length;

    return Math.round(progress * 100) / 100;
  }

  isGroupTask(task: IWorkOrderTask): boolean {
    return task.taskType === ETaskType.GROUP;
  }

  isExecutionTask(task: IWorkOrderTask): boolean {
    return !this.isGroupTask(task);
  }

  isGroupForm(): boolean {
    return this.taskForm.taskType === ETaskType.GROUP;
  }

  taskStatusLabel(status: ETaskStatus): string {
    const labels: Record<ETaskStatus, string> = {
      [ETaskStatus.WAITING]: 'รอมอบหมาย',
      [ETaskStatus.ASSIGNED]: 'พร้อมเริ่ม',
      [ETaskStatus.IN_PROGRESS]: 'กำลังทำ',
      [ETaskStatus.QUALITY_CHECK]: 'รอตรวจ',
      [ETaskStatus.PAUSED]: 'พักงาน',
      [ETaskStatus.FINISHED]: 'เสร็จแล้ว',
      [ETaskStatus.CANCELLED]: 'ยกเลิก',
    };

    return labels[status];
  }

  isStepActive(index: number): boolean {
    return index <= this.currentStageIndex;
  }

  isStepCompleted(index: number): boolean {
    return index < this.currentStageIndex;
  }

  isStepCurrent(index: number): boolean {
    return index === this.currentStageIndex;
  }

  async refreshWorkspace(): Promise<void> {
    const requests = [this.loadTasks()];
    if (this.canManageTeamAssignment) {
      requests.push(this.loadMechanics(), this.loadPrepayments());
    }
    await Promise.all(requests);
  }

  async loadPrepayments(): Promise<void> {
    if (!this.canManageTeamAssignment || !this.workOrder?.workOrderNo) {
      this.prepayments = [];
      return;
    }
    this.isLoadingPrepayments = true;
    try {
      const response = await this.billingService.getWorkOrderPayments(this.workOrder.workOrderNo);
      this.prepayments = response.resultCode === RESPONSE.SUCCESS ? response.resultData : [];
    } catch {
      this.prepayments = [];
    } finally {
      this.isLoadingPrepayments = false;
    }
  }

  async loadTasks(): Promise<void> {
    this.isLoadingTasks = true;
    try {
      const response = await this.taskService.getTasks(this.workOrder.workOrderNo);
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.tasks = response.resultData.data;
        await this.loadCurrentQuotation();
      } else {
        this.tasks = [];
        this.currentQuotation = null;
        this.setFeedback(this.errorMessage(response));
      }
    } catch {
      this.tasks = [];
      this.currentQuotation = null;
      this.setFeedback('ไม่สามารถโหลดรายการงานจากระบบได้');
    } finally {
      this.isLoadingTasks = false;
    }
  }

  private async loadCurrentQuotation(): Promise<void> {
    if (!this.canManageTeamAssignment || !this.hasPendingAdditionalProblems || !this.workOrder.currentQuotationId) {
      this.currentQuotation = null;
      return;
    }
    try {
      const response = await this.quotationService.getQuotationDetail(this.workOrder.currentQuotationId);
      this.currentQuotation = response.resultCode === RESPONSE.SUCCESS ? response.resultData : null;
    } catch {
      this.currentQuotation = null;
    }
  }

  async loadMechanics(): Promise<void> {
    this.isLoadingMechanics = true;
    try {
      const response = await this.userManagementService.getListUser({ page: 1, limit: 100, role: 'MEC' });
      this.mechanics = response.resultCode === RESPONSE.SUCCESS
        ? response.resultData.users.filter((user) => user.activeFlag)
        : [];
    } catch {
      this.mechanics = [];
    } finally {
      this.isLoadingMechanics = false;
    }
  }

  async moveWorkOrder(status: EWorkOrderStatus): Promise<boolean> {
    if (this.isSubmitting) return false;
    this.isSubmitting = true;
    try {
      const response = await this.workOrderService.updateWorkOrderStatus(this.workOrder.workOrderNo, status);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return false;
      }
      this.setFeedback('อัปเดตขั้นตอนงานแล้ว', false);
      this.flowChanged.emit();
      return true;
    } catch {
      this.setFeedback('ไม่สามารถอัปเดตขั้นตอนงานได้');
      return false;
    } finally {
      this.isSubmitting = false;
    }
  }

  async approveTaskQualityCheck(task: IWorkOrderTask): Promise<void> {
    if (!this.canReviewTaskQc(task) || this.isSubmitting) return;

    this.isSubmitting = true;
    try {
      const response = await this.taskService.updateStatus(task.taskNo, ETaskStatus.FINISHED, {
        qcResult: ETaskQcResult.PASS,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return;
      }

      await this.loadTasks();
      if (this.workOrder.status === EWorkOrderStatus.WAITING_QC && this.canFinalizeQualityCheck) {
        const approvalResponse = await this.workOrderService.updateWorkOrderStatus(
          this.workOrder.workOrderNo,
          EWorkOrderStatus.QC_APPROVED,
        );
        if (approvalResponse.resultCode !== RESPONSE.SUCCESS) {
          this.setFeedback(this.errorMessage(approvalResponse));
          return;
        }
        this.setFeedback('ทุกงานผ่าน QC แล้ว ยืนยันงานซ่อมเสร็จเรียบร้อย', false);
      } else {
        this.setFeedback(`บันทึกว่า ${task.title} ผ่าน QC แล้ว`, false);
      }

      this.flowChanged.emit();
    } catch {
      this.setFeedback('ไม่สามารถบันทึกผล QC ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isSubmitting = false;
    }
  }

  async rejectTaskQualityCheck(task: IWorkOrderTask): Promise<void> {
    if (!this.canReviewTaskQc(task) || this.isSubmitting) return;

    const reason = this.qcFailureReasons[task.taskNo]?.trim();
    if (!reason) {
      this.setFeedback('กรุณาระบุจุดที่ไม่ผ่าน QC สำหรับการ์ดนี้');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.workOrder.status === EWorkOrderStatus.WAITING_QC) {
        const reworkResponse = await this.workOrderService.updateWorkOrderStatus(
          this.workOrder.workOrderNo,
          EWorkOrderStatus.REWORK,
        );
        if (reworkResponse.resultCode !== RESPONSE.SUCCESS) {
          this.setFeedback(this.errorMessage(reworkResponse));
          return;
        }
      }

      const response = await this.taskService.updateStatus(
        task.taskNo,
        ETaskStatus.IN_PROGRESS,
        { qcResult: ETaskQcResult.FAIL, qcReason: reason },
      );
      if (response.resultCode !== RESPONSE.SUCCESS) {
        await this.loadTasks();
        this.flowChanged.emit();
        this.setFeedback(this.errorMessage(response));
        return;
      }

      delete this.qcFailureReasons[task.taskNo];
      await this.loadTasks();
      this.setFeedback(`ส่ง ${task.title} กลับไปแก้ไขแล้ว`, false);
      this.flowChanged.emit();
    } catch {
      await this.loadTasks();
      this.flowChanged.emit();
      this.setFeedback('ไม่สามารถส่งการ์ดกลับไปแก้ไขได้ กรุณารีเฟรชข้อมูลแล้วลองอีกครั้ง');
    } finally {
      this.isSubmitting = false;
    }
  }

  async finalizeQualityCheck(): Promise<void> {
    if (
      this.isSubmitting ||
      this.workOrder.status !== EWorkOrderStatus.WAITING_QC ||
      !this.canFinalizeQualityCheck
    ) return;

    await this.moveWorkOrder(EWorkOrderStatus.QC_APPROVED);
  }

  qcHistoryForTask(task: IWorkOrderTask): ITaskQcReview[] {
    const legacyReviews = (task.remark ?? '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('QC ไม่ผ่าน:'))
      .map((line): ITaskQcReview => ({
        result: ETaskQcResult.FAIL,
        reason: line.slice('QC ไม่ผ่าน:'.length).trim(),
        source: 'LEGACY_REMARK',
      }))
      .filter((review) => Boolean(review.reason));

    return [...legacyReviews, ...(task.qcHistory ?? [])];
  }

  taskRemark(task: IWorkOrderTask): string | undefined {
    const remainingLines = (task.remark ?? '')
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('QC ไม่ผ่าน:'));
    return remainingLines.join('\n').trim() || undefined;
  }

  openQuotation(create = false): void {
    void this.router.navigate(
      [create ? '/portal/repair/quotation/create' : '/portal/repair/quotation'],
      create ? { queryParams: { workOrderNo: this.workOrder.workOrderNo } } : undefined,
    );
  }

  openBilling(): void {
    if (!this.canManageTeamAssignment) return;

    void this.router.navigate(['/portal/billing'], {
      queryParams: { workOrderNo: this.workOrder.workOrderNo },
    });
  }

  openPrepaymentModal(): void {
    if (!this.canManageTeamAssignment) return;
    if (this.prepaymentAttempt?.workOrderNo !== this.workOrder.workOrderNo) {
      this.prepaymentAttempt = {
        workOrderNo: this.workOrder.workOrderNo,
        idempotencyKey: getIdempotencyKey(`payment:prepayment:${this.workOrder.workOrderNo}`),
      };
    }
    this.isPrepaymentModalOpen = true;
  }

  closePrepaymentModal(): void {
    if (!this.isSubmitting) this.isPrepaymentModalOpen = false;
  }

  async recordPrepayment(request: ICreateWorkOrderPaymentRequest): Promise<void> {
    if (!this.canManageTeamAssignment) return;

    const amount = Number(request.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      this.setFeedback('กรุณาระบุจำนวนเงินที่มากกว่า 0');
      return;
    }
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    try {
      if (this.prepaymentAttempt?.workOrderNo !== this.workOrder.workOrderNo) {
        this.prepaymentAttempt = {
          workOrderNo: this.workOrder.workOrderNo,
          idempotencyKey: getIdempotencyKey(`payment:prepayment:${this.workOrder.workOrderNo}`),
        };
      }
      const response = await this.billingService.recordWorkOrderPayment(this.workOrder.workOrderNo, {
        idempotencyKey: this.prepaymentAttempt.idempotencyKey,
        amount,
        method: request.method,
        type: request.type,
        reference: request.reference,
        note: request.note,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return;
      }
      clearIdempotencyKey(`payment:prepayment:${this.workOrder.workOrderNo}`);
      this.prepaymentAttempt = null;
      this.isPrepaymentModalOpen = false;
      await this.loadPrepayments();
      this.setFeedback(`บันทึก${this.prepaymentTypeLabel(response.resultData.type)} ${response.resultData.paymentNo} แล้ว`, false);
    } catch {
      this.setFeedback('ไม่สามารถบันทึกการรับชำระได้');
    } finally {
      this.isSubmitting = false;
    }
  }

  prepaymentTypeLabel(type: EWorkOrderPaymentType): string {
    return type === EWorkOrderPaymentType.DEPOSIT ? 'เงินมัดจำ' : 'ชำระระหว่างซ่อม';
  }

  paymentMethodLabel(method: EPaymentMethod): string {
    return { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', CARD: 'บัตร', QR: 'QR Payment', OTHER: 'อื่น ๆ' }[method];
  }

  async createTask(): Promise<void> {
    if (!this.canManageTeamAssignment || this.isAdditionalProblemHold) return;

    const mechanics = this.selectedMechanics;
    if (!this.taskForm.title.trim()) {
      this.setFeedback(this.isGroupForm() ? 'กรุณาระบุชื่อกลุ่มงาน' : 'กรุณาระบุชื่องาน');
      return;
    }
    const successMessage = this.isGroupForm()
      ? 'สร้างกลุ่มงานแล้ว'
      : mechanics.length
        ? 'สร้างและมอบหมายงานให้ช่างแล้ว'
        : 'สร้างงานแล้ว งานอยู่ในขั้นรอมอบหมายช่าง';
    await this.runAction(async () => {
      const response = await this.taskService.createTask({
        workOrderNo: this.workOrder.workOrderNo,
        title: this.taskForm.title.trim(),
        description: this.taskForm.description.trim() || undefined,
        priority: this.taskForm.priority,
        taskType: this.isGroupForm()
          ? ETaskType.GROUP
          : this.workOrder.status === EWorkOrderStatus.REWORK
            ? ETaskType.REWORK
            : ETaskType.EXECUTION,
        parentTaskNo: this.isGroupForm() ? undefined : this.taskForm.parentTaskNo || undefined,
        isRequired: this.isGroupForm() ? false : this.taskForm.isRequired,
        estimateMinute: Number(this.taskForm.estimateMinute) || undefined,
        actualMinute: Number(this.taskForm.actualMinute) || undefined,
        plannedStartDate: this.taskForm.plannedStartDate || undefined,
        plannedFinishDate: this.taskForm.plannedFinishDate || undefined,
        remark: this.taskForm.remark.trim() || undefined,
        mechanics: this.isGroupForm() ? [] : mechanics.map((mechanic) => ({
          mechanicId: mechanic.id,
          mechanicName: [mechanic.firstname, mechanic.lastname].filter(Boolean).join(' ') || mechanic.publicId,
        })),
        isRework: this.workOrder.status === EWorkOrderStatus.REWORK,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) return response;
      if (this.isGroupForm() || !mechanics.length) return response;
      return this.taskService.updateStatus(response.resultData.taskNo, ETaskStatus.ASSIGNED);
    }, successMessage);
    this.isCreateTaskModalOpen = false;
    this.taskForm = {
      title: '',
      description: '',
      priority: ETaskPriority.NORMAL,
      taskType: ETaskType.EXECUTION,
      parentTaskNo: '',
      isRequired: true,
      estimateMinute: 0,
      actualMinute: 0,
      plannedStartDate: '',
      plannedFinishDate: '',
      remark: '',
      mechanicIds: [],
    };
  }

  async updateTaskStatus(task: IWorkOrderTask, nextStatus: ETaskStatus): Promise<void> {
    if (this.isTaskMutationBlocked(task)) return;
    await this.runAction(
      () => this.taskService.updateStatus(task.taskNo, nextStatus, {
        blockedReason: nextStatus === ETaskStatus.PAUSED ? task.blockedReason || ETaskBlockedReason.OTHER : undefined,
      }),
      'อัปเดตสถานะงานแล้ว',
    );
  }

  async updateTaskBlockedReason(task: IWorkOrderTask, selectedValue: unknown): Promise<void> {
    if (task.status !== ETaskStatus.PAUSED || this.isTaskMutationBlocked(task)) return;

    const blockedReason = Object.values(ETaskBlockedReason).find(
      (reason) => reason === selectedValue,
    );
    if (!blockedReason) {
      this.setFeedback('ค่าสาเหตุที่เลือกไม่ถูกต้อง กรุณาเลือกใหม่');
      return;
    }

    await this.runAction(
      () => this.taskService.updateTask(task.taskNo, { blockedReason }),
      'บันทึกสาเหตุที่ติดปัญหาแล้ว',
    );
  }

  startEditTask(task: IWorkOrderTask): void {
    if (this.isTaskMutationBlocked(task)) return;
    this.editingTaskNo = task.taskNo;
  }

  cancelEditTask(): void {
    this.editingTaskNo = null;
  }

  async saveTaskEdit(form: IUpdateTaskRequest): Promise<void> {
    const task = this.editingTask;
    const title = form.title?.trim();
    if (!task) {
      this.setFeedback('ไม่พบ Task ที่กำลังแก้ไข กรุณารีเฟรชข้อมูล');
      return;
    }
    if (this.isTaskMutationBlocked(task)) {
      this.setFeedback('Task นี้กำลังพักรอพิจารณาปัญหาเพิ่มเติม');
      return;
    }
    if (!title) {
      this.setFeedback('กรุณาระบุชื่องาน');
      return;
    }
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    try {
      const response = await this.taskService.updateTask(task.taskNo, {
        ...form,
        title,
        description: form.description?.trim() || undefined,
        estimateMinute: Number(form.estimateMinute) || 0,
        actualMinute: Number(form.actualMinute) || 0,
        progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
        plannedStartDate: form.plannedStartDate || undefined,
        plannedFinishDate: form.plannedFinishDate || undefined,
        remark: form.remark?.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return;
      }
      if (task.status === ETaskStatus.WAITING && (form.mechanics?.length ?? 0) > 0) {
        const assignmentResponse = await this.taskService.updateStatus(task.taskNo, ETaskStatus.ASSIGNED);
        if (assignmentResponse.resultCode !== RESPONSE.SUCCESS) {
          this.setFeedback(this.errorMessage(assignmentResponse));
          return;
        }
      }
      this.setFeedback('บันทึกการแก้ไขงานแล้ว', false);
      this.cancelEditTask();
      await this.loadTasks();
      this.flowChanged.emit();
    } catch {
      this.setFeedback('ไม่สามารถบันทึกการแก้ไขงานได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isSubmitting = false;
    }
  }

  nextTaskStatus(task: IWorkOrderTask): ETaskStatus | null {
    const transitions: Partial<Record<ETaskStatus, ETaskStatus>> = {
      [ETaskStatus.WAITING]: ETaskStatus.ASSIGNED,
      [ETaskStatus.ASSIGNED]: ETaskStatus.IN_PROGRESS,
      [ETaskStatus.IN_PROGRESS]: ETaskStatus.QUALITY_CHECK,
      [ETaskStatus.PAUSED]: ETaskStatus.IN_PROGRESS,
    };
    return transitions[task.status] ?? null;
  }

  taskActionLabel(task: IWorkOrderTask): string {
    const labels: Partial<Record<ETaskStatus, string>> = {
      [ETaskStatus.WAITING]: 'ยืนยันมอบหมาย',
      [ETaskStatus.ASSIGNED]: 'เริ่มงาน',
      [ETaskStatus.IN_PROGRESS]: 'ส่งตรวจ QC',
      [ETaskStatus.PAUSED]: 'ทำงานต่อ',
    };
    return labels[task.status] ?? '';
  }

  onTaskDragStart(task: IWorkOrderTask): void {
    if (this.isTaskMutationBlocked(task)) return;
    this.draggedTask = task;
  }

  onTaskDragEnd(): void {
    this.draggedTask = null;
  }

  allowTaskDrop(event: DragEvent): void {
    event.preventDefault();
  }

  scrollTaskBoard(direction: -1 | 1): void {
    const scroller = this.taskBoardScroller?.nativeElement;
    if (!scroller) return;

    const distance = Math.max(320, Math.floor(scroller.clientWidth * 0.72));
    scroller.scrollBy({ left: distance * direction, behavior: 'smooth' });
  }

  onTaskBoardWheel(event: WheelEvent, scroller: HTMLElement): void {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || scroller.scrollWidth <= scroller.clientWidth) {
      return;
    }

    event.preventDefault();
    scroller.scrollBy({ left: event.deltaY, behavior: 'auto' });
  }

  async onTaskDrop(event: DragEvent, column: ITaskBoardColumn): Promise<void> {
    event.preventDefault();
    const task = this.draggedTask;
    this.draggedTask = null;
    if (!task || this.isSubmitting || this.isTaskMutationBlocked(task) || task.status === ETaskStatus.FINISHED || task.status === ETaskStatus.CANCELLED) return;
    if (task.status === ETaskStatus.QUALITY_CHECK && column.status !== ETaskStatus.QUALITY_CHECK) return;

    const sortOrder = this.tasksForColumn(column).length;
    if (task.status === column.status) {
      await this.runAction(() => this.taskService.updateTask(task.taskNo, { sortOrder }), 'จัดลำดับงานแล้ว');
      return;
    }

    await this.runAction(
      () => this.taskService.updateStatus(task.taskNo, column.status, {
        blockedReason: column.status === ETaskStatus.PAUSED ? task.blockedReason || ETaskBlockedReason.OTHER : undefined,
      }),
      'ย้ายงานบนกระดานแล้ว',
    );
  }

  async reportAdditionalProblem(task: IWorkOrderTask): Promise<void> {
    if (task.status !== ETaskStatus.IN_PROGRESS || this.hasPendingAdditionalProblem(task)) return;
    if (this.hasPendingAdditionalProblems) {
      this.setFeedback('มีปัญหาเพิ่มเติมที่รอพิจารณาอยู่ กรุณาจัดการรายการนั้นก่อน');
      return;
    }
    const description = this.additionalProblemText[task.taskNo]?.trim();
    if (!description) {
      this.setFeedback('กรุณาระบุรายละเอียดปัญหาที่พบเพิ่ม');
      return;
    }
    await this.runAction(() => this.taskService.reportAdditionalProblem(task.taskNo, description), 'แจ้งปัญหาแล้ว พักเฉพาะ Task นี้เพื่อรอผู้จัดการพิจารณา');
    this.additionalProblemText[task.taskNo] = '';
  }

  async approveAdditionalProblem(task: IWorkOrderTask, problemId: string): Promise<void> {
    if (!this.canManageTeamAssignment || !this.canReviewAdditionalProblems) return;
    const quotationId = this.workOrder.currentQuotationId;
    if (!quotationId) {
      this.setFeedback('ไม่พบใบเสนอราคาใหม่สำหรับยืนยันงานเพิ่ม');
      return;
    }
    await this.runAction(
      () => this.taskService.approveAdditionalProblem(task.taskNo, problemId, { quotationId }),
      'อนุมัติงานเพิ่มแล้ว สร้าง Task ใหม่ให้ทีมดำเนินการต่อได้',
    );
  }

  async openAdditionalQuotation(task: IWorkOrderTask, problem: IAdditionalProblem): Promise<void> {
    if (!this.canManageTeamAssignment || !this.canReviewAdditionalProblems) return;
    if (!this.canCreateAdditionalQuotation(problem) || !this.workOrder.currentQuotationId) {
      this.setFeedback('ต้องมีใบเสนอราคาฉบับล่าสุดที่ใช้สร้างหรือแก้ไขฉบับเพิ่มเติมได้ก่อน');
      return;
    }
    await this.router.navigate(['/portal/repair/quotation/create'], {
      queryParams: {
        quotationNo: this.workOrder.currentQuotationId,
        additionalProblemId: problem._id,
        additionalProblemDescription: problem.description,
        additionalTaskNo: task.taskNo,
      },
    });
  }

  async rejectAdditionalProblem(task: IWorkOrderTask, problemId: string): Promise<void> {
    if (!this.canManageTeamAssignment || !this.canReviewAdditionalProblems) return;
    const reason = this.additionalProblemRejectionReasons[problemId]?.trim();
    if (!reason) {
      this.setFeedback('กรุณาระบุเหตุผลที่ไม่ดำเนินงานเพิ่ม');
      return;
    }
    await this.runAction(
      () => this.taskService.rejectAdditionalProblem(task.taskNo, problemId, reason),
      'ปฏิเสธงานเพิ่มแล้ว ดำเนินงานเดิมต่อได้',
    );
  }

  openParts(task: IWorkOrderTask): void {
    if (this.isTaskMutationBlocked(task)) return;
    this.selectedPartTask = task;
    this.selectedProduct = null;
    this.selectedProducts = [];
    this.productQuantities = {};
    this.productSearch = '';
    this.productResults = [];
    this.loadedIssue = null;
    this.selectedQuotationParts = [];
    this.partQuantities = {};
    this.partRequestMode = this.workOrder.billingExempt ? 'COMPLIMENTARY' : 'QUOTED';
    this.partForm = { requestedQty: 1, isAdditionalCharge: false, remark: '' };
    if (!this.workOrder.billingExempt) void this.loadQuotationParts();
  }

  closeParts(): void {
    this.selectedPartTask = null;
    this.selectedProduct = null;
    this.selectedProducts = [];
    this.productQuantities = {};
    this.productResults = [];
    this.quotationParts = [];
    this.selectedQuotationParts = [];
    this.partQuantities = {};
  }

  setPartRequestMode(mode: PartRequestMode): void {
    this.partRequestMode = mode;
    this.selectedQuotationParts = [];
    this.partQuantities = {};
    this.selectedProduct = null;
    this.selectedProducts = [];
    this.productQuantities = {};
    this.productSearch = '';
    this.productResults = [];
    this.partForm.requestedQty = 1;
  }

  async loadQuotationParts(): Promise<void> {
    if (this.workOrder.billingExempt) {
      this.quotationParts = [];
      return;
    }
    const quotationId = this.workOrder.currentQuotationId;
    if (!quotationId) {
      this.setFeedback('ไม่พบใบเสนอราคาที่อ้างอิงได้สำหรับการขอเบิกอะไหล่');
      return;
    }
    this.isLoadingQuotationParts = true;
    try {
      const response = await this.partIssueService.getQuotationPartAvailability(quotationId);
      this.quotationParts = response.resultCode === RESPONSE.SUCCESS ? response.resultData.items : [];
      if (response.resultCode !== RESPONSE.SUCCESS) this.setFeedback(this.errorMessage(response));
    } catch {
      this.setFeedback('ไม่สามารถโหลดรายการอะไหล่จากใบเสนอราคาได้');
    } finally {
      this.isLoadingQuotationParts = false;
    }
  }

  selectQuotationPart(part: IQuotationPartAvailability): void {
    const selected = this.selectedQuotationParts.some((item) => item.productId === part.productId);
    this.selectedQuotationParts = selected
      ? this.selectedQuotationParts.filter((item) => item.productId !== part.productId)
      : [...this.selectedQuotationParts, part];
    if (selected) {
      delete this.partQuantities[part.productId];
      return;
    }
    this.partQuantities[part.productId] = this.partQuantities[part.productId] || 1;
  }

  updatePartQuantity(event: { productId: string; quantity: number }): void {
    this.partQuantities[event.productId] = Math.max(1, Math.floor(Number(event.quantity) || 1));
  }

  isQuotationPartSelected(productId: string): boolean {
    return this.selectedQuotationParts.some((part) => part.productId === productId);
  }

  async searchProducts(keywordValue?: string): Promise<void> {
    if (keywordValue !== undefined) this.productSearch = keywordValue;
    const keyword = this.productSearch.trim();
    if (!keyword) {
      this.productResults = [];
      return;
    }
    this.isSearchingProducts = true;
    try {
      const response = await this.productService.getListProduct({ page: 1, limit: 10, sku: keyword });
      this.productResults = response.resultCode === RESPONSE.SUCCESS ? response.resultData.products : [];
    } catch {
      this.productResults = [];
    } finally {
      this.isSearchingProducts = false;
    }
  }

  selectProduct(product: IProducts): void {
    const selected = this.selectedProducts.some((item) => item.id === product.id);
    this.selectedProducts = selected
      ? this.selectedProducts.filter((item) => item.id !== product.id)
      : [...this.selectedProducts, product];
    if (selected) {
      delete this.productQuantities[product.id];
    } else {
      this.productQuantities[product.id] = this.productQuantities[product.id] || 1;
    }
    this.selectedProduct = this.selectedProducts[0] ?? null;
    this.productResults = [];
    this.productSearch = '';
  }

  updateProductQuantity(event: { productId: string; quantity: number }): void {
    this.productQuantities[event.productId] = Math.max(1, Math.floor(Number(event.quantity) || 1));
  }

  isProductSelected(productId: string): boolean {
    return this.selectedProducts.some((product) => product.id === productId);
  }

  private selectedAdditionalProducts(): IProducts[] {
    return this.selectedProducts.length
      ? this.selectedProducts
      : this.selectedProduct
        ? [this.selectedProduct]
        : [];
  }

  private additionalProductQuantity(product: IProducts): number {
    return this.productQuantities[product.id] || Number(this.partForm.requestedQty);
  }

  async createPartIssue(): Promise<void> {
    if (!this.selectedPartTask || !this.selectedQuotationParts.length) {
      this.setFeedback('เลือกงานและอะไหล่อย่างน้อย 1 รายการก่อนสร้างใบเบิก');
      return;
    }
    if (!this.workOrder.currentQuotationId) {
      this.setFeedback('ไม่พบใบเสนอราคาที่อ้างอิงได้สำหรับการขอเบิกอะไหล่');
      return;
    }
    const quotationId = this.workOrder.currentQuotationId;
    const isChargedAdditional = this.isChargedAdditionalTask(this.selectedPartTask);
    const items = this.selectedQuotationParts.map((part) => {
      const requestedQty = Number(this.partQuantities[part.productId] || 1);
      return { part, requestedQty };
    });
    const invalidItem = items.find(({ part, requestedQty }) =>
      !Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > part.availableQty,
    );
    if (invalidItem) {
      this.setFeedback(`จำนวน ${invalidItem.part.productName} ต้องอยู่ระหว่าง 1 ถึง ${invalidItem.part.availableQty}`);
      return;
    }
    await this.runAction(async () => {
      const response = await this.partIssueService.create({
        workOrderNo: this.workOrder.workOrderNo,
        taskNo: this.selectedPartTask!.taskNo,
        quotationId,
        remark: this.partForm.remark.trim() || undefined,
        items: items.map(({ part, requestedQty }) => ({
          productId: part.productId,
          sku: part.sku,
          productName: part.productName,
          requestedQty,
          reason: isChargedAdditional ? 'ADDITIONAL' : 'NORMAL',
          isAdditionalCharge: isChargedAdditional,
          unitPrice: part.unitPrice,
        })),
      });
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.loadedIssue = response.resultData;
        this.selectedQuotationParts = [];
        this.partQuantities = {};
        await this.loadQuotationParts();
      }
      return response;
    }, 'สร้างใบเบิกอะไหล่แล้ว', false);
  }

  async createComplimentaryAdditionalIssue(): Promise<void> {
    const products = this.selectedAdditionalProducts();
    if (!this.selectedPartTask || !products.length) {
      this.setFeedback('ค้นหาและเลือกอะไหล่ที่ต้องการเบิกเพิ่มก่อน');
      return;
    }
    const quotationId = this.workOrder.currentQuotationId;
    if (!this.workOrder.billingExempt && !quotationId) {
      this.setFeedback('ไม่พบใบเสนอราคาที่ APPROVED สำหรับอ้างอิงการเบิก');
      return;
    }
    const quantities = products.map((product) => ({ product, requestedQty: this.additionalProductQuantity(product) }));
    const invalid = quantities.find(({ requestedQty }) => !Number.isInteger(requestedQty) || requestedQty < 1);
    if (invalid) {
      this.setFeedback(`จำนวน ${invalid.product.name} ต้องเป็นจำนวนเต็มตั้งแต่ 1 ชิ้น`);
      return;
    }
    await this.runAction(async () => {
      const response = await this.partIssueService.create({
        workOrderNo: this.workOrder.workOrderNo,
        taskNo: this.selectedPartTask!.taskNo,
        ...(quotationId && !this.workOrder.billingExempt ? { quotationId } : {}),
        remark: this.partForm.remark.trim() || undefined,
        items: quantities.map(({ product, requestedQty }) => ({
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          requestedQty,
          reason: 'ADDITIONAL' as const,
          isAdditionalCharge: false,
          unitPrice: this.workOrder.billingExempt ? 0 : this.productUnitPrice(product),
          remark: this.partForm.remark.trim() || undefined,
        })),
      });
      if (response.resultCode === RESPONSE.SUCCESS) this.loadedIssue = response.resultData;
      return response;
    }, this.workOrder.billingExempt
      ? 'ส่งคำขอเบิกอะไหล่ Warranty แบบไม่คิดเงินให้ Store แล้ว'
      : 'ส่งคำขอเบิกอะไหล่เพิ่มแบบไม่คิดค่าใช้จ่ายให้ Store แล้ว', false);
  }

  async beginChargedAdditionalFlow(): Promise<void> {
    const products = this.selectedAdditionalProducts();
    if (this.hasPendingAdditionalProblems) {
      this.setFeedback('มีปัญหาเพิ่มเติมที่รอพิจารณาอยู่ กรุณาจัดการรายการนั้นก่อน');
      return;
    }
    if (this.selectedPartTask?.status !== ETaskStatus.IN_PROGRESS) {
      this.setFeedback('แจ้งปัญหาเพื่อเสนอราคาเพิ่มได้เมื่องานอยู่ระหว่างดำเนินการ');
      return;
    }
    if (!this.selectedPartTask || !products.length) {
      this.setFeedback('ค้นหาและเลือกอะไหล่ที่ต้องการเสนอราคาเพิ่มก่อน');
      return;
    }
    const quantities = products.map((product) => ({ product, requestedQty: this.additionalProductQuantity(product) }));
    const invalid = quantities.find(({ requestedQty }) => !Number.isInteger(requestedQty) || requestedQty < 1);
    if (invalid) {
      this.setFeedback(`จำนวน ${invalid.product.name} ต้องเป็นจำนวนเต็มตั้งแต่ 1 ชิ้น`);
      return;
    }
    if (this.isSubmitting) return;

    const task = this.selectedPartTask;
    const detail = `ต้องการอะไหล่เพิ่มเติม (เสนอราคา): ${quantities.map(({ product, requestedQty }) => `${product.sku} ${product.name} จำนวน ${requestedQty} ชิ้น`).join(', ')}${this.partForm.remark.trim() ? ` — ${this.partForm.remark.trim()}` : ''}`;
    this.isSubmitting = true;
    try {
      const response = await this.taskService.reportAdditionalProblem(task.taskNo, detail);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return;
      }
      this.setFeedback('แจ้งปัญหาแล้ว พักเฉพาะ Task นี้เพื่อรอผู้จัดการพิจารณา', false);
      this.closeParts();
      this.flowChanged.emit();
    } catch {
      this.setFeedback('ไม่สามารถส่งเรื่องขออนุมัติอะไหล่เพิ่มได้');
    } finally {
      this.isSubmitting = false;
    }
  }

  productUnitPrice(product: IProducts): number {
    return product.prices?.retail ?? product.prices?.wholesale ?? product.prices?.cost ?? 0;
  }

  isChargedAdditionalTask(task: IWorkOrderTask): boolean {
    return task.isRework && task.remark === 'Created from approved additional problem';
  }

  async reservePartIssue(): Promise<void> {
    if (!this.loadedIssue) return;
    await this.runPartIssueAction(() => this.partIssueService.reserve(this.loadedIssue!.issueNo), 'จองอะไหล่แล้ว');
  }

  async issueReservedParts(): Promise<void> {
    if (!this.loadedIssue) return;
    const items = this.loadedIssue.items
      .filter((item) => item.reservedQty > 0)
      .map((item) => ({ productId: item.productId, issuedQty: item.reservedQty }));
    if (!items.length) {
      this.setFeedback('ไม่มีอะไหล่ที่จองไว้เพื่อจ่ายออก');
      return;
    }
    await this.runPartIssueAction(() => this.partIssueService.issue(this.loadedIssue!.issueNo, { items }), 'ตัดสต็อกและจ่ายอะไหล่แล้ว');
  }

  async cancelPartIssue(): Promise<void> {
    if (!this.loadedIssue || !this.partIssueCancelRemark.trim()) {
      this.setFeedback('กรุณาระบุเหตุผลก่อนยกเลิกใบเบิก');
      return;
    }
    await this.runPartIssueAction(
      () => this.partIssueService.cancel(this.loadedIssue!.issueNo, this.partIssueCancelRemark.trim()),
      'ยกเลิกใบเบิกอะไหล่แล้ว',
    );
    this.partIssueCancelRemark = '';
  }

  private async runPartIssueAction(
    action: () => Promise<{ resultCode: string; resultData: IPartIssue; developerMessage?: string }>,
    successMessage: string,
  ): Promise<void> {
    await this.runAction(async () => {
      const response = await action();
      if (response.resultCode === RESPONSE.SUCCESS) this.loadedIssue = response.resultData;
      return response;
    }, successMessage, false);
  }

  private async runAction<T extends { resultCode: string; resultData: unknown; developerMessage?: string; error?: { message: string } }>(
    action: () => Promise<T>,
    successMessage: string,
    reloadTasks = true,
  ): Promise<void> {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    try {
      const response = await action();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.setFeedback(this.errorMessage(response));
        return;
      }
      this.setFeedback(successMessage, false);
      if (reloadTasks) await this.loadTasks();
      this.flowChanged.emit();
    } catch {
      this.setFeedback('ทำรายการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isSubmitting = false;
    }
  }

  private errorMessage(response: { developerMessage?: string; error?: { message: string } }): string {
    return response.error?.message || response.developerMessage || 'ทำรายการไม่สำเร็จ';
  }

  private setFeedback(message: string, isError = true): void {
    if (isError) {
      this.toastService.error(message);
      return;
    }
    this.toastService.success(message);
  }
}
