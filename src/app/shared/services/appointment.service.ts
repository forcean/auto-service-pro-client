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

  async createAppointment(
    body: ICreateAppointmentRequest,
  ): Promise<IBaseResponse<IAppointment>> {
    try {
      return await this.httpService.post<IAppointment>(this.apiPath, body);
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
        body,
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
}
