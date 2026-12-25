/**
 * 「圣诞老人飞进房间」360° 实景互动 H5 主控：
 * - 单主模型：优先加载 /models/santa_sleigh.glb，不存在则自动使用程序化红金雪橇占位
 * - 开场躲藏：点击「开启实景」后圣诞老人藏到侧后方并响起驯鹿铃铛声
 * - 发现瞬间：转动手机纳入视野中心时触发魔法星光音并飞近；超过 6s 自动飞入视野
 * - 点击空投：点圣诞老人空投发光 3D 红金礼盒；点礼盒炸开漫天星尘并弹出暖色调惊喜贺卡
 * - 支持 URL ?clue=... 自定义藏宝线索 & 右上角「家长藏宝」一键生成分享链接
 */

import { screenToWorldRay } from './math3d.js';
import { GyroCamera } from './gyro-camera.js';
import { tryLoadSantaGLB } from './santa-glb-loader.js';
import { buildProceduralGiftBox, buildProceduralSantaSleigh } from './procedural-models.js';
import {
  unlockAudio,
  playReindeerBells,
  playMagicSparkle,
  playGiftDrop,
  playGiftBurst,
} from './audio-synth.js';
import {
  SANTA_VISUAL_SCALE_LANDSCAPE,
  SANTA_VISUAL_SCALE_PORTRAIT,
  createSantaSceneState,
  emitStarBurst,
  startHideAndSeek,
  recallSantaToFront,
  dropGiftFromSanta,
  openGiftBox,
  rayHitSphere,
  updateSantaScene,
} from './santa-motion.js';
import {
  GIFT_CATALOG,
  GIFT_MAP,
  clearGiftBag,
  drawNextGift,
  getGiftText,
  getOwnedCount,
  loadGiftBag,
  recordGiftToBag,
} from './gift-catalog.js';
import { detectInitialLang, getDict, saveLang } from './i18n.js';
import { SantaRenderer } from './santa-renderer.js';

let currentLang = detectInitialLang();
let t = getDict(currentLang);
let currentGuideState = { key: 'guidePreparing', extra: null, accent: false };
let activeCardGift = null;
let activeCardShowClue = false;

const bottomNav = document.querySelector('.bottom-bar');
const videoEl = document.getElementById('camera-video');
const canvasEl = document.getElementById('ar-canvas');
const btnAR = document.getElementById('btn-ar');
const btnRecall = document.getElementById('btn-recall');
const btnPhoto = document.getElementById('btn-photo');
const btnBag = document.getElementById('btn-bag');
const bagChipPrefixEl = document.getElementById('bag-chip-prefix');
const bagCountEl = document.getElementById('bag-count');
const btnLang = document.getElementById('btn-lang');
const langOptEn = document.getElementById('lang-opt-en');
const langOptZh = document.getElementById('lang-opt-zh');
const btnParent = document.getElementById('btn-parent');
const wechatTip = document.getElementById('wechat-tip');
const guideBubble = document.getElementById('guide-bubble');
const toastEl = document.getElementById('toast');
const flashEl = document.getElementById('shutter-flash');

const cardModal = document.getElementById('card-modal');
const certCardEl = cardModal.querySelector('.cert-card');
const cardGiftIcon = document.getElementById('card-gift-icon');
const cardRarity = document.getElementById('card-rarity');
const cardSeal = document.getElementById('card-seal');
const cardKicker = document.getElementById('card-kicker');
const cardTitle = document.getElementById('card-title');
const cardMessage = document.getElementById('card-message');
const cardClueBox = document.getElementById('card-clue-box');
const cardClueLabel = document.getElementById('card-clue-label');
const cardClueText = document.getElementById('card-clue-text');
const btnCardAgain = document.getElementById('btn-card-again');
const btnCardClose = document.getElementById('btn-card-close');

