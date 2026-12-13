import { Component } from '@angular/core';

@Component({
  selector: 'app-resources-page',
  standalone: true,
  template: `
    <div class="space-y-6">
      <div>
        <h2 class="text-2xl font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">
          Helplines, Self-Defense &amp; Legal Rights
        </h2>
        <p class="text-sm text-[#5A4D73] dark:text-[#A1A1AA]">
          One-tap emergency numbers and essential safety knowledge.
        </p>
      </div>

      <section class="grid sm:grid-cols-2 gap-4">
        @for (h of helplines; track h.number) {
          <a
            [href]="'tel:' + h.number"
            class="rounded-2xl bg-[#241638] dark:bg-[#141417] border border-[#4B366D] text-white p-5 flex items-center justify-between shadow-lg hover:opacity-95"
          >
            <div>
              <p class="text-2xl font-extrabold text-[#72D6D8] font-['Plus_Jakarta_Sans']">{{ h.number }}</p>
              <p class="font-semibold text-sm">{{ h.label }}</p>
              <p class="text-xs text-[#C7BEDB] mt-0.5">{{ h.desc }}</p>
            </div>
            <div class="w-12 h-12 rounded-2xl bg-[#0F8B8D]/25 border border-[#72D6D8]/30 flex items-center justify-center text-xl">📞</div>
          </a>
        }
      </section>

      <section class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 sm:p-6 space-y-4 shadow-sm">
        <h3 class="font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Self-Defense Essentials</h3>
        <div class="grid sm:grid-cols-3 gap-4">
          @for (item of selfDefense; track item.title) {
            <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#000000] border border-[#D7CFE6] dark:border-[#27272A] p-4 space-y-1.5">
              <p class="font-semibold text-sm text-[#006768] dark:text-[#72D6D8]">{{ item.title }}</p>
              <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] leading-relaxed">{{ item.tip }}</p>
            </div>
          }
        </div>
      </section>

      <section class="rounded-2xl bg-white dark:bg-[#141417] border border-[#D7CFE6] dark:border-[#27272A] p-5 sm:p-6 space-y-4 shadow-sm">
        <h3 class="font-bold text-[#1D152B] dark:text-[#F4EFFB] font-['Plus_Jakarta_Sans']">Know Your Legal Rights</h3>
        <div class="space-y-3">
          @for (r of legalRights; track r.title) {
            <div class="rounded-xl bg-[#FAF8FD] dark:bg-[#1C1C22] border border-[#D7CFE6] dark:border-[#27272A] p-4">
              <p class="font-semibold text-sm text-[#1D152B] dark:text-[#F4EFFB]">{{ r.title }}</p>
              <p class="text-xs text-[#5A4D73] dark:text-[#A1A1AA] mt-1">{{ r.detail }}</p>
            </div>
          }
        </div>
      </section>
    </div>
  `,
})
export class ResourcesPageComponent {
  helplines = [
    { number: '112', label: 'National Emergency', desc: 'Police, Fire & Ambulance (24x7)' },
    { number: '1091', label: 'Women Helpline (Police)', desc: 'Immediate police assistance for women' },
    { number: '181', label: 'Women Helpline (Sakhi)', desc: '24x7 crisis support & shelter' },
    { number: '100', label: 'Police Control Room', desc: 'Direct local police dispatch' },
  ];

  selfDefense = [
    {
      title: 'Trust Your Instincts Early',
      tip: 'If a street, vehicle, or person feels unsafe, move to a well-lit shop, pharmacy, or crowded area immediately.',
    },
    {
      title: 'Target Vulnerable Areas',
      tip: 'If grabbed, strike the eyes, nose, throat, or groin using your palm heel, elbow, or knee to create space to run.',
    },
    {
      title: 'Wrist Grip Escape',
      tip: 'Pull sharply toward the attacker’s thumb (the weakest point of any grip) while yelling loudly to attract attention.',
    },
  ];

  legalRights = [
    {
      title: 'Zero FIR Right',
      detail: 'Any police station must register your complaint regardless of where the incident occurred, then transfer it to the proper jurisdiction.',
    },
    {
      title: 'No Arrest After Sunset / Before Sunrise',
      detail: 'Women generally cannot be arrested between sunset and sunrise except in exceptional cases with prior magistrate permission and a female officer present.',
    },
    {
      title: 'Right to Privacy & Free Legal Aid',
      detail: 'Survivors have the right to record statements in private before a female officer/magistrate and receive free legal aid.',
    },
  ];
}
