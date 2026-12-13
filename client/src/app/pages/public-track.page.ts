import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SocketService } from '../core/services/socket.service';
import { LeafletMapComponent } from '../shared/components/leaflet-map.component';
import { IconComponent } from '../shared/components/icon.component';

@Component({
  selector: 'app-public-track-page',
  standalone: true,
  imports: [DatePipe, LeafletMapComponent, IconComponent],
  template: `
    @if (error()) {
      <div class="min-h-screen flex items-center justify-center p-6 bg-[#F5F2FA] dark:bg-[#09090B] text-center">
        <div class="max-w-md rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-8 space-y-3 shadow-xl">
          <div class="w-14 h-14 mx-auto rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] inline-flex items-center justify-center">
            <app-icon name="shield-check" cls="w-7 h-7" />
          </div>
          <h1 class="text-xl font-bold text-[#1E1929] dark:text-[#F5F2FA] font-['Plus_Jakarta_Sans']">Tracking Unavailable</h1>
          <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">{{ error() }}</p>
        </div>
      </div>
    } @else {
      @if (tracking(); as trk) {
        <div class="min-h-screen bg-[#F5F2FA] dark:bg-[#09090B] p-4 sm:p-8">
          <div class="max-w-3xl mx-auto space-y-5">
            <div class="rounded-2xl bg-[#670024] border border-[#E0245E] text-white p-5 shadow-lg flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-xs uppercase tracking-wider font-semibold text-[#FFD9DD]">SafeHer Live Tracking</p>
                <h1 class="text-xl font-bold font-['Plus_Jakarta_Sans']">{{ trk.userName }} — SOS Active</h1>
              </div>
              <div class="flex items-center gap-3 text-xs font-semibold">
                <span class="bg-white/20 px-3 py-1.5 rounded-full font-mono">{{ trk.startTime | date: 'shortTime' }}</span>
                @if (trk.batteryLevel !== undefined) {
                  <span class="bg-white/20 px-3 py-1.5 rounded-full inline-flex items-center gap-1">
                    <app-icon name="battery-medium" cls="w-4 h-4 text-[#72D6D8]" />
                    <span>{{ trk.batteryLevel }}%</span>
                  </span>
                }
              </div>
            </div>

            <app-leaflet-map
              [center]="mapCenter()"
              [markers]="mapMarkers()"
              [polyline]="trail()"
              mapClass="h-96 w-full rounded-2xl overflow-hidden border border-[#D7CFE6] dark:border-[#27272A] shadow"
            />

            <div class="flex justify-center">
              <a href="tel:112" class="min-h-[48px] px-7 rounded-full bg-[#E0245E] hover:bg-[#BD0049] text-white font-bold text-sm shadow-lg inline-flex items-center gap-2">
                <app-icon name="phone-call" cls="w-4 h-4" />
                <span>Call Emergency (112)</span>
              </a>
            </div>
          </div>
        </div>
      }
    }
  `,
})
export class PublicTrackPageComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private socketSvc = inject(SocketService);

  tracking = signal<any>(null);
  error = signal('');
  trail = signal<[number, number][]>([]);

  mapCenter = computed<[number, number]>(() => {
    const loc = this.tracking()?.lastLocation;
    return loc?.lat ? [loc.lat, loc.lng] : [23.0225, 72.5714];
  });
  mapMarkers = computed(() => {
    const loc = this.tracking()?.lastLocation;
    return loc?.lat ? [{ lat: loc.lat, lng: loc.lng, popup: this.tracking()?.userName }] : [];
  });

  async ngOnInit() {
    const token = this.route.snapshot.paramMap.get('token') || '';
    try {
      const res: any = await firstValueFrom(this.http.get(`/api/alerts/track/${token}`));
      this.tracking.set(res.tracking);
      this.trail.set((res.tracking.locations || []).map((p: any) => [p.lat, p.lng]));

      const sock = this.socketSvc.getSocket({ trackingToken: token });
      sock.emit('join-room', { alertId: res.tracking.alertId });
      sock.on('location-update', (pt: any) => {
        this.tracking.update((prev) =>
          prev
            ? {
                ...prev,
                lastLocation: { lat: pt.lat, lng: pt.lng },
                batteryLevel: pt.batteryLevel ?? prev.batteryLevel,
              }
            : prev
        );
        this.trail.update((prev) => [...prev.slice(-199), [pt.lat, pt.lng]]);
      });
      sock.on('alert-ended', () => {
        this.error.set('This alert has ended. The user has marked themselves safe.');
        this.tracking.set(null);
      });
    } catch (err: any) {
      this.error.set(err?.error?.message || 'Tracking link is invalid or has expired.');
    }
  }

  ngOnDestroy() {
    this.socketSvc.disconnect();
  }
}
