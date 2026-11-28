const STYLES = {
  energetic: {
    label: '动感', desc: '快快节拍，一起动起来', bpm: 152, root: 60,
    scale: [0, 2, 4, 7, 9, 12], wave: 'square', bassWave: 'triangle',
    leadA: [0, 2, 4, 2, 5, 4, 2, 0, 0, 2, 4, 5, 4, 2, 1, 0],
    leadB: [4, 5, 4, 2, 1, 2, 4, null, 5, 4, 2, 1, 0, 2, 4, null],
    bass: [0, null, 0, null, 3, null, 4, null, 0, null, 0, null, 5, null, 4, null],
    chords: [0, 0, 5, 7], drum: 'pop', hat: true, fill: 'roll',
  },
  challenge: {
    label: '挑战', desc: '紧张闯关，越玩越快', bpm: 142, root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10, 12], wave: 'sawtooth', bassWave: 'square',
    leadA: [0, 2, 3, 2, 5, 3, 2, 0, 4, 5, 4, 3, 2, 1, 0, 0],
    leadB: [7, 6, 5, 4, 3, 4, 5, 6, 7, null, 6, 5, 4, 3, 2, 0],
    bass: [0, 0, null, 0, 3, null, 3, null, 5, null, 5, null, 4, null, 2, null],
    chords: [0, 3, 5, 2], drum: 'march', hat: true, fill: 'tom',
  },
  adventure: {
    label: '冒险', desc: '慢慢出发，去远方', bpm: 112, root: 60,
    scale: [0, 2, 4, 7, 9, 11, 12], wave: 'triangle', bassWave: 'sine',
    leadA: [0, null, 2, 4, null, 5, 4, null, 2, null, 0, 2, 4, null, 2, null],
    leadB: [7, null, 5, 4, 2, null, 4, 5, 4, null, 2, 0, 2, 4, null, null],
    bass: [0, null, null, null, 4, null, null, null, 5, null, null, null, 2, null, null, null],
    chords: [0, 5, 7, 4], drum: 'soft', hat: false, fill: 'shimmer', pad: true,
  },
  silly: {
    label: '搞怪', desc: '蹦蹦跳跳，咯咯笑', bpm: 126, root: 62,
    scale: [0, 2, 3, 5, 7, 9, 11, 12], wave: 'square', bassWave: 'triangle',
    leadA: [0, null, 3, 2, 5, null, 4, 1, 0, 3, null, 5, 4, 2, null, 0],
    leadB: [6, 5, 3, null, 2, 4, 6, null, 5, 3, 2, null, 1, 0, null, 2],
    bass: [0, null, 4, null, 2, null, 5, null, 0, null, 4, null, 3, null, 1, null],
    chords: [0, 2, 5, 7], drum: 'clown', hat: true, fill: 'boing',
  },
  space: {
    label: '太空', desc: '飘到星星上去', bpm: 94, root: 64,
    scale: [0, 2, 3, 7, 10, 12], wave: 'sine', bassWave: 'triangle',
    leadA: [0, null, null, 2, null, 4, null, null, 5, null, 4, null, 2, null, 0, null],
    leadB: [4, null, 5, null, 3, null, 2, null, 4, null, 2, null, 1, null, 0, null],
    bass: [0, null, null, null, 3, null, null, null, 4, null, null, null, 2, null, null, null],
    chords: [0, 3, 5, 2], drum: 'soft', hat: false, fill: 'shimmer', pad: true,
  },
  circus: {
    label: '马戏团', desc: '咚咚锵，小丑来了', bpm: 168, root: 60,
    scale: [0, 2, 4, 7, 9, 12], wave: 'square', bassWave: 'triangle',
    leadA: [0, 1, 2, 4, 2, 1, 0, null, 2, 4, 5, 4, 2, 1, 0, null],
    leadB: [5, 4, 2, 1, 0, 1, 2, 4, 5, null, 4, 2, 1, 0, null, null],
    bass: [0, null, 4, null, 0, null, 4, null, 5, null, 2, null, 5, null, 2, null],
    chords: [0, 0, 7, 7], drum: 'circus', hat: true, fill: 'roll',
  },
};

