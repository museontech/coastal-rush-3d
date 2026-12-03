/**
 * Generates a clean, spec-compliant binary GLB 2.0 stylized character model
 * (public/models/sample-astro-bot.glb) so players can test external 3D character
 * import/replacement out of the box or download it as a reference template.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

function makeColoredBox(name, w, h, d, pos, colorHex) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const posAttr = nonIdx.getAttribute('position');
  const normAttr = nonIdx.getAttribute('normal');
  const positions = new Float32Array(posAttr.array);
  const normals = new Float32Array(normAttr.array);
  const c = new THREE.Color(colorHex);
  return { name, positions, normals, pos, color: [c.r, c.g, c.b, 1.0] };
}

const parts = [
  // Boots & Legs (feet grounded at y = 0)
  makeColoredBox('LeftBoot', 0.28, 0.18, 0.42, [-0.18, 0.09, 0.04], 0xef6a5b),
  makeColoredBox('RightBoot', 0.28, 0.18, 0.42, [0.18, 0.09, 0.04], 0xef6a5b),
  makeColoredBox('LeftLeg', 0.22, 0.54, 0.24, [-0.18, 0.45, 0], 0x1e293b),
  makeColoredBox('RightLeg', 0.22, 0.54, 0.24, [0.18, 0.45, 0], 0x1e293b),
  // Torso + Solarpunk Jetpack (faces +Z by default, matching Blender/Meshy convention)
  makeColoredBox('Torso', 0.62, 0.68, 0.38, [0, 1.06, 0], 0xf8f5ef),
  makeColoredBox('ChestStripe', 0.5, 0.18, 0.4, [0, 1.12, 0.02], 0x2eb8a6),
  makeColoredBox('Jetpack', 0.44, 0.48, 0.24, [0, 1.08, -0.28], 0xf59e0b),
  makeColoredBox('JetThrusterL', 0.14, 0.22, 0.14, [-0.13, 0.78, -0.28], 0x38bdf8),
  makeColoredBox('JetThrusterR', 0.14, 0.22, 0.14, [0.13, 0.78, -0.28], 0x38bdf8),
  // Arms
  makeColoredBox('LeftArm', 0.18, 0.56, 0.2, [-0.42, 1.04, 0], 0x2eb8a6),
  makeColoredBox('RightArm', 0.18, 0.56, 0.2, [0.42, 1.04, 0], 0x2eb8a6),
  // Astro-Cat Helmet + Visor + Ears
  makeColoredBox('Helmet', 0.56, 0.5, 0.52, [0, 1.66, 0], 0xf8f5ef),
  makeColoredBox('Visor', 0.42, 0.26, 0.06, [0, 1.66, 0.25], 0x2563eb),
  makeColoredBox('EarLeft', 0.14, 0.2, 0.14, [-0.2, 1.98, 0], 0xf59e0b),
  makeColoredBox('EarRight', 0.14, 0.2, 0.14, [0.2, 1.98, 0], 0xf59e0b),
];

// Pack binary buffer
const chunks = [];
let byteOffset = 0;
const bufferViews = [];
const accessors = [];
const materials = [];
const meshes = [];
const nodes = [];

function pushBuffer(typedArray, target) {
  const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
  const pad = (4 - (bytes.length % 4)) % 4;
  const padded = pad ? Buffer.concat([bytes, Buffer.alloc(pad)]) : bytes;
  const viewIdx = bufferViews.length;
  bufferViews.push({
    buffer: 0,
    byteOffset,
    byteLength: bytes.length,
    target,
  });
  chunks.push(padded);
  byteOffset += padded.length;
  return viewIdx;
}

for (let i = 0; i < parts.length; i++) {
  const p = parts[i];
  const posView = pushBuffer(p.positions, 34962);
  const normView = pushBuffer(p.normals, 34962);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let k = 0; k < p.positions.length; k += 3) {
    minX = Math.min(minX, p.positions[k]);
    minY = Math.min(minY, p.positions[k + 1]);
    minZ = Math.min(minZ, p.positions[k + 2]);
    maxX = Math.max(maxX, p.positions[k]);
    maxY = Math.max(maxY, p.positions[k + 1]);
    maxZ = Math.max(maxZ, p.positions[k + 2]);
  }

  const posAcc = accessors.length;
  accessors.push({
    bufferView: posView,
    componentType: 5126,
    count: p.positions.length / 3,
    type: 'VEC3',
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  });

  const normAcc = accessors.length;
  accessors.push({
    bufferView: normView,
    componentType: 5126,
    count: p.normals.length / 3,
    type: 'VEC3',
  });

  const matIdx = materials.length;
  materials.push({
    name: `${p.name}_Mat`,
    pbrMetallicRoughness: {
      baseColorFactor: p.color,
      metallicFactor: 0.12,
      roughnessFactor: 0.65,
    },
  });

  const meshIdx = meshes.length;
  meshes.push({
    name: p.name,
    primitives: [
      {
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        material: matIdx,
      },
    ],
  });

  nodes.push({
    name: p.name,
    mesh: meshIdx,
    translation: p.pos,
  });
}

const rootNodeIndex = nodes.length;
nodes.push({
  name: 'SampleAstroBot',
  children: parts.map((_, idx) => idx),
});

const binBuffer = Buffer.concat(chunks);
const gltf = {
  asset: { version: '2.0', generator: 'CoastalRush-SampleGLB' },
  scene: 0,
  scenes: [{ name: 'Scene', nodes: [rootNodeIndex] }],
  nodes,
  meshes,
  materials,
  accessors,
  bufferViews,
  buffers: [{ byteLength: binBuffer.length }],
};

const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
const jsonChunk = jsonPad ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;

const totalLength = 12 + 8 + jsonChunk.length + 8 + binBuffer.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // "glTF"
header.writeUInt32LE(2, 4); // version 2
header.writeUInt32LE(totalLength, 8);

const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonChunk.length, 0);
jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(binBuffer.length, 0);
binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

const glb = Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binBuffer]);

const outDir = path.resolve('public/models');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'sample-astro-bot.glb');
fs.writeFileSync(outFile, glb);
console.log(`Generated ${outFile} (${glb.length} bytes)`);
