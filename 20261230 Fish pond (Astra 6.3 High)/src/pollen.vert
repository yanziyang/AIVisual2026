out float strength;
out float radius;
float random(float seed){return fract(sin(seed*128.718)*4637.217);}
void main(){
    float i=float(gl_VertexID)+.17;
    float seed=random(i);
    float a=6.28318*random(i+1.2);
    float r=.25+1.78*sqrt(random(i+2.4));
    vec3 p=vec3(r*cos(a),r*sin(a),.06+.68*random(i+9.14));
    p+=vec3(.105*sin(.64*time+i)+.04*sin(1.7*time+a),.08*cos(.53*time+i*1.71),.077*sin(.79*time+i*2.11));
    gl_Position=vp*vec4(p,1.);
    float distance=gl_Position.w;
    float flick=pow(.5+.5*sin(time*(.71+seed)+i*37.5),3.);
    float bokeh=.006*aperture*size.x*abs(distance-focus)/max(.1,distance);
    radius=(.00043+.0017*seed)*size.x/max(.12,distance);
    float scale=clamp(radius*5.+bokeh,3.,size.x*.034);
    strength=(.3+.7*seed)*flick*mix(.16,1.65,dusk)*min(1.,7.*radius/scale);
    gl_PointSize=scale;
}
