// 代码定义的像素精灵。所有角色/水果都是手绘矩阵，不是摄像头画面降采样。
const C = {
  o: '#17251f', // 轮廓
  g: '#62c46b', // 身体
  h: '#a6ed92', // 高光
  d: '#3b9255', // 阴影
  b: '#ffe4b0', // 肚皮
  s: '#ff9f5a', // 背刺橙
  k: '#d56f3a', // 背刺暗部
  e: '#fffdf5', // 眼白
  p: '#243246', // 瞳孔
  c: '#ff8fa3', // 腮红
  m: '#6b3442', // 嘴
  t: '#ff6f8d', // 舌头
  w: '#fffdf5',
  r: '#e8555f',
  R: '#ff8b83',
  y: '#ffd76a',
  Y: '#fff0a8',
  v: '#a98bff',
  V: '#d9c9ff',
  l: '#78d8a0',
  L: '#bff0c8',
};

export const DINO_PALETTE = C;

// 48×45 高分辨率恐龙：程序化生成形体（尾/身/头/吻/腿）+ 肚皮 + 光影 + 背刺 + 描边
const DINO_W = 48;
const DINO_H = 45;

function generateDinoBase() {
  const g = Array.from({ length: DINO_H }, () => Array(DINO_W).fill('.'));
  const inside = (x, y) => x >= 0 && x < DINO_W && y >= 0 && y < DINO_H;
  const set = (x, y, c) => { if (inside(x, y)) g[y][x] = c; };
  const inEllipse = (x, y, cx, cy, rx, ry) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    return dx * dx + dy * dy <= 1;
  };
  const fillEllipse = (cx, cy, rx, ry, c) => {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        if (inEllipse(x, y, cx, cy, rx, ry)) set(x, y, c);
      }
    }
  };

  // 尾巴（左尖，逐渐并入身体）
  for (let x = 2; x <= 14; x++) {
    const t = (x - 2) / 12;
    const cy = 31 - t * 5;
    const half = 0.8 + t * 3.2;
    for (let y = Math.round(cy - half); y <= Math.round(cy + half); y++) set(x, y, 'g');
  }
  fillEllipse(23, 28, 13.5, 11.5, 'g'); // 身体
  fillEllipse(31, 12, 9.6, 9, 'g');     // 头
  fillEllipse(39, 16, 5.6, 3.8, 'g');   // 吻部（朝右）
  for (const [x0, x1] of [[15, 21], [27, 33]]) {
    for (let y = 36; y <= 42; y++) for (let x = x0; x <= x1; x++) set(x, y, 'g'); // 双腿
  }

  // 肚皮
  for (let y = 0; y < DINO_H; y++) {
    for (let x = 0; x < DINO_W; x++) {
      if (g[y][x] === 'g' && inEllipse(x, y, 25, 30.5, 7.5, 7)) g[y][x] = 'b';
    }
  }
  // 光影：顶部高光，底部/右下阴影
  for (let y = 0; y < DINO_H; y++) {
    for (let x = 0; x < DINO_W; x++) {
      if (g[y][x] !== 'g') continue;
      if (y <= 8 || (y <= 20 && x <= 13)) g[y][x] = 'h';
      else if (y >= 37 || (y >= 32 && x >= 32)) g[y][x] = 'd';
    }
  }
  // 背刺：沿尾巴-后背-头顶的实际轮廓排布
  const spikes = [[6, 27], [10, 24], [14, 19], [17, 17], [20, 16], [22, 8], [24, 5], [27, 3], [30, 2]];
  for (const [bx, by] of spikes) {
    set(bx, by - 2, 's');
    set(bx - 1, by - 1, 's'); set(bx, by - 1, 's'); set(bx + 1, by - 1, 's');
    set(bx - 1, by, 'k'); set(bx + 1, by, 'k');
  }
  // 描边：任何填充格的四邻空格描一圈深色
  const filled = (x, y) => inside(x, y) && g[y][x] !== '.';
  const outline = [];
  for (let y = 0; y < DINO_H; y++) {
    for (let x = 0; x < DINO_W; x++) {
      if (g[y][x] !== '.') continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) outline.push([x, y]);
    }
  }
  for (const [x, y] of outline) g[y][x] = 'o';
  // 鼻孔（描边之后点上去，避免多一圈描边）
  set(42, 14, 'o');
  return g.map((r) => r.join(''));
}

