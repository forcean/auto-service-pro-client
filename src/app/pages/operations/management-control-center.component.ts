import { Component, effect, Injector, OnInit, Optional } from '@angular/core';
import { Router } from '@angular/router';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexFill,
  ApexGrid,
  ApexLegend,
  ApexMarkers,
  ApexNonAxisChartSeries,
  ApexPlotOptions,
  ApexStroke,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
} from 'ng-apexcharts';

import { RESPONSE } from '../../shared/enum/response.enum';
import { IManagementControlCenter, IManagementTrend } from '../../shared/interface/operations.interface';
import type { PaymentMethod } from '../../shared/interface/operations.interface';
import { IPendingAdditionalProblemItem } from '../../shared/interface/repair-flow.interface';
import { PermissionService } from '../../shared/services/permission.service';
import { OperationsService } from '../../shared/services/operations.service';
import { TaskService } from '../../shared/services/task.service';
import { ToastService } from '../../shared/services/toast.service';
import { ThemeService } from '../../core/services/theme/theme.service';
import { readChartTheme, readCssColor } from '../../shared/utils/chart-theme.util';

@Component({
  selector: 'app-management-control-center',
  standalone: false,
  templateUrl: './management-control-center.component.html',
  styleUrl: './management-control-center.component.scss',
})
export class ManagementControlCenterComponent implements OnInit {
  date = this.bangkokDate();
  data: IManagementControlCenter | null = null;
  trend: IManagementTrend | null = null;
  isLoading = false;
  isLoadingTrend = false;
  errorMessage = '';
  trendErrorMessage = '';
  trendDays: 7 | 30 | 90 = 7;
  pendingAdditionalProblems: IPendingAdditionalProblemItem[] = [];
  additionalProblemPage = 1;
  readonly additionalProblemPageSize = 5;
  additionalProblemTotal = 0;
  additionalProblemTotalPages = 0;
  isLoadingAdditionalProblems = false;
  additionalProblemError = '';
  private latestTrendRequestId = 0;

  readonly paymentMethodKeys: PaymentMethod[] = ['CASH', 'TRANSFER', 'CARD', 'QR', 'OTHER'];
  readonly paymentMethodLabels = ['เงินสด', 'โอนเงิน', 'บัตร', 'QR', 'อื่น ๆ'];
  /** Chart colours come from the design tokens; see applyChartTheme(). */
  paymentMixColors: string[] = [];
  readonly paymentMixChart: ApexChart = {
    type: 'donut',
    height: 200,
    background: 'transparent',
    fontFamily: 'inherit',
    toolbar: { show: false },
    animations: { enabled: true, speed: 450 },
    parentHeightOffset: 0,
  };
  paymentMixSeries: ApexNonAxisChartSeries = [0, 0, 0, 0, 0];
  hasPaymentMixData = false;
  /** Rows for the legend beside the donut: amount and share per method. */
  paymentMixRows: Array<{ label: string; amount: number; percent: number; color: string }> = [];
  readonly paymentMixLegend: ApexLegend = { show: false };
  readonly paymentMixDataLabels: ApexDataLabels = { enabled: false };
  paymentMixPlotOptions: ApexPlotOptions = {};
  paymentMixStroke: ApexStroke = {};
  readonly paymentMixTooltip: ApexTooltip = { y: { formatter: (value) => this.money(value) } };

  trendChart: ApexChart = {
    type: 'area',
    height: 300,
    background: 'transparent',
    fontFamily: 'inherit',
    toolbar: { show: false },
    zoom: { enabled: false },
    animations: { enabled: true, speed: 450 },
    parentHeightOffset: 0,
  };
  trendChartSeries: ApexAxisChartSeries = [];
  trendChartXAxis: ApexXAxis = {
    categories: [],
    labels: { rotate: -30, hideOverlappingLabels: true, style: { fontSize: '10px' } },
    axisBorder: { show: false },
    axisTicks: { show: false },
    tooltip: { enabled: false },
  };
  trendChartColors: string[] = [];
  readonly trendStroke: ApexStroke = { curve: 'smooth', width: 2.5, lineCap: 'round' };
  readonly trendFill: ApexFill = {
    type: 'gradient',
    gradient: { shadeIntensity: 0, opacityFrom: 0.22, opacityTo: 0, stops: [0, 95] },
  };
  readonly trendMarkers: ApexMarkers = { size: 0, strokeWidth: 2, hover: { size: 5 } };
  /** Totals over the selected trend window, shown above the chart. */
  trendTotals = { appointments: 0, delivered: 0, invoices: 0, invoicedAmount: 0 };
  trendGrid: ApexGrid = {
    strokeDashArray: 4,
    padding: { top: 0, right: 12, bottom: 0, left: 8 },
  };
  /** The totals row above the chart doubles as its legend. */
  readonly trendLegend: ApexLegend = { show: false };
  readonly trendDataLabels: ApexDataLabels = { enabled: false };
  readonly trendTooltip: ApexTooltip = {
    shared: true,
    intersect: false,
    y: { formatter: (value) => `${Math.round(value)} รายการ` },
  };
  trendYAxis: ApexYAxis = {
    min: 0,
    forceNiceScale: true,
    tickAmount: 4,
    labels: { formatter: (value) => `${Math.round(value)}`, style: { fontSize: '11px' } },
  };

