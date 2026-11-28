import { FRUIT_NAMES, FRUIT_COLORS } from './sprites.js';

const PRAISE_MIRROR = ['你好呀！', '跟我一样！', '真棒！', '再来做一次！'];
const PRAISE_FEED = ['真好吃！', '吃到一个！', '好厉害！', '再来一个！'];
const PRAISE_SLICE = ['切得好！', '漂亮！', '哇！水果雨！', '继续挥！'];
const PRAISE_DRUMS = ['咚咚锵！', '太有节奏了！', '小小鼓手！', '敲得真带劲！'];

const DRUM_PADS = [
  { id: 'hihat', x: 0.13, y: 0.78, r: 0.062, color: '#79b8ff', label: '踩镲', action: '举左手', sfx: 'd-hihat' },
  { id: 'snare', x: 0.31, y: 0.8, r: 0.07, color: '#ff9f6e', label: '军鼓', action: '举右手', sfx: 'd-snare' },
  { id: 'kick', x: 0.5, y: 0.82, r: 0.088, color: '#e8555f', label: '大鼓', action: '举双手', sfx: 'd-kick' },
  { id: 'tom', x: 0.69, y: 0.8, r: 0.07, color: '#a98bff', label: '通通鼓', action: '跳一跳', sfx: 'd-tom' },
  { id: 'crash', x: 0.87, y: 0.74, r: 0.066, color: '#ffd76a', label: '吊镲', action: '张大嘴', sfx: 'd-crash' },
];

const CHALLENGES = [
  { kind: 'left', demoState: 'wave', label: '举起左手' },
  { kind: 'right', demoState: 'wave', label: '举起右手' },
  { kind: 'both', demoState: 'cheer', label: '举起双手' },
  { kind: 'jump', demoState: 'jump', label: '跳起来' },
  { kind: 'mouth', demoState: 'eat', label: '张大嘴巴' },
];

