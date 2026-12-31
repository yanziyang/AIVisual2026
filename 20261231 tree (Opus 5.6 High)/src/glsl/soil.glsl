uniform highp sampler3D tNv;
float soil(vec2 p){float r=length(p),k=smoothstep(2.2,.4,r);if(k<=0.)return 0.;float a=textureLod(tNv,vec3(p*.9,.21),0.).g,b=textureLod(tNv,vec3(p*4.3,.6),0.).g,c=textureLod(tNv,vec3(p*13.,.4),0.).g,d=textureLod(tNv,vec3(p*37.,.8),0.).r;return k*((a-.5)*.018+(b-.5)*.010+(c-.5)*.0060+(d-.5)*.0022-.007*exp(-r*r*1400.));}
