import { IWorkOrder } from '../interface/work-order.interface';

/**
 * Display helpers for the customer and vehicle of a work order, for page headers.
 * Prefer the customer profile; fall back to the names on the customer-vehicle record.
 */
export function workOrderCustomerName(workOrder?: IWorkOrder | null): string {
  const vehicle = workOrder?.vehicle;
  return workOrder?.customer?.name ||
    [vehicle?.firstname, vehicle?.lastname].filter(Boolean).join(' ') ||
    vehicle?.billingName || '';
}

export function workOrderCustomerPhone(workOrder?: IWorkOrder | null): string {
  return workOrder?.customer?.phone || workOrder?.vehicle?.phoneNumber || '';
}

export function workOrderVehicleModel(workOrder?: IWorkOrder | null): string {
  const vehicle = workOrder?.vehicle?.vehicle;
  return [vehicle?.brand, vehicle?.model].filter(Boolean).join(' ');
}
