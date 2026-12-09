import { Component, ElementRef, OnInit, Optional, ViewChild } from '@angular/core';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { LoadingBarService } from '@ngx-loading-bar/core';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { EVehicleStatus } from '../../../shared/enum/vehicle.enum';
import { VEHICLE_STATUS_OPTIONS } from '../../../shared/constant/vehicle-status.constant';
import { ICustomerVehicle, IVehicleKey } from '../../../shared/interface/table-vehicle.interface';
import { IHistoryList, IQueryListHistory, IServiceHistoryResultData, ITableHeaderServiceHistory } from '../../../shared/interface/table-vehicle-service-history.interface';
import { IVehicleOverviewState } from '../../../shared/interface/customer-vehicle-management.interface';
import { DocumentCategory, IVehicleDocument } from '../../../shared/components/vehicle-documents/vehicle-documents.component';
import { IWorkOrderItem, IWorkOrderSummary } from '../../../shared/components/vehicle-work-orders/vehicle-work-orders.component';
import { ModalConditionComponent } from '../../../shared/components/modal-condition/modal-condition.component';
import { ModalConditionService } from '../../../shared/components/modal-condition/modal-condition.service';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { VehicleManagementService } from '../../../shared/services/vehicle-management.service';
import { BillingService } from '../../../shared/services/billing.service';
import { IInvoice } from '../../../shared/interface/billing.interface';
import { PermissionService } from '../../../shared/services/permission.service';

export type VehicleDetailTab = 'overview' | 'history' | 'work-orders' | 'documents';

@Component({
  selector: 'app-vehicle-detail',
  standalone: false,
  templateUrl: './vehicle-detail.component.html',
  styleUrl: './vehicle-detail.component.scss',
})
export class VehicleDetailComponent implements OnInit {
  @ViewChild(ModalConditionComponent) modalConditionComponent!: ModalConditionComponent;
  @ViewChild(PaginationComponent) paginationComponent!: PaginationComponent;
  @ViewChild('documentUploadInput') documentUploadInput?: ElementRef<HTMLInputElement>;

  readonly validTabs: VehicleDetailTab[] = ['overview', 'history', 'work-orders', 'documents'];
  readonly statusMap = Object.fromEntries(VEHICLE_STATUS_OPTIONS.map((item) => [item.value, item]));

  activeTab: VehicleDetailTab = 'overview';
  vehicleData?: ICustomerVehicle;
  vehicleKey!: IVehicleKey;
  overviewState?: IVehicleOverviewState;
  serviceHistory: IServiceHistoryResultData = { page: 1, limit: 20, total: 0, totalPage: 0, history: [] };
  workOrders: IWorkOrderItem[] = [];
  workOrderSummary: IWorkOrderSummary = { totalOpen: 0, totalInProgress: 0, totalCompleted: 0, totalRepairCost: 0 };
  documents: IVehicleDocument[] = [];
  pendingDocument?: IVehicleDocument;
  selectedDocumentCategory: DocumentCategory = 'Other';
  previewedDocument?: IVehicleDocument;
  documentPreviewUrl?: SafeResourceUrl;
  documentPreviewObjectUrl?: string;
  documentPreviewText = '';
  invoicePreview?: IInvoice;
  invoicePreviewHtml = '';
  invoicePreviewWorkOrderNo = '';
  isInvoicePreviewOpen = false;
  isInvoicePreviewLoading = false;

  historyQuery: IQueryListHistory = { page: 1, limit: 20, sort: '' };
  isLoading = false;
  isLoadingOverView = false;
  isLoadingHistory = false;
  isLoadingWorkOrder = false;
  isLoadingDocument = false;
  isUploadingDocument = false;
  isDocumentPreviewLoading = false;
  isLoadingDelete = false;
  canViewFinancialHistory = true;

