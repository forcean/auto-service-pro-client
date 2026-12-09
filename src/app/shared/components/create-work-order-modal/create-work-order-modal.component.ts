import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  Output,
} from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import {
  X,
  Plus,
  Trash2,
  FileText,
  Activity,
  Wrench,
  ShieldAlert,
  Calendar,
  User,
  Fuel,
  Gauge,
  Search,
  Car,
  Check,
} from 'lucide-angular';
import { ICustomerVehicle } from '../../interface/table-vehicle.interface';
import { IAppointment } from '../../interface/appointment.interface';
import { UserList } from '../../interface/table-user-management.interface';
import { EFuelLevel } from '../../enum/fuel-level.enum';
import {
  appointmentNamesVehicle,
  matchesAppointmentVehicle,
} from '../../utils/appointment-vehicle.util';

export { EFuelLevel } from '../../enum/fuel-level.enum';
@Component({
  selector: 'app-create-work-order-modal',
  standalone: false,
  templateUrl: './create-work-order-modal.component.html',
  styleUrl: './create-work-order-modal.component.scss',
})
export class CreateWorkOrderModalComponent implements OnInit, OnChanges {
  @Input() isOpen: boolean = false;
  // 1. เพิ่ม Input รับข้อมูลเดิมเพื่อรองรับโหมด Edit
  @Input() initialData: any = null;
  @Input() vehicles: ICustomerVehicle[] = [];
  @Input() isLoadingVehicles = false;
  @Input() vehicleIdToSelect: string | null = null;
  @Input() appointmentContext: IAppointment | null = null;
  @Input() appointmentContextError = '';
  /** Shows the "edit appointment" link when the appointment plate is wrong. */
  @Input() canEditAppointment = false;
  @Input() users: UserList[] = [];
  @Input() isLoadingUsers = false;

  @Output() close = new EventEmitter<void>();
  @Output() submitForm = new EventEmitter<any>();
  @Output() createVehicle = new EventEmitter<void>();
  /** The appointment's own plate is wrong and must be fixed before the work order. */
  @Output() editAppointment = new EventEmitter<void>();

  createForm!: FormGroup;
  vehicleSearch = '';
  vehicleError = '';

  // Icons
  readonly IconX = X;
  readonly IconCheck = Check;
  readonly IconPlus = Plus;
  readonly IconTrash = Trash2;
  readonly IconFileText = FileText;
  readonly IconActivity = Activity;
  readonly IconWrench = Wrench;
  readonly IconShieldAlert = ShieldAlert;
  readonly IconCalendar = Calendar;
  readonly IconUser = User;
  readonly IconFuel = Fuel;
  readonly IconGauge = Gauge;
  readonly IconSearch = Search;
  readonly IconCar = Car;
  readonly EFuelLevel = EFuelLevel;

