// Kênh truyền dữ liệu P2P WebRTC DataChannel (game-sync) trực tiếp máy-tới-máy
// Không sử dụng Micro hay Loa thoại — chỉ đồng bộ trạng thái ván đấu siêu mượt

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
];

export class P2PDataManager {
  constructor(roomClient, callbacks = {}) {
    this.roomClient = roomClient;
    this.callbacks = callbacks; // onP2PStatusChange, onP2PMessage
    this.peers = new Map(); // remoteClientId -> { pc, dc, pendingCandidates }
  }

  syncPeers(memberClientIds = []) {
    if (!this.roomClient.isActive) {
      this.disconnectAllPeers();
      return;
    }
    const myId = this.roomClient.clientId;
    const validOthers = new Set(memberClientIds.filter((id) => id && id !== myId));

    for (const peerId of Array.from(this.peers.keys())) {
      if (!validOthers.has(peerId)) {
        this.removePeer(peerId);
      }
    }

    for (const peerId of validOthers) {
      if (!this.peers.has(peerId)) {
        const shouldInitiate = myId > peerId;
        this._createPeer(peerId, shouldInitiate);
      }
    }
  }

  _createPeer(peerId, shouldInitiate) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const peerObj = {
      pc,
      dc: null,
      pendingCandidates: [],
    };
    this.peers.set(peerId, peerObj);

    if (shouldInitiate) {
      try {
        const dc = pc.createDataChannel('game-sync', { ordered: true });
        this._setupDataChannel(peerId, peerObj, dc);
      } catch {
        // ignore
      }
    } else {
      pc.ondatachannel = (e) => {
        if (e.channel && e.channel.label === 'game-sync') {
          this._setupDataChannel(peerId, peerObj, e.channel);
        }
      };
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.roomClient.sendRtcSignal(peerId, { type: 'ice', candidate: e.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && this.roomClient.clientId > peerId) {
        this._createAndSendOffer(peerId, pc, { iceRestart: true });
      }
    };

    if (shouldInitiate) {
      this._createAndSendOffer(peerId, pc);
    }

    return peerObj;
  }

  async _createAndSendOffer(peerId, pc, options = {}) {
    try {
      const offer = await pc.createOffer(options);
      await pc.setLocalDescription(offer);
      await this.roomClient.sendRtcSignal(peerId, { type: 'offer', sdp: pc.localDescription });
    } catch {
      // ignore transient negotiation errors
    }
  }

  async handleSignal(fromClientId, signal) {
    if (!fromClientId || !signal || fromClientId === this.roomClient.clientId) return;

    let peer = this.peers.get(fromClientId);
    if (!peer) {
      peer = this._createPeer(fromClientId, false);
    }
    const { pc } = peer;

    try {
      if (signal.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        await this._flushCandidates(peer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await this.roomClient.sendRtcSignal(fromClientId, { type: 'answer', sdp: pc.localDescription });
      } else if (signal.type === 'answer') {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          await this._flushCandidates(peer);
        }
      } else if (signal.type === 'ice' && signal.candidate) {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } else {
          peer.pendingCandidates.push(signal.candidate);
        }
      }
    } catch {
      // ignore stale signals
    }
  }

  async _flushCandidates(peer) {
    while (peer.pendingCandidates.length > 0) {
      const cand = peer.pendingCandidates.shift();
      try {
        await peer.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore invalid candidate
      }
    }
  }

  _setupDataChannel(peerId, peerObj, dc) {
    peerObj.dc = dc;
    dc.onopen = () => this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    dc.onclose = () => this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    dc.onerror = () => this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    dc.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        this.callbacks.onP2PMessage?.(peerId, msg);
      } catch {
        // ignore malformed payload
      }
    };
  }

  getOpenDataChannelCount() {
    let count = 0;
    for (const peer of this.peers.values()) {
      if (peer.dc && peer.dc.readyState === 'open') count++;
    }
    return count;
  }

  sendP2PTo(peerId, msg) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.dc || peer.dc.readyState !== 'open') return false;
    try {
      peer.dc.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  broadcastP2P(msg) {
    let sent = 0;
    const raw = JSON.stringify(msg);
    for (const peer of this.peers.values()) {
      if (peer.dc && peer.dc.readyState === 'open') {
        try {
          peer.dc.send(raw);
          sent++;
        } catch {
          // ignore
        }
      }
    }
    return sent;
  }

  removePeer(peerId) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    try { peer.dc?.close(); } catch {}
    try { peer.pc.close(); } catch {}
    this.peers.delete(peerId);
    this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
  }

  disconnectAllPeers() {
    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }
  }
}
