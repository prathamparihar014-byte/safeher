import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { SosSessionService } from '../core/services/sos-session.service';
import { IconComponent } from '../shared/components/icon.component';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, IconComponent],
  template: `
    <div class="space-y-6">
      <!-- Stitch 14._profile_settings Header -->
      <header class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-14 h-14 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] border-2 border-[#006768] dark:border-[#72D6D8] flex items-center justify-center text-xl font-extrabold shrink-0 font-['Plus_Jakarta_Sans']">
            {{ (auth.user()?.name || 'U').charAt(0).toUpperCase() }}
          </div>
          <div class="min-w-0">
            <h2 class="text-[22px] leading-[28px] font-semibold truncate font-['Plus_Jakarta_Sans']">{{ auth.user()?.name }}</h2>
            <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA] truncate">
              {{ auth.user()?.phone || auth.user()?.email }}
            </p>
          </div>
        </div>
        <a routerLink="/" class="min-h-[44px] px-4 rounded-full bg-[#E0245E] text-white font-['Plus_Jakarta_Sans'] text-[13px] font-semibold inline-flex items-center shrink-0">
          SOS
        </a>
      </header>

      <!-- 1. Safety Features (Dropdown Accordion) -->
      <section class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] overflow-hidden shadow-sm">
        <button
          type="button"
          (click)="toggleSection('features')"
          class="w-full px-5 py-4 bg-[#FAF8FD] dark:bg-[#1C1C22] flex items-center justify-between text-left min-h-[52px]"
        >
          <span class="flex items-center gap-2.5">
            <app-icon name="shield-check" cls="w-4 h-4 text-[#006768] dark:text-[#72D6D8]" />
            <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#F5F2FA]">
              Safety Features
            </span>
          </span>
          <app-icon
            name="chevron-right"
            [cls]="'w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA] transition-transform duration-200 ' + (openSection() === 'features' ? 'rotate-90' : '')"
          />
        </button>

        @if (openSection() === 'features') {
          <div class="divide-y divide-[#EDE7F6] dark:divide-[#27272A]/60 border-t border-[#D7CFE6]/70 dark:border-[#27272A]">
            @if (auth.user()?.role === 'user') {
              <a routerLink="/trusted" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
                <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                  <app-icon name="users" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Trusted Circle &amp; QR Pairing
                </span>
                <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
              </a>
            } @else if (auth.user()?.role === 'trusted') {
              <a routerLink="/pair" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
                <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                  <app-icon name="users" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Pair with 6-Digit Code
                </span>
                <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
              </a>
            }

            <a routerLink="/map" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
              <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                <app-icon name="map-pin" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Safety Map, Unsafe Zones &amp; Safe Route
              </span>
              <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
            </a>

            <a routerLink="/tools" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
              <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                <app-icon name="phone-incoming" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Fake Call &amp; Safe Journey Timer
              </span>
              <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
            </a>

            <a routerLink="/history" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
              <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                <app-icon name="clock" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Incident History &amp; PDF Reports
              </span>
              <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
            </a>

            <a routerLink="/resources" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
              <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                <app-icon name="book-open" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Helplines (112, 1091, 181) &amp; Legal Rights
              </span>
              <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
            </a>

            @if (auth.user()?.role === 'admin') {
              <a routerLink="/admin" class="flex items-center justify-between px-5 py-3.5 hover:bg-[#F5F2FA] dark:hover:bg-[#1C1C22] transition-colors min-h-[48px]">
                <span class="flex items-center gap-3 text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">
                  <app-icon name="bar-chart-3" cls="w-5 h-5 text-[#006768] dark:text-[#72D6D8]" /> Admin Command Center
                </span>
                <app-icon name="chevron-right" cls="w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA]" />
              </a>
            }
          </div>
        }
      </section>

      <!-- 2. App Settings & Controls (Dropdown Accordion) -->
      <section class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] overflow-hidden shadow-sm">
        <button
          type="button"
          (click)="toggleSection('settings')"
          class="w-full px-5 py-4 bg-[#FAF8FD] dark:bg-[#1C1C22] flex items-center justify-between text-left min-h-[52px]"
        >
          <span class="flex items-center gap-2.5">
            <app-icon name="sun-moon" cls="w-4 h-4 text-[#006768] dark:text-[#72D6D8]" />
            <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#F5F2FA]">
              App Settings &amp; Controls
            </span>
          </span>
          <app-icon
            name="chevron-right"
            [cls]="'w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA] transition-transform duration-200 ' + (openSection() === 'settings' ? 'rotate-90' : '')"
          />
        </button>

        @if (openSection() === 'settings') {
          <div class="divide-y divide-[#EDE7F6] dark:divide-[#27272A]/60 border-t border-[#D7CFE6]/70 dark:border-[#27272A]">
            <div class="px-5 py-3.5 flex items-center justify-between">
              <div>
                <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">Dark Mode</p>
                <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Switch between light and dark theme</p>
              </div>
              <button
                type="button"
                (click)="toggleThemeSync()"
                class="px-4 py-2 rounded-full text-xs font-semibold bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] border border-[#0F8B8D]/30 inline-flex items-center gap-1.5"
              >
                <app-icon name="sun-moon" cls="w-4 h-4" />
                <span>{{ auth.theme() === 'dark' ? 'Dark' : 'Light' }}</span>
              </button>
            </div>

            @if (auth.user()?.role === 'user') {
              <div class="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">Voice trigger ("Help" / "Bachao")</p>
                  <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Auto-starts SOS when spoken</p>
                </div>
                <input
                  type="checkbox"
                  [checked]="sos.voiceEnabled()"
                  (change)="sos.toggleVoice()"
                  class="w-5 h-5 accent-[#006768] dark:accent-[#72D6D8] rounded"
                />
              </div>

              <div class="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">Shake 3 times</p>
                  <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Triggers SOS on rapid device shake</p>
                </div>
                <input
                  type="checkbox"
                  [checked]="sos.shakeEnabled()"
                  (change)="sos.toggleShake()"
                  class="w-5 h-5 accent-[#006768] dark:accent-[#72D6D8] rounded"
                />
              </div>

              <div class="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">Scream detection</p>
                  <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">10s countdown on loud noise</p>
                </div>
                <input
                  type="checkbox"
                  [checked]="sos.noiseEnabled()"
                  (change)="sos.toggleNoise()"
                  class="w-5 h-5 accent-[#006768] dark:accent-[#72D6D8] rounded"
                />
              </div>

              <div class="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">3x Power Button SOS (5s Timer)</p>
                  <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Shows 5s countdown before starting SOS</p>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="sos.startPowerCountdown()"
                    class="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8]"
                  >
                    Test 5s
                  </button>
                  <input
                    type="checkbox"
                    [checked]="sos.powerTripleEnabled()"
                    (change)="sos.powerTripleEnabled.set(!sos.powerTripleEnabled())"
                    class="w-5 h-5 accent-[#006768] dark:accent-[#72D6D8] rounded"
                  />
                </div>
              </div>
            }
          </div>
        }
      </section>

      <!-- Account & Emergency Medical Info Form (Collapsible Dropdowns) -->
      <form (ngSubmit)="saveProfile()" class="space-y-4">
        <!-- 3. Account Details (Dropdown Accordion) -->
        <div class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] overflow-hidden shadow-sm">
          <button
            type="button"
            (click)="toggleSection('account')"
            class="w-full px-5 py-4 bg-[#FAF8FD] dark:bg-[#1C1C22] flex items-center justify-between text-left min-h-[52px]"
          >
            <span class="flex items-center gap-2.5">
              <app-icon name="user" cls="w-4 h-4 text-[#006768] dark:text-[#72D6D8]" />
              <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#F5F2FA]">
                Account Details
              </span>
            </span>
            <app-icon
              name="chevron-right"
              [cls]="'w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA] transition-transform duration-200 ' + (openSection() === 'account' ? 'rotate-90' : '')"
            />
          </button>

          @if (openSection() === 'account') {
            <div class="p-5 sm:p-6 space-y-4 border-t border-[#D7CFE6]/70 dark:border-[#27272A]">
              <div class="grid sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Full Name</label>
                  <input type="text" name="name" required [(ngModel)]="name" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Phone Number</label>
                  <input type="tel" name="phone" [(ngModel)]="phone" placeholder="+919876543210" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Language</label>
                  <select name="language" [(ngModel)]="language" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]">
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="gu">Gujarati (ગુજરાતી)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Appearance</label>
                  <select name="theme" [(ngModel)]="theme" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]">
                    <option value="light">Light mode</option>
                    <option value="dark">Dark mode</option>
                  </select>
                </div>
              </div>

              @if (auth.user()?.role === 'user') {
                <label class="flex items-center justify-between gap-4 pt-2 cursor-pointer">
                  <div>
                    <p class="text-sm font-medium text-[#1E1929] dark:text-[#F5F2FA]">Silent SOS Mode</p>
                    <p class="text-xs text-[#3D4949] dark:text-[#A1A1AA]">Trigger SOS discreetly with no sound or visible alarm screen</p>
                  </div>
                  <input type="checkbox" name="silentSos" [(ngModel)]="silentSos" class="w-5 h-5 accent-[#E0245E] rounded" />
                </label>
              }

              <button
                type="submit"
                [disabled]="saving()"
                class="w-full sm:w-auto px-7 py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm shadow-lg min-h-[44px] hover:opacity-95 transition-opacity"
              >
                {{ saving() ? 'Saving...' : 'Save Changes' }}
              </button>
            </div>
          }
        </div>

        <!-- 4. Emergency Medical Info (Dropdown Accordion) -->
        @if (auth.user()?.role === 'user') {
          <div class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] overflow-hidden shadow-sm">
            <button
              type="button"
              (click)="toggleSection('medical')"
              class="w-full px-5 py-4 bg-[#FAF8FD] dark:bg-[#1C1C22] flex items-center justify-between text-left min-h-[52px]"
            >
              <span class="flex items-center gap-2.5">
                <app-icon name="lock" cls="w-4 h-4 text-[#006768] dark:text-[#72D6D8]" />
                <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#F5F2FA]">
                  Emergency Medical Info
                </span>
              </span>
              <app-icon
                name="chevron-right"
                [cls]="'w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA] transition-transform duration-200 ' + (openSection() === 'medical' ? 'rotate-90' : '')"
              />
            </button>

            @if (openSection() === 'medical') {
              <div class="p-5 sm:p-6 space-y-4 border-t border-[#D7CFE6]/70 dark:border-[#27272A]">
                <span class="inline-block text-[11px] font-semibold px-3 py-1 rounded-full bg-[#D3F3F3] dark:bg-[#0F8B8D]/25 text-[#006768] dark:text-[#72D6D8] border border-[#0F8B8D]/30">
                  Encrypted at rest · Shared ONLY during SOS
                </span>

                <div class="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Blood Group</label>
                    <input type="text" name="bloodGroup" [(ngModel)]="bloodGroup" placeholder="O+, A-, B+" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Allergies</label>
                    <input type="text" name="allergies" [(ngModel)]="allergies" placeholder="Penicillin, peanuts..." class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Medical Conditions</label>
                    <input type="text" name="conditions" [(ngModel)]="conditions" placeholder="Asthma, diabetes..." class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Medications</label>
                    <input type="text" name="medications" [(ngModel)]="medications" placeholder="Inhaler, insulin..." class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]" />
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-medium text-[#3D4949] dark:text-[#A1A1AA] mb-1">Emergency Responder Notes</label>
                  <textarea rows="2" name="emergencyNotes" [(ngModel)]="emergencyNotes" class="w-full rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] px-3.5 py-2.5 text-sm text-[#1E1929] dark:text-[#F5F2FA]"></textarea>
                </div>

                <button
                  type="submit"
                  [disabled]="saving()"
                  class="w-full sm:w-auto px-7 py-3 rounded-full bg-[#006768] dark:bg-[#72D6D8] text-white dark:text-[#003738] font-semibold text-sm shadow-lg min-h-[44px] hover:opacity-95 transition-opacity"
                >
                  {{ saving() ? 'Saving...' : 'Save Medical Info' }}
                </button>
              </div>
            }
          </div>
        }
      </form>

      <!-- 5. Recent Security & Access Log (Dropdown Accordion) -->
      <section class="rounded-3xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] overflow-hidden shadow-sm">
        <button
          type="button"
          (click)="toggleSection('logs')"
          class="w-full px-5 py-4 bg-[#FAF8FD] dark:bg-[#1C1C22] flex items-center justify-between text-left min-h-[52px]"
        >
          <span class="flex items-center gap-2.5">
            <app-icon name="clock" cls="w-4 h-4 text-[#006768] dark:text-[#72D6D8]" />
            <span class="text-xs font-bold uppercase tracking-wider text-[#3D4949] dark:text-[#F5F2FA]">
              Recent Security &amp; Access Log ({{ auditLogs().length }})
            </span>
          </span>
          <app-icon
            name="chevron-right"
            [cls]="'w-4 h-4 text-[#6D7979] dark:text-[#A1A1AA] transition-transform duration-200 ' + (openSection() === 'logs' ? 'rotate-90' : '')"
          />
        </button>

        @if (openSection() === 'logs') {
          <div class="p-5 sm:p-6 border-t border-[#D7CFE6]/70 dark:border-[#27272A]">
            @if (auditLogs().length === 0) {
              <p class="text-sm text-[#3D4949] dark:text-[#A1A1AA]">No recent activity recorded.</p>
            } @else {
              <ul class="divide-y divide-[#EDE7F6] dark:divide-[#27272A]/60 text-xs">
                @for (log of auditLogs().slice(0, 10); track log._id) {
                  <li class="py-2.5 flex items-center justify-between gap-2">
                    <span class="font-mono font-semibold text-[#006768] dark:text-[#72D6D8]">{{ log.action }}</span>
                    <span class="text-[#3D4949] dark:text-[#A1A1AA]">{{ log.createdAt | date: 'short' }}</span>
                  </li>
                }
              </ul>
            }
          </div>
        }
      </section>

      <!-- Sign Out Button (Moved from Top Bar) -->
      <button
        type="button"
        (click)="onLogout()"
        class="w-full py-3.5 rounded-full bg-[#FFE9EE] dark:bg-[#670024]/60 border border-[#FFD9E1] dark:border-[#9B1C44] text-[#BD0049] dark:text-[#FFD9E1] font-bold text-sm hover:opacity-90 transition-opacity min-h-[48px] inline-flex items-center justify-center gap-2"
      >
        <app-icon name="log-out" cls="w-4 h-4" />
        <span>Sign Out</span>
      </button>
    </div>
  `,
})
export class ProfilePageComponent implements OnInit {
  auth = inject(AuthService);
  sos = inject(SosSessionService);
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  private router = inject(Router);

