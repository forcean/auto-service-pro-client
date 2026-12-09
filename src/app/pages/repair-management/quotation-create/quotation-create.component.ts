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
  Calendar,
  Car,
  ExternalLink,
  FileText,
  Layers,
  Package,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  TriangleAlert,
  User,
  Wrench,
} from 'lucide-angular';
import {
  debounceTime,
  distinctUntilChanged,
  Subject,
  Subscription,
} from 'rxjs';

import { RESPONSE } from '../../../shared/enum/response.enum';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import {
  EQuotationItemType,
  EQuotationStatus,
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
import { IWorkOrder } from '../../../shared/interface/work-order.interface';
import { WorkOrderService } from '../../../shared/services/work-order.service';
import {
  workOrderCustomerName,
  workOrderCustomerPhone,
  workOrderVehicleModel,
} from '../../../shared/utils/work-order-display.util';
import { PermissionService } from '../../../shared/services/permission.service';
import { multiplyMoney, roundMoney, sumMoney } from '../../../shared/utils/money.util';

@Component({
  selector: 'app-quotation-create',
  standalone: false,
  templateUrl: './quotation-create.component.html',
  styleUrl: './quotation-create.component.scss',
})
export class QuotationCreateComponent implements OnInit, OnDestroy {
  readonly icons = {
    Calendar, Car, ExternalLink, FileText, Layers, Package, Plus, Search, Sparkles, StickyNote, Trash2,
    TriangleAlert, User, Wrench,
  };

  /** Shown in the header only. */
  workOrder?: IWorkOrder;
  quotationForm!: FormGroup;
  quotationNo: string | null = null;
  workOrderNo: string | null = null;
  workOrderId: string | null = null;
  additionalProblemId: string | null = null;
  additionalProblemDescription: string | null = null;
  additionalTaskNo: string | null = null;
  isAdditionalRevisionMode = false;
  isRejectedAdditionalRevision = false;

  isEditMode = false;
  isLoading = false;
  isSubmitting = false;
  isSearching = false;
  submitErrorMessage = '';

  itemTypes = Object.values(EQuotationItemType);
  readonly itemTypeEnum = EQuotationItemType;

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
    private permissionService: PermissionService,
  ) {}

  /** Only accounting may choose a VAT exemption. */
  get isAccountant(): boolean {
    return this.permissionService.isExemptQuotationVat;
  }

  async ngOnInit(): Promise<void> {
    this.initForm();
    this.setupProductSearch();
    if (!(await this.permissionService.loadPage())) return;
    void this.loadQuotationPresets();
    try {
      this.quotationNo =
        this.route.snapshot.queryParamMap.get('quotationNo') ??
        this.route.snapshot.queryParamMap.get('id');
      this.workOrderNo = this.route.snapshot.queryParamMap.get('workOrderNo');
      this.additionalProblemId = this.route.snapshot.queryParamMap.get('additionalProblemId');
      this.additionalProblemDescription = this.route.snapshot.queryParamMap.get('additionalProblemDescription');
      this.additionalTaskNo = this.route.snapshot.queryParamMap.get('additionalTaskNo');

      if (this.quotationNo && this.additionalProblemId) {
        await this.loadAdditionalRevision(this.quotationNo);
        return;
      }

      if (this.quotationNo) {
        await this.loadQuotation(this.quotationNo);
        return;
      }

      if (this.workOrderNo) {
        await this.loadWorkOrder(this.workOrderNo);
        this.addItem();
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
      taxExemptReason: [''],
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

  addItem(itemType?: EQuotationItemType): void {
    try {
      this.items.push(this.createItemGroup(itemType ? { itemType } : undefined));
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

  get customerName(): string {
    return workOrderCustomerName(this.workOrder);
  }

  get customerPhone(): string {
    return workOrderCustomerPhone(this.workOrder);
  }

  get vehicleModel(): string {
    return workOrderVehicleModel(this.workOrder);
  }

  itemTypeLabel(type: EQuotationItemType | string): string {
    return type === EQuotationItemType.PART ? 'อะไหล่' : type === EQuotationItemType.LABOR ? 'ค่าแรง' : 'บริการ';
  }

  setItemType(index: number, type: EQuotationItemType): void {
    const control = this.items.at(index).get('itemType');
    if (control?.value !== type) control?.setValue(type);
  }

  /** Line amount, same rule as `subtotal`. Display only. */
  lineTotal(index: number): number {
    const item = this.items.at(index);
    const quantity = Number(item.get('quantity')?.value) || 0;
    const unitPrice = Number(item.get('unitPrice')?.value) || 0;
    const discountAmount = Number(item.get('discountAmount')?.value) || 0;
    return Math.max(0, roundMoney(multiplyMoney(unitPrice, quantity) - discountAmount));
  }

  /** A part line with typed text but no product picked from the list. */
  isPartUnlinked(index: number): boolean {
    const item = this.items.at(index);
    return item.get('itemType')?.value === EQuotationItemType.PART &&
      !item.get('productId')?.value && !item.get('sku')?.value &&
      Boolean(String(item.get('description')?.value ?? '').trim());
  }

  get itemTypeCounts(): { part: number; labor: number; service: number } {
    const types = this.items.controls.map((item) => item.get('itemType')?.value);
    return {
      part: types.filter((type) => type === EQuotationItemType.PART).length,
      labor: types.filter((type) => type === EQuotationItemType.LABOR).length,
      service: types.filter((type) => type === EQuotationItemType.SERVICE).length,
    };
  }

  get billDiscount(): number {
    return Number(this.quotationForm.get('discountAmount')?.value) || 0;
  }

  get vatAmount(): number {
    return roundMoney(this.grandTotal - Math.max(0, roundMoney(this.subtotal - this.billDiscount)));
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
      this.workOrder = workOrder;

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

  private async loadAdditionalRevision(baseQuotationRef: string): Promise<void> {
    this.isLoading = true;
    try {
      const response = await this.quotationService.getQuotationDetail(baseQuotationRef);
      if (response.resultCode !== RESPONSE.SUCCESS) {
        throw new Error(response.developerMessage || 'ไม่สามารถโหลดใบเสนอราคาฐานได้');
      }

      const quotation = response.resultData;
      const isRejectedRevision = quotation.status === EQuotationStatus.REJECTED &&
        quotation.additionalProblemId === this.additionalProblemId;
      if (!quotation.isLatest ||
          (quotation.status !== EQuotationStatus.APPROVED && !isRejectedRevision)) {
        throw new Error('ใบเสนอราคาฐานต้องเป็นฉบับล่าสุดที่ลูกค้าอนุมัติแล้ว หรือเป็นฉบับเพิ่มเติมที่ลูกค้าขอแก้ไข');
      }
      if (!quotation.workOrderId || !quotation.workOrderNo) {
        throw new Error('ไม่พบใบงานที่อ้างอิงจากใบเสนอราคา');
      }

      const workOrderResponse = await this.workOrderService.getWorkOrderDetail(quotation.workOrderNo);
      if (workOrderResponse.resultCode !== RESPONSE.SUCCESS) {
        throw new Error('ไม่สามารถโหลดใบงานที่ต้องการแก้ไขราคาได้');
      }
      if (![EWorkOrderStatus.HOLD, EWorkOrderStatus.WAITING_ADDITIONAL_APPROVAL,
        EWorkOrderStatus.IN_PROGRESS, EWorkOrderStatus.REWORK].includes(workOrderResponse.resultData.status)) {
        throw new Error('ใบงานไม่ได้อยู่ในสถานะที่จัดการปัญหาเพิ่มเติมได้');
      }

      this.workOrder = workOrderResponse.resultData;
      this.isAdditionalRevisionMode = true;
      this.isRejectedAdditionalRevision = isRejectedRevision;
      this.quotationNo = quotation.quotationNo;
      this.workOrderNo = quotation.workOrderNo;
      this.workOrderId = quotation.workOrderId;
      this.quotationForm.patchValue({
        workOrderId: quotation.workOrderId,
        validUntil: this.formatDateForInput(quotation.validUntil),
        includeVat: quotation.includeVat,
        taxPercent: quotation.taxPercent,
        taxExemptReason: quotation.taxExemptReason ?? '',
        discountAmount: isRejectedRevision ? quotation.discountAmount : 0,
        customerRemark: quotation.customerRemark ?? '',
        internalRemark: quotation.internalRemark ?? '',
      });
      if (isRejectedRevision) {
        for (const item of quotation.items) {
          this.items.push(this.createItemGroup(item));
        }
      } else {
        this.addItem();
      }
    } catch (error) {
      console.error('Failed to prepare additional quotation revision:', error);
      this.submitErrorMessage = error instanceof Error
        ? error.message
        : 'ไม่สามารถเตรียมใบเสนอราคางานเพิ่มได้';
    } finally {
      this.isLoading = false;
    }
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

      if (
        !quotation.isLatest ||
        (quotation.status !== EQuotationStatus.DRAFT &&
          quotation.status !== EQuotationStatus.PENDING_APPROVAL)
      ) {
        await this.router.navigate([
          '/portal/repair/quotation',
          quotation.quotationNo,
          'approval',
        ]);
        return;
      }

      this.isEditMode = true;

      if (!quotation.workOrderId) {
        throw new Error('Work order id not found');
      }

      this.workOrderId = quotation.workOrderId;
      this.workOrderNo = quotation.workOrderNo ?? this.workOrderNo;
      if (quotation.workOrderNo) void this.loadHeaderWorkOrder(quotation.workOrderNo);

      this.quotationForm.patchValue({
        workOrderId: quotation.workOrderId,
        validUntil: this.formatDateForInput(quotation.validUntil),
        includeVat: quotation.includeVat,
        taxPercent: quotation.taxPercent,
        taxExemptReason: quotation.taxExemptReason ?? '',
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

  /** Customer and vehicle for the header when editing. Failure only hides them. */
  private async loadHeaderWorkOrder(workOrderNo: string): Promise<void> {
    try {
      const response = await this.workOrderService.getWorkOrderDetail(workOrderNo);
      if (response.resultCode === RESPONSE.SUCCESS) this.workOrder = response.resultData;
    } catch (error) {
      console.error('Failed to load work order for quotation header:', error);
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
    return sumMoney(this.items.controls.map((item) => {
      const quantity = Number(item.get('quantity')?.value) || 0;

      const unitPrice = Number(item.get('unitPrice')?.value) || 0;

      const discountAmount = Number(item.get('discountAmount')?.value) || 0;

      return Math.max(0, roundMoney(multiplyMoney(unitPrice, quantity) - discountAmount));
    }));
  }

  get grandTotal(): number {
    const discountAmount =
      Number(this.quotationForm.get('discountAmount')?.value) || 0;

    const taxPercent = Number(this.quotationForm.get('taxPercent')?.value) || 0;

    const includeVat = this.quotationForm.get('includeVat')?.value ?? false;

    const beforeVat = Math.max(0, roundMoney(this.subtotal - discountAmount));

    const vat = includeVat ? roundMoney((beforeVat * taxPercent) / 100) : 0;

    return sumMoney([beforeVat, vat]);
  }

  async onSubmit(): Promise<void> {
    this.submitErrorMessage = '';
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

      if (this.isAdditionalRevisionMode && this.quotationNo && this.additionalProblemId) {
        await this.createAdditionalRevision(this.quotationNo, this.additionalProblemId, payload);
        return;
      }

      if (this.isEditMode && this.quotationNo) {
        await this.updateQuotation(this.quotationNo, payload);

        return;
      }

      await this.createQuotation(payload);
    } catch (error) {
      console.error('Failed to save quotation:', error);
      this.submitErrorMessage = error instanceof Error
        ? error.message
        : 'บันทึกใบเสนอราคาไม่สำเร็จ กรุณาลองใหม่';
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
        throw new Error(response.developerMessage || 'สร้างใบเสนอราคาไม่สำเร็จ');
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

  private async createAdditionalRevision(
    baseQuotationNo: string,
    additionalProblemId: string,
    payload: ICreateQuotationRequest,
  ): Promise<void> {
    const response = await this.quotationService.createRevision(baseQuotationNo, {
      additionalProblemId,
      ...(this.isRejectedAdditionalRevision
        ? { items: payload.items }
        : { additionalItems: payload.items }),
      validUntil: payload.validUntil,
      includeVat: payload.includeVat,
      taxPercent: payload.taxPercent,
      taxExemptReason: payload.taxExemptReason,
      ...(this.isRejectedAdditionalRevision ? { discountAmount: payload.discountAmount } : {}),
      customerRemark: payload.customerRemark,
      internalRemark: payload.internalRemark,
    });
    if (response.resultCode !== RESPONSE.SUCCESS) {
      throw new Error(response.developerMessage || 'สร้างใบเสนอราคางานเพิ่มไม่สำเร็จ');
    }

    await this.router.navigate([
      '/portal/repair/quotation', response.resultData.quotationNo, 'approval',
    ]);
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
        throw new Error(response.developerMessage || 'บันทึกใบเสนอราคาไม่สำเร็จ');
      }

      await this.router.navigate([
        '/portal/repair/quotation',
        quotationNo,
        'approval',
      ]);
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
      taxExemptReason: String(formValue.taxExemptReason ?? '').trim() || undefined,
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
