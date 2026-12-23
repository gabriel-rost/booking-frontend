import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EventRsvpApi, PaymentApi } from '../generated/api';
import { CreateEventRsvpRequest, EventRsvpResponse, PaymentResponse, PrivateEventInvitationResponse } from '../generated/api/model/models';
import { AuthService } from '../auth/auth.service';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-invitation',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="panel">
      <p class="eyebrow">Convite privado</p>
      @if (loading) {
        <h1>Carregando convite…</h1>
      } @else if (invitation) {
        <h1>{{ invitation.name }}</h1>
        <p>{{ invitation.description || 'Você foi convidado para este evento.' }}</p>
        <p class="details">{{ date(invitation.startTime) }}</p>
        @if (invitation.guestPayRequired) {
          <p class="price">Ingresso: {{ currency(invitation.guestTicketPrice) }}</p>
        } @else {
          <p class="price">Entrada gratuita</p>
        }

        @if (error) { <p class="notice" role="alert">{{ error }}</p> }

        @if (!rsvp) {
          @if (invitation.guestPayRequired && !canPay) {
            <p class="notice">Para confirmar um RSVP pago, entre com uma conta CUSTOMER usando o e-mail associado a ela.</p>
            <button class="primary-button" type="button" (click)="login()">Entrar para confirmar RSVP pago</button>
          } @else if (invitation.guestPayRequired && !emailMatchesAccount) {
            <p class="notice">O e-mail informado precisa corresponder à conta CUSTOMER autenticada.</p>
          } @else {
            <form (ngSubmit)="confirmRsvp()">
              <label>Nome completo<input name="guestName" [(ngModel)]="guestName" required maxlength="160" autocomplete="name"></label>
              <label>E-mail<input name="guestEmail" [(ngModel)]="guestEmail" required type="email" maxlength="254" autocomplete="email"></label>
              <label>Telefone (opcional)<input name="guestPhone" [(ngModel)]="guestPhone" type="tel" maxlength="32" autocomplete="tel"></label>
              <label>Documento (opcional)<input name="guestDocument" [(ngModel)]="guestDocument" maxlength="32"></label>
              <button class="primary-button" type="submit" [disabled]="busy">{{ busy ? 'Enviando…' : 'Confirmar presença' }}</button>
            </form>
          }
        } @else {
          <div class="result">
            <h2>{{ rsvp.status === 'CONFIRMED' ? 'Presença confirmada' : 'RSVP registrado' }}</h2>
            <p>Status: <strong>{{ rsvp.status }}</strong></p>
            @if (rsvp.status === 'PENDING_PAYMENT' && !payment) {
              <button class="primary-button" type="button" (click)="createPayment()" [disabled]="busy">
                {{ busy ? 'Gerando PIX…' : 'Gerar pagamento PIX' }}
              </button>
            }
            @if (payment) {
              <h3>PIX · {{ payment.status }}</h3>
              <p class="pix-code">{{ payment.pixCopyPaste || 'Código PIX não disponível.' }}</p>
              <button class="secondary-button" type="button" (click)="copyPixCode()" [disabled]="!payment.pixCopyPaste">Copiar código</button>
              <button class="text-button" type="button" (click)="refreshPayment()" [disabled]="busy">Atualizar status</button>
            }
          </div>
        }
      } @else {
        <h1>Convite indisponível</h1>
        <p>Verifique o link recebido com o organizador do evento.</p>
        @if (error) { <p class="notice" role="alert">{{ error }}</p> }
      }
      <p class="disclaimer">O PIX-MVP é demonstrativo e não inicia uma cobrança bancária real.</p>
    </section>
  `,
  styles: [`
    .panel { max-width: 640px; margin: 2rem auto; padding: clamp(1.3rem, 4vw, 2.5rem); border: 1px solid #e8e7e2; border-radius: 1rem; background: white; }
    .eyebrow { color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: .4rem 0 1rem; color: #14251e; font-size: 2rem; }
    .details, .disclaimer { color: #66736c; }
    .price { color: #174e3c; font-weight: 800; }
    form { display: grid; gap: .9rem; margin-top: 1.4rem; }
    label { display: grid; gap: .4rem; color: #34443c; font-size: .9rem; font-weight: 700; }
    input { width: 100%; box-sizing: border-box; padding: .75rem; border: 1px solid #d5dad6; border-radius: .55rem; font: inherit; }
    .primary-button, .secondary-button { margin-top: .5rem; padding: .75rem 1rem; border: 0; border-radius: .6rem; background: #174e3c; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .secondary-button { background: #e8efe9; color: #174e3c; }
    button:disabled { opacity: .55; cursor: wait; }
    .text-button { margin-left: .8rem; border: 0; background: transparent; color: #174e3c; font: inherit; cursor: pointer; }
    .notice { padding: .8rem; border-radius: .5rem; background: #fff1ed; color: #9c2f19; }
    .result { margin-top: 1.5rem; padding: 1rem; border-radius: .8rem; background: #f5f8f5; }
    .pix-code { overflow-wrap: anywhere; }
    .disclaimer { margin-top: 2rem; font-size: .8rem; }
  `]
})
export class InvitationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly rsvpApi = inject(EventRsvpApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly auth = inject(AuthService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  invitation: PrivateEventInvitationResponse | null = null;
  rsvp: EventRsvpResponse | null = null;
  payment: PaymentResponse | null = null;
  loading = true;
  busy = false;
  error = '';
  guestName = '';
  guestEmail = '';
  guestPhone = '';
  guestDocument = '';
  private inviteCode = '';
  private paymentKey = '';
  private readonly rsvpSessionPrefix = 'booking.rsvp.';

  get canPay(): boolean {
    return this.auth.isAuthenticatedSnapshot() && this.auth.hasRole('CUSTOMER');
  }

  authEmail(): string | null {
    return this.auth.emailSnapshot();
  }

  get emailMatchesAccount(): boolean {
    const accountEmail = this.authEmail();
    return !this.guestEmail.trim()
      || !accountEmail
      || this.guestEmail.trim().toLowerCase() === accountEmail.toLowerCase();
  }

  ngOnInit(): void {
    this.inviteCode = this.route.snapshot.paramMap.get('inviteCode') ?? '';
    this.guestEmail = this.auth.emailSnapshot() ?? '';
    this.guestName = this.auth.nameSnapshot() ?? '';
    this.rsvpApi.getPrivateEventInvitation(this.inviteCode).subscribe({
      next: (invitation) => {
        this.invitation = invitation;
        this.loading = false;
        this.restoreRsvp();
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not load the event invitation.', error);
        this.error = apiErrorMessage(error, 'Não foi possível carregar o convite.');
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.error = 'Convite inválido, expirado ou indisponível.';
        }
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  login(): void {
    this.auth.login();
  }

  confirmRsvp(): void {
    if (this.busy || !this.inviteCode
      || (this.invitation?.guestPayRequired && (!this.canPay
        || this.guestEmail.trim().toLowerCase() !== (this.authEmail()?.toLowerCase() ?? '')))) return;
    if (!this.guestName.trim() || !this.guestEmail.trim()) {
      this.error = 'Informe nome e e-mail para confirmar o convite.';
      return;
    }
    this.error = '';
    this.busy = true;
    const request: CreateEventRsvpRequest = {
      guestName: this.guestName.trim(),
      guestEmail: this.guestEmail.trim(),
      guestPhone: this.guestPhone.trim() || undefined,
      guestDocument: this.guestDocument.trim() || undefined
    };

    this.rsvpApi.createPrivateEventRsvp(this.inviteCode, request).subscribe({
      next: (rsvp) => {
        this.rsvp = rsvp;
        if (rsvp.id) {
          sessionStorage.setItem(this.rsvpSessionKey(), JSON.stringify({
            id: rsvp.id,
            status: rsvp.status
          }));
        }
        this.busy = false;
        if (rsvp.status === 'PENDING_PAYMENT' && rsvp.id) {
          this.loadRsvpPayment(rsvp.id);
        }
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not confirm the event RSVP.', error);
        this.error = apiErrorMessage(error, 'Não foi possível confirmar a presença.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  createPayment(): void {
    if (this.busy || !this.rsvp?.id || !this.canPay) return;
    this.error = '';
    this.busy = true;
    this.paymentKey ||= crypto.randomUUID();
    this.paymentApi.createRsvpPayment(this.rsvp.id, this.paymentKey).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not create the RSVP payment.', error);
        this.error = apiErrorMessage(error, 'Não foi possível gerar o pagamento.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  refreshPayment(): void {
    if (this.busy || !this.rsvp?.id) return;
    this.busy = true;
    this.paymentApi.getRsvpPayment(this.rsvp.id).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not refresh the RSVP payment.', error);
        this.error = apiErrorMessage(error, 'Não foi possível atualizar o pagamento.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private restoreRsvp(): void {
    const saved = sessionStorage.getItem(this.rsvpSessionKey());
    if (!saved) return;
    try {
      const state = JSON.parse(saved) as { id: string; status: EventRsvpResponse.StatusEnum };
      if (!state.id) return;
      this.rsvp = { id: state.id, status: state.status };
      if (state.status === 'PENDING_PAYMENT') {
        this.loadRsvpPayment(state.id);
      }
    } catch (error) {
      console.error('Could not restore RSVP session.', error);
      sessionStorage.removeItem(this.rsvpSessionKey());
    }
  }

  private loadRsvpPayment(rsvpId: string): void {
    this.paymentApi.getRsvpPayment(rsvpId).subscribe({
      next: (payment) => {
        this.payment = payment;
        if (payment.status === 'APPROVED' && this.rsvp) {
          this.rsvp = { ...this.rsvp, status: 'CONFIRMED' };
          sessionStorage.setItem(this.rsvpSessionKey(), JSON.stringify({
            id: rsvpId,
            status: 'CONFIRMED'
          }));
        }
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 404) {
          console.error('Could not load RSVP payment.', error);
        }
      }
    });
  }

  private rsvpSessionKey(): string {
    return `${this.rsvpSessionPrefix}${this.inviteCode}`;
  }

  async copyPixCode(): Promise<void> {
    if (!this.payment?.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(this.payment.pixCopyPaste);
    } catch (error) {
      console.error('Could not copy the RSVP PIX code.', error);
      this.error = 'Não foi possível copiar o código. Selecione e copie o texto manualmente.';
      this.changeDetector.markForCheck();
    }
  }

  date(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(value)) : 'Data a confirmar';
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }
}
