export interface IQueryCatalogProducts {
  isActive?: boolean;
  isSelectable?: boolean;
  categoriesId?: string;
}

export interface IQueryCatalogVehicles extends IQueryCatalogProducts {
  vehicleId?: string;
  brandCode?: string;
  modelCode?: string;
  generation?: string;
}

export interface IResVehicles {
  vehicles?: IVehicle[];
  vehicleBrands?: IBrandVehicle[];
  vehicleModels?: IModelVehicle[];
}

export interface IVehicle {
  _id: string;
  brand: string;
  brandCode: string;
  model: string;
  modelCode: string;
  generation: string;
  platform: string;
  yearFrom: number;
  yearTo: number;
  engines: IEngine[];
  remark?: string;
  isActive: boolean;
  selectedEngines?: IEngine[];
  isNew?: boolean;
}

export interface IVehicleCatalog {
  brands: IVehicleCatalogBrand[];
}

export interface IVehicleCatalogBrand {
  id: string;
  brand: string;
  brandCode: string;
  isActive: boolean;
  models: IVehicleCatalogModel[];
}

export interface IVehicleCatalogModel {
  id: string;
  brandCode: string;
  model: string;
  modelCode: string;
  generation: string;
  isActive: boolean;
  vehicle: IVehicle | null;
}

export interface ICreateVehicleCatalogBrandPayload {
  brand: string;
  brandCode: string;
}

export type IUpdateVehicleCatalogBrandPayload = Pick<
  ICreateVehicleCatalogBrandPayload,
  'brand'
>;

export interface ICreateVehicleCatalogModelPayload {
  brand: string;
  brandCode: string;
  model: string;
  modelCode: string;
  generation: string;
  platform: string;
  yearFrom: number;
  yearTo: number;
  engines: IEngine[];
  remark?: string;
}

export type IUpdateVehicleCatalogModelPayload = ICreateVehicleCatalogModelPayload;

export interface IEngine {
  code: string;
  fuel: string;
}

export interface IBrandVehicle {
  id: string;
  name: string;
  code: string;
}

export interface IModelVehicle {
  id: string;
  model: string;
  modelCode: string;
  generation: string;
}

export interface IResCategories {
  categories: ICategory[]
}
export interface ICategory {
  id: string;
  name: string;
  slug: string;
  code: string;
  level: number;
  parentId: string | null;
  path: string[];
  sortOrder: number;
  expanded?: boolean;
  isSelectable: boolean;
  allowVehicleBinding: boolean;
  allowStock: boolean;
  isActive: boolean;
  isSelected?: boolean;
  children: ICategory[];
}

export interface IProductBrand {
  id: string;
  name: string;
  code: string;
  slug?: string;
  country?: string;
  description?: string;
  logoUrl?: string;
  isActive?: boolean;
}
export interface IResBrands {
  brands: IProductBrand[]
}

export interface IProductCategoryPayload {
  name: string;
  code: string;
  parentId?: string | null;
  isSelectable: boolean;
  allowVehicleBinding: boolean;
  allowStock: boolean;
  isActive: boolean;
}

export interface IProductBrandPayload {
  name: string;
  code: string;
  country?: string;
  description?: string;
  isActive: boolean;
}



