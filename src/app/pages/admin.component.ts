import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BookingResponse, CreateEventRequest, CreateResourceBlockRequest, CreateResourceRequest, CreateTicketCategoryRequest, EventResponse, PaymentResponse, ProductResponse, ResourceBlockResponse, ResourceResponse, SaveProductRequest, TicketCategoryResponse } from '../generated/api/model/models';
import { BookingApi, EventApi, PaymentApi, ProductApi, ResourceApi, ResourceBlockApi, TicketCategoryApi } from '../generated/api';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule],
  template: `
    <header class="heading">
      <div><p class="eyebrow">Área administrativa</p><h1>Gestão do Booking</h1></div>
      <p>As operações são autorizadas pelo backend com o papel ADMIN.</p>
    </header>

    @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
    @if (success) { <p class="notice success" role="status">{{ success }}</p> }

    <section class="panel">
      <h2>Cadastrar espaço</h2>
      <form (ngSubmit)="createResource()">
        <div class="grid">
          <label>Nome<input name="resourceName" [(ngModel)]="resourceName" required maxlength="160"></label>
          <label>Tipo
            <select name="resourceType" [(ngModel)]="resourceType">
              <option value="ROOM">Quarto</option><option value="HALL">Salão</option>
              <option value="WAREHOUSE">Armazém</option><option value="OUTDOOR_AREA">Área externa</option>
            </select>
          </label>
          <label>Capacidade<input name="resourceCapacity" [(ngModel)]="resourceCapacity" type="number" min="1" required></label>
          <label>Preço base / diária (R$)<input name="resourcePrice" [(ngModel)]="resourcePrice" type="number" min="0" step=".01" required></label>
          <label>Estadia mínima (dias)<input name="minStayDays" [(ngModel)]="minStayDays" type="number" min="1"></label>
          <label>Estadia máxima (dias)<input name="maxStayDays" [(ngModel)]="maxStayDays" type="number" min="1"></label>
        </div>
        <label>Descrição<textarea name="resourceDescription" [(ngModel)]="resourceDescription" rows="2" maxlength="1000"></textarea></label>
        <button class="primary-button" type="submit" [disabled]="busy">{{ busy === 'resource' ? 'Salvando…' : 'Cadastrar espaço' }}</button>
      </form>
      <div class="records">
        <h3>Espaços cadastrados</h3>
        @for (resource of resources; track resource.id) { <p><strong>{{ resource.name }}</strong> · {{ resource.type }} · {{ resource.capacity }} pessoas</p> }
        @if (!resources.length) { <p class="muted">Nenhum espaço carregado.</p> }
      </div>
    </section>

    <section class="panel">
      <h2>Bloqueios de disponibilidade</h2>
      <label>Espaço
        <select name="blockResourceId" [(ngModel)]="blockResourceId" (ngModelChange)="loadResourceBlocks()">
          <option value="" disabled>Selecione um espaço</option>
          @for (resource of resources; track resource.id) { <option [value]="resource.id">{{ resource.name }}</option> }
        </select>
      </label>
      <form class="block-form" (ngSubmit)="createResourceBlock()">
        <div class="grid">
          <label>Início<input name="blockStart" [(ngModel)]="blockStart" type="datetime-local" required></label>
          <label>Término<input name="blockEnd" [(ngModel)]="blockEnd" type="datetime-local" required></label>
          <label>Motivo<input name="blockReason" [(ngModel)]="blockReason" required maxlength="250"></label>
        </div>
        <button class="primary-button" type="submit" [disabled]="busy || !blockResourceId">{{ busy === 'block' ? 'Salvando…' : 'Bloquear período' }}</button>
      </form>
      <div class="records">
        <h3>Bloqueios do espaço</h3>
        @for (block of blocks; track block.id) {
          <p>
            <strong>{{ block.reason }}</strong> · {{ date(block.startTime) }} — {{ date(block.endTime) }}
            @if (block.id && block.resourceId) {
              <button class="link-button" type="button" (click)="deleteResourceBlock(block)" [disabled]="busy">Remover bloqueio</button>
            }
          </p>
        }
        @if (!blocks.length) { <p class="muted">Nenhum bloqueio ativo para este espaço.</p> }
      </div>
    </section>

    <section class="panel">
      <h2>Criar evento</h2>
      <form (ngSubmit)="createEvent()">
        <div class="grid">
          <label>Nome<input name="eventName" [(ngModel)]="eventName" required maxlength="160"></label>
          <label>Espaço
            <select name="eventResourceId" [(ngModel)]="eventResourceId" required>
              <option value="" disabled>Selecione um espaço</option>
              @for (resource of resources; track resource.id) { <option [value]="resource.id">{{ resource.name }}</option> }
            </select>
          </label>
          <label>Tipo
            <select name="eventType" [(ngModel)]="eventType">
              <option value="PUBLIC_EVENT">Público</option><option value="PRIVATE_EVENT">Privado</option>
            </select>
          </label>
          <label>Início<input name="eventStart" [(ngModel)]="eventStart" type="datetime-local" required></label>
          <label>Término<input name="eventEnd" [(ngModel)]="eventEnd" type="datetime-local" required></label>
        </div>
        <label class="check"><input name="guestPayRequired" [(ngModel)]="guestPayRequired" type="checkbox"> RSVP com ingresso pago</label>
        @if (guestPayRequired) {
          <label>Preço do ingresso (R$)<input name="guestTicketPrice" [(ngModel)]="guestTicketPrice" type="number" min="0.01" step=".01" required></label>
        }
        <label>Descrição<textarea name="eventDescription" [(ngModel)]="eventDescription" rows="2" maxlength="1000"></textarea></label>
        <button class="primary-button" type="submit" [disabled]="busy || !resources.length">{{ busy === 'event' ? 'Salvando…' : 'Criar evento' }}</button>
      </form>

      <div class="records">
        <h3>Eventos cadastrados</h3>
        @for (event of events; track event.id) {
          <article class="event-record">
            <p><strong>{{ event.name }}</strong> · {{ event.status }}</p>
            @if (event.inviteCode) { <p>Link do convite: <a [href]="invitationLink(event.inviteCode)">{{ invitationLink(event.inviteCode) }}</a></p> }
            @if (event.id && event.status !== 'PUBLISHED') {
              <button class="secondary-button" type="button" (click)="publishEvent(event)" [disabled]="busy">Publicar evento</button>
            }
            @if (event.id) {
              @if (ticketCategories[event.id]?.length) {
                <p>Lotes:</p>
                @for (category of ticketCategories[event.id]; track category.id) {
                  <p><strong>{{ category.name }}</strong> · {{ currency(category.price) }} · {{ category.availableQuantity }}/{{ category.totalQuantity }} disponíveis</p>
                }
              }
              <form class="ticket-form" (ngSubmit)="createTicketCategory(event)">
                <h4>Criar lote de ingressos</h4>
                <label>Nome do lote<input [name]="'ticketName-' + event.id" [(ngModel)]="ticketForms[event.id].name" required maxlength="120"></label>
                <div class="grid">
                  <label>Preço (R$)<input [name]="'ticketPrice-' + event.id" [(ngModel)]="ticketForms[event.id].price" type="number" min="0" step=".01" required></label>
                  <label>Quantidade<input [name]="'ticketQuantity-' + event.id" [(ngModel)]="ticketForms[event.id].totalQuantity" type="number" min="1" required></label>
                </div>
                <button class="secondary-button" type="submit" [disabled]="busy">Adicionar lote</button>
              </form>
            }
          </article>
        }
        @if (!events.length) { <p class="muted">Nenhum evento cadastrado.</p> }
      </div>
    </section>

    <section class="panel">
      <h2>Consultar reserva e pagamento</h2>
      <div class="grid">
        <form (ngSubmit)="findBooking()">
          <label>ID da reserva<input name="bookingId" [(ngModel)]="bookingId" required></label>
          <button class="secondary-button" type="submit" [disabled]="busy">{{ busy === 'booking' ? 'Consultando…' : 'Consultar reserva' }}</button>
        </form>
        <form (ngSubmit)="findPayment()">
          <label>ID do pagamento<input name="paymentId" [(ngModel)]="paymentId" required></label>
          <button class="secondary-button" type="submit" [disabled]="busy">{{ busy === 'payment' ? 'Consultando…' : 'Consultar pagamento' }}</button>
        </form>
      </div>
      @if (managedBooking) {
        <article class="event-record">
          <h3>Reserva {{ managedBooking.bookingCode || managedBooking.id }}</h3>
          <p>{{ managedBooking.customerName }} · {{ managedBooking.status }} · {{ currency(managedBooking.totalAmount) }}</p>
          @if (managedBooking.startDate) { <p>{{ date(managedBooking.startDate) }} — {{ date(managedBooking.endDate) }}</p> }
          @if (canCancel(managedBooking) && managedBooking.id) {
            <button class="secondary-button" type="button" (click)="cancelManagedBooking()" [disabled]="busy">Cancelar reserva</button>
          }
        </article>
      }
      @if (managedPayment) {
        <article class="event-record">
          <h3>Pagamento · {{ managedPayment.status }}</h3>
          <p>{{ managedPayment.id }} · {{ currency(managedPayment.amount) }}</p>
          @if (managedPayment.bookingId) { <p>Reserva: {{ managedPayment.bookingId }}</p> }
          @if (managedPayment.rsvpId) { <p>RSVP: {{ managedPayment.rsvpId }}</p> }
        </article>
      }
    </section>

    <section class="panel">
      <h2>Cadastrar produto no catálogo</h2>
      <form (ngSubmit)="createProduct()">
        <div class="grid">
          <label>Nome<input name="productName" [(ngModel)]="productName" required maxlength="160"></label>
          <label>Preço (R$)<input name="productPrice" [(ngModel)]="productPrice" type="number" min="0" step=".01" required></label>
          <label>Quantidade em estoque<input name="productStock" [(ngModel)]="productStock" type="number" min="0" required></label>
        </div>
        <label>Descrição<textarea name="productDescription" [(ngModel)]="productDescription" rows="2" maxlength="1000"></textarea></label>
        <button class="primary-button" type="submit" [disabled]="busy">{{ busy === 'product' ? 'Salvando…' : 'Cadastrar produto' }}</button>
      </form>
      <div class="records">
        <h3>Produtos cadastrados</h3>
        @for (product of products; track product.id) {
          <article class="event-record">
            <p><strong>{{ product.name }}</strong> · {{ currency(product.price) }} · estoque {{ product.stockQuantity }}</p>
            @if (product.id && productForms[product.id]) {
              <form class="grid" (ngSubmit)="updateProduct(product)">
                <label>Preço atualizado<input [name]="'product-price-' + product.id" [(ngModel)]="productForms[product.id].price" type="number" min="0" step=".01" required></label>
                <label>Estoque atualizado<input [name]="'product-stock-' + product.id" [(ngModel)]="productForms[product.id].stockQuantity" type="number" min="0" required></label>
                <button class="secondary-button" type="submit" [disabled]="busy">Salvar preço e estoque</button>
              </form>
            }
          </article>
        }
        @if (!products.length) { <p class="muted">Nenhum produto carregado.</p> }
      </div>
    </section>
  `,
  styles: [`
    .heading { display: flex; justify-content: space-between; align-items: end; gap: 1rem; margin-bottom: 1.5rem; }
    h1 { margin: .35rem 0 0; color: #14251e; font-size: 2.2rem; }
    h2 { margin-top: 0; color: #14251e; }
    h3 { margin-bottom: .5rem; color: #34443c; }
    h4 { margin: 0 0 .75rem; }
    .eyebrow { margin: 0; color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .panel { margin: 1.25rem 0; padding: clamp(1.1rem, 3vw, 1.8rem); border: 1px solid #e8e7e2; border-radius: 1rem; background: #fff; }
    form { display: grid; gap: .9rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: .8rem; }
    label { display: grid; gap: .35rem; color: #34443c; font-size: .88rem; font-weight: 700; }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: .7rem; border: 1px solid #d5dad6; border-radius: .5rem; font: inherit; }
    .check { display: flex; align-items: center; gap: .55rem; }
    .check input { width: auto; }
    .primary-button, .secondary-button { justify-self: start; padding: .7rem 1rem; border: 0; border-radius: .6rem; background: #174e3c; color: white; font: inherit; font-weight: 700; cursor: pointer; }
    .secondary-button { background: #e8efe9; color: #174e3c; }
    button:disabled { opacity: .55; cursor: wait; }
    .records { margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid #e8e7e2; }
    .records p, .muted { color: #66736c; }
    .event-record { margin: .8rem 0; padding: 1rem; border-radius: .75rem; background: #f7f9f7; }
    .ticket-form { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #dce5de; }
    .block-form { margin-top: 1rem; }
    .link-button { margin-left: .5rem; border: 0; background: transparent; color: #a8422d; font: inherit; text-decoration: underline; cursor: pointer; }
    .notice { padding: .8rem 1rem; border-radius: .6rem; }
    .error { background: #fff1ed; color: #9c2f19; }
    .success { background: #edf4ef; color: #174e3c; }
    @media (max-width: 650px) { .heading { align-items: start; flex-direction: column; } }
  `]
})
export class AdminComponent implements OnInit {
  private readonly resourceApi = inject(ResourceApi);
  private readonly resourceBlockApi = inject(ResourceBlockApi);
  private readonly eventApi = inject(EventApi);
  private readonly ticketCategoryApi = inject(TicketCategoryApi);
  private readonly productApi = inject(ProductApi);
  private readonly bookingApi = inject(BookingApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly changeDetector = inject(ChangeDetectorRef);

  resources: ResourceResponse[] = [];
  blocks: ResourceBlockResponse[] = [];
  products: ProductResponse[] = [];
  events: EventResponse[] = [];
  ticketCategories: Record<string, TicketCategoryResponse[]> = {};
  ticketForms: Record<string, { name: string; price: number; totalQuantity: number }> = {};
  productForms: Record<string, { price: number; stockQuantity: number }> = {};
  managedBooking: BookingResponse | null = null;
  managedPayment: PaymentResponse | null = null;
  error = '';
  success = '';
  busy: '' | 'resource' | 'event' | 'product' | 'ticket' | 'publish' | 'block' | 'booking' | 'payment' = '';
  resourceName = '';
  resourceDescription = '';
  resourceType: CreateResourceRequest.TypeEnum = 'ROOM';
  resourceCapacity = 1;
  resourcePrice = 0;
  blockResourceId = '';
  blockStart = '';
  blockEnd = '';
  blockReason = '';
  minStayDays = 1;
  maxStayDays?: number;
  eventName = '';
  eventDescription = '';
  eventType: CreateEventRequest.EventTypeEnum = 'PUBLIC_EVENT';
  eventResourceId = '';
  eventStart = '';
  eventEnd = '';
  guestPayRequired = false;
  guestTicketPrice?: number;
  productName = '';
  productDescription = '';
  productPrice = 0;
  productStock = 0;
  bookingId = '';
  paymentId = '';

  ngOnInit(): void {
    this.resourceApi.listResources().subscribe({
      next: (resources) => {
        this.resources = resources;
        if (!this.blockResourceId && resources[0]?.id) {
          this.blockResourceId = resources[0].id;
          this.loadResourceBlocks();
        }
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportError(error, 'Não foi possível carregar os espaços.')
    });
    this.productApi.listProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.setProductForms(products);
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportError(error, 'Não foi possível carregar os produtos.')
    });
    this.loadManagedEvents();
  }

