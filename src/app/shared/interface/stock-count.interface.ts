export type StockCountStatus = 'OPEN' | 'COMPLETED' | 'CANCELLED';

export interface IStockCountItem {
  productId: string;
  sku: string;
  productName: string;
  systemQuantity: number;
  actualQuantity?: number | null;
  countedAt?: string;
  countedBy?: string;
  remark?: string;
  variance?: number;
}

export interface IStockCount {
  countNo: string;
  status: StockCountStatus;
  items: IStockCountItem[];
  itemCount: number;
  startedAt: string;
  startedBy: string;
  completedAt?: string;
  completedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
}

export interface IStockCountList {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: Array<Pick<IStockCount,
    'countNo' | 'status' | 'itemCount' | 'startedAt' | 'startedBy' |
    'completedAt' | 'completedBy' | 'cancelledAt' | 'cancelledBy'>>;
}
