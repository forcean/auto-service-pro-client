import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { IProducts } from '../../../shared/interface/product-list.interface';
import {
  IAllocatablePartIssue, IPurchaseOrder, IPurchaseOrderLeadTimeReport,
  IPurchaseOrderReceiptAllocation, ISupplier, PurchaseOrderStatus,
} from '../../../shared/interface/purchase-order.interface';
import { PaginationModel } from '../../../shared/interface/pagination.model';
import { ICreateStockReceiveRequest } from '../../../shared/interface/stock-management.interface';
import { ReceiveStockModalService } from '../../../shared/components/receive-stock-modal/receive-stock-modal.service';
import { ProductService } from '../../../shared/services/product.service';
import { PurchaseOrderService } from '../../../shared/services/purchase-order.service';
import { PermissionService } from '../../../shared/services/permission.service';
import { clearIdempotencyKey, getIdempotencyKey } from '../../../shared/utils/idempotency.util';

@Component({
  selector: 'app-purchase-orders',
  standalone: false,
  templateUrl: './purchase-orders.component.html',
})
export class PurchaseOrdersComponent implements OnInit {
  orders: IPurchaseOrder[] = [];
  suppliers: ISupplier[] = [];
  products: IProducts[] = [];
  supplierName = '';
  supplierTaxId = '';
  supplierPhone = '';
  supplierContact = '';
  supplierEmail = '';
  supplierAddress = '';
  supplierId = '';
  productId = '';
  productSearch = '';
  quantity = 1;
  unitCost = 0;
  items: Array<{ productId: string; sku: string; quantity: number; unitCost: number }> = [];
  expectedDate = '';
  note = '';
  errorMessage = '';
  successMessage = '';
  modalErrorMessage = '';
  loading = false;
  isSubmitting = false;
  productSearchLoading = false;
  activeModal: 'create' | 'supplier' | 'reject' | 'payment' | 'lead-time' | null = null;
  selectedOrder?: IPurchaseOrder;
  rejectionReason = '';
  paymentAmount = 0;
  paymentMethod: 'CASH' | 'TRANSFER' | 'CARD' | 'QR' | 'OTHER' = 'TRANSFER';
  private paymentAttempt: { poNo: string; idempotencyKey: string } | null = null;
  page = 1;
  pageSize = 10;
  readonly paginationOption = [10, 20, 30, 50];
  total = 0;
  totalPages = 0;
  orderSearch = '';
  orderStatus = '';
  orderSupplierId = '';
  leadTimeReport?: IPurchaseOrderLeadTimeReport;
  leadTimeLoading = false;
  leadTimeErrorMessage = '';
  isReceiving = false;
  isLoadingAllocatableIssues = false;
  receiveErrorMessage = '';
  pendingReceipt: { poNo: string; productId: string; maxQuantity: number; idempotencyKey: string } | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly permissionService: PermissionService,
    private readonly productService: ProductService,
    private readonly purchaseOrders: PurchaseOrderService,
    private readonly receiveStockModal: ReceiveStockModalService,
  ) {}

  async ngOnInit(): Promise<void> {
    this.productId = this.route.snapshot.queryParamMap.get('productId') ?? '';
    this.productSearch = this.route.snapshot.queryParamMap.get('sku') ?? '';
    if (!(await this.permissionService.loadPage())) return;
    await this.reload();
  }

  get canCreate(): boolean { return this.permissionService.isCreatePurchaseOrder; }
  get canApprove(): boolean { return this.permissionService.isApprovePurchaseOrder; }
  get canPay(): boolean { return this.permissionService.isPayPurchaseOrder; }

  // Display only: labels match the status filter options in the template.
  private readonly statusMeta: Record<PurchaseOrderStatus, { label: string; tone: string }> = {
    PENDING_APPROVAL: { label: 'รออนุมัติ', tone: 'badge-warning' },
    APPROVED: { label: 'อนุมัติแล้ว', tone: 'badge-info' },
    PARTIALLY_RECEIVED: { label: 'รับบางส่วน', tone: 'badge-primary' },
    RECEIVED: { label: 'รับครบแล้ว', tone: 'badge-success' },
    REJECTED: { label: 'ปฏิเสธ', tone: 'badge-danger' },
  };

  statusLabel(status: PurchaseOrderStatus): string { return this.statusMeta[status]?.label ?? status; }
  statusTone(status: PurchaseOrderStatus): string { return this.statusMeta[status]?.tone ?? 'badge-neutral'; }

  get selectedSupplier(): ISupplier | undefined {
    return this.suppliers.find((supplier) => supplier._id === this.supplierId);
  }

  openCreateOrderModal(): void {
    if (!this.canCreate) return;
    this.modalErrorMessage = '';
    this.activeModal = 'create';
  }

  openSupplierModal(): void {
    if (!this.canCreate) return;
    this.modalErrorMessage = '';
    this.activeModal = 'supplier';
  }

  openLeadTimeModal(): void {
    this.modalErrorMessage = '';
    this.activeModal = 'lead-time';
    if (!this.leadTimeReport && !this.leadTimeLoading) void this.refreshLeadTime();
  }

  closeActionModal(): void {
    if (this.isSubmitting) return;
    this.activeModal = null;
    this.selectedOrder = undefined;
    this.modalErrorMessage = '';
    this.rejectionReason = '';
  }

  remainingPayable(order: IPurchaseOrder): number {
    const received = order.items.reduce(
      (sum, item) => sum + item.receivedQuantity * item.unitCost, 0,
    );
    return Math.max(0, Math.round((received - (order.paidAmount ?? 0)) * 100) / 100);
  }

  supplierNameFor(order: IPurchaseOrder): string {
    return typeof order.supplierId === 'string'
      ? order.supplierId : order.supplierId.name;
  }

  async reload(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    void this.refreshLeadTime();
    try {
      const [orders, suppliers, products] = await Promise.all([
        this.purchaseOrders.list({
          page: this.page,
          limit: this.pageSize,
          search: this.orderSearch.trim() || undefined,
          status: this.orderStatus || undefined,
          supplierId: this.orderSupplierId || undefined,
        }),
        this.purchaseOrders.listSuppliers(),
        this.productService.getListProduct({ page: 1, limit: 100, sku: this.productSearch || undefined }),
      ]);
      if (orders.resultCode !== RESPONSE.SUCCESS ||
          suppliers.resultCode !== RESPONSE.SUCCESS ||
          products.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Cannot load purchasing data');
      }
      this.orders = orders.resultData?.data ?? [];
      this.total = orders.resultData?.total ?? 0;
      this.totalPages = orders.resultData?.totalPages ?? 0;
      this.suppliers = suppliers.resultData ?? [];
      this.products = products.resultData?.products ?? [];
    } catch {
      this.errorMessage = 'โหลดข้อมูลใบสั่งซื้อไม่สำเร็จ';
    } finally {
      this.loading = false;
    }
  }

  async refreshLeadTime(): Promise<void> {
    this.leadTimeLoading = true;
    this.leadTimeErrorMessage = '';
    try {
      const response = await this.purchaseOrders.leadTime();
      if (response.resultCode !== RESPONSE.SUCCESS || !response.resultData) {
        this.leadTimeErrorMessage = response.developerMessage || 'โหลดรายงาน Lead Time ไม่สำเร็จ';
        return;
      }
      this.leadTimeReport = response.resultData;
    } catch {
      this.leadTimeErrorMessage = 'เชื่อมต่อรายงาน Lead Time ไม่สำเร็จ';
    } finally {
      this.leadTimeLoading = false;
    }
  }

  async applyOrderFilters(): Promise<void> {
    this.page = 1;
    await this.reload();
  }

  async onOrderPageChange({ page, pageSize }: PaginationModel): Promise<void> {
    this.page = page;
    this.pageSize = pageSize;
    await this.reload();
  }

  async searchProducts(): Promise<void> {
    this.productSearchLoading = true;
    try {
      const response = await this.productService.getListProduct({
        page: 1, limit: 100, sku: this.productSearch.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.modalErrorMessage = response.developerMessage || 'ค้นหาสินค้าไม่สำเร็จ';
        return;
      }
      this.products = response.resultData.products ?? [];
      this.modalErrorMessage = '';
    } catch {
      this.modalErrorMessage = 'ค้นหาสินค้าไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.productSearchLoading = false;
    }
  }

  async addSupplier(): Promise<void> {
    if (!this.canCreate || !this.supplierName.trim() || this.isSubmitting) return;
    this.isSubmitting = true;
    this.modalErrorMessage = '';
    try {
      const response = await this.purchaseOrders.createSupplier({
        name: this.supplierName.trim(),
        taxId: this.supplierTaxId.trim() || undefined,
        contactName: this.supplierContact.trim() || undefined,
        phone: this.supplierPhone.trim() || undefined,
        email: this.supplierEmail.trim() || undefined,
        address: this.supplierAddress.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.modalErrorMessage = response.developerMessage || 'เพิ่ม Supplier ไม่สำเร็จ';
        return;
      }
      this.supplierId = response.resultData._id;
      this.supplierName = this.supplierTaxId = this.supplierContact = '';
      this.supplierPhone = this.supplierEmail = this.supplierAddress = '';
      this.successMessage = 'เพิ่ม Supplier แล้ว';
      this.activeModal = null;
      await this.reload();
    } catch {
      this.modalErrorMessage = 'เพิ่ม Supplier ไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.isSubmitting = false;
    }
  }

  addItem(): void {
    if (!this.canCreate) return;
    const quantity = Number(this.quantity);
    const unitCost = Number(this.unitCost);
    const product = this.products.find((item) => item.id === this.productId);
    if (!product || !Number.isInteger(quantity) || quantity < 1 ||
        !Number.isFinite(unitCost) || unitCost < 0 ||
        this.items.some((item) => item.productId === product.id)) {
      this.modalErrorMessage = 'เลือกสินค้าที่ไม่ซ้ำ พร้อมจำนวนเต็มและต้นทุนที่ถูกต้อง';
      return;
    }
    this.items.push({ productId: product.id, sku: product.sku, quantity, unitCost });
    this.productId = '';
    this.quantity = 1;
    this.unitCost = 0;
    this.modalErrorMessage = '';
  }

  removeItem(index: number): void { this.items.splice(index, 1); }

  async create(): Promise<void> {
    if (!this.canCreate || this.isSubmitting) return;
    if (!this.supplierId || !this.items.length) {
      this.modalErrorMessage = 'กรุณาเลือก Supplier และเพิ่มสินค้าอย่างน้อยหนึ่งรายการ';
      return;
    }
    this.isSubmitting = true;
    this.modalErrorMessage = '';
    try {
      const response = await this.purchaseOrders.create({
        supplierId: this.supplierId,
        items: this.items.map(({ productId, quantity, unitCost }) => ({ productId, quantity, unitCost })),
        expectedDate: this.expectedDate || undefined,
        note: this.note.trim() || undefined,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.modalErrorMessage = response.developerMessage || 'สร้างใบสั่งซื้อไม่สำเร็จ';
        return;
      }
      this.successMessage = `สร้าง ${response.resultData.poNo} และส่งรอ ADM/MNG อนุมัติแล้ว`;
      this.items = [];
      this.expectedDate = '';
      this.note = '';
      this.activeModal = null;
      await this.reload();
    } catch {
      this.modalErrorMessage = 'สร้างใบสั่งซื้อไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.isSubmitting = false;
    }
  }

  async approve(order: IPurchaseOrder): Promise<void> {
    if (!this.canApprove) return;
    const result = await this.purchaseOrders.approve(order.poNo);
    this.handleAction(result.resultCode === RESPONSE.SUCCESS, result.developerMessage, 'อนุมัติใบสั่งซื้อแล้ว');
    if (result.resultCode === RESPONSE.SUCCESS) await this.reload();
  }

  openRejectModal(order: IPurchaseOrder): void {
    if (!this.canApprove || order.status !== 'PENDING_APPROVAL') return;
    this.selectedOrder = order;
    this.rejectionReason = '';
    this.modalErrorMessage = '';
    this.activeModal = 'reject';
  }

  async receive(order: IPurchaseOrder, item: IPurchaseOrder['items'][number]): Promise<void> {
    const remaining = item.quantity - item.receivedQuantity;
    if (
      !this.canCreate ||
      !['APPROVED', 'PARTIALLY_RECEIVED'].includes(order.status) ||
      remaining < 1
    ) return;

    this.errorMessage = '';
    this.receiveErrorMessage = '';
    this.successMessage = '';
    this.pendingReceipt = {
      poNo: order.poNo,
      productId: item.productId,
      maxQuantity: remaining,
      idempotencyKey: getIdempotencyKey(`purchase-receipt:${order.poNo}:${item.productId}`),
    };
    this.isLoadingAllocatableIssues = true;
    let allocatableIssues: IAllocatablePartIssue[] = [];
    try {
      const result = await this.purchaseOrders.allocatableIssues(item.productId);
      if (result.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = result.developerMessage || 'โหลดรายการใบงานที่ยังขาดอะไหล่ไม่สำเร็จ';
        this.pendingReceipt = null;
        return;
      }
      allocatableIssues = result.resultData ?? [];
    } catch {
      this.errorMessage = 'โหลดรายการใบงานที่ยังขาดอะไหล่ไม่สำเร็จ กรุณาลองใหม่';
      this.pendingReceipt = null;
      return;
    } finally {
      this.isLoadingAllocatableIssues = false;
    }
    this.receiveStockModal.open({
      title: `รับสินค้าเข้าคลัง · ${order.poNo}`,
      productId: item.productId,
      productSku: item.sku,
      productName: item.description || item.sku,
      maxQuantity: remaining,
      purchaseOrderNo: order.poNo,
      allocatableIssues,
    });
  }

  async confirmReceive(event: {
    productId: string;
    body: ICreateStockReceiveRequest;
    allocations: Array<{ issueNo: string; quantity: number }>;
  }): Promise<void> {
    const pending = this.pendingReceipt;
    const quantity = event.body.quantity;
    if (
      !this.canCreate ||
      !pending ||
      event.productId !== pending.productId ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > pending.maxQuantity ||
      this.isReceiving
    ) return;

    this.isReceiving = true;
    this.errorMessage = '';
    this.receiveErrorMessage = '';
    try {
      const result = await this.purchaseOrders.receive(
        pending.poNo,
        pending.productId,
        quantity,
        event.allocations,
        pending.idempotencyKey,
      );
      if (result.resultCode === RESPONSE.SUCCESS) {
        this.successMessage = event.allocations.length
          ? 'รับสินค้าเข้าคลังและจองให้ใบงานที่เลือกแล้ว'
          : 'รับสินค้าเข้าคลังแล้ว';
        this.pendingReceipt = null;
        clearIdempotencyKey(`purchase-receipt:${pending.poNo}:${pending.productId}`);
        this.receiveStockModal.close();
        await this.reload();
      } else if (result.resultCode === RESPONSE.CONFLICT) {
        this.pendingReceipt = null;
        clearIdempotencyKey(`purchase-receipt:${pending.poNo}:${pending.productId}`);
        this.receiveStockModal.close();
        await this.reload();
        if (!this.errorMessage) {
          this.errorMessage = 'ใบสั่งซื้อหรือใบงานที่จัดสรรเปลี่ยนระหว่างรับสินค้า โหลดข้อมูลล่าสุดแล้ว กรุณาเลือกรับสินค้าอีกครั้ง';
        }
      } else {
        this.receiveErrorMessage = result.developerMessage || 'รับสินค้าเข้าคลังไม่สำเร็จ';
      }
    } catch {
      this.receiveErrorMessage = 'รับสินค้าเข้าคลังไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.isReceiving = false;
    }
  }

  clearPendingReceipt(): void {
    if (!this.isReceiving) {
      this.pendingReceipt = null;
      this.receiveErrorMessage = 'รับสินค้าไม่สำเร็จเนื่องจากการเชื่อมต่อขัดข้อง กรุณาลองส่งรายการเดิมอีกครั้ง';
    }
  }

  receiptAllocationsFor(
    order: IPurchaseOrder,
    productId: string,
  ): Array<IPurchaseOrderReceiptAllocation & { receivedAt: string }> {
    return (order.receipts ?? [])
      .filter((receipt) => receipt.productId === productId)
      .flatMap((receipt) => (receipt.allocations ?? []).map((allocation) => ({
        ...allocation,
        receivedAt: receipt.receivedAt,
      })));
  }

  openPaymentModal(order: IPurchaseOrder): void {
    if (!this.canPay) return;
    const outstanding = this.remainingPayable(order);
    if (outstanding <= 0) return;
    this.selectedOrder = order;
    if (this.paymentAttempt?.poNo !== order.poNo) {
      this.paymentAttempt = {
        poNo: order.poNo,
        idempotencyKey: getIdempotencyKey(`purchase-payment:${order.poNo}`),
      };
    }
    this.paymentAmount = outstanding;
    this.paymentMethod = 'TRANSFER';
    this.modalErrorMessage = '';
    this.activeModal = 'payment';
  }

  async confirmReject(): Promise<void> {
    const order = this.selectedOrder;
    const reason = this.rejectionReason.trim();
    if (!this.canApprove || !order || !reason || this.isSubmitting) return;
    this.isSubmitting = true;
    this.modalErrorMessage = '';
    try {
      const result = await this.purchaseOrders.reject(order.poNo, reason);
      if (result.resultCode !== RESPONSE.SUCCESS) {
        this.modalErrorMessage = result.developerMessage || 'ปฏิเสธใบสั่งซื้อไม่สำเร็จ';
        return;
      }
      this.successMessage = 'ปฏิเสธใบสั่งซื้อแล้ว';
      this.activeModal = null;
      this.selectedOrder = undefined;
      await this.reload();
    } catch {
      this.modalErrorMessage = 'ปฏิเสธใบสั่งซื้อไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.isSubmitting = false;
    }
  }

  async confirmPayment(): Promise<void> {
    const order = this.selectedOrder;
    if (!this.canPay || !order || this.isSubmitting) return;
    const outstanding = this.remainingPayable(order);
    const amount = Number(this.paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > outstanding) {
      this.modalErrorMessage = 'ยอดจ่ายต้องมากกว่า 0 และไม่เกินยอดเจ้าหนี้';
      return;
    }
    this.isSubmitting = true;
    this.modalErrorMessage = '';
    try {
      if (this.paymentAttempt?.poNo !== order.poNo) {
        this.paymentAttempt = {
          poNo: order.poNo,
          idempotencyKey: getIdempotencyKey(`purchase-payment:${order.poNo}`),
        };
      }
      const result = await this.purchaseOrders.pay(
        order.poNo,
        amount,
        this.paymentMethod,
        this.paymentAttempt.idempotencyKey,
      );
      if (result.resultCode !== RESPONSE.SUCCESS) {
        this.modalErrorMessage = result.developerMessage || 'บันทึกจ่าย Supplier ไม่สำเร็จ';
        return;
      }
      this.successMessage = 'บันทึกจ่าย Supplier แล้ว';
      clearIdempotencyKey(`purchase-payment:${order.poNo}`);
      this.paymentAttempt = null;
      this.activeModal = null;
      this.selectedOrder = undefined;
      await this.reload();
    } catch {
      this.modalErrorMessage = 'บันทึกจ่าย Supplier ไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      this.isSubmitting = false;
    }
  }

  private handleAction(ok: boolean, message: string, success: string): void {
    this.errorMessage = ok ? '' : message || 'ทำรายการไม่สำเร็จ';
    this.successMessage = ok ? success : '';
  }
}
