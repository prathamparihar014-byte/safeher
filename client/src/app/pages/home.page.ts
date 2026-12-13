import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { I18nService } from '../core/services/i18n.service';
import { ToastService } from '../core/services/toast.service';
import { SosSessionService } from '../core/services/sos-session.service';
import { LeafletMapComponent, MapMarker } from '../shared/components/leaflet-map.component';
import { IconComponent } from '../shared/components/icon.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, LeafletMapComponent, IconComponent],
  template: `
    @if (auth.user()?.role === 'trusted') {
      <!-- STITCH GUARDIAN DASHBOARD (6._trusted_person_dashboard) -->
      <div class="space-y-5">
        <div class="rounded-2xl bg-[#241638] text-white p-5 shadow-xl border border-[#4B366D]">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F8B8D]/25 text-[#72D6D8] text-[11px] font-semibold uppercase tracking-wider font-['Plus_Jakarta_Sans']">
            <app-icon name="shield-check" cls="w-3.5 h-3.5" />
            <span>Guardian Command</span>
          </span>
          <h2 class="text-2xl font-bold mt-2 font-['Plus_Jakarta_Sans']">Hello, {{ auth.user()?.name }}</h2>
          <p class="text-sm text-[#D2BEEA] mt-1">
            @if (sos.guardianAlert()) {
              LIVE SOS from {{ sos.guardianAlert().user?.name || 'Protected User' }} ({{ sos.guardianAlert().triggerType }})
            } @else {
              Monitoring {{ approvedCount() }} approved user(s). All calm right now.
            }
          </p>
        </div>

        @if (sos.guardianAlert(); as alertData) {
          <div class="rounded-3xl bg-[#670024] text-white border-2 border-[#E0245E] p-5 space-y-4 shadow-2xl">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="px-3.5 py-1.5 rounded-full bg-[#E0245E] inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                <span class="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                <span>LIVE SOS — {{ alertData.user?.name }}</span>
              </div>
              @if (alertData.batteryLevel !== undefined) {
                <span class="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-[#8F0F3A] border border-white/20 inline-flex items-center gap-1.5">
                  <app-icon name="battery-medium" cls="w-4 h-4 text-[#72D6D8]" />
                  <span>{{ alertData.batteryLevel }}%</span>
                </span>
              }
            </div>

            <div class="grid lg:grid-cols-2 gap-4">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between">
                  <p class="text-xs font-semibold uppercase text-[#FFD9DD]">Live Video / Screen Share</p>
                  <div class="flex items-center gap-3">
                    <button
                      type="button"
                      (click)="toggleRemoteMute()"
                      class="text-xs font-semibold text-[#72D6D8] inline-flex items-center gap-1"
                    >
                      <app-icon name="volume-2" cls="w-3.5 h-3.5" />
                      <span>{{ sos.remoteMuted() ? 'Tap to Unmute' : 'Sound On' }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="sos.requestStream(alertData._id)"
                      class="text-xs font-semibold text-[#D2BEEA] inline-flex items-center gap-1"
                    >
                      <app-icon name="refresh-cw" cls="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                <video
                  #remoteVideo
                  autoplay
                  [muted]="sos.remoteMuted()"
                  playsinline
                  controls
                  class="w-full h-60 bg-[#1A0F2B] rounded-2xl object-contain border border-white/20"
                ></video>

                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    (click)="sos.requestFlipCamera(alertData._id)"
                    class="min-h-[44px] px-3 rounded-full bg-[#8F0F3A] border border-white/20 text-xs font-semibold text-white hover:bg-[#8F0F3A]/80 inline-flex items-center justify-center gap-1.5"
                  >
                    <app-icon name="refresh-cw" cls="w-4 h-4" />
                    <span>Flip Camera</span>
                  </button>
                  <button
                    type="button"
                    (click)="sos.requestSavePhoto(alertData._id)"
                    class="min-h-[44px] px-3 rounded-full bg-[#8F0F3A] border border-white/20 text-xs font-semibold text-white hover:bg-[#8F0F3A]/80 inline-flex items-center justify-center gap-1.5"
                  >
                    <app-icon name="camera" cls="w-4 h-4" />
                    <span>Save Photo</span>
                  </button>
                </div>
              </div>

              <div class="space-y-2">
                <p class="text-xs font-semibold uppercase text-[#FFD9DD]">Live Location</p>
                <app-leaflet-map
                  [center]="guardianMapCenter()"
                  [markers]="guardianMarkers()"
                  [polyline]="sos.trail()"
                  mapClass="h-72 w-full rounded-2xl overflow-hidden border border-white/25"
                />
              </div>
            </div>

            @if (alertData.user?.medicalInfo) {
              <div class="rounded-2xl bg-[#241638] p-3.5 text-xs space-y-1 border border-white/15">
                <p class="font-bold text-[#72D6D8]">Emergency Medical Info:</p>
                <p>
                  Blood: {{ alertData.user.medicalInfo.bloodGroup || 'N/A' }} |
                  Allergies: {{ alertData.user.medicalInfo.allergies || 'None' }}
                </p>
                <p>Notes: {{ alertData.user.medicalInfo.emergencyNotes || 'None' }}</p>
              </div>
            }

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              @if (alertData.user?.phone) {
                <a
                  [href]="'tel:' + alertData.user.phone"
                  class="min-h-[52px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#006768] text-white text-xs font-bold shadow-sm"
                >
                  <app-icon name="phone" cls="w-4 h-4" />
                  <span>Call User</span>
                </a>
              }
              <a
                href="tel:112"
                class="min-h-[52px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#E0245E] text-white text-xs font-bold shadow-sm"
              >
                <app-icon name="phone-call" cls="w-4 h-4" />
                <span>Call 112</span>
              </a>
              <button
                type="button"
                [disabled]="sos.guardianResponded()"
                (click)="sos.markResponded(alertData._id)"
                class="col-span-2 sm:col-span-1 min-h-[52px] rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5"
                [class]="sos.guardianResponded() ? 'bg-[#006768] text-white opacity-90' : 'bg-[#E6D2FF] text-[#241638] hover:opacity-95'"
              >
                <app-icon name="check-circle-2" cls="w-4 h-4" />
                <span>{{ sos.guardianResponded() ? 'Responded' : "I'm responding" }}</span>
              </button>
            </div>

            @if (sos.evidenceList().length > 0) {
              <div class="space-y-1.5">
                <p class="text-xs font-semibold uppercase text-[#FFD9DD]">
                  Saved Evidence in History ({{ sos.evidenceList().length }})
                </p>
                <div class="flex flex-wrap gap-2">
                  @for (ev of sos.evidenceList(); track ev._id || $index) {
                    <a
                      [href]="ev.url"
                      target="_blank"
                      rel="noreferrer"
                      download
                      class="px-3 py-1.5 rounded-full bg-[#241638] border border-white/20 text-xs font-medium"
                    >
                      ⬇ {{ ev.type }} #{{ $index + 1 }}
                    </a>
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 flex items-center justify-between gap-3 shadow-sm">
            <div>
              <p class="font-semibold text-sm text-[#1E1929] dark:text-[#F5F2FA]">No active SOS alerts</p>
              <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA] mt-0.5">Live video, screen share &amp; GPS appear here automatically.</p>
            </div>
            <a
              routerLink="/pair"
              class="min-h-[44px] px-4 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-xs font-semibold inline-flex items-center shrink-0"
            >
              Pair Code
            </a>
          </div>
          @if (!sos.pushEnabled()) {
            <div class="rounded-2xl bg-[#D3F3F3]/70 dark:bg-[#0F8B8D]/20 border border-[#0F8B8D]/40 p-4 flex items-center justify-between gap-3">
              <div>
                <p class="text-sm font-semibold text-[#002020] dark:text-[#F5F2FA]">Enable Mobile SOS Push Alerts</p>
                <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Receive loud alerts on your phone even when the app is closed or screen is off.</p>
              </div>
              <button
                type="button"
                (click)="sos.enablePushAlerts()"
                class="min-h-[44px] px-4 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-xs font-semibold shrink-0"
              >
                Enable
              </button>
            </div>
          }
        }
      </div>
    } @else {
      <!-- STITCH PROTECTED USER HOME -->
      <div class="space-y-5">
        @if (isInsecureHttp) {
          <div class="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-4 text-xs text-amber-900 dark:text-amber-100 space-y-1">
            <p class="font-bold">⚠ Non-HTTPS Connection Detected</p>
            <p>
              Mobile browsers block Camera, Microphone &amp; GPS on plain <code>http://</code> IP URLs.
              Use <strong>HTTPS</strong> (e.g. Cloudflare Tunnel) or USB <code>adb reverse tcp:5173 tcp:5173</code> with <code>http://localhost:5173</code>.
            </p>
          </div>
        }

        @if (sos.activeAlert() && !sos.activeAlert().silent) {
          <!-- STITCH 4._SOS_ACTIVE FULL-SCREEN EMERGENCY SURFACE -->
          <div class="fixed inset-0 z-40 overflow-y-auto bg-[#670024] text-white">
            <div class="min-h-screen max-w-md md:max-w-2xl mx-auto px-4 py-6 flex flex-col justify-between gap-4">
            <div class="flex items-center justify-between gap-2">
              <div class="px-3.5 py-1.5 rounded-full bg-[#E0245E] inline-flex items-center gap-2 shadow">
                <span class="w-2.5 h-2.5 rounded-full bg-white animate-pulse"></span>
                <span class="text-xs font-bold uppercase tracking-wide">
                  {{ sos.isScreenSharing() ? 'Sharing Screen' : 'Sharing Live' }}
                </span>
              </div>
              <div class="px-3.5 py-1.5 rounded-full bg-[#8F0F3A] border border-white/20 font-mono text-xs font-bold tabular-nums">
                {{ elapsedFormatted() }}
              </div>
            </div>

            <div class="text-center space-y-1 py-1">
              <h2 class="text-2xl font-bold">You're not alone. Help is on the way.</h2>
              <p class="text-xs text-white/85">Audio, video, and GPS are encrypted and streaming now.</p>
            </div>

            <!-- Always muted on user's own device so user never hears their own mic -->
            <div class="relative rounded-2xl overflow-hidden border border-white/25 bg-[#241638] shadow-lg">
              <video
                #localVideo
                autoplay
                [muted]="true"
                playsinline
                class="w-full h-48 sm:h-56 object-contain"
              ></video>
              <div class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[#241638]/85 backdrop-blur text-[11px] font-mono inline-flex items-center gap-1.5">
                <span class="w-2 h-2 rounded-full bg-[#E0245E] animate-pulse"></span>
                <span>{{ sos.isScreenSharing() ? 'LIVE • Screen' : 'LIVE • Camera' }}</span>
              </div>
            </div>

            @if (sos.respondedGuardians().length > 0) {
              <div class="rounded-2xl bg-[#0F8B8D] text-white px-4 py-2.5 text-xs font-bold">
                ✓ {{ sos.respondedGuardians().join(', ') }} responded &amp; is watching!
              </div>
            }

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                [disabled]="sos.savingPhoto()"
                (click)="sos.captureSnapshotToHistory(sos.activeAlert()._id)"
                class="px-3.5 py-2 rounded-full bg-white text-[#670024] text-xs font-bold shadow inline-flex items-center gap-1.5"
              >
                <app-icon name="camera" cls="w-4 h-4" />
                <span>{{ sos.savingPhoto() ? 'Saving...' : 'Save Photo to History' }}</span>
              </button>

              @if (!sos.isScreenSharing()) {
                <button
                  type="button"
                  (click)="sos.flipCamera()"
                  class="px-3.5 py-2 rounded-full bg-[#8F0F3A] border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <app-icon name="refresh-cw" cls="w-4 h-4" />
                  <span>Flip Camera</span>
                </button>
              }

              @if (supportsScreenShare) {
                @if (!sos.isScreenSharing()) {
                  <button
                    type="button"
                    (click)="sos.switchToScreenShare()"
                    class="px-3.5 py-2 rounded-full bg-[#8F0F3A] border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <app-icon name="share-2" cls="w-4 h-4" />
                    <span>Share Screen</span>
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="sos.switchToCamera('user')"
                    class="px-3.5 py-2 rounded-full bg-[#8F0F3A] border border-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <app-icon name="camera" cls="w-4 h-4" />
                    <span>Camera</span>
                  </button>
                }
              }

              @if (sos.whatsappUrl()) {
                <a
                  [href]="sos.whatsappUrl()"
                  target="_blank"
                  rel="noreferrer"
                  class="px-3.5 py-2 rounded-full bg-[#0F8B8D] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <app-icon name="share-2" cls="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              }
            </div>

            @if (sos.trackingUrl()) {
              <div class="flex items-center gap-2 bg-[#241638]/70 rounded-2xl px-3.5 py-2.5 text-xs border border-white/15">
                <span class="truncate flex-1 font-mono">{{ sos.trackingUrl() }}</span>
                <button type="button" (click)="copyTracking()" class="px-2.5 py-1 rounded-full bg-white/15 font-semibold">
                  Copy
                </button>
              </div>
            }

            <div class="flex flex-col gap-2.5 pt-1">
              <a
                href="tel:112"
                class="w-full min-h-[52px] rounded-full bg-[#E0245E] border border-white/25 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-lg font-['Plus_Jakarta_Sans']"
              >
                <app-icon name="phone-call" cls="w-5 h-5" />
                <span>Call 112 Emergency</span>
              </a>
              <button
                type="button"
                (click)="sos.handleMarkSafe()"
                class="w-full min-h-[56px] rounded-full bg-[#006768] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-lg hover:opacity-95 font-['Plus_Jakarta_Sans']"
              >
                <app-icon name="shield-check" cls="w-6 h-6" />
                <span>{{ i18n.t('imSafe') }}</span>
              </button>
            </div>
            </div>
          </div>
        } @else {
          @if (sos.activeAlert() && sos.activeAlert().silent) {
            <div class="flex justify-end">
              <button
                type="button"
                (click)="sos.handleMarkSafe()"
                class="text-xs px-3 py-1.5 rounded-full bg-[#EFE9F8] dark:bg-[#1C1C22] text-[#3D4949] dark:text-[#A1A1AA]"
              >
                End background session
              </button>
            </div>
          }

          <!-- Area Safety Card (Stitch 3._home_protected 1:1) -->
          <a
            routerLink="/map"
            class="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] shadow-sm flex items-center justify-between gap-3 hover:border-[#0F8B8D] transition-colors"
          >
            <div class="flex items-center gap-3">
              <span class="w-10 h-10 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center shrink-0">
                <app-icon name="map-pin" cls="w-5 h-5" />
              </span>
              <div>
                <p class="text-[13px] font-semibold text-[#1E1929] dark:text-[#F5F2FA] font-['Plus_Jakarta_Sans']">Safety Map &amp; Nearby Help</p>
                <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Well-lit zones · Police, hospitals &amp; safe routes</p>
              </div>
            </div>
            <app-icon name="chevron-right" cls="w-5 h-5 text-[#6D7979] dark:text-[#A1A1AA] shrink-0" />
          </a>

          <!-- Hero 220px SOS Button with Layered Pulsing Rings (Stitch 3._home_protected 1:1) -->
          <section class="flex flex-col items-center justify-center py-3" aria-label="Emergency SOS Trigger">
            <div class="relative flex items-center justify-center w-[264px] h-[264px]">
              <div class="sos-ring-outer absolute inset-0 rounded-full bg-[#E0245E]/20"></div>
              <div class="sos-ring-inner absolute inset-4 rounded-full bg-[#E0245E]/30"></div>
              <button
                type="button"
                (click)="sos.startSosFlow(auth.user()?.silentSos ? 'silent' : 'button')"
                aria-label="Trigger SOS Emergency Alert"
                class="relative w-[220px] h-[220px] rounded-full bg-[#BD0049] hover:bg-[#E0245E] text-white shadow-xl hover:scale-[1.02] active:scale-[0.97] transition-all flex flex-col items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E0245E]/50"
              >
                <app-icon name="radio" cls="w-10 h-10" />
                <span class="font-['Plus_Jakarta_Sans'] text-[32px] leading-[40px] font-bold tracking-tight">{{ i18n.t('sosTitle') }}</span>
                <span class="text-xs text-white/90 font-medium">{{ i18n.t('tapForHelp') }}</span>
              </button>
            </div>
          </section>

          <!-- Stitch 4-Column Quick-Action Row (1:1 Lucide Icons) -->
          <section aria-label="Quick safety actions" class="grid grid-cols-4 gap-2">
            <a
              routerLink="/tools"
              class="p-2 min-h-[84px] rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#006768] dark:hover:border-[#72D6D8]"
            >
              <span class="w-10 h-10 rounded-full bg-[#E6D2FF] text-[#241638] dark:bg-[#27272A] dark:text-[#EDDCFF] inline-flex items-center justify-center">
                <app-icon name="phone-incoming" cls="w-5 h-5" />
              </span>
              <span class="text-xs font-medium">Fake Call</span>
            </a>

            <a
              routerLink="/tools"
              class="p-2 min-h-[84px] rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#006768] dark:hover:border-[#72D6D8]"
            >
              <span class="w-10 h-10 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center">
                <app-icon name="navigation" cls="w-5 h-5" />
              </span>
              <span class="text-xs font-medium">Safe Journey</span>
            </a>

            <button
              type="button"
              (click)="sos.startSosFlow('manual_share')"
              class="p-2 min-h-[84px] rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#006768] dark:hover:border-[#72D6D8]"
            >
              <span class="w-10 h-10 rounded-full bg-[#D3F3F3] text-[#006768] dark:bg-[#0F8B8D]/25 dark:text-[#72D6D8] inline-flex items-center justify-center">
                <app-icon name="share-2" cls="w-5 h-5" />
              </span>
              <span class="text-xs font-medium">{{ i18n.t('shareLiveNow') }}</span>
            </button>

            <a
              routerLink="/resources"
              class="p-2 min-h-[84px] rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[#006768] dark:hover:border-[#72D6D8]"
            >
              <span class="w-10 h-10 rounded-full bg-[#E6DEFF] text-[#1D0061] dark:bg-[#491AC6] dark:text-[#E6DEFF] inline-flex items-center justify-center">
                <app-icon name="life-buoy" cls="w-5 h-5" />
              </span>
              <span class="text-xs font-medium">Help &amp; 112</span>
            </a>
          </section>

          <!-- Trusted Circle Row (Stitch 3._home_protected 1:1) -->
          <section class="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] flex items-center justify-between gap-3">
            <div class="flex flex-col gap-1.5">
              <h2 class="text-[13px] font-semibold text-[#1E1929] dark:text-[#F5F2FA] font-['Plus_Jakarta_Sans']">
                Trusted Circle ({{ approvedCount() }} ready)
              </h2>
              <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">
                Up to 5 guardians · Consent-first sharing
              </p>
            </div>
            <a
              routerLink="/trusted"
              class="min-h-[44px] px-4 rounded-full bg-[#EFE9F8] dark:bg-[#1C1C22] text-[13px] font-semibold font-['Plus_Jakarta_Sans'] inline-flex items-center"
            >
              Manage
            </a>
          </section>
        }
      </div>
    }
  `,
})
export class HomePageComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  i18n = inject(I18nService);
  sos = inject(SosSessionService);
  private http = inject(HttpClient);
  private toast = inject(ToastService);

  @ViewChild('localVideo') set localVideoSetter(el: ElementRef<HTMLVideoElement> | undefined) {
    this.localVideoEl = el?.nativeElement || null;
    this.syncLocalVideo();
  }
  @ViewChild('remoteVideo') set remoteVideoSetter(el: ElementRef<HTMLVideoElement> | undefined) {
    this.remoteVideoEl = el?.nativeElement || null;
    this.syncRemoteVideo();
  }

  private localVideoEl: HTMLVideoElement | null = null;
  private remoteVideoEl: HTMLVideoElement | null = null;
  private timerInterval: any = null;

  links = signal<any[]>([]);
  elapsedSec = signal(0);

  supportsScreenShare = Boolean(
    typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia
  );
  isInsecureHttp = Boolean(
    typeof window !== 'undefined' && !window.isSecureContext && location.hostname !== 'localhost'
  );

  approvedCount = computed(
    () => this.links().filter((l) => l.status === 'approved').length
  );
  elapsedFormatted = computed(() => {
    const s = this.elapsedSec();
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });
  guardianMapCenter = computed<[number, number]>(() => {
    const loc = this.sos.currentLoc() || this.sos.guardianAlert()?.lastLocation;
    return loc?.lat ? [loc.lat, loc.lng] : [23.0225, 72.5714];
  });
  guardianMarkers = computed<MapMarker[]>(() => {
    const loc = this.sos.currentLoc() || this.sos.guardianAlert()?.lastLocation;
    return loc?.lat
      ? [{ lat: loc.lat, lng: loc.lng, popup: this.sos.guardianAlert()?.user?.name }]
      : [];
  });

  constructor() {
    effect(() => {
      this.sos.mediaStreamSignal();
      this.syncLocalVideo();
    });
    effect(() => {
      this.sos.remoteStreamSignal();
      this.syncRemoteVideo();
    });
  }

  private syncLocalVideo() {
    const stream = this.sos.mediaStreamSignal();
    if (this.localVideoEl && stream) {
      this.localVideoEl.srcObject = stream;
      this.localVideoEl.muted = true;
      this.localVideoEl.volume = 0;
      this.localVideoEl.play().catch(() => {});
    }
  }

  private syncRemoteVideo() {
    const stream = this.sos.remoteStreamSignal();
    if (this.remoteVideoEl && stream) {
      this.remoteVideoEl.srcObject = stream;
      this.remoteVideoEl.muted = this.sos.remoteMuted();
      this.remoteVideoEl.play().catch(() => {});
    }
  }

  async ngOnInit() {
    await this.sos.initForUser();
    this.timerInterval = setInterval(() => {
      const a = this.sos.activeAlert();
      if (a?.startTime) {
        this.elapsedSec.set(
          Math.max(0, Math.round((Date.now() - new Date(a.startTime).getTime()) / 1000))
        );
      } else {
        this.elapsedSec.set(0);
      }
    }, 1000);

    try {
      const endpoint =
        this.auth.user()?.role === 'trusted' ? '/api/trusted/linked-users' : '/api/trusted';
      const linksRes: any = await firstValueFrom(this.http.get(endpoint));
      this.links.set(linksRes.links || []);
    } catch {
      // non-blocking
    }
  }

  ngOnDestroy() {
    if (this.timerInterval) clearInterval(this.timerInterval);
  }

  toggleRemoteMute() {
    this.sos.remoteMuted.update((v) => !v);
    if (this.remoteVideoEl) {
      this.remoteVideoEl.muted = this.sos.remoteMuted();
      this.remoteVideoEl.play().catch(() => {});
    }
  }

  quickSharePin() {
    if (!navigator.geolocation) {
      this.toast.show('Geolocation not supported', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const url = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`Sharing my check-in location via SafeHer: ${url}`)}`,
          '_blank'
        );
        this.toast.show('Location pin copied & opened in WhatsApp!', 'success');
      },
      () => this.toast.show('Allow location permission to share your pin.', 'error'),
      { timeout: 5000 }
    );
  }

  copyTracking() {
    navigator.clipboard?.writeText(this.sos.trackingUrl());
    this.toast.show('Tracking link copied', 'success');
  }
}
