/**
 * 程序化 3D 圣诞模型生成器（零外部依赖）：
 * 1. buildProceduralSantaSleigh(gl)：当 public/models/santa_sleigh.glb 暂不存在时自动启用
 *    （红金雪橇、弯翘金色滑轨、暖光提灯、圆润圣诞老人、毛边小红帽、大礼袋与露角小礼盒）
 *    统一坐标系：+X = 车头朝向, +Y = 向上, +Z = 右侧，总长归一化为 1.0 单位。
 * 2. buildProceduralGiftBox(gl)：发光的 3D 红金蝴蝶结礼盒（盒身 + 盒盖 + 十字金丝带 + 立体蝴蝶结）。
 */

function createWhiteFallbackTexture(gl) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return tex;
}

class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.indices = [];
  }

  _addVert(x, y, z, nx, ny, nz, u = 0, v = 0) {
    const idx = this.positions.length / 3;
    const nl = Math.hypot(nx, ny, nz) || 1;
    this.positions.push(x, y, z);
    this.normals.push(nx / nl, ny / nl, nz / nl);
    this.uvs.push(u, v);
    return idx;
  }

  addBox(cx, cy, cz, sx, sy, sz, rotZ = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cr = Math.cos(rotZ), sr = Math.sin(rotZ);
    const xf = (x, y, z) => [cx + x * cr - y * sr, cy + x * sr + y * cr, cz + z];
    const nf = (nx, ny, nz) => [nx * cr - ny * sr, nx * sr + ny * cr, nz];
    const faces = [
      [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz], [1, 0, 0]],
      [[-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-hx, -hy, -hz], [-1, 0, 0]],
      [[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [0, 1, 0]],
      [[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [0, -1, 0]],
      [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1]],
      [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1]],
    ];
    for (const [a, b, c, d, n] of faces) {
      const wn = nf(...n);
      const i0 = this._addVert(...xf(...a), ...wn, 0, 0);
      const i1 = this._addVert(...xf(...b), ...wn, 1, 0);
      const i2 = this._addVert(...xf(...c), ...wn, 1, 1);
      const i3 = this._addVert(...xf(...d), ...wn, 0, 1);
      this.indices.push(i0, i1, i2, i0, i2, i3);
    }
  }

  addSphere(cx, cy, cz, rx, ry = rx, rz = rx, segU = 16, segV = 12) {
    const start = this.positions.length / 3;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const phi = v * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * Math.PI * 2;
        const ct = Math.cos(theta), st = Math.sin(theta);
        const nx = sp * ct, ny = cp, nz = sp * st;
        this._addVert(
          cx + rx * nx, cy + ry * ny, cz + rz * nz,
          nx / Math.max(0.01, rx), ny / Math.max(0.01, ry), nz / Math.max(0.01, rz),
          u, v
        );
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = start + iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        this.indices.push(a, c, b, b, c, d);
      }
    }
  }

  addCone(cx, cy, cz, rBot, height, tiltZ = 0, seg = 16) {
    const cr = Math.cos(tiltZ), sr = Math.sin(tiltZ);
    const xf = (x, y, z) => [cx + x * cr - y * sr, cy + x * sr + y * cr, cz + z];
    const nf = (nx, ny, nz) => [nx * cr - ny * sr, nx * sr + ny * cr, nz];
    const slope = rBot / Math.max(0.01, height);
    const baseStart = this.positions.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      this._addVert(...xf(rBot * ca, 0, rBot * sa), ...nf(ca, slope, sa), i / seg, 0);
      this._addVert(...xf(0, height, 0), ...nf(ca, slope, sa), i / seg, 1);
    }
    for (let i = 0; i < seg; i++) {
      const a = baseStart + i * 2;
      this.indices.push(a, a + 1, a + 2);
    }
    const center = this._addVert(...xf(0, 0, 0), ...nf(0, -1, 0), 0.5, 0.5);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const b = ((i + 1) / seg) * Math.PI * 2;
      const i0 = this._addVert(...xf(rBot * Math.cos(a), 0, rBot * Math.sin(a)), ...nf(0, -1, 0));
      const i1 = this._addVert(...xf(rBot * Math.cos(b), 0, rBot * Math.sin(b)), ...nf(0, -1, 0));
      this.indices.push(center, i0, i1);
    }
  }

  addTorus(cx, cy, cz, majorR, minorR, segU = 18, segV = 10, rxScale = 1, ryScale = 1, rzScale = 1, rotZ = 0, rotX = 0) {
    const start = this.positions.length / 3;
    const czr = Math.cos(rotZ), szr = Math.sin(rotZ);
    const cxr = Math.cos(rotX), sxr = Math.sin(rotX);
    const rot = (x, y, z) => {
      const y1 = y * cxr - z * sxr;
      const z1 = y * sxr + z * cxr;
      return [x * czr - y1 * szr, x * szr + y1 * czr, z1];
    };
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let iv = 0; iv <= segV; iv++) {
        const v = (iv / segV) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const lx = (majorR + minorR * cv) * cu * rxScale;
        const ly = (majorR + minorR * cv) * su * ryScale;
        const lz = minorR * sv * rzScale;
        const [wx, wy, wz] = rot(lx, ly, lz);
        const [wnx, wny, wnz] = rot(cv * cu, cv * su, sv);
        this._addVert(cx + wx, cy + wy, cz + wz, wnx, wny, wnz, iu / segU, iv / segV);
      }
    }
    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = start + iu * stride + iv;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        this.indices.push(a, c, b, b, c, d);
      }
    }
  }

  /** 沿折线路径挤出平滑管体（用于弯翘金滑轨与支撑柱）。 */
  addTube(points, radius, seg = 10) {
    const start = this.positions.length / 3;
    const rings = points.length;
    for (let i = 0; i < rings; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(rings - 1, i + 1)];
      let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      // 参考向量选与切线不共线轴
      const rx0 = Math.abs(tz) < 0.85 ? 0 : 0;
      const ry0 = Math.abs(tz) < 0.85 ? 0 : 1;
      const rz0 = Math.abs(tz) < 0.85 ? 1 : 0;
      // binormal = t x ref
      let bx = ty * rz0 - tz * ry0, by = tz * rx0 - tx * rz0, bz = tx * ry0 - ty * rx0;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      // normal = b x t
      const nx = by * tz - bz * ty, ny = bz * tx - bx * tz, nz = bx * ty - by * tx;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const dnx = nx * ca + bx * sa;
        const dny = ny * ca + by * sa;
        const dnz = nz * ca + bz * sa;
        this._addVert(
          p[0] + dnx * radius,
          p[1] + dny * radius,
          p[2] + dnz * radius,
          dnx, dny, dnz,
          i / Math.max(1, rings - 1),
          j / seg
        );
      }
    }
    const stride = seg + 1;
    for (let i = 0; i < rings - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const a = start + i * stride + j;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        this.indices.push(a, c, b, b, c, d);
      }
    }
  }

  upload(gl, whiteTex, material) {
    const vCount = this.positions.length / 3;
    const interleaved = new Float32Array(vCount * 8);
    for (let i = 0; i < vCount; i++) {
      const o = i * 8;
      interleaved[o] = this.positions[i * 3];
      interleaved[o + 1] = this.positions[i * 3 + 1];
      interleaved[o + 2] = this.positions[i * 3 + 2];
      interleaved[o + 3] = this.normals[i * 3];
      interleaved[o + 4] = this.normals[i * 3 + 1];
      interleaved[o + 5] = this.normals[i * 3 + 2];
      interleaved[o + 6] = this.uvs[i * 2];
      interleaved[o + 7] = this.uvs[i * 2 + 1];
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
    const indices = new Uint16Array(this.indices);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return {
      vbo,
      ibo,
      indexCount: indices.length,
      indexType: gl.UNSIGNED_SHORT,
      stride: 32,
      baseColorTexture: whiteTex,
      baseColorFactor: material.color,
      metallic: material.metallic ?? 0.08,
      roughness: material.roughness ?? 0.45,
      emissive: material.emissive ?? [0, 0, 0],
    };
  }
}

