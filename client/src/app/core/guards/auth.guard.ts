import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.loading()) {
    await auth.fetchSession();
  }

  if (!auth.user()) {
    if (sessionStorage.getItem('safeher_onboarded') !== '1') {
      return router.createUrlTree(['/onboarding']);
    }
    return router.createUrlTree(['/login'], {
      queryParams: { redirect: state.url },
    });
  }
  return true;
};

export function roleGuard(roles: Array<'user' | 'trusted' | 'admin'>): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (auth.loading()) {
      await auth.fetchSession();
    }
    const u = auth.user();
    if (!u || !roles.includes(u.role)) {
      return router.createUrlTree(['/']);
    }
    return true;
  };
}
