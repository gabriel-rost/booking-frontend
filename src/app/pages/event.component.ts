import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BookingApi, EventApi, PaymentApi, TicketCategoryApi } from '../generated/api';
import {
  BookingResponse,
  CreateBookingRequest,
  EventResponse,
  PaymentResponse,
  TicketCategoryResponse
} from '../generated/api/model/models';
import { AuthService } from '../auth/auth.service';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-event',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <a class="back" routerLink="/">← Voltar ao catálogo</a>
    <section class="panel">
      @if (loading) {
        <h1>Carregando evento…</h1>
      } @else if (event) {
        <p class="eyebrow">Compra de ingressos</p>
        <h1>{{ event.name }}</h1>
        <p class="muted">{{ event.description }}</p>
        <p class="muted">{{ date(event.startTime) }} — {{ date(event.endTime) }}</p>

        @if (error) { <p class="notice" role="alert">{{ error }}</p> }

        @if (!booking) {
          @if (categories.length === 0) {
            <p class="empty">Nenhum lote disponível para este evento.</p>
          } @else {
            <form (ngSubmit)="createTicketBooking()">
              <label>Nome completo
                <input name="customerName" [(ngModel)]="customerName" required maxlength="160" autocomplete="name">
              </label>
              <label>E-mail
                <input name="customerEmail" [(ngModel)]="customerEmail" required type="email" maxlength="254" autocomplete="email">
              </label>

              <label>Lote
                <select name="ticketCategoryId" [(ngModel)]="ticketCategoryId" required>
                  <option value="" disabled>Selecione um lote</option>
                  @for (category of categories; track category.id) {
                    <option [value]="category.id">
                      {{ category.name }} — {{ currency(category.price) }} · {{ category.availableQuantity }} disponíveis
                    </option>
                  }
                </select>
              </label>

              <label>Quantidade
                <input name="quantity" [(ngModel)]="quantity" type="number" min="1" [max]="maxQuantity" required>
              </label>

              @if (selectedCategory) {
                <p class="estimate">Total estimado: <strong>{{ currency((selectedCategory.price ?? 0) * quantity) }}</strong></p>
              }

              <button class="primary-button" type="submit" [disabled]="busy || !validPurchase">
                {{ busy ? 'Criando reserva…' : 'Comprar ingresso' }}
              </button>
            </form>
          }
        } @else {
          <div class="result">
            <h2>Reserva criada</h2>
            <p>Protocolo <strong>{{ booking.bookingCode || booking.id }}</strong> · status {{ booking.status }}</p>
            <p>Total: <strong>{{ currency(booking.totalAmount) }}</strong></p>
            <a class="secondary-button" routerLink="/my-bookings">Ver minhas reservas</a>
            @if (!payment) {
              <button class="primary-button" type="button" (click)="createPayment()" [disabled]="busy">
                {{ busy ? 'Gerando PIX…' : 'Gerar pagamento PIX' }}
              </button>
            } @else {
              <div class="payment">
                <h3>PIX · {{ payment.status }}</h3>
                <p>{{ payment.pixCopyPaste || 'Código PIX não disponível.' }}</p>
              </div>
            }
          </div>
        }
        <p class="disclaimer">O PIX-MVP é demonstrativo e não inicia uma cobrança bancária real.</p>
      } @else {
        <h1>Evento indisponível</h1>
        <p>O evento não está publicado ou não foi encontrado.</p>
      }
    </section>
  `,
  styles: [`
    .back { color: #174e3c; font-weight: 700; text-decoration: none; }
    .panel { max-width: 760px; margin: 1.5rem auto; padding: clamp(1.3rem, 4vw, 2.5rem); border: 1px solid #e8e7e2; border-radius: 1rem; background: white; }
    .eyebrow { color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: .4rem 0; color: #14251e; font-size: 2rem; }
    .muted, .disclaimer { color: #66736c; }
    form { display: grid; gap: 1rem; margin-top: 1.5rem; }
    label { display: grid; gap: .4rem; color: #34443c; font-size: .9rem; font-weight: 700; }
    input, select { width: 100%; box-sizing: border-box; padding: .75rem; border: 1px solid #d5dad6; border-radius: .55rem; font: inherit; }
    .estimate, .result, .payment { padding: 1rem; border-radius: .8rem; background: #f5f8f5; }
    .estimate strong { color: #174e3c; }
    .primary-button, .secondary-button { padding: .75rem 1rem; border: 0; border-radius: .6rem; background: #174e3c; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .secondary-button { background: #e8efe9; color: #174e3c; text-decoration: none; }
    button:disabled { opacity: .55; cursor: wait; }
    .notice { padding: .8rem; border-radius: .5rem; background: #fff1ed; color: #9c2f19; }
    .empty { padding: 1rem; border-radius: .6rem; background: #f5f8f5; color: #66736c; }
  `]
})
export class EventComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly eventApi = inject(EventApi);
  private readonly ticketCategoryApi = inject(TicketCategoryApi);
  private readonly bookingApi = inject(BookingApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly auth = inject(AuthService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  event: EventResponse | null = null;
  categories: TicketCategoryResponse[] = [];
  booking: BookingResponse | null = null;
  payment: PaymentResponse | null = null;
  loading = true;
  busy = false;
  error = '';
  customerName = '';
  customerEmail = '';
  ticketCategoryId = '';
  quantity = 1;
  private eventId = '';
  private readonly bookingKey = crypto.randomUUID();

  ngOnInit(): void {
    this.eventId = this.route.snapshot.paramMap.get('eventId') ?? '';
    this.customerName = this.auth.nameSnapshot() ?? '';
    this.customerEmail = this.auth.emailSnapshot() ?? '';
    this.eventApi.listEvents().subscribe({
      next: (events) => {
        this.event = events.find((candidate) => candidate.id === this.eventId) ?? null;
        if (!this.event) {
          this.loading = false;
          this.changeDetector.markForCheck();
          return;
        }
        this.ticketCategoryApi.listTicketCategories(this.eventId).subscribe({
          next: (categories) => {
            this.categories = categories;
            this.loading = false;
            this.changeDetector.markForCheck();
          },
          error: (error: unknown) => this.loadError(error)
        });
      },
      error: (error: unknown) => this.loadError(error)
    });
  }

  get selectedCategory(): TicketCategoryResponse | null {
    return this.categories.find((category) => category.id === this.ticketCategoryId) ?? null;
  }

  get maxQuantity(): number {
    return this.selectedCategory?.availableQuantity ?? 1;
  }

  get validPurchase(): boolean {
    return !!this.selectedCategory
      && this.quantity >= 1
      && this.quantity <= this.maxQuantity
      && !!this.customerName.trim()
      && !!this.customerEmail.trim();
  }

  createTicketBooking(): void {
    if (this.busy || !this.eventId || !this.validPurchase || !this.selectedCategory?.id) return;
    this.busy = true;
    this.error = '';
    const category = this.selectedCategory;
    const request: CreateBookingRequest = {
      bookingType: CreateBookingRequest.BookingTypeEnum.EventTicket,
      eventId: this.eventId,
      customerName: this.customerName.trim(),
      customerEmail: this.customerEmail.trim(),
      items: [{
        ticketCategoryId: category.id,
        itemName: category.name || 'Ingresso',
        quantity: this.quantity,
        unitPrice: category.price || 0
      }]
    };
    this.bookingApi.createBooking(request, this.bookingKey).subscribe({
      next: (booking) => {
        this.booking = booking;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.error = apiErrorMessage(error, 'Não foi possível criar a reserva do ingresso.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  createPayment(): void {
    if (this.busy || !this.booking?.id) return;
    this.busy = true;
    this.paymentApi.createBookingPayment(this.booking.id, crypto.randomUUID()).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.error = apiErrorMessage(error, 'Não foi possível gerar o pagamento.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  date(value?: string): string {
    return value
      ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
      : 'Data a confirmar';
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }

  private loadError(error: unknown): void {
    this.error = apiErrorMessage(error, 'Não foi possível carregar o evento e seus ingressos.');
    this.loading = false;
    this.changeDetector.markForCheck();
  }
}
