layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; uniform mat4 uVP; uniform vec3 uRight, uUp; uniform float uTime, uFocus, uRest; out vec2 q; out float vA, vSoft;
void main(){
  vec3 p = iA.xyz; float size = iA.w;
  if (uRest < .5) { p.y = mod(p.y - uTime*(2.6 + 1.8*iB.x) + 30., 60.) - 30.; p.x += sin(uTime*(.4 + iB.y) + iB.z*6.28)*1.6; p.z += cos(uTime*(.3 + iB.x) + iB.y*6.28)*1.2; } else p = turnHead(p);
  float D = length(uEye - p), coc = uRest > .5 ? 0. : abs(D - uFocus)*.011, R = size + coc; vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; q = c; vSoft = clamp(size/R, .08, 1.); vA = iB.w*clamp(size*size/(R*R), .05, 1.)*(uRest > .5 ? 1. : smoothstep(14., 24., D)); float a = iB.z*6.28; c = mat2(cos(a), sin(a), -sin(a), cos(a))*c;
  gl_Position = uVP*vec4(p + (uRight*c.x + uUp*c.y)*R, 1.);
}
