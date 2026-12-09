import {
  appointmentNamesVehicle,
  matchesAppointmentVehicle,
  normalizePlateKey,
} from './appointment-vehicle.util';

describe('appointment-vehicle.util', () => {
  it('normalizes plates without spaces, dashes or case', () => {
    expect(normalizePlateKey(' กจ-3455 ')).toBe('กจ3455');
    expect(normalizePlateKey('1 กข 12-34')).toBe('1กข1234');
    expect(normalizePlateKey(null)).toBe('');
  });

  it('knows when an appointment names a vehicle', () => {
    expect(appointmentNamesVehicle({ licensePlate: 'กจ-3455' })).toBeTrue();
    expect(appointmentNamesVehicle({ vehicleId: 'v1' })).toBeTrue();
    expect(appointmentNamesVehicle({ licensePlate: '  ' })).toBeFalse();
    expect(appointmentNamesVehicle(null)).toBeFalse();
  });

  it('matches plate and province like the backend', () => {
    const appointment = { licensePlate: 'กจ-3455', province: 'bkk' };
    expect(matchesAppointmentVehicle({ _id: 'a', licensePlate: 'กจ 3455', province: 'BKK' }, appointment)).toBeTrue();
    expect(matchesAppointmentVehicle({ _id: 'b', licensePlate: 'กจ3455', province: 'CNX' }, appointment)).toBeFalse();
    expect(matchesAppointmentVehicle({ _id: 'c', licensePlate: 'กจ3456', province: 'BKK' }, appointment)).toBeFalse();
  });

  it('requires the linked vehicle id when the appointment has one', () => {
    const appointment = { vehicleId: 'v1', licensePlate: 'กจ3455' };
    expect(matchesAppointmentVehicle({ _id: 'v1', licensePlate: 'กจ3455' }, appointment)).toBeTrue();
    expect(matchesAppointmentVehicle({ _id: 'v2', licensePlate: 'กจ3455' }, appointment)).toBeFalse();
  });

  it('matches nothing when the appointment names no vehicle', () => {
    expect(matchesAppointmentVehicle({ _id: 'a', licensePlate: 'กจ3455' }, {})).toBeFalse();
  });
});
