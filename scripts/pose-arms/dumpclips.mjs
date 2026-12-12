import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const req = createRequire(process.cwd() + '/package.json');
globalThis.self = globalThis;
const { GLTFLoader } = await import(req.resolve('three/examples/jsm/loaders/GLTFLoader.js'));
const { MeshoptDecoder } = await import(req.resolve('three/examples/jsm/libs/meshopt_decoder.module.js'));
const [src, dst] = process.argv.slice(2);
const buf = readFileSync(src);
const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (g) => {
  const out = {};
  for (const c of g.animations) out[c.name] = Object.fromEntries(c.tracks.map((t) => [t.name, { times: Array.from(t.times), values: Array.from(t.values) }]));
  writeFileSync(dst, JSON.stringify(out)); console.log(Object.keys(out));
}, (e) => { console.error(e); process.exit(1); });
