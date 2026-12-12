import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="panel">
      <p class="eyebrow">Acesso restrito</p>
      <h1>Você não tem permissão para esta área</h1>
      <p>As permissões também são validadas pelo backend.</p>
      <a routerLink="/">Voltar ao início</a>
    </section>
  `,
  styles: [`
    .panel { max-width: 40rem; margin: 4rem auto; padding: 2rem; background: white; border-radius: 1rem; }
    .eyebrow { color: #b45309; font-size: .75rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
  `]
})
export class ForbiddenComponent {}
