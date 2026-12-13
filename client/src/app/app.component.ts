import { Component, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastContainerComponent],
  template: `
    @if (showSplash()) {
      <div
        (click)="dismissSplash()"
        class="fixed inset-0 z-[100] bg-[#0F8B8D] text-white flex flex-col items-center justify-center px-6 overflow-hidden transition-opacity duration-400 cursor-pointer select-none"
        [class.opacity-0]="fadingSplash()"
        [class.pointer-events-none]="fadingSplash()"
        aria-label="SafeHer loading"
      >
        <!-- Expanding Reveal Circle (FIDO Lottie-style wipe into app surface) -->
        <div class="fido-expand absolute w-16 h-16 rounded-full bg-[#F5F2FA] dark:bg-[#09090B] pointer-events-none z-20"></div>

        <!-- Center Stage: Bouncing Ring + Shield Heart Emblem + Letter-by-Letter SafeHer Reveal -->
        <div class="relative z-10 flex flex-col items-center">
          <!-- Bouncing White Ring / Shield Dot -->
          <div class="fido-ball w-14 h-14 rounded-2xl bg-white/95 shadow-lg flex items-center justify-center mb-3">
            <svg viewBox="0 0 24 24" fill="none" class="w-8 h-8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2.5 4.5 5.8v6.1c0 5.1 3.2 8.7 7.5 10.1 4.3-1.4 7.5-5 7.5-10.1V5.8L12 2.5Z" stroke="#006768" stroke-width="2" />
              <path d="M12 16.2s-4.1-2.5-4.1-5.4a2.35 2.35 0 0 1 4.1-1.5 2.35 2.35 0 0 1 4.1 1.5c0 2.9-4.1 5.4-4.1 5.4Z" stroke="#E0245E" stroke-width="2" />
            </svg>
          </div>

          <!-- Staggered Wordmark -->
          <div class="font-['Plus_Jakarta_Sans'] text-5xl font-extrabold tracking-tight flex items-center">
            @for (ch of brandChars; track $index) {
              <span
                class="fido-letter"
                [style.animation-delay]="$index * 95 + 220 + 'ms'"
              >
                {{ ch }}
              </span>
            }
          </div>

          <!-- Tagline -->
          <p
            class="fido-letter mt-3 text-sm font-medium tracking-wide text-white/90"
            style="animation-delay: 1150ms"
          >
            Your quiet safety companion
          </p>
        </div>
      </div>
    }

    <app-toast-container />
    <router-outlet />
  `,
})
export class AppComponent implements OnInit {
  brandChars = ['S', 'a', 'f', 'e', 'H', 'e', 'r'];
  showSplash = signal(true);
  fadingSplash = signal(false);

  ngOnInit() {
    setTimeout(() => this.dismissSplash(), 2450);
  }

  dismissSplash() {
    if (this.fadingSplash()) return;
    this.fadingSplash.set(true);
    setTimeout(() => this.showSplash.set(false), 350);
  }
}
