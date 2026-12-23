import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventApi, ProductApi, ResourceApi } from '../generated/api';
import { EventResponse, ProductResponse, ResourceResponse } from '../generated/api/model/models';
import { apiErrorMessage } from './api-error';

@Component({
  selector: 'app-explore',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero">
      <p class="eyebrow">Booking · espaços, eventos e experiências</p>
      <h1>Encontre seu próximo lugar.</h1>
      <p>Explore espaços disponíveis, acompanhe eventos e descubra o catálogo.</p>
    </section>

    @if (error) {
      <p class="notice notice-error" role="alert">{{ error }}</p>
    }

    <section class="section">
      <div class="section-heading">
        <div><p class="eyebrow">Hospedagens e espaços</p><h2>Reserve seu espaço</h2></div>
      </div>
      @if (loadingResources) {
        <p class="muted">Carregando espaços…</p>
      } @else if (resources.length === 0) {
        <p class="empty">Nenhum espaço disponível no momento.</p>
      } @else {
        <div class="grid">
          @for (resource of resources; track resource.id) {
            <article class="card">
              <span class="tag">{{ resource.type || 'Espaço' }}</span>
              <h3>{{ resource.name }}</h3>
              <p class="description">{{ resource.description || 'Consulte os detalhes para planejar sua estadia.' }}</p>
              <div class="meta"><span>Até {{ resource.capacity }} pessoas</span><strong>{{ currency(resource.basePrice) }} / diária</strong></div>
              @if (resource.id) {
                <a class="button" [routerLink]="['/booking', resource.id]">Reservar espaço</a>
              }
            </article>
          }
        </div>
      }
    </section>

    <section class="section">
      <div class="section-heading"><div><p class="eyebrow">Agenda</p><h2>Eventos públicos</h2></div></div>
      @if (loadingEvents) {
        <p class="muted">Carregando eventos…</p>
      } @else if (events.length === 0) {
        <p class="empty">Nenhum evento público disponível.</p>
      } @else {
        <div class="grid">
          @for (event of events; track event.id) {
            <article class="card">
              <span class="tag">{{ event.status || 'Evento' }}</span>
              <h3>{{ event.name }}</h3>
              <p class="description">{{ event.description || 'Confira a programação deste evento.' }}</p>
              <div class="meta"><span>{{ date(event.startTime) }}</span>
                <strong>{{ event.guestPayRequired ? 'Evento privado ou reserva de RSVP' : 'Ingressos disponíveis' }}</strong>
              </div>
              @if (event.id) {
                <a class="button" [routerLink]="['/event', event.id]">Ver ingressos</a>
              }
            </article>
          }
        </div>
      }
    </section>

    <section class="section">
      <div class="section-heading"><div><p class="eyebrow">Marketplace</p><h2>Produtos disponíveis</h2></div></div>
      @if (loadingProducts) {
        <p class="muted">Carregando produtos…</p>
      } @else if (products.length === 0) {
        <p class="empty">Nenhum produto disponível no momento.</p>
      } @else {
        <div class="grid">
          @for (product of products; track product.id) {
            <article class="card">
              <span class="tag">Estoque: {{ product.stockQuantity }}</span>
              <h3>{{ product.name }}</h3>
              <p class="description">{{ product.description || 'Produto disponível no catálogo.' }}</p>
              <div class="meta"><strong>{{ currency(product.price) }}</strong></div>
              <p class="muted small">Catálogo informativo: a API ainda não permite concluir compras de produtos.</p>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .hero { padding: 3.5rem; border-radius: 1.5rem; background: linear-gradient(120deg, #e4efe8, #faf3e9); }
    .hero h1 { max-width: 42rem; margin: .5rem 0 1rem; color: #14251e; font-size: clamp(2.4rem, 6vw, 4.5rem); line-height: 1.05; }
    .hero > p:last-child { max-width: 38rem; color: #52635b; font-size: 1.1rem; }
    .eyebrow { margin: 0; color: #60736a; font-size: .75rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .section { margin-top: 3.5rem; }
    .section-heading { display: flex; justify-content: space-between; align-items: end; margin-bottom: 1.25rem; }
    h2 { margin: .35rem 0 0; color: #14251e; font-size: 1.8rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; }
    .card { display: flex; min-height: 220px; flex-direction: column; padding: 1.35rem; border: 1px solid #e8e7e2; border-radius: 1rem; background: #fff; }
    .tag { align-self: flex-start; padding: .3rem .6rem; border-radius: 99px; background: #edf4ef; color: #174e3c; font-size: .75rem; font-weight: 700; }
    h3 { margin: .9rem 0 .4rem; color: #14251e; font-size: 1.2rem; }
    .description { min-height: 2.8rem; margin: 0 0 1rem; color: #66736c; line-height: 1.5; }
    .meta { display: flex; justify-content: space-between; gap: .6rem; margin-top: auto; color: #52635b; font-size: .85rem; }
    .meta strong { color: #174e3c; text-align: right; }
    .button { display: inline-block; margin-top: 1.1rem; padding: .7rem 1rem; border-radius: .65rem; background: #174e3c; color: #fff; font-weight: 700; text-align: center; text-decoration: none; }
    .muted, .empty { color: #66736c; }
    .small { margin-bottom: 0; font-size: .75rem; line-height: 1.4; }
    .notice-error { padding: .9rem 1rem; border-radius: .75rem; background: #fff1ed; color: #9c2f19; }
    @media (max-width: 600px) { .hero { padding: 2rem 1.4rem; } .meta { flex-direction: column; } .meta strong { text-align: left; } }
  `]
})
export class ExploreComponent implements OnInit {
  private readonly resourceApi = inject(ResourceApi);
  private readonly eventApi = inject(EventApi);
  private readonly productApi = inject(ProductApi);
  private readonly changeDetector = inject(ChangeDetectorRef);

  resources: ResourceResponse[] = [];
  events: EventResponse[] = [];
  products: ProductResponse[] = [];
  loadingResources = true;
  loadingEvents = true;
  loadingProducts = true;
  error = '';

  ngOnInit(): void {
    this.resourceApi.listResources().subscribe({
      next: (resources) => {
        this.resources = resources;
        this.loadingResources = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => { this.reportError(error); this.loadingResources = false; }
    });
    this.eventApi.listEvents().subscribe({
      next: (events) => {
        this.events = events;
        this.loadingEvents = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => { this.reportError(error); this.loadingEvents = false; }
    });
    this.productApi.listProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.loadingProducts = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => { this.reportError(error); this.loadingProducts = false; }
    });
  }

  currency(value?: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value ?? 0);
  }

  date(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Data a confirmar';
  }

  private reportError(error: unknown): void {
    console.error('Could not load catalog data.', error);
    this.error = apiErrorMessage(error, 'Não foi possível carregar os dados do catálogo.');
    this.changeDetector.markForCheck();
  }
}
