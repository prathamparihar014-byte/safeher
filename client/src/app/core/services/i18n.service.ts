import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';

const TRANSLATIONS: Record<string, Record<string, string>> = {
  en: {
    home: 'Home',
    trusted: 'Trusted',
    pairCode: 'Pair Code',
    map: 'Safety Map',
    history: 'History',
    resources: 'Help & Rights',
    profile: 'Profile',
    admin: 'Admin',
    sosTitle: 'SOS',
    tapForHelp: 'Tap for Help',
    shareLiveNow: 'Share Live',
    imSafe: "I'm Safe — End Alert",
    sharingLive: 'You are sharing live location, camera & audio',
    fakeCall: 'Fake Call',
    safeJourney: 'Safe Journey',
    signOut: 'Sign out',
    darkMode: 'Dark mode',
    lightMode: 'Light mode',
  },
  hi: {
    home: 'होम',
    trusted: 'विश्वस्त',
    pairCode: 'पेयर कोड',
    map: 'सुरक्षा मानचित्र',
    history: 'इतिहास',
    resources: 'हेल्पलाइन और अधिकार',
    profile: 'प्रोफ़ाइल',
    admin: 'एडमिन',
    sosTitle: 'SOS',
    tapForHelp: 'मदद के लिए दबाएँ',
    shareLiveNow: 'लाइव शेयर',
    imSafe: 'मैं सुरक्षित हूँ — अलर्ट बंद करें',
    sharingLive: 'आप लाइव लोकेशन, कैमरा और ऑडियो शेयर कर रही हैं',
    fakeCall: 'नकली कॉल',
    safeJourney: 'सुरक्षित यात्रा',
    signOut: 'लॉग आउट',
    darkMode: 'डार्क मोड',
    lightMode: 'लाइट मोड',
  },
  gu: {
    home: 'હોમ',
    trusted: 'વિશ્વસનીય',
    pairCode: 'પેર કોડ',
    map: 'સુરક્ષા નકશો',
    history: 'ઇતિહાસ',
    resources: 'હેલ્પલાઇન અને અધિકારો',
    profile: 'પ્રોફાઇલ',
    admin: 'એડમિન',
    sosTitle: 'SOS',
    tapForHelp: 'મદદ માટે દબાવો',
    shareLiveNow: 'લાઇવ શેર',
    imSafe: 'હું સુરક્ષિત છું — એલર્ટ બંધ કરો',
    sharingLive: 'તમે લાઇવ લોકેશન, કેમેરા અને ઓડિયો શેર કરી રહ્યા છો',
    fakeCall: 'ફેક કોલ',
    safeJourney: 'સુરક્ષિત મુસાફરી',
    signOut: 'સાઇન આઉટ',
    darkMode: 'ડાર્ક મોડ',
    lightMode: 'લાઇટ મોડ',
  },
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private auth = inject(AuthService);

  t(key: string): string {
    const lang = this.auth.user()?.language || 'en';
    const dict = TRANSLATIONS[lang] || TRANSLATIONS['en'];
    return dict[key] || TRANSLATIONS['en'][key] || key;
  }
}
