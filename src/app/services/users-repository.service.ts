import { Injectable, inject } from '@angular/core';
import { SERVERCOMM_TOKEN } from '../core/tokens';
import { User } from '../models/user.model';
import { UsersResponse } from '../models/users-response.model';

/**
 * Thin data-access layer between the state service and the transport.
 *
 * It is the *only* place in the app that knows about `Servercomm` and the
 * response wrapper. That isolation is deliberate (Single Responsibility):
 * - the state service deals purely with `User[]` and never sees `UsersResponse`;
 * - if the transport contract changes (new response shape, extra endpoints),
 *   the blast radius is this one file.
 */
@Injectable({ providedIn: 'root' })
export class UsersRepositoryService {
  /** Injected by interface via the token — see `tokens.ts` for the why. */
  private readonly servercomm = inject(SERVERCOMM_TOKEN);

  /**
   * Loads users and unwraps them from the transport response, so callers get a
   * plain `User[]` and stay decoupled from `UsersResponse`.
   */
  async loadUsers(): Promise<User[]> {
    const response = await this.servercomm.LoadData<UsersResponse>();
    return response.users;
  }
}
