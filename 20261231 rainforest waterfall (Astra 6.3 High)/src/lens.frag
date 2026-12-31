#version 430
#common
uniform sampler2D positive,negative;
uniform float height,gain;
uniform mat3 view;
uniform vec2 span;
in vec2 uv;
out vec4 frag;
void main(){
    vec3 d=normalize(view*vec3((uv*2.-1.)*span,-1.));
    float h=height+.278*d.y+.013*sin(21.*uv.x+time*10.)+.012*sin(17.*time+8.*uv.x);
    vec2 w=textureLod(waves,uv*.22+time*vec2(.01,-.17),0.).rg-.5;
    h+=.007*w.x;
    float edge=exp(-abs(h)*49.);
    float above=smoothstep(-.011,.01,h);
    vec2 shift=edge*(vec2(.0,.027)*sign(h)+w*.094);
    vec3 c;
    if(height>.25)c=textureLod(positive,uv,0.).rgb;
    else if(height<-.25)c=textureLod(negative,uv,0.).rgb;
    else{
        vec3 upper=textureLod(positive,uv+shift,0.).rgb;
        vec3 lower=textureLod(negative,uv-shift.yx,0.).rgb;
        c=mix(lower,upper,above);
        c=c*(1.-.46*edge)+vec3(.24,.43,.4)*edge*edge*(.44+.93*w.x);
    }
    frag=vec4(min(c,vec3(9.))*gain,1.);
}
