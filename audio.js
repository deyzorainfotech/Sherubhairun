/**
 * Procedural Web Audio API synthesizer for Sheru Bhai Run.
 * Unlocks safely on first user gesture. Features a playful desi-inspired beat
 * (dholak groove + tumbi-like pentatonic riff) and responsive SFX.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.musicPlaying = false;
    this.stepTimer = null;
    this.stepIndex = 0;
    this.tempoBpm = 128;
    this.coinStreak = 0;
    this.lastCoinTime = 0;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;
    this.musicGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxEnabled ? 0.42 : 0;
    this.sfxGain.connect(this.ctx.destination);

    // Reusable white noise buffer for splashes, slides, claps
    const len = this.ctx.sampleRate * 1.0;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = !!enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.24 : 0, this.ctx.currentTime, 0.04);
    }
    if (this.musicEnabled && this.musicPlaying && !this.stepTimer) {
      this._scheduleBeat();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = !!enabled;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.42 : 0, this.ctx.currentTime, 0.04);
    }
  }

  setTempoFromSpeed(speedRatio) {
    this.tempoBpm = Math.min(162, Math.round(124 + speedRatio * 28));
  }

  startMusic() {
    this.musicPlaying = true;
    this.unlock();
    if (!this.ctx || this.stepTimer) return;
    this._scheduleBeat();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.stepTimer) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
  }

  _scheduleBeat() {
    if (!this.musicPlaying || !this.ctx) {
      this.stepTimer = null;
      return;
    }
    const stepMs = (60 / this.tempoBpm / 2) * 1000; // eighth notes
    if (this.musicEnabled && this.ctx.state === 'running') {
      this._playBeatStep(this.stepIndex);
    }
    this.stepIndex = (this.stepIndex + 1) % 32;
    this.stepTimer = window.setTimeout(() => this._scheduleBeat(), stepMs);
  }

  _playBeatStep(step) {
    const t = this.ctx.currentTime;
    const local = step % 8;

    // Dholak bass (dha / dhin) pattern
    if (local === 0 || local === 3 || local === 6) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const startFreq = local === 0 ? 155 : 138;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(58, t + 0.14);
      g.gain.setValueAtTime(local === 0 ? 0.55 : 0.36, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.17);
    }

    // Dholak treble slap / na
    if (local === 2 || local === 4 || local === 7) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(local === 4 ? 420 : 350, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.07);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.09);
    }

    // Crisp shaker / clap
    if (local % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 3200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(local === 3 ? 0.16 : 0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.06);
    }

    // Playful tumbi/sitar-inspired bouncy melody (D major / bright folk feel)
    const melody = [
      293.66, 0, 369.99, 440, 493.88, 0, 440, 369.99,
      329.63, 0, 369.99, 440, 587.33, 554.37, 440, 0,
      293.66, 369.99, 440, 493.88, 587.33, 0, 493.88, 440,
      369.99, 440, 369.99, 329.63, 293.66, 0, 440, 0,
    ];
    const freq = melody[step];
    if (freq > 0) {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.frequency.exponentialRampToValueAtTime(700, t + 0.18);

      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.2);
      osc2.stop(t + 0.2);
    }
  }

  _canSfx() {
    this.unlock();
    return Boolean(this.ctx && this.sfxEnabled && this.sfxGain);
  }

  playClick() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(780, t + 0.055);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  playCoin() {
    if (!this._canSfx()) return;
    const now = performance.now();
    if (now - this.lastCoinTime < 420) {
      this.coinStreak = Math.min(this.coinStreak + 1, 10);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;

    const pitchBoost = Math.pow(1.045, this.coinStreak);
    const t = this.ctx.currentTime;

    const notes = [880 * pitchBoost, 1318.5 * pitchBoost];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.045);
      g.gain.setValueAtTime(0.28, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.17);
    });
  }

  playLane() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.065);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playJump() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.22);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playSlide() {
    if (!this._canSfx() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.24);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.27);
  }

  playFootstep() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + Math.random() * 20, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.045);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  playPowerup() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.28, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.3);
    });
  }

  playShieldBreak() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    [920, 620, 410].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, t + i * 0.04 + 0.14);
      g.gain.setValueAtTime(0.22, t + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.04 + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.04);
      osc.stop(t + i * 0.04 + 0.16);
    });
  }

  playSplash() {
    if (!this._canSfx() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.26);
  }

  playCrash() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.26);
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.3);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.38, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.sfxGain);
      src.start(t);
      src.stop(t + 0.24);
    }
  }

  playGameOver() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const notes = [392, 349.23, 329.63, 261.63];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.14);
      osc.frequency.linearRampToValueAtTime(f * (i === 3 ? 0.88 : 0.97), t + i * 0.14 + 0.2);
      g.gain.setValueAtTime(0.3, t + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.14);
      osc.stop(t + i * 0.14 + 0.3);
    });
  }

  playNewRecord() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.085);
      g.gain.setValueAtTime(0.32, t + i * 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.085 + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.085);
      osc.stop(t + i * 0.085 + 0.38);
    });
  }

  playFoxLaugh() {
    if (!this._canSfx()) return;
    const t = this.ctx.currentTime;
    [680, 780, 720, 860].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 0.8, t + i * 0.07 + 0.055);
      g.gain.setValueAtTime(0.16, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.065);
    });
  }
}
