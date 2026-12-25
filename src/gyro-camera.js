/**
 * 3DoF 陀螺仪相机控制器：
 * - 兼容 iOS 13+ DeviceOrientationEvent.requestPermission()（需在按钮点击同步调用）
 * - 屏幕横竖屏方向角补偿 + 自适应四元数 SLERP 防抖
 * - 桌面端无陀螺仪时自动降级为指针拖拽旋转视角
 * - Anchor 锚点：保证 3D 场景始终保持重力水平姿态，支持一键「唤回老人」拉回正前方
 */

import {
  DEG2RAD,
  clamp,
  lerp,
  wrapAngle,
  quatAngle,
  quatConjugate,
  quatFromDeviceEuler,
  quatFromEulerYXZ,
  quatRotateVec3,
  quatSlerp,
  mat4FromQuat,
  mat4Perspective,
  mat4Multiply,
  mat4Invert,
} from './math3d.js';

function getScreenOrientRad() {
  const angle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
  return Number(angle) * DEG2RAD;
}

export class GyroCamera {
  constructor(canvas, { onTap = null, onModeChange = null } = {}) {
    this.canvas = canvas;
    this.onTap = onTap;
    this.onModeChange = onModeChange;

    this.fovYRad = 56 * DEG2RAD;
    this.near = 0.08;
    this.far = 25;
    this.aspect = 1;

    // 陀螺仪姿态
    this.hasGyro = false;
    this.gyroListening = false;
    this.gyroAlignedOnce = false;
    this.gyroPermission = 'unknown'; // unknown | granted | denied | unsupported
    this.targetGyroQ = [0, 0, 0, 1];
    this.smoothGyroQ = [0, 0, 0, 1];

    // 桌面拖拽姿态降级
    this.dragYaw = 0;
    this.dragPitch = 0;
    this.targetDragYaw = 0;
    this.targetDragPitch = 0;

    // 当前生效的相机世界四元数与 Anchor 空间偏移（绕 Y 旋转 + 高度偏移）
    this.camQ = [0, 0, 0, 1];
    this.anchorYaw = 0;
    this.targetAnchorYaw = 0;
    this.anchorY = 0;
    this.targetAnchorY = 0;

    // 矩阵缓存
    this.viewMat = new Float32Array(16);
    this.projMat = new Float32Array(16);
    this.viewProjMat = new Float32Array(16);
    this.invViewProjMat = new Float32Array(16);

    // 指针拖拽/点击识别状态
    this._pointerId = null;
    this._downX = 0;
    this._downY = 0;
    this._lastX = 0;
    this._lastY = 0;
    this._moved = false;

    this._onOrientation = this._handleOrientation.bind(this);
    this._onScreenOrientChange = () => {
      // 屏幕旋转切换后若已有有效陀螺仪读数，下一帧会自动应用新的 screen.orientation.angle
      if (this._lastRawEuler) {
        const { alpha, beta, gamma } = this._lastRawEuler;
        this.targetGyroQ = quatFromDeviceEuler(beta, alpha, gamma, getScreenOrientRad());
      }
    };
    this._lastRawEuler = null;
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);

    canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('orientationchange', this._onScreenOrientChange);
    window.screen?.orientation?.addEventListener?.('change', this._onScreenOrientChange);

    // 若设备无需 iOS 授权（如 Android Chrome），直接挂载监听以便自动激活陀螺仪
    if (
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission !== 'function'
    ) {
      this._startListening();
    }

