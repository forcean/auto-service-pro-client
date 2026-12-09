import { EVehicleStatus } from '../enum/vehicle.enum';

/**
 * `color` is the raw brand hue (charts, legacy uses). `badge` is the
 * theme-aware, AA-contrast class set for status pills.
 */
export const VEHICLE_STATUS_OPTIONS = [
  {
    value: EVehicleStatus.INSPECTING,
    label: 'กำลังตรวจสภาพ',
    color: '#3B82F6',
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  {
    value: EVehicleStatus.PENDING,
    label: 'รอดำเนินการ',
    color: '#94A3B8',
    badge: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  {
    value: EVehicleStatus.WAITING_PARTS,
    label: 'รออะไหล่',
    color: '#F59E0B',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    value: EVehicleStatus.REPAIRING,
    label: 'กำลังซ่อม',
    color: '#6366F1',
    badge: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  {
    value: EVehicleStatus.QUALITY_CHECK,
    label: 'ตรวจสอบคุณภาพ',
    color: '#06B6D4',
    badge: 'border-cyan-200 bg-cyan-50 text-cyan-700',
  },
  {
    value: EVehicleStatus.WAITING_APPROVAL,
    label: 'รออนุมัติ',
    color: '#F97316',
    badge: 'border-orange-200 bg-orange-50 text-orange-700',
  },
  {
    value: EVehicleStatus.READY_FOR_PICKUP,
    label: 'พร้อมรับรถ',
    color: '#10B981',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  {
    value: EVehicleStatus.COMPLETED,
    label: 'เสร็จสิ้น',
    color: '#22C55E',
    badge: 'border-green-200 bg-green-50 text-green-700',
  },
  {
    value: EVehicleStatus.CANCELLED,
    label: 'ยกเลิก',
    color: '#EF4444',
    badge: 'border-red-200 bg-red-50 text-red-700',
  }
];