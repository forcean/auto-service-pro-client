import { Component, OnDestroy, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  debounceTime,
  distinctUntilChanged,
  Subject,
  Subscription,
} from 'rxjs';

import { RESPONSE } from '../../../shared/enum/response.enum';
import {
  EQuotationItemType,
  ICreateQuotationRequest,
  IQuotationItem,
  IQuotationItemFormValue,
  IQuotationItemRequest,
  IQuotationListItem,
  IUpdateQuotationRequest,
} from '../../../shared/interface/quotation.interface';
import { IQuotationPreset } from '../../../shared/interface/quotation-preset.interface';
import {
  IProducts,
  IQueryListProduct,
} from '../../../shared/interface/product-list.interface';
import { ProductService } from '../../../shared/services/product.service';
import { QuotationService } from '../../../shared/services/quotation.service';
import { QuotationPresetService } from '../../../shared/services/quotation-preset.service';
import { WorkOrderService } from '../../../shared/services/work-order.service';

@Component({
  selector: 'app-quotation-create',
  standalone: false,
  templateUrl: './quotation-create.component.html',
  styleUrl: './quotation-create.component.scss',
})
export class QuotationCreateComponent implements OnInit, OnDestroy {
  quotationForm!: FormGroup;
  quotationNo: string | null = null;
  workOrderNo: string | null = null;
  workOrderId: string | null = null;

  isEditMode = false;
  isLoading = false;
  isSubmitting = false;
  isSearching = false;

  additionalTaskNo: string | null = null;
  additionalPartSummary: string | null = null;

  itemTypes = Object.values(EQuotationItemType);

  productSearchResults: Record<number, IProducts[]> = {};
  activeSearchIndex: number | null = null;
  quotationPresets: IQuotationPreset[] = [];
  isPresetPanelOpen = false;
  isLoadingPresets = false;
  presetKeyword = '';

  private searchSubject = new Subject<{
    keyword: string;
    index: number;
  }>();

