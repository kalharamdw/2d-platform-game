(function () {
  window.VerdantGame = window.VerdantGame || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ambientTimer = null;
      this.ambientStep = 0;
      this.unlocked = false;
    }

    unlock() {
      if (this.unlocked) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        this.unlocked = true;
        this.startAmbient();
      } catch (_) {}
    }

    setMuted(m) {
      this.muted = m;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    tone(freq, duration, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    noise(duration, volume = 0.08, highpass = 600, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    startAmbient() {
      if (this.ambientTimer) return;
      const notes = [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 392.0, 329.63];
      this.ambientTimer = setInterval(() => {
        if (this.muted || !this.ctx || document.hidden) return;
        const f = notes[this.ambientStep % notes.length];
        const octave = this.ambientStep % 16 === 0 ? 0.5 : 1;
        this.tone(f * octave, 0.9, 'triangle', 0.02, null, 0);
        if (this.ambientStep % 4 === 0) {
          this.tone(f * 0.5, 1.4, 'sine', 0.016, null, 0.05);
        }
        this.ambientStep++;
      }, 680);
    }

    jump() { this.tone(240, 0.14, 'triangle', 0.11, 510); }
    doubleJump() {
      this.tone(360, 0.16, 'sine', 0.11, 760);
      this.tone(540, 0.12, 'triangle', 0.07, 920, 0.04);
    }
    wallJump() { this.tone(310, 0.12, 'triangle', 0.1, 630); }
    dash() {
      this.noise(0.15, 0.1, 900);
      this.tone(410, 0.14, 'sine', 0.08, 180);
    }

    // Weapon SFX
    slash(comboIndex = 0) {
      this.noise(0.11, 0.085, 1200 + comboIndex * 240);
      this.tone(330 + comboIndex * 65, 0.1, 'sawtooth', 0.048, 160);
    }
    bowShot() {
      this.tone(540, 0.11, 'triangle', 0.1, 210);
      this.noise(0.08, 0.06, 1800);
    }
    axeCleave() {
      this.noise(0.18, 0.12, 320);
      this.tone(160, 0.22, 'sawtooth', 0.09, 62);
    }
    staffCast() {
      this.tone(620, 0.16, 'sine', 0.09, 980);
      this.tone(930, 0.18, 'triangle', 0.06, 1240, 0.04);
    }
    spearThrust() {
      this.noise(0.12, 0.09, 1500);
      this.tone(480, 0.12, 'triangle', 0.09, 260);
    }
    crossbowVolley() {
      [0, 0.045, 0.09].forEach((d, i) => {
        this.tone(620 + i * 70, 0.08, 'triangle', 0.085, 290, d);
      });
    }
    hammerSmash() {
      this.tone(120, 0.34, 'sawtooth', 0.13, 42);
      this.noise(0.24, 0.12, 260);
    }

    // Ability SFX
    shockwave() {
      this.tone(150, 0.38, 'sawtooth', 0.12, 48);
      this.tone(320, 0.28, 'triangle', 0.08, 120, 0.03);
      this.noise(0.24, 0.11, 350);
    }
    timeSlow() {
      this.tone(680, 0.45, 'sine', 0.1, 220);
      this.tone(440, 0.5, 'triangle', 0.07, 165, 0.08);
    }
    natureHeal() {
      [440, 554.37, 659.25, 880].forEach((n, i) => this.tone(n, 0.26, 'sine', 0.09, null, i * 0.065));
    }

    weaponFound() {
      [392, 493.88, 587.33, 783.99, 987.77].forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.11, null, i * 0.07));
    }

    climateShift() {
      this.tone(220, 0.75, 'sine', 0.1, 330);
      this.tone(330, 0.85, 'triangle', 0.08, 495, 0.1);
      this.tone(440, 0.9, 'sine', 0.07, 660, 0.2);
      this.noise(0.45, 0.06, 700, 0.05);
    }

    gem(combo = 1) {
      const pitch = 580 + Math.min(combo, 10) * 45;
      this.tone(pitch, 0.14, 'sine', 0.1, pitch * 1.25);
      this.tone(pitch * 1.5, 0.12, 'triangle', 0.06, null, 0.045);
    }
    relic() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.11, null, i * 0.075));
    }
    key() {
      [660, 880, 1174].forEach((n, i) => this.tone(n, 0.22, 'sine', 0.1, null, i * 0.07));
    }
    switchTrigger() {
      this.tone(220, 0.18, 'square', 0.07, 330);
      this.tone(440, 0.24, 'triangle', 0.09, 554, 0.09);
    }
    gateOpen() {
      this.tone(110, 0.45, 'sawtooth', 0.06, 165);
      this.noise(0.35, 0.07, 300);
    }
    bounce() { this.tone(180, 0.22, 'sine', 0.14, 620); }
    enemyHit() {
      this.tone(190, 0.11, 'square', 0.09, 95);
      this.noise(0.08, 0.07, 800);
    }
    enemyDefeat() {
      this.tone(280, 0.16, 'triangle', 0.11, 560);
      this.tone(420, 0.18, 'sine', 0.08, 720, 0.05);
    }
    playerHurt() {
      this.tone(180, 0.22, 'sawtooth', 0.12, 72);
      this.noise(0.18, 0.1, 400);
    }
    heal() {
      [440, 554, 659].forEach((n, i) => this.tone(n, 0.2, 'sine', 0.09, null, i * 0.06));
    }
    powerup() {
      [392, 493.88, 587.33, 783.99].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.1, null, i * 0.06));
    }
    checkpoint() {
      [392, 523.25, 659.25, 783.99].forEach((n, i) => this.tone(n, 0.3, 'sine', 0.09, null, i * 0.08));
    }
    questDone() {
      [587.33, 739.99, 880, 1174.66].forEach((n, i) => this.tone(n, 0.26, 'triangle', 0.1, null, i * 0.065));
    }
    bossSlam() {
      this.tone(95, 0.42, 'sawtooth', 0.14, 38);
      this.noise(0.32, 0.12, 220);
    }
    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.12, null, times[i]));
    }
  }

  window.VerdantGame.SoundEngine = SoundEngine;
})();
