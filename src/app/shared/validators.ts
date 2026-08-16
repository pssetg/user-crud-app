import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Rejects values that are empty once trimmed (e.g. `"   "`).
 *
 * `Validators.required` treats a whitespace-only string as valid because it is
 * technically non-empty — but such a value is trimmed to `''` before saving,
 * which would persist a blank field. This validator closes that gap.
 *
 * It reports the standard `required` error key so existing "field is required"
 * messages apply without special-casing.
 */
export function notBlank(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (typeof value === 'string' && value.trim().length === 0 && value.length > 0) {
      return { required: true };
    }
    return null;
  };
}
