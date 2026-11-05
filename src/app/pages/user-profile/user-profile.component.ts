import { Component, OnInit } from '@angular/core';
import { HandleTokenService } from '../../core/services/handle-token-service/handle-token.service';
import { RESPONSE } from '../../shared/enum/response.enum';
import { MenuRefreshService } from '../../shared/services/menu-refresh.service';
import { PermissionService } from '../../shared/services/permission.service';
import { ToastService } from '../../shared/services/toast.service';
import { UserService } from '../../shared/services/user.service';
import { IUserProfile } from '../../shared/interface/user.interface';

@Component({
  selector: 'app-user-profile',
  standalone: false,
  templateUrl: './user-profile.component.html',
  styleUrl: './user-profile.component.scss',
})
export class UserProfileComponent implements OnInit {
  readonly username: string;
  readonly role: string;

  profile: IUserProfile | null = null;
  private permissions: string[] = [];
  isLoadingProfile = true;
  isLoadingPermissions = true;
  isUpdatingPermissions = false;

  constructor(
    private readonly handleTokenService: HandleTokenService,
    private readonly userService: UserService,
    private readonly permissionService: PermissionService,
    private readonly menuRefreshService: MenuRefreshService,
    private readonly toastService: ToastService,
  ) {
    this.username = this.handleTokenService.getUsername() || '-';
    this.role = this.handleTokenService.getRole() || '-';
  }

  ngOnInit(): void {
    void this.loadProfile();
    void this.loadPermissions();
  }

  get canUpdatePermissions(): boolean {
    return this.permissions.includes('update:user-permissions');
  }

  get fullName(): string {
    const name = `${this.profile?.firstname || ''} ${this.profile?.lastname || ''}`.trim();
    return name || this.username;
  }

  get avatarText(): string {
    const initials = `${this.profile?.firstname?.charAt(0) || ''}${this.profile?.lastname?.charAt(0) || ''}`.trim();
    return (initials || this.username.charAt(0) || '?').toUpperCase();
  }

  get activeRole(): string {
    return this.profile?.role || this.role;
  }

  async loadProfile(): Promise<void> {
    this.isLoadingProfile = true;
    try {
      const response = await this.userService.getMyProfile();
      if (response.resultCode === RESPONSE.SUCCESS) {
        this.profile = response.resultData;
      } else {
        this.toastService.error('ไม่สามารถดึงข้อมูลโปรไฟล์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
      }
    } catch (error) {
      console.error('Unable to load current user profile', error);
      this.toastService.error('ไม่สามารถดึงข้อมูลโปรไฟล์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isLoadingProfile = false;
    }
  }

  async loadPermissions(): Promise<boolean> {
    this.isLoadingPermissions = true;
    try {
      const response = await this.userService.getUserPermission();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error('ไม่สามารถดึงข้อมูลสิทธิ์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
        return false;
      }

      this.permissions = response.resultData?.permissions || [];
      this.permissionService.setPermissions(this.permissions);

      return true;
    } catch (error) {
      console.error('Unable to load active user permissions', error);
      this.toastService.error('ไม่สามารถดึงข้อมูลสิทธิ์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
      return false;
    } finally {
      this.isLoadingPermissions = false;
    }
  }

  async updateMyPermissions(): Promise<void> {
    if (!this.canUpdatePermissions || this.isUpdatingPermissions) {
      return;
    }

    this.isUpdatingPermissions = true;
    try {
      const response = await this.userService.updateMyPermissions();
      if (response.resultCode !== RESPONSE.SUCCESS) {
        this.toastService.error('ไม่สามารถอัปเดตสิทธิ์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
        return;
      }

      const permissionsReloaded = await this.loadPermissions();
      this.menuRefreshService.requestRefresh();
      if (permissionsReloaded) {
        this.toastService.success('อัปเดตสิทธิ์ของคุณเรียบร้อยแล้ว');
      } else {
        this.toastService.warning('อัปเดตสิทธิ์สำเร็จ แต่ไม่สามารถโหลดรายการสิทธิ์ล่าสุดได้');
      }
    } catch (error) {
      console.error('Unable to update active user permissions', error);
      this.toastService.error('ไม่สามารถอัปเดตสิทธิ์ของคุณได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isUpdatingPermissions = false;
    }
  }

  roleLabel(role: string): string {
    const labels: Record<string, string> = {
      SO: 'System Owner',
      ADM: 'Administrator',
      MNG: 'Manager',
      ACC: 'Accountant',
      SAL: 'Sales',
      STC: 'Stock Controller',
      MEC: 'Mechanic',
    };

    return labels[role] || role;
  }
}
