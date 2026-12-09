import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';

import { FormBuilder, FormGroup, Validators } from '@angular/forms';

import {
  IReceiveStockModal,
  ReceiveStockModalService,
} from './receive-stock-modal.service';
import { ICreateStockReceiveRequest } from '../../interface/stock-management.interface';
import { IPurchaseOrderReceiptAllocation } from '../../interface/purchase-order.interface';
import { ProductService } from '../../services/product.service';
import {
  IProducts,
  IQueryListProduct,
} from '../../interface/product-list.interface';
import { RESPONSE } from '../../enum/response.enum';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-receive-stock-modal',
  standalone: false,
  templateUrl: './receive-stock-modal.component.html',
  styleUrls: ['./receive-stock-modal.component.scss'],
})
export class ReceiveStockModalComponent implements OnInit, OnDestroy {
  @Input() isSubmitting = false;
  @Input() errorMessage = '';
  @Output() confirm = new EventEmitter<{
    productId: string;
    body: ICreateStockReceiveRequest;
    allocations: IPurchaseOrderReceiptAllocation[];
  }>();
  @Output() closed = new EventEmitter<void>();

  optionModal!: IReceiveStockModal;
  form: FormGroup;
  loadingProduct = false;
  products: IProducts[] = [];
  allocationInputs: Record<string, number> = {};
  allocationError = '';
  private modalSubscription?: Subscription;

  constructor(
    private readonly fb: FormBuilder,
    private readonly receiveStockModalService: ReceiveStockModalService,
    private readonly productService: ProductService,
  ) {
    this.form = this.fb.group({
      productId: [null, Validators.required],
      quantity: [1, [Validators.required, Validators.min(1)]],
      referenceType: [null],
      referenceId: [''],
      remark: [''],
    });
  }

  ngOnInit(): void {
    this.modalSubscription = this.receiveStockModalService.isOpen.subscribe((modal) => {
      this.optionModal = modal;

      if (modal.isOpen) {
        this.resetForm();
        this.allocationInputs = Object.fromEntries(
          (modal.allocatableIssues ?? []).map((issue) => [issue.issueNo, 0]),
        );
        const quantityControl = this.form.get('quantity');
        if (modal.maxQuantity && modal.maxQuantity >= 1) {
          quantityControl?.setValidators([
            Validators.required,
            Validators.min(1),
            Validators.max(modal.maxQuantity),
          ]);
          quantityControl?.updateValueAndValidity({ emitEvent: false });
        }
        if (modal.productId) {
          this.form.patchValue({ productId: modal.productId });
          this.products = [{
            id: modal.productId,
            sku: modal.productSku || '',
            code: modal.productSku || '',
            name: modal.productName || modal.productSku || 'สินค้า',
          } as IProducts];
          if (modal.purchaseOrderNo) this.form.get('productId')?.disable();
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.modalSubscription?.unsubscribe();
  }

  async searchProduct(keyword: string): Promise<void> {
    if (!keyword.trim()) {
      this.products = [];
      return;
    }
    this.loadingProduct = true;
    try {
      const params: IQueryListProduct = {
        page: 1,
        limit: 10,
        sku: keyword,
      };
      const res = await this.productService.getListProduct(params);
      if (res.resultCode == RESPONSE.SUCCESS) {
        this.products = res.resultData.products;
      } else {
        // this.handleFailResponse()
      }
    } catch (error) {
      console.error(error);
      // this.handleCommonError()
    } finally {
      this.loadingProduct = false;
    }
  }

  submit(): void {
    if (this.isSubmitting) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      return;
    }

    const value = this.form.getRawValue();
    const allocations = Object.entries(this.allocationInputs)
      .map(([issueNo, quantity]) => ({ issueNo, quantity: Number(quantity) }))
      .filter((allocation) => allocation.quantity > 0);
    const receivedQuantity = Number(value.quantity);
    const allocationTotal = allocations.reduce((total, allocation) => total + allocation.quantity, 0);
    const invalidAllocation = Object.values(this.allocationInputs).some((quantity) =>
      !Number.isInteger(Number(quantity)) || Number(quantity) < 0,
    ) || allocations.some((allocation) => {
      const issue = (this.optionModal.allocatableIssues ?? [])
        .find((candidate) => candidate.issueNo === allocation.issueNo);
      return !issue || !Number.isInteger(allocation.quantity) ||
        allocation.quantity < 1 || allocation.quantity > issue.remainingQty;
    });
    if (invalidAllocation || allocationTotal > receivedQuantity) {
      this.allocationError = invalidAllocation
        ? 'จำนวนจัดสรรต้องเป็นจำนวนเต็มและไม่เกินยอดที่ใบงานยังขาด'
        : 'จำนวนจัดสรรรวมต้องไม่เกินจำนวนที่รับเข้าครั้งนี้';
      return;
    }
    this.allocationError = '';

    this.confirm.emit({
      productId: value.productId,
      body: {
        quantity: value.quantity,
        referenceType: value.referenceType || undefined,
        referenceId: value.referenceId?.trim() || undefined,
        remark: value.remark?.trim() || undefined,
      },
      allocations,
    });

  }

  closeModal(): void {
    if (this.isSubmitting) return;
    this.resetForm();
    this.receiveStockModalService.close(this.optionModal);
    this.closed.emit();
  }

  onAllocationChange(issueNo: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.allocationInputs[issueNo] = Number(input.value || 0);
    this.allocationError = '';
  }

  private resetForm(): void {
    const productControl = this.form.get('productId');
    productControl?.enable();
    this.form.get('quantity')?.setValidators([Validators.required, Validators.min(1)]);
    this.form.reset({
      productId: null,
      quantity: 1,
      referenceType: null,
      referenceId: '',
      remark: '',
    });

    this.products = [];
    this.allocationInputs = {};
    this.allocationError = '';
    this.loadingProduct = false;
  }
}
