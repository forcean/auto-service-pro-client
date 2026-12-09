import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';

import { WorkOrderCardComponent } from './work-order-card.component';
import { ProvincePipe } from '../../pipes/province.pipe';
import { IWorkOrder } from '../../interface/work-order.interface';

describe('WorkOrderCardComponent', () => {
  let component: WorkOrderCardComponent;
  let fixture: ComponentFixture<WorkOrderCardComponent>;

  const item = {
    workOrderNo: 'WO-2026-0001',
    status: 'IN_PROGRESS',
    progress: 40,
    complaints: [],
    customerContactLogs: [],
  } as unknown as IWorkOrder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [WorkOrderCardComponent],
      imports: [CommonModule, ProvincePipe],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkOrderCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('item', item);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exposes progress to assistive tech and hides the notify action by default', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40');
    expect(el.textContent).not.toContain('บันทึกโทรแจ้งลูกค้า');
  });
});
