/**
 * 「圣诞老人飞进房间」360° 飞行逻辑与粒子状态机：
 * - 360° 环形水域（半径 1.6m–3.2m，高度 y: +0.2m ~ +1.0m），0.95m 防撞气泡（绝不穿模怼脸）
 * - 开场躲藏：点击「开启实景」后刷新在侧后方视野外；用户转头发现或超过 6s 自动大弧线飞入镜头前上方
 * - 点击圣诞老人：星光炸开 + 空投发光 3D 礼盒，缓缓飘落并悬浮在镜头正前方约 1.4m 处旋转
 * - 点击礼盒：砰地炸开漫天金色星尘与雪花，回调弹出圣诞惊喜贺卡
 * - 粒子系统：缓慢飘落的 360° 白色雪花 + 暖金色星尘 + 雪橇金尘拖尾 + 爆裂星光
 */

import { DEG2RAD, clamp, lerp, wrapAngle } from './math3d.js';

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const expApproach = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / Math.max(0.005, tau)));

export const SANTA_ARENA = {
  minRadius: 1.60,
  bubbleRadius: 1.05,
  hardMinRadius: 1.08,
  maxRadius: 3.20,
  yMin: 0.20,
  yMax: 1.00,
};

export const SANTA_VISUAL_SCALE_PORTRAIT = 0.78;
export const SANTA_VISUAL_SCALE_LANDSCAPE = 0.94;

const CONFETTI_COLORS = [
  [0.90, 0.22, 0.26], // 圣诞红
  [1.00, 0.79, 0.22], // 暖金色
  [0.18, 0.66, 0.42], // 松枝绿
  [1.00, 0.96, 0.85], // 奶油白
  [0.96, 0.49, 0.34], // 糖果珊瑚
  [0.46, 0.76, 0.96], // 冰晶蓝
];

function normalizeXZ(fx, fz) {
  const len = Math.hypot(fx, fz);
  return len < 1e-4 ? [0, -1] : [fx / len, fz / len];
}

function rotateXZ(dir, angleRad) {
  const c = Math.cos(angleRad), s = Math.sin(angleRad);
  return [c * dir[0] + s * dir[1], -s * dir[0] + c * dir[1]];
}

function clampToSantaArena(x, y, z) {
  const r = Math.hypot(x, z);
  let ox = x, oz = z;
  if (r < 1e-4) {
    ox = 0; oz = -SANTA_ARENA.minRadius;
  } else if (r < SANTA_ARENA.minRadius) {
    const s = SANTA_ARENA.minRadius / r;
    ox *= s; oz *= s;
  } else if (r > SANTA_ARENA.maxRadius) {
    const s = SANTA_ARENA.maxRadius / r;
    ox *= s; oz *= s;
  }
  return { x: ox, y: clamp(y, SANTA_ARENA.yMin, SANTA_ARENA.yMax), z: oz };
}

function createSnowflake(randomY = true) {
  const ang = Math.random() * Math.PI * 2;
  const r = lerp(1.05, 3.65, Math.sqrt(Math.random()));
  const x = Math.cos(ang) * r;
  const z = Math.sin(ang) * r;
  return {
    kind: 'snow',
    x,
    y: randomY ? lerp(-1.15, 1.75, Math.random()) : 1.75 + Math.random() * 0.35,
    z,
    vx: 0,
    vy: -(0.14 + Math.random() * 0.14),
    vz: 0,
    size: 0.017 + Math.random() * 0.019,
    alpha: 0.56 + Math.random() * 0.34,
    phase: Math.random() * Math.PI * 2,
    swayAmp: 0.12 + Math.random() * 0.12,
    swayFreq: 0.7 + Math.random() * 0.7,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 1.4,
    transient: false,
    age: 0,
    maxAge: Infinity,
  };
}

