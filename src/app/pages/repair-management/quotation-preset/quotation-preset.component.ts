import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject, Subscription } from 'rxjs';

import { RESPONSE } from '../../../shared/enum/response.enum';
import { IProducts, IQueryListProduct } from '../../../shared/interface/product-list.interface';
import {
  IQuotationPreset,
  IQuotationPresetItem,
  IQuotationPresetPayload,
} from '../../../shared/interface/quotation-preset.interface';
import { ProductService } from '../../../shared/services/product.service';
import { QuotationPresetService } from '../../../shared/services/quotation-preset.service';
import { PermissionService } from '../../../shared/services/permission.service';

@Component({
  selector: 'app-quotation-preset',
  standalone: false,
  templateUrl: './quotation-preset.component.html',
  styleUrl: './quotation-preset.component.scss',
})
export class QuotationPresetComponent implements OnInit, OnDestroy {
  presetForm!: FormGroup;
  presets: IQuotationPreset[] = [];
  productResults: IProducts[] = [];

  editingPresetId: string | null = null;
  keyword = '';
  productKeyword = '';
  isLoading = false;
  isSearching = false;
  isSaving = false;
  errorMessage = '';
  successMessage = '';

  private readonly productSearchSubject = new Subject<string>();
  private productSearchSubscription?: Subscription;

  constructor(
    private readonly permissionService: PermissionService,
    private readonly fb: FormBuilder,
    private readonly productService: ProductService,
    private readonly quotationPresetService: QuotationPresetService,
  ) {}

  async ngOnInit(): Promise<void> {
    this.initForm();
    this.setupProductSearch();
    if (!(await this.permissionService.loadPage())) return;
    await this.loadPresets();
  }

  ngOnDestroy(): void {
    this.productSearchSubscription?.unsubscribe();
    this.productSearchSubject.complete();
  }

  get presetItems(): FormArray {
    return this.presetForm.get('items') as FormArray;
  }

