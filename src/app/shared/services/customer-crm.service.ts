import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import { ICustomerCrmDetail, ICustomerCrmListResult } from '../interface/customer-crm.interface';

@Injectable({ providedIn: 'root' })
export class CustomerCrmService {
  private readonly apiPath = `${ApiPrefix.ServiceManagement}/crm/customers`;

  constructor(private readonly httpService: HttpService) {}

  async getCustomers(query: { page: number; limit: number; search?: string }): Promise<IBaseResponse<ICustomerCrmListResult>> {
    try {
      return await this.httpService.get<ICustomerCrmListResult>(this.apiPath, query);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) return error.error as IBaseResponse<ICustomerCrmListResult>;
      throw error;
    }
  }

  async findCustomerCandidates(query: { page: number; limit: number; search?: string }): Promise<IBaseResponse<ICustomerCrmListResult>> {
    try {
      return await this.httpService.get<ICustomerCrmListResult>(
        `${ApiPrefix.ServiceManagement}/customers`,
        query,
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) return error.error as IBaseResponse<ICustomerCrmListResult>;
      throw error;
    }
  }

  async getCustomer(customerId: string): Promise<IBaseResponse<ICustomerCrmDetail>> {
    try {
      return await this.httpService.get<ICustomerCrmDetail>(`${this.apiPath}/${encodeURIComponent(customerId)}`);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) return error.error as IBaseResponse<ICustomerCrmDetail>;
      throw error;
    }
  }

  async updateCustomer(customerId: string, body: Partial<ICustomerCrmDetail['customer']>): Promise<IBaseResponse<ICustomerCrmDetail['customer']>> {
    try {
      return await this.httpService.patch<ICustomerCrmDetail['customer']>(
        `${ApiPrefix.ServiceManagement}/customers/${encodeURIComponent(customerId)}`,
        body,
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) return error.error as IBaseResponse<ICustomerCrmDetail['customer']>;
      throw error;
    }
  }
}
