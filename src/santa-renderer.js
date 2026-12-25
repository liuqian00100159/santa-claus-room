/**
 * 圣诞 3D 透明 WebGL 渲染器：
 * - alpha: true, 清屏色完全透明 (0, 0, 0, 0)
 * - 刚体光照着色器绘制圣诞老人雪橇（支持 GLB 或程序化红金雪橇）与发光 3D 礼盒
 * - 暖金色光晕精灵（围绕悬浮礼盒）
 * - 6 角晶莹白雪花与 twinkling 暖金星尘粒子
 */

import { SANTA_VISUAL_SCALE_LANDSCAPE, SANTA_VISUAL_SCALE_PORTRAIT } from './santa-motion.js';
import { vec3Cross, vec3Normalize } from './math3d.js';

const MESH_VERTEX = `precision highp float;
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUv;

uniform mat4 uViewProj;
uniform vec3 uWorldPos;
uniform float uScale;
uniform vec3 uFwd;
uniform vec3 uUp;
uniform vec3 uRight;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vec3 world = uWorldPos + (uFwd * aPosition.x + uUp * aPosition.y + uRight * aPosition.z) * uScale;
  gl_Position = uViewProj * vec4(world, 1.0);
  vUv = aUv;
  vWorldPos = world;
  vWorldNormal = normalize(uFwd * aNormal.x + uUp * aNormal.y + uRight * aNormal.z);
}
`;

const MESH_FRAGMENT = `precision highp float;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

uniform sampler2D uBaseColor;
uniform vec4 uColorFactor;
uniform float uMetallic;
uniform float uRoughness;
uniform vec3 uEmissive;
uniform float uARMode;
uniform float uGlowBoost;

void main() {
  vec4 tex = texture2D(uBaseColor, vUv);
  vec3 baseSRGB = tex.rgb * uColorFactor.rgb;
  float alpha = tex.a * uColorFactor.a;
  if (alpha < 0.05) discard;

  vec3 albedo = pow(max(baseSRGB, vec3(0.0)), vec3(2.2));
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vWorldPos);

  // 温暖圣诞阳光主光 + 柔和半球环境光（确保浅色与实景都通透明亮不发暗）
  vec3 L = normalize(vec3(0.32, 0.85, 0.34) + V * 0.28);
  float ndl = max(0.0, dot(N, L));
  float wrap = pow(clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0), mix(1.22, 1.40, uARMode));
  float up = clamp(0.5 + 0.5 * N.y, 0.0, 1.0);

  vec3 hemiLow = mix(vec3(0.36, 0.34, 0.36), vec3(0.24, 0.23, 0.25), uARMode);
  vec3 hemiHigh = mix(vec3(0.66, 0.64, 0.62), vec3(0.56, 0.54, 0.52), uARMode);
  vec3 ambient = mix(hemiLow, hemiHigh, up);
  vec3 keyLight = mix(vec3(1.04, 0.99, 0.92), vec3(1.12, 1.04, 0.95), uARMode);

  vec3 diffuse = albedo * (1.0 - 0.65 * uMetallic) * (ambient + keyLight * 0.88 * wrap);

  vec3 H = normalize(L + V);
  float ndh = max(0.0, dot(N, H));
  float shiny = mix(84.0, 18.0, clamp(uRoughness, 0.12, 0.95));
  float specPow = pow(ndh, shiny) * mix(0.20, 0.85, uMetallic) * (0.35 + 0.65 * ndl);
  vec3 specTint = mix(vec3(1.0), albedo, uMetallic);
  vec3 specular = keyLight * specTint * specPow;

  // 柔和暖白边缘高光
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);
  vec3 rim = mix(vec3(1.0, 0.96, 0.88), specTint, 0.25) * fresnel * mix(0.20, 0.16, uARMode);

  vec3 linearCol = diffuse + specular + rim + uEmissive * (1.0 + uGlowBoost * 0.55);
  vec3 srgb = pow(max(linearCol, vec3(0.0)), vec3(1.0 / 2.2));
  float luma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
  srgb = mix(vec3(luma), srgb, mix(1.08, 1.22, uARMode));
  srgb = clamp((srgb - 0.5) * mix(1.03, 1.09, uARMode) + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(srgb * alpha, alpha);
}
`;

