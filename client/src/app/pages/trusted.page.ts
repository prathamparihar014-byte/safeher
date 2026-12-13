import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import QRCode from 'qrcode';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-trusted-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Trusted Circle</h2>
          <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
            Add up to 5 guardians. You approve every link and can pause or remove anytime.
          </p>
        </div>
        <span class="px-3.5 py-1.5 rounded-full text-sm font-bold bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8] border border-[#0F8B8D]/30">
          {{ activeLinks().length }} / 5
        </span>
      </div>

      @if (pendingApprovals().length > 0) {
        <section class="rounded-2xl bg-[#FFE9EE] dark:bg-[#670024]/60 border border-[#FFD9E1] dark:border-[#9B1C44] p-5 space-y-3">
          <h3 class="text-[#BD0049] dark:text-[#FFD9E1] font-semibold">
            Approval Required ({{ pendingApprovals().length }})
          </h3>
          @for (link of pendingApprovals(); track link._id) {
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#141417] rounded-xl p-4 border border-[#FFD9E1] dark:border-[#9B1C44]">
              <div>
                <p class="font-semibold text-[#1D152B] dark:text-[#F4EFFB]">{{ link.trusted?.name }}</p>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">{{ link.trusted?.email || link.trusted?.phone }}</p>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="respond(link._id, 'approved')"
                  class="px-4 py-2 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-sm font-semibold"
                >
                  Approve
                </button>
                <button
                  type="button"
                  (click)="respond(link._id, 'rejected')"
                  class="px-4 py-2 rounded-full bg-[#F5F2FA] dark:bg-[#1C1C22] text-[#5A4D73] dark:text-[#A1A1AA] border border-[#D7CFE6] dark:border-[#27272A] text-sm font-semibold"
                >
                  Reject
                </button>
              </div>
            </div>
          }
        </section>
      }

      <div class="grid md:grid-cols-2 gap-5">
        <!-- 6-Digit Code & QR -->
        <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm">
          <div>
            <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">6-Digit Code &amp; QR</h3>
            <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Guardian enters this code, then you approve</p>
          </div>

          <button
            type="button"
            (click)="generateCode()"
            [disabled]="generating() || activeLinks().length >= 5"
            class="w-full py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] hover:opacity-95 disabled:opacity-50 text-white dark:text-[#003738] font-semibold text-sm shadow-md min-h-[44px]"
          >
            {{ generating() ? 'Generating...' : 'Generate Pairing Code' }}
          </button>

          @if (pairingData()) {
            <div class="pt-3 flex flex-col items-center gap-3 border-t border-[#EDE7F6] dark:border-[#27272A]">
              @if (qrDataUrl()) {
                <img [src]="qrDataUrl()" alt="Pairing QR Code" class="w-40 h-40 rounded-2xl bg-white p-2 shadow-sm" />
              }
              <div class="flex items-center gap-2">
                <span class="text-2xl font-mono font-extrabold tracking-[0.25em] text-[#006768] dark:text-[#72D6D8]">
                  {{ pairingData().code }}
                </span>
                <button
                  type="button"
                  (click)="copyCode(pairingData().code)"
                  class="px-3 py-1.5 rounded-full bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-xs font-semibold text-[#006768] dark:text-[#72D6D8]"
                >
                  Copy
                </button>
              </div>
              <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Expires in 15 minutes · Single use</p>
            </div>
          }
        </div>

        <!-- Direct Invite -->
        <form
          (ngSubmit)="sendInvite()"
          class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 space-y-4 shadow-sm"
        >
          <div>
            <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Invite by Email or Phone</h3>
            <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Send a direct invite to a registered guardian</p>
          </div>

          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Email or Phone</label>
            <input
              type="text"
              name="inviteContact"
              required
              [(ngModel)]="inviteContact"
              placeholder="mom@example.com or +919876543210"
              class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Nickname (optional)</label>
            <input
              type="text"
              name="inviteNickname"
              [(ngModel)]="inviteNickname"
              placeholder="Mom, Sister, Best Friend"
              class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1D152B] dark:text-[#F4EFFB]"
            />
          </div>

          <button
            type="submit"
            [disabled]="inviting() || activeLinks().length >= 5"
            class="w-full py-3 rounded-full bg-[#241638] dark:bg-[#1C1C22] border border-[#4B366D] hover:opacity-95 disabled:opacity-50 text-white font-semibold text-sm min-h-[44px]"
          >
            {{ inviting() ? 'Sending...' : 'Send Invite' }}
          </button>
        </form>
      </div>

      <!-- Contacts List -->
      <section class="space-y-3">
        <h3 class="text-lg font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Your Trusted Contacts</h3>
        @if (activeLinks().length === 0 && pendingInvites().length === 0) {
          <div class="rounded-2xl bg-white dark:bg-[#141417] border border-dashed border-[#D7CFE6] dark:border-[#27272A] p-8 text-center">
            <p class="font-medium text-[#1D152B] dark:text-[#F4EFFB]">No trusted contacts yet</p>
            <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA] mt-1">Generate a 6-digit pairing code or invite a guardian above.</p>
          </div>
        } @else {
          @for (link of activeLinks(); track link._id) {
            <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div class="flex items-center gap-2">
                  <p class="font-semibold text-[#1D152B] dark:text-[#F4EFFB]">
                    {{ link.nickname ? link.nickname + ' (' + link.trusted?.name + ')' : link.trusted?.name }}
                  </p>
                  <span
                    class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                    [class]="
                      link.status === 'approved'
                        ? 'bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8]'
                        : 'bg-[#FFF3DA] dark:bg-[#3D2E14] text-[#9A5B00] dark:text-[#FBBF24]'
                    "
                  >
                    {{ link.status === 'approved' ? 'Active' : 'Paused' }}
                  </span>
                </div>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] mt-0.5">{{ link.trusted?.email || link.trusted?.phone }}</p>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="togglePause(link._id)"
                  class="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#F5F2FA] dark:bg-[#1C1C22] text-[#1D152B] dark:text-[#F4EFFB] border border-[#D7CFE6] dark:border-[#27272A]"
                >
                  {{ link.status === 'approved' ? 'Pause' : 'Resume' }}
                </button>
                <button
                  type="button"
                  (click)="remove(link._id)"
                  class="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#FFE9EE] dark:bg-[#670024]/60 text-[#BD0049] dark:text-[#FFD9E1]"
                >
                  Remove
                </button>
              </div>
            </div>
          }
          @for (link of pendingInvites(); track link._id) {
            <div class="rounded-2xl bg-[#FAF8FD] dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex items-center justify-between">
              <div>
                <p class="font-medium text-[#1D152B] dark:text-[#F4EFFB]">{{ link.trusted?.name }}</p>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">Invite sent · Waiting for guardian to accept</p>
              </div>
              <button type="button" (click)="remove(link._id)" class="text-xs font-semibold text-[#E0245E] hover:underline">
                Cancel
              </button>
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class TrustedPageComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);

  links = signal<any[]>([]);
  pairingData = signal<any>(null);
  qrDataUrl = signal<string>('');
  generating = signal(false);
  inviting = signal(false);
  inviteContact = '';
  inviteNickname = '';

  activeLinks = computed(() =>
    this.links().filter((l) => ['approved', 'paused'].includes(l.status))
  );
  pendingApprovals = computed(() =>
    this.links().filter((l) => l.status === 'pending' && l.initiatedBy === 'trusted')
  );
  pendingInvites = computed(() =>
    this.links().filter((l) => l.status === 'pending' && l.initiatedBy === 'user')
  );

  async ngOnInit() {
    await this.fetchLinks();
  }

  async fetchLinks() {
    try {
      const res: any = await firstValueFrom(this.http.get('/api/trusted'));
      this.links.set(res.links || []);
    } catch {
      this.toast.show('Could not load trusted contacts', 'error');
    }
  }

  async generateCode() {
    this.generating.set(true);
    try {
      const res: any = await firstValueFrom(this.http.post('/api/trusted/code', {}));
      this.pairingData.set(res);
      this.qrDataUrl.set(await QRCode.toDataURL(res.qrPayload, { width: 160 }));
      this.toast.show('6-digit pairing code generated (valid 15 min)', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to generate code', 'error');
    } finally {
      this.generating.set(false);
    }
  }

  async sendInvite() {
    const val = this.inviteContact.trim();
    if (!val) return;
    this.inviting.set(true);
    try {
      const payload = val.includes('@')
        ? { email: val, nickname: this.inviteNickname.trim() || undefined }
        : { phone: val, nickname: this.inviteNickname.trim() || undefined };
      const res: any = await firstValueFrom(this.http.post('/api/trusted/invite', payload));
      if (res.invited) {
        this.toast.show(res.message, 'success');
        this.inviteContact = '';
        this.inviteNickname = '';
        await this.fetchLinks();
      } else {
        this.pairingData.set(res);
        this.qrDataUrl.set(await QRCode.toDataURL(res.qrPayload, { width: 160 }));
        this.toast.show(res.message, 'info');
      }
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Invite failed', 'error');
    } finally {
      this.inviting.set(false);
    }
  }

  async respond(linkId: string, decision: 'approved' | 'rejected') {
    try {
      await firstValueFrom(this.http.patch(`/api/trusted/${linkId}/respond`, { decision }));
      this.toast.show(decision === 'approved' ? 'Trusted contact approved!' : 'Request declined', 'success');
      await this.fetchLinks();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Action failed', 'error');
    }
  }

  async togglePause(linkId: string) {
    try {
      const res: any = await firstValueFrom(this.http.patch(`/api/trusted/${linkId}/pause`, {}));
      this.toast.show(res.link.status === 'paused' ? 'Contact paused' : 'Contact resumed', 'info');
      await this.fetchLinks();
    } catch {
      this.toast.show('Could not update status', 'error');
    }
  }

  async remove(linkId: string) {
    try {
      await firstValueFrom(this.http.delete(`/api/trusted/${linkId}`));
      this.toast.show('Trusted contact removed', 'info');
      await this.fetchLinks();
    } catch {
      this.toast.show('Could not remove contact', 'error');
    }
  }

  copyCode(code: string) {
    navigator.clipboard?.writeText(code);
    this.toast.show('Pairing code copied!', 'success');
  }
}
