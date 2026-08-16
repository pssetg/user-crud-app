import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserFormComponent } from './user-form.component';

describe('UserFormComponent', () => {
  let fixture: ComponentFixture<UserFormComponent>;
  let component: UserFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(UserFormComponent);
    component = fixture.componentInstance;
    // Pretend 'dupe@example.com' already belongs to another user.
    fixture.componentRef.setInput('emailTaken', (email: string) => email === 'dupe@example.com');
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('keeps Save disabled while the form is invalid (empty required fields)', () => {
    const submit = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;

    expect(component.form.invalid).toBe(true);
    expect(submit.disabled).toBe(true);
  });

  it('does not emit save when the email format is invalid', () => {
    const onSave = vi.fn();
    component.save.subscribe(onSave);

    component.form.setValue({ name: 'Bob', email: 'not-an-email' });
    component.onSubmit();

    expect(component.form.controls.email.hasError('email')).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('rejects a whitespace-only name (would otherwise save as blank)', () => {
    const onSave = vi.fn();
    component.save.subscribe(onSave);

    component.form.setValue({ name: '   ', email: 'bob@example.com' });
    component.form.controls.name.markAsTouched();
    component.onSubmit();

    expect(component.form.controls.name.hasError('required')).toBe(true);
    expect(component.errorFor('name')).toBe('Name is required');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows a plain-language error for a duplicate email', () => {
    const email = component.form.controls.email;
    email.setValue('dupe@example.com');
    email.markAsTouched();

    expect(email.hasError('emailTaken')).toBe(true);
    expect(component.errorFor('email')).toBe('This email is already in use');
  });

  it('emits a trimmed draft when the form is valid', () => {
    const onSave = vi.fn();
    component.save.subscribe(onSave);

    // Surrounding spaces in `name` are trimmed on emit; `email` has no spaces
    // because Validators.email (correctly) rejects a padded address.
    component.form.setValue({ name: '  Bob  ', email: 'bob@example.com' });
    component.onSubmit();

    expect(onSave).toHaveBeenCalledWith({ name: 'Bob', email: 'bob@example.com' });
  });
});
