import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../core/services/toast.service';
import { AuthService } from '../core/services/auth.service';
import { SosSessionService } from '../core/services/sos-session.service';

@Component({
  selector: 'app-tools-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (callState() === 'ringing' || callState() === 'active') {
      <div class="fixed inset-0 z-50 bg-gradient-to-b from-[#241638] via-[#1A0F2B] to-black text-white flex flex-col items-center justify-between py-16 px-6">
        <div class="text-center space-y-2">
          <p class="text-xs uppercase tracking-widest text-[#72D6D8]">
            {{ callState() === 'ringing' ? 'Incoming Call' : 'Connected' }}
          </p>
          <h2 class="text-4xl font-bold font-['Plus_Jakarta_Sans']">{{ callerName }}</h2>
          <p class="text-sm text-[#C7BEDB]">
            {{ callState() === 'ringing' ? 'Mobile · India' : formattedCallTime() }}
          </p>
        </div>

        <div class="w-24 h-24 rounded-full bg-[#0F8B8D] flex items-center justify-center text-3xl font-bold shadow-2xl">
          {{ callerName.charAt(0).toUpperCase() }}
        </div>

        <div class="flex items-center gap-10">
          @if (callState() === 'ringing') {
            <button
              type="button"
              (click)="answerCall()"
              class="w-16 h-16 rounded-full bg-[#12B76A] hover:opacity-90 flex items-center justify-center shadow-xl text-2xl"
              aria-label="Answer fake call"
            >
              📞
            </button>
          }
          <button
            type="button"
            (click)="endCall()"
            class="w-16 h-16 rounded-full bg-[#E0245E] hover:opacity-90 flex items-center justify-center shadow-xl text-2xl"
            aria-label="End fake call"
          >
            📵
          </button>
        </div>
      </div>
    }

    <div class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Fake Call &amp; Safe Journey</h2>
        <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
          Exit uncomfortable situations with a realistic fake call, or set an auto-SOS travel timer.
        </p>
      </div>

      <div class="grid md:grid-cols-2 gap-5">
        <!-- Fake Call -->
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm">
          <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">📞 Fake Call</h3>
          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Caller Name</label>
            <input type="text" name="callerName" [(ngModel)]="callerName" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]" />
          </div>
          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Ring Delay (seconds)</label>
            <select name="delaySeconds" [(ngModel)]="delaySeconds" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]">
              <option [ngValue]="3">3 seconds</option>
              <option [ngValue]="5">5 seconds</option>
              <option [ngValue]="15">15 seconds</option>
              <option [ngValue]="30">30 seconds</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Ringtone</label>
            <select name="ringtoneMode" [(ngModel)]="ringtoneMode" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]">
              <option value="chime">Device Phone Chime (Default)</option>
              <option value="classic">Classic Telephone Ring</option>
              <option value="custom">Choose Ringtone File from Device...</option>
            </select>
            @if (ringtoneMode === 'custom') {
              <div class="mt-2 flex items-center gap-2">
                <input
                  type="file"
                  accept="audio/*"
                  (change)="onRingtoneFile($event)"
                  class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#D3F3F3] file:text-[#006768]"
                />
              </div>
              @if (customRingName()) {
                <p class="text-[11px] text-[#006768] dark:text-[#72D6D8] mt-1">Selected: {{ customRingName() }}</p>
              }
            }
          </div>
          <button
            type="button"
            [disabled]="callState() === 'scheduled'"
            (click)="scheduleFakeCall()"
            class="w-full py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm disabled:opacity-60 min-h-[44px]"
          >
            {{ callState() === 'scheduled' ? 'Call Incoming Soon...' : 'Schedule Fake Call' }}
          </button>
        </div>

        <!-- Safe Journey -->
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm">
          <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">🧭 Safe Journey Timer</h3>

          @if (activeJourney(); as j) {
            <div class="space-y-4">
              <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] p-4 space-y-1">
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Destination</p>
                <p class="font-bold text-[#1D152B] dark:text-[#F4EFFB]">{{ j.destination }}</p>
                <p class="text-sm font-mono font-bold text-[#E0245E] mt-2">
                  ⏱ {{ Math.floor(remainingSec() / 60) }}m {{ remainingSec() % 60 }}s remaining
                </p>
              </div>
              <div class="flex gap-2">
                <button (click)="checkIn()" class="flex-1 py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm min-h-[44px]">
                  ✓ I've Arrived
                </button>
                <button (click)="cancelJourney()" class="px-5 py-3 rounded-full bg-[#F5F2FA] dark:bg-[#1C1C22] text-[#5A4D73] dark:text-[#A1A1AA] text-xs font-semibold">
                  Cancel
                </button>
              </div>
            </div>
          } @else {
            <form (ngSubmit)="startJourney()" class="space-y-4">
              <div>
                <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Destination</label>
                <input type="text" name="destination" required [(ngModel)]="destination" placeholder="Home, Hostel, Office..." class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]" />
              </div>
              <div>
                <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Expected Travel Time (minutes)</label>
                <input type="number" name="durationMinutes" min="1" max="720" required [(ngModel)]="durationMinutes" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]" />
              </div>
              <button type="submit" class="w-full py-3 rounded-full bg-[#241638] dark:bg-[#1C1C22] border border-[#4B366D] text-white font-semibold text-sm min-h-[44px]">
                Start Safe Journey
              </button>
            </form>
          }
        </div>
      </div>

      <!-- Quick Deterrents & Screen Share -->
      @if (auth.user()?.role === 'user') {
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div>
            <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Quick Safety Deterrents</h3>
            <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Trigger a loud personal alarm siren or share your screen live</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              (click)="sos.toggleSiren()"
              class="min-h-[44px] px-5 rounded-full text-xs font-semibold transition-colors"
              [class]="sos.sirenOn() ? 'bg-amber-400 text-slate-950 animate-pulse' : 'bg-[#FFE9EE] dark:bg-[#670024] text-[#BD0049] dark:text-[#FFD9E1]'"
            >
              {{ sos.sirenOn() ? 'Stop Loud Siren' : 'Loud Siren' }}
            </button>
            <button
              type="button"
              (click)="sos.startSosFlow('manual_share', true)"
              class="min-h-[44px] px-5 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-xs font-semibold"
            >
              Share Screen Live
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class ToolsPageComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  sos = inject(SosSessionService);
  Math = Math;

  callerName = 'Mom';
  delaySeconds = 5;
  ringtoneMode: 'chime' | 'classic' | 'custom' = 'chime';
  customRingName = signal(localStorage.getItem('safeher_ring_name') || '');
  private customRingData = localStorage.getItem('safeher_ring_data') || '';
  private customAudio: HTMLAudioElement | null = null;
  callState = signal<'idle' | 'scheduled' | 'ringing' | 'active'>('idle');
  callSeconds = signal(0);

  destination = '';
  durationMinutes = 30;
  activeJourney = signal<any>(null);
  remainingSec = signal(0);

  private ringInterval: any = null;
  private audioCtx: AudioContext | null = null;
  private callTimer: any = null;
  private callDelayTimer: any = null;
  private journeyTimer: any = null;

  async ngOnInit() {
    if (this.auth.user()?.role !== 'user') return;
    try {
      const res: any = await firstValueFrom(this.http.get('/api/journeys/active'));
      this.activeJourney.set(res.journey || null);
      this.startJourneyCountdown();
    } catch {
      // ignore
    }
  }

  ngOnDestroy() {
    this.stopRing();
    if (this.callTimer) clearInterval(this.callTimer);
    if (this.callDelayTimer) clearTimeout(this.callDelayTimer);
    if (this.journeyTimer) clearInterval(this.journeyTimer);
  }

  formattedCallTime() {
    const s = this.callSeconds();
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  onRingtoneFile(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      this.toast.show('Please choose an audio file under 2.5 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      this.customRingData = dataUrl;
      this.customRingName.set(file.name);
      try {
        localStorage.setItem('safeher_ring_data', dataUrl);
        localStorage.setItem('safeher_ring_name', file.name);
      } catch {
        // ignore storage quota errors
      }
      this.toast.show(`Ringtone "${file.name}" saved`, 'success');
    };
    reader.readAsDataURL(file);
  }

  scheduleFakeCall() {
    if (this.callDelayTimer) clearTimeout(this.callDelayTimer);
    // Unlock AudioContext on user gesture so delayed ringtone plays reliably on mobile
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
    } catch {
      // ignore
    }
    this.callState.set('scheduled');
    this.toast.show(`Fake call from ${this.callerName} scheduled in ${this.delaySeconds}s`, 'info');
    this.callDelayTimer = setTimeout(() => {
      this.callState.set('ringing');
      this.playRing();
    }, this.delaySeconds * 1000);
  }

  answerCall() {
    this.stopRing();
    this.callSeconds.set(0);
    this.callState.set('active');
    this.callTimer = setInterval(() => this.callSeconds.update((v) => v + 1), 1000);
  }

  endCall() {
    this.stopRing();
    if (this.callTimer) clearInterval(this.callTimer);
    this.callState.set('idle');
  }

  private playRing() {
    this.stopRing();
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([800, 400, 800, 400]);
      }
      if (this.ringtoneMode === 'custom' && this.customRingData) {
        const audio = new Audio(this.customRingData);
        audio.loop = true;
        audio.play().catch(() => {});
        this.customAudio = audio;
        this.ringInterval = setInterval(() => {
          if (navigator.vibrate) navigator.vibrate([800, 400, 800]);
        }, 2400);
        return;
      }

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = this.audioCtx || new AudioCtx();
      this.audioCtx = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const playChime = () => {
        // Realistic modern phone chime pattern (4 ascending marimba-like notes)
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = ctx.currentTime + idx * 0.14;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.45);
        });
        if (navigator.vibrate) navigator.vibrate([700, 300, 700]);
      };

      const playClassic = () => {
        // Classic dual-tone telephone ring (440Hz + 480Hz)
        [0, 0.55].forEach((offset) => {
          [440, 480].forEach((freq) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = ctx.currentTime + offset;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.14, start);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.42);
          });
        });
        if (navigator.vibrate) navigator.vibrate([800, 400, 800]);
      };

      const fn = this.ringtoneMode === 'classic' ? playClassic : playChime;
      fn();
      this.ringInterval = setInterval(fn, 2200);
    } catch {
      // ignore
    }
  }

  private stopRing() {
    if (this.ringInterval) {
      clearInterval(this.ringInterval);
      this.ringInterval = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio.currentTime = 0;
      this.customAudio = null;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(0);
    }
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
  }

  async startJourney() {
    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/journeys', {
          destination: this.destination.trim(),
          durationMinutes: Number(this.durationMinutes),
        })
      );
      this.activeJourney.set(res.journey);
      this.destination = '';
      this.startJourneyCountdown();
      this.toast.show('Safe Journey timer started!', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Could not start journey', 'error');
    }
  }

  async checkIn() {
    const j = this.activeJourney();
    if (!j) return;
    try {
      await firstValueFrom(this.http.post(`/api/journeys/${j._id}/checkin`, {}));
      this.activeJourney.set(null);
      this.toast.show('Checked in safely! Timer cleared.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to check in', 'error');
    }
  }

  async cancelJourney() {
    const j = this.activeJourney();
    if (!j) return;
    try {
      await firstValueFrom(this.http.post(`/api/journeys/${j._id}/cancel`, {}));
      this.activeJourney.set(null);
      this.toast.show('Journey cancelled', 'info');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to cancel journey', 'error');
    }
  }

  private startJourneyCountdown() {
    if (this.journeyTimer) clearInterval(this.journeyTimer);
    const tick = () => {
      const j = this.activeJourney();
      if (!j) {
        this.remainingSec.set(0);
        return;
      }
      const diff = Math.max(
        0,
        Math.round((new Date(j.expectedArrivalAt).getTime() - Date.now()) / 1000)
      );
      this.remainingSec.set(diff);
    };
    tick();
    this.journeyTimer = setInterval(tick, 1000);
  }
}
