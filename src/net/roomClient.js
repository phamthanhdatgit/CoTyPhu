// Client kết nối Phòng chơi Online / LAN qua HTTP + SSE (0 dependency)

export class RoomClient {
  constructor() {
    this.code = null;
    this.clientId = null;
    this.hostClientId = null;
    this.role = null; // 'host' | 'guest' | null
    this.slotIndex = -1;
    this.lanIp = 'localhost';
    this.port = 3000;
    this.eventSource = null;
    this.reconnectTimer = null;
    this.handlers = {};
  }

  get isActive() {
    return Boolean(this.code && this.clientId);
  }

  get isHost() {
    return this.role === 'host';
  }

  get isGuest() {
    return this.role === 'guest';
  }

  on(eventName, fn) {
    this.handlers[eventName] = fn;
  }

  _emit(eventName, data) {
    this.handlers[eventName]?.(data);
  }

  async _parseJSON(res, fallbackMsg) {
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new Error('Server đang chạy bản cũ! Hãy tắt (Ctrl+C) và chạy lại "node server.js" rồi thử lại.');
    }
    if (!res.ok) throw new Error(json.error || fallbackMsg);
    return json;
  }

  async createRoom(lobby, hostName, { preferredCode = '', preferredClientId = '' } = {}) {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lobby, hostName, preferredCode, preferredClientId }),
    });
    const json = await this._parseJSON(res, 'Không thể tạo phòng.');

    this.code = json.room.code;
    this.clientId = json.clientId;
    this.hostClientId = json.room.hostClientId || json.clientId;
    this.role = 'host';
    this.slotIndex = 0;
    this.lanIp = json.room.lanIp || 'localhost';
    this.port = json.room.port || 3000;
    this._saveSession(this.code, this.clientId, hostName || 'Chủ phòng');
    this._connectSSE();
    return json.room;
  }

  _getSavedSession(code) {
    try {
      const raw = localStorage.getItem('cotyphu_room_session');
      if (!raw) return null;
      const s = JSON.parse(raw);
      return s && s.code === code ? s : null;
    } catch {
      return null;
    }
  }

  _saveSession(code, clientId, name) {
    try {
      localStorage.setItem('cotyphu_room_session', JSON.stringify({ code, clientId, name }));
    } catch {
      // ignore storage quota errors
    }
  }

  async joinRoom(code, name) {
    const clean = String(code || '').trim().toUpperCase();
    const saved = this._getSavedSession(clean);
    const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        previousClientId: saved?.clientId || '',
      }),
    });
    const json = await this._parseJSON(res, 'Không thể tham gia phòng.');

    this.code = json.room.code;
    this.clientId = json.clientId;
    this.hostClientId = json.room.hostClientId || null;
    this.role = json.isHost ? 'host' : 'guest';
    this.slotIndex = json.slotIndex;
    this.lanIp = json.room.lanIp || 'localhost';
    this.port = json.room.port || 3000;
    this._saveSession(this.code, this.clientId, name);
    this._connectSSE();
    return json;
  }

  async updateLobby(lobby, started = undefined) {
    if (!this.isActive || !this.isHost) return;
    const res = await fetch(`/api/rooms/${this.code}/lobby`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, lobby, started }),
    }).catch(() => null);
    // Nếu server Render vừa restart làm mất phòng trong RAM -> tự khôi phục lại đúng mã phòng cũ!
    if (res && res.status === 404) {
      await this.createRoom(lobby, lobby?.players?.[0]?.name || 'Chủ phòng', {
        preferredCode: this.code,
        preferredClientId: this.clientId,
      }).catch(() => {});
    }
  }

  async renameSelf(name) {
    if (!this.isActive) return;
    await fetch(`/api/rooms/${this.code}/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, name }),
    }).catch(() => {});
  }

  async customizeToken({ color, token, slotIndex = undefined }) {
    if (!this.isActive) return;
    await fetch(`/api/rooms/${this.code}/customize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, color, token, slotIndex }),
    }).catch(() => {});
  }

  async sendState(event, payload, engineState = null) {
    if (!this.isActive || !this.isHost) return;
    await fetch(`/api/rooms/${this.code}/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, event, payload, engineState }),
    }).catch(() => {});
  }

  async sendAction(action, data = {}) {
    if (!this.isActive) return;
    await fetch(`/api/rooms/${this.code}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, action, data }),
    }).catch(() => {});
  }

  async sendRtcSignal(toClientId, signal) {
    if (!this.isActive) return;
    await fetch(`/api/rooms/${this.code}/rtc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, toClientId, signal }),
    }).catch(() => {});
  }

  clearSavedSession() {
    try {
      localStorage.removeItem('cotyphu_room_session');
    } catch {
      // ignore
    }
  }

  async kickMember(targetClientId) {
    if (!this.isActive || !this.isHost || !targetClientId) return;
    await fetch(`/api/rooms/${this.code}/kick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: this.clientId, targetClientId }),
    }).catch(() => {});
  }

  async leaveRoom({ explicitClose = false } = {}) {
    if (!this.isActive) return;
    const code = this.code;
    const clientId = this.clientId;
    this.disconnect();
    await fetch(`/api/rooms/${code}/leave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, explicitClose }),
    }).catch(() => {});
  }

  attachExistingHost({ code, clientId, lanIp = 'localhost', port = 3000 }) {
    this.code = code;
    this.clientId = clientId;
    this.hostClientId = clientId;
    this.role = 'host';
    this.slotIndex = 0;
    this.lanIp = lanIp;
    this.port = port;
    this._connectSSE();
  }

  async fetchSync(sinceSeq = 0, matchId = 0) {
    if (!this.isActive) return null;
    try {
      const q = `since=${encodeURIComponent(sinceSeq)}&clientId=${encodeURIComponent(this.clientId || '')}&matchId=${encodeURIComponent(matchId || 0)}`;
      const res = await fetch(`/api/rooms/${this.code}/sync?${q}`, { cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.code = null;
    this.clientId = null;
    this.role = null;
    this.slotIndex = -1;
  }

  _connectSSE() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) this.eventSource.close();
    if (!this.code || !this.clientId) return;

    const url = `/api/rooms/${this.code}/events?clientId=${encodeURIComponent(this.clientId)}`;
    const es = new EventSource(url);
    this.eventSource = es;

    // Tự hồi sinh SSE nếu trình duyệt/mobile đóng hẳn EventSource khi đổi tab hoặc mạng chập chờn
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED && this.isActive && this.eventSource === es) {
        this.reconnectTimer = setTimeout(() => {
          if (this.isActive) this._connectSSE();
        }, 2000);
      }
    };

    const events = [
      'connected',
      'room_update',
      'room_closed',
      'kicked',
      'member_left',
      'member_disconnected',
      'member_reconnected',
      'host_disconnected',
      'host_reconnected',
      'snapshot',
      'fx',
      'prompt',
      'prompt_close',
      'client_action',
      'rtc_signal',
      'game_over',
    ];
    events.forEach((ev) => {
      es.addEventListener(ev, (e) => {
        try {
          const data = JSON.parse(e.data);
          this._emit(ev, data);
        } catch {
          // ignore malformed payload
        }
      });
    });
  }

  getInviteUrl() {
    if (!this.code) return '';
    const host = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? `${this.lanIp}:${window.location.port || this.port}`
      : window.location.host;
    return `${window.location.protocol}//${host}/?room=${this.code}`;
  }
}
