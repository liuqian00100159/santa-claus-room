/**
 * 轻量多网格 glTF 2.0 (.glb) 加载器（用于加载 public/models/santa_sleigh.glb）：
 * - 若文件不存在或 Vite SPA 回退返回了 HTML（魔数不是 'glTF'），安全返回 null，由上层使用程序化红金雪橇占位
 * - 支持多节点 TRS/matrix 层级变换、多 primitive 材质（baseColorTexture / baseColorFactor / metallic / roughness / emissive）
 * - 自动居中并等比归一化：最大水平长度 = 1.0，朝向 +X、+Y 向上
 */

import { mat4Multiply } from './math3d.js';

const COMPONENT_ARRAY = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function identityMat4() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function nodeLocalMatrix(node) {
  if (node.matrix && node.matrix.length === 16) {
    return new Float32Array(node.matrix);
  }
  const t = node.translation || [0, 0, 0];
  const r = node.rotation || [0, 0, 0, 1];
  const s = node.scale || [1, 1, 1];
  const x = r[0], y = r[1], z = r[2], w = r[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  const out = new Float32Array(16);
  out[0] = (1 - (yy + zz)) * s[0];
  out[1] = (xy + wz) * s[0];
  out[2] = (xz - wy) * s[0];
  out[4] = (xy - wz) * s[1];
  out[5] = (1 - (xx + zz)) * s[1];
  out[6] = (yz + wx) * s[1];
  out[8] = (xz + wy) * s[2];
  out[9] = (yz - wx) * s[2];
  out[10] = (1 - (xx + yy)) * s[2];
  out[12] = t[0];
  out[13] = t[1];
  out[14] = t[2];
  out[15] = 1;
  return out;
}

function readAccessor(gltf, binBuffer, binByteOffset, accessorIndex) {
  const acc = gltf.accessors[accessorIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const Typed = COMPONENT_ARRAY[acc.componentType];
  const compCount = TYPE_COMPONENTS[acc.type];
  const itemSize = Typed.BYTES_PER_ELEMENT;
  const byteOffset = binByteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || compCount * itemSize;
  const count = acc.count;
  if (stride === compCount * itemSize && byteOffset % itemSize === 0) {
    return new Typed(binBuffer, byteOffset, count * compCount);
  }
  const out = new Typed(count * compCount);
  const view = new DataView(binBuffer);
  for (let i = 0; i < count; i++) {
    const base = byteOffset + i * stride;
    for (let c = 0; c < compCount; c++) {
      const off = base + c * itemSize;
      if (acc.componentType === 5126) out[i * compCount + c] = view.getFloat32(off, true);
      else if (acc.componentType === 5123) out[i * compCount + c] = view.getUint16(off, true);
      else if (acc.componentType === 5125) out[i * compCount + c] = view.getUint32(off, true);
      else if (acc.componentType === 5121) out[i * compCount + c] = view.getUint8(off);
      else if (acc.componentType === 5122) out[i * compCount + c] = view.getInt16(off, true);
      else out[i * compCount + c] = view.getInt8(off);
    }
  }
  return out;
}

function decodeImageBlob(bytes, mimeType) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([bytes], { type: mimeType || 'image/png' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(new Error('GLB 纹理解码失败: ' + (err?.message || mimeType)));
    };
    img.src = url;
  });
}

function uploadTexture(gl, image) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  if (image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    const isPOT = (v) => (v & (v - 1)) === 0;
    if (isPOT(image.width) && isPOT(image.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }
  return tex;
}

function generateSmoothNormals(positions, indices) {
  const vCount = positions.length / 3;
  const norms = new Float32Array(vCount * 3);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    norms[a] += nx; norms[a + 1] += ny; norms[a + 2] += nz;
    norms[b] += nx; norms[b + 1] += ny; norms[b + 2] += nz;
    norms[c] += nx; norms[c + 1] += ny; norms[c + 2] += nz;
  }
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const l = Math.hypot(norms[o], norms[o + 1], norms[o + 2]) || 1;
    norms[o] /= l; norms[o + 1] /= l; norms[o + 2] /= l;
  }
  return norms;
}

