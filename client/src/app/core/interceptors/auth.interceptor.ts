import { HttpInterceptorFn, HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { getApiBaseUrl } from '../utils/api-url';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const http = inject(HttpClient);
  const base = getApiBaseUrl();
  const isApi = req.url.startsWith('/api');
  const url = base && isApi ? `${base}${req.url}` : req.url;
  const accessToken = localStorage.getItem('safeher_access_token');
  const cloned = req.clone({
    url,
    withCredentials: true,
    ...(isApi && accessToken ? { setHeaders: { Authorization: `Bearer ${accessToken}` } } : {}),
  });

  return next(cloned).pipe(
    catchError((err) => {
      if (
        err.status === 401 &&
        !cloned.url.includes('/auth/login') &&
        !cloned.url.includes('/auth/register') &&
        !cloned.url.includes('/auth/refresh') &&
        !cloned.url.includes('/auth/session')
      ) {
        const refreshToken = localStorage.getItem('safeher_refresh_token');
        return http
          .post(`${base}/api/auth/refresh`, refreshToken ? { refreshToken } : {}, { withCredentials: true })
          .pipe(
            switchMap((res: any) => {
              if (res?.accessToken) localStorage.setItem('safeher_access_token', res.accessToken);
              if (res?.refreshToken) localStorage.setItem('safeher_refresh_token', res.refreshToken);
              const retried = cloned.clone({
                ...(res?.accessToken ? { setHeaders: { Authorization: `Bearer ${res.accessToken}` } } : {}),
              });
              return next(retried);
            }),
            catchError(() => throwError(() => err))
          );
      }
      return throwError(() => err);
    })
  );
};
