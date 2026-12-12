import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  it('reads Keycloak realm roles from the access token', async () => {
    const payload = btoa(JSON.stringify({
      realm_access: { roles: ['ADMIN', 'CUSTOMER'] },
      email: 'customer@example.com'
    }));
    const oidc = {
      isAuthenticated$: of({ isAuthenticated: true }),
      checkAuth: () => of({ isAuthenticated: true }),
      getAccessToken: () => of(`header.${payload}.signature`),
      authorize: () => undefined,
      logoff: () => of(undefined)
    };
    TestBed.configureTestingModule({
      providers: [{ provide: OidcSecurityService, useValue: oidc }]
    });

    const service = TestBed.inject(AuthService);
    await service.initialize();

    expect(service.isAuthenticatedSnapshot()).toBeTrue();
    expect(service.emailSnapshot()).toBe('customer@example.com');
    expect(service.hasRole('ADMIN')).toBeTrue();
    expect(service.hasRole('CUSTOMER')).toBeTrue();
  });

  it('rejects malformed or missing role claims', async () => {
    const oidc = {
      isAuthenticated$: of({ isAuthenticated: true }),
      checkAuth: () => of({ isAuthenticated: true }),
      getAccessToken: () => of('not-a-jwt'),
      authorize: () => undefined,
      logoff: () => of(undefined)
    };
    TestBed.configureTestingModule({
      providers: [{ provide: OidcSecurityService, useValue: oidc }]
    });

    const service = TestBed.inject(AuthService);
    await service.initialize();

    expect(service.isAuthenticatedSnapshot()).toBeTrue();
    expect(service.hasRole('ADMIN')).toBeFalse();
  });
});
