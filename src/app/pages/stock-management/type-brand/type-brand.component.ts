import { Component, OnInit } from '@angular/core';
import {
  ArrowDown,
  ArrowUp,
  Box,
  FolderTree,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Tag,
  Tags,
  X,
} from 'lucide-angular';

import { RESPONSE } from '../../../shared/enum/response.enum';
import {
  ICategory,
  IProductBrand,
  IProductBrandPayload,
  IProductCategoryPayload,
} from '../../../shared/interface/catalog.interface';
import { CatalogService } from '../../../shared/services/catalog.service';
import { PermissionService } from '../../../shared/services/permission.service';

type CatalogTab = 'categories' | 'brands';

@Component({
  selector: 'app-type-brand',
  standalone: false,
  templateUrl: './type-brand.component.html',
  styleUrl: './type-brand.component.scss',
})
export class TypeBrandComponent implements OnInit {
  readonly IconFolderTree = FolderTree;
  readonly IconTags = Tags;
  readonly IconTag = Tag;
  readonly IconBox = Box;
  readonly IconPlus = Plus;
  readonly IconPencil = Pencil;
  readonly IconArrowUp = ArrowUp;
  readonly IconArrowDown = ArrowDown;
  readonly IconSave = Save;
  readonly IconClose = X;
  readonly IconRefresh = RefreshCw;

  activeTab: CatalogTab = 'categories';
  categories: ICategory[] = [];
  brands: IProductBrand[] = [];
  categoryKeyword = '';
  brandKeyword = '';
  isLoading = true;
  isSavingCategory = false;
  isSavingBrand = false;
  isReordering = false;
  errorMessage = '';
  successMessage = '';
  showCategoryEditor = false;
  showBrandEditor = false;
  editingCategory: ICategory | null = null;
  editingBrand: IProductBrand | null = null;

  categoryForm: IProductCategoryPayload = this.emptyCategoryForm();
  brandForm: IProductBrandPayload = this.emptyBrandForm();