  defaultInspectionItems = [
    { item: 'Engine Oil (น้ำมันเครื่อง)', status: 'NOT_CHECKED', remark: '' },
    { item: 'Air Filter (กรองอากาศ)', status: 'NOT_CHECKED', remark: '' },
    { item: 'Brake Fluid (น้ำมันเบรก)', status: 'NOT_CHECKED', remark: '' },
    { item: 'Tires (ยางรถยนต์)', status: 'NOT_CHECKED', remark: '' },
    { item: 'Battery (แบตเตอรี่)', status: 'NOT_CHECKED', remark: '' },
  ];

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initForm();
  }

  // 2. ดักจับเมื่อมีการส่ง initialData เข้ามาในโหมด Edit
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']?.currentValue === true) {
      this.vehicleSearch = '';
      this.vehicleError = '';
    }

    if (changes['vehicleIdToSelect'] && this.createForm) {
      this.createForm.patchValue({
        vehicleId: this.vehicleIdToSelect ?? '',
      });
    }

    if ((changes['vehicles'] || changes['appointmentContext']) && this.createForm) {
      this.selectAppointmentVehicle();
    }

    if (changes['initialData'] && this.createForm) {
      if (this.initialData) {
        this.patchFormData(this.initialData);
      } else {
        this.resetToDefaultForm();
      }
    }
  }

  initForm(): void {
    this.createForm = this.fb.group({
      vehicleId: ['', Validators.required],
      mileage: [null, [Validators.required, Validators.min(0)]],
      fuelLevel: [EFuelLevel.HALF],
      complaints: this.fb.array([]),
      inspectionRequired: [true],
      inspections: this.fb.array([]),
      diagnosis: [''],
      customerRemark: [''],
      internalRemark: [''],
      expectedFinishDate: [''],
      advisor: [''],
    });

    if (this.initialData) {
      this.patchFormData(this.initialData);
    } else {
      this.resetToDefaultForm();
    }

    if (this.vehicleIdToSelect) {
      this.createForm.patchValue({ vehicleId: this.vehicleIdToSelect });
    }
  }

  get complaintsArray(): FormArray {
    return this.createForm.get('complaints') as FormArray;
  }

  get inspectionsArray(): FormArray {
    return this.createForm.get('inspections') as FormArray;
  }

  // ---- Work order from an appointment: the vehicle is the appointment's vehicle ----

  /** The appointment names a vehicle, so the picker only offers that vehicle. */
  get isVehicleFromAppointment(): boolean {
    return appointmentNamesVehicle(this.appointmentContext);
  }

  /** Vehicles in the system that match the appointment (same rule as the backend). */
  get appointmentVehicles(): ICustomerVehicle[] {
    const appointment = this.appointmentContext;
    if (!appointment || !this.isVehicleFromAppointment) return [];
    return this.vehicles.filter((vehicle) => matchesAppointmentVehicle(vehicle, appointment));
  }

  /** Appointment vehicle is not registered yet: offer to register exactly that plate. */
  get isAppointmentVehicleMissing(): boolean {
    return this.isVehicleFromAppointment && !this.isLoadingVehicles && this.appointmentVehicles.length === 0;
  }

  private selectAppointmentVehicle(): void {
    if (!this.isVehicleFromAppointment) return;
    const matches = this.appointmentVehicles;
    const current = this.createForm.get('vehicleId')?.value;
    if (matches.length === 1 && current !== matches[0]._id) {
      this.createForm.patchValue({ vehicleId: matches[0]._id });
      this.vehicleError = '';
    } else if (current && !matches.some((vehicle) => vehicle._id === current)) {
      this.createForm.patchValue({ vehicleId: '' });
    }
  }

  get filteredVehicles(): ICustomerVehicle[] {
    const source = this.isVehicleFromAppointment ? this.appointmentVehicles : this.vehicles;
    const keyword = this.vehicleSearch.trim().toLowerCase();
    if (!keyword) return source;

    return source.filter((vehicle) =>
      [
        vehicle.licensePlate,
        vehicle.province,
        vehicle.firstname,
        vehicle.lastname,
        vehicle.phoneNumber,
        vehicle.vin,
        vehicle.vehicle?.brand,
        vehicle.vehicle?.model,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }

  get selectedVehicle(): ICustomerVehicle | undefined {
    const vehicleId = this.createForm?.get('vehicleId')?.value;
    return this.vehicles.find((vehicle) => vehicle._id === vehicleId);
  }

  get selectedAdvisor(): UserList | undefined {
    const advisorId = this.createForm?.get('advisor')?.value;
    return this.users.find((user) => String(user.id) === String(advisorId));
  }

  getUserLabel(user: UserList): string {
    return [user.firstname, user.lastname].filter(Boolean).join(' ') || user.publicId;
  }

  formatVehicleLabel(vehicle: ICustomerVehicle): string {
    const owner = [vehicle.firstname, vehicle.lastname].filter(Boolean).join(' ');
    const model = [vehicle.vehicle?.brand, vehicle.vehicle?.model]
      .filter(Boolean)
      .join(' ');
    return [
      `${vehicle.licensePlate || '-'} ${vehicle.province || ''}`.trim(),
      owner,
      model,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  // 3. ฟังก์ชันเติมข้อมูลเก่าเข้าฟอร์ม (โหมดแก้ไข)
  private patchFormData(data: any): void {
    this.complaintsArray.clear();
    this.inspectionsArray.clear();

    this.createForm.patchValue({
      vehicleId: data.vehicleId || '',
      mileage: data.mileage ?? null,
      fuelLevel: data.fuelLevel || EFuelLevel.HALF,
      inspectionRequired: data.inspectionRequired ?? true,
      diagnosis: data.diagnosis || '',
      customerRemark: data.customerRemark || '',
      internalRemark: data.internalRemark || '',
      expectedFinishDate: data.expectedFinishDate || '',
      advisor: this.toAdvisorId(data.advisorId ?? data.advisor),
    });

    if (data.complaints && data.complaints.length > 0) {
      data.complaints.forEach((c: any) => {
        this.complaintsArray.push(
          this.fb.group({
            title: [c.title || '', Validators.required],
            description: [c.description || ''],
          }),
        );
      });
    } else {
      this.addComplaint();
    }

    if (data.inspections && data.inspections.length > 0) {
      data.inspections.forEach((ins: any) => {
        this.inspectionsArray.push(
          this.fb.group({
            item: [ins.item || '', Validators.required],
            status: [ins.status || 'NOT_CHECKED', Validators.required],
            remark: [ins.remark || ''],
          }),
        );
      });
    }
  }

  private toAdvisorId(value: unknown): string {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object') {
      const reference = value as { _id?: unknown; id?: unknown; publicId?: unknown };
      return String(reference._id ?? reference.id ?? reference.publicId ?? '');
    }
    return String(value);
  }

  // รีเซ็ตกลับไปเป็นค่า Default สำหรับการสร้างใหม่ (Create Mode)
  private resetToDefaultForm(): void {
    this.createForm.reset({
      mileage: null,
      fuelLevel: EFuelLevel.HALF,
      inspectionRequired: true,
    });
    this.complaintsArray.clear();
    this.inspectionsArray.clear();

    this.addComplaint();
    this.initDefaultInspections();
  }

  addComplaint(): void {
    this.complaintsArray.push(
      this.fb.group({
        title: ['', Validators.required],
        description: [''],
      }),
    );
  }

  removeComplaint(index: number): void {
    if (this.complaintsArray.length > 1) {
      this.complaintsArray.removeAt(index);
    }
  }

  initDefaultInspections(): void {
    this.defaultInspectionItems.forEach((def) => {
      this.inspectionsArray.push(
        this.fb.group({
          item: [def.item, Validators.required],
          status: [def.status, Validators.required],
          remark: [def.remark],
        }),
      );
    });
  }

  addCustomInspection(): void {
    this.inspectionsArray.push(
      this.fb.group({
        item: ['', Validators.required],
        status: ['NOT_CHECKED', Validators.required],
        remark: [''],
      }),
    );
  }

  removeInspection(index: number): void {
    this.inspectionsArray.removeAt(index);
  }

  onClose(): void {
    this.close.emit();
  }

  onCreateVehicle(): void {
    this.createVehicle.emit();
  }

  clearVehicleSearch(): void {
    this.vehicleSearch = '';
  }

  onEditAppointment(): void {
    this.editAppointment.emit();
  }

  onSubmit(): void {
    // Same check the backend makes; say it here instead of after a failed save.
    const appointment = this.appointmentContext;
    if (appointment && this.isVehicleFromAppointment) {
      const vehicle = this.selectedVehicle;
      if (!vehicle || !matchesAppointmentVehicle(vehicle, appointment)) {
        this.vehicleError = this.appointmentVehicles.length
          ? 'กรุณาเลือกรถทะเบียนเดียวกับนัดหมาย'
          : 'ยังไม่มีรถทะเบียนนี้ในระบบ กรุณาลงทะเบียนรถคันนี้ก่อนสร้างใบงาน';
        this.createForm.markAllAsTouched();
        return;
      }
    }
    this.vehicleError = '';

    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const payload = { ...this.createForm.value };

    if (!payload.inspectionRequired) {
      delete payload.inspections;
    }

    if (!payload.advisor) payload.advisor = null;
    if (!payload.expectedFinishDate) delete payload.expectedFinishDate;

    // ส่งข้อมูลออกไป (รองรับทั้ง Create และ Edit)
    this.submitForm.emit(payload);
  }
}
