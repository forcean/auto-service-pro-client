export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'QR' | 'OTHER';

export interface IDailyManagementReport {
  businessDate: string;
  sales: {
    invoiceCount: number;
    partSales: number;
    laborSales: number;
    serviceSales: number;
    discount: number;
    vat: number;
    total: number;
    partCostEstimate: number;
    partGrossProfitEstimate: number;
    grossProfitEstimate: number;
    costBasis: 'CURRENT_CATALOG_COST';
  };
  receipts: { totalReceived: number; byMethod: Record<PaymentMethod, number>; paymentCount: number };
  refunds: { totalRefunded: number; byMethod: Record<PaymentMethod, number>; unclassifiedRefunds: number };
  cashDrawer: { cashPayments: number; cashRefunds: number; unclassifiedRefunds: number };
  technicians: Array<{ mechanicName: string; completedTasks: number; actualMinutes: number }>;
  closing: IDailyClosing | null;
}

export interface IDailyClosing {
  businessDate: string;
  openingCash: number;
  cashPayments: number;
  cashRefunds: number;
  expectedCash: number;
  declaredCash: number;
  variance: number;
  unclassifiedRefunds: number;
  note?: string;
  closedBy: string;
  closedAt: string;
}

export interface IWarrantyClaim {
  _id: string;
  claimNo: string;
  originalWorkOrderNo: string;
  description: string;
  warrantyDays: number;
  warrantyExpiresAt: string;
  isWithinWarranty: boolean;
  status: 'OPEN' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  followUpWorkOrderNo?: string;
  followUpWorkOrderId?: string;
  rejectionReason?: string;
  createdAt: string;
}
