import {
  FilesetResolver,
  FaceLandmarker,
  HandLandmarker,
  PoseLandmarker,
} from './vendor/mediapipe/vision_bundle.mjs';

const BASE = new URL('./vendor/mediapipe/', import.meta.url);
const WASM = new URL('./wasm', BASE).href;
const MODEL = {
  face: new URL('./models/face_landmarker.task', BASE).href,
  hand: new URL('./models/hand_landmarker.task', BASE).href,
  pose: new URL('./models/pose_landmarker.task', BASE).href,
};

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export class Vision {
  constructor(video) {
    this.video = video;
    this.face = null;
    this.hand = null;
    this.pose = null;
    this.fileset = null;
    this.options = {};
    this.useGPU = webglAvailable();
    this.fallbackPromise = null;
    this.lastFace = [];
    this.lastHands = [];
    this.lastPose = [];
    this.lastBlend = {};
  }

  #opts(kind) {
    const o = this.options[kind];
    return {
      ...o,
      baseOptions: { ...o.baseOptions, delegate: this.useGPU ? 'GPU' : 'CPU' },
    };
  }

  async create(kind, Ctor, options) {
    this.options[kind] = options;
    return Ctor.createFromOptions(this.fileset, this.#opts(kind));
  }

  async init(onProgress = () => {}) {
    this.fileset = await FilesetResolver.forVisionTasks(WASM);

    onProgress('正在认识你的脸…');
    this.face = await this.create('face', FaceLandmarker, {
      baseOptions: { modelAssetPath: MODEL.face },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
    });

    onProgress('正在认识你的手…');
    this.hand = await this.create('hand', HandLandmarker, {
      baseOptions: { modelAssetPath: MODEL.hand },
      runningMode: 'VIDEO',
      numHands: 2,
    });

    onProgress('正在认识你的身体…');
    this.pose = await this.create('pose', PoseLandmarker, {
      baseOptions: { modelAssetPath: MODEL.pose },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  }

  async #fallbackToCPU() {
    if (this.fallbackPromise) return this.fallbackPromise;
    this.useGPU = false;
    console.warn('GPU 推理不可用，切换为 CPU 模式');
    for (const task of [this.face, this.hand, this.pose]) {
      try { task?.close?.(); } catch { /* 忽略关闭失败 */ }
    }
    this.fallbackPromise = Promise.all([
      this.create('face', FaceLandmarker, this.options.face).then((t) => { this.face = t; }),
      this.create('hand', HandLandmarker, this.options.hand).then((t) => { this.hand = t; }),
      this.create('pose', PoseLandmarker, this.options.pose).then((t) => { this.pose = t; }),
    ]).catch((err) => console.error('CPU 降级失败', err));
    return this.fallbackPromise;
  }

  detect(timestamp) {
    if (!this.face || !this.hand || !this.pose) return null;
    try {
      const faceResult = this.face.detectForVideo(this.video, timestamp);
      const handResult = this.hand.detectForVideo(this.video, timestamp);
      const poseResult = this.pose.detectForVideo(this.video, timestamp);

      this.lastFace = faceResult?.faceLandmarks || [];
      this.lastHands = handResult?.landmarks || [];
      this.lastPose = poseResult?.landmarks || [];
      const blend = {};
      for (const c of faceResult?.faceBlendshapes?.[0]?.categories || []) {
        blend[c.categoryName] = c.score;
      }
      this.lastBlend = blend;
    } catch (err) {
      console.warn('识别调用失败，尝试降级', err);
      if (this.useGPU) this.#fallbackToCPU();
      return null;
    }

    return {
      face: this.lastFace[0] || null,
      hands: this.lastHands,
      pose: this.lastPose[0] || null,
      blend: this.lastBlend,
      timestamp,
    };
  }

  destroy() {
    for (const task of [this.face, this.hand, this.pose]) {
      try { task?.close?.(); } catch { /* 忽略关闭失败 */ }
    }
  }
}
