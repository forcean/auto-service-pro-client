import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomSelectCategoryComponent } from './custom-select-category.component';

describe('CustomSelectCategoryComponent', () => {
  let component: CustomSelectCategoryComponent;
  let fixture: ComponentFixture<CustomSelectCategoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [CustomSelectCategoryComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CustomSelectCategoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
