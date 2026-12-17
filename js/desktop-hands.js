const TASKS_VERSION = '1.4.0';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;

export class DesktopHands {
  constructor({ video, canvas, onHands, onStatus } = {}) {
    this.video = video; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.onHands = onHands; this.onStatus = onStatus;
    this.stream = null; this.landmarker = null; this.running = false; this.lastVideoTime = -1;
    this._busy = false; this._raf = 0;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Bu tarayıcı webcam erişimini desteklemiyor. HTTPS üzerinden açın.');
    this.onStatus?.('Requesting camera permission…');
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.canvas.width = this.video.videoWidth || 640; this.canvas.height = this.video.videoHeight || 480;

    const { FilesetResolver, HandLandmarker } = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const options = {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5
    };
    try {
      this.landmarker = await HandLandmarker.createFromOptions(fileset, options);
    } catch (gpuError) {
      // CPU fallback for browsers without a compatible WebGL/GPU delegate.
      options.baseOptions.delegate = 'CPU';
      this.landmarker = await HandLandmarker.createFromOptions(fileset, options);
      this.onStatus?.(`GPU delegate unavailable; using CPU. (${gpuError.message})`);
    }
    this.running = true; this.onStatus?.('Camera and hand tracking active');
    this._loop();
  }

  _loop() {
    if (!this.running) return;
    this._raf = requestAnimationFrame(() => this._loop());
    if (this._busy || this.video.readyState < 2 || this.video.currentTime === this.lastVideoTime) return;
    this._busy = true; this.lastVideoTime = this.video.currentTime;
    try {
      const result = this.landmarker.detectForVideo(this.video, performance.now());
      const hands = (result.landmarks || []).map((landmarks, i) => ({
        handedness: result.handedness?.[i]?.[0]?.categoryName || 'Unknown',
        landmarks: landmarks.map(p => ({ x: 1 - p.x, y: p.y, z: p.z || 0 }))
      }));
      this._draw(result.landmarks || []);
      this.onHands?.(hands);
    } catch (error) { this.onStatus?.(`Hand tracking error: ${error.message}`); }
    finally { this._busy = false; }
  }

  _draw(hands) {
    const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
    ctx.clearRect(0, 0, w, h); ctx.lineWidth = 2; ctx.strokeStyle = '#a5e5cf'; ctx.fillStyle = '#fff';
    const connections = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
    for (const hand of hands) {
      for (const [a,b] of connections) { const p=hand[a],q=hand[b]; ctx.beginPath();ctx.moveTo(p.x*w,p.y*h);ctx.lineTo(q.x*w,q.y*h);ctx.stroke(); }
      for (const p of hand) { ctx.beginPath();ctx.arc(p.x*w,p.y*h,3,0,Math.PI*2);ctx.fill(); }
    }
  }

  stop() {
    this.running = false; cancelAnimationFrame(this._raf);
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = null;
    this.video.pause(); this.video.srcObject = null;
    this.landmarker?.close(); this.landmarker = null;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.onHands?.([]); this.onStatus?.('Camera stopped');
  }
}