  get filteredPresets(): IQuotationPreset[] {
    const query = this.keyword.trim().toLowerCase();
    if (!query) {
      return this.presets;
    }

    return this.presets.filter((preset) =>
      [preset.name, preset.description, ...preset.items.map((item) => item.description)]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query)),
    );
  }

  get totalPresetQuantity(): number {
    return this.presetItems.controls.reduce(
      (total, item) => total + (Number(item.get('quantity')?.value) || 0),
      0,
    );
  }

  presetTotalQuantity(preset: IQuotationPreset): number {
    return preset.items.reduce(
      (total, item) => total + (Number(item.quantity) || 0),
      0,
    );
  }

  newPreset(): void {
    this.editingPresetId = null;
    this.productKeyword = '';
    this.productResults = [];
    this.errorMessage = '';
    this.successMessage = '';
    this.presetForm.reset({
      name: '',
      description: '',
      isActive: true,
    });
    this.presetItems.clear();
  }

  editPreset(preset: IQuotationPreset): void {
    this.editingPresetId = preset.id || preset._id;
    this.productKeyword = '';
    this.productResults = [];
    this.errorMessage = '';
    this.successMessage = '';
    this.presetForm.patchValue({
      name: preset.name,
      description: preset.description ?? '',
      isActive: preset.isActive,
    });
    this.presetItems.clear();
    preset.items.forEach((item) => this.presetItems.push(this.createItemGroup(item)));
  }

  async loadPresets(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const response = await this.quotationPresetService.getPresets();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.presets = [];
        this.errorMessage = response.developerMessage || 'ไม่สามารถโหลด Preset ได้';
        return;
      }

      this.presets = (response.resultData ?? []).map((preset) => this.mapPreset(preset));
    } catch (error) {
      console.error('Failed to load quotation presets:', error);
      this.presets = [];
      this.errorMessage = 'ไม่สามารถโหลด Preset ได้';
    } finally {
      this.isLoading = false;
    }
  }

  onProductSearch(event: Event): void {
    const keyword = (event.target as HTMLInputElement).value;
    this.productKeyword = keyword;
    this.productSearchSubject.next(keyword);
  }

  selectProduct(product: IProducts): void {
    const existing = this.presetItems.controls.find(
      (item) => item.get('sku')?.value === product.sku,
    );

    if (existing) {
      const quantity = Number(existing.get('quantity')?.value) || 0;
      existing.get('quantity')?.setValue(quantity + 1);
    } else {
      this.presetItems.push(
        this.createItemGroup({
          productId: product.id,
          sku: product.sku,
          description: product.name,
          quantity: 1,
          unitPrice: this.getRetailPrice(product),
        }),
      );
    }

    this.productKeyword = '';
    this.productResults = [];
  }

  removeItem(index: number): void {
    this.presetItems.removeAt(index);
  }

  async togglePreset(preset: IQuotationPreset): Promise<void> {
    const presetId = preset.id || preset._id;
    this.errorMessage = '';

    try {
      const response = await this.quotationPresetService.updatePreset(presetId, {
        isActive: !preset.isActive,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถเปลี่ยนสถานะ Preset ได้';
        return;
      }

      this.replacePreset(this.mapPreset(response.resultData));
    } catch (error) {
      console.error('Failed to update quotation preset status:', error);
      this.errorMessage = 'ไม่สามารถเปลี่ยนสถานะ Preset ได้';
    }
  }

  async savePreset(): Promise<void> {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.presetItems.length) {
      this.errorMessage = 'เพิ่มอะไหล่อย่างน้อย 1 รายการก่อนบันทึก';
      return;
    }

    if (this.presetForm.invalid || this.isSaving) {
      this.presetForm.markAllAsTouched();
      return;
    }

    this.isSaving = true;
    const value = this.presetForm.getRawValue();
    const payload: IQuotationPresetPayload = {
      name: value.name.trim(),
      description: value.description?.trim() || undefined,
      isActive: Boolean(value.isActive),
      items: value.items.map((item: IQuotationPresetItem) => ({
        productId: item.productId,
        sku: item.sku,
        description: item.description,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice) || 0,
      })),
    };

    try {
      const isEditing = Boolean(this.editingPresetId);
      const response = isEditing && this.editingPresetId
        ? await this.quotationPresetService.updatePreset(this.editingPresetId, payload)
        : await this.quotationPresetService.createPreset(payload);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'ไม่สามารถบันทึก Preset ได้';
        return;
      }

      const savedPreset = this.mapPreset(response.resultData);
      if (isEditing) {
        this.replacePreset(savedPreset);
      } else {
        this.presets = [...this.presets, savedPreset].sort((a, b) =>
          a.name.localeCompare(b.name, 'th'),
        );
      }

      this.editPreset(savedPreset);
      this.successMessage = isEditing
        ? 'บันทึกการแก้ไข Preset แล้ว'
        : 'สร้าง Preset แล้ว สามารถนำไปใช้ในใบประเมินราคาได้ทันที';
    } catch (error) {
      console.error('Failed to save quotation preset:', error);
      this.errorMessage = 'ไม่สามารถบันทึก Preset ได้';
    } finally {
      this.isSaving = false;
    }
  }

  private initForm(): void {
    this.presetForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(120)]],
      description: ['', [Validators.maxLength(300)]],
      isActive: [true],
      items: this.fb.array([]),
    });
  }

  private createItemGroup(item: IQuotationPresetItem): FormGroup {
    return this.fb.group({
      productId: [item.productId, [Validators.required]],
      sku: [item.sku, [Validators.required]],
      description: [item.description, [Validators.required]],
      quantity: [item.quantity, [Validators.required, Validators.min(1)]],
      unitPrice: [item.unitPrice ?? 0],
    });
  }

  private setupProductSearch(): void {
    this.productSearchSubscription = this.productSearchSubject
      .pipe(debounceTime(250), distinctUntilChanged())
      .subscribe(async (keyword) => this.searchProducts(keyword));
  }

  private async searchProducts(keyword: string): Promise<void> {
    const value = keyword.trim();
    if (!value) {
      this.productResults = [];
      return;
    }

    this.isSearching = true;
    try {
      const query: IQueryListProduct = { page: 1, limit: 12, sku: value };
      const response = await this.productService.getListProduct(query);
      this.productResults =
        response.resultCode === RESPONSE.SUCCESS
          ? response.resultData?.products ?? []
          : [];
    } catch (error) {
      console.error('Failed to search preset products:', error);
      this.productResults = [];
    } finally {
      this.isSearching = false;
    }
  }

  private getRetailPrice(product: IProducts): number {
    return (
      product.prices?.retail ??
      product.prices?.wholesale ??
      product.prices?.cost ??
      0
    );
  }

  private replacePreset(preset: IQuotationPreset): void {
    const presetId = preset.id || preset._id;
    this.presets = this.presets.map((item) =>
      (item.id || item._id) === presetId ? preset : item,
    );
  }

  private mapPreset(raw: IQuotationPreset): IQuotationPreset {
    return {
      ...raw,
      id: String(raw.id ?? raw._id ?? ''),
      _id: String(raw._id ?? raw.id ?? ''),
      items: (raw.items ?? []).map((item) => ({
        ...item,
        productId: String(item.productId),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice) || 0,
      })),
    };
  }
}
