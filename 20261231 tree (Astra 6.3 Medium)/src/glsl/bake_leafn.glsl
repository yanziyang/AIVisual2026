// Slopes and light passing through, from the leaf's height
in vec2 uv;out vec4 o;uniform sampler2D tH,tA;uniform vec2 uE;
void main(){float h=texture(tH,uv).r,x=texture(tH,uv+vec2(uE.x,0)).r-texture(tH,uv-vec2(uE.x,0)).r,y=texture(tH,uv+vec2(0,uE.y)).r-texture(tH,uv-vec2(0,uE.y)).r;vec4 a=texture(tA,uv);
 float tr=(1.-.80*a.r)*(1.-.42*a.g)*(.80+.34*a.b);o=vec4(clamp(vec2(x,y)*2.6+.5,0.,1.),clamp(tr,0.,1.),h);}
