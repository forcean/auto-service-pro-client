import { Component, OnInit, ViewChild } from '@angular/core';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { ActivatedRoute, Router } from '@angular/router';
import { ModalConditionService } from '../../../shared/components/modal-condition/modal-condition.service';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { LoadingBarService } from '@ngx-loading-bar/core';
import {
  IQueryVehicle,
  ISearchVehicle,
  ITableHeaderVehicle,
  IVehicleDashboard,
  IVehicleKey,
  IVehicleResultData,
} from '../../../shared/interface/table-vehicle.interface';
import { EVehicleStatus } from '../../../shared/enum/vehicle.enum';
import { ModalConditionComponent } from '../../../shared/components/modal-condition/modal-condition.component';
import { VehicleManagementService } from '../../../shared/services/vehicle-management.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-vehicle-list',
  standalone: false,
  templateUrl: './vehicle-list.component.html',
  styleUrl: './vehicle-list.component.scss',
})
export class VehicleListComponent implements OnInit {
  @ViewChild(ModalConditionComponent)
  modalConditionComponent!: ModalConditionComponent;
  @ViewChild(PaginationComponent) paginationComponent!: PaginationComponent;
  // @ViewChild(ResetPasswordModuleComponent) resetPasswordModuleComponent!: ResetPasswordModuleComponent;

  licensePlate: string = '';
  keyword: string = '';
  province: string = '';
  page: number = 1;
  limit: number = 10;
  sortList: string = '';
  brand: string = '';
  vehicle: string = '';
  selectedVehicle!: IVehicleKey;
  model: string = '';
  status: EVehicleStatus | '' = '';
  vehicleList: IVehicleResultData = {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
    data: [],
  };

  isLoadingReset: boolean = false;
  isLoading: boolean = false;

  isViewVehicleList: boolean = false;
  isCreateVehicle: boolean = false;
  isUpdateVehicle: boolean = false;
  isDeleteVehicle: boolean = false;
  isViewVehicleDetail: boolean = false;
  canManageVehicleCatalog = false;

  headers: ITableHeaderVehicle[] = [
    {
      headerName: 'plateNumber',
      valueType: 'string',
      isSort: true,
      i18nKey: 'ทะเบียนรถ',
    },
    {
      headerName: 'ownerName',
      valueType: 'string',
      isSort: true,
      i18nKey: 'ผู้ครอบครอง',
    },
    {
      headerName: 'brand',
      valueType: 'string',
      isSort: true,
      i18nKey: 'ยี่ห้อ',
    },
    {
      headerName: 'model',
      valueType: 'string',
      isSort: true,
      i18nKey: 'รุ่น',
    },
    {
      headerName: 'mileage',
      valueType: 'number',
      isSort: true,
      i18nKey: 'เลขไมล์',
    },
    {
      headerName: 'registrationDt',
      valueType: 'date',
      isSort: true,
      i18nKey: 'วันที่ลงทะเบียน',
    },
    {
      headerName: 'status',
      valueType: 'string',
      isSort: true,
      i18nKey: 'สถานะ',
    },
    {
      headerName: 'action',
      valueType: 'string',
      isSort: false,
      i18nKey: 'จัดการ',
    },
  ];