const MODE_MUSIC = {
  mirror: 'adventure', feed: 'circus', slice: 'challenge', drums: 'energetic',
};

export const STYLE_META = Object.entries(STYLES).map(([id, s]) => ({
  id, label: s.label, desc: s.desc, bpm: s.bpm,
}));

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.style = 'energetic';
    this.musicVolume = 0.35;
    this.sfxVolume = 0.6;
    this.speechOn = true;
    this.muted = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.lastSpeak = 0;
    this.voice = null;
    this.beatAnchor = 0;
    this.intensity = 0;
    this.intensityTarget = 0;
    this.variation = 0;
  }

  async start() {
    if (this.ctx) {
      await this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicVolume;
    this.musicBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxVolume;
    this.sfxBus.connect(this.master);

    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    await this.ctx.resume();
    this.beatAnchor = this.ctx.currentTime;
    this.startScheduler();
  }

  beatPhase() {
    const style = STYLES[this.style];
    const period = 60 / style.bpm;
    if (!this.ctx) return { period, phase: 0 };
    const t = this.ctx.currentTime - this.beatAnchor;
    return { period, phase: ((t % period) + period) % period / period };
  }

  startScheduler() {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const style = STYLES[this.style];
      const stepDur = 60 / style.bpm / 2;
      this.intensity += (this.intensityTarget - this.intensity) * 0.16;
      this.intensityTarget = Math.max(0, this.intensityTarget - 0.0009);
      while (this.nextTime < this.ctx.currentTime + 0.18) {
        this.scheduleStep(this.step, this.nextTime, style);
        this.nextTime += stepDur;
        this.step = (this.step + 1) % 32;
        if (this.step === 0) this.variation = Math.floor(Math.random() * 4);
      }
    }, 25);
  }

  setIntensity(v) {
    this.intensityTarget = clamp(v, 0, 1);
  }

  boostIntensity(amount = 0.14) {
    this.intensityTarget = clamp(this.intensityTarget + amount, 0, 1);
  }

  styleForMode(mode) {
    return MODE_MUSIC[mode] || null;
  }

  tone(freq, time, dur, type, gain, bus, glideTo = null) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, time + dur);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(env).connect(bus || this.sfxBus);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  bell(freq, time, dur, gain, bus = this.musicBus) {
    if (!this.ctx) return;
    this.tone(freq, time, dur, 'sine', gain, bus);
    this.tone(freq * 2.01, time, dur * 0.55, 'sine', gain * 0.32, bus);
  }

  note(freq, dur = 0.14, gain = 0.18, type = 'triangle') {
    if (!this.ctx || this.muted) return;
    this.tone(freq, this.ctx.currentTime + 0.005, dur, type, gain, this.sfxBus);
  }

  noise(time, dur, gain, freq = 3000, bus = this.sfxBus, freqEnd = null) {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(freq, time);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd, time + dur);
    env.gain.setValueAtTime(gain, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter).connect(env).connect(bus);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  #drum(kind, i, time, style) {
    const bus = this.musicBus;
    if (kind === 'pop') {
      if (i === 0 || i === 8) this.tone(96, time, 0.17, 'sine', 0.28, bus, 46);
      if (i === 4 || i === 12) this.noise(time, 0.09, 0.05, 1500, bus);
    } else if (kind === 'march') {
      if (i % 4 === 0) this.tone(104, time, 0.14, 'sine', 0.24, bus, 52);
      if (i === 4 || i === 12) {
        this.noise(time, 0.11, 0.055, 1200, bus);
        this.tone(180, time, 0.1, 'triangle', 0.07, bus, 110);
      }
    } else if (kind === 'soft') {
      if (i === 0 || i === 8) this.tone(88, time, 0.22, 'sine', 0.14, bus, 52);
      if (i === 4 || i === 12) this.noise(time, 0.14, 0.016, 5000, bus, 1800);
    } else if (kind === 'clown') {
      if ([0, 3, 6, 8, 11, 14].includes(i)) this.tone(110, time, 0.1, 'sine', 0.2, bus, 60);
      if (i === 4 || i === 12) this.tone(880, time, 0.06, 'square', 0.045, bus, 560);
    } else if (kind === 'circus') {
      if (i % 2 === 0) this.tone(100, time, 0.1, 'sine', 0.2, bus, 50);
      else this.noise(time, 0.06, 0.035, 2200, bus);
      if (i === 4 || i === 12) this.tone(660, time, 0.05, 'square', 0.04, bus, 440);
    }
    if (style.hat && i % 2 === 1) {
      this.noise(time, 0.032, 0.014, 6500, bus);
    }
    if (this.intensity > 0.58 && i % 2 === 0) {
      this.noise(time + 0.001, 0.022, 0.008 * this.intensity, 8000, bus);
    }
  }

  #fill(kind, time, style) {
    const bus = this.musicBus;
    if (kind === 'roll') {
      for (let k = 0; k < 4; k++) this.noise(time + k * 0.045, 0.03, 0.05, 2000, bus);
    } else if (kind === 'tom') {
      [180, 150, 120, 90].forEach((f, k) => this.tone(f, time + k * 0.06, 0.1, 'triangle', 0.08, bus, f * 0.6));
    } else if (kind === 'boing') {
      this.tone(320, time, 0.28, 'square', 0.07, bus, 90);
    } else if (kind === 'shimmer') {
      [0, 7, 12].forEach((s, k) => this.bell(midi(style.root + 24 + s), time + k * 0.05, 0.3, 0.035, bus));
    }
  }

  scheduleStep(step, time, style) {
    const bar = Math.floor(step / 16);
    const i = step % 16;
    const lead = bar % 2 === 0 ? style.leadA : style.leadB;
    const chord = style.chords[Math.floor(step / 8) % style.chords.length];
    const scaleNote = (idx, octave) => {
      const s = style.scale[((idx % style.scale.length) + style.scale.length) % style.scale.length];
      return style.root + octave + s + chord;
    };

    const idx = lead[i];
    if (idx !== null && idx !== undefined) {
      const note = scaleNote(idx, 12);
      if (style.pad) {
        this.bell(midi(note), time, 0.42, 0.085);
      } else {
        const bend = style.fill === 'boing' && (i === 3 || i === 11) ? midi(note + 2) : null;
        this.tone(midi(note), time, 0.15, style.wave, 0.095, this.musicBus, bend);
      }
    }

    const bassIdx = style.bass[i];
    if (bassIdx !== null && bassIdx !== undefined) {
      const note = scaleNote(bassIdx, -12);
      this.tone(midi(note), time, 0.23, style.bassWave, 0.16, this.musicBus);
    }

    if (style.pad && i === 0) {
      const root = scaleNote(0, 0);
      this.bell(midi(root), time, 0.9, 0.03);
    }

    this.#drum(style.drum, i, time, style);
    if (i === 14 && bar === 1) this.#fill(style.fill, time, style);

    if (this.intensity > 0.24 && i % 4 === 2) {
      const note = scaleNote((idx ?? 0) + 2, 24);
      this.bell(midi(note), time, 0.12, 0.03 * this.intensity);
    }
    if (this.intensity > 0.78 && i % 2 === 1) {
      const note = scaleNote((idx ?? 0) + 4, 24);
      this.tone(midi(note), time, 0.06, 'square', 0.018 * this.intensity, this.musicBus);
    }
    if (this.variation === 2 && i === 15 && bar === 0) {
      this.bell(midi(scaleNote(0, 24)), time, 0.16, 0.035);
    }
  }

  setStyle(style) {
    if (!STYLES[style]) return;
    if (this.style === style) return;
    this.style = style;
    this.step = 0;
    this.variation = Math.floor(Math.random() * 4);
    if (this.ctx) this.beatAnchor = this.ctx.currentTime;
  }

  reward(level = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.01;
    const notes = level > 1 ? [72, 76, 79, 84, 88, 91] : [72, 76, 79, 84];
    notes.forEach((n, k) => this.bell(midi(n), t + k * 0.055, 0.22, 0.11, this.sfxBus));
    this.boostIntensity(0.07);
  }

  setMusicVolume(v) {
    this.musicVolume = v;
    if (this.musicBus) this.musicBus.gain.value = this.muted ? 0 : v;
  }

  setSfxVolume(v) {
    this.sfxVolume = v;
    if (this.sfxBus) this.sfxBus.gain.value = this.muted ? 0 : v;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.musicBus) this.musicBus.gain.value = muted ? 0 : this.musicVolume;
    if (this.sfxBus) this.sfxBus.gain.value = muted ? 0 : this.sfxVolume;
  }

  sfx(kind) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.01;
    if (kind === 'pop') {
      this.tone(760, t, 0.13, 'sine', 0.35, this.sfxBus, 220);
    } else if (kind === 'clap') {
      this.noise(t, 0.09, 0.24, 900);
      this.noise(t + 0.045, 0.08, 0.18, 1300);
    } else if (kind === 'star') {
      [72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), t + i * 0.07, 0.2, 'square', 0.16));
    } else if (kind === 'hello') {
      [67, 72].forEach((n, i) => this.tone(midi(n), t + i * 0.1, 0.18, 'triangle', 0.2));
    } else if (kind === 'key') {
      this.bell(midi(72 + Math.floor(Math.random() * 12)), t, 0.18, 0.22, this.sfxBus);
    } else if (kind === 'wheel') {
      this.noise(t, 0.22, 0.11, 700, this.sfxBus, 5200);
      this.tone(420, t, 0.2, 'sine', 0.07, this.sfxBus, 880);
    } else if (kind === 'pinch') {
      this.tone(300, t, 0.24, 'triangle', 0.13, this.sfxBus, 1100);
    } else if (kind === 'eat') {
      this.tone(320, t, 0.09, 'square', 0.16, this.sfxBus, 520);
      this.tone(460, t + 0.09, 0.11, 'square', 0.14, this.sfxBus, 700);
      this.bell(midi(79), t + 0.15, 0.18, 0.11, this.sfxBus);
    } else if (kind === 'slice') {
      this.noise(t, 0.14, 0.2, 900, this.sfxBus, 6400);
      this.tone(880, t + 0.02, 0.14, 'triangle', 0.12, this.sfxBus, 320);
    } else if (kind === 'level') {
      [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => this.bell(midi(n), t + i * 0.06, 0.25, 0.12, this.sfxBus));
    } else if (kind === 'd-kick') {
      this.tone(120, t, 0.24, 'sine', 0.42, this.sfxBus, 38);
      this.noise(t, 0.05, 0.12, 300, this.sfxBus);
    } else if (kind === 'd-snare') {
      this.noise(t, 0.12, 0.3, 1400, this.sfxBus);
      this.tone(190, t, 0.09, 'triangle', 0.14, this.sfxBus, 120);
    } else if (kind === 'd-hihat') {
      this.noise(t, 0.05, 0.22, 6800, this.sfxBus);
    } else if (kind === 'd-tom') {
      this.tone(165, t, 0.18, 'sine', 0.3, this.sfxBus, 80);
      this.tone(330, t, 0.1, 'triangle', 0.08, this.sfxBus, 160);
    } else if (kind === 'd-crash') {
      this.noise(t, 0.5, 0.26, 4200, this.sfxBus, 9000);
      this.noise(t + 0.03, 0.42, 0.14, 6000, this.sfxBus);
    } else if (kind === 'd-clap') {
      this.noise(t, 0.09, 0.26, 1100, this.sfxBus);
      this.noise(t + 0.04, 0.07, 0.18, 1600, this.sfxBus);
    }
  }

  speak(text) {
    if (!this.speechOn || this.muted) return;
    const now = performance.now();
    if (now - this.lastSpeak < 1100) return;
    this.lastSpeak = now;
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = 1.12;
      u.pitch = 1.45;
      u.volume = 0.95;
      const voices = speechSynthesis.getVoices();
      const zh = voices.find((v) => /^zh(-|_)?CN/i.test(v.lang)) || voices.find((v) => /^zh/i.test(v.lang));
      if (zh) u.voice = zh;
      speechSynthesis.speak(u);
    } catch { /* 语音不可用时只用屏幕文字 */ }
  }
}
