// Maths helpers, settings, renderer and render targets.
const { Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Euler, Color, BufferGeometry, BufferAttribute, Mesh, Object3D, Scene, PerspectiveCamera, OrthographicCamera, ShaderMaterial, RawShaderMaterial } = THREE;
const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const PI = Math.PI, TAU = PI * 2;
function makeRng(seed) { let s = seed >>> 0; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (a, b) => a + (b - a) * f(); f.pick = a => a[Math.floor(f() * a.length)]; return f; }
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const timers = []; const later = (s, fn) => timers.push([s, fn]); const runTimers = dt => { for (let i = timers.length - 1; i >= 0; i--) if ((timers[i][0] -= dt) <= 0) timers.splice(i, 1)[0][1](); };
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const TEST = params.has('test');

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('slackwater.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('slackwater.' + k, JSON.stringify(v)); } catch { } } };
const settings = Object.assign({ sens: 1, fov: 80, volume: .8, music: .7, quality: 'auto', difficulty: 1, invert: false, toggleAds: false, toggleCrouch: true, subs: true, shake: true }, store.get('settings', {}));

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.setPixelRatio(1); renderer.info.autoReset = false; renderer.sortObjects = true;
const gl = renderer.getContext();
const HF = THREE.HalfFloatType;
const mkRT = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, o));
const rtMain = mkRT(64, 64, { depthBuffer: true }), rtB = [0, 1, 2, 3].map(() => mkRT(32, 32)), rtB2 = [0, 1, 2].map(() => mkRT(32, 32));

const scene = new Scene(), sceneFx = new Scene(), sceneGun = new Scene(), sceneShadow = new Scene();
for (const s of [scene, sceneFx, sceneGun]) s.matrixWorldAutoUpdate = true;
const camera = new PerspectiveCamera(80, 16 / 9, .06, 900), gunCam = new PerspectiveCamera(52, 16 / 9, .02, 20);
camera.rotation.order = 'YXZ';

// Every shader shares these uniform objects.
const U = {
  uTime: { value: 0 }, uCam: { value: V3() }, uTex: { value: null }, uNrm: { value: null },
  uGridA: { value: null }, uGridB: { value: null }, uGridBox: { value: new Vector4(0, 0, 1, 1) },
  uSun: { value: V3(-.55, .62, .38).normalize() }, uSunCol: { value: new Color() }, uSkyUp: { value: new Color() }, uSkyDn: { value: new Color() }, uFog: { value: new Color() }, uFogK: { value: .012 },
  uShadow: { value: null }, uShadowM: { value: new Matrix4() }, uShadowOn: { value: 1 },
  uDynP: { value: [0, 1, 2, 3].map(() => new Vector4(0, -99, 0, 0)) }, uDynC: { value: [0, 1, 2, 3].map(() => V3()) },
  uSpecP: { value: [...Array(6)].map(() => V3(0, -99, 0)) }, uSpecC: { value: [...Array(6)].map(() => V3()) },
  uTorch: { value: 0 }, uTorchP: { value: V3() }, uTorchD: { value: V3(0, 0, -1) }, uPower: { value: 1 }, uDawn: { value: 0 }, uAurora: { value: 1 }, uScroll: { value: 0 },
};