const DINO_BASE = generateDinoBase();

const FRUITS = {
  apple: [
    '....oo....',
    '...orRo...',
    '..orrRoo..',
    '.orrRRroo.',
    '.orrRRroo.',
    '.orrRRroo.',
    '..orrRoo..',
    '...orRo...',
    '....oo....',
    '....g.....',
  ],
  banana: [
    '.......yy.',
    '......yYy.',
    '.....yYy..',
    '....yYy...',
    '...yYy....',
    '..yYy.....',
    '.yYo......',
    '.yo.......',
    '.o........',
    '..........',
  ],
  strawberry: [
    '..gg.gg...',
    '.ooloo....',
    '.ossssso..',
    'osRsRsso..',
    'ossRssso..',
    'oswwwwso..',
    '.osssso...',
    '..osso....',
    '...oo.....',
    '..........',
  ],
  orange: [
    '....oo....',
    '..oyYyo...',
    '.oyYYYYo..',
    '.oyYyYYo..',
    '.oyYYYYo..',
    '.oyYYYYo..',
    '.oyYyYYo..',
    '..oyYyo...',
    '....oo....',
    '...g..g...',
  ],
  grape: [
    '...g......',
    '..ooo.....',
    '.oPpPo....',
    '.opPpPo...',
    '.oPpPpo...',
    '..opPpo...',
    '...opo....',
    '....o.....',
    '..........',
    '..........',
  ],
  star: [
    '....o.....',
    '...oyo....',
    '..oyyyo...',
    '.oyyyyyo..',
    'oyyoyyyyo.',
    '.oyyyyyo..',
    '..oyyyo...',
    '.oyo.yo...',
    'oyo...oyo.',
    '..........',
  ],
};

export const FRUIT_TYPES = Object.keys(FRUITS);
export const FRUIT_COLORS = {
  apple: '#ff8b83', banana: '#ffd76a', strawberry: '#ff6f8d',
  orange: '#ff9f5a', grape: '#c9a9ff', star: '#fff0a8',
};
export const FRUIT_NAMES = {
  apple: '苹果', banana: '香蕉', strawberry: '草莓',
  orange: '橘子', grape: '葡萄', star: '星星',
};

function rect(ctx, x, y, w, h, color, alpha = 1) {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.restore();
}

function rows(ctx, map, x, y, unit, alpha = 1) {
  for (let r = 0; r < map.length; r++) {
    const row = map[r];
    for (let c = 0; c < row.length; c++) {
      const color = C[row[c]];
      if (!color) continue;
      rect(ctx, x + c * unit, y + r * unit, unit, unit, color, alpha);
    }
  }
}

function drawEyes(ctx, x, y, unit, state, look = 0, t = 0) {
  const blink = state === 'blink' || (state === 'idle' && Math.sin(t / 1700) > 0.997);
  const happy = state === 'happy' || state === 'cheer' || state === 'eat';
  const eyes = [[33, 9], [39, 9]];
  for (const [ex, ey] of eyes) {
    if (blink || happy) {
      rect(ctx, x + ex * unit, y + (ey + 2) * unit, 4 * unit, unit, C.o);
      rect(ctx, x + ex * unit, y + (ey + 3) * unit, 3 * unit, Math.max(1, unit * 0.4), C.o, 0.7);
      continue;
    }
    rect(ctx, x + (ex - 1) * unit, y + (ey - 1) * unit, 6 * unit, 6 * unit, C.o);
    rect(ctx, x + ex * unit, y + ey * unit, 4 * unit, 4 * unit, C.e);
    const px = ex + (look > 0.2 ? 2 : look < -0.2 ? 0 : 1);
    rect(ctx, x + px * unit, y + (ey + 1) * unit, 2 * unit, 2.5 * unit, C.p);
    rect(ctx, x + px * unit, y + (ey + 1) * unit, unit, unit, C.w);
  }
}

