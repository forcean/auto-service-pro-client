import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import { IAuditLogList, IPlatformOverview, IPlatformStatus } from '../interface/platform-admin.interface';

@Injectable({ providedIn: 'root' })
export class PlatformAdminService {
  private readonly path = ApiPrefix.ServiceManagement + '/platform';

  constructor(private readonly http: HttpService) {}

  async status(): Promise<IBaseResponse<IPlatformStatus>> {
    try {
      return await this.http.get<IPlatformStatus>(`${this.path}/status`);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IPlatformStatus>;
      }
      throw error;
    }
  }

  async overview(): Promise<IBaseResponse<IPlatformOverview>> {
    try {
      return await this.http.get<IPlatformOverview>(`${this.path}/overview`);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IPlatformOverview>;
      }
      throw error;
    }
  }

  async auditLogs(params: {
    page?: number;
    limit?: number;
    actorPublicId?: string;
    action?: string;
    requestId?: string;
    outcome?: 'SUCCESS' | 'FAILURE';
    startDate?: string;
    endDate?: string;
  } = {}): Promise<IBaseResponse<IAuditLogList>> {
    try {
      return await this.http.get<IAuditLogList>(`${this.path}/audit-logs`, params);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAuditLogList>;
      }
      throw error;
    }
  }
}
