import { Component, ContentChildren, QueryList, forwardRef, Input, HostListener, EventEmitter, Output, AfterContentInit, ElementRef, ViewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CustomOptionComponent } from '../custom-option/custom-option.component';
import { createPopper } from '@popperjs/core';
import { ChevronDown } from 'lucide-angular';
import { CustomCategoryOptionComponent } from '../custom-category-option/custom-category-option.component';
import { CustomBrandOptionComponent } from '../custom-brand-option/custom-brand-option.component';
// import { TranslateService } from '@ngx-translate/core';



@Component({
  selector: 'custom-select',
  standalone: false,
  templateUrl: './custom-select.component.html',
  styleUrls: ['./custom-select.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CustomSelectComponent),
      multi: true
    }
  ]
})
export class CustomSelectComponent implements ControlValueAccessor, AfterContentInit {

  @ContentChildren(CustomOptionComponent) options!: QueryList<CustomOptionComponent>;
  @ContentChildren(CustomBrandOptionComponent) brandOptions!: QueryList<CustomBrandOptionComponent>;
  // @ContentChildren(CustomCategoryOptionComponent, { descendants: true })
  // categoryOptions!: QueryList<CustomCategoryOptionComponent>;

  @Input() placeholder: string = '';
  @Input() isDisabled = false;
  @Input() multiple = false;
  @Input() isDropdownOpen = false;
  @Input() dropdownName: string = '';
  @Input() positionClass: string = '';
  @Input() isError: boolean = false;
  @Output() change: EventEmitter<unknown> = new EventEmitter<unknown>();
  @Output() toggle: EventEmitter<string> = new EventEmitter<string>();
  @Output() clickOutside: EventEmitter<string> = new EventEmitter<string>();
  @ViewChild('dropdown') dropdown!: ElementRef;
  @ViewChild('customOptions') customOptions!: ElementRef;

  private readonly subscribedOptions = new WeakSet<CustomOptionComponent>();
  private readonly subscribedBrandOptions = new WeakSet<CustomBrandOptionComponent>();


  readonly chevron = ChevronDown;

  selectedValue: unknown = null;
  selectedLabel: string = '';
  noDataOptionText: string = "ไม่มีข้อมูล";
  optionsValue: unknown = null;

  private onChange: (value: unknown) => void = () => { };
  private onTouched: () => void = () => { };

  constructor(
    // private translate: TranslateService,
  ) {
    // this.translate.onLangChange.subscribe(() => {
    //   setTimeout(() => {
    //     if (this.selectedValue) {
    //       this.writeValue(this.selectedValue);
    //     }
    //   }, 0);
    // });
  }

  ngAfterContentInit() {
    this.setupOptionSubscriptions();
    this.setupBrandOptionSubscriptions();

    this.options.changes.subscribe(() => {
      this.setupOptionSubscriptions();
    });

    this.brandOptions.changes.subscribe(() => {
      this.setupBrandOptionSubscriptions();
      this.writeValue(this.selectedValue);
    });

    // this.categoryOptions?.forEach(option => {
    //   option.selectCategory.subscribe(event => {
    //     this.selectOption(event.value, event.label);
    //   });
    // });

    setTimeout(() => {
      if (this.selectedValue) {
        this.writeValue(this.selectedValue);
      }
    });
  }


  setupOptionSubscriptions() {
    this.options?.forEach(option => {
      this.optionsValue = option.value
      if (option.isSelected) {
        if (this.multiple) {
          const values = Array.isArray(this.selectedValue) ? this.selectedValue : [];
          if (!values.some((value) => String(value) === String(option.value))) {
            this.selectedValue = [...values, option.value];
          }
          this.selectedLabel = `${(this.selectedValue as unknown[]).length} รายการที่เลือก`;
        } else {
          this.selectedValue = option.getValue();
          this.selectedLabel = option.getLabel();
        }
      }
      if (!this.subscribedOptions.has(option)) {
        option.selectEvent.subscribe(({ value, label }) => {
          this.selectOption(value, label);
        });
        this.subscribedOptions.add(option);
      }
    });
    this.writeValue(this.selectedValue);
  }

