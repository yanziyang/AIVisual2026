in vec4 vC;in vec2 vQ;void main(){if(vC.a>5.5){float x=abs(vQ.x-.5)*2.;if(vQ.y>.72&&x>sqrt(max(1.-pow((vQ.y-.72)/.28,2.),0.)))discard;}}
