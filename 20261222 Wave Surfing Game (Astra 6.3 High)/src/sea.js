// World units are metres. s increases down the line (-Z), q runs from the
// back of the wave, around its lip and down the face toward the beach.
const {sin,cos,abs,sqrt,min,max,exp,PI,hypot}=Math, TAU=PI*2;
const clamp=(a,l=0,h=1)=>min(h,max(l,a)), mix=(a,b,f)=>a+(b-a)*f;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const damp=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt));
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(hypot(...a)||1)), lerp=(a,b,f)=>add(mul(a,1-f),mul(b,f));
const up=[0,1,0];
function rotate(v,n,a){return add(add(mul(v,cos(a)),mul(cross(n,v),sin(a))),mul(n,dot(v,n)*(1-cos(a))))}
function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}

// Hermite control stations: q, unbroken height, plunging x and height.
// A parametric surface allows three different heights at the same X and Z.
const profile=[
 [-34,0,-34,0],[-24,.07,-24,.06],[-14,.32,-14,.26],[-8,.64,-8,.57],
 [-4,.88,-3,.84],[-2,.964,2.3,.96],[-1,.992,6.2,.834],
 [-.35,.999,7.96,.56],[0,1,8.1,.397],[.3,.999,7.58,.395],
 [1,.989,6.95,.591],[2.3,.935,5.16,.744],[3.6,.838,2.79,.743],
 [5,.684,1.3,.598],[6.3,.51,1.38,.369],[8,.303,3.43,.157],
 [10,.131,6.95,.059],[13,.029,12.45,.016],[16,0,16,0]
];
// Mid-break contour keeps the sheet from crossing itself while the lip
// pitches forward. The crest rolls out before the lip drops.
const pitching=[0,.065,.285,.594,.858,.962,.959,.947,.923,.897,.833,.749,.672,.553,.42,.222,.092,.02,0];
profile.forEach((p,i)=>p.push(pitching[i]));
function section(q){
  const a={q,dx:0,h:0,dh:0,mid:0,outer:smooth(10,24,q)+smooth(-12,-30,q)};
  if(q<=-34||q>=16)return a;
  let i=0;
  while(profile[i+1][0]<q)i++;
  const l=profile[i],r=profile[i+1],p=profile[max(0,i-1)],n=profile[min(i+2,profile.length-1)];
  const w=r[0]-l[0], t=(q-l[0])/w;
  function spline(k){
    let u=(r[k]-p[k])/(r[0]-p[0]), v=(n[k]-l[k])/(n[0]-l[0]);
    if(k!==2){if(i===0)u=0;if(i===profile.length-2)v=0}
    return mix(l[k],r[k],t*t*(3-2*t))+w*t*(1-t)*((1-t)*u-t*v);
  }
  a.dx=spline(2)-q;a.h=spline(1);a.dh=spline(3)-a.h;
  a.mid=spline(4)-a.h-.55*a.dh;
  return a;
}
function swell(s,t){
  const w=s*.05-t*.29, p=s*.018+t*.17;
  const power=.56+.45*cos(w-.58)+.19*sin(s*.082-t*.36)+.13*sin(p);
  const curl=smooth(.23,.99,power);
  return {
    s, curl, pitch:min(curl/.55,(1-curl)/.45),
    height:9.5+2.5*sin(p+1.1)+1.6*cos(w)+.57*sin(s*.137-t*.46)+curl*1.4,
    shift:3.8*sin(s*.031+t*.21)+2.24*sin(s*.067-t*.27)+.4*sin(s*.177+t*.7),
    rise:.32*sin(s*.22+t*.52)+.14*cos(s*.49-t*1.41),
    a:s*.154+t*.88+.46*sin(s*.062), b:s*.292-t*1.21,
    c:s*.481+t*1.84, d:s*.802-t*2.14, e:s*1.59+t*2.79,
    amp:1.05+.44*cos(s*.076-t*.33)
  };
}
function height(col,row){
  const q=col.q;
  const primary=(col.h+col.dh*row.curl+col.mid*row.pitch)*row.height;
  let y=primary+row.rise+.24*sin(q*.61+row.b)+.117*sin(q*.984-row.c)+.055*cos(q*1.42+row.d)+.026*sin(q*2.19+row.e);
  if(col.outer>0){
    const a=cos(q*.257+row.a),b=sin(q*.38-row.b*.66);
    y+=col.outer*(row.amp*(a+.36*a*a+.14*a*a*a)+.68*b+.23*cos(q*.85+row.c)+.1*sin(q*1.44-row.d));
  }
  return y;
}
function surface(q,s,t){
  const col=section(q),r=swell(s,t);
  return [r.shift+q+col.dx*r.curl,height(col,r),-s];
}
function axes(q,s,t){
  const x=unit(sub(surface(q+.06,s,t),surface(q-.06,s,t)));
  const along=unit(sub(surface(q,s+.09,t),surface(q,s-.09,t)));
  const normal=unit(cross(x,along));
  return {x,normal,forward:cross(normal,x)};
}

