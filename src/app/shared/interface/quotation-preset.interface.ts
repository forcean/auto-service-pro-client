export interface IQuotationPresetItem {
  productId: string;
  sku: string;
  description: string;
  quantity: number;
  /** Snapshot for preview only. PART prices are recalculated when the quote is saved. */
  unitPrice: number;
}

export interface IQuotationPreset {
  _id: string;
  id: string;
  name: string;
  description?: string;
  items: IQuotationPresetItem[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface IQuotationPresetPayload {
  name: string;
  description?: string;
  items: IQuotationPresetItem[];
  isActive?: boolean;
}
