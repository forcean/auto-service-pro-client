import { HttpErrorResponse } from '@angular/common/http';
import { HttpService } from './../../core/services/http-service/http.service';
import { Injectable } from '@angular/core';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IResponseMenu } from '../interface/sidebar.interface';
import { IBaseResponse } from '../interface/base-http.interface';
import { IUserPermission, IUserProfile } from '../interface/user.interface';


@Injectable({
  providedIn: 'root',
})
export class UserService {
  private PREFIX_USER = ApiPrefix.ServiceManagement;

  constructor(
    private httpService: HttpService,
  ) { }

  async getMenu() {
    try {
      const uri = this.PREFIX_USER + '/menu';
      const response = await this.httpService.get<IResponseMenu>(uri);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        return error.error as IBaseResponse<IResponseMenu>;
      } else {
        throw error;
      }
    }
  }

  async getUserPermission() {
    try {
      const uri = this.PREFIX_USER + `/users/permissions`;
      const response = await this.httpService.get<IUserPermission>(uri);
      return response;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IUserPermission>;
      } else {
        throw error;
      }
    }
  }

  async getMyProfile(): Promise<IBaseResponse<IUserProfile>> {
    try {
      const uri = this.PREFIX_USER + '/users/profile';
      return await this.httpService.get<IUserProfile>(uri);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<IUserProfile>;
      }
      throw error;
    }
  }

  /**
   * Synchronise the logged-in user's permissions with the policy assigned to
   * their current role. The API identifies the user from the access token, so
   * no user id or permission payload should be sent from the client.
   */
  async updateMyPermissions(): Promise<IBaseResponse<unknown>> {
    try {
      const uri = this.PREFIX_USER + '/users/update/userPermissions';
      return await this.httpService.patch<unknown>(uri, {});
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.error) {
        return error.error as IBaseResponse<unknown>;
      }
      throw error;
    }
  }
}