const bagModal = document.getElementById('bag-modal');
const bagKicker = document.getElementById('bag-kicker');
const bagTitle = document.getElementById('bag-title');
const bagMasterBadge = document.getElementById('bag-master-badge');
const bagClueBanner = document.getElementById('bag-clue-banner');
const bagClueTitle = document.getElementById('bag-clue-title');
const bagClueText = document.getElementById('bag-clue-text');
const bagGrid = document.getElementById('bag-grid');
const btnBagClose = document.getElementById('btn-bag-close');
const btnBagClear = document.getElementById('btn-bag-clear');

const parentModal = document.getElementById('parent-modal');
const parentKicker = document.getElementById('parent-kicker');
const parentTitle = document.getElementById('parent-title');
const parentDesc = document.getElementById('parent-desc');
const clueInput = document.getElementById('clue-input');
const sharePreview = document.getElementById('share-preview');
const shareUrlOutput = document.getElementById('share-url-output');
const btnGenerateClue = document.getElementById('btn-generate-clue');
const btnParentClose = document.getElementById('btn-parent-close');

// 微信内置浏览器兼容提示（仅在微信 UA 下显示）
if (/MicroMessenger/i.test(navigator.userAgent)) {
  wechatTip.hidden = false;
}

// 读取 URL ?clue= 家长自定义藏宝线索
const params = new URLSearchParams(window.location.search);
const customClue = (params.get('clue') || '').trim();

let giftBag = loadGiftBag();
let bagBumpTimer = null;

function updateBagChip(animate = false) {
  const owned = getOwnedCount(giftBag.counts);
  bagCountEl.textContent = `${owned}/${GIFT_CATALOG.length}`;
  if (animate) {
    btnBag.classList.remove('is-bump');
    void btnBag.offsetWidth;
    btnBag.classList.add('is-bump');
    clearTimeout(bagBumpTimer);
    bagBumpTimer = setTimeout(() => btnBag.classList.remove('is-bump'), 720);
  }
}

function renderGuide() {
  const { key, extra, accent } = currentGuideState;
  const val = t[key];
  guideBubble.textContent = typeof val === 'function' ? val(extra) : (val || key);
  guideBubble.classList.toggle('is-accent', Boolean(accent));
}

function setGuideKey(key, accent = false, extra = null) {
  currentGuideState = { key, extra, accent };
  renderGuide();
}

function updateARButton() {
  btnAR.textContent = arActive ? t.btnExitAR : t.btnStartAR;
  btnAR.classList.toggle('is-ar-on', arActive);
}

function applyLanguage(lang, persist = false) {
  currentLang = lang === 'zh' ? 'zh' : 'en';
  t = getDict(currentLang);
  if (persist) saveLang(currentLang);

  document.documentElement.lang = t.htmlLang;
  document.title = t.pageTitle;
  canvasEl.setAttribute('aria-label', t.canvasAria);
  if (bottomNav) bottomNav.setAttribute('aria-label', t.navAria);
  wechatTip.textContent = t.wechatTip;

  bagChipPrefixEl.textContent = t.bagChipPrefix;
  btnBag.setAttribute('aria-label', t.bagChipAria);
  btnParent.textContent = t.parentChip;
  btnParent.setAttribute('aria-label', t.parentChipAria);
  btnLang.setAttribute('aria-label', t.langToggleAria);
  langOptEn.classList.toggle('is-active', currentLang === 'en');
  langOptZh.classList.toggle('is-active', currentLang === 'zh');

  updateARButton();
  btnRecall.textContent = t.btnRecall;
  btnPhoto.textContent = t.btnPhoto;

  cardSeal.textContent = t.certSeal;
  cardClueLabel.textContent = t.clueLabel;
  btnCardAgain.textContent = t.btnCardAgain;
  btnCardClose.textContent = t.btnCardClose;

  bagKicker.textContent = t.bagKicker;
  bagTitle.textContent = t.bagTitle;
  bagMasterBadge.textContent = t.bagMasterBadge;
  bagClueTitle.textContent = t.bagClueTitle;
  btnBagClose.textContent = t.bagClose;
  btnBagClear.textContent = t.bagClear;

  parentKicker.textContent = t.parentKicker;
  parentTitle.textContent = t.parentTitle;
  parentDesc.textContent = t.parentDesc;
  clueInput.placeholder = t.parentPlaceholder;
  shareUrlOutput.setAttribute('aria-label', t.parentShareAria);
  btnGenerateClue.textContent = t.parentGenerate;
  btnParentClose.textContent = t.parentClose;

  renderGuide();
  if (!bagModal.hidden) renderBagModal();
  if (!cardModal.hidden && activeCardGift) {
    openSurpriseCard(activeCardGift, { showClue: activeCardShowClue });
  }
}

