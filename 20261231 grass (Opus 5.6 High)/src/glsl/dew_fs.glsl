in vec3 vP,vN,vA;in vec2 vK;layout(location=0)out vec4 o;uniform sampler2D tC;uniform mat4 uVP;
vec3 scr(vec3 p,out float in_){vec4 q=uVP*vec4(p,1.);vec2 u=q.xy/q.w*.5+.5;in_=step(0.,q.w)*smoothstep(.52,.12,length(u-.5));return textureLod(tC,clamp(u,.001,.999),0.).rgb;}
// what lies outside the picture: a rim of grass all round, and the sky above it
vec3 around(vec3 x){float az=atan(x.z,x.x),e=.02+.75*texture(tN,vec3(az*1.9,.6,.1)).r*texture(tN,vec3(az*7.,.2,.7)).r*1.6,m=smoothstep(e+.07,e-.07,x.y);float b=texture(tN,vec3(az*5.,x.y*.35,.2)).r;vec3 g=mix(vec3(.02,.035,.008),vec3(.34,.46,.08),smoothstep(.38,.72,b))*(.55+2.2*pow(max(dot(x,uSun),0.),3.))*smoothstep(-1.1,.3,x.y);return mix(skyTex(x,2.5),g,m);}
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);float nv=max(dot(n,v),0.),F=.02+.98*pow(1.-nv,5.);vec3 r=reflect(-v,n),t=refract(-v,n,.75),c;float R=vK.x,k;
 if(vK.y<.5){float d=max(dot(vP,vA)*0.+R*.62*pow(nv,.5),R*.08);vec3 h=vP+t*d*1.3;c=scr(h,k);float side=dot(normalize(n-vA*dot(n,vA)+1e-4),normalize(uSun-vA*dot(uSun,vA)+1e-4));c*=mix(1.15,.42,smoothstep(.25,.95,1.-nv))+2.4*smoothstep(0.,1.,-side)*smoothstep(.15,.85,1.-dot(n,vA));}
 else{vec3 c0=vP-n*R,e=vP+t*2.*R*max(dot(-n,t),0.),n2=normalize(e-c0),x=refract(t,-n2,1.333);if(dot(x,x)<.1)x=reflect(t,-n2);vec3 s=scr(vP+x*.35,k);c=mix(around(x),s,k);c*=.55+.45*nv;c+=uSunC*.5*pow(max(dot(x,uSun),0.),40.);}
 vec3 e=envR(r,1.5);c=mix(c,e,F);vec3 h=normalize(uSun+v);float sv=sunVis(vP,n);c+=uSunC*sv*F*0.+uSunC*sv*min(ggx(max(dot(n,h),0.),.0032)*.02*.25/max(nv,.2),60.);o=vec4(c,1.);}
