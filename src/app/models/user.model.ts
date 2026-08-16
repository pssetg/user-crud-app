/**
 * A single application user.
 *
 * `id` is assigned by the "server" (the mock here) and is treated as a stable,
 * immutable identity — it is what `@for (... ; track user.id)` uses to avoid
 * re-rendering rows, and what update/delete look records up by.
 */
export interface User {
  id: number;
  name: string;
  email: string;
}

/**
 * Shape of the editable fields of a user, i.e. everything the create/edit form
 * collects. Deliberately excludes `id`, because the id is never user-editable:
 * on create the state service assigns it, on edit it is preserved.
 */
export type UserDraft = Omit<User, 'id'>;
