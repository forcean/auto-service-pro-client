import {
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  Validators,
} from '@angular/forms';
import { HttpClientModule, HttpClient, HttpParams } from '@angular/common/http';
import { CreateWorkOrderModalComponent } from '../../../shared/components/create-work-order-modal/create-work-order-modal.component';
import {
  LucideAngularModule,
  ClipboardList,
  Search,
  Plus,
  FileText,
  Clock,
  Wrench,
  ShieldCheck,
  Car,
  CheckCircle,
  X,
} from 'lucide-angular';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ICreateWorkOrderRequest,
  IWorkOrder,
  IWorkOrderQuery,
  IWorkOrderResult,
} from '../../../shared/interface/work-order.interface';
import { ICustomerVehicle } from '../../../shared/interface/table-vehicle.interface';
import { IAppointment } from '../../../shared/interface/appointment.interface';
import {
  matchesAppointmentVehicle,
  normalizePlateKey,
  normalizeProvinceKey,
} from '../../../shared/utils/appointment-vehicle.util';
import { UserList } from '../../../shared/interface/table-user-management.interface';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import { VehicleManagementService } from '../../../shared/services/vehicle-management.service';
import { UserManagementService } from '../../../shared/services/user-management.service';
import { AppointmentService } from '../../../shared/services/appointment.service';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import { WORK_ORDER_STATUS_CONFIG } from '../../../shared/constant/work-order-status.constant';
import { LoadingBarService } from '@ngx-loading-bar/core';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { PermissionService } from '../../../shared/services/permission.service';
import { debounceTime, distinctUntilChanged, Subject, takeUntil } from 'rxjs';
@Component({
  selector: 'app-work-order',
  standalone: false,
  templateUrl: './work-order.component.html',
  styleUrl: './work-order.component.scss',
})
export class WorkOrderComponent implements OnInit, OnDestroy {
  // @ViewChild(CreateWorkOrderModalComponent)
  paginationOption: number[] = [10, 15, 20, 30, 40, 50];

  page: number = 1;
  limit: number = 10;
  sortList: string = '';
  createModal?: CreateWorkOrderModalComponent;
  workOrders!: IWorkOrderResult;

  // Lucide Icons
  readonly ClipboardListIcon = ClipboardList;
  readonly SearchIcon = Search;
  readonly PlusIcon = Plus;
  readonly FileTextIcon = FileText;
  readonly ClockIcon = Clock;
  readonly WrenchIcon = Wrench;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly CarIcon = Car;
  readonly CheckCircleIcon = CheckCircle;
  readonly XIcon = X;
  readonly EWorkOrderStatus = EWorkOrderStatus;

  // Filter States
  searchQuery = '';
  selectedStatus: EWorkOrderStatus = EWorkOrderStatus.ALL;
  selectedDate = '';
  myOnly = false;

  // Modal State

  statusCounts = {
    all: 0,
    awaitingApproval: 0,
    awaitingAssignment: 0,
    inProgress: 0,
    waitingQc: 0,
    qcApproved: 0,
  };

  /** KPI cards above the list (labels/counts unchanged; tones are theme-aware). */
  metrics(): { label: string; value: number; icon: typeof FileText; tone: string }[] {
    const c = this.statusCounts;
    return [
      { label: 'ทั้งหมด', value: c.all, icon: FileText, tone: 'bg-primary-soft text-primary-emphasis' },
      { label: 'รอลูกค้าอนุมัติ', value: c.awaitingApproval, icon: Clock, tone: 'bg-amber-50 text-amber-700' },
      { label: 'รอมอบหมายงาน', value: c.awaitingAssignment, icon: Clock, tone: 'bg-blue-50 text-blue-700' },
      { label: 'กำลังซ่อม', value: c.inProgress, icon: Wrench, tone: 'bg-purple-50 text-purple-700' },
      { label: 'รอตรวจ QC', value: c.waitingQc, icon: ShieldCheck, tone: 'bg-violet-50 text-violet-700' },
      { label: 'QC ผ่าน', value: c.qcApproved, icon: CheckCircle, tone: 'bg-emerald-50 text-emerald-700' },
    ];
  }

  selectedOrderForPrint: IWorkOrder | null = null;
  currentDate = new Date();

  private readonly searchSubject = new Subject<string>();
  private readonly destroy$ = new Subject<void>();
  private latestFetchId = 0;

