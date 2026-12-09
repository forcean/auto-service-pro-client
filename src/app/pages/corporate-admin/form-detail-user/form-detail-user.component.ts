import { Component, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ModalCommonService } from '../../../shared/components/modal-common/modal-common.service';
import { UserManagementService } from '../../../shared/services/user-management.service';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { ModalConditionComponent } from '../../../shared/components/modal-condition/modal-condition.component';
import { ModalConditionService } from '../../../shared/components/modal-condition/modal-condition.service';
import { IReqUpdateUser, IResponseUserDetail } from '../../../shared/interface/user-management.interface';
import { Subscription } from 'rxjs';
import { UserList } from '../../../shared/interface/table-user-management.interface';
import { LoadingBarService } from '@ngx-loading-bar/core';
import { PermissionService } from '../../../shared/services/permission.service';
@Component({
  selector: 'app-form-detail-user',
  standalone: false,
  templateUrl: './form-detail-user.component.html',
  styleUrl: './form-detail-user.component.scss'
})
export class FormDetailUserComponent implements OnInit {

  private modalSubscription: Subscription | null = null;
  form!: FormGroup;
  userData!: IResponseUserDetail;
  managerList: UserList[] = [];
  managerName: string | null = null;
  page = 1;
  limit = 10;
  readonly role = 'MNG'

