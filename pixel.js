import {
  drawDino, drawFruit, drawFruitHalf, drawStarShape, drawSparkle,
  drawHeart, drawNote, FRUIT_COLORS,
} from './sprites.js';

const HAND_LINES = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17],
];
const POSE_LINES = [
  [11,12],[11,13],[13,15],[12,14],[14,16],
  [11,23],[12,24],[23,24],[23,25],[24,26],
];
const FACE_OVAL = [
  10,338,297,332,284,251,389,356,454,323,361,288,
  397,365,379,378,400,377,152,148,176,149,150,136,
  172,58,132,93,234,127,162,21,54,103,67,109,
];

export class PixelRenderer {
  constructor(canvas, video) {
    this.canvas = canvas;
    this.video = video;
    this.ctx = canvas.getContext('2d');
    this.W = 1;
    this.H = 1;
    this.pixel = 8;
    this.unit = 8;
    this.stars = [];
    this.view = { u0: 0, v0: 0, u1: 1, v1: 1 };
    this.smoothCache = new Map();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (w === this.W && h === this.H && this.canvas.width === Math.round(w * dpr)) return;
    this.W = w;
    this.H = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.pixel = Math.max(4, Math.min(7, Math.round(Math.min(w, h) / 150)));
    this.unit = Math.max(8, Math.min(13, Math.round(Math.min(w / 105, h / 68))));
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 137.5) % 97) / 97 * w,
      y: ((i * 71.3) % 89) / 89 * h * 0.68,
      s: 2 + (i % 3) * 2,
      phase: i * 0.7,
    }));
  }

  updateView(distance) {
    let target = { u0: 0, v0: 0, u1: 1, v1: 1 };
    if (distance?.childMode && distance.faceCenter) {
      const cy = distance.faceCenter.y;
      const cx = 1 - distance.faceCenter.x;
      const low = Math.max(0, Math.min(1, (cy - 0.46) / 0.24));
      if (low > 0.01) {
        const ch = 1 - 0.2 * low;
        const cw = 1 - 0.16 * low;
        const v0 = Math.max(0, Math.min(1 - ch, cy - 0.42 * ch));
        const u0 = Math.max(0, Math.min(1 - cw, cx - 0.5 * cw));
        target = { u0, v0, u1: u0 + cw, v1: v0 + ch };
      }
    }
    for (const k of Object.keys(this.view)) this.view[k] += (target[k] - this.view[k]) * 0.06;
  }

  sx(p) {
    const u = 1 - p.x;
    return ((u - this.view.u0) / (this.view.u1 - this.view.u0)) * this.W;
  }

  sy(p) {
    return ((p.y - this.view.v0) / (this.view.v1 - this.view.v0)) * this.H;
  }

  block(x, y, color, size = this.pixel, alpha = 1) {
    if (alpha <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x / size) * size, Math.round(y / size) * size, Math.round(size), Math.round(size));
    ctx.restore();
  }

  line(a, b, color, size = this.pixel, alpha = 1) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (size * 0.65)));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.block(a[0] + dx * t, a[1] + dy * t, color, size, alpha);
    }
  }

  smooth(key, points, alpha = 0.5) {
    if (!points) return null;
    const prev = this.smoothCache.get(key);
    if (!prev || prev.length !== points.length) {
      this.smoothCache.set(key, points.map((p) => ({ x: p.x, y: p.y })));
      return points;
    }
    const out = points.map((p, i) => ({
      x: prev[i].x + (p.x - prev[i].x) * alpha,
      y: prev[i].y + (p.y - prev[i].y) * alpha,
    }));
    this.smoothCache.set(key, out);
    return out;
  }

  background(now) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, '#121735');
    g.addColorStop(0.55, '#202447');
    g.addColorStop(1, '#2d2b52');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);

    for (const s of this.stars) {
      const tw = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now / 620 + s.phase));
      this.block(s.x, s.y, '#fff3dc', s.s, tw);
    }

    // 月亮
    const mx = this.W * 0.83, my = this.H * 0.14, mr = this.pixel * 5;
    this.ring(mx, my, mr, '#ffe9a8', 0.5, 0.4);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#fff3dc';
    ctx.beginPath();
    ctx.arc(mx, my, mr * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 远山与草地
    const hillY = this.H * 0.76;
    ctx.fillStyle = '#263c5a';
    ctx.beginPath();
    ctx.moveTo(0, this.H);
    ctx.lineTo(0, hillY + this.H * 0.05);
    ctx.lineTo(this.W * 0.23, hillY - this.H * 0.08);
    ctx.lineTo(this.W * 0.48, hillY + this.H * 0.04);
    ctx.lineTo(this.W * 0.73, hillY - this.H * 0.1);
    ctx.lineTo(this.W, hillY + this.H * 0.02);
    ctx.lineTo(this.W, this.H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2f5c4c';
    ctx.fillRect(0, this.H * 0.86, this.W, this.H * 0.14);
    ctx.fillStyle = '#40765a';
    for (let x = 0; x < this.W; x += this.pixel * 4) {
      const y = this.H * 0.86 + ((x / (this.pixel * 4)) % 3) * this.pixel;
      ctx.fillRect(x, y, this.pixel * 2, this.pixel * 0.5);
    }

    // 几朵像素花
    for (let i = 0; i < 7; i++) {
      const fx = ((i * 173) % 100) / 100 * this.W;
      const fy = this.H * (0.9 + (i % 3) * 0.025);
      this.block(fx, fy, '#6fe0c0', this.pixel * 0.6, 0.7);
      this.block(fx - this.pixel, fy - this.pixel, i % 2 ? '#ff7ea8' : '#ffd76a', this.pixel * 0.5, 0.8);
      this.block(fx + this.pixel, fy - this.pixel * 0.5, '#fff3dc', this.pixel * 0.4, 0.6);
    }

    ctx.fillStyle = 'rgba(121,184,255,.05)';
    const sweep = ((now / 28) % (this.W + 320)) - 160;
    ctx.fillRect(sweep - 70, 0, 140, this.H);
  }

  ring(cx, cy, r, color, alpha = 1, step = 0.28) {
    for (let a = 0; a < Math.PI * 2; a += step) {
      this.block(cx + Math.cos(a) * r, cy + Math.sin(a) * r, color, this.pixel * 0.72, alpha);
    }
  }

  drawSilhouette(data, now) {
    const ctx = this.ctx;
    const alpha = 0.24;
    if (data.pose) {
      const pts = this.smooth('pose', data.pose, 0.42);
      for (const [a, b] of POSE_LINES) {
        if (!pts[a] || !pts[b]) continue;
        this.line([this.sx(pts[a]), this.sy(pts[a])], [this.sx(pts[b]), this.sy(pts[b])], '#6fe0c0', this.pixel * 0.8, alpha);
      }
    }
    if (data.face) {
      const pts = this.smooth('face', data.face, 0.5);
      for (const i of FACE_OVAL) {
        if (!pts[i]) continue;
        this.block(this.sx(pts[i]), this.sy(pts[i]), '#a98bff', this.pixel * 0.85, alpha);
      }
    }
    for (const [hi, hand] of (data.hands || []).slice(0, 2).entries()) {
      const pts = this.smooth(`hand${hi}`, hand, 0.55);
      for (const [a, b] of HAND_LINES) {
        if (!pts[a] || !pts[b]) continue;
        this.line([this.sx(pts[a]), this.sy(pts[a])], [this.sx(pts[b]), this.sy(pts[b])], '#79b8ff', this.pixel * 0.8, alpha + 0.1);
      }
      if (pts[8]) this.block(this.sx(pts[8]), this.sy(pts[8]), '#ffd76a', this.pixel * 1.3, 0.45);
    }
  }

  dinoUnit(mode) {
    const scale = { mirror: 1.28, feed: 1.12, slice: 0.8, drums: 0.62, far: 1.0 }[mode] ?? 1;
    return Math.max(6, Math.min(this.unit * scale, (this.H * 0.74) / 45));
  }

  dinoPlacement(game, mode = 'mirror') {
    const u = this.dinoUnit(mode);
    const dw = 48 * u;
    const dh = 45 * u;
    const centered = (this.W - dw) / 2;
    const x = Math.round(centered + ((game?.dinoX ?? 0.5) - 0.5) * (this.W - dw) * 0.82);
    const y = Math.round(this.H - dh - this.pixel * 3);
    return { x, y, u, dw, dh };
  }

  drawMirror(game, data, now) {
    const { x, y, u } = this.dinoPlacement(game, 'mirror');
    const challenge = game?.challenge;
    let state = game?.dinoState || 'idle';
    if (challenge?.demo && challenge.state === 'demo') state = challenge.demoState || state;
    drawDino(this.ctx, x, y, u, state, { t: now, look: game?.look || 0 });

    if (challenge?.state === 'demo' && challenge.demoState) {
      const label = { left: '举左手', right: '举右手', both: '举双手', jump: '跳起来', mouth: '张大嘴' }[challenge.demoState] || '看我做';
      this.speech(x + u * 3, y - this.pixel * 7, label, '#ffd76a');
    }
    if (challenge?.state === 'do' && challenge.kind) {
      this.bubbleHint(x + 40 * u, y + 8 * u, challenge.kind === 'left' ? '左手' : challenge.kind === 'right' ? '右手' : challenge.kind === 'both' ? '双手' : challenge.kind === 'jump' ? '跳' : '嘴', now);
    }
  }

  drawFeed(game, now) {
    const { x, y, u } = this.dinoPlacement(game, 'feed');
    drawDino(this.ctx, x, y, u, game?.dinoState || 'idle', { t: now, look: game?.look || 0 });

    for (const f of game?.fruits || []) {
      const fx = f.x * this.W, fy = f.y * this.H;
      const size = f.size * this.H;
      drawFruit(this.ctx, f.type, fx, fy, size);
      this.block(fx - size * 0.25, fy - size * 0.35, '#fffdf5', this.pixel * 0.55, 0.5 + 0.3 * Math.sin(now / 200 + f.seed));
    }
  }

  drawSlice(game, now) {
    const { x, y, u } = this.dinoPlacement(game, 'slice');
    drawDino(this.ctx, x, y, u, game?.dinoState || 'cheer', { t: now, look: 0.6 });

    for (const f of game?.fruits || []) {
      if (f.sliced) continue;
      const fx = f.x * this.W, fy = f.y * this.H;
      ctxSaveRotate(this.ctx, fx, fy, f.spin, () => drawFruit(this.ctx, f.type, 0, 0, f.size * this.H));
    }
    for (const h of game?.halves || []) {
      const fx = h.x * this.W, fy = h.y * this.H;
      drawFruitHalf(this.ctx, h.type, fx, fy, h.size * this.H, h.side, h.angle, Math.max(0, h.life));
    }
    const pts = game?.blade || [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const alpha = Math.max(0.05, (i / pts.length) * (1 - (now - b.t) / 900));
      this.line([a.x * this.W, a.y * this.H], [b.x * this.W, b.y * this.H], i % 2 ? '#79b8ff' : '#fff3dc', this.pixel * 0.8, alpha);
    }
    if ((game?.combo || 0) >= 3) {
      const ctx = this.ctx;
      ctx.fillStyle = '#ffd76a';
      ctx.font = `800 ${Math.round(Math.max(18, this.pixel * 3.6))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${game.combo} 连击！`, this.W / 2, this.H * 0.27);
    }
  }

  drawDrums(game, now) {
    const ctx = this.ctx;
    // 小恐龙在上方跳舞加油
    const u = Math.min(this.unit * 0.7, (this.H * 0.36) / 45);
    const dx = Math.round((this.W - 48 * u) / 2);
    const dy = Math.round(this.H * 0.66 - 45 * u);
    drawDino(ctx, dx, dy, u, game?.dinoState || 'cheer', { t: now, look: game?.look || 0 });

    const pads = game?.pads || [];
    const hits = game?.drumHits || [];
    for (const pad of pads) {
      const px = pad.x * this.W, py = pad.y * this.H, pr = pad.r * this.H;
      const lastHit = [...hits].reverse().find((h) => h.pad === pad.id);
      const flash = lastHit ? Math.max(0, 1 - (now - lastHit.t) / 420) : 0;

      // 鼓座阴影与像素描边环
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#0a0b14';
      ctx.beginPath();
      ctx.ellipse(px, py + pr * 0.9, pr * 1.1, pr * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.ring(px, py, pr + this.pixel * 1.6, '#17251f', 0.9, 0.24);
      this.ring(px, py, pr, pad.color, 0.6 + flash * 0.4, 0.24);

      // 鼓面
      ctx.save();
      ctx.fillStyle = flash > 0.05 ? '#fffdf5' : '#23264a';
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash > 0.05 ? pad.color : '#31356b';
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 击打涟漪
      if (flash > 0) {
        this.ring(px, py, pr + (1 - flash) * this.H * 0.07, '#fffdf5', flash * 0.75, 0.26);
        this.ring(px, py, pr + (1 - flash) * this.H * 0.12, pad.color, flash * 0.5, 0.3);
      }

      // 名称与动作提示
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3dc';
      ctx.font = `800 ${Math.round(Math.max(15, this.pixel * 3))}px "PingFang SC", sans-serif`;
      ctx.fillText(pad.label, px, py + pr + this.pixel * 4.5);
      ctx.fillStyle = 'rgba(255,243,220,.62)';
      ctx.font = `600 ${Math.round(Math.max(11, this.pixel * 2.1))}px "PingFang SC", sans-serif`;
      ctx.fillText(pad.action, px, py + pr + this.pixel * 7.6);
      ctx.restore();
    }

    if ((game?.groove || 0) >= 6) {
      ctx.save();
      ctx.fillStyle = '#ffd76a';
      ctx.font = `800 ${Math.round(Math.max(18, this.pixel * 3.6))}px "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('节奏感爆棚！', this.W / 2, this.H * 0.27);
      ctx.restore();
    }
  }

  drawGameVisuals(game, now) {
    for (const p of game?.particles || []) {
      const alpha = Math.max(0, p.life);
      const color = p.color || FRUIT_COLORS[p.type] || '#ffd76a';
      if (p.kind === 'heart') drawHeart(this.ctx, p.x * this.W, p.y * this.H, this.pixel * 3, color, alpha);
      else if (p.kind === 'note') drawNote(this.ctx, p.x * this.W, p.y * this.H, this.pixel * 3, color, alpha);
      else if (p.kind === 'star') drawStarShape(this.ctx, p.x * this.W, p.y * this.H, this.pixel * (1 + p.life * 2), color, alpha);
      else this.block(p.x * this.W, p.y * this.H, color, this.pixel * Math.max(0.6, p.life), alpha);
    }
    for (const s of game?.bursts || []) {
      drawSparkle(this.ctx, s.x * this.W, s.y * this.H, this.pixel * (2 + s.life * 3), s.color || '#ffd76a', now);
    }
  }

  drawEaster(game, now) {
    for (const n of game?.easterNotes || []) {
      const y = n.y * this.H - (1 - n.life) * this.H * 0.16;
      drawNote(this.ctx, n.x * this.W, y, this.pixel * 3, n.color, Math.max(0, n.life));
    }
    for (const s of game?.easterStars || []) {
      drawStarShape(this.ctx, s.x * this.W, s.y * this.H, this.pixel * (1 + s.life * 2), s.color, Math.max(0, s.life * 0.9), 4);
    }
  }

  speech(x, y, text, color) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `700 ${Math.round(Math.max(14, this.pixel * 2.2))}px "PingFang SC", sans-serif`;
    const w = ctx.measureText(text).width + this.pixel * 4;
    const h = this.pixel * 5;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(x, y - h, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, this.pixel * 0.5);
    ctx.strokeRect(x, y - h, w, h);
    ctx.fillStyle = '#243246';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + this.pixel * 2, y - h / 2);
    ctx.restore();
  }

  bubbleHint(x, y, text, now) {
    const ctx = this.ctx;
    const r = this.pixel * (5 + 0.5 * Math.sin(now / 180));
    this.ring(x, y, r, '#ffd76a', 0.8, 0.3);
    ctx.save();
    ctx.fillStyle = '#fff3dc';
    ctx.font = `800 ${Math.round(Math.max(16, this.pixel * 2.8))}px "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + this.pixel);
    ctx.restore();
  }

  drawFar(game, now) {
    const { x, y, u } = this.dinoPlacement(game, 'far');
    drawDino(this.ctx, x, y, u, 'wave', { t: now, look: 0 });
    this.speech(x + u * 2, y - this.pixel * 8, '靠近一点，我就出现啦！', '#a98bff');
  }

  draw(video, data, mode, game, now, distance) {
    this.resize();
    this.updateView(distance);
    if (game) {
      game.viewport = { W: this.W, H: this.H, unit: this.dinoUnit(game.mode), pixel: this.pixel };
    }
    this.background(now);
    if (data) this.drawSilhouette(data, now);

    if (game?.mode === 'mirror') this.drawMirror(game, data, now);
    else if (game?.mode === 'feed') this.drawFeed(game, now);
    else if (game?.mode === 'slice') this.drawSlice(game, now);
    else if (game?.mode === 'drums') this.drawDrums(game, now);
    else if (!data) this.drawFar(game, now);

    this.drawGameVisuals(game, now);
    this.drawEaster(game, now);
  }
}

function ctxSaveRotate(ctx, x, y, angle, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  fn();
  ctx.restore();
}
