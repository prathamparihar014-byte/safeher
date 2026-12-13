import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { jsPDF } from 'jspdf';
import { ToastService } from '../core/services/toast.service';
import { LeafletMapComponent } from '../shared/components/leaflet-map.component';

@Component({
  selector: 'app-history-page',
  standalone: true,
  imports: [FormsModule, DatePipe, LeafletMapComponent],
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Incident History</h2>
        <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
          Immutable record of alerts, location trails, evidence, and watchers.
        </p>
      </div>

      <div class="flex flex-wrap gap-3">
        <input
          type="text"
          name="search"
          [(ngModel)]="search"
          (ngModelChange)="fetchAlerts()"
          placeholder="Search by trigger (button, shake, voice...)"
          class="flex-1 min-w-[200px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-sm text-[#1D152B] dark:text-[#F4EFFB]"
        />
        <select
          name="statusFilter"
          [(ngModel)]="statusFilter"
          (change)="fetchAlerts()"
          class="px-4 py-2.5 rounded-xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-sm text-[#1D152B] dark:text-[#F4EFFB]"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      @if (alerts().length === 0) {
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-dashed border-[#D7CFE6] dark:border-[#27272A] p-8 text-center">
          <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">No recorded alerts match your filter.</p>
        </div>
      } @else {
        <div class="space-y-3">
          @for (a of alerts(); track a._id) {
            <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
              <div class="space-y-1">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] capitalize">
                    {{ a.triggerType.replace('_', ' ') }} SOS
                  </span>
                  <span
                    class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                    [class]="a.status === 'active' ? 'bg-[#FFE9EE] dark:bg-[#670024] text-[#BD0049] dark:text-[#FFD9E1]' : 'bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8]'"
                  >
                    {{ a.status }}
                  </span>
                </div>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">
                  {{ a.startTime | date: 'short' }}
                  @if (a.durationSeconds > 0) {
                    · Duration: {{ a.durationSeconds }}s
                  }
                </p>
              </div>
              <button
                type="button"
                [disabled]="loadingDetail()"
                (click)="openDetail(a._id)"
                class="px-4 py-2 rounded-full bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8] text-xs font-semibold min-h-[40px]"
              >
                {{ loadingDetail() === a._id ? 'Loading...' : 'View Details' }}
              </button>
            </div>
          }
        </div>
      }

      <!-- Incident Detail Modal (Always opens immediately in viewport) -->
      @if (detail(); as d) {
        <div
          class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          (click)="detail.set(null)"
        >
          <div
            class="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 sm:p-6 space-y-5 shadow-2xl"
            (click)="$event.stopPropagation()"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span class="text-[11px] font-bold uppercase tracking-wider text-[#006768] dark:text-[#72D6D8]">
                  Incident Report
                </span>
                <h3 class="text-xl font-bold text-[#1E1929] dark:text-[#F5F2FA] font-['Plus_Jakarta_Sans'] capitalize">
                  {{ d.alert.triggerType.replace('_', ' ') }} SOS
                </h3>
              </div>
              <div class="flex gap-2">
                <button
                  type="button"
                  (click)="exportPdf(d)"
                  class="px-4 py-2 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-xs font-semibold min-h-[40px]"
                >
                  Export PDF
                </button>
                <button
                  type="button"
                  (click)="detail.set(null)"
                  class="px-4 py-2 rounded-full bg-[#F5F2FA] dark:bg-[#1C1C22] text-[#3D4949] dark:text-[#A1A1AA] border border-[#D7CFE6] dark:border-[#27272A] text-xs font-semibold min-h-[40px]"
                >
                  Close
                </button>
              </div>
            </div>

            <!-- Key Incident Metrics: Start Time, Duration, Protector Response, Status -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3">
                <p class="text-[#6D7979] dark:text-[#A1A1AA]">SOS Started</p>
                <p class="font-semibold text-[#1E1929] dark:text-[#F5F2FA] mt-0.5">{{ d.alert.startTime | date: 'short' }}</p>
              </div>
              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3">
                <p class="text-[#6D7979] dark:text-[#A1A1AA]">SOS Duration</p>
                <p class="font-mono font-bold text-[#006768] dark:text-[#72D6D8] mt-0.5">
                  {{ formatDuration(d.alert) }}
                </p>
              </div>
              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3">
                <p class="text-[#6D7979] dark:text-[#A1A1AA]">Protector Response</p>
                <p class="font-semibold mt-0.5" [class]="respondedCount(d.alert) > 0 ? 'text-[#006768] dark:text-[#72D6D8]' : 'text-amber-600 dark:text-amber-400'">
                  {{ respondedCount(d.alert) > 0 ? respondedCount(d.alert) + ' Responded' : 'No response yet' }}
                </p>
              </div>
              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-3">
                <p class="text-[#6D7979] dark:text-[#A1A1AA]">Alert Status</p>
                <p class="font-semibold capitalize mt-0.5" [class]="d.alert.status === 'active' ? 'text-[#E0245E]' : 'text-[#006768] dark:text-[#72D6D8]'">
                  {{ d.alert.status }}
                </p>
              </div>
            </div>

            <!-- Location & Trail -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold uppercase tracking-wider text-[#3D4949] dark:text-[#A1A1AA]">
                  Location &amp; Trail ({{ d.locations?.length || 0 }} pts)
                </p>
                @if (lastCoords(d); as coords) {
                  <a
                    [href]="'https://maps.google.com/?q=' + coords.lat + ',' + coords.lng"
                    target="_blank"
                    rel="noreferrer"
                    class="text-xs font-semibold text-[#006768] dark:text-[#72D6D8] underline"
                  >
                    Open in Google Maps ({{ coords.lat.toFixed(4) }}, {{ coords.lng.toFixed(4) }})
                  </a>
                }
              </div>

              @if (d.locations?.length > 0) {
                <app-leaflet-map
                  [center]="detailCenter()"
                  [markers]="detailMarkers()"
                  [polyline]="detailPolyline()"
                  mapClass="h-56 w-full rounded-2xl overflow-hidden border border-[#D7CFE6] dark:border-[#27272A]"
                />
              } @else {
                <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-dashed border-[#D7CFE6] dark:border-[#27272A] p-4 text-xs text-[#5A4D73] dark:text-[#A1A1AA]">
                  No GPS coordinates were captured for this alert.
                </div>
              }
            </div>

            <!-- Protector Response & Watchers -->
            <div class="grid sm:grid-cols-2 gap-4 text-xs">
              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-4 space-y-2">
                <p class="font-semibold text-[#006768] dark:text-[#72D6D8]">
                  Notified Protectors ({{ d.alert.notifiedContacts?.length || 0 }})
                </p>
                @if ((d.alert.notifiedContacts?.length || 0) === 0) {
                  <p class="text-[#5A4D73] dark:text-[#A1A1AA]">No trusted protectors linked during this alert.</p>
                } @else {
                  @for (c of d.alert.notifiedContacts || []; track $index) {
                    <div class="flex items-center justify-between gap-2 py-1 border-b last:border-0 border-[#EDE7F6] dark:border-[#27272A]">
                      <div>
                        <p class="font-medium text-[#1E1929] dark:text-[#F5F2FA]">{{ c.name }}</p>
                        <p class="text-[11px] text-[#6D7979] dark:text-[#A1A1AA]">{{ c.channels?.join(', ') || 'App alert' }}</p>
                      </div>
                      <span
                        class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                        [class]="c.respondedAt ? 'bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8]' : 'bg-[#EFE9F8] dark:bg-[#1C1C22] text-[#6D7979] dark:text-[#A1A1AA]'"
                      >
                        {{ c.respondedAt ? 'Responded' : 'Not responded' }}
                      </span>
                    </div>
                  }
                }
              </div>

              <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-4 space-y-2">
                <p class="font-semibold text-[#006768] dark:text-[#72D6D8]">
                  Watched By ({{ d.alert.watchedBy?.length || 0 }})
                </p>
                @if ((d.alert.watchedBy?.length || 0) === 0) {
                  <p class="text-[#5A4D73] dark:text-[#A1A1AA]">No live stream viewers recorded.</p>
                } @else {
                  @for (w of d.alert.watchedBy || []; track $index) {
                    <p class="text-[#1E1929] dark:text-[#F5F2FA]">
                      • {{ w.viewerName }} <span class="text-[#6D7979] dark:text-[#A1A1AA]">({{ w.via }} · {{ w.watchedAt | date: 'shortTime' }})</span>
                    </p>
                  }
                }
              </div>
            </div>

            @if (d.evidence?.length > 0) {
              <div class="space-y-2">
                <p class="text-xs font-semibold uppercase text-[#5A4D73] dark:text-[#A1A1AA]">
                  Immutable Evidence Files ({{ d.evidence.length }})
                </p>
                <div class="flex flex-wrap gap-2">
                  @for (ev of d.evidence; track ev._id) {
                    <a
                      [href]="ev.url"
                      target="_blank"
                      rel="noreferrer"
                      class="px-3.5 py-1.5 rounded-full bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-xs font-medium text-[#006768] dark:text-[#72D6D8] border border-[#0F8B8D]/30"
                    >
                      {{ ev.type.toUpperCase() }} #{{ $index + 1 }} · {{ ev.timestamp | date: 'shortTime' }}
                    </a>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class HistoryPageComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);

  alerts = signal<any[]>([]);
  detail = signal<any>(null);
  loadingDetail = signal<string | null>(null);
  statusFilter = '';
  search = '';

  detailCenter = computed<[number, number]>(() => {
    const locs = this.detail()?.locations || [];
    if (locs.length === 0) return [23.0225, 72.5714];
    const last = locs[locs.length - 1];
    return [last.lat, last.lng];
  });
  detailMarkers = computed(() => {
    const locs = this.detail()?.locations || [];
    if (locs.length === 0) return [];
    const last = locs[locs.length - 1];
    return [{ lat: last.lat, lng: last.lng, popup: 'Last recorded position' }];
  });
  detailPolyline = computed<[number, number][]>(() =>
    (this.detail()?.locations || []).map((p: any) => [p.lat, p.lng])
  );

  async ngOnInit() {
    await this.fetchAlerts();
  }

  async fetchAlerts() {
    try {
      const params: any = {};
      if (this.statusFilter) params.status = this.statusFilter;
      if (this.search.trim()) params.q = this.search.trim();
      const res: any = await firstValueFrom(this.http.get('/api/alerts', { params }));
      this.alerts.set(res.alerts || []);
    } catch {
      this.toast.show('Failed to load alert history', 'error');
    }
  }

  async openDetail(id: string) {
    this.loadingDetail.set(id);
    try {
      const res: any = await firstValueFrom(this.http.get(`/api/alerts/${id}`));
      this.detail.set(res);
    } catch {
      this.toast.show('Could not load incident details', 'error');
    } finally {
      this.loadingDetail.set(null);
    }
  }

  formatDuration(alert: any): string {
    const sec = Number(alert?.durationSeconds || 0);
    if (sec > 0) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return m > 0 ? `${m}m ${s}s` : `${s}s`;
    }
    if (alert?.status === 'active' && alert?.startTime) {
      const liveSec = Math.max(1, Math.round((Date.now() - new Date(alert.startTime).getTime()) / 1000));
      const m = Math.floor(liveSec / 60);
      const s = liveSec % 60;
      return m > 0 ? `${m}m ${s}s (Live)` : `${s}s (Live)`;
    }
    return '0s';
  }

  respondedCount(alert: any): number {
    return (alert?.notifiedContacts || []).filter((c: any) => Boolean(c.respondedAt)).length;
  }

  lastCoords(d: any): { lat: number; lng: number } | null {
    const locs = d?.locations || [];
    if (locs.length > 0) {
      const last = locs[locs.length - 1];
      if (last?.lat && last?.lng) return { lat: last.lat, lng: last.lng };
    }
    const lastLoc = d?.alert?.lastLocation;
    if (lastLoc?.lat && lastLoc?.lng) return { lat: lastLoc.lat, lng: lastLoc.lng };
    return null;
  }

  exportPdf({ alert, locations = [], evidence = [] }: any) {
    const doc = new jsPDF();
    let y = 18;
    doc.setFontSize(18);
    doc.setTextColor(76, 29, 149);
    doc.text('SafeHer — Incident Safety Report', 14, y);
    y += 10;
    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    doc.text(`Alert ID: ${alert._id}`, 14, y);
    y += 6;
    doc.text(`User: ${alert.user?.name || 'N/A'}`, 14, y);
    y += 6;
    doc.text(`Status: ${alert.status.toUpperCase()} | Trigger: ${alert.triggerType}`, 14, y);
    y += 6;
    doc.text(`Started: ${new Date(alert.startTime).toLocaleString()}`, 14, y);
    y += 10;
    doc.setFontSize(12);
    doc.setTextColor(225, 29, 72);
    doc.text(`Location Trail (${locations.length} points) | Evidence (${evidence.length})`, 14, y);
    doc.save(`SafeHer-Incident-${alert._id}.pdf`);
  }
}