  isLoading: boolean = false;
  isCreateModalOpen: boolean = false;
  customerVehicles: ICustomerVehicle[] = [];
  isLoadingVehicles = false;
  vehicleIdToSelect: string | null = null;
  appointmentContext: IAppointment | null = null;
  appointmentContextError = '';
  users: UserList[] = [];
  isLoadingUsers = false;
  private appointmentIdToLink = '';
  private appointmentLoadRequest = 0;

  private vehicleCreateWindow: Window | null = null;
  private readonly vehicleCreatedMessageHandler = (event: MessageEvent) => {
    if (
      event.origin !== window.location.origin ||
      event.data?.type !== 'customer-vehicle-created'
    ) {
      return;
    }

    void this.refreshVehiclesAndSelect(event.data);
  };
  private readonly windowFocusHandler = () => {
    if (this.isCreateModalOpen && this.vehicleCreateWindow) {
      void this.loadCustomerVehicles();
    }
  };

  constructor(
    private readonly workOrderService: WorkOrderService,
    private readonly cdr: ChangeDetectorRef,
    private readonly router: Router,
    private route: ActivatedRoute,
    private loadingBarService: LoadingBarService,
    private modalCommonService: ModalCommonService,
    private vehicleManagementService: VehicleManagementService,
    private userManagementService: UserManagementService,
    private readonly appointmentService: AppointmentService,
    private readonly permissionService: PermissionService,
  ) {}

  get canNotifyCustomer(): boolean {
    return this.permissionService.isNotifyCustomer;
  }

  /** Only roles that manage appointments can fix a wrong plate on the appointment. */
  /** The "my work orders" filter. */
  get canFilterMyWorkOrders(): boolean {
    return this.permissionService.isViewMyWorkOrders;
  }

