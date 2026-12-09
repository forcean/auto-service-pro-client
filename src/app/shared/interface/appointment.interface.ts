export type AppointmentStatus =
  | 'BOOKED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

/**
 * The business purpose of an item on the service calendar. Only a vehicle
 * drop-off can be checked in and receive a reception queue number.
 */
export type AppointmentType =
  | 'CUSTOMER_APPOINTMENT'
  | 'VEHICLE_DROPOFF'
  | 'VEHICLE_PICKUP';

/**
 * A manual contact record. Phase 1 intentionally does not send messages from
 * the system; it only records the result of a call or message sent by staff.
 */
export type AppointmentNotificationStatus =
  | 'NOT_NOTIFIED'
  | 'CALLED'
  | 'MESSAGE_SENT';

export interface IAppointment {
  id: string;
  customerName: string;
  phoneNumber?: string;
  licensePlate?: string;
  vehicleId?: string;
  province?: string;
  workOrderId?: string;
  workOrderNo?: string;
  serviceType: string;
  appointmentType: AppointmentType;
  appointmentAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  notificationStatus: AppointmentNotificationStatus;
  notifiedAt?: string;
  notifiedBy?: string;
  queueNumber?: number;
  queueDate?: string;
  checkInAt?: string;
  note?: string;
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateAppointmentRequest {
  customerName: string;
  phoneNumber: string;
  licensePlate?: string;
  vehicleId?: string;
  province?: string;
  workOrderNo?: string;
  serviceType: string;
  appointmentType?: AppointmentType;
  appointmentAt: string;
  durationMinutes?: number;
  notificationStatus?: AppointmentNotificationStatus;
  note?: string;
}

export interface IUpdateAppointmentRequest {
  customerName?: string;
  phoneNumber?: string;
  licensePlate?: string;
  vehicleId?: string;
  province?: string;
  workOrderNo?: string;
  serviceType?: string;
  appointmentType?: AppointmentType;
  appointmentAt?: string;
  durationMinutes?: number;
  status?: AppointmentStatus;
  notificationStatus?: AppointmentNotificationStatus;
  note?: string;
}

export interface IAppointmentQuery {
  from: string;
  to: string;
}
