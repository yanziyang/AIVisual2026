// Horizontal streak of an anamorphic lens: only the brightest light, blurred sideways, three times wider each pass.
uniform sampler2D tC; uniform vec2 uE; uniform float uFirst, uStep; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy*uE; vec3 s=vec3(0); float W=0.; for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)*.07); vec3 c=texture(tC,p+vec2(float(i)*uStep*uE.x,0)).rgb; if(uFirst>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(2.5,9.,l); } s+=c*w; W+=w; } o=vec4(s/W,1); }