const SPRITE_VERTEX = `precision highp float;
attribute vec2 aCorner;
uniform mat4 uViewProj;
uniform vec3 uCenter;
uniform vec3 uAxisU;
uniform vec3 uAxisV;
uniform float uSize;
uniform float uSpin;
varying vec2 vLocal;
void main() {
  float cs = cos(uSpin), sn = sin(uSpin);
  vec2 rc = vec2(aCorner.x * cs - aCorner.y * sn, aCorner.x * sn + aCorner.y * cs);
  vec3 world = uCenter + (uAxisU * rc.x + uAxisV * rc.y) * uSize;
  gl_Position = uViewProj * vec4(world, 1.0);
  vLocal = aCorner;
}
`;

const SNOW_FRAGMENT = `precision highp float;
varying vec2 vLocal;
uniform float uAlpha;
void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;
  float ang = atan(vLocal.y, vLocal.x);
  // 六瓣柔美雪花晶体轮廓
  float arm = pow(abs(cos(ang * 3.0)), 6.0);
  float star = smoothstep(0.45 + 0.50 * arm, 0.08, r);
  float soft = (1.0 - smoothstep(0.0, 0.92, r)) * 0.55;
  float core = exp(-r * r * 14.0);
  float a = clamp((star * 0.65 + soft * 0.35 + core * 0.55) * uAlpha, 0.0, 0.95);
  if (a < 0.01) discard;
  vec3 col = mix(vec3(0.76, 0.86, 0.96), vec3(1.0, 1.0, 1.0), clamp(core * 0.9 + star * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(col * a, a);
}
`;

const GOLD_FRAGMENT = `precision highp float;
varying vec2 vLocal;
uniform float uAlpha;
void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;
  // 四芒星闪光 + 温暖光晕
  float ax = abs(vLocal.x), ay = abs(vLocal.y);
  float crossStar = exp(-ax * 14.0) * (1.0 - smoothstep(0.0, 0.98, ay))
                  + exp(-ay * 14.0) * (1.0 - smoothstep(0.0, 0.98, ax));
  float halo = exp(-r * r * 6.5) * 0.85;
  float core = exp(-r * r * 28.0);
  float a = clamp((crossStar * 0.58 + halo * 0.45 + core * 0.85) * uAlpha, 0.0, 0.98);
  if (a < 0.01) discard;
  vec3 col = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.98, 0.86), clamp(core + crossStar * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(col * a, a);
}
`;

const HALO_FRAGMENT = `precision highp float;
varying vec2 vLocal;
uniform float uAlpha;
uniform vec3 uHaloColor;
void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;
  float glow = pow(max(0.0, 1.0 - r), 2.2) * 0.72 + exp(-r * r * 7.0) * 0.38;
  float a = clamp(glow * uAlpha, 0.0, 0.80);
  if (a < 0.005) discard;
  vec3 col = mix(uHaloColor, vec3(1.0, 0.99, 0.92), exp(-r * r * 4.0));
  gl_FragColor = vec4(col * a, a);
}
`;

const CONFETTI_FRAGMENT = `precision highp float;
varying vec2 vLocal;
uniform float uAlpha;
uniform vec3 uColor;
uniform float uFlutter;
void main() {
  float hw = mix(0.20, 0.88, abs(uFlutter));
  float hh = 0.42;
  if (abs(vLocal.x) > hw || abs(vLocal.y) > hh) discard;
  float ex = smoothstep(hw, hw * 0.72, abs(vLocal.x));
  float ey = smoothstep(hh, hh * 0.65, abs(vLocal.y));
  float sheen = 0.84 + 0.24 * (1.0 - abs(vLocal.y / hh));
  float a = clamp(ex * ey * uAlpha, 0.0, 0.98);
  if (a < 0.02) discard;
  gl_FragColor = vec4(uColor * sheen * a, a);
}
`;

function compileShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Shader 编译失败: ' + info);
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error('Program 链接失败: ' + info);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