function drawMouth(ctx, x, y, unit, state) {
  const mx = 37, my = 17;
  if (state === 'eat' || state === 'happy' || state === 'cheer') {
    rect(ctx, x + mx * unit, y + my * unit, 6 * unit, 4 * unit, C.o);
    rect(ctx, x + (mx + 1) * unit, y + (my + 1) * unit, 4 * unit, 2 * unit, C.m);
    rect(ctx, x + (mx + 2) * unit, y + (my + 2) * unit, 2 * unit, unit, C.t);
    rect(ctx, x + (mx + 1) * unit, y + my * unit, unit, unit, C.w);
    rect(ctx, x + (mx + 4) * unit, y + my * unit, unit, unit, C.w);
  } else {
    rect(ctx, x + mx * unit, y + my * unit, unit, unit, C.o);
    rect(ctx, x + (mx + 1) * unit, y + (my + 1) * unit, 4 * unit, unit, C.o);
    rect(ctx, x + (mx + 5) * unit, y + my * unit, unit, unit, C.o);
    rect(ctx, x + (mx + 2) * unit, y + (my + 1) * unit, 2 * unit, unit, C.t, 0.6);
  }
  rect(ctx, x + 30 * unit, y + 15 * unit, 2 * unit, unit, C.c, 0.75);
  rect(ctx, x + 44 * unit, y + 16 * unit, 2 * unit, unit, C.c, 0.75);
}

function drawArms(ctx, x, y, unit, state, t = 0) {
  const wave = Math.sin(t / 180) * unit;
  const drawArm = (ox, oy, w, h) => {
    rect(ctx, x + ox * unit - 2, y + oy * unit - 2, w * unit + 4, h * unit + 4, C.o);
    rect(ctx, x + ox * unit, y + oy * unit, w * unit, h * unit, C.g);
    rect(ctx, x + ox * unit, y + oy * unit, unit, h * unit, C.h, 0.7);
  };
  if (state === 'wave' || state === 'cheer') {
    drawArm(11, 24 + wave / unit, 3, 6);
    drawArm(37, 22 - wave / unit, 3, 7);
  } else if (state === 'point') {
    drawArm(38, 24, 5, 3);
  } else if (state === 'eat') {
    drawArm(15, 27, 4, 3);
    drawArm(33, 27, 4, 3);
  } else {
    drawArm(12, 26, 3, 5);
    drawArm(36, 25, 3, 5);
  }
}

// 半格精度的细节层：头部光泽、肚皮斑点，让像素看起来更细
function drawFineDetails(ctx, x, y, unit) {
  const hu = unit / 2;
  rect(ctx, x + 53 * hu, y + 9 * hu, 5 * hu, 2 * hu, '#fffdf5', 0.4);
  rect(ctx, x + 51 * hu, y + 11 * hu, 2 * hu, 2 * hu, '#fffdf5', 0.3);
  const speckles = [[44, 57], [54, 63], [48, 69], [58, 72]];
  for (const [sx, sy] of speckles) {
    rect(ctx, x + sx * hu, y + sy * hu, 2 * hu, 2 * hu, '#f0cf96', 0.55);
  }
}