/** 生成可爱的红金圣诞雪橇 + 圣诞老人占位 3D 模型（总长约 1.0 单位，+X 朝前）。 */
export function buildProceduralSantaSleigh(gl) {
  const whiteTex = createWhiteFallbackTexture(gl);
  const red = new MeshBuilder();
  const gold = new MeshBuilder();
  const cream = new MeshBuilder();
  const skin = new MeshBuilder();
  const dark = new MeshBuilder();
  const bag = new MeshBuilder();
  const green = new MeshBuilder();
  const glow = new MeshBuilder();

  // 1. 左右弯翘金色滑轨 + 支撑柱
  for (const side of [-1, 1]) {
    const z = side * 0.21;
    const runnerPts = [
      [-0.46, -0.22, z],
      [-0.25, -0.24, z],
      [0.05, -0.24, z],
      [0.26, -0.23, z],
      [0.39, -0.17, z],
      [0.47, -0.07, z],
      [0.49, 0.04, z],
      [0.43, 0.11, z],
      [0.36, 0.09, z],
    ];
    gold.addTube(runnerPts, 0.017, 10);
    // 支柱
    gold.addTube([[-0.28, -0.24, z], [-0.26, -0.11, z]], 0.014, 8);
    gold.addTube([[0.18, -0.23, z], [0.16, -0.10, z]], 0.014, 8);
    // 车厢底部横梁
    gold.addTube([[-0.28, -0.23, -0.21], [-0.28, -0.23, 0.21]], 0.011, 8);
    gold.addTube([[0.18, -0.23, -0.21], [0.18, -0.23, 0.21]], 0.011, 8);
  }

  // 2. 红色雪橇车厢主体（底盘 + 左右侧板 + 后靠背 + 前挡板）
  red.addBox(-0.04, -0.09, 0, 0.66, 0.06, 0.44);
  red.addBox(-0.05, 0.01, -0.21, 0.62, 0.18, 0.042);
  red.addBox(-0.05, 0.01, 0.21, 0.62, 0.18, 0.042);
  red.addBox(-0.34, 0.10, 0, 0.06, 0.34, 0.45, -0.18);
  red.addBox(0.28, 0.03, 0, 0.055, 0.26, 0.45, 0.32);

  // 车厢金色包边
  gold.addTube([[-0.38, 0.26, -0.22], [-0.30, 0.10, -0.22], [0.24, 0.10, -0.22], [0.33, 0.15, -0.22]], 0.015, 8);
  gold.addTube([[-0.38, 0.26, 0.22], [-0.30, 0.10, 0.22], [0.24, 0.10, 0.22], [0.33, 0.15, 0.22]], 0.015, 8);
  gold.addTube([[-0.38, 0.26, -0.22], [-0.38, 0.26, 0.22]], 0.016, 8);
  gold.addTube([[0.33, 0.15, -0.22], [0.33, 0.15, 0.22]], 0.016, 8);

  // 车头暖光小提灯
  gold.addTube([[0.34, 0.14, 0], [0.43, 0.18, 0], [0.45, 0.13, 0]], 0.009, 6);
  glow.addSphere(0.45, 0.09, 0, 0.042, 0.048, 0.042, 12, 10);

  // 白色绒边软垫座椅
  cream.addBox(-0.08, -0.02, 0, 0.26, 0.08, 0.36);

  // 3. 车尾鼓鼓的礼物袋 & 探头的小礼物
  bag.addSphere(-0.22, 0.13, -0.05, 0.125, 0.15, 0.125, 14, 10);
  gold.addTorus(-0.22, 0.24, -0.05, 0.052, 0.012, 12, 6, 1, 1, 1, 0, Math.PI * 0.5);
  green.addBox(-0.18, 0.15, 0.11, 0.12, 0.13, 0.12, 0.2);
  gold.addBox(-0.18, 0.15, 0.11, 0.126, 0.134, 0.022, 0.2);
  gold.addBox(-0.18, 0.15, 0.11, 0.022, 0.134, 0.126, 0.2);

  // 4. 圆润可爱的圣诞老人
  // 红棉袄躯干
  red.addSphere(0.05, 0.12, 0, 0.125, 0.145, 0.135, 16, 12);
  // 宽黑腰带 + 金色腰扣
  dark.addTorus(0.05, 0.075, 0, 0.122, 0.018, 16, 8, 0.96, 1.0, 1.04, 0, Math.PI * 0.5);
  gold.addBox(0.172, 0.075, 0, 0.022, 0.045, 0.055);
  // 左右伸出的手臂与白袖口
  red.addSphere(0.10, 0.16, -0.13, 0.068, 0.048, 0.048, 10, 8);
  red.addSphere(0.10, 0.16, 0.13, 0.068, 0.048, 0.048, 10, 8);
  cream.addSphere(0.155, 0.16, -0.14, 0.036, 0.036, 0.036, 10, 8);
  cream.addSphere(0.155, 0.16, 0.14, 0.036, 0.036, 0.036, 10, 8);
  // 暖肤色小脸 + 大白胡子 + 小红鼻 + 笑眼
  skin.addSphere(0.055, 0.30, 0, 0.088, 0.085, 0.085, 16, 12);
  cream.addSphere(0.105, 0.245, 0, 0.078, 0.068, 0.086, 14, 10);
  red.addSphere(0.145, 0.295, 0, 0.019, 0.017, 0.019, 10, 8);
  dark.addSphere(0.132, 0.318, -0.028, 0.011, 0.012, 0.011, 8, 6);
  dark.addSphere(0.132, 0.318, 0.028, 0.011, 0.012, 0.011, 8, 6);
  // 毛茸茸白帽檐 + 小红尖帽 + 白毛球
  cream.addTorus(0.048, 0.355, 0, 0.084, 0.024, 16, 8, 1, 1, 1, 0.15, Math.PI * 0.5);
  red.addCone(0.035, 0.36, 0, 0.084, 0.19, 0.42, 16);
  cream.addSphere(-0.046, 0.535, 0, 0.034, 0.034, 0.034, 12, 8);

  return {
    source: 'procedural',
    bounds: { center: [0, 0.14, 0], radius: 0.62, halfExtents: [0.50, 0.42, 0.24] },
    primitives: [
      red.upload(gl, whiteTex, { color: [0.82, 0.13, 0.16, 1], metallic: 0.08, roughness: 0.36 }),
      gold.upload(gl, whiteTex, { color: [0.96, 0.76, 0.28, 1], metallic: 0.78, roughness: 0.24 }),
      cream.upload(gl, whiteTex, { color: [0.97, 0.95, 0.92, 1], metallic: 0.02, roughness: 0.78 }),
      skin.upload(gl, whiteTex, { color: [0.96, 0.76, 0.65, 1], metallic: 0.02, roughness: 0.62 }),
      dark.upload(gl, whiteTex, { color: [0.16, 0.13, 0.12, 1], metallic: 0.18, roughness: 0.42 }),
      bag.upload(gl, whiteTex, { color: [0.68, 0.47, 0.28, 1], metallic: 0.02, roughness: 0.80 }),
      green.upload(gl, whiteTex, { color: [0.16, 0.52, 0.34, 1], metallic: 0.06, roughness: 0.42 }),
      glow.upload(gl, whiteTex, { color: [1.0, 0.92, 0.62, 1], metallic: 0.0, roughness: 0.2, emissive: [0.95, 0.72, 0.25] }),
    ],
  };
}

