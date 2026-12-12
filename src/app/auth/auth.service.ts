import { Injectable, inject, signal } from '@angular/core';
import { BehaviorSubject, firstValueFrom, map, of, throwError } from 'rxjs';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { environment } from '../../environments/environment';

type LocalRole = 'ADMIN' | 'CUSTOMER';

interface LocalAccount {
  role: LocalRole;
  name: string;
  email: string;
  accessToken: string;
}

const LOCAL_ACCOUNTS: Record<LocalRole, LocalAccount> = {
  ADMIN: {
    role: 'ADMIN',
    name: 'Alex Administrador',
    email: 'booking-admin@example.test',
    accessToken: 'booking-local-admin'
  },
  CUSTOMER: {
    role: 'CUSTOMER',
    name: 'Marina Costa',
    email: 'booking-customer@example.test',
    accessToken: 'booking-local-customer'
  }
};
const LOCAL_SESSION_KEY = 'booking.local-role';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private accessToken = '';
  private localAccount: LocalAccount | null = null;
  private readonly localAuthenticated = new BehaviorSubject(false);
  readonly initializationError = signal<string | null>(null);

  readonly isAuthenticated$ = environment.localAuth
    ? this.localAuthenticated.asObservable()
    : this.oidc.isAuthenticated$.pipe(map((result) => result.isAuthenticated));

  login(): void {
    if (environment.localAuth) {
      this.loginAs('CUSTOMER');
      return;
    }
    this.oidc.authorize();
  }

  loginAs(role: LocalRole): void {
    if (!environment.localAuth) {
      this.oidc.authorize();
      return;
    }

    try {
      sessionStorage.setItem(LOCAL_SESSION_KEY, role);
    } catch (error) {
      console.error('Could not persist the local development session.', error);
      this.initializationError.set('Não foi possível iniciar a sessão local.');
      return;
    }

    this.initializationError.set(null);
    this.localAccount = LOCAL_ACCOUNTS[role];
    this.localAuthenticated.next(true);
  }

  logout() {
    if (environment.localAuth) {
      try {
        sessionStorage.removeItem(LOCAL_SESSION_KEY);
      } catch (error) {
        console.error('Could not clear the local development session.', error);
        return throwError(() => error);
      }

      this.localAccount = null;
      this.localAuthenticated.next(false);
      return of(undefined);
    }
    return this.oidc.logoff();
  }

  async initialize(): Promise<void> {
    if (environment.localAuth) {
      try {
        const role = sessionStorage.getItem(LOCAL_SESSION_KEY);
        this.localAccount = role === 'ADMIN' || role === 'CUSTOMER'
          ? LOCAL_ACCOUNTS[role]
          : null;
        this.localAuthenticated.next(this.localAccount !== null);
      } catch (error) {
        console.error('Could not restore the local development session.', error);
        this.initializationError.set('Não foi possível restaurar a sessão local.');
      }
      return;
    }

    try {
      await firstValueFrom(this.oidc.checkAuth());
      this.oidc.getAccessToken().subscribe({
        next: (token) => { this.accessToken = token; },
        error: (error: unknown) => {
          console.error('Could not read the OIDC access token.', error);
          this.initializationError.set('Não foi possível carregar a sessão. Tente entrar novamente.');
        }
      });
    } catch (error) {
      console.error('Could not initialize OIDC authentication.', error);
      this.initializationError.set(
        'Não foi possível conectar ao Keycloak. Verifique se o servidor de identidade está em execução.'
      );
    }
  }

  hasRole(role: 'ADMIN' | 'CUSTOMER'): boolean {
    if (environment.localAuth) {
      return this.localAccount?.role === role;
    }

    const claims = this.tokenClaims();
    const realmAccess = claims?.['realm_access'];
    if (!isRecord(realmAccess)) {
      return false;
    }

    const roles = realmAccess['roles'];
    return Array.isArray(roles) && roles.some((candidate) => candidate === role);
  }

  emailSnapshot(): string | null {
    if (environment.localAuth) {
      return this.localAccount?.email ?? null;
    }

    const email = this.tokenClaims()?.['email'];
    return typeof email === 'string' ? email : null;
  }

  nameSnapshot(): string | null {
    if (environment.localAuth) {
      return this.localAccount?.name ?? null;
    }

    const claims = this.tokenClaims();
    const name = claims?.['name'];
    if (typeof name === 'string' && name.trim().length > 0) {
      return name;
    }

    const preferredUsername = claims?.['preferred_username'];
    return typeof preferredUsername === 'string' ? preferredUsername : null;
  }

  isAuthenticatedSnapshot(): boolean {
    if (environment.localAuth) {
      return this.localAccount !== null;
    }
    return this.accessToken.length > 0;
  }

  accessTokenSnapshot(): string {
    return environment.localAuth
      ? this.localAccount?.accessToken ?? ''
      : this.accessToken;
  }

  private tokenClaims(): Record<string, unknown> | null {
    const tokenParts = this.accessToken.split('.');
    if (tokenParts.length !== 3) return null;

    try {
      const base64 = tokenParts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload: unknown = JSON.parse(atob(base64));
      return isRecord(payload) ? payload : null;
    } catch {
      return null;
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
