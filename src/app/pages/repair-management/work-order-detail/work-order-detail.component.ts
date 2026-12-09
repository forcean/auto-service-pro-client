import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { LoadingBarService } from '@ngx-loading-bar/core';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Calendar,
  User,
  Car,
  Gauge,
  Fuel,
  Wrench,
  Activity,
  FileText,
  ShieldAlert,
  CheckCircle,
  Clock,
  AlertTriangle,
  XCircle,
} from 'lucide-angular';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import { UserManagementService } from '../../../shared/services/user-management.service';
import { IResponseUserDetail } from '../../../shared/interface/user-management.interface';
import { UserList } from '../../../shared/interface/table-user-management.interface';
import { IWorkOrder } from '../../../shared/interface/work-order.interface';
import { EFuelLevel } from '../../../shared/enum/fuel-level.enum';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import { WORK_ORDER_STATUS_CONFIG } from '../../../shared/constant/work-order-status.constant';
import { ModalConditionComponent } from '../../../shared/components/modal-condition/modal-condition.component';
import { ModalConditionService } from '../../../shared/components/modal-condition/modal-condition.service';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-work-order-detail',
  standalone: false,
  templateUrl: './work-order-detail.component.html',
  styleUrl: './work-order-detail.component.scss',
})
export class WorkOrderDetailComponent implements OnInit {
  @ViewChild(ModalConditionComponent)
  modalConditionComponent!: ModalConditionComponent;

  // Lucide Icons
  readonly IconBack = ArrowLeft;
  readonly IconEdit = Edit;
  readonly IconTrash = Trash2;
  readonly IconCalendar = Calendar;
  readonly IconUser = User;
  readonly IconCar = Car;
  readonly IconGauge = Gauge;
  readonly IconFuel = Fuel;
  readonly IconWrench = Wrench;
  readonly IconActivity = Activity;
  readonly IconFileText = FileText;
  readonly IconShieldAlert = ShieldAlert;
  readonly IconCheck = CheckCircle;
  readonly IconClock = Clock;
  readonly WORK_ORDER_STATUS_CONFIG = WORK_ORDER_STATUS_CONFIG;
  readonly overviewSteps = [
    'รับรถและตรวจเช็ค',
    'ใบเสนอราคา',
    'รอลูกค้าอนุมัติ',
    'จัดทีมและซ่อม',
    'ตรวจ QC',
    'QC ผ่าน',
    'พร้อมส่งมอบ',
    'ปิดงาน',
  ];