/** 计算物体世界正交基（与 anchorToWorldPos 旋转方向严格一致：wy = yaw - anchorYaw）。 */
function computeWorldBasis(yaw, pitch, roll, anchorYaw) {
  const wy = yaw - anchorYaw;
  const cy = Math.cos(wy), sy = Math.sin(wy);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const fx = cy, fz = sy;
  const rx = -sy, rz = cy;
  const fwd = [fx * cp, sp, fz * cp];
  const upP = [-fx * sp, cp, -fz * sp];
  const right = [rx * cr - upP[0] * sr, -upP[1] * sr, rz * cr - upP[2] * sr];
  const up = [upP[0] * cr + rx * sr, upP[1] * cr, upP[2] * cr + rz * sr];
  return { fwd, up, right };
}

export class SantaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
      stencil: false,
      powerPreference: 'default',
    });
    if (!gl) throw new Error('当前浏览器不支持 WebGL，无法渲染圣诞老人。');
    this.gl = gl;

    this.meshProg = createProgram(gl, MESH_VERTEX, MESH_FRAGMENT);
    this.snowProg = createProgram(gl, SPRITE_VERTEX, SNOW_FRAGMENT);
    this.goldProg = createProgram(gl, SPRITE_VERTEX, GOLD_FRAGMENT);
    this.haloProg = createProgram(gl, SPRITE_VERTEX, HALO_FRAGMENT);
    this.confettiProg = createProgram(gl, SPRITE_VERTEX, CONFETTI_FRAGMENT);

    this.meshAttribs = {
      pos: gl.getAttribLocation(this.meshProg, 'aPosition'),
      nrm: gl.getAttribLocation(this.meshProg, 'aNormal'),
      uv: gl.getAttribLocation(this.meshProg, 'aUv'),
    };
    this.meshUniforms = this._collect(this.meshProg, [
      'uViewProj', 'uWorldPos', 'uScale', 'uFwd', 'uUp', 'uRight',
      'uBaseColor', 'uColorFactor', 'uMetallic', 'uRoughness',
      'uEmissive', 'uARMode', 'uGlowBoost',
    ]);

    this.snowU = this._collect(this.snowProg, ['uViewProj', 'uCenter', 'uAxisU', 'uAxisV', 'uSize', 'uSpin', 'uAlpha']);
    this.snowCorner = gl.getAttribLocation(this.snowProg, 'aCorner');
    this.goldU = this._collect(this.goldProg, ['uViewProj', 'uCenter', 'uAxisU', 'uAxisV', 'uSize', 'uSpin', 'uAlpha']);
    this.goldCorner = gl.getAttribLocation(this.goldProg, 'aCorner');
    this.haloU = this._collect(this.haloProg, ['uViewProj', 'uCenter', 'uAxisU', 'uAxisV', 'uSize', 'uSpin', 'uAlpha', 'uHaloColor']);
    this.haloCorner = gl.getAttribLocation(this.haloProg, 'aCorner');
    this.confettiU = this._collect(this.confettiProg, ['uViewProj', 'uCenter', 'uAxisU', 'uAxisV', 'uSize', 'uSpin', 'uAlpha', 'uColor', 'uFlutter']);
    this.confettiCorner = gl.getAttribLocation(this.confettiProg, 'aCorner');

    this.quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    this.santaModel = null;
    this.giftModel = null;
    this.resize();
  }

  _collect(prog, names) {
    const out = {};
    for (const n of names) out[n] = this.gl.getUniformLocation(prog, n);
    return out;
  }

  setModels(santaModel, giftModel) {
    this.santaModel = santaModel;
    this.giftModel = giftModel;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    return { width: w, height: h, dpr };
  }

  _drawModel(model, wp, scale, basis, arMode, glowBoost = 0, boxColors = null) {
    const gl = this.gl;
    const u = this.meshUniforms;
    const a = this.meshAttribs;
    gl.uniform3f(u.uWorldPos, wp[0], wp[1], wp[2]);
    gl.uniform1f(u.uScale, scale);
    gl.uniform3f(u.uFwd, basis.fwd[0], basis.fwd[1], basis.fwd[2]);
    gl.uniform3f(u.uUp, basis.up[0], basis.up[1], basis.up[2]);
    gl.uniform3f(u.uRight, basis.right[0], basis.right[1], basis.right[2]);
    gl.uniform1f(u.uARMode, arMode ? 1 : 0);
    gl.uniform1f(u.uGlowBoost, glowBoost);

    for (let i = 0; i < model.primitives.length; i++) {
      const prim = model.primitives[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, prim.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, prim.ibo);
      if (a.pos >= 0) { gl.enableVertexAttribArray(a.pos); gl.vertexAttribPointer(a.pos, 3, gl.FLOAT, false, prim.stride, 0); }
      if (a.nrm >= 0) { gl.enableVertexAttribArray(a.nrm); gl.vertexAttribPointer(a.nrm, 3, gl.FLOAT, false, prim.stride, 12); }
      if (a.uv >= 0) { gl.enableVertexAttribArray(a.uv); gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, prim.stride, 24); }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, prim.baseColorTexture);
      let cf = prim.baseColorFactor || [1, 1, 1, 1];
      let em = prim.emissive || [0, 0, 0];
      if (boxColors) {
        if (i === 0 && boxColors.body) { cf = boxColors.body; em = boxColors.emissiveBody || em; }
        else if (i === 1 && boxColors.lid) { cf = boxColors.lid; em = boxColors.emissiveLid || em; }
        else if (i === 2 && boxColors.ribbon) { cf = boxColors.ribbon; em = boxColors.emissiveRibbon || em; }
      }
      gl.uniform4f(u.uColorFactor, cf[0], cf[1], cf[2], cf[3] ?? 1);
      gl.uniform1f(u.uMetallic, prim.metallic ?? 0.08);
      gl.uniform1f(u.uRoughness, prim.roughness ?? 0.45);
      gl.uniform3f(u.uEmissive, em[0], em[1], em[2]);
      gl.drawElements(gl.TRIANGLES, prim.indexCount, prim.indexType, 0);
    }
  }

  _drawParticleBatch(prog, uniforms, cornerLoc, list, kindFilter, gyroCam, axisU, axisV) {
    const gl = this.gl;
    gl.useProgram(prog);
    gl.uniformMatrix4fv(uniforms.uViewProj, false, gyroCam.viewProjMat);
    gl.uniform3f(uniforms.uAxisU, axisU[0], axisU[1], axisU[2]);
    gl.uniform3f(uniforms.uAxisV, axisV[0], axisV[1], axisV[2]);
    gl.enableVertexAttribArray(cornerLoc);
    gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);

    for (const p of list) {
      if (p.kind !== kindFilter) continue;
      let alpha = p.alpha;
      if (p.maxAge < Infinity) {
        const t = p.age / p.maxAge;
        alpha *= Math.min(1, t * 5) * Math.max(0, 1 - t * t);
      } else {
        // 闪烁呼吸感
        alpha *= 0.72 + 0.28 * Math.sin(p.age * (p.kind === 'gold' ? 3.2 : 1.4) + p.phase);
      }
      if (alpha <= 0.01) continue;
      const wp = gyroCam.anchorToWorldPos(p.x, p.y, p.z);
      gl.uniform3f(uniforms.uCenter, wp[0], wp[1], wp[2]);
      gl.uniform1f(uniforms.uSize, p.size);
      gl.uniform1f(uniforms.uSpin, p.spin);
      gl.uniform1f(uniforms.uAlpha, alpha);
      if (uniforms.uColor && p.color) {
        gl.uniform3f(uniforms.uColor, p.color[0], p.color[1], p.color[2]);
        gl.uniform1f(uniforms.uFlutter, Math.sin(p.age * (p.flutterFreq || 5.0) + (p.phase || 0)));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.disableVertexAttribArray(cornerLoc);
  }

  render(scene, gyroCam, { arMode = false } = {}) {
    const gl = this.gl;
    if (gl.isContextLost() || !this.santaModel) return;

    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);

    const camFwd = gyroCam.getForward();
    const refUp = Math.abs(camFwd[1]) > 0.92 ? [0, 0, -1] : [0, 1, 0];
    const axisU = vec3Normalize(...vec3Cross(camFwd, refUp));
    const axisV = vec3Cross(axisU, camFwd);

    // 1. 先绘制发光礼盒背后的暖金光晕（无深度写入）
    const g = scene.gift;
    const giftColors = g.giftDef?.boxColors || null;
    const giftVisible = (g.state === 'dropping' || g.state === 'hovering' || g.state === 'opening') && g.scale > 0.02;
    if (giftVisible) {
      const hc = giftColors?.halo || [1.0, 0.80, 0.32];
      const haloBoost = g.giftDef?.isSecret ? 1.25 : 1.0;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
      gl.useProgram(this.haloProg);
      gl.uniformMatrix4fv(this.haloU.uViewProj, false, gyroCam.viewProjMat);
      gl.uniform3f(this.haloU.uAxisU, axisU[0], axisU[1], axisU[2]);
      gl.uniform3f(this.haloU.uAxisV, axisV[0], axisV[1], axisV[2]);
      const gwp = gyroCam.anchorToWorldPos(g.x, g.y, g.z);
      gl.uniform3f(this.haloU.uCenter, gwp[0], gwp[1], gwp[2]);
      gl.uniform1f(this.haloU.uSize, 0.44 * g.scale * haloBoost);
      gl.uniform1f(this.haloU.uSpin, 0);
      gl.uniform1f(this.haloU.uAlpha, Math.min(0.80, 0.56 * g.glowPulse * haloBoost));
      gl.uniform3f(this.haloU.uHaloColor, hc[0], hc[1], hc[2]);
      gl.enableVertexAttribArray(this.haloCorner);
      gl.vertexAttribPointer(this.haloCorner, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(this.haloCorner);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // 2. 绘制 3D 圣诞老人雪橇 & 3D 礼盒（不透明刚体）
    gl.useProgram(this.meshProg);
    gl.uniformMatrix4fv(this.meshUniforms.uViewProj, false, gyroCam.viewProjMat);
    gl.uniform1i(this.meshUniforms.uBaseColor, 0);

    const s = scene.santa;
    const visualScale = gyroCam.aspect < 0.9 ? SANTA_VISUAL_SCALE_PORTRAIT : SANTA_VISUAL_SCALE_LANDSCAPE;
    const sleighScale = s.length * visualScale * (s.scaleMult ?? 1.0);
    const sleighPos = gyroCam.anchorToWorldPos(s.x, s.y, s.z);
    const sleighBasis = computeWorldBasis(
      s.yaw,
      s.pitch + (s.wigglePitch || 0),
      s.roll + (s.wiggleRoll || 0),
      gyroCam.anchorYaw
    );
    this._drawModel(this.santaModel, sleighPos, sleighScale, sleighBasis, arMode, 0.25);

    if (giftVisible && this.giftModel) {
      const gPos = gyroCam.anchorToWorldPos(g.x, g.y, g.z);
      const gBasis = computeWorldBasis(g.yaw, 0.06 * Math.sin(scene.clock * 1.9), 0.05 * Math.cos(scene.clock * 1.5), gyroCam.anchorYaw);
      this._drawModel(this.giftModel, gPos, g.scale, gBasis, arMode, g.glowPulse * (g.giftDef?.isSecret ? 1.35 : 1.0), giftColors);
    }

    for (const loc of Object.values(this.meshAttribs)) {
      if (loc >= 0) gl.disableVertexAttribArray(loc);
    }

    // 3. 绘制 360° 白色雪花与暖金色星尘 + 拖尾/爆裂粒子
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);

    this._drawParticleBatch(this.snowProg, this.snowU, this.snowCorner, scene.ambientParticles, 'snow', gyroCam, axisU, axisV);
    this._drawParticleBatch(this.goldProg, this.goldU, this.goldCorner, scene.ambientParticles, 'gold', gyroCam, axisU, axisV);
    this._drawParticleBatch(this.snowProg, this.snowU, this.snowCorner, scene.burstParticles, 'snow', gyroCam, axisU, axisV);
    this._drawParticleBatch(this.goldProg, this.goldU, this.goldCorner, scene.burstParticles, 'gold', gyroCam, axisU, axisV);
    this._drawParticleBatch(this.confettiProg, this.confettiU, this.confettiCorner, scene.burstParticles, 'confetti', gyroCam, axisU, axisV);

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
  }
}
