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

    // Auto-activate by default on devices that don't require an explicit iOS permission prompt
    if (this.supported && !this.needsPermission && (typeof window === 'undefined' || window.isSecureContext !== false)) {
      this._attachListeners();
    }
  }

  async requestAccess() {
    if (!this.supported) return { ok: false, reason: 'unsupported' };
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return { ok: false, reason: 'insecure' };
    }
    try {
      const tasks = [];
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        tasks.push(DeviceOrientationEvent.requestPermission());
      }
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        tasks.push(DeviceMotionEvent.requestPermission());
      }
      if (tasks.length > 0) {
        // Request both in parallel within the SAME synchronous user-gesture turn (fixes iOS Safari!)
        const results = await Promise.allSettled(tasks);
        const granted = results.some((r) => r.status === 'fulfilled' && r.value === 'granted');
        if (!granted) return { ok: false, reason: 'denied' };
      }
      this._attachListeners();
      return { ok: true, reason: 'ok' };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }

  _attachListeners() {
    if (this.active) return;
    window.addEventListener('deviceorientation', this._handleOrientation, true);
    window.addEventListener('devicemotion', this._handleMotion, true);
    this.active = true;
  }

  disable() {
    if (!this.active) return;
    window.removeEventListener('deviceorientation', this._handleOrientation, true);
    window.removeEventListener('devicemotion', this._handleMotion, true);
    this.active = false;
    this.tiltPour01 = 0;
  }

  _handleOrientation(e) {
    if (e.gamma === null || e.gamma === undefined) return;
    // Low-pass filter for smooth natural hand tilt
    this.gamma = this.gamma * 0.72 + e.gamma * 0.28;
    if (e.beta !== null && e.beta !== undefined) {
      this.beta = this.beta * 0.72 + e.beta * 0.28;
    }

    // Orientation-aware tilt axis: in landscape, left/right tilt maps to beta; in portrait, to gamma!
    const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
    const tiltDeg = isLandscape ? this.beta : this.gamma;
    const absTilt = Math.abs(tiltDeg);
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
