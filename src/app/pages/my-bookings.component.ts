import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BookingApi, PaymentApi } from '../generated/api';
import { BookingResponse, PaymentResponse } from '../generated/api/model/models';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-my-bookings',
  standalone: true,
  template: `
    <header class="heading">
      <div><p class="eyebrow">Área do cliente</p><h1>Minhas reservas</h1></div>
      <button class="secondary-button" type="button" (click)="loadBookings()" [disabled]="loading">Atualizar</button>
    </header>
    <p class="muted">A lista é filtrada pela identidade autenticada no servidor.</p>
    @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
    @if (message) { <p class="notice success" role="status">{{ message }}</p> }
    @if (loading) {
      <p class="muted">Carregando reservas…</p>
    } @else if (bookings.length === 0) {
      <section class="empty"><h2>Nenhuma reserva encontrada</h2><p>Suas reservas aparecerão aqui após a confirmação.</p></section>
    } @else {
      <div class="list">
        @for (booking of bookings; track booking.id) {
          <article class="card">
            <div class="card-heading">
              <div><span class="eyebrow">{{ booking.bookingType === 'RESOURCE_STAY' ? 'Reserva de espaço' : 'Ingresso de evento' }}</span>
                <h2>{{ booking.bookingCode || booking.id }}</h2></div>
              <span class="status">{{ booking.status }}</span>
            </div>
            <div class="details">
              @if (booking.startDate) { <p><strong>Início</strong> {{ date(booking.startDate) }}</p> }
              @if (booking.endDate) { <p><strong>Término</strong> {{ date(booking.endDate) }}</p> }
              <p><strong>Valor</strong> {{ currency(booking.totalAmount) }}</p>
              @if (booking.expiresAt && booking.status === 'PENDING') { <p><strong>Expira em</strong> {{ date(booking.expiresAt) }}</p> }
            </div>
            @if (booking.status === 'PENDING' && booking.id) {
              @if (payments[booking.id]) {
                <div class="payment">
                  <p><strong>PIX · {{ payments[booking.id].status }}</strong></p>
                  @if (payments[booking.id].pixCopyPaste) {
                    <p class="pix-code">{{ payments[booking.id].pixCopyPaste }}</p>
                    <button class="copy-button" type="button" (click)="copyPix(payments[booking.id])">Copiar código PIX</button>
                  }
                  <button class="secondary-button" type="button" (click)="refreshPayment(booking)" [disabled]="paymentBusyId === booking.id">
                    {{ paymentBusyId === booking.id ? 'Atualizando…' : 'Atualizar pagamento' }}
                  </button>
                </div>
              } @else {
                <button class="secondary-button" type="button" (click)="createPayment(booking)" [disabled]="paymentBusyId === booking.id">
                  {{ paymentBusyId === booking.id ? 'Gerando PIX…' : 'Gerar pagamento PIX' }}
                </button>
              }
            }
            @if (canCancel(booking)) {
              <button class="cancel-button" type="button" (click)="cancel(booking)" [disabled]="busyId === booking.id">
                {{ busyId === booking.id ? 'Cancelando…' : 'Cancelar reserva' }}
              </button>
            }
          </article>
        }
      </div>
    }
  `,
  styles: [`
    .heading { display: flex; justify-content: space-between; align-items: end; gap: 1rem; }
    h1 { margin: .35rem 0 0; color: #14251e; font-size: 2.2rem; }
    .eyebrow { margin: 0; color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .muted { color: #66736c; }
    .list { display: grid; gap: 1rem; margin-top: 1.5rem; }
    .card, .empty { padding: 1.4rem; border: 1px solid #e8e7e2; border-radius: 1rem; background: #fff; }
    .empty { margin-top: 1.5rem; }
    .card-heading { display: flex; justify-content: space-between; align-items: start; gap: 1rem; }
    h2 { margin: .4rem 0; color: #14251e; font-size: 1.25rem; }
    .status { padding: .35rem .7rem; border-radius: 99px; background: #edf4ef; color: #174e3c; font-size: .75rem; font-weight: 800; }
    .details { display: flex; flex-wrap: wrap; gap: .3rem 1.5rem; color: #52635b; }
    .details p { margin: .5rem 0; }
    .cancel-button { margin-top: .6rem; padding: .65rem .9rem; border: 1px solid #a8422d; border-radius: .55rem; background: #fff; color: #a8422d; font: inherit; font-weight: 700; cursor: pointer; }
    button:disabled { opacity: .55; cursor: wait; }
    .secondary-button { padding: .65rem .9rem; border: 0; border-radius: .55rem; background: #e8efe9; color: #174e3c; font: inherit; font-weight: 700; cursor: pointer; }
    .notice { padding: .8rem 1rem; border-radius: .6rem; }
    .error { background: #fff1ed; color: #9c2f19; }
    .success { background: #edf4ef; color: #174e3c; }
    .payment { margin-top: .8rem; padding: .8rem; border-radius: .6rem; background: #f5f8f5; }
    .pix-code { overflow-wrap: anywhere; font-size: .8rem; }
    .copy-button { margin-right: .5rem; padding: .55rem .75rem; border: 1px solid #174e3c; border-radius: .55rem; background: #fff; color: #174e3c; font: inherit; font-weight: 700; cursor: pointer; }
  `]
})
export class MyBookingsComponent implements OnInit {
  private readonly bookingApi = inject(BookingApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly changeDetector = inject(ChangeDetectorRef);

  bookings: BookingResponse[] = [];
  payments: Record<string, PaymentResponse> = {};
  loading = true;
  busyId: string | null = null;
  paymentBusyId: string | null = null;
  error = '';
  message = '';

  ngOnInit(): void {
    this.loadBookings();
  }

  loadBookings(): void {
    if (this.busyId) return;
    this.loading = true;
    this.error = '';
    this.bookingApi.listBookings().subscribe({
      next: (bookings) => {
        this.bookings = bookings;
        this.payments = {};
        this.loading = false;
        for (const booking of bookings) {
          if (booking.status === 'PENDING' && booking.id) {
            this.loadPayment(booking.id);
          }
        }
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not load customer bookings.', error);
        this.error = apiErrorMessage(error, 'Não foi possível carregar suas reservas.');
        this.loading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  cancel(booking: BookingResponse): void {
    if (!booking.id || this.busyId || !this.canCancel(booking)) return;
    this.error = '';
    this.message = '';
    this.busyId = booking.id;
    this.bookingApi.cancelBooking(booking.id).subscribe({
      next: (updated) => {
        this.bookings = this.bookings.map((item) => item.id === updated.id ? updated : item);
        this.busyId = null;
        this.message = 'Reserva cancelada.';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not cancel customer booking.', error);
        this.error = apiErrorMessage(error, 'Não foi possível cancelar a reserva.');
        this.busyId = null;
        this.changeDetector.markForCheck();
      }
    });
  }

  canCancel(booking: BookingResponse): boolean {
    return booking.status === 'PENDING' || booking.status === 'CONFIRMED';
  }

  createPayment(booking: BookingResponse): void {
    if (!booking.id || this.paymentBusyId) return;
    this.paymentBusyId = booking.id;
    this.error = '';
    this.paymentApi.createBookingPayment(booking.id, crypto.randomUUID()).subscribe({
      next: (payment) => {
        this.payments = { ...this.payments, [booking.id!]: payment };
        this.paymentBusyId = null;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.paymentBusyId = null;
        this.error = apiErrorMessage(error, 'Não foi possível gerar o pagamento PIX.');
        this.changeDetector.markForCheck();
      }
    });
  }

  refreshPayment(booking: BookingResponse): void {
    if (!booking.id || this.paymentBusyId) return;
    this.paymentBusyId = booking.id;
    this.error = '';
    this.loadPayment(booking.id, true);
  }

  async copyPix(payment: PaymentResponse): Promise<void> {
    if (!payment.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(payment.pixCopyPaste);
      this.message = 'Código PIX copiado.';
      this.changeDetector.markForCheck();
    } catch (error) {
      console.error('Could not copy PIX code.', error);
      this.error = 'Não foi possível copiar o código PIX.';
      this.changeDetector.markForCheck();
    }
  }

  private loadPayment(bookingId: string, refresh = false): void {
    this.paymentApi.getBookingPayment(bookingId).subscribe({
      next: (payment) => {
        this.payments = { ...this.payments, [bookingId]: payment };
        if (refresh) {
          this.message = 'Status do pagamento atualizado.';
        }
        this.paymentBusyId = null;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.paymentBusyId = null;
        if (!(error instanceof HttpErrorResponse) || error.status !== 404) {
          this.error = apiErrorMessage(error, 'Não foi possível consultar o pagamento.');
        }
        this.changeDetector.markForCheck();
      }
    });
  }

  date(value: string): string {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }
}
