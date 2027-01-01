layout(location=0)in vec3 aL;uniform mat4 uVP;out vec3 vP;void main(){vP=vec3((aL.x-.5)*420.,0.,(aL.y-.5)*420.);vP.xz+=LAKE.xy;vP.y=WATER;gl_Position=uVP*vec4(vP,1.);}
