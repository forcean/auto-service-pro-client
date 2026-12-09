/**
 * Whether a customer vehicle is the vehicle of an appointment.
 *
 * Mirrors the backend check that runs when a work order is created from an appointment
 * (`ensureWorkOrderMatchesVehicle`): the linked vehicle id, the plate and the province must
 * each match when the appointment has them. Plates compare without spaces or dashes and
 * case-insensitively; provinces compare case-insensitively.
 */
export interface IAppointmentVehicleKey {
  vehicleId?: string | null;
  licensePlate?: string | null;
  province?: string | null;
}

export interface IVehicleIdentity {
  _id?: string;
  licensePlate?: string | null;
  province?: string | null;
}

export function normalizePlateKey(value?: string | null): string {
  return (value ?? '').trim().replace(/[\s-]+/g, '').toUpperCase();
}

export function normalizeProvinceKey(value?: string | null): string {
  return (value ?? '').trim().toUpperCase();
}

/** True when the appointment names a vehicle, so the work order must use that vehicle. */
export function appointmentNamesVehicle(appointment: IAppointmentVehicleKey | null | undefined): boolean {
  return Boolean(appointment && (appointment.vehicleId || normalizePlateKey(appointment.licensePlate)));
}

export function matchesAppointmentVehicle(
  vehicle: IVehicleIdentity,
  appointment: IAppointmentVehicleKey,
): boolean {
  if (!appointmentNamesVehicle(appointment)) return false;
  if (appointment.vehicleId && vehicle._id !== String(appointment.vehicleId)) return false;

  const plate = normalizePlateKey(appointment.licensePlate);
  if (plate && normalizePlateKey(vehicle.licensePlate) !== plate) return false;

  const province = normalizeProvinceKey(appointment.province);
  if (province && normalizeProvinceKey(vehicle.province) !== province) return false;

  return true;
}
