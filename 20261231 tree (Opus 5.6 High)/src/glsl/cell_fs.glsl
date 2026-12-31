in vec3 vP,vN,vO;in float vR;layout(location=0)out vec4 o;uniform float uCellT;
// light falls in from the sunny side and is soaked up on the way down; it dances because the surface above works like many small lenses
vec3 down(vec3 p){float c=texture(tN,vec3(p.xz*.085+p.y*.02,uCellT*.012)).r,d=texture(tN,vec3(p.xz*.17-p.y*.03,uCellT*.02+.4)).r;float k=pow(smoothstep(.30,.75,c),2.)*1.6+pow(smoothstep(.4,.8,d),3.)*1.4+.18;return uSunC*k*.80*exp((p.y-1.8)*vec3(.42,.20,.62));}
void main(){vec3 v=normalize(uCam-vP),n=normalize(vN);float d=distance(uCam,vP);
#ifdef GRAIN
 if(d<.35)discard;if(dot(n,v)<0.)n=-n;vec3 L=down(vP);float gr=texture(tN,vO*.55+vR*9.).g,spot=smoothstep(.45,.62,gr),nl=n.y*.5+.5,rim=pow(1.-max(dot(n,v),0.),2.5),back=pow(max(dot(-v,vec3(0.,1.,0.)),0.),2.);vec3 a=mix(vec3(.070,.36,.020),vec3(.020,.17,.012),spot);a=mix(a,a*vec3(1.6,1.25,.8),fract(vR*7.));vec3 c=a*L*(nl*nl*1.1+.12)+a*vec3(1.4,1.2,.6)*L*(rim*.9+back*.8);vec3 h=normalize(v+vec3(0.,1.,0.));c+=L*.10*pow(max(dot(n,h),0.),60.);c+=vec3(.9,.75,.3)*L*.0;o=vec4(c,1.);
#else
 float nv=abs(dot(n,v)),F=pow(1.-nv,2.6),fib=texture(tN,vec3(vO.x*.8,vO.y*.35,vO.z*.8)+vR).g,al=.05+.62*F+.07*smoothstep(.5,.7,fib);al*=smoothstep(.15,.7,d);if(h3(vec3(gl_FragCoord.xy,uSeed*1.7+vR*50.))>al)discard;vec3 L=down(vP);vec3 r=reflect(-v,n);vec3 c=vec3(.42,.62,.22)*L*(.22+.7*F)+vec3(1.,1.,.75)*L*pow(max(r.y,0.),18.)*.9;o=vec4(c,1.);
#endif
}
