export interface IPlatformStatus {
  api: 'UP';
  overallStatus: 'HEALTHY' | 'DEGRADED';
  databaseConnection: 'CONNECTED' | 'DISCONNECTED';
  databaseLatencyMs: number | null;
  memoryUsageMb: {
    heapUsed: number;
    heapTotal: number;
    residentSet: number;
  };
  uptimeSeconds: number;
  checkedAt: string;
}

export interface IAuditLog {
  requestId?: string;
  actorPublicId: string;
  actorRole: string;
  method: string;
  action: string;
  resource: string;
  resourceId?: string;
  changedFields?: string[];
  outcome: 'SUCCESS' | 'FAILURE';
  statusCode: number;
  createdAt: string;
}

export interface IAuditLogList {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  data: IAuditLog[];
}

export interface IPlatformOverview {
  generatedAt: string;
  users: {
    total: number;
    active: number;
    recentlyActive: number;
    byRole: Record<string, number>;
  };
  records: {
    customers: number;
    vehicles: number;
    products: number;
    workOrders: number;
    appointments: number;
    invoices: number;
  };
  activityLast30Days: {
    appointments: number;
    workOrders: number;
    invoices: number;
  };
}
