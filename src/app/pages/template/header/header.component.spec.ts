import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { HeaderComponent } from './header.component';
import { IMenu } from '../../../shared/interface/sidebar.interface';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  const menus: IMenu[] = [
    {
      seq: 1, key: 'repair', displayName: 'Repair Management', icon: '/iconRepair.svg', endpoint: '',
      children: [
        { seq: 1, key: 'wo', displayName: 'Repair Notifications', icon: '', endpoint: '/repair/work-orders', children: [] },
      ],
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      providers: [provideRouter([{ path: '**', children: [] }])],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the section and page title of the matching menu entry, including detail routes', async () => {
    await TestBed.inject(Router).navigateByUrl('/portal/repair/work-orders/WO-001');
    component.menus = menus;
    component.ngOnChanges();
    expect(component.context).toEqual({ section: 'Repair Management', title: 'Repair Notifications' });
  });

  it('has no context for a URL outside the menu', async () => {
    await TestBed.inject(Router).navigateByUrl('/portal/unknown');
    component.menus = menus;
    component.ngOnChanges();
    expect(component.context).toBeNull();
  });

  it('emits menuToggled from the mobile menu button', () => {
    spyOn(component.menuToggled, 'emit');
    fixture.componentRef.setInput('isMobile', true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button[aria-controls="app-sidebar"]') as HTMLButtonElement).click();
    expect(component.menuToggled.emit).toHaveBeenCalled();
  });
});
