in vec2 uv;out vec4 o;uniform sampler2D uC,uG3,uZ;uniform vec4 uLens;uniform vec2 uRes;uniform float uJ;
// closes the gaps between sub-frames: a short smear along each pixel's own motion and a small disc for out-of-focus parts
void main(){vec4 g=textureLod(uG3,uv,0.);float z=g.w>0.?g.z:1e4;vec2 v=g.xy;float r=abs(uLens.x*(1./z-1./uLens.y))*uLens.z*.30;vec3 s=vec3(0);float w=0.;float j=ign(gl_FragCoord.xy+uJ*3.1);
 for(int i=0;i<10;i++){float f=(float(i)+j)/10.,a=float(i)*2.4+j*6.28;vec2 q=uv+v*(f-.5)+vec2(cos(a),sin(a))*sqrt(f)*r/uRes;vec4 h=textureLod(uG3,q,0.);float zz=h.w>0.?h.z:1e4;float k=zz>z*.93||length(h.xy)>length(v)*.5?1.:.15;s+=textureLod(uC,q,0.).rgb*k;w+=k;}o=vec4(s/w,1.);}
