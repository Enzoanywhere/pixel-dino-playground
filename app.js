import { Vision } from './vision.js';
import { DistanceEstimator } from './distance.js';
import { PixelRenderer } from './pixel.js';
import { AudioEngine, STYLE_META } from './audio.js';
import { GameController } from './games.js';

const $ = (id) => document.getElementById(id);
const video = $('video');
const canvas = $('stageCanvas');
const statusLine = $('statusLine');
const praiseEl = $('praise');
const scoreEl = $('score');
const farHint = $('farHint');
const promptEl = $('gamePrompt');
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));

const audio = new AudioEngine();
const distance = new DistanceEstimator();
const renderer = new PixelRenderer(canvas, video);
let vision = null;
let stream = null;
let game = null;

const state = {
  started: false,
  manual: false,
  manualMode: 'face',
  mode: 'far',
  lastDetect: 0,
  lastStatus: 0,
  lastData: null,
  restAt: 0,
  toastTimer: 0,
  autoMusic: localStorage.getItem('pm-auto-music') !== '0',
};

window.__pixelMirror = {
  state, distance,
  get vision() { return vision; },
  get game() { return game; },
  get audio() { return audio; },
  get renderer() { return renderer; },
};

function showPraise(text) {
  praiseEl.textContent = text;
  praiseEl.classList.remove('show');
  void praiseEl.offsetWidth;
  praiseEl.classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => praiseEl.classList.remove('show'), 1500);
}

function updateStatus(text) {
  statusLine.textContent = text;
}

function showPrompt(text) {
  promptEl.textContent = text || '';
  promptEl.classList.toggle('show', !!text);
}

function syncMusicButtons() {
  document.querySelectorAll('#musicOptions .option').forEach((b) => {
    b.classList.toggle('current', b.dataset.style === audio.style);
  });
}

function syncAutoMusic() {
  $('btnAutoMusic').textContent = state.autoMusic ? '开' : '关';
  $('btnAutoMusic').classList.toggle('on', state.autoMusic);
  localStorage.setItem('pm-auto-music', state.autoMusic ? '1' : '0');
}

function autoMusicFor(mode) {
  if (!state.autoMusic) return;
  const style = audio.styleForMode(mode);
  if (style && style !== audio.style) {
    audio.setStyle(style);
    syncMusicButtons();
  }
}

function initGame() {
  game = new GameController(audio, showPraise, showPrompt);
  game.setMode('mirror');
  autoMusicFor('mirror');
}

function buildMusicOptions() {
  const box = $('musicOptions');
  box.innerHTML = STYLE_META.map((s) =>
    `<button class="option" type="button" data-style="${s.id}"><b>${s.label}<em>${s.bpm} BPM</em></b><span>${s.desc}</span></button>`,
  ).join('');
  box.querySelectorAll('.option').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.setStyle(btn.dataset.style);
      state.autoMusic = false;
      syncAutoMusic();
      syncMusicButtons();
      $('musicPanel').classList.add('hidden');
      showPraise('换首歌啦！');
    });
  });
  syncMusicButtons();
}
buildMusicOptions();
syncAutoMusic();

function updateHud() {
  if (!game) return;
  const level = game.level || 1;
  let detail = '';
  let progress = 0;
  if (game.mode === 'mirror') {
    detail = `跟做 ${Math.min(game.count, 3)}/3`;
    progress = game.count / 3;
  } else if (game.mode === 'feed') {
    detail = `${game.count}/${game.target}`;
    progress = game.count / game.target;
  } else if (game.mode === 'drums') {
    detail = `演奏 ${game.score} 下`;
    progress = (game.score % 8) / 8;
  } else {
    detail = `连击 ${game.combo}`;
    progress = game.combo / 10;
  }
  scoreEl.textContent = `★ ${game.score} · 第 ${level} 关 · ${detail}`;
  $('progressBar').style.width = `${Math.round(clamp01(progress) * 100)}%`;
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!state.started || !vision) return;

  const dt = Math.min(80, now - (state.lastDetect || now));
  if (now - state.lastDetect > 33) {
    state.lastDetect = now;
    const data = vision.detect(now);
    if (data) {
      state.lastData = data;
      distance.update(data.face, data.hands?.length);
      const mode = state.manual ? state.manualMode : distance.mode(data.face, data.hands);
      state.mode = mode;
    }
    game.update(data || {}, now, dt);
  }

  renderer.draw(video, state.lastData, state.mode, game, now, distance);
  farHint.textContent = game?.mode === 'mirror'
    ? '靠近一点，小恐龙会模仿你！'
    : '让身体进入画面，和我们一起玩吧！';
  farHint.classList.toggle('show', state.mode === 'far');
  updateHud();

  if (now - state.lastStatus > 300) {
    state.lastStatus = now;
    const d = distance.value === null ? '—' : `${Math.round(distance.value)}cm`;
    const label = { face: '近距离', body: '中距离', far: '等待中' }[state.mode];
    const music = STYLE_META.find((s) => s.id === audio.style)?.label || '';
    updateStatus(`距离 ${d} · ${label} · ${state.manual ? '手动' : '自动'}${distance.childMode ? ' · 小朋友' : ''} · ${music}`);
    const pct = Math.round(audio.intensity * 100);
    $('intensityOut').textContent = `${pct}%`;
    $('intensityBar').style.width = `${pct}%`;
  }

  if (state.restAt && now > state.restAt) {
    state.restAt = 0;
    $('restOverlay').classList.remove('hidden');
  }
}

function webglReady() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

