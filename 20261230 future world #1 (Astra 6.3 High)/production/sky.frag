in vec2 uv;out vec4 frag;
void main(){vec3 v=ray(uv);frag=vec4(mix(mist(v),sky(v),smoothstep(-.14,.12,v.y)),3000.);}
