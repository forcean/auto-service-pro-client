import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  IDailyClosing,
  IDailyManagementReport,
  IHomeDashboard,
  IManagementControlCenter,
  IManagementTrend,
  IWarrantyClaim,
  type IWarrantyPeriodDays,
} from '../interface/operations.interface';

@Injectable({ providedIn: 'root' })
export class OperationsService {
  private readonly apiPath = `${ApiPrefix.ServiceManagement}/operations`;
  private readonly warrantyPath = `${ApiPrefix.ServiceManagement}/warranty-claims`;

  constructor(private readonly httpService: HttpService) {}

  async getDailyReport(date: string): Promise<IBaseResponse<IDailyManagementReport>> {
    return this.handle(() => this.httpService.get<IDailyManagementReport>(`${this.apiPath}/reports/daily`, { date }));
  }

  async getHomeDashboard(): Promise<IBaseResponse<IHomeDashboard>> {
    return this.handle(() => this.httpService.get<IHomeDashboard>(`${this.apiPath}/home`));
  }

  async getManagementOverview(date: string): Promise<IBaseResponse<IManagementControlCenter>> {
    return this.handle(() => this.httpService.get<IManagementControlCenter>(`${this.apiPath}/control-center`, { date }));
  }

  async getManagementTrend(date: string, days: 7 | 30 | 90): Promise<IBaseResponse<IManagementTrend>> {
    return this.handle(() => this.httpService.get<IManagementTrend>(`${this.apiPath}/trend`, { date, days }));
  }

  async closeDaily(body: { date: string; openingCash: number; declaredCash: number; note?: string }): Promise<IBaseResponse<{ closing: IDailyClosing; unclassifiedRefunds: number }>> {
    return this.handle(() => this.httpService.post<{ closing: IDailyClosing; unclassifiedRefunds: number }>(`${this.apiPath}/daily-close`, body));
  }

  async getWarrantyClaims(status?: string): Promise<IBaseResponse<IWarrantyClaim[]>> {
    return this.handle(() => this.httpService.get<IWarrantyClaim[]>(this.warrantyPath, { status }));
  }

  async createWarrantyClaim(body: { workOrderNo: string; description: string; warrantyDays?: IWarrantyPeriodDays }): Promise<IBaseResponse<IWarrantyClaim>> {
    return this.handle(() => this.httpService.post<IWarrantyClaim>(this.warrantyPath, body));
  }

  async approveWarrantyClaim(id: string, mileage: number): Promise<IBaseResponse<IWarrantyClaim>> {
    return this.handle(() => this.httpService.post<IWarrantyClaim>(`${this.warrantyPath}/${id}/approve`, { mileage }));
  }

  async rejectWarrantyClaim(id: string, reason: string): Promise<IBaseResponse<IWarrantyClaim>> {
    return this.handle(() => this.httpService.post<IWarrantyClaim>(`${this.warrantyPath}/${id}/reject`, { reason }));
  }

  async closeWarrantyClaim(id: string): Promise<IBaseResponse<IWarrantyClaim>> {
    return this.handle(() => this.httpService.post<IWarrantyClaim>(`${this.warrantyPath}/${id}/close`, {}));
  }

  private async handle<T>(call: () => Promise<IBaseResponse<T>>): Promise<IBaseResponse<T>> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) return error.error as IBaseResponse<T>;
      throw error;
    }
  }
}
