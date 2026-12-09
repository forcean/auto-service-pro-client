import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import { IStockCount, IStockCountList } from '../interface/stock-count.interface';

@Injectable({ providedIn: 'root' })
export class StockCountService {
  private readonly path = ApiPrefix.ServiceManagement + '/stock-management/stock-counts';

  constructor(private readonly http: HttpService) {}

  private async request<T>(action: () => Promise<IBaseResponse<T>>): Promise<IBaseResponse<T>> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<T>;
      }
      throw error;
    }
  }

  current() {
    return this.request<IStockCount | null>(() => this.http.get<IStockCount | null>(`${this.path}/current`));
  }

  list(params: { page?: number; limit?: number } = {}) {
    return this.request<IStockCountList>(() => this.http.get<IStockCountList>(this.path, params));
  }

  get(countNo: string) {
    return this.request<IStockCount>(() => this.http.get<IStockCount>(`${this.path}/${encodeURIComponent(countNo)}`));
  }

  start() {
    return this.request<IStockCount>(() => this.http.post<IStockCount>(this.path, { allProducts: true }));
  }

  saveLine(countNo: string, productId: string, actualQuantity: number | null, remark?: string) {
    return this.request<IStockCount['items'][number]>(() => this.http.patch<IStockCount['items'][number]>(
      `${this.path}/${encodeURIComponent(countNo)}/lines/${productId}`,
      { actualQuantity, remark },
    ));
  }

  complete(countNo: string) {
    return this.request<IStockCount>(() => this.http.post<IStockCount>(
      `${this.path}/${encodeURIComponent(countNo)}/complete`, {},
    ));
  }

  cancel(countNo: string) {
    return this.request<IStockCount>(() => this.http.post<IStockCount>(
      `${this.path}/${encodeURIComponent(countNo)}/cancel`, {},
    ));
  }
}
