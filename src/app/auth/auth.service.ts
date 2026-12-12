import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import { OidcSecurityService } from 'angular-auth-oidc-client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private accessToken = '';
  readonly initializationError = signal<string | null>(null);

  readonly isAuthenticated$ = this.oidc.isAuthenticated$.pipe(
    map((result) => result.isAuthenticated)
  );

  login(): void {
    this.oidc.authorize();
  }

  logout() {
    return this.oidc.logoff();
  }

  async initialize(): Promise<void> {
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
    const claims = this.tokenClaims();
    const realmAccess = claims?.['realm_access'];
    if (!isRecord(realmAccess)) {
      return false;
    }

    const roles = realmAccess['roles'];
    return Array.isArray(roles) && roles.some((candidate) => candidate === role);
  }

  emailSnapshot(): string | null {
    const email = this.tokenClaims()?.['email'];
    return typeof email === 'string' ? email : null;
  }

  isAuthenticatedSnapshot(): boolean {
    return this.accessToken.length > 0;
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
