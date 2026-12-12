import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { AuthService } from './auth.service';
import { adminGuard } from './admin.guard';
import { authenticatedGuard } from './authenticated.guard';

describe('authorization guards', () => {
  it('redirects unauthenticated customers to login', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated$: of(false) } }
      ]
    });

    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() =>
      authenticatedGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(await firstValueFrom(result as Observable<unknown>))
      .toEqual(router.createUrlTree(['/login']));
  });

  it('denies the admin route to authenticated customers without ADMIN', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isAuthenticated$: of(true), hasRole: () => false }
        }
      ]
    });

    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(await firstValueFrom(result as Observable<unknown>))
      .toEqual(router.createUrlTree(['/forbidden']));
  });
});
