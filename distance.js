const KEY = 'pixelMirror.distance.v2';

export class DistanceEstimator {
  constructor() {
    const saved = this.#read();
    this.childMode = saved?.childMode ?? true;
    this.coefficient = saved?.coefficient ?? (this.childMode ? 11.0 : 12.6);
    this.calib30 = saved?.calib30 ?? null;
    this.calib50 = saved?.calib50 ?? null;
    this.value = null;
    this.faceWidth = 0;
    this.faceCenter = { x: 0.5, y: 0.5 };
  }

  #read() {
    try {
      const v2 = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v2) return v2;
      const v1 = JSON.parse(localStorage.getItem('pixelMirror.distance.v1') || 'null');
      return v1 ? { ...v1, childMode: true, coefficient: v1.coefficient ?? 11.0 } : null;
    } catch { return null; }
  }

  #save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        childMode: this.childMode,
        coefficient: this.coefficient,
        calib30: this.calib30,
        calib50: this.calib50,
      }));
    } catch { /* 隐私模式下忽略 */ }
  }

  setChildMode(on) {
    this.childMode = !!on;
    if (!this.calib30 && !this.calib50) {
      this.coefficient = this.childMode ? 11.0 : 12.6;
    }
    this.#save();
  }

  width(face) {
    if (!face || face.length < 10) return 0;
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    for (const p of face) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    this.faceCenter = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    return Math.max(0.02, maxX - minX);
  }

  record(cm, face) {
    const w = this.width(face);
    if (!w) return null;
    if (cm === 30) this.calib30 = w;
    if (cm === 50) this.calib50 = w;
    const samples = [];
    if (this.calib30) samples.push(30 * this.calib30);
    if (this.calib50) samples.push(50 * this.calib50);
    this.coefficient = samples.reduce((a, b) => a + b, 0) / samples.length;
    this.#save();
    return this.coefficient;
  }

  update(face, hasHands) {
    const w = this.width(face);
    this.faceWidth = w;
    if (w > 0) {
      const raw = this.coefficient / w;
      this.value = this.value === null ? raw : this.value * 0.72 + raw * 0.28;
    } else if (hasHands) {
      this.value = this.childMode ? 42 : 40;
    } else {
      this.value = null;
    }
    return this.value;
  }

  mode(face, hands) {
    const d = this.value;
    const near = this.childMode ? 34 : 30;
    const mid = this.childMode ? 55 : 50;
    if (d !== null && d <= near) return 'face';
    if (d !== null && d <= mid) return 'body';
    if (hands?.length) return 'body';
    return 'far';
  }

  reset() {
    this.coefficient = this.childMode ? 11.0 : 12.6;
    this.calib30 = null;
    this.calib50 = null;
    this.#save();
  }
}
