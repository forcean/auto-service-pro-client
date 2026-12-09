import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  let fixture: ComponentFixture<StatusBadgeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [StatusBadgeComponent],
      imports: [CommonModule],
    }).compileComponents();
    fixture = TestBed.createComponent(StatusBadgeComponent);
  });

  it('uses the shared label and tone for a known status', () => {
    fixture.componentRef.setInput('status', 'WAITING_QC');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.badge');
    expect(el.textContent?.trim()).toBe('รอตรวจ QC');
    expect(el.className).toContain('text-violet-700');
  });

  it('prefers an explicit label and falls back to a neutral tone', () => {
    fixture.componentRef.setInput('status', 'SOMETHING_NEW');
    fixture.componentRef.setInput('label', 'ใหม่');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.badge');
    expect(el.textContent?.trim()).toBe('ใหม่');
    expect(el.className).toContain('bg-surface-muted');
  });
});
