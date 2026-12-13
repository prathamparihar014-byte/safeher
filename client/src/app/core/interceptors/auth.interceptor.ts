import { HttpInterceptorFn, HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { getApiBaseUrl } from '../utils/api-url';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const http = inject(HttpClient);
  const base = getApiBaseUrl();
  const url = base && req.url.startsWith('/api') ? `${base}${req.url}` : req.url;
  const cloned = req.clone({ url, withCredentials: true });

  return next(cloned).pipe(
    catchError((err) => {
      if (
        err.status === 401 &&
        !cloned.url.includes('/auth/login') &&
        !cloned.url.includes('/auth/register') &&
        !cloned.url.includes('/auth/refresh') &&
        !cloned.url.includes('/auth/session')
      ) {
        return http.post(`${base}/api/auth/refresh`, {}, { withCredentials: true }).pipe(
          switchMap(() => next(cloned)),
          catchError(() => throwError(() => err))
        );
      }
      return throwError(() => err);
    })
  );
};
