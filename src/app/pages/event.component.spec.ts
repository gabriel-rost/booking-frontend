import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { BookingApi, EventApi, PaymentApi, TicketCategoryApi } from '../generated/api';
import { EventComponent } from './event.component';

describe('EventComponent', () => {
  it('loads categories and creates an event ticket booking', () => {
    const event = {
      id: 'event-1',
      name: 'Feira de Sabores',
      description: 'Evento público',
      status: 'PUBLISHED',
      startTime: '2026-12-20T14:00:00Z',
      endTime: '2026-12-20T20:00:00Z'
    };
    const category = {
      id: 'ticket-1',
      eventId: 'event-1',
      name: 'Ingresso inteiro',
      price: 35,
      availableQuantity: 10
    };
    const createBooking = jasmine.createSpy('createBooking').and.returnValue(of({
      id: 'booking-1',
      bookingCode: 'BK-2026-EVENT',
      bookingType: 'EVENT_TICKET',
      status: 'PENDING',
      totalAmount: 70
    }));

    TestBed.configureTestingModule({
      imports: [EventComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'event-1' } } } },
        { provide: EventApi, useValue: { listEvents: () => of([event]) } },
        { provide: TicketCategoryApi, useValue: { listTicketCategories: () => of([category]) } },
        { provide: BookingApi, useValue: { createBooking } },
        { provide: PaymentApi, useValue: { createBookingPayment: () => of({ id: 'payment-1', status: 'PENDING' }) } },
        { provide: AuthService, useValue: {
          nameSnapshot: () => 'Marina Costa',
          emailSnapshot: () => 'booking-customer@example.test'
        } }
      ]
    });

    const fixture = TestBed.createComponent(EventComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.ticketCategoryId = 'ticket-1';
    component.quantity = 2;
    expect(component.validPurchase).toBeTrue();

    component.createTicketBooking();

    expect(createBooking).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        bookingType: 'EVENT_TICKET',
        eventId: 'event-1',
        customerName: 'Marina Costa',
        customerEmail: 'booking-customer@example.test',
        items: [{
          ticketCategoryId: 'ticket-1',
          itemName: 'Ingresso inteiro',
          quantity: 2,
          unitPrice: 35
        }]
      }),
      jasmine.any(String)
    );
  });
});
