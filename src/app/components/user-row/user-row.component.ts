import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { User, UserDraft } from '../../models/user.model';
import { EmailTakenFn, UserFormComponent } from '../user-form/user-form.component';

/**
 * Presentational (dumb) row. It renders one user and, when `editing` is true,
 * swaps its cells for the shared edit form. It holds no state and talks to no
 * services: all interaction leaves via outputs, so the smart parent stays the
 * single decision-maker.
 *
 * `OnPush` + signal inputs mean the row only re-renders when one of its inputs
 * actually changes reference — cheap even with many rows.
 */
@Component({
  selector: 'app-user-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UserFormComponent],
  templateUrl: './user-row.component.html',
  styleUrl: './user-row.component.scss',
  // The host element *is* the table row, so it carries the ARIA row role.
  host: { role: 'row', class: 'user-row' },
})
export class UserRowComponent {
  readonly user = input.required<User>();
  readonly editing = input<boolean>(false);
  /** Passed straight through to the edit form's uniqueness validator. */
  readonly emailTaken = input<EmailTakenFn>(() => false);

  readonly edit = output<User>();
  readonly remove = output<User>();
  readonly save = output<UserDraft>();
  readonly cancelEdit = output<void>();
}
