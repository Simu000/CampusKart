// services/chatSocket.js — Singleton WebSocket client for CampusKart real-time chat
import { api } from '../api';

class ChatSocketClient {
  constructor() {
    this.ws = null;
    this.status = 'disconnected'; // 'disconnected' | 'connecting' | 'connected'
    this.listeners = new Set();
    this.statusListeners = new Set();
    this.joinedRooms = new Set();
    this.pendingAcks = new Map();
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.reconnectDelay = 1000;
    this.manuallyClosed = false;
  }

  buildUrl() {
    const token = localStorage.getItem('token');
    const configured = import.meta.env.VITE_WS_URL;
    let base;

    if (configured) {
      base = configured.replace(/\/$/, '');
      if (!base.endsWith('/ws')) base += '/ws';
    } else if (import.meta.env.VITE_API_URL) {
      const apiUrl = new URL(import.meta.env.VITE_API_URL);
      const wsProto = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
      base = `${wsProto}//${apiUrl.host}/ws`;
    } else if (window.location.hostname.endsWith('vercel.app')) {
      base = 'wss://campus-exchange-api-8v92.onrender.com/ws';
    } else {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      base = `${wsProto}//${window.location.host}/ws`;
    }

    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  }

  setStatus(next) {
    if (this.status === next) return;
    this.status = next;
    for (const cb of this.statusListeners) {
      try {
        cb(next);
      } catch (_) {}
    }
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.manuallyClosed = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.setStatus('connecting');
    let socket;
    try {
      socket = new WebSocket(this.buildUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectDelay = 1000;
      this.setStatus('connected');

      for (const roomId of this.joinedRooms) {
        this.rawSend({ type: 'join', requestId: roomId });
      }

      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.rawSend({ type: 'ping' });
        }
      }, 25000);
    };

    socket.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      if (data.type === 'message:ack' && data.clientMessageId) {
        const pending = this.pendingAcks.get(data.clientMessageId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingAcks.delete(data.clientMessageId);
          pending.resolve(data.message);
        }
      } else if (data.type === 'error' && data.clientMessageId) {
        const pending = this.pendingAcks.get(data.clientMessageId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingAcks.delete(data.clientMessageId);
          pending.reject(new Error(data.message || 'Failed to send message'));
        }
      }

      for (const cb of this.listeners) {
        try {
          cb(data);
        } catch (_) {}
      }
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      this.setStatus('disconnected');

      for (const [id, pending] of this.pendingAcks.entries()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('WebSocket disconnected'));
        this.pendingAcks.delete(id);
      }

      if (!this.manuallyClosed && (this.listeners.size > 0 || this.joinedRooms.size > 0)) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose handles cleanup and reconnect
    };
  }

  scheduleReconnect() {
    if (this.reconnectTimer || this.manuallyClosed) return;
    const delay = this.reconnectDelay;
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, 10000);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manuallyClosed && (this.listeners.size > 0 || this.joinedRooms.size > 0)) {
        this.connect();
      }
    }, delay);
  }

  rawSend(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    this.connect();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0 && this.joinedRooms.size === 0) {
        this.disconnect();
      }
    };
  }

  onStatusChange(listener) {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  joinRoom(requestId) {
    const id = Number(requestId);
    if (!Number.isInteger(id) || id <= 0) return;
    this.joinedRooms.add(id);
    this.connect();
    this.rawSend({ type: 'join', requestId: id });
  }

  leaveRoom(requestId) {
    const id = Number(requestId);
    this.joinedRooms.delete(id);
    this.rawSend({ type: 'leave', requestId: id });
    if (this.listeners.size === 0 && this.joinedRooms.size === 0) {
      this.disconnect();
    }
  }

  async sendMessage(requestId, body) {
    const id = Number(requestId);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const clientMessageId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          this.pendingAcks.delete(clientMessageId);
          reject(new Error('Message delivery timed out. Please try again.'));
        }, 8000);

        this.pendingAcks.set(clientMessageId, { resolve, reject, timer });
        const sent = this.rawSend({
          type: 'message:send',
          requestId: id,
          body,
          clientMessageId,
        });
        if (!sent) {
          clearTimeout(timer);
          this.pendingAcks.delete(clientMessageId);
          api(`/requests/${id}/messages`, { method: 'POST', body: { body } })
            .then(resolve)
            .catch(reject);
        }
      });
    }

    // Fallback to REST if WebSocket is still reconnecting
    return api(`/requests/${id}/messages`, { method: 'POST', body: { body } });
  }

  disconnect() {
    this.manuallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.ws) {
      const sock = this.ws;
      this.ws = null;
      sock.close();
    }
    this.setStatus('disconnected');
  }
}

export const chatSocket = new ChatSocketClient();
