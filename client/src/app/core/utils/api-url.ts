import { Capacitor } from '@capacitor/core';

export const DEFAULT_MOBILE_API_URL = 'https://safeher-6i54.onrender.com';

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

export function getApiBaseUrl(): string {
  if (isNativeApp()) {
    return (localStorage.getItem('safeher_api_url') || DEFAULT_MOBILE_API_URL).replace(/\/+$/, '');
  }
  return '';
}

export function setApiBaseUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem('safeher_api_url', clean);
  }
}
