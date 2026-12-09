import { Component, OnInit } from '@angular/core';
import { Search } from 'lucide-angular';
import { ICustomerCrmDetail, ICustomerCrmItem } from '../../shared/interface/customer-crm.interface';
import { RESPONSE } from '../../shared/enum/response.enum';
import { ToastService } from '../../shared/services/toast.service';
import { CustomerCrmService } from '../../shared/services/customer-crm.service';
import { ModalCommonService } from '../../shared/components/modal-common/modal-common.service';
import { PermissionService } from '../../shared/services/permission.service';

@Component({
  selector: 'app-customer-crm',
  standalone: false,
  templateUrl: './customer-crm.component.html',
  styleUrl: './customer-crm.component.scss',
})
export class CustomerCrmComponent implements OnInit {
  readonly icons = { search: Search };

  customers: ICustomerCrmItem[] = [];
  selectedCustomer: ICustomerCrmDetail | null = null;
  search = '';
  page: number = 1;
  total: number = 0;
  totalPages: number = 1;
  isLoading: boolean = false;
  isDetailLoading: boolean = false;
  isEditingCustomer: boolean = false;
  isSavingCustomer: boolean = false;
  customerEditForm = {
    firstname: '',
    lastname: '',
    phoneNumber: '',
    billingName: '',
    taxId: '',
    billingAddress: '',
    branchNo: '',
  };

  constructor(
    private readonly permissionService: PermissionService,
    private readonly customerCrmService: CustomerCrmService,
    private modalCommonService: ModalCommonService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.loadCustomers();
  }

  async loadCustomers(resetPage = false): Promise<void> {
    if (resetPage) this.page = 1;
    this.isLoading = true;
    try {
      const response = await this.customerCrmService.getCustomers({
        page: this.page,
        limit: 12,
        search: this.search.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.handleFailResponse('ไม่สามารถโหลดข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
        return;
      }
      this.customers = response.resultData.data ?? [];
      this.total = response.resultData.total;
      this.totalPages = Math.max(response.resultData.totalPages, 1);
    } catch (error) {
      console.error(error);
      this.handleFailResponse('ไม่สามารถโหลดข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
    } finally {
      this.isLoading = false;
    }
  }

  async openCustomer(customer: ICustomerCrmItem): Promise<void> {
    this.isDetailLoading = true;
    this.selectedCustomer = null;
    try {
      const response = await this.customerCrmService.getCustomer(customer.id);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.handleFailResponse('ไม่สามารถโหลดข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
        return;
      }
      this.selectedCustomer = response.resultData;
      this.customerEditForm = {
        firstname: response.resultData.customer.firstname,
        lastname: response.resultData.customer.lastname,
        phoneNumber: response.resultData.customer.phoneNumber,
        billingName: response.resultData.customer.billingName ?? '',
        taxId: response.resultData.customer.taxId ?? '',
        billingAddress: response.resultData.customer.billingAddress ?? '',
        branchNo: response.resultData.customer.branchNo ?? '',
      };
    } catch (error) {
      console.error(error);
      this.handleFailResponse('ไม่สามารถโหลดข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
    } finally {
      this.isDetailLoading = false;
    }
  }

  closeDetail(): void {
    this.selectedCustomer = null;
    this.isEditingCustomer = false;
  }

  async saveCustomer(): Promise<void> {
    if (!this.selectedCustomer) return;
    this.isSavingCustomer = true;
    try {
      const response = await this.customerCrmService.updateCustomer(
        this.selectedCustomer.customer.id,
        this.customerEditForm,
      );
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.handleFailResponse('ไม่สามารถอัปเดตข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
        return;
      }
      this.selectedCustomer = {
        ...this.selectedCustomer,
        customer: {
          ...this.selectedCustomer.customer,
          ...response.resultData,
          customerName:
            `${response.resultData.firstname} ${response.resultData.lastname}`.trim(),
        } as ICustomerCrmDetail['customer'],
      };
      this.customers = this.customers.map((customer) =>
        customer.id === this.selectedCustomer!.customer.id
          ? {
              ...customer,
              customerName:
                `${response.resultData.firstname} ${response.resultData.lastname}`.trim(),
              phoneNumber: response.resultData.phoneNumber,
            }
          : customer,
      );
      this.isEditingCustomer = false;
      this.handleSuccessResponse();
    } catch (error) {
      console.error(error);
      this.handleFailResponse('ไม่สามารถอัปเดตข้อมูลลูกค้าได้', 'กรุณาลองใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ');
    } finally {
      this.isSavingCustomer = false;
    }
  }

  changePage(direction: number): void {
    const next = this.page + direction;
    if (next < 1 || next > this.totalPages) return;
    this.page = next;
    void this.loadCustomers();
  }

  money(value: number | undefined): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      maximumFractionDigits: 0,
    }).format(value ?? 0);
  }

  moneyExact(value: number | undefined): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value ?? 0);
  }

  date(value: string | undefined): string {
    if (!value) return '—';
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeZone: 'Asia/Bangkok',
    }).format(new Date(value));
  }

  vehicleName(vehicle: {
    licensePlate: string;
    province: string;
    brand?: string;
    model?: string;
    vehicle?: { brand?: string; model?: string };
  }): string {
    const brand = vehicle.brand ?? vehicle.vehicle?.brand;
    const model = vehicle.model ?? vehicle.vehicle?.model;
    return [vehicle.licensePlate, vehicle.province, brand, model]
      .filter(Boolean)
      .join(' · ');
  }

  customerInitials(customerName: string): string {
    const initials = customerName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name.charAt(0));

    return initials.join('') || 'C';
  }

  /** Badge tone for a work-order status (semantic, theme-aware). */
  statusTone(status: string | undefined): string {
    const normalizedStatus = (status || '').toUpperCase();

    if (/CANCEL|VOID|REJECT/.test(normalizedStatus)) {
      return 'badge-danger';
    }
    if (/COMPLETE|PAID|CLOSE|FINISH/.test(normalizedStatus)) {
      return 'badge-success';
    }
    if (/PENDING|WAIT|DRAFT|APPROVE/.test(normalizedStatus)) {
      return 'badge-warning';
    }

    return 'badge-primary';
  }

  complaintTitle(complaints: Array<{ title: string }>): string {
    return complaints[0]?.title || 'ไม่ระบุอาการ';
  }

  customerAccentClass(index: number): string {
    return ['border-t-primary', 'border-t-info', 'border-t-success', 'border-t-warning'][index % 4];
  }

  customerAvatarClass(index: number): string {
    return [
      'bg-primary-soft text-primary-emphasis',
      'bg-info-soft text-info',
      'bg-success-soft text-success',
      'bg-warning-soft text-warning',
    ][index % 4];
  }

  trackByPhone(_: number, item: ICustomerCrmItem): string {
    return item.id;
  }

  private handleFailResponse(title = 'ขออภัย ระบบขัดข้องในขณะนี้', subtitle = 'กรุณาทำรายการใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ') {
    this.modalCommonService.open({
      type: 'alert',
      title: title,
      subtitle: subtitle,
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleSuccessResponse() {
    this.modalCommonService.open({
      type: 'success',
      title: 'อัปเดตข้อมูลลูกค้าและรถทุกคันแล้ว',
      subtitle: 'คุณได้อัปเดตข้อมูลลูกค้าและรถทุกคันในองค์กรเรียบร้อยแล้ว',
      buttonText: 'ยืนยัน'
    });
    // this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
    //   if (!obj?.isOpen) {
    //     this.router.navigate(['/portal/corporate-admin/account']);
    //     this.unsubscribeModal();
    //   }
    // });
  }
}
