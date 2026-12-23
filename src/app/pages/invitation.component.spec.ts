import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { EventRsvpApi, PaymentApi } from '../generated/api';
import { InvitationComponent } from './invitation.component';

describe('InvitationComponent', () => {
  afterEach(() => sessionStorage.clear());

  it('shows an invalid-invitation state for a 404 response', () => {
    TestBed.configureTestingModule({
      imports: [InvitationComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'invalid-code' } } } },
        { provide: EventRsvpApi, useValue: {
          getPrivateEventInvitation: () => throwError(() => new HttpErrorResponse({ status: 404 }))
        } },
        { provide: PaymentApi, useValue: {} },
        { provide: AuthService, useValue: {
          emailSnapshot: () => null,
          nameSnapshot: () => null,
          isAuthenticatedSnapshot: () => false,
          hasRole: () => false,
          login: () => undefined
        } }
      ]
    });

    const fixture = TestBed.createComponent(InvitationComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Convite indisponível');
    expect(fixture.nativeElement.textContent).toContain('Convite inválido');
  });

  it('requires the authenticated CUSTOMER email for paid RSVP', () => {
    TestBed.configureTestingModule({
      imports: [InvitationComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'paid-code' } } } },
        { provide: EventRsvpApi, useValue: {
          getPrivateEventInvitation: () => of({
            name: 'Evento privado',
            startTime: '2026-12-20T14:00:00Z',
            guestPayRequired: true,
            guestTicketPrice: 50
          })
        } },
        { provide: PaymentApi, useValue: {} },
        { provide: AuthService, useValue: {
          emailSnapshot: () => 'customer@example.test',
          nameSnapshot: () => 'Cliente',
          isAuthenticatedSnapshot: () => true,
          hasRole: (role: string) => role === 'CUSTOMER',
          login: () => undefined
        } }
      ]
    });

    const fixture = TestBed.createComponent(InvitationComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.guestEmail = 'other@example.test';
    fixture.detectChanges();

    expect(component.emailMatchesAccount).toBeFalse();
  });

  it('restores a pending RSVP and loads its payment after reload', () => {
    sessionStorage.setItem('booking.rsvp.paid-code', JSON.stringify({
      id: 'rsvp-1',
      status: 'PENDING_PAYMENT'
    }));
    const getRsvpPayment = jasmine.createSpy('getRsvpPayment').and.returnValue(of({
      id: 'payment-1',
      rsvpId: 'rsvp-1',
      status: 'PENDING',
      pixCopyPaste: 'PIX-MVP:rsvp'
    }));

    TestBed.configureTestingModule({
      imports: [InvitationComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'paid-code' } } } },
        { provide: EventRsvpApi, useValue: {
          getPrivateEventInvitation: () => of({
            name: 'Evento privado',
            startTime: '2026-12-20T14:00:00Z',
            guestPayRequired: true,
            guestTicketPrice: 50
          })
        } },
        { provide: PaymentApi, useValue: { getRsvpPayment } },
        { provide: AuthService, useValue: {
          emailSnapshot: () => 'customer@example.test',
          nameSnapshot: () => 'Cliente',
          isAuthenticatedSnapshot: () => true,
          hasRole: (role: string) => role === 'CUSTOMER',
          login: () => undefined
        } }
      ]
    });

    const fixture = TestBed.createComponent(InvitationComponent);
    fixture.detectChanges();

    expect(getRsvpPayment).toHaveBeenCalledOnceWith('rsvp-1');
    expect(fixture.nativeElement.textContent).toContain('PIX-MVP:rsvp');
  });
});
