import { Router } from '@angular/router';
import { EMPTY } from 'rxjs';

import { RESPONSE } from '../../shared/enum/response.enum';
import { IPendingAdditionalProblemItem } from '../../shared/interface/repair-flow.interface';
import { OperationsService } from '../../shared/services/operations.service';
import { PermissionService } from '../../shared/services/permission.service';
import { TaskService } from '../../shared/services/task.service';
import { ToastService } from '../../shared/services/toast.service';
import { ManagementControlCenterComponent } from './management-control-center.component';

describe('ManagementControlCenterComponent', () => {
  let component: ManagementControlCenterComponent;
  let taskService: jasmine.SpyObj<TaskService>;
  let router: jasmine.SpyObj<Router>;
  let permissionService: PermissionService;

  const problem: IPendingAdditionalProblemItem = {
    problemId: 'problem-1',
    workOrderNo: 'WO-001',
    taskNo: 'WO-001-T001',
    title: 'เปลี่ยนอะไหล่เพิ่มเติม',
    taskStatus: 'PAUSED' as IPendingAdditionalProblemItem['taskStatus'],
    description: 'พบชิ้นส่วนเสียหาย',
  };

  beforeEach(() => {
    taskService = jasmine.createSpyObj<TaskService>('TaskService', ['getPendingAdditionalProblems']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    permissionService = new PermissionService({} as any, { events: EMPTY } as any);
    permissionService.setPermissions(['manage:additional-problems']);
    component = new ManagementControlCenterComponent(
      {} as OperationsService,
      taskService,
      {} as ToastService,
      router,
      // Real PermissionService so the key-to-flag mapping is exercised too.
      permissionService,
    );
  });

  it('loads pending additional problems for the dashboard queue', async () => {
    taskService.getPendingAdditionalProblems.and.resolveTo({
      resultCode: RESPONSE.SUCCESS,
      developerMessage: '',
      resultData: { page: 1, limit: 5, total: 1, totalPages: 1, data: [problem] },
    });

    await component.loadPendingAdditionalProblems();

    expect(taskService.getPendingAdditionalProblems).toHaveBeenCalledWith({ page: 1, limit: 5 });
    expect(component.pendingAdditionalProblems).toEqual([problem]);
    expect(component.additionalProblemTotal).toBe(1);
    expect(component.isLoadingAdditionalProblems).toBeFalse();
  });

  it('opens the work order for the selected problem', async () => {
    router.navigate.and.resolveTo(true);

    await component.openAdditionalProblem(problem);

    expect(router.navigate).toHaveBeenCalledWith(['/portal/repair/team-assignment', 'WO-001']);
  });

  it('does not request the queue without manage:additional-problems', async () => {
    permissionService.setPermissions(['view:home']);

    await component.loadPendingAdditionalProblems();

    expect(component.canManageAdditionalProblemQueue).toBeFalse();
    expect(taskService.getPendingAdditionalProblems).not.toHaveBeenCalled();
  });
});
