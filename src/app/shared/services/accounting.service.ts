import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import { EPaymentMethod } from '../interface/billing.interface';
import {
  IAccount, IAccountingPeriod, IAccountingSettings, IBalanceSheet, IIncomeStatement,
  IJournalEntry, IJournalLine, ITrialBalanceLine,
  IInventoryReconciliation, IOpeningStockLine, ITaxInvoiceProfile, IExpenseVoucher,
} from '../interface/accounting.interface';

@Injectable({ providedIn: 'root' })
export class AccountingService {
  private readonly path = ApiPrefix.ServiceManagement + '/accounting';
  constructor(private readonly http: HttpService) {}

  private async request<T>(action: () => Promise<IBaseResponse<T>>): Promise<IBaseResponse<T>> {
    try { return await action(); }
    catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<T>;
      }
      throw error;
    }
  }

  accounts() {
    return this.request<IAccount[]>(() => this.http.get<IAccount[]>(this.path + '/accounts'));
  }

  settings() {
    return this.request<IAccountingSettings | null>(() =>
      this.http.get<IAccountingSettings | null>(this.path + '/settings'));
  }

  taxInvoiceProfile() {
    return this.request<ITaxInvoiceProfile | null>(() =>
      this.http.get<ITaxInvoiceProfile | null>(this.path + '/tax-invoice-profile'));
  }

  saveTaxInvoiceProfile(body: ITaxInvoiceProfile) {
    return this.request<ITaxInvoiceProfile>(() =>
      this.http.put<ITaxInvoiceProfile>(this.path + '/tax-invoice-profile', body));
  }

  expenses(query: { approvalStatus?: string; paymentStatus?: string } = {}) {
    return this.request<IExpenseVoucher[]>(() =>
      this.http.get<IExpenseVoucher[]>(this.path + '/expenses', query));
  }

  createExpense(body: {
    idempotencyKey: string;
    expenseDate: string;
    description: string;
    payeeName: string;
    expenseAccountCode: string;
    supplierInvoiceNo?: string;
    supportingDocumentRef?: string;
    amountBeforeVat: number;
    includeVat: boolean;
    taxExemptReason?: string;
  }) {
    return this.request<IExpenseVoucher>(() => this.http.post<IExpenseVoucher>(this.path + '/expenses', body));
  }

  approveExpense(id: string, note?: string) {
    return this.request<IExpenseVoucher>(() => this.http.post<IExpenseVoucher>(
      `${this.path}/expenses/${id}/approve`, { note },
    ));
  }

  rejectExpense(id: string, reason: string) {
    return this.request<IExpenseVoucher>(() => this.http.post<IExpenseVoucher>(
      `${this.path}/expenses/${id}/reject`, { reason },
    ));
  }

  payExpense(id: string, body: {
    idempotencyKey: string;
    amount: number;
    method: EPaymentMethod;
    reference?: string;
  }) {
    return this.request<IExpenseVoucher>(() => this.http.post<IExpenseVoucher>(
      `${this.path}/expenses/${id}/payments`, body,
    ));
  }

  openingStock() {
    return this.request<IOpeningStockLine[]>(() =>
      this.http.get<IOpeningStockLine[]>(this.path + '/opening-stock'));
  }

  inventoryReconciliation() {
    return this.request<IInventoryReconciliation>(() =>
      this.http.get<IInventoryReconciliation>(this.path + '/inventory-reconciliation'));
  }

  activate(openingLines: IJournalLine[], openingStockLines: IOpeningStockLine[]) {
    return this.request<IAccountingSettings>(() =>
      this.http.post<IAccountingSettings>(this.path + '/activate', {
        openingLines,
        openingStockLines: openingStockLines.map(({ productId, quantity, averageCost }) => ({
          productId, quantity: Number(quantity), averageCost: Number(averageCost),
        })),
      }));
  }

  createAccount(body: Pick<IAccount, 'code' | 'name' | 'type'>) {
    return this.request<IAccount>(() => this.http.post<IAccount>(this.path + '/accounts', body));
  }

  entries(period: string) {
    return this.request<IJournalEntry[]>(() => this.http.get<IJournalEntry[]>(this.path + '/journals', { period }));
  }

  post(body: { idempotencyKey: string; date: string; description: string; lines: IJournalLine[] }) {
    return this.request<IJournalEntry>(() => this.http.post<IJournalEntry>(this.path + '/journals', body));
  }

  trial(period: string) {
    return this.request<ITrialBalanceLine[]>(() => this.http.get<ITrialBalanceLine[]>(this.path + '/trial-balance', { period }));
  }

  income(period: string) {
    return this.request<IIncomeStatement>(() => this.http.get<IIncomeStatement>(this.path + '/income-statement', { period }));
  }

  balance(period: string) {
    return this.request<IBalanceSheet>(() => this.http.get<IBalanceSheet>(this.path + '/balance-sheet', { period }));
  }

  periods() {
    return this.request<IAccountingPeriod[]>(() => this.http.get<IAccountingPeriod[]>(this.path + '/periods'));
  }

  close(period: string) {
    return this.request<IAccountingPeriod>(() => this.http.post<IAccountingPeriod>(
      `${this.path}/periods/${period}/close`, {},
    ));
  }
}
