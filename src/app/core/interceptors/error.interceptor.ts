import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { Router } from '@angular/router';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return next(req).pipe(
        catchError((error: HttpErrorResponse) => {
            if (error.status === 401) {
                authService.logout();
                if (!router.url.startsWith('/auth/login')) {
                    router.navigate(['/auth/login'], {
                        queryParams: { returnUrl: router.url }
                    });
                }
            }

            if (error.status === 403) {
                console.error('Access denied:', error.error?.error?.message ?? error.message);
            }

            if (error.status === 429) {
                console.warn('Rate limit reached (429):', error.error?.message ?? error.message);
            }

            return throwError(() => error);
        })
    );
};