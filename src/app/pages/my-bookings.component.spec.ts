import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BookingApi, PaymentApi } from '../generated/api';
import { BookingResponse } from '../generated/api/model/models';
import { MyBookingsComponent } from './my-bookings.component';

describe('MyBookingsComponent', () => {
  it('loads the authenticated booking list and cancels an eligible booking', () => {
    const booking: BookingResponse = {
      id: 'booking-1',
      bookingCode: 'BK-2026-OWNED',
      bookingType: 'RESOURCE_STAY',
      status: 'PENDING',
      customerName: 'João',
      totalAmount: 125
    };
    const bookingApi = {
      listBookings: jasmine.createSpy('listBookings').and.returnValue(of([booking])),
      cancelBooking: jasmine.createSpy('cancelBooking').and.returnValue(of({ ...booking, status: 'CANCELED' }))
    };
    const paymentApi = {
      getBookingPayment: jasmine.createSpy('getBookingPayment').and.returnValue(of({
        id: 'payment-1',
        bookingId: 'booking-1',
        status: 'PENDING',
        pixCopyPaste: 'PIX-MVP:demo'
      })),
      createBookingPayment: jasmine.createSpy('createBookingPayment').and.returnValue(of({
        id: 'payment-1',
        bookingId: 'booking-1',
        status: 'PENDING',
        pixCopyPaste: 'PIX-MVP:demo'
      }))
    };

    TestBed.configureTestingModule({
      imports: [MyBookingsComponent],
      providers: [
        provideRouter([]),
        { provide: BookingApi, useValue: bookingApi },
        { provide: PaymentApi, useValue: paymentApi }
      ]
    });

    const fixture = TestBed.createComponent(MyBookingsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('BK-2026-OWNED');
    expect(fixture.nativeElement.textContent).toContain('125,00');

    const cancelButton = fixture.nativeElement.querySelector('.cancel-button') as HTMLButtonElement;
    cancelButton.click();
    fixture.detectChanges();

    expect(bookingApi.cancelBooking).toHaveBeenCalledOnceWith('booking-1');
    expect(fixture.nativeElement.textContent).toContain('CANCELED');
  });
});