  headers: ITableHeaderServiceHistory[] = [
    { headerName: 'workOrderNo', valueType: 'string', isSort: true, i18nKey: 'หมายเลขงาน' },
    { headerName: 'date', valueType: 'date', isSort: true, i18nKey: 'วันที่' },
    { headerName: 'mileage', valueType: 'number', isSort: true, i18nKey: 'ไมล์ (กม.)' },
    { headerName: 'service', valueType: 'string', i18nKey: 'รายการบริการ' },
    { headerName: 'status', valueType: 'badge', isSort: true, i18nKey: 'สถานะ' },
    { headerName: 'totalAmount', valueType: 'currency', isSort: true, i18nKey: 'ค่าบริการ' },
    { headerName: 'mechanic', valueType: 'string', isSort: true, i18nKey: 'ช่างผู้ดูแล' },
    { headerName: 'action', valueType: 'action', i18nKey: 'จัดการ' },
  ];

  private readonly loadedTabs = new Set<VehicleDetailTab>();
  private allServiceHistory: IHistoryList[] = [];

  constructor(
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly loadingBarService: LoadingBarService,
    private readonly modalConditionService: ModalConditionService,
    private readonly modalCommonService: ModalCommonService,
    private readonly vehicleManagementService: VehicleManagementService,
    private readonly sanitizer: DomSanitizer,
    private readonly permissionService: PermissionService,
    @Optional() private readonly billingService?: BillingService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.canViewFinancialHistory = this.permissionService.isViewInvoices;
    if (!this.canViewFinancialHistory) {
      this.headers = this.headers.filter((header) => header.headerName !== 'totalAmount');
      this.headers = this.headers.filter((header) => header.headerName !== 'action');
    }

    this.route.paramMap.subscribe((params) => {
      const licensePlate = params.get('licensePlate');
      const province = params.get('province');
      if (!licensePlate || !province) {
        void this.router.navigate(['/portal/vehicle']);
        return;
      }

      const hasChanged =
        this.vehicleKey &&
        (this.vehicleKey.licensePlate !== licensePlate ||
          this.vehicleKey.province !== province);
      this.vehicleKey = { licensePlate, province };

      if (hasChanged) {
        this.resetVehicleWorkspace();
      }

      void this.getVehicle();
      this.loadCurrentTab();
    });
    this.route.queryParams.subscribe((params) => this.updateQueryParams(params));
  }

  private updateQueryParams(params: Params): void {
    const requestedTab = params['tab'] as VehicleDetailTab | undefined;
    this.activeTab = this.validTabs.includes(requestedTab as VehicleDetailTab)
      ? (requestedTab as VehicleDetailTab)
      : 'overview';
    if (this.activeTab === 'history') {
      this.historyQuery.page = this.readPositiveNumber(params['historyPage'], 1);
      this.historyQuery.limit = this.readPositiveNumber(params['historyLimit'], 20);
      this.historyQuery.sort = params['historySort'] ?? '';
    }
    this.loadCurrentTab();
  }