async function start() {
  $('btnStart').disabled = true;
  try {
    if (!webglReady()) throw new Error('WebGL 不可用');
    updateStatus('正在打开摄像头…');
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    await audio.start();
    initGame();

    vision = new Vision(video);
    await vision.init(updateStatus);

    state.started = true;
    state.restAt = performance.now() + 10 * 60 * 1000;
    $('startOverlay').classList.add('hidden');
    updateStatus('就绪 · 动一动试试');
    requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    $('btnStart').disabled = false;
    updateStatus('摄像头启动失败');
    const p = $('startOverlay').querySelector('p');
    p.textContent = err.message === 'WebGL 不可用'
      ? '浏览器没有启用图形加速，无法进行视觉识别。请在 Chrome 设置里开启硬件加速后重试。'
      : '没能打开摄像头。请确认已在浏览器里允许摄像头权限，且摄像头没有被其他程序占用，然后再试一次。';
  }
}

$('btnStart').addEventListener('click', start);

function applyGameMode(mode) {
  document.querySelectorAll('.game-btn').forEach((b) => b.classList.toggle('active', b.dataset.game === mode));
  if (!game) return;
  game.setMode(mode);
  autoMusicFor(mode);
  updateHud();
}

document.querySelectorAll('.game-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyGameMode(btn.dataset.game));
});

$('btnMusic').addEventListener('click', () => {
  $('musicPanel').classList.toggle('hidden');
  $('settingsPanel').classList.add('hidden');
});
$('btnSettings').addEventListener('click', () => {
  $('settingsPanel').classList.toggle('hidden');
  $('musicPanel').classList.add('hidden');
});
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
});

$('btnAutoMusic').addEventListener('click', () => {
  state.autoMusic = !state.autoMusic;
  syncAutoMusic();
  if (state.autoMusic && game) autoMusicFor(game.mode);
  showPraise(state.autoMusic ? '自动换歌开啦！' : '已锁定这首歌');
});

$('btnMute').addEventListener('click', () => {
  audio.setMuted(!audio.muted);
  $('btnMute').textContent = audio.muted ? '已静音' : '声音开';
});

$('musicVolume').addEventListener('input', (e) => {
  const v = Number(e.target.value) / 100;
  audio.setMusicVolume(v);
  $('musicVolumeOut').textContent = `${e.target.value}%`;
});
$('sfxVolume').addEventListener('input', (e) => {
  const v = Number(e.target.value) / 100;
  audio.setSfxVolume(v);
  $('sfxVolumeOut').textContent = `${e.target.value}%`;
});
$('btnSpeech').addEventListener('click', () => {
  audio.speechOn = !audio.speechOn;
  $('btnSpeech').textContent = audio.speechOn ? '开' : '关';
  $('btnSpeech').classList.toggle('on', audio.speechOn);
});

function syncChildButton() {
  $('btnChild').textContent = distance.childMode ? '开' : '关';
  $('btnChild').classList.toggle('on', distance.childMode);
}
syncChildButton();
$('btnChild').addEventListener('click', () => {
  distance.setChildMode(!distance.childMode);
  syncChildButton();
  showPraise(distance.childMode ? '小朋友模式开啦！' : '已切回普通模式');
});

function setManual(on) {
  state.manual = on;
  $('btnAuto').classList.toggle('active', !on);
  $('btnManual').classList.toggle('active', on);
  $('manualRow').classList.toggle('hidden', !on);
}
$('btnAuto').addEventListener('click', () => setManual(false));
$('btnManual').addEventListener('click', () => setManual(true));
document.querySelectorAll('.manual-mode').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.manualMode = btn.dataset.mode;
    document.querySelectorAll('.manual-mode').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

function calibInfo() {
  const parts = [];
  if (distance.calib30) parts.push('30cm 已记录');
  if (distance.calib50) parts.push('50cm 已记录');
  $('calibInfo').textContent = parts.length
    ? `${parts.join(' · ')} · 系数 ${distance.coefficient.toFixed(2)}`
    : '未校准 · 使用默认估算';
}
calibInfo();

function recordCalibration(cm) {
  const w = distance.width(state.lastData?.face);
  if (!w) {
    $('calibInfo').textContent = '还没看到脸，请把脸对准摄像头再点一次';
    return;
  }
  distance.record(cm, state.lastData.face);
  calibInfo();
  showPraise('记住啦！');
}
$('btnCalib30').addEventListener('click', () => recordCalibration(30));
$('btnCalib50').addEventListener('click', () => recordCalibration(50));

$('btnRestDone').addEventListener('click', () => {
  $('restOverlay').classList.add('hidden');
  state.restAt = performance.now() + 10 * 60 * 1000;
});

const stage = $('stage');

// 彩蛋：任何键盘按键都会让小恐龙回应；触控板滑动/滚动会撒星星。
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    $('musicPanel').classList.add('hidden');
    $('settingsPanel').classList.add('hidden');
    return;
  }
  if (!game || !state.started || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!$('musicPanel').classList.contains('hidden') || !$('settingsPanel').classList.contains('hidden')) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  game.pressKey(e.key);
});

stage.addEventListener('pointermove', (e) => {
  if (!game || !state.started) return;
  const r = stage.getBoundingClientRect();
  game.inputPointer((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
});

stage.addEventListener('wheel', (e) => {
  if (!game || !state.started) return;
  e.preventDefault();
  game.inputWheel(e.deltaY);
}, { passive: false });

window.addEventListener('beforeunload', () => {
  stream?.getTracks().forEach((t) => t.stop());
  try { speechSynthesis.cancel(); } catch { /* 忽略 */ }
});
