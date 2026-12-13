import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { SocketService } from './socket.service';

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'user' | 'trusted' | 'admin';
  language: 'en' | 'hi' | 'gu';
  theme: 'light' | 'dark';
  silentSos: boolean;
  medicalInfo?: {
    bloodGroup?: string;
    allergies?: string;
    conditions?: string;
    medications?: string;
    emergencyNotes?: string;
  };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private socketSvc = inject(SocketService);

  user = signal<UserProfile | null>(null);
  loading = signal<boolean>(true);
  theme = signal<'light' | 'dark'>(
    (localStorage.getItem('safeher_theme') as 'light' | 'dark') || 'light'
  );

  constructor() {
    this.applyTheme(this.theme());
  }

  applyTheme(theme: 'light' | 'dark') {
    localStorage.setItem('safeher_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    this.theme.set(theme);
  }

  async toggleTheme() {
    const next = this.theme() === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
    if (this.user()) {
      try {
        await firstValueFrom(this.http.patch('/api/users/me', { theme: next }));
      } catch {
        // non-blocking
      }
    }
  }

  async fetchSession() {
    this.loading.set(true);
    try {
      const res: any = await firstValueFrom(this.http.get('/api/auth/session'));
      if (res?.user?.theme) {
        this.applyTheme(res.user.theme);
      }
      this.user.set(res?.user || null);
    } catch {
      this.user.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async login(identifier: string, password: string): Promise<UserProfile> {
    this.socketSvc.disconnect();
    const res: any = await firstValueFrom(
      this.http.post('/api/auth/login', { identifier, password })
    );
    if (res.accessToken) localStorage.setItem('safeher_access_token', res.accessToken);
    if (res.refreshToken) localStorage.setItem('safeher_refresh_token', res.refreshToken);
    if (res.user?.theme) this.applyTheme(res.user.theme);
    this.user.set(res.user);
    return res.user;
  }

  async register(payload: {
    name: string;
    email?: string;
    phone?: string;
    password: string;
    role: 'user' | 'trusted';
  }): Promise<UserProfile> {
    this.socketSvc.disconnect();
    const res: any = await firstValueFrom(this.http.post('/api/auth/register', payload));
    if (res.accessToken) localStorage.setItem('safeher_access_token', res.accessToken);
    if (res.refreshToken) localStorage.setItem('safeher_refresh_token', res.refreshToken);
    if (res.user?.theme) this.applyTheme(res.user.theme);
    this.user.set(res.user);
    return res.user;
  }

  async logout() {
    const refreshToken = localStorage.getItem('safeher_refresh_token');
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', refreshToken ? { refreshToken } : {}));
    } finally {
      localStorage.removeItem('safeher_access_token');
      localStorage.removeItem('safeher_refresh_token');
      this.socketSvc.disconnect();
      this.user.set(null);
    }
  }

  setUser(user: UserProfile | null) {
    this.user.set(user);
  }
}
