import { InjectionToken } from '@angular/core';
import { Servercomm } from './servercomm.interface';

/**
 * DI token for the {@link Servercomm} implementation.
 *
 * Why a token instead of the usual `@Injectable({ providedIn: 'root' })` on a
 * class? Because we want to inject *by interface* (`Servercomm`), not by a
 * concrete class. TypeScript interfaces are erased during compilation to JS, so
 * at runtime Angular's DI has nothing to look the interface up by. An
 * `InjectionToken` is a real runtime object that serves as that missing
 * identifier.
 *
 * The payoff: to switch from the mock to a real API you change a single line in
 * `app.config.ts` (`useClass: MockServercommService` -> `useClass: HttpServercommService`).
 * No component or service that consumes the data needs to change.
 */
export const SERVERCOMM_TOKEN = new InjectionToken<Servercomm>('Servercomm');
