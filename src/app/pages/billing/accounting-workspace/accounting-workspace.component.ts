import { Component, OnInit } from '@angular/core';
import { RESPONSE } from '../../../shared/enum/response.enum';
import {
  IAccount, IAccountingPeriod, IAccountingSettings, IBalanceSheet, IIncomeStatement,
  IInventoryReconciliation, IJournalEntry, IJournalLine, IOpeningStockLine, ITrialBalanceLine,
  ITaxInvoiceProfile, IExpenseVoucher,
} from '../../../shared/interface/accounting.interface';
import { EPaymentMethod } from '../../../shared/interface/billing.interface';
import { AccountingService } from '../../../shared/services/accounting.service';
import { UserService } from '../../../shared/services/user.service';
import { PermissionService } from '../../../shared/services/permission.service';
import { clearIdempotencyKey, getIdempotencyKey } from '../../../shared/utils/idempotency.util';
import { roundMoney } from '../../../shared/utils/money.util';

@Component({
  selector: 'app-accounting-workspace',
  standalone: false,
  templateUrl: './accounting-workspace.component.html',
})
export class AccountingWorkspaceComponent implements OnInit {
  period = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit',
  }).format(new Date());
  journalDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  description = '';
  accounts: IAccount[] = [];
  entries: IJournalEntry[] = [];
  trial: ITrialBalanceLine[] = [];
  income?: IIncomeStatement;
  balance?: IBalanceSheet;
  periods: IAccountingPeriod[] = [];
  settings: IAccountingSettings | null = null;
  taxInvoiceProfile: ITaxInvoiceProfile = {
    sellerName: '', taxId: '', branchNo: '00000', address: '', phone: '',
  };
  savingTaxInvoiceProfile = false;
  expenses: IExpenseVoucher[] = [];
  expenseDate = this.journalDate;
  expenseDescription = '';
  expensePayeeName = '';
  expenseAccountCode = '';
  expenseSupplierInvoiceNo = '';
  expenseSupportingDocumentRef = '';
  expenseAmountBeforeVat = 0;
  expenseIncludeVat = true;
  expenseTaxExemptReason = '';
  creatingExpense = false;
  expensePaymentAmounts: Record<string, number> = {};
  expensePaymentReferences: Record<string, string> = {};
  expenseRejectionReasons: Record<string, string> = {};
  readonly expensePaymentMethods = Object.values(EPaymentMethod);
  expensePaymentMethod: EPaymentMethod = EPaymentMethod.TRANSFER;
  currentPublicId = '';
  openingStockLines: IOpeningStockLine[] = [];
  inventoryReconciliation?: IInventoryReconciliation;
  openingLines: IJournalLine[] = [
    { accountCode: '', debit: 0, credit: 0 },
    { accountCode: '', debit: 0, credit: 0 },
  ];
  lines: IJournalLine[] = [
    { accountCode: '', debit: 0, credit: 0 },
    { accountCode: '', debit: 0, credit: 0 },
  ];
  accountCode = '';
  accountName = '';
  accountType: IAccount['type'] = 'EXPENSE';
  errorMessage = '';
  successMessage = '';
  loading = false;

  constructor(
    private readonly accounting: AccountingService,
    private readonly userService: UserService,
    private readonly permissionService: PermissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.reload();
  }

  get isClosed(): boolean {
    return this.periods.some((item) => item.period === this.period && item.closed);
  }

  get isActive(): boolean { return this.settings !== null; }

  get openingStockValue(): number {
    return Math.round(this.openingStockLines.reduce(
      (sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.averageCost) || 0), 0,
    ) * 100) / 100;
  }

  get canClose(): boolean {
    const currentPeriod = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit',
    }).format(new Date());
    return this.isAccountant && this.isActive && !this.isClosed && this.period < currentPeriod;
  }

  async reload(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      const [accounts, entries, trial, income, balance, periods, settings, taxInvoiceProfile, expenseVouchers, profile] = await Promise.all([
        this.accounting.accounts(),
        this.accounting.entries(this.period),
        this.accounting.trial(this.period),
        this.accounting.income(this.period),
        this.accounting.balance(this.period),
        this.accounting.periods(),
        this.accounting.settings(),
        this.accounting.taxInvoiceProfile(),
        this.accounting.expenses(),
        this.userService.getMyProfile(),
      ]);
      if ([accounts, entries, trial, income, balance, periods, settings, taxInvoiceProfile, expenseVouchers, profile].some(
        (response) => response.resultCode !== RESPONSE.SUCCESS,
      )) throw new Error('Accounting data unavailable');
      this.accounts = accounts.resultData ?? [];
      this.entries = entries.resultData ?? [];
      this.trial = trial.resultData ?? [];
      this.income = income.resultData;
      this.balance = balance.resultData;
      this.periods = periods.resultData ?? [];
      this.settings = settings.resultData ?? null;
      this.taxInvoiceProfile = {
        sellerName: taxInvoiceProfile.resultData?.sellerName ?? '',
        taxId: taxInvoiceProfile.resultData?.taxId ?? '',
        branchNo: taxInvoiceProfile.resultData?.branchNo ?? '00000',
        address: taxInvoiceProfile.resultData?.address ?? '',
        phone: taxInvoiceProfile.resultData?.phone ?? '',
      };
      this.currentPublicId = profile.resultData?.publicId ?? '';
      this.expenses = expenseVouchers.resultData ?? [];
      if (!this.isActive && this.isAccountant) {
        const stock = await this.accounting.openingStock();
        if (stock.resultCode !== RESPONSE.SUCCESS) throw new Error('Opening stock unavailable');
        this.openingStockLines = stock.resultData ?? [];
      }
      if (this.isActive) {
        const reconciliation = await this.accounting.inventoryReconciliation();
        if (reconciliation.resultCode === RESPONSE.SUCCESS) {
          this.inventoryReconciliation = reconciliation.resultData;
        }
      }
    } catch {
      this.errorMessage = 'โหลดข้อมูลบัญชีไม่สำเร็จ';
    } finally {
      this.loading = false;
    }
  }

  addLine(): void { this.lines.push({ accountCode: '', debit: 0, credit: 0 }); }
  addOpeningLine(): void { this.openingLines.push({ accountCode: '', debit: 0, credit: 0 }); }
  removeOpeningLine(index: number): void {
    if (this.openingLines.length > 2) this.openingLines.splice(index, 1);
  }
  removeLine(index: number): void {
    if (this.lines.length > 2) this.lines.splice(index, 1);
  }

  async postJournal(): Promise<void> {
    const result = await this.accounting.post({
      idempotencyKey: getIdempotencyKey('accounting:manual-journal'),
      date: this.journalDate,
      description: this.description.trim(),
      lines: this.lines.map((line) => ({
        accountCode: line.accountCode,
        debit: Number(line.debit) || 0,
        credit: Number(line.credit) || 0,
      })),
    });
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'บันทึกรายวันไม่สำเร็จ';
      return;
    }
    clearIdempotencyKey('accounting:manual-journal');
    this.description = '';
    this.lines = [
      { accountCode: '', debit: 0, credit: 0 },
      { accountCode: '', debit: 0, credit: 0 },
    ];
    this.successMessage = 'บันทึกรายวันแล้ว';
    await this.reload();
  }

  async createAccount(): Promise<void> {
    const result = await this.accounting.createAccount({
      code: this.accountCode, name: this.accountName.trim(), type: this.accountType,
    });
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'เพิ่มบัญชีไม่สำเร็จ';
      return;
    }
    this.accountCode = this.accountName = '';
    this.successMessage = 'เพิ่มบัญชีแล้ว';
    await this.reload();
  }

  async saveTaxInvoiceProfile(): Promise<void> {
    const profile = {
      sellerName: this.taxInvoiceProfile.sellerName.trim(),
      taxId: this.taxInvoiceProfile.taxId.replace(/\D/g, ''),
      branchNo: this.taxInvoiceProfile.branchNo.replace(/\D/g, ''),
      address: this.taxInvoiceProfile.address.trim(),
      phone: this.taxInvoiceProfile.phone?.trim() || undefined,
    };
    if (!profile.sellerName || !/^\d{13}$/.test(profile.taxId) ||
        !/^\d{5}$/.test(profile.branchNo) || !profile.address) {
      this.errorMessage = 'กรอกชื่อผู้ประกอบการ ที่อยู่ เลขผู้เสียภาษี 13 หลัก และรหัสสาขา 5 หลักให้ครบ';
      return;
    }
    this.savingTaxInvoiceProfile = true;
    this.errorMessage = '';
    try {
      const result = await this.accounting.saveTaxInvoiceProfile(profile);
      if (result.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = result.developerMessage || 'บันทึกข้อมูลผู้ประกอบการไม่สำเร็จ';
        return;
      }
      this.taxInvoiceProfile = result.resultData;
      this.successMessage = 'บันทึกข้อมูลผู้ประกอบการสำหรับใบกำกับภาษีแล้ว';
    } catch {
      this.errorMessage = 'เชื่อมต่อเพื่อบันทึกข้อมูลผู้ประกอบการไม่สำเร็จ';
    } finally {
      this.savingTaxInvoiceProfile = false;
    }
  }

  get isAccountant(): boolean {
    return this.permissionService.isManageAccounting;
  }

  get canApproveExpenses(): boolean {
    return this.permissionService.isApproveExpenses;
  }

  get expenseAccounts(): IAccount[] {
    return this.accounts.filter((account) => account.type === 'EXPENSE');
  }

  get expenseVatAmount(): number {
    return this.expenseIncludeVat
      ? roundMoney((Number(this.expenseAmountBeforeVat) || 0) * 0.07)
      : 0;
  }

  get expenseNetAmount(): number {
    return roundMoney((Number(this.expenseAmountBeforeVat) || 0) + this.expenseVatAmount);
  }

  isExpenseCreator(expense: IExpenseVoucher): boolean {
    return expense.createdBy === this.currentPublicId;
  }

  expenseApprovalLabel(status: IExpenseVoucher['approvalStatus']): string {
    return { PENDING: 'รออนุมัติ', APPROVED: 'อนุมัติแล้ว', REJECTED: 'ปฏิเสธแล้ว' }[status];
  }

  expensePaymentStatusLabel(status: IExpenseVoucher['paymentStatus']): string {
    return { UNPAID: 'ยังไม่จ่าย', PARTIALLY_PAID: 'จ่ายบางส่วน', PAID: 'จ่ายครบแล้ว' }[status];
  }

  currency(value: number): string {
    return new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);
  }

  async createExpense(): Promise<void> {
    const amountBeforeVat = Number(this.expenseAmountBeforeVat);
    if (!this.expenseDate || !this.expensePayeeName.trim() || !this.expenseDescription.trim() ||
        !this.expenseAccountCode || !Number.isFinite(amountBeforeVat) || amountBeforeVat <= 0 ||
        (!this.expenseIncludeVat && !this.expenseTaxExemptReason.trim())) {
      this.errorMessage = 'กรอกวันที่ ผู้รับเงิน รายละเอียด บัญชีค่าใช้จ่าย จำนวนเงิน และเหตุผลยกเว้น VAT (ถ้ามี) ให้ครบ';
      return;
    }
    this.creatingExpense = true;
    this.errorMessage = '';
    const idempotencyStorageKey = 'accounting:create-expense';
    try {
      const result = await this.accounting.createExpense({
        idempotencyKey: getIdempotencyKey(idempotencyStorageKey),
        expenseDate: new Date(`${this.expenseDate}T12:00:00+07:00`).toISOString(),
        description: this.expenseDescription.trim(),
        payeeName: this.expensePayeeName.trim(),
        expenseAccountCode: this.expenseAccountCode,
        supplierInvoiceNo: this.expenseSupplierInvoiceNo.trim() || undefined,
        supportingDocumentRef: this.expenseSupportingDocumentRef.trim() || undefined,
        amountBeforeVat,
        includeVat: this.expenseIncludeVat,
        taxExemptReason: this.expenseIncludeVat ? undefined : this.expenseTaxExemptReason.trim(),
      });
      if (result.resultCode !== RESPONSE.CREATED && result.resultCode !== RESPONSE.SUCCESS) {
        if (result.resultCode === RESPONSE.CONFLICT) clearIdempotencyKey(idempotencyStorageKey);
        this.errorMessage = result.developerMessage || 'สร้างใบสำคัญค่าใช้จ่ายไม่สำเร็จ';
        return;
      }
      clearIdempotencyKey(idempotencyStorageKey);
      this.expenseDescription = this.expensePayeeName = this.expenseAccountCode = '';
      this.expenseSupplierInvoiceNo = this.expenseSupportingDocumentRef = this.expenseTaxExemptReason = '';
      this.expenseAmountBeforeVat = 0;
      this.expenseIncludeVat = true;
      this.successMessage = `ส่งใบสำคัญ ${result.resultData.expenseNo} ให้ผู้จัดการอนุมัติแล้ว`;
      await this.reload();
    } catch {
      this.errorMessage = 'เชื่อมต่อเพื่อบันทึกใบสำคัญค่าใช้จ่ายไม่สำเร็จ';
    } finally {
      this.creatingExpense = false;
    }
  }

  async approveExpense(expense: IExpenseVoucher): Promise<void> {
    const result = await this.accounting.approveExpense(expense._id);
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'อนุมัติค่าใช้จ่ายไม่สำเร็จ';
      return;
    }
    this.successMessage = `อนุมัติ ${expense.expenseNo} แล้ว`;
    await this.reload();
  }

  async rejectExpense(expense: IExpenseVoucher): Promise<void> {
    const reason = this.expenseRejectionReasons[expense._id]?.trim();
    if (!reason) {
      this.errorMessage = 'ระบุเหตุผลก่อนปฏิเสธใบสำคัญ';
      return;
    }
    const result = await this.accounting.rejectExpense(expense._id, reason);
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'ปฏิเสธค่าใช้จ่ายไม่สำเร็จ';
      return;
    }
    this.successMessage = `ปฏิเสธ ${expense.expenseNo} แล้ว`;
    await this.reload();
  }

  async payExpense(expense: IExpenseVoucher): Promise<void> {
    const amount = Number(this.expensePaymentAmounts[expense._id]);
    const remaining = Math.max(0, expense.netAmount - expense.paidAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining + 0.005) {
      this.errorMessage = `จำนวนเงินจ่ายต้องมากกว่า 0 และไม่เกิน ${this.currency(remaining)} บาท`;
      return;
    }
    const storageKey = `expense-payment:${expense._id}`;
    const result = await this.accounting.payExpense(expense._id, {
      idempotencyKey: getIdempotencyKey(storageKey),
      amount,
      method: this.expensePaymentMethod,
      reference: this.expensePaymentReferences[expense._id]?.trim() || undefined,
    });
    if (result.resultCode !== RESPONSE.SUCCESS) {
      if (result.resultCode === RESPONSE.CONFLICT) {
        clearIdempotencyKey(storageKey);
        this.errorMessage = result.developerMessage || 'ยอดเจ้าหนี้เปลี่ยนแปลง ระบบโหลดข้อมูลล่าสุดแล้ว';
        await this.reload();
        return;
      }
      this.errorMessage = result.developerMessage || 'บันทึกการจ่ายไม่สำเร็จ';
      return;
    }
    clearIdempotencyKey(storageKey);
    this.expensePaymentAmounts[expense._id] = 0;
    this.successMessage = `บันทึกจ่าย ${expense.expenseNo} แล้ว`;
    await this.reload();
  }

  async closePeriod(): Promise<void> {
    const result = await this.accounting.close(this.period);
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'ปิดงวดไม่สำเร็จ';
      return;
    }
    this.successMessage = `ปิดงวด ${this.period} แล้ว`;
    await this.reload();
  }

  async activate(): Promise<void> {
    const invalidStockLine = this.openingStockLines.some((item) =>
      !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < item.reserved ||
      !Number.isFinite(Number(item.averageCost)) || Number(item.averageCost) < 0 ||
      (Number(item.quantity) > 0 && Number(item.averageCost) <= 0),
    );
    if (invalidStockLine) {
      this.errorMessage = 'ตรวจจำนวนจริงและต้นทุนเฉลี่ยให้ครบ โดยสินค้าที่มีคงเหลือต้องมีต้นทุนต่อหน่วยมากกว่า 0';
      return;
    }
    const lines = this.openingLines.filter(
      (line) => line.accountCode && line.accountCode !== '1300' && (Number(line.debit) || Number(line.credit)),
    ).map((line) => ({
      accountCode: line.accountCode,
      debit: Number(line.debit) || 0,
      credit: Number(line.credit) || 0,
    }));
    if (this.openingStockValue > 0) {
      lines.push({ accountCode: '1300', debit: this.openingStockValue, credit: 0 });
    }
    const result = await this.accounting.activate(lines, this.openingStockLines);
    if (result.resultCode !== RESPONSE.SUCCESS) {
      this.errorMessage = result.developerMessage || 'เปิดใช้บัญชีไม่สำเร็จ';
      return;
    }
    this.successMessage = 'เปิดใช้บัญชีพร้อมยอดเปิดแล้ว';
    await this.reload();
  }
}
