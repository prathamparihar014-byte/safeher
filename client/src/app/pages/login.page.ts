import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/components/icon.component';
import { getApiBaseUrl, isNativeApp, setApiBaseUrl } from '../core/utils/api-url';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="min-h-screen bg-[#F5F2FA] dark:bg-[#09090B] text-[#1E1929] dark:text-[#F5F2FA] flex flex-col justify-between max-w-md mx-auto px-4 py-6 gap-6">
      <header class="flex items-center justify-between">
        <a
          routerLink="/onboarding"
          aria-label="Back to onboarding"
          class="w-11 h-11 rounded-full bg-white dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] inline-flex items-center justify-center"
        >
          <app-icon name="arrow-left" cls="w-5 h-5" />
        </a>
        <button
          type="button"
          (click)="auth.toggleTheme()"
          aria-label="Toggle theme"
          class="w-11 h-11 rounded-full bg-white dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] inline-flex items-center justify-center"
        >
          <app-icon [name]="auth.theme() === 'dark' ? 'sun' : 'moon'" cls="w-5 h-5" />
        </button>
      </header>

      <section class="flex flex-col gap-5 my-auto">
        <div class="flex flex-col gap-1">
          <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">Welcome to SafeHer</h1>
          <p class="text-base text-[#3D4949] dark:text-[#A1A1AA]">
            Your quiet safety companion. Sign in or create your circle in seconds.
          </p>
        </div>

        <!-- Phone / Email Toggle (Stitch 2._sign_up_login) -->
        <div class="p-1 rounded-full bg-[#EFE9F8] dark:bg-[#1C1C22] grid grid-cols-2 gap-1">
          <button
            type="button"
            (click)="authTab.set('phone')"
            class="min-h-[44px] rounded-full font-['Plus_Jakarta_Sans'] text-[13px] font-semibold transition-all"
            [class]="authTab() === 'phone' ? 'bg-white dark:bg-[#27272A] shadow-sm text-[#1E1929] dark:text-[#F5F2FA]' : 'text-[#3D4949] dark:text-[#A1A1AA]'"
          >
            Phone
          </button>
          <button
            type="button"
            (click)="authTab.set('email')"
            class="min-h-[44px] rounded-full font-['Plus_Jakarta_Sans'] text-[13px] font-semibold transition-all"
            [class]="authTab() === 'email' ? 'bg-white dark:bg-[#27272A] shadow-sm text-[#1E1929] dark:text-[#F5F2FA]' : 'text-[#3D4949] dark:text-[#A1A1AA]'"
          >
            Email
          </button>
        </div>

        @if (error()) {
          <div role="alert" class="rounded-2xl bg-[#FFD9DD] dark:bg-[#900036] border border-[#BD0049]/40 px-4 py-3 text-sm text-[#900036] dark:text-[#FFD9DD]">
            {{ error() }}
          </div>
        }

        <form (ngSubmit)="onSubmit()" class="flex flex-col gap-4">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold">{{ authTab() === 'phone' ? 'Mobile number' : 'Email address' }}</span>
            <div class="relative flex items-center">
              <span class="absolute left-4 text-[#3D4949] dark:text-[#A1A1AA] pointer-events-none flex items-center">
                <app-icon [name]="authTab() === 'phone' ? 'phone' : 'mail'" cls="w-5 h-5" />
              </span>
              <input
                id="login-id"
                name="identifier"
                [type]="authTab() === 'phone' ? 'tel' : 'email'"
                required
                [(ngModel)]="identifier"
                [placeholder]="authTab() === 'phone' ? '+91 98765 43210' : 'ananya@example.com'"
                class="min-h-[48px] w-full pl-12 pr-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base text-[#1E1929] dark:text-[#F5F2FA] placeholder-[#6D7979] dark:placeholder-[#71717A]"
              />
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold">Password</span>
            <div class="relative flex items-center">
              <span class="absolute left-4 text-[#3D4949] dark:text-[#A1A1AA] pointer-events-none flex items-center">
                <app-icon name="lock" cls="w-5 h-5" />
              </span>
              <input
                id="login-pw"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                required
                [(ngModel)]="password"
                placeholder="Enter your password"
                class="min-h-[48px] w-full pl-12 pr-16 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base text-[#1E1929] dark:text-[#F5F2FA] placeholder-[#6D7979] dark:placeholder-[#71717A]"
              />
              <button
                type="button"
                (click)="showPassword.set(!showPassword())"
                class="absolute right-3 text-xs font-semibold text-[#006768] dark:text-[#72D6D8] px-2 py-1"
              >
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
          </label>

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full min-h-[52px] px-6 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-['Plus_Jakarta_Sans'] font-semibold text-base shadow-sm inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
          >
            <span>{{ submitting() ? 'Signing in...' : 'Continue' }}</span>
            <app-icon name="arrow-right" cls="w-5 h-5" />
          </button>
        </form>

        <p class="text-center text-sm text-[#3D4949] dark:text-[#A1A1AA]">
          New to SafeHer?
          <a
            routerLink="/register"
            [queryParams]="redirect ? { redirect } : {}"
            class="font-semibold text-[#006768] dark:text-[#72D6D8] underline underline-offset-4 ml-1"
          >
            Create an account
          </a>
        </p>
      </section>

      <footer class="text-center space-y-2">
        <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">
          End-to-end encrypted • Your location is never sold or shared without consent
        </p>
        @if (nativeApp) {
          <div>
            <button
              type="button"
              (click)="showServerConfig.set(!showServerConfig())"
              class="text-xs font-medium text-[#006768] dark:text-[#72D6D8] underline underline-offset-4"
            >
              Server URL
            </button>
            @if (showServerConfig()) {
              <div class="mt-2 flex items-center gap-2 bg-white dark:bg-[#141418] border border-[#E5E0EC] dark:border-[#27272A] rounded-xl p-2">
                <input
                  type="url"
                  [(ngModel)]="serverUrl"
                  name="serverUrl"
                  placeholder="https://your-safeher-api.onrender.com"
                  class="flex-1 min-w-0 bg-transparent text-xs px-2 py-1.5 rounded-lg outline-none text-[#1E1929] dark:text-[#F5F2FA]"
                />
                <button
                  type="button"
                  (click)="saveServerUrl()"
                  class="px-3 py-1.5 rounded-lg bg-[#006768] text-white text-xs font-semibold shrink-0"
                >
                  Save
                </button>
              </div>
            }
          </div>
        }
      </footer>
    </div>
  `,
})
export class LoginPageComponent implements OnInit {
  auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  ngOnInit() {
    if (sessionStorage.getItem('safeher_onboarded') !== '1') {
      this.router.navigateByUrl('/onboarding', { replaceUrl: true });
    }
  }

  authTab = signal<'phone' | 'email'>('email');
  identifier = '';
  password = '';
  showPassword = signal(false);
  submitting = signal(false);
  error = signal('');
  redirect = this.route.snapshot.queryParamMap.get('redirect') || '/';
  nativeApp = isNativeApp();
  showServerConfig = signal(false);
  serverUrl = getApiBaseUrl();

  saveServerUrl() {
    const trimmed = this.serverUrl.trim();
    if (!trimmed) {
      this.toast.show('Please enter a valid server URL', 'error');
      return;
    }
    setApiBaseUrl(trimmed);
    this.serverUrl = getApiBaseUrl();
    this.showServerConfig.set(false);
    this.toast.show('Server URL updated', 'success');
  }

  async onSubmit() {
    this.error.set('');
    this.submitting.set(true);
    try {
      const cleanId =
        this.authTab() === 'phone'
          ? this.identifier.trim().replace(/\s+/g, '')
          : this.identifier.trim();
      await this.auth.login(cleanId, this.password);
      sessionStorage.setItem('safeher_onboarded', '1');
      this.toast.show('Welcome back to SafeHer', 'success');
      this.router.navigateByUrl(this.redirect);
    } catch (err: any) {
      this.error.set(err?.error?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      this.submitting.set(false);
    }
  }
}
