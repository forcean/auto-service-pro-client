import { Component, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { SortHeaderComponent } from './sort-header.component';

@Component({
  standalone: false,
  template: `<table><thead><tr>
    <th appSortHeader label="ชื่อ" field="name" [sortable]="sortable" [activeField]="active" [direction]="dir" (sort)="sorted = $event"></th>
  </tr></thead></table>`,
})
class HostComponent {
  sortable = true;
  active: string | null = null;
  dir: 'asc' | 'desc' = 'asc';
  sorted = '';
}

describe('SortHeaderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const th = (): HTMLElement => fixture.nativeElement.querySelector('th');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HostComponent, SortHeaderComponent],
      imports: [CommonModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('exposes aria-sort and emits the field from a keyboard-operable button', () => {
    expect(th().getAttribute('aria-sort')).toBe('none');
    th().querySelector('button')!.click();
    expect(fixture.componentInstance.sorted).toBe('name');

    fixture.componentInstance.active = 'name';
    fixture.componentInstance.dir = 'desc';
    fixture.detectChanges();
    expect(th().getAttribute('aria-sort')).toBe('descending');
  });

  it('renders plain text without aria-sort when not sortable', () => {
    fixture.componentInstance.sortable = false;
    fixture.detectChanges();
    expect(th().querySelector('button')).toBeNull();
    expect(th().hasAttribute('aria-sort')).toBeFalse();
    expect(th().textContent?.trim()).toBe('ชื่อ');
  });
});
