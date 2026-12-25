/**
 * 纯代码 Web Audio API 圣诞音效合成器（零外部音频依赖）：
 * - unlockAudio()：必须在用户点击手势内同步调用，确保 iOS Safari 解除静音锁
 * - playReindeerBells()：清脆欢快的驯鹿雪橇铃铛声（「叮叮当」）
 * - playMagicSparkle()：发现圣诞老人时的魔法星光竖琴琶音
 * - playGiftDrop()：空投礼盒时的俏皮铃音
 * - playGiftBurst()：拆开礼盒时的惊喜礼花 + 温暖和弦
 */

let ctx = null;
let noiseBuffer = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  return ctx;
}

function getNoiseBuffer(ac) {
  if (noiseBuffer) return noiseBuffer;
  const len = Math.floor(ac.sampleRate * 0.25);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/** 在用户手势中调用以解锁 iOS Safari 音频播放。 */
export function unlockAudio() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }
  // 播放一帧极短静音唤醒硬件输出
  try {
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 1, 22050);
    src.connect(ac.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

/** 单次清脆金属雪橇铃声。 */
function scheduleBellHit(ac, time, freq = 2637, gainLevel = 0.08, dur = 0.42) {
  // 金属铃铛非谐振泛音组合
  const partials = [1.0, 2.01, 2.98, 4.12];
  const weights = [1.0, 0.52, 0.28, 0.14];
  const master = ac.createGain();
  master.gain.setValueAtTime(0.0001, time);
  master.gain.linearRampToValueAtTime(gainLevel, time + 0.006);
  master.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  master.connect(ac.destination);

  for (let i = 0; i < partials.length; i++) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq * partials[i], time);
    g.gain.setValueAtTime(weights[i] * 0.45, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur * (1 - i * 0.16));
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // 一点清脆抖铃高频沙响
  const noise = ac.createBufferSource();
  noise.buffer = getNoiseBuffer(ac);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(6200, time);
  bp.Q.setValueAtTime(2.6, time);
  const ng = ac.createGain();
  ng.gain.setValueAtTime(gainLevel * 0.45, time);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(ac.destination);
  noise.start(time);
  noise.stop(time + 0.11);
}

/** 驯鹿雪橇开场欢快铃铛声（类似「叮-叮-当！」）。 */
export function playReindeerBells() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime + 0.02;
  const pattern = [
    [0.00, 2637, 0.085, 0.36], // E7
    [0.18, 2637, 0.085, 0.36],
    [0.36, 2637, 0.105, 0.56],
    [0.64, 2349, 0.065, 0.32], // D7
    [0.80, 2637, 0.085, 0.38],
    [0.98, 3136, 0.105, 0.65], // G7
  ];
  for (const [offset, freq, gain, dur] of pattern) {
    scheduleBellHit(ac, t0 + offset, freq, gain, dur);
  }
}

/** 发现圣诞老人时的清亮魔法星光提示音。 */
export function playMagicSparkle() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime + 0.01;
  const notes = [1046.5, 1318.5, 1568.0, 1975.5, 2093.0, 2637.0]; // C6 E6 G6 B6 C7 E7
  notes.forEach((freq, i) => {
    const start = t0 + i * 0.062;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.085 - i * 0.006, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + 0.68);
  });
  scheduleBellHit(ac, t0 + 0.18, 2637, 0.06, 0.45);
}

/** 点击圣诞老人空投礼盒的俏皮铃音。 */
export function playGiftDrop() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime + 0.01;
  scheduleBellHit(ac, t0, 2093, 0.09, 0.45);
  scheduleBellHit(ac, t0 + 0.11, 2637, 0.095, 0.55);
  scheduleBellHit(ac, t0 + 0.24, 3136, 0.075, 0.52);

  // 魔法星光上扬泛音
  [1318.5, 1760.0, 2093.0, 2637.0].forEach((freq, i) => {
    const st = t0 + 0.04 + i * 0.055;
    const mOsc = ac.createOscillator();
    const mg = ac.createGain();
    mOsc.type = 'sine';
    mOsc.frequency.setValueAtTime(freq, st);
    mg.gain.setValueAtTime(0.0001, st);
    mg.gain.linearRampToValueAtTime(0.06, st + 0.014);
    mg.gain.exponentialRampToValueAtTime(0.0001, st + 0.55);
    mOsc.connect(mg);
    mg.connect(ac.destination);
    mOsc.start(st);
    mOsc.stop(st + 0.58);
  });

  // 轻柔下飘滑音
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1480, t0 + 0.05);
  osc.frequency.exponentialRampToValueAtTime(660, t0 + 0.55);
  g.gain.setValueAtTime(0.0001, t0 + 0.05);
  g.gain.linearRampToValueAtTime(0.045, t0 + 0.10);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0 + 0.05);
  osc.stop(t0 + 0.60);
}

/** 拆开礼盒「砰」地炸开星尘与庆祝和弦。 */
export function playGiftBurst() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime + 0.01;

  // 温暖柔和的“砰”开启声
  const popOsc = ac.createOscillator();
  const popGain = ac.createGain();
  popOsc.type = 'sine';
  popOsc.frequency.setValueAtTime(240, t0);
  popOsc.frequency.exponentialRampToValueAtTime(520, t0 + 0.045);
  popOsc.frequency.exponentialRampToValueAtTime(95, t0 + 0.16);
  popGain.gain.setValueAtTime(0.001, t0);
  popGain.gain.linearRampToValueAtTime(0.18, t0 + 0.012);
  popGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
  popOsc.connect(popGain);
  popGain.connect(ac.destination);
  popOsc.start(t0);
  popOsc.stop(t0 + 0.20);

  // 庆典大九和弦琶音
  const chord = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98, 2093.0];
  chord.forEach((freq, i) => {
    const st = t0 + 0.03 + i * 0.048;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = i < 3 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, st);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(0.085, st + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 1.05);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(st);
    osc.stop(st + 1.1);
  });

  // 漫天金色叮铃尾音
  [0.08, 0.18, 0.29, 0.42].forEach((off, i) => {
    scheduleBellHit(ac, t0 + off, 2349 + i * 280, 0.055, 0.55);
  });
}
