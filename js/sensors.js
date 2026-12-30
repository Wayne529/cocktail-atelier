/**
 * Cocktail Atelier — Mobile Gravity Tilt & Accelerometer Shake Sensor Manager
 * Supports iOS 13+ permission flow, Android native sensors, haptic feedback,
 * and graceful desktop fallback.
 */

export class SensorManager {
  constructor() {
    this.supported = typeof window !== 'undefined' && ('DeviceOrientationEvent' in window || 'DeviceMotionEvent' in window);
    this.needsPermission =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';
    this.active = false;

    // Smoothed gravity tilt in degrees (-90..90; negative = tilted left)
    this.gamma = 0;
    this.beta = 45;
    this.tiltPour01 = 0; // 0..1 normalized pouring intensity from tilting phone left or right

    // Shake callback
    this.onShakeImpulse = null;
    this._lastAcc = { x: 0, y: 0, z: 0 };
    this._hasLastAcc = false;

    this._handleOrientation = this._handleOrientation.bind(this);
    this._handleMotion = this._handleMotion.bind(this);

    // Auto-activate on non-iOS devices that don't require explicit permission
    if (this.supported && !this.needsPermission) {
      this._attachListeners();
    }
  }

  async requestAccess() {
    if (!this.supported) return false;
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return false;
      }
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const res2 = await DeviceMotionEvent.requestPermission();
        if (res2 !== 'granted') return false;
      }
      this._attachListeners();
      return true;
    } catch {
      return false;
    }
  }

  _attachListeners() {
    if (this.active) return;
    window.addEventListener('deviceorientation', this._handleOrientation, true);
    window.addEventListener('devicemotion', this._handleMotion, true);
    this.active = true;
  }

  _handleOrientation(e) {
    if (e.gamma === null || e.gamma === undefined) return;
    // Low-pass filter for smooth natural hand tilt
    this.gamma = this.gamma * 0.72 + e.gamma * 0.28;
    if (e.beta !== null && e.beta !== undefined) {
      this.beta = this.beta * 0.72 + e.beta * 0.28;
    }

    // Tilting phone left (gamma < -15) or right (gamma > 15) controls pour speed (0..1)
    const absTilt = Math.abs(this.gamma);
    if (absTilt > 16) {
      this.tiltPour01 = Math.min(1, (absTilt - 16) / 48);
    } else {
      this.tiltPour01 = 0;
    }
  }

  _handleMotion(e) {
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc) return;
    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    if (!this._hasLastAcc) {
      this._lastAcc = { x, y, z };
      this._hasLastAcc = true;
      return;
    }

    // High-pass delta removes static gravity
    const dx = x - this._lastAcc.x;
    const dy = y - this._lastAcc.y;
    const dz = z - this._lastAcc.z;
    this._lastAcc = { x, y, z };

    const jerk = Math.hypot(dx, dy, dz);
    if (jerk > 7.5 && this.onShakeImpulse) {
      this.onShakeImpulse(dx * 2.2, dy * 2.2, Math.min(1.4, jerk / 16));
    }
  }

  haptic(ms = 14) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch (_) {}
    }
  }
}
