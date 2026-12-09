import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  IWorkOrder,
  IWorkOrderQuery,
  IWorkOrderResult,
  ICreateWorkOrderRequest,
  IUpdateWorkOrderRequest,
} from '../interface/work-order.interface';
import { EWorkOrderStatus } from '../enum/work-order.enum';
import { EFuelLevel } from '../enum/fuel-level.enum';

@Injectable({
  providedIn: 'root',
})
export class WorkOrderService {
  private readonly PREFIX = ApiPrefix.ServiceManagement;
  private readonly apiPath = this.PREFIX + '/work-order';

  constructor(private httpService: HttpService) {}

  async getListWorkOrder(
    params: IWorkOrderQuery,
  ): Promise<IBaseResponse<IWorkOrderResult>> {
    try {
      const response = await this.httpService.get<IWorkOrderResult>(
        this.apiPath,
        params,
      );

      return {
        ...response,
        resultData: {
          ...response.resultData,
          data: response.resultData.data.map((item) => this.mapWorkOrder(item)),
        },
      };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrderResult>;
      }

      throw error;
    }
  }

  async createWorkOrder(
    body: ICreateWorkOrderRequest,
  ): Promise<IBaseResponse<IWorkOrder>> {
    try {
      const response = await this.httpService.post<IWorkOrder>(
        this.apiPath,
        body,
      );

      return { ...response, resultData: this.mapWorkOrder(response.resultData) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrder>;
      }

      throw error;
    }
  }

  async updateWorkOrder(
    body: IUpdateWorkOrderRequest,
    workOrderNo: string,
  ): Promise<IBaseResponse<IWorkOrder>> {
    try {
      const uri = this.apiPath + `/${workOrderNo}`;
      const response = await this.httpService.patch<IWorkOrder>(
        uri,
        body,
      );

      return { ...response, resultData: this.mapWorkOrder(response.resultData) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrder>;
      }

      throw error;
    }
  }

  async updateWorkOrderStatus(
    workOrderNo: string,
    status: EWorkOrderStatus,
  ): Promise<IBaseResponse<IWorkOrder>> {
    try {
      const uri = `${this.apiPath}/${workOrderNo}/status`;

      const response = await this.httpService.patch<IWorkOrder>(uri, {
        status,
      });

      return { ...response, resultData: this.mapWorkOrder(response.resultData) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrder>;
      }

      throw error;
    }
  }

  async recordCustomerPhoneContact(
    workOrderNo: string,
    note?: string,
  ): Promise<IBaseResponse<IWorkOrder>> {
    try {
      const response = await this.httpService.post<IWorkOrder>(
        `${this.apiPath}/${workOrderNo}/customer-contact`,
        note?.trim() ? { note: note.trim() } : {},
      );
      return { ...response, resultData: this.mapWorkOrder(response.resultData) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrder>;
      }
      throw error;
    }
  }

  async getWorkOrderDetail(
    workOrderNo: string,
  ): Promise<IBaseResponse<IWorkOrder>> {
    try {
      const uri = this.apiPath + `/${workOrderNo}`;
      const response = await this.httpService.get<IWorkOrder>(uri);
      return { ...response, resultData: this.mapWorkOrder(response.resultData) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IWorkOrder>;
      } else {
        throw error;
      }
    }
  }

  async deleteWorkOrder(id: string) {
    try {
      const uri = this.apiPath + `/${id}/delete`;
      // const uri = this.PREFIX_USER + `/corps/users/${userId}/delete`;
      const response = await this.httpService.post<unknown>(uri, {});
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<unknown>;
      } else {
        throw error;
      }
    }
  }

  private mapWorkOrder(raw: any): IWorkOrder {
    const workOrderType = raw.workOrderType === 'WARRANTY' ? 'WARRANTY' : 'STANDARD';
    const isWarrantyWorkOrder = workOrderType === 'WARRANTY' || Boolean(raw.warrantyClaimId);
    const rawVehicle = raw.vehicle ?? raw.vehicleId;
    const vehicle = rawVehicle && typeof rawVehicle === 'object'
        ? {
          _id: this.toId(rawVehicle._id),
          firstname: rawVehicle.firstname,
          lastname: rawVehicle.lastname,
          phoneNumber: rawVehicle.phoneNumber,
          billingName: rawVehicle.billingName,
          licensePlate: rawVehicle.licensePlate,
          province: rawVehicle.province,
          vin: rawVehicle.vin,
          vehicle: rawVehicle.vehicle,
        }
      : undefined;

    // The Work Order API does not populate a separate `customer` relation.
    // Customer identity is stored on the populated customer-vehicle document.
    const customerSource =
      raw.customer && typeof raw.customer === 'object'
        ? raw.customer
        : rawVehicle && typeof rawVehicle === 'object'
          ? rawVehicle
          : undefined;
    const customer = customerSource
      ? {
          _id: this.toId(customerSource._id),
          name:
            customerSource.name ||
            customerSource.billingName ||
            [customerSource.firstname, customerSource.lastname]
              .filter(Boolean)
              .join(' '),
          phone: customerSource.phone ?? customerSource.phoneNumber ?? '',
          isVip: customerSource.isVip,
        }
      : undefined;

    const rawAdvisor = raw.advisor ?? raw.advisorId;
    const advisor = rawAdvisor && typeof rawAdvisor === 'object'
      ? {
          _id: this.toId(rawAdvisor._id ?? rawAdvisor.id),
          name: rawAdvisor.name ?? rawAdvisor.displayName,
          publicId: rawAdvisor.publicId ?? rawAdvisor.publicID,
          firstname: rawAdvisor.firstname ?? rawAdvisor.firstName,
          lastname: rawAdvisor.lastname ?? rawAdvisor.lastName,
          role: rawAdvisor.role,
        }
      : undefined;

    return {
      _id: this.toId(raw._id ?? raw.id) ?? '',
      workOrderNo: raw.workOrderNo ?? '',
      status: raw.status as EWorkOrderStatus,
      workOrderType,
      billingExempt: raw.billingExempt === true || isWarrantyWorkOrder,
      pickupAppointmentId: this.toId(raw.pickupAppointmentId),
      progress: Number(raw.progress ?? 0),
      taskSummary: raw.taskSummary,
      checkInDate: raw.checkInDate,
      expectedFinishDate: raw.expectedFinishDate,
      mileage: Number(raw.mileage ?? 0),
      fuelLevel: this.toFuelLevel(raw.fuelLevel),
      vehicle,
      vehicleId: this.toId(raw.vehicleId) || vehicle?._id || '',
      advisorId: this.toId(raw.advisorId ?? raw.advisor),
      advisor,
      currentQuotationId: this.toId(raw.currentQuotationId),
      invoiceId: this.toId(raw.invoiceId),
      customer,
      complaints: Array.isArray(raw.complaints) ? raw.complaints : [],
      inspectionRequired: Boolean(raw.inspectionRequired),
      inspections: Array.isArray(raw.inspections) ? raw.inspections : [],
      diagnosis: raw.diagnosis,
      diagnosisUpdatedAt: raw.diagnosisUpdatedAt,
      diagnosisUpdatedBy: raw.diagnosisUpdatedBy,
      inspectionDataUpdatedAt: raw.inspectionDataUpdatedAt,
      inspectionDataUpdatedBy: raw.inspectionDataUpdatedBy,
      images: Array.isArray(raw.images) ? raw.images : [],
      createdAt: raw.createdAt,
      customerRemark: raw.customerRemark,
      internalRemark: raw.internalRemark,
      customerContactLogs: Array.isArray(raw.customerContactLogs)
        ? raw.customerContactLogs
        : [],
    };
  }

  private toId(value: unknown): string | undefined {
    if (!value) return undefined;
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value !== null) {
      const objectValue = value as { _id?: unknown; id?: unknown };
      if (objectValue._id) return String(objectValue._id);
      if (objectValue.id) return String(objectValue.id);
    }
    return String(value);
  }

  private toFuelLevel(value: unknown): EFuelLevel | undefined {
    return Object.values(EFuelLevel).includes(value as EFuelLevel)
      ? value as EFuelLevel
      : undefined;
  }
}