function renderBagModal() {
  const owned = getOwnedCount(giftBag.counts);
  bagMasterBadge.hidden = owned < GIFT_CATALOG.length;

  if (customClue) {
    bagClueText.textContent = customClue;
    bagClueBanner.hidden = false;
  } else {
    bagClueBanner.hidden = true;
  }

  bagGrid.innerHTML = '';
  for (const gift of GIFT_CATALOG) {
    const qty = giftBag.counts[gift.id] || 0;
    const isOwned = qty > 0;
    const gText = getGiftText(gift, currentLang);
    const slot = document.createElement(isOwned ? 'button' : 'div');
    if (isOwned) {
      slot.type = 'button';
      slot.className = `bag-slot is-owned${gift.isSecret ? ' is-secret-slot' : ''}`;
      slot.setAttribute('role', 'listitem');
      slot.innerHTML = `
        <span class="bag-rarity-tag is-${gift.rarity}">${gText.rarityLabel}</span>
        <span class="bag-count-badge">×${qty}</span>
        <div class="bag-slot-icon">${gift.svg}</div>
        <div class="bag-slot-name">${gText.name}</div>
      `;
      slot.addEventListener('click', () => {
        bagModal.hidden = true;
        openSurpriseCard(gift, { showClue: Boolean(customClue) });
      });
    } else {
      slot.className = 'bag-slot is-locked';
      slot.setAttribute('role', 'listitem');
      slot.innerHTML = `
        <div class="bag-slot-icon"><span class="bag-qmark">?</span></div>
        <div class="bag-slot-name">${t.bagLocked}</div>
      `;
    }
    bagGrid.appendChild(slot);
  }
}

updateBagChip(false);

let mediaStream = null;
let arActive = false;
let toastTimer = null;
let lastTime = performance.now();
let started = false;
let modelSource = 'procedural';

function showToast(msg, duration = 2400) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), duration);
}

applyLanguage(currentLang, false);

function stopCamera() {
  if (mediaStream) {
    for (const track of mediaStream.getTracks()) track.stop();
    mediaStream = null;
  }
  videoEl.srcObject = null;
  videoEl.classList.remove('is-active');
  arActive = false;
  updateARButton();
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast(t.toastNoCameraApi);
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    mediaStream = stream;
    videoEl.srcObject = stream;
    videoEl.setAttribute('autoplay', '');
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.muted = true;
    await videoEl.play();
    videoEl.classList.add('is-active');
    arActive = true;
    updateARButton();
    return true;
  } catch (err) {
    stopCamera();
    const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
    showToast(denied ? t.toastCamDenied : t.toastCamMissing);
    return false;
  }
}

function openSurpriseCard(giftDef, { showClue = false } = {}) {
  const gift = giftDef || GIFT_CATALOG[0];
  const gText = getGiftText(gift, currentLang);
  activeCardGift = gift;
  activeCardShowClue = Boolean(showClue && customClue);

  certCardEl.classList.toggle('is-secret', Boolean(gift.isSecret));
  cardGiftIcon.innerHTML = gift.svg;
  cardRarity.className = `rarity-pill is-${gift.rarity}`;
  cardRarity.textContent = gText.rarityLabel;
  cardTitle.textContent = gText.name;
  cardMessage.textContent = gText.message;

  if (activeCardShowClue) {
    cardKicker.textContent = t.clueKicker;
    cardClueText.textContent = customClue;
    cardClueBox.hidden = false;
  } else {
    cardKicker.textContent = gText.kicker;
    cardClueBox.hidden = true;
  }
  cardModal.hidden = false;
}

