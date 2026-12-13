import { Injectable, NgZone, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { SocketService } from './socket.service';
import { ToastService } from './toast.service';

const STUN_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

@Injectable({ providedIn: 'root' })
export class SosSessionService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private socketSvc = inject(SocketService);
  private toast = inject(ToastService);
  private zone = inject(NgZone);

  activeAlert = signal<any>(null);
  guardianAlert = signal<any>(null);
  trackingUrl = signal('');
  whatsappUrl = signal('');
  currentLoc = signal<{ lat: number; lng: number } | null>(null);
  trail = signal<[number, number][]>([]);
  evidenceList = signal<any[]>([]);
  isScreenSharing = signal(false);
  sirenOn = signal(false);
  savingPhoto = signal(false);
  guardianResponded = signal(false);
  respondedGuardians = signal<string[]>([]);
  remoteMuted = signal(true);

  shakeEnabled = signal(false);
  voiceEnabled = signal(false);
  noiseEnabled = signal(false);
  powerTripleEnabled = signal(true);

  noiseCountdown = signal<number | null>(null);
  powerCountdown = signal<number | null>(null);

  mediaStreamSignal = signal<MediaStream | null>(null);
  remoteStreamSignal = signal<MediaStream | null>(null);

  pushEnabled = signal(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  private swReg: ServiceWorkerRegistration | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private guardianPc: RTCPeerConnection | null = null;
  private pendingGuardianIce: RTCIceCandidateInit[] = [];
  private pendingPeerIce = new Map<string, RTCIceCandidateInit[]>();
  private iceServers: RTCIceServer[] = STUN_SERVERS;
  private facingMode: 'user' | 'environment' = 'user';
  private watchId: number | null = null;
  private lastGpsSent = 0;

  private wakeLock: any = null;
  private keepAliveCtx: AudioContext | null = null;
  private sirenHandle: { ctx: AudioContext; intervalId: any } | null = null;
  private noiseTimer: any = null;
  private powerTimer: any = null;
  private pressTimestamps: number[] = [];
  private lastShake = 0;
  private recognition: any = null;
  private noiseAudio: { ctx: AudioContext; stream: MediaStream; rafId: number } | null = null;
  private initializedForUserId: string | null = null;

  private visibilityHandler = () => {
    if (document.visibilityState === 'visible') {
      if (this.activeAlert()) {
        this.acquireWakeLock();
      }
      if (this.powerTripleEnabled() && this.auth.user()?.role === 'user' && !this.activeAlert()) {
        this.recordPowerTap();
      }
    }
  };

  private keyHandler = (e: KeyboardEvent) => {
    if (
      this.powerTripleEnabled() &&
      this.auth.user()?.role === 'user' &&
      !this.activeAlert() &&
      ['AudioVolumeDown', 'AudioVolumeUp', 'Escape'].includes(e.key)
    ) {
      this.recordPowerTap();
    }
  };

  private motionHandler = (event: DeviceMotionEvent) => {
    if (!this.shakeEnabled() || this.activeAlert()) return;
    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc) return;
    const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
    if (mag > 28 && Date.now() - this.lastShake > 4000) {
      this.lastShake = Date.now();
      this.startSosFlow('shake');
    }
  };

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.visibilityHandler);
      window.addEventListener('keydown', this.keyHandler);
    }
  }

  async initForUser() {
    const user = this.auth.user();
    if (!user) return;
    if (this.initializedForUserId === user.id) return;
    this.initializedForUserId = user.id;

    this.setupSocket();
    this.registerPushIfGranted();
    try {
      const activeRes: any = await firstValueFrom(this.http.get('/api/alerts/active'));
      const firstActive = activeRes.alerts?.[0] || null;
      this.activeAlert.set(firstActive);
      if (firstActive && user.role === 'trusted') {
        const detail: any = await firstValueFrom(this.http.get(`/api/alerts/${firstActive._id}`));
        this.guardianAlert.set(detail.alert);
        this.evidenceList.set(detail.evidence || []);
        this.trail.set((detail.locations || []).map((p: any) => [p.lat, p.lng]));
        const alreadyResp = (detail.alert?.notifiedContacts || []).some(
          (c: any) => String(c.user) === String(user.id) && Boolean(c.respondedAt)
        );
        this.guardianResponded.set(alreadyResp);
        const sock = this.socketSvc.getSocket();
        sock.emit('join-room', { alertId: firstActive._id });
        sock.emit('webrtc-request-offer', { alertId: firstActive._id });
      }
    } catch {
      // non-blocking
    }
  }

  resetOnLogout() {
    this.initializedForUserId = null;
    this.cleanupMediaAndGps();
    this.stopVoice();
    this.stopNoise();
    this.cancelNoiseCountdown();
    this.cancelPowerCountdown();
    this.activeAlert.set(null);
    this.guardianAlert.set(null);
    this.trackingUrl.set('');
    this.whatsappUrl.set('');
    this.trail.set([]);
    this.evidenceList.set([]);
    this.respondedGuardians.set([]);
    this.guardianResponded.set(false);
  }

  private urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async registerPushIfGranted() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    try {
      this.swReg = await navigator.serviceWorker.register('/sw.js');
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        this.pushEnabled.set(true);
        await this.subscribePush();
      }
    } catch {
      // ignore on unsupported environments
    }
  }

  async enablePushAlerts() {
    if (typeof Notification === 'undefined') {
      this.toast.show('Push notifications are not supported in this browser.', 'error');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      this.toast.show('Please allow notifications in browser settings to get SOS alerts.', 'error');
      return;
    }
    this.pushEnabled.set(true);
    await this.subscribePush();
    this.toast.show('Mobile SOS push notifications enabled!', 'success');
  }

  private async subscribePush() {
    try {
      if (!('PushManager' in window)) return;
      const reg = this.swReg || (await navigator.serviceWorker.register('/sw.js'));
      this.swReg = reg;
      const keyRes: any = await firstValueFrom(this.http.get('/api/notifications/vapid-key'));
      if (!keyRes?.publicKey) return;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(keyRes.publicKey) as unknown as BufferSource,
        });
      }
      await firstValueFrom(this.http.post('/api/notifications/subscribe', sub.toJSON()));
    } catch {
      // non-blocking
    }
  }

  private async acquireWakeLock() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await (navigator as any).wakeLock.request('screen');
        this.wakeLock.addEventListener?.('release', () => {
          this.wakeLock = null;
        });
      }
    } catch {
      // WakeLock unsupported or denied
    }
  }

  private releaseWakeLock() {
    if (this.wakeLock) {
      this.wakeLock.release?.().catch(() => {});
      this.wakeLock = null;
    }
  }

  private startSilentKeepAlive() {
    if (this.keepAliveCtx) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime); // inaudible keep-alive
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.keepAliveCtx = ctx;
    } catch {
      // ignore
    }
  }

  private stopSilentKeepAlive() {
    if (this.keepAliveCtx) {
      this.keepAliveCtx.close().catch(() => {});
      this.keepAliveCtx = null;
    }
  }

  private recordPowerTap() {
    const now = Date.now();
    this.pressTimestamps = this.pressTimestamps.filter((t) => now - t < 5000);
    this.pressTimestamps.push(now);
    if (this.pressTimestamps.length >= 3 && this.powerCountdown() === null) {
      this.pressTimestamps = [];
      this.startPowerCountdown();
    }
  }

  startPowerCountdown() {
    if (this.activeAlert() || this.powerCountdown() !== null) return;
    this.zone.run(() => {
      this.powerCountdown.set(5);
      this.powerTimer = setInterval(() => {
        this.zone.run(() => {
          const cur = this.powerCountdown();
          if (cur === null) return;
          if (cur <= 1) {
            this.cancelPowerCountdown();
            this.startSosFlow('button');
          } else {
            this.powerCountdown.set(cur - 1);
          }
        });
      }, 1000);
    });
  }

  cancelPowerCountdown() {
    if (this.powerTimer) {
      clearInterval(this.powerTimer);
      this.powerTimer = null;
    }
    this.powerCountdown.set(null);
  }

  confirmPowerSos() {
    this.cancelPowerCountdown();
    this.startSosFlow('button');
  }

  async toggleShake() {
    if (!this.shakeEnabled()) {
      if (
        typeof DeviceMotionEvent !== 'undefined' &&
        typeof (DeviceMotionEvent as any).requestPermission === 'function'
      ) {
        try {
          await (DeviceMotionEvent as any).requestPermission();
        } catch {
          return;
        }
      }
      window.addEventListener('devicemotion', this.motionHandler);
      this.shakeEnabled.set(true);
    } else {
      window.removeEventListener('devicemotion', this.motionHandler);
      this.shakeEnabled.set(false);
    }
  }

  toggleVoice() {
    if (this.voiceEnabled()) {
      this.stopVoice();
      this.voiceEnabled.set(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      this.toast.show('Voice recognition not supported in this browser', 'error');
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const text = ev.results[i][0].transcript.toLowerCase();
        if (text.includes('help') || text.includes('bachao') || text.includes('बचाओ')) {
          this.zone.run(() => this.startSosFlow('voice'));
          break;
        }
      }
    };
    rec.onend = () => {
      if (this.voiceEnabled()) {
        try {
          rec.start();
        } catch {
          // ignore
        }
      }
    };
    try {
      rec.start();
      this.recognition = rec;
      this.voiceEnabled.set(true);
    } catch {
      this.toast.show('Microphone permission needed for voice trigger', 'error');
    }
  }

  private stopVoice() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
  }

  async toggleNoise() {
    if (this.noiseEnabled()) {
      this.stopNoise();
      this.noiseEnabled.set(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastSpike = 0;

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const n = (data[i] - 128) / 128;
          sumSq += n * n;
        }
        const rms = Math.sqrt(sumSq / data.length);
        if (rms > 0.35 && Date.now() - lastSpike > 12000 && !this.activeAlert()) {
          lastSpike = Date.now();
          this.startNoiseCountdown();
        }
        if (this.noiseAudio) {
          this.noiseAudio.rafId = requestAnimationFrame(tick);
        }
      };
      this.noiseAudio = { ctx, stream, rafId: requestAnimationFrame(tick) };
      this.noiseEnabled.set(true);
    } catch {
      this.toast.show('Microphone permission needed for scream detector', 'error');
    }
  }

  private stopNoise() {
    if (this.noiseAudio) {
      cancelAnimationFrame(this.noiseAudio.rafId);
      this.noiseAudio.stream.getTracks().forEach((t) => t.stop());
      this.noiseAudio.ctx.close().catch(() => {});
      this.noiseAudio = null;
    }
  }

  private startNoiseCountdown() {
    this.zone.run(() => {
      this.noiseCountdown.set(10);
      this.noiseTimer = setInterval(() => {
        this.zone.run(() => {
          const cur = this.noiseCountdown();
          if (cur === null) return;
          if (cur <= 1) {
            this.cancelNoiseCountdown();
            this.startSosFlow('noise');
          } else {
            this.noiseCountdown.set(cur - 1);
          }
        });
      }, 1000);
    });
  }

  cancelNoiseCountdown() {
    if (this.noiseTimer) {
      clearInterval(this.noiseTimer);
      this.noiseTimer = null;
    }
    this.noiseCountdown.set(null);
  }

  confirmNoiseSos() {
    this.cancelNoiseCountdown();
    this.startSosFlow('noise');
  }

  private setupSocket() {
    const sock = this.socketSvc.getSocket();
    const role = this.auth.user()?.role;

    sock.off('alert-started');
    sock.off('location-update');
    sock.off('evidence-added');
    sock.off('alert-ended');
    sock.off('alert-responded');
    sock.off('webrtc-request-offer');
    sock.off('webrtc-flip-camera');
    sock.off('webrtc-save-photo');
    sock.off('webrtc-offer');
    sock.off('webrtc-answer');
    sock.off('webrtc-ice');

    sock.on('alert-started', (payload: any) => {
      this.zone.run(async () => {
        if (role !== 'trusted') return;
        this.playBeep();
        this.toast.show(`URGENT SOS from ${payload.user?.name || 'Protected User'}!`, 'error');
        if (this.swReg && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          this.swReg.showNotification(`SOS Alert from ${payload.user?.name || 'Protected User'}`, {
            body: 'Tap to open live camera, audio, and GPS tracking.',
            icon: '/favicon.svg',
            badge: '/favicon.svg',
            requireInteraction: true,
            tag: 'safeher-sos-alert',
          }).catch(() => {});
        }
        sock.emit('join-room', { alertId: payload.alertId });
        sock.emit('webrtc-request-offer', { alertId: payload.alertId });
        try {
          const detail: any = await firstValueFrom(this.http.get(`/api/alerts/${payload.alertId}`));
          this.activeAlert.set(detail.alert);
          this.guardianAlert.set(detail.alert);
          this.evidenceList.set(detail.evidence || []);
          this.trail.set((detail.locations || []).map((p: any) => [p.lat, p.lng]));
        } catch {
          // ignore
        }
      });
    });

    sock.on('location-update', (pt: any) => {
      this.zone.run(() => {
        this.currentLoc.set({ lat: pt.lat, lng: pt.lng });
        this.trail.update((prev) => [...prev.slice(-199), [pt.lat, pt.lng]]);
      });
    });

    sock.on('evidence-added', ({ evidence }: any) => {
      this.zone.run(() => {
        this.evidenceList.update((prev) => [...prev, evidence]);
      });
    });

    sock.on('alert-ended', () => {
      this.zone.run(() => {
        this.cleanupMediaAndGps();
        this.activeAlert.set(null);
        this.guardianAlert.set(null);
        this.remoteStreamSignal.set(null);
        this.guardianResponded.set(false);
        this.respondedGuardians.set([]);
        this.toast.show('Alert ended — User marked safe.', 'success');
      });
    });

    sock.on('alert-responded', ({ guardianName }: any) => {
      this.zone.run(() => {
        if (guardianName) {
          this.respondedGuardians.update((prev) =>
            prev.includes(guardianName) ? prev : [...prev, guardianName]
          );
          this.toast.show(`${guardianName} has responded!`, 'success');
        }
      });
    });

    sock.on('webrtc-request-offer', ({ alertId, fromUserId }: any) => {
      this.zone.run(() => {
        if (role === 'user' && this.mediaStreamSignal()) {
          this.sendOfferToPeer(alertId, fromUserId).catch(() => {});
        }
      });
    });

    sock.on('webrtc-flip-camera', () => {
      this.zone.run(() => {
        if (role === 'user' && this.mediaStreamSignal()) {
          this.flipCamera();
        }
      });
    });

    sock.on('webrtc-save-photo', ({ alertId }: any) => {
      this.zone.run(() => {
        if (role === 'user' && this.mediaStreamSignal()) {
          this.captureSnapshotToHistory(alertId);
        }
      });
    });

    sock.on('webrtc-offer', async ({ alertId, offer, fromUserId }: any) => {
      if (role !== 'trusted') return;
      try {
        this.guardianPc?.close();
        this.pendingGuardianIce = [];
        const pc = new RTCPeerConnection({ iceServers: STUN_SERVERS });
        this.guardianPc = pc;
        pc.ontrack = (ev) => {
          this.zone.run(() => {
            const stream = ev.streams?.[0] || new MediaStream([ev.track]);
            this.remoteStreamSignal.set(stream);
          });
        };
        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sock.emit('webrtc-ice', { alertId, candidate: ev.candidate, toUserId: fromUserId });
          }
        };
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        for (const c of this.pendingGuardianIce) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        this.pendingGuardianIce = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sock.emit('webrtc-answer', { alertId, answer, toUserId: fromUserId });
      } catch {
        // ignore
      }
    });

    sock.on('webrtc-answer', async ({ answer, fromUserId }: any) => {
      const key = fromUserId || 'broadcast';
      const pc = this.peers.get(key) || this.peers.get('broadcast');
      if (pc && pc.signalingState !== 'stable') {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          const queued = this.pendingPeerIce.get(key) || [];
          for (const c of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          this.pendingPeerIce.delete(key);
        } catch {
          // ignore
        }
      }
    });

    sock.on('webrtc-ice', async ({ candidate, fromUserId }: any) => {
      if (!candidate) return;
      if (role === 'trusted') {
        if (this.guardianPc?.remoteDescription) {
          await this.guardianPc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          this.pendingGuardianIce.push(candidate);
        }
      } else {
        const key = fromUserId || 'broadcast';
        const pc = this.peers.get(key) || this.peers.get('broadcast');
        if (pc?.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          const list = this.pendingPeerIce.get(key) || [];
          list.push(candidate);
          this.pendingPeerIce.set(key, list);
        }
      }
    });
  }

  private async sendOfferToPeer(alertId: string, targetUserId?: string) {
    const stream = this.mediaStreamSignal();
    if (!stream) return;
    const sock = this.socketSvc.getSocket();
    const key = targetUserId || 'broadcast';
    this.peers.get(key)?.close();

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peers.set(key, pc);
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sock.emit('webrtc-ice', { alertId, candidate: ev.candidate, toUserId: targetUserId });
      }
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sock.emit('webrtc-offer', { alertId, offer, toUserId: targetUserId });
  }

  async startSosFlow(triggerType = 'button', startWithScreen = false) {
    if (this.activeAlert()) return;

    let stream: MediaStream | null = null;
    if (startWithScreen) {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        this.toast.show('Screen sharing is not supported on this mobile browser.', 'info');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        this.isScreenSharing.set(true);
      } catch {
        return;
      }
    } else if (navigator.mediaDevices?.getUserMedia) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
          // continue with GPS + SOS
        }
      }
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    let coords: any = {};
    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3500 })
        );
        coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        this.currentLoc.set({ lat: coords.lat, lng: coords.lng });
        this.trail.set([[coords.lat, coords.lng]]);
      } catch {
        // ignore
      }
    }

    let batteryLevel: number | undefined;
    if ((navigator as any).getBattery) {
      try {
        const bat = await (navigator as any).getBattery();
        batteryLevel = Math.round(bat.level * 100);
      } catch {
        // ignore
      }
    }

    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/alerts/sos', {
          triggerType,
          silent: this.auth.user()?.silentSos,
          ...coords,
          batteryLevel,
        })
      );

      const alert = res.alert;
      this.iceServers = res.turnConfig ? [...STUN_SERVERS, res.turnConfig] : STUN_SERVERS;
      this.activeAlert.set(alert);
      const dynamicTrackUrl = res.trackingToken
        ? `${window.location.origin}/track/${res.trackingToken}`
        : res.trackingUrl;
      this.trackingUrl.set(dynamicTrackUrl);
      this.whatsappUrl.set(
        `https://wa.me/?text=${encodeURIComponent(
          `SOS ALERT from ${this.auth.user()?.name || 'SafeHer User'}! Track live location here: ${dynamicTrackUrl}`
        )}`
      );

      if (!alert.silent) {
        this.toast.show(
          startWithScreen ? 'Screen share live!' : 'SOS Alert Active! Trusted contacts notified.',
          'error'
        );
      }

      // Keep screen awake and background audio active across pages
      await this.acquireWakeLock();
      this.startSilentKeepAlive();

      const sock = this.socketSvc.getSocket();
      sock.emit('join-room', { alertId: alert._id });

      if (navigator.geolocation) {
        this.watchId = navigator.geolocation.watchPosition(
          (pos) => {
            const now = Date.now();
            if (now - this.lastGpsSent < 3000) return;
            this.lastGpsSent = now;
            const pt = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              batteryLevel,
            };
            this.currentLoc.set({ lat: pt.lat, lng: pt.lng });
            this.trail.update((prev) => [...prev.slice(-199), [pt.lat, pt.lng]]);
            sock.emit('location-update', { alertId: alert._id, ...pt });
            firstValueFrom(this.http.post(`/api/alerts/${alert._id}/location`, pt)).catch(() => {});
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 5000 }
        );
      }

      if (stream) {
        this.mediaStreamSignal.set(stream);
        await this.sendOfferToPeer(alert._id);
      }
    } catch (err: any) {
      stream?.getTracks().forEach((tr) => tr.stop());
      this.toast.show(err?.error?.message || 'Failed to trigger SOS', 'error');
    }
  }

  async flipCamera() {
    const next = this.facingMode === 'user' ? 'environment' : 'user';
    await this.switchToCamera(next);
  }

  async switchToCamera(nextFacing: 'user' | 'environment' = 'user') {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const oldStream = this.mediaStreamSignal();
      const existingAudio = oldStream ? oldStream.getAudioTracks() : [];
      oldStream?.getVideoTracks().forEach((tr) => tr.stop());

      let videoConstraint: MediaTrackConstraints = { facingMode: { ideal: nextFacing } };
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (cams.length > 1) {
          const curLabel = oldStream?.getVideoTracks()?.[0]?.label;
          const other =
            cams.find((d) => d.label && d.label !== curLabel) ||
            cams[nextFacing === 'environment' ? 1 : 0];
          if (other?.deviceId) videoConstraint = { deviceId: { exact: other.deviceId } };
        }
      } catch {
        // fallback
      }

      const camStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: existingAudio.length === 0,
      });
      const camTrack = camStream.getVideoTracks()[0];
      this.peers.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && camTrack) sender.replaceTrack(camTrack).catch(() => {});
      });

      const finalTracks = camTrack
        ? [camTrack, ...(existingAudio.length > 0 ? existingAudio : camStream.getAudioTracks())]
        : camStream.getTracks();
      const combined = new MediaStream(finalTracks);
      this.mediaStreamSignal.set(combined);
      this.isScreenSharing.set(false);
      this.facingMode = nextFacing;
    } catch {
      this.toast.show('Could not switch camera on this device', 'error');
    }
  }

  async switchToScreenShare() {
    if (!navigator.mediaDevices?.getDisplayMedia) return;
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack) return;

      this.peers.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack).catch(() => {});
      });

      const oldStream = this.mediaStreamSignal();
      const audioTracks = oldStream ? oldStream.getAudioTracks() : screenStream.getAudioTracks();
      oldStream?.getVideoTracks().forEach((tr) => tr.stop());

      const combined = new MediaStream([screenTrack, ...audioTracks]);
      this.mediaStreamSignal.set(combined);
      this.isScreenSharing.set(true);
      this.toast.show('Screen sharing live to your trusted guardian!', 'success');
      screenTrack.onended = () => this.isScreenSharing.set(false);
    } catch {
      this.toast.show('Screen share cancelled.', 'info');
    }
  }

  async captureSnapshotToHistory(alertId: string) {
    const stream = this.mediaStreamSignal();
    if (!alertId || !stream) return;
    this.savingPhoto.set(true);
    try {
      const tempVideo = document.createElement('video');
      tempVideo.srcObject = stream;
      tempVideo.muted = true;
      await tempVideo.play().catch(() => {});
      const canvas = document.createElement('canvas');
      canvas.width = tempVideo.videoWidth || 640;
      canvas.height = tempVideo.videoHeight || 480;
      canvas.getContext('2d')?.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.88));
      if (blob) {
        const fd = new FormData();
        fd.append('file', blob, `photo-${Date.now()}.jpg`);
        await firstValueFrom(this.http.post(`/api/evidence/${alertId}`, fd));
        this.toast.show('Photo saved to incident history!', 'success');
      }
    } catch {
      this.toast.show('Could not save photo', 'error');
    } finally {
      this.savingPhoto.set(false);
    }
  }

  async handleMarkSafe() {
    const alert = this.activeAlert();
    if (!alert) return;
    const alertId = alert._id;
    this.cleanupMediaAndGps();
    this.activeAlert.set(null);
    this.trackingUrl.set('');
    this.whatsappUrl.set('');
    try {
      await firstValueFrom(this.http.post(`/api/alerts/${alertId}/safe`, {}));
      this.toast.show('You are marked safe. Sharing has stopped.', 'success');
    } catch (err: any) {
      if (err?.status !== 404 && err?.status !== 401) {
        this.toast.show('Could not end alert cleanly', 'error');
      }
    }
  }

  requestStream(alertId: string) {
    const sock = this.socketSvc.getSocket();
    sock.emit('join-room', { alertId });
    sock.emit('webrtc-request-offer', { alertId });
    this.toast.show('Requesting live stream...', 'info');
  }

  requestFlipCamera(alertId: string) {
    this.socketSvc.getSocket().emit('webrtc-flip-camera', { alertId });
    this.toast.show('Requested camera flip...', 'info');
  }

  requestSavePhoto(alertId: string) {
    this.socketSvc.getSocket().emit('webrtc-save-photo', { alertId });
    this.toast.show('Saving photo to incident history...', 'success');
  }

  async markResponded(alertId: string) {
    try {
      const res: any = await firstValueFrom(this.http.post(`/api/alerts/${alertId}/respond`, {}));
      this.guardianResponded.set(true);
      if (res.alert) this.guardianAlert.set(res.alert);
      this.toast.show('Marked as responded!', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Could not mark responded', 'error');
    }
  }

  toggleSiren() {
    if (this.sirenOn()) {
      this.stopSiren();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(850, ctx.currentTime);
      gain.gain.setValueAtTime(0.28, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      let high = true;
      const intervalId = setInterval(() => {
        osc.frequency.setValueAtTime(high ? 1200 : 750, ctx.currentTime);
        high = !high;
      }, 320);
      this.sirenHandle = { ctx, intervalId };
      this.sirenOn.set(true);
    } catch {
      this.toast.show('Audio siren blocked by browser', 'error');
    }
  }

  private stopSiren() {
    if (this.sirenHandle) {
      clearInterval(this.sirenHandle.intervalId);
      this.sirenHandle.ctx.close().catch(() => {});
      this.sirenHandle = null;
    }
    this.sirenOn.set(false);
  }

  private cleanupMediaAndGps() {
    this.stopSiren();
    this.releaseWakeLock();
    this.stopSilentKeepAlive();
    if (this.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    const stream = this.mediaStreamSignal();
    if (stream) {
      stream.getTracks().forEach((tr) => tr.stop());
      this.mediaStreamSignal.set(null);
    }
    this.isScreenSharing.set(false);
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.guardianPc?.close();
    this.guardianPc = null;
  }

  private playBeep() {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch {
      // ignore
    }
  }
}
