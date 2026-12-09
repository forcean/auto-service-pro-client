import { Component, OnInit, Optional } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CalendarOptions } from '@fullcalendar/angular';
import breezyTheme from '@fullcalendar/angular/themes/breezy';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import listPlugin from '@fullcalendar/angular/list';
import timeGridPlugin from '@fullcalendar/angular/timegrid';
import thLocale from 'fullcalendar/locales/th';
import {
  DateSelectInfo,
  DatesSetInfo,
  EventClickInfo,
  EventDropInfo,
  EventInput,
  EventResizeDoneInfo,
} from 'fullcalendar';

import { RESPONSE } from '../../shared/enum/response.enum';
import {
  AppointmentNotificationStatus,
  AppointmentStatus,
  AppointmentType,
  IAppointment,
  ICreateAppointmentRequest,
  IUpdateAppointmentRequest,
} from '../../shared/interface/appointment.interface';
import { AppointmentService } from '../../shared/services/appointment.service';
import { ToastService } from '../../shared/services/toast.service';
import { IProvince, PROVINCES } from '../../shared/constant/province.constant';
import { ICustomerVehicle } from '../../shared/interface/table-vehicle.interface';
import { IAppointmentFormModel } from '../../shared/components/appointment-modal/appointment-modal.component';
import { VehicleManagementService } from '../../shared/services/vehicle-management.service';
import { IWeatherSnapshot, WeatherService } from '../../shared/services/weather.service';
import { HomeWorkspaceTone, IHomeDashboard } from '../../shared/interface/operations.interface';
import { OperationsService } from '../../shared/services/operations.service';
import { HandleTokenService } from '../../core/services/handle-token-service/handle-token.service';
import { PermissionService } from '../../shared/services/permission.service';

type AppointmentForm = IAppointmentFormModel;


@Component({
  selector: 'app-landing',
  standalone: false,
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
})
export class LandingComponent implements OnInit {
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

  readonly statusLabels: Record<AppointmentStatus, string> = {
    BOOKED: 'นัดหมาย',
    CHECKED_IN: 'เช็กอินแล้ว',
    COMPLETED: 'เสร็จสิ้น',
    NO_SHOW: 'ไม่มาตามนัด',
    CANCELLED: 'ยกเลิก',
  };

  readonly notificationLabels: Record<AppointmentNotificationStatus, string> = {
    NOT_NOTIFIED: 'ยังไม่ได้แจ้ง',
    CALLED: 'โทรแจ้งแล้ว',
    MESSAGE_SENT: 'ส่งข้อความแล้ว',
  };

  calendarOptions: CalendarOptions = this.createCalendarOptions();
  appointments: IAppointment[] = [];
  todayQueueAppointments: IAppointment[] = [];
  calendarEvents: EventInput[] = [];
  isLoading = false;
  isSaving = false;
  isModalOpen = false;
  showAdvancedFields = false;
  editingAppointment: IAppointment | null = null;
  appointmentForm: AppointmentForm = this.createEmptyForm();
  readonly provinces: IProvince[] = PROVINCES;
  readonly durationPresets = [15, 30, 60, 90, 120, 180];
  vehicleLookupState: 'idle' | 'loading' | 'found' | 'not-found' | 'error' = 'idle';
  vehicleLookupMessage = '';
  vehicleSuggestions: ICustomerVehicle[] = [];
  isVehicleSearchLoading = false;
  weather: IWeatherSnapshot | null = null;
  isWeatherLoading = false;
  readonly weatherLocationLabel = 'กรุงเทพมหานคร';
  homeDashboard: IHomeDashboard | null = null;
  isHomeDashboardLoading = false;

  private visibleRange: { from: string; to: string } | null = null;
  private vehicleSearchTimer: ReturnType<typeof setTimeout> | null = null;
  private vehicleSearchRequestId = 0;

