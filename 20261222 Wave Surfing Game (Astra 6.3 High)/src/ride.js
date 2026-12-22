// Fixed-step arcade dynamics. q stays on the parametric wave until takeoff.
// Launch and landing are then resolved in world height against that same surface.
const STEP=1/120;
class Ride{
  constructor(demo=false){
    this.demo=demo;this.t=0;this.s=0;this.q=10.75;this.dq=-2;this.speed=15.2;
    this.position=surface(this.q,0,0);this.velocity=[0,0,-15.2];
    this.normal=axes(this.q,0,0).normal;this.dir=unit([-.19,.13,-1]);
    this.lean=-.35;this.turn=0;this.tuck=0;this.impact=0;this.splash=0;
    this.air=0;this.altitude=0;this.spin=0;this.spinTarget=0;this.airTime=0;
    this.cooldown=0;this.combo=1;this.chainTime=0;this.score=0;this.popup=null;
    this.barrel=0;this.tubeTime=0;this.airs=0;this.longest=0;this.distance=0;
    this.carve=0;this.peakSpeed=0;this.rebound=0;this.autoTimer=2;
  }
  reward(label,points){
    if(this.chainTime>0)this.combo=min(this.combo+1,5);else this.combo=1;
    this.chainTime=4;
    const value=Math.round(points*this.combo);
    this.score+=value;
    this.popup={label,value,age:0};
  }
  // Predict the next section and trace an S line: go deep under pitching lips,
  // then climb the open faces. This also drives the film mode on the title.
  pilot(){
    const r=swell(this.s+7,this.t+.38);
    let target=mix(10+7.8*sin(this.t*1.03-1.54)+2.8*sin(this.t*.61),8.9+.66*cos(this.t*1.8),r.curl);
    if(this.t<2.3)target=8.9+.64*cos(this.t*2.4);
    const steer=clamp(.43*(target-this.q)-this.dq*.082,-1,1);
    return {steer,pump:true,brake:false,jump:this.autoTimer<=0&&r.curl<.16&&this.q<6.1&&this.dq<-.8};
  }
  step(control,dt=STEP){
    const input=this.demo?this.pilot():control;
    const steer=input.steer||0;
    const old=this.position, oldQ=this.q;
    this.t+=dt;
    this.impact*=exp(-dt*4.6);this.splash*=exp(-dt*3);
    this.cooldown=max(0,this.cooldown-dt);this.autoTimer-=dt;
    this.chainTime=max(0,this.chainTime-dt);
    if(!this.chainTime)this.combo=1;
    if(this.popup){this.popup.age+=dt;if(this.popup.age>1.62)this.popup=null}
    const row=swell(this.s,this.t);
    const face=axes(this.q,this.s,this.t);
    this.turn=damp(this.turn,steer,6.8,dt);
    this.tuck=damp(this.tuck,input.pump?1:0,5,dt);
    const inTube=row.curl>.69&&this.q<10.05&&this.q>6;
    if(inTube&&!this.air){
      this.barrel+=dt;this.tubeTime+=dt;
      this.longest=max(this.longest,this.barrel);
      this.score+=87*dt*this.combo;
    }else if(this.barrel){
      if(this.barrel>.42)this.reward('Barrel  '+this.barrel.toFixed(1)+' s',130*this.barrel);
      this.barrel=0;
    }
    const limit=2.65+4.7*smooth(.12,.78,row.curl);
    const edge=36+2.8*sin(this.s*.084);
    this.rebound=max(0,this.rebound-dt);
    let target=steer*(input.brake?6.8:11.8);
    if(this.rebound>0)target=max(target,9.4);
    if(this.air){
      target=clamp(steer*5+this.dq*.48,-5.5,7.5);
      // Return to the open side of a pitching lip, even when the player
      // holds the rail through the entire jump.
      target=max(target,clamp((this.landingLine-this.q)*2.8,-5,9.5));
    }
    if(this.q>edge-5)target=min(target,(edge-this.q)*1.9-3);
    if(this.q>17&&abs(steer)<.08)target=min(target,-4.8);
    if(!this.air&&this.q<10.75&&abs(steer)<.08&&!this.demo){
      target=max(target,min(1.32,10.75-this.q));
    }
    if(row.curl>.23&&this.q<limit+3.5)target=max(target,(limit-this.q)*3.3);
    if(this.q<limit+.2&&row.curl>.22)target=max(target,0);
    this.dq=damp(this.dq,target,this.air?2.6:4.75,dt);
    const downhill=-face.x[1]*this.dq;
    const cruise=(input.brake?8.8:input.pump?18:14.8)+clamp(downhill,-5,7)*.66+(inTube?1.8:0);
    this.speed=damp(this.speed,cruise,this.air?.46:1.42,dt);
    this.peakSpeed=max(this.peakSpeed,this.speed);
    this.q=clamp(this.q+this.dq*dt,1.9,40);
    if(!this.air&&this.q<limit&&row.curl>.22){
      this.q=min(limit,this.q+max(0,7-this.dq)*dt);
      this.dq=max(this.dq,0);
    }
    const ds=sqrt(max(12,this.speed*this.speed-.75*this.dq*this.dq))*dt;
    this.s+=ds;this.distance+=hypot(ds,this.q-oldQ);
    const water=surface(this.q,this.s,this.t);
    if(!this.air){
      const lipLaunch=this.q<=3.04&&this.dq<-.25&&row.curl<.24;
      const pressed=input.jump&&this.cooldown<=0;
      if((lipLaunch||pressed)&&!inTube&&(row.curl<.48||this.q>11.7)){
        this.air=dt;this.airs++;this.autoTimer=4.9;
        this.takeoffY=water[1];this.spin=0;
        this.vy=5.9+clamp(downhill*-1,0,4)*.61+(lipLaunch?2.3:0)+this.tuck*1.04;
        this.spinTarget=(steer>0?-1:1)*TAU;
        this.airTime=2*this.vy/13.8;
        let risk=row.curl;
        for(let k=1;k<=8;k++){
          const lead=(this.airTime+.69)*k/8;
          risk=max(risk,swell(this.s+lead*this.speed,this.t+lead).curl);
        }
        this.landingLine=mix(5.4,11.5,smooth(.23,.55,risk));
        this.dq=max(this.dq,lipLaunch?5.2:-3,clamp((this.landingLine-this.q)*1.3,-3,8));
        this.splash=.9;
      }else if(this.q<=3.02&&this.dq<0){
        this.rebound=.64;this.dq=1.2;
      }
      const turnPower=abs(steer-this.dq/11.8);
      if(abs(this.dq)>6.5&&this.dq*steer<0&&turnPower>1&&this.t-this.carve>1.55){
        this.carve=this.t;this.reward('Cutback',92);this.splash=.5;
      }
    }
    if(this.air){
      this.air+=dt;
      const g=13.8;
      const y=this.takeoffY+this.vy*this.air-.5*g*this.air*this.air;
      this.altitude=max(0,y-water[1]);
      const frac=clamp(this.air/this.airTime);
      this.spin=this.spinTarget*smooth(.06,.90,frac);
      if(this.q<4.7&&this.dq<3)this.dq+=dt*16;
      if((this.air>.15&&y<=water[1]&&this.vy-g*this.air<0)||this.air>2.9){
        this.reward(this.air>=1.72?'Big air  360°':'Air  360°',155*this.air);
        this.air=0;this.cooldown=.54;this.spin=0;this.impact=1;this.splash=1;
        this.altitude=0;
        if(this.q<5)this.rebound=.48;
      }
    }
    this.position=[water[0],water[1]+this.altitude,water[2]];
    const v=mul(sub(this.position,old),1/dt);
    this.velocity=lerp(this.velocity,v,1-exp(-11*dt));
    const tangent=add(face.forward,mul(face.x,clamp(this.dq/this.speed,-1.2,1.2)));
    let normal=face.normal,dir=unit(tangent);
    if(this.air){
      const f=smooth(0,.27,this.air)*(1-smooth(.76,1.08,this.air/this.airTime));
      const pitch=clamp((this.vy-13.8*this.air)*.037,-.31,.42);
      const aerial=unit([this.dq/this.speed,pitch,-1]);
      normal=unit(lerp(normal,cross([1,0,0],aerial),f));
      dir=unit(lerp(dir,aerial,f));
    }
    this.normal=unit(lerp(this.normal,normal,1-exp(-19*dt)));
    this.dir=unit(lerp(this.dir,dir,1-exp(-13*dt)));
    this.dir=unit(sub(this.dir,mul(this.normal,dot(this.dir,this.normal))));
    this.lean=damp(this.lean,this.air?-.28:clamp(.63*this.turn+.43*this.dq/11.8,-1,1),6,dt);
    this.score+=dt*this.speed*.65*this.combo;
  }
}
