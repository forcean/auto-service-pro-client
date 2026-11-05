import { RESPONSE } from '../../shared/enum/response.enum';
import { IAppointment } from '../../shared/interface/appointment.interface';
import { LandingComponent } from './landing.component';

describe('LandingComponent', () => {
  const bookedAppointment: IAppointment = {
    id: 'appointment-1',
    customerName: 'สมชาย ใจดี',
    phoneNumber: '0812345678',
    licensePlate: '1กข1234',
    province: 'BKK',
    serviceType: 'เปลี่ยนน้ำมันเครื่อง',
    appointmentType: 'VEHICLE_DROPOFF',
    appointmentAt: '2026-10-23T02:00:00.000Z',
    durationMinutes: 30,
    status: 'BOOKED',
    notificationStatus: 'NOT_NOTIFIED',
    createdBy: 'staff-1',
    createdAt: '2026-10-22T02:00:00.000Z',
    updatedAt: '2026-10-22T02:00:00.000Z',
  };

  const createComponent = (overrides: { checkInAppointment?: jasmine.Spy } = {}) => {
    const appointmentService = {
      checkInAppointment: overrides.checkInAppointment ?? jasmine.createSpy().and.resolveTo({
        resultCode: RESPONSE.SUCCESS,
        resultData: {
          ...bookedAppointment,
          status: 'CHECKED_IN',
          queueNumber: 4,
          queueDate: '2026-10-23',
        },
      }),
    };
    const toastService = {
      success: jasmine.createSpy(),
      error: jasmine.createSpy(),
      warning: jasmine.createSpy(),
    };

    return {
      component: new LandingComponent(appointmentService as any, toastService as any),
      appointmentService,
      toastService,
    };
  };

  it('opens an empty appointment form for a new reception booking', () => {
    const { component } = createComponent();

    component.openNewAppointment();

    expect(component.isModalOpen).toBeTrue();
    expect(component.editingAppointment).toBeNull();
    expect(component.appointmentForm.appointmentType).toBe('VEHICLE_DROPOFF');
    expect(component.appointmentForm.serviceType).toBe('รับรถเข้าซ่อม');
    expect(component.showAdvancedFields).toBeFalse();
    expect(component.appointmentForm.status).toBe('BOOKED');
    expect(component.appointmentForm.durationMinutes).toBe(30);
  });

  it('preselects the customer-appointment flow from its quick action', () => {
    const { component } = createComponent();

    component.openNewAppointment('CUSTOMER_APPOINTMENT');

    expect(component.appointmentForm.appointmentType).toBe('CUSTOMER_APPOINTMENT');
    expect(component.appointmentForm.serviceType).toBe('นัดหมายเข้ารับบริการ');
  });

  it('keeps optional appointment details collapsed until staff chooses to edit them', () => {
    const { component } = createComponent();
    component.openNewAppointment();

    component.toggleAdvancedFields();
    expect(component.showAdvancedFields).toBeTrue();

    component.closeAppointmentModal();
    expect(component.showAdvancedFields).toBeFalse();
  });

  it('checks in a booked appointment and replaces it with its queue number', async () => {
    const { component, appointmentService, toastService } = createComponent();
    component.appointments = [bookedAppointment];

    await component.checkIn(bookedAppointment);

    expect(appointmentService.checkInAppointment).toHaveBeenCalledWith('appointment-1');
    expect(component.appointments[0].status).toBe('CHECKED_IN');
    expect(component.appointments[0].queueNumber).toBe(4);
    expect(toastService.success).toHaveBeenCalled();
  });

  it('keeps pickup appointments out of the vehicle reception queue', () => {
    const { component } = createComponent();
    component.todayQueueAppointments = [
      bookedAppointment,
      {
        ...bookedAppointment,
        id: 'appointment-2',
        appointmentType: 'VEHICLE_PICKUP',
      },
    ];

    expect(component.waitingForCheckIn).toEqual([bookedAppointment]);
    expect(component.todaysPickups).toHaveSize(1);
  });

  it('provides formatted date, greeting message, and total active appointments', () => {
    const { component } = createComponent();
    expect(component.greetingMessage).toBeTruthy();
    expect(component.todayDateFormatted).toBeTruthy();

    component.todayQueueAppointments = [bookedAppointment];
    expect(component.totalTodayActive).toBe(1);
  });
});