  loadManagedEvents(): void {
    this.eventApi.listManagedEvents().subscribe({
      next: (events) => {
        this.events = events;
        for (const event of events) {
          if (event.id) this.loadManagedTicketCategories(event.id);
        }
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportError(error, 'Não foi possível carregar os eventos.')
    });
  }

  loadManagedTicketCategories(eventId: string): void {
    this.ticketCategoryApi.listManagedTicketCategories(eventId).subscribe({
      next: (categories) => {
        this.ticketCategories = { ...this.ticketCategories, [eventId]: categories };
        this.ticketForms[eventId] ??= { name: 'Lote inicial', price: 0, totalQuantity: 1 };
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportError(error, 'Não foi possível carregar os lotes do evento.')
    });
  }

  createResource(): void {
    if (this.busy) return;
    this.run('resource', this.resourceApi.createResource({
      name: this.resourceName.trim(),
      description: this.resourceDescription.trim() || undefined,
      type: this.resourceType,
      capacity: Number(this.resourceCapacity),
      basePrice: Number(this.resourcePrice),
      minStayDays: Number(this.minStayDays),
      maxStayDays: this.maxStayDays ? Number(this.maxStayDays) : undefined
    }), (resource) => {
      this.resources = [...this.resources, resource];
      if (!this.blockResourceId && resource.id) {
        this.blockResourceId = resource.id;
        this.loadResourceBlocks();
      }
      this.resourceName = '';
      this.resourceDescription = '';
      this.success = 'Espaço cadastrado.';
    }, 'Não foi possível cadastrar o espaço.');
  }

  createEvent(): void {
    if (this.busy) return;
    const request: CreateEventRequest = {
      name: this.eventName.trim(),
      description: this.eventDescription.trim() || undefined,
      eventType: this.eventType,
      resourceId: this.eventResourceId,
      startTime: new Date(this.eventStart).toISOString(),
      endTime: new Date(this.eventEnd).toISOString(),
      guestPayRequired: this.guestPayRequired,
      guestTicketPrice: this.guestPayRequired ? Number(this.guestTicketPrice) : undefined
    };
    this.run('event', this.eventApi.createEvent(request), (event) => {
      this.events = [...this.events, event];
      if (event.id) this.ticketForms[event.id] = { name: 'Lote inicial', price: 0, totalQuantity: 1 };
      this.eventName = '';
      this.eventDescription = '';
      this.success = event.inviteCode
        ? `Evento criado. Link de convite: ${this.invitationLink(event.inviteCode)}`
        : 'Evento criado. Adicione um lote e publique-o quando estiver pronto.';
    }, 'Não foi possível criar o evento.');
  }

  createTicketCategory(event: EventResponse): void {
    if (this.busy || !event.id) return;
    const values = this.ticketForms[event.id];
    if (!values) return;
    const request: CreateTicketCategoryRequest = {
      name: values.name.trim(),
      price: Number(values.price),
      totalQuantity: Number(values.totalQuantity)
    };
    this.run('ticket', this.ticketCategoryApi.createTicketCategory(event.id, request), () => {
      this.success = `Lote adicionado ao evento ${event.name}.`;
      this.ticketForms[event.id!] = { ...values, name: '' };
      this.loadManagedTicketCategories(event.id!);
    }, 'Não foi possível criar o lote.');
  }

  publishEvent(event: EventResponse): void {
    if (this.busy || !event.id) return;
    this.run('publish', this.eventApi.publishEvent(event.id), (updated) => {
      this.events = this.events.map((candidate) => candidate.id === updated.id ? updated : candidate);
      this.success = `Evento ${updated.name} publicado.`;
    }, 'Não foi possível publicar o evento. Verifique se há capacidade e lotes suficientes.');
  }

  createProduct(): void {
    if (this.busy) return;
    const request: SaveProductRequest = {
      name: this.productName.trim(),
      description: this.productDescription.trim() || undefined,
      price: Number(this.productPrice),
      stockQuantity: Number(this.productStock)
    };
    this.run('product', this.productApi.createProduct(request), (product) => {
      this.products = [...this.products, product];
      this.setProductForms(this.products);
      this.productName = '';
      this.productDescription = '';
      this.success = 'Produto cadastrado no catálogo.';
    }, 'Não foi possível cadastrar o produto.');
  }

  loadResourceBlocks(): void {
    if (!this.blockResourceId) {
      this.blocks = [];
      return;
    }
    this.blocks = [];
    this.error = '';
    this.resourceBlockApi.listResourceBlocks(this.blockResourceId).subscribe({
      next: (blocks) => {
        this.blocks = blocks;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportError(error, 'Não foi possível carregar os bloqueios deste espaço.')
    });
  }

  createResourceBlock(): void {
    if (this.busy || !this.blockResourceId) return;
    const request: CreateResourceBlockRequest = {
      startTime: new Date(this.blockStart).toISOString(),
      endTime: new Date(this.blockEnd).toISOString(),
      reason: this.blockReason.trim()
    };
    this.run('block', this.resourceBlockApi.createResourceBlock(this.blockResourceId, request), (block) => {
      this.blocks = [...this.blocks, block];
      this.blockReason = '';
      this.success = 'Período bloqueado.';
    }, 'Não foi possível criar o bloqueio.');
  }

  deleteResourceBlock(block: ResourceBlockResponse): void {
    if (this.busy || !block.resourceId || !block.id) return;
    this.run('block', this.resourceBlockApi.deleteResourceBlock(block.resourceId, block.id), () => {
      this.blocks = this.blocks.filter((item) => item.id !== block.id);
      this.success = 'Bloqueio removido.';
    }, 'Não foi possível remover o bloqueio.');
  }

  findBooking(): void {
    if (this.busy || !this.bookingId.trim()) return;
    this.error = '';
    this.success = '';
    this.busy = 'booking';
    this.bookingApi.getBookingById(this.bookingId.trim()).subscribe({
      next: (booking) => {
        this.managedBooking = booking;
        this.busy = '';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.managedBooking = null;
        this.reportOperationError(error, 'booking', 'Não foi possível localizar a reserva.');
      }
    });
  }

  cancelManagedBooking(): void {
    if (this.busy || !this.managedBooking?.id || !this.canCancel(this.managedBooking)) return;
    this.busy = 'booking';
    this.bookingApi.cancelBooking(this.managedBooking.id).subscribe({
      next: (booking) => {
        this.managedBooking = booking;
        this.success = 'Reserva cancelada.';
        this.busy = '';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => this.reportOperationError(error, 'booking', 'Não foi possível cancelar a reserva.')
    });
  }

  findPayment(): void {
    if (this.busy || !this.paymentId.trim()) return;
    this.error = '';
    this.success = '';
    this.busy = 'payment';
    this.paymentApi.getPaymentById(this.paymentId.trim()).subscribe({
      next: (payment) => {
        this.managedPayment = payment;
        this.busy = '';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.managedPayment = null;
        this.reportOperationError(error, 'payment', 'Não foi possível localizar o pagamento.');
      }
    });
  }

  updateProduct(product: ProductResponse): void {
    if (this.busy || !product.id) return;
    const values = this.productForms[product.id];
    if (!values) return;
    const request: SaveProductRequest = {
      name: product.name ?? '',
      description: product.description,
      price: Number(values.price),
      stockQuantity: Number(values.stockQuantity)
    };
    this.run('product', this.productApi.updateProduct(product.id, request), (updated) => {
      this.products = this.products.map((item) => item.id === updated.id ? updated : item);
      this.setProductForms(this.products);
      this.success = `Produto ${updated.name} atualizado.`;
    }, 'Não foi possível atualizar o produto.');
  }

  canCancel(booking: BookingResponse): boolean {
    return booking.status === 'PENDING' || booking.status === 'CONFIRMED';
  }

  date(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Data não informada';
  }

  invitationLink(inviteCode: string): string {
    return `${location.origin}/invite/${encodeURIComponent(inviteCode)}`;
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }

  private run<T>(operation: 'resource' | 'event' | 'product' | 'ticket' | 'publish' | 'block', request: import('rxjs').Observable<T>, onSuccess: (value: T) => void, fallback: string): void {
    this.error = '';
    this.success = '';
    this.busy = operation;
    request.subscribe({
      next: (value) => {
        onSuccess(value);
        this.busy = '';
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        console.error(`Admin operation failed: ${operation}.`, error);
        this.error = apiErrorMessage(error, fallback);
        this.busy = '';
        this.changeDetector.markForCheck();
      }
    });
  }

  private reportError(error: unknown, fallback: string): void {
    console.error('Could not load admin data.', error);
    this.error = apiErrorMessage(error, fallback);
    this.changeDetector.markForCheck();
  }

  private reportOperationError(error: unknown, operation: 'booking' | 'payment', fallback: string): void {
    console.error(`Admin operation failed: ${operation}.`, error);
    this.error = apiErrorMessage(error, fallback);
    this.busy = '';
    this.changeDetector.markForCheck();
  }

  private setProductForms(products: ProductResponse[]): void {
    const forms: Record<string, { price: number; stockQuantity: number }> = {};
    for (const product of products) {
      if (product.id) {
        forms[product.id] = {
          price: product.price ?? 0,
          stockQuantity: product.stockQuantity ?? 0
        };
      }
    }
    this.productForms = forms;
  }
}
