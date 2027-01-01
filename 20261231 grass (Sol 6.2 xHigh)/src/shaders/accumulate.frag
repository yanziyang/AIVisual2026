in vec2 uv;
uniform sampler2D picture;
uniform float weight;
out vec4 frag;
void main(){frag=texture(picture,uv)*weight;}
