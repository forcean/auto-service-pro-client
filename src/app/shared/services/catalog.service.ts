import { HttpErrorResponse } from '@angular/common/http';
import { HttpService } from './../../core/services/http-service/http.service';
import { Injectable } from '@angular/core';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  IQueryCatalogProducts,
  IQueryCatalogVehicles,
  IProductBrandPayload,
  IProductCategoryPayload,
  ICreateVehicleCatalogBrandPayload,
  ICreateVehicleCatalogModelPayload,
  IUpdateVehicleCatalogBrandPayload,
  IUpdateVehicleCatalogModelPayload,
  IResBrands,
  IResCategories,
  IResVehicles,
  IVehicleCatalog,
  IVehicle,
} from '../interface/catalog.interface';

@Injectable({
  providedIn: 'root',
})
export class CatalogService {
  private PREFIX_USER = ApiPrefix.ServiceManagement;

  constructor(private httpService: HttpService) {}

  async getCategories(
    params: IQueryCatalogProducts,
  ): Promise<IBaseResponse<IResCategories>> {
    try {
      const uri = this.PREFIX_USER + `/products/categories`;
      const response = await this.httpService.get<IResCategories>(uri, params);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IResCategories>;
      } else {
        throw error;
      }
    }
  }

  async getBrands(
    params: IQueryCatalogProducts,
  ): Promise<IBaseResponse<IResBrands>> {
    try {
      const uri = this.PREFIX_USER + `/products/brands`;
      const response = await this.httpService.get<IResBrands>(uri, params);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IResBrands>;
      } else {
        throw error;
      }
    }
  }

  async createCategory(
    body: IProductCategoryPayload,
  ): Promise<IBaseResponse<{ id: string }>> {
    return this.postCatalog<{ id: string }>('/products/categories', body);
  }

  async updateCategory(
    categoryId: string,
    body: Omit<IProductCategoryPayload, 'parentId'>,
  ): Promise<IBaseResponse<unknown>> {
    return this.patchCatalog<unknown>(`/products/categories/${categoryId}`, body);
  }

  async reorderCategories(categoryIds: string[]): Promise<IBaseResponse<unknown>> {
    return this.patchCatalog<unknown>('/products/categories/reorder', { categoryIds });
  }

  async createBrand(
    body: IProductBrandPayload,
  ): Promise<IBaseResponse<{ id: string }>> {
    return this.postCatalog<{ id: string }>('/products/brands', body);
  }

  async updateBrand(
    brandId: string,
    body: IProductBrandPayload,
  ): Promise<IBaseResponse<unknown>> {
    return this.patchCatalog<unknown>(`/products/brands/${brandId}`, body);
  }

  async getBrandsVehicles(
    params: IQueryCatalogVehicles,
  ): Promise<IBaseResponse<IResVehicles>> {
    try {
      const uri = this.PREFIX_USER + `/products/vehicles/brands`;
      const response = await this.httpService.get<IResVehicles>(uri, params);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IResVehicles>;
      } else {
        throw error;
      }
    }
  }

  async getModelsVehicles(
    params: IQueryCatalogVehicles,
  ): Promise<IBaseResponse<IResVehicles>> {
    try {
      const uri =
        this.PREFIX_USER + `/products/vehicles/${params.brandCode}/models`;
      const response = await this.httpService.get<IResVehicles>(uri);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IResVehicles>;
      } else {
        throw error;
      }
    }
  }

  async getVehicles(
    params: IQueryCatalogVehicles,
  ): Promise<IBaseResponse<IResVehicles>> {
    try {
      const uri = `${this.PREFIX_USER}/vehicles/details`;

      // The backend details endpoint returns one vehicle document directly,
      // unlike the brands/models endpoints which return wrapper objects.
      const response = await this.httpService.get<IVehicle>(uri, {
        brandCode: params.brandCode,
        modelCode: params.modelCode,
        generation: params.generation,
        isActive: true,
      });

      const result = response.resultData as unknown as IVehicle | IResVehicles;
      const vehicles = Array.isArray((result as IResVehicles)?.vehicles)
        ? (result as IResVehicles).vehicles ?? []
        : result
          ? [result as IVehicle]
          : [];

      return {
        ...response,
        resultData: { vehicles },
      };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IResVehicles>;
      }

      throw error;
    }
  }

  async getVehicleCatalog(): Promise<IBaseResponse<IVehicleCatalog>> {
    try {
      return await this.httpService.get<IVehicleCatalog>(
        `${this.PREFIX_USER}/vehicles/catalog`,
      );
    } catch (error) {
      return this.handleError<IVehicleCatalog>(error);
    }
  }

  async createVehicleCatalogBrand(
    body: ICreateVehicleCatalogBrandPayload,
  ): Promise<IBaseResponse<{ id: string }>> {
    return this.postCatalog<{ id: string }>('/vehicles/catalog/brands', body);
  }

  async createVehicleCatalogModel(
    body: ICreateVehicleCatalogModelPayload,
  ): Promise<IBaseResponse<{ modelId: string; vehicleId: string }>> {
    return this.postCatalog<{ modelId: string; vehicleId: string }>(
      '/vehicles/catalog/models',
      body,
    );
  }

  async updateVehicleCatalogBrand(
    brandCode: string,
    body: IUpdateVehicleCatalogBrandPayload,
  ): Promise<IBaseResponse<{ id: string }>> {
    return this.patchCatalog<{ id: string }>(
      `/vehicles/catalog/brands/${encodeURIComponent(brandCode)}`,
      body,
    );
  }

  async updateVehicleCatalogModel(
    modelId: string,
    body: IUpdateVehicleCatalogModelPayload,
  ): Promise<IBaseResponse<{ modelId: string; vehicleCount: number }>> {
    return this.patchCatalog<{ modelId: string; vehicleCount: number }>(
      `/vehicles/catalog/models/${encodeURIComponent(modelId)}`,
      body,
    );
  }

  private async postCatalog<T>(path: string, body: unknown): Promise<IBaseResponse<T>> {
    try {
      return await this.httpService.post<T>(`${this.PREFIX_USER}${path}`, body);
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  private async patchCatalog<T>(path: string, body: unknown): Promise<IBaseResponse<T>> {
    try {
      return await this.httpService.patch<T>(`${this.PREFIX_USER}${path}`, body);
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  private handleError<T>(error: unknown): IBaseResponse<T> {
    if (error instanceof HttpErrorResponse && error.error) {
      return error.error as IBaseResponse<T>;
    }

    throw error;
  }
}
