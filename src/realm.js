import * as T from 'three'
import {rand,group,glow,PI,TAU} from './art.js'
import {realm,rift,ground} from './journey.js'
import {prop} from './figure.js'
import {figurePaint} from './paint.js'

const NOISE=`float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){return noise(p)*.5+noise(p*2.03+5.)*.27+noise(p*4.1+9.)*.15+noise(p*8.3)*.08;}`
const raw=(fragmentShader,uniforms,extra={})=>new T.ShaderMaterial({vertexShader:'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:NOISE+fragmentShader,uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}])),...extra})
const over={transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}

// ------------------------------------------------------------------ the gate
export function createGate(scene) {
  const root=group(scene,rift.x,ground(rift.x,rift.z),rift.z),paint=figurePaint({rim:0xffc890,rimPower:.5})
  const arch=prop('Portal',paint);root.add(arch);arch.rotation.y=PI
  const swirl=raw(`uniform float time,open,dawn;varying vec2 vUv;
    void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);if(r>1.)discard;
      float pull=1./(r+.18),n=fbm(vec2(a*1.6+pull*1.4-time*.8,pull*1.6+time*1.1)),m=fbm(vec2(-a*2.4+pull*2.2+time*.5,r*5.-time*1.7));
      float arms=smoothstep(.42,.75,.5+.5*sin(a*3.+pull*3.4-time*2.6)*.6+n*.45);
      vec3 deep=vec3(.05,.01,.14),mid=vec3(.42,.12,.95),hot=vec3(1.,.62,.18);
      vec3 c=mix(deep,mid,arms*.9+m*.35);c=mix(c,hot,smoothstep(.62,.98,r+n*.22-.1));c+=vec3(1.,.9,.7)*smoothstep(.93,1.,r)*.9;
      float core=smoothstep(.30,.24,r);c=mix(c,vec3(.01,.0,.03),core);c+=vec3(1.,.82,.45)*smoothstep(.045,.0,abs(r-.29))*1.5;
      float show=smoothstep(open*1.25,open*1.25-.22,r);gl_FragColor=vec4(c*show*1.25,show*.97);}`,{time:0,open:0,dawn:0},over)
  const disc=new T.Mesh(new T.CircleGeometry(2.36,64),swirl);disc.position.y=3.3;disc.renderOrder=4;root.add(disc)
  const shaft=raw('uniform float time,open;varying vec2 vUv;void main(){float a=(1.-vUv.y)*(1.-vUv.y)*smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x)*(.5+.6*fbm(vec2(vUv.x*7.+time*.25,vUv.y*2.-time*.35)))*open*.42;gl_FragColor=vec4(vec3(.72,.38,1.)*a,a*.25);}',{time:0,open:0},over)
  const spill=new T.Mesh(new T.PlaneGeometry(6.2,9,1,1),shaft);spill.rotation.x=-PI/2;spill.position.set(0,.16,4.6);spill.rotation.z=PI;root.add(spill)
  const halo=glow(root,0,3.3,-.3,0x9a4aff,13,.5),flames=[-1,1].map(s=>glow(root,s*3.55,2.75,0,0xff8a2a,2.6,.9))
  const light=new T.PointLight(0xb070ff,0,17,1.5);light.position.set(0,3.2,2.2);root.add(light)
  root.visible=false
  // rise 0..1 lifts the arch from the ground, open 0..1 spins up the vortex.
  return {root,update(rise,open,t) {
    root.visible=rise>0
    if(!root.visible) return
    const k=1-(1-rise)**3
    arch.position.y=-8.2*(1-k)+(rise<1?Math.sin(t*70)*.02:0)
    disc.visible=spill.visible=halo.visible=open>0
    swirl.uniforms.time.value=shaft.uniforms.time.value=t;swirl.uniforms.open.value=open;shaft.uniforms.open.value=open
    halo.material.opacity=open*(.42+.08*Math.sin(t*2.6));light.intensity=open*(26+4*Math.sin(t*3.1))
    flames.forEach((f,i)=>{f.position.y=arch.position.y+2.6;f.scale.setScalar(2.3+.35*Math.sin(t*13+i*2)+.2*Math.sin(t*29))})
  }}
}

// ------------------------------------------------------------------ the island behind it
function mandala() {
  const c=document.createElement('canvas');c.width=c.height=1536
  const x=c.getContext('2d'),R=768
  const g=x.createRadialGradient(R,R,60,R,R,R);g.addColorStop(0,'#7a5a86');g.addColorStop(.55,'#5a4378');g.addColorStop(1,'#33264f');x.fillStyle=g;x.fillRect(0,0,2*R,2*R)
  x.translate(R,R)
  // flagstones
  for(let r=70,k=0;r<760;r+=58,k++) {
    const n=Math.max(8,Math.round(r/15))
    for(let i=0;i<n;i++) {x.save();x.rotate((i+(k%2)*.5)*TAU/n);x.beginPath();x.arc(0,0,r+54,-PI/n+.006,PI/n-.006);x.arc(0,0,r+3,PI/n-.006,-PI/n+.006,true);x.closePath();const v=rand(-1,1);x.fillStyle=v>0?`rgba(255,225,255,${v*.10})`:`rgba(12,4,34,${-v*.24})`;x.fill();x.strokeStyle='rgba(16,6,38,.55)';x.lineWidth=3;x.stroke();x.restore()}
  }
  // the inlaid sun wheel of twenty four spokes
  x.strokeStyle='#e8ab4c';x.fillStyle='#e8ab4c'
  for(const [r,w] of [[736,9],[700,4],[486,8],[462,3],[210,7],[188,3]]) {x.lineWidth=w;x.beginPath();x.arc(0,0,r,0,TAU);x.stroke()}
  for(let i=0;i<24;i++) {
    x.save();x.rotate(i*TAU/24)
    x.beginPath();x.moveTo(-5,-214);x.lineTo(-11,-330);x.lineTo(0,-456);x.lineTo(11,-330);x.lineTo(5,-214);x.closePath();x.globalAlpha=i%2?.55:.95;x.fill()
    x.globalAlpha=.9;x.lineWidth=5;x.beginPath();x.moveTo(-48,-494);x.quadraticCurveTo(-62,-600,0,-690);x.quadraticCurveTo(62,-600,48,-494);x.stroke()
    x.beginPath();x.arc(0,-566,10,0,TAU);x.fill();x.restore()
  }
  for(let i=0;i<12;i++) {x.save();x.rotate(i*TAU/12);x.lineWidth=5;x.beginPath();x.moveTo(-34,-64);x.quadraticCurveTo(-46,-128,0,-178);x.quadraticCurveTo(46,-128,34,-64);x.stroke();x.restore()}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}
export function createRealm(scene) {
  const root=group(scene,realm.x,0,realm.z),paint=figurePaint({rim:0xffc070,rimPower:.75});root.visible=false
  const sky=raw(`uniform float time,fury,dawn;varying vec3 vP;
    float star(vec2 p,float s){vec2 i=floor(p*s),f=fract(p*s)-.5;float h=hash(i);vec2 o=vec2(hash(i+3.),hash(i+7.))-.5;return step(.93,h)*smoothstep(.10,.0,length(f-o*.7))*(.55+.45*sin(time*(1.+h*4.)+h*40.));}
    void main(){vec3 d=normalize(vP);vec2 uv=vec2(atan(d.x,-d.z)*1.4,d.y*2.2);
      float n=fbm(uv*1.7+vec2(time*.012,0.)),m=fbm(uv*3.4-vec2(time*.02,n*1.5));
      // The angle jumps due south. Cross over to a flat projection before it gets there.
      float south=smoothstep(.45,.9,d.z);vec2 flat_=vec2(d.x,d.y)*2.2+7.;
      if(south>0.){n=mix(n,fbm(flat_*1.7+vec2(time*.012,0.)),south);m=mix(m,fbm(flat_*3.4),south);}
      vec3 c=mix(vec3(.035,.018,.10),vec3(.17,.07,.34),smoothstep(-.4,.5,d.y));c+=vec3(.42,.12,.62)*smoothstep(.45,.85,n)*.75+vec3(.12,.25,.62)*smoothstep(.55,.9,m)*.55;
      c=mix(c,c*vec3(1.9,.62,.55)+vec3(.12,.0,.02),fury*.8);
      vec2 q=vec2(d.x,d.y)/max(.05,-d.z);c+=vec3(1.,.95,.9)*(star(uv,17.)+star(uv+4.,31.)*.7)*(1.-dawn);
      // the swallowed sun: a black disc, its corona and one bead of escaping light
      vec2 e=q-vec2(0.,.40);float front=step(0.,-d.z),r=length(e),a=atan(e.y,e.x),R=.185;
      float rays=fbm(vec2(a*5.+time*.05,r*2.-time*.10))*.75+fbm(vec2(a*13.,r*5.-time*.2))*.4;
      float corona=exp(-(r-R)*(9.-4.*rays))*step(R,r)*(.55+rays);
      vec3 fire=mix(vec3(1.,.72,.32),vec3(1.,.28,.12),fury);
      c+=front*(fire*corona*1.0+vec3(1.,.95,.85)*smoothstep(.016,.0,abs(r-R))*1.3);
      vec2 moon=e-vec2(dawn*.62,dawn*.16);float disc=smoothstep(R,R-.006,length(moon)),sun=smoothstep(R,R-.008,r);
      vec3 face=mix(vec3(.012,.004,.03),vec3(1.6,1.35,.85),dawn*(1.-disc));c=mix(c,face,sun*front);c=mix(c,vec3(.04,.02,.09),disc*front*step(.02,dawn)*(1.-sun));
      c=mix(c,c*.5+vec3(1.,.62,.30)*(.42+.5*exp(-r*1.2)),dawn*.85);
      gl_FragColor=vec4(c,1.);}`,{time:0,fury:0,dawn:0},{side:T.BackSide,depthWrite:false})
  const dome=new T.Mesh(new T.SphereGeometry(240,48,24),sky);dome.renderOrder=-5;root.add(dome)
  const floor=new T.Mesh(new T.CircleGeometry(realm.r,96),new T.MeshLambertMaterial({map:mandala()}));floor.rotation.x=-PI/2;floor.receiveShadow=true;root.add(floor)
  const lines=raw(`uniform float time,fury,dawn;varying vec2 vUv;void main(){vec2 p=vUv*2.-1.;float r=length(p),a=atan(p.y,p.x);
      float wave=.5+.5*sin(r*16.-time*2.2),v=(smoothstep(.007,.0,abs(r-.958))+smoothstep(.006,.0,abs(r-.633))+smoothstep(.006,.0,abs(r-.273)))*(.35+.75*wave);
      v+=smoothstep(.10,.0,abs(fract(a*24./6.28318+.5)-.5)*r)*step(.29,r)*step(r,.59)*wave*.34;v+=smoothstep(.985,1.,r)*.5;
      vec3 c=mix(mix(vec3(1.,.68,.25),vec3(1.,.22,.12),fury),vec3(1.,.9,.5),dawn);gl_FragColor=vec4(c*v,v*.3);}`,{time:0,fury:0,dawn:0},over)
  const inlay=new T.Mesh(new T.CircleGeometry(realm.r,96),lines);inlay.rotation.x=-PI/2;inlay.position.y=.025;inlay.renderOrder=1;root.add(inlay)
  // broken rock beneath the paving
  const under=new T.CylinderGeometry(realm.r+.25,2.5,13,64,9,true),p=under.attributes.position,colors=[],lo=new T.Color(0x1c1034),hi=new T.Color(0x6a4a92),tint=new T.Color()
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i),x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),k=(6.5-y)/13,j=k>0?1+(Math.sin(a*7+y)*.10+Math.sin(a*13-y*1.7)*.07+Math.sin(a*3)*.12)*Math.min(1,k*5):1
    p.setXYZ(i,x*j,y-6.5+(k>.02?Math.sin(a*9)*.5*k:0),z*j);tint.lerpColors(hi,lo,Math.min(1,k*1.4)).multiplyScalar(.85+.3*Math.abs(Math.sin(a*11+y*2)));colors.push(tint.r,tint.g,tint.b)
  }
  under.setAttribute('color',new T.Float32BufferAttribute(colors,3));under.computeVertexNormals();root.add(new T.Mesh(under,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
  for(let i=0;i<9;i++) {
    // Leave the near side open so that pillars never stand between the camera and the fight.
    const a=PI*(.12+i*.095)+PI,o=prop(i%3===1?'RuinB':'RuinA',paint);o.position.set(Math.cos(a)*(realm.r-.9),0,Math.sin(a)*(realm.r-.9));o.rotation.y=-a+rand(-.3,.3);o.scale.setScalar(i%3===1?1:rand(.92,1.25));root.add(o)
  }
  const drift=[],names=['RockA','RockB','RockC']
  for(let i=0;i<34;i++) {
    const a=rand(PI*.92,PI*2.08),r=rand(24,95),o=prop(names[i%3],paint);o.position.set(Math.cos(a)*r,rand(-13,20)-(i<9?7:0),Math.sin(a)*r);o.scale.setScalar(rand(.8,1.6)*(1+r/42));o.rotation.y=rand(0,6);root.add(o);drift.push({o,y:o.position.y,k:rand(.2,.6),w:rand(-.06,.06)})
    if(i%6===2) {const ruin=prop('RuinB',paint);ruin.position.y=.42;ruin.scale.setScalar(.42);ruin.rotation.z=rand(-.25,.25);o.add(ruin)}
  }
  const dots=[];for(let i=0;i<700;i++) dots.push(rand(-28,28),rand(-3,14),rand(-30,20))
  const round=document.createElement('canvas');round.width=round.height=32
  const pen=round.getContext('2d'),soft=pen.createRadialGradient(16,16,0,16,16,16);soft.addColorStop(.25,'#fff');soft.addColorStop(1,'#fff0');pen.fillStyle=soft;pen.fillRect(0,0,32,32)
  const motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dots,3)),new T.PointsMaterial({color:0xffc070,map:new T.CanvasTexture(round),size:.095,transparent:true,opacity:.85,depthWrite:false}));root.add(motes)
  const back=new T.PointLight(0xff9a40,70,42,1.2);back.position.set(0,9,-16);root.add(back)
  let anger=0
  return {root,update(on,t,real,fury,dawn,camera) {
    root.visible=on
    if(!on) return
    anger+=((fury?1:0)-anger)*Math.min(1,real*1.4)
    for(const m of [sky,lines]) {m.uniforms.time.value=t;m.uniforms.fury.value=anger*(1-dawn);m.uniforms.dawn.value=dawn}
    dome.position.copy(camera.position).sub(root.position)
    for(const {o,y,k,w} of drift) {o.position.y=y+Math.sin(t*k+y)*.9;o.rotation.y+=w*real}
    motes.position.y=(t*.35)%1.5;motes.rotation.y=Math.sin(t*.1)*.1
    back.color.setHex(dawn>.3?0xffd080:anger>.5?0xff4a2a:0xff9a40)
    return anger
  }}
}
