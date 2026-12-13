import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SosSessionService } from '../../core/services/sos-session.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  template: `
    <!-- Global 5-Second 3x Power Press Countdown Modal -->
    @if (sos.powerCountdown() !== null) {
      <div class="fixed inset-0 z-[60] bg-[#241638]/80 backdrop-blur-md flex items-center justify-center p-4">
        <div class="bg-white dark:bg-[#141417] rounded-3xl p-6 max-w-sm w-full text-center space-y-4 border-2 border-[#E0245E] shadow-2xl">
          <div class="w-14 h-14 mx-auto rounded-full bg-[#FFD9DD] text-[#BD0049] flex items-center justify-center text-2xl animate-pulse">
            ⚡
          </div>
          <h3 class="text-xl font-bold text-[#1E1929] dark:text-[#F5F2FA]">3x Power Triggered</h3>
          <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">
            SOS will start automatically in
            <span class="font-mono font-extrabold text-[#E0245E] text-2xl mx-1">{{ sos.powerCountdown() }}s</span>
          </p>
          <div class="flex gap-3">
            <button
              type="button"
              (click)="sos.cancelPowerCountdown()"
              class="flex-1 min-h-[48px] rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              (click)="sos.confirmPowerSos()"
              class="flex-1 min-h-[48px] rounded-full bg-[#E0245E] text-white font-semibold text-sm"
            >
              Start SOS Now
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Global 10-Second Scream/Noise Countdown Modal -->
    @if (sos.noiseCountdown() !== null) {
      <div class="fixed inset-0 z-[60] bg-[#241638]/80 backdrop-blur-md flex items-center justify-center p-4">
        <div class="bg-white dark:bg-[#141417] rounded-3xl p-6 max-w-sm w-full text-center space-y-4 border-2 border-[#E0245E] shadow-2xl">
          <div class="w-14 h-14 mx-auto rounded-full bg-[#FFD9DD] text-[#BD0049] flex items-center justify-center text-2xl animate-bounce">
            🔊
          </div>
          <h3 class="text-xl font-bold text-[#1E1929] dark:text-[#F5F2FA]">Are you safe?</h3>
          <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">
            Loud noise detected. SOS starts in
            <span class="font-mono font-bold text-[#E0245E] text-lg">{{ sos.noiseCountdown() }}s</span>.
          </p>
          <div class="flex gap-3">
            <button
              type="button"
              (click)="sos.cancelNoiseCountdown()"
              class="flex-1 min-h-[48px] rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm"
            >
              I'm Safe
            </button>
            <button
              type="button"
              (click)="sos.confirmNoiseSos()"
              class="flex-1 min-h-[48px] rounded-full bg-[#E0245E] text-white font-semibold text-sm"
            >
              Start SOS
            </button>
          </div>
        </div>
      </div>
    }

    @if (decoyMode()) {
      <!-- Stitch 5. Silent SOS Calculator (1:1 Match) -->
      <div class="min-h-screen bg-[#F5F2FA] dark:bg-[#09090B] text-[#1E1929] dark:text-[#F5F2FA] flex flex-col justify-between max-w-md mx-auto px-4 py-6 gap-4">
        <header class="flex items-center justify-between">
          <span class="text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA]">Standard</span>
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[#E0245E]" [class.animate-pulse]="sos.activeAlert()" title="Silent SOS Indicator"></span>
            <button
              type="button"
              (click)="decoyMode.set(false)"
              class="text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] px-3 py-1 rounded-full hover:bg-[#EFE9F8] dark:hover:bg-[#1C1C22]"
            >
              Exit
            </button>
          </div>
        </header>

        <button
          type="button"
          (click)="onDecoyTap()"
          class="flex-1 flex flex-col justify-end items-end pb-4 px-2 gap-1 text-right w-full"
        >
          <p class="font-mono text-base text-[#3D4949] dark:text-[#A1A1AA] tabular-nums min-h-[24px]">{{ calcExpr() }}</p>
          <p class="font-['Plus_Jakarta_Sans'] text-[40px] leading-[48px] font-bold tracking-tight tabular-nums truncate max-w-full">{{ calcDisplay() }}</p>
        </button>

        <section class="grid grid-cols-4 gap-2" aria-label="Calculator keypad">
          @for (btn of calcButtons; track btn) {
            <button
              type="button"
              (click)="pressCalc(btn)"
              [attr.aria-label]="btn === '⌫' ? 'Backspace' : null"
              class="min-h-[68px] rounded-2xl font-['Plus_Jakarta_Sans'] text-[18px] font-semibold transition-transform active:scale-95 inline-flex items-center justify-center"
              [class]="
                btn === '='
                  ? 'bg-[#006768] text-white dark:bg-[#72D6D8] dark:text-[#003738]'
                  : ['÷', '×', '−', '+'].includes(btn)
                    ? 'bg-[#E6D2FF] text-[#241638] dark:bg-[#27272A] dark:text-[#EDDCFF]'
                    : ['AC', '( )', '%'].includes(btn)
                      ? 'bg-[#E7DFF4] text-[#1E1929] dark:bg-[#27272A] dark:text-[#F5F2FA]'
                      : 'bg-white text-[#1E1929] dark:bg-[#141417] dark:text-[#F5F2FA] border border-[#D7CFE6] dark:border-[#27272A]'
              "
            >
              @if (btn === '⌫') {
                <app-icon name="delete" cls="w-5 h-5" />
              } @else {
                {{ btn }}
              }
            </button>
          }
        </section>

        <p class="text-center text-xs text-[#3D4949] dark:text-[#A1A1AA]">
          Tip: Type 112= or tap display 3 times to return
        </p>
      </div>
    } @else {
      <div class="min-h-screen flex flex-col md:flex-row bg-[#F5F2FA] dark:bg-[#09090B] text-[#1E1929] dark:text-[#F5F2FA]">
        <!-- Tablet & Desktop Sidebar -->
        <aside class="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white/95 dark:bg-[#000000]/95 backdrop-blur-xl border-r border-[#D7CFE6] dark:border-[#27272A] p-5 justify-between">
          <div class="space-y-6">
            <div class="flex items-center gap-3 px-2">
              <div class="w-10 h-10 rounded-2xl bg-[#FAF8FD] dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-[#006768] dark:text-[#72D6D8] flex items-center justify-center shadow-sm">
                <app-icon name="safeher-logo" cls="w-6 h-6" />
              </div>
              <div>
                <h1 class="text-lg font-bold tracking-tight text-[#1E1929] dark:text-white font-['Plus_Jakarta_Sans']">SafeHer</h1>
                <span class="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#D3F3F3] text-[#002020] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8]">
                  {{ roleLabel() }}
                </span>
              </div>
            </div>

            <nav aria-label="Main navigation" class="space-y-1.5">
              @for (item of navItems(); track item.to) {
                <a
                  [routerLink]="item.to"
                  routerLinkActive="bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] font-semibold"
                  [routerLinkActiveOptions]="{ exact: item.to === '/' }"
                  class="flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium text-[#3D4949] dark:text-[#A1A1AA] hover:bg-[#EFE9F8] dark:hover:bg-[#1C1C22] transition-all"
                >
                  <app-icon [name]="item.icon" cls="w-5 h-5" />
                  <span>{{ i18n.t(item.key) }}</span>
                </a>
              }
            </nav>
          </div>

          <div class="space-y-2 pt-4 border-t border-[#D7CFE6] dark:border-[#27272A]">
            <button
              type="button"
              (click)="decoyMode.set(true)"
              class="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium text-[#3D4949] dark:text-[#A1A1AA] hover:bg-[#EFE9F8] dark:hover:bg-[#1C1C22]"
            >
              <app-icon name="calculator" cls="w-5 h-5" />
              <span>Calculator Mode</span>
            </button>
            <button
              type="button"
              (click)="auth.toggleTheme()"
              class="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium text-[#3D4949] dark:text-[#A1A1AA] hover:bg-[#EFE9F8] dark:hover:bg-[#1C1C22]"
            >
              <app-icon [name]="auth.theme() === 'dark' ? 'sun' : 'moon'" cls="w-5 h-5" />
              <span>{{ auth.theme() === 'dark' ? i18n.t('lightMode') : i18n.t('darkMode') }}</span>
            </button>
            <button
              type="button"
              (click)="onLogout()"
              class="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium text-[#BD0049] dark:text-[#FFB2BD] hover:bg-[#FFD9DD]/60 dark:hover:bg-[#900036]/40"
            >
              <app-icon name="log-out" cls="w-5 h-5" />
              <span>{{ i18n.t('signOut') }}</span>
            </button>
          </div>
        </aside>

        <!-- Mobile Top Header (Matches Desktop Header: SafeHer Shield+Heart Logo + SafeHer + Role Pill) -->
        <header class="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 pt-3.5 pb-2.5 pt-safe bg-[#F5F2FA]/95 dark:bg-[#09090B]/95 backdrop-blur-lg">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-[#FAF8FD] dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-[#006768] dark:text-[#72D6D8] flex items-center justify-center shadow-sm">
              <app-icon name="safeher-logo" cls="w-6 h-6" />
            </div>
            <div>
              <h1 class="text-lg font-bold tracking-tight text-[#1E1929] dark:text-white leading-tight font-['Plus_Jakarta_Sans']">SafeHer</h1>
              <span class="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#D3F3F3] text-[#002020] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8]">
                {{ roleLabel() }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="decoyMode.set(true)"
              aria-label="Switch to Silent Calculator Mode"
              title="Discreet Mode"
              class="w-11 h-11 rounded-full bg-white dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] inline-flex items-center justify-center text-[#1E1929] dark:text-[#F5F2FA]"
            >
              <app-icon name="calculator" cls="w-5 h-5" />
            </button>
            <button
              type="button"
              (click)="auth.toggleTheme()"
              aria-label="Toggle light or dark mode"
              class="w-11 h-11 rounded-full bg-white dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] inline-flex items-center justify-center text-[#1E1929] dark:text-[#F5F2FA]"
            >
              <app-icon [name]="auth.theme() === 'dark' ? 'sun' : 'moon'" cls="w-5 h-5" />
            </button>
          </div>
        </header>

        <!-- Persistent Active SOS Banner when on other pages -->
        @if (sos.activeAlert() && !sos.activeAlert().silent && router.url !== '/') {
          <div class="md:pl-64 sticky top-16 md:top-0 z-20">
            <a
              routerLink="/"
              class="flex items-center justify-between px-4 py-2.5 bg-[#E0245E] text-white text-xs font-bold shadow"
            >
              <span class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
                SHARING LIVE — Camera, Mic &amp; GPS running
              </span>
              <span class="underline">Return to SOS →</span>
            </a>
          </div>
        }

        <!-- Main Content -->
        <main class="flex-1 md:pl-64 pb-24 md:pb-10">
          <div class="max-w-md md:max-w-2xl mx-auto px-4 py-3 sm:py-5">
            <router-outlet />
          </div>
        </main>

        <!-- Stitch Mobile Bottom Navigation Bar (5-Tab: Home, Contacts, Map, History, Profile) -->
        <nav
          aria-label="Mobile navigation"
          class="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-[#1C1C22]/90 backdrop-blur-md border-t border-[#D7CFE6] dark:border-[#27272A] px-4 py-2 pb-safe grid grid-cols-5 gap-1"
        >
          @if (auth.user()?.role === 'user') {
            <a
              routerLink="/"
              routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
              [routerLinkActiveOptions]="{ exact: true }"
              class="flex flex-col items-center justify-center min-h-[48px] text-[12px] text-[#3D4949] dark:text-[#A1A1AA]"
            >
              <app-icon name="home" cls="w-6 h-6" />
              <span>{{ i18n.t('home') }}</span>
            </a>
            <a
              routerLink="/trusted"
              routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
              class="flex flex-col items-center justify-center min-h-[48px] text-[12px] text-[#3D4949] dark:text-[#A1A1AA]"
            >
              <app-icon name="users" cls="w-6 h-6" />
              <span>Contacts</span>
            </a>
            <a
              routerLink="/map"
              routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
              class="flex flex-col items-center justify-center min-h-[48px] text-[12px] text-[#3D4949] dark:text-[#A1A1AA]"
            >
              <app-icon name="map-pin" cls="w-6 h-6" />
              <span>Map</span>
            </a>
            <a
              routerLink="/history"
              routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
              class="flex flex-col items-center justify-center min-h-[48px] text-[12px] text-[#3D4949] dark:text-[#A1A1AA]"
            >
              <app-icon name="clock" cls="w-6 h-6" />
              <span>{{ i18n.t('history') }}</span>
            </a>
            <a
              routerLink="/profile"
              routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
              class="flex flex-col items-center justify-center min-h-[48px] text-[12px] text-[#3D4949] dark:text-[#A1A1AA]"
            >
              <app-icon name="user" cls="w-6 h-6" />
              <span>{{ i18n.t('profile') }}</span>
            </a>
          } @else {
            @for (item of mobileNavItems(); track item.to) {
              <a
                [routerLink]="item.to"
                routerLinkActive="text-[#006768] dark:text-[#72D6D8] font-semibold"
                [routerLinkActiveOptions]="{ exact: item.to === '/' }"
                class="flex flex-col items-center justify-center min-h-[48px] px-3 text-[11px] text-[#3D4949] dark:text-[#A1A1AA]"
              >
                <app-icon [name]="item.icon" cls="w-6 h-6" />
                <span class="truncate max-w-[60px]">{{ i18n.t(item.key) }}</span>
              </a>
            }
          }
        </nav>
      </div>
    }
  `,
})
export class LayoutComponent implements OnInit {
  auth = inject(AuthService);
  i18n = inject(I18nService);
  sos = inject(SosSessionService);
  private toast = inject(ToastService);
  router = inject(Router);

  decoyMode = signal(false);
  calcDisplay = signal('0');
  calcExpr = signal('');
  calcButtons = ['AC', '( )', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
  private unlockTaps = 0;

  roleLabel = computed(() => {
    const r = this.auth.user()?.role;
    return r === 'trusted' ? 'Guardian' : r === 'admin' ? 'Admin' : 'Protected';
  });

  navItems = computed(() => {
    const role = this.auth.user()?.role;
    if (role === 'admin') {
      return [
        { to: '/admin', key: 'admin', icon: 'bar-chart-3' },
        { to: '/history', key: 'history', icon: 'clock' },
        { to: '/map', key: 'map', icon: 'map-pin' },
        { to: '/profile', key: 'profile', icon: 'user' },
      ];
    }
    if (role === 'trusted') {
      return [
        { to: '/', key: 'home', icon: 'home' },
        { to: '/pair', key: 'pairCode', icon: 'users' },
        { to: '/history', key: 'history', icon: 'clock' },
        { to: '/resources', key: 'resources', icon: 'book-open' },
        { to: '/profile', key: 'profile', icon: 'user' },
      ];
    }
    return [
      { to: '/', key: 'home', icon: 'home' },
      { to: '/trusted', key: 'trusted', icon: 'users' },
      { to: '/map', key: 'map', icon: 'map-pin' },
      { to: '/tools', key: 'fakeCall', icon: 'phone-incoming' },
      { to: '/history', key: 'history', icon: 'clock' },
      { to: '/resources', key: 'resources', icon: 'book-open' },
      { to: '/profile', key: 'profile', icon: 'user' },
    ];
  });

  mobileNavItems = computed(() => this.navItems().slice(0, 5));

  ngOnInit() {
    this.sos.initForUser();
  }

  onDecoyTap() {
    this.unlockTaps += 1;
    if (this.unlockTaps >= 3) {
      this.decoyMode.set(false);
      this.unlockTaps = 0;
    }
  }

  pressCalc(btn: string) {
    if (btn === 'AC' || btn === 'C') {
      this.calcDisplay.set('0');
      this.calcExpr.set('');
      return;
    }
    if (btn === '( )') {
      this.calcDisplay.update((d) => (d === '0' ? '(' : d + ')'));
      return;
    }
    if (btn === '⌫') {
      const cur = this.calcDisplay();
      this.calcDisplay.set(cur.length > 1 ? cur.slice(0, -1) : '0');
      return;
    }
    if (btn === '=') {
      if (this.calcDisplay() === '112') {
        this.decoyMode.set(false);
        this.calcDisplay.set('0');
        return;
      }
      try {
        const expr = (this.calcExpr() + this.calcDisplay())
          .replace(/×/g, '*')
          .replace(/÷/g, '/')
          .replace(/−/g, '-');
        if (/^[0-9+\-*/. ]+$/.test(expr)) {
          const val = Function(`"use strict"; return (${expr})`)();
          this.calcExpr.set('');
          this.calcDisplay.set(String(val));
        }
      } catch {
        this.calcDisplay.set('Error');
      }
      return;
    }
    if (['÷', '×', '−', '+'].includes(btn)) {
      this.calcExpr.set(this.calcDisplay() + ' ' + btn + ' ');
      this.calcDisplay.set('0');
      return;
    }
    this.calcDisplay.update((d) => (d === '0' && btn !== '.' ? btn : d + btn));
  }

  async onLogout() {
    this.sos.resetOnLogout();
    await this.auth.logout();
    this.toast.show('Signed out safely', 'info');
    this.router.navigate(['/login']);
  }
}