  constructor(private readonly permissionService: PermissionService, private readonly catalogService: CatalogService) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.loadCatalog();
  }

  get visibleCategories(): ICategory[] {
    const keyword = this.categoryKeyword.trim().toLowerCase();
    return keyword ? this.filterCategoryTree(this.categories, keyword) : this.categories;
  }

  get visibleBrands(): IProductBrand[] {
    const keyword = this.brandKeyword.trim().toLowerCase();
    if (!keyword) return this.brands;

    return this.brands.filter((brand) =>
      [brand.name, brand.code, brand.country, brand.description]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(keyword)),
    );
  }

  get categoryCount(): number {
    return this.flattenCategories(this.categories).length;
  }

  get activeCategoryCount(): number {
    return this.flattenCategories(this.categories).filter((category) => category.isActive).length;
  }

  get activeBrandCount(): number {
    return this.brands.filter((brand) => brand.isActive !== false).length;
  }

  get parentOptions(): ICategory[] {
    return this.flattenCategories(this.categories);
  }

  setActiveTab(tab: CatalogTab): void {
    this.activeTab = tab;
    this.errorMessage = '';
    this.successMessage = '';
  }

  openCategoryEditor(parent?: ICategory): void {
    this.editingCategory = null;
    this.categoryForm = this.emptyCategoryForm(parent?.id ?? null);
    this.showCategoryEditor = true;
    this.errorMessage = '';
  }

  editCategory(category: ICategory): void {
    this.editingCategory = category;
    this.categoryForm = {
      name: category.name,
      code: category.code,
      parentId: category.parentId,
      isSelectable: category.isSelectable,
      allowVehicleBinding: category.allowVehicleBinding,
      allowStock: category.allowStock,
      isActive: category.isActive,
    };
    this.showCategoryEditor = true;
    this.errorMessage = '';
  }

  closeCategoryEditor(): void {
    this.showCategoryEditor = false;
    this.editingCategory = null;
  }

  openBrandEditor(): void {
    this.editingBrand = null;
    this.brandForm = this.emptyBrandForm();
    this.showBrandEditor = true;
    this.errorMessage = '';
  }

  editBrand(brand: IProductBrand): void {
    this.editingBrand = brand;
    this.brandForm = {
      name: brand.name,
      code: brand.code,
      country: brand.country ?? '',
      description: brand.description ?? '',
      isActive: brand.isActive !== false,
    };
    this.showBrandEditor = true;
    this.errorMessage = '';
  }

  closeBrandEditor(): void {
    this.showBrandEditor = false;
    this.editingBrand = null;
  }

  async saveCategory(): Promise<void> {
    if (!this.categoryForm.name.trim() || !this.categoryForm.code.trim()) {
      this.errorMessage = 'กรุณาระบุชื่อและรหัสหมวดหมู่';
      return;
    }

    this.isSavingCategory = true;
    this.errorMessage = '';
    try {
      const response = this.editingCategory
        ? await this.catalogService.updateCategory(this.editingCategory.id, {
            name: this.categoryForm.name,
            code: this.categoryForm.code,
            isSelectable: this.categoryForm.isSelectable,
            allowVehicleBinding: this.categoryForm.allowVehicleBinding,
            allowStock: this.categoryForm.allowStock,
            isActive: this.categoryForm.isActive,
          })
        : await this.catalogService.createCategory(this.categoryForm);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'บันทึกหมวดหมู่ไม่สำเร็จ';
        return;
      }

      this.successMessage = this.editingCategory ? 'บันทึกการแก้ไขหมวดหมู่แล้ว' : 'เพิ่มหมวดหมู่แล้ว';
      this.closeCategoryEditor();
      await this.loadCatalog();
    } catch (error) {
      console.error(error);
      this.errorMessage = 'บันทึกหมวดหมู่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isSavingCategory = false;
    }
  }

  async saveBrand(): Promise<void> {
    if (!this.brandForm.name.trim() || !this.brandForm.code.trim()) {
      this.errorMessage = 'กรุณาระบุชื่อและรหัสแบรนด์';
      return;
    }

    this.isSavingBrand = true;
    this.errorMessage = '';
    try {
      const response = this.editingBrand
        ? await this.catalogService.updateBrand(this.editingBrand.id, this.brandForm)
        : await this.catalogService.createBrand(this.brandForm);

      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'บันทึกแบรนด์ไม่สำเร็จ';
        return;
      }

      this.successMessage = this.editingBrand ? 'บันทึกการแก้ไขแบรนด์แล้ว' : 'เพิ่มแบรนด์แล้ว';
      this.closeBrandEditor();
      await this.loadCatalog();
    } catch (error) {
      console.error(error);
      this.errorMessage = 'บันทึกแบรนด์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isSavingBrand = false;
    }
  }

  async moveCategory(categories: ICategory[], index: number, direction: -1 | 1): Promise<void> {
    if (this.categoryKeyword.trim()) {
      this.errorMessage = 'ล้างคำค้นหาก่อนจัดลำดับ เพื่อให้เรียงหมวดหมู่ในระดับเดียวกันได้ครบถ้วน';
      return;
    }

    const targetIndex = index + direction;
    if (this.isReordering || targetIndex < 0 || targetIndex >= categories.length) return;

    [categories[index], categories[targetIndex]] = [categories[targetIndex], categories[index]];
    this.isReordering = true;
    this.errorMessage = '';
    try {
      const response = await this.catalogService.reorderCategories(categories.map((category) => category.id));
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = response.developerMessage || 'จัดลำดับหมวดหมู่ไม่สำเร็จ';
        await this.loadCatalog();
      } else {
        this.successMessage = 'บันทึกลำดับหมวดหมู่แล้ว';
      }
    } catch (error) {
      console.error(error);
      this.errorMessage = 'จัดลำดับหมวดหมู่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
      await this.loadCatalog();
    } finally {
      this.isReordering = false;
    }
  }

  categoryParentName(category: ICategory): string {
    if (!category.parentId) return 'หมวดหลัก';
    return this.parentOptions.find((item) => item.id === category.parentId)?.name ?? 'หมวดหลัก';
  }

  categoryPathLabel(category: ICategory): string {
    const names = category.path
      .map((id) => this.parentOptions.find((item) => item.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    return [...names, category.name].join(' › ');
  }

  brandInitials(brand: IProductBrand): string {
    return brand.name.trim().slice(0, 2).toUpperCase() || 'BR';
  }

  trackByCategory(_: number, category: ICategory): string {
    return category.id;
  }

  trackByBrand(_: number, brand: IProductBrand): string {
    return brand.id;
  }

  async loadCatalog(): Promise<void> {
    this.isLoading = true;
    try {
      const [categoriesResponse, brandsResponse] = await Promise.all([
        this.catalogService.getCategories({}),
        this.catalogService.getBrands({}),
      ]);

      if (categoriesResponse.resultCode !== RESPONSE.SUCCESS || brandsResponse.resultCode !== RESPONSE.SUCCESS) {
        this.errorMessage = categoriesResponse.developerMessage || brandsResponse.developerMessage || 'ไม่สามารถโหลดข้อมูลประเภทและแบรนด์ได้';
        return;
      }

      this.categories = categoriesResponse.resultData?.categories ?? [];
      this.brands = brandsResponse.resultData?.brands ?? [];
    } catch (error) {
      console.error(error);
      this.errorMessage = 'ไม่สามารถโหลดข้อมูลประเภทและแบรนด์ได้ กรุณาลองใหม่อีกครั้ง';
    } finally {
      this.isLoading = false;
    }
  }

  private emptyCategoryForm(parentId: string | null = null): IProductCategoryPayload {
    return {
      name: '',
      code: '',
      parentId,
      isSelectable: true,
      allowVehicleBinding: false,
      allowStock: true,
      isActive: true,
    };
  }

  private emptyBrandForm(): IProductBrandPayload {
    return {
      name: '',
      code: '',
      country: '',
      description: '',
      isActive: true,
    };
  }

  private flattenCategories(categories: ICategory[]): ICategory[] {
    return categories.flatMap((category) => [category, ...this.flattenCategories(category.children ?? [])]);
  }

  private filterCategoryTree(categories: ICategory[], keyword: string): ICategory[] {
    return categories.reduce<ICategory[]>((result, category) => {
      const children = this.filterCategoryTree(category.children ?? [], keyword);
      const matches = [category.name, category.code].some((value) => value.toLowerCase().includes(keyword));
      if (matches || children.length) {
        result.push({ ...category, children });
      }
      return result;
    }, []);
  }
}
