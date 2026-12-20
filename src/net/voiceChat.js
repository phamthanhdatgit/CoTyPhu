// Voice Chat WebRTC Full-Mesh — Tất cả thành viên trong phòng đều nói & nghe được nhau
// Mặc định Micro & Loa đều MỞ SẴN khi vào web/ứng dụng

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
];

export class VoiceChatManager {
  constructor(roomClient, callbacks = {}) {
    this.roomClient = roomClient;
    this.callbacks = callbacks; // onStatusChange, onSpeakingChange, onToast

    this.micEnabled = true;      // Mặc định MỞ micro
    this.speakerEnabled = true;  // Mặc định MỞ loa
    this.micReady = false;
    this.micError = null;
    this.localStream = null;

    this.peers = new Map(); // remoteClientId -> { pc, audioEl, pendingCandidates, analyser }
    this.audioContainer = null;
    this.audioCtx = null;
    this.localAnalyser = null;
    this.vadTimer = null;
    this.speakingSet = new Set();
  }

  _ensureAudioContainer() {
    if (!this.audioContainer) {
      const div = document.createElement('div');
      div.id = 'voice-audio-container';
      div.style.display = 'none';
      document.body.appendChild(div);
      this.audioContainer = div;
    }
    return this.audioContainer;
  }

  // Tự động mở Micro ngay khi mở trang web / ứng dụng
  async initMic({ silentError = false } = {}) {
    if (this.localStream) {
      this._applyMicTrackState();
      return true;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.micError = 'Trình duyệt yêu cầu HTTPS (hoặc localhost) để dùng Micro.';
      this.micReady = false;
      this.callbacks.onStatusChange?.();
      if (!silentError) this.callbacks.onToast?.(`🎙️ ${this.micError}`, 'warn');
      return false;
    }

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.micReady = true;
      this.micError = null;
      this._applyMicTrackState();
      this._setupLocalVAD();

      // Nếu đã có kết nối peer trước khi có mic -> gắn track mic vào và đàm phán lại
      for (const [peerId, peer] of this.peers.entries()) {
        this._attachLocalTracks(peer.pc);
        if (this.roomClient.clientId > peerId) {
          this._createAndSendOffer(peerId, peer.pc);
        }
      }

      this.callbacks.onStatusChange?.();
      return true;
    } catch (err) {
      this.micReady = false;
      this.micError = err?.name === 'NotAllowedError'
        ? 'Bạn chưa cấp quyền Micro cho trình duyệt.'
        : 'Không tìm thấy Micro hoặc thiết bị đang bận.';
      this.callbacks.onStatusChange?.();
      if (!silentError) {
        this.callbacks.onToast?.(`🎙️ ${this.micError} (Bạn vẫn nghe được mọi người)`, 'warn');
      }
      return false;
    }
  }

  _applyMicTrackState() {
    if (!this.localStream) return;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = this.micEnabled;
    });
  }

  async toggleMic() {
    if (!this.localStream) {
      this.micEnabled = true;
      await this.initMic({ silentError: false });
      return this.micEnabled;
    }
    this.micEnabled = !this.micEnabled;
    this._applyMicTrackState();
    this.callbacks.onStatusChange?.();
    return this.micEnabled;
  }

  toggleSpeaker() {
    this.speakerEnabled = !this.speakerEnabled;
    for (const peer of this.peers.values()) {
      if (peer.audioEl) {
        peer.audioEl.muted = !this.speakerEnabled;
        if (this.speakerEnabled) {
          peer.audioEl.play().catch(() => {});
        }
      }
    }
    this.callbacks.onStatusChange?.();
    return this.speakerEnabled;
  }

  resumePlayback() {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (!this.speakerEnabled) return;
    for (const peer of this.peers.values()) {
      if (peer.audioEl) {
        peer.audioEl.muted = false;
        peer.audioEl.play().catch(() => {});
      }
    }
  }

  // Đồng bộ toàn bộ kết nối Full-Mesh với tất cả thành viên đang trong phòng
  async syncPeers(memberClientIds = []) {
    if (!this.roomClient.isActive) {
      this.disconnectAllPeers();
      return;
    }
    const myId = this.roomClient.clientId;
    const validOthers = new Set(memberClientIds.filter((id) => id && id !== myId));

    // Đóng các peer đã rời phòng
    for (const peerId of Array.from(this.peers.keys())) {
      if (!validOthers.has(peerId)) {
        this.removePeer(peerId);
      }
    }

    // Thử mở mic nếu chưa có
    if (!this.localStream && this.micEnabled) {
      await this.initMic({ silentError: true });
    }

    // Kết nối tới mọi thành viên mới
    for (const peerId of validOthers) {
      if (!this.peers.has(peerId)) {
        const shouldInitiate = myId > peerId;
        this._createPeer(peerId, shouldInitiate);
      }
    }
  }

  _attachLocalTracks(pc) {
    if (!this.localStream) return;
    const senders = pc.getSenders();
    this.localStream.getTracks().forEach((track) => {
      if (!senders.some((s) => s.track === track)) {
        pc.addTrack(track, this.localStream);
      }
    });
  }

  _createPeer(peerId, shouldInitiate) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.muted = !this.speakerEnabled;
    this._ensureAudioContainer().appendChild(audioEl);

    const peerObj = {
      pc,
      dc: null,
      audioEl,
      pendingCandidates: [],
      analyser: null,
    };
    this.peers.set(peerId, peerObj);

    // Kênh P2P DataChannel tốc độ cao để truyền dữ liệu game trực tiếp máy-tới-máy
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

    // Gắn track micro cục bộ nếu đã có; nếu không có mic vẫn thêm transceiver nhận âm thanh
    if (this.localStream) {
      this._attachLocalTracks(pc);
    } else {
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // fallback cho trình duyệt cũ
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.roomClient.sendRtcSignal(peerId, { type: 'ice', candidate: e.candidate });
      }
    };

    pc.ontrack = (e) => {
      const [stream] = e.streams;
      if (stream) {
        audioEl.srcObject = stream;
        audioEl.muted = !this.speakerEnabled;
        audioEl.play().catch(() => {});
        peerObj.analyser = this._createStreamAnalyser(stream);
        this._startVADLoop();
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (this.roomClient.clientId > peerId) {
          this._createAndSendOffer(peerId, pc, { iceRestart: true });
        }
      }
    };

    if (shouldInitiate) {
      this._createAndSendOffer(peerId, pc);
    }

    return peerObj;
  }

  async _createAndSendOffer(peerId, pc, options = {}) {
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, ...options });
      await pc.setLocalDescription(offer);
      await this.roomClient.sendRtcSignal(peerId, { type: 'offer', sdp: pc.localDescription });
    } catch {
      // ignore transient negotiation errors
    }
  }

  async handleSignal(fromClientId, signal) {
    if (!fromClientId || !signal || fromClientId === this.roomClient.clientId) return;

    if (!this.localStream && this.micEnabled) {
      await this.initMic({ silentError: true });
    }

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
      // ignore stale/duplicate signals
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
    dc.onopen = () => {
      this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    };
    dc.onclose = () => {
      this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    };
    dc.onerror = () => {
      this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
    };
    dc.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        this.callbacks.onP2PMessage?.(peerId, msg);
      } catch {
        // ignore malformed message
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

  isP2PConnected(peerId) {
    const peer = this.peers.get(peerId);
    return Boolean(peer && peer.dc && peer.dc.readyState === 'open');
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
    try {
      peer.dc?.close();
    } catch {
      // ignore
    }
    try {
      peer.pc.close();
    } catch {
      // ignore
    }
    if (peer.audioEl) {
      peer.audioEl.srcObject = null;
      peer.audioEl.remove();
    }
    this.peers.delete(peerId);
    this.speakingSet.delete(peerId);
    this.callbacks.onP2PStatusChange?.(this.getOpenDataChannelCount());
  }

  disconnectAllPeers() {
    for (const peerId of Array.from(this.peers.keys())) {
      this.removePeer(peerId);
    }
  }

  // ==================== NHẬN DIỆN NGƯỜI ĐANG NÓI (VAD) ====================
  _createStreamAnalyser(stream) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const src = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      return analyser;
    } catch {
      return null;
    }
  }

  _setupLocalVAD() {
    if (!this.localStream || this.localAnalyser) return;
    this.localAnalyser = this._createStreamAnalyser(this.localStream);
    this._startVADLoop();
  }

  _measureLevel(analyser) {
    if (!analyser) return 0;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i];
    return sum / data.length;
  }

  _startVADLoop() {
    if (this.vadTimer) return;
    this.vadTimer = setInterval(() => {
      let changed = false;
      const next = new Set();

      // Kiểm tra micro cục bộ
      if (this.micEnabled && this.localAnalyser && this._measureLevel(this.localAnalyser) > 16) {
        next.add(this.roomClient.clientId || 'local');
      }

      // Kiểm tra từng peer remote
      if (this.speakerEnabled) {
        for (const [peerId, peer] of this.peers.entries()) {
          if (peer.analyser && this._measureLevel(peer.analyser) > 14) {
            next.add(peerId);
          }
        }
      }

      if (next.size !== this.speakingSet.size || [...next].some((id) => !this.speakingSet.has(id))) {
        changed = true;
      }

      if (changed) {
        this.speakingSet = next;
        this.callbacks.onSpeakingChange?.(this.speakingSet);
      }
    }, 160);
  }
}
