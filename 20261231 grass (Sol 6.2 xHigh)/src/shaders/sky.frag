in vec2 uv;
uniform vec3 forward, right, up;
uniform vec2 fieldOfView, offset;
out vec4 frag;
void main(){
    vec2 p=uv*2.-1.-offset;
    vec3 d=normalize(forward+p.x*right*fieldOfView.x+p.y*up*fieldOfView.y);
    frag=vec4(skyColor(d),1.);
}