  private searchSubscription?: Subscription;

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private quotationService: QuotationService,
    private quotationPresetService: QuotationPresetService,
    private workOrderService: WorkOrderService,
  ) {}

  async ngOnInit(): Promise<void> {
    this.initForm();
    this.setupProductSearch();
    void this.loadQuotationPresets();

    try {
      this.quotationNo =
        this.route.snapshot.queryParamMap.get('quotationNo') ??
        this.route.snapshot.queryParamMap.get('id');
      this.workOrderNo = this.route.snapshot.queryParamMap.get('workOrderNo');

      if (this.quotationNo) {
        this.isEditMode = true;
        await this.loadQuotation(this.quotationNo);
        return;
      }

      if (this.workOrderNo) {
        await this.loadWorkOrder(this.workOrderNo);
        this.addItem();
        this.prefillAdditionalPartFromRoute();
        return;
      }

      await this.navigateBack();
    } catch (error) {
      console.error('Failed to initialize quotation:', error);
      await this.navigateBack();
    }
  }

  ngOnDestroy(): void {
    this.searchSubscription?.unsubscribe();
    this.searchSubject.complete();
  }

  private initForm(): void {
    this.quotationForm = this.fb.group({
      workOrderId: ['', [Validators.required]],
      validUntil: [''],
      includeVat: [true],
      taxPercent: [7, [Validators.required, Validators.min(0)]],
      discountAmount: [0, [Validators.min(0)]],
      customerRemark: [''],
      internalRemark: [''],
      items: this.fb.array([]),
    });
  }

  get items(): FormArray {
    return this.quotationForm.get('items') as FormArray;
  }

  createItemGroup(item?: Partial<IQuotationItem>): FormGroup {
    const group = this.fb.group({
      itemType: [
        item?.itemType ?? EQuotationItemType.PART,
        [Validators.required],
      ],
      productId: [item?.productId ?? ''],
      sku: [item?.sku ?? ''],
      description: [item?.description ?? ''],
      quantity: [item?.quantity ?? 1, [Validators.required, Validators.min(1)]],
      unitPrice: [
        item?.unitPrice ?? 0,
        [Validators.required, Validators.min(0)],
      ],
      discountAmount: [item?.discountAmount ?? 0, [Validators.min(0)]],
      remark: [item?.remark ?? ''],
    });

    const itemType = group.get('itemType')?.value;

    if (itemType) {
      this.handleItemTypeChange(group, itemType as EQuotationItemType);
    }

    group
      .get('itemType')
      ?.valueChanges.subscribe((type: EQuotationItemType | null) => {
        try {
          if (!type) {
            return;
          }

          this.handleItemTypeChange(group, type);
        } catch (error) {
          console.error('Failed to change item type:', error);
        }
      });

    return group;
  }

  addItem(): void {
    try {
      this.items.push(this.createItemGroup());
    } catch (error) {
      console.error('Failed to add quotation item:', error);
    }
  }

  removeItem(index: number): void {
    try {
      this.items.removeAt(index);
      this.productSearchResults = {};
      this.activeSearchIndex = null;
    } catch (error) {
      console.error('Failed to remove quotation item:', error);
    }
  }

  get filteredQuotationPresets(): IQuotationPreset[] {
    const keyword = this.presetKeyword.trim().toLowerCase();
    if (!keyword) {
      return this.quotationPresets;
    }

    return this.quotationPresets.filter((preset) =>
      [preset.name, preset.description, ...preset.items.map((item) => item.description)]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(keyword)),
    );
  }

  togglePresetPanel(): void {
    this.isPresetPanelOpen = !this.isPresetPanelOpen;
  }

  applyPreset(preset: IQuotationPreset): void {
    try {
      if (this.items.length === 1 && this.isBlankPartItem(this.items.at(0))) {
        this.items.removeAt(0);
      }

      preset.items.forEach((presetItem) => {
        const existingItem = this.items.controls.find(
          (item) =>
            item.get('itemType')?.value === EQuotationItemType.PART &&
            item.get('sku')?.value === presetItem.sku,
        );

        if (existingItem) {
          const quantity = Number(existingItem.get('quantity')?.value) || 0;
          existingItem.get('quantity')?.setValue(
            quantity + Number(presetItem.quantity),
          );
          return;
        }

        this.items.push(
          this.createItemGroup({
            itemType: EQuotationItemType.PART,
            productId: presetItem.productId,
            sku: presetItem.sku,
            description: presetItem.description,
            quantity: presetItem.quantity,
            unitPrice: presetItem.unitPrice,
            discountAmount: 0,
          }),
        );
      });

      this.isPresetPanelOpen = false;
      this.presetKeyword = '';
    } catch (error) {
      console.error('Failed to apply quotation preset:', error);
    }
  }

  private handleItemTypeChange(
    group: FormGroup,
    type: EQuotationItemType,
  ): void {
    const productId = group.get('productId');
    const sku = group.get('sku');
    const description = group.get('description');

    if (type === EQuotationItemType.PART) {
      description?.clearValidators();
    } else {
      productId?.reset('', { emitEvent: false });
      sku?.reset('', { emitEvent: false });

      description?.setValidators([Validators.required]);
    }

    description?.updateValueAndValidity({
      emitEvent: false,
    });
  }

  private async loadWorkOrder(workOrderNo: string): Promise<void> {
    this.isLoading = true;

    try {
      const response =
        await this.workOrderService.getWorkOrderDetail(workOrderNo);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Failed to get work order');
      }

      const workOrder = response.resultData;
      const workOrderId = workOrder?._id;

      if (!workOrderId) {
        throw new Error('Work order id not found');
      }

      this.workOrderId = workOrderId;

      this.quotationForm.patchValue({
        workOrderId,
      });
    } catch (error) {
      console.error('Failed to load work order:', error);
      await this.navigateBack();
    } finally {
      this.isLoading = false;
    }
  }

  private prefillAdditionalPartFromRoute(): void {
    const productId = this.route.snapshot.queryParamMap.get('additionalProductId');
    const sku = this.route.snapshot.queryParamMap.get('additionalSku');
    const productName = this.route.snapshot.queryParamMap.get('additionalProductName');
    const quantity = Number(this.route.snapshot.queryParamMap.get('additionalQuantity'));

    if (!productId || !sku || !productName || !Number.isInteger(quantity) || quantity < 1) {
      return;
    }

    this.additionalTaskNo = this.route.snapshot.queryParamMap.get('additionalTaskNo');
    const remark = this.route.snapshot.queryParamMap.get('additionalRemark')?.trim();
    this.additionalPartSummary = `${sku} · ${productName} · ${quantity} ชิ้น`;

    this.items.at(0).patchValue({
      itemType: EQuotationItemType.PART,
      productId,
      sku,
      description: productName,
      quantity,
      remark: remark || undefined,
    });

    this.quotationForm.patchValue({
      internalRemark: [
        'ใบเสนอราคาอะไหล่เพิ่มเติม',
        this.additionalTaskNo ? `อ้างอิง Task ${this.additionalTaskNo}` : '',
        remark ?? '',
      ].filter(Boolean).join(' · '),
    });
  }

  private async loadQuotation(quotationNo: string): Promise<void> {
    this.isLoading = true;

    try {
      const response =
        await this.quotationService.getQuotationDetail(quotationNo);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Failed to get quotation');
      }

      const quotation: IQuotationListItem = response.resultData;

      if (!quotation.workOrderId) {
        throw new Error('Work order id not found');
      }

      this.workOrderId = quotation.workOrderId;

      this.quotationForm.patchValue({
        workOrderId: quotation.workOrderId,
        validUntil: this.formatDateForInput(quotation.validUntil),
        includeVat: quotation.includeVat,
        taxPercent: quotation.taxPercent,
        discountAmount: quotation.discountAmount,
        customerRemark: quotation.customerRemark ?? '',
        internalRemark: quotation.internalRemark ?? '',
      });

      this.items.clear();

      if (quotation.items.length > 0) {
        quotation.items.forEach((item) => {
          this.items.push(this.createItemGroup(item));
        });
      } else {
        this.addItem();
      }
    } catch (error) {
      console.error('Failed to load quotation:', error);
      await this.navigateBack();
    } finally {
      this.isLoading = false;
    }
  }

  private   setupProductSearch(): void {
    this.searchSubscription = this.searchSubject
      .pipe(
        debounceTime(200),
        distinctUntilChanged(
          (prev, curr) =>
            prev.keyword === curr.keyword && prev.index === curr.index,
        ),
      )
      .subscribe(async ({ keyword, index }) => {
        try {
          await this.searchProduct(keyword, index);
        } catch (error) {
          console.error('Failed to search product:', error);
        }
      });
  }

  private async searchProduct(keyword: string, index: number): Promise<void> {
    const searchKeyword = keyword.trim();

    if (!searchKeyword) {
      this.productSearchResults[index] = [];
      return;
    }

    this.isSearching = true;

    try {
      const queryParams: IQueryListProduct = {
        page: 1,
        limit: 20,
        sku: searchKeyword,
      };

      const response = await this.productService.getListProduct(queryParams);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.productSearchResults[index] = [];
        return;
      }

      this.productSearchResults[index] = response.resultData?.products ?? [];
    } catch (error) {
      console.error('Failed to search products:', error);
      this.productSearchResults[index] = [];
    } finally {
      this.isSearching = false;
    }
  }

  private async loadQuotationPresets(): Promise<void> {
    this.isLoadingPresets = true;
    try {
      const response = await this.quotationPresetService.getPresets(true);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.quotationPresets = [];
        return;
      }

      this.quotationPresets = (response.resultData ?? []).map((preset) => ({
        ...preset,
        id: String(preset.id ?? preset._id ?? ''),
        _id: String(preset._id ?? preset.id ?? ''),
        items: (preset.items ?? []).map((item) => ({
          ...item,
          productId: String(item.productId),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice) || 0,
        })),
      }));
    } catch (error) {
      console.error('Failed to load quotation presets:', error);
      this.quotationPresets = [];
    } finally {
      this.isLoadingPresets = false;
    }
  }

  private isBlankPartItem(item: AbstractControl): boolean {
    return (
      item.get('itemType')?.value === EQuotationItemType.PART &&
      !item.get('productId')?.value &&
      !item.get('sku')?.value &&
      !item.get('description')?.value
    );
  }

  onProductSearch(event: Event, index: number): void {
    try {
      const keyword = (event.target as HTMLInputElement).value;

      const itemGroup = this.items.at(index);

      this.activeSearchIndex = index;

      itemGroup.patchValue(
        {
          productId: '',
          sku: '',
          description: keyword,
        },
        {
          emitEvent: false,
        },
      );

      this.searchSubject.next({
        keyword,
        index,
      });
    } catch (error) {
      console.error('Failed to handle product search:', error);
    }
  }

  selectProduct(product: IProducts, index: number): void {
    try {
      const itemGroup = this.items.at(index);

      const unitPrice =
        product.prices?.retail ??
        product.prices?.wholesale ??
        product.prices?.cost ??
        0;

      itemGroup.patchValue({
        productId: product.id,
        sku: product.sku,
        description: product.name,
        unitPrice,
      });

      this.productSearchResults[index] = [];
      this.activeSearchIndex = null;
    } catch (error) {
      console.error('Failed to select product:', error);
    }
  }

  get subtotal(): number {
    return this.items.controls.reduce((sum, item) => {
      const quantity = Number(item.get('quantity')?.value) || 0;

      const unitPrice = Number(item.get('unitPrice')?.value) || 0;

      const discountAmount = Number(item.get('discountAmount')?.value) || 0;

      return sum + Math.max(0, quantity * unitPrice - discountAmount);
    }, 0);
  }

  get grandTotal(): number {
    const discountAmount =
      Number(this.quotationForm.get('discountAmount')?.value) || 0;

    const taxPercent = Number(this.quotationForm.get('taxPercent')?.value) || 0;

    const includeVat = this.quotationForm.get('includeVat')?.value ?? false;

    const beforeVat = Math.max(0, this.subtotal - discountAmount);

    const vat = includeVat ? (beforeVat * taxPercent) / 100 : 0;

    return beforeVat + vat;
  }

  async onSubmit(): Promise<void> {
    try {
      if (this.quotationForm.invalid) {
        this.quotationForm.markAllAsTouched();
        return;
      }

      if (!this.items.length) {
        return;
      }

      if (this.isSubmitting) {
        return;
      }

      this.isSubmitting = true;

      const payload = this.buildPayload();

      if (this.isEditMode && this.quotationNo) {
        await this.updateQuotation(this.quotationNo, payload);

        return;
      }

      await this.createQuotation(payload);
    } catch (error) {
      console.error('Failed to save quotation:', error);
    } finally {
      this.isSubmitting = false;
    }
  }

  private async createQuotation(
    payload: ICreateQuotationRequest,
  ): Promise<void> {
    try {
      const response = await this.quotationService.createQuotation(payload);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Failed to create quotation');
      }

      await this.router.navigate([
        '/portal/repair/quotation',
        response.resultData.quotationNo,
        'approval',
      ]);
    } catch (error) {
      console.error('Failed to create quotation:', error);

      throw error;
    }
  }

  private async updateQuotation(
    quotationNo: string,
    payload: IUpdateQuotationRequest,
  ): Promise<void> {
    try {
      const response = await this.quotationService.updateQuotation(
        payload,
        quotationNo,
      );

      if (response.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('Failed to update quotation');
      }

      await this.navigateBack();
    } catch (error) {
      console.error('Failed to update quotation:', error);

      throw error;
    }
  }

  private buildPayload(): ICreateQuotationRequest {
    const formValue = this.quotationForm.getRawValue();

    const items: IQuotationItemRequest[] = formValue.items.map(
      (item: IQuotationItemFormValue) => {
        if (item.itemType === EQuotationItemType.PART) {
          return {
            itemType: EQuotationItemType.PART,
            productId: item.productId ?? '',
            sku: item.sku ?? '',
            quantity: Number(item.quantity) || 0,
            discountAmount: Number(item.discountAmount) || 0,
            remark: item.remark || undefined,
          };
        }

        return {
          itemType: item.itemType,
          description: item.description ?? '',
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
          discountAmount: Number(item.discountAmount) || 0,
          remark: item.remark || undefined,
        };
      },
    );

    return {
      workOrderId: this.workOrderId ?? formValue.workOrderId,
      validUntil: formValue.validUntil || undefined,
      includeVat: Boolean(formValue.includeVat),
      taxPercent: Number(formValue.taxPercent) || 0,
      discountAmount: Number(formValue.discountAmount) || 0,
      customerRemark: formValue.customerRemark || undefined,
      internalRemark: formValue.internalRemark || undefined,
      items,
    };
  }

  private formatDateForInput(value: string | Date | null | undefined): string {
    try {
      if (!value) {
        return '';
      }

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) {
        return '';
      }

      const year = date.getFullYear();

      const month = String(date.getMonth() + 1).padStart(2, '0');

      const day = String(date.getDate()).padStart(2, '0');

      return `${year}-${month}-${day}`;
    } catch (error) {
      console.error('Failed to format date:', error);
      return '';
    }
  }

  private async navigateBack(): Promise<void> {
    try {
      await this.router.navigate(['/portal/repair/quotation']);
    } catch (error) {
      console.error('Failed to navigate:', error);
    }
  }
}
