import { EFuelLevel } from '../enum/fuel-level.enum';
import { EWorkOrderStatus } from '../enum/work-order.enum';

export interface IWorkOrderVehicle2 {
  _id?: string;
  firstname?: string;
  lastname?: string;
  phoneNumber?: string;
  billingName?: string;
  licensePlate?: string;
  province?: string;
  vehicle?: {
    model?: string;
    brand?: string;
    generation?: string;
  };
  vin?: string;
}

export interface IWorkOrderCustomer {
  _id?: string;
  name: string;
  phone: string;
  isVip?: boolean;
}

export interface IWorkOrderCustomerContactLog {
  method: 'PHONE';
  contactedAt: string;
  contactedBy: string;
  note?: string;
}

export interface IWorkOrderAdvisor {
  _id?: string;
  name?: string;
  publicId?: string;
  firstname?: string;
  lastname?: string;
  role?: string;
}

export interface IComplaint {
  title: string;
  description?: string;
}

export interface IInspection {
  item: string;
  status: 'NOT_CHECKED' | 'GOOD' | 'WARNING' | 'BAD';
  remark?: string;
}

export interface IWorkOrderTaskSummary {
  totalTasks: number;
  completedTasks: number;
  cancelledTasks: number;
}

export interface ICreateWorkOrderRequest {
  vehicleId: string;
  mileage: number;
  fuelLevel?: EFuelLevel;
  complaints: IComplaint[];
  inspectionRequired?: boolean;
  inspections?: IInspection[];
  diagnosis?: string;
  customerRemark?: string;
  internalRemark?: string;
  images?: string[];
  expectedFinishDate?: string;
  advisor?: string;
}

export type IUpdateWorkOrderRequest = Partial<ICreateWorkOrderRequest>;

export interface IWorkOrder {
  _id: string;
  workOrderNo: string;
  status: EWorkOrderStatus;
  workOrderType?: 'STANDARD' | 'WARRANTY';
  billingExempt?: boolean;
  pickupAppointmentId?: string;
  progress: number;
  taskSummary?: IWorkOrderTaskSummary;
  checkInDate?: string;
  expectedFinishDate?: string;
  mileage: number;
  fuelLevel?: EFuelLevel;
  vehicle?: IWorkOrderVehicle2;
  vehicleId: string;
  advisorId?: string;
  advisor?: IWorkOrderAdvisor;
  currentQuotationId?: string;
  invoiceId?: string;
  customer?: IWorkOrderCustomer;
  complaints: IComplaint[];
  inspectionRequired: boolean;
  inspections: IInspection[];
  diagnosis?: string;
  diagnosisUpdatedAt?: string;
  diagnosisUpdatedBy?: string;
  inspectionDataUpdatedAt?: string;
  inspectionDataUpdatedBy?: string;
  images: string[];
  createdAt?: string;
  customerRemark?: string;
  internalRemark?: string;
  customerContactLogs?: IWorkOrderCustomerContactLog[];
}

export interface IWorkOrderQuery {
  myOnly?: boolean;
  page?: number;
  limit?: number;
  sort?: string;
  search?: string;
  status?: EWorkOrderStatus;
  date?: string;
}

export interface IWorkOrderResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IWorkOrder[];
}
