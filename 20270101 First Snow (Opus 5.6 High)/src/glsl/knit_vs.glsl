// One knitted stitch per instance: a loop of yarn that hooks into its neighbours.
layout(location=0) in vec2 aT; layout(location=1) in vec3 iO; layout(location=2) in vec3 iU; layout(location=3) in vec3 iV; layout(location=4) in vec4 iN;
uniform mat4 uVP; uniform float uYarn; out vec3 vP, vN, vT; out vec3 vQ;
vec3 loop(float t){ float s = sign(iN.w); float x = t/6.28318 - .5 + .235*sin(2.*t), y = .92*cos(t), z = .62*cos(2.*t)*s; return iO + iU*x - iV*y + iN.xyz*uYarn*z*abs(iN.w); }
void main(){
  float t = aT.x*6.28318, a = aT.y*6.28318; vec3 p = loop(t), T = normalize(loop(t + .03) - loop(t - .03)), B = normalize(cross(T, iN.xyz)), C = cross(B, T);
  vec3 n = B*cos(a) + C*sin(a); p += n*uYarn*(1. + .07*sin(a*3. + t*5.)); vQ = vec3(aT.x, aT.y, dot(n, iN.xyz)*.5 + .5 + .25*cos(2.*t)*sign(iN.w));
  vec3 P = turnHead(p), Q = turnHead(p + n*.05), R = turnHead(p + T*.05); vP = P; vN = normalize(Q - P); vT = normalize(R - P); gl_Position = uVP*vec4(P, 1.);
}
