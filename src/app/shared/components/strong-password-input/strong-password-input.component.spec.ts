import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReactiveFormsModule } from '@angular/forms';
import { Eye, EyeOff, LucideAngularModule } from 'lucide-angular';

import { StrongPasswordInputComponent } from './strong-password-input.component';

describe('StrongPasswordInputComponent', () => {
  let component: StrongPasswordInputComponent;
  let fixture: ComponentFixture<StrongPasswordInputComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [StrongPasswordInputComponent],
      imports: [ReactiveFormsModule, LucideAngularModule.pick({ Eye, EyeOff })]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(StrongPasswordInputComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
