import { Injectable } from '@angular/core';
import { Response, Servercomm } from '../core/servercomm.interface';
import { UsersResponse } from '../models/users-response.model';

/** Simulated network latency (ms) so loading/spinner states are visible. */
const NETWORK_DELAY_MS = 400;

/**
 * In-memory {@link Servercomm} implementation used in place of a real backend.
 *
 * Provided against `SERVERCOMM_TOKEN` in `app.config.ts`, so it is the single
 * swap point when a real API is introduced.
 */
@Injectable()
export class MockServercommService implements Servercomm {
  /**
   * When `true`, {@link LoadData} rejects instead of resolving. Lets us exercise
   * the UI's error state (message + Retry) without a real network failure.
   * Flip it in a provider override or from a debugging button.
   */
  simulateError = false;

  /** Canned dataset returned by the mock. */
  private readonly mockUsers = [
    { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' },
    { id: 2, name: 'Alan Turing', email: 'alan@example.com' },
    { id: 3, name: 'Grace Hopper', email: 'grace@example.com' },
    { id: 4, name: 'Linus Torvalds', email: 'linus@example.com' },
    { id: 5, name: 'Margaret Hamilton', email: 'margaret@example.com' },
  ];

  /**
   * Resolves with the mock payload after a short delay.
   *
   * @typeParam TRes - concrete response type requested by the caller
   *   (constrained to {@link Response}). Here we only know how to build a
   *   {@link UsersResponse}; a real server would branch on the requested type.
   */
  LoadData<TRes extends Response>(): Promise<TRes> {
    return new Promise<TRes>((resolve, reject) => {
      setTimeout(() => {
        if (this.simulateError) {
          reject(new Error('Simulated network error'));
          return;
        }

        const mockResponse = new UsersResponse();
        // Return copies, not references to our internal objects, so that
        // consumers mutating a user can never corrupt the mock's source of
        // truth — this mirrors how a real server hands back fresh data.
        mockResponse.users = this.mockUsers.map((user) => ({ ...user }));

        // The cast goes through `unknown` because the compiler cannot prove that
        // `UsersResponse` matches an arbitrary `TRes` — the caller picks `TRes`,
        // not us. In a real server this cast would be replaced by runtime
        // validation/parsing of the response (e.g. a zod schema) that *earns*
        // the type instead of asserting it.
        resolve(mockResponse as unknown as TRes);
      }, NETWORK_DELAY_MS);
    });
  }
}
