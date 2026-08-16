import { TestBed } from '@angular/core/testing';
import { User } from '../models/user.model';
import { UsersRepositoryService } from './users-repository.service';
import { UsersStateService } from './users-state.service';

/**
 * Test double for the repository so the state service can be tested in
 * isolation, without the mock transport or its network delay.
 */
class FakeUsersRepository {
  shouldFail = false;
  data: User[] = [
    { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
    { id: 2, name: 'Alan Turing', email: 'alan@example.com' },
  ];

  loadUsers(): Promise<User[]> {
    if (this.shouldFail) {
      return Promise.reject(new Error('boom'));
    }
    // Return copies, like a real backend would.
    return Promise.resolve(this.data.map((u) => ({ ...u })));
  }
}

describe('UsersStateService', () => {
  let service: UsersStateService;
  let repo: FakeUsersRepository;

  beforeEach(() => {
    repo = new FakeUsersRepository();
    TestBed.configureTestingModule({
      providers: [UsersStateService, { provide: UsersRepositoryService, useValue: repo }],
    });
    service = TestBed.inject(UsersStateService);
  });

  describe('loadUsers', () => {
    it('populates users and clears loading/error on success', async () => {
      await service.loadUsers();

      expect(service.users().length).toBe(2);
      expect(service.userCount()).toBe(2);
      expect(service.loading()).toBe(false);
      expect(service.error()).toBeNull();
    });

    it('sets an error message on failure', async () => {
      repo.shouldFail = true;

      await service.loadUsers();

      expect(service.error()).toBeTruthy();
      expect(service.loading()).toBe(false);
    });
  });

  describe('addUser', () => {
    it('appends a user with the next free id', async () => {
      await service.loadUsers();

      service.addUser({ name: 'Grace Hopper', email: 'grace@example.com' });

      expect(service.userCount()).toBe(3);
      expect(service.users().at(-1)).toEqual({
        id: 3,
        name: 'Grace Hopper',
        email: 'grace@example.com',
      });
    });

    it('assigns id 1 when the list is empty', () => {
      service.addUser({ name: 'First', email: 'first@example.com' });

      expect(service.users()[0].id).toBe(1);
    });
  });

  describe('updateUser', () => {
    it('replaces the editable fields but keeps the id', async () => {
      await service.loadUsers();

      service.updateUser(1, { name: 'Ada L.', email: 'ada.new@example.com' });

      expect(service.users()[0]).toEqual({
        id: 1,
        name: 'Ada L.',
        email: 'ada.new@example.com',
      });
    });
  });

  describe('isEmailTaken', () => {
    beforeEach(async () => {
      await service.loadUsers();
    });

    it('is true for an existing email, case-insensitively', () => {
      expect(service.isEmailTaken('ADA@example.com')).toBe(true);
    });

    it('is false for a new email', () => {
      expect(service.isEmailTaken('new@example.com')).toBe(false);
    });

    it('ignores the excluded id (so a user keeps their own email)', () => {
      expect(service.isEmailTaken('ada@example.com', 1)).toBe(false);
      expect(service.isEmailTaken('ada@example.com', 2)).toBe(true);
    });
  });

  describe('deleteUser + undo', () => {
    beforeEach(async () => {
      await service.loadUsers();
      // Control the 3s undo timer deterministically.
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('removes the user optimistically and exposes it as pending', () => {
      service.deleteUser(1);

      expect(service.userCount()).toBe(1);
      expect(service.users().some((u) => u.id === 1)).toBe(false);
      expect(service.pendingDeletion()?.id).toBe(1);
    });

    it('finalizes the deletion after the undo window elapses', () => {
      service.deleteUser(1);

      vi.advanceTimersByTime(3000);

      expect(service.pendingDeletion()).toBeNull();
      expect(service.userCount()).toBe(1);
    });

    it('undo restores the user at its original position', () => {
      service.deleteUser(1); // remove the first user

      service.undoDelete();

      expect(service.pendingDeletion()).toBeNull();
      expect(service.userCount()).toBe(2);
      expect(service.users()[0].id).toBe(1); // back at index 0
    });

    it('deleting again finalizes the previous pending deletion', () => {
      service.deleteUser(1);
      service.deleteUser(2);

      // Only the second delete should still be undoable.
      expect(service.pendingDeletion()?.id).toBe(2);
      expect(service.userCount()).toBe(0);
    });

    it('does not reuse the id of a pending-deleted user when adding, then undoing', () => {
      // Regression for the id-collision bug: deleting user 2 removes it from the
      // list, so a max-based id would hand id 2 to the new user and clash once
      // Undo restores the original 2. The monotonic counter must avoid that.
      service.deleteUser(2); // list is now [1], user 2 is pending
      service.addUser({ name: 'New', email: 'new@example.com' });
      service.undoDelete(); // brings user 2 back

      const ids = service.users().map((u) => u.id);
      expect(service.userCount()).toBe(3);
      expect(new Set(ids).size).toBe(3); // every id is unique
      expect(ids).toContain(2); // the restored user is present
    });
  });
});
