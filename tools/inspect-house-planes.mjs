// Second report: the big flat faces (walls, floors, ceilings) of the house per mesh, to see whether the front wall has a real door hole.
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const FILE = 'src/assets/city/house/uk_house.glb';
const REPORT = 'Docs/house-planes-report.md';

function stripTextures(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    for (const k of ['normalTexture', 'occlusionTexture', 'emissiveTexture']) delete m[k];
    if (m.pbrMetallicRoughness) for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) delete m.pbrMetallicRoughness[k];
  }
  let js = Buffer.from(JSON.stringify(json), 'utf8');
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const rest = buf.subarray(20 + jsonLen);
  const head = Buffer.alloc(20);
  head.write('glTF', 0, 'ascii');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + js.length + rest.length, 8);
  head.writeUInt32LE(js.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, js, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length);
}

const gltf = await new Promise((res, rej) => new GLTFLoader().parse(stripTextures(fs.readFileSync(FILE)), '', res, rej));
gltf.scene.updateMatrixWorld(true);
const f2 = (n) => (Math.round(n * 100) / 100).toFixed(2);
const groups = new Map();
gltf.scene.traverse((o) => {
  if (!o.isMesh) return;
  const mat = Array.isArray(o.material) ? o.material[0] : o.material;
  const pos = o.geometry.getAttribute('position');
  const idx = o.geometry.index;
  const n = (idx ? idx.count : pos.count) / 3;
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let t = 0; t < n; t++) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t * 3 + k) : t * 3 + k).applyMatrix4(o.matrixWorld);
    const cr = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0]));
    const area = cr.length() / 2;
    if (area < 1e-6) continue;
    const nm = cr.normalize();
    const ax = Math.abs(nm.x) > 0.98 ? 'x' : Math.abs(nm.y) > 0.98 ? 'y' : Math.abs(nm.z) > 0.98 ? 'z' : null;
    if (!ax) continue;
    const sign = nm[ax] > 0 ? '+' : '-';
    const plane = Math.round(((v[0][ax] + v[1][ax] + v[2][ax]) / 3) / 0.05) * 0.05;
    const key = `${mat.name} ${sign}${ax} @${f2(plane)}`;
    const g = groups.get(key) ?? { area: 0, n: 0, box: new THREE.Box3() };
    g.area += area;
    g.n++;
    v.forEach((p) => g.box.expandByPoint(p));
    groups.set(key, g);
  }
});
const rows = [...groups].filter(([, g]) => g.area >= 0.8).sort((a, b) => b[1].area - a[1].area);
const out = ['# House flat faces (material, facing direction, plane position) with area >= 0.8 m2, biggest first', '', 'A face "+z @4.00" looks toward +z (the front) and sits at z = 4.00. Check the bbox to see whether the front wall is one solid sheet or has a door hole.', ''];
for (const [k, g] of rows) out.push(`- ${k}: ${f2(g.area)} m2, ${g.n} tris, x ${f2(g.box.min.x)}..${f2(g.box.max.x)} y ${f2(g.box.min.y)}..${f2(g.box.max.y)} z ${f2(g.box.min.z)}..${f2(g.box.max.z)}`);
fs.writeFileSync(REPORT, out.join('\n') + '\n');
console.log(out.join('\n'));
