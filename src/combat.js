import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glow,group,rand,part,fuse,gem,box,PI,TAU} from './art.js'
import {ground,clamp} from './journey.js'
import {CHARGE_TIME,HERO} from './battle.js'
import {settings} from './settings.js'

// Effects blend part additive, part solid. Pure additive light vanishes on a sunlit path.
const blend={transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}
const tint=hex=>new T.Color().setHex(hex,T.LinearSRGBColorSpace)
const NOISE=`
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}`
const PLAIN='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const ROUND='varying vec3 vN,vE,vP;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-p.xyz);vP=position;gl_Position=projectionMatrix*p;}'
function shader(fragment,uniforms,vertex=PLAIN) {
  return new T.ShaderMaterial({...blend,vertexShader:vertex,fragmentShader:NOISE+fragment,uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}]))})
}
export function ghostPaint() {
  const m=new T.ShaderMaterial({...blend,side:T.FrontSide,uniforms:{strength:{value:0},color:{value:tint(0x35d8ff)}},
    vertexShader:`#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN,vE;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 p=modelViewMatrix*vec4(transformed,1.);
        vN=normalize(normalMatrix*objectNormal);vE=normalize(-p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:'uniform float strength;uniform vec3 color;varying vec3 vN,vE;void main(){float r=pow(1.-abs(dot(vN,vE)),1.5);float a=(.04+r*.62)*strength;gl_FragColor=vec4(color*a,a*.4);}'})
  m.userData.live={}
  return m
}

// ------------------------------------------------------------------ the sword's wake
export class SwordTrail {
  constructor(root,columns=44) {
    this.columns=columns
    const geo=new T.PlaneGeometry(1,1,columns,1)
    this.material=shader(`
      uniform float power,hot,time;varying vec2 vUv;
      void main(){
        float age=clamp(vUv.x,0.,1.),r=clamp(vUv.y,0.,1.),old=1.-age;
        // Filaments drawn out along the arc, torn apart from the tail forwards.
        float fine=noise(vec2(age*2.2+time*1.4,r*46.)),broad=noise(vec2(age*3.4-time*2.,r*11.+4.));
        float torn=smoothstep(old*1.02-.12,old*1.02+.30,fine*.55+broad*.45);
        float body=pow(age,1.9)*smoothstep(.10,.74,r)*smoothstep(1.,.90,r)*torn*(.30+.85*fine);
        float rim=(1.-smoothstep(.0,.030+.020*age,abs(r-.935)))*pow(age,.85)*mix(torn,1.,age);
        float front=smoothstep(.93,1.,age)*smoothstep(.20,.60,r)*(1.-smoothstep(.93,.99,r));
        float thread=(1.-smoothstep(.0,.012,abs(r-(.80-.16*old*old))))*smoothstep(.1,.5,age)*torn;
        vec3 cool=mix(vec3(.03,.24,.62),vec3(.42,.86,1.),r*r),warm=mix(vec3(.85,.13,.01),vec3(1.,.66,.18),r*r);
        vec3 tone=mix(cool,warm,hot),core=mix(vec3(.88,.97,1.),vec3(1.,.95,.78),hot);
        vec3 c=tone*(body*1.35+rim*.55+thread*.35)+core*(rim*age*.85+front*.55+thread*.30);
        float a=clamp(body*.85+rim*.8+front*.6+thread*.4,0.,1.)*power;
        gl_FragColor=vec4(c*power,a*.50);
      }`,{power:0,hot:0,time:0})
    this.mesh=new T.Mesh(geo,this.material)
    this.mesh.frustumCulled=false;this.mesh.renderOrder=8;this.mesh.visible=false
    root.add(this.mesh)
  }
  update(path,act,move,hot,time) {
    const start=move?.contact-.045,stop=move?.end+.03
    this.mesh.visible=!!path&&act.t>start&&act.t<stop+.13
    if(!this.mesh.visible) return
    const head=Math.min(act.t,stop),length=act.name==='slash3'?.15:act.name==='slam'?.16:.105
    const tail=Math.max(start,head-length+Math.max(0,act.t-stop)*.55)
    const p=this.mesh.geometry.attributes.position,{points,rate,count}=path,n=this.columns
    for(let i=0;i<=n;i++) {
      const f=(tail+(head-tail)*i/n)*rate,j=Math.min(count-2,Math.floor(f)),k=clamp(f-j,0,1),o=j*6
      const at=q=>points[o+q]+(points[o+6+q]-points[o+q])*k
      const x=at(0),y=at(1),z=at(2),reach=1.16
      p.setXYZ(i+n+1,x+(at(3)-x)*.12,y+(at(4)-y)*.12,z+(at(5)-z)*.12)
      p.setXYZ(i,x+(at(3)-x)*reach,y+(at(4)-y)*reach,z+(at(5)-z)*reach)
    }
    p.needsUpdate=true
    const u=this.material.uniforms
    u.power.value=1-clamp((act.t-stop)/.13,0,1);u.hot.value=hot||act.name==='slam'?1:0;u.time.value=time
  }
}

// ------------------------------------------------------------------ particles, one draw call
class Sparks {
  constructor(scene,max=1100) {
    this.max=max;this.next=0
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));geo.setIndex([0,1,2,0,2,3])
    this.pos=new T.InstancedBufferAttribute(new Float32Array(max*3),3)
    this.vel=new T.InstancedBufferAttribute(new Float32Array(max*3),3)
    this.look=new T.InstancedBufferAttribute(new Float32Array(max*4),4) // size, stretch, life, softness
    this.color=new T.InstancedBufferAttribute(new Float32Array(max*3),3)
    for(const [name,attribute] of Object.entries({iPos:this.pos,iVel:this.vel,iLook:this.look,iColor:this.color})) geo.setAttribute(name,attribute.setUsage(T.DynamicDrawUsage))
    this.life=new Float32Array(max);this.span=new Float32Array(max).fill(1)
    this.force=new Float32Array(max*2) // gravity, drag
    const material=new T.ShaderMaterial({...blend,
      vertexShader:`attribute vec3 iPos,iVel,iColor;attribute vec4 iLook;varying vec2 vUv;varying vec3 vC;varying float vL,vSoft;
        void main(){
          vUv=position.xy;vC=iColor;vL=iLook.z;vSoft=iLook.w;
          vec4 p=viewMatrix*vec4(iPos,1.);vec3 v=(viewMatrix*vec4(iVel,0.)).xyz;
          float fast=length(v.xy);vec2 d=fast>.01?v.xy/fast:vec2(0.,1.),s=vec2(-d.y,d.x);
          float size=iLook.x*(vSoft>.5?(1.6-vL*.6):min(1.,vL*2.4)),along=size*(1.+iLook.y*fast);
          p.xy+=s*position.x*size+d*position.y*along;
          gl_Position=vL>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
        }`,
      fragmentShader:`varying vec2 vUv;varying vec3 vC;varying float vL,vSoft;
        void main(){
          float r=length(vUv);if(r>1.)discard;
          float a=vSoft>.5?(1.-r)*(1.-r)*vL*.8:smoothstep(1.,.25,r)*min(1.,vL*3.);
          vec3 c=mix(vC,vec3(1.),vSoft>.5?0.:smoothstep(.55,0.,r)*.75);
          gl_FragColor=vec4(c*a,a*(vSoft>.5?.55:.45));
        }`})
    this.mesh=new T.Mesh(geo,material);this.mesh.frustumCulled=false;this.mesh.renderOrder=9
    scene.add(this.mesh)
  }
  one(x,y,z,vx,vy,vz,{color=0xffffff,size=.07,life=.5,stretch=.12,gravity=9,drag=2,soft=0}) {
    const i=this.next;this.next=(i+1)%this.max
    this.pos.setXYZ(i,x,y,z);this.vel.setXYZ(i,vx,vy,vz);this.look.setXYZW(i,size,stretch,1,soft)
    const c=tint(color);this.color.setXYZ(i,c.r,c.g,c.b)
    this.life[i]=this.span[i]=life;this.force[i*2]=gravity;this.force[i*2+1]=drag
  }
  // A spray around a direction. spread 0 is a jet and 1 is a full sphere.
  burst(p,n,{dir=[0,1,0],spread=1,speed=[2,7],life=[.25,.6],size=[.04,.1],colors=[0xffffff],radius=0,...rest}={}) {
    for(let i=0;i<n;i++) {
      const a=rand(0,TAU),u=rand(-1,1),k=Math.sqrt(1-u*u),s=rand(...speed)
      let x=Math.cos(a)*k,y=u,z=Math.sin(a)*k
      const ox=x*radius,oy=y*radius,oz=z*radius
      x=x*spread+dir[0];y=y*spread+dir[1];z=z*spread+dir[2]
      const l=Math.hypot(x,y,z)||1
      this.one(p.x+ox,p.y+oy,p.z+oz,x/l*s,y/l*s,z/l*s,{color:colors[i%colors.length],size:rand(...size),life:rand(...life),...rest})
    }
  }
  update(dt) {
    let any=false
    for(let i=0;i<this.max;i++) {
      if(this.life[i]<=0) continue
      any=true
      const l=this.life[i]-=dt,d=Math.exp(-this.force[i*2+1]*dt),P=this.pos.array,V=this.vel.array,o=i*3
      V[o]*=d;V[o+1]=V[o+1]*d-this.force[i*2]*dt;V[o+2]*=d
      P[o]+=V[o]*dt;P[o+1]+=V[o+1]*dt;P[o+2]+=V[o+2]*dt
      const floor=ground(P[o],P[o+2])+.05
      if(this.force[i*2]>0&&P[o+1]<floor) {P[o+1]=floor;V[o+1]*=-.35;V[o]*=.6;V[o+2]*=.6}
      this.look.array[i*4+2]=Math.max(0,l/this.span[i])
    }
    this.mesh.visible=any
    if(any) for(const a of [this.pos,this.vel,this.look,this.color]) a.needsUpdate=true
  }
  clear() {this.life.fill(0);for(let i=0;i<this.max;i++) this.look.array[i*4+2]=0;this.look.needsUpdate=true}
}

// ------------------------------------------------------------------ rock thrown up by heavy blows
class Rubble {
  constructor(scene,max=96) {
    this.max=max;this.next=0
    this.mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xffffff,flatShading:true}),max)
    this.mesh.castShadow=true;this.mesh.frustumCulled=false;this.mesh.visible=false
    this.bits=Array.from({length:max},(_,i)=>{
      this.mesh.setColorAt(i,new T.Color([0x9a6a4c,0x7d5644,0xb98a64][i%3]))
      return {life:0,span:1,size:0,p:new T.Vector3(),v:new T.Vector3(),axis:new T.Vector3(1,0,0),angle:0,spin:0,shape:new T.Vector3(1,1,1)}
    })
    this.place=new T.Object3D();scene.add(this.mesh)
  }
  burst(p,count,force) {
    for(let i=0;i<count;i++) {
      const b=this.bits[this.next++%this.max],a=rand(0,TAU),out=rand(.25,1)*force
      b.p.set(p.x+Math.cos(a)*.5,ground(p.x,p.z)+.1,p.z+Math.sin(a)*.5);b.v.set(Math.cos(a)*out*.62,rand(.45,1)*force,Math.sin(a)*out*.62)
      b.axis.set(rand(-1,1),rand(-1,1),rand(-1,1)).normalize();b.spin=rand(4,16);b.size=rand(.05,.17)*Math.min(1.25,force/6);b.shape.set(1,rand(.5,.9),rand(.6,1.1));b.life=b.span=rand(.9,1.7)
    }
  }
  update(dt) {
    let any=false
    const o=this.place
    for(let i=0;i<this.max;i++) {
      const b=this.bits[i]
      if(b.life>0) {
        any=true;b.life-=dt;b.v.y-=21*dt;b.p.addScaledVector(b.v,dt);b.angle+=b.spin*dt
        const floor=ground(b.p.x,b.p.z)+b.size*.5
        if(b.p.y<floor) {b.p.y=floor;b.v.y*=-.34;b.v.x*=.58;b.v.z*=.58;b.spin*=.45}
      }
      o.position.copy(b.p);o.quaternion.setFromAxisAngle(b.axis,b.angle);o.scale.copy(b.shape).multiplyScalar(b.life>0?b.size*Math.min(1,b.life*4):0);o.updateMatrix();this.mesh.setMatrixAt(i,o.matrix)
    }
    if(any||this.mesh.visible) this.mesh.instanceMatrix.needsUpdate=true
    this.mesh.visible=any
  }
  clear() {for(const b of this.bits) b.life=0;this.mesh.visible=false}
}

// ------------------------------------------------------------------ marks that hug the ground
const DECAL={ring:0,circle:1,fan:2,lane:3,gate:4,scorch:5,sun:6,leaf:7,ripple:8,seal:9}
const decalShader=()=>shader(`
  uniform float k,mode,time,seed,aspect,alpha;uniform vec3 color;varying vec2 vUv;
  void main(){
    vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x),v=0.,w=0.;vec3 c=color;
    float ragged=fbm(vec2(a*2.2+seed,r*3.-time*.6));
    if(mode<.5){ // shock ring
      float e=1.-pow(1.-k,2.6),d=abs(r-e*.93);
      v=(smoothstep(.10*(1.-k)+.02,0.,d)+smoothstep(.34,0.,e*.93-r)*step(r,e*.93)*.42*ragged*1.6)*(1.-k);w=smoothstep(.03,0.,d)*(1.-k);
    }else if(mode<1.5){ // danger circle
      v=smoothstep(.055,.03,abs(r-.95))+step(r,.95)*(.20+.10*sin(time*22.)*k);v+=smoothstep(.03,.0,abs(r-k*.95))*.9+step(r,k*.95)*.26;w=smoothstep(.02,0.,abs(r-k*.95))*.7;
    }else if(mode<2.5){ // danger fan, facing +y
      float t=abs(atan(p.x,p.y)),in_=step(t,1.32)*step(r,.95);
      v=in_*.2+in_*smoothstep(.05,.02,abs(r-.93))+smoothstep(.03,.01,abs(t-1.30)*r)*step(r,.95)+in_*step(r,k*.95)*.3;w=in_*smoothstep(.025,0.,abs(r-k*.95))*.7;
    }else if(mode<3.5){ // danger lane
      vec2 q=vUv;float sx=min(q.x,1.-q.x)/aspect,chev=fract(q.y*max(2.,1.4/aspect)-time*2.4+abs(q.x-.5)*1.);
      v=.17+smoothstep(.05,.02,sx)*.8+step(q.y,k)*.22+smoothstep(.55,.7,chev)*.26;v*=smoothstep(0.,.12,q.y)*smoothstep(1.,.88,q.y);w=smoothstep(.02,0.,abs(q.y-k))*.6;
    }else if(mode<4.5){ // shadow gate
      float open=smoothstep(0.,.18,k)*(1.-smoothstep(.72,1.,k)),rr=r/max(.01,open);
      float swirl=fbm(vec2(a*1.5+rr*5.-time*5.,rr*4.+time*1.5));
      float hole=smoothstep(.92,.62,rr);w=smoothstep(.12,0.,abs(rr-.82+swirl*.1))*.55*open;
      c=mix(color,vec3(.03,.0,.07),hole*(.55+.45*smoothstep(.5,.2,swirl)));float ga=max(hole*.96,smoothstep(1.1,.8,rr)*(.4+swirl))*open*step(rr,1.15);
      gl_FragColor=vec4((c+vec3(1.)*w)*ga+color*smoothstep(1.2,.8,rr)*open*.4*swirl,ga);return;
    }else if(mode<5.5){ // scorch
      // Fissures run outwards between broken plates, glowing at first and then going cold.
      vec2 q=p*4.2+seed,cellAt=floor(q),f=fract(q);float near=9.,next=9.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=vec2(hash(cellAt+g),hash(cellAt+g+19.))*.85;float d=length(g+o-f);if(d<near){next=near;near=d;}else next=min(next,d);}
      float s=smoothstep(.98,.30,r+ragged*.40-.1)*(1.-k*k),open=smoothstep(.02,.10,k+.06);
      float crack=(1.-smoothstep(.015,.085*(1.15-r),next-near))*smoothstep(1.02,.35,r+ragged*.3)*open;
      float glowing=crack*pow(max(0.,1.-k*1.7),1.5),dark=clamp(crack*(1.-k*k)*.85+s*.34,0.,.9);
      gl_FragColor=vec4(color*glowing*1.9+vec3(1.,.9,.75)*glowing*glowing*.7+vec3(.045,.022,.024)*dark,dark);return;
    }else if(mode<6.5){ // sun wheel
      float e=1.-pow(1.-min(1.,k*2.4),3.),rr=r/max(.02,e),turn=a+time*.9;
      float spoke=smoothstep(.10,.03,abs(fract(turn*12./6.2831853+.5)-.5)*rr*.52)*step(.3,rr)*step(rr,.80);
      float rays=step(.88,rr)*step(rr,.88+.12*abs(fract(turn*24./6.2831853)*2.-1.));
      v=spoke*.75+rays+smoothstep(.03,.012,abs(rr-.84))+smoothstep(.03,.012,abs(rr-.30))+smoothstep(.02,.008,abs(rr-.76))*.6+smoothstep(.95,0.,rr)*.16;v*=1.-smoothstep(.6,1.,k);w=v*.35;
    }else if(mode>8.5){ // Twelve sun rays light up in pairs as power gathers.
      float progress=abs(atan(p.x,-p.y))/3.141593;
      float lit=1.-smoothstep(k,k+.025,progress);
      float spoke=abs(fract(a*12./6.2831853+.5)-.5);
      float ray=spoke*3.7+abs(r-.81)*6.;
      float aa=max(.009,fwidth(r)*.7);
      float band=1.-smoothstep(.018,.018+aa,abs(r-.665));
      float rim=1.-smoothstep(.009,.009+aa,abs(r-.58));
      float facets=1.-smoothstep(.78,1.,ray);
      float star=1.-smoothstep(.02,.02+aa,abs(r-.47-.055*cos(12.*a+time*1.4)));
      v=(band+facets)*(.24+.76*lit)+.58*rim+.45*star;
      w=lit*(.25*band+.08*facets)+.36*facets*step(1.,k);
      float opacity=clamp(v,0.,1.)*alpha;
      gl_FragColor=vec4(c*opacity+vec3(1.)*w*alpha,opacity*.92);return;
    }else if(mode>7.5){ // a travelling ripple
      float d=r-k;v=smoothstep(.030,.0,abs(d))+smoothstep(.14,0.,-d)*step(d,0.)*(.45+.5*ragged);v*=step(r,.98);w=smoothstep(.012,0.,abs(d))*.9;
    }else{ // healing lotus
      float e=1.-pow(1.-min(1.,k*2.6),3.),rr=r/max(.02,e);
      float petal=.60+.32*abs(cos(a*4.+time*.35)),inner=.34+.2*abs(cos(a*4.+.785-time*.35));
      v=smoothstep(.035,.01,abs(rr-petal))+smoothstep(.03,.01,abs(rr-inner))+step(rr,petal)*.20+step(rr,inner)*.16+smoothstep(.02,.008,abs(rr-.97))*.7;v*=1.-smoothstep(.66,1.,k);w=v*.25;
    }
    v=clamp(v,0.,1.)*alpha;w*=alpha;
    gl_FragColor=vec4(c*v+vec3(1.,.96,.88)*w,v*.62);
  }`,{k:0,mode:0,time:0,seed:0,aspect:1,alpha:1,color:tint(0xffffff)})
class Decal {
  constructor(scene,cells=22) {
    this.geo=new T.PlaneGeometry(2,2,cells,cells);this.base=this.geo.attributes.position.array.slice()
    this.mesh=new T.Mesh(this.geo,decalShader());this.mesh.frustumCulled=false;this.mesh.renderOrder=3;this.mesh.visible=false
    scene.add(this.mesh);this.u=this.mesh.material.uniforms
  }
  // Height follows the terrain, so a marker never sinks into a slope.
  place(mode,x,z,w,d=w,angle=0,color=0xffffff,rise=.09) {
    const p=this.geo.attributes.position,s=Math.sin(angle),c=Math.cos(angle),lane=mode==='lane'
    for(let i=0;i<p.count;i++) {
      const u=this.base[i*3]*w,v=(this.base[i*3+1]+(lane?1:0))*d*(lane?.5:1)
      const X=x+u*c-v*s,Z=z-u*s-v*c
      p.setXYZ(i,X,ground(X,Z)+rise,Z)
    }
    p.needsUpdate=true
    this.u.mode.value=DECAL[mode];this.u.color.value=tint(color);this.u.aspect.value=lane?w*2/d:1
    this.mesh.visible=true
    return this
  }
}

const ballShader=(core,rim)=>shader(`
  uniform float time,alpha;uniform vec3 core,rim;varying vec3 vN,vE,vP;
  void main(){
    float f=1.-abs(dot(vN,vE)),n=fbm(vP.xy*4.+vec2(time*3.,-time*2.))*.6+fbm(vP.zy*5.-time*2.5)*.5;
    float a=clamp(.55+n*.5,0.,1.)*alpha;vec3 c=mix(core,rim,smoothstep(.1,.75,f+n*.35-.2));
    c+=vec3(1.)*smoothstep(.55,.0,f)*.8;gl_FragColor=vec4(c*a,a*.8);
  }`,{time:0,alpha:1,core:tint(core),rim:tint(rim)},ROUND)
function orbMesh(scene,size,core,rim,halo) {
  const root=group(scene),ball=new T.Mesh(new T.IcosahedronGeometry(size,3),ballShader(core,rim))
  ball.renderOrder=7
  root.add(ball);root.halo=glow(root,0,0,0,halo,size*7,.85);root.ball=ball;root.visible=false
  return root
}

export function createEffects(scene,reduced) {
  const sparks=new Sparks(scene)
  const light=new T.PointLight(0xffffff,0,16,1.6);scene.add(light)
  const live=[],pools={},rubble=new Rubble(scene),shocks=[]
  const shock=(p,power,size=1,y=.8)=>{if(!reduced) {shocks.push({at:at(p,y),t:0,power,size});if(shocks.length>3) shocks.shift()}}
  let trauma=0,kick=0,clock=0,view=null
  const at=(p,y=1)=>new T.Vector3(p.x,ground(p.x,p.z)+y,p.z)
  const n=count=>Math.ceil(count*(reduced?.45:1))
  // Pooled objects run a short timeline, then wait to be used again.
  function timed(kind,make,seconds,update,delay=0) {
    const pool=pools[kind]??=[],item=pool.pop()||make()
    // Both fresh and recycled effects initialize their transforms on first display.
    const object=item.mesh||item
    object.visible=false
    live.push({kind,item,seconds,update,t:-delay})
    return item
  }
  function flash(p,color,power,y=1.2) {
    light.position.set(p.x,ground(p.x,p.z)+y,p.z);light.color.setHex(color);light.intensity=Math.max(light.intensity,power*(reduced?.4:1))
  }
  const shake=v=>{if(!reduced) trauma=Math.min(1,Math.max(trauma,v*settings.shake))}
  function decal(mode,p,size,seconds,color,{alpha=1,delay=0,rise}={}) {
    timed('decal',()=>new Decal(scene),seconds,(d,k)=>{
      if(!d.mesh.visible) {d.place(mode,p.x,p.z,size,size,0,color,rise);d.u.seed.value=rand(0,40);d.u.alpha.value=alpha}
      d.u.k.value=k;d.u.time.value=clock
    },delay)
  }
  // Crossed streaks at the point of contact, drawn over everything so a hit is never missed.
  const starShader=()=>{const m=shader(`uniform float k,seed,cut;uniform vec3 color;varying vec2 vUv;
      void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x),v=0.;
        if(cut>.5){ // one clean line, widest where the edge bit and gone almost at once
          float bow=p.y+p.x*p.x*.13,open=1.-pow(1.-min(1.,k*5.),2.),thin=(1.-k)*(1.-k),across=abs(bow)/max(.001,(1.-p.x*p.x/(open*open+.001))*(.034*thin+.003));
          float line=smoothstep(1.,.1,across)*step(abs(p.x),open),bloom=exp(-abs(bow)*16.)*exp(-p.x*p.x*3.4)*thin*.75;
          v=clamp(line+bloom,0.,1.);gl_FragColor=vec4(mix(color,vec3(1.),line*.85)*v,v*.6);return;}
        for(float i=0.;i<7.;i++){float w=hash(vec2(i,seed)),d=a-(i+w*.7)*.8976;d=abs(atan(sin(d),cos(d)));v+=smoothstep(.10+.06*w,0.,d*(.6+r))*smoothstep(.45+w*.55,.0,r);}
        float ring=smoothstep(.09,0.,abs(r-.25-k*.6))*.5;v=(v+smoothstep(.34,.0,r)*1.4)*(1.-k)+ring*(1.-k);
        v=clamp(v,0.,1.);gl_FragColor=vec4(mix(color,vec3(1.),v*v)*v,v*.75);}`,{k:0,seed:0,cut:0,color:tint(0xffffff)});m.depthTest=false;return m}
  function star(p,size,color,seconds=.17,delay=0,cut) {
    timed('star',()=>{const m=new T.Mesh(new T.PlaneGeometry(2,2),starShader());m.renderOrder=11;scene.add(m);return m},seconds,(m,k)=>{
      if(!m.visible) {m.position.copy(p);if(view) m.quaternion.copy(view.quaternion);m.rotateZ(cut??rand(0,6));m.scale.setScalar(size);m.material.uniforms.cut.value=cut===undefined?0:1;m.material.uniforms.color.value=tint(color);m.material.uniforms.seed.value=rand(0,50);m.visible=true}
      m.material.uniforms.k.value=k
    },delay)
  }
  const boomShader=()=>shader(`uniform float k,time;uniform vec3 core,rim;varying vec3 vN,vE,vP;
    void main(){float f=clamp(1.-abs(dot(vN,vE)),0.,1.),n=fbm(vP.xy*3.+time)*.6+fbm(vP.zx*3.7-time)*.6;float gone=n-k*1.25+.06;if(gone<0.)discard;
      float e=smoothstep(.15,.0,gone),shell=pow(f,1.9),birth=exp(-k*11.);float a=(1.-k)*(shell*.95+.10*n)+birth*.45;vec3 c=mix(core*.9+rim*.25,rim,smoothstep(.15,.85,f))*(.75+n*.6)+rim*e*1.25+core*birth*.5;gl_FragColor=vec4(c*a,a*.42);}`,{k:0,time:0,core:tint(0),rim:tint(0)},ROUND)
  function boom(p,size,core,rim,seconds=.34,delay=0) {
    timed('boom',()=>{const m=new T.Mesh(new T.IcosahedronGeometry(1,4),boomShader());m.renderOrder=6;scene.add(m);return m},seconds,(m,k)=>{
      const u=m.material.uniforms
      if(!m.visible) {m.position.copy(p);m.rotation.set(rand(0,6),rand(0,6),0);u.core.value=tint(core);u.rim.value=tint(rim);m.visible=true}
      m.scale.setScalar(size*(.25+.75*(1-(1-k)**3)));u.k.value=k;u.time.value=clock*1.5
    },delay)
  }
  const boltShader=()=>shader('uniform float k;uniform vec3 color;varying vec2 vUv;void main(){float d=abs(vUv.y*2.-1.),core=smoothstep(.34,.12,d),halo=pow(max(0.,1.-d),2.2);float a=(1.-k)*(.75+.25*sin(k*70.));gl_FragColor=vec4((color*halo+vec3(1.)*core)*a,(core*.7+halo*.35)*a);}',{k:0,color:tint(0xffffff)})
  function bolt(from,to,color,width=.34,seconds=.26,delay=0,wild=.5) {
    const N=18
    timed('bolt',()=>{const m=new T.Mesh(new T.PlaneGeometry(1,1,N,1),boltShader());m.frustumCulled=false;m.renderOrder=10;scene.add(m);return m},seconds,(m,k)=>{
      const phase=Math.floor(k*4)
      if(m.visible&&m.phase===phase) {m.material.uniforms.k.value=k;return}
      m.phase=phase;m.visible=true;m.material.uniforms.color.value=tint(color);m.material.uniforms.k.value=k
      const pts=[]
      for(let i=0;i<=N;i++) {const v=from.clone().lerp(to,i/N),j=Math.sin(PI*i/N)**.4*wild;if(i&&i<N) v.add(new T.Vector3(rand(-j,j),rand(-j,j)*.5,rand(-j,j)));pts.push(v)}
      const eye=view?.position||new T.Vector3(),P=m.geometry.attributes.position,s=new T.Vector3(),e=new T.Vector3()
      pts.forEach((v,i)=>{
        s.subVectors(pts[Math.min(N,i+1)],pts[Math.max(0,i-1)]);e.subVectors(eye,v);s.cross(e).normalize().multiplyScalar(width*(.75+.25*Math.sin(PI*i/N)))
        P.setXYZ(i,v.x+s.x,v.y+s.y,v.z+s.z);P.setXYZ(i+N+1,v.x-s.x,v.y-s.y,v.z-s.z)
      });P.needsUpdate=true
    },delay)
  }
  const sky=(p,color,delay=0,width=.5)=>{
    const foot=at(p,.1),top=foot.clone().add(new T.Vector3(rand(-2,2),13,rand(-2,2)))
    bolt(top,foot,color,width,.3,delay,.9)
    if(!reduced) for(let i=0;i<2;i++) {const m=top.clone().lerp(foot,.35+.25*i);bolt(m,m.clone().add(new T.Vector3(rand(-3,3),-3,rand(-2,2))),color,width*.4,.22,delay+.02,.5)}
  }
  const pillarShader=()=>shader('uniform float k,time;uniform vec3 color;varying vec2 vUv;void main(){float x=abs(fract(vUv.x*2.)-.5)*2.,n=fbm(vec2(vUv.x*9.,vUv.y*5.+time*7.));float grow=smoothstep(0.,.22,k)*(1.-smoothstep(.45,1.,k));float a=grow*(.45+n*.75)*smoothstep(1.,.75,vUv.y);gl_FragColor=vec4(mix(color,vec3(1.,.98,.85),n*.8)*a,a*.5);}',{k:0,time:0,color:tint(0xffc030)})
  function sunbeam(p,size,delay) {
    timed('pillar',()=>{const m=new T.Mesh(new T.CylinderGeometry(1,1,1,22,1,true),pillarShader());m.renderOrder=6;scene.add(m);return m},.75,(m,k)=>{
      if(!m.visible) {m.visible=true;m.position.copy(at(p,9))}
      const w=size*(k<.25?.3+2.8*k:1-(k-.25)*.9);m.scale.set(w,18,w);m.material.uniforms.k.value=k;m.material.uniforms.time.value=clock
    },delay)
    boom(at(p,1),size*1.8,0xfff3b0,0xff8a10,.45,delay+.1);decal('ring',p,size*3,.5,0xffc030,{delay:delay+.1})
  }

  // -------------------------------------------------- standing effects
  const marks=Array.from({length:16},()=>new Decal(scene)),ripples=[0,1,2].map(()=>new Decal(scene,2))
  const shots=[0,1,2].map(()=>orbMesh(scene,.3,0xe8ffff,0x18b8ff,0x35d0ff)),orbs=Array.from({length:46},()=>orbMesh(scene,.27,0x3a0a5a,0xff3ce0,0xc040ff))
  // Waves of light from the Sun Blade, and stars that fall on the island.
  const crescents=Array.from({length:4},()=>{
    const geo=new T.RingGeometry(.55,1.45,28,1,-1.15,2.3);geo.rotateZ(PI/2);geo.rotateX(-PI/2)
    const m=new T.Mesh(geo,shader('uniform float k,time;varying vec3 vP;varying vec2 vUv;void main(){float r=length(vP.xz),e=smoothstep(.55,1.35,r)*smoothstep(1.45,1.38,r),tip=smoothstep(.0,.55,-vP.z);float a=e*tip*(1.-k*k);gl_FragColor=vec4((mix(vec3(1.,.42,.08),vec3(1.,.92,.55),e)*1.3+vec3(1.)*smoothstep(1.24,1.4,r)*tip)*a,a*.6);}',{k:0,time:0},'varying vec3 vP;varying vec2 vUv;void main(){vP=position;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'))
    m.renderOrder=8;m.visible=false;m.frustumCulled=false;scene.add(m);return m
  })
  const stars=Array.from({length:10},()=>orbMesh(scene,.55,0xfff0c0,0xff6a1a,0xff8a30))
  const gather=orbMesh(scene,.3,0xf0ffff,0x20c0ff,0x40d8ff)
  const beamRoot=group(scene);beamRoot.visible=false
  const beamMat=(core)=>shader(`uniform float time,power;varying vec2 vUv;
    void main(){float n=fbm(vec2(vUv.x*8.,vUv.y*7.+time*9.)),swirl=.5+.5*sin(vUv.x*12.566+vUv.y*26.+time*32.);
      float a=power*${core?'(.8+n*.4)':'(n*.65+swirl*.28)'}*smoothstep(0.,.025,vUv.y);
      vec3 c=${core?'mix(vec3(.65,.97,1.),vec3(1.),.55+n*.4)':'mix(vec3(.02,.38,1.),vec3(.35,.95,1.),n+swirl*.35)'};gl_FragColor=vec4(c*a*1.15,a*${core?'.9':'.5'});}`,{time:0,power:1})
  const beamParts=[[.17,true],[.40,false],[.62,false]].map(([r,core],i)=>{
    const m=new T.Mesh(new T.CylinderGeometry(r,r*.72,1,20,1,true),beamMat(core));m.geometry.translate(0,.5,0);m.rotation.x=-PI/2;m.renderOrder=7+(core?1:0);if(i===2) m.material.uniforms.power.value=.45;beamRoot.add(m);return m
  })
  const rayRoot=group(scene);rayRoot.visible=false
  const rayMat=core=>shader(`uniform float time,power;varying vec2 vUv;void main(){float n=fbm(vec2(vUv.x*9.,vUv.y*11.+time*8.)),s=.5+.5*sin(vUv.x*12.566-vUv.y*30.-time*30.);float a=power*${core?'(.9+n*.2)':'(n*.75+s*.25)'};
    vec3 c=${core?'mix(vec3(1.,.80,.42),vec3(1.),.4+n*.5)':'mix(vec3(.55,.08,.85),vec3(1.,.42,.10),n+s*.4)'};gl_FragColor=vec4(c*a*1.25,a*${core?'.9':'.55'});}`,{time:0,power:1})
  const rayParts=[[.36,true],[.85,false],[1.3,false]].map(([r,core],i)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r*.6,1,22,1,true),rayMat(core));m.geometry.translate(0,.5,0);m.rotation.x=-PI/2;m.renderOrder=7+(core?1:0);if(i===2) m.material.uniforms.power.value=.4;rayRoot.add(m);return m})
  const rayEye=glow(rayRoot,0,0,-.1,0xffb050,6)
  const muzzle=glow(beamRoot,0,0,-.05,0x7ae8ff,2.6),blade=glow(scene,0,0,0,0xffd54a,1,.0),bladeLine=[0,1,2].map(()=>glow(scene,0,0,0,0xffb020,.8,0))
  const sunSeal=new Decal(scene,8)
  const palmSeal=new T.Mesh(new T.PlaneGeometry(2,2),decalShader())
  palmSeal.renderOrder=10 // Keep the fine lines readable over the beam's bright core.
  palmSeal.material.uniforms.mode.value=DECAL.seal
  palmSeal.material.uniforms.color.value=tint(0x08baff)
  scene.add(palmSeal)
  const glint=new T.Mesh(new T.PlaneGeometry(1,1),shader(`
    uniform float shine;varying vec2 vUv;
    void main(){
      vec2 p=abs(vUv*2.-1.);
      float ray=min(p.x,p.y)+.07*max(p.x,p.y);
      float core=1.-smoothstep(0.,.13,length(p));
      float gleam=(1.-smoothstep(.015,.078,ray))*(1.-smoothstep(.2,1.,length(p)));
      gl_FragColor=vec4((vec3(1.,.76,.33)*gleam+vec3(1.)*core)*shine,gleam*.5*shine);
    }`,{shine:1}))
  glint.renderOrder=9
  scene.add(glint)
  // Four stone wheels, after the chariot at Hampi, orbit while the shield holds.
  const wheels=group(scene);wheels.visible=false
  for(let i=0;i<4;i++) {
    const hub=group(wheels),w=group(hub);hub.rotation.y=i*PI/2;w.position.set(0,1.05,-2.15)
    const rim=new T.TorusGeometry(.62,.13,8,26),inner=new T.TorusGeometry(.4,.045,6,22)
    part(w,rim,0xa8713f);part(w,inner,0x7a4a2a);part(w,new T.TorusGeometry(.2,.09,6,16),0xd09a5c)
    for(let j=0;j<8;j++) {const s=box(w,0x8f5c34,Math.sin(j*PI/4)*.36,Math.cos(j*PI/4)*.36,0,.085,.44,.12);s.rotation.z=-j*PI/4;const knob=box(w,0xe0ac68,Math.sin((j+.5)*PI/4)*.63,Math.cos((j+.5)*PI/4)*.63,0,.12,.12,.32);knob.rotation.z=-(j+.5)*PI/4}
    gem(w,0xffc03a,0,0,0,.15,.15,.2);fuse(w)
  }
  const dome=new T.Mesh(new T.IcosahedronGeometry(1.75,4),shader('uniform float time,alpha;varying vec3 vN,vE,vP;void main(){float f=pow(1.-abs(dot(vN,vE)),2.4),b=smoothstep(.93,1.,sin(vP.y*9.-time*5.));float a=(f*.55+b*.10)*alpha;gl_FragColor=vec4(vec3(.35,.92,1.)*a,a*.35);}',{time:0,alpha:1},ROUND))
  dome.renderOrder=7;dome.visible=false;scene.add(dome)
  // Thorned vines sprout around rooted demons.
  const vineGeo=mergeGeometries(Array.from({length:7},(_,i)=>{
    const a=i*TAU/7,r=.95,pts=[];for(let j=0;j<=7;j++) {const u=j/7,b=a+u*1.9;pts.push(new T.Vector3(Math.cos(b)*r*(1.12-u*.35),u*(1.1+.5*(i%2)),Math.sin(b)*r*(1.12-u*.35)))}
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.075,6);const p=g.attributes.position;for(let j=0;j<=14;j++) {const c=new T.CatmullRomCurve3(pts).getPointAt(j/14),k=1-(j/14)**2*.92;for(let q=0;q<7;q++) {const v=j*7+q;p.setXYZ(v,c.x+(p.getX(v)-c.x)*k,c.y+(p.getY(v)-c.y)*k,c.z+(p.getZ(v)-c.z)*k)}}
    return g
  }))
  const vines=Array.from({length:6},()=>{const m=new T.Mesh(vineGeo,new T.MeshLambertMaterial({color:0x3fae35,emissive:0x1c5a12}));m.castShadow=true;m.visible=false;scene.add(m);return m})
  const pickups=Array.from({length:10},()=>{const g=group(scene);g.visible=false;g.heart=new T.Mesh(new T.ExtrudeGeometry(new T.Shape().moveTo(0,-.28).bezierCurveTo(-.5,.05,-.3,.38,0,.16).bezierCurveTo(.3,.38,.5,.05,0,-.28),{depth:.1,bevelSize:.04,bevelThickness:.04,bevelSegments:2}).center(),new T.MeshLambertMaterial({color:0xff3248,emissive:0x8a0a1c}));g.orb=new T.Mesh(new T.OctahedronGeometry(.2),new T.MeshLambertMaterial({color:0x4fe0ff,emissive:0x0a7ab0}));g.add(g.heart,g.orb);g.halo=glow(g,0,0,0,0xffffff,1.4,.6);return g})
  let emitGap=0,wheelSpin=0

  return {
    sparks,shocks,flash,
    get trauma() {return trauma},
    footfall(p,radiant) {
      if(reduced) return
      const origin=at(p,.08)
      sparks.burst(origin,3,{speed:[.45,1.25],size:[.13,.23],soft:1,life:[.22,.38],gravity:1,drag:3,
        colors:radiant?[0x7650ad,0x482e75]:[0xd59554,0xffcf85]})
      if(radiant) sparks.burst(origin,3,{speed:[.6,1.7],size:[.025,.05],life:[.22,.4],colors:[0xffbd3a,0xffef92],gravity:2})
    },
    hit({e,damage,heavy,angle,source,x,z}) {
      const tall=(e.boss?2.5:e.type==='brute'?1.6:1.15)*(e.scale||1),p=at({x:x+Math.sin(angle)*e.radius*.7,z:z+Math.cos(angle)*e.radius*.7},tall)
      const color=source==='beam'?0x35d8ff:source==='wheel'?0xffd9a0:source==='power'?0xffc030:heavy?0xffc23a:0x9af0ff
      if(source==='beam') {sparks.burst(p,n(3),{dir:[-Math.sin(angle)*.4,.6,-Math.cos(angle)*.4],spread:.8,speed:[3,8],colors:[color,0xffffff]});return}
      const sword=source==='slash'||source==='sword'||source==='wave'||source===undefined
      star(p,(heavy?1.35:.8)*(e.boss?1.4:1),color,heavy?.20:.13)
      if(sword) star(p,(heavy?3.1:2.1)*(e.boss?1.35:1),color,heavy?.26:.19,0,rand(-.9,.9))
      if(heavy) shock(e,.55,.7,tall)
      sparks.burst(p,n(heavy?30:15),{dir:[-Math.sin(angle)*1.4,.55,-Math.cos(angle)*1.4],spread:.8,speed:[4,heavy?17:12],life:[.18,.48],size:[.035,.08],stretch:.16,colors:[color,0xffffff,0xffe28a],drag:4})
      sparks.burst(p,n(heavy?7:4),{speed:[.8,2.6],life:[.3,.6],size:[.22,.46],colors:[e.type==='brute'?0xff7a5a:0xa45cf0],soft:1,gravity:-1,drag:3})
      flash(p,color,heavy?34:15)
      shake(clamp(damage/110,.16,.5))
    },
    defeat(e) {
      const p=at(e,e.boss?2.4:1)
      sparks.burst(p,n(e.boss?120:42),{speed:[2,e.boss?15:8],life:[.4,1.1],size:[.05,.15],colors:[0xb44dff,0xff7ae0,0xffd257],gravity:4,radius:e.radius*.6})
      // Ash keeps rising after the body has gone.
      sparks.burst(p,n(e.boss?60:20),{dir:[0,1,0],spread:.7,speed:[.3,1.5],life:[1,2.3],size:[.02,.05],colors:[0xff9a5a,0xb44dff],gravity:-.9,drag:1.1,stretch:.02,radius:e.radius*.8})
      sparks.burst(p,n(14),{speed:[.6,2.4],life:[.5,1.1],size:[.4,.85],colors:[0x5a2a90,0x3a1660],soft:1,gravity:-2,drag:2,radius:e.radius*.5})
      decal('ring',e,e.boss?8:2.6,.45,0xc070ff)
      if(e.boss) {boom(p,4,0xffd060,0xff7a20,.55);shake(1)}
    },
    gate(e) {
      const r=e.radius*2.3
      decal('gate',e,r,1.25,0x9a35ff,{rise:.12})
      sparks.burst(at(e,.2),n(24),{dir:[0,1.4,0],spread:.5,speed:[2,7],life:[.4,1],size:[.05,.13],colors:[0xb44dff,0xff7ae0,0x6a2aff],gravity:-1.5,drag:1.5,radius:r*.4})
      sparks.burst(at(e,.3),n(8),{dir:[0,1,0],spread:.6,speed:[.6,2],life:[.6,1.1],size:[.5,.95],colors:[0x3a1660,0x24103c],soft:1,gravity:-1.5,radius:r*.3})
      flash(e,0xa040ff,18)
    },
    crash(p) {
      decal('ring',p,4.3,.42,0x6fe4ff);decal('scorch',p,2,1.6,0x4ad8ff)
      sky(p,0x4fd8ff,0,.42);sparks.burst(at(p,.2),n(34),{dir:[0,1,0],spread:1,speed:[4,13],colors:[0x7fe8ff,0xffffff,0xe0b070],stretch:.12});dust(p,9);rubble.burst(p,n(12),5);shock(p,.8)
      flash(p,0x60dcff,60);shake(.55);kick=Math.max(kick,.35)
    },
    slam(p,targets) {
      decal('ring',p,9,.6,0xffcf3a);decal('ring',p,6,.45,0xfff0c8,{delay:.07,alpha:.5});decal('scorch',p,5,3.4,0xff8a1c);decal('sun',p,6,.95,0xffb020,{alpha:.75})
      boom(at(p,.6),3.6,0xffe2a0,0xff9a1c,.46);rubble.burst(p,n(34),8.5);shock(p,1.5,1.35)
      sky(p,0xffd23a,0,.85);sky({x:p.x+.5,z:p.z},0xffffff,.05,.4)
      targets.slice(0,6).forEach((e,i)=>{bolt(at(p,1.2),at(e,1.2),0xffd84a,.26,.3,.02+i*.02,.45);if(i<4) sky(e,0xffe060,.06+i*.045,.4)})
      sparks.burst(at(p,.3),n(80),{dir:[0,.9,0],speed:[5,19],life:[.35,.9],size:[.05,.13],colors:[0xffd23a,0xffffff,0xff8a1a],stretch:.13});dust(p,20)
      flash(p,0xffd060,150);shake(.95);kick=1
    },
    swing(p,index) {if(index===2) decal('ring',p,2.7,.24,0x9aecff,{alpha:.3})},
    launch(p) {const v=at(p,1.5);star(v,.95,0x35d8ff,.16);sparks.burst(v,n(16),{dir:[-Math.sin(p.angle)*1.6,.1,-Math.cos(p.angle)*1.6],spread:.7,speed:[4,12],life:[.14,.34],colors:[0x35d8ff,0xffffff]});flash(p,0x40d0ff,26,1.5);shake(.14)},
    blast(p) {
      const v=at(p,1.3)
      boom(v,1.95,0xa8f0ff,0x0a7cff,.34);shock(p,.7,.75,1.3);decal('ring',p,3.7,.38,0x4ad0ff);decal('scorch',p,1.7,1.3,0x35c8ff);star(v,2.1,0x5ae0ff,.2)
      sparks.burst(v,n(44),{speed:[4,14],life:[.2,.6],colors:[0x35d8ff,0xffffff,0x3a7aff],stretch:.14,drag:3});flash(p,0x40d0ff,80,1.4);shake(.42)
    },
    dash(p) {dust(p,7);sparks.burst(at(p,.9),n(12),{dir:[Math.sin(p.angle),.05,Math.cos(p.angle)],spread:.35,speed:[3,9],life:[.14,.3],colors:[0x7fe8ff,0xffffff],stretch:.2,gravity:0,radius:.35})},
    perfect(p) {shock(p,1.1,1.5,1.2);decal('ring',p,5.5,.5,0x7ff4ff);star(at(p,1.2),2,0x7ff4ff,.28);sparks.burst(at(p,1.1),n(30),{speed:[3,9],colors:[0x7ff4ff,0xffffff],gravity:0,drag:3})},
    deflect(p) {const v=at(p,1.3);star(v,1.5,0xffffff,.2);sparks.burst(v,n(20),{speed:[4,11],colors:[0xff7ae0,0xffffff,0x7fe8ff]});flash(p,0xffffff,40);shake(.25)},
    pop(p) {const v=at(p,1.25);boom(v,.95,0xffd0ff,0xb030ff,.25);sparks.burst(v,n(14),{speed:[2,7],colors:[0xff5ae8,0xb44dff]})},
    block(p,h) {const v=at({x:h.x+(p.x-h.x)*.4,z:h.z+(p.z-h.z)*.4},1.2);star(v,1.6,0x7ff4ff,.22);sparks.burst(v,n(18),{speed:[3,10],colors:[0x7ff4ff,0xffe0b0]});shake(.25)},
    smash(p) {
      decal('ring',p,p.r*1.35,.45,p.boss?0xff5a3a:0xffa05a);decal('scorch',p,p.r*.9,1.8,p.boss?0xff4a1a:0xff8030);dust(p,p.boss?24:13);rubble.burst(p,n(p.boss?30:14),p.boss?8:5.5);shock(p,p.boss?1.3:.7)
      sparks.burst(at(p,.2),n(p.boss?46:22),{dir:[0,1,0],speed:[3,p.boss?13:9],colors:[0xff8a3a,0xffd08a,0x8a5a3a],size:[.05,.14],life:[.3,.8]});flash(p,0xff6a30,p.boss?70:34);shake(p.boss?.7:.4)
    },
    lash(e) {if(e.type==='imp') sparks.burst(e.tip||at(e,1.1),n(5),{speed:[1,4],colors:[0xff7ae0,0xffffff],life:[.12,.25]});else dust(e,8)},
    roar(e) {shock(e,1.3,1.6,2.5);decal('ring',e,11,.8,0xc060ff);decal('ring',e,7,.6,0xff5a7a,{delay:.12});sparks.burst(at(e,2.5),n(40),{speed:[4,12],colors:[0xb44dff,0xff5a7a],gravity:0,drag:2});flash(e,0xb040ff,70,3);shake(.55)},
    stagger(e) {star(at(e,3),3.4,0xffe060,.35);decal('ring',e,6,.5,0xffe060);shake(.5)},
    hurt(p) {const v=at(p,1.3);star(v,1.4,0xff4a3a,.2);sparks.burst(v,n(18),{speed:[3,9],colors:[0xff5a3a,0xffd08a]});shake(.5)},
    restore(site,h,i) {
      const tint=[0xa1fbc7,0xb2eaff,0xffcc73][i]
      decal('ring',h,12,.74,tint)
      decal('ring',site,24,1.62,0xffe3a0,{delay:.22,alpha:.75})
      decal(i===0?'leaf':i===1?'ring':'sun',site,8,2.1,tint,{delay:.32,alpha:.65})
      sparks.burst(at(site,1.7),n(56),{speed:[2,7],life:[.9,2.25],colors:[tint,0xffce70,0xfff2cf],gravity:1.4,radius:1.8})
      sparks.burst(at(h,.25),n(52),{dir:[0,1,0],speed:[.9,2.2],life:[1.1,2.2],colors:[tint,0xffe5ad],gravity:-.35,radius:3,size:[.04,.1]})
    },
    charged(h) {decal('ring',h,3.4,.4,0xffd23a);star(at(h,3),1.7,0xffe88a,.28);flash(h,0xffd23a,45,3)},
    release(h) {dust(h,6)},
    invoke(h) {decal('ring',h,2.6,.35,0xffffff,{alpha:.6});sparks.burst(at(h,.3),n(26),{dir:[0,1.3,0],spread:.5,speed:[2,7],gravity:-3,colors:[0xffe9a0,0xffffff],radius:.7})},
    power(i,h,struck) {
      if(i===0) {
        decal('leaf',h,9,1.7,0x62e84a);decal('ring',h,9.5,.7,0x9aff6a);flash(h,0x70ff50,60,2)
        sparks.burst(at(h,.4),n(90),{dir:[0,.7,0],speed:[2,11],life:[.7,1.7],size:[.07,.17],colors:[0x7dff4a,0xd8ff8a,0xffe45a,0x2fbf3a],stretch:.05,gravity:1.2,drag:2.4,radius:.8})
      } else if(i===1) {
        decal('ring',h,6,.55,0x7ff0ff);decal('ring',h,4,.45,0xffe0b0,{delay:.08});dust(h,18);rubble.burst(h,n(18),6);shock(h,.8);shake(.4);flash(h,0x60e8ff,50,1.5)
        sparks.burst(at(h,.3),n(40),{dir:[0,1,0],speed:[3,10],size:[.08,.2],colors:[0xd9b48a,0x9a7350,0x7ff0ff],life:[.4,.9],stretch:.02})
      } else {
        shock(h,1.6,1.7,1.2);decal('sun',h,12,1.9,0xffa818,{alpha:.75});decal('ring',h,17,.95,0xffd257);boom(at(h,1.2),4,0xffe6b0,0xff8f14,.5);flash(h,0xffc040,105,4);shake(.9);kick=1
        struck.slice(0,9).forEach((p,k)=>sunbeam(p,p.boss?2:.8,k*.055))
        sparks.burst(at(h,1.4),n(110),{speed:[5,22],life:[.4,1.1],size:[.06,.16],colors:[0xffd23a,0xfff3b0,0xff7a1a],gravity:2,drag:2.5})
      }
    },
    pickup(p,color) {star(at(p,1),1,color,.2);sparks.burst(at(p,.9),n(14),{speed:[1.5,5],colors:[color,0xffffff],gravity:-2,drag:3})},
    burst(p,color,count=20,power=3) {sparks.burst(at(p,1),n(count),{speed:[1.5,power*2.6],life:[.4,1],size:[.06,.13],colors:[color,0xffffff,color],gravity:5})},
    wave(p,color,r) {decal('ring',p,r,.6,color)},
    ripple(p) {dust(p,10);flash(p,0xff9a40,60,1.5)},
    rain(e) {star(at(e,5.4),3.6,0xffc060,.4);sparks.burst(at(e,5),n(30),{dir:[0,1.4,0],spread:.5,speed:[6,16],colors:[0xffc040,0xff6a1a],gravity:-1})},
    meteor(p) {
      rubble.burst(p,n(12),6.5);shock(p,.8,.8);boom(at(p,.6),2.5,0xffe0a0,0xff5a1a,.42);decal('ring',p,3.5,.4,0xffa040);decal('scorch',p,2,1.6,0xff6a1a)
      sparks.burst(at(p,.3),n(26),{dir:[0,1,0],speed:[4,13],colors:[0xffc040,0xff6a1a,0xffffff]});flash(p,0xff8a30,55);shake(.3)
    },
    ray(e) {star(at(e,4.6),4.5,0xffc060,.4);shake(.55)},
    volley(e) {decal('ring',e,7,.5,0xff5ae8);star(at(e,3.6),2.6,0xff8ae0,.3)},
    enrage(e) {for(const [r,d] of [[15,0],[11,.12],[7,.24]]) decal('ring',e,r,.9,0xff3a2a,{delay:d});boom(at(e,3),6,0xff8a40,0xff1a2a,.8);sky(e,0xff5a3a,0,.8);sparks.burst(at(e,3),n(120),{speed:[6,20],life:[.5,1.3],size:[.06,.18],colors:[0xff5a2a,0xffc040,0xb44dff],gravity:0,drag:1.6});flash(e,0xff4020,170,4);shake(1);kick=1},
    // The end of the Eclipse: light bursts out of every crack before it shatters.
    shatter(e) {
      for(let i=0;i<9;i++) {star(at({x:e.x+rand(-1.6,1.6),z:e.z+rand(-.8,.8)},rand(1.6,5.6)),rand(1.4,3.2),i%2?0xfff0b0:0xffa030,.3,i*.17);if(i%2) boom(at({x:e.x+rand(-1.4,1.4),z:e.z+.6},rand(2,5)),1.7,0xfff0c0,0xff8a20,.4,i*.17)}
      boom(at(e,3.4),8,0xfff0c8,0xffa828,1,1.6);decal('sun',e,14,2.4,0xffc040,{delay:1.55});decal('ring',e,15,1,0xfff0b0,{delay:1.6});for(let i=0;i<5;i++) sky({x:e.x+rand(-3,3),z:e.z+rand(-3,3)},0xffd060,.2+i*.28,.5)
      sparks.burst(at(e,3),n(200),{speed:[4,22],life:[.8,2.2],size:[.06,.2],colors:[0xffe080,0xffffff,0xff8a1a],gravity:1,drag:1.1,radius:1.2});flash(e,0xffd070,220,4);shake(1);kick=1
    },
    gateRise(p) {dust(p,26);rubble.burst({x:p.x-3,z:p.z},n(16),5);rubble.burst({x:p.x+3,z:p.z},n(16),5);sparks.burst(at(p,.3),n(40),{dir:[0,1,0],spread:.8,speed:[2,9],colors:[0xd9b48a,0x9a5aff,0xffc040],life:[.4,1.1]});shake(.6)},
    thunder(p) {sky(p,0xb070ff,0,.7);decal('ring',p,6,.5,0xb070ff);flash(p,0xb070ff,80,3);shake(.5)},

    animate(g,hero,dt,real,t,camera,shot) {
      clock+=dt;view=camera
      const h=g.hero
      sparks.update(dt);rubble.update(dt)
      for(let i=shocks.length-1;i>=0;i--) if((shocks[i].t+=real)>.55) shocks.splice(i,1)
      for(let i=live.length-1;i>=0;i--) {
        const e=live[i];e.t+=dt
        if(e.t<0) continue
        if(e.t>=e.seconds) {(e.item.mesh||e.item).visible=false;(pools[e.kind]??=[]).push(e.item);live.splice(i,1)}
        else e.update(e.item,e.t/e.seconds)
      }
      light.intensity*=Math.exp(-real*13);if(light.intensity<.2) light.intensity=0
      const quiet=!!shot
      // Every incoming strike paints the exact ground it will hit.
      let m=0
      if(!quiet) for(const e of g.enemies) {
        if(!e.mark||e.hp<=0||m>=marks.length) continue
        if(e.mark.firing) continue
        const d=marks[m++],k=e.mark,color=e.boss?0xff2a3a:e.type==='imp'?0xff7a3a:0xff3a24
        if(k.shape==='lane') d.place('lane',k.x,k.z,k.width/2,k.length,k.angle,color,.13)
        else d.place(k.shape,k.x,k.z,k.r/.95,k.r/.95,k.angle||0,color,.13)
        d.u.k.value=k.k;d.u.time.value=t;d.u.alpha.value=(e.type==='imp'?.55:.9)*Math.min(1,k.k*5)
      }
      if(!quiet) for(const s of g.meteors) {
        if(m>=marks.length||s.t<0) continue
        const d=marks[m++];d.place('circle',s.x,s.z,s.r/.95,s.r/.95,0,0xff5a24,.13);d.u.k.value=clamp(s.t/s.time,0,1);d.u.time.value=t;d.u.alpha.value=Math.min(1,s.t*6)
      }
      for(;m<marks.length;m++) marks[m].mesh.visible=false
      ripples.forEach((d,i)=>{
        const r=quiet?null:g.rings[i];d.mesh.visible=!!r&&r.r>0
        if(!d.mesh.visible) return
        d.place('ripple',r.x,r.z,21,21,0,0xffa040,.2);d.u.k.value=r.r/21;d.u.time.value=t;d.u.alpha.value=Math.min(1,(21-r.r)/6)
        if(dt>0) for(let j=0;j<n(4);j++) {const a=rand(0,TAU);sparks.one(r.x+Math.cos(a)*r.r,.3,r.z+Math.sin(a)*r.r,Math.cos(a)*3,rand(2,5),Math.sin(a)*3,{color:j%2?0xffc060:0xff7a2a,size:.09,life:.4,gravity:8})}
      })
      const place=(list,pool,fn)=>pool.forEach((o,i)=>{const s=quiet?null:list[i];o.visible=!!s;if(s) fn(o,s)})
      place(g.shots,shots,(o,s)=>{
        o.position.copy(at(s,1.42));o.ball.material.uniforms.time.value=t*1.6;o.ball.scale.set(1,1,1.5);o.rotation.y=s.angle;o.halo.scale.setScalar(2+.3*Math.sin(t*50))
        if(dt>0) for(let i=0;i<n(3);i++) sparks.one(o.position.x+rand(-.16,.16),o.position.y+rand(-.16,.16),o.position.z+rand(-.16,.16),Math.sin(s.angle)*rand(1,5),rand(-.6,.6),Math.cos(s.angle)*rand(1,5),{color:i%2?0x35d8ff:0xc8f8ff,size:rand(.06,.15),life:rand(.15,.34),gravity:0,stretch:.1})
      })
      place(g.orbs,orbs,(o,s)=>{
        o.position.copy(at(s,1.25+.08*Math.sin(t*9+s.t)));const u=o.ball.material.uniforms;u.time.value=t+s.from;u.rim.value=tint(s.friendly?0x35e8ff:0xff3ce0);o.halo.material.color.setHex(s.friendly?0x35e8ff:0xc040ff);o.halo.scale.setScalar(1.7+.25*Math.sin(t*14))
        if(dt>0) sparks.one(o.position.x,o.position.y,o.position.z,rand(-.5,.5),rand(-.2,.8),rand(-.5,.5),{color:s.friendly?0x35e8ff:0xb44dff,size:rand(.1,.2),life:.4,gravity:0,soft:1})
      })
      place(g.waves,crescents,(o,w)=>{
        o.position.copy(at(w,1.15));o.rotation.y=w.angle;o.scale.setScalar(w.wide);o.material.uniforms.k.value=clamp(1-w.range/9.5,0,1)
        if(dt>0) for(let i=0;i<n(3);i++) {const a=rand(-1,1);sparks.one(o.position.x+Math.cos(w.angle)*a*w.wide,o.position.y,o.position.z-Math.sin(w.angle)*a*w.wide,Math.sin(w.angle)*2,rand(-.5,1.5),Math.cos(w.angle)*2,{color:i%2?0xffd060:0xff9a2a,size:.07,life:.3,gravity:0,stretch:.1})}
      })
      place(g.meteors.filter(s=>s.t>s.time-.5),stars,(o,s)=>{
        const k=(s.time-s.t)/.5;o.position.set(s.x+k*5,ground(s.x,s.z)+k*17+.4,s.z-k*4);o.ball.material.uniforms.time.value=t*2;o.halo.scale.setScalar(4.4)
        if(dt>0) for(let i=0;i<n(4);i++) sparks.one(o.position.x,o.position.y,o.position.z,rand(4,9)*.8,rand(8,17),rand(-7,-2)*.8,{color:i%2?0xffc040:0xff5a1a,size:rand(.12,.3),life:.4,gravity:0,soft:i%2})
      })
      const caster=quiet?null:g.enemies.find(e=>e.move==='ray'&&e.mark?.firing&&e.hp>0)
      rayRoot.visible=!!caster
      if(caster) {
        const from=caster.eye||at(caster,4.7),reach=17,y=ground(caster.x,caster.z)+.6,to=new T.Vector3(caster.x-Math.sin(caster.angle)*reach,y,caster.z-Math.cos(caster.angle)*reach),l=from.distanceTo(to)*1.9
        rayRoot.position.copy(from);rayRoot.lookAt(from.clone().multiplyScalar(2).sub(to))
        // The beam dives to chest height near Veer, then runs level along the marked lane.
        const grow=clamp((caster.t-1)*7,0,1)*clamp((2.5-caster.t)*8,0,1);rayParts.forEach((p,i)=>{p.scale.set(grow*(1+.1*Math.sin(t*55+i)),l,grow*(1+.1*Math.sin(t*55+i)));p.material.uniforms.time.value=t*(1+i*.2)});rayEye.scale.setScalar(5+Math.sin(t*50))
        const along=clamp((h.x-caster.x)*-Math.sin(caster.angle)+(h.z-caster.z)*-Math.cos(caster.angle),4,16)
        if(dt>0) for(let i=0;i<3;i++) {const d=rand(3,25),p={x:caster.x-Math.sin(caster.angle)*d,z:caster.z-Math.cos(caster.angle)*d};sparks.burst(at(p,.2),n(2),{dir:[0,1.2,0],spread:.6,speed:[3,9],colors:[0xffa030,0xff4ae0],life:[.2,.5]})}
        flash({x:caster.x-Math.sin(caster.angle)*along,z:caster.z-Math.cos(caster.angle)*along},0xff8a40,45,2);shake(.28)
      }
      // Power gathering in, then pouring out of, the open hand.
      const palm=hero.palm,act=h.act,winding=!quiet&&(h.beam&&!h.beam.on||act?.name==='blast'&&!act.fired)
      gather.visible=winding
      if(winding) {
        const k=h.beam?clamp(h.beam.t/HERO.beam.windup,0,1):clamp(act.t/HERO.blast.contact,0,1)
        gather.position.copy(palm);gather.scale.setScalar(.35+k*(h.beam?1.1:.7));gather.ball.material.uniforms.time.value=t*2
        if(dt>0) for(let i=0;i<n(h.beam?4:2);i++) {const a=rand(0,TAU),b=rand(-1,1),r=rand(.8,1.6),x=Math.cos(a)*r,y=b*r,z=Math.sin(a)*r;sparks.one(palm.x+x,palm.y+y,palm.z+z,-x*4.2,-y*4.2,-z*4.2,{color:i%2?0x35d8ff:0xffffff,size:.05,life:.22,gravity:0,drag:0,stretch:.14})}
      }
      const beam=!quiet&&h.beam?.on&&h.beam
      palmSeal.visible=!quiet&&!!h.beam
      if(palmSeal.visible) {
        const k=beam?1:Math.min(1,h.beam.t/HERO.beam.windup),u=palmSeal.material.uniforms
        palmSeal.position.copy(palm)
        palmSeal.rotation.y=h.angle
        palmSeal.translateZ(-.25)
        palmSeal.scale.setScalar(.38+k*.69)
        u.k.value=k;u.alpha.value=k*.9;u.time.value=reduced?0:clock
      }
      beamRoot.visible=!!beam
      if(beam) {
        beamRoot.position.copy(palm);beamRoot.rotation.y=h.angle
        const grow=Math.min(1,beam.t*9),length=Math.max(1,beam.length)*grow,pulse=1+.09*Math.sin(t*60)
        beamParts.forEach((p,i)=>{p.scale.set(pulse*grow,length,pulse*grow);p.material.uniforms.time.value=t*(1+i*.25)})
        muzzle.scale.setScalar(2.2+.5*Math.sin(t*47))
        const end=palm.clone().add(new T.Vector3(-Math.sin(h.angle)*length,0,-Math.cos(h.angle)*length))
        if(dt>0) {
          sparks.burst(palm,n(3),{dir:[-Math.sin(h.angle)*2,.2,-Math.cos(h.angle)*2],spread:.6,speed:[5,14],life:[.12,.3],colors:[0x35d8ff,0xffffff],gravity:0})
          sparks.burst(end,n(4),{speed:[2,8],life:[.15,.4],colors:[0x35d8ff,0xffffff]})
        }
        flash({x:palm.x-Math.sin(h.angle)*2,z:palm.z-Math.cos(h.angle)*2},0x40c8ff,30,1.5);shake(.2)
      }
      // The raised sword drinks lightning while a charge builds.
      const charge=quiet?0:Math.min(1,h.charge/CHARGE_TIME),burning=!quiet&&h.blaze>0,lit=quiet?shot.hero?.radiant:h.radiant
      sunSeal.mesh.visible=charge>0
      if(charge) {
        sunSeal.place('seal',h.x,h.z,1.85,1.85,h.angle,0xffa523,.08)
        sunSeal.u.k.value=charge;sunSeal.u.alpha.value=Math.min(.94,charge*4);sunSeal.u.time.value=reduced?0:clock
      }
      // The Sun Blade catches the light from hilt to tip, even in the character gallery.
      const sweep=reduced||charge?1:Math.min(1,(clock%3.6)/1.5)
      const shine=charge||(reduced?.5:Math.sin(sweep*PI)**2)
      glint.visible=hero.root.visible&&shine>.01&&!!(lit||burning||charge)
      if(glint.visible) {
        glint.position.copy(hero.bladeA).lerp(hero.bladeB,.06+.94*sweep)
        glint.quaternion.copy(camera.quaternion)
        glint.rotateZ(.32)
        glint.scale.setScalar(.36+shine*.54)
        glint.material.uniforms.shine.value=shine
      }
      blade.material.opacity=charge?.35+.65*charge:0;blade.position.copy(hero.bladeB);blade.scale.setScalar(.6+2.1*charge+(charge>=1?.5*Math.sin(t*40):0))
      bladeLine.forEach((s,i)=>{s.position.copy(hero.bladeA).lerp(hero.bladeB,(i+1)/3.4);s.material.opacity=charge?charge*.7:burning?.55:lit?.3:0;s.scale.setScalar(.7+.35*charge+(burning?.2*Math.sin(t*21+i*2):0));s.material.color.setHex(burning&&!charge?0xff7a1a:0xffd040)})
      emitGap-=dt
      if(charge&&dt>0) {
        for(let i=0;i<n(1+charge*3);i++) {const a=rand(0,TAU),r=rand(1,2.2),x=Math.cos(a)*r,z=Math.sin(a)*r,y=rand(-1.4,.6);sparks.one(hero.bladeB.x+x,hero.bladeB.y+y,hero.bladeB.z+z,-x*3.4,-y*3.4,-z*3.4,{color:i%2?0xffd23a:0xffffff,size:.05,life:.29,gravity:0,drag:0,stretch:.14})}
        if(emitGap<=0) {emitGap=charge>=1?.05:.13;bolt(hero.bladeB.clone(),at({x:h.x+rand(-1.5,1.5),z:h.z+rand(-1.5,1.5)},.1),0xffd84a,.09+.08*charge,.12,0,.3);if(charge>=1) sky({x:hero.bladeB.x,z:hero.bladeB.z},0xffd84a,0,.12)}
      }
      if(burning&&dt>0) for(let i=0;i<n(3);i++) {const p=hero.bladeA.clone().lerp(hero.bladeB,rand(0,1));sparks.one(p.x,p.y,p.z,rand(-.6,.6),rand(.8,2.6),rand(-.6,.6),{color:[0xffd23a,0xff7a1a,0xff4a10][i%3],size:rand(.07,.17),life:rand(.2,.45),gravity:-3,stretch:.08})}
      if(!quiet&&h.regen>0&&dt>0&&rand()<.5) {const a=rand(0,TAU);sparks.one(h.x+Math.cos(a)*.7,ground(h.x,h.z)+.1,h.z+Math.sin(a)*.7,0,rand(1.4,2.8),0,{color:rand()<.5?0x8aff5a:0xfff08a,size:.08,life:.9,gravity:0,stretch:.1})}
      const shield=quiet?0:h.shield,up=Math.min(1,shield*2.5,(8.15-shield)*4)
      wheels.visible=dome.visible=shield>0
      if(shield>0) {
        wheelSpin+=dt
        const y=ground(h.x,h.z);wheels.position.set(h.x,y,h.z);wheels.rotation.y=wheelSpin*3.4
        for(const hub of wheels.children) {hub.children[0].rotation.set(0,PI/2,0);hub.children[0].rotateZ(wheelSpin*9);hub.children[0].scale.setScalar(Math.max(.01,up))}
        dome.position.set(h.x,y+1.15,h.z);dome.material.uniforms.time.value=t;dome.material.uniforms.alpha.value=up*(shield<1.6&&Math.sin(t*22)>0?.35:1)
      }
      let v=0
      if(!quiet) for(const e of g.enemies) if(e.root>0&&v<vines.length) {const o=vines[v++],k=Math.min(1,e.root*4,(4.05-e.root)*5+(e.boss?9:0));o.visible=true;o.position.set(e.x,ground(e.x,e.z),e.z);o.scale.set(e.radius*1.55,Math.max(.01,k)*(e.boss?2.4:1),e.radius*1.55);o.rotation.y=e.id}
      for(;v<vines.length;v++) vines[v].visible=false
      place(g.drops,pickups,(o,d)=>{
        const heart=d.type==='heart',jump=d.t<.45?Math.sin(d.t/.45*PI)*1.1:0
        o.position.copy(at(d,.75+jump+.1*Math.sin(t*4+d.x)));o.rotation.y=t*2.6;o.heart.visible=heart;o.orb.visible=!heart;o.halo.material.color.setHex(heart?0xff5a6a:0x4fe0ff);o.scale.setScalar(d.t>11?.7+.3*Math.sin(t*16):1)
      })
      trauma=Math.max(0,trauma-real*2.1);kick=Math.max(0,kick-real*3.4)
      if(trauma>0) {const s=trauma*trauma*.42;camera.position.x+=Math.sin(t*71)*s;camera.position.y+=Math.sin(t*83+1)*s*.8;camera.rotation.z+=Math.sin(t*67+2)*s*.05}
      return kick
    },
    clear() {
      for(const e of live) {(e.item.mesh||e.item).visible=false;(pools[e.kind]??=[]).push(e.item)}
      live.length=0;shocks.length=0;rubble.clear();sparks.clear();trauma=kick=0;light.intensity=0
    },
  }
  function dust(p,count) {
    for(let i=0;i<n(count);i++) {const a=rand(0,TAU),s=rand(1.5,5);sparks.one(p.x+Math.cos(a)*.3,ground(p.x,p.z)+.15,p.z+Math.sin(a)*.3,Math.cos(a)*s,rand(.4,1.8),Math.sin(a)*s,{color:i%2?0xe8c08a:0xc79a6a,size:rand(.22,.5),life:rand(.35,.75),soft:1,gravity:-.4,drag:4})}
  }
}
