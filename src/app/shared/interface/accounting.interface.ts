export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface IAccount {
  code: string;
  name: string;
  type: AccountType;
  system: boolean;
}

export interface IJournalLine {
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface IJournalEntry {
  date: string;
  period: string;
  description: string;
  sourceType: string;
  sourceId: string;
  lines: IJournalLine[];
}

export interface ITrialBalanceLine extends IAccount {
  debit: number;
  credit: number;
  balance: number;
}

export interface IIncomeStatement {
  period: string;
  income: ITrialBalanceLine[];
  expenses: ITrialBalanceLine[];
  revenue: number;
  expense: number;
  netIncome: number;
}

export interface IBalanceSheet {
  period: string;
  assets: ITrialBalanceLine[];
  liabilities: ITrialBalanceLine[];
  equity: ITrialBalanceLine[];
  retainedEarnings: number;
  assetTotal: number;
  liabilityTotal: number;
  equityTotal: number;
  balanced: boolean;
}

export interface IAccountingPeriod {
  period: string;
  closed: boolean;
  closedAt?: string;
  closedBy?: string;
}

export interface IAccountingSettings {
  startAt: string;
  activatedBy: string;
}

export interface ITaxInvoiceProfile {
  sellerName: string;
  taxId: string;
  branchNo: string;
  address: string;
  phone?: string;
}

export interface IExpenseVoucherPayment {
  paymentNo: string;
  idempotencyKey: string;
  amount: number;
  method: string;
  reference?: string;
  paidBy: string;
  paidAt: string;
}

export interface IExpenseVoucher {
  _id: string;
  expenseNo: string;
  expenseDate: string;
  description: string;
  payeeName: string;
  expenseAccountCode: string;
  supplierInvoiceNo?: string;
  supportingDocumentRef?: string;
  amountBeforeVat: number;
  includeVat: boolean;
  taxPercent: number;
  vatAmount: number;
  taxExemptReason?: string;
  netAmount: number;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
  paidAmount: number;
  payments: IExpenseVoucherPayment[];
  createdBy: string;
}

export interface IOpeningStockLine {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  averageCost: number;
  reserved: number;
}

export interface IInventoryReconciliation {
  asOf: string;
  stockValue: number;
  ledgerValue: number;
  variance: number;
  itemCount: number;
  balanced: boolean;
}
