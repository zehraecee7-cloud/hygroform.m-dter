/** Shared gesture engine. Input hands use MediaPipe's 21-landmark ordering:
 * { handedness: 'Left'|'Right'|'Unknown', landmarks: [{x,y,z}, ...] }
 * Coordinates can be normalized image coordinates or XR joint positions in metres;
 * distances are normalized by palm width so one threshold works for both sources.
 */
const JOINT = Object.freeze({ wrist: 0, thumbTip: 4, indexTip: 8, indexMcp: 5, ringTip: 16, pinkyTip: 20, pinkyMcp: 17 });

function distance3(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = (a.z || 0) - (b.z || 0);
  return Math.hypot(dx, dy, dz);
}

export function pinchMetrics(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) return null;
  const thumb = landmarks[JOINT.thumbTip];
  const palmA = landmarks[JOINT.indexMcp];
  const palmB = landmarks[JOINT.pinkyMcp];
  if (!thumb || !palmA || !palmB) return null;
  const palmWidth = distance3(palmA, palmB);
  if (!Number.isFinite(palmWidth) || palmWidth < 1e-5) return null;
  return {
    walk: distance3(thumb, landmarks[JOINT.indexTip]) / palmWidth,
    right: distance3(thumb, landmarks[JOINT.pinkyTip]) / palmWidth,
    left: distance3(thumb, landmarks[JOINT.ringTip]) / palmWidth
  };
}

export class GestureEngine {
  constructor(options = {}) {
    this.press = options.pressThreshold ?? 0.34;
    this.release = options.releaseThreshold ?? 0.48;
    if (!(this.release > this.press)) throw new Error('releaseThreshold must be greater than pressThreshold');
    this.active = null;
    this.activeHand = null;
  }

  reset() { this.active = null; this.activeHand = null; }

  update(hands = []) {
    const valid = hands.map(hand => ({ ...hand, metrics: pinchMetrics(hand.landmarks) }))
      .filter(hand => hand.metrics && hand.handedness);
    if (!valid.length) { this.reset(); return this.snapshot(); }

    // Keep the current gesture until its release threshold is crossed (hysteresis).
    if (this.active) {
      const held = valid.find(hand => hand.handedness === this.activeHand);
      if (held && held.metrics[this.active] < this.release) return this.snapshot();
      this.reset();
    }

    const candidates = [];
    const order = ['walk', 'right', 'left']; // deterministic tie priority
    for (const hand of valid) {
      for (let priority = 0; priority < order.length; priority++) {
        const gesture = order[priority];
        const score = hand.metrics[gesture];
        if (score <= this.press) candidates.push({ gesture, score, handedness: hand.handedness, priority });
      }
    }
    candidates.sort((a, b) => a.score - b.score || a.priority - b.priority);
    if (candidates.length) {
      this.active = candidates[0].gesture;
      this.activeHand = candidates[0].handedness;
    }
    return this.snapshot();
  }

  snapshot() {
    return Object.freeze({ gesture: this.active, handedness: this.activeHand,
      walking: this.active === 'walk', turn: this.active === 'right' ? 1 : this.active === 'left' ? -1 : 0 });
  }
}
