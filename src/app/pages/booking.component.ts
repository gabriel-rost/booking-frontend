import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BookingApi, PaymentApi, ResourceApi } from '../generated/api';
import { BookingResponse, CreateBookingRequest, PaymentResponse, ResourceResponse } from '../generated/api/model/models';
import { AuthService } from '../auth/auth.service';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <a class="back" routerLink="/">← Voltar ao catálogo</a>
    <section class="panel">
      <p class="eyebrow">Reserva de espaço</p>
      @if (resourceLoading) {
        <h1>Carregando espaço…</h1>
      } @else if (resource) {
        <h1>{{ resource.name }}</h1>
        <p class="muted">{{ resource.description }}</p>
        <p class="price">{{ currency(resource.basePrice) }} <span>/ diária</span></p>
      } @else {
        <h1>Nova reserva</h1>
      }

      @if (error) { <p class="notice" role="alert">{{ error }}</p> }

      @if (!booking) {
        <form #bookingForm="ngForm" (ngSubmit)="createBooking()">
          <div class="form-grid">
            <label>Nome completo<input name="customerName" [(ngModel)]="customerName" required maxlength="160" autocomplete="name"></label>
            <label>E-mail<input name="customerEmail" [(ngModel)]="customerEmail" required type="email" maxlength="254" autocomplete="email"></label>
            <label>Telefone (opcional)<input name="customerPhone" [(ngModel)]="customerPhone" type="tel" maxlength="32" autocomplete="tel"></label>
            <label>Documento (opcional)<input name="customerDocument" [(ngModel)]="customerDocument" maxlength="32"></label>
            <label>Check-in<input name="startDate" [(ngModel)]="startDate" type="datetime-local" required></label>
            <label>Check-out<input name="endDate" [(ngModel)]="endDate" type="datetime-local" required></label>
          </div>
          @if (resource) {
            <p class="muted stay-rules">
              Estadia mínima: {{ resource.minStayDays || 1 }} dia(s)
              @if (resource.maxStayDays) { · Máxima: {{ resource.maxStayDays }} dia(s) }
            </p>
          }
          @if (dateValidationError; as dateError) {
            <p class="notice" role="alert">{{ dateError }}</p>
          }
          @if (estimatedTotal !== null) {
            <p class="estimate">
              Estimativa para {{ billableDays }} diária(s):
              <strong>{{ currency(estimatedTotal) }}</strong>
              <span>· valor final confirmado pela API</span>
            </p>
          }
          <button class="primary-button" type="submit" [disabled]="busy || resourceLoading || !resource || bookingForm.invalid || !!dateValidationError">
            {{ busy ? 'Criando reserva…' : 'Criar reserva' }}
          </button>
        </form>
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
              <button class="secondary-button" type="button" (click)="copyPixCode()" [disabled]="!payment.pixCopyPaste">Copiar código</button>
              <button class="text-button" type="button" (click)="refreshPayment()" [disabled]="busy">Atualizar status</button>
            </div>
          }
        </div>
      }
      <p class="disclaimer">O PIX-MVP é demonstrativo e não inicia uma cobrança bancária real.</p>
    </section>
  `,
  styles: [`
    .back { color: #174e3c; font-weight: 700; text-decoration: none; }
    .panel { max-width: 760px; margin: 1.5rem auto; padding: clamp(1.3rem, 4vw, 2.5rem); border: 1px solid #e8e7e2; border-radius: 1rem; background: white; }
    .eyebrow { color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    h1 { margin: .4rem 0; color: #14251e; font-size: 2rem; }
    .muted, .disclaimer { color: #66736c; }
    .price { color: #174e3c; font-size: 1.4rem; font-weight: 800; }
    .price span { color: #66736c; font-size: .9rem; font-weight: 400; }
    .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin: 1.5rem 0; }
    label { display: grid; gap: .4rem; color: #34443c; font-size: .9rem; font-weight: 700; }
    input { width: 100%; box-sizing: border-box; padding: .75rem; border: 1px solid #d5dad6; border-radius: .55rem; font: inherit; }
    .stay-rules { margin: -.5rem 0 1rem; font-size: .85rem; }
    .estimate { padding: .9rem 1rem; border-radius: .6rem; background: #edf4ef; color: #174e3c; }
    .estimate strong { margin-left: .25rem; }
    .estimate span { color: #66736c; font-size: .8rem; }
    .primary-button, .secondary-button { margin-top: .5rem; padding: .75rem 1rem; border: 0; border-radius: .6rem; background: #174e3c; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .secondary-button { background: #e8efe9; color: #174e3c; text-decoration: none; }
    button:disabled { opacity: .55; cursor: wait; }
    .text-button { margin-left: .8rem; border: 0; background: transparent; color: #174e3c; font: inherit; cursor: pointer; }
    .result { margin-top: 1.5rem; padding: 1rem; border-radius: .8rem; background: #f5f8f5; }
    .payment { margin-top: 1.2rem; overflow-wrap: anywhere; }
    .notice { padding: .8rem; border-radius: .5rem; background: #fff1ed; color: #9c2f19; }
    .disclaimer { margin-top: 2rem; font-size: .8rem; }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
  `]
})
export class BookingComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly resourceApi = inject(ResourceApi);
  private readonly bookingApi = inject(BookingApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly auth = inject(AuthService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  resource: ResourceResponse | null = null;
  booking: BookingResponse | null = null;
  payment: PaymentResponse | null = null;
  resourceLoading = true;
  busy = false;
  error = '';
  customerName = '';
  customerEmail = '';
  customerPhone = '';
  customerDocument = '';
  startDate = '';
  endDate = '';
  private resourceId = '';
  private readonly bookingKey = crypto.randomUUID();
  private paymentKey = '';

  ngOnInit(): void {
    this.resourceId = this.route.snapshot.paramMap.get('resourceId') ?? '';
    this.customerEmail = this.auth.emailSnapshot() ?? '';
    this.customerName = this.auth.nameSnapshot() ?? '';
    this.resourceApi.getResourceById(this.resourceId).subscribe({
      next: (resource) => {
        this.resource = resource;
        this.resourceLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not load the selected resource.', error);
        this.error = apiErrorMessage(error, 'Não foi possível carregar este espaço.');
        this.resourceLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  get billableDays(): number | null {
    const days = this.calendarDays;
    return days === null ? null : Math.max(1, days);
  }

  get estimatedTotal(): number | null {
    if (this.dateValidationError || !this.resource || this.billableDays === null
      || this.resource.basePrice === undefined) {
      return null;
    }
    return this.resource.basePrice * this.billableDays;
  }

  get dateValidationError(): string | null {
    if (!this.startDate || !this.endDate) {
      return null;
    }

    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return 'Informe datas de check-in e check-out válidas.';
    }
    if (end <= start) {
      return 'O check-out precisa ser posterior ao check-in.';
    }

    const days = this.calendarDays;
    if (days === null) {
      return 'Não foi possível calcular a duração da estadia.';
    }
    if (this.resource?.type === 'ROOM' && days < 1) {
      return 'Acomodação exige pelo menos uma diária.';
    }

    const minimum = this.resource?.minStayDays ?? 1;
    if ((days > 0 && days < minimum) || (days === 0 && minimum > 1)) {
      return `A estadia mínima deste espaço é de ${minimum} dia(s).`;
    }

    const maximum = this.resource?.maxStayDays;
    if (maximum !== undefined && Math.max(1, days) > maximum) {
      return `A estadia máxima deste espaço é de ${maximum} dia(s).`;
    }

    return null;
  }

  createBooking(): void {
    if (this.busy || !this.resourceId) return;
    if (!this.resource || !this.customerName.trim() || !this.customerEmail.trim()
      || !this.startDate || !this.endDate) {
      this.error = 'Preencha seu nome, e-mail, check-in e check-out.';
      return;
    }
    if (this.dateValidationError) {
      this.error = this.dateValidationError;
      return;
    }

    this.error = '';
    this.busy = true;
    const request: CreateBookingRequest = {
      bookingType: CreateBookingRequest.BookingTypeEnum.ResourceStay,
      resourceId: this.resourceId,
      startDate: new Date(this.startDate).toISOString(),
      endDate: new Date(this.endDate).toISOString(),
      customerName: this.customerName.trim(),
      customerEmail: this.customerEmail.trim(),
      customerPhone: this.customerPhone.trim() || undefined,
      customerDocument: this.customerDocument.trim() || undefined
    };

    this.bookingApi.createBooking(request, this.bookingKey).subscribe({
      next: (booking) => {
        this.booking = booking;
        this.busy = false;
        this.loadExistingPayment();
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not create the booking.', error);
        this.error = this.bookingErrorMessage(error);
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  createPayment(): void {
    if (this.busy || !this.booking?.id) return;
    this.error = '';
    this.busy = true;
    this.paymentKey ||= crypto.randomUUID();
    this.paymentApi.createBookingPayment(this.booking.id, this.paymentKey).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not create the booking payment.', error);
        this.error = apiErrorMessage(error, 'Não foi possível gerar o pagamento.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  refreshPayment(): void {
    if (this.busy || !this.payment?.id) return;
    this.busy = true;
    this.paymentApi.getPaymentById(this.payment.id).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.busy = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error('Could not refresh the payment.', error);
        this.error = apiErrorMessage(error, 'Não foi possível atualizar o pagamento.');
        this.busy = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  async copyPixCode(): Promise<void> {
    if (!this.payment?.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(this.payment.pixCopyPaste);
    } catch (error) {
      console.error('Could not copy the PIX code.', error);
      this.error = 'Não foi possível copiar o código. Selecione e copie o texto manualmente.';
      this.changeDetector.markForCheck();
    }
  }

  private loadExistingPayment(): void {
    if (!this.booking?.id) return;
    this.paymentApi.getBookingPayment(this.booking.id).subscribe({
      next: (payment) => {
        this.payment = payment;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 404) {
          console.error('Could not load existing booking payment.', error);
        }
      }
    });
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }

  private get calendarDays(): number | null {
    if (!this.startDate || !this.endDate) {
      return null;
    }
    const start = calendarDateOrdinal(this.startDate);
    const end = calendarDateOrdinal(this.endDate);
    return start === null || end === null ? null : end - start;
  }

  private bookingErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;
      const detail = typeof message === 'string' && message.trim().length > 0
        ? message.trim()
        : null;
      if (error.status === 409) {
        return detail
          ? `Este espaço não está disponível para o período escolhido. ${detail}`
          : 'Este espaço não está disponível para o período escolhido. Selecione outras datas.';
      }
      if (detail) {
        return detail;
      }
    }
    return apiErrorMessage(error, 'Não foi possível criar a reserva. Verifique os dados e tente novamente.');
  }
}

function calendarDateOrdinal(value: string): number | null {
  const date = value.slice(0, 10).split('-').map(Number);
  if (date.length !== 3 || date.some(Number.isNaN)) {
    return null;
  }
  const [year, month, day] = date;
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day
    ? Math.floor(timestamp / 86_400_000)
    : null;
}
