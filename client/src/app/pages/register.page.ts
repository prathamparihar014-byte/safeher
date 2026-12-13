import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/components/icon.component';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  template: `
    <div class="min-h-screen bg-[#F5F2FA] dark:bg-[#09090B] text-[#1E1929] dark:text-[#F5F2FA] flex flex-col justify-between max-w-md mx-auto px-4 py-6 gap-5">
      <header class="flex items-center justify-between">
        <a
          routerLink="/login"
          aria-label="Back to sign in"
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

      <section class="flex flex-col gap-5">
        <div class="flex flex-col gap-1">
          <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">Welcome to SafeHer</h1>
          <p class="text-base text-[#3D4949] dark:text-[#A1A1AA]">
            Create your circle in seconds.
          </p>
        </div>

        <!-- Stitch 2._sign_up_login Choose your role -->
        <div class="flex flex-col gap-2">
          <span class="text-[13px] font-semibold text-[#3D4949] dark:text-[#A1A1AA]">Choose your role</span>
          <div class="grid grid-cols-1 gap-2">
            <button
              type="button"
              (click)="role.set('user')"
              class="p-4 rounded-3xl text-left flex items-center gap-4 transition-all"
              [class]="
                role() === 'user'
                  ? 'bg-[#D3F3F3]/60 dark:bg-[#0F8B8D]/25 border-2 border-[#006768] dark:border-[#72D6D8]'
                  : 'bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A]'
              "
            >
              <span class="w-12 h-12 rounded-full bg-[#006768] text-white dark:bg-[#72D6D8] dark:text-[#003738] inline-flex items-center justify-center shrink-0">
                <app-icon name="shield" cls="w-6 h-6" />
              </span>
              <div class="flex-1">
                <p class="font-['Plus_Jakarta_Sans'] text-[17px] font-semibold">I need protection</p>
                <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">Quick SOS, Safe Journey &amp; discreet tools</p>
              </div>
              @if (role() === 'user') {
                <app-icon name="check-circle-2" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8] shrink-0" />
              }
            </button>

            <button
              type="button"
              (click)="role.set('trusted')"
              class="p-4 rounded-3xl text-left flex items-center gap-4 transition-all"
              [class]="
                role() === 'trusted'
                  ? 'bg-[#D3F3F3]/60 dark:bg-[#0F8B8D]/25 border-2 border-[#006768] dark:border-[#72D6D8]'
                  : 'bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A]'
              "
            >
              <span class="w-12 h-12 rounded-full bg-[#E6D2FF] text-[#241638] dark:bg-[#27272A] dark:text-[#EDDCFF] inline-flex items-center justify-center shrink-0">
                <app-icon name="heart-handshake" cls="w-6 h-6" />
              </span>
              <div class="flex-1">
                <p class="font-['Plus_Jakarta_Sans'] text-[17px] font-semibold">I am a trusted person</p>
                <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">Receive alerts &amp; respond to loved ones</p>
              </div>
              @if (role() === 'trusted') {
                <app-icon name="check-circle-2" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8] shrink-0" />
              }
            </button>
          </div>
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

        <form (ngSubmit)="onSubmit()" class="flex flex-col gap-3.5">
          <label class="flex flex-col gap-1">
            <span class="text-[13px] font-semibold">Full Name</span>
            <input
              id="reg-name"
              name="name"
              type="text"
              required
              [(ngModel)]="name"
              placeholder="Ananya Verma"
              class="min-h-[48px] w-full px-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base"
            />
          </label>

          @if (authTab() === 'email') {
            <label class="flex flex-col gap-1">
              <span class="text-[13px] font-semibold">Email address</span>
              <div class="relative flex items-center">
                <span class="absolute left-4 text-[#3D4949] dark:text-[#A1A1AA] pointer-events-none flex items-center">
                  <app-icon name="mail" cls="w-5 h-5" />
                </span>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  [(ngModel)]="email"
                  placeholder="ananya@example.com"
                  class="min-h-[48px] w-full pl-12 pr-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base"
                />
              </div>
            </label>
          } @else {
            <label class="flex flex-col gap-1">
              <span class="text-[13px] font-semibold">Mobile number</span>
              <div class="relative flex items-center">
                <span class="absolute left-4 text-[#3D4949] dark:text-[#A1A1AA] pointer-events-none flex items-center">
                  <app-icon name="phone" cls="w-5 h-5" />
                </span>
                <input
                  id="reg-phone"
                  name="phone"
                  type="tel"
                  required
                  [(ngModel)]="phone"
                  placeholder="+919876543210"
                  class="min-h-[48px] w-full pl-12 pr-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base"
                />
              </div>
            </label>
          }

          <label class="flex flex-col gap-1">
            <span class="text-[13px] font-semibold">Password <span class="text-xs font-normal text-[#6D7979]">(min 8 chars)</span></span>
            <input
              id="reg-pw"
              name="password"
              type="password"
              required
              minlength="8"
              [(ngModel)]="password"
              placeholder="Create a strong password"
              class="min-h-[48px] w-full px-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-base"
            />
          </label>

          <button
            type="submit"
            [disabled]="submitting()"
            class="w-full min-h-[52px] px-6 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-['Plus_Jakarta_Sans'] font-semibold text-base shadow-sm inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 mt-1"
          >
            <span>{{ submitting() ? 'Creating account...' : 'Continue' }}</span>
            <app-icon name="arrow-right" cls="w-5 h-5" />
          </button>
        </form>

        <p class="text-center text-sm text-[#3D4949] dark:text-[#A1A1AA]">
          Already have an account?
          <a
            routerLink="/login"
            [queryParams]="redirect ? { redirect } : {}"
            class="font-semibold text-[#006768] dark:text-[#72D6D8] underline underline-offset-4 ml-1"
          >
            Sign in
          </a>
        </p>
      </section>

      <footer class="text-center">
        <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">
          End-to-end encrypted • Your location is never sold or shared without consent
        </p>
      </footer>
    </div>
  `,
})
export class RegisterPageComponent {
  auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  redirect = this.route.snapshot.queryParamMap.get('redirect') || '/';
  authTab = signal<'phone' | 'email'>('phone');
  role = signal<'user' | 'trusted'>(this.redirect.includes('/pair') ? 'trusted' : 'user');
  name = '';
  email = '';
  phone = '';
  password = '';
  submitting = signal(false);
  error = signal('');

  async onSubmit() {
    this.error.set('');
    const cleanEmail = this.authTab() === 'email' ? this.email.trim() : '';
    const cleanPhone = this.authTab() === 'phone' ? this.phone.trim().replace(/\s+/g, '') : '';
    if (!cleanEmail && !cleanPhone) {
      this.error.set('Please enter your ' + (this.authTab() === 'email' ? 'email address' : 'mobile number') + '.');
      return;
    }
    this.submitting.set(true);
    try {
      await this.auth.register({
        name: this.name.trim(),
        email: cleanEmail || undefined,
        phone: cleanPhone || undefined,
        password: this.password,
        role: this.role(),
      });
      sessionStorage.setItem('safeher_onboarded', '1');
      this.toast.show('Account created! Welcome to SafeHer.', 'success');
      this.router.navigateByUrl(this.redirect);
    } catch (err: any) {
      this.error.set(err?.error?.message || 'Registration failed. Please check your details.');
    } finally {
      this.submitting.set(false);
    }
  }
}
