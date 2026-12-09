export enum ETaskStatus {
  WAITING = 'WAITING',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  QUALITY_CHECK = 'QUALITY_CHECK',
  PAUSED = 'PAUSED',
  FINISHED = 'FINISHED',
  CANCELLED = 'CANCELLED',
}

export enum ETaskPriority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

/** A GROUP is a planning container; EXECUTION/REWORK are work performed by a mechanic. */
export enum ETaskType {
  GROUP = 'GROUP',
  EXECUTION = 'EXECUTION',
  REWORK = 'REWORK',
}

export enum ETaskBlockedReason {
  WAITING_PARTS = 'WAITING_PARTS',
  WAITING_APPROVAL = 'WAITING_APPROVAL',
  WAITING_CUSTOMER = 'WAITING_CUSTOMER',
  OTHER = 'OTHER',
}

export enum ETaskQcResult {
  PASS = 'PASS',
  FAIL = 'FAIL',
}

export interface ITaskQcReview {
  result: ETaskQcResult;
  reason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  source?: 'LEGACY_REMARK';
}

export interface ITaskAssignmentHistoryEntry {
  previousMechanics: IAssignedMechanic[];
  nextMechanics: IAssignedMechanic[];
  changedBy: string;
  changedAt: string;
  handoffNote?: string;
}

export interface IAssignedMechanic {
  mechanicId: string;
  mechanicName?: string;
}

export interface IAdditionalProblem {
  _id: string;
  description: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  reportedAgainstQuotationId?: string;
  rejectedReason?: string;
}

export interface IPendingAdditionalProblemItem {
  problemId: string;
  workOrderNo: string;
  taskNo: string;
  title: string;
  taskStatus: ETaskStatus;
  description: string;
  reportedBy?: string;
  reportedAt?: string;
}

export interface IPendingAdditionalProblemList {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IPendingAdditionalProblemItem[];
}

export interface IWorkOrderTask {
  _id: string;
  workOrderNo: string;
  taskNo: string;
  title: string;
  description?: string;
  priority: ETaskPriority;
  status: ETaskStatus;
  taskType?: ETaskType;
  parentTaskNo?: string | null;
  isRequired?: boolean;
  blockedReason?: ETaskBlockedReason;
  dependsOn?: string[];
  sortOrder?: number;
  estimateMinute: number;
  actualMinute: number;
  progress: number;
  isRework: boolean;
  mechanics: IAssignedMechanic[];
  assignmentHistory?: ITaskAssignmentHistoryEntry[];
  additionalProblems: IAdditionalProblem[];
  qcHistory?: ITaskQcReview[];
  remark?: string;
  plannedStartDate?: string;
  plannedFinishDate?: string;
  startedAt?: string;
  finishedAt?: string;
  isDeleted?: boolean;
  createdBy?: string;
  createdDt?: string;
  updatedBy?: string;
  deletedBy?: string;
  deletedDt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ITaskListResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IWorkOrderTask[];
}

export type TMyAssignmentSchedule = 'ALL' | 'OVERDUE' | 'TODAY' | 'UPCOMING' | 'UNSCHEDULED';

export interface IMyAssignmentWorkOrder {
  workOrderNo: string;
  status: string;
  expectedFinishDate?: string;
  checkInDate?: string;
  vehicle?: {
    licensePlate?: string;
    province?: string;
    firstname?: string;
    lastname?: string;
    billingName?: string;
    phoneNumber?: string;
    brand?: string;
    model?: string;
  };
}

export interface IMyAssignment extends IWorkOrderTask {
  workOrder?: IMyAssignmentWorkOrder;
}

export interface IMyAssignmentListResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IMyAssignment[];
}

export interface IMyAssignmentQuery {
  page?: number;
  limit?: number;
  status?: ETaskStatus;
  priority?: ETaskPriority;
  keyword?: string;
  schedule?: TMyAssignmentSchedule;
}

export interface ICreateTaskRequest {
  workOrderNo: string;
  title: string;
  description?: string;
  priority?: ETaskPriority;
  status?: ETaskStatus;
  taskType?: ETaskType;
  parentTaskNo?: string;
  isRequired?: boolean;
  dependsOn?: string[];
  sortOrder?: number;
  estimateMinute?: number;
  actualMinute?: number;
  plannedStartDate?: string;
  plannedFinishDate?: string;
  mechanics?: IAssignedMechanic[];
  remark?: string;
  isRework?: boolean;
}

export interface IUpdateTaskRequest {
  title?: string;
  description?: string;
  priority?: ETaskPriority;
  estimateMinute?: number;
  actualMinute?: number;
  plannedStartDate?: string;
  plannedFinishDate?: string;
  progress?: number;
  mechanics?: IAssignedMechanic[];
  handoffNote?: string;
  remark?: string;
  parentTaskNo?: string | null;
  isRequired?: boolean;
  blockedReason?: ETaskBlockedReason;
  dependsOn?: string[];
  sortOrder?: number;
}

export interface ICreatePartIssueRequest {
  workOrderNo: string;
  taskNo: string;
  quotationId?: string;
  remark?: string;
  items: Array<{
    productId: string;
    sku: string;
    productName: string;
    requestedQty: number;
    reason: 'NORMAL' | 'ADDITIONAL' | 'DAMAGED' | 'REPLACEMENT';
    isAdditionalCharge: boolean;
    unitPrice: number;
    remark?: string;
  }>;
}

export interface IPartIssue {
  _id: string;
  issueNo: string;
  workOrderNo: string;
  taskNo: string;
  quotationId?: string;
  quotationNo?: string;
  status: 'REQUESTED' | 'RESERVED' | 'PARTIAL' | 'ISSUED' | 'CANCELLED';
  items: Array<{
    productId: string;
    sku: string;
    productName: string;
    requestedQty: number;
    reservedQty: number;
    issuedQty: number;
    returnedQty?: number;
    reason: 'NORMAL' | 'ADDITIONAL' | 'DAMAGED' | 'REPLACEMENT';
    isAdditionalCharge: boolean;
    unitPrice: number;
    remark?: string;
  }>;
  requestedBy?: string;
  requestedByName?: string;
  requestedAt?: string;
  issuedBy?: string;
  issuedByName?: string;
  issuedAt?: string;
  remark?: string;
  isDeleted?: boolean;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
  deletedDt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IPartIssueListResult {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  counts?: {
    total: number;
    open: number;
    requested: number;
    reserved: number;
    partial: number;
    readyToIssue: number;
    issued: number;
    cancelled: number;
  };
  data: IPartIssue[];
}

export interface IQuotationPartAvailability {
  productId: string;
  sku: string;
  productName: string;
  quotationQty: number;
  requestedQty: number;
  reservedQty: number;
  issuedQty: number;
  availableQty: number;
  unitPrice: number;
}

export interface IQuotationPartAvailabilityResult {
  quotationId: string;
  quotationNo: string;
  items: IQuotationPartAvailability[];
}

export interface IIssuePartIssueRequest {
  items: Array<{ productId: string; issuedQty: number; remark?: string }>;
  remark?: string;
}

export interface IApproveAdditionalProblemRequest {
  quotationId: string;
  title?: string;
  estimateMinute?: number;
}