    this.updateMatrices();
  }

  /**
   * 必须在用户点击按钮事件中第一时间同步触发！
   * 切勿在调用此函数前 await getUserMedia()，否则 iOS 瞬时激活令牌会失效。
   */
  requestPermissionFromUserGesture() {
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      this.gyroPermission = 'unsupported';
      return Promise.resolve('unsupported');
    }
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        return window.DeviceOrientationEvent.requestPermission()
          .then((state) => {
            this.gyroPermission = state === 'granted' ? 'granted' : 'denied';
            if (state === 'granted') {
              this._startListening();
            }
            return this.gyroPermission;
          })
          .catch(() => {
            this.gyroPermission = 'denied';
            return 'denied';
          });
      } catch {
        this.gyroPermission = 'denied';
        return Promise.resolve('denied');
      }
    }
    this.gyroPermission = 'granted';
    this._startListening();
    return Promise.resolve('granted');
  }

  _startListening() {
    if (this.gyroListening) return;
    this.gyroListening = true;
    window.addEventListener('deviceorientation', this._onOrientation, true);
  }

  _handleOrientation(e) {
    // 桌面浏览器常触发 alpha/beta/gamma 全为 null 的空事件
    if (e.alpha === null && e.beta === null && e.gamma === null) return;
    const alpha = (Number.isFinite(e.alpha) ? e.alpha : 0) * DEG2RAD;
    const beta = (Number.isFinite(e.beta) ? e.beta : 90) * DEG2RAD;
    const gamma = (Number.isFinite(e.gamma) ? e.gamma : 0) * DEG2RAD;
    const orient = getScreenOrientRad();
    this._lastRawEuler = {
      alpha,
      beta,
      gamma,
      alphaDeg: e.alpha,
      betaDeg: e.beta,
      gammaDeg: e.gamma,
      orientDeg: orient / DEG2RAD,
    };

    const q = quatFromDeviceEuler(beta, alpha, gamma, orient);
    this.targetGyroQ = q;

    if (!this.hasGyro) {
      this.hasGyro = true;
      this.smoothGyroQ = q.slice();
      this.camQ = q.slice();
      this.gyroPermission = 'granted';
      if (!this.gyroAlignedOnce) {
        this.gyroAlignedOnce = true;
        this.recenter(true);
      }
      this.onModeChange?.('gyro');
    }
  }

  _handlePointerDown(e) {
    if (this._pointerId !== null) return;
    this._pointerId = e.pointerId;
    this._downX = e.clientX;
    this._downY = e.clientY;
    this._lastX = e.clientX;
    this._lastY = e.clientY;
    this._moved = false;
  }

  _handlePointerMove(e) {
    if (e.pointerId !== this._pointerId) return;
    const totalDist = Math.hypot(e.clientX - this._downX, e.clientY - this._downY);
    if (totalDist > 6) this._moved = true;

    const dx = e.clientX - this._lastX;
    const dy = e.clientY - this._lastY;
    this._lastX = e.clientX;
    this._lastY = e.clientY;

    if (this._moved && !this.hasGyro) {
      const sensitivity = 0.0048;
      this.targetDragYaw = wrapAngle(this.targetDragYaw + dx * sensitivity);
      this.targetDragPitch = clamp(this.targetDragPitch + dy * sensitivity, -1.05, 1.05);
    }
  }

  _handlePointerUp(e) {
    if (e.pointerId !== this._pointerId) return;
    const wasTap = !this._moved;
    const clientX = e.clientX;
    const clientY = e.clientY;
    this._pointerId = null;
    this._moved = false;

    if (wasTap && this.onTap) {
      this.onTap(clientX, clientY);
    }
  }

  /** 仅重置水平朝向（Yaw）把圣诞老人拉回正前方，严格保持重力水平面 anchorY = 0 不变。 */
  recenter(immediate = false) {
    if (this.hasGyro) {
      const camFwd = quatRotateVec3(this.smoothGyroQ, [0, 0, -1]);
      let dirX = camFwd[0];
      let dirZ = camFwd[2];
      let horizLen = Math.hypot(dirX, dirZ);
      // 垂直仰拍/俯拍时退化使用相机 up 在水平面的投影（俯视取 +up，仰视取 -up），避免方位角跳变
      if (horizLen < 0.14) {
        const camUp = quatRotateVec3(this.smoothGyroQ, [0, 1, 0]);
        const sign = camFwd[1] > 0 ? -1 : 1;
        dirX = sign * camUp[0];
        dirZ = sign * camUp[2];
        horizLen = Math.hypot(dirX, dirZ) || 1;
      }
      const yaw = Math.atan2(-dirX / horizLen, -dirZ / horizLen);
      this.targetAnchorYaw = yaw;
      this.targetAnchorY = 0;
      if (immediate) {
        this.anchorYaw = yaw;
        this.anchorY = 0;
      }
    } else {
      this.targetDragYaw = 0;
      this.targetDragPitch = 0;
      this.targetAnchorYaw = 0;
      this.targetAnchorY = 0;
      if (immediate) {
        this.dragYaw = 0;
        this.dragPitch = 0;
        this.anchorYaw = 0;
        this.anchorY = 0;
      }
    }
  }

  getDebugState() {
    const camFwd = quatRotateVec3(this.camQ, [0, 0, -1]);
    const camUp = quatRotateVec3(this.camQ, [0, 1, 0]);
    return {
      hasGyro: this.hasGyro,
      permission: this.gyroPermission,
      anchorYawDeg: Number((this.anchorYaw / DEG2RAD).toFixed(1)),
      anchorY: Number(this.anchorY.toFixed(3)),
      rawEuler: this._lastRawEuler
        ? {
            alpha: this._lastRawEuler.alphaDeg,
            beta: this._lastRawEuler.betaDeg,
            gamma: this._lastRawEuler.gammaDeg,
            orient: this._lastRawEuler.orientDeg,
          }
        : null,
      camFwd: camFwd.map((v) => Number(v.toFixed(3))),
      camUp: camUp.map((v) => Number(v.toFixed(3))),
    };
  }

  /** 桌面拖拽水平视角重置时保持平滑。 */
  setAspect(width, height) {
    this.aspect = Math.max(0.2, width / Math.max(1, height));
  }

  update(dt) {
    const safeDt = clamp(dt, 0.001, 0.1);

    if (this.hasGyro) {
      const angDiff = quatAngle(this.smoothGyroQ, this.targetGyroQ);
      // 自适应防抖：静止微颤强滤波 (tau=0.14s)，主动转头跟手 (tau=0.048s)
      const k = clamp((angDiff - 0.006) / 0.032, 0, 1);
      const tau = lerp(0.14, 0.048, k);
      const alpha = 1 - Math.exp(-safeDt / tau);
      this.smoothGyroQ = quatSlerp(this.smoothGyroQ, this.targetGyroQ, alpha);
      this.camQ = this.smoothGyroQ;
    } else {
      const dragAlpha = 1 - Math.exp(-safeDt / 0.075);
      this.dragYaw += wrapAngle(this.targetDragYaw - this.dragYaw) * dragAlpha;
      this.dragPitch = lerp(this.dragPitch, this.targetDragPitch, dragAlpha);
      this.camQ = quatFromEulerYXZ(this.dragPitch, this.dragYaw, 0);
    }

    const anchorAlpha = 1 - Math.exp(-safeDt / 0.09);
    this.anchorYaw = wrapAngle(this.anchorYaw + wrapAngle(this.targetAnchorYaw - this.anchorYaw) * anchorAlpha);
    this.anchorY = lerp(this.anchorY, this.targetAnchorY, anchorAlpha);

    this.updateMatrices();
  }

  updateMatrices() {
    this.projMat = mat4Perspective(this.fovYRad, this.aspect, this.near, this.far);
    this.viewMat = mat4FromQuat(quatConjugate(this.camQ));
    this.viewProjMat = mat4Multiply(this.projMat, this.viewMat);
    this.invViewProjMat = mat4Invert(this.viewProjMat) || this.viewProjMat;
  }

  /** 获取相机当前世界朝前单位向量。 */
  getForward() {
    return quatRotateVec3(this.camQ, [0, 0, -1]);
  }

  /**
   * 获取相机当前在 Anchor 局部空间中的水平正前方单位向量 [fx, fz]。
   * 垂直俯拍/仰拍时退化使用 up 在水平面的投影，确保 360° 视野感知始终稳定。
   */
  getForwardLocalXZ() {
    const camFwd = quatRotateVec3(this.camQ, [0, 0, -1]);
    let wx = camFwd[0];
    let wz = camFwd[2];
    if (Math.hypot(wx, wz) < 0.14) {
      const camUp = quatRotateVec3(this.camQ, [0, 1, 0]);
      const sign = camFwd[1] > 0 ? -1 : 1;
      wx = sign * camUp[0];
      wz = sign * camUp[2];
    }
    const local = this.worldToAnchorPos(wx, 0, wz);
    const len = Math.hypot(local[0], local[2]) || 1;
    return [local[0] / len, local[2] / len];
  }

  /** Anchor 局部坐标 → 世界坐标。 */
  anchorToWorldPos(lx, ly, lz) {
    const c = Math.cos(this.anchorYaw);
    const s = Math.sin(this.anchorYaw);
    return [c * lx + s * lz, ly + this.anchorY, -s * lx + c * lz];
  }

  /** 世界坐标 → Anchor 局部坐标。 */
  worldToAnchorPos(wx, wy, wz) {
    const c = Math.cos(this.anchorYaw);
    const s = Math.sin(this.anchorYaw);
    return [c * wx - s * wz, wy - this.anchorY, s * wx + c * wz];
  }

  /** Anchor 局部方向向量 → 世界方向向量。 */
  anchorToWorldDir(dx, dy, dz) {
    const c = Math.cos(this.anchorYaw);
    const s = Math.sin(this.anchorYaw);
    return [c * dx + s * dz, dy, -s * dx + c * dz];
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('orientationchange', this._onScreenOrientChange);
    window.screen?.orientation?.removeEventListener?.('change', this._onScreenOrientChange);
    if (this.gyroListening) {
      window.removeEventListener('deviceorientation', this._onOrientation, true);
      this.gyroListening = false;
    }
  }
}