  dashboard?: IVehicleDashboard;
  isDashboardLoading = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private modalConditionService: ModalConditionService,
    private modalCommonService: ModalCommonService,
    private vehicleManagementService: VehicleManagementService,
    private loadingBarService: LoadingBarService,
    private permissionService: PermissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.canManageVehicleCatalog = this.permissionService.isCreateVehicle;
    this.initializePermissions();
  }

  private initializePermissions(): void {
    void this.getDashboard();
    this.route.queryParams.subscribe((params) => this.updateQueryParams(params));
  }

  onResetCriteria() {
    this.licensePlate = '';
    this.keyword = '';
    this.province = '';
    this.model = '';
    this.brand = '';
    this.status = '';
    this.sortList = '';
    this.page = 1;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        keyword: null,
        licensePlate: null,
        province: null,
        brand: null,
        model: null,
        status: null,
        sort: null,
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  onCreate() {
    this.router.navigate(['/portal/vehicle/create']);
  }

  onManageCatalog() {
    this.router.navigate(['/portal/vehicle/catalog']);
  }

  viewDetail(event: IVehicleKey) {
    this.router.navigate([
      '/portal/vehicle',
      event.licensePlate,
      event.province,
    ]);
  }

  onEdit(event: IVehicleKey) {
    this.router.navigate([
      '/portal/vehicle',
      event.licensePlate,
      event.province,
      'edit',
    ]);
  }

  onDelete(event: IVehicleKey) {
    this.selectedVehicle = event;
    this.handleModalDelete();
  }

  private updateQueryParams(params: any) {
    this.page = this.readPositiveNumber(params['page'], 1);
    this.limit = this.readPositiveNumber(params['limit'], 10);
    this.sortList = params['sort'] || '';
    this.licensePlate = params['licensePlate'] || '';
    this.keyword = params['keyword'] || '';
    this.province = params['province'] || '';
    this.brand = params['brand'] || '';
    this.model = params['model'] || '';
    this.status = (params['status'] as EVehicleStatus) || '';
    this.getListVehicle();
  }

  private updateUrlParams() {
    const queryParams = {
      page: this.page.toString(),
      limit: this.limit.toString(),
      sort: this.sortList || undefined,
      vehicle: this.vehicle || undefined,
      keyword: this.keyword || undefined,
      licensePlate: this.licensePlate || undefined,
      province: this.province || undefined,
      brand: this.brand || undefined,
      model: this.model || undefined,
      status: this.status || undefined,
    };

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  onSearch(search: ISearchVehicle) {
    this.keyword = search.keyword || '';
    this.licensePlate = search.licensePlate || '';
    this.province = search.province || '';
    this.brand = search.brand || '';
    this.model = search.model || '';
    this.status = (search.status as EVehicleStatus) || '';
    this.page = 1;
    this.updateUrlParams();
  }

  onChangePage(event: any) {
    this.page = event.page;
    this.limit = event.pageSize;
    this.updateUrlParams();
  }

  onSort(event: string[]) {
    this.sortList = event.join(',');
    this.updateUrlParams();
  }

  private async getListVehicle() {
    this.isLoading = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const params: IQueryVehicle = {
        keyword: this.keyword || undefined,
        licensePlate: this.licensePlate || undefined,
        province: this.province || undefined,
        brand: this.brand || undefined,
        model: this.model || undefined,
        status: this.status || undefined,
        page: this.page,
        limit: this.limit,
        sort: this.sortList || 'registrationDt.desc',
      };

      const res = await this.vehicleManagementService.getListVehicle(params);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.vehicleList = {
          ...res.resultData,
          data: res.resultData?.data ?? res.resultData?.vehicles ?? [],
        };
      } else if (res.resultCode === RESPONSE.INVALID_PERMISSION) {
        this.router.navigate(['/not-found']);
      } else {
        this.handleFailResponse();
      }
    } catch {
      this.handleFailResponse();
    } finally {
      this.isLoading = false;
      loader.complete();
    }
  }

  private async deleteCustomerVehicle(vehicle: IVehicleKey) {
    this.isLoadingReset = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      this.modalConditionComponent.onClose();
      const res = await this.vehicleManagementService.deleteCustomerVehicle(
        vehicle.licensePlate,
        vehicle.province,
      );
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.handleSuccessDelete();
        await Promise.all([this.getListVehicle(), this.getDashboard()]);
      } else {
        this.handleFailDelete();
      }
    } catch (error) {
      console.error('Response error', error);
      this.handleFailDelete();
    } finally {
      this.isLoadingReset = false;
      loader.complete();
    }
  }

  async handleOnModalConfirm(flag: string) {
    if (flag === 'change') {
      this.deleteCustomerVehicle(this.selectedVehicle);
    }
  }

  private handleModalDelete() {
    this.modalConditionService.open({
      type: 'change',
      title: 'คุณต้องการลบรถลูกค้าคันนี้หรือไม่?',
      subtitle:
        'คุณต้องการยืนยันการลบหรือไม่? การคลิก ยืนยัน <br>จะลบอย่างถาวร คลิก ยกเลิก เพื่อออก',
    });
  }

  private async getDashboard(): Promise<void> {
    this.isDashboardLoading = true;
    try {
      const response = await this.vehicleManagementService.getVehicleDashboard();
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.dashboard = response.resultData;
      } else if (response.resultCode === RESPONSE.INVALID_PERMISSION) {
        await this.router.navigate(['/not-found']);
      }
    } catch {
      this.dashboard = undefined;
    } finally {
      this.isDashboardLoading = false;
    }
  }

  dashboardValue(key: keyof IVehicleDashboard): number | string {
    if (this.isDashboardLoading || !this.dashboard) return '—';
    return this.dashboard[key];
  }

  private readPositiveNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  private handleFailResponse() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ขออภัย ระบบขัดข้องในขณะนี้',
      subtitle:
        'กรุณาทำรายการใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleSuccessDelete() {
    this.modalCommonService.open({
      type: 'success',
      title: 'ลบรถในลูกค้าสำเร็จ',
      subtitle: 'รถคันนี้ถูกลบออกจากระบบเรียบร้อยแล้ว.',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleFailDelete() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ไม่สามารถลบรถคันนี้ได้',
      subtitle:
        'ไม่สามารถลบรถคันนี้ได้ โปรดลองอีกครั้งหรือติดต่อ<br>ผู้ดูแลระบบหากปัญหายังคงอยู่',
      buttonText: 'ยืนยัน',
    });
  }

}
