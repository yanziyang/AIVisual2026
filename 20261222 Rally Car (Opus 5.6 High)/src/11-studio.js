// The breakdown: camera path around the bare chassis, the onboard camera's field of view, and layer wipes.
const Studio = (() => {
  const freeze = new THREE.WebGLRenderTarget(960, 540, { depthBuffer: false });
  const copy = fsPass('uniform sampler2D t; varying vec2 vUv; void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);}', { t: { value: null } });
  const group = new THREE.Group(); let picMat, lineMat;
  // [film second, camera x y z, target x y z, field of view]
  const keys = [
    [20.3, 0, 0, 0, 0, 0, 0, 63], [21.5, .80, 1.62, 1.55, -.16, 1.02, -.22, 46], [22.6, 1.62, 1.42, 1.38, -.02, 1.02, -.02, 42], [23.6, 1.42, 1.22, -.10, -.30, .98, -.10, 38],
    [24.6, .13, 1.20, .03, -.325, 1.015, -.35, 38], [25.6, -.10, 1.155, -.02, -.320, 1.03, -.37, 36], [26.4, .16, 1.34, -.62, -.33, 1.03, -.20, 42], [27.4, -1.02, 1.12, -.72, -.34, 1.06, -.08, 38],
    [28.6, -2.75, .72, -2.55, .02, .64, -.12, 40], [30.2, -3.25, .66, -1.50, .02, .62, -.02, 40], [31.6, -3.05, .70, .95, .0, .62, .22, 40], [32.8, -2.05, 1.30, 3.0, .0, .72, .1, 42], [33.7, .10, 1.75, 2.75, -.05, .98, -.2, 46], [34.6, 0, 0, 0, 0, 0, 0, 63]];
  const E = new THREE.Euler(), m4 = new THREE.Matrix4(), up = V3(0, 1, 0);
  function onboardKey(k) {
    const m = m4.makeRotationFromEuler(E.set(camBase.pitch, camBase.yaw, camBase.roll, 'YXZ')), f = V3(0, 0, -1).applyMatrix4(m);
    k.splice(1, 6, camBase.x, camBase.y, camBase.z, camBase.x + f.x * .9, camBase.y + f.y * .9, camBase.z + f.z * .9);
  }
  const path = t => {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[min(keys.length - 1, i + 2)], u = clamp((t - b[0]) / (c[0] - b[0])), o = [], first = i === 0, last = i === keys.length - 2;
    for (let j = 1; j < 8; j++) {   // cubic through the keys, at rest at both ends
      const h = c[0] - b[0], m0 = first ? 0 : (c[j] - a[j]) / (c[0] - a[0]) * h, m1 = last ? 0 : (d[j] - b[j]) / (d[0] - b[0]) * h, u2 = u * u, u3 = u2 * u;
      o.push((2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m1);
    }
    return o;
  };
  function lookAt(m, p, q, roll = 0) { const e = V3(...p), z = V3(...q); m.lookAt(e, z, up).setPosition(e); if (roll) m.multiply(m4.makeRotationZ(roll)); return m; }
  function build() {
    onboardKey(keys[0]); onboardKey(keys[keys.length - 1]);
    const d = .66, h = Math.tan(31.5 * PI / 180) * d, w = h * 16 / 9, C = [[-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d]], M = new THREE.Matrix4().makeRotationFromEuler(E.set(camBase.pitch, camBase.yaw, camBase.roll, 'YXZ')).setPosition(camBase.x, camBase.y, camBase.z);
    const vs = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}';
    picMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: freeze.texture }, a: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,a); }' });
    lineMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform float a; void main(){ gl_FragColor=vec4(pow(vec3(1.,.42,.07)*.25,vec3(1./3.)),a); }' });
    const pg = new THREE.PlaneGeometry(2 * w, 2 * h); pg.translate(0, 0, -d); const pic = new THREE.Mesh(pg, picMat); pic.renderOrder = 6;
    const seg = []; for (let i = 0; i < 4; i++) { seg.push([[0, 0, -.02], C[i]], [C[i], C[(i + 1) % 4]]); }
    group.add(pic); for (const [a, b] of seg) { const g = Shape.tube([a, b], .0016, 1, 5), l = new THREE.Mesh(g, lineMat); l.renderOrder = 7; group.add(l); }
    group.traverse(o => { o.frustumCulled = false; o.matrixAutoUpdate = false; o.userData.studio = true; }); group.matrix.copy(M); Car.cabin.add(group); Car.cabin.updateMatrixWorld(true);
  }
  function grab() { copy.u.t.value = rtMain.texture; copy.render(renderer, freeze); }
  return { path, lookAt, build, grab, group, setFrustum(pic, line) { picMat.uniforms.a.value = pic; lineMat.uniforms.a.value = line; group.visible = line > .01; group.children.forEach(c => c.visible = c.material === picMat ? pic > .01 : line > .01); } };
})();
