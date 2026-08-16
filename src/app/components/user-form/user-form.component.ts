import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { User, UserDraft } from '../../models/user.model';
import { AutofocusDirective } from '../../shared/autofocus.directive';

/** Predicate the parent supplies to check email uniqueness against live state. */
export type EmailTakenFn = (email: string) => boolean;

/**
 * Reusable create/edit form (dumb component).
 *
 * The same component powers both "add a new user" and inline row editing; the
 * parent decides which by passing (or omitting) the `user` input and by wiring
 * the `save`/`cancel` outputs. It owns no domain state and injects no services —
 * uniqueness is checked through the `emailTaken` predicate the parent provides,
 * which keeps the component decoupled from `UsersStateService`.
 */
@Component({
  selector: 'app-user-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, AutofocusDirective],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.scss',
})
export class UserFormComponent {
  /** Existing user to edit; `null` (default) means "create new". */
  readonly user = input<User | null>(null);
  /** Uniqueness check injected by the parent (already scoped to exclude self). */
  readonly emailTaken = input<EmailTakenFn>(() => false);
  readonly submitLabel = input<string>('Сохранить');

  readonly save = output<UserDraft>();
  /** Named `cancelled` (not `cancel`) because `cancel` is a native DOM event. */
  readonly cancelled = output<void>();

  private readonly fb = inject(FormBuilder);

  /**
   * Typed, non-nullable form. Validators produce our own error keys so the
   * template can show plain-language messages instead of Angular defaults.
   */
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    email: [
      '',
      [Validators.required, Validators.email, (control) => this.uniqueEmail(control.value)],
    ],
  });

  constructor() {
    // Prefill (or reset) the form whenever the `user` input changes. Using an
    // effect keeps the form in sync with the signal input without ngOnChanges.
    effect(() => {
      const current = this.user();
      if (current) {
        this.form.setValue({ name: current.name, email: current.email });
      } else {
        this.form.reset({ name: '', email: '' });
      }
    });
  }

  /** Submit handler: emit a clean draft only when the form is valid. */
  onSubmit(): void {
    if (this.form.invalid) {
      // Touch everything so error messages appear if the user hit Enter early.
      this.form.markAllAsTouched();
      return;
    }
    const { name, email } = this.form.getRawValue();
    this.save.emit({ name: name.trim(), email: email.trim() });
  }

  /**
   * Returns the first relevant error message for a control, or `''`.
   * Centralizing the copy here keeps the template readable.
   */
  errorFor(controlName: 'name' | 'email'): string {
    const control = this.form.controls[controlName];
    if (!control.touched || control.valid) {
      return '';
    }
    const errors = control.errors ?? {};
    if (errors['required']) {
      return controlName === 'name' ? 'Имя обязательно' : 'Email обязателен';
    }
    if (errors['maxlength']) {
      return 'Не длиннее 50 символов';
    }
    if (errors['email']) {
      return 'Некорректный формат email';
    }
    if (errors['emailTaken']) {
      return 'Такой email уже используется';
    }
    return '';
  }

  /** Custom validator: flags an email already used by another user. */
  private uniqueEmail(value: string): ValidationErrors | null {
    const email = (value ?? '').trim();
    if (!email) {
      return null; // "required" already covers the empty case.
    }
    return this.emailTaken()(email) ? { emailTaken: true } : null;
  }
}
