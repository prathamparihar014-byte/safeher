import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    @if (toast.toasts().length > 0) {
      <div
        aria-live="polite"
        class="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-[90] pt-safe flex flex-col gap-2 sm:max-w-sm pointer-events-none"
      >
        @for (item of toast.toasts(); track item.id) {
          <div
            class="pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 shadow-lg border backdrop-blur-md transition-all"
            [class]="
              item.type === 'error'
                ? 'bg-rose-50/95 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100'
                : item.type === 'success'
                  ? 'bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                  : 'bg-white/95 dark:bg-[#1a1329]/95 border-purple-200 dark:border-purple-800 text-slate-900 dark:text-slate-100'
            "
          >
            <p class="text-sm font-medium flex-1">{{ item.message }}</p>
            <button
              type="button"
              (click)="toast.dismiss(item.id)"
              aria-label="Dismiss"
              class="opacity-60 hover:opacity-100 text-xs font-bold px-1"
            >
              ✕
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class ToastContainerComponent {
  toast = inject(ToastService);
}
