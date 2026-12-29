import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
const cwd = process.cwd();
const source = process.argv[2] || cwd;
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'md-bench-'));
const entry = path.join(source, 'src/city.ts');
await build({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: path.join(out, 'city.mjs'),
  nodePaths: [path.join(cwd, 'node_modules')],
  define: { 'import.meta.env.BASE_URL': '"./"' },
  plugins: [
    {
      name: 'scene-audit',
      setup(build) {
        build.onLoad({ filter: /\/city\.ts$/ }, (args) => {
          let code = fs.readFileSync(args.path, 'utf8');
          code = code.replace(
            ' return {zoom(delta)',
            ' globalThis.__audit={scene,camera,renderer,root};\n return {zoom(delta)',
          );
          return { contents: code, loader: 'ts' };
        });
      },
    },
  ],
});
class FakeCanvas extends EventTarget {
  width = 300;
  height = 150;
  style = {};
  clientWidth = 390;
  clientHeight = 844;
  getContext(type) {
    if (type === 'webgl2') return null;
    if (type !== '2d') return null;
    return (
      this.ctx ??
      (this.ctx = {
        fillStyle: '',
        font: '',
        globalAlpha: 1,
        fillRect() {},
        clearRect() {},
        fillText() {},
        setTransform() {},
        drawImage() {},
        translate() {},
        rotate() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        closePath() {},
        fill() {},
        stroke() {},
        arc() {},
        strokeRect() {},
        measureText(t) {
          return { width: t.length * 26 };
        },
        createRadialGradient() {
          return { addColorStop() {} };
        },
        createImageData(w, h) {
          return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
        },
        getImageData(_x, _y, w, h) {
          return { data: new Uint8ClampedArray(w * h * 4).fill(255), width: w, height: h };
        },
        putImageData() {},
      })
    );
  }
  setAttribute() {}
  setPointerCapture() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
}
globalThis.HTMLCanvasElement = FakeCanvas;
globalThis.Image = class {
  set src(v) {}
};
globalThis.document = {
  visibilityState: 'visible',
  createElement() {
    return new FakeCanvas();
  },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.window = { devicePixelRatio: 2, location: { search: '?diagnostico=1' } };
globalThis.matchMedia = () => ({ matches: false });
globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
let cb;
globalThis.requestAnimationFrame = (fn) => {
  cb = fn;
  return 1;
};
globalThis.cancelAnimationFrame = () => {
  cb = undefined;
};
const host = {
  clientWidth: 390,
  clientHeight: 844,
  appendChild(el) {
    el.clientWidth = this.clientWidth;
    el.clientHeight = this.clientHeight;
  },
  contains() {
    return true;
  },
  removeChild() {},
};
const { mountCity } = await import(pathToFileURL(path.join(out, 'city.mjs')));
const api = mountCity(
  host,
  () => {},
  () => {},
);
const { root, renderer, camera } = globalThis.__audit;
let meshes = 0,
  triangles = 0;
root.traverse((o) => {
  if (o.isMesh) {
    meshes++;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
  }
});
const timings = [];
for (let i = 0; i < 18; i++) {
  camera.rotation.y += 0.002;
  const ts = performance.now();
  renderer.render(globalThis.__audit.scene, camera);
  const elapsed = performance.now() - ts;
  if (i >= 5) timings.push(elapsed);
}
timings.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    source: path.resolve(source),
    meshes,
    triangles,
    resolution: [renderer.domElement.width, renderer.domElement.height],
    medianMs: timings[Math.floor(timings.length / 2)],
    p95Ms: timings[Math.ceil(timings.length * 0.95) - 1],
  }),
);
api.dispose();
fs.rmSync(out, { recursive: true, force: true });
