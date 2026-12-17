/**
 * Shared source adapter. Desktop MediaPipe and XRManager both emit the same
 * { handedness, landmarks[21] } contract; this controller routes either source
 * through the exact same GestureEngine and guarantees an explicit stop on loss.
 */
export class HandTrackingController {
  constructor(gestureEngine) {
    if (!gestureEngine || typeof gestureEngine.update !== 'function') {
      throw new TypeError('HandTrackingController requires a GestureEngine instance');
    }
    this.engine = gestureEngine;
    this.source = 'none';
    this.lastHands = [];
  }

  update(hands, source = 'unknown') {
    const samples = Array.isArray(hands) ? hands : [];
    this.lastHands = samples;
    this.source = samples.length ? source : 'none';
    return this.engine.update(samples);
  }

  reset() {
    this.lastHands = [];
    this.source = 'none';
    this.engine.reset();
    return this.engine.snapshot();
  }
}