  async getVehicle(): Promise<void> {
    const vehicleKey = { ...this.vehicleKey };
    this.isLoading = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const response = await this.vehicleManagementService.getVehicleDetail(vehicleKey.licensePlate, vehicleKey.province);
      if (!this.isCurrentVehicle(vehicleKey)) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.vehicleData = response.resultData;
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.isLoading = false;
      loader.complete();
    }
  }

  async getOverview(): Promise<void> {
    const vehicleKey = { ...this.vehicleKey };
    this.isLoadingOverView = true;
    try {
      const response = await this.vehicleManagementService.getVehicleOverview(vehicleKey.licensePlate, vehicleKey.province);
      if (!this.isCurrentVehicle(vehicleKey)) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.overviewState = response.resultData;
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.isLoadingOverView = false;
    }
  }

  async getHistory(): Promise<void> {
    const vehicleKey = { ...this.vehicleKey };
    this.isLoadingHistory = true;
    try {
      const response = await this.vehicleManagementService.getVehicleServices(vehicleKey.licensePlate, vehicleKey.province);
      if (!this.isCurrentVehicle(vehicleKey)) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.allServiceHistory = response.resultData.history ?? [];
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      } else {
        this.allServiceHistory = [];
        this.showLoadError();
      }
      this.applyHistoryView();
    } catch {
      this.allServiceHistory = [];
      this.applyHistoryView();
      this.showLoadError();
    } finally {
      this.isLoadingHistory = false;
    }
  }

  async getWorkOrders(): Promise<void> {
    const vehicleKey = { ...this.vehicleKey };
    this.isLoadingWorkOrder = true;
    try {
      const response = await this.vehicleManagementService.getVehicleWorkOrders(vehicleKey.licensePlate, vehicleKey.province);
      if (!this.isCurrentVehicle(vehicleKey)) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.workOrders = response.resultData ?? [];
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      } else {
        this.workOrders = [];
        this.showLoadError();
      }
      this.updateWorkOrderSummary();
    } catch {
      this.workOrders = [];
      this.updateWorkOrderSummary();
      this.showLoadError();
    } finally {
      this.isLoadingWorkOrder = false;
    }
  }

  async getDocuments(): Promise<void> {
    const vehicleKey = { ...this.vehicleKey };
    this.isLoadingDocument = true;
    try {
      const response = await this.vehicleManagementService.getVehicleDocuments(vehicleKey.licensePlate, vehicleKey.province);
      if (!this.isCurrentVehicle(vehicleKey)) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.documents = response.resultData ?? [];
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.isLoadingDocument = false;
    }
  }

  changeTab(tab: VehicleDetailTab): void {
    if (this.activeTab === tab) return;
    this.router.navigate([], { relativeTo: this.route, replaceUrl: true, queryParams: this.getTabQueryParams(tab) });
  }

  onSort(sort: string[]): void {
    this.historyQuery.sort = sort.join(',');
    this.historyQuery.page = 1;
    this.updateHistoryQueryParams();
  }

  onChangePage(event: { page: number; pageSize: number }): void {
    this.historyQuery.page = event.page;
    this.historyQuery.limit = event.pageSize;
    this.updateHistoryQueryParams();
  }

  async onViewService(history: IHistoryList): Promise<void> {
    const workOrderNo = history.workOrderNo;
    if (!this.canViewFinancialHistory || !this.billingService || !workOrderNo || this.isInvoicePreviewLoading) return;
    this.closeInvoicePreview();
    this.invoicePreviewWorkOrderNo = workOrderNo;
    this.isInvoicePreviewLoading = true;
    try {
      let invoice: IInvoice | undefined;
      if (history.invoiceId) {
        const directResponse = await this.billingService.getInvoice(history.invoiceId);
        if (directResponse.resultCode === RESPONSE.SUCCESS) {
          invoice = directResponse.resultData;
        }
      }

      if (!invoice) {
        const response = await this.billingService.getInvoices({
          page: 1,
          limit: 20,
          keyword: workOrderNo,
        });
        if (response.resultCode !== RESPONSE.SUCCESS) {
          this.showAlert('เปิดใบแจ้งหนี้ไม่สำเร็จ', response.developerMessage || 'ไม่สามารถค้นหาใบแจ้งหนี้ได้');
          return;
        }
        invoice = response.resultData?.data.find((item) => item.workOrderNo === workOrderNo);
      }

      if (!invoice) {
        this.showAlert('ยังไม่พบใบแจ้งหนี้', `ไม่พบ Invoice ที่ผูกกับใบงาน ${workOrderNo}`);
        return;
      }
      this.invoicePreview = invoice;
      this.invoicePreviewHtml = await this.billingService.getPrintableInvoice(invoice._id);
      this.isInvoicePreviewOpen = true;
    } catch {
      this.showAlert('เปิดใบแจ้งหนี้ไม่สำเร็จ', 'กรุณาลองใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ');
    } finally {
      this.isInvoicePreviewLoading = false;
    }
  }

  closeInvoicePreview(): void {
    this.isInvoicePreviewOpen = false;
    this.invoicePreview = undefined;
    this.invoicePreviewHtml = '';
    this.invoicePreviewWorkOrderNo = '';
  }

  createWorkOrder(): void {
    if (!this.vehicleData?._id) return;
    this.router.navigate(['/portal/repair/work-orders'], { queryParams: { openCreate: 'true', vehicleId: this.vehicleData._id } });
  }

  openWorkOrder(workOrderNo: string | number): void {
    this.router.navigate(['/portal/repair/work-orders', workOrderNo]);
  }

  triggerDocumentUpload(category: DocumentCategory): void {
    if (this.isUploadingDocument) return;
    this.selectedDocumentCategory = category;
    const input = this.documentUploadInput?.nativeElement;
    if (!input) return;
    input.value = '';
    input.click();
  }

  async onDocumentFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const allowedExtensions = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'zip'];
    if (file.type.startsWith('image/') || !allowedExtensions.includes(extension)) {
      this.showAlert('รูปภาพยังไม่รองรับ', 'รองรับเฉพาะ PDF, Word, Excel, CSV, TXT และ ZIP เท่านั้น');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.showAlert('ไฟล์มีขนาดใหญ่เกินกำหนด', 'กรุณาเลือกเอกสารที่มีขนาดไม่เกิน 5 MB');
      return;
    }

    this.isUploadingDocument = true;
    try {
      const response = await this.vehicleManagementService.uploadVehicleDocument(
        this.vehicleKey.licensePlate,
        this.vehicleKey.province,
        {
          name: file.name,
          category: this.selectedDocumentCategory,
          extension,
          mimeType: this.getMimeType(file, extension),
          content: await this.readFileAsDataUrl(file),
        },
      );
      if (response.resultCode === RESPONSE.SUCCESS || response.resultCode === RESPONSE.CREATED) {
        this.upsertDocument(response.resultData);
        void this.getDocuments();
        this.modalCommonService.open({ type: 'success', title: 'อัปโหลดเอกสารสำเร็จ', subtitle: 'เอกสารถูกบันทึกไว้กับรถคันนี้แล้ว', buttonText: 'ตกลง' });
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.isUploadingDocument = false;
    }
  }

  async previewDocument(vehicleDocument: IVehicleDocument): Promise<void> {
    this.closeDocumentPreview();
    this.previewedDocument = vehicleDocument;
    this.isDocumentPreviewLoading = true;

    try {
      const blob = await this.getDocumentBlob(vehicleDocument);
      if (!blob) {
        this.closeDocumentPreview();
        return;
      }

      this.documentPreviewObjectUrl = URL.createObjectURL(blob);
      this.documentPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        this.documentPreviewObjectUrl,
      );
      this.documentPreviewText = this.isTextDocument(vehicleDocument)
        ? await blob.text()
        : '';
    } finally {
      this.isDocumentPreviewLoading = false;
    }
  }

  async downloadDocument(vehicleDocument: IVehicleDocument): Promise<void> {
    const fileUrl = await this.getDocumentObjectUrl(vehicleDocument);
    if (!fileUrl) return;
    this.downloadFromUrl(fileUrl, vehicleDocument.name);
    URL.revokeObjectURL(fileUrl);
  }

  closeDocumentPreview(): void {
    if (this.documentPreviewObjectUrl) {
      URL.revokeObjectURL(this.documentPreviewObjectUrl);
    }
    this.previewedDocument = undefined;
    this.documentPreviewUrl = undefined;
    this.documentPreviewObjectUrl = undefined;
    this.documentPreviewText = '';
    this.isDocumentPreviewLoading = false;
  }

  openDocumentPreviewInNewTab(): void {
    if (this.documentPreviewObjectUrl) {
      window.open(this.documentPreviewObjectUrl, '_blank', 'noopener');
    }
  }

  downloadPreviewedDocument(): void {
    if (this.previewedDocument && this.documentPreviewObjectUrl) {
      this.downloadFromUrl(this.documentPreviewObjectUrl, this.previewedDocument.name);
    }
  }

  getDocumentPreviewKind(vehicleDocument: IVehicleDocument): 'pdf' | 'text' | 'file' {
    if (vehicleDocument.type.toLowerCase() === 'pdf') return 'pdf';
    return this.isTextDocument(vehicleDocument) ? 'text' : 'file';
  }

  getDocumentCategoryLabel(category: DocumentCategory): string {
    return {
      Invoice: 'ใบแจ้งหนี้',
      Receipt: 'ใบเสร็จ',
      Warranty: 'รับประกัน',
      Insurance: 'ประกันภัย',
      Quotation: 'ใบเสนอราคา',
      Other: 'อื่น ๆ',
    }[category];
  }

  formatDocumentSize(size: number): string {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  formatDocumentDate(value: string): string {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }

  confirmDeleteDocument(vehicleDocument: IVehicleDocument): void {
    this.pendingDocument = vehicleDocument;
    this.modalConditionService.open({
      type: 'active',
      title: 'ลบเอกสารนี้หรือไม่?',
      subtitle: `เอกสาร <b>${this.escapeHtml(vehicleDocument.name)}</b> จะไม่แสดงในประวัติรถอีก`,
      submitText: 'ลบเอกสาร',
    });
  }

  editVehicle(): void {
    this.router.navigate(['/portal/vehicle', this.vehicleKey.licensePlate, this.vehicleKey.province, 'edit']);
  }

  deleteVehicle(): void {
    this.modalConditionService.open({ type: 'change', title: 'คุณต้องการลบรถลูกค้าคันนี้หรือไม่?', subtitle: 'การลบไม่สามารถย้อนกลับได้', submitText: 'ลบรถ' });
  }

  back(): void { history.back(); }

  formatNumber(value: number | string | undefined): string {
    return new Intl.NumberFormat('th-TH').format(Number(value) || 0);
  }

  getStatus(status: EVehicleStatus | undefined) {
    return this.statusMap[status as EVehicleStatus] ?? { label: '-', color: '#6B7280', badge: 'badge-neutral' };
  }

  readonly tabs: ReadonlyArray<{ id: VehicleDetailTab; label: string; icon: string }> = [
    { id: 'overview', label: 'Overview', icon: 'layout-dashboard' },
    { id: 'history', label: 'Service History', icon: 'history' },
    { id: 'work-orders', label: 'Work Orders', icon: 'wrench' },
    { id: 'documents', label: 'Documents', icon: 'file-text' },
  ];

  copyVin(vin: string): void {
    if (vin && navigator.clipboard) void navigator.clipboard.writeText(vin);
  }

  async handleOnModalConfirm(flag: string): Promise<void> {
    if (flag === 'change') await this.deleteCustomerVehicle();
    if (flag === 'active' && this.pendingDocument) await this.deleteDocument(this.pendingDocument);
  }

  private getTabQueryParams(tab: VehicleDetailTab): Params {
    if (tab === 'history') {
      return { tab, historyPage: this.historyQuery.page, historyLimit: this.historyQuery.limit, historySort: this.historyQuery.sort || undefined };
    }
    return { tab };
  }

  private loadCurrentTab(): void {
    if (this.activeTab === 'overview') {
      if (!this.loadedTabs.has('overview')) {
        this.loadedTabs.add('overview');
        void this.getOverview();
      }
      return;
    }
    if (this.activeTab === 'history') return void this.getHistory();
    if (this.activeTab === 'work-orders') return void this.getWorkOrders();
    void this.getDocuments();
  }

  private updateHistoryQueryParams(): void {
    this.router.navigate([], { relativeTo: this.route, replaceUrl: true, queryParams: this.getTabQueryParams('history') });
  }

  private resetVehicleWorkspace(): void {
    this.loadedTabs.clear();
    this.vehicleData = undefined;
    this.overviewState = undefined;
    this.allServiceHistory = [];
    this.applyHistoryView();
    this.workOrders = [];
    this.updateWorkOrderSummary();
    this.documents = [];
    this.pendingDocument = undefined;
  }

  private isCurrentVehicle(vehicleKey: IVehicleKey): boolean {
    return (
      this.vehicleKey.licensePlate === vehicleKey.licensePlate &&
      this.vehicleKey.province === vehicleKey.province
    );
  }

  private applyHistoryView(): void {
    const sorted = [...this.allServiceHistory];
    const [field, direction] = (this.historyQuery.sort || 'date.desc').split('.');
    sorted.sort((left, right) => {
      const a = (left as unknown as Record<string, unknown>)[field];
      const b = (right as unknown as Record<string, unknown>)[field];
      const result = typeof a === 'number' && typeof b === 'number'
        ? a - b
        : String(a ?? '').localeCompare(String(b ?? ''), 'th');
      return direction === 'asc' ? result : -result;
    });
    const start = (this.historyQuery.page - 1) * this.historyQuery.limit;
    this.serviceHistory = {
      page: this.historyQuery.page,
      limit: this.historyQuery.limit,
      total: sorted.length,
      totalPage: Math.ceil(sorted.length / this.historyQuery.limit),
      history: sorted.slice(start, start + this.historyQuery.limit),
    };
  }

  private updateWorkOrderSummary(): void {
    this.workOrderSummary = {
      totalOpen: this.workOrders.filter((item) => item.status === 'OPEN').length,
      totalInProgress: this.workOrders.filter((item) => item.status === 'IN_PROGRESS').length,
      totalCompleted: this.workOrders.filter((item) => item.status === 'COMPLETED').length,
      totalRepairCost: this.workOrders.reduce((total, item) => total + Number(item.costs?.total ?? 0), 0),
    };
  }

  private async getDocumentObjectUrl(vehicleDocument: IVehicleDocument): Promise<string | null> {
    const blob = await this.getDocumentBlob(vehicleDocument);
    return blob ? URL.createObjectURL(blob) : null;
  }

  private async getDocumentBlob(vehicleDocument: IVehicleDocument): Promise<Blob | null> {
    try {
      const response = await this.vehicleManagementService.getVehicleDocumentContent(this.vehicleKey.licensePlate, this.vehicleKey.province, vehicleDocument.id);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.showLoadError();
        return null;
      }
      const content = response.resultData.content;
      const bytes = atob(content.slice(content.indexOf(',') + 1));
      const values = new Uint8Array(bytes.length);
      for (let index = 0; index < bytes.length; index += 1) values[index] = bytes.charCodeAt(index);
      return new Blob([values], { type: response.resultData.mimeType });
    } catch {
      this.showLoadError();
      return null;
    }
  }

  private isTextDocument(vehicleDocument: IVehicleDocument): boolean {
    return ['txt', 'csv'].includes(vehicleDocument.type.toLowerCase());
  }

  private downloadFromUrl(fileUrl: string, filename: string): void {
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = filename;
    link.click();
  }

  private async deleteCustomerVehicle(): Promise<void> {
    this.isLoadingDelete = true;
    try {
      this.modalConditionComponent.onClose();
      const response = await this.vehicleManagementService.deleteCustomerVehicle(this.vehicleKey.licensePlate, this.vehicleKey.province);
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.modalCommonService.open({ type: 'success', title: 'ลบรถสำเร็จ', subtitle: 'รถคันนี้ถูกลบออกจากระบบแล้ว', buttonText: 'ตกลง' });
        await this.router.navigate(['/portal/vehicle']);
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.isLoadingDelete = false;
    }
  }

  private async deleteDocument(vehicleDocument: IVehicleDocument): Promise<void> {
    this.isLoadingDelete = true;
    try {
      this.modalConditionComponent.onClose();
      const response = await this.vehicleManagementService.deleteVehicleDocument(this.vehicleKey.licensePlate, this.vehicleKey.province, vehicleDocument.id);
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.documents = this.documents.filter((item) => item.id !== vehicleDocument.id);
        this.modalCommonService.open({ type: 'success', title: 'ลบเอกสารสำเร็จ', subtitle: 'เอกสารถูกนำออกจากรายการแล้ว', buttonText: 'ตกลง' });
      } else {
        this.showLoadError();
      }
    } catch {
      this.showLoadError();
    } finally {
      this.pendingDocument = undefined;
      this.isLoadingDelete = false;
    }
  }

  private upsertDocument(vehicleDocument: IVehicleDocument): void {
    if (!vehicleDocument?.id) return;
    this.documents = [
      vehicleDocument,
      ...this.documents.filter((item) => item.id !== vehicleDocument.id),
    ];
  }

  private getMimeType(file: File, extension: string): string {
    if (file.type) return file.type;
    return {
      pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', zip: 'application/zip',
    }[extension] ?? 'application/octet-stream';
  }

  private readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  private readPositiveNumber(value: unknown, fallback: number): number {
    const numberValue = Number(value);
    return Number.isInteger(numberValue) && numberValue > 0 ? numberValue : fallback;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>'"]/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
    })[character] ?? character);
  }

  private showAlert(title: string, subtitle: string): void {
    this.modalCommonService.open({ type: 'alert', title, subtitle, buttonText: 'เข้าใจแล้ว' });
  }

  private showLoadError(): void {
    this.showAlert('ไม่สามารถทำรายการได้', 'กรุณาลองใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ');
  }
}
