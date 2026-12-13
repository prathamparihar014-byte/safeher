import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../core/services/toast.service';
import { LeafletMapComponent, MapMarker, MapZone } from '../shared/components/leaflet-map.component';

@Component({
  selector: 'app-safety-map-page',
  standalone: true,
  imports: [FormsModule, LeafletMapComponent],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Safety Map &amp; Nearby Help</h2>
          <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
            View unsafe zones, find 24/7 police &amp; hospitals, and plan safer routes.
          </p>
        </div>

        <div class="flex gap-2">
          @for (item of tabs; track item.id) {
            <button
              type="button"
              (click)="tab.set(item.id)"
              class="px-4 py-2 rounded-full text-xs font-semibold transition-colors"
              [class]="
                tab() === item.id
                  ? 'bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738]'
                  : 'bg-white dark:bg-[#141417] text-[#5A4D73] dark:text-[#A1A1AA] border border-[#D7CFE6] dark:border-[#27272A]'
              "
            >
              {{ item.label }}
            </button>
          }
        </div>
      </div>

      @if (proximityWarning()) {
        <div role="alert" class="rounded-2xl bg-[#E0245E] text-white px-4 py-3 text-sm font-semibold shadow-lg">
          ⚠ Caution: You are within 350m of a reported unsafe area. Stay on well-lit main roads.
        </div>
      }

      <app-leaflet-map
        [center]="center()"
        [markers]="mapMarkers()"
        [zones]="zones()"
        [routeLine]="routeLine()"
        [enableClick]="tab() === 'report'"
        (mapClick)="onMapPick($event)"
        mapClass="h-80 w-full rounded-3xl overflow-hidden border border-[#D7CFE6] dark:border-[#27272A] shadow"
      />

      @if (tab() === 'report') {
        <form (ngSubmit)="submitReport()" class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm">
          <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">
            Tap anywhere on the map above to pin the unsafe spot ({{ pickedLoc().lat.toFixed(4) }}, {{ pickedLoc().lng.toFixed(4) }}).
          </p>
          <div class="grid sm:grid-cols-2 gap-4">
            <select name="category" [(ngModel)]="category" class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]">
              <option value="poor_lighting">Poor Lighting / Dark Street</option>
              <option value="harassment">Harassment / Catcalling</option>
              <option value="stalking">Stalking Risk</option>
              <option value="isolated_area">Isolated Area</option>
              <option value="unsafe_transport">Unsafe Transit Stop</option>
              <option value="other">Other</option>
            </select>
            <input type="file" accept="image/*" (change)="onFileSelect($event)" class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]" />
          </div>
          <textarea name="description" required rows="2" [(ngModel)]="description" placeholder="Describe what makes this area unsafe..." class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]"></textarea>
          <label class="flex items-center gap-2 text-xs font-medium cursor-pointer text-[#1D152B] dark:text-[#F4EFFB]">
            <input type="checkbox" name="anonymous" [(ngModel)]="anonymous" class="accent-[#E0245E]" />
            Submit anonymously
          </label>
          <button type="submit" class="px-6 py-3 rounded-full bg-[#E0245E] hover:bg-[#BD0049] text-white font-semibold text-sm min-h-[44px]">
            Submit Unsafe Area Report
          </button>
        </form>
      }

      @if (tab() === 'route') {
        <form (ngSubmit)="findSafeRoute()" class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm">
          <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Safe Route Finder (Avoids Reported Red Zones)</h3>
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Destination Latitude</label>
              <input type="text" name="destLat" [(ngModel)]="destLat" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2 text-sm text-[#1D152B] dark:text-[#F4EFFB]" />
            </div>
            <div>
              <label class="block text-xs text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Destination Longitude</label>
              <input type="text" name="destLng" [(ngModel)]="destLng" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2 text-sm text-[#1D152B] dark:text-[#F4EFFB]" />
            </div>
          </div>
          <button type="submit" class="px-6 py-2.5 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm min-h-[44px]">
            Suggest Safest Route
          </button>
          @if (routeNote()) {
            <p class="text-xs font-medium text-[#006768] dark:text-[#72D6D8]">{{ routeNote() }}</p>
          }
        </form>
      }

      <!-- Nearby Help -->
      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Nearby Help Centers</h3>
          <select name="placeFilter" [(ngModel)]="placeFilter" (change)="loadData()" class="px-3 py-1.5 rounded-full bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] text-xs text-[#1D152B] dark:text-[#F4EFFB]">
            <option value="">All types</option>
            <option value="police">Police</option>
            <option value="hospital">Hospitals</option>
            <option value="pharmacy">Pharmacies</option>
            <option value="shelter">Shelters</option>
          </select>
        </div>

        <div class="grid sm:grid-cols-2 gap-3">
          @for (p of places(); track p._id) {
            <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex items-center justify-between gap-3 shadow-sm">
              <div>
                <p class="font-semibold text-sm text-[#1D152B] dark:text-[#F4EFFB]">{{ p.name }}</p>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] capitalize mt-0.5">{{ p.type }} · {{ p.address || 'Open 24x7' }}</p>
              </div>
              @if (p.phone) {
                <a [href]="'tel:' + p.phone" class="px-3.5 py-2 rounded-full bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8] text-xs font-bold shrink-0">
                  📞 {{ p.phone }}
                </a>
              }
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class SafetyMapPageComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);

  tabs = [
    { id: 'map', label: 'Map & Help' },
    { id: 'report', label: 'Report Spot' },
    { id: 'route', label: 'Safe Route' },
  ];

  tab = signal('map');
  center = signal<[number, number]>([23.0225, 72.5714]);
  pickedLoc = signal<{ lat: number; lng: number }>({ lat: 23.0225, lng: 72.5714 });
  reports = signal<any[]>([]);
  places = signal<any[]>([]);
  placeFilter = '';
  proximityWarning = signal(false);

  category = 'poor_lighting';
  description = '';
  anonymous = false;
  photo: File | null = null;

  destLat = '23.0350';
  destLng = '72.5850';
  routeLine = signal<[number, number][]>([]);
  routeNote = signal('');

  mapMarkers = computed<MapMarker[]>(() => {
    const list: MapMarker[] = this.places().map((p) => ({
      lat: p.lat,
      lng: p.lng,
      color: p.type === 'police' ? '#2563eb' : p.type === 'hospital' ? '#10b981' : '#7c3aed',
      popup: `<strong>${p.name}</strong><br/>${p.type.toUpperCase()} · ${p.phone || ''}`,
    }));
    if (this.tab() === 'report') {
      list.push({
        lat: this.pickedLoc().lat,
        lng: this.pickedLoc().lng,
        color: '#e11d48',
        popup: 'Selected spot',
      });
    }
    return list;
  });

  zones = computed<MapZone[]>(() =>
    this.reports().map((r) => ({
      lat: r.location.lat,
      lng: r.location.lng,
      radius: 260,
      label: `Unsafe (${r.category}): ${r.description}`,
    }))
  );

  async ngOnInit() {
    await this.loadData();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.center.set([lat, lng]);
        this.pickedLoc.set({ lat, lng });
        try {
          const res: any = await firstValueFrom(
            this.http.get('/api/reports/proximity', { params: { lat, lng } })
          );
          if (res.inUnsafeZone) {
            this.proximityWarning.set(true);
            this.toast.show('Warning: You are near a reported unsafe area!', 'error');
          }
        } catch {
          // ignore
        }
      });
    }
  }

  async loadData() {
    try {
      const [repRes, plRes]: any = await Promise.all([
        firstValueFrom(this.http.get('/api/reports')),
        firstValueFrom(
          this.http.get('/api/places', {
            params: this.placeFilter ? { type: this.placeFilter } : {},
          })
        ),
      ]);
      this.reports.set(repRes.reports || []);
      this.places.set(plRes.places || []);
    } catch {
      // ignore
    }
  }

  onMapPick(loc: { lat: number; lng: number }) {
    this.pickedLoc.set(loc);
  }

  onFileSelect(ev: any) {
    this.photo = ev.target?.files?.[0] || null;
  }

  async submitReport() {
    const loc = this.pickedLoc();
    const fd = new FormData();
    fd.append('category', this.category);
    fd.append('description', this.description);
    fd.append('lat', String(loc.lat));
    fd.append('lng', String(loc.lng));
    fd.append('anonymous', String(this.anonymous));
    if (this.photo) fd.append('photo', this.photo);

    try {
      await firstValueFrom(this.http.post('/api/reports', fd));
      this.toast.show('Report submitted! Thank you for keeping others safe.', 'success');
      this.description = '';
      this.photo = null;
      this.tab.set('map');
      await this.loadData();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to submit report', 'error');
    }
  }

  async findSafeRoute() {
    try {
      const [fromLat, fromLng] = this.center();
      const res: any = await firstValueFrom(
        this.http.get('/api/routes/safe', {
          params: { fromLat, fromLng, toLat: Number(this.destLat), toLng: Number(this.destLng) },
        })
      );
      this.routeLine.set(res.route.coordinates || []);
      this.routeNote.set(`${res.route.safetyNote} (~${res.route.distanceMeters}m)`);
      this.toast.show(res.route.safetyNote, 'info');
    } catch {
      this.toast.show('Could not compute safe route', 'error');
    }
  }
}
