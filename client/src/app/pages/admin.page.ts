import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { SocketService } from '../core/services/socket.service';
import { ToastService } from '../core/services/toast.service';
import { LeafletMapComponent } from '../shared/components/leaflet-map.component';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [FormsModule, LeafletMapComponent],
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Admin Command Center</h2>
        <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">Real-time SOS monitoring, analytics, report verification, and moderation.</p>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4">
          <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Active SOS</p>
          <p class="text-2xl font-extrabold mt-1 text-[#E0245E]">{{ dashboard()?.stats?.activeAlertsCount ?? 0 }}</p>
        </div>
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4">
          <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Total Users</p>
          <p class="text-2xl font-extrabold mt-1 text-[#006768] dark:text-[#72D6D8]">{{ dashboard()?.stats?.totalUsers ?? 0 }}</p>
        </div>
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4">
          <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Pending Reports</p>
          <p class="text-2xl font-extrabold mt-1 text-[#F59E0B]">{{ dashboard()?.stats?.pendingReports ?? 0 }}</p>
        </div>
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4">
          <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Avg Response (s)</p>
          <p class="text-2xl font-extrabold mt-1 text-[#12B76A]">{{ analytics()?.avgResponseSeconds ?? 0 }}</p>
        </div>
      </div>

      <app-leaflet-map
        [markers]="alertMarkers()"
        [zones]="hotspotZones()"
        mapClass="h-64 w-full rounded-2xl overflow-hidden border border-[#D7CFE6] dark:border-[#27272A]"
      />

      <section class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-3">
        <h3 class="font-semibold text-sm text-[#1D152B] dark:text-[#F4EFFB]">Unsafe Area Reports ({{ reports().length }})</h3>
        <div class="space-y-2 max-h-64 overflow-y-auto">
          @for (r of reports(); track r._id) {
            <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF8FD] dark:bg-[#000000] text-xs">
              <div>
                <p class="font-semibold capitalize text-[#1D152B] dark:text-[#F4EFFB]">{{ r.category.replace('_', ' ') }} · [{{ r.status }}]</p>
                <p class="text-[#5A4D73] dark:text-[#A1A1AA]">{{ r.description }}</p>
              </div>
              @if (r.status === 'pending') {
                <div class="flex gap-1.5">
                  <button (click)="verifyReport(r._id, 'verified')" class="px-2.5 py-1.5 rounded-full bg-[#006768] text-white font-semibold">✓</button>
                  <button (click)="verifyReport(r._id, 'rejected')" class="px-2.5 py-1.5 rounded-full bg-[#E0245E] text-white font-semibold">✕</button>
                </div>
              }
            </div>
          }
        </div>
      </section>

      <div class="grid md:grid-cols-2 gap-5">
        <form (ngSubmit)="addPlace()" class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-3">
          <h3 class="font-semibold text-sm text-[#1D152B] dark:text-[#F4EFFB]">Add Police / Hospital</h3>
          <input type="text" name="placeName" required placeholder="Place name" [(ngModel)]="placeName" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3 py-2 text-xs text-[#1D152B] dark:text-[#F4EFFB]" />
          <div class="grid grid-cols-2 gap-2">
            <select name="placeType" [(ngModel)]="placeType" class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3 py-2 text-xs text-[#1D152B] dark:text-[#F4EFFB]">
              <option value="police">Police</option>
              <option value="hospital">Hospital</option>
              <option value="pharmacy">Pharmacy</option>
              <option value="shelter">Shelter</option>
            </select>
            <input type="text" name="placePhone" placeholder="Phone" [(ngModel)]="placePhone" class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3 py-2 text-xs text-[#1D152B] dark:text-[#F4EFFB]" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <input type="text" name="placeLat" required [(ngModel)]="placeLat" class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3 py-2 text-xs text-[#1D152B] dark:text-[#F4EFFB]" />
            <input type="text" name="placeLng" required [(ngModel)]="placeLng" class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3 py-2 text-xs text-[#1D152B] dark:text-[#F4EFFB]" />
          </div>
          <button type="submit" class="w-full py-2.5 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-xs font-semibold">Add Place</button>
        </form>

        <section class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-3">
          <h3 class="font-semibold text-sm text-[#1D152B] dark:text-[#F4EFFB]">User Accounts ({{ users().length }})</h3>
          <div class="space-y-2 max-h-60 overflow-y-auto">
            @for (u of users(); track u.id) {
              <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8FD] dark:bg-[#000000] text-xs">
                <div>
                  <p class="font-semibold text-[#1D152B] dark:text-[#F4EFFB]">{{ u.name }} <span class="text-[#786D8F] dark:text-[#A1A1AA]">({{ u.role }})</span></p>
                  <p class="text-[#5A4D73] dark:text-[#A1A1AA]">{{ u.email || u.phone }}</p>
                </div>
                @if (u.role !== 'admin') {
                  <button
                    (click)="toggleBlock(u.id)"
                    class="px-3 py-1.5 rounded-full font-semibold"
                    [class]="u.isBlocked ? 'bg-[#E8F4F4] text-[#006768]' : 'bg-[#FFE9EE] text-[#BD0049]'"
                  >
                    {{ u.isBlocked ? 'Unblock' : 'Block' }}
                  </button>
                }
              </div>
            }
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AdminPageComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private socketSvc = inject(SocketService);

  dashboard = signal<any>(null);
  analytics = signal<any>(null);
  users = signal<any[]>([]);
  reports = signal<any[]>([]);

  placeName = '';
  placeType = 'police';
  placePhone = '';
  placeLat = '23.0225';
  placeLng = '72.5714';

  alertMarkers = computed(() =>
    (this.dashboard()?.activeAlerts || [])
      .filter((a: any) => a.lastLocation?.lat)
      .map((a: any) => ({
        lat: a.lastLocation.lat,
        lng: a.lastLocation.lng,
        color: '#e11d48',
        popup: `${a.user?.name} (${a.triggerType})`,
      }))
  );
  hotspotZones = computed(() =>
    (this.analytics()?.hotspots || []).map((h: any) => ({
      lat: h.location.lat,
      lng: h.location.lng,
      radius: 250,
      label: h.category,
    }))
  );

  async ngOnInit() {
    await this.loadAll();
    const sock = this.socketSvc.getSocket();
    sock.on('alert-started', () => this.loadAll());
    sock.on('alert-ended', () => this.loadAll());
  }

  ngOnDestroy() {
    const sock = this.socketSvc.getSocket();
    sock.off('alert-started');
    sock.off('alert-ended');
  }

  async loadAll() {
    try {
      const [dash, ana, usr, rep]: any = await Promise.all([
        firstValueFrom(this.http.get('/api/admin/dashboard')),
        firstValueFrom(this.http.get('/api/admin/analytics')),
        firstValueFrom(this.http.get('/api/admin/users')),
        firstValueFrom(this.http.get('/api/admin/reports')),
      ]);
      this.dashboard.set(dash);
      this.analytics.set(ana.analytics);
      this.users.set(usr.users || []);
      this.reports.set(rep.reports || []);
    } catch {
      this.toast.show('Failed to load admin data', 'error');
    }
  }

  async verifyReport(id: string, status: 'verified' | 'rejected') {
    await firstValueFrom(this.http.patch(`/api/admin/reports/${id}`, { status }));
    this.toast.show(`Report ${status}`, 'info');
    await this.loadAll();
  }

  async toggleBlock(id: string) {
    const res: any = await firstValueFrom(this.http.patch(`/api/admin/users/${id}/block`, {}));
    this.toast.show(res.isBlocked ? 'User blocked' : 'User unblocked', 'info');
    await this.loadAll();
  }

  async addPlace() {
    await firstValueFrom(
      this.http.post('/api/admin/places', {
        name: this.placeName,
        type: this.placeType,
        phone: this.placePhone,
        lat: Number(this.placeLat),
        lng: Number(this.placeLng),
      })
    );
    this.placeName = '';
    this.placePhone = '';
    this.toast.show('Help place added!', 'success');
    await this.loadAll();
  }
}