function triggerDropGift() {
  const nextGift = drawNextGift(giftBag.counts, giftBag.openCount);
  const camFwdXZ = gyroCam.hasGyro ? gyroCam.getForwardLocalXZ() : [0, -1];
  dropGiftFromSanta(scene, camFwdXZ, 0, nextGift);
  playGiftDrop();
  setGuideKey(nextGift.isSecret ? 'guideDroppingSecret' : 'guideDropping', true);
}

const scene = createSantaSceneState();
let renderer = null;
try {
  renderer = new SantaRenderer(canvasEl);
} catch (err) {
  setGuideKey('guideLoadFailed', true, err.message);
  btnAR.disabled = true;
  btnRecall.disabled = true;
  btnPhoto.disabled = true;
  throw err;
}

function projectAnchorToClient(lx, ly, lz, rect) {
  const wp = gyroCam.anchorToWorldPos(lx, ly, lz);
  const m = gyroCam.viewProjMat;
  const cx = m[0] * wp[0] + m[4] * wp[1] + m[8] * wp[2] + m[12];
  const cy = m[1] * wp[0] + m[5] * wp[1] + m[9] * wp[2] + m[13];
  const cw = m[3] * wp[0] + m[7] * wp[1] + m[11] * wp[2] + m[15];
  if (cw <= 0.05) return null;
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  return {
    x: rect.left + (ndcX * 0.5 + 0.5) * rect.width,
    y: rect.top + (0.5 - ndcY * 0.5) * rect.height,
    depth: cw,
  };
}

