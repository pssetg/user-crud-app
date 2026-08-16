import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  isDevMode,
  signal,
} from '@angular/core';
import { User, UserDraft } from '../../models/user.model';
import { MockServercommService } from '../../services/mock-servercomm.service';
import { UsersStateService } from '../../services/users-state.service';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import { UserFormComponent } from '../user-form/user-form.component';
import { UserRowComponent } from '../user-row/user-row.component';

/** Debounce for the search box, in ms (task requirement). */
const SEARCH_DEBOUNCE_MS = 300;

type SortColumn = 'name' | 'email';
type SortDirection = 'asc' | 'desc';

/**
 * Smart (container) component. It owns all interaction state — which row is
 * being edited, whether the add form is open, the search text, and the sort
 * order — and delegates every data mutation to {@link UsersStateService}. The
 * dumb children (row/form/dialog) only render and emit.
 */
@Component({
  selector: 'app-users-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UserRowComponent, UserFormComponent, ConfirmDialogComponent],
  templateUrl: './users-list.component.html',
  styleUrl: './users-list.component.scss',
})
export class UsersListComponent implements OnInit, OnDestroy {
  private readonly state = inject(UsersStateService);
  /**
   * Injected only to drive the demo "simulate load error" toggle. Data itself
   * still flows through the repository/token — this is the same shared instance
   * (see `app.config.ts`, `useExisting`), so the checkbox affects real loads.
   */
  private readonly mock = inject(MockServercommService);

  // --- Async status, surfaced straight from the state service. ---
  readonly loading = this.state.loading;
  readonly error = this.state.error;
  readonly userCount = this.state.userCount;
  readonly pendingDeletion = this.state.pendingDeletion;

  // --- Local view state. ---
  readonly editingId = signal<number | null>(null);
  readonly adding = signal<boolean>(false);
  readonly userToDelete = signal<User | null>(null);

  /** Raw (immediate) search text, bound to the input. */
  readonly rawSearch = signal<string>('');
  /** Debounced search text actually used for filtering. */
  private readonly searchTerm = signal<string>('');
  private searchDebounce?: ReturnType<typeof setTimeout>;

  readonly sortColumn = signal<SortColumn | null>(null);
  readonly sortDirection = signal<SortDirection>('asc');

  readonly simulateError = signal<boolean>(false);

  /**
   * The "simulate load error" control is a demo aid, so it is only shown in dev
   * builds — a production build (`ng build`) drops it from the UI.
   */
  readonly showDemoControls = isDevMode();

  /** Fixed placeholder rows for the loading skeleton (hoisted so the template
   * doesn't allocate a new array on every change-detection pass). */
  readonly skeletonRows = [1, 2, 3, 4, 5];

  /**
   * Users after filtering + sorting — a pure `computed`, so it recalculates
   * automatically whenever the list, the search text, or the sort changes.
   */
  readonly visibleUsers = computed<User[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const column = this.sortColumn();
    const direction = this.sortDirection();

    let result = this.state.users();

    if (term) {
      result = result.filter(
        (u) => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term),
      );
    }

    if (column) {
      // Copy before sorting: never mutate the array coming from the signal.
      result = [...result].sort((a, b) => {
        const cmp = a[column].localeCompare(b[column], undefined, { sensitivity: 'base' });
        return direction === 'asc' ? cmp : -cmp;
      });
    }

    return result;
  });

  /** True when a search is active but yields nothing (vs. a truly empty list). */
  readonly noSearchMatches = computed(
    () => this.userCount() > 0 && this.visibleUsers().length === 0,
  );

  // Stable predicate identities so the child form inputs don't churn on CD.
  /** Uniqueness check for the "add" form (compares against everyone). */
  readonly isEmailTakenForNew = (email: string): boolean => this.state.isEmailTaken(email);
  /** Uniqueness check while editing: ignores the row's own current email. */
  readonly isEmailTakenForEdit = (email: string): boolean =>
    this.state.isEmailTaken(email, this.editingId() ?? undefined);

  ngOnInit(): void {
    void this.state.loadUsers();
  }

  ngOnDestroy(): void {
    // Avoid a dangling debounce timer firing after the component is gone.
    clearTimeout(this.searchDebounce);
  }

  /** Retry / manual reload — respects the current simulate-error toggle. */
  reload(): void {
    void this.state.loadUsers();
  }

  // --- Search ---

  onSearchInput(value: string): void {
    this.rawSearch.set(value);
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.searchTerm.set(value), SEARCH_DEBOUNCE_MS);
  }

  clearSearch(): void {
    clearTimeout(this.searchDebounce);
    this.rawSearch.set('');
    this.searchTerm.set('');
  }

  // --- Sorting ---

  sortBy(column: SortColumn): void {
    if (this.sortColumn() === column) {
      this.sortDirection.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
  }

  /** ARIA sort state for a column header ('none' | 'ascending' | 'descending'). */
  ariaSort(column: SortColumn): 'none' | 'ascending' | 'descending' {
    if (this.sortColumn() !== column) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  /** Little ▲/▼ indicator next to a sortable header. */
  sortIndicator(column: SortColumn): string {
    if (this.sortColumn() !== column) {
      return '';
    }
    return this.sortDirection() === 'asc' ? '▲' : '▼';
  }

  // --- Add ---

  toggleAdd(): void {
    this.editingId.set(null);
    this.adding.update((open) => !open);
  }

  onAddSave(draft: UserDraft): void {
    this.state.addUser(draft);
    this.adding.set(false);
  }

  onAddCancel(): void {
    this.adding.set(false);
  }

  // --- Edit ---

  startEdit(user: User): void {
    this.adding.set(false);
    this.editingId.set(user.id);
  }

  onEditSave(draft: UserDraft): void {
    const id = this.editingId();
    if (id !== null) {
      this.state.updateUser(id, draft);
    }
    this.editingId.set(null);
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  // --- Delete (confirm -> optimistic delete -> undo) ---

  askDelete(user: User): void {
    this.userToDelete.set(user);
  }

  confirmDelete(): void {
    const user = this.userToDelete();
    if (user) {
      // If the row being deleted was open for editing, close the editor.
      if (this.editingId() === user.id) {
        this.editingId.set(null);
      }
      this.state.deleteUser(user.id);
    }
    this.userToDelete.set(null);
  }

  cancelDelete(): void {
    this.userToDelete.set(null);
  }

  undoDelete(): void {
    this.state.undoDelete();
  }

  // --- Demo-only error toggle ---

  toggleSimulateError(enabled: boolean): void {
    this.simulateError.set(enabled);
    this.mock.simulateError = enabled;
    this.reload();
  }
}