const COLORS = ['#ff7ea8', '#ffd76a', '#6fe0c0', '#79b8ff', '#a98bff', '#ff9f6e'];
const FRUIT_KINDS = Object.keys(FRUIT_NAMES);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class GameController {
  constructor(audio, onPraise, onPrompt = () => {}) {
    this.audio = audio;
    this.onPraise = onPraise;
    this.onPrompt = onPrompt;
    this.mode = 'mirror';
    this.viewport = { W: 900, H: 560, unit: 8, pixel: 8 };

    this.score = 0;
    this.level = 1;
    this.count = 0;
    this.target = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.particles = [];
    this.bursts = [];
    this.easterNotes = [];
    this.easterStars = [];
    this.lastPraiseAt = 0;
    this.lastEasterAt = 0;
    this.lastStarAt = 0;
    this.easterUntil = 0;

    this.dinoX = 0.5;
    this.dinoState = 'idle';
    this.look = 0;
    this.dinoStateUntil = 0;

    this.faceBaseline = null;
    this.lastFaceCenter = null;
    this.mirrorMotion = 0;
    this.lastMirrorPraise = 0;
    this.challenge = null;
    this.lastChallengeAt = 0;
    this.raised = { left: false, right: false, both: false };

    this.fruits = [];
    this.halves = [];
    this.blade = [];
    this.lastSpawnAt = 0;
    this.lastHitAt = 0;
    this.lastRainAt = 0;
    this.rainUntil = 0;

    this.pads = DRUM_PADS;
    this.padStates = {};
    this.padLastHit = {};
    this.drumHits = [];
    this.groove = 0;
  }

  setMode(mode) {
    this.mode = mode;
    this.score = 0;
    this.level = 1;
    this.count = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.particles = [];
    this.bursts = [];
    this.easterNotes = [];
    this.easterStars = [];
    this.fruits = [];
    this.halves = [];
    this.blade = [];
    this.challenge = null;
    this.lastChallengeAt = 0;
    this.lastSpawnAt = 0;
    this.lastHitAt = 0;
    this.rainUntil = 0;
    this.faceBaseline = null;
    this.padStates = {};
    this.padLastHit = {};
    this.drumHits = [];
    this.groove = 0;
    this.dinoX = mode === 'slice' ? 0.08 : 0.5;
    this.dinoState = mode === 'slice' || mode === 'drums' ? 'cheer' : 'idle';
    this.dinoStateUntil = 0;
    this.target = mode === 'feed' ? 10 : 0;
    this.audio.setIntensity(0.14);

    const hints = {
      mirror: '看小恐龙示范，然后跟我做！',
      feed: '左右动一动，让小恐龙接到水果！',
      slice: '挥挥手，把飞来的水果切开！',
      drums: '举手、跳一跳、张大嘴，打出你的鼓点！',
    };
    this.onPrompt(hints[mode] || '');
  }

  palm(hand) {
    if (!hand) return null;
    const ids = [0, 5, 9, 13, 17];
    let x = 0, y = 0, n = 0;
    for (const i of ids) {
      if (!hand[i]) continue;
      x += hand[i].x; y += hand[i].y; n++;
    }
    return n ? { x: 1 - x / n, y: y / n } : null;
  }

  faceCenter(face) {
    if (!face) return null;
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of face) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    return { x: 1 - (minX + maxX) / 2, y: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
  }

  mouthPosition() {
    const { W, H, unit, pixel } = this.viewport;
    const dw = 48 * unit;
    const x = Math.round((W - dw) / 2 + (this.dinoX - 0.5) * (W - dw) * 0.82);
    const y = Math.round(H - 45 * unit - pixel * 3);
    return { x: clamp((x + 39.5 * unit) / W, 0, 1), y: clamp((y + 19 * unit) / H, 0, 1) };
  }

  burst(x, y, color = '#ffd76a', count = 8) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      this.bursts.push({
        x, y, color: i % 2 ? color : '#fff3dc',
        life: 1, decay: 0.0014 + Math.random() * 0.001,
      });
    }
  }

  particlesAt(x, y, color, count = 8, kind = 'dot') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 0.00008 + Math.random() * 0.00022;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 0.00008,
        life: 1,
        decay: 0.001 + Math.random() * 0.0008,
        color, kind,
      });
    }
    if (this.particles.length > 140) this.particles.splice(0, this.particles.length - 140);
  }

  praise(text, sfx = 'star') {
    const now = performance.now();
    if (now - this.lastPraiseAt < 520) return;
    this.lastPraiseAt = now;
    this.audio.sfx(sfx);
    this.audio.speak(text);
    this.onPraise(text);
  }

  say(text, sfx = 'hello') {
    this.audio.sfx(sfx);
    this.audio.speak(text);
    this.onPraise(text);
  }

  levelUp() {
    this.level += 1;
    this.count = 0;
    this.target = 10 + (this.level - 1) * 2;
    this.audio.sfx('level');
    this.audio.speak(`第 ${this.level} 关，开始！`);
    this.onPraise(`第 ${this.level} 关！`);
    this.onPrompt(`第 ${this.level} 关，加油！`);
    this.burst(0.5, 0.35, '#ffd76a', 14);
  }

  setState(state, until = 0) {
    this.dinoState = state;
    this.dinoStateUntil = until;
  }

  update(data, now, dt) {
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.0000007 * dt;
      p.life -= p.decay * dt;
      return p.life > 0;
    });
    this.bursts = this.bursts.filter((b) => {
      b.life -= b.decay * dt;
      return b.life > 0;
    });
    this.easterNotes = this.easterNotes.filter((n) => {
      n.life -= 0.0011 * dt;
      return n.life > 0;
    });
    this.easterStars = this.easterStars.filter((s) => {
      s.life -= 0.0009 * dt;
      return s.life > 0;
    });
    if (this.dinoStateUntil && now > this.dinoStateUntil) {
      this.dinoStateUntil = 0;
      this.dinoState = 'idle';
    }

    if (this.mode === 'mirror') this.#mirror(data, now, dt);
    else if (this.mode === 'feed') this.#feed(data, now, dt);
    else if (this.mode === 'slice') this.#slice(data, now, dt);
    else if (this.mode === 'drums') this.#drums(data, now, dt);
    return this.score;
  }

  #mouthOpen(data) {
    return ((data?.blend?.jawOpen ?? 0) > 0.34)
      || !!(data?.face?.[13] && data?.face?.[14]
        && Math.hypot(data.face[13].x - data.face[14].x, data.face[13].y - data.face[14].y) > 0.022);
  }

  #mirror(data, now, dt) {
    const c = this.faceCenter(data?.face);
    const hands = data?.hands || [];
    const mouthOpen = ((data?.blend?.jawOpen ?? 0) > 0.34)
      || !!(data?.face?.[13] && data?.face?.[14]
        && Math.hypot(data.face[13].x - data.face[14].x, data.face[13].y - data.face[14].y) > 0.022);

    if (c) {
      this.look = clamp((c.x - 0.5) * 2.2, -1, 1);
      this.dinoX = clamp(0.5 + (c.x - 0.5) * 0.25, 0.3, 0.7);
      this.faceBaseline = this.faceBaseline === null ? c.y : this.faceBaseline * 0.94 + c.y * 0.06;
      if (this.lastFaceCenter) {
        const move = Math.hypot(c.x - this.lastFaceCenter.x, c.y - this.lastFaceCenter.y);
        this.mirrorMotion = this.mirrorMotion * 0.9 + move * 0.1;
      }
      this.lastFaceCenter = c;
    }

    const left = hands.some((h) => {
      const p = this.palm(h);
      return p && p.y < (c?.y ?? 0.55) - 0.03 && p.x < (c?.x ?? 0.5);
    });
    const right = hands.some((h) => {
      const p = this.palm(h);
      return p && p.y < (c?.y ?? 0.55) - 0.03 && p.x >= (c?.x ?? 0.5);
    });
    const both = hands.length >= 2 && left && right;
    const jumped = !!c && c.y < this.faceBaseline - 0.035;
    this.raised = { left: left || both, right: right || both, both };

    if (!this.challenge && c && now - this.lastChallengeAt > 4200) {
      const pick = CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
      this.challenge = {
        ...pick, state: 'demo', demoUntil: now + 2100, deadline: now + 9500, startedAt: now,
      };
      this.onPrompt(`看我做：${pick.label}！`);
      this.audio.speak(`看我做，${pick.label}`);
      this.audio.sfx('hello');
    }

    let success = false;
    if (this.challenge) {
      const ch = this.challenge;
      if (ch.state === 'demo' && now > ch.demoUntil) {
        ch.state = 'do';
        this.onPrompt(`轮到你啦：${ch.label}！`);
        this.audio.sfx('star');
      }
      if (ch.state === 'do') {
        success = ch.kind === 'left' ? this.raised.left
          : ch.kind === 'right' ? this.raised.right
            : ch.kind === 'both' ? this.raised.both
              : ch.kind === 'jump' ? jumped : mouthOpen;
        if (success) {
          this.score += 1;
          this.count += 1;
          this.praise(PRAISE_MIRROR[this.score % PRAISE_MIRROR.length]);
          this.audio.reward(this.level > 2 ? 2 : 1);
          this.burst(c?.x ?? 0.5, (c?.y ?? 0.5) + 0.1, '#ffd76a', 10);
          this.particlesAt(c?.x ?? 0.5, (c?.y ?? 0.5) + 0.1, '#ff7ea8', 6, 'heart');
          this.challenge = null;
          this.lastChallengeAt = now + 1400;
          this.onPrompt('做得好！再来一个！');
          if (this.count >= 3) this.levelUp();
        } else if (now > ch.deadline) {
          ch.deadline = now + 5000;
          this.onPrompt(`再试一次：${ch.label}～`);
        }
      }
    }

    if (!this.dinoStateUntil) {
      if (this.challenge?.state === 'demo') this.dinoState = this.challenge.demoState;
      else if (mouthOpen) this.dinoState = 'eat';
      else if (this.raised.both) this.dinoState = 'cheer';
      else if (this.raised.left || this.raised.right) this.dinoState = 'wave';
      else if (jumped) this.dinoState = 'jump';
      else this.dinoState = 'idle';
    }

    if (this.mirrorMotion > 0.01 && now - this.lastMirrorPraise > 13000 && !this.challenge) {
      this.lastMirrorPraise = now;
      this.praise('我看到你啦！', 'hello');
    }
  }

  #feed(data, now, dt) {
    const c = this.faceCenter(data?.face);
    const points = [];
    for (const h of data?.hands || []) {
      const p = this.palm(h);
      if (p) points.push(p);
    }
    const targetX = c?.x ?? points[0]?.x ?? this.dinoX;
    this.dinoX += (clamp(targetX, 0.12, 0.88) - this.dinoX) * 0.18;
    this.look = clamp((targetX - this.dinoX) * 2, -1, 1);

    const speedUp = Math.min(0.00008, (this.level - 1) * 0.000012);
    const interval = Math.max(620, 1450 - (this.level - 1) * 110);
    if (now - this.lastSpawnAt > interval && this.fruits.length < 7) {
      this.lastSpawnAt = now;
      this.fruits.push({
        type: FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)],
        x: 0.12 + Math.random() * 0.76,
        y: -0.06,
        vy: 0.00016 + speedUp + Math.random() * 0.00006,
        size: 0.11 + Math.random() * 0.035,
        seed: Math.random() * 10,
      });
    }

    const mouth = this.mouthPosition();
    const caught = [];
    for (const f of this.fruits) {
      f.y += f.vy * dt;
      f.x += Math.sin(now / 520 + f.seed) * 0.00008 * dt;
      const nearX = Math.abs(f.x - mouth.x) < 0.075 + f.size * 0.45;
      const nearY = Math.abs(f.y - mouth.y) < 0.06 + f.size * 0.3;
      if (nearX && nearY) {
        caught.push(f);
        this.score += 1;
        this.count += 1;
        this.audio.sfx('eat');
        this.audio.speak(`吃到${FRUIT_NAMES[f.type]}啦！`);
        this.onPraise(`${FRUIT_NAMES[f.type]}！`);
        this.audio.boostIntensity(0.08);
        this.particlesAt(f.x, f.y, FRUIT_COLORS[f.type], 10);
        this.burst(f.x, f.y, FRUIT_COLORS[f.type], 6);
        this.setState('eat', now + 460);
      } else if (f.y > 1.1) {
        this.particlesAt(f.x, 0.98, '#a98bff', 5, 'star');
      }
    }
    if (caught.length) {
      this.fruits = this.fruits.filter((f) => !caught.includes(f));
      if (this.count >= this.target) this.levelUp();
    } else {
      this.fruits = this.fruits.filter((f) => f.y <= 1.1);
    }

    if (!this.dinoStateUntil) {
      const nearest = this.fruits.reduce((best, f) => (!best || Math.abs(f.x - this.dinoX) < Math.abs(best.x - this.dinoX) ? f : best), null);
      this.look = nearest ? clamp((nearest.x - this.dinoX) * 3, -1, 1) : 0;
      this.dinoState = 'idle';
    }
  }

  #slice(data, now, dt) {
    const hands = data?.hands || [];
    for (const h of hands.slice(0, 2)) {
      const tip = h[8] ? { x: 1 - h[8].x, y: h[8].y } : null;
      if (!tip) continue;
      const last = this.blade[this.blade.length - 1];
      if (!last || Math.hypot(tip.x - last.x, tip.y - last.y) > 0.006) {
        this.blade.push({ x: tip.x, y: tip.y, t: now });
        if (this.blade.length > 14) this.blade.shift();
      }
    }
    this.blade = this.blade.filter((p) => now - p.t < 850);

    const interval = Math.max(470, 960 - (this.level - 1) * 70);
    const raining = now < this.rainUntil;
    if ((now - this.lastSpawnAt > interval || raining && now - this.lastSpawnAt > 280) && this.fruits.length < (raining ? 10 : 6)) {
      this.lastSpawnAt = now;
      const fromLeft = Math.random() > 0.5;
      this.fruits.push({
        type: FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)],
        x: fromLeft ? -0.05 : 1.05,
        y: 0.24 + Math.random() * 0.42,
        vx: (fromLeft ? 1 : -1) * (0.00024 + Math.random() * 0.00012 + (this.level - 1) * 0.000015),
        vy: -0.00005 + Math.random() * 0.0001,
        size: 0.12 + Math.random() * 0.035,
        spin: (Math.random() - 0.5) * 0.06,
        seed: Math.random() * 10,
      });
    }

    const cut = [];
    for (const f of this.fruits) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 0.00000006 * dt;
      f.spin = clamp(f.spin + (f.spin >= 0 ? 1 : -1) * 0.00012 * dt, -0.8, 0.8);
      if (this.#bladeHits(f)) cut.push(f);
    }

    if (cut.length) {
      for (const f of cut) {
        this.score += 1;
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.lastHitAt = now;
        const r = f.size / 2;
        this.halves.push(
          { type: f.type, x: f.x - r * 0.4, y: f.y, size: f.size, side: 'left', angle: 0, spin: -0.006, vx: f.vx * 0.4 - 0.00012, vy: -0.00014, life: 1 },
          { type: f.type, x: f.x + r * 0.4, y: f.y, size: f.size, side: 'right', angle: 0, spin: 0.006, vx: f.vx * 0.4 + 0.00012, vy: -0.00012, life: 1 },
        );
        this.particlesAt(f.x, f.y, FRUIT_COLORS[f.type], 12);
        this.burst(f.x, f.y, FRUIT_COLORS[f.type], 8);
        this.audio.sfx('slice');
        this.audio.boostIntensity(0.06);
        if (this.combo % 3 === 0) this.praise(PRAISE_SLICE[(this.combo / 3) % PRAISE_SLICE.length], 'star');
        if (this.combo >= 5 && now - this.lastRainAt > 12000) {
          this.lastRainAt = now;
          this.rainUntil = now + 4000;
          this.level += 1;
          this.audio.sfx('level');
          this.audio.speak('水果雨来啦！');
          this.onPraise('水果雨！');
          this.onPrompt('哇！好多水果！');
          this.burst(0.5, 0.35, '#ffd76a', 16);
        }
      }
      this.fruits = this.fruits.filter((f) => !cut.includes(f));
    } else {
      this.fruits = this.fruits.filter((f) => f.x > -0.14 && f.x < 1.14 && f.y < 1.08);
      if (this.combo && now - this.lastHitAt > 2600) {
        this.combo = 0;
        this.onPrompt('挥挥手，切水果！');
      }
    }

    this.halves = this.halves.filter((h) => {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.vy += 0.0000006 * dt;
      h.angle += h.spin * dt;
      h.life -= 0.00055 * dt;
      return h.life > 0;
    });
    this.setState(this.combo >= 3 ? 'cheer' : 'wave', 0);
  }

  #drums(data, now, dt) {
    const c = this.faceCenter(data?.face);
    const palms = (data?.hands || []).map((h) => this.palm(h)).filter(Boolean);
    const mouthOpen = this.#mouthOpen(data);
    if (c) {
      this.faceBaseline = this.faceBaseline === null ? c.y : this.faceBaseline * 0.94 + c.y * 0.06;
      this.look = clamp((c.x - 0.5) * 2.2, -1, 1);
    }
    const faceY = c?.y ?? 0.55;
    const leftUp = palms.some((p) => p.y < faceY - 0.02 && (!c || p.x < c.x));
    const rightUp = palms.some((p) => p.y < faceY - 0.02 && (!c || p.x >= c.x));
    const bothUp = leftUp && rightUp && palms.length >= 2;
    const jumped = !!c && this.faceBaseline !== null && c.y < this.faceBaseline - 0.04;

    const active = {
      kick: bothUp,
      hihat: leftUp && !bothUp,
      snare: rightUp && !bothUp,
      crash: mouthOpen,
      tom: jumped,
    };
    for (const pad of this.pads) {
      const isOn = !!active[pad.id];
      const lastHit = this.padLastHit[pad.id] || 0;
      if (isOn && (!this.padStates[pad.id] || now - lastHit > 420)) {
        this.padLastHit[pad.id] = now;
        this.#hitPad(pad, now);
      }
      this.padStates[pad.id] = isOn;
    }
    this.drumHits = this.drumHits.filter((h) => now - h.t < 480);
    this.groove = Math.max(0, this.groove - 0.00006 * dt);
    if (!this.dinoStateUntil) this.dinoState = this.groove >= 3 ? 'cheer' : 'idle';
  }

  #hitPad(pad, now) {
    this.score += 1;
    this.groove = Math.min(12, this.groove + 1);
    this.drumHits.push({ pad: pad.id, t: now });
    this.audio.sfx(pad.sfx);
    this.audio.boostIntensity(0.05);
    this.particlesAt(pad.x, pad.y - 0.06, pad.color, 8);
    this.burst(pad.x, pad.y, pad.color, 4);
    this.setState('cheer', now + 320);
    if (this.score % 8 === 0) {
      this.praise(PRAISE_DRUMS[(this.score / 8) % PRAISE_DRUMS.length], 'star');
      this.audio.reward(1);
    } else if (this.score === 1) {
      this.onPrompt('太棒了！换别的动作试试！');
    }
  }

  #bladeHits(f) {
    for (let i = 1; i < this.blade.length; i++) {
      const a = this.blade[i - 1], b = this.blade[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const t = clamp(((f.x - a.x) * dx + (f.y - a.y) * dy) / len2, 0, 1);
      const px = a.x + dx * t, py = a.y + dy * t;
      if (Math.hypot(f.x - px, f.y - py) < f.size * 0.55 + 0.035) return true;
    }
    return false;
  }

  pressKey(key, now = performance.now()) {
    if (!this.mode) return;
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.audio.sfx('key');
    this.easterNotes.push({
      x: 0.18 + Math.random() * 0.64,
      y: 0.7,
      life: 1,
      color,
    });
    this.setState(now < this.dinoStateUntil ? this.dinoState : 'wave', now + 620);
    if (now - this.lastEasterAt > 5200) {
      this.lastEasterAt = now;
      this.say('键盘也会唱歌！', 'key');
    }
    return false;
  }

  inputPointer(x, y, now = performance.now()) {
    const target = { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
    if (now - this.lastStarAt < 260) return;
    this.lastStarAt = now;
    this.easterStars.push({
      x: clamp(target.x + (Math.random() - 0.5) * 0.06, 0, 1),
      y: clamp(target.y + (Math.random() - 0.5) * 0.06, 0, 1),
      life: 1,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });
    if (this.easterStars.length > 20) this.easterStars.shift();
  }

  inputWheel(delta, now = performance.now()) {
    if (Math.abs(delta) < 2) return;
    for (let i = 0; i < 5; i++) {
      this.easterStars.push({
        x: 0.2 + Math.random() * 0.6,
        y: 0.2 + Math.random() * 0.5,
        life: 1,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
    }
    this.audio.sfx('wheel');
    if (now - this.lastEasterAt > 5200) {
      this.lastEasterAt = now;
      this.say('触控板会撒星星！', 'wheel');
    }
  }
}
