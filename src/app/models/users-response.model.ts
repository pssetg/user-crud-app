import { Response } from '../core/servercomm.interface';
import { User } from './user.model';

/**
 * Response wrapper around a list of users.
 *
 * Used as the concrete `TRes` in `LoadData<UsersResponse>()`. It is a *class*
 * (not just an interface) because `Response` is a marker that must be
 * `implements`-ed, and because a real backend layer would typically deserialize
 * JSON into class instances that can carry helper methods / validation.
 */
export class UsersResponse implements Response {
  users: User[] = [];
}
