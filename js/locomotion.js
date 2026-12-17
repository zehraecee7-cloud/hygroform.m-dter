import * as THREE from 'three';

/** Frame-rate independent locomotion. For XR the world is moved around the tracked head;
 * this preserves the headset's native metre-based pose. Desktop moves the camera directly. */
export class Locomotion {
  constructor({ camera, worldRoot, onUpdate } = {}) {
    this.camera = camera; this.worldRoot = worldRoot; this.onUpdate = onUpdate;
    this.walkSpeed = 1.35; this.turnSpeed = 1.15;
    this.state = { gesture: null, walking: false, turn: 0, handedness: null };
    this.desktop = true;
    this.enabled = true;
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._tmp = new THREE.Vector3();
    this._pivot = new THREE.Vector3();
    this._offset = new THREE.Vector3();
    this._turnQuaternion = new THREE.Quaternion();
  }

  setMode(isXR) { this.desktop = !isXR; this.stop(); }
  setGesture(snapshot) { this.state = snapshot || { gesture: null, walking: false, turn: 0 }; }
  stop() { this.state = { gesture: null, walking: false, turn: 0, handedness: null }; }
  reset() { this.stop(); }

  update(deltaTime, xrCamera = null) {
    const dt = Math.min(Math.max(deltaTime || 0, 0), 0.05);
    if (!this.enabled || !dt) return;
    const camera = xrCamera || this.camera;
    let walk = 0, turn = 0;
    if (this.state.walking) {
      camera.getWorldDirection(this._forward);
      this._forward.y = 0;
      if (this._forward.lengthSq() > 1e-8) {
        this._forward.normalize();
        walk = this.walkSpeed;
        const distance = walk * dt;
        if (this.desktop) camera.position.addScaledVector(this._forward, distance);
        else this.worldRoot.position.addScaledVector(this._forward, -distance);
      }
    }
    if (this.state.turn) {
      turn = this.turnSpeed * this.state.turn;
      const angle = turn * dt;
      if (this.desktop) camera.rotateOnWorldAxis(this._up, -angle);
      else {
        const pivot = camera.getWorldPosition(this._pivot);
        this._turnQuaternion.setFromAxisAngle(this._up, -angle);
        this._offset.copy(this.worldRoot.position).sub(pivot).applyQuaternion(this._turnQuaternion);
        this.worldRoot.position.copy(pivot).add(this._offset);
        this.worldRoot.quaternion.premultiply(this._turnQuaternion);
      }
    }
    this.onUpdate?.({ walkSpeed: walk, turnSpeed: turn });
  }
}
