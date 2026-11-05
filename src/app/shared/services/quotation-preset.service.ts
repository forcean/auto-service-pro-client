import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  IQuotationPreset,
  IQuotationPresetPayload,
} from '../interface/quotation-preset.interface';

@Injectable({
  providedIn: 'root',
})
export class QuotationPresetService {
  private readonly apiPath = `${ApiPrefix.ServiceManagement}/quotation-presets`;

  constructor(private readonly httpService: HttpService) {}

  async getPresets(activeOnly = false): Promise<IBaseResponse<IQuotationPreset[]>> {
    return this.request(() =>
      this.httpService.get<IQuotationPreset[]>(this.apiPath, {
        ...(activeOnly ? { isActive: true } : {}),
      }),
    );
  }

  async createPreset(
    payload: IQuotationPresetPayload,
  ): Promise<IBaseResponse<IQuotationPreset>> {
    return this.request(() =>
      this.httpService.post<IQuotationPreset>(this.apiPath, payload),
    );
  }

  async updatePreset(
    presetId: string,
    payload: Partial<IQuotationPresetPayload>,
  ): Promise<IBaseResponse<IQuotationPreset>> {
    return this.request(() =>
      this.httpService.patch<IQuotationPreset>(
        `${this.apiPath}/${presetId}`,
        payload,
      ),
    );
  }

  private async request<T>(
    action: () => Promise<IBaseResponse<T>>,
  ): Promise<IBaseResponse<T>> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<T>;
      }
      throw error;
    }
  }
}