  name = this.auth.user()?.name || '';
  phone = this.auth.user()?.phone || '';
  language: 'en' | 'hi' | 'gu' = this.auth.user()?.language || 'en';
  theme: 'light' | 'dark' = this.auth.user()?.theme || 'light';
  silentSos = Boolean(this.auth.user()?.silentSos);

  bloodGroup = this.auth.user()?.medicalInfo?.bloodGroup || '';
  allergies = this.auth.user()?.medicalInfo?.allergies || '';
  conditions = this.auth.user()?.medicalInfo?.conditions || '';
  medications = this.auth.user()?.medicalInfo?.medications || '';
  emergencyNotes = this.auth.user()?.medicalInfo?.emergencyNotes || '';

  saving = signal(false);
  auditLogs = signal<any[]>([]);
  openSection = signal<'features' | 'settings' | 'account' | 'medical' | 'logs' | null>(null);

  toggleSection(section: 'features' | 'settings' | 'account' | 'medical' | 'logs') {
    this.openSection.update((cur) => (cur === section ? null : section));
  }

  async toggleThemeSync() {
    await this.auth.toggleTheme();
    this.theme = this.auth.theme();
  }

  async ngOnInit() {
    try {
      const res: any = await firstValueFrom(this.http.get('/api/users/me/audit-logs'));
      this.auditLogs.set(res.logs || []);
    } catch {
      // ignore
    }
  }

  resetPermissionsPrompt() {
    localStorage.removeItem('safeher_perms_checked');
    this.toast.show('Permission setup will show on Home screen.', 'info');
  }

  async saveProfile() {
    this.saving.set(true);
    try {
      const payload: any = {
        name: this.name.trim(),
        phone: this.phone.trim(),
        language: this.language,
        theme: this.theme,
        silentSos: this.silentSos,
      };
      if (this.auth.user()?.role === 'user') {
        payload.medicalInfo = {
          bloodGroup: this.bloodGroup,
          allergies: this.allergies,
          conditions: this.conditions,
          medications: this.medications,
          emergencyNotes: this.emergencyNotes,
        };
      }
      const res: any = await firstValueFrom(this.http.patch('/api/users/me', payload));
      this.auth.setUser(res.user);
      this.auth.applyTheme(res.user.theme);
      this.toast.show('Profile saved securely', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Failed to update profile', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async onLogout() {
    this.sos.resetOnLogout();
    await this.auth.logout();
    this.toast.show('Signed out safely', 'info');
    this.router.navigate(['/login']);
  }
}
