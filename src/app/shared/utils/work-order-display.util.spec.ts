import { IWorkOrder } from '../interface/work-order.interface';
import {
  workOrderCustomerName,
  workOrderCustomerPhone,
  workOrderVehicleModel,
} from './work-order-display.util';

describe('work-order-display.util', () => {
  const base = { vehicle: { firstname: 'วิภา', lastname: 'สุขใจ', phoneNumber: '0811111111', vehicle: { brand: 'Honda', model: 'Civic' } } } as unknown as IWorkOrder;

  it('prefers the customer profile', () => {
    const workOrder = { ...base, customer: { name: 'บริษัท ก', phone: '0822222222' } } as IWorkOrder;
    expect(workOrderCustomerName(workOrder)).toBe('บริษัท ก');
    expect(workOrderCustomerPhone(workOrder)).toBe('0822222222');
  });

  it('falls back to the vehicle record', () => {
    expect(workOrderCustomerName(base)).toBe('วิภา สุขใจ');
    expect(workOrderCustomerPhone(base)).toBe('0811111111');
    expect(workOrderVehicleModel(base)).toBe('Honda Civic');
  });

  it('returns empty text without a work order', () => {
    expect(workOrderCustomerName(undefined)).toBe('');
    expect(workOrderCustomerPhone(null)).toBe('');
    expect(workOrderVehicleModel(undefined)).toBe('');
  });
});
