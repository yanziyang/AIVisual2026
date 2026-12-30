in vec2 a,b;out vec4 o;void main(){vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b);float A=abs(ax.x*ay.y-ax.y*ay.x),B=abs(bx.x*by.y-bx.y*by.x);o=vec4(min(A/max(B,1e-9),14.));}
