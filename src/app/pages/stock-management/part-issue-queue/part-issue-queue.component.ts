import { Component, OnDestroy, OnInit } from '@angular/core';

import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { IBaseResponse } from '../../../shared/interface/base-http.interface';
import { IIncomingPurchaseOrderByProduct } from '../../../shared/interface/purchase-order.interface';
import { IPartIssue } from '../../../shared/interface/repair-flow.interface';
import { PartIssueService } from '../../../shared/services/part-issue.service';
import { PurchaseOrderService } from '../../../shared/services/purchase-order.service';
import { PermissionService } from '../../../shared/services/permission.service';

type IssueFilter = 'OPEN' | 'ALL' | IPartIssue['status'];

@Component({
  selector: 'app-part-issue-queue',
  standalone: false,
  templateUrl: './part-issue-queue.component.html',
  styleUrl: './part-issue-queue.component.scss',
})
export class PartIssueQueueComponent implements OnInit, OnDestroy {
  issues: IPartIssue[] = [];
  incomingByProduct: Record<string, IIncomingPurchaseOrderByProduct> = {};
  page = 1;
  readonly limit = 20;
  total = 0;
  totalPages = 1;
  counts = { total: 0, open: 0, requested: 0, reserved: 0, partial: 0, readyToIssue: 0, issued: 0, cancelled: 0 };
  isLoading = true;
  isLoadingIncoming = false;
  incomingLoadError = false;
  actionIssueNo = '';
  errorMessage = '';
  searchTerm = '';
  activeFilter: IssueFilter = 'OPEN';
  selectedIssue: IPartIssue | null = null;
  isIssueModalOpen = false;
  processRemark = '';
  isCancelModalOpen = false;
  cancelTarget: IPartIssue | null = null;
  cancelRemark = '';
  isReturnModalOpen = false;
  returnTarget: IPartIssue | null = null;
  returnQuantities: Record<string, number> = {};
  returnRemark = '';
  issueQuantities: Record<string, Record<string, number>> = {};
  selectedIssueNos: string[] = [];
  isBulkActionRunning = false;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private latestRequestId = 0;

  readonly filters: Array<{ value: IssueFilter; label: string }> = [
    { value: 'OPEN', label: 'งานที่ต้องทำ' },
    { value: 'ALL', label: 'ทั้งหมด' },
    { value: 'REQUESTED', label: 'รอจอง' },
    { value: 'RESERVED', label: 'พร้อมจ่าย' },
    { value: 'PARTIAL', label: 'เบิกบางส่วน' },
    { value: 'ISSUED', label: 'จ่ายครบแล้ว' },
    { value: 'CANCELLED', label: 'ยกเลิก' },
  ];

  constructor(
    private readonly permissionService: PermissionService,
    private readonly partIssueService: PartIssueService,
    private readonly purchaseOrderService: PurchaseOrderService,
    private readonly modalCommonService: ModalCommonService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.loadIssues();
    void this.loadIncomingPurchaseOrders();
  }

  async refresh(): Promise<void> {
    await Promise.all([this.loadIssues(), this.loadIncomingPurchaseOrders()]);
  }

