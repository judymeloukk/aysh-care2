// Compress a GLB: EXT_meshopt_compression (with filters) for geometry, EXT_texture_webp (max 1024 px) for textures.
// Usage (from the repo root): node scripts/pack-models.mjs <in.glb> <out.glb>
// Used once on the original Skin Care models; keep the uncompressed originals elsewhere if you re-run it.
// No extra install: sharp comes with Next.js and meshoptimizer with @types/three.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [inFile, outFile] = process.argv.slice(2);
const projectDir = process.cwd();
const req = createRequire(path.join(projectDir, "package.json"));
const sharp = req("sharp");
const { MeshoptEncoder } = await import(pathToFileURL(path.join(projectDir, "node_modules/meshoptimizer/index.js")).href);
await MeshoptEncoder.ready;

const glb = fs.readFileSync(inFile);
const jsonLen = glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, 20 + jsonLen).toString("utf8"));
const binStart = 20 + jsonLen + 8;
const bin = glb.subarray(binStart, binStart + glb.readUInt32LE(20 + jsonLen));

const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const align4 = (n) => (n + 3) & ~3;

const chunks = []; // compressed / raw data in buffer 0
let mainLen = 0;
let fallbackLen = 0;
const newViews = [];
function pushMain(bytes) {
  const offset = mainLen;
  chunks.push({ offset, bytes });
  mainLen = align4(mainLen + bytes.length);
  return offset;
}

function readFloats(acc) {
  const bv = json.bufferViews[acc.bufferView];
  const n = NUM[acc.type];
  const stride = bv.byteStride || n * 4;
  const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float32Array(acc.count * n);
  for (let i = 0; i < acc.count; i++)
    for (let c = 0; c < n; c++) out[i * n + c] = bin.readFloatLE(base + i * stride + c * 4);
  return out;
}

/** A meshopt-compressed view: its decoded bytes live in the fallback buffer, its encoded bytes in buffer 0. */
function meshoptView(encoded, count, stride, mode, filter, target) {
  const offset = pushMain(encoded);
  const view = {
    buffer: 1,
    byteOffset: fallbackLen,
    byteLength: count * stride,
    extensions: {
      EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: encoded.length, byteStride: stride, mode, count, ...(filter ? { filter } : {}) },
    },
  };
  if (mode === "ATTRIBUTES") view.byteStride = stride;
  if (target) view.target = target;
  fallbackLen = align4(fallbackLen + count * stride);
  newViews.push(view);
  return newViews.length - 1;
}

let quantized = false;
const done = new Set();
for (const mesh of json.meshes)
  for (const prim of mesh.primitives) {
    for (const [name, index] of Object.entries(prim.attributes)) {
      if (done.has(index)) continue;
      done.add(index);
      const acc = json.accessors[index];
      if (acc.componentType !== 5126) throw new Error(`unexpected ${name} type`);
      const src = readFloats(acc);
      const n = NUM[acc.type];
      if (name === "NORMAL" || name === "TANGENT") {
        // Octahedral unit vectors, 8 bits per component (KHR_mesh_quantization: normalized BYTE).
        const four = new Float32Array(acc.count * 4);
        for (let i = 0; i < acc.count; i++) {
          for (let c = 0; c < n; c++) four[i * 4 + c] = src[i * n + c];
          if (n === 3) four[i * 4 + 3] = 1;
        }
        const filtered = MeshoptEncoder.encodeFilterOct(four, acc.count, 4, 8);
        const enc = MeshoptEncoder.encodeGltfBuffer(filtered, acc.count, 4, "ATTRIBUTES", 0);
        acc.bufferView = meshoptView(enc, acc.count, 4, "ATTRIBUTES", "OCTAHEDRAL", 34962);
        acc.componentType = 5120;
        acc.normalized = true;
        delete acc.byteOffset;
        delete acc.min;
        delete acc.max;
        quantized = true;
      } else {
        // Float positions and UVs keep float32 but share exponents, so they compress well.
        const bits = name === "POSITION" ? 16 : 14;
        const filtered = MeshoptEncoder.encodeFilterExp(src, acc.count, n * 4, bits, name === "POSITION" ? "SharedComponent" : "Separate");
        const enc = MeshoptEncoder.encodeGltfBuffer(filtered, acc.count, n * 4, "ATTRIBUTES", 0);
        acc.bufferView = meshoptView(enc, acc.count, n * 4, "ATTRIBUTES", "EXPONENTIAL", 34962);
        delete acc.byteOffset;
      }
    }
    if (prim.indices !== undefined && !done.has(prim.indices)) {
      done.add(prim.indices);
      const acc = json.accessors[prim.indices];
      const size = COMP[acc.componentType];
      const bv = json.bufferViews[acc.bufferView];
      const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const raw = new Uint8Array(bin.buffer, bin.byteOffset + base, acc.count * size).slice();
      const enc = MeshoptEncoder.encodeGltfBuffer(raw, acc.count, size, "TRIANGLES", 0);
      acc.bufferView = meshoptView(enc, acc.count, size, "TRIANGLES", null, 34963);
      delete acc.byteOffset;
    }
  }

// Textures: at most 1024 px, WebP.
for (const image of json.images || []) {
  const bv = json.bufferViews[image.bufferView];
  const src = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const webp = await sharp(src).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).webp({ quality: 88, effort: 6 }).toBuffer();
  newViews.push({ buffer: 0, byteOffset: pushMain(webp), byteLength: webp.length });
  image.bufferView = newViews.length - 1;
  image.mimeType = "image/webp";
}
for (const tex of json.textures || []) {
  tex.extensions = { ...(tex.extensions || {}), EXT_texture_webp: { source: tex.source } };
  delete tex.source;
}

json.bufferViews = newViews;
json.buffers = [{ byteLength: mainLen }, { byteLength: fallbackLen, extensions: { EXT_meshopt_compression: { fallback: true } } }];
const add = (list, name) => (list.includes(name) ? list : [...list, name]);
json.extensionsUsed = add(add(json.extensionsUsed || [], "EXT_meshopt_compression"), "EXT_texture_webp");
json.extensionsRequired = add(add(json.extensionsRequired || [], "EXT_meshopt_compression"), "EXT_texture_webp");
if (quantized) {
  json.extensionsUsed = add(json.extensionsUsed, "KHR_mesh_quantization");
  json.extensionsRequired = add(json.extensionsRequired, "KHR_mesh_quantization");
}

const body = Buffer.alloc(mainLen);
for (const c of chunks) Buffer.from(c.bytes.buffer, c.bytes.byteOffset, c.bytes.length).copy(body, c.offset);
let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(align4(jsonBuf.length) - jsonBuf.length, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + body.length, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(jsonBuf.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(body.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(outFile, Buffer.concat([header, jh, jsonBuf, bh, body]));
console.log(path.basename(outFile), glb.length, "->", fs.statSync(outFile).size);
