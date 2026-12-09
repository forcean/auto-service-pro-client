import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../../../shared/services/product.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { Subscription } from 'rxjs';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { PermissionService } from '../../../shared/services/permission.service';
import {
  IProductDetail,
  IProductMovement,
  IProductStock,
  IResponseProductDetail,
} from '../../../shared/interface/product-management.interface';

@Component({
  selector: 'app-product-detail',
  standalone: false,
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  private modalSubscription!: Subscription | null;

  product!: IProductDetail;

  mainImageUrl = '';
  galleryImages: any[] = [];
  specEntries: { label: string; value?: string | number }[] = [];

  stockInfo: IProductStock = {
    id: '',
    productId: '',
    sku: '',
    quantity: 0,
    reserved: 0,
    available: 0,
    minStock: 5,
  };

  recentMovements: IProductMovement[] = [];

  isSkuCopied = false;
  isLoading = false;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private productService: ProductService,
    private modalCommonService: ModalCommonService,
    private permissionService: PermissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.loadProduct();
  }

  ngOnDestroy(): void {
    this.unsubscribeModal();
  }

  async loadProduct() {
    const productId = this.route.snapshot.paramMap.get('id');

    if (!productId) {
      this.router.navigate(['/portal/product/list']);
      return;
    }

    this.isLoading = true;

    try {
      const res = await this.productService.getProductDetail(productId);

      if (res.resultCode === RESPONSE.SUCCESS) {
        if (res.resultData.product) {
          this.product = res.resultData.product;
          this.stockInfo = res.resultData.stockInfo || this.stockInfo;
          this.recentMovements = res.resultData.recentMovements || [];
        } else {
          this.product = res.resultData.product;
        }

        this.patchData();
      } else {
        this.handleCommonError();
      }
    } catch (error) {
      console.error(error);
      this.handleFailResponse();
    } finally {
      this.isLoading = false;
    }
  }

  private patchData() {
    if (!this.product) return;

    const images = this.product.images || [];

    const main = images.find((i: any) => i.isPrimary);
    this.mainImageUrl = main?.url || images[0]?.url || '';

    // Every image is a thumbnail (primary first) so the user can always go back to it.
    this.galleryImages = images.length > 1
      ? [...images].sort((a: any, b: any) => Number(!!b.isPrimary) - Number(!!a.isPrimary))
      : [];

    this.specEntries = [
      { label: 'หน่วย', value: this.product.spec?.unit },
      { label: 'น้ำหนัก', value: this.product.spec?.weight },
      { label: 'กว้าง', value: this.product.spec?.width },
      { label: 'สูง', value: this.product.spec?.height },
      { label: 'ลึก', value: this.product.spec?.depth },
    ].filter((s) => s.value !== undefined && s.value !== null && s.value !== '');
  }

  get isLowStock(): boolean {
    return (this.stockInfo?.available ?? 0) <= (this.stockInfo?.minStock ?? 0);
  }

  /** Display only: out (nothing available), low (at or below min stock) or ok. */
  get stockState(): 'out' | 'low' | 'ok' {
    if ((this.stockInfo?.available ?? 0) <= 0) return 'out';
    return this.isLowStock ? 'low' : 'ok';
  }

  get stockStateLabel(): string {
    return { out: 'หมดสต๊อก', low: 'ใกล้หมด', ok: 'พร้อมขาย' }[this.stockState];
  }

  get stockUnit(): string {
    return this.product?.spec?.unit || 'ชิ้น';
  }

  /** Share of the quantity on hand, for the stock bar. */
  stockShare(value: number | undefined): number {
    const total = this.stockInfo?.quantity ?? 0;
    if (total <= 0 || !value) return 0;
    return Math.min(100, Math.max(0, (value / total) * 100));
  }

  /** Same reorder path as the stock notifications page. */
  get canReorder(): boolean {
    return this.permissionService.isViewPurchaseOrders && Boolean(this.product?.id);
  }

  get hasMainDetails(): boolean {
    return Boolean(this.product?.description || this.product?.vehicles?.length);
  }

  get margin(): number {
    if (!this.product?.prices?.retail || !this.product?.prices?.cost) {
      return 0;
    }

    const margin =
      ((this.product.prices.retail - this.product.prices.cost) /
        this.product.prices.retail) *
      100;

    return isNaN(margin) ? 0 : Math.round(margin);
  }

  movementLabel(type: IProductMovement['type']): string {
    const labels: Record<IProductMovement['type'], string> = {
      RECEIVE: 'รับเข้า',
      ISSUE: 'เบิกออก',
      RETURN: 'คืนเข้า',
      ADJUST: 'ปรับสต็อก',
      RESERVE: 'จองสินค้า',
      RELEASE: 'ยกเลิกการจอง',
      TRANSFER_IN: 'รับโอนเข้า',
      TRANSFER_OUT: 'โอนออก',
    };

    return labels[type];
  }

  movementTone(type: IProductMovement['type']): 'in' | 'out' | 'reserve' | 'adjust' {
    if (['RECEIVE', 'RETURN', 'TRANSFER_IN'].includes(type)) return 'in';
    if (['ISSUE', 'TRANSFER_OUT'].includes(type)) return 'out';
    if (['RESERVE', 'RELEASE'].includes(type)) return 'reserve';
    return 'adjust';
  }

  /** Display only: badge tone for a movement direction. */
  movementBadge(type: IProductMovement['type']): string {
    return { in: 'badge-success', out: 'badge-danger', reserve: 'badge-info', adjust: 'badge-warning' }[this.movementTone(type)];
  }

  statusLabel(status: string | undefined): string {
    return ({ active: 'เปิดขาย', inactive: 'ปิดใช้งาน', out_of_stock: 'สินค้าหมด', discontinued: 'เลิกจำหน่าย' } as Record<string, string>)[status ?? ''] ?? (status || '-');
  }

  /** Display only: badge tone for the product status. */
  statusBadge(status: string | undefined): string {
    return status === 'active' ? 'badge-success' : status === 'out_of_stock' ? 'badge-warning' : status === 'discontinued' ? 'badge-danger' : 'badge-neutral';
  }

  movementIcon(type: IProductMovement['type']): string {
    const icons: Record<IProductMovement['type'], string> = {
      RECEIVE: '↓',
      ISSUE: '↑',
      RETURN: '↩',
      ADJUST: '±',
      RESERVE: '•',
      RELEASE: '↺',
      TRANSFER_IN: '↙',
      TRANSFER_OUT: '↗',
    };

    return icons[type];
  }

  movementChange(movement: IProductMovement): number {
    return movement.afterQty - movement.beforeQty;
  }

  trackByMovement(_: number, movement: IProductMovement): string {
    return movement.id;
  }

  preview(url: string) {
    this.mainImageUrl = url;
  }

  reorder() {
    if (!this.canReorder) return;
    this.router.navigate(['/portal/stock/purchase-orders'], {
      queryParams: { productId: this.product.id, sku: this.product.sku },
    });
  }

  goEdit() {
    this.router.navigate(['/portal/product/update', this.product.sku], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  goBack() {
    this.router.navigate(['/portal/product/list'], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  copySku() {
    if (!this.product?.sku) return;

    navigator.clipboard.writeText(this.product.sku);
    this.isSkuCopied = true;

    setTimeout(() => {
      this.isSkuCopied = false;
    }, 1500);
  }

  private handleCommonError() {
    this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
      if (!obj?.isOpen) {
        this.router.navigate(['/portal/product/list']);
        this.unsubscribeModal();
      }
    });
  }

  private unsubscribeModal() {
    if (this.modalSubscription) {
      this.modalSubscription.unsubscribe();
      this.modalSubscription = null;
    }
  }

  private handleFailResponse() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ขออภัย ระบบขัดข้องในขณะนี้',
      subtitle: 'กรุณาทำรายการใหม่อีกครั้ง หรือติดต่อผู้ดูแลระบบ',
      buttonText: 'เข้าใจแล้ว',
    });
  }
}
