import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { HttpService } from '../../core/services/http-service/http.service';
import { ApiPrefix } from '../enum/api-prefix.enum';
import { IBaseResponse } from '../interface/base-http.interface';
import {
  ICreateTaskRequest,
  IApproveAdditionalProblemRequest,
  ITaskListResult,
  IMyAssignmentListResult,
  IMyAssignmentQuery,
  IWorkOrderTask,
  IPendingAdditionalProblemList,
  ETaskQcResult,
  ETaskStatus,
  ETaskBlockedReason,
  IUpdateTaskRequest,
} from '../interface/repair-flow.interface';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly apiPath = `${ApiPrefix.ServiceManagement}/task`;

  constructor(private readonly httpService: HttpService) {}

  getTasks(workOrderNo: string): Promise<IBaseResponse<ITaskListResult>> {
    return this.request(() =>
      this.httpService.get<ITaskListResult>(this.apiPath, {
        page: 1,
        limit: 100,
        workOrderNo,
      }),
    );
  }

  getPendingAdditionalProblems(params: { page?: number; limit?: number }): Promise<IBaseResponse<IPendingAdditionalProblemList>> {
    return this.request(() =>
      this.httpService.get<IPendingAdditionalProblemList>(`${this.apiPath}/additional-problems/pending`, params),
    );
  }

  getMyAssignments(params: IMyAssignmentQuery): Promise<IBaseResponse<IMyAssignmentListResult>> {
    return this.request(() => this.httpService.get<IMyAssignmentListResult>(`${this.apiPath}/my-assignments`, params));
  }

  createTask(body: ICreateTaskRequest): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() => this.httpService.post<IWorkOrderTask>(this.apiPath, body));
  }

  updateTask(taskNo: string, body: IUpdateTaskRequest): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() => this.httpService.patch<IWorkOrderTask>(`${this.apiPath}/${taskNo}`, body));
  }

  updateStatus(
    taskNo: string,
    status: ETaskStatus,
    options?: {
      blockedReason?: ETaskBlockedReason;
      remark?: string;
      qcResult?: ETaskQcResult;
      qcReason?: string;
    },
  ): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() =>
      this.httpService.patch<IWorkOrderTask>(`${this.apiPath}/${taskNo}/status`, { status, ...options }),
    );
  }

  reportAdditionalProblem(taskNo: string, description: string): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() =>
      this.httpService.post<IWorkOrderTask>(`${this.apiPath}/${taskNo}/additional-problem`, { description }),
    );
  }

  approveAdditionalProblem(
    taskNo: string,
    problemId: string,
    body: IApproveAdditionalProblemRequest,
  ): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() =>
      this.httpService.post<IWorkOrderTask>(
        `${this.apiPath}/${taskNo}/additional-problem/${problemId}/approve`,
        body,
      ),
    );
  }

  rejectAdditionalProblem(
    taskNo: string,
    problemId: string,
    reason: string,
  ): Promise<IBaseResponse<IWorkOrderTask>> {
    return this.request(() =>
      this.httpService.post<IWorkOrderTask>(
        `${this.apiPath}/${taskNo}/additional-problem/${problemId}/reject`,
        { reason },
      ),
    );
  }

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
}
