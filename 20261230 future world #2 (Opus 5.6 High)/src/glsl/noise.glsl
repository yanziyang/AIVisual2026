in vec2 uv;out vec4 o;
// seamless noise tile: four independent fractal layers
float vn(vec2 p,float n,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define Q(a) h12(mod(i+a,n)+s)
return mix(mix(Q(vec2(0,0)),Q(vec2(1,0)),f.x),mix(Q(vec2(0,1)),Q(vec2(1,1)),f.x),f.y);}
float fb(vec2 p,float n,float s){float a=.5,r=0.,w=0.;for(int i=0;i<6;i++){r+=a*vn(p*n,n,s+float(i)*13.);w+=a;a*=.55;n*=2.;}return sat((r/w-.5)*1.7+.5);}
void main(){o=vec4(fb(uv,6.,1.),fb(uv,10.,57.),fb(uv,5.,113.),fb(uv,16.,191.));}
