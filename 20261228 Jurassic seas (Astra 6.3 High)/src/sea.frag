#version 330
uniform sampler2D plate,noiseMap;
uniform vec4 camera;
uniform float time,gain;
uniform int env;
in vec2 uv;
out vec4 col;
void main(){
 vec2 p=vec2(uv.x-.5,.5-uv.y);
 float a=camera.w;
 p=mat2(cos(a),sin(a)*1.7778,-sin(a)/1.7778,cos(a))*p;
 vec2 st=p/camera.z+camera.xy;
 float surf=(env==0||env==1)?1.-smoothstep(.0,.24,st.y):0.;
 vec2 noise=texture(noiseMap,st*vec2(.72,1.63)+vec2(.03,-.12)*time).rg-.5;
 st+=noise*vec2(.07,.048)*surf;
 vec3 c=texture(plate,st).rgb;
 float u=st.x-(env==0?.19:(env==1?.84:.55));
 float beam=u/(st.y+.38);
 float streak=texture(noiseMap,vec2(beam*.29+time*.026,time*.04)).r;
 float bright=texture(noiseMap,vec2(beam*.51-time*.032,.15)).g;
 c*=.89+.15*streak+.09*bright;
 c+=vec3(.22,.76,.95)*max(.0,streak*bright-.30)*.24*(1.-st.y);
 col=vec4(c*gain,1.);
}
