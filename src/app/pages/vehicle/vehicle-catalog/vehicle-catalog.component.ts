import { Component, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { Car } from 'lucide-angular';
import { PermissionService } from '../../../shared/services/permission.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import {
  ICreateVehicleCatalogBrandPayload,
  ICreateVehicleCatalogModelPayload,
  IVehicleCatalogBrand,
  IVehicleCatalogModel,
} from '../../../shared/interface/catalog.interface';
import { CatalogService } from '../../../shared/services/catalog.service';

@Component({
  selector: 'app-vehicle-catalog',
  standalone: false,
  templateUrl: './vehicle-catalog.component.html',
  styleUrl: './vehicle-catalog.component.scss',
})
export class VehicleCatalogComponent implements OnInit {
  readonly carIcon = Car;

  brandForm!: FormGroup;
  modelForm!: FormGroup;
  brands: IVehicleCatalogBrand[] = [];
  isAuthorized = false;
  isLoading = false;
  isSavingBrand = false;
  isSavingModel = false;
  editingBrandCode = '';
  editingModelId = '';
  loadError = '';
  brandMessage = '';
  isBrandMessageSuccess = false;
  modelMessage = '';
  isModelMessageSuccess = false;

  constructor(
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly catalogService: CatalogService,
    private readonly permissionService: PermissionService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    this.isAuthorized = this.permissionService.isCreateVehicle;
    if (!this.isAuthorized) {
      void this.router.navigate(['/portal/vehicle']);
      return;
    }

    this.brandForm = this.fb.group({
      brand: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
      brandCode: [
        '',
        [
          Validators.required,
          Validators.maxLength(20),
          Validators.pattern(/^[A-Za-z0-9_-]+$/),
        ],
      ],
    });

    this.modelForm = this.fb.group(
      {
        brandCode: ['', Validators.required],
        model: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
        modelCode: [
          '',
          [
            Validators.required,
            Validators.maxLength(30),
            Validators.pattern(/^[A-Za-z0-9_-]+$/),
          ],
        ],
        generation: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
        platform: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(80)]],
        yearFrom: ['', [Validators.required, Validators.min(1900), Validators.max(2200)]],
        yearTo: ['', [Validators.required, Validators.min(1900), Validators.max(2200)]],
        engines: this.fb.array([this.createEngineForm()]),
        remark: [''],
      },
      { validators: this.validateYearRange },
    );

    void this.loadCatalog();
  }

  get engines(): FormArray {
    return this.modelForm.get('engines') as FormArray;
  }

  get modelCount(): number {
    return this.brands.reduce((count, brand) => count + brand.models.length, 0);
  }

  async loadCatalog(): Promise<void> {
    this.isLoading = true;
    this.loadError = '';
    try {
      const response = await this.catalogService.getVehicleCatalog();
      if (!this.isSuccess(response.resultCode)) {
        this.loadError = response.developerMessage || 'โหลดทะเบียนรถไม่สำเร็จ';
        return;
      }
      this.brands = response.resultData?.brands ?? [];
    } catch {
      this.loadError = 'เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isLoading = false;
    }
  }

  async createBrand(): Promise<void> {
    this.brandMessage = '';
    this.isBrandMessageSuccess = false;
    if (this.brandForm.invalid) {
      this.brandForm.markAllAsTouched();
      return;
    }

    const isEditing = Boolean(this.editingBrandCode);
    const payload: ICreateVehicleCatalogBrandPayload = {
      brand: String(this.brandForm.value.brand).trim(),
      brandCode: String(this.brandForm.value.brandCode).trim().toUpperCase(),
    };

    this.isSavingBrand = true;
    try {
      const response = isEditing
        ? await this.catalogService.updateVehicleCatalogBrand(this.editingBrandCode, {
            brand: payload.brand,
          })
        : await this.catalogService.createVehicleCatalogBrand(payload);
      if (!this.isSuccess(response.resultCode)) {
        this.brandMessage = response.developerMessage || (isEditing ? 'แก้ไขยี่ห้อรถไม่สำเร็จ' : 'เพิ่มยี่ห้อรถไม่สำเร็จ');
        return;
      }

      this.brandForm.reset({ brand: '', brandCode: '' });
      this.editingBrandCode = '';
      if (!isEditing) {
        this.modelForm.patchValue({ brandCode: payload.brandCode });
      }
      this.brandMessage = isEditing ? 'แก้ไขยี่ห้อรถแล้ว' : 'เพิ่มยี่ห้อรถแล้ว';
      this.isBrandMessageSuccess = true;
      await this.loadCatalog();
    } catch {
      this.brandMessage = 'เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isSavingBrand = false;
    }
  }

  async createModel(): Promise<void> {
    this.modelMessage = '';
    this.isModelMessageSuccess = false;
    if (this.modelForm.invalid) {
      this.modelForm.markAllAsTouched();
      this.modelMessage = 'กรุณากรอกข้อมูลที่จำเป็นให้ครบและตรวจสอบช่วงปีผลิต';
      return;
    }

    const formValue = this.modelForm.getRawValue();
    const selectedBrand = this.brands.find(
      (brand) => brand.brandCode === formValue.brandCode,
    );
    if (!selectedBrand) {
      this.modelMessage = 'ไม่พบยี่ห้อรถที่เลือก กรุณาโหลดข้อมูลใหม่';
      return;
    }

    const payload: ICreateVehicleCatalogModelPayload = {
      brand: selectedBrand.brand,
      brandCode: selectedBrand.brandCode,
      model: String(formValue.model).trim(),
      modelCode: String(formValue.modelCode).trim().toUpperCase(),
      generation: String(formValue.generation).trim(),
      platform: String(formValue.platform).trim(),
      yearFrom: Number(formValue.yearFrom),
      yearTo: Number(formValue.yearTo),
      engines: formValue.engines.map((engine: { code: string; fuel: string }) => ({
        code: engine.code.trim(),
        fuel: engine.fuel.trim(),
      })),
      remark: String(formValue.remark ?? '').trim() || undefined,
    };

    this.isSavingModel = true;
    try {
      const isEditing = Boolean(this.editingModelId);
      const response = isEditing
        ? await this.catalogService.updateVehicleCatalogModel(this.editingModelId, payload)
        : await this.catalogService.createVehicleCatalogModel(payload);
      if (!this.isSuccess(response.resultCode)) {
        this.modelMessage = response.developerMessage || (isEditing ? 'แก้ไขรุ่นรถไม่สำเร็จ' : 'เพิ่มรุ่นรถไม่สำเร็จ');
        return;
      }

      const brandCode = selectedBrand.brandCode;
      this.resetModelForm(brandCode);
      this.editingModelId = '';
      this.modelMessage = isEditing ? 'แก้ไขรุ่นและสเปกรถแล้ว' : 'เพิ่มรุ่นและสเปกรถแล้ว';
      this.isModelMessageSuccess = true;
      await this.loadCatalog();
    } catch {
      this.modelMessage = 'เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isSavingModel = false;
    }
  }

  addEngine(): void {
    this.engines.push(this.createEngineForm());
  }

  removeEngine(index: number): void {
    if (this.engines.length > 1) {
      this.engines.removeAt(index);
    }
  }

  editBrand(brand: IVehicleCatalogBrand): void {
    this.editingBrandCode = brand.brandCode;
    this.brandMessage = '';
    this.isBrandMessageSuccess = false;
    this.brandForm.patchValue({ brand: brand.brand, brandCode: brand.brandCode });
  }

  cancelBrandEdit(): void {
    this.editingBrandCode = '';
    this.brandMessage = '';
    this.isBrandMessageSuccess = false;
    this.brandForm.reset({ brand: '', brandCode: '' });
  }

  editModel(model: IVehicleCatalogModel): void {
    if (!model.vehicle) {
      this.modelMessage = 'รายการนี้ไม่มีสเปกรถที่จะแก้ไข';
      this.isModelMessageSuccess = false;
      return;
    }

    this.editingModelId = model.id;
    this.modelMessage = '';
    this.isModelMessageSuccess = false;
    this.engines.clear();
    for (const engine of model.vehicle.engines ?? []) {
      this.engines.push(
        this.fb.group({
          code: [engine.code, [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)]],
          fuel: [engine.fuel, [Validators.required, Validators.pattern(/\S/), Validators.maxLength(40)]],
        }),
      );
    }
    if (this.engines.length === 0) {
      this.engines.push(this.createEngineForm());
    }
    this.modelForm.patchValue({
      brandCode: model.brandCode,
      model: model.model,
      modelCode: model.modelCode,
      generation: model.generation,
      platform: model.vehicle.platform,
      yearFrom: model.vehicle.yearFrom,
      yearTo: model.vehicle.yearTo,
      remark: model.vehicle.remark ?? '',
    });
  }

  cancelModelEdit(): void {
    const brandCode = this.modelForm.value.brandCode ?? '';
    this.editingModelId = '';
    this.modelMessage = '';
    this.isModelMessageSuccess = false;
    this.resetModelForm(brandCode);
  }

  trackBrand(_index: number, brand: IVehicleCatalogBrand): string {
    return brand.brandCode;
  }

  private createEngineForm(): FormGroup {
    return this.fb.group({
      code: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)]],
      fuel: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(40)]],
    });
  }

  private resetModelForm(brandCode: string): void {
    this.modelForm.reset({
      brandCode,
      model: '',
      modelCode: '',
      generation: '',
      platform: '',
      yearFrom: '',
      yearTo: '',
      remark: '',
    });
    this.engines.clear();
    this.engines.push(this.createEngineForm());
  }

  private validateYearRange(control: AbstractControl): ValidationErrors | null {
    const yearFrom = Number(control.get('yearFrom')?.value);
    const yearTo = Number(control.get('yearTo')?.value);
    if (!yearFrom || !yearTo) {
      return null;
    }
    return yearFrom <= yearTo ? null : { invalidYearRange: true };
  }

  private isSuccess(resultCode: string): boolean {
    return resultCode === RESPONSE.SUCCESS || resultCode === RESPONSE.CREATED;
  }
}
