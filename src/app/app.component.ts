import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth/auth.service';
import { environment } from '../environments/environment';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AsyncPipe, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly isAuthenticated$ = this.auth.isAuthenticated$;
  readonly isAdmin$ = this.isAuthenticated$.pipe(
    map((authenticated) => authenticated && this.auth.hasRole('ADMIN'))
  );
  readonly initializationError = this.auth.initializationError;
  readonly logoutError = signal<string | null>(null);

  login(): void {
    if (environment.localAuth) {
      void this.router.navigate(['/login']);
      return;
    }
    this.auth.login();
  }

  logout(): void {
    this.logoutError.set(null);
    this.auth.logout().subscribe({
      error: (error: unknown) => {
        console.error('Could not complete OIDC logout.', error);
        this.logoutError.set('Não foi possível encerrar a sessão. Tente novamente.');
      }
    });
  }
}
