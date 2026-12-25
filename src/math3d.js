/**
 * 零依赖 3D 数学工具（列主序 Mat4、四元数、最短弧 SLERP 与射线逆投影）。
 */

export const DEG2RAD = Math.PI / 180;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function vec3Normalize(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vec3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatConjugate(q) {
  return [-q[0], -q[1], -q[2], q[3]];
}

export function quatMultiply(a, b) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  return [
    ax * bw + aw * bx + ay * bz - az * by,
    ay * bw + aw * by + az * bx - ax * bz,
    az * bw + aw * bz + ax * by - ay * bx,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function quatDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

export function quatAngle(a, b) {
  const d = clamp(Math.abs(quatDot(a, b)), 0, 1);
  return 2 * Math.acos(d);
}

/** 最短弧球面线性插值（处理 dot < 0 避免 0°/360° 翻转跳变）。 */
export function quatSlerp(a, b, t) {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  if (dot > 0.9995) {
    return quatNormalize([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const theta0 = Math.acos(clamp(dot, -1, 1));
  const sinTheta0 = Math.sin(theta0);
  const theta = theta0 * t;
  const s0 = Math.cos(theta) - dot * Math.sin(theta) / sinTheta0;
  const s1 = Math.sin(theta) / sinTheta0;
  return [
    s0 * a[0] + s1 * bx,
    s0 * a[1] + s1 * by,
    s0 * a[2] + s1 * bz,
    s0 * a[3] + s1 * bw,
  ];
}

/** YXZ 顺序欧拉角转四元数（先绕 Y，再绕 X，最后绕 Z）。 */
export function quatFromEulerYXZ(x, y, z) {
  const c1 = Math.cos(x * 0.5), s1 = Math.sin(x * 0.5);
  const c2 = Math.cos(y * 0.5), s2 = Math.sin(y * 0.5);
  const c3 = Math.cos(z * 0.5), s3 = Math.sin(z * 0.5);
  return quatNormalize([
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 - s1 * s2 * c3,
    c1 * c2 * c3 + s1 * s2 * s3,
  ]);
}

/**
 * 将 W3C DeviceOrientationEvent (Z-X'-Y'': alpha 绕 ENU 竖轴 Z, beta 绕设备 X, gamma 绕设备 Y)
 * 严格映射到 WebGL Y-up 右手相机坐标系 (Y=上, X=东, Z=-北)：
 *   q = q_YXZ(beta, alpha, -gamma) * q_x(-PI/2) * q_z(-screenOrient)
 * 数学上等价于 ENU 矩阵 Rz(alpha)*Rx(beta)*Ry(gamma)*Rz(-orient) 经基变换到 WebGL 相机轴。
 * 无论手机竖屏直立 (beta≈90°)、仰视还是俯视，世界 +Y 始终严格对齐真实重力朝上。
 */
const Q_CAM_OFFSET = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];
export function quatFromDeviceEuler(betaRad, alphaRad, gammaRad, screenOrientRad = 0) {
  const safeBeta = Number.isFinite(betaRad) ? betaRad : Math.PI * 0.5;
  const safeAlpha = Number.isFinite(alphaRad) ? alphaRad : 0;
  const safeGamma = Number.isFinite(gammaRad) ? gammaRad : 0;
  const safeOrient = Number.isFinite(screenOrientRad) ? screenOrientRad : 0;
  const qEuler = quatFromEulerYXZ(safeBeta, safeAlpha, -safeGamma);
  const qScreen = [0, 0, -Math.sin(safeOrient * 0.5), Math.cos(safeOrient * 0.5)];
  return quatNormalize(quatMultiply(quatMultiply(qEuler, Q_CAM_OFFSET), qScreen));
}

export function quatRotateVec3(q, v) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const vx = v[0], vy = v[1], vz = v[2];
  const ix = qw * vx + qy * vz - qz * vy;
  const iy = qw * vy + qz * vx - qx * vz;
  const iz = qw * vz + qx * vy - qy * vx;
  const iw = -qx * vx - qy * vy - qz * vz;
  return [
    ix * qw + iw * -qx + iy * -qz - iz * -qy,
    iy * qw + iw * -qy + iz * -qx - ix * -qz,
    iz * qw + iw * -qz + ix * -qy - iy * -qx,
  ];
}

export function mat4Perspective(fovYRad, aspect, near, far) {
  const f = 1 / Math.tan(fovYRad * 0.5);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / Math.max(0.1, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4FromQuat(q) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const out = new Float32Array(16);
  out[0] = 1 - (yy + zz);
  out[1] = xy + wz;
  out[2] = xz - wy;
  out[4] = xy - wz;
  out[5] = 1 - (xx + zz);
  out[6] = yz + wx;
  out[8] = xz + wy;
  out[9] = yz - wx;
  out[10] = 1 - (xx + yy);
  out[15] = 1;
  return out;
}

export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const c = col * 4;
    const b0 = b[c], b1 = b[c + 1], b2 = b[c + 2], b3 = b[c + 3];
    out[c] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function mat4Invert(m) {
  const out = new Float32Array(16);
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-10) return null;
  det = 1 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

function unprojectPoint(ndcX, ndcY, ndcZ, invMat) {
  const x = invMat[0] * ndcX + invMat[4] * ndcY + invMat[8] * ndcZ + invMat[12];
  const y = invMat[1] * ndcX + invMat[5] * ndcY + invMat[9] * ndcZ + invMat[13];
  const z = invMat[2] * ndcX + invMat[6] * ndcY + invMat[10] * ndcZ + invMat[14];
  const w = invMat[3] * ndcX + invMat[7] * ndcY + invMat[11] * ndcZ + invMat[15] || 1;
  return [x / w, y / w, z / w];
}

/** 根据屏幕坐标和逆视图投影矩阵，返回从相机原点出发的世界空间单位射线。 */
export function screenToWorldRay(clientX, clientY, rect, invViewProj) {
  const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  const ndcY = 1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2;
  const nearP = unprojectPoint(ndcX, ndcY, -1, invViewProj);
  const farP = unprojectPoint(ndcX, ndcY, 1, invViewProj);
  return vec3Normalize(farP[0] - nearP[0], farP[1] - nearP[1], farP[2] - nearP[2]);
}
