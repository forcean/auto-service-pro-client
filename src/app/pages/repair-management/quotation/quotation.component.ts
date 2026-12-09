import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EQuotationStatus,
  IQuotationListItem,
} from '../../../shared/interface/quotation.interface';
import {
  ITableHeaderQuotation,
  IQuotationResultData,
  IQueryListQuotation,
} from '../../../shared/interface/table-quotation.interface';
import { PaginationModel } from '../../../shared/interface/pagination.model';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import {
  IWorkOrder,
  IWorkOrderQuery,
} from '../../../shared/interface/work-order.interface';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { PermissionService } from '../../../shared/services/permission.service';
import { TaskService } from '../../../shared/services/task.service';
import { Subscription } from 'rxjs';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { LoadingBarService } from '@ngx-loading-bar/core';
import { ModalConditionComponent } from '../../../shared/components/modal-condition/modal-condition.component';
import { QuotationService } from '../../../shared/services/quotation.service';
import { ModalConditionService } from '../../../shared/components/modal-condition/modal-condition.service';

interface IQuotationDashboardSummary {
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  unquotedWorkOrderCount: number;
  totalApprovedValue: number;
}

import { Car, ExternalLink, ListChecks, Plus, TriangleAlert, User } from 'lucide-angular';

@Component({
  selector: 'app-quotation',
  standalone: false,
  templateUrl: './quotation.component.html',
  styleUrl: './quotation.component.scss',
})
export class QuotationComponent implements OnInit {
  readonly icons = { car: Car, user: User, plus: Plus, alert: TriangleAlert, external: ExternalLink, preset: ListChecks };

  @ViewChild(ModalConditionComponent)
  modalConditionComponent!: ModalConditionComponent;
  quotationId!: string;
  quotationResultData!: IQuotationResultData;
  private modalSubscription: Subscription | null = null;
  summary: IQuotationDashboardSummary = {
    totalCount: 0,
    pendingCount: 0,
    approvedCount: 0,
    unquotedWorkOrderCount: 0,
    totalApprovedValue: 0,
  };

  unquotedWorkOrders: IWorkOrder[] = [];
  // Pagination and API-supported sort parameters
  page: number = 1;
  limit: number = 10;
  sortList: string = '';
  isUnquotedPanelOpen = true;
  isLoading = false;
  isLoadingDelete: boolean = false;

  additionalProblemTotal = 0;
  isLoadingAdditionalProblems = false;
  additionalProblemError = '';

  headers: ITableHeaderQuotation[] = [
    {
      headerName: 'quotationNo',
      valueType: 'string',
      isSort: true,
      i18nKey: 'เลขที่ใบเสนอราคา',
    },
    {
      headerName: 'workOrderNo',
      valueType: 'string',
      // workOrderNo is derived after the database query, so it is not sortable
      // by the current quotation API.
      isSort: false,
      i18nKey: 'Work Order',
    },
    {
      headerName: 'version',
      valueType: 'number',
      isSort: true,
      i18nKey: 'เวอร์ชัน',
    },
    {
      headerName: 'grandTotal',
      valueType: 'number',
      isSort: true,
      i18nKey: 'ยอดสุทธิ (บาท)',
    },
    {
      headerName: 'status',
      valueType: 'string',
      isSort: true,
      i18nKey: 'สถานะ',
    },
    {
      headerName: 'createdAt',
      valueType: 'date',
      isSort: true,
      i18nKey: 'วันที่สร้าง',
    },
    {
      headerName: 'actions',
      valueType: 'actions',
      isSort: false,
      i18nKey: 'การจัดการ',
    },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private workOrderService: WorkOrderService,
    private quotationService: QuotationService,
    private modalCommonService: ModalCommonService,
    private loadingBarService: LoadingBarService,
    private modalConditionService: ModalConditionService,
    private readonly permissionService: PermissionService,
    private readonly taskService: TaskService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.route.queryParams.subscribe((params) => this.updateQueryParams(params));
  }

  get canManageAdditionalProblemQueue(): boolean {
    return this.permissionService.isManageAdditionalProblems;
  }

  goToPresetManagement(): void {
    void this.router.navigate(['/portal/repair/presets']);
  }