function hitTestSantaOrGift(clientX, clientY, rect) {
  const rayDirWorld = screenToWorldRay(clientX, clientY, rect, gyroCam.invViewProjMat);
  const originLocal = gyroCam.worldToAnchorPos(0, 0, 0);
  const endLocal = gyroCam.worldToAnchorPos(rayDirWorld[0], rayDirWorld[1], rayDirWorld[2]);
  const dx = endLocal[0] - originLocal[0];
  const dy = endLocal[1] - originLocal[1];
  const dz = endLocal[2] - originLocal[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const rayDir = [dx / len, dy / len, dz / len];

  // 1. 优先检测悬浮/飘落中的发光礼盒（3D 射线球 + 2D 屏幕容错兜底）
  const g = scene.gift;
  if (g.state === 'hovering' || g.state === 'dropping') {
    const giftHit3D = rayHitSphere(originLocal, rayDir, [g.x, g.y, g.z], 0.42);
    const giftScreen = projectAnchorToClient(g.x, g.y, g.z, rect);
    const giftHit2D = giftScreen && Math.hypot(clientX - giftScreen.x, clientY - giftScreen.y) <= Math.max(72, 230 / Math.max(0.8, giftScreen.depth));
    if (giftHit3D !== null || giftHit2D) return 'gift';
  }

  // 2. 检测真实 GLB 包围球（自动放大容错半径方便小朋友点中）+ 2D 屏幕容错兜底
  const s = scene.santa;
  const visualScale = gyroCam.aspect < 0.9 ? SANTA_VISUAL_SCALE_PORTRAIT : SANTA_VISUAL_SCALE_LANDSCAPE;
  const worldScale = s.length * visualScale;
  const bc = s.bounds?.center || [0, 0, 0];
  const br = s.bounds?.radius || 0.62;
  const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
  const scx = s.x + (cy * bc[0] - sy * bc[2]) * worldScale;
  const scy = s.y + bc[1] * worldScale;
  const scz = s.z + (sy * bc[0] + cy * bc[2]) * worldScale;
  const hitRadius = Math.max(0.76, br * worldScale * 1.65);

  const santaHit3D = rayHitSphere(originLocal, rayDir, [scx, scy, scz], hitRadius);
  const santaScreen = projectAnchorToClient(scx, scy, scz, rect);
  const screenRadiusPx = santaScreen
    ? Math.max(82, (hitRadius * rect.height) / (2 * Math.tan(gyroCam.fovYRad * 0.5) * Math.max(0.6, santaScreen.depth)))
    : 0;
  const santaHit2D = santaScreen && Math.hypot(clientX - santaScreen.x, clientY - santaScreen.y) <= screenRadiusPx;

  if (santaHit3D !== null || santaHit2D) return 'santa';
  return null;
}

const gyroCam = new GyroCamera(canvasEl, {
  onTap: (clientX, clientY) => {
    if (!started || !cardModal.hidden || !parentModal.hidden || !bagModal.hidden) return;
    unlockAudio();

    const rect = canvasEl.getBoundingClientRect();
    const hit = hitTestSantaOrGift(clientX, clientY, rect);

    if (hit === 'gift') {
      if (openGiftBox(scene)) {
        playGiftBurst();
        if (scene.gift.giftDef?.isSecret) {
          setTimeout(() => playMagicSparkle(), 220);
        }
        setGuideKey(scene.gift.giftDef?.isSecret ? 'guideBurstSecret' : 'guideBurst', true);
      }
      return;
    }

    if (hit === 'santa') {
      triggerDropGift();
      return;
    }

    // 未点中时的温柔引导
    if (scene.gift.state === 'hovering') {
      showToast(t.toastHintGift);
    } else if (scene.santa.mode === 'hidden_wait') {
      showToast(t.toastHintFind);
    } else {
      showToast(t.toastHintSanta);
    }
  },
});

function handleResize() {
  const { width, height } = renderer.resize();
  gyroCam.setAspect(width, height);
  gyroCam.updateMatrices();
}
window.addEventListener('resize', handleResize);
handleResize();

function drawFallbackGradient(ctx, w, h) {
  const base = ctx.createLinearGradient(0, 0, w * 0.65, h);
  base.addColorStop(0, '#fffdfb');
  base.addColorStop(0.46, '#f3f7fb');
  base.addColorStop(1, '#fcf3e8');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  const g1 = ctx.createRadialGradient(w * 0.22, h * 0.16, 0, w * 0.22, h * 0.16, Math.max(w, h) * 0.62);
  g1.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  g1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.84, h * 0.24, 0, w * 0.84, h * 0.24, Math.max(w, h) * 0.56);
  g2.addColorStop(0, 'rgba(253, 236, 206, 0.62)');
  g2.addColorStop(1, 'rgba(253, 236, 206, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
}

function captureCompositePhoto() {
  const outW = canvasEl.width;
  const outH = canvasEl.height;
  const off = document.createElement('canvas');
  off.width = outW;
  off.height = outH;
  const ctx = off.getContext('2d');
  if (!ctx) {
    showToast(t.toastNoCanvasExport);
    return;
  }

  if (arActive && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const vRatio = vw / vh;
    const oRatio = outW / outH;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (vRatio > oRatio) {
      sw = vh * oRatio;
      sx = (vw - sw) * 0.5;
    } else {
      sh = vw / oRatio;
      sy = (vh - sh) * 0.5;
    }
    ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, outW, outH);
  } else {
    drawFallbackGradient(ctx, outW, outH);
  }

  renderer.render(scene, gyroCam, { arMode: arActive });
  ctx.drawImage(canvasEl, 0, 0, outW, outH);

  flashEl.classList.add('is-flashing');
  setTimeout(() => flashEl.classList.remove('is-flashing'), 90);

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const fileName = `${t.photoFilePrefix}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.png`;

  off.toBlob((blob) => {
    if (!blob) {
      showToast(t.toastExportFail);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(t.toastPhotoSaved);
  }, 'image/png');
}

// 语言切换胶囊（EN / 中）
btnLang.addEventListener('click', () => {
  applyLanguage(currentLang === 'zh' ? 'en' : 'zh', true);
});

// 按钮 1：开启 / 切换实景（同步解锁音频 + 申请 iOS 13+ 陀螺仪权限 + 启动躲藏寻人玩法）
btnAR.addEventListener('click', async () => {
  unlockAudio();

  if (arActive) {
    stopCamera();
    showToast(t.toastSwitchedLight);
    setGuideKey('guideLightMode');
    return;
  }

  // 必须在 await 之前同步发起 iOS 13+ 陀螺仪权限请求
  const gyroPromise = gyroCam.requestPermissionFromUserGesture();
  btnAR.disabled = true;
  await startCamera();
  await gyroPromise;
  btnAR.disabled = false;

  // 开场躲藏：藏在侧后方视野外 + 立刻播放驯鹿铃铛声 + 弹出提示气泡
  const camFwdXZ = gyroCam.getForwardLocalXZ();
  startHideAndSeek(scene, camFwdXZ);
  playReindeerBells();
  setGuideKey('guideHidden', true);
});

// 按钮 2：唤回老人（不破坏重力水平面，柔和飞回当前正前方）
btnRecall.addEventListener('click', () => {
  unlockAudio();
  if (gyroCam.hasGyro) {
    recallSantaToFront(scene, gyroCam.getForwardLocalXZ());
  } else {
    gyroCam.recenter(false);
    recallSantaToFront(scene, [0, -1]);
  }
  playReindeerBells();
  setGuideKey('guideSpotted', true);
});

// 按钮 3：拍照保存
btnPhoto.addEventListener('click', () => {
  if (!started) {
    showToast(t.toastSleighLoading);
    return;
  }
  captureCompositePhoto();
});

// 惊喜贺卡「再接一个礼物」：立即让圣诞老人 Q 弹空投新礼盒，反复畅玩
btnCardAgain.addEventListener('click', () => {
  unlockAudio();
  cardModal.hidden = true;
  activeCardGift = null;
  if (!gyroCam.hasGyro) gyroCam.recenter(false);
  triggerDropGift();
});

// 惊喜贺卡「继续看雪橇」
btnCardClose.addEventListener('click', () => {
  cardModal.hidden = true;
  activeCardGift = null;
  scene.gift.state = 'none';
  setGuideKey('guideTapMore');
});

// 左上角「🎁 礼物袋」收藏夹弹窗
btnBag.addEventListener('click', () => {
  renderBagModal();
  bagModal.hidden = false;
});

btnBagClose.addEventListener('click', () => {
  bagModal.hidden = true;
});

bagModal.addEventListener('click', (e) => {
  if (e.target === bagModal) bagModal.hidden = true;
});

btnBagClear.addEventListener('click', () => {
  if (!window.confirm(t.bagClearConfirm)) return;
  giftBag = clearGiftBag();
  updateBagChip(false);
  renderBagModal();
  showToast(t.toastBagCleared);
});

// 家长藏宝弹窗
btnParent.addEventListener('click', () => {
  clueInput.value = customClue || '';
  sharePreview.hidden = true;
  parentModal.hidden = false;
});

btnParentClose.addEventListener('click', () => {
  parentModal.hidden = true;
});

parentModal.addEventListener('click', (e) => {
  if (e.target === parentModal) parentModal.hidden = true;
});

cardModal.addEventListener('click', (e) => {
  if (e.target === cardModal) {
    cardModal.hidden = true;
    activeCardGift = null;
    scene.gift.state = 'none';
    setGuideKey('guideTapMore');
  }
});

btnGenerateClue.addEventListener('click', async () => {
  const text = clueInput.value.trim();
  if (!text) {
    showToast(t.toastClueEmpty);
    clueInput.focus();
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set('clue', text);
  url.searchParams.set('lang', currentLang);
  const shareUrl = url.toString();
  shareUrlOutput.value = shareUrl;
  sharePreview.hidden = false;
  shareUrlOutput.select();

  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast(t.toastClueCopied);
  } catch {
    try {
      document.execCommand('copy');
      showToast(t.toastClueCopied);
    } catch {
      showToast(t.toastClueCopyManual);
    }
  }
});

const sceneCallbacks = {
  onSantaSpotted: (reason) => {
    playMagicSparkle();
    setGuideKey(reason === 'timeout' ? 'guideTimeout' : 'guideSpotted', true);
  },
  onGiftLanded: () => {
    setGuideKey('guideLanded', true);
  },
  onGiftOpened: () => {
    const giftDef = scene.gift.giftDef || drawNextGift(giftBag.counts, giftBag.openCount);
    const mult = giftDef.burstMult || 1.0;
    emitStarBurst(scene, [scene.gift.x, scene.gift.y, scene.gift.z], {
      count: Math.round(42 * mult),
      speedMin: 0.45,
      speedMax: giftDef.isSecret ? 1.85 : 1.55,
      snowRatio: 0.22,
      confettiRatio: 0.45,
      maxParticles: giftDef.isSecret ? 560 : 420,
    });
    const res = recordGiftToBag(giftBag, giftDef.id);
    giftBag = res.nextState;
    updateBagChip(res.isNew);
    const gText = getGiftText(giftDef, currentLang);
    if (res.allComplete && res.isNew) {
      showToast(t.toastAllComplete, 3200);
    } else if (res.isNew) {
      showToast(t.toastNewGift(gText.name, res.ownedCount, GIFT_CATALOG.length));
    }
    openSurpriseCard(giftDef, { showClue: Boolean(customClue && res.isFirstOpen) });
  },
};

function animate(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  gyroCam.update(dt);
  const camFwdXZ = gyroCam.getForwardLocalXZ();
  updateSantaScene(scene, dt, camFwdXZ, sceneCallbacks);
  renderer.render(scene, gyroCam, { arMode: arActive });
  requestAnimationFrame(animate);
}

async function boot() {
  try {
    const giftModel = buildProceduralGiftBox(renderer.gl);
    const glbSanta = await tryLoadSantaGLB(renderer.gl, './models/santa_sleigh.glb');
    const santaModel = glbSanta || buildProceduralSantaSleigh(renderer.gl);
    modelSource = santaModel.source;
    if (santaModel.bounds) scene.santa.bounds = santaModel.bounds;
    renderer.setModels(santaModel, giftModel);

    started = true;
    lastTime = performance.now();
    requestAnimationFrame(animate);

    setGuideKey(customClue ? 'guideReadyClue' : 'guideReady');
  } catch (err) {
    console.error(err);
    setGuideKey('guideLoadFailed', true, err?.message || 'Unknown error');
  }
}

window.__AR_SANTA_DEBUG__ = {
  get ready() { return started; },
  get lang() { return currentLang; },
  get modelSource() { return modelSource; },
  get santaMode() { return scene.santa.mode; },
  get santaPos() { return [Number(scene.santa.x.toFixed(3)), Number(scene.santa.y.toFixed(3)), Number(scene.santa.z.toFixed(3))]; },
  get giftState() { return scene.gift.state; },
  get activeGiftId() { return scene.gift.giftDef?.id || null; },
  get giftBag() { return giftBag; },
  get hasCustomClue() { return Boolean(customClue); },
  get customClue() { return customClue; },
  get particleCount() { return scene.ambientParticles.length + scene.burstParticles.length; },
  get canvasAlpha() { return renderer.gl.getContextAttributes()?.alpha ?? false; },
  get gyro() { return gyroCam.getDebugState(); },
  setLang(next) { applyLanguage(next, true); },
  triggerDrop(giftId = null) {
    const picked = giftId && GIFT_MAP[giftId] ? GIFT_MAP[giftId] : drawNextGift(giftBag.counts, giftBag.openCount);
    dropGiftFromSanta(scene, gyroCam.getForwardLocalXZ(), 0, picked);
    playGiftDrop();
    setGuideKey(picked.isSecret ? 'guideDroppingSecret' : 'guideDropping', true);
  },
  triggerOpen() {
    if (openGiftBox(scene)) playGiftBurst();
  },
  triggerHide() {
    startHideAndSeek(scene, gyroCam.getForwardLocalXZ());
    setGuideKey('guideHidden', true);
  },
};

boot();
