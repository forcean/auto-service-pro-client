import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CatalogService } from '../../../shared/services/catalog.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { ICategory, IProductBrand, IQueryCatalogProducts } from '../../../shared/interface/catalog.interface';
import { IUploadImagePayload } from '../../../shared/interface/file-management.interface';
import { IReqCreateProduct, IReqUpdateProduct } from '../../../shared/interface/product-management.interface';
import { FileManagementService } from '../../../shared/services/file-management.service';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { Subscription } from 'rxjs/internal/Subscription';
import { ProductService } from '../../../shared/services/product.service';
import { IProducts } from '../../../shared/interface/product-list.interface';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-product-update',
  standalone: false,
  templateUrl: './product-update.component.html',
  styleUrl: './product-update.component.scss'
})
export class ProductUpdateComponent implements OnInit {

  private modalSubscription!: Subscription | null;
  productId!: string;
  categories: ICategory[] = [];
  brands: IProductBrand[] = [];
  productDetail!: any;


  constructor(
    private readonly permissionService: PermissionService,
    private route: ActivatedRoute,
    private router: Router,
    private catalogService: CatalogService,
    private productService: ProductService,
    private fileService: FileManagementService,
    private modalCommonService: ModalCommonService
  ) { }

  async ngOnInit(): Promise<void> {
    this.productId = this.route.snapshot.paramMap.get('id')!;
    if (!(await this.permissionService.loadPage())) return;

    await this.loadCategories();
    await this.loadProductDetail();
  }

  async loadCategories() {
    try {
      const res = await this.catalogService.getCategories({
        isActive: true,
      });

      if (res.resultCode === RESPONSE.SUCCESS) {
        this.categories = res.resultData.categories;
      } else {
        this.handleCommonError();
      }
    } catch (error) {
      console.error(error);
    }

  }

  async loadProductDetail() {
    try {
      const res = await this.productService.getProductDetail(this.productId);

      if (res.resultCode == RESPONSE.SUCCESS) {
        this.productDetail = res.resultData.product;
        await this.onCategoryChange(this.productDetail.categoryId);
      } else {
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  async onCategoryChange(catId: string): Promise<void> {
    try {
      const params: IQueryCatalogProducts = {
        isActive: true,
        categoriesId: catId
      };
      const res = await this.catalogService.getBrands(params);
      if (res.resultCode === RESPONSE.SUCCESS) {
        this.brands = res.resultData.brands;
      } else {
        this.handleCommonError();
      }
    } catch (err) {
      console.error(err);
      this.handleCommonError();
    }
  }

  async onSubmit(payload: {
    form: IReqCreateProduct;
    images: IUploadImagePayload[];
  }): Promise<void> {
    try {
      // Existing images are retained until the file service is connected for
      // real uploads. This prevents saving an update from accidentally
      // replacing valid media with temporary browser-only file IDs.
      const finalPayload: IReqUpdateProduct = {
        ...payload.form,
        ...(this.productDetail?.images?.length
          ? { images: this.productDetail.images }
          : {}),
      };

      const response = await this.productService.updateProduct(
        this.productId,
        finalPayload,
      );

      if (response.resultCode === RESPONSE.SUCCESS) {
        this.handleModalSuccess();
      } else {
        this.handleFailResponse();
      }
    } catch (err) {
      console.error(err);
      this.handleFailResponse();
    }
  }

  onCancel() {
    this.router.navigate(['/portal/product/detail', this.productId], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  private async uploadImages(images: IUploadImagePayload[]) {
    // mock
    return images.map(img => ({
      fileId: 'mock-' + Math.random(),
      isPrimary: img.isPrimary
    }));
  }

  private handleModalSuccess() {
    this.modalCommonService.open({
      type: 'success',
      title: 'แก้ไขผลิตภัณฑ์สำเร็จ',
      subtitle: 'คุณได้แก้ไขผลิตภัณฑ์เรียบร้อยแล้ว',
      buttonText: 'ยืนยัน'
    });
    this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
      if (!obj?.isOpen) {
        this.router.navigate(['/portal/product/detail', this.productId]);
        this.unsubscribeModal();
      }
    });
  }

  private handleCommonError() {
    this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
      if (!obj?.isOpen) {
        this.router.navigate(['/portal/product/detail', this.productId]);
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
      subtitle: 'กรุณาทำรายการใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ',
      buttonText: 'เข้าใจแล้ว',
    });
  }
}
