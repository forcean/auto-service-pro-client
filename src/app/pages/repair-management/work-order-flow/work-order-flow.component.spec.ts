import { RESPONSE } from '../../../shared/enum/response.enum';
import { ETaskStatus, ETaskType } from '../../../shared/interface/repair-flow.interface';
import { EWorkOrderStatus } from '../../../shared/enum/work-order.enum';
import { EQuotationStatus } from '../../../shared/interface/quotation.interface';
import { WorkOrderFlowComponent } from './work-order-flow.component';

describe('WorkOrderFlowComponent', () => {
  const createComponent = () => {
    const taskService = {
      reportAdditionalProblem: jasmine.createSpy().and.callFake(async (_taskNo: string, description: string) => ({
        resultCode: RESPONSE.SUCCESS,
        resultData: { additionalProblems: [{ _id: 'problem-id', description, status: 'PENDING' }] },
      })),
      rejectAdditionalProblem: jasmine.createSpy().and.resolveTo({ resultCode: RESPONSE.SUCCESS }),
    };
    const partIssueService = {
      create: jasmine.createSpy().and.resolveTo({
        resultCode: RESPONSE.SUCCESS,
        resultData: { issueNo: 'PI-1' },
      }),
      getQuotationPartAvailability: jasmine.createSpy().and.resolveTo({
        resultCode: RESPONSE.SUCCESS,
        resultData: { items: [] },
      }),
    };
    const quotationService = {
      createRevision: jasmine.createSpy().and.resolveTo({
        resultCode: RESPONSE.SUCCESS,
        resultData: { quotationNo: 'QT-REV-1' },
      }),
    };
    const router = { navigate: jasmine.createSpy().and.resolveTo(true) };
    const component = new WorkOrderFlowComponent(
      {} as any,
      taskService as any,
      partIssueService as any,
      {} as any,
      {} as any,
      {} as any,
      { success: jasmine.createSpy(), error: jasmine.createSpy() } as any,
      router as any,
      quotationService as any,
    );

    return { component, taskService, partIssueService, quotationService, router };
  };

  it('reports charged parts and pauses only their task without creating a quotation', async () => {
    const { component, taskService, quotationService, router } = createComponent();
    component.workOrder = {
      workOrderNo: 'WO-1',
      currentQuotationId: 'quotation-id',
    } as any;
    component.selectedPartTask = { taskNo: 'WO-1-T001', status: ETaskStatus.IN_PROGRESS } as any;
    component.selectedProduct = { id: 'product-id', sku: 'BRAKE-1', name: 'Brake pad' } as any;
    component.partForm = { requestedQty: 2, isAdditionalCharge: true, remark: 'Front axle' };

    await component.beginChargedAdditionalFlow();

    expect(taskService.reportAdditionalProblem).toHaveBeenCalledWith(
      'WO-1-T001',
      jasmine.stringContaining('BRAKE-1'),
    );
    expect(quotationService.createRevision).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shows required completed child count separately from weighted group progress', () => {
    const { component } = createComponent();
    const group = { taskNo: 'WO-1-T001', taskType: ETaskType.GROUP } as any;
    component.tasks = [
      group,
      { taskNo: 'WO-1-T002', parentTaskNo: group.taskNo, taskType: ETaskType.EXECUTION,
        status: ETaskStatus.FINISHED, isRequired: true },
      { taskNo: 'WO-1-T003', parentTaskNo: group.taskNo, taskType: ETaskType.EXECUTION,
        status: ETaskStatus.IN_PROGRESS, progress: 50, isRequired: true },
      { taskNo: 'WO-1-T004', parentTaskNo: group.taskNo, taskType: ETaskType.EXECUTION,
        status: ETaskStatus.WAITING, progress: 0, isRequired: false },
    ] as any;

    expect(component.groupProgressSummary(group)).toBe('1/2 งานย่อยจำเป็นเสร็จแล้ว · 75%');
  });

  it('treats a finished legacy task with no progress value as complete', () => {
    const { component } = createComponent();

    expect(component.taskProgress({ taskType: ETaskType.EXECUTION, status: ETaskStatus.FINISHED } as any)).toBe(100);
  });

  it('converts planning hours and minutes to the API minute fields', () => {
    const { component } = createComponent();

    component.setTaskDuration('estimateMinute', 2, 15);
    component.setTaskDuration('actualMinute', 1, 30);

    expect(component.taskForm.estimateMinute).toBe(135);
    expect(component.taskForm.actualMinute).toBe(90);
  });

  it('creates one parts issue containing all selected quotation parts', async () => {
    const { component, partIssueService } = createComponent();
    component.workOrder = {
      workOrderNo: 'WO-1',
      currentQuotationId: 'quotation-id',
      billingExempt: false,
    } as any;
    component.selectedPartTask = { taskNo: 'WO-1-T001', isRework: false } as any;
    component.selectedQuotationParts = [
      { productId: 'part-1', sku: 'OIL-1', productName: 'Engine oil', availableQty: 2, unitPrice: 350 },
      { productId: 'part-2', sku: 'FILTER-1', productName: 'Oil filter', availableQty: 1, unitPrice: 120 },
    ] as any;
    component.partQuantities = { 'part-1': 2, 'part-2': 1 };

    await component.createPartIssue();

    expect(partIssueService.create).toHaveBeenCalledWith(jasmine.objectContaining({
      items: [
        jasmine.objectContaining({ productId: 'part-1', requestedQty: 2 }),
        jasmine.objectContaining({ productId: 'part-2', requestedQty: 1 }),
      ],
    }));
  });

  it('creates one complimentary parts issue containing multiple selected products', async () => {
    const { component, partIssueService } = createComponent();
    component.workOrder = {
      workOrderNo: 'WO-1',
      billingExempt: true,
    } as any;
    component.selectedPartTask = { taskNo: 'WO-1-T001', isRework: false } as any;
    component.selectedProducts = [
      { id: 'product-1', sku: 'OIL-1', name: 'Engine oil' },
      { id: 'product-2', sku: 'FILTER-1', name: 'Oil filter' },
    ] as any;
    component.productQuantities = { 'product-1': 2, 'product-2': 1 };

    await component.createComplimentaryAdditionalIssue();

    expect(partIssueService.create).toHaveBeenCalledWith(jasmine.objectContaining({
      items: [
        jasmine.objectContaining({ productId: 'product-1', requestedQty: 2 }),
        jasmine.objectContaining({ productId: 'product-2', requestedQty: 1 }),
      ],
    }));
  });

  it('subtracts refunded and carried credit from available work-order prepayment', () => {
    const { component } = createComponent();
    component.prepayments = [{ amount: 10000, allocatedAmount: 8592.1,
      refundedAmount: 500, creditedAmount: 907.9 }] as any;

    expect(component.availablePrepayment).toBe(0);
  });

  it('sends a rejection reason for an additional problem', async () => {
    const { component, taskService } = createComponent();
    component.additionalProblemRejectionReasons['problem-id'] = 'Customer declined';
    component.canManageTeamAssignment = true;
    component.workOrder = { status: EWorkOrderStatus.WAITING_ADDITIONAL_APPROVAL } as any;
    component.tasks = [{
      additionalProblems: [{ _id: 'problem-id', description: 'Additional repair', status: 'PENDING' }],
    }] as any;
    spyOn(component, 'loadTasks').and.resolveTo();

    await component.rejectAdditionalProblem({ taskNo: 'WO-1-T001' } as any, 'problem-id');

    expect(taskService.rejectAdditionalProblem).toHaveBeenCalledWith(
      'WO-1-T001', 'problem-id', 'Customer declined',
    );
  });

  it('opens the full quotation editor linked to the reported problem', async () => {
    const { component, router } = createComponent();
    component.canManageTeamAssignment = true;
    component.workOrder = {
      status: EWorkOrderStatus.HOLD,
      currentQuotationId: 'original-quotation-id',
    } as any;
    component.tasks = [{
      additionalProblems: [{ _id: 'problem-id', description: 'Additional labor', status: 'PENDING' }],
    }] as any;
    component.currentQuotation = {
      isLatest: true,
      status: EQuotationStatus.APPROVED,
    } as any;

    await component.openAdditionalQuotation(
      { taskNo: 'WO-1-T001' } as any,
      { _id: 'problem-id', description: 'Additional labor', status: 'PENDING' },
    );

    expect(router.navigate).toHaveBeenCalledWith(['/portal/repair/quotation/create'], {
      queryParams: {
        quotationNo: 'original-quotation-id',
        additionalProblemId: 'problem-id',
        additionalProblemDescription: 'Additional labor',
        additionalTaskNo: 'WO-1-T001',
      },
    });
  });

  it('blocks only the task that has a pending additional problem while repair stays active', () => {
    const { component } = createComponent();
    const pausedTask = {
      taskNo: 'WO-1-T001',
      status: ETaskStatus.PAUSED,
      additionalProblems: [{ _id: 'problem-id', description: 'Additional repair', status: 'PENDING' }],
    } as any;
    const activeTask = {
      taskNo: 'WO-1-T002',
      status: ETaskStatus.IN_PROGRESS,
      additionalProblems: [],
    } as any;
    const qcTask = {
      taskNo: 'WO-1-T003',
      taskType: ETaskType.EXECUTION,
      isRequired: true,
      status: ETaskStatus.QUALITY_CHECK,
      additionalProblems: [],
    } as any;
    component.workOrder = { status: EWorkOrderStatus.IN_PROGRESS } as any;
    component.tasks = [pausedTask, activeTask, qcTask];

    expect(component.isTaskMutationBlocked(pausedTask)).toBe(true);
    expect(component.isTaskMutationBlocked(activeTask)).toBe(false);
    expect(component.canReviewAdditionalProblems).toBe(true);
    expect(component.canReviewTaskQc(qcTask)).toBe(true);
    expect(component.canFinalizeQualityCheck).toBe(false);
  });
});
