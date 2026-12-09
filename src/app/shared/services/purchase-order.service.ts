import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { HttpService } from '../../core/services/http-service/http.service';
import { IBaseResponse } from '../interface/base-http.interface';
import { ApiPrefix } from '../enum/api-prefix.enum';
import {
  IAllocatablePartIssue, ICreatePurchaseOrder, IIncomingPurchaseOrderByProduct,
  IPurchaseOrder, IPurchaseOrderLeadTimeReport, IPurchaseOrderList,
  IPurchaseOrderReceiptAllocation, ISupplier,
} from '../interface/purchase-order.interface';

@Injectable({ providedIn: 'root' })
export class PurchaseOrderService {
  private readonly path = ApiPrefix.ServiceManagement + '/purchase-orders';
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

  list(params: { page?: number; limit?: number; search?: string; status?: string; supplierId?: string } = {}) {
    return this.request<IPurchaseOrderList>(() => this.http.get<IPurchaseOrderList>(this.path, params));
  }

  leadTime() {
    return this.request<IPurchaseOrderLeadTimeReport>(() => this.http.get<IPurchaseOrderLeadTimeReport>(`${this.path}/lead-time`));
  }

  incomingByProduct() {
    return this.request<IIncomingPurchaseOrderByProduct[]>(
      () => this.http.get<IIncomingPurchaseOrderByProduct[]>(`${this.path}/incoming-by-product`),
    );
  }

  allocatableIssues(productId: string) {
    return this.request<IAllocatablePartIssue[]>(
      () => this.http.get<IAllocatablePartIssue[]>(`${this.path}/allocatable-issues`, { productId }),
    );
  }

  listSuppliers() {
    return this.request<ISupplier[]>(() => this.http.get<ISupplier[]>(this.path + '/suppliers'));
  }

  createSupplier(body: {
    name: string;
    taxId?: string;
    contactName?: string;
    phone?: string;
    email?: string;
    address?: string;
  }) {
    return this.request<ISupplier>(() => this.http.post<ISupplier>(this.path + '/suppliers', body));
  }

  create(body: ICreatePurchaseOrder) {
    return this.request<IPurchaseOrder>(() => this.http.post<IPurchaseOrder>(this.path, body));
  }

  approve(poNo: string) {
    return this.request<IPurchaseOrder>(() => this.http.post<IPurchaseOrder>(`${this.path}/${poNo}/approve`, {}));
  }

  reject(poNo: string, reason: string) {
    return this.request<IPurchaseOrder>(() => this.http.post<IPurchaseOrder>(`${this.path}/${poNo}/reject`, { reason }));
  }

  receive(
    poNo: string,
    productId: string,
    quantity: number,
    allocations: IPurchaseOrderReceiptAllocation[] = [],
    idempotencyKey?: string,
  ) {
    return this.request<IPurchaseOrder>(() => this.http.post<IPurchaseOrder>(
      `${this.path}/${poNo}/receive`, { productId, quantity, allocations, idempotencyKey },
    ));
  }

  pay(poNo: string, amount: number, method: 'CASH' | 'TRANSFER' | 'CARD' | 'QR' | 'OTHER', idempotencyKey?: string) {
    return this.request<IPurchaseOrder>(() => this.http.post<IPurchaseOrder>(
      `${this.path}/${poNo}/payments`, { amount, method, idempotencyKey },
    ));
  }
}