export function drawDino(ctx, x, y, unit, state = 'idle', opts = {}) {
  const t = opts.t || 0;
  const look = opts.look || 0;
  const bounce = state === 'jump' ? -unit * 3 : state === 'cheer' ? -Math.abs(Math.sin(t / 160)) * unit * 2 : Math.sin(t / 420) * unit * 0.35;
  const px = Math.round(x);
  const py = Math.round(y + bounce);

  // 地面阴影
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#0a0b14';
  ctx.beginPath();
  ctx.ellipse(px + 24 * unit, y + 44 * unit, 15 * unit, 2.6 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  rows(ctx, DINO_BASE, px, py, unit, opts.alpha ?? 1);
  drawFineDetails(ctx, px, py, unit);
  drawArms(ctx, px, py, unit, state, t);
  drawEyes(ctx, px, py, unit, state, look, t);
  drawMouth(ctx, px, py, unit, state);

  if (state === 'cheer' || state === 'happy') {
    drawSparkle(ctx, px + 4 * unit, py + 12 * unit, unit * 1.2, '#ffd76a', t);
    drawSparkle(ctx, px + 45 * unit, py + 7 * unit, unit, '#79b8ff', t + 400);
  }
  return { width: 48 * unit, height: 45 * unit, mouthX: px + 39.5 * unit, mouthY: py + 19 * unit };
}

export function drawFruit(ctx, type, x, y, size, alpha = 1) {
  const map = FRUITS[type] || FRUITS.apple;
  const unit = size / 10;
  rows(ctx, map, x - size / 2, y - size / 2, unit, alpha);
}

const fruitCanvasCache = new Map();
function fruitCanvas(type) {
  if (fruitCanvasCache.has(type)) return fruitCanvasCache.get(type);
  const map = FRUITS[type] || FRUITS.apple;
  const unit = 6;
  const c = document.createElement('canvas');
  c.width = 60;
  c.height = 60;
  const ctx = c.getContext('2d');
  rows(ctx, map, 0, 0, unit);
  fruitCanvasCache.set(type, c);
  return c;
}

export function drawFruitHalf(ctx, type, x, y, size, side, angle, alpha = 1) {
  const src = fruitCanvas(type);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  if (side === 'left') ctx.rect(-size, -size, size, size * 2);
  else ctx.rect(0, -size, size, size * 2);
  ctx.clip();
  ctx.drawImage(src, -size / 2, -size / 2, size, size);
  ctx.restore();

  // 切口的果汁色
  ctx.save();
  ctx.globalAlpha = alpha * 0.9;
  ctx.translate(x, y);
  ctx.rotate(angle);
  rect(ctx, side === 'left' ? -size / 2 : 0, -size / 2, size / 2, size, FRUIT_COLORS[type] || '#fff', 0.7);
  rect(ctx, side === 'left' ? -1 : -2, -size / 2, 2, size, '#fffdf5', 0.8);
  ctx.restore();
}

export function drawStarShape(ctx, cx, cy, r, color = '#ffd76a', alpha = 1, pointCount = 4) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const s = Math.max(2, Math.round(r / 5));
  for (let i = 0; i < pointCount; i++) {
    const a = (Math.PI * 2 * i) / pointCount;
    ctx.fillRect(Math.round(cx - s / 2), Math.round(cy - s / 2), s, Math.round(r));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillRect(Math.round(-s / 2), Math.round(-r), s, Math.round(r));
    ctx.restore();
  }
  ctx.fillStyle = '#fffdf5';
  ctx.fillRect(Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
  ctx.restore();
}

export function drawSparkle(ctx, x, y, r, color = '#ffd76a', t = 0) {
  const pulse = 0.65 + 0.35 * Math.sin(t / 220);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = color;
  const s = Math.max(2, Math.round(r / 4));
  ctx.fillRect(Math.round(x - s / 2), Math.round(y - r), s, Math.round(r * 2));
  ctx.fillRect(Math.round(x - r), Math.round(y - s / 2), Math.round(r * 2), s);
  ctx.restore();
}

export function drawHeart(ctx, x, y, size, color = '#ff7ea8', alpha = 1) {
  const u = size / 7;
  const map = [
    '.oo.oo.',
    'orrRoro',
    'orRRRro',
    '.orRro.',
    '..oro..',
    '...o...',
    '.......',
  ];
  const old = C.o;
  C.o = '#7a3b52';
  C.r = color;
  C.R = '#ffd0df';
  rows(ctx, map, x - size / 2, y - size / 2, u, alpha);
  C.o = old;
  C.r = '#e8555f';
  C.R = '#ff8b83';
}

export function drawNote(ctx, x, y, size, color = '#79b8ff', alpha = 1) {
  const u = size / 7;
  const map = [
    '...ooo.',
    '..oo...',
    '..o....',
    '..o....',
    '..ooo..',
    '.oooo..',
    '..o.o..',
  ];
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let r = 0; r < map.length; r++) {
    for (let c = 0; c < map[r].length; c++) {
      if (map[r][c] !== 'o') continue;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x + c * u), Math.round(y + r * u), Math.max(2, Math.round(u)), Math.max(2, Math.round(u)));
    }
  }
  ctx.restore();
}

export const DINO_ROWS = DINO_BASE.length;
export const DINO_COLS = DINO_BASE[0].length;