function createStardust(randomY = true) {
  const ang = Math.random() * Math.PI * 2;
  const r = lerp(1.10, 3.35, Math.sqrt(Math.random()));
  const x = Math.cos(ang) * r;
  const z = Math.sin(ang) * r;
  return {
    kind: 'gold',
    x,
    y: randomY ? lerp(-0.95, 1.45, Math.random()) : -0.95 - Math.random() * 0.25,
    z,
    vx: 0,
    vy: 0.04 + Math.random() * 0.055,
    vz: 0,
    size: 0.015 + Math.random() * 0.017,
    alpha: 0.52 + Math.random() * 0.34,
    phase: Math.random() * Math.PI * 2,
    swayAmp: 0.10 + Math.random() * 0.10,
    swayFreq: 0.8 + Math.random() * 0.8,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 1.8,
    transient: false,
    age: 0,
    maxAge: Infinity,
  };
}

export function createSantaSceneState() {
  const snowflakes = Array.from({ length: 58 }, () => createSnowflake(true));
  const stardust = Array.from({ length: 30 }, () => createStardust(true));

  return {
    clock: 0,
    camFwdXZ: [0, -1],
    trailTimer: 0,

    // 圣诞老人雪橇状态机：idle_front | hidden_wait | fly_in_front | spotted_approach | orbit_360
    santa: {
      mode: 'idle_front',
      x: -0.18,
      y: 0.04,
      z: -2.42,
      yaw: 0.12,
      pitch: 0,
      roll: 0,
      wiggleRoll: 0,
      wigglePitch: 0,
      scaleMult: 1.0,
      bounceAge: -1,
      bounceDuration: 0.68,
      speed: 0.34,
      yawRate: 0,
      orbitAngle: -Math.PI * 0.5,
      orbitDir: 1,
      orbitRadius: 2.25,
      targetY: 0.46,
      goal: { x: 0.4, y: 0.44, z: -2.0 },
      hiddenElapsed: 0,
      spottedTime: 0,
      spottedOnce: false,
      spotHold: 0,
      bobPhase: 0,
      inView: true,
      hasDroppedGift: false,
      cooldownDrop: 0,
      length: 0.98,
      bounds: { center: [0, 0, 0], radius: 0.62, halfExtents: [0.50, 0.35, 0.20] },
    },

    // 空投礼盒状态：none | dropping | hovering | opening | opened
    gift: {
      state: 'none',
      giftDef: null,
      x: 0,
      y: 0,
      z: -1.4,
      startX: 0,
      startY: 0,
      startZ: -1.4,
      targetX: 0,
      targetY: 0,
      targetZ: -1.4,
      yaw: 0,
      scale: 0,
      age: 0,
      openAge: 0,
      bobPhase: 0,
      glowPulse: 0,
    },

    ambientParticles: [...snowflakes, ...stardust],
    burstParticles: [],
  };
}

/** 发射一簇金色星尘、彩带与雪花爆裂粒子。 */
export function emitStarBurst(
  scene,
  center,
  { count = 48, speedMin = 0.35, speedMax = 1.25, snowRatio = 0.24, confettiRatio = 0, maxParticles = 420 } = {}
) {
  for (let i = 0; i < count; i++) {
    if (scene.burstParticles.length >= maxParticles) scene.burstParticles.shift();
    const roll = Math.random();
    let kind = 'gold';
    if (roll < confettiRatio) kind = 'confetti';
    else if (roll < confettiRatio + snowRatio) kind = 'snow';

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const spd = lerp(speedMin, speedMax, Math.random());
    const isConfetti = kind === 'confetti';
    scene.burstParticles.push({
      kind,
      color: isConfetti ? CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] : null,
      x: center[0] + (Math.random() - 0.5) * 0.10,
      y: center[1] + (Math.random() - 0.5) * 0.10,
      z: center[2] + (Math.random() - 0.5) * 0.10,
      vx: Math.sin(phi) * Math.cos(theta) * spd * (isConfetti ? 1.12 : 1.0),
      vy: Math.cos(phi) * spd * 0.85 + (isConfetti ? 0.58 : 0.26),
      vz: Math.sin(phi) * Math.sin(theta) * spd * (isConfetti ? 1.12 : 1.0),
      size: isConfetti
        ? (0.026 + Math.random() * 0.020)
        : kind === 'snow'
          ? (0.018 + Math.random() * 0.020)
          : (0.022 + Math.random() * 0.026),
      alpha: isConfetti ? 0.96 : kind === 'snow' ? 0.90 : 0.98,
      spin: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * (isConfetti ? 9.5 : 5.2),
      flutterFreq: 4.5 + Math.random() * 5.0,
      phase: Math.random() * Math.PI * 2,
      age: 0,
      maxAge: isConfetti ? (1.85 + Math.random() * 1.15) : (1.25 + Math.random() * 1.05),
    });
  }
}

