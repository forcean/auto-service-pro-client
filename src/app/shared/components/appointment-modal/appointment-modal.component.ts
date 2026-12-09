import { Component, EventEmitter, Input, Output } from '@angular/core';
import {
  AppointmentNotificationStatus,
  AppointmentStatus,
  AppointmentType,
  IAppointment,
} from '../../interface/appointment.interface';
import { IProvince, PROVINCES } from '../../constant/province.constant';
import { ICustomerVehicle } from '../../interface/table-vehicle.interface';
import { splitLicensePlate } from '../../utils/license-plate.util';

export interface IAppointmentFormModel {
  appointmentType: AppointmentType;
  customerName: string;
  phoneNumber: string;
  licensePlate: string;
  province: string;
  serviceType: string;
  appointmentAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  notificationStatus: AppointmentNotificationStatus;
  workOrderNo: string;
  note: string;
  vehicleId?: string;
}

@Component({
  selector: 'app-appointment-modal',
  standalone: false,
  templateUrl: './appointment-modal.component.html',
})
export class AppointmentModalComponent {
  @Input() isSaving = false;
  @Input() form!: IAppointmentFormModel;
  @Input() editingAppointment: IAppointment | null = null;
  /** When set, this modal is used for one appointment purpose only. */
  @Input() fixedAppointmentType: AppointmentType | null = null;
  @Input() appointmentTypeLabels: Record<AppointmentType, string> = {
    CUSTOMER_APPOINTMENT: 'นัดหมายลูกค้า',
    VEHICLE_DROPOFF: 'รับรถเข้า',
    VEHICLE_PICKUP: 'นัดลูกค้ารับรถ',
  };
  @Input() appointmentTypeDescriptions: Record<AppointmentType, string> = {
    CUSTOMER_APPOINTMENT: 'บันทึกนัดคุยหรือนัดเข้ารับบริการ ยังไม่ออกคิว',
    VEHICLE_DROPOFF: 'วันที่รถเข้ามาถึงอู่ แล้วเช็กอินเพื่อรับหมายเลขคิว',
    VEHICLE_PICKUP: 'กำหนดวันที่ลูกค้าเข้ามารับรถ ไม่ออกคิวรับรถเข้า',
  };
  @Input() showAdvancedFields = false;
  @Input() provinces: IProvince[] = PROVINCES;
  @Input() durationPresets: number[] = [15, 30, 60, 90, 120, 180];
  @Input() vehicleLookupState: 'idle' | 'loading' | 'found' | 'not-found' | 'error' = 'idle';
  @Input() vehicleLookupMessage = '';
  @Input() vehicleSuggestions: ICustomerVehicle[] = [];
  @Input() isVehicleSearchLoading = false;

  @Output() closed = new EventEmitter<void>();
  @Output() saveRequested = new EventEmitter<void>();
  @Output() checkInRequested = new EventEmitter<IAppointment>();
  @Output() completePickupRequested = new EventEmitter<IAppointment>();
  @Output() appointmentTypeChanged = new EventEmitter<void>();
  @Output() toggleAdvanced = new EventEmitter<void>();
  @Output() licensePlateChanged = new EventEmitter<unknown>();
  @Output() lookupVehicleRequested = new EventEmitter<void>();
  @Output() vehicleSelected = new EventEmitter<ICustomerVehicle>();

  close(event?: MouseEvent): void {
    if (event && event.target !== event.currentTarget) return;
    if (this.isSaving) return;
    this.closed.emit();
  }

  submit(): void {
    if (!this.isSaving && !this.isLicensePlateIncomplete) this.saveRequested.emit();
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

  getAppointmentType(appointment: Pick<IAppointment, 'appointmentType'>): AppointmentType {
    return appointment.appointmentType ?? 'VEHICLE_DROPOFF';
  }

  get isLicensePlateIncomplete(): boolean {
    const value = this.form?.licensePlate?.trim();
    if (!value) return false;
    const parts = splitLicensePlate(value);
    return !parts.front || !parts.back;
  }

  onLicensePlateModelChanged(value: unknown): void {
    this.licensePlateChanged.emit(value);
  }

  onLicensePlateFocusOut(event: FocusEvent): void {
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(event.relatedTarget as Node | null)) {
      this.lookupVehicleRequested.emit();
    }
  }

  get durationHoursPart(): number {
    return Math.floor(Number(this.form?.durationMinutes || 0) / 60);
  }

  get durationRemainderPart(): number {
    return Number(this.form?.durationMinutes || 0) % 60;
  }

  setDurationParts(hours: unknown, minutes: unknown): void {
    if (!this.form) return;
    const hoursValue = this.toSafeNumber(hours, 0);
    const minutesValue = Math.min(59, Math.max(0, this.toSafeNumber(minutes, 0)));
    this.form.durationMinutes = Math.max(15, hoursValue * 60 + minutesValue);
  }

  setDurationPreset(minutes: number): void {
    if (this.form) this.form.durationMinutes = minutes;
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

  private toSafeNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback;
  }
}