  get canEditAppointment(): boolean {
    return this.permissionService.isManageAppointments;
  }

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    window.addEventListener('message', this.vehicleCreatedMessageHandler);
    window.addEventListener('focus', this.windowFocusHandler);
    void this.loadCustomerVehicles();
    void this.loadAdvisorUsers();
    await this.initializePermissions();
    this.searchSubject
      .pipe(debounceTime(500), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page = 1;
        this.updateQueryParams();
      });
  }

  private async initializePermissions() {
    try {
      // this.permissions = await this.permissionService.permissions();
      // this.isViewUserList = this.permissionService.isViewUserList;
      // this.isResetPassword = this.permissionService.isResetPassword;
      // if (!this.isViewUserList) {
      //   this.router.navigate(['/not-found']);
      // } else {
      this.route.queryParams.subscribe((params) => {
        this.updateStateFromQueryParams(params);
        void this.fetchWorkOrders();
        this.consumeVehicleCreateRequest(params);
      });
      // }
    } catch (error) {
      // const errorObject = error as { message: string };
      // if (errorObject.message !== '504') {
      //   this.handleCommonError();
      // }
    }
  }

  private updateStateFromQueryParams(params: {
    [key: string]: string | null;
  }): void {
    this.page = this.readPositiveNumber(params['page'], 1);
    this.limit = this.readPositiveNumber(params['limit'], 10);

    this.sortList = params['sort'] || '';
    this.searchQuery = params['search'] || '';
    this.selectedDate = params['date'] || '';
    this.myOnly = this.canFilterMyWorkOrders && params['myOnly'] === 'true';
    const appointmentId = params['appointmentId'] || '';
    if (appointmentId !== this.appointmentIdToLink) {
      this.appointmentIdToLink = appointmentId;
      this.appointmentContext = null;
      this.appointmentContextError = '';
      this.vehicleIdToSelect = null;
      if (appointmentId) void this.loadAppointmentContext(appointmentId);
    }

    this.selectedStatus =
      (params['status'] as EWorkOrderStatus) || EWorkOrderStatus.ALL;
  }

  private updateQueryParams(): void {
    const queryParams: Record<string, string | number | null> = {
      page: this.page,
      limit: this.limit,
      search: this.searchQuery.trim() || null,
      status:
        this.selectedStatus !== EWorkOrderStatus.ALL
          ? this.selectedStatus
          : null,
      date: this.selectedDate || null,
      myOnly: this.canFilterMyWorkOrders && this.myOnly ? 'true' : null,
      sort: this.sortList || null,
    };

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  onSearchInput(value: string): void {
    this.searchSubject.next(value.trim());
  }

  onSearch(): void {
    this.page = 1;
    this.updateQueryParams();
  }

  ngOnDestroy(): void {
    window.removeEventListener('message', this.vehicleCreatedMessageHandler);
    window.removeEventListener('focus', this.windowFocusHandler);
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Status
   */
  onStatusChange(): void {
    this.page = 1;
    this.updateQueryParams();
  }

  /**
   * Date
   */
  onDateChange(): void {
    this.page = 1;
    this.updateQueryParams();
  }

  onMyOnlyChange(): void {
    this.page = 1;
    this.updateQueryParams();
  }

  onPageChange(e: any): void {
    this.page = e.page;
    this.limit = e.pageSize;
    this.updateQueryParams();
  }

  async fetchWorkOrders(): Promise<void> {
    const fetchId = ++this.latestFetchId;
    this.isLoading = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const params: IWorkOrderQuery = {
        page: this.page,
        limit: this.limit,
        sort: this.sortList || undefined,
        search: this.searchQuery.trim() || undefined,
        status:
          this.selectedStatus === EWorkOrderStatus.ALL
            ? undefined
            : this.selectedStatus,
        date: this.selectedDate || undefined,
        myOnly: this.canFilterMyWorkOrders ? this.myOnly : undefined,
      };

      const response = await this.workOrderService.getListWorkOrder(params);

      // A previous request can finish after a newer filter has been selected.
      if (fetchId !== this.latestFetchId) return;

      if (
        response.resultCode === RESPONSE.SUCCESS ||
        response.resultCode === RESPONSE.CREATED
      ) {
        this.workOrders = response.resultData;
        console.log(this.workOrders);
        this.calculateMetrics();
      } else {
        this.handleFailResponse();
      }
    } catch (error) {
      if (fetchId === this.latestFetchId) {
        console.error('Error fetching work orders:', error);
      }
    } finally {
      if (fetchId === this.latestFetchId) {
        this.isLoading = false;
        loader.complete();
      }
    }
  }

  calculateMetrics(): void {
    this.statusCounts = {
      all: this.workOrders.data.length,

      awaitingApproval: this.workOrders.data.filter(
        (workOrder) => workOrder.status === EWorkOrderStatus.WAITING_APPROVAL,
      ).length,

      awaitingAssignment: this.workOrders.data.filter(
        (workOrder) => workOrder.status === EWorkOrderStatus.WAITING_ASSIGNMENT,
      ).length,

      inProgress: this.workOrders.data.filter(
        (workOrder) => workOrder.status === EWorkOrderStatus.IN_PROGRESS,
      ).length,

      waitingQc: this.workOrders.data.filter(
        (workOrder) => workOrder.status === EWorkOrderStatus.WAITING_QC,
      ).length,

      qcApproved: this.workOrders.data.filter(
        (workOrder) => workOrder.status === EWorkOrderStatus.QC_APPROVED,
      ).length,
    };
  }

  openCreateModal(vehicleId: string | null = null): void {
    this.vehicleIdToSelect = vehicleId;
    this.isCreateModalOpen = true;
  }

  closeCreateModal(): void {
    this.isCreateModalOpen = false;
  }

  async loadCustomerVehicles(): Promise<void> {
    if (this.isLoadingVehicles) return;

    this.isLoadingVehicles = true;
    try {
      this.customerVehicles =
        await this.vehicleManagementService.getAllCustomerVehicles();
      this.syncAppointmentVehicleSelection();
    } catch (error) {
      console.error('Error fetching customer vehicles:', error);
      this.customerVehicles = [];
    } finally {
      this.isLoadingVehicles = false;
      this.cdr.detectChanges();
    }
  }

  async loadAdvisorUsers(): Promise<void> {
    this.isLoadingUsers = true;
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
      this.users = [...usersById.values()];
    } catch (error) {
      console.error('Error fetching advisor users:', error);
      this.users = [];
    } finally {
      this.isLoadingUsers = false;
      this.cdr.detectChanges();
    }
  }

  openCustomerVehicleCreate(): void {
    if (this.vehicleCreateWindow && !this.vehicleCreateWindow.closed) {
      this.vehicleCreateWindow.focus();
      return;
    }

    // From an appointment, the vehicle form loads the appointment itself and locks the
    // plate and province to it, so the new vehicle always matches the work order.
    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/portal/vehicle/create'], {
        queryParams: this.appointmentContext ? { appointmentId: this.appointmentContext.id } : {},
      }),
    );

    this.vehicleCreateWindow = window.open(
      url,
      'create-customer-vehicle',
      'popup,width=1280,height=900,resizable=yes,scrollbars=yes',
    );
    if (!this.vehicleCreateWindow) {
      this.modalCommonService.open({
        type: 'alert',
        title: 'เปิดหน้าสร้างรถไม่สำเร็จ',
        subtitle: 'กรุณาอนุญาต popup ของเว็บไซต์ แล้วลองใหม่อีกครั้ง',
        buttonText: 'เข้าใจแล้ว',
      });
      return;
    }

    this.vehicleCreateWindow.focus();
  }

  private async refreshVehiclesAndSelect(createdVehicle: {
    licensePlate?: string;
    province?: string;
  }): Promise<void> {
    await this.loadCustomerVehicles();

    // From an appointment the selection always follows the appointment's vehicle.
    if (this.appointmentContext) {
      this.syncAppointmentVehicleSelection();
      this.cdr.detectChanges();
      return;
    }

    const created = this.customerVehicles.find(
      (vehicle) =>
        normalizePlateKey(vehicle.licensePlate) === normalizePlateKey(createdVehicle.licensePlate) &&
        normalizeProvinceKey(vehicle.province) === normalizeProvinceKey(createdVehicle.province),
    );

    this.vehicleIdToSelect = created?._id ?? null;
    this.cdr.detectChanges();
  }

  private async loadAppointmentContext(appointmentId: string): Promise<void> {
    const requestId = ++this.appointmentLoadRequest;

    try {
      const response = await this.appointmentService.getAppointmentById(appointmentId);
      if (requestId !== this.appointmentLoadRequest || this.appointmentIdToLink !== appointmentId) return;

      if (response.resultCode === RESPONSE.SUCCESS || response.resultCode === RESPONSE.CREATED) {
        this.appointmentContext = response.resultData;
        this.syncAppointmentVehicleSelection();
      } else {
        this.appointmentContextError = response.developerMessage || 'โหลดรายละเอียดนัดหมายไม่สำเร็จ';
      }
    } catch (error) {
      console.error('Error loading appointment for work order:', error);
      if (requestId === this.appointmentLoadRequest && this.appointmentIdToLink === appointmentId) {
        this.appointmentContextError = 'โหลดรายละเอียดนัดหมายไม่สำเร็จ ระบบจะยังตรวจสอบทะเบียนอีกครั้งก่อนสร้างใบงาน';
      }
    } finally {
      if (requestId === this.appointmentLoadRequest && this.appointmentIdToLink === appointmentId) {
        if (!this.isCreateModalOpen) this.openCreateModal(this.vehicleIdToSelect);
        this.cdr.detectChanges();
      }
    }
  }

  private syncAppointmentVehicleSelection(): void {
    const appointment = this.appointmentContext;
    if (!appointment || !this.customerVehicles.length) return;

    const matches = this.customerVehicles.filter((vehicle) =>
      matchesAppointmentVehicle(vehicle, appointment),
    );
    this.vehicleIdToSelect = matches.length === 1 ? matches[0]._id : null;
  }

  /** The appointment's plate is wrong: fix it on the home calendar, then create the work order again. */
  openAppointmentForEdit(): void {
    if (!this.appointmentContext || !this.canEditAppointment) return;
    void this.router.navigate(['/portal/landing'], {
      queryParams: { editAppointmentId: this.appointmentContext.id },
    });
  }

  async handleCreateWorkOrder(
    formData: ICreateWorkOrderRequest,
  ): Promise<void> {
    try {
      const response = this.appointmentIdToLink
        ? await this.appointmentService.createWorkOrder(this.appointmentIdToLink, formData)
        : await this.workOrderService.createWorkOrder(formData);

      if (
        response.resultCode === RESPONSE.SUCCESS ||
        response.resultCode === RESPONSE.CREATED
      ) {
        const isMileageSynced = await this.syncVehicleMileage(formData);
        if (this.appointmentIdToLink) {
          this.appointmentIdToLink = '';
          this.appointmentContext = null;
          this.appointmentContextError = '';
          this.vehicleIdToSelect = null;
          await this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { appointmentId: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        }
        this.closeCreateModal();
        if (isMileageSynced) {
          this.handleCommonSuccess();
        } else {
          this.handleMileageSyncWarning();
        }
        await this.fetchWorkOrders();
      } else {
        this.handleFailResponse();
      }
    } catch (error) {
      console.error('Error creating work order:', error);
      this.handleFailResponse();
    }
  }

  /**
   * A work order stores the mileage at check-in, while the customer-vehicle
   * record is the source for the vehicle's current odometer display. Keep the
   * latter in sync only when the form supplied a valid mileage value.
   */
  private async syncVehicleMileage(
    formData: ICreateWorkOrderRequest,
  ): Promise<boolean> {
    const mileage = this.toMileageString(formData.mileage);
    if (mileage === undefined) return true;

    const vehicle = this.customerVehicles.find(
      (item) => item._id === formData.vehicleId,
    );
    if (!vehicle) {
      console.error('Unable to find the selected vehicle to update its mileage');
      return false;
    }

    try {
      const response =
        await this.vehicleManagementService.updateCustomerVehicleDetail(
          { mileage },
          vehicle.licensePlate,
          vehicle.province,
        );

      return (
        response.resultCode === RESPONSE.SUCCESS ||
        response.resultCode === RESPONSE.CREATED
      );
    } catch (error) {
      console.error('Error updating vehicle mileage:', error);
      return false;
    }
  }

  private toMileageString(value: unknown): string | undefined {
    if (
      value === null ||
      value === undefined ||
      (typeof value === 'string' && value.trim() === '')
    ) {
      return undefined;
    }

    const mileage = Number(value);
    return Number.isFinite(mileage) && mileage >= 0
      ? String(mileage)
      : undefined;
  }

  handleViewDetail(order: IWorkOrder): void {
    const workOrderNo = order.workOrderNo;
    this.router.navigate(['/portal/repair/work-orders', workOrderNo]);
  }

  async handleNotifyCustomer(order: IWorkOrder): Promise<void> {
    if (!this.canNotifyCustomer) return;
    try {
      const response = await this.workOrderService.recordCustomerPhoneContact(order.workOrderNo);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.modalCommonService.open({
          type: 'error',
          title: 'บันทึกการโทรไม่สำเร็จ',
          subtitle: response.developerMessage || 'ไม่สามารถบันทึกประวัติการโทรได้',
          buttonText: 'ยืนยัน',
        });
        return;
      }

      const current = this.workOrders?.data?.find((item) => item.workOrderNo === order.workOrderNo);
      if (current) current.customerContactLogs = response.resultData.customerContactLogs;
      this.modalCommonService.open({
        type: 'success',
        title: 'บันทึกการโทรแล้ว',
        subtitle: `บันทึกว่าโทรแจ้งลูกค้าสำหรับใบงาน ${order.workOrderNo} เรียบร้อยแล้ว`,
        buttonText: 'ยืนยัน',
      });
    } catch (error) {
      console.error('Failed to record customer phone contact:', error);
      this.modalCommonService.open({
        type: 'error',
        title: 'บันทึกการโทรไม่สำเร็จ',
        subtitle: 'ไม่สามารถบันทึกประวัติการโทรได้ โปรดลองใหม่อีกครั้ง',
        buttonText: 'ยืนยัน',
      });
    }
  }

  trackByWorkOrderId(index: number, item: IWorkOrder): string {
    return item._id;
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.selectedStatus = EWorkOrderStatus.ALL;
    this.selectedDate = '';
    this.myOnly = false;
    this.page = 1;

    this.updateQueryParams();
  }

  private handleCommonSuccess() {
    this.modalCommonService.open({
      type: 'success',
      title: 'สร้างใบแจ้งซ่อมสำเร็จ',
      subtitle: 'คุณได้สร้างใบแจ้งซ่อมของลูกค้าเรียบร้อยแล้ว',
      buttonText: 'ยืนยัน',
    });
  }

  private handleMileageSyncWarning() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'สร้างใบแจ้งซ่อมสำเร็จ',
      subtitle:
        'แต่ยังอัปเดตเลขไมล์ของรถไม่สำเร็จ กรุณาแก้ไขเลขไมล์ในข้อมูลรถอีกครั้ง',
      buttonText: 'เข้าใจแล้ว',
    });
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

  private consumeVehicleCreateRequest(params: {
    [key: string]: string | null;
  }): void {
    if (params['openCreate'] !== 'true') return;

    this.openCreateModal(params['vehicleId'] || null);
    this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        openCreate: null,
        vehicleId: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  handlePrintOrder(order: IWorkOrder): void {
    this.selectedOrderForPrint = order;
    this.currentDate = new Date();

    this.cdr.detectChanges();

    const afterPrintHandler = (): void => {
      this.selectedOrderForPrint = null;
      this.cdr.detectChanges();
      window.removeEventListener('afterprint', afterPrintHandler);
    };

    window.addEventListener('afterprint', afterPrintHandler);

    requestAnimationFrame(() => {
      window.print();
    });
  }

  private readPositiveNumber(value: string | null, fallback: number): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