/** 触发圣诞老人欢快的 Q 弹缩放与摇晃反馈。 */
export function triggerSantaBounce(scene) {
  scene.santa.bounceAge = 0;
  emitStarBurst(scene, [scene.santa.x, scene.santa.y + 0.06, scene.santa.z], {
    count: 28,
    speedMin: 0.28,
    speedMax: 0.95,
    snowRatio: 0.15,
    confettiRatio: 0.18,
  });
}

/** 开始「满屋子找圣诞老人」：把圣诞老人藏到用户侧后方视野外。 */
export function startHideAndSeek(scene, camFwdXZ = [0, -1]) {
  const fwd = normalizeXZ(camFwdXZ[0], camFwdXZ[1]);
  const side = Math.random() < 0.5 ? -1 : 1;
  const hideDeg = lerp(128, 158, Math.random()); // 肯定在当前手机屏幕视野之外
  const dir = rotateXZ(fwd, -side * hideDeg * DEG2RAD);
  const r = lerp(2.25, 2.75, Math.random());
  const y = lerp(0.46, 0.72, Math.random());
  const santa = scene.santa;

  santa.mode = 'hidden_wait';
  santa.x = dir[0] * r;
  santa.y = y;
  santa.z = dir[1] * r;
  santa.orbitAngle = Math.atan2(santa.z, santa.x);
  santa.orbitDir = -side; // 轻轻环绕
  santa.orbitRadius = r;
  santa.targetY = y;
  santa.yaw = santa.orbitAngle + santa.orbitDir * Math.PI * 0.5;
  santa.speed = 0.24;
  santa.hiddenElapsed = 0;
  santa.spotHold = 0;
  santa.spottedOnce = false;
  santa.inView = false;
  santa.hasDroppedGift = false;
  santa.cooldownDrop = 0;
}

/** 将圣诞老人以柔和弧线唤回当前镜头正前方上方。 */
export function recallSantaToFront(scene, camFwdXZ = [0, -1], { mode = 'fly_in_front' } = {}) {
  const fwd = normalizeXZ(camFwdXZ[0], camFwdXZ[1]);
  const santa = scene.santa;
  const dist = 1.95;
  const target = clampToSantaArena(fwd[0] * dist, 0.44, fwd[1] * dist);
  santa.mode = mode;
  santa.goal = target;
  santa.orbitRadius = dist;
  santa.targetY = 0.44;
  santa.hiddenElapsed = 0;
}

/** 在圣诞老人下方空投发光 3D 礼盒（携带本次抽中的礼物配色定义），飘落并悬浮在用户镜头正前方 ~1.4m。 */
export function dropGiftFromSanta(scene, camFwdXZ = [0, -1], camWorldY = 0, giftDef = null) {
  const fwd = normalizeXZ(camFwdXZ[0], camFwdXZ[1]);
  const santa = scene.santa;
  const gift = scene.gift;

  // 触发 Q 弹摇晃反馈 + 金色星光彩带炸开
  triggerSantaBounce(scene);
  emitStarBurst(scene, [santa.x, santa.y, santa.z], {
    count: 52,
    speedMin: 0.42,
    speedMax: 1.32,
    snowRatio: 0.18,
    confettiRatio: 0.20,
  });

  const targetDist = 1.40;
  gift.state = 'dropping';
  gift.giftDef = giftDef;
  gift.startX = santa.x;
  gift.startY = santa.y - 0.18;
  gift.startZ = santa.z;
  gift.x = gift.startX;
  gift.y = gift.startY;
  gift.z = gift.startZ;
  gift.targetX = fwd[0] * targetDist;
  gift.targetY = clamp(camWorldY + 0.02, -0.18, 0.28);
  gift.targetZ = fwd[1] * targetDist;
  gift.yaw = Math.atan2(-fwd[0], -fwd[1]);
  gift.scale = 0.50;
  gift.age = 0;
  gift.openAge = 0;
  gift.glowPulse = 1.0;

  santa.hasDroppedGift = true;
  santa.cooldownDrop = 0.35;
  // 空投完礼盒后缓缓绕去上空继续轻盈盘旋
  santa.mode = 'orbit_360';
  santa.orbitRadius = 2.40;
  santa.targetY = 0.62;
}

