import { Component, OnInit } from '@angular/core';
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

interface AppointmentForm {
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
  note: string;
}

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

  private visibleRange: { from: string; to: string } | null = null;

  constructor(
    private readonly appointmentService: AppointmentService,
    private readonly toastService: ToastService,
  ) {}

  ngOnInit(): void {
    // FullCalendar calls handleDatesSet immediately after it renders.
  }

  get greetingMessage(): string {
    const hour = new Date().getHours();
    if (hour < 12) return '🌅 สวัสดีตอนเช้า';
    if (hour < 17) return '☀️ สวัสดีตอนบ่าย';
    return '🌙 สวัสดีตอนเย็น';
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
    return this.todaysAppointments.length;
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
    this.editingAppointment = null;
    this.showAdvancedFields = false;
    this.appointmentForm = {
      ...this.createEmptyForm(),
      appointmentType: type,
    };
    this.onAppointmentTypeChanged();
    this.isModalOpen = true;
  }

  openEditAppointment(appointment: IAppointment): void {
    this.editingAppointment = appointment;
    this.showAdvancedFields = false;
    this.appointmentForm = {
      appointmentType: this.getAppointmentType(appointment),
      customerName: appointment.customerName,
      phoneNumber: appointment.phoneNumber,
      licensePlate: appointment.licensePlate ?? '',
      province: appointment.province ?? '',
      serviceType: appointment.serviceType,
      appointmentAt: this.toDateTimeLocalValue(appointment.appointmentAt),
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      notificationStatus: appointment.notificationStatus,
      note: appointment.note ?? '',
    };
    this.isModalOpen = true;
  }

  closeAppointmentModal(): void {
    if (this.isSaving) return;
    this.isModalOpen = false;
    this.showAdvancedFields = false;
    this.editingAppointment = null;
  }

  toggleAdvancedFields(): void {
    this.showAdvancedFields = !this.showAdvancedFields;
  }

  async saveAppointment(): Promise<void> {
    if (!this.isValidForm()) {
      this.toastService.warning('กรอกชื่อลูกค้า เบอร์โทร ประเภทบริการ และวันนัดให้ครบ');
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
      this.toastService.success(this.editingAppointment ? 'อัปเดตนัดหมายแล้ว' : 'เพิ่มนัดหมายแล้ว');
      this.closeAppointmentModal();
    } catch (error) {
      console.error(error);
      this.toastService.error('บันทึกนัดหมายไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      this.isSaving = false;
    }
  }

  async checkIn(appointment: IAppointment): Promise<void> {
    if (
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
    this.visibleRange = { from: info.start.toISOString(), to: info.end.toISOString() };
    void this.loadAppointments();
    void this.loadTodayQueue();
  }

  private handleEventClick(info: EventClickInfo): void {
    const appointment = info.event.extendedProps['appointment'] as IAppointment | undefined;
    if (appointment) this.openEditAppointment(appointment);
  }

  private async handleEventTimeChange(info: EventDropInfo | EventResizeDoneInfo): Promise<void> {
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
    if (!this.visibleRange) return;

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
      province: this.optionalText(this.appointmentForm.province)?.toUpperCase(),
      serviceType: this.appointmentForm.serviceType.trim(),
      appointmentType: this.appointmentForm.appointmentType,
      appointmentAt: appointmentAt.toISOString(),
      durationMinutes: Number(this.appointmentForm.durationMinutes),
      notificationStatus: this.appointmentForm.notificationStatus,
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
      status: 'BOOKED', notificationStatus: 'NOT_NOTIFIED', note: '',
    };
  }

  private isValidForm(): boolean {
    return Boolean(
      this.appointmentForm.customerName.trim() &&
      this.appointmentForm.phoneNumber.trim() &&
      this.appointmentForm.serviceType.trim() &&
      this.appointmentForm.appointmentAt &&
      Number(this.appointmentForm.durationMinutes) >= 15,
    );
  }

  private toDateTimeLocalValue(value: Date | string): string {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  private optionalText(value: string): string | undefined {
    return value.trim() || undefined;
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

  private getCalendarColors(appointment: IAppointment) {
    const type = this.getAppointmentType(appointment);
    if (appointment.status === 'CANCELLED') {
      return { background: '#f1f5f9', border: '#cbd5e1', text: '#64748b' };
    }
    if (appointment.status === 'COMPLETED') {
      return { background: '#f1f5f9', border: '#94a3b8', text: '#334155' };
    }
    if (appointment.status === 'NO_SHOW') {
      return { background: '#fff1f2', border: '#fb7185', text: '#9f1239' };
    }
    if (type === 'VEHICLE_DROPOFF' && appointment.status === 'CHECKED_IN') {
      return { background: '#ecfeff', border: '#06b6d4', text: '#155e75' };
    }
    return {
      CUSTOMER_APPOINTMENT: { background: '#eff6ff', border: '#3b82f6', text: '#1e3a8a' },
      VEHICLE_DROPOFF: { background: '#fff7ed', border: '#f59e0b', text: '#92400e' },
      VEHICLE_PICKUP: { background: '#f5f3ff', border: '#8b5cf6', text: '#5b21b6' },
    }[type];
  }
}
