import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
  signal,
} from '@angular/core';
import * as L from 'leaflet';

export interface MapMarker {
  lat: number;
  lng: number;
  color?: string;
  popup?: string;
}

export interface MapZone {
  lat: number;
  lng: number;
  radius?: number;
  label?: string;
}

@Component({
  selector: 'app-leaflet-map',
  standalone: true,
  template: `
    <div [class]="'relative ' + mapClass">
      <div #mapContainer class="w-full h-full"></div>

      <!-- Up / Down / Left / Right Pan Controls -->
      <div
        class="absolute bottom-3 left-3 z-[400] grid grid-cols-3 gap-1 bg-white/90 dark:bg-[#19112b]/90 backdrop-blur-md p-1.5 rounded-2xl shadow-lg border border-purple-200/70 dark:border-purple-800/60"
      >
        <div></div>
        <button
          type="button"
          (click)="panMap(0, -140)"
          aria-label="Pan map up"
          class="p-1.5 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-900 dark:text-purple-100 text-xs font-bold active:scale-90"
        >
          ▲
        </button>
        <div></div>

        <button
          type="button"
          (click)="panMap(-140, 0)"
          aria-label="Pan map left"
          class="p-1.5 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-900 dark:text-purple-100 text-xs font-bold active:scale-90"
        >
          ◀
        </button>
        <button
          type="button"
          (click)="locateMe()"
          aria-label="My Current Location"
          title="My Current Location"
          class="p-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-500 text-xs font-bold active:scale-90"
          [class.animate-pulse]="locating()"
        >
          ◎
        </button>
        <button
          type="button"
          (click)="panMap(140, 0)"
          aria-label="Pan map right"
          class="p-1.5 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-900 dark:text-purple-100 text-xs font-bold active:scale-90"
        >
          ▶
        </button>

        <div></div>
        <button
          type="button"
          (click)="panMap(0, 140)"
          aria-label="Pan map down"
          class="p-1.5 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-900 dark:text-purple-100 text-xs font-bold active:scale-90"
        >
          ▼
        </button>
        <div></div>
      </div>

      <!-- My Location & Zoom Controls -->
      <div class="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
        <button
          type="button"
          (click)="locateMe()"
          aria-label="Show current location"
          class="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#19112b]/95 backdrop-blur-md shadow-lg border border-purple-200/70 dark:border-purple-800/60 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50"
        >
          <span>{{ locating() ? 'Locating...' : '◎ My Location' }}</span>
        </button>
        <div
          class="flex flex-col bg-white/95 dark:bg-[#19112b]/95 backdrop-blur-md rounded-xl shadow-lg border border-purple-200/70 dark:border-purple-800/60 overflow-hidden self-end"
        >
          <button
            type="button"
            (click)="zoomIn()"
            aria-label="Zoom in"
            class="px-3 py-1.5 hover:bg-purple-50 dark:hover:bg-purple-900/50 text-purple-900 dark:text-purple-100 font-bold border-b border-purple-100 dark:border-purple-800/50"
          >
            +
          </button>
          <button
            type="button"
            (click)="zoomOut()"
            aria-label="Zoom out"
            class="px-3 py-1.5 hover:bg-purple-50 dark:hover:bg-purple-900/50 text-purple-900 dark:text-purple-100 font-bold"
          >
            −
          </button>
        </div>
      </div>
    </div>
  `,
})
export class LeafletMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  @Input() center: [number, number] = [23.0225, 72.5714];
  @Input() zoom = 14;
  @Input() markers: MapMarker[] = [];
  @Input() polyline: [number, number][] = [];
  @Input() routeLine: [number, number][] = [];
  @Input() zones: MapZone[] = [];
  @Input() enableClick = false;
  @Input() mapClass =
    'h-72 w-full rounded-3xl overflow-hidden border border-purple-200/80 dark:border-purple-800/50 shadow-md';

  @Output() mapClick = new EventEmitter<{ lat: number; lng: number }>();

  locating = signal(false);

  private map: L.Map | null = null;
  private layerGroup: L.LayerGroup | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastCenter: [number, number] | null = null;
  private lastLayerKey = '';
  private myLoc: { lat: number; lng: number } | null = null;

  ngAfterViewInit() {
    this.map = L.map(this.mapContainer.nativeElement, {
      zoomControl: false,
      dragging: true,
      touchZoom: true,
      scrollWheelZoom: true,
    }).setView(this.center, this.zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(this.map);

    this.layerGroup = L.layerGroup().addTo(this.map);
    this.lastCenter = [...this.center];

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (this.enableClick) {
        this.mapClick.emit({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
    });
    this.resizeObserver.observe(this.mapContainer.nativeElement);

    this.renderLayers();
  }

  ngOnChanges() {
    if (this.map) {
      this.renderLayers();
    }
  }

  ngOnDestroy() {
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = null;
  }

  private renderLayers() {
    if (!this.map || !this.layerGroup) return;

    const key = JSON.stringify({
      markers: this.markers,
      polyline: this.polyline,
      routeLine: this.routeLine,
      zones: this.zones,
      myLoc: this.myLoc,
    });

    if (this.lastLayerKey !== key) {
      this.lastLayerKey = key;
      this.layerGroup.clearLayers();

      for (const z of this.zones) {
        const c = L.circle([z.lat, z.lng], {
          color: '#e11d48',
          fillColor: '#f43f5e',
          fillOpacity: 0.2,
          weight: 1.5,
          radius: z.radius || 250,
        }).addTo(this.layerGroup);
        if (z.label) c.bindPopup(z.label);
      }

      if (this.polyline.length > 1) {
        L.polyline(this.polyline, { color: '#e11d48', weight: 4, opacity: 0.9 }).addTo(
          this.layerGroup
        );
      }

      if (this.routeLine.length > 1) {
        L.polyline(this.routeLine, { color: '#10b981', weight: 5, opacity: 0.9 }).addTo(
          this.layerGroup
        );
      }

      for (const m of this.markers) {
        if (m.lat === undefined || m.lng === undefined) continue;
        const cm = L.circleMarker([m.lat, m.lng], {
          radius: 8,
          color: '#ffffff',
          fillColor: m.color || '#e11d48',
          fillOpacity: 0.95,
          weight: 2.5,
        }).addTo(this.layerGroup);
        if (m.popup) cm.bindPopup(m.popup);
      }

      if (this.myLoc) {
        L.circleMarker([this.myLoc.lat, this.myLoc.lng], {
          radius: 9,
          color: '#ffffff',
          fillColor: '#2563eb',
          fillOpacity: 1,
          weight: 3,
        })
          .addTo(this.layerGroup)
          .bindPopup('Your Current Location');
      }
    }

    if (
      this.center &&
      (!this.lastCenter ||
        Math.abs(this.lastCenter[0] - this.center[0]) > 0.00001 ||
        Math.abs(this.lastCenter[1] - this.center[1]) > 0.00001)
    ) {
      this.lastCenter = [...this.center];
      this.map.setView(this.center, this.map.getZoom(), { animate: true });
    }
  }

  panMap(dx: number, dy: number) {
    this.map?.panBy([dx, dy], { animate: true, duration: 0.25 });
  }

  zoomIn() {
    this.map?.zoomIn();
  }

  zoomOut() {
    this.map?.zoomOut();
  }

  locateMe() {
    if (!navigator.geolocation || !this.map) return;
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.myLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this.map?.flyTo([this.myLoc.lat, this.myLoc.lng], 16, { animate: true });
        this.renderLayers();
        this.locating.set(false);
      },
      () => this.locating.set(false),
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }
}
