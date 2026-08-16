# User CRUD App

A small production-quality Angular app for managing a list of users (create, edit,
delete) with search, sorting, and full loading-state handling. Data flows through a
generic "server" interface and is injected via Angular DI (an Injection Token) — a
real backend can be plugged in by changing a single line.

**Live demo:** https://user-crud-app-blush.vercel.app

## Stack

- **Angular 22** (standalone components, no NgModule), **zoneless** change detection
- **TypeScript** (strict mode, 0 `any`)
- **Angular Signals** (`signal` / `computed`) for state — not RxJS
- **Angular Reactive Forms** for validation
- Custom responsive UI with no third-party UI libraries
- **ESLint** + **Prettier** (pass with no warnings)
- Tests on **Vitest** (the built-in `@angular/build:unit-test` runner)

> Version note: the brief asks for "Angular 18+"; this project is built on the version
> current at development time, **22**. Differences from the Angular 18 era worth knowing:
> Angular 20+ is **zoneless** by default (no `zone.js`) and uses Vitest instead of Karma.
> File names are intentionally kept in the "classic" style (`*.service.ts`,
> `*.component.ts`), matching the structure in the brief, even though CLI 22 generates
> them without suffixes by default.

## Run

```bash
npm install
npm start          # ng serve → http://localhost:4200
```

Production build:

```bash
npm run build      # output in dist/user-crud-app/browser
```

## Tests, lint, format

```bash
npm test               # Vitest (watch); single run: npm test -- --watch=false
npm run lint           # ESLint (ng lint)
npm run format:check   # Prettier formatting check
npm run format         # auto-format
```

Test coverage:

- `UsersStateService` — load (success/error), `addUser`/`updateUser`, `isEmailTaken`
  (case-insensitive, excluding the current user), optimistic delete + Undo, timer-based
  finalization, and a regression test ensuring ids are never reused across delete/undo.
- `UserFormComponent` — an invalid email blocks Save, a duplicate email shows a clear
  error, a whitespace-only name is rejected, and a valid form emits a trimmed draft.

## Features

- Users table (ID, Name, Email, actions) with `@for` + `track user.id`
- **Inline editing**: click Edit → the row becomes a form (Enter to save, Esc to cancel,
  autofocus on the first field)
- **Add** via the same form above the list
- **Delete** via a custom accessible confirmation dialog (focus trap, Esc) +
  a **3-second Undo snackbar** (optimistic update)
- **Search** by name/email with a 300 ms debounce
- **Sorting** by clicking the Name/Email column header (with `aria-sort`)
- **Loading** (skeleton), **Error** (message + Retry), and **Empty**
  (empty / "no results") states
- Validation: `name` — required + maxLength(50); `email` — required + format + uniqueness
- Accessibility: `aria-label` on icon buttons, `label/for` association, focus trap in the dialog
- Responsive: on mobile the table collapses into cards (CSS media query)
- A demo "Simulate load error" toggle to preview the Error state
  (shown only in dev builds via `isDevMode()`; hidden in the production build)

## Architecture decisions

### Why an Injection Token (`SERVERCOMM_TOKEN`)

We inject the dependency **by interface** (`Servercomm`), not by a concrete class.
TypeScript interfaces are erased at compile time, so Angular DI has nothing to resolve
them by at runtime. An `InjectionToken` is a real runtime object that acts as that
identifier. Bonus: switching mock → real API is a single line in
[`app.config.ts`](src/app/app.config.ts) (`useExisting`/`useClass`) — components stay untouched.

### Why a separate Repository layer

[`UsersRepositoryService`](src/app/services/users-repository.service.ts) is the only place
that knows about `Servercomm` and `UsersResponse`. The state service works purely with
`User[]`. That is Single Responsibility: if the transport contract changes, edits touch
this one file only.

### Why Signals instead of RxJS

The app is zoneless, and signals integrate directly with change detection: reading a
signal in a template subscribes that view, and `.set()`/`.update()` re-renders exactly
the views that read it. No manual subscriptions, `async` pipes, or teardown. `computed`
values (e.g. `userCount`, the filtered/sorted list) recalculate automatically.

### Generic `LoadData<TRes extends Response>()`

[`servercomm.interface.ts`](src/app/core/servercomm.interface.ts) describes data loading as
a generic method constrained by the marker interface `Response`. This gives type safety:
the method can only return declared response types. In the mock, the cast goes through
`unknown` (the compiler cannot prove a match with an arbitrary `TRes`) — in a real server
this cast would be replaced by runtime validation/parsing of the response (e.g. a zod schema).

### Smart / Dumb components

- [`UsersListComponent`](src/app/components/users-list/users-list.component.ts) — smart:
  holds the UI state (what is being edited, search, sort) and calls the state service.
- [`UserRowComponent`](src/app/components/user-row/user-row.component.ts),
  [`UserFormComponent`](src/app/components/user-form/user-form.component.ts),
  [`ConfirmDialogComponent`](src/app/components/confirm-dialog/confirm-dialog.component.ts) —
  dumb (`OnPush`, signal inputs/outputs): they only render and emit events.

## Project structure

```
src/app/
  core/
    servercomm.interface.ts   # Response (marker) + Servercomm (generic LoadData)
    tokens.ts                 # SERVERCOMM_TOKEN
  models/
    user.model.ts             # User + UserDraft
    users-response.model.ts   # UsersResponse implements Response
  services/
    mock-servercomm.service.ts    # mock with delay + simulateError
    users-repository.service.ts   # the only holder of Servercomm knowledge
    users-state.service.ts        # signal-based state + CRUD + Undo
  components/
    users-list/               # smart container
    user-row/                 # dumb row (+ inline form)
    user-form/                # dumb add/edit form
    confirm-dialog/           # dumb dialog with focus trap
  shared/
    autofocus.directive.ts    # autofocus when entering edit mode
    validators.ts             # notBlank validator
  app.component.ts            # thin root shell
  app.config.ts               # SERVERCOMM_TOKEN provider
```

## Deployment (Vercel)

The repo already contains [`vercel.json`](vercel.json) (build command, output directory,
and SPA rewrites). The Vercel project is connected to this GitHub repo, so **every push to
`main` deploys automatically** — no manual step is required.

Manual production deploy (if ever needed):

```bash
npm install -g vercel   # if not already installed
vercel --prod
```

Output directory: `dist/user-crud-app/browser` (Angular 22 places the build in the
`browser` subfolder).

## Possible extensions

- Real backend: a new `HttpServercommService implements Servercomm` + swapping the provider
  in `app.config.ts` (the rest of the code stays the same)
- Pagination / server-side search and sorting (move it out of `computed` into the repository)
- Roles and permissions, guards, and routing
- Persistence of edits (data currently lives in session memory)
- An e2e test (Playwright) for the add → edit → delete scenario
