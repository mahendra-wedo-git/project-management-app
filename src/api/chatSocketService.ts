import { NATIVE_COOKIE_SESSION, sessionCache } from '../utils/storage';
import { APIs } from './endpoints';

export type ChatEventListener = (payload: Record<string, any>) => void;
export type ConnectionListener = (connected: boolean) => void;

class ChatSocketService {
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private workspaceSlug: string | null = null;
  private manuallyClosed = false;
  private isConnecting = false;
  private eventListeners = new Set<ChatEventListener>();
  private connectionListeners = new Set<ConnectionListener>();

  get isConnected(): boolean {
    return this.socket !== null && this.socket.readyState === WebSocket.OPEN;
  }

  onEvent(listener: ChatEventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  onConnectionChange(listener: ConnectionListener): () => void {
    this.connectionListeners.add(listener);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  private emitConnection(connected: boolean): void {
    this.connectionListeners.forEach(cb => {
      try {
        cb(connected);
      } catch {}
    });
  }

  private emitEvent(payload: Record<string, any>): void {
    this.eventListeners.forEach(cb => {
      try {
        cb(payload);
      } catch {}
    });
  }

  connect(workspaceSlug: string): void {
    if (!workspaceSlug) return;
    if (
      this.workspaceSlug === workspaceSlug &&
      (this.isConnected || this.isConnecting)
    ) {
      return;
    }
    this.disconnect();
    this.workspaceSlug = workspaceSlug;
    this.manuallyClosed = false;
    this.openConnection();
  }

  private openConnection(): void {
    if (this.manuallyClosed || !this.workspaceSlug || this.isConnecting) return;
    this.isConnecting = true;

    try {
      const token = sessionCache.accessToken;
      const url = APIs.chatWebSocketUrl(this.workspaceSlug, token);
      const headers: Record<string, string> = {};
      if (
        sessionCache.sessionCookie &&
        sessionCache.sessionCookie !== NATIVE_COOKIE_SESSION
      ) {
        headers.Cookie = sessionCache.sessionCookie;
      }
      if (token && token !== 'session' && !sessionCache.sessionCookie) {
        headers.Authorization = `Bearer ${token}`;
      }

      // React Native's WebSocket supports a 3rd options arg with headers
      const WSConstructor = WebSocket as unknown as {
        new (
          url: string,
          protocols?: string | string[] | null,
          options?: { headers?: Record<string, string> },
        ): WebSocket;
      };
      const ws = new WSConstructor(
        url,
        null,
        Object.keys(headers).length > 0 ? { headers } : undefined,
      );

      this.socket = ws;

      ws.onopen = () => {
        if (this.socket !== ws || this.manuallyClosed) {
          try {
            ws.close();
          } catch {}
          if (this.socket === ws) {
            this.isConnecting = false;
          }
          return;
        }
        this.isConnecting = false;
        this.emitConnection(true);
        this.startPingTimer();
      };

      ws.onmessage = event => {
        if (this.socket !== ws) return;
        if (typeof event.data !== 'string' || !event.data) return;
        try {
          const parsed = JSON.parse(event.data);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            this.emitEvent(parsed as Record<string, any>);
          }
        } catch {}
      };

      ws.onerror = () => {
        if (this.socket !== ws) return;
        this.handleDrop(ws);
      };

      ws.onclose = () => {
        if (this.socket !== ws) return;
        this.handleDrop(ws);
      };
    } catch {
      this.isConnecting = false;
      this.emitConnection(false);
      this.scheduleReconnect();
    }
  }

  private detachHandlers(ws: WebSocket | null): void {
    if (!ws) return;
    ws.onopen = null;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
  }

  private handleDrop(ws?: WebSocket): void {
    if (ws && this.socket && this.socket !== ws) return;
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.detachHandlers(this.socket);
    this.socket = null;
    this.isConnecting = false;
    this.emitConnection(false);
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.manuallyClosed || !this.workspaceSlug) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (!this.manuallyClosed && !this.isConnected) {
        this.openConnection();
      }
    }, 4000);
  }

  private startPingTimer(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.isConnected) {
        this.send({ type: 'ping' });
      }
    }, 25000);
  }

  send(payload: Record<string, any>): boolean {
    if (!this.isConnected || !this.socket) return false;
    try {
      this.socket.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  refreshConnection(): void {
    if (this.manuallyClosed || !this.workspaceSlug) return;
    const slug = this.workspaceSlug;
    this.disconnect();
    this.workspaceSlug = slug;
    this.manuallyClosed = false;
    this.openConnection();
  }

  disconnect(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    const prevSocket = this.socket;
    this.socket = null;
    this.detachHandlers(prevSocket);
    try {
      prevSocket?.close();
    } catch {}
    this.isConnecting = false;
    this.emitConnection(false);
  }
}

export const chatSocketService = new ChatSocketService();
