import { Component, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  template: `
    <section class="panel">
      <p class="eyebrow">Área segura</p>
      <h1>Entre na sua conta</h1>
      @if (localAuthEnabled) {
        <p>Escolha uma conta local de teste. Não é necessário iniciar o Keycloak.</p>
        <button class="primary-button" type="button" (click)="loginAs('CUSTOMER')">Entrar como cliente</button>
        <button class="primary-button" type="button" (click)="loginAs('ADMIN')">Entrar como administrador</button>
      } @else {
        <p>O acesso é autenticado pelo Keycloak usando OpenID Connect.</p>
        <button class="primary-button" type="button" (click)="login()">Entrar</button>
      }
    </section>
  `,
  styles: [`
    .panel { max-width: 32rem; margin: 4rem auto; padding: 2rem; background: white; border-radius: 1rem; }
    .eyebrow { color: #64748b; font-size: .75rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: .4rem 0 1rem; }
    .primary-button { display: block; margin-top: 1rem; }
  `]
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  readonly localAuthEnabled = environment.localAuth;

  login(): void {
    this.auth.login();
  }

  loginAs(role: 'ADMIN' | 'CUSTOMER'): void {
    this.auth.loginAs(role);
  }
}
