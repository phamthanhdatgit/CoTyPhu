// Hệ thống Âm thanh Web Audio API — 4 Nhạc nền Bốn Mùa + Bộ SFX chi tiết

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.reverbNode = null;

    this.bgmEnabled = true;
    this.sfxEnabled = true;
    this.bgmVolume = 0.36;
    this.sfxVolume = 0.72;

    this.currentSeason = 'spring';
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.isUnlocked = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? this.bgmVolume : 0;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;

      // Tạo hiệu ứng delay/reverb nhẹ cho nhạc nền thêm chiều sâu
      this.reverbNode = this.ctx.createDelay(0.5);
      this.reverbNode.delayTime.value = 0.22;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.25;
      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2400;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.28;

      this.bgmGain.connect(comp);
      this.bgmGain.connect(this.reverbNode);
      this.reverbNode.connect(wetFilter);
      wetFilter.connect(fb);
      fb.connect(this.reverbNode);
      wetFilter.connect(wetGain);
      wetGain.connect(comp);

      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.isUnlocked = true;
  }

  setSeason(season) {
    this.currentSeason = season;
    if (this.bgmTimer) {
      this.stopBGM();
      if (this.bgmEnabled) this.startBGM(season);
    }
  }

  setBGMEnabled(enabled) {
    this.bgmEnabled = enabled;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(enabled ? this.bgmVolume : 0, this.ctx.currentTime, 0.12);
    }
    if (enabled) {
      this.init();
      this.startBGM(this.currentSeason);
    } else {
      this.stopBGM();
    }
  }

  setSFXEnabled(enabled) {
    this.sfxEnabled = enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(enabled ? this.sfxVolume : 0, this.ctx.currentTime, 0.05);
    }
  }

  setBGMVolume(vol) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmGain && this.ctx && this.bgmEnabled) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.08);
    }
  }

  setSFXVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx && this.sfxEnabled) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  // ==================== NHẠC NỀN 4 MÙA ====================
  startBGM(season = this.currentSeason) {
    this.currentSeason = season;
    if (!this.bgmEnabled) return;
    this.init();
    if (!this.ctx) return;
    this.stopBGM();

    // Tần số các nốt chuẩn
    const N = {
      C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
      C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
      C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, C6: 1046.50,
    };

    const tracks = {
      // Xuân: Ngũ cung Việt Nam tươi vui, đàn tranh gảy
      spring: {
        tempoMs: 280,
        leadWave: 'triangle',
        padWave: 'sine',
        lead: [
          N.E5, N.G5, N.A5, N.G5, N.E5, N.D5, N.C5, null,
          N.D5, N.E5, N.G5, null, N.A5, N.G5, N.E5, N.D5,
          N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.A5, N.G5,
          N.E5, null, N.D5, N.E5, N.C5, null, null, null,
        ],
        bass: [
          N.C3, null, null, null, N.G3, null, null, null,
          N.A3, null, null, null, N.E3, null, null, null,
          N.F3, null, null, null, N.C3, null, null, null,
          N.G3, null, null, null, N.C3, null, null, null,
        ],
        chords: [
          [N.C4, N.E4, N.G4],
          [N.A3, N.C4, N.E4],
          [N.F3, N.A3, N.C4],
          [N.G3, N.D4, N.G4],
        ],
      },
      // Hạ: Rực rỡ, nhịp điệu marimba biển nhiệt đới
      summer: {
        tempoMs: 245,
        leadWave: 'sine',
        padWave: 'triangle',
        lead: [
          N.F5, null, N.A5, N.G5, N.F5, N.D5, N.C5, N.D5,
          N.F5, N.G5, N.A5, null, N.Bb5, N.A5, N.G5, null,
          N.A5, N.G5, N.F5, N.D5, N.C5, null, N.D5, N.F5,
          N.G5, N.A5, N.F5, null, N.C5, null, null, null,
        ],
        bass: [
          N.F3, null, N.C3, null, N.F3, null, N.C3, null,
          N.Bb3, null, N.F3, null, N.C3, null, N.G3, null,
          N.D3, null, N.A3, null, N.Bb3, null, N.F3, null,
          N.C3, null, N.G3, null, N.F3, null, null, null,
        ],
        chords: [
          [N.F4, N.A4, N.C5],
          [N.Bb3, N.D4, N.F4],
          [N.D4, N.F4, N.A4],
          [N.C4, N.E4, N.G4],
        ],
      },
      // Thu: Trầm lắng, ấm áp Rhodes piano
      autumn: {
        tempoMs: 360,
        leadWave: 'sine',
        padWave: 'sine',
        lead: [
          N.E5, null, N.D5, N.C5, N.B4, null, N.A4, null,
          N.C5, null, N.D5, N.E5, N.G5, null, N.E5, null,
          N.F5, null, N.E5, N.D5, N.C5, null, N.B4, N.A4,
          N.B4, null, N.G4, null, N.A4, null, null, null,
        ],
        bass: [
          N.A3, null, null, null, N.E3, null, null, null,
          N.F3, null, null, null, N.C3, null, null, null,
          N.D3, null, null, null, N.A3, null, null, null,
          N.E3, null, null, null, N.A3, null, null, null,
        ],
        chords: [
          [N.A3, N.C4, N.E4, N.G4],
          [N.F3, N.A3, N.C4, N.E4],
          [N.D3, N.F3, N.A3, N.C4],
          [N.E3, N.G3, N.B3, N.D4],
        ],
      },
      // Đông: Hộp nhạc celesta lung linh & pad ấm cúng
      winter: {
        tempoMs: 320,
        leadWave: 'triangle',
        padWave: 'sine',
        lead: [
          N.G5, N.Bb5, N.Eb5, null, N.F5, N.G5, N.C5, null,
          N.Ab5, N.G5, N.F5, N.Eb5, N.D5, null, N.Bb4, null,
          N.Eb5, N.G5, N.Bb5, N.C6, N.Bb5, N.G5, N.F5, null,
          N.G5, N.F5, N.Eb5, null, null, null, null, null,
        ],
        bass: [
          N.Eb3, null, null, null, N.Bb3, null, null, null,
          N.Ab3, null, null, null, N.Bb3, null, null, null,
          N.C3, null, null, null, N.G3, null, null, null,
          N.Ab3, null, N.Bb3, null, N.Eb3, null, null, null,
        ],
        chords: [
          [N.Eb4, N.G4, N.Bb4],
          [N.Ab3, N.C4, N.Eb4],
          [N.C4, N.Eb4, N.G4],
          [N.Bb3, N.D4, N.F4],
        ],
      },
    };

    const track = tracks[season] || tracks.spring;
    this.bgmStep = 0;

    const tick = () => {
      if (!this.bgmEnabled || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
        return;
      }
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % track.lead.length;

      // Lead note (đàn tranh / marimba / rhodes / celesta)
      const leadFreq = track.lead[idx];
      if (leadFreq) {
        this._playBGMNote(leadFreq, now, track.tempoMs / 1000 * 1.4, track.leadWave, 0.14, season === 'winter' || season === 'spring');
      }

      // Bass note
      const bassFreq = track.bass[idx];
      if (bassFreq) {
        this._playBGMNote(bassFreq, now, track.tempoMs / 1000 * 2.6, 'sine', 0.16, false);
      }

      // Warm chord pad mỗi 8 nhịp
      if (idx % 8 === 0) {
        const chord = track.chords[(idx / 8) % track.chords.length];
        chord.forEach((f) => {
          this._playBGMPad(f, now, (track.tempoMs / 1000) * 7.5, track.padWave, 0.045);
        });
      }

      this.bgmStep++;
    };

    tick();
    this.bgmTimer = setInterval(tick, track.tempoMs);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _playBGMNote(freq, startTime, duration, type, peakGain, addShimmer) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);

    if (addShimmer) {
      const ov = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      ov.type = 'sine';
      ov.frequency.setValueAtTime(freq * 2, startTime);
      og.gain.setValueAtTime(0.0001, startTime);
      og.gain.linearRampToValueAtTime(peakGain * 0.25, startTime + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.6);
      ov.connect(og);
      og.connect(this.bgmGain);
      ov.start(startTime);
      ov.stop(startTime + duration * 0.65);
    }
  }

  _playBGMPad(freq, startTime, duration, type, peakGain) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.45);
    gain.gain.setValueAtTime(peakGain * 0.85, startTime + duration - 0.5);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  // ==================== BỘ SFX CHI TIẾT ====================
  _canSFX() {
    if (!this.sfxEnabled) return false;
    this.init();
    return Boolean(this.ctx);
  }

  _tone(freq, startOffset, duration, type = 'sine', volume = 0.28, slideTo = null) {
    const now = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  _noise(startOffset, duration, filterFreq = 1800, volume = 0.2) {
    const now = this.ctx.currentTime + startOffset;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playClick() {
    if (!this._canSFX()) return;
    this._tone(680, 0, 0.055, 'triangle', 0.16, 480);
  }

  playDiceRoll() {
    if (!this._canSFX()) return;
    // Chuỗi tiếng xúc xắc gỗ lăn nảy
    const hits = [0, 0.06, 0.13, 0.21, 0.30, 0.41, 0.54, 0.68];
    hits.forEach((t, i) => {
      const pitch = 900 + Math.random() * 700;
      const vol = 0.24 - i * 0.018;
      this._noise(t, 0.035, pitch, Math.max(0.06, vol));
      this._tone(240 + Math.random() * 160, t, 0.04, 'triangle', Math.max(0.05, vol * 0.7), 120);
    });
  }

  playSpecialRoll() {
    if (!this._canSFX()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      this._tone(f, i * 0.06, 0.35, 'triangle', 0.24);
      this._tone(f * 1.5, i * 0.06 + 0.02, 0.25, 'sine', 0.1);
    });
  }

  playStep(stepIndex = 0) {
    if (!this._canSFX()) return;
    const base = 360 + (stepIndex % 8) * 28;
    this._tone(base, 0, 0.075, 'sine', 0.2, base * 1.18);
  }

  playPassStart() {
    if (!this._canSFX()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, i * 0.07, 0.28, 'triangle', 0.28));
  }

  playCashGain() {
    if (!this._canSFX()) return;
    this._tone(880, 0, 0.12, 'sine', 0.24);
    this._tone(1174.66, 0.07, 0.16, 'sine', 0.26);
    this._tone(1567.98, 0.14, 0.28, 'triangle', 0.22);
  }

  playCashPay() {
    if (!this._canSFX()) return;
    this._tone(340, 0, 0.14, 'sawtooth', 0.14, 240);
    this._tone(260, 0.1, 0.2, 'triangle', 0.18, 180);
  }

  playBuyProperty() {
    if (!this._canSFX()) return;
    // Tiếng đóng dấu + hợp âm sở hữu
    this._noise(0, 0.06, 600, 0.28);
    this._tone(440, 0.05, 0.18, 'triangle', 0.25);
    this._tone(554.37, 0.12, 0.18, 'triangle', 0.25);
    this._tone(659.25, 0.19, 0.35, 'triangle', 0.28);
  }

  playBuildHouse() {
    if (!this._canSFX()) return;
    this._noise(0, 0.04, 1200, 0.25);
    this._noise(0.11, 0.04, 1400, 0.25);
    this._tone(523.25, 0.18, 0.16, 'triangle', 0.24);
    this._tone(783.99, 0.26, 0.28, 'triangle', 0.26);
  }

  playBuildVilla() {
    if (!this._canSFX()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, i) => this._tone(f, i * 0.065, 0.4, 'triangle', 0.26));
  }

  playCardFlip() {
    if (!this._canSFX()) return;
    this._noise(0, 0.12, 2600, 0.22);
    this._tone(600, 0.08, 0.18, 'sine', 0.18, 860);
    this._tone(860, 0.16, 0.22, 'triangle', 0.16);
  }

  playJail() {
    if (!this._canSFX()) return;
    const now = this.ctx.currentTime;

    // 1. Tiếng cửa song sắt đóng sầm trầm nặng
    this._noise(0, 0.16, 360, 0.34);
    this._tone(95, 0, 0.32, 'triangle', 0.28, 52);

    // 2. Giai điệu kèn đồng buồn bã, thê lương trượt xuống ("wah - wah - wah - waaaah")
    const sadNotes = [
      { f: 293.66, slide: 285.0, t: 0.18, d: 0.30 }, // D4
      { f: 277.18, slide: 269.0, t: 0.50, d: 0.30 }, // Db4
      { f: 261.63, slide: 254.0, t: 0.82, d: 0.30 }, // C4
      { f: 246.94, slide: 220.0, t: 1.14, d: 0.85 }, // B3 -> trượt buồn xuống A3
    ];

    sadNotes.forEach((n, idx) => {
      const start = now + n.t;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, start);
      osc.frequency.linearRampToValueAtTime(n.slide, start + n.d);

      // Tạo hiệu ứng rung buồn (vibrato) ở nốt cuối kéo dài
      if (idx === sadNotes.length - 1) {
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = 5.2;
        lfoGain.gain.value = 4.5;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(start + 0.12);
        lfo.stop(start + n.d + 0.05);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, start);
      filter.frequency.exponentialRampToValueAtTime(340, start + n.d);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.04);
      gain.gain.setValueAtTime(0.20, start + n.d * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + n.d + 0.05);
    });

    // 3. Nền hợp âm thứ trầm u ám kéo dài theo nốt cuối
    this._tone(110.0, 1.14, 0.88, 'sine', 0.22, 98.0);
    this._tone(130.81, 1.14, 0.88, 'triangle', 0.12, 116.54);
  }

  playJailFree() {
    if (!this._canSFX()) return;
    this._tone(587.33, 0, 0.14, 'triangle', 0.24);
    this._tone(739.99, 0.09, 0.14, 'triangle', 0.24);
    this._tone(880, 0.18, 0.32, 'triangle', 0.28);
  }

  playTradeoff() {
    if (!this._canSFX()) return;
    this._tone(260, 0, 0.38, 'sine', 0.24, 980);
    this._tone(390, 0.08, 0.34, 'triangle', 0.2, 1320);
  }

  playAuctionBid() {
    if (!this._canSFX()) return;
    this._noise(0, 0.05, 800, 0.26);
    this._tone(520, 0.02, 0.1, 'triangle', 0.22, 660);
  }

  playAuctionWin() {
    if (!this._canSFX()) return;
    this._noise(0, 0.06, 700, 0.32);
    this._noise(0.14, 0.06, 700, 0.32);
    this._tone(587.33, 0.24, 0.22, 'triangle', 0.26);
    this._tone(880, 0.34, 0.38, 'triangle', 0.28);
  }

  playTick() {
    if (!this._canSFX()) return;
    this._tone(960, 0, 0.04, 'sine', 0.14);
  }

  playBankrupt() {
    if (!this._canSFX()) return;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => this._tone(f, i * 0.16, 0.35, 'sawtooth', 0.16, f * 0.92));
  }

  playVictory() {
    if (!this._canSFX()) return;
    const notes = [
      { f: 523.25, t: 0, d: 0.18 },
      { f: 659.25, t: 0.14, d: 0.18 },
      { f: 783.99, t: 0.28, d: 0.18 },
      { f: 1046.5, t: 0.42, d: 0.55 },
      { f: 783.99, t: 0.65, d: 0.18 },
      { f: 1046.5, t: 0.80, d: 0.75 },
    ];
    notes.forEach((n) => {
      this._tone(n.f, n.t, n.d, 'triangle', 0.3);
      this._tone(n.f * 0.5, n.t, n.d, 'sine', 0.18);
    });
  }
}

export const soundEngine = new SoundEngine();
