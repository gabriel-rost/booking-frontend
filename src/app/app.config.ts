import { APP_INITIALIZER, ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideAuth } from 'angular-auth-oidc-client';

import { routes } from './app.routes';
import { apiTokenInterceptor } from './auth/api-token.interceptor';
import { AuthService } from './auth/auth.service';
import { environment } from '../environments/environment';
import { BASE_PATH } from './generated/api/variables';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([apiTokenInterceptor])),
    { provide: BASE_PATH, useValue: environment.apiBaseUrl },
    provideAuth({
      config: {
        authority: environment.oidcAuthority,
        clientId: environment.oidcClientId,
        redirectUrl: window.location.origin,
        postLogoutRedirectUri: window.location.origin,
        responseType: 'code',
        scope: 'openid profile email offline_access',
        silentRenew: true,
        useRefreshToken: true
      }
    }),
    {
      provide: APP_INITIALIZER,
      useFactory: (auth: AuthService) => () => auth.initialize(),
      deps: [AuthService],
      multi: true
    }
  ]
};