  async loadIncomingPurchaseOrders(): Promise<void> {
    this.isLoadingIncoming = true;
    this.incomingLoadError = false;
    try {
      const response = await this.purchaseOrderService.incomingByProduct();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.incomingByProduct = {};
        this.incomingLoadError = true;
        return;
      }
      this.incomingByProduct = Object.fromEntries(
        response.resultData.map((item) => [item.productId, item]),
      );
    } catch {
      this.incomingByProduct = {};
      this.incomingLoadError = true;
    } finally {
      this.isLoadingIncoming = false;
    }
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  async loadIssues(): Promise<void> {
    const requestId = ++this.latestRequestId;
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const response = await this.partIssueService.getList({
        page: this.page,
        limit: this.limit,
        status: this.activeFilter === 'ALL' ? undefined : this.activeFilter,
        search: this.searchTerm.trim() || undefined,
      });
      if (requestId !== this.latestRequestId) return;
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถโหลดคิวเบิกอะไหล่ได้';
        return;
      }
      this.total = response.resultData.total;
      this.totalPages = Math.max(response.resultData.totalPages, 1);
      if (this.page > this.totalPages) {
        this.page = this.totalPages;
        void this.loadIssues();
        return;
      }
      this.issues = response.resultData.data;
      this.counts = response.resultData.counts ?? this.countIssues(response.resultData.data);
      const currentIssueNos = new Set(this.issues.map((issue) => issue.issueNo));
      this.selectedIssueNos = this.selectedIssueNos.filter((issueNo) => currentIssueNos.has(issueNo));
    } catch (error) {
      if (requestId !== this.latestRequestId) return;
      console.error('Failed to load part issue queue:', error);
      this.errorMessage = 'ไม่สามารถโหลดคิวเบิกอะไหล่ได้';
    } finally {
      if (requestId === this.latestRequestId) this.isLoading = false;
    }
  }

  get visibleIssues(): IPartIssue[] {
    return [...this.issues].sort((left, right) => this.statusPriority(left.status) - this.statusPriority(right.status));
  }

  filterCount(filter: IssueFilter): number {
    if (filter === 'ALL') return this.counts.total;
    if (filter === 'OPEN') return this.counts.open;
    if (filter === 'REQUESTED') return this.counts.requested;
    if (filter === 'RESERVED') return this.counts.reserved;
    if (filter === 'PARTIAL') return this.counts.partial;
    if (filter === 'ISSUED') return this.counts.issued;
    return this.counts.cancelled;
  }

  onSearchChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page = 1;
      void this.loadIssues();
    }, 300);
  }

  setFilter(filter: IssueFilter): void {
    if (this.activeFilter === filter) return;
    this.activeFilter = filter;
    this.page = 1;
    void this.loadIssues();
  }

  changePage(delta: number): void {
    const nextPage = this.page + delta;
    if (nextPage < 1 || nextPage > this.totalPages || this.isLoading) return;
    this.page = nextPage;
    void this.loadIssues();
  }

  private countIssues(issues: IPartIssue[]) {
    const requested = issues.filter((issue) => issue.status === 'REQUESTED').length;
    const reserved = issues.filter((issue) => issue.status === 'RESERVED').length;
    const partial = issues.filter((issue) => issue.status === 'PARTIAL').length;
    const issued = issues.filter((issue) => issue.status === 'ISSUED').length;
    const cancelled = issues.filter((issue) => issue.status === 'CANCELLED').length;
    return {
      total: issues.length,
      open: requested + reserved + partial,
      requested,
      reserved,
      partial,
      readyToIssue: reserved + partial,
      issued,
      cancelled,
    };
  }

  private statusPriority(status: IPartIssue['status']): number {
    return { REQUESTED: 1, RESERVED: 2, PARTIAL: 3, ISSUED: 4, CANCELLED: 5 }[status];
  }

  get actionableCount(): number {
    return this.counts.open;
  }

  get requestedCount(): number {
    return this.counts.requested;
  }

  get readyToIssueCount(): number {
    return this.counts.readyToIssue;
  }

  statusLabel(status: IPartIssue['status']): string {
    return {
      REQUESTED: 'รอ Store จองอะไหล่',
      RESERVED: 'จองแล้ว · พร้อมจ่าย',
      PARTIAL: 'เบิกบางส่วน',
      ISSUED: 'จ่ายครบแล้ว',
      CANCELLED: 'ยกเลิกแล้ว',
    }[status];
  }

  statusClass(status: IPartIssue['status']): string {
    return {
      REQUESTED: 'badge-warning',
      RESERVED: 'badge-info',
      PARTIAL: 'badge-primary',
      ISSUED: 'badge-success',
      CANCELLED: 'badge-neutral',
    }[status];
  }

  totalQuantity(issue: IPartIssue, key: 'requestedQty' | 'reservedQty' | 'issuedQty'): number {
    return issue.items.reduce((total, item) => total + item[key], 0);
  }

  hasReservedItems(issue: IPartIssue): boolean {
    return issue.items.some((item) => item.reservedQty > 0);
  }

  canReserve(issue: IPartIssue): boolean {
    return issue.status !== 'ISSUED' && issue.status !== 'CANCELLED' && issue.items.some(
      (item) => item.requestedQty > item.reservedQty + item.issuedQty,
    );
  }

  isIssueSelected(issueNo: string): boolean {
    return this.selectedIssueNos.includes(issueNo);
  }

  canSelectIssue(issue: IPartIssue): boolean {
    return this.canReserve(issue) || this.hasReservedItems(issue);
  }

  get selectedIssueCount(): number {
    return this.selectedIssueNos.length;
  }

  get selectableVisibleIssueCount(): number {
    return this.visibleIssues.filter((issue) => this.canSelectIssue(issue)).length;
  }

  get areAllSelectableVisibleIssuesSelected(): boolean {
    const selectableIssueNos = this.visibleIssues
      .filter((issue) => this.canSelectIssue(issue))
      .map((issue) => issue.issueNo);
    return selectableIssueNos.length > 0
      && selectableIssueNos.every((issueNo) => this.isIssueSelected(issueNo));
  }

  toggleIssueSelection(issue: IPartIssue): void {
    if (!this.canSelectIssue(issue)) return;

    if (this.isIssueSelected(issue.issueNo)) {
      this.selectedIssueNos = this.selectedIssueNos.filter((issueNo) => issueNo !== issue.issueNo);
      return;
    }

    this.selectedIssueNos = [...this.selectedIssueNos, issue.issueNo];
  }

  toggleVisibleSelection(): void {
    const visibleIssueNos = this.visibleIssues
      .filter((issue) => this.canSelectIssue(issue))
      .map((issue) => issue.issueNo);
    const allSelected = visibleIssueNos.length > 0
      && visibleIssueNos.every((issueNo) => this.isIssueSelected(issueNo));

    if (allSelected) {
      this.selectedIssueNos = this.selectedIssueNos.filter((issueNo) => !visibleIssueNos.includes(issueNo));
      return;
    }

    this.selectedIssueNos = Array.from(new Set([...this.selectedIssueNos, ...visibleIssueNos]));
  }

  clearSelection(): void {
    this.selectedIssueNos = [];
  }

  async reserveSelected(): Promise<void> {
    const selected = this.issues.filter(
      (issue) => this.isIssueSelected(issue.issueNo) && this.canReserve(issue),
    );
    if (!selected.length) {
      this.showFeedback('error', 'ยังไม่มีงานที่จองได้', 'เลือกรายการที่อยู่ในสถานะรอจองก่อน');
      return;
    }

    this.isBulkActionRunning = true;
    this.errorMessage = '';
    try {
      const result = await this.runBulkActions(
        selected.map((issue) => () => this.partIssueService.reserve(issue.issueNo)),
      );
      await this.loadIssues();
      this.clearSelection();
      this.showBulkFeedback(result, 'จองอะไหล่');
    } finally {
      this.isBulkActionRunning = false;
    }
  }

  async issueSelected(): Promise<void> {
    const selected = this.issues.filter(
      (issue) => this.isIssueSelected(issue.issueNo) && this.hasReservedItems(issue),
    );
    if (!selected.length) {
      this.showFeedback('error', 'ยังไม่มีงานที่พร้อมจ่าย', 'เลือกรายการที่มีอะไหล่ถูกจองไว้ก่อน');
      return;
    }

    this.isBulkActionRunning = true;
    this.errorMessage = '';
    try {
      const result = await this.runBulkActions(
        selected.map((issue) => () => this.partIssueService.issue(issue.issueNo, {
          items: issue.items
            .filter((item) => item.reservedQty > 0)
            .map((item) => ({ productId: item.productId, issuedQty: item.reservedQty })),
        })),
      );
      await this.loadIssues();
      this.clearSelection();
      this.showBulkFeedback(result, 'ยืนยันจ่ายอะไหล่');
    } finally {
      this.isBulkActionRunning = false;
    }
  }

  async reserve(issue: IPartIssue): Promise<void> {
    await this.runAction(
      issue.issueNo,
      () => this.partIssueService.reserve(issue.issueNo),
      'จองอะไหล่สำเร็จ',
    );
  }

  openIssueModal(issue: IPartIssue): void {
    if (!this.hasReservedItems(issue)) {
      this.showFeedback('error', 'ยังจ่ายอะไหล่ไม่ได้', 'กรุณาจองอะไหล่ก่อน แล้วจึงยืนยันการจ่าย');
      return;
    }

    this.selectedIssue = issue;
    this.processRemark = '';
    this.issueQuantities[issue.issueNo] = {};
    issue.items.forEach((item) => {
      if (item.reservedQty > 0) {
        this.issueQuantities[issue.issueNo][item.productId] = item.reservedQty;
      }
    });
    this.isIssueModalOpen = true;
  }

  closeIssueModal(): void {
    if (!this.actionIssueNo) {
      this.isIssueModalOpen = false;
      this.selectedIssue = null;
    }
  }

  getIssueQuantity(issue: IPartIssue, productId: string): number {
    return this.issueQuantities[issue.issueNo]?.[productId] ?? 0;
  }

  setIssueQuantity(issue: IPartIssue, productId: string, value: number): void {
    this.issueQuantities[issue.issueNo] ??= {};
    this.issueQuantities[issue.issueNo][productId] = Number(value);
  }

  async submitIssue(): Promise<void> {
    const issue = this.selectedIssue;
    if (!issue) return;

    const items = issue.items
      .map((item) => ({
        productId: item.productId,
        issuedQty: this.getIssueQuantity(issue, item.productId),
      }))
      .filter((item) => item.issuedQty > 0);

    const invalid = items.some((item) => {
      const source = issue.items.find((issueItem) => issueItem.productId === item.productId);
      return !Number.isInteger(item.issuedQty) || item.issuedQty > (source?.reservedQty ?? 0);
    });

    if (!items.length || invalid) {
      this.showFeedback('error', 'จำนวนไม่ถูกต้อง', 'จำนวนที่จ่ายต้องเป็นจำนวนเต็มและไม่เกินจำนวนที่จองไว้');
      return;
    }

    const completed = await this.runAction(
      issue.issueNo,
      () => this.partIssueService.issue(issue.issueNo, {
        items,
        remark: this.processRemark.trim() || undefined,
      }),
      'ยืนยันจ่ายอะไหล่สำเร็จ',
    );
    if (completed) this.closeIssueModal();
  }

  openCancelModal(issue: IPartIssue): void {
    this.cancelTarget = issue;
    this.cancelRemark = '';
    this.isCancelModalOpen = true;
  }

  closeCancelModal(): void {
    if (!this.actionIssueNo) {
      this.isCancelModalOpen = false;
      this.cancelTarget = null;
      this.cancelRemark = '';
    }
  }

  async cancelIssue(): Promise<void> {
    const issue = this.cancelTarget;
    const remark = this.cancelRemark.trim();
    if (!issue || !remark) return;

    const completed = await this.runAction(
      issue.issueNo,
      () => this.partIssueService.cancel(issue.issueNo, remark),
      'ยกเลิกคำขอเบิกแล้ว',
    );
    if (completed) this.closeCancelModal();
  }

  hasReturnableItems(issue: IPartIssue): boolean {
    return issue.items.some((item) => item.issuedQty > (item.returnedQty ?? 0));
  }

  returnableQuantity(item: IPartIssue['items'][number]): number {
    return Math.max(0, item.issuedQty - (item.returnedQty ?? 0));
  }

  openReturnModal(issue: IPartIssue): void {
    if (!this.hasReturnableItems(issue)) return;
    this.returnTarget = issue;
    this.returnRemark = '';
    this.returnQuantities = Object.fromEntries(
      issue.items.map((item) => [item.productId, this.returnableQuantity(item)]),
    );
    this.isReturnModalOpen = true;
  }

  closeReturnModal(): void {
    if (this.actionIssueNo) return;
    this.isReturnModalOpen = false;
    this.returnTarget = null;
    this.returnQuantities = {};
    this.returnRemark = '';
  }

  async submitReturn(): Promise<void> {
    const issue = this.returnTarget;
    if (!issue) return;
    const items = issue.items
      .map((item) => ({ productId: item.productId, returnedQty: Number(this.returnQuantities[item.productId]) }))
      .filter((item) => item.returnedQty > 0);
    const invalid = items.some((item) => {
      const source = issue.items.find((issueItem) => issueItem.productId === item.productId);
      return !Number.isInteger(item.returnedQty) || item.returnedQty > (source ? this.returnableQuantity(source) : 0);
    });
    if (!items.length || invalid) {
      this.showFeedback('error', 'จำนวนไม่ถูกต้อง', 'จำนวนคืนต้องเป็นจำนวนเต็มและไม่เกินยอดที่ยังไม่ได้คืน');
      return;
    }

    const completed = await this.runAction(
      issue.issueNo,
      () => this.partIssueService.returnIssuedParts(issue.issueNo, {
        items,
        remark: this.returnRemark.trim() || undefined,
      }),
      'คืนอะไหล่เข้าสต็อกแล้ว',
    );
    if (completed) this.closeReturnModal();
  }

  private async runAction(
    issueNo: string,
    action: () => Promise<IBaseResponse<IPartIssue>>,
    successMessage: string,
  ): Promise<boolean> {
    this.actionIssueNo = issueNo;
    this.errorMessage = '';
    try {
      const response = await action();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถดำเนินการกับคำขอเบิกได้';
        this.showFeedback('error', 'ดำเนินการไม่สำเร็จ', this.errorMessage);
        return false;
      }
      await this.loadIssues();
      this.showFeedback('success', successMessage, `เอกสาร ${issueNo} ถูกบันทึกในระบบแล้ว`);
      return true;
    } catch (error) {
      console.error('Failed to process part issue:', error);
      this.errorMessage = 'ไม่สามารถดำเนินการกับคำขอเบิกได้';
      this.showFeedback('error', 'ดำเนินการไม่สำเร็จ', this.errorMessage);
      return false;
    } finally {
      this.actionIssueNo = '';
    }
  }

  private async runBulkActions<T>(
    actions: Array<() => Promise<IBaseResponse<T>>>,
  ): Promise<{ succeeded: number; failed: number }> {
    const summary = { succeeded: 0, failed: 0 };
    // Process one document at a time so two selected requests cannot race
    // while reserving the same stock row in separate Mongo transactions.
    for (const action of actions) {
      try {
        const response = await action();
        if (response.resultCode === RESPONSE.SUCCESS) {
          summary.succeeded += 1;
        } else {
          summary.failed += 1;
        }
      } catch {
        summary.failed += 1;
      }
    }
    return summary;
  }

  private showBulkFeedback(
    result: { succeeded: number; failed: number },
    actionLabel: string,
  ): void {
    if (result.failed === 0) {
      this.showFeedback('success', `${actionLabel}สำเร็จ`, `ดำเนินการครบ ${result.succeeded} รายการ`);
      return;
    }

    this.showFeedback(
      'error',
      `${actionLabel}ได้บางส่วน`,
      `สำเร็จ ${result.succeeded} รายการ · ไม่สำเร็จ ${result.failed} รายการ กรุณาตรวจสอบสถานะแล้วลองใหม่`,
    );
  }

  private showFeedback(type: 'success' | 'error', title: string, subtitle: string): void {
    this.modalCommonService.open({
      type,
      title,
      subtitle,
      buttonText: 'เข้าใจแล้ว',
      height: '18rem',
    });
  }
}
