/**
 * Base marker interface for every "server response" class.
 *
 * It intentionally has no members — its only job is to act as a *type
 * constraint* (`TRes extends Response`) in {@link Servercomm.LoadData}. That
 * constraint guarantees the generic method can only be asked to produce types
 * that are explicitly declared as valid responses, instead of accepting `any`.
 *
 * NOTE: this is a project-domain type and is unrelated to the built-in DOM
 * `Response` (from `fetch`). We keep the name because the task specification
 * asks for it; the two never appear together in the same file.
 */
// An empty marker interface is exactly the intent here: it carries no members
// and exists only to constrain the generic `TRes` in `LoadData`.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Response {}

/**
 * Contract for "talking to a server".
 *
 * Components and state never depend on this interface directly — only the
 * repository layer does (see `UsersRepositoryService`). That keeps the rest of
 * the app unaware of *how* data is fetched, so swapping the mock for a real
 * HTTP backend touches exactly one provider line in `app.config.ts`.
 */
export interface Servercomm {
  /**
   * Loads a response payload from the "server".
   *
   * @typeParam TRes - the concrete response class expected by the caller.
   *   Constrained to {@link Response} so only declared response types are
   *   allowed. The caller decides the type (e.g. `LoadData<UsersResponse>()`),
   *   which is why the return type is generic rather than fixed.
   */
  LoadData<TRes extends Response>(): Promise<TRes>;
}
