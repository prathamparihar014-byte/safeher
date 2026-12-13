import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/components/icon.component';

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    <div class="min-h-screen bg-[#F5F2FA] dark:bg-[#09090B] text-[#1E1929] dark:text-[#F5F2FA] flex flex-col justify-between max-w-md mx-auto px-4 py-6 gap-6">
      <!-- Top bar -->
      <header class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="w-10 h-10 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-[#006768] dark:text-[#72D6D8] inline-flex items-center justify-center shadow-sm">
            <app-icon name="safeher-logo" cls="w-6 h-6" />
          </span>
          <span class="font-['Plus_Jakarta_Sans'] text-[18px] font-semibold">SafeHer</span>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="auth.toggleTheme()"
            aria-label="Toggle theme"
            class="w-10 h-10 rounded-full bg-white dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] inline-flex items-center justify-center"
          >
            <app-icon [name]="auth.theme() === 'dark' ? 'sun' : 'moon'" cls="w-4 h-4" />
          </button>
          <button
            type="button"
            (click)="skip()"
            class="min-h-[40px] px-4 rounded-full inline-flex items-center text-[13px] font-semibold text-[#3D4949] dark:text-[#A1A1AA] hover:bg-[#EFE9F8] dark:hover:bg-[#1C1C22]"
          >
            Skip
          </button>
        </div>
      </header>

      <!-- Slide 0: 01 • Protect -->
      @if (slide() === 0) {
        <section class="flex-1 flex flex-col justify-center gap-6 fade-slide-up">
          <div class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-6 shadow-sm space-y-5">
            <div class="flex items-center justify-between">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE9EE] dark:bg-[#670024] text-[#BD0049] dark:text-[#FFD9DD] text-xs font-bold">
                <span class="w-2 h-2 rounded-full bg-[#E0245E] animate-pulse"></span>
                Instant SOS
              </span>
              <span class="font-mono text-xs text-[#6D7979] dark:text-[#A1A1AA]">1-Tap · Shake · Voice</span>
            </div>

            <div class="flex justify-center py-2">
              <div class="relative flex items-center justify-center w-36 h-36">
                <div class="sos-ring-outer absolute inset-0 rounded-full bg-[#E0245E]/20"></div>
                <div class="sos-ring-inner absolute inset-3 rounded-full bg-[#E0245E]/30"></div>
                <div class="relative w-24 h-24 rounded-full bg-[#BD0049] text-white shadow-xl flex flex-col items-center justify-center gap-0.5">
                  <app-icon name="radio" cls="w-7 h-7" />
                  <span class="font-['Plus_Jakarta_Sans'] text-lg font-extrabold tracking-tight">SOS</span>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
              <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] py-2 px-1 text-[#006768] dark:text-[#72D6D8]">
                Live GPS
              </div>
              <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] py-2 px-1 text-[#006768] dark:text-[#72D6D8]">
                Video Stream
              </div>
              <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] py-2 px-1 text-[#006768] dark:text-[#72D6D8]">
                Call 112
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-2 text-center px-2">
            <span class="text-[13px] font-semibold text-[#006768] dark:text-[#72D6D8]">01 • Protect</span>
            <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">
              One-tap help, whenever you need it
            </h1>
            <p class="text-base text-[#3D4949] dark:text-[#A1A1AA]">
              Trigger a calm, immediate SOS in one tap or a discreet shake. You're never alone when walking home.
            </p>
          </div>
        </section>
      }

      <!-- Slide 1: 02 • Connect -->
      @if (slide() === 1) {
        <section class="flex-1 flex flex-col justify-center gap-6 fade-slide-up">
          <div class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 shadow-sm space-y-3">
            <div class="flex items-center justify-between pb-1">
              <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#A1A1AA]">Trusted Circle</span>
              <span class="px-2.5 py-0.5 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] text-[11px] font-semibold">
                Consent-first
              </span>
            </div>

            <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-full bg-[#006768] text-white font-bold text-xs flex items-center justify-center">M</span>
                <div>
                  <p class="text-sm font-semibold">Mom</p>
                  <p class="text-[11px] text-[#6D7979] dark:text-[#A1A1AA]">Primary Guardian</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] text-[11px] font-semibold">Ready</span>
            </div>

            <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-full bg-[#E6D2FF] text-[#241638] font-bold text-xs flex items-center justify-center">B</span>
                <div>
                  <p class="text-sm font-semibold">Brother</p>
                  <p class="text-[11px] text-[#6D7979] dark:text-[#A1A1AA]">6-Digit QR Verified</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] text-[11px] font-semibold">Ready</span>
            </div>

            <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-full bg-[#FFE9EE] text-[#BD0049] font-bold text-xs flex items-center justify-center">S</span>
                <div>
                  <p class="text-sm font-semibold">Sister</p>
                  <p class="text-[11px] text-[#6D7979] dark:text-[#A1A1AA]">Live Tracking Link</p>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] text-[11px] font-semibold">Ready</span>
            </div>
          </div>

          <div class="flex flex-col gap-2 text-center px-2">
            <span class="text-[13px] font-semibold text-[#006768] dark:text-[#72D6D8]">02 • Connect</span>
            <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">
              Your trusted circle stays in sync
            </h1>
            <p class="text-base text-[#3D4949] dark:text-[#A1A1AA]">
              Pair with Mom, friends, or your partner. They only receive your live updates when you choose to share or trigger SOS.
            </p>
          </div>
        </section>
      }

      <!-- Slide 2: 03 • Discreet -->
      @if (slide() === 2) {
        <section class="flex-1 flex flex-col justify-center gap-6 fade-slide-up">
          <div class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 shadow-sm grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex flex-col justify-between gap-4">
              <span class="w-10 h-10 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] inline-flex items-center justify-center">
                <app-icon name="calculator" cls="w-5 h-5" />
              </span>
              <div>
                <p class="text-sm font-bold">Calculator Decoy</p>
                <p class="text-xs text-[#6D7979] dark:text-[#A1A1AA] mt-0.5">Disguise screen anytime · Type 112= to return</p>
              </div>
            </div>

            <div class="rounded-2xl bg-[#09090B] text-white border border-[#27272A] p-4 flex flex-col justify-between gap-4">
              <span class="w-10 h-10 rounded-full bg-[#0F8B8D]/25 text-[#72D6D8] inline-flex items-center justify-center">
                <app-icon name="lock" cls="w-5 h-5" />
              </span>
              <div>
                <p class="text-sm font-bold">Encrypted Vault</p>
                <p class="text-xs text-[#A1A1AA] mt-0.5">Photos, GPS trail &amp; PDF reports saved securely</p>
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-2 text-center px-2">
            <span class="text-[13px] font-semibold text-[#006768] dark:text-[#72D6D8]">03 • Discreet</span>
            <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">
              Silent SOS &amp; protected evidence
            </h1>
            <p class="text-base text-[#3D4949] dark:text-[#A1A1AA]">
              Switch to Discreet Calculator mode anytime. Audio, video, and GPS are encrypted and saved safely.
            </p>
          </div>
        </section>
      }

      <!-- Slide 3: Permissions -->
      @if (slide() === 3) {
        <section class="flex-1 flex flex-col justify-center gap-5 fade-slide-up">
          <div class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-[#006768] dark:text-[#72D6D8]">04 • Permissions</span>
            <h1 class="font-['Plus_Jakarta_Sans'] text-[28px] leading-[36px] font-bold tracking-tight">
              A few gentle permissions
            </h1>
            <p class="text-[15px] text-[#3D4949] dark:text-[#A1A1AA]">
              We only use these when you start a Safe Journey or trigger SOS. Never in the background without your consent.
            </p>
          </div>

          <div class="flex flex-col gap-2.5">
            <label class="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex items-center justify-between gap-4 cursor-pointer">
              <div class="flex items-center gap-3.5">
                <span class="w-11 h-11 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center shrink-0">
                  <app-icon name="map-pin" cls="w-5 h-5" />
                </span>
                <div>
                  <p class="font-['Plus_Jakarta_Sans'] text-[17px] font-semibold">Location</p>
                  <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">Guides help to your exact spot</p>
                </div>
              </div>
              <input type="checkbox" name="permLoc" [(ngModel)]="permLoc" class="w-5 h-5 accent-[#006768] rounded" />
            </label>

            <label class="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex items-center justify-between gap-4 cursor-pointer">
              <div class="flex items-center gap-3.5">
                <span class="w-11 h-11 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center shrink-0">
                  <app-icon name="camera" cls="w-5 h-5" />
                </span>
                <div>
                  <p class="font-['Plus_Jakarta_Sans'] text-[17px] font-semibold">Camera</p>
                  <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">Streams live video to trusted contacts</p>
                </div>
              </div>
              <input type="checkbox" name="permCam" [(ngModel)]="permCam" class="w-5 h-5 accent-[#006768] rounded" />
            </label>

            <label class="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex items-center justify-between gap-4 cursor-pointer">
              <div class="flex items-center gap-3.5">
                <span class="w-11 h-11 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center shrink-0">
                  <app-icon name="mic" cls="w-5 h-5" />
                </span>
                <div>
                  <p class="font-['Plus_Jakarta_Sans'] text-[17px] font-semibold">Microphone</p>
                  <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">Captures audio &amp; voice SOS trigger</p>
                </div>
              </div>
              <input type="checkbox" name="permMic" [(ngModel)]="permMic" class="w-5 h-5 accent-[#006768] rounded" />
            </label>
          </div>
        </section>
      }

      <!-- Bottom Controls -->
      <footer class="flex flex-col gap-4">
        <div class="flex items-center justify-center gap-2" aria-label="Onboarding progress">
          @for (idx of [0, 1, 2, 3]; track idx) {
            <button
              type="button"
              (click)="slide.set(idx)"
              [attr.aria-label]="'Slide ' + (idx + 1)"
              class="h-2 rounded-full transition-all"
              [class]="slide() === idx ? 'w-8 bg-[#006768] dark:bg-[#72D6D8]' : 'w-2 bg-[#D7CFE6] dark:bg-[#27272A]'"
            ></button>
          }
        </div>

        <button
          type="button"
          [disabled]="requesting()"
          (click)="next()"
          class="w-full min-h-[52px] px-6 rounded-full bg-[#006768] text-white dark:bg-[#72D6D8] dark:text-[#003738] font-['Plus_Jakarta_Sans'] font-semibold text-base shadow-sm inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
        >
          <span>{{ requesting() ? 'Requesting...' : slide() === 3 ? 'Allow & Continue' : 'Next' }}</span>
          <app-icon name="arrow-right" cls="w-5 h-5" />
        </button>
      </footer>
    </div>
  `,
})
export class OnboardingPageComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  slide = signal(0);
  requesting = signal(false);
  permLoc = true;
  permCam = true;
  permMic = true;

  skip() {
    sessionStorage.setItem('safeher_onboarded', '1');
    this.router.navigate(['/login']);
  }

  next() {
    if (this.slide() < 3) {
      this.slide.update((s) => s + 1);
      return;
    }

    sessionStorage.setItem('safeher_onboarded', '1');
    this.toast.show('Permissions will be requested when you use each feature.', 'info');
    this.router.navigate(['/login']);
  }
}
