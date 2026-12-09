import {
  Component,
  forwardRef,
  Input,
} from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  NG_VALIDATORS,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import {
  joinLicensePlateParts,
  splitLicensePlate,
} from '../../utils/license-plate.util';

@Component({
  selector: 'app-license-plate-input',
  standalone: false,
  templateUrl: './license-plate-input.component.html',
  styleUrl: './license-plate-input.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LicensePlateInputComponent),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => LicensePlateInputComponent),
      multi: true,
    },
  ],
})
export class LicensePlateInputComponent implements ControlValueAccessor, Validator {
  @Input() appearance: 'vehicle' | 'appointment' = 'appointment';

  front = '';
  back = '';
  isDisabled = false;

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private onValidatorChange: () => void = () => undefined;

  writeValue(value: unknown): void {
    const parts = splitLicensePlate(value);
    this.front = parts.front;
    this.back = parts.back;
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  validate(): ValidationErrors | null {
    const hasFront = Boolean(this.front.trim());
    const hasBack = Boolean(this.back.trim());
    return hasFront === hasBack ? null : { licensePlateIncomplete: true };
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
  }

  onFrontInput(value: string): void {
    this.front = value.replace(/[\s-]+/g, '');
    this.emitValue();
  }

  onBackInput(value: string): void {
    this.back = value.replace(/[\s-]+/g, '');
    this.emitValue();
  }

  onPasteFullPlate(event: ClipboardEvent): void {
    const pastedValue = event.clipboardData?.getData('text') ?? '';
    const parts = splitLicensePlate(pastedValue);
    if (!pastedValue.includes('-') && !parts.back) return;

    event.preventDefault();
    this.front = parts.front;
    this.back = parts.back;
    this.emitValue();
  }

  markTouched(): void {
    this.onTouched();
  }

  private emitValue(): void {
    this.onChange(joinLicensePlateParts(this.front, this.back));
    this.onValidatorChange();
  }
}