  workOrderId: string = '';
  isLoading: boolean = false;
  isDeleting: boolean = false;
  isEditModalOpen: boolean = false;
  isLoadingDelete: boolean = false;
  workOrder!: IWorkOrder;
  advisorUser: IResponseUserDetail | null = null;
  advisorUsers: UserList[] = [];
  isLoadingAdvisorUsers = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private loadingBarService: LoadingBarService,
    private modalCommonService: ModalCommonService,
    private readonly workOrderService: WorkOrderService,
    private modalConditionService: ModalConditionService,
    private readonly userManagementService: UserManagementService,
    private readonly permissionService: PermissionService,
  ) {}

  get showCustomerIdentity(): boolean {
    return true;
  }

  get showCustomerPhone(): boolean {
    return this.permissionService.isViewCustomerPhone;
  }

  get canOpenVehicleServiceHistory(): boolean {
    return this.permissionService.isViewVehicleServiceHistory
      && Boolean(this.workOrder?.vehicle?.licensePlate && this.workOrder.vehicle.province);
  }

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.initializePermissions();
    void this.loadAdvisorUsers();
  }

  private async loadAdvisorUsers(): Promise<void> {
    this.isLoadingAdvisorUsers = true;
    try {
      const advisorRoles = ['ADM', 'MNG', 'SO'] as const;
      const responses = await Promise.allSettled(
        advisorRoles.map((role) =>
          this.userManagementService.getListUser({ page: 1, limit: 100, role }),
        ),
      );
      const usersById = new Map<string, UserList>();
      for (const result of responses) {
        if (result.status !== 'fulfilled') continue;
        const response = result.value;
        if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) continue;
        for (const user of response.resultData?.users ?? []) {
          if (user.activeFlag !== false && advisorRoles.includes(user.role as typeof advisorRoles[number])) {
            usersById.set(String(user.id), user);
          }
        }
      }
      this.advisorUsers = [...usersById.values()];
    } catch {
      this.advisorUsers = [];
    } finally {
      this.isLoadingAdvisorUsers = false;
    }
  }

  private async initializePermissions() {
    try {
      // this.permissions = await this.permissionService.permissions();
      // this.isViewUserList = this.permissionService.isViewUserList;
      // this.isResetPassword = this.permissionService.isResetPassword;
      // if (!this.isViewUserList) {
      //   this.router.navigate(['/not-found']);
      // } else {
      // this.route.queryParams.subscribe((params) => {
      //   this.loadWorkOrder(this.workOrderId);
      // });
      this.workOrderId = this.route.snapshot.paramMap.get('id') || '';
      if (this.workOrderId) {
        this.loadWorkOrder(this.workOrderId);
      } else {
        this.router.navigate(['/portal/repair/work-orders']);
      }
      // }
    } catch (error) {
      // const errorObject = error as { message: string };
      // if (errorObject.message !== '504') {
      //   this.handleCommonError();
      // }
    }
  }

  async loadWorkOrder(orderNo: string) {
    this.isLoading = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const response = await this.workOrderService.getWorkOrderDetail(orderNo);

      if (response.resultCode === RESPONSE.SUCCESS) {
        this.workOrder = response.resultData;
        this.advisorUser = null;

        const advisorId = this.workOrder.advisorId ?? this.workOrder.advisor?._id;
        if (advisorId) {
          await this.loadAdvisor(advisorId);
        }
      } else {
        this.handleFailResponse();
      }
    } catch (error) {
      console.error('Error fetching work orders:', error);
    } finally {
      this.isLoading = false;
      loader.complete();
    }
  }

  private async loadAdvisor(advisorId: string): Promise<void> {
    try {
      const response = await this.userManagementService.getUserDetail(advisorId);
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.advisorUser = response.resultData;
      }
    } catch (error) {
      console.error('Error fetching work order advisor:', error);
    }
  }

  get advisorDisplayName(): string {
    const advisor = this.advisorUser ?? this.workOrder?.advisor;
    const listedAdvisor = this.findListedAdvisor();
    if (!advisor && !listedAdvisor) return this.workOrder?.advisorId || '-';

    if (!advisor && listedAdvisor) {
      return [listedAdvisor.firstname, listedAdvisor.lastname]
        .filter(Boolean)
        .join(' ') || listedAdvisor.publicId || '-';
    }
    if (!advisor) return '-';

    const fullName = [advisor.firstname, advisor.lastname].filter(Boolean).join(' ');
    const displayName = 'name' in advisor ? advisor.name : undefined;
    return fullName || displayName || advisor.publicId || '-';
  }

  get advisorPublicId(): string {
    return this.advisorUser?.publicId
      ?? this.workOrder?.advisor?.publicId
      ?? this.findListedAdvisor()?.publicId
      ?? this.workOrder?.advisorId
      ?? '';
  }

  get advisorRole(): string {
    return this.advisorUser?.role
      ?? this.workOrder?.advisor?.role
      ?? this.findListedAdvisor()?.role
      ?? '';
  }

  private findListedAdvisor(): UserList | undefined {
    const advisorRef = this.workOrder?.advisorId;
    if (!advisorRef) return undefined;
    return this.advisorUsers.find(
      (user) => user.id === advisorRef || user.publicId === advisorRef,
    );
  }

  fuelLevelPercent(level?: EFuelLevel): number {
    return {
      [EFuelLevel.EMPTY]: 0,
      [EFuelLevel.QUARTER]: 25,
      [EFuelLevel.HALF]: 50,
      [EFuelLevel.THREE_QUARTER]: 75,
      [EFuelLevel.FULL]: 100,
    }[level ?? EFuelLevel.EMPTY];
  }

  fuelLevelLabel(level?: EFuelLevel): string {
    return {
      [EFuelLevel.EMPTY]: 'EMPTY',
      [EFuelLevel.QUARTER]: '1/4 ถัง',
      [EFuelLevel.HALF]: '1/2 ถัง',
      [EFuelLevel.THREE_QUARTER]: '3/4 ถัง',
      [EFuelLevel.FULL]: 'FULL',
    }[level ?? EFuelLevel.EMPTY];
  }

  fuelGaugeRotation(level?: EFuelLevel): number {
    return this.fuelLevelPercent(level) * 1.8 - 90;
  }

  async deleteUser(id: string) {
    this.isLoadingDelete = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      this.modalConditionComponent.onClose();
      const res = await this.workOrderService.deleteWorkOrder(id);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.handleSuccessDelete();
        this.router.navigate(['/portal/corporate-admin/account']);
      } else {
        this.handleFailDelete();
      }
    } catch (error) {
      console.error('Response error', error);
      // this.handleCommonError();
    } finally {
      this.isLoadingDelete = false;
      loader.complete();
    }
  }

  onBack(): void {
    this.router.navigate(['/portal/repair/work-orders']);
  }

  onEdit(): void {
    this.isEditModalOpen = true;
  }

  onDelete() {
    this.handleModalDelete();
  }

  handleOnModalConfirm(flag: string) {
    if (flag === 'change') {
      this.deleteUser(this.workOrderId);
    }
  }

  async onSaveEdit(editData: any) {
    try {
      const response = await this.workOrderService.updateWorkOrder(
        editData,
        this.workOrderId,
      );

      if (response.resultCode === RESPONSE.SUCCESS) {
        this.isEditModalOpen = false;
        this.handleCommonSuccess();
        this.loadWorkOrder(this.workOrderId);
      }
    } catch (error) {
      console.error('Error creating work order:', error);
    }
  }

  onWorkflowChanged(): void {
    void this.loadWorkOrder(this.workOrderId);
  }

  get currentProcessIndex(): number | null {
    switch (this.workOrder?.status) {
      case EWorkOrderStatus.OPEN:
      case EWorkOrderStatus.INSPECTING:
        return 0;
      case EWorkOrderStatus.WAITING_QUOTATION:
        return 1;
      case EWorkOrderStatus.WAITING_APPROVAL:
        return 2;
      case EWorkOrderStatus.WAITING_ASSIGNMENT:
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
      default:
        return null;
    }
  }

  get isProcessCompleted(): boolean {
    return this.workOrder?.status === EWorkOrderStatus.COMPLETED;
  }

  isProcessStepCompleted(index: number): boolean {
    if (this.isProcessCompleted) {
      return true;
    }

    if (this.currentProcessIndex === null) {
      return false;
    }

    return index < this.currentProcessIndex;
  }

  isProcessStepActive(index: number): boolean {
    if (this.isProcessCompleted) {
      return true;
    }

    if (this.currentProcessIndex === null) {
      return false;
    }

    return index <= this.currentProcessIndex;
  }

  openTeamAssignment(): void {
    void this.router.navigate(['/portal/repair/team-assignment', this.workOrderId]);
  }

  openVehicleServiceHistory(): void {
    const vehicle = this.workOrder?.vehicle;
    if (!vehicle?.licensePlate || !vehicle.province || !this.canOpenVehicleServiceHistory) return;

    void this.router.navigate(
      ['/portal/vehicle', vehicle.licensePlate, vehicle.province],
      { queryParams: { tab: 'history' } },
    );
  }

  isComplaintCompleted(complaint: any): boolean {
    if (!complaint) return false;

    if (
      complaint.isCompleted ||
      complaint.completed ||
      complaint.status === 'FINISHED' ||
      complaint.status === 'COMPLETED' ||
      complaint.status === 'QC_APPROVED'
    ) {
      return true;
    }

    if (
      this.workOrder?.status === EWorkOrderStatus.COMPLETED ||
      this.workOrder?.status === EWorkOrderStatus.QC_APPROVED ||
      this.workOrder?.progress === 100
    ) {
      return true;
    }

    if (
      this.workOrder?.taskSummary &&
      this.workOrder.taskSummary.totalTasks > 0 &&
      this.workOrder.taskSummary.completedTasks >= this.workOrder.taskSummary.totalTasks
    ) {
      return true;
    }

    return false;
  }

  getStatusConfig() {
    if (this.workOrder.status === EWorkOrderStatus.ALL) {
      return null;
    }

    return WORK_ORDER_STATUS_CONFIG[this.workOrder.status];
  }

  private handleFailResponse() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ขออภัย ระบบขัดข้องในขณะนี้',
      subtitle:
        'กรุณาทำรายการใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleCommonSuccess() {
    this.modalCommonService.open({
      type: 'success',
      title: 'แก้ไขใบแจ้งซ่อมสำเร็จ',
      subtitle: 'คุณได้แก้ไขใบแจ้งซ่อมของลูกค้าเรียบร้อยแล้ว',
      buttonText: 'ยืนยัน',
    });
  }

  private handleModalDelete() {
    this.modalConditionService.open({
      type: 'change',
      title: 'คุณต้องการลบผู้ใช้นี้หรือไม่?',
      subtitle:
        'หากคุณยืนยัน ระบบจะทำการลบผู้ใช้นี้ออกจากระบบ และไม่สามารถกู้คืนได้ คลิก "ยืนยัน" เพื่อดำเนินการต่อ หรือคลิก "ยกเลิก" เพื่อออกจากหน้าต่างนี้.',
    });
  }

  private handleFailDelete() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ไม่สามารถลบผู้ใช้ได้',
      subtitle:
        'ไม่สามารถลบผู้ใช้ได้ โปรดลองอีกครั้งหรือติดต่อ<br>ผู้ดูแลระบบหากปัญหายังคงอยู่',
      buttonText: 'ยืนยัน',
    });
  }

  private handleSuccessDelete() {
    this.modalCommonService.open({
      type: 'success',
      title: 'ลบผู้ใช้สำเร็จ',
      subtitle: 'ผู้ใช้นี้ถูกลบออกจากระบบเรียบร้อยแล้ว.',
      buttonText: 'เข้าใจแล้ว',
    });
  }
}
