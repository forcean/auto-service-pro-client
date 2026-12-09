import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import { Eye, Pencil, Trash2 } from 'lucide-angular';
import moment from 'moment';
import { PaginationModel } from '../../interface/pagination.model';
import {
  EQuotationStatus,
  IQuotationListItem,
} from '../../interface/quotation.interface';
import {
  ITableHeaderQuotation,
  IQuotationResultData,
} from '../../interface/table-quotation.interface';

@Component({
  selector: 'app-table-quotation-list',
  standalone: false,
  templateUrl: './table-quotation-list.component.html',
  styleUrl: './table-quotation-list.component.scss',
})
export class TableQuotationListComponent implements OnChanges {
  @Input() headers: ITableHeaderQuotation[] = [];
  @Input() config!: IQuotationResultData;
  @Input() totalRecord = 0;
  @Input() pageSize = 10;
  @Input() pageIndex = 1;
  @Input() sort: string = '';
  @Input() isLoading: boolean = false;

  @Output() sortEmit = new EventEmitter<string[]>();
  @Output() changePage = new EventEmitter<PaginationModel>();
  @Output() onView = new EventEmitter<string>();
  @Output() onEdit = new EventEmitter<string>();
  @Output() onDelete = new EventEmitter<string>();

  sortList: string[] = [];
  sorted: { [key: string]: boolean } = {};
  sortField: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';
  paginationOption: number[] = [10, 15, 20, 30, 40, 50];

  readonly icons = { view: Eye, edit: Pencil, remove: Trash2 };

  statusMap: {
    [key in EQuotationStatus]: { label: string; tone: string };
  } = {
    [EQuotationStatus.DRAFT]: {
      label: 'ฉบับร่าง',
      tone: 'badge-neutral',
    },
    [EQuotationStatus.PENDING_APPROVAL]: {
      label: 'รอนุมัติ',
      tone: 'badge-warning',
    },
    [EQuotationStatus.WAITING_APPROVAL]: {
      label: 'รออนุมัติ',
      tone: 'badge-warning',
    },
    [EQuotationStatus.APPROVED]: {
      label: 'อนุมัติแล้ว',
      tone: 'badge-success',
    },
    [EQuotationStatus.REJECTED]: {
      label: 'ไม่อนุมัติ',
      tone: 'badge-danger',
    },
    [EQuotationStatus.EXPIRED]: {
      label: 'หมดอายุ',
      tone: 'border-purple-200 bg-purple-50 text-purple-700',
    },
    [EQuotationStatus.CANCELLED]: {
      label: 'ยกเลิก',
      tone: 'badge-neutral',
    },
  };

  ngOnChanges(): void {
    this.sorted = {};
    this.sortList = [];

    if (!this.sort) return;

    const sorts = this.sort.split(',');
    sorts.forEach((s) => {
      const [field, dir] = s.split('.');
      this.sorted[field] = dir === 'asc';
    });

    if (sorts.length > 0) {
      const [field, dir] = sorts[0].split('.');
      this.sortField = field;
      this.sortDirection = (dir as 'asc' | 'desc') || 'asc';
    }
  }

  onSort(field: string): void {
    if (!field) return;

    const isAsc = !this.sorted[field];
    this.sorted = { [field]: isAsc };
    this.sortDirection = isAsc ? 'asc' : 'desc';
    this.sortField = field;
    this.sortList = [`${field}.${this.sortDirection}`];
    this.sortEmit.emit(this.sortList);
  }

  getStatusInfo(status: EQuotationStatus) {
    return (
      this.statusMap[status] || {
        label: status,
        tone: 'badge-neutral',
      }
    );
  }

  canEditQuotation(quotation: IQuotationListItem): boolean {
    return quotation.isLatest && (
      quotation.status === EQuotationStatus.DRAFT ||
      quotation.status === EQuotationStatus.PENDING_APPROVAL
    );
  }

  onPageChange(e: PaginationModel): void {
    this.changePage.emit(e);
  }

  formatDate(date: string | null | undefined): string {
    return date ? moment(date).format('DD/MM/YYYY HH:mm') : '-';
  }
}