/** 点击拆开悬浮的礼盒，触发漫天金色星光、彩带与雪花爆发（隐藏款加倍特效）。 */
export function openGiftBox(scene) {
  const gift = scene.gift;
  if (gift.state !== 'hovering' && gift.state !== 'dropping') return false;
  gift.state = 'opening';
  gift.openAge = 0;
  const mult = gift.giftDef?.burstMult || 1.0;
  const isSecret = Boolean(gift.giftDef?.isSecret);
  emitStarBurst(scene, [gift.x, gift.y, gift.z], {
    count: Math.round(150 * mult),
    speedMin: isSecret ? 0.62 : 0.55,
    speedMax: isSecret ? 2.55 : 2.25,
    snowRatio: isSecret ? 0.14 : 0.22,
    confettiRatio: isSecret ? 0.42 : 0.38,
    maxParticles: isSecret ? 560 : 420,
  });
  return true;
}

/** 射线与 3D 球体最小距离检测，返回命中距离 t 或 null（点击判定宽松友好）。 */
export function rayHitSphere(rayOrigin, rayDir, center, radius) {
  const ox = center[0] - rayOrigin[0];
  const oy = center[1] - rayOrigin[1];
  const oz = center[2] - rayOrigin[2];
  const proj = ox * rayDir[0] + oy * rayDir[1] + oz * rayDir[2];
  if (proj < 0.2) return null;
  const distSq = ox * ox + oy * oy + oz * oz - proj * proj;
  if (distSq <= radius * radius) return proj;
  return null;
}

