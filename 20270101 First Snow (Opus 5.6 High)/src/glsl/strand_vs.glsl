// One hair per instance: control points in a texture, drawn as a thin ribbon that always faces the viewer.
uniform sampler2D uPts; uniform int uK, uSeg; uniform mat4 uVP; uniform float uPix, uWide, uMode, uSway, uSeed;      // uMode 0 hair, 1 brows and lashes, 2 wool fibres
out vec3 vP, vT, vW; out float vCov, vSide, vt; flat out vec4 vRnd;
vec3 pt(int s, int k){ k = clamp(k, 0, uK - 1); int i = s*(uK + 1) + 1 + k; return texelFetch(uPts, ivec2(i & 2047, i >> 11), 0).xyz; }
vec3 curve(int s, float t){ float f = clamp(t, 0., 1.)*float(uK - 1); int i = min(int(f), uK - 2); f -= float(i); vec3 a = pt(s, i - 1), b = pt(s, i), c = pt(s, i + 1), d = pt(s, i + 2); if (i == 0) a = 2.*b - c; if (i == uK - 2) d = 2.*c - b; return b + .5*f*(c - a + f*(2.*a - 5.*b + 4.*c - d + f*(3.*(b - c) + d - a))); }
void main(){
  int s = gl_InstanceID, v = gl_VertexID; float t = float(v >> 1)/float(uSeg), sd = float(v & 1)*2. - 1.;
  int h = s*(uK + 1); vec4 H = texelFetch(uPts, ivec2(h & 2047, h >> 11), 0);      // width, random, shade, kind
  vec3 b = curve(s, t + .02), c = curve(s, t - .02), a = (b + c)*.5;
  if (uMode > .5 && uMode < 1.5) { vec3 o = pt(s, 0), m = expression(o) - o; if (H.w > .5) { vec3 e0 = vec3(abs(a.x), a.yz); }
    if (H.w > .5) { float sx = o.x < 0. ? -1. : 1.; vec2 L = lidLine(o.x*sx - 3.04); vec3 e = o - vec3(3.04*sx, 0., -.36); float R = length(e.yz), up = asin(clamp(L.x/R, -1., 1.)), lo = asin(clamp((L.y + .03)/R, -1., 1.)), g = -uFace.x*(up - lo); mat2 M = mat2(cos(g), -sin(g), sin(g), cos(g)); vec2 k = vec2(0., -.36); a.yz = M*(a.yz - k) + k; b.yz = M*(b.yz - k) + k; c.yz = M*(c.yz - k) + k; }
    else { a += m; b += m; c += m; } }
  if (uMode < .5) { float w = smoothstep(-2., -20., a.y), q = uTurn.w; vec3 sw = vec3(sin(q*.9 + a.y*.15 + H.y*1.3), 0., cos(q*.7 + a.y*.12 + H.y))*w*uSway; a += sw; b += sw; c += sw; }
  a = turnHead(a); b = turnHead(b); c = turnHead(c);
  vec3 T = normalize(b - c), V = normalize(uEye - a), S = normalize(cross(T, V)); float w = H.x*uWide*(1. - smoothstep(.55, 1., t)*.75), dist = length(uEye - a), px = uPix*dist, W = max(w, px*(uMode < .5 ? .75 : .9));
  vCov = w/W; 
  // thinner than a pixel: draw fewer hairs, not fainter ones
  if (uMode < .5) { if (fract(H.y*57.31 + uSeed*.618034) > vCov) W = 0.; vCov = 1.; }
  vP = a + S*sd*W*.5; vT = T; vW = a; vSide = sd; vt = t; vRnd = H; gl_Position = uVP*vec4(vP, 1.);
}
