import { Capacitor } from '@capacitor/core';

export const DEFAULT_MOBILE_API_URL = 'https://safeher-6i54.onrender.com';

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

export function getApiBaseUrl(): string {
  if (isNativeApp()) {
    return (localStorage.getItem('safeher_api_url') || DEFAULT_MOBILE_API_URL).replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalDev =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.startsWith('172.');
    if (!isLocalDev) {
      return (localStorage.getItem('safeher_api_url') || DEFAULT_MOBILE_API_URL).replace(/\/+$/, '');
    }
  }
  return '';
}

export function setApiBaseUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem('safeher_api_url', clean);
  }
}