export function updateSantaScene(scene, dt, camFwdXZ = [0, -1], callbacks = {}) {
  const safeDt = clamp(dt, 0.001, 0.06);
  scene.clock += safeDt;
  const fwd = normalizeXZ(camFwdXZ[0], camFwdXZ[1]);
  scene.camFwdXZ = fwd;

  const s = scene.santa;
  const g = scene.gift;
  s.cooldownDrop = Math.max(0, s.cooldownDrop - safeDt);

  // 1. 视角检测（判断圣诞老人是否进入镜头视野中心 ±32°）
  const rSanta = Math.hypot(s.x, s.z) || 0.001;
  const cosToCam = (s.x * fwd[0] + s.z * fwd[1]) / rSanta;
  s.inView = cosToCam >= Math.cos(34 * DEG2RAD);

  if (s.mode === 'hidden_wait') {
    s.hiddenElapsed += safeDt;
    if (cosToCam >= Math.cos(33 * DEG2RAD)) {
      s.spotHold += safeDt;
      if (s.spotHold >= 0.08) {
        s.spottedOnce = true;
        s.spottedTime = scene.clock;
        recallSantaToFront(scene, fwd, { mode: 'spotted_approach' });
        callbacks.onSantaSpotted?.('found');
      }
    } else {
      s.spotHold = Math.max(0, s.spotHold - safeDt * 2);
    }

    // 超过 6 秒用户还没转身找到，自动大弧线飞入镜头前上方（防冷场）
    if (s.mode === 'hidden_wait' && s.hiddenElapsed >= 6.0) {
      s.spottedOnce = true;
      recallSantaToFront(scene, fwd, { mode: 'fly_in_front' });
      callbacks.onSantaSpotted?.('timeout');
    }
  }

  // 2. 更新圣诞老人雪橇的 360° 灵动飞行（波浪起伏 + 转弯侧倾 + Q 弹反馈）
  s.bobPhase += safeDt * 1.95;
  const breathY = Math.sin(s.bobPhase * 1.15) * 0.125 + Math.sin(s.bobPhase * 0.52) * 0.045;
  const gallopPitch = Math.cos(s.bobPhase * 1.15) * 0.055;

  if (s.bounceAge >= 0) {
    s.bounceAge += safeDt;
    const bt = s.bounceAge / s.bounceDuration;
    if (bt >= 1) {
      s.bounceAge = -1;
      s.scaleMult = 1.0;
      s.wiggleRoll = 0;
      s.wigglePitch = 0;
    } else {
      const env = Math.exp(-bt * 3.1);
      s.scaleMult = 1.0 + Math.sin(bt * Math.PI * 3.5) * 0.22 * env;
      s.wiggleRoll = Math.sin(bt * Math.PI * 5.0) * 0.28 * env;
      s.wigglePitch = Math.sin(bt * Math.PI * 2.5) * 0.16 * env;
    }
  } else {
    s.scaleMult = expApproach(s.scaleMult, 1.0, safeDt, 0.12);
    s.wiggleRoll = expApproach(s.wiggleRoll, 0, safeDt, 0.12);
    s.wigglePitch = expApproach(s.wigglePitch, 0, safeDt, 0.12);
  }

  let desiredX = s.x;
  let desiredY = s.targetY + breathY;
  let desiredZ = s.z;
  let desiredSpeed = 0.38;

  if (s.mode === 'idle_front') {
    // 桌面初始浅景下，开屏即在气泡下方轻盈宽幅 8 字形起伏飞翔
    const t = scene.clock * 0.44;
    desiredX = Math.sin(t) * 0.62;
    desiredY = 0.05 + Math.sin(t * 1.9) * 0.15 + breathY * 0.78;
    desiredZ = -2.42 + Math.sin(t * 2.0) * 0.28;
    desiredSpeed = 0.36;
  } else if (s.mode === 'hidden_wait') {
    // 侧后方柔和盘旋等待被发现
    s.orbitAngle += s.orbitDir * safeDt * 0.13;
    desiredX = Math.cos(s.orbitAngle) * s.orbitRadius;
    desiredZ = Math.sin(s.orbitAngle) * s.orbitRadius;
    desiredY = s.targetY + breathY;
    desiredSpeed = 0.28;
  } else if (s.mode === 'spotted_approach' || s.mode === 'fly_in_front') {
    // 弧线飞往镜头前上方展示位
    const targetDist = 1.92;
    const goalX = fwd[0] * targetDist;
    const goalZ = fwd[1] * targetDist;
    desiredX = goalX;
    desiredZ = goalZ;
    desiredY = 0.44 + breathY;
    const dGoal = Math.hypot(goalX - s.x, goalZ - s.z);
    desiredSpeed = clamp(0.38 + dGoal * 0.46, 0.32, 1.05);

    if (dGoal < 0.32) {
      s.mode = 'orbit_360';
      s.orbitAngle = Math.atan2(s.z, s.x);
      s.orbitRadius = 2.08;
      s.targetY = 0.48;
    }
  } else {
    // 360° 环形水域优雅盘旋（r ∈ [1.6m, 3.2m], y ∈ [+0.2m, +1.0m]）
    const orbitSpeed = 0.42;
    const angVel = orbitSpeed / Math.max(1.6, s.orbitRadius);
    s.orbitAngle += s.orbitDir * angVel * safeDt;
    const waveR = Math.sin(scene.clock * 0.36) * 0.48;
    const targetR = clamp(s.orbitRadius + waveR, SANTA_ARENA.minRadius + 0.1, SANTA_ARENA.maxRadius - 0.15);
    const waveY = Math.sin(scene.clock * 0.48) * 0.26;
    desiredX = Math.cos(s.orbitAngle) * targetR;
    desiredZ = Math.sin(s.orbitAngle) * targetR;
    desiredY = clamp(s.targetY + waveY + breathY, SANTA_ARENA.yMin + 0.04, SANTA_ARENA.yMax - 0.04);
    desiredSpeed = orbitSpeed;
  }

  let dx = desiredX - s.x;
  let dy = desiredY - s.y;
  let dz = desiredZ - s.z;
  const distGoal = Math.hypot(dx, dy, dz) || 0.001;

  // 防撞气泡：靠近原点 < 1.38m 时顺切向滑开，绝不怼脸穿模
  const rNow = Math.hypot(s.x, s.z) || 0.001;
  let tx = dx / distGoal;
  let tz = dz / distGoal;
  if (rNow < 1.48) {
    const rnX = s.x / rNow;
    const rnZ = s.z / rNow;
    const side = s.orbitDir || 1;
    const tanX = -side * rnZ;
    const tanZ = side * rnX;
    const push = smooth(1.48, SANTA_ARENA.bubbleRadius, rNow);
    tx += rnX * push * 2.4 + tanX * push * 2.2;
    tz += rnZ * push * 2.4 + tanZ * push * 2.2;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
  }

  const desiredYaw = Math.atan2(tz, tx);
  const yawErr = wrapAngle(desiredYaw - s.yaw);
  const yawTarget = clamp(yawErr * 2.6, -2.2, 2.2);
  s.yawRate = expApproach(s.yawRate, yawTarget, safeDt, 0.18);
  s.yaw = wrapAngle(s.yaw + s.yawRate * safeDt);
  // 转弯时雪橇自然灵动侧倾（bank）
  s.roll = expApproach(s.roll, clamp(-s.yawRate * 0.36, -0.34, 0.34), safeDt, 0.20);

  const actualSpeed = s.mode === 'orbit_360' || s.mode === 'hidden_wait'
    ? desiredSpeed
    : Math.min(desiredSpeed, Math.max(0.14, distGoal * 1.2));
  s.speed = expApproach(s.speed, actualSpeed, safeDt, 0.25);

  const prevY = s.y;
  s.x += Math.cos(s.yaw) * s.speed * safeDt;
  s.z += Math.sin(s.yaw) * s.speed * safeDt;
  const clampedTargetY = s.mode === 'idle_front'
    ? clamp(desiredY, -0.32, 0.82)
    : clamp(desiredY, SANTA_ARENA.yMin, SANTA_ARENA.yMax);
  s.y = expApproach(s.y, clampedTargetY, safeDt, 0.36);
  const vy = (s.y - prevY) / safeDt;
  s.pitch = expApproach(s.pitch, clamp(vy * 0.55 + gallopPitch, -0.24, 0.26), safeDt, 0.22);

  // 刚性防撞与外环边界保护
  const rAfter = Math.hypot(s.x, s.z);
  if (rAfter < SANTA_ARENA.hardMinRadius) {
    const k = SANTA_ARENA.hardMinRadius / Math.max(1e-4, rAfter);
    s.x *= k; s.z *= k;
  } else if (rAfter > SANTA_ARENA.maxRadius + 0.15) {
    const k = (SANTA_ARENA.maxRadius + 0.15) / rAfter;
    s.x *= k; s.z *= k;
  }

  // 雪橇持续金色魔法星尘尾迹（双股流光星芒，尾迹更明显连贯）
  scene.trailTimer -= safeDt;
  if (scene.trailTimer <= 0) {
    scene.trailTimer = 0.032;
    const fx = Math.cos(s.yaw);
    const fz = Math.sin(s.yaw);
    const rx = -fz;
    const rz = fx;
    for (let k = 0; k < 2; k++) {
      if (scene.burstParticles.length >= 420) scene.burstParticles.shift();
      const side = (k === 0 ? -1 : 1) * (0.06 + Math.random() * 0.08);
      const back = 0.34 + Math.random() * 0.18;
      const isGold = k === 0 || Math.random() < 0.78;
      scene.burstParticles.push({
        kind: isGold ? 'gold' : 'snow',
        x: s.x - fx * back + rx * side + (Math.random() - 0.5) * 0.06,
        y: s.y - 0.16 + (Math.random() - 0.5) * 0.14,
        z: s.z - fz * back + rz * side + (Math.random() - 0.5) * 0.06,
        vx: -fx * (0.14 + Math.random() * 0.16) + (Math.random() - 0.5) * 0.10,
        vy: -0.04 - Math.random() * 0.09,
        vz: -fz * (0.14 + Math.random() * 0.16) + (Math.random() - 0.5) * 0.10,
        size: isGold ? (0.020 + Math.random() * 0.024) : (0.015 + Math.random() * 0.014),
        alpha: isGold ? (0.86 + Math.random() * 0.14) : 0.76,
        spin: Math.random() * Math.PI * 2,
        spinSpeed: (Math.random() - 0.5) * 3.8,
        age: 0,
        maxAge: 1.05 + Math.random() * 0.90,
      });
    }
  }

  // 3. 更新空投礼盒
  if (g.state === 'dropping') {
    g.age += safeDt;
    const dur = 1.35;
    const t = clamp(g.age / dur, 0, 1);
    // 丝滑缓出 + 轻柔弧线下落
    const ease = 1 - Math.pow(1 - t, 3);
    const arcY = Math.sin(t * Math.PI) * 0.24;
    g.x = lerp(g.startX, g.targetX, ease);
    g.z = lerp(g.startZ, g.targetZ, ease);
    g.y = lerp(g.startY, g.targetY, ease) + arcY;
    g.scale = lerp(0.50, 0.82, ease);
    g.yaw += safeDt * 1.35;
    g.glowPulse = 0.75 + 0.25 * Math.sin(scene.clock * 5.0);
    if (t >= 1) {
      g.state = 'hovering';
      g.bobPhase = 0;
      emitStarBurst(scene, [g.x, g.y, g.z], { count: 22, speedMin: 0.18, speedMax: 0.55, snowRatio: 0.2 });
      callbacks.onGiftLanded?.();
    }
  } else if (g.state === 'hovering') {
    g.bobPhase += safeDt * 2.1;
    // 保持柔和悬浮旋转在镜头正前方 ~1.4m
    g.y = g.targetY + Math.sin(g.bobPhase) * 0.055;
    g.yaw += safeDt * 0.72;
    g.scale = 0.82 + Math.sin(g.bobPhase * 1.5) * 0.030;
    g.glowPulse = 0.72 + 0.28 * Math.sin(scene.clock * 3.8);
  } else if (g.state === 'opening') {
    g.openAge += safeDt;
    const t = clamp(g.openAge / 0.42, 0, 1);
    g.scale = 0.82 + Math.sin(t * Math.PI) * 0.46 - t * 0.78;
    g.yaw += safeDt * 8.5;
    g.glowPulse = 1.55 * (1 - t);
    if (t >= 1) {
      g.state = 'opened';
      g.scale = 0;
      callbacks.onGiftOpened?.();
    }
  }

  // 4. 更新环境雪花与暖金色星尘
  for (let i = 0; i < scene.ambientParticles.length; i++) {
    const p = scene.ambientParticles[i];
    p.age += safeDt;
    p.spin += p.spinSpeed * safeDt;
    p.y += p.vy * safeDt;
    p.x += Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp * safeDt;
    p.z += Math.cos(p.age * p.swayFreq * 0.8 + p.phase) * p.swayAmp * 0.75 * safeDt;
    if (p.kind === 'snow' && p.y < -1.20) {
      scene.ambientParticles[i] = createSnowflake(false);
    } else if (p.kind === 'gold' && p.y > 1.50) {
      scene.ambientParticles[i] = createStardust(false);
    }
  }

  // 5. 更新星光爆裂、飘舞彩带与拖尾粒子
  for (let i = scene.burstParticles.length - 1; i >= 0; i--) {
    const p = scene.burstParticles[i];
    p.age += safeDt;
    if (p.age >= p.maxAge) {
      scene.burstParticles.splice(i, 1);
      continue;
    }
    if (p.kind === 'confetti') {
      const drag = Math.exp(-safeDt * 2.8);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = (p.vy - 1.15 * safeDt) * Math.exp(-safeDt * 1.9);
      const sway = Math.sin(p.age * p.flutterFreq + p.phase) * 0.42;
      p.x += (p.vx + sway * 0.35) * safeDt;
      p.y += p.vy * safeDt;
      p.z += (p.vz + Math.cos(p.age * p.flutterFreq * 0.8 + p.phase) * 0.14) * safeDt;
    } else {
      const drag = Math.exp(-safeDt * 2.1);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = (p.vy - 0.50 * safeDt) * Math.exp(-safeDt * 1.1);
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;
    }
    p.spin += p.spinSpeed * safeDt;
  }
}
