const XR_JOINTS = Object.freeze({
  wrist: 'wrist', thumb: 'thumb-tip', index: 'index-finger-tip', ring: 'ring-finger-tip', little: 'pinky-finger-tip',
  indexMcp: 'index-finger-metacarpal', littleMcp: 'pinky-finger-metacarpal'
});

export class XRManager {
  constructor({ renderer, onHands, onState, onMessage } = {}) {
    this.renderer = renderer; this.onHands = onHands; this.onState = onState; this.onMessage = onMessage;
    this.session = null; this.referenceSpace = null; this.handTrackingAvailable = null; this._endHandler = () => this._onEnd();
  }

  async enter() {
    if (!navigator.xr) throw new Error('WebXR bu tarayıcıda bulunamadı. Quest 3 Browser veya WebXR destekli HTTPS tarayıcı kullanın.');
    const supported = await navigator.xr.isSessionSupported('immersive-vr');
    if (!supported) throw new Error('Bu cihaz/tarayıcı immersive-vr oturumunu desteklemiyor.');
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['hand-tracking', 'local-floor']
    });
    this.session = session;
    session.addEventListener('end', this._endHandler);
    try {
      await this.renderer.xr.setSession(session);
      this.referenceSpace = await this._requestReferenceSpace(session);
      this.renderer.xr.setReferenceSpace(this.referenceSpace);
    } catch (error) {
      await session.end().catch(() => {});
      throw error;
    }
    this.onState?.('ACTIVE');
    const features = session.enabledFeatures ? Array.from(session.enabledFeatures) : null;
    this.handTrackingAvailable = features ? features.includes('hand-tracking') : null;
    if (this.handTrackingAvailable === false) this.onMessage?.('VR started, but this browser did not enable native hand tracking. Check Quest Browser support/settings; controller emulation is not used.');
    else this.onMessage?.('VR session active. Checking native hand tracking…');
    return session;
  }

  async _requestReferenceSpace(session) {
    try { return await session.requestReferenceSpace('local-floor'); }
    catch { this.onMessage?.('local-floor unavailable; using local reference space. Natural head pose remains active.'); return await session.requestReferenceSpace('local'); }
  }

  readHands(frame) {
    if (!this.session || !frame || !this.referenceSpace) return [];
    const hands = [];
    const handSources = Array.from(this.session.inputSources).filter(source => Boolean(source.hand));
    if (handSources.length) this.handTrackingAvailable = true;
    for (const source of handSources) {
      if (!source.hand) continue;
      const read = (name) => {
        const joint = source.hand.get(name);
        if (!joint) return null;
        const pose = frame.getJointPose(joint, this.referenceSpace);
        if (!pose) return null;
        const p = pose.transform.position;
        return { x: p.x, y: p.y, z: p.z };
      };
      const values = Array(21).fill(null).map(() => ({x:0,y:0,z:0}));
      values[0] = read(XR_JOINTS.wrist);
      values[4] = read(XR_JOINTS.thumb);
      values[8] = read(XR_JOINTS.index);
      values[16] = read(XR_JOINTS.ring);
      values[20] = read(XR_JOINTS.little);
      values[5] = read(XR_JOINTS.indexMcp);
      values[17] = read(XR_JOINTS.littleMcp);
      if ([values[0], values[4], values[8], values[16], values[20], values[5], values[17]].every(Boolean)) {
        hands.push({ handedness: source.handedness || 'Unknown', landmarks: values });
      }
    }
    return hands;
  }

  _onEnd() {
    this.session?.removeEventListener('end', this._endHandler);
    this.session = null; this.referenceSpace = null; this.handTrackingAvailable = null;
    this.onHands?.([]); this.onState?.('INACTIVE'); this.onMessage?.('VR session ended. Returned to desktop mode.');
  }

  async exit() { if (this.session) await this.session.end(); }
}