  constructor(
    private readonly appointmentService: AppointmentService,
    private readonly toastService: ToastService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    @Optional() private readonly vehicleManagementService?: VehicleManagementService,
    @Optional() private readonly weatherService?: WeatherService,
    @Optional() private readonly operationsService?: OperationsService,
    @Optional() private readonly handleTokenService?: HandleTokenService,
    @Optional() private readonly permissionService?: PermissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (this.permissionService && !(await this.permissionService.loadPage())) return;
    this.calendarOptions = {
      ...this.calendarOptions,
      selectable: this.canManageAppointments,
      editable: this.canManageAppointments,
      eventDurationEditable: this.canManageAppointments,
    };
    void this.loadWeather();
    void this.loadHomeDashboard();
    this.route.queryParamMap.subscribe((params) => {
      const editAppointmentId = params.get('editAppointmentId')?.trim();
      if (editAppointmentId && this.canManageAppointments) void this.openAppointmentById(editAppointmentId);

      const workOrderNo = params.get('pickupWorkOrderNo')?.trim();
      if (!workOrderNo || !this.canManageAppointments) return;

      this.openNewAppointment('VEHICLE_PICKUP');
      this.appointmentForm.workOrderNo = workOrderNo;
      this.showAdvancedFields = true;
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { pickupWorkOrderNo: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  get greetingMessage(): string {
    const hour = new Date().getHours();
    if (hour < 12) return '🌅 สวัสดีตอนเช้า';
    if (hour < 17) return '☀️ สวัสดีตอนบ่าย';
    return '🌙 สวัสดีตอนเย็น';
  }

  /** Signed-in user's name for the greeting; empty when the token has none. */
  get displayName(): string {
    return this.handleTokenService?.getUsername?.() ?? '';
  }

  get todayDateFormatted(): string {
    return new Intl.DateTimeFormat('th-TH', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Bangkok',
    }).format(new Date());
  }

  get totalTodayActive(): number {
    return this.homeDashboard?.shared?.appointments?.scheduledTotal ?? this.todaysAppointments.length;
  }

  get canManageAppointments(): boolean {
    return this.permissionService?.isManageAppointments ?? false;
  }

  get canViewAppointments(): boolean {
    return this.permissionService?.isViewAppointments ?? false;
  }

  get canReadWarrantyClaims(): boolean {
    return this.permissionService?.isViewWarrantyClaims ?? false;
  }

  dashboardToneClass(tone: HomeWorkspaceTone): string {
    return {
      slate: 'border-line bg-surface-muted text-content-secondary',
      sky: 'border-info/25 bg-info-soft text-info',
      amber: 'border-warning/25 bg-warning-soft text-warning',
      rose: 'border-danger/25 bg-danger-soft text-danger',
      emerald: 'border-success/25 bg-success-soft text-success',
      violet: 'border-violet-200 bg-violet-50 text-violet-700',
    }[tone];
  }

  get todaysAppointments(): IAppointment[] {
    return this.todayQueueAppointments
      .filter((appointment) => appointment.status !== 'CANCELLED')
      .sort((a, b) => new Date(a.appointmentAt).getTime() - new Date(b.appointmentAt).getTime());
  }

  get todaysCustomerAppointments(): IAppointment[] {
    return this.todaysAppointments.filter(
      (appointment) => this.getAppointmentType(appointment) === 'CUSTOMER_APPOINTMENT',
    );
  }

  get todaysPickups(): IAppointment[] {
    return this.todaysAppointments.filter(
      (appointment) => this.getAppointmentType(appointment) === 'VEHICLE_PICKUP',
    );
  }

  get todaysCustomerSchedules(): IAppointment[] {
    return this.todaysAppointments.filter(
      (appointment) => this.getAppointmentType(appointment) !== 'VEHICLE_DROPOFF',
    );
  }

  get waitingForCheckIn(): IAppointment[] {
    return this.todaysAppointments.filter(
      (appointment) =>
        this.getAppointmentType(appointment) === 'VEHICLE_DROPOFF' &&
        appointment.status === 'BOOKED',
    );
  }

  get checkedInQueue(): IAppointment[] {
    return this.todaysAppointments
      .filter((appointment) => appointment.status === 'CHECKED_IN')
      .filter((appointment) => this.getAppointmentType(appointment) === 'VEHICLE_DROPOFF')
      .sort((a, b) => (a.queueNumber ?? Number.MAX_SAFE_INTEGER) - (b.queueNumber ?? Number.MAX_SAFE_INTEGER));
  }

  get todayKey(): string {
    return this.getBangkokDay(new Date());
  }

  openNewAppointment(type: AppointmentType = 'VEHICLE_DROPOFF'): void {
    if (!this.canManageAppointments) return;
    this.editingAppointment = null;
    this.showAdvancedFields = false;
    this.appointmentForm = {
      ...this.createEmptyForm(),
      appointmentType: type,
    };
    this.onAppointmentTypeChanged();
    this.resetVehicleLookup();
    this.isModalOpen = true;
  }

  /** Opened from the work order form when the appointment's plate has to be corrected. */
  private async openAppointmentById(appointmentId: string): Promise<void> {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { editAppointmentId: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    try {
      const response = await this.appointmentService.getAppointmentById(appointmentId);
      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.toastService.error(response.developerMessage || 'โหลดนัดหมายไม่สำเร็จ');
        return;
      }
      this.openEditAppointment(response.resultData);
      this.showAdvancedFields = true;
    } catch (error) {
      console.error(error);
      this.toastService.error('โหลดนัดหมายไม่สำเร็จ กรุณาลองใหม่');
    }
  }

  openEditAppointment(appointment: IAppointment): void {
    if (!this.canManageAppointments) return;
    this.editingAppointment = appointment;
    this.showAdvancedFields = false;
    this.appointmentForm = {
      appointmentType: this.getAppointmentType(appointment),
      customerName: appointment.customerName,
      phoneNumber: appointment.phoneNumber ?? '',
      licensePlate: appointment.licensePlate ?? '',
      province: this.normalizeProvinceCode(appointment.province) ?? appointment.province ?? '',
      serviceType: appointment.serviceType,
      appointmentAt: this.toDateTimeLocalValue(appointment.appointmentAt),
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      notificationStatus: appointment.notificationStatus,
      workOrderNo: appointment.workOrderNo ?? '',
      note: appointment.note ?? '',
      vehicleId: appointment.vehicleId,
    };
    this.resetVehicleLookup();
    this.isModalOpen = true;
  }

  closeAppointmentModal(force = false): void {
    if (this.isSaving && !force) return;
    this.isModalOpen = false;
    this.showAdvancedFields = false;
    this.editingAppointment = null;
    this.resetVehicleLookup();
  }

  toggleAdvancedFields(): void {
    this.showAdvancedFields = !this.showAdvancedFields;
  }

  get durationHoursPart(): number {
    return Math.floor(Number(this.appointmentForm.durationMinutes || 0) / 60);
  }

  get durationRemainderPart(): number {
    return Number(this.appointmentForm.durationMinutes || 0) % 60;
  }

  setDurationParts(hours: unknown, minutes: unknown): void {
    const hoursValue = this.toSafeNumber(hours, 0);
    const minutesValue = Math.min(59, Math.max(0, this.toSafeNumber(minutes, 0)));
    this.appointmentForm.durationMinutes = Math.max(15, hoursValue * 60 + minutesValue);
  }

  setDurationPreset(minutes: number): void {
    this.appointmentForm.durationMinutes = minutes;
  }

  formatDuration(minutes: number): string {
    const value = Math.max(0, Number(minutes) || 0);
    const hours = Math.floor(value / 60);
    const remainder = value % 60;
    if (!hours) return `${remainder} นาที`;
    if (!remainder) return `${hours} ชั่วโมง`;
    return `${hours} ชั่วโมง ${remainder} นาที`;
  }

  formatDurationShort(minutes: number): string {
    const value = Math.max(0, Number(minutes) || 0);
    const hours = Math.floor(value / 60);
    const remainder = value % 60;
    if (!hours) return `${remainder} นาที`;
    if (!remainder) return `${hours} ชม.`;
    return `${hours} ชม. ${remainder} นาที`;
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
        this.vehicleLookupMessage = this.appointmentForm.appointmentType === 'VEHICLE_PICKUP'
          ? 'ไม่พบทะเบียนในระบบ — นัดรับรถต้องใช้ทะเบียนที่ตรงกับใบงาน'
          : 'ไม่พบทะเบียนในระบบ สามารถบันทึกนัดหมายต่อได้';
        return;
      }

      const vehicle = response.resultData;
      this.appointmentForm.vehicleId = vehicle._id;
      this.appointmentForm.province = this.normalizeProvinceCode(vehicle.province) || province;
      if (!this.appointmentForm.customerName.trim()) {
        this.appointmentForm.customerName = `${vehicle.firstname} ${vehicle.lastname}`.trim();
      }
      if (!this.appointmentForm.phoneNumber.trim()) {
        this.appointmentForm.phoneNumber = vehicle.phoneNumber;
      }
      this.vehicleLookupState = 'found';
      this.vehicleLookupMessage = `พบรถของ ${this.appointmentForm.customerName || 'ลูกค้าในระบบ'}`;
    } catch {
      this.appointmentForm.vehicleId = undefined;
      this.vehicleLookupState = 'error';
      this.vehicleLookupMessage = this.appointmentForm.appointmentType === 'VEHICLE_PICKUP'
        ? 'ค้นข้อมูลรถไม่สำเร็จ — นัดรับรถต้องตรวจสอบรถกับใบงาน'
        : 'ค้นข้อมูลรถไม่สำเร็จ แต่ยังบันทึกนัดหมายได้';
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

    this.vehicleSearchTimer = setTimeout(() => {
      void this.searchVehicleSuggestions(licensePlate);
    }, 250);
  }

  selectVehicleSuggestion(vehicle: ICustomerVehicle): void {
    if (this.vehicleSearchTimer) {
      clearTimeout(this.vehicleSearchTimer);
      this.vehicleSearchTimer = null;
    }
    this.vehicleSearchRequestId += 1;
    this.appointmentForm.licensePlate = vehicle.licensePlate;
    this.appointmentForm.province = this.normalizeProvinceCode(vehicle.province) ?? vehicle.province;
    this.appointmentForm.vehicleId = vehicle._id;
    if (!this.appointmentForm.customerName.trim()) {
      this.appointmentForm.customerName = `${vehicle.firstname} ${vehicle.lastname}`.trim();
    }
    if (!this.appointmentForm.phoneNumber.trim()) {
      this.appointmentForm.phoneNumber = vehicle.phoneNumber;
    }
    this.vehicleSuggestions = [];
    this.vehicleLookupState = 'found';
    this.vehicleLookupMessage = `พบรถของ ${this.appointmentForm.customerName || 'ลูกค้าในระบบ'}`;
  }

  getWeatherLabel(code: number): string {
    if (code === 0) return 'ท้องฟ้าแจ่มใส';
    if ([1, 2, 3].includes(code)) return 'มีเมฆบางส่วน';
    if ([45, 48].includes(code)) return 'มีหมอก';
    if ([51, 53, 55, 56, 57].includes(code)) return 'มีฝนละออง';
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'มีฝน';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'มีหิมะ';
    if ([95, 96, 99].includes(code)) return 'มีพายุฝนฟ้าคะนอง';
    return 'สภาพอากาศปัจจุบัน';
  }

  private async loadWeather(): Promise<void> {
    if (!this.weatherService) return;
    this.isWeatherLoading = true;
    try {
      this.weather = await this.weatherService.getCurrent(13.7563, 100.5018);
    } catch {
      // Weather is supplementary; never block the appointment calendar when it is unavailable.
      this.weather = null;
    } finally {
      this.isWeatherLoading = false;
    }
  }

  private async loadHomeDashboard(): Promise<void> {
    if (!this.operationsService) return;
    this.isHomeDashboardLoading = true;
    try {
      const response = await this.operationsService.getHomeDashboard();
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.homeDashboard = response.resultData;
      }
    } catch {
      // The appointment board must stay usable when the summary is unavailable.
    } finally {
      this.isHomeDashboardLoading = false;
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

  private normalizeProvinceCode(value: string | undefined): string | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    return this.provinces.find((province) =>
      province.code.toLowerCase() === normalized || province.nameTH.toLowerCase() === normalized,
    )?.code;
  }

  private toSafeNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback;
  }

  async saveAppointment(): Promise<void> {
    if (!this.canManageAppointments) return;
    if (!this.isValidForm()) {
      this.toastService.warning(
        this.appointmentForm.appointmentType === 'VEHICLE_PICKUP'
          ? 'นัดรับรถต้องระบุทะเบียนรถและเลขที่ใบงานด้วย'
          : 'กรอกชื่อลูกค้า เบอร์โทร ประเภทบริการ และวันนัดให้ครบ',
      );
      return;
    }

    const appointmentAt = new Date(this.appointmentForm.appointmentAt);
    if (Number.isNaN(appointmentAt.getTime())) {
      this.toastService.warning('วันและเวลานัดไม่ถูกต้อง');
      return;
    }

    this.isSaving = true;
    try {
      let response;
      if (this.editingAppointment) {
        const payload: IUpdateAppointmentRequest = {
          ...this.toCommonPayload(appointmentAt),
          status: this.appointmentForm.status,
        };
        response = await this.appointmentService.updateAppointment(this.editingAppointment.id, payload);
      } else {
        const payload: ICreateAppointmentRequest = this.toCommonPayload(appointmentAt);
        response = await this.appointmentService.createAppointment(payload);
      }

      if (response.resultCode !== RESPONSE.SUCCESS && response.resultCode !== RESPONSE.CREATED) {
        this.toastService.error(response.developerMessage || 'บันทึกนัดหมายไม่สำเร็จ');
        return;
      }

      this.upsertAppointment(response.resultData);
      void this.loadHomeDashboard();
      this.toastService.success(this.editingAppointment ? 'อัปเดตนัดหมายแล้ว' : 'เพิ่มนัดหมายแล้ว');
      this.closeAppointmentModal(true);
    } catch (error) {
      console.error(error);
      this.toastService.error('บันทึกนัดหมายไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  async checkIn(appointment: IAppointment): Promise<void> {
    if (
      !this.canManageAppointments ||
      appointment.status !== 'BOOKED' ||
      this.getAppointmentType(appointment) !== 'VEHICLE_DROPOFF'
    ) {
      return;
    }

    this.isSaving = true;
    try {
      const response = await this.appointmentService.checkInAppointment(appointment.id);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'เช็กอินไม่สำเร็จ');
        return;
      }

      this.upsertAppointment(response.resultData);
      void this.loadHomeDashboard();
      this.editingAppointment = response.resultData;
      this.appointmentForm.status = response.resultData.status;
      this.toastService.success(`เช็กอินแล้ว ได้คิวที่ ${response.resultData.queueNumber}`);
    } catch (error) {
      console.error(error);
      this.toastService.error('เช็กอินไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  openWorkOrderFromAppointment(appointment: IAppointment): void {
    if (!this.canManageAppointments) return;
    if (appointment.workOrderNo) {
      void this.router.navigate(['/portal/repair/work-orders', appointment.workOrderNo]);
      return;
    }
    void this.router.navigate(['/portal/repair/work-orders'], {
      queryParams: { appointmentId: appointment.id },
    });
  }

  async completePickup(appointment: IAppointment): Promise<void> {
    if (!this.canManageAppointments || appointment.status !== 'BOOKED' || !appointment.workOrderNo) return;
    this.isSaving = true;
    try {
      const response = await this.appointmentService.completePickup(appointment.id);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'ส่งมอบรถไม่สำเร็จ');
        return;
      }
      this.upsertAppointment(response.resultData);
      void this.loadHomeDashboard();
      this.toastService.success('ส่งมอบรถ ปิดใบงาน และบันทึกประวัติการซ่อมแล้ว');
      this.closeAppointmentModal(true);
    } catch (error) {
      console.error(error);
      this.toastService.error('ส่งมอบรถไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  formatAppointmentTime(value: Date | string | null | undefined): string {
    if (!value) return '';
    return new Intl.DateTimeFormat('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Bangkok',
    }).format(new Date(value));
  }

  formatAppointmentDate(value: string): string {
    return new Intl.DateTimeFormat('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Bangkok',
    }).format(new Date(value));
  }

  trackByAppointmentId(_: number, appointment: IAppointment): string {
    return appointment.id;
  }

  getEventAppointment(arg: { event: { extendedProps: Record<string, unknown> } }): IAppointment {
    return arg.event.extendedProps['appointment'] as IAppointment;
  }

  getEventBackground(arg: { event: { extendedProps: Record<string, unknown> } }): string {
    return this.getCalendarColors(this.getEventAppointment(arg)).background;
  }

  getEventTextColor(arg: { event: { extendedProps: Record<string, unknown> } }): string {
    return this.getCalendarColors(this.getEventAppointment(arg)).text;
  }

  getEventBorderColor(arg: { event: { extendedProps: Record<string, unknown> } }): string {
    return this.getCalendarColors(this.getEventAppointment(arg)).border;
  }

  private createCalendarOptions(): CalendarOptions {
    return {
      plugins: [breezyTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
      locales: [thLocale],
      locale: 'th',
      initialView: 'timeGridWeek',
      firstDay: 1,
      allDaySlot: false,
      selectable: true,
      editable: true,
      eventDurationEditable: true,
      nowIndicator: true,
      // Keep every possible booking time available. The fixed time-grid
      // viewport scrolls to opening time instead of stretching the page.
      height: 720,
      expandRows: false,
      slotMinTime: '00:00:00',
      slotMaxTime: '24:00:00',
      slotDuration: '00:30:00',
      scrollTime: '08:00:00',
      scrollTimeReset: false,
      dayMaxEvents: 3,
      // Month view otherwise renders timed events as a bare dot, which hides
      // the white event text against the day-cell background.
      eventDisplay: 'block',
      headerToolbar: {
        left: 'prev,next today',
        center: 'title',
        right: 'timeGridDay,timeGridWeek,dayGridMonth,listWeek',
      },
      select: (info) => this.handleDateSelect(info),
      datesSet: (info) => this.handleDatesSet(info),
      eventClick: (info) => this.handleEventClick(info),
      eventDrop: (info) => void this.handleEventTimeChange(info),
      eventResize: (info) => void this.handleEventTimeChange(info),
    };
  }

  private handleDateSelect(info: DateSelectInfo): void {
    if (!this.canManageAppointments) return;
    this.editingAppointment = null;
    this.showAdvancedFields = false;
    const start = new Date(info.start);
    if (info.allDay) start.setHours(9, 0, 0, 0);

    this.appointmentForm = {
      ...this.createEmptyForm(),
      appointmentAt: this.toDateTimeLocalValue(start),
      durationMinutes: info.allDay
        ? 30
        : Math.max(30, Math.round((info.end.getTime() - info.start.getTime()) / 60000)),
    };
    this.onAppointmentTypeChanged();
    this.isModalOpen = true;
  }

  private handleDatesSet(info: DatesSetInfo): void {
    if (!this.canViewAppointments) return;
    this.visibleRange = { from: info.start.toISOString(), to: info.end.toISOString() };
    void this.loadAppointments();
    void this.loadTodayQueue();
  }

  private handleEventClick(info: EventClickInfo): void {
    if (!this.canManageAppointments) return;
    const appointment = info.event.extendedProps['appointment'] as IAppointment | undefined;
    if (appointment) this.openEditAppointment(appointment);
  }

  private async handleEventTimeChange(info: EventDropInfo | EventResizeDoneInfo): Promise<void> {
    if (!this.canManageAppointments) {
      info.revert();
      return;
    }
    const appointment = info.event.extendedProps['appointment'] as IAppointment | undefined;
    if (!appointment || !info.event.start) {
      info.revert();
      return;
    }

    const durationMinutes = info.event.end
      ? Math.max(30, Math.round((info.event.end.getTime() - info.event.start.getTime()) / 60000))
      : appointment.durationMinutes;

    try {
      const response = await this.appointmentService.updateAppointment(appointment.id, {
        appointmentAt: info.event.start.toISOString(),
        durationMinutes,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        info.revert();
        this.toastService.error(response.developerMessage || 'ย้ายเวลานัดไม่สำเร็จ');
        return;
      }
      this.upsertAppointment(response.resultData);
      this.toastService.success('อัปเดตวันและเวลานัดแล้ว');
    } catch (error) {
      console.error(error);
      info.revert();
      this.toastService.error('ย้ายเวลานัดไม่สำเร็จ กรุณาลองใหม่');
    }
  }

  private async loadAppointments(): Promise<void> {
    if (!this.canViewAppointments || !this.visibleRange) return;

    this.isLoading = true;
    try {
      const response = await this.appointmentService.getAppointments(this.visibleRange);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error(response.developerMessage || 'โหลดตารางนัดหมายไม่สำเร็จ');
        return;
      }
      this.appointments = response.resultData ?? [];
      this.refreshCalendarEvents();
    } catch (error) {
      console.error(error);
      this.toastService.error('โหลดตารางนัดหมายไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isLoading = false;
    }
  }

  private async loadTodayQueue(): Promise<void> {
    if (!this.canViewAppointments) return;
    const start = new Date(`${this.todayKey}T00:00:00.000+07:00`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    try {
      const response = await this.appointmentService.getAppointments({
        from: start.toISOString(),
        to: end.toISOString(),
      });
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.todayQueueAppointments = response.resultData ?? [];
      }
    } catch (error) {
      console.error(error);
      // The calendar remains usable if only the secondary queue panel fails.
    }
  }

  private upsertAppointment(appointment: IAppointment): void {
    const index = this.appointments.findIndex((item) => item.id === appointment.id);
    this.appointments = index === -1
      ? [...this.appointments, appointment]
      : this.appointments.map((item) => (item.id === appointment.id ? appointment : item));

    const queueIndex = this.todayQueueAppointments.findIndex((item) => item.id === appointment.id);
    if (this.getBangkokDay(appointment.appointmentAt) === this.todayKey) {
      this.todayQueueAppointments = queueIndex === -1
        ? [...this.todayQueueAppointments, appointment]
        : this.todayQueueAppointments.map((item) => (item.id === appointment.id ? appointment : item));
    } else if (queueIndex !== -1) {
      this.todayQueueAppointments = this.todayQueueAppointments.filter((item) => item.id !== appointment.id);
    }
    this.refreshCalendarEvents();
  }

  private refreshCalendarEvents(): void {
    this.calendarEvents = this.appointments.map((appointment) => {
      const end = new Date(new Date(appointment.appointmentAt).getTime() + appointment.durationMinutes * 60000);
      const colors = this.getCalendarColors(appointment);
      const vehicle = [appointment.licensePlate, appointment.province].filter(Boolean).join(' ');
      return {
        id: appointment.id,
        title: `${vehicle ? `${vehicle} · ` : ''}${appointment.customerName}`,
        start: appointment.appointmentAt,
        end: end.toISOString(),
        backgroundColor: colors.background,
        borderColor: colors.border,
        textColor: colors.text,
        classNames: appointment.status === 'CANCELLED' ? ['is-cancelled'] : [],
        extendedProps: { appointment },
      };
    });
    this.calendarOptions = { ...this.calendarOptions, events: this.calendarEvents };
  }

  private toCommonPayload(appointmentAt: Date): ICreateAppointmentRequest {
    return {
      customerName: this.appointmentForm.customerName.trim(),
      phoneNumber: this.appointmentForm.phoneNumber.trim(),
      licensePlate: this.optionalText(this.appointmentForm.licensePlate),
      vehicleId: this.optionalText(this.appointmentForm.vehicleId),
      province: this.normalizeProvinceCode(this.appointmentForm.province),
      serviceType: this.appointmentForm.serviceType.trim(),
      appointmentType: this.appointmentForm.appointmentType,
      appointmentAt: appointmentAt.toISOString(),
      durationMinutes: Number(this.appointmentForm.durationMinutes),
      notificationStatus: this.appointmentForm.notificationStatus,
      workOrderNo: this.optionalText(this.appointmentForm.workOrderNo),
      note: this.optionalText(this.appointmentForm.note),
    };
  }

  private createEmptyForm(): AppointmentForm {
    const nextSlot = new Date();
    nextSlot.setMinutes(Math.ceil(nextSlot.getMinutes() / 30) * 30, 0, 0);
    if (nextSlot.getHours() < 8) nextSlot.setHours(9, 0, 0, 0);
    return {
      appointmentType: 'VEHICLE_DROPOFF',
      customerName: '', phoneNumber: '', licensePlate: '', province: '', serviceType: '',
      appointmentAt: this.toDateTimeLocalValue(nextSlot), durationMinutes: 30,
      status: 'BOOKED', notificationStatus: 'NOT_NOTIFIED', workOrderNo: '', note: '',
    };
  }

  private isValidForm(): boolean {
    const requiredFieldsValid = Boolean(
      this.appointmentForm.customerName.trim() &&
      this.appointmentForm.phoneNumber.trim() &&
      this.appointmentForm.serviceType.trim() &&
      this.appointmentForm.appointmentAt &&
      Number(this.appointmentForm.durationMinutes) >= 15,
    );
    if (!requiredFieldsValid) return false;
    if (this.appointmentForm.appointmentType !== 'VEHICLE_PICKUP') return true;
    return Boolean(
      this.appointmentForm.licensePlate.trim() &&
      this.appointmentForm.workOrderNo.trim(),
    );
  }

  private toDateTimeLocalValue(value: Date | string): string {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  private optionalText(value: string | undefined): string | undefined {
    return value?.trim() || undefined;
  }

  private getBangkokDay(value: Date | string): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(value));
    const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
    return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
  }

  onAppointmentTypeChanged(): void {
    const defaults: Record<AppointmentType, string> = {
      CUSTOMER_APPOINTMENT: 'นัดหมายเข้ารับบริการ',
      VEHICLE_DROPOFF: 'รับรถเข้าซ่อม',
      VEHICLE_PICKUP: 'ส่งมอบรถ',
    };
    const oldDefaults = Object.values(defaults);
    if (!this.appointmentForm.serviceType || oldDefaults.includes(this.appointmentForm.serviceType)) {
      this.appointmentForm.serviceType = defaults[this.appointmentForm.appointmentType];
    }
  }

  getAppointmentType(appointment: Pick<IAppointment, 'appointmentType'>): AppointmentType {
    return appointment.appointmentType ?? 'VEHICLE_DROPOFF';
  }

  getAppointmentTypeLabel(appointment: Pick<IAppointment, 'appointmentType'>): string {
    return this.appointmentTypeLabels[this.getAppointmentType(appointment)];
  }

  /**
   * Event colours as theme-aware CSS variables (semantic tokens for states,
   * bridged palette for the four appointment categories shown in the legend).
   */
  private getCalendarColors(appointment: IAppointment) {
    const type = this.getAppointmentType(appointment);
    const token = (name: string) => `rgb(var(--color-${name}))`;
    const palette = (family: string) => ({
      background: `rgb(var(--tw-${family}-50))`,
      border: `rgb(var(--tw-${family}-500))`,
      text: `rgb(var(--tw-${family}-800))`,
    });

    if (appointment.status === 'CANCELLED') {
      return { background: token('surface-muted'), border: token('border-strong'), text: token('text-muted') };
    }
    if (appointment.status === 'COMPLETED') {
      return { background: token('surface-muted'), border: token('text-muted'), text: token('text-secondary') };
    }
    if (appointment.status === 'NO_SHOW') {
      return { background: token('danger-soft'), border: token('danger'), text: token('danger') };
    }
    if (type === 'VEHICLE_DROPOFF' && appointment.status === 'CHECKED_IN') {
      return palette('cyan');
    }
    return {
      CUSTOMER_APPOINTMENT: palette('blue'),
      VEHICLE_DROPOFF: palette('amber'),
      VEHICLE_PICKUP: palette('violet'),
    }[type];
  }
}
