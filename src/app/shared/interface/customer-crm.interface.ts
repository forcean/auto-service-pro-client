export interface ICustomerCrmVehicle {
  id: string;
  licensePlate: string;
  province: string;
  brand?: string;
  model?: string;
  mileage?: string;
  registrationDt?: string;
}

export interface ICustomerCrmItem {
  id: string;
  firstname: string;
  lastname: string;
  phoneNumber: string;
  customerName: string;
  billingName?: string;
  vehicles: ICustomerCrmVehicle[];
  vehicleCount: number;
  lastRegisteredAt?: string;
}

export interface ICustomerCrmListResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: ICustomerCrmItem[];
}

export interface ICustomerCrmDetail {
  customer: {
    id: string;
    firstname: string;
    lastname: string;
    customerName: string;
    phoneNumber: string;
    billingName?: string;
    taxId?: string;
    billingAddress?: string;
    branchNo?: string;
    needsReview?: boolean;
  };
  kpis: {
    vehicleCount: number;
    totalVisits: number;
    totalSpent: number;
    openWorkOrders: number;
    lastVisitDate?: string;
  };
  customerCredits: {
    availableAmount: number;
    credits: Array<{
      creditNo: string;
      sourceWorkOrderNo: string;
      sourceInvoiceNo: string;
      amount: number;
      usedAmount: number;
      availableAmount: number;
      createdAt?: string;
    }>;
  };
  vehicles: Array<
    ICustomerCrmVehicle & {
      vehicle?: { brand?: string; model?: string };
      vin?: string;
      color?: string;
    }
  >;
  serviceHistory: Array<{
    workOrderNo: string;
    mileage: number;
    totalAmount: number;
    items: Array<{ description: string; quantity: number; amount: number }>;
    createdAt?: string;
  }>;
  workOrders: Array<{
    _id: string;
    workOrderNo: string;
    status: string;
    checkInDate: string;
    mileage: number;
    complaints: Array<{ title: string; description?: string }>;
    invoice?: {
      invoiceNo: string;
      paidAmount: number;
      grandTotal: number;
      status: string;
    } | null;
  }>;
}
