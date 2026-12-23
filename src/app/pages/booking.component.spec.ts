import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { BookingApi, PaymentApi, ResourceApi } from '../generated/api';
import { BookingComponent } from './booking.component';

describe('BookingComponent', () => {
  const resource = {
    id: 'resource-1',
    name: 'Suíte Jardim',
    type: 'ROOM',
    basePrice: 320,
    minStayDays: 1,
    maxStayDays: 14
  };
  let createBooking: jasmine.Spy;

  beforeEach(async () => {
    createBooking = jasmine.createSpy('createBooking').and.returnValue(of({
      id: 'booking-1',
      bookingCode: 'BK-2026-ABC123',
      status: 'PENDING',
      totalAmount: 320
    }));

    await TestBed.configureTestingModule({
      imports: [BookingComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'resource-1' } } }
        },
        { provide: ResourceApi, useValue: { getResourceById: () => of(resource) } },
        { provide: BookingApi, useValue: { createBooking } },
        {
          provide: PaymentApi,
          useValue: {
            getBookingPayment: () => throwError(() => new HttpErrorResponse({ status: 404 }))
          }
        },
        {
          provide: AuthService,
          useValue: {
            emailSnapshot: () => 'booking-customer@example.test',
            nameSnapshot: () => 'Marina Costa'
          }
        }
      ]
    }).compileComponents();
  });

  it('prefills the customer and estimates a valid stay', () => {
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startDate = '2026-12-20T14:00';
    component.endDate = '2026-12-22T11:00';

    expect(component.customerName).toBe('Marina Costa');
    expect(component.customerEmail).toBe('booking-customer@example.test');
    expect(component.billableDays).toBe(2);
    expect(component.estimatedTotal).toBe(640);
    expect(component.dateValidationError).toBeNull();
  });

  it('rejects invalid dates and stays outside the resource limits', () => {
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.startDate = '2026-12-20T14:00';
    component.endDate = '2026-12-20T13:00';
    expect(component.dateValidationError).toContain('posterior');

    component.endDate = '2026-12-21T11:00';
    component.resource = { ...resource, minStayDays: 2 };
    expect(component.dateValidationError).toContain('mínima');

    component.endDate = '2026-12-23T11:00';
    component.resource = { ...resource, maxStayDays: 2 };
    expect(component.dateValidationError).toContain('máxima');
    expect(component.estimatedTotal).toBeNull();
  });

  it('does not send a booking when the stay is invalid', () => {
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.startDate = '2026-12-20T14:00';
    component.endDate = '2026-12-20T13:00';

    component.createBooking();

    expect(createBooking).not.toHaveBeenCalled();
    expect(component.error).toContain('posterior');
  });

  it('submits the authenticated customer details for a valid stay', () => {
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.startDate = '2026-12-20T14:00';
    component.endDate = '2026-12-21T11:00';

    component.createBooking();

    expect(createBooking).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({
        customerName: 'Marina Costa',
        customerEmail: 'booking-customer@example.test',
        startDate: jasmine.any(String),
        endDate: jasmine.any(String)
      }),
      jasmine.any(String)
    );
    expect(component.booking?.bookingCode).toBe('BK-2026-ABC123');
  });

  it('explains unavailable dates and keeps the entered dates for correction', () => {
    createBooking.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { message: 'Conflito de disponibilidade.' }
    })));
    const fixture = TestBed.createComponent(BookingComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.startDate = '2026-12-20T14:00';
    component.endDate = '2026-12-21T11:00';

    component.createBooking();

    expect(component.error).toContain('não está disponível');
    expect(component.error).toContain('Conflito de disponibilidade.');
    expect(component.startDate).toBe('2026-12-20T14:00');
    expect(component.endDate).toBe('2026-12-21T11:00');
    expect(component.busy).toBeFalse();
  });
});