  async fetchQuotations(): Promise<void> {
    this.isLoading = true;
    try {
      const params: IQueryListQuotation = {
        page: this.page,
        limit: this.limit,
        sort: this.sortList || undefined,
      };
      const res = await this.quotationService.getListQuotation(params);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.quotationResultData = res.resultData;
        this.calculateSummary();
      } else {
        this.quotationResultData = res.resultData;
        this.calculateSummary();
      }
    } catch (error) {
      console.log(error);
    } finally {
      this.isLoading = false;
    }
  }

  async fetchUnquotedWorkOrders(): Promise<void> {
    try {
      const params: IWorkOrderQuery = {
        page: 1,
        limit: 100,
        sort: 'createdAt.desc',
      };
      const res = await this.workOrderService.getListWorkOrder(params);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.unquotedWorkOrders = res.resultData.data.filter(
          (workOrder) => workOrder.status === EWorkOrderStatus.WAITING_QUOTATION,
        );
        this.calculateSummary();
      } else {
        this.unquotedWorkOrders = [];
        this.calculateSummary();
      }
    } catch (error) {
      console.log(error);
    }
  }

  async fetchPendingAdditionalProblems(): Promise<void> {
    if (!this.canManageAdditionalProblemQueue) return;

    this.isLoadingAdditionalProblems = true;
    this.additionalProblemError = '';
    try {
      const response = await this.taskService.getPendingAdditionalProblems({
        page: 1,
        limit: 1,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.additionalProblemTotal = 0;
        this.additionalProblemError = response.developerMessage || 'ไม่สามารถโหลดรายการปัญหาที่รอจัดการได้';
        return;
      }
      this.additionalProblemTotal = response.resultData.total;
    } catch (error) {
      console.error('Failed to load pending additional problems:', error);
      this.additionalProblemTotal = 0;
      this.additionalProblemError = 'ไม่สามารถโหลดรายการปัญหาที่รอจัดการได้';
    } finally {
      this.isLoadingAdditionalProblems = false;
    }
  }

  openAdditionalProblemQueue(): void {
    void this.router.navigate(['/portal/operations/control-center']);
  }

  async deleteQuotation(id: string) {
    this.isLoadingDelete = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      this.modalConditionComponent.onClose();
      const res = await this.quotationService.deleteQuotation(id);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.handleSuccessDelete();
        this.router.navigate(['/portal/repair/quotation']);
      } else {
        this.handleFailDelete();
      }
    } catch (error) {
      console.error('Response error', error);
      this.handleCommonError();
    } finally {
      this.isLoadingDelete = false;
      loader.complete();
    }
  }

  private updateQueryParams(params: any) {
    this.page = Number(params['page'] || this.page);
    this.limit = Number(params['limit'] || this.limit);
    this.sortList = params['sort'] || '';
    this.fetchQuotations();
    this.fetchUnquotedWorkOrders();
    void this.fetchPendingAdditionalProblems();
  }

  private calculateSummary(): void {
    const list = this.quotationResultData.data;
    const totalCount = this.quotationResultData.total;
    const pendingCount = list.filter(
      (q) =>
        q.status === EQuotationStatus.PENDING_APPROVAL ||
        q.status === EQuotationStatus.WAITING_APPROVAL,
    ).length;
    const approvedQuotations = list.filter(
      (q) => q.status === EQuotationStatus.APPROVED,
    );
    const approvedCount = approvedQuotations.length;
    const totalApprovedValue = approvedQuotations.reduce(
      (sum, q) => sum + q.grandTotal,
      0,
    );

    this.summary = {
      totalCount,
      pendingCount,
      approvedCount,
      unquotedWorkOrderCount: this.unquotedWorkOrders.length,
      totalApprovedValue,
    };
  }

  toggleUnquotedPanel(): void {
    this.isUnquotedPanelOpen = !this.isUnquotedPanelOpen;
  }

  onSort(event: string[]) {
    this.sortList = event.join(',');
    this.updateUrlParams();
  }

  onChangePage(event: PaginationModel): void {
    this.page = event.page;
    this.limit = event.pageSize;
    this.fetchQuotations();
  }

  private updateUrlParams() {
    const queryParams = {
      page: this.page.toString(),
      limit: this.limit.toString(),
      sort: this.sortList || undefined,
      status: null,
      search: null,
    };

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  goToCreate(workOrderNo?: string): void {
    if (workOrderNo) {
      this.router.navigate(['portal/repair/quotation/create'], {
        queryParams: { workOrderNo },
      });
    } else {
      this.handleCommonError();
    }
  }

  viewDetail(quotationNo: string): void {
    this.router.navigate(['/portal/repair/quotation', quotationNo, 'approval']);
  }

  onEditQuotation(quotationNo: string): void {
    const quotation = this.quotationResultData?.data.find(
      (item) => item.quotationNo === quotationNo,
    );
    const editableStatuses = [
      EQuotationStatus.DRAFT,
      EQuotationStatus.PENDING_APPROVAL,
    ];

    if (!quotation?.isLatest || !editableStatuses.includes(quotation.status)) {
      this.viewDetail(quotationNo);
      return;
    }

    this.router.navigate(['portal/repair/quotation/create'], {
      queryParams: { quotationNo },
    });
  }

  onDeleteQuotation(_id: string): void {
    this.quotationId = _id;
    this.handleModalDelete();
  }

  handleOnModalConfirm(flag: string) {
    if (flag === 'change') {
      this.deleteQuotation(this.quotationId);
    }
  }

  private handleModalDelete() {
    this.modalConditionService.open({
      type: 'change',
      title: 'คุณต้องการลบผู้ใช้นี้หรือไม่?',
      subtitle:
        'หากคุณยืนยัน ระบบจะทำการลบผู้ใช้นี้ออกจากระบบ และไม่สามารถกู้คืนได้ คลิก "ยืนยัน" เพื่อดำเนินการต่อ หรือคลิก "ยกเลิก" เพื่อออกจากหน้าต่างนี้.',
    });
  }

  private handleCommonError() {
    this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
      if (!obj?.isOpen) {
        this.router.navigate(['/portal/landing']);
        this.unsubscribeModal();
      }
    });
  }

  private handleFailDelete() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ไม่สามารถลบใบเสนอราคาได้',
      subtitle:
        'ไม่สามารถลบใบเสนอราคาได้ โปรดลองอีกครั้งหรือติดต่อ<br>ผู้ดูแลระบบหากปัญหายังคงอยู่',
      buttonText: 'ยืนยัน',
    });
  }

  private handleSuccessDelete() {
    this.modalCommonService.open({
      type: 'success',
      title: 'ลบใบเสนอราคาสำเร็จ',
      subtitle: 'ใบเสนอราคานี้ถูกลบออกจากระบบเรียบร้อยแล้ว.',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private unsubscribeModal() {
    if (this.modalSubscription) {
      this.modalSubscription.unsubscribe();
      this.modalSubscription = null;
    }
  }
}
