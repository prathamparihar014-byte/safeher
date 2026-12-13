import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-pair-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Pair with a Protected User</h2>
        <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
          Enter the 6-digit code shared with you. They must approve your request before alerts are linked.
        </p>
      </div>

      <form
        (ngSubmit)="redeemCode()"
        class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <h3 class="font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Enter 6-Digit Pairing Code</h3>
        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">6-Digit Code</label>
            <input
              type="text"
              name="code"
              inputmode="numeric"
              maxlength="6"
              required
              [(ngModel)]="code"
              placeholder="123456"
              class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-4 py-3 text-lg font-mono tracking-[0.25em] text-[#1D152B] dark:text-[#F4EFFB]"
            />
          </div>
          <div>
            <label class="block text-xs font-medium text-[#5A4D73] dark:text-[#A1A1AA] mb-1">Note / Label (optional)</label>
            <input
              type="text"
              name="nickname"
              [(ngModel)]="nickname"
              placeholder="Daughter, Sister, Friend"
              class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-4 py-3 text-sm text-[#1D152B] dark:text-[#F4EFFB]"
            />
          </div>
        </div>
        <button
          type="submit"
          [disabled]="submitting()"
          class="px-7 py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm shadow-md min-h-[44px]"
        >
          {{ submitting() ? 'Sending request...' : 'Send Pairing Request' }}
        </button>
      </form>

      @if (incomingInvites().length > 0) {
        <section class="rounded-2xl bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 border border-[#0F8B8D]/30 p-5 space-y-3">
          <h3 class="text-[#006768] dark:text-[#72D6D8] font-semibold">Incoming Invitations</h3>
          @for (link of incomingInvites(); track link._id) {
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#141417] rounded-xl p-4 border border-[#D7CFE6] dark:border-[#27272A]">
              <div>
                <p class="font-semibold text-[#1D152B] dark:text-[#F4EFFB]">{{ link.user?.name }}</p>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA]">{{ link.user?.email || link.user?.phone }}</p>
              </div>
              <div class="flex gap-2">
                <button (click)="decide(link._id, 'approved')" class="px-4 py-2 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] text-sm font-semibold">Accept</button>
                <button (click)="decide(link._id, 'rejected')" class="px-4 py-2 rounded-full bg-[#F5F2FA] dark:bg-[#1C1C22] text-[#5A4D73] dark:text-[#A1A1AA] text-sm font-semibold">Decline</button>
              </div>
            </div>
          }
        </section>
      }

      <section class="space-y-3">
        <h3 class="text-lg font-semibold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Linked Users</h3>
        @if (otherLinks().length === 0) {
          <div class="rounded-2xl bg-white dark:bg-[#141417] border border-dashed border-[#D7CFE6] dark:border-[#27272A] p-8 text-center">
            <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">No linked users yet. Enter a 6-digit code above to connect.</p>
          </div>
        } @else {
          @for (link of otherLinks(); track link._id) {
            <div class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-4 flex items-center justify-between gap-4">
              <div>
                <div class="flex items-center gap-2">
                  <p class="font-semibold text-[#1D152B] dark:text-[#F4EFFB]">{{ link.user?.name }}</p>
                  <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E8F4F4] dark:bg-[#0F8B8D]/20 text-[#006768] dark:text-[#72D6D8]">
                    {{ link.status === 'approved' ? 'Active' : link.status === 'paused' ? 'Paused' : 'Awaiting approval' }}
                  </span>
                </div>
                <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] mt-0.5">{{ link.user?.email || link.user?.phone }}</p>
              </div>
              <button (click)="leave(link._id)" class="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#FFE9EE] dark:bg-[#670024]/60 text-[#BD0049] dark:text-[#FFD9E1]">
                Remove
              </button>
            </div>
          }
        }
      </section>
    </div>
  `,
})
export class PairPageComponent implements OnInit {
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  code = this.route.snapshot.queryParamMap.get('code') || '';
  nickname = '';
  submitting = signal(false);
  links = signal<any[]>([]);

  incomingInvites = computed(() =>
    this.links().filter((l) => l.status === 'pending' && l.initiatedBy === 'user')
  );
  otherLinks = computed(() =>
    this.links().filter((l) => !(l.status === 'pending' && l.initiatedBy === 'user'))
  );

  async ngOnInit() {
    await this.fetchLinked();
  }

  async fetchLinked() {
    try {
      const res: any = await firstValueFrom(this.http.get('/api/trusted/linked-users'));
      this.links.set(res.links || []);
    } catch {
      this.toast.show('Could not load linked users', 'error');
    }
  }

  async redeemCode() {
    if (!/^[0-9]{6}$/.test(this.code.trim())) {
      this.toast.show('Please enter a valid 6-digit numeric code', 'error');
      return;
    }
    this.submitting.set(true);
    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/trusted/redeem', {
          code: this.code.trim(),
          nickname: this.nickname.trim() || undefined,
        })
      );
      this.toast.show(res.message || 'Pairing request sent!', 'success');
      this.code = '';
      this.nickname = '';
      await this.fetchLinked();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Invalid or expired code', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  async decide(linkId: string, decision: 'approved' | 'rejected') {
    await firstValueFrom(this.http.patch(`/api/trusted/${linkId}/accept`, { decision }));
    this.toast.show(decision === 'approved' ? 'Invitation accepted!' : 'Declined', 'info');
    await this.fetchLinked();
  }

  async leave(linkId: string) {
    await firstValueFrom(this.http.delete(`/api/trusted/${linkId}`));
    this.toast.show('Connection removed', 'info');
    await this.fetchLinked();
  }
}
