import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

describe('AuthService', () => {
  const originalLocalAuth = environment.localAuth;

  afterEach(() => {
    sessionStorage.removeItem('booking.local-role');
    environment.localAuth = originalLocalAuth;
    TestBed.resetTestingModule();
  });

  it('reads Keycloak realm roles from the access token', async () => {
    environment.localAuth = false;
    const payload = btoa(JSON.stringify({
      realm_access: { roles: ['ADMIN', 'CUSTOMER'] },
      name: 'Cliente de Teste',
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
    expect(service.nameSnapshot()).toBe('Cliente de Teste');
    expect(service.emailSnapshot()).toBe('customer@example.com');
    expect(service.hasRole('ADMIN')).toBeTrue();
    expect(service.hasRole('CUSTOMER')).toBeTrue();
  });

  it('rejects malformed or missing role claims', async () => {
    environment.localAuth = false;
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

  it('restores a local account and exposes its token and role without OIDC', async () => {
    environment.localAuth = true;
    sessionStorage.setItem('booking.local-role', 'ADMIN');
    const oidc = {
      isAuthenticated$: of({ isAuthenticated: false }),
      checkAuth: () => of({ isAuthenticated: false }),
      getAccessToken: () => of(''),
      authorize: () => undefined,
      logoff: () => of(undefined)
    };
    TestBed.configureTestingModule({
      providers: [{ provide: OidcSecurityService, useValue: oidc }]
    });

    const service = TestBed.inject(AuthService);
    await service.initialize();

    expect(service.isAuthenticatedSnapshot()).toBeTrue();
    expect(service.nameSnapshot()).toBe('Alex Administrador');
    expect(service.emailSnapshot()).toBe('booking-admin@example.test');
    expect(service.hasRole('ADMIN')).toBeTrue();
    expect(service.accessTokenSnapshot()).toBe('booking-local-admin');
  });

  it('switches local accounts and clears the session on logout', () => {
    environment.localAuth = true;
    const oidc = {
      isAuthenticated$: of({ isAuthenticated: false }),
      checkAuth: () => of({ isAuthenticated: false }),
      getAccessToken: () => of(''),
      authorize: () => undefined,
      logoff: () => of(undefined)
    };
    TestBed.configureTestingModule({
      providers: [{ provide: OidcSecurityService, useValue: oidc }]
    });

    const service = TestBed.inject(AuthService);
    service.loginAs('CUSTOMER');

    expect(service.isAuthenticatedSnapshot()).toBeTrue();
    expect(service.nameSnapshot()).toBe('Marina Costa');
    expect(service.emailSnapshot()).toBe('booking-customer@example.test');
    expect(service.accessTokenSnapshot()).toBe('booking-local-customer');

    service.logout().subscribe();

    expect(service.isAuthenticatedSnapshot()).toBeFalse();
    expect(service.accessTokenSnapshot()).toBe('');
  });
});