  mustSelectManager = false;
  isEditMode = false;
  isLoadingStatus = false;
  isPasswordInvalid: boolean = false;
  isLoadingEdit: boolean = false;
  isMobileNoInvalid: boolean = false;
  isMatchEmail: boolean = false;
  isDeleteUser: boolean = false;
  isUpdateUser: boolean = false;
  isViewUserDetail: boolean = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private modalCommonService: ModalCommonService,
    private route: ActivatedRoute,
    private userManagementService: UserManagementService,
    private modalConditionService: ModalConditionService,
    private loadingBarService: LoadingBarService,
    private permissionService: PermissionService,
  ) { }

  @ViewChild(ModalConditionComponent) modalConditionComponent!: ModalConditionComponent;

  async ngOnInit(): Promise<void> {
    await this.initForm();
    if (!(await this.permissionService.loadPage())) return;
    this.isUpdateUser = this.permissionService.isUpdateUser;
    this.isDeleteUser = this.permissionService.isDeleteUser;
    this.isViewUserDetail = this.permissionService.isViewUserDetail;
    await this.getUserData();
    await this.loadManagerList();
    this.mapManagerName();

  }

  private async getUserData() {
    const userId = this.route.snapshot.paramMap.get('id');
    if (!userId) {
      this.router.navigate(['/portal/corporate-admin/account']);
      return;
    }
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const res = await this.userManagementService.getUserDetail(userId);
      if (res.resultCode == RESPONSE.SUCCESS) {
        this.userData = res.resultData;
        this.patchForm();
      } else {
        this.handleCommonError();
      }
    } catch (error) {
      console.error('Error fetching user data', error);
    } finally {
      loader.complete();
    }
  }

  private patchForm() {
    this.form.patchValue({
      username: this.userData.publicId,
      name: this.userData.firstname,
      surname: this.userData.lastname,
      email: this.userData.email,
      phoneNumber: this.userData.phoneNumber,
      role: this.userData.role,
      managerId: this.userData.managerId || '',
      createdDt: this.userData.createdDt,
      createdBy: this.userData.createdBy,
      updatedDt: this.userData.updatedDt,
      updatedBy: this.userData.updatedBy,
      activeFlag: this.userData.activeFlag
    });

    this.onRoleChange();
  }

  private async initForm() {
    this.form = this.fb.group({
      username: [{ value: '', disabled: true }],
      name: [{ value: '', disabled: true }, Validators.required],
      surname: [{ value: '', disabled: true }, Validators.required],
      email: [{ value: '', disabled: true }, [Validators.required, Validators.email]],
      phoneNumber: [{ value: '', disabled: true }, Validators.required],
      role: [{ value: '', disabled: true }, Validators.required],
      managerId: [{ value: '', disabled: true }],

      createdDt: [{ value: '', disabled: true }],
      createdBy: [{ value: '', disabled: true }],
      updatedDt: [{ value: '', disabled: true }],
      updatedBy: [{ value: '', disabled: true }],
      activeFlag: [{ value: false, disabled: true }]
    });
  }

  checkMobileLength() {
    const value = this.form.controls['phoneNumber'].value || '';
    if (value.startsWith('0')) return 10;
    if (value.startsWith('66')) return 11;
    return 10;
  }

  checkMobileNoInvalid() {
    this.isMobileNoInvalid = this.form.controls['phoneNumber'].invalid && this.form.controls['phoneNumber'].touched;
  }

  validateEmail(event: Event) {
    const input = event.target as HTMLInputElement;
    const pattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    this.isMatchEmail = !pattern.test(input.value);
  }

  onRoleChange() {
    const role = this.form.get('role')?.value;
    if (['ACC', 'SAL', 'STC', 'MEC'].includes(role)) {
      this.mustSelectManager = true;
      this.form.get('managerId')?.setValidators([Validators.required]);
    } else {
      this.mustSelectManager = false;
      this.form.get('managerId')?.clearValidators();
      this.form.get('managerId')?.setValue('');
      this.form.get('managerId')?.markAsUntouched();
    }
    this.form.get('managerId')?.updateValueAndValidity();
  }

  private async loadManagerList() {
    try {
      const payload = {
        page: this.page,
        limit: this.limit,
        role: this.role
      };
      const res = await this.userManagementService.getListUser(payload);
      if (res.resultCode == RESPONSE.SUCCESS) {
        this.managerList = res.resultData?.users || [];
      } else {
        this.handleCommonError();
      }
    } catch (err) {
      console.error('Error loading manager list', err);
      this.handleCommonError();
    }
  }

  private mapManagerName() {
    if (!this.userData?.managerId) {
      this.managerName = '-';
      return;
    }

    const manager = this.managerList.find(
      m => m.id === this.userData.managerId
    );

    this.managerName = manager
      ? `${manager.firstname} ${manager.lastname}`
      : '-';
  }

  toggleEdit() {
    this.isEditMode = !this.isEditMode;

    if (this.isEditMode) {
      this.form.enable();
      this.form.get('username')?.disable();
    } else {
      this.form.disable();
      this.form.get('username')?.disable();
      this.form.markAsUntouched();
    }
  }

  onCancelEdit() {
    this.isEditMode = false;
    this.isMobileNoInvalid = false;
    this.isMatchEmail = false;
    this.form.reset({
      username: this.userData.publicId,
      name: this.userData.firstname,
      surname: this.userData.lastname,
      email: this.userData.email,
      phoneNumber: this.userData.phoneNumber,
      role: this.userData.role,
      managerId: this.userData.managerId || '',
      createdDt: this.userData.createdDt,
      createdBy: this.userData.createdBy,
      updatedDt: this.userData.updatedDt,
      updatedBy: this.userData.updatedBy,
      activeFlag: this.userData.activeFlag
    });
    this.form.disable();
    this.form.get('username')?.disable();
    this.onRoleChange();
  }

  async onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isLoadingEdit = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      const payload: IReqUpdateUser = {
        firstname: this.form.value.name,
        lastname: this.form.value.surname,
        email: this.form.value.email,
        phoneNumber: this.form.value.phoneNumber,
        role: this.form.value.role,
        managerId: this.form.value.managerId || null
      };

      const res = await this.userManagementService.updateUserDetail(payload, this.userData.id);

      if (res.resultCode === RESPONSE.SUCCESS) {
        this.getUserData();
        this.onCancelEdit();
        this.handleSuccessEdit();
      } else if (res.resultCode === RESPONSE.INVALID_ACCESS_TOKEN) {
        this.handleFailEdit();
      } else {
        this.handleFailResponse();
      }
    } catch (error) {
      console.error('Response error', error);
      this.handleCommonError();
    } finally {
      this.isLoadingEdit = false;
      loader.complete();
    }
  }

  async setUserActiveStatus(id: string, activeFlag: boolean) {
    this.isLoadingStatus = true;
    const loader = this.loadingBarService.useRef();
    loader.start();
    try {
      this.modalConditionComponent.onClose();
      const res = await this.userManagementService.setUserActiveStatus(id, activeFlag);
      if (res.resultCode === RESPONSE.SUCCESS) {
        await this.getUserData();
        this.handleSuccessStatus(activeFlag);
      } else {
        this.handleFailStatus();
      }
    } catch (error) {
      console.error('Response error', error);
      this.handleCommonError();
    } finally {
      this.isLoadingStatus = false;
      loader.complete();
    }
  }

  onToggleActive() {
    this.handleModalStatus();
  }

  handleOnModalConfirm(flag: string) {
    if (flag === 'change') {
      this.setUserActiveStatus(this.userData.id, !this.userData.activeFlag);
    }
  }

  private handleModalStatus() {
    const activating = !this.userData.activeFlag;
    this.modalConditionService.open({
      type: 'change',
      title: activating ? 'เปิดใช้งานบัญชีนี้หรือไม่?' : 'ปิดการใช้งานบัญชีนี้หรือไม่?',
      subtitle: activating
        ? 'ผู้ใช้นี้จะกลับเข้าสู่ระบบได้ ข้อมูลและประวัติเดิมจะยังคงอยู่'
        : 'ผู้ใช้นี้จะเข้าสู่ระบบไม่ได้ แต่ข้อมูลและประวัติการทำงานเดิมจะยังคงอยู่',
    });
  }

  private handleFailStatus() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'เปลี่ยนสถานะผู้ใช้ไม่สำเร็จ',
      subtitle: 'ไม่สามารถเปลี่ยนสถานะบัญชีได้ โปรดลองอีกครั้งหรือติดต่อ<br>ผู้ดูแลระบบหากปัญหายังคงอยู่',
      buttonText: 'ยืนยัน',
    });
  }

  private handleSuccessStatus(activeFlag: boolean) {
    this.modalCommonService.open({
      type: 'success',
      title: activeFlag ? 'เปิดใช้งานบัญชีแล้ว' : 'ปิดการใช้งานบัญชีแล้ว',
      subtitle: activeFlag
        ? 'ผู้ใช้สามารถเข้าสู่ระบบได้อีกครั้ง'
        : 'ผู้ใช้เข้าสู่ระบบไม่ได้ และประวัติเดิมยังคงอยู่',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleSuccessEdit() {
    this.modalCommonService.open({
      type: 'success',
      title: 'แก้ไขสำเร็จ',
      subtitle: 'แก้ไขข้อมูลผู้ใช้เเรียบร้อยแล้ว.',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleFailEdit() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ไม่สามารถแก้ไขข้อมูลได้',
      subtitle: 'ไม่สามารถแก้ไขข้อมูลผู้ใช้ได้ โปรดลองอีกครั้งหรือติดต่อ<br>ผู้ดูแลระบบหากปัญหายังคงอยู่',
      buttonText: 'ยืนยัน',
    });
  }

  private handleFailResponse() {
    this.modalCommonService.open({
      type: 'alert',
      title: 'ขออภัย ระบบขัดข้องในขณะนี้',
      subtitle: 'กรุณาทำรายการใหม่อีกครั้ง หรือ ติดต่อผู้ดูแลระบบในองค์กรของคุณ',
      buttonText: 'เข้าใจแล้ว',
    });
  }

  private handleCommonError() {
    this.modalSubscription = this.modalCommonService.isOpen.subscribe((obj) => {
      if (!obj?.isOpen) {
        this.router.navigate(['/portal/corporate-admin/account']);
        this.unsubscribeModal();
      }
    });
  }

  private unsubscribeModal() {
    if (this.modalSubscription) {
      this.modalSubscription.unsubscribe();
      this.modalSubscription = null;
    }
  }
}
