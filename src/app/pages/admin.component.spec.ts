import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import {
  BookingApi,
  EventApi,
  PaymentApi,
  ProductApi,
  ResourceApi,
  ResourceBlockApi,
  TicketCategoryApi
} from '../generated/api';
import { AdminComponent } from './admin.component';

describe('AdminComponent', () => {
  function setup(overrides: {
    eventApi?: Partial<EventApi>;
    ticketCategoryApi?: Partial<TicketCategoryApi>;
    productApi?: Partial<ProductApi>;
    resourceBlockApi?: Partial<ResourceBlockApi>;
  } = {}) {
    const event = {
      id: 'event-1',
      name: 'Evento persistido',
      status: 'PUBLISHED'
    };
    const listManagedEvents = jasmine.createSpy('listManagedEvents').and.returnValue(of([event]));
    const listManagedTicketCategories = jasmine.createSpy('listManagedTicketCategories').and.returnValue(of([{
      id: 'ticket-1',
      name: 'Inteira',
      price: 35,
      totalQuantity: 80,
      availableQuantity: 78
    }]));

    TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideRouter([]),
        { provide: ResourceApi, useValue: { listResources: () => of([]) } },
        { provide: ResourceBlockApi, useValue: { listResourceBlocks: () => of([]), ...overrides.resourceBlockApi } },
        { provide: ProductApi, useValue: { listProducts: () => of([]), ...overrides.productApi } },
        { provide: EventApi, useValue: {
          listManagedEvents,
          createEvent: () => of(event),
          publishEvent: () => of(event),
          ...overrides.eventApi
        } },
        { provide: TicketCategoryApi, useValue: {
          listManagedTicketCategories,
          createTicketCategory: () => of({ id: 'ticket-1' }),
          ...overrides.ticketCategoryApi
        } },
        { provide: BookingApi, useValue: {} },
        { provide: PaymentApi, useValue: {} }
      ]
    });

    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, listManagedEvents, listManagedTicketCategories };
  }

  it('loads persistent events and ticket categories after navigation', () => {
    const { fixture, listManagedEvents, listManagedTicketCategories } = setup();

    expect(listManagedEvents).toHaveBeenCalled();
    expect(listManagedTicketCategories).toHaveBeenCalledOnceWith('event-1');
    expect(fixture.nativeElement.textContent).toContain('Evento persistido');
  });

  it('reloads ticket categories after creating a new batch', () => {
    const { component, listManagedTicketCategories } = setup();
    listManagedTicketCategories.calls.reset();

    component.ticketForms['event-1'] = { name: 'VIP', price: 120, totalQuantity: 30 };
    component.createTicketCategory({ id: 'event-1', name: 'Evento persistido' });

    expect(listManagedTicketCategories).toHaveBeenCalledOnceWith('event-1');
    expect(component.success).toContain('Lote adicionado');
    expect(component.ticketForms['event-1'].name).toBe('');
  });

  it('updates event status after publishing and surfaces errors without masking', () => {
    const publishEvent = jasmine.createSpy('publishEvent').and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Acesso negado.' } }))
    );
    const { component } = setup({ eventApi: { publishEvent } });

    component.publishEvent({ id: 'event-1', name: 'Evento persistido', status: 'DRAFT' });

    expect(component.error).toContain('Acesso negado.');
    expect(component.success).toBe('');
  });

  it('keeps products and resource blocks synced after create and delete', () => {
    const createProduct = jasmine.createSpy('createProduct').and.returnValue(of({
      id: 'prod-1',
      name: 'Água',
      price: 5,
      stockQuantity: 10
    }));
    const createResourceBlock = jasmine.createSpy('createResourceBlock').and.returnValue(of({
      id: 'block-1',
      resourceId: 'res-1',
      reason: 'Manutenção'
    }));
    const deleteResourceBlock = jasmine.createSpy('deleteResourceBlock').and.returnValue(of(void 0));

    const { component } = setup({
      productApi: { createProduct },
      resourceBlockApi: { createResourceBlock, deleteResourceBlock }
    });

    component.productName = 'Água';
    component.productPrice = 5;
    component.productStock = 10;
    component.createProduct();

    expect(component.products.length).toBe(1);
    expect(component.productForms['prod-1']).toEqual({ price: 5, stockQuantity: 10 });

    component.blockResourceId = 'res-1';
    component.blockStart = '2026-12-24T09:00';
    component.blockEnd = '2026-12-24T18:00';
    component.blockReason = 'Manutenção';
    component.createResourceBlock();
    expect(component.blocks.length).toBe(1);

    component.deleteResourceBlock(component.blocks[0]);
    expect(component.blocks.length).toBe(0);
    expect(component.success).toBe('Bloqueio removido.');
  });
});
