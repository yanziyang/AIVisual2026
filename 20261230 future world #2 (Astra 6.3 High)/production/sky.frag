in vec2 st;out vec4 color;
void main(){
 vec3 d=normalize(dir.xyz+sx.xyz*(st.x*2.-1.)+sy.xyz*(st.y*2.-1.));
 color=vec4(mix(skyColor(d),vec3(.083,.126,.175),smoothstep(.98,.998,abs(d.y))),400.);
}
