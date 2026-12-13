import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { getApiBaseUrl } from '../utils/api-url';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private socket: Socket | null = null;
  private lastAuthKey = '';

  getSocket(auth: Record<string, string> = {}): Socket {
    const authKey = JSON.stringify(auth || {});
    if (this.socket && this.lastAuthKey !== authKey) {
      this.socket.disconnect();
      this.socket = null;
    }
    if (!this.socket) {
      this.lastAuthKey = authKey;
      const targetUrl = getApiBaseUrl() || window.location.origin;
      const storedToken = localStorage.getItem('safeher_access_token');
      this.socket = io(targetUrl, {
        withCredentials: true,
        auth: storedToken && !auth['token'] ? { token: storedToken, ...auth } : auth,
        transports: ['websocket', 'polling'],
      });
    }
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.lastAuthKey = '';
    }
  }
}
