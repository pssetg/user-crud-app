import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { SERVERCOMM_TOKEN } from './core/tokens';
import { MockServercommService } from './services/mock-servercomm.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Register the mock as a normal singleton...
    MockServercommService,
    // ...and bind the Servercomm contract to that same instance. This single
    // line is the seam between the app and its data source: swap the target
    // here (e.g. an HttpServercommService) to move from mock data to a real
    // backend, and nothing else in the app changes. `useExisting` (rather than
    // `useClass`) means both `SERVERCOMM_TOKEN` and `MockServercommService`
    // resolve to one shared object, so the demo-only "simulate error" toggle in
    // the UI and the repository's data flow act on the same instance.
    { provide: SERVERCOMM_TOKEN, useExisting: MockServercommService },
  ],
};
