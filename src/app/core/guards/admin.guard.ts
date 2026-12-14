import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of } from 'rxjs';

/**
 * Asks the backend whether the current user is an admin.
 * Non-admins are sent back to the dashboard.
 */
export const adminGuard: CanActivateFn = () => {
  const http = inject(HttpClient);
  const router = inject(Router);

  return http.get('http://localhost:3000/api/admin/me').pipe(
    map(() => true),
    catchError(() => of(router.createUrlTree(['/dashboard'])))
  );
};