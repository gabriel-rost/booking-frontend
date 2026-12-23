import { Routes } from '@angular/router';
import { adminGuard } from './auth/admin.guard';
import { authenticatedGuard } from './auth/authenticated.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/explore.component').then((module) => module.ExploreComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login.component').then((module) => module.LoginComponent)
  },
  {
    path: 'forbidden',
    loadComponent: () => import('./pages/forbidden.component').then((module) => module.ForbiddenComponent)
  },
  {
    path: 'booking/:resourceId',
    canActivate: [authenticatedGuard],
    loadComponent: () => import('./pages/booking.component').then((module) => module.BookingComponent)
  },
  {
    path: 'event/:eventId',
    canActivate: [authenticatedGuard],
    loadComponent: () => import('./pages/event.component').then((module) => module.EventComponent)
  },
  {
    path: 'my-bookings',
    canActivate: [authenticatedGuard],
    loadComponent: () => import('./pages/my-bookings.component').then((module) => module.MyBookingsComponent)
  },
  {
    path: 'invite/:inviteCode',
    loadComponent: () => import('./pages/invitation.component').then((module) => module.InvitationComponent)
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin.component').then((module) => module.AdminComponent)
  },
  { path: '**', redirectTo: '' }
];
