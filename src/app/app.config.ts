import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { SERVERCOMM_TOKEN } from './core/tokens';
import { MockServercommService } from './services/mock-servercomm.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Bind the Servercomm contract to its concrete implementation. This single
    // line is the seam between the app and its data source: swap the class here
    // (e.g. an HttpServercommService) to move from mock data to a real backend,
    // and nothing else in the app changes.
    { provide: SERVERCOMM_TOKEN, useClass: MockServercommService },
  ],
};
