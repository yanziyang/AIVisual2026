uniform sampler2DShadow tS0,tS1,tS2;uniform mat4 uSM[3];uniform vec3 uSR;   // uSR = half width of each map in metres
float tap(int k,vec3 q){return k==0?texture(tS0,q):k==1?texture(tS1,q):texture(tS2,q);}
bool inMap(vec3 q){return all(lessThan(abs(q-.5),vec3(.485)));}
int mapFor(vec3 p,out vec3 q){q=(uSM[0]*vec4(p,1.)).xyz*.5+.5;if(inMap(q))return 0;q=(uSM[1]*vec4(p,1.)).xyz*.5+.5;if(inMap(q))return 1;q=(uSM[2]*vec4(p,1.)).xyz*.5+.5;return 2;}
float shade1(vec3 p){vec3 q;int k=mapFor(p,q);if(k==2&&!inMap(q))return 1.;return tap(k,q);}
float shadeSun(vec3 p,vec3 n,float j){float nl=dot(n,uSun);vec3 q;int k=mapFor(p,q);float R=k==0?uSR.x:k==1?uSR.y:uSR.z;p+=n*(1.-abs(nl)*.6)*R*.0022+uSun*R*.0012;k=mapFor(p,q);if(k==2&&!inMap(q))return 1.;R=k==0?uSR.x:k==1?uSR.y:uSR.z;float r=max(.085,R*.0008)/(2.*R),s=0.,a=j*6.2832;for(int i=0;i<5;i++){float f=(float(i)+fract(j*7.13))/5.;vec2 o=vec2(cos(a),sin(a))*sqrt(f)*r;s+=tap(k,vec3(q.xy+o,q.z));a+=2.39996;}return s*.2;}
