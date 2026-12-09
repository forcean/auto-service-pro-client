import { EWorkOrderStatus } from '../enum/work-order.enum';

export type IWarrantyPeriodDays = 30 | 60 | 90;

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
    partCostEstimate: number | null;
    netAfterPartCostEstimate: number | null;
    costDataComplete: boolean;
    missingPartCostInvoices: number;
    costBasis: 'ISSUE_TIME_MOVING_AVERAGE';
  };
  receipts: { totalReceived: number; byMethod: Record<PaymentMethod, number>; paymentCount: number };
  refunds: { totalRefunded: number; byMethod: Record<PaymentMethod, number>; unclassifiedRefunds: number };
  cashDrawer: { cashPayments: number; cashRefunds: number; unclassifiedRefunds: number };
  technicians: Array<{
    mechanicId: string;
    mechanicName: string;
    completedTasks: number;
    allocatedMinutes: number;
    estimatedMinutes: number;
    reworkTasks: number;
  }>;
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

export type HomeWorkspaceTone = 'slate' | 'sky' | 'amber' | 'rose' | 'emerald' | 'violet';

export interface IHomeWorkspaceQueue {
  key: string;
  label: string;
  description: string;
  count: number;
  href: string;
  tone: HomeWorkspaceTone;
}

export interface IHomeDashboard {
  businessDate: string;
  shared: {
    appointments: {
      scheduledTotal: number;
      customerAppointments: number;
      vehicleDropOffs: number;
      vehiclePickups: number;
      waitingForCheckIn: number;
    };
    arrivals: { checkedInToday: number };
    workOrders: {
      inWorkshop: number;
      blocked: number;
      readyForDelivery: number;
      overdue: number;
    };
  };
  activities: Array<{
    id: string;
    category: 'APPOINTMENT' | 'WORK_ORDER';
    title: string;
    detail: string;
    occurredAt: string;
    href: string;
  }>;
  myWork: {
    role: string;
    title: string;
    description: string;
    assignmentMode: boolean;
    queues: IHomeWorkspaceQueue[];
  };
}

export interface IManagementControlCenter {
  businessDate: string;
  financial: IDailyManagementReport;
  operational: IHomeDashboard['shared'];
  activities: IHomeDashboard['activities'];
  technicianWorkload?: Array<{
    mechanicId: string;
    mechanicName: string;
    activeTasks: number;
    estimatedMinutes: number;
    overdueTasks: number;
  }>;
  blockedReasons?: Array<{
    reason: string;
    taskCount: number;
    sampleWorkOrderNos: string[];
  }>;
}

export interface IManagementTrendRow {
  date: string;
  scheduledAppointments: number;
  deliveredWorkOrders: number;
  sampleWorkOrderNos: string[];
  invoiceCount: number;
  invoicedAmount: number;
}

export interface IManagementTrend {
  startDate: string;
  endDate: string;
  days: 7 | 30 | 90;
  rows: IManagementTrendRow[];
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
  followUpWorkOrderStatus?: EWorkOrderStatus;
  rejectionReason?: string;
  createdAt: string;
}
