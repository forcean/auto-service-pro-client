import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  IAppointment,
  IAppointmentQuery,
  ICreateAppointmentRequest,
  IUpdateAppointmentRequest,
} from '../interface/appointment.interface';
import { ICreateWorkOrderRequest, IWorkOrder } from '../interface/work-order.interface';
import { normalizeLicensePlatePayload } from '../utils/license-plate.util';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private readonly apiPath = `${ApiPrefix.ServiceManagement}/appointments`;

  constructor(private readonly httpService: HttpService) {}

  async getAppointments(
    query: IAppointmentQuery,
  ): Promise<IBaseResponse<IAppointment[]>> {
    try {
      return await this.httpService.get<IAppointment[]>(this.apiPath, query);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment[]>;
      }
      throw error;
    }
  }

  async getAppointmentById(
    appointmentId: string,
  ): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.get<IAppointment>(
        `${this.apiPath}/${appointmentId}`,
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment>;
      }
      throw error;
    }
  }

  async createAppointment(
    body: ICreateAppointmentRequest,
  ): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.post<IAppointment>(
        this.apiPath,
        normalizeLicensePlatePayload(body),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment>;
      }
      throw error;
    }
  }

  async updateAppointment(
    appointmentId: string,
    body: IUpdateAppointmentRequest,
  ): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.patch<IAppointment>(
        `${this.apiPath}/${appointmentId}`,
        normalizeLicensePlatePayload(body),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment>;
      }
      throw error;
    }
  }

  async checkInAppointment(
    appointmentId: string,
  ): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.post<IAppointment>(
        `${this.apiPath}/${appointmentId}/check-in`,
        {},
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment>;
      }
      throw error;
    }
  }

  async createWorkOrder(
    appointmentId: string,
    body: ICreateWorkOrderRequest,
  ): Promise<IBaseResponse<{ appointment: IAppointment; workOrder: IWorkOrder }>> {
    try {
      return await this.httpService.post<{ appointment: IAppointment; workOrder: IWorkOrder }>(
        `${this.apiPath}/${appointmentId}/work-order`,
        body,
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<{ appointment: IAppointment; workOrder: IWorkOrder }>;
      }
      throw error;
    }
  }

  async completePickup(appointmentId: string): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.post<IAppointment>(
        `${this.apiPath}/${appointmentId}/complete-pickup`,
        {},
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IAppointment>;
      }
      throw error;
    }
  }
}