// Nonuniform mesh keeps triangles small in the playable strip.
// Compute positions once, then take centered differences for smooth normals.
function seaMesh(detail){
  const cols=[],rows=[];
  function span(arr,from,to,count,power=1){
    count=Math.ceil(count*detail);
    for(let i=0;i<count;i++)arr.push(mix(from,to,power<0?1-(1-i/count)**(-power):(i/count)**power));
  }
  span(cols,-1200,-12,46,-4);span(cols,-12,-2,18);span(cols,-2,1,34);
  span(cols,1,14,74);span(cols,14,50,88);span(cols,50,1200,32,3.8);cols.push(1200);
  span(rows,-120,-12,18,-3);span(rows,-12,24,123);span(rows,24,110,91,1.35);
  span(rows,110,1200,33,3);rows.push(1200);
  const W=cols.length,H=rows.length,stride=9,pitch=W*stride;
  const sections=cols.map(section), data=new Float32Array(H*pitch);
  // Separate trigonometric terms per row and column. This is the same
  // surface as height(), with no per-vertex trig in the hot loop.
  const freqs=[.61,.984,1.42,2.19,.257,.38,.85,1.44];
  const trig=cols.map(q=>freqs.flatMap(f=>[sin(f*q),cos(f*q)]));
  const indices=new Uint32Array((H-1)*(W-1)*6);
  let n=0;
  for(let i=0;i<H-1;i++)for(let j=0;j<W-1;j++){
    const a=i*W+j;
    indices[n++]=a;indices[n++]=a+1;indices[n++]=a+W;
    indices[n++]=a+1;indices[n++]=a+1+W;indices[n++]=a+W;
  }
  function update(s,t){
    // Snap the near grid along the line to keep the short ripples stationary.
    const origin=Math.floor(s/rowsStep)*rowsStep;
    for(let i=0,k=0;i<H;i++){
      const row=swell(origin+rows[i],t);
      const b=cos(row.b)*.24,bs=sin(row.b)*.24,c=cos(row.c),cs=sin(row.c),
        d=cos(row.d),ds=sin(row.d),e=.026*cos(row.e),es=.026*sin(row.e),
        a=cos(row.a),as=sin(row.a),f=.68*cos(row.b*.66),fs=.68*sin(row.b*.66);
      for(let j=0;j<W;j++,k+=stride){
        const col=sections[j],v=trig[j], h=col.h+col.dh*row.curl+col.mid*row.pitch;
        data[k]=row.shift+col.q+col.dx*row.curl;
        let y=h*row.height+row.rise+v[0]*b+v[1]*bs+.117*(v[2]*c-v[3]*cs)
              +.055*(v[5]*d-v[4]*ds)+v[6]*e+v[7]*es;
        if(col.outer>0){
          const w=v[9]*a-v[8]*as;
          y+=col.outer*(row.amp*w*(1+w*(.36+.14*w))+v[10]*f-v[11]*fs+.23*(v[13]*c-v[12]*cs)+.1*(v[14]*d-v[15]*ds));
        }
        data[k+1]=y;
        data[k+2]=-row.s;
        data[k+6]=col.q; data[k+7]=row.curl; data[k+8]=h;
      }
    }
    for(let i=0,k=0;i<H;i++){
      const behind=i?pitch:0, ahead=i===H-1?0:pitch;
      for(let j=0;j<W;j++,k+=stride){
        const l=j?k-stride:k,r=j===W-1?k:k+stride;
        const dx=data[r]-data[l],dy=data[r+1]-data[l+1];
        const ax=data[k+ahead]-data[k-behind],ay=data[k+ahead+1]-data[k-behind+1],az=data[k+ahead+2]-data[k-behind+2];
        const nx=dy*az,ny=-dx*az,nz=dx*ay-dy*ax;
        const scale=1/sqrt(nx*nx+ny*ny+nz*nz+1e-14);
        data[k+3]=nx*scale;data[k+4]=ny*scale;data[k+5]=nz*scale;
      }
    }
    return data;
  }
  const rowsStep=rows.find(r=>r>-12)-(-12);
  return {data,indices,update};
}