  constructor(
    private readonly operationsService: OperationsService,
    private readonly taskService: TaskService,
    private readonly toastService: ToastService,
    private readonly router: Router,
    private readonly permissionService: PermissionService,
    @Optional() themeService?: ThemeService,
    @Optional() injector?: Injector,
  ) {
    // Re-read token colours whenever light / dark changes. Both are optional so
    // the component can still be constructed directly (unit tests); then the
    // charts simply use the tokens of the current theme.
    if (themeService && injector) {
      effect(() => {
        themeService.resolved();
        this.applyChartTheme();
      }, { injector });
    } else {
      this.applyChartTheme();
    }
  }

  private chartMuted = '#64748b';

  /** Rebuilds chart colour options from the current theme tokens. */
  private applyChartTheme(): void {
    const theme = readChartTheme();
    const palette = (name: string, fallback: string) => readCssColor(`--tw-${name}`, fallback);
    this.chartMuted = theme.muted;

    this.paymentMixColors = [
      palette('amber-500', '#f59e0b'),
      palette('sky-500', '#0ea5e9'),
      palette('violet-500', '#8b5cf6'),
      palette('emerald-500', '#10b981'),
      palette('slate-400', '#94a3b8'),
    ];
    this.paymentMixPlotOptions = {
      pie: {
        donut: {
          size: '72%',
          labels: {
            show: true,
            name: { show: true, fontSize: '11px', color: theme.muted, offsetY: 18 },
            value: {
              show: true,
              fontSize: '17px',
              fontWeight: 600,
              color: theme.text,
              offsetY: -12,
              formatter: (value) => this.money(Number(value)),
            },
            total: {
              show: true,
              label: 'รับจริงรวม',
              fontSize: '11px',
              color: theme.muted,
              formatter: (w) => this.money(w.globals.seriesTotals.reduce((sum: number, v: number) => sum + v, 0)),
            },
          },
        },
      },
    };
    this.refreshPaymentMixRows();
    this.paymentMixStroke = { colors: [theme.surface], width: 3 };
    this.trendChart = { ...this.trendChart, foreColor: theme.muted };
    this.trendChartColors = [theme.primary, theme.success, theme.warning];
    this.trendGrid = { ...this.trendGrid, borderColor: theme.grid };
    this.trendChartXAxis = {
      ...this.trendChartXAxis,
      labels: { ...this.trendChartXAxis.labels, style: { colors: theme.muted, fontSize: '10px' } },
    };
    this.trendYAxis = {
      ...this.trendYAxis,
      labels: { ...(this.trendYAxis.labels ?? {}), style: { colors: theme.muted, fontSize: '11px' } },
    };
  }

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.refresh();
  }

  get canManageAdditionalProblemQueue(): boolean {
    return this.permissionService.isManageAdditionalProblems;
  }

  async refresh(): Promise<void> {
    await Promise.all([this.load(), this.loadTrend(), this.loadPendingAdditionalProblems()]);
  }

  async loadTrend(): Promise<void> {
    const requestId = ++this.latestTrendRequestId;
    this.isLoadingTrend = true;
    this.trendErrorMessage = '';
    try {
      const response = await this.operationsService.getManagementTrend(this.date, this.trendDays);
      if (requestId !== this.latestTrendRequestId) return;
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.trend = response.resultData;
        this.updateTrendChartData(response.resultData);
        return;
      }
      this.trendErrorMessage = response.developerMessage || 'ไม่สามารถโหลดแนวโน้มการดำเนินงานได้';
    } catch {
      if (requestId !== this.latestTrendRequestId) return;
      this.trendErrorMessage = 'ไม่สามารถโหลดแนวโน้มการดำเนินงานได้ กรุณาลองใหม่อีกครั้ง';
    } finally {
      if (requestId === this.latestTrendRequestId) this.isLoadingTrend = false;
    }
  }

  onDateChange(): void {
    void Promise.all([this.load(), this.loadTrend()]);
  }

  setTrendDays(days: 7 | 30 | 90): void {
    if (this.trendDays === days) return;
    this.trendDays = days;
    void this.loadTrend();
  }

  async load(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const response = await this.operationsService.getManagementOverview(this.date);
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.data = response.resultData;
        this.updatePaymentMixChartData(response.resultData);
        return;
      }
      this.errorMessage = response.developerMessage || 'ไม่สามารถโหลดภาพรวมผู้บริหารได้';
      this.toastService.error(this.errorMessage);
    } catch {
      this.errorMessage = 'ไม่สามารถโหลดภาพรวมผู้บริหารได้ กรุณาลองใหม่อีกครั้ง';
      this.toastService.error(this.errorMessage);
    } finally {
      this.isLoading = false;
    }
  }

  async loadPendingAdditionalProblems(): Promise<void> {
    if (!this.canManageAdditionalProblemQueue) return;

    this.isLoadingAdditionalProblems = true;
    this.additionalProblemError = '';
    try {
      const response = await this.taskService.getPendingAdditionalProblems({
        page: this.additionalProblemPage,
        limit: this.additionalProblemPageSize,
      });
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.additionalProblemError = response.developerMessage || 'ไม่สามารถโหลดรายการปัญหาเพิ่มเติมได้';
        this.pendingAdditionalProblems = [];
        this.additionalProblemTotal = 0;
        this.additionalProblemTotalPages = 0;
        return;
      }
      this.pendingAdditionalProblems = response.resultData.data;
      this.additionalProblemTotal = response.resultData.total;
      this.additionalProblemTotalPages = response.resultData.totalPages;
    } catch {
      this.additionalProblemError = 'ไม่สามารถโหลดรายการปัญหาเพิ่มเติมได้ กรุณาลองใหม่อีกครั้ง';
      this.pendingAdditionalProblems = [];
      this.additionalProblemTotal = 0;
      this.additionalProblemTotalPages = 0;
    } finally {
      this.isLoadingAdditionalProblems = false;
    }
  }

  async changeAdditionalProblemPage(page: number): Promise<void> {
    if (page < 1 || page > this.additionalProblemTotalPages || page === this.additionalProblemPage) return;
    this.additionalProblemPage = page;
    await this.loadPendingAdditionalProblems();
  }

  async openAdditionalProblem(item: IPendingAdditionalProblemItem): Promise<void> {
    await this.router.navigate(['/portal/repair/team-assignment', item.workOrderNo]);
  }

  money(value: number | undefined): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      maximumFractionDigits: 0,
    }).format(value ?? 0);
  }

  /** Minutes as a short Thai duration, e.g. 45 นาที or 4 ชม. 30 น. */
  duration(minutes: number | undefined): string {
    const total = Math.max(0, Math.round(minutes ?? 0));
    if (total < 60) return `${total} นาที`;
    const hours = Math.floor(total / 60);
    const rest = total % 60;
    return rest ? `${hours} ชม. ${rest} น.` : `${hours} ชม.`;
  }

  /** Width (0–100) of a technician's workload bar relative to the busiest one. */
  workloadPercent(minutes: number, rows: Array<{ estimatedMinutes: number }> | undefined): number {
    const max = Math.max(0, ...(rows ?? []).map((row) => row.estimatedMinutes));
    return max > 0 ? Math.max(4, Math.round((minutes / max) * 100)) : 0;
  }

  initials(name: string): string {
    return (name ?? '').trim().slice(0, 1) || '?';
  }

  blockedReasonLabel(reason: string): string {
    return {
      WAITING_PARTS: 'รออะไหล่',
      WAITING_APPROVAL: 'รออนุมัติ',
      WAITING_CUSTOMER: 'รอลูกค้า',
      OTHER: 'เหตุผลอื่น / ไม่ระบุ',
    }[reason] ?? reason;
  }

  private trendDateLabel(value: string): string {
    const date = new Date(`${value.slice(0, 10)}T12:00:00+07:00`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(date);
  }

  private updatePaymentMixChartData(data: IManagementControlCenter): void {
    this.paymentMixSeries = this.paymentMethodKeys.map((method) => data.financial.receipts.byMethod?.[method] ?? 0);
    this.hasPaymentMixData = this.paymentMixSeries.some((amount) => Number(amount) > 0);
    this.refreshPaymentMixRows();
  }

  private refreshPaymentMixRows(): void {
    const total = this.paymentMixSeries.reduce((sum, amount) => sum + Number(amount), 0);
    this.paymentMixRows = this.paymentMethodLabels.map((label, index) => {
      const amount = Number(this.paymentMixSeries[index] ?? 0);
      return { label, amount, percent: total ? Math.round((amount / total) * 100) : 0, color: this.paymentMixColors[index] };
    });
  }

  private updateTrendChartData(trend: IManagementTrend): void {
    this.trendChartSeries = [
      { name: 'นัดหมาย', data: trend.rows.map((row) => row.scheduledAppointments) },
      { name: 'รถส่งมอบ', data: trend.rows.map((row) => row.deliveredWorkOrders) },
      { name: 'ใบแจ้งหนี้', data: trend.rows.map((row) => row.invoiceCount) },
    ];
    this.trendTotals = trend.rows.reduce(
      (sum, row) => ({
        appointments: sum.appointments + row.scheduledAppointments,
        delivered: sum.delivered + row.deliveredWorkOrders,
        invoices: sum.invoices + row.invoiceCount,
        invoicedAmount: sum.invoicedAmount + row.invoicedAmount,
      }),
      { appointments: 0, delivered: 0, invoices: 0, invoicedAmount: 0 },
    );
    this.trendChartXAxis = {
      categories: trend.rows.map((row) => this.trendDateLabel(row.date)),
      labels: {
        rotate: -30,
        hideOverlappingLabels: true,
        style: { colors: this.chartMuted, fontSize: '10px' },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    };
  }

  private bangkokDate(): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
}