/** 生成发光的 3D 红金蝴蝶结礼盒（中心 (0,0,0)，宽约 0.28m，方便空投悬浮与拆开）。 */
export function buildProceduralGiftBox(gl) {
  const whiteTex = createWhiteFallbackTexture(gl);
  const red = new MeshBuilder();
  const lidRed = new MeshBuilder();
  const gold = new MeshBuilder();

  // 盒身
  red.addBox(0, -0.02, 0, 0.25, 0.22, 0.25);
  // 略宽的盒盖
  lidRed.addBox(0, 0.105, 0, 0.276, 0.065, 0.276);

  // 十字金色丝带（略微突出避免 z-fighting）
  gold.addBox(0, -0.02, 0, 0.258, 0.224, 0.044);
  gold.addBox(0, -0.02, 0, 0.044, 0.224, 0.258);
  gold.addBox(0, 0.105, 0, 0.284, 0.070, 0.048);
  gold.addBox(0, 0.105, 0, 0.048, 0.070, 0.284);

  // 顶部立体金色蝴蝶结（4 个圆润环结 + 中央结扣）
  gold.addSphere(0, 0.165, 0, 0.028, 0.026, 0.028, 12, 8);
  gold.addTorus(-0.052, 0.195, 0.015, 0.044, 0.014, 16, 8, 1.15, 0.72, 0.65, -0.35, 0.25);
  gold.addTorus(0.052, 0.195, -0.015, 0.044, 0.014, 16, 8, 1.15, 0.72, 0.65, 0.35, -0.25);
  gold.addTorus(0.012, 0.188, 0.052, 0.036, 0.012, 14, 8, 0.72, 0.72, 1.12, 0.25, 0.45);
  gold.addTorus(-0.012, 0.188, -0.052, 0.036, 0.012, 14, 8, 0.72, 0.72, 1.12, -0.25, -0.45);

  return {
    primitives: [
      red.upload(gl, whiteTex, { color: [0.85, 0.14, 0.18, 1], metallic: 0.08, roughness: 0.34, emissive: [0.16, 0.02, 0.02] }),
      lidRed.upload(gl, whiteTex, { color: [0.90, 0.18, 0.21, 1], metallic: 0.08, roughness: 0.32, emissive: [0.18, 0.03, 0.02] }),
      gold.upload(gl, whiteTex, { color: [1.0, 0.80, 0.26, 1], metallic: 0.82, roughness: 0.20, emissive: [0.30, 0.20, 0.04] }),
    ],
  };
}
