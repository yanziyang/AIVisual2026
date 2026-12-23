// Renderer and the buffers each frame passes through.
const canvas = document.getElementById('c'), $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.setPixelRatio(1); renderer.info.autoReset = false;

const HF = THREE.HalfFloatType, near = .4, far = 900;
const mkRT = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o });
const rtWorld = mkRT({ depthBuffer: true }); rtWorld.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const rtRefl = mkRT({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
// the finished cabin picture is stored as a cube root in 8 bits: fine steps in the shadows. Edges are smoothed in the final pass
const rtMain = mkRT({ type: THREE.UnsignedByteType, depthBuffer: true }), rtB1 = mkRT(), rtB2 = mkRT();
const cubeRT = new THREE.WebGLCubeRenderTarget(192, { type: HF, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(.3, 600, cubeRT); cubeCam.matrixWorldAutoUpdate = cubeCam.matrixAutoUpdate = false;
cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem();
cubeCam.children.forEach(c => { c.updateMatrix(); c.matrixWorldAutoUpdate = false; });

const blurPass = { u: { tC: { value: rtWorld.texture }, tD: { value: rtWorld.depthTexture }, uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uOn: { value: 1 } } };

// the camera is clamped to the roll cage behind the driver's right shoulder; it shakes a little on its mount
const camBase = { x: .165, y: 1.262, z: .345, yaw: .165, pitch: -.150, roll: -.045 };
