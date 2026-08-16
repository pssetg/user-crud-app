import { Injectable, computed, inject, signal } from '@angular/core';
import { User, UserDraft } from '../models/user.model';
import { UsersRepositoryService } from './users-repository.service';

/** How long the Undo snackbar stays up after a delete, in ms. */
const UNDO_WINDOW_MS = 3000;

/** A delete that is shown in the Undo snackbar and can still be reverted. */
interface PendingDeletion {
  user: User;
  /** Original position, so Undo re-inserts the row exactly where it was. */
  index: number;
  /** Timer that finalizes the deletion; kept so Undo can cancel it. */
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Single source of truth for the users list and its async status.
 *
 * State is held in **signals** rather than RxJS `BehaviorSubject`s because the
 * app is zoneless (Angular 22 default) and signals integrate directly with
 * change detection: reading a signal in a template subscribes that view, and a
 * `.set()`/`.update()` re-renders exactly the views that read it — no manual
 * subscription bookkeeping, no `async` pipe, no teardown.
 */
@Injectable({ providedIn: 'root' })
export class UsersStateService {
  private readonly repository = inject(UsersRepositoryService);

  // --- Writable signals (private): only this service may mutate them. ---
  private readonly usersSignal = signal<User[]>([]);
  private readonly loadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly pendingDeletionSignal = signal<PendingDeletion | null>(null);

  /**
   * Monotonic id generator for session-created users. A running counter (rather
   * than `max(current ids) + 1`) is essential for correctness: during the Undo
   * window a deleted user is missing from the list, so a max-based id could
   * reuse that user's id and collide with them once Undo restores the row.
   * The counter never reuses a value, so ids stay unique across delete/undo/add.
   */
  private nextId = 1;

  // --- Read-only projections (public): consumers can read but not write, so
  //     the state can only ever change through the methods below. ---
  readonly users = this.usersSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  /** Derived count — recomputes automatically whenever the list changes. */
  readonly userCount = computed(() => this.usersSignal().length);

  /**
   * The user awaiting permanent deletion (drives the Undo snackbar), or `null`.
   * We expose only the `User`, not the internal timer/index bookkeeping.
   */
  readonly pendingDeletion = computed(() => this.pendingDeletionSignal()?.user ?? null);

  /**
   * Loads users from the repository, managing the loading/error lifecycle.
   * Safe to call again for "Retry" — it resets the error first.
   */
  async loadUsers(): Promise<void> {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
    try {
      const users = await this.repository.loadUsers();
      this.usersSignal.set(users);
      // Seed the id counter above every id the server returned, so freshly
      // added users never collide with loaded ones.
      this.nextId = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
    } catch {
      // We deliberately swallow the raw error and present a user-facing message;
      // the Retry button simply calls this method again. Clear the list too, so
      // the count badge doesn't show a stale number behind the error state.
      this.usersSignal.set([]);
      this.errorSignal.set('Failed to load users. Please try again.');
    } finally {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Adds a new user, assigning the next id from the monotonic counter.
   *
   * Ids are normally server-owned; since the mock has no persistence we mint
   * them locally. See {@link nextId} for why a counter (not `max + 1`) is used.
   */
  addUser(draft: UserDraft): void {
    const id = this.nextId++;
    this.usersSignal.update((users) => [...users, { id, ...draft }]);
  }

  /** Replaces the editable fields of an existing user (matched by id). */
  updateUser(id: number, draft: UserDraft): void {
    this.usersSignal.update((users) => users.map((u) => (u.id === id ? { ...u, ...draft } : u)));
  }

  /**
   * Optimistically removes a user and opens a {@link UNDO_WINDOW_MS} Undo window.
   *
   * The row disappears immediately (optimistic update) so the UI feels instant;
   * the actual "commit" is just letting the timer elapse. If another delete
   * happens while one is still pending, we finalize the previous one first so
   * there is never more than one snackbar in flight.
   */
  deleteUser(id: number): void {
    this.finalizePendingDeletion();

    const index = this.usersSignal().findIndex((u) => u.id === id);
    if (index === -1) {
      return;
    }
    const user = this.usersSignal()[index];

    // Optimistic removal from the visible list.
    this.usersSignal.update((users) => users.filter((u) => u.id !== id));

    const timer = setTimeout(() => this.finalizePendingDeletion(), UNDO_WINDOW_MS);
    this.pendingDeletionSignal.set({ user, index, timer });
  }

  /** Reverts the pending delete, re-inserting the row at its original spot. */
  undoDelete(): void {
    const pending = this.pendingDeletionSignal();
    if (!pending) {
      return;
    }
    clearTimeout(pending.timer);
    this.usersSignal.update((users) => {
      const restored = [...users];
      restored.splice(pending.index, 0, pending.user);
      return restored;
    });
    this.pendingDeletionSignal.set(null);
  }

  /**
   * Checks whether an email is already used by another user.
   *
   * @param email - candidate email (compared case-insensitively).
   * @param excludeId - id to ignore, so editing a user does not clash with
   *   their own current email.
   */
  isEmailTaken(email: string, excludeId?: number): boolean {
    const normalized = email.trim().toLowerCase();
    return this.usersSignal().some(
      (u) => u.id !== excludeId && u.email.toLowerCase() === normalized,
    );
  }

  /**
   * Commits a pending deletion (drops the Undo option). In the mock this only
   * clears the snackbar state; against a real backend this is where the DELETE
   * request would be fired.
   */
  private finalizePendingDeletion(): void {
    const pending = this.pendingDeletionSignal();
    if (!pending) {
      return;
    }
    clearTimeout(pending.timer);
    this.pendingDeletionSignal.set(null);
  }
}
