import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UsersListComponent } from './components/users-list/users-list.component';

/**
 * Root shell. Deliberately thin: it just hosts the smart `UsersListComponent`.
 * Keeping the root empty of logic makes the feature self-contained and easy to
 * drop into a router later.
 */
@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UsersListComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {}
