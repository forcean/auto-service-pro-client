export interface ISupplier {
  _id: string;
  name: string;
  taxId?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export type PurchaseOrderStatus =
  | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'PARTIALLY_RECEIVED' | 'RECEIVED';

export interface IPurchaseOrderItem {
  productId: string;
  sku: string;
  description: string;
  quantity: number;
  receivedQuantity: number;
  unitCost: number;
}

export interface IAllocatablePartIssue {
  issueNo: string;
  workOrderNo: string;
  taskNo: string;
  status: 'REQUESTED' | 'RESERVED' | 'PARTIAL';
  productId: string;
  sku: string;
  productName: string;
  requestedQty: number;
  reservedQty: number;
  issuedQty: number;
  remainingQty: number;
}

export interface IPurchaseOrderReceiptAllocation {
  issueNo: string;
  workOrderNo?: string;
  taskNo?: string;
  quantity: number;
}

export interface IPurchaseOrder {
  poNo: string;
  supplierId: ISupplier | string;
  items: IPurchaseOrderItem[];
  subtotal: number;
  status: PurchaseOrderStatus;
  expectedDate?: string;
  note?: string;
  rejectionReason?: string;
  paidAmount?: number;
  payments?: Array<{ paymentNo: string; amount: number; method: string; paidAt: string }>;
  receipts?: Array<{
    productId: string;
    quantity: number;
    receivedAt: string;
    receivedBy: string;
    allocations?: IPurchaseOrderReceiptAllocation[];
  }>;
  createdAt: string;
}

export interface IPurchaseOrderList {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IPurchaseOrder[];
}

export interface IIncomingPurchaseOrderByProduct {
  productId: string;
  incomingQuantity: number;
  overdueQuantity: number;
  purchaseOrderCount: number;
  expectedDate: string | null;
}

export interface ICreatePurchaseOrder {
  supplierId: string;
  items: Array<{ productId: string; quantity: number; unitCost: number }>;
  expectedDate?: string;
  note?: string;
}

export interface ISupplierLeadTimeStat {
  supplierId: string;
  supplierName: string;
  completedOrders: number;
  averageLeadTimeDays: number;
  expectedDateOrders: number;
  onTimeOrders: number;
}

export interface IOverduePurchaseOrder {
  poNo: string;
  supplierName: string;
  expectedDate: string;
  status: 'APPROVED' | 'PARTIALLY_RECEIVED';
  daysOverdue: number;
  remainingQuantity: number;
}

export interface IPurchaseOrderLeadTimeReport {
  generatedAt: string;
  periodStart: string;
  periodDays: number;
  completedOrders: number;
  suppliers: ISupplierLeadTimeStat[];
  overdueOrders: IOverduePurchaseOrder[];
}