  setupBrandOptionSubscriptions() {
    this.brandOptions?.forEach(option => {
      if (!this.subscribedBrandOptions.has(option)) {
        option.selectEvent.subscribe(({ value, label }) => {
          this.selectOption(value, label);
        });
        this.subscribedBrandOptions.add(option);
      }

      if (option.value === this.selectedValue) {
        option.isSelected = true;
        this.selectedLabel = option.getLabel();
      } else {
        option.isSelected = false;
      }
    });
  }



  toggleDropdown() {
    if (!this.isDisabled) {
      this.isDropdownOpen = !this.isDropdownOpen;
      this.toggle.emit(this.dropdownName);
      if (this.isDropdownOpen) {
        setTimeout(() => {
          if (this.customOptions?.nativeElement) {
            this.adjustDropdownDirection();
          }
        });
      }
    }
  }

  adjustDropdownDirection() {
    createPopper(this.dropdown.nativeElement, this.customOptions.nativeElement, {
      placement: 'bottom-start',
      modifiers: [
        {
          name: 'offset',
          options: {
            offset: [0, 10],
          },
        },
        {
          name: 'preventOverflow',
          options: {
            boundary: 'viewport',
          },
        },
      ],
    });
  }

  selectOption(value: unknown, label: string) {
    if (!this.isDisabled) {
      if (this.multiple) {
        const values = Array.isArray(this.selectedValue) ? [...this.selectedValue] : [];
        const valueIndex = values.findIndex((item) => String(item) === String(value));
        if (valueIndex >= 0) {
          values.splice(valueIndex, 1);
        } else {
          values.push(value);
        }
        this.selectedValue = values;
        this.selectedLabel = values.length ? `${values.length} รายการที่เลือก` : '';
        this.onChange(values);
        this.onTouched();
        this.change.emit(values);
        this.options?.forEach((o) => o.isSelected = values.some((item) => String(item) === String(o.value)));
        this.brandOptions?.forEach((o) => o.isSelected = values.some((item) => String(item) === String(o.value)));
        return;
      }
      this.selectedValue = value;
      this.selectedLabel = label;
      this.onChange(value);
      this.onTouched();
      this.isDropdownOpen = false;

      this.change.emit(value);
      this.toggle.emit(this.dropdownName);

      this.options.forEach(o => o.isSelected = o.value === value);
      this.brandOptions.forEach(o => o.isSelected = o.value === value);
    }
  }

  /** Always collapse after an option click, even when a projected option is rendered dynamically. */
  closeDropdownAfterOptionClick(event: MouseEvent): void {
    // custom-select is often placed inside a label. Prevent the label's
    // default activation from clicking the trigger again after selection.
    event.preventDefault();
    if (!this.multiple) this.isDropdownOpen = false;
  }

  completeMultipleSelection(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDropdownOpen = false;
    this.onTouched();
  }


  getSelectedLabel(): string {
    return this.selectedLabel || this.placeholder;
  }

  setDisabledState?(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
  }

  writeValue(value: unknown): void {
    this.selectedValue = value;
    let hasSelected = false;

    // 1️⃣ normal option
    this.options?.forEach(option => {
      option.isSelected = this.isValueSelected(option.value, value);
      if (option.isSelected) {
        if (!this.multiple) this.selectedLabel = option.getLabel();
        hasSelected = true;
      }
    });

    if (this.multiple) {
      const values = Array.isArray(value) ? value : [];
      this.selectedLabel = values.length ? `${values.length} รายการที่เลือก` : '';
    }

    // // 2️⃣ category option
    // this.categoryOptions?.forEach(option => {
    //   if (option.node.id === value) {
    //     this.selectedLabel = option.node.name;
    //     hasSelected = true;
    //   }
    // });

    // 3️⃣ ✅ brand option (ตัวที่หายไป)
    this.brandOptions?.forEach(option => {
      option.isSelected = option.value === value;
      if (option.isSelected) {
        this.selectedLabel = option.getLabel();
        hasSelected = true;
      }
    });

    if (!hasSelected) {
      this.selectedLabel = '';
    }
  }

  private isValueSelected(optionValue: unknown, value: unknown): boolean {
    if (this.multiple) {
      return Array.isArray(value) && value.some((item) => String(item) === String(optionValue));
    }
    return optionValue === value;
  }



  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.custom-select-container') && this.isDropdownOpen) {
      this.isDropdownOpen = false;
      this.clickOutside.emit(this.dropdownName);
    }
  }

  onExternalSelect(event: { value: unknown; label: string }) {
    this.selectOption(event.value, event.label);
  }

}
