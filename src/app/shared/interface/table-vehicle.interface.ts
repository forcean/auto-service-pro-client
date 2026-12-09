import { EVehicleStatus } from "../enum/vehicle.enum";
import { IVehicle } from "./catalog.interface";

export interface IVehicleResultData {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  /** The customer vehicle list returned by the backend. */
  data: ICustomerVehicle[];
  /** Kept optional for compatibility with older mock/legacy responses. */
  vehicles?: ICustomerVehicle[];
}

export interface IVehicleDashboard {
  totalVehicles: number;
  totalCustomers: number;
  totalBrands: number;
  newVehicles: number;
}

export interface ICustomerVehicle {
  _id: string;
  firstname: string;
  lastname: string;      
  phoneNumber: string;
  licensePlate: string;
  province: string;      
  vehicle: IVehicle; 
  status: EVehicleStatus;
  registrationDt: string;
  createdBy: string;
  updatedBy?: string;    
  updatedDt?: string;    
  // _id: string;
  // plateNumber: string;
  // ownerName: string;
  // brand: string;
  // model: string;
  // year: number;
  mileage: number;
  vin: string;
  /** Engine serial number recorded for the customer's actual vehicle. */
  engine_no?: string;
  email: string;
  // engineNumber?: string;
  // color?: string;
  lastServiceDate?: string;
  // status: EVehicleStatus;
}
export interface IQueryVehicle extends ISearchVehicle {
  page: number;
  limit: number;
  sort?: string;
}

export interface ISearchVehicle {
  keyword?: string;
  licensePlate?: string;
  province?: string;
  plateNumber?: string;
  ownerName?: string;
  brand?: string;
  model?: string;
  year?: number;
  status?: EVehicleStatus;
}

export interface ITableHeaderVehicle {
  headerName: string;
  valueType: string;
  i18nKey?: string;
  isSort?: boolean;
}

export interface IVehicleKey {
  licensePlate: string;
  province: string;
}
