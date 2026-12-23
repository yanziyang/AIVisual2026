// Shading code shared by all levels, and one tileable noise image.
const noiseTex = (() => {
  const n = 512, R = rng(9), out = new Uint8Array(n * n * 4), layer = (per, seed) => { const r = rng(seed), g = new Float32Array(per * per).map(() => r()); return (x, y) => { x = x / n * per; y = y / n * per; const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = g[Y % per * per + X % per], b = g[Y % per * per + (X + 1) % per], c = g[(Y + 1) % per * per + X % per], d = g[(Y + 1) % per * per + (X + 1) % per]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const o1 = [8, 16, 32, 64, 128].map((p, i) => [layer(p, 20 + i), .5 ** (i + 1) * 1.03]), o2 = [4, 8, 16, 32, 64].map((p, i) => [layer(p, 40 + i), .5 ** (i + 1) * 1.03]), o3 = [8, 16, 32, 64].map((p, i) => [layer(p, 60 + i), .5 ** (i + 1) * 1.07]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0, c = 0; for (const [f, w] of o1) a += w * f(x, y); for (const [f, w] of o2) b += w * f(x, y); for (const [f, w] of o3) c += w * (1 - Math.abs(2 * f(x, y) - 1)); const i = (y * n + x) * 4; out[i] = 255 * a; out[i + 1] = 255 * b; out[i + 2] = 255 * c; out[i + 3] = 255 * R(); }
  return texture(n, n, gl.RGBA8, { data: out, mips: true, wrap: gl.REPEAT, af: 4 });
})();
const GLSL = `
uniform sampler2D uNoise;uniform float uTime,uFrame;uniform vec3 uSun;
#define sat(x) clamp(x,0.,1.)
const vec3 SUNC=vec3(1.,.83,.60)*5.2;
vec4 nz(vec2 p){return texture(uNoise,p);}
float ign(vec2 p){p+=5.588238*mod(uFrame,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float hash1(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return float(x)/4294967295.;}
// light on wood, from the size of the trunk down to the molecules: one low sun, soft light from the open side
vec3 litWood(vec3 alb,vec3 n,vec3 v,float ao,float sh,float gloss,float cool){
  float nl=dot(n,uSun);vec3 h=normalize(uSun+v);
  vec3 amb=mix(vec3(.50,.52,.46),vec3(.42,.56,.72),cool)*(.62+.38*n.z)*ao;
  vec3 c=alb*(SUNC*sh*(sat(nl)*.82+.18*sat(nl*.5+.5)*ao)+amb);
  float fr=pow(1.-sat(dot(n,v)),4.);
  return c+gloss*(SUNC*sh*sat(nl)*pow(sat(dot(n,h)),mix(18.,60.,gloss))*.35+fr*amb*.5);
}`;
