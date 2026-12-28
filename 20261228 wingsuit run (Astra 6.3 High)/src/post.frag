#version 330
uniform sampler2D frame,velocity;
uniform vec2 solar;
uniform float time,exposure;
in vec2 uv;
out vec4 col;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
    vec2 p=uv-.5;
    vec2 st=.5+p*(.977+.04*dot(p,p));
    vec2 m=texture(velocity,st).xy*.54;
    m*=min(1.,.09/(length(m)+.00001));
    vec3 c=vec3(0.);
    float q=hash(gl_FragCoord.xy);
    for(int i=0;i<13;i++){
        vec2 tap=st+m*((float(i)+q)/13.-.5);
        c+=textureLod(frame,tap,0.).rgb;
    }
    c/=13.;
    vec3 bloom=textureLod(frame,st,4.2).rgb*.58+textureLod(frame,st,6.1).rgb*.42;
    c+=max(vec3(0.),bloom-.49)*.145;
    float flare=smoothstep(14.65,15.09,time);
    vec2 l=(st-solar)*vec2(1.7778,1.);
    vec3 sun=vec3(1.,.65,.33);
    float a=length(l);
    c+=flare*sun*(.17*exp(-a*4.)+.12*exp(-abs(l.y)*220.-abs(l.x)*3.));
    vec2 g=(st-.5+(solar-.5)*.69)*vec2(1.7778,1.);
    c+=flare*vec3(.051,.073,.082)*exp(-pow(length(g)*11.,2.));
    c*=1.0-.4*dot(p,p);
    c=(c-.40)*vec3(1.095,1.087,1.09)+.412;
    c+=vec3(.009,.022,.034)*(1.-smoothstep(.04,.47,c.g));
    c*=exposure;
    c=min(c,vec3(.815))+.205*(1.-exp(-max(c-.815,vec3(0.))*5.2));
    c+=.018*(hash(gl_FragCoord.xy+fract(time*17.)*131.)-.5);
    col=vec4(c,1.);
}
