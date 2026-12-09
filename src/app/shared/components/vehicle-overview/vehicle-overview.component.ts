import { Component, Input } from '@angular/core';
import { IVehicleOverviewState } from '../../interface/customer-vehicle-management.interface';
import { PermissionService } from '../../services/permission.service';
@Component({
  selector: 'app-vehicle-overview',
  standalone: false,
  templateUrl: './vehicle-overview.component.html',
  styleUrl: './vehicle-overview.component.scss',
})
export class VehicleOverviewComponent {
  @Input() overviewData!: IVehicleOverviewState;
  @Input() mileage: number | string | undefined;
  constructor(private readonly permissionService: PermissionService) {}

  formatNumber(value?: number | string | null): string {
    if (value === null || value === undefined) return '0';
    return new Intl.NumberFormat('th-TH').format(Number(value) || 0);
  }

  get canViewFinancials(): boolean {
    return this.permissionService.isViewVehicleFinancials;
  }

  get canViewInternalNoteExplicit(): boolean {
    return this.permissionService.isViewInternalNote;
  }
  // ฟังก์ชันสลับ Icon ตาม Diagnostic Status
  getHealthIcon(status: string): string {
    switch (status) {
      case 'OVERDUE':
        return 'alert-circle';
      case 'REPLACE':
        return 'alert-triangle';
      case 'DUE_SOON':
        return 'clock';
      case 'FAIR':
        return 'info';
      case 'GOOD':
        return 'check-circle-2';
      default:
        return 'info';
    }
  }
}