/** 尝试加载 /models/santa_sleigh.glb；不存在或非有效 GLB 时返回 null。 */
export async function tryLoadSantaGLB(gl, url = './models/santa_sleigh.glb') {
  let response;
  try {
    response = await fetch(url, { cache: 'no-cache' });
  } catch (err) {
    console.warn('[ar-santa-demo] 获取 GLB 失败，降级为占位雪橇:', url, err);
    return null;
  }
  if (!response.ok) {
    console.warn('[ar-santa-demo] GLB 响应异常，降级为占位雪橇:', url, response.status);
    return null;
  }
  const ct = response.headers.get('content-type') || '';
  if (ct.includes('text/html')) {
    console.warn('[ar-santa-demo] 未找到 GLB（命中 SPA HTML 回退，请确认文件名是否为 santa_sleigh.glb），降级为占位雪橇:', url);
    return null;
  }

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 20) {
    console.warn('[ar-santa-demo] GLB 文件过小，降级为占位雪橇:', buffer.byteLength);
    return null;
  }
  const view = new DataView(buffer);
  // 检查 glTF 魔数 'glTF' (0x46546c67)，避免误解析 Vite 的 SPA HTML 回退页
  if (view.getUint32(0, true) !== 0x46546c67) {
    console.warn('[ar-santa-demo] 非有效 glTF 2.0 二进制魔数，降级为占位雪橇:', url);
    return null;
  }

  let offset = 12;
  let gltf = null;
  let binOffset = 0;
  const totalLen = Math.min(view.getUint32(8, true), buffer.byteLength);
  while (offset + 8 <= totalLen) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkType === 0x4e4f534a) {
      gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, dataStart, chunkLen)));
    } else if (chunkType === 0x004e4942) {
      binOffset = dataStart;
    }
    offset = dataStart + chunkLen;
  }
  if (!gltf || !gltf.meshes?.length) return null;

  const decodedImages = [];
  for (const imDef of gltf.images || []) {
    if (imDef.bufferView !== undefined) {
      const bv = gltf.bufferViews[imDef.bufferView];
      const bytes = new Uint8Array(buffer, binOffset + (bv.byteOffset || 0), bv.byteLength);
      decodedImages.push(await decodeImageBlob(bytes, imDef.mimeType));
    } else {
      decodedImages.push(null);
    }
  }
  const uploadedTextures = decodedImages.map((img) => uploadTexture(gl, img));
  for (const img of decodedImages) img?.close?.();
  const whiteTex = uploadTexture(gl, null);

  // 递归收集场景节点中的全部网格 primitive 与其世界变换矩阵
  const rawParts = [];
  const collectNode = (nodeIdx, parentMat) => {
    const node = gltf.nodes?.[nodeIdx];
    if (!node) return;
    const worldMat = mat4Multiply(parentMat, nodeLocalMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh];
      for (const prim of mesh.primitives || []) {
        if (prim.attributes?.POSITION === undefined) continue;
        const pos = readAccessor(gltf, buffer, binOffset, prim.attributes.POSITION);
        const vCount = pos.length / 3;
        const uvs = prim.attributes.TEXCOORD_0 !== undefined
          ? new Float32Array(readAccessor(gltf, buffer, binOffset, prim.attributes.TEXCOORD_0))
          : new Float32Array(vCount * 2);
        let indices = prim.indices !== undefined
          ? readAccessor(gltf, buffer, binOffset, prim.indices)
          : null;
        if (!indices) {
          indices = vCount <= 65535 ? new Uint16Array(vCount) : new Uint32Array(vCount);
          for (let i = 0; i < vCount; i++) indices[i] = i;
        } else if (vCount <= 65535 && !(indices instanceof Uint16Array)) {
          indices = Uint16Array.from(indices);
        }
        const nrm = prim.attributes.NORMAL !== undefined
          ? readAccessor(gltf, buffer, binOffset, prim.attributes.NORMAL)
          : generateSmoothNormals(pos, indices);

        const bakedPos = new Float32Array(vCount * 3);
        const bakedNrm = new Float32Array(vCount * 3);
        for (let i = 0; i < vCount; i++) {
          const o = i * 3;
          const x = pos[o], y = pos[o + 1], z = pos[o + 2];
          bakedPos[o] = worldMat[0] * x + worldMat[4] * y + worldMat[8] * z + worldMat[12];
          bakedPos[o + 1] = worldMat[1] * x + worldMat[5] * y + worldMat[9] * z + worldMat[13];
          bakedPos[o + 2] = worldMat[2] * x + worldMat[6] * y + worldMat[10] * z + worldMat[14];

          const nx = nrm[o], ny = nrm[o + 1], nz = nrm[o + 2];
          let wx = worldMat[0] * nx + worldMat[4] * ny + worldMat[8] * nz;
          let wy = worldMat[1] * nx + worldMat[5] * ny + worldMat[9] * nz;
          let wz = worldMat[2] * nx + worldMat[6] * ny + worldMat[10] * nz;
          const nl = Math.hypot(wx, wy, wz) || 1;
          bakedNrm[o] = wx / nl; bakedNrm[o + 1] = wy / nl; bakedNrm[o + 2] = wz / nl;
        }

        const matDef = gltf.materials?.[prim.material ?? 0] || {};
        const pbr = matDef.pbrMetallicRoughness || {};
        const texInfo = pbr.baseColorTexture;
        const texDef = texInfo ? gltf.textures?.[texInfo.index] : null;
        const tex = texDef && uploadedTextures[texDef.source] ? uploadedTextures[texDef.source] : whiteTex;

        rawParts.push({
          positions: bakedPos,
          normals: bakedNrm,
          uvs,
          indices,
          texture: tex,
          baseColorFactor: pbr.baseColorFactor || [1, 1, 1, 1],
          metallic: pbr.metallicFactor ?? 0.1,
          roughness: pbr.roughnessFactor ?? 0.55,
          emissive: matDef.emissiveFactor || [0, 0, 0],
        });
      }
    }
    for (const childIdx of node.children || []) collectNode(childIdx, worldMat);
  };

  const sceneDef = gltf.scenes?.[gltf.scene ?? 0];
  if (sceneDef?.nodes?.length) {
    for (const rootIdx of sceneDef.nodes) collectNode(rootIdx, identityMat4());
  } else {
    collectNode(0, identityMat4());
  }
  if (!rawParts.length) return null;

  // 整体包围盒居中 + 最长水平轴对齐 +X + 等比缩放到总长 1.0
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const part of rawParts) {
    const p = part.positions;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i] < minX) minX = p[i]; if (p[i] > maxX) maxX = p[i];
      if (p[i + 1] < minY) minY = p[i + 1]; if (p[i + 1] > maxY) maxY = p[i + 1];
      if (p[i + 2] < minZ) minZ = p[i + 2]; if (p[i + 2] > maxZ) maxZ = p[i + 2];
    }
  }
  const ex = maxX - minX, ey = maxY - minY, ez = maxZ - minZ;
  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
  const swapXZ = ez > ex * 1.05;
  const scale = 1.0 / Math.max(0.001, Math.max(ex, ey, ez));

  const uintExt = gl.getExtension('OES_element_index_uint');
  const primitives = [];
  let maxRadius = 0;
  let bMinX = Infinity, bMaxX = -Infinity;
  let bMinY = Infinity, bMaxY = -Infinity;
  let bMinZ = Infinity, bMaxZ = -Infinity;
  for (const part of rawParts) {
    const vCount = part.positions.length / 3;
    const indices = part.indices;
    if (indices instanceof Uint32Array && !uintExt) continue;
    const interleaved = new Float32Array(vCount * 8);
    for (let i = 0; i < vCount; i++) {
      const po = i * 3, uo = i * 2, o = i * 8;
      let px = (part.positions[po] - cx) * scale;
      let py = (part.positions[po + 1] - cy) * scale;
      let pz = (part.positions[po + 2] - cz) * scale;
      let nx = part.normals[po], ny = part.normals[po + 1], nz = part.normals[po + 2];
      let fx, fy, fz;
      if (swapXZ) {
        fx = pz; fy = py; fz = -px;
        interleaved[o + 3] = nz; interleaved[o + 4] = ny; interleaved[o + 5] = -nx;
      } else {
        fx = px; fy = py; fz = pz;
        interleaved[o + 3] = nx; interleaved[o + 4] = ny; interleaved[o + 5] = nz;
      }
      interleaved[o] = fx; interleaved[o + 1] = fy; interleaved[o + 2] = fz;
      interleaved[o + 6] = part.uvs[uo];
      interleaved[o + 7] = part.uvs[uo + 1];
      if (fx < bMinX) bMinX = fx; if (fx > bMaxX) bMaxX = fx;
      if (fy < bMinY) bMinY = fy; if (fy > bMaxY) bMaxY = fy;
      if (fz < bMinZ) bMinZ = fz; if (fz > bMaxZ) bMaxZ = fz;
      const d = Math.hypot(fx, fy, fz);
      if (d > maxRadius) maxRadius = d;
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, interleaved, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    primitives.push({
      vbo,
      ibo,
      indexCount: indices.length,
      indexType: indices instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
      stride: 32,
      baseColorTexture: part.texture,
      baseColorFactor: part.baseColorFactor,
      metallic: part.metallic,
      roughness: part.roughness,
      emissive: part.emissive,
    });
  }
  if (!primitives.length) {
    console.warn('[ar-santa-demo] GLB 无可渲染网格，降级为占位雪橇');
    return null;
  }
  const bcx = (bMinX + bMaxX) * 0.5;
  const bcy = (bMinY + bMaxY) * 0.5;
  const bcz = (bMinZ + bMaxZ) * 0.5;
  const bounds = {
    center: [bcx, bcy, bcz],
    radius: Math.max(0.45, maxRadius),
    halfExtents: [(bMaxX - bMinX) * 0.5, (bMaxY - bMinY) * 0.5, (bMaxZ - bMinZ) * 0.5],
  };
  const totalVerts = rawParts.reduce((s, p) => s + p.positions.length / 3, 0);
  const totalTris = primitives.reduce((s, p) => s + p.indexCount / 3, 0);
  console.info(
    `[ar-santa-demo] 已加载 GLB: ${url} (${primitives.length} prim, ${totalVerts} verts, ${Math.round(totalTris)} tris, ${decodedImages.length} images, radius=${bounds.radius.toFixed(3)})`
  );
  return { source: 'glb', primitives, bounds };
}
