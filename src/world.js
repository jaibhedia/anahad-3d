import * as T from 'three'
import {rand,pick,group,box,gem,tube,beam,hoop,part,glow,batch,basic,fuse,PI,TAU} from './art.js'
import {sites,treasures,fields,inField,pathX,ground,distance,clamp} from './journey.js'
import {buildVillage} from './village.js'
import {valleyAir} from './air.js'

function skyAndHills(scene) {
  const dome=new T.Mesh(new T.SphereGeometry(240,36,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{dusk:{value:0}},
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float dusk;
      varying vec3 dir;
      float hash(vec2 p){
        return fract(sin(dot(mod(p,1000.),vec2(127.1,311.7)))*43758.5453123);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(dir);
        float t=smoothstep(.02,.60,ray.y);
        vec3 color=mix(vec3(1.,.61,.38),vec3(.33,.42,.75),pow(t,.54));
        vec2 uv=ray.xz*2.45/max(.06,ray.y+.12);
        float clouds=noise(uv)*.61+noise(uv*2.2)*.25+noise(uv*5.)*.1+noise(uv*13.)*.04;
        color=mix(color,vec3(1.,.85,.70),smoothstep(.45,.68,clouds)*.81);
        float sun=max(0.,dot(ray,normalize(vec3(-.34,.19,-1.))));
        color+=vec3(1.,.65,.24)*(pow(sun,15.)*.46+pow(sun,240.)*.94);
        color+=vec3(1.,.91,.63)*smoothstep(.9987,.999,sun);
        color=mix(color,color*vec3(.38,.18,.37)+vec3(.02,.008,.09),dusk);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.renderOrder=5
  scene.add(dome)
  const hills=group(scene)
  hills.name="hills"
  for(let i=0;i<96;i++) {
    const x=rand(-94,94),z=i<26?-195+rand(-22,6):rand(-181,26)
    const m=gem(hills,pick([0x417989,0x386d87,0x437c80]),Math.abs(x)<52&&i>=26?Math.sign(x)*rand(52,78):x,-8,z,rand(16,34),rand(19,51),rand(15,37),1)
    m.rotation.y=rand(0,6)
  }
  batch(hills,false)
  return dome
}

const roadEdge=z=>3.28+.28*Math.sin(.6*z)+.18*Math.cos(1.49*z)
function terrain(scene) {
  const geo=new T.PlaneGeometry(98,192,280,548)
  geo.rotateX(-PI/2);geo.translate(0,0,-73)
  const pos=geo.attributes.position,colors=[]
  const rock=new T.Color(0xe1ad7d),earth=new T.Color(0xab694a),grass=new T.Color(0x86a556)
  const paving=new T.Color(0xcb9474),pinkStone=new T.Color(0x9b7180),heather=new T.Color(0x7c647f)
  const understory=new T.Color(0x165859),shadow=new T.Color(0x879dc7)
  for(let i=0;i<pos.count;i++) {
    let x=pos.getX(i)+rand(-.1,.1),z=pos.getZ(i)+rand(-.1,.1)
    let d=Math.abs(x-pathX(z))
    const edge=d-roadEdge(z)
    let h=ground(x,z)
    const patch=Math.sin(x*1.59+z*.38)*Math.cos(z*.9)+.52*Math.sin(z*2.63-x*.59)+rand(-.45,.45)
    const shade=clamp((edge+.39*patch+.38)*1.35,0,1)
    const color=rock.clone().lerp(earth,clamp(.23+.16*patch+.16*Math.cos(x*2.85)+.35*Math.max(0,edge+1),0,1))
    color.lerp(grass,shade).lerp(understory,clamp((d-3.2)*.102-patch*.2,0,.98)*shade)
    if(inField(1,z)) {
      const k=clamp((10-d)*.75,0,1),row=Math.floor(z/2.2),col=Math.floor((x+row%2*1.45)/2.9)
      color.lerp(paving,k*.84).multiplyScalar(1+k*.11*Math.sin(row*31+col*7))
    }
    if(inField(2,z)) color.lerp(pinkStone,.28).lerp(heather,shade*.42)
    // Cool broken patches beneath the canopy, including in the shadowless mode.
    const canopy=Math.sin(.77*z-.32*x)+.6*Math.cos(1.7*z+.65*x)+.44*patch
    const cover=clamp(.39+.47*canopy+.055*d,0,1)*clamp((z+120)/8,0,1)
    color.r*=1-cover*(1-shadow.r)
    color.g*=1-cover*(1-shadow.g)
    color.b*=1-cover*(1-shadow.b)
    if(z<-114) color.lerp(earth,.7)
    color.multiplyScalar(rand(.925,1.05))
    colors.push(...color)
    pos.setXYZ(i,x,h+rand(-.022,.022)*(1+shade*2),z)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const floor=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true}))
  floor.receiveShadow=true;scene.add(floor)
  // Share the terrain vertices and switch only the index buffer for a lighter mesh.
  const coarse=[],stride=281
  for(let row=0;row<548;row+=2) for(let col=0;col<280;col+=2) {
    const a=row*stride+col,b=a+2*stride
    coarse.push(a,b,a+2,b,b+2,a+2)
  }
  const fine=geo.index,light=new T.Uint32BufferAttribute(coarse,1)
  return (hero,low)=>{
    const step=low?2:1
    const mid=Math.floor((hero.z+169)*548/192/step)
    const extent=low?65:190
    const begin=Math.max(0,mid-extent),end=Math.min(548/step,mid+extent)
    geo.setIndex(low?light:fine)
    geo.setDrawRange(begin*6*280/step,(end-begin)*6*280/step)
  }
}
const brown=0x64302a, ochre=0xbd6432, stone=0xd28143, light=0xf9b966, cream=0xffde88, dark=0x713535, gold=0xffb419
function tree(canopies,g,x,y,z,size,pink=false) {
  const t=group(g,x,y-.16,z)
  t.scale.setScalar(size)
  const lean=rand(-1,1),wood=pick([0x442938,0x60343c,0x483037])
  beam(t,wood,[0,0,0],[lean*.4,2.5,0],.64,.39)
  beam(t,wood,[lean*.4,2.46,0],[lean,4.85,0],.41,.232)
  for(let i=0;i<5;i++) {
    const a=i*TAU/5,c=Math.cos(a),s=Math.sin(a)
    beam(t,wood,[0,1.47,0],[c*1.23,.06,s*1.23],.392,.136,6)
    const mid=[c*1.48+lean*.42,rand(3,4.3),s*1.46],end=[c*2.09+lean*.7,rand(4.47,5.25),s*2.09]
    beam(t,wood,[lean*.46,2.49,0],mid,.26,.18,7)
    beam(t,wood,mid,end,.18,.099,7)
  }
  const palette=pink?[0x862b51,0xdb4962,0xff7763,0xffba87]:[0x104244,0x146057,0x367b55,0x88a856]
  for(let i=0;i<25;i++) {
    const a=i*2.399,r=i<11?rand(2,3):rand(.1,2.45)
    const h=5.2+(2.5-r)*.69+rand(-.48,.61)
    const col=palette[clamp(Math.floor((h-4.43)*1.26+rand(-.6,.68)),0,3)]
    const crown=gem(t,col,Math.cos(a)*r+lean,h,Math.sin(a)*r,rand(1.38,2.16),rand(.78,1.42),rand(1.43,2.21))
    crown.rotation.y=a
    if(i<14&&Math.abs(x-pathX(z))<20) {
      const center=crown.position.clone().multiplyScalar(size).add(t.position)
      canopies.push({center,radius:crown.scale.clone().multiplyScalar(size),col,rotation:a})
    }
    if(i<11&&i%2) {
      const l=rand(.6,1.8)
      tube(t,0x265331,Math.cos(a)*r+lean,h-l*.5-1,Math.sin(a)*r,.036,.01,l,5)
    }
  }
}
function pillar(g,x,y,z,h) {
  const p=group(g,x,y,z)
  p.scale.setScalar(h/3)
  box(p,ochre,0,1.43,0,.84,2.94,.84)
  for(const i of [0,1,2,3]) {
    const f=group(p);f.rotation.y=PI*i/2
    box(f,stone,0,1.56,.43,.54,1.75,.09)
    box(f,dark,0,1.55,.48,.24,1.14,.03)
    box(f,light,0,1.55,.5,.218,.218,.052).rotation.z=PI/4
  }
  for(const [height,w,c] of [[.05,1.42,brown],[.25,1.24,light],[.42,1.06,stone],[.6,.96,ochre],[.77,1.06,light],[2.35,.96,light],[2.56,1.18,stone],[2.78,1.47,light],[3,1.3,ochre]]) {
    box(p,c,0,height,0,w,.19,w)
  }
}
function pennant(g,x,y,z,s=1) {
  const p=group(g,x,y,z)
  p.scale.setScalar(s)
  tube(p,dark,0,1.3,0,.059,.069,2.6)
  gem(p,gold,0,2.64,0,.121,.26,.121)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([
    0,2.45,0, 0,1.23,0, 1.22,2.17,.34,
    0,1.23,0, 1.27,1.45,.34, 1.22,2.17,.34,
    1.22,2.17,.34, 1.27,1.45,.34, 2.5,1.87,-.05,
  ],3))
  geo.computeVertexNormals()
  part(p,geo,0xff4916)
}
function banner(g,x,y,z,s) {
  const p=group(g,x,y,z)
  p.rotation.y=x<0?.3:-.3
  p.scale.setScalar(s)
  for(const [h,w,c] of [[.15,1.19,brown],[.4,.98,ochre],[.59,.83,light]]) box(p,c,0,h,0,w,.255,w)
  tube(p,brown,0,2.68,0,.078,.148,4.45)
  for(const h of [.81,1.2,4.54,4.99]) tube(p,gold,0,h,0,.143,.143,.134)
  gem(p,gold,0,5.34,0,.177,.341,.177)
  beam(p,gold,[-1.01,4.76,.11],[1.01,4.76,.11],.049)
  const cloth=0xd7270c
  box(p,cloth,0,3.44,.161,1.51,2.58,.065)
  box(p,cloth,0,2.15,.161,1.067,1.067,.065).rotation.z=PI/4
  for(const side of [-1,1]) {
    const u=side*.681
    box(p,gold,u,3.51,.201,.047,2.53,.02)
    beam(p,gold,[0,1.579,.202],[u,2.26,.202],.027)
    beam(p,cream,[side*.93,4.74,.11],[side*.93,4.16,.11],.018)
    tube(p,gold,side*.93,4.07,.11,.049,.097,.31,7)
  }
  hoop(p,gold,0,3.23,.232,.271,.036)
  gem(p,gold,0,3.23,.225,.153,.153,.059)
  for(let i=0;i<12;i++) {
    const a=i*PI/6
    gem(p,gold,.435*Math.sin(a),3.23+.435*Math.cos(a),.225,.058,i%3?.1:.195,.026).rotation.z=-a
  }
  gem(p,gold,0,2.18,.218,.087,.164,.026)
}
function temple(g,x,y,z,size,tiers=6) {
  const p=group(g,x,y,z)
  p.scale.setScalar(size)
  box(p,ochre,0,1.89,0,6.22,3.88,4.82)
  box(p,0x542738,0,1.82,2.44,1.82,3.68,.26)
  for(const side of [-1,1]) {
    pillar(p,side*1.56,0,2.59,3.67)
    pillar(p,side*2.91,0,2.6,3.67)
  }
  let width=7.73,h=4
  for(let i=0;i<tiers;i++) {
    const d=width*.71
    box(p,dark,0,h-.12,0,width-.33,.37,d-.18)
    box(p,light,0,h+.11,0,width,.221,d)
    box(p,ochre,0,h+.326,0,width-.35,.227,d-.241)
    box(p,stone,0,h+.815,0,width-.98,.81,d-.67)
    const count=Math.max(3,Math.round(width*1.39))
    for(let k=0;k<count;k++) {
      const u=(k/(count-1)-.5)*(width-1.34)
      box(p,light,u,h+.746,d*.5-.312,.21,.71,.24)
      gem(p,cream,u,h+1.03,d*.5-.246,.117,.16,.156)
    }
    for(const s of [-1,1]) {
      gem(p,light,s*(width*.5-.423),h+.67,d*.5-.15,.353,.432,.314)
      tube(p,gold,s*(width*.5-.423),h+1.02,d*.5-.15,0,.103,.37,6)
    }
    box(p,brown,0,h+.697,d*.5-.045,.742,.713,.334)
    gem(p,cream,0,h+.715,d*.5+.105,.294,.48,.257)
    h+=1.197
    width*=.882
  }
  box(p,cream,0,h,0,width+.16,.23,width*.87)
  gem(p,ochre,0,h+.36,0,width*.61,.811,width*.466,1)
  for(const s of [-1,-.5,0,.5,1]) {
    const a=s*(width*.476)
    gem(p,gold,a,h+1,0,.127,.307,.127)
    tube(p,gold,a,h+1.33,0,0,.076,.43)
  }
  pennant(p,0,h+1.1,0,1.16)
}
function shrine(scene,g,{x,z,symbol}) {
  const y=ground(x,z)
  const p=group(g,x,y,z)
  for(const [r,h,c] of [[2.61,.02,brown],[2.35,.166,light],[2.13,.258,ochre],[1.88,.335,light]]) {
    tube(p,c,0,h,0,r,r+.045,.145,12)
  }
  for(const side of [-1,1]) {
    pillar(p,side*1.672,.233,-.6,3.3)
    pennant(p,side*1.74,4.11,-.632,.73)
  }
  box(p,dark,0,3.67,-.6,5.12,.37,1.43)
  box(p,light,0,3.93,-.6,5.34,.23,1.601)
  box(p,ochre,0,4.189,-.6,4.74,.309,1.336)
  for(let i=-4;i<=4;i++) gem(p,light,i*.49,4.51,-.617,.37,.493-.048*Math.abs(i),.57)
  gem(p,gold,0,4.943,-.61,.27,.548,.285)
  for(const [h,r,c] of [[.5,.92,dark],[.64,.817,gold],[.92,.7,ochre],[1.14,.936,light],[1.29,1,gold]]) {
    tube(p,c,0,h,0,r,r,h===.92?.45:.135)
  }
  // Each entrance faces a different shrine silhouette.
  let sunDisc
  if(symbol==='leaf') {
    for(const side of [-1,1]) for(let strand=0;strand<4;strand++) {
      const x=side*(1.25+strand*.39)
      let prev=[x,4.08,.24]
      for(let i=1;i<=4+strand%3*2;i++){
        const tip=[x+.09*Math.sin(i+strand),4.08-i*.18,.31+Math.cos(i)*.06]
        beam(p,0x185841,prev,tip,.033,.021,5)
        const sign=i%2?1:-1
        gem(p,i%3===1?0x8dc555:0x3c9658,tip[0]+.08*sign,tip[1],tip[2],.108,.17,.044).rotation.z=sign*.76
        if(i%3===0) gem(p,0xff9378,tip[0],tip[1],tip[2]+.07,.102,.11,.09)
        prev=tip
      }
    }
  } else if(symbol==='shield') {
    for(const side of [-1,1]){
      const x=side*1.94,y=1.24
      hoop(p,brown,x,y,.22,.955,.165)
      hoop(p,light,x,y,.37,.95,.051)
      hoop(p,gold,x,y,.35,.73,.042)
      for(let i=0;i<12;i++){
        const a=TAU*i/12,s=Math.sin(a),c=Math.cos(a)
        beam(p,ochre,[x,y,.24],[x+s*.91,y+c*.91,.24],.106,.072,8)
        gem(p,cream,x+s*.95,y+c*.95,.42,.058)
      }
      tube(p,light,x,y,.33,.27,.32,.48,12).rotation.x=PI/2
      gem(p,gold,x,y,.58,.176)
    }
  } else {
    sunDisc=group(scene,x,y+5.22,z-.64)
    for(const r of [.62,.91,1.05]) hoop(sunDisc,gold,0,0,0,r,.05)
    for(let i=0;i<24;i++){
      const a=TAU*i/24
      gem(sunDisc,i%2?gold:light,Math.sin(a)*1.25,Math.cos(a)*1.25,0,.105,i%2?.24:.42,.093).rotation.z=-a
    }
    gem(sunDisc,gold,0,0,0,.57,.57,.23,1)
    batch(sunDisc)
  }
  const magic=group(scene,x,y,z)
  const beamMat=basic(0xffdd41,{transparent:true,opacity:.12,depthWrite:false,blending:T.AdditiveBlending})
  const beamOfLight=tube(magic,beamMat,0,6.43,0,.43,.877,10,24)
  beamOfLight.castShadow=false
  const jewel=gem(magic,basic(0xffda35),0,2.19,0,.386,.68,.386)
  const aura=glow(magic,0,2.215,.41,0xffc41e,4.89,1)
  batch(p)
  return {magic,jewel,aura,arch:p,symbol,sunDisc,spin:0}
}

function decorate(g,zs) {
  const leaf=new T.BufferGeometry()
  leaf.setAttribute('position',new T.Float32BufferAttribute([-.139,0,0,.17,0,0,0,.62,.122,0,.62,.122,.17,0,0,.318,.87,0],3))
  leaf.computeVertexNormals()
  for(let i=0;i<460;i++) {
    const z=rand(zs-24,zs),s=rand()>.5?1:-1
    const x=pathX(z)+(i<250?rand(roadEdge(z)-.16,5.96):rand(5.1,27))*s
    const y=ground(x,z)-.034
    const b=rand(.19,.66)*(i>250?1.33:1)
    for(let j=0;j<5;j++) {
      const grass=part(g,leaf,pick([0x3b8151,0x83a846,0xbbc54f,0x277454]),x+rand(-.21,.21),y,z+rand(-.2,.2),b,b*rand(.59,1.18),b)
      grass.rotation.set(rand(-.39,.37),rand(0,6.29),rand(-.86,.86))
    }
    if(i%5===1) {
      const c=pick([0xffc129,0xff7d20,0xff4d4c,0xfff4c4,0xff6ca4])
      for(let j=0;j<4;j++) {
        const u=x+rand(-.35,.35),v=z+rand(-.35,.35),h=rand(.21,.48)
        tube(g,0x347630,u,y+h/2,v,.014,.023,h,4)
        gem(g,c,u,y+h,v,.108,.072,.099)
        gem(g,0xffde34,u,y+h+.067,v,.051,.043,.049)
      }
    }
  }
  for(let i=0;i<233;i++) {
    const z=rand(zs-24,zs),x=pathX(z)+rand(-3.9,3.9)
    const b=rand(.027,.139),h=rand(.02,.059)
    gem(g,pick([0xd18342,0xffcd83,0x9d6742,0xfbdd9c]),x,ground(x,z)+.018,z,b,h,b*.714)
  }
  for(let i=0;i<50;i++) {
    const z=rand(zs-24,zs),x=pathX(z)+rand(-3.17,3.17)
    tube(g,pick([0xeabc7d,0xe0a361,0xf1c689]),x,ground(x,z)+.004,z,.421,.475,.08,6).scale.set(rand(.34,.93),.078,rand(.17,.43))
  }
  batch(g,false)
}

// A separate skyline for each field. Only the current set is drawn.
// The sightline at the back of the clearing ends at its own altar.
function skyline(scene,{x,z},i) {
  const set=group(scene),edge=fields[i].north
  const cliff=i===0?0x314a51:i===1?0x915045:0x553d5b
  for(let j=-8;j<=8;j++) {
    const pos=j*3.7,h=3+Math.abs(Math.sin(j*1.76))*3.4
    gem(set,cliff,pos,.2,edge-4,4.5,h,3.7,1)
    if(!i) {
      // Pairs of mossy spreading trunks, with hanging roots and small blossoms.
      const y=h*.71
      beam(set,0x513238,[pos,0,edge-2],[pos*.78,y+4,edge-2],.72,.41)
      for(let k=-1;k<=1;k++) {
        const bx=pos*.78+2.7*k,by=y+3.8-Math.abs(k)*1.3
        gem(set,k===1?0x397563:0x195957,bx,by,edge-2,4.7,2.65,4,1)
        gem(set,0x779259,bx+.8,by+1.4,edge-1,3,1.78,2.9,1)
        const tip=by-2.6-.8*Math.sin(j+k)
        beam(set,0x548859,[bx,by,edge+.5],[bx-.2,tip,edge+.35],.09,.03)
        gem(set,0xff9b7c,bx-.2,tip,edge+.35,.12)
      }
    } else if(i===1) {
      const h=6.4+(j%3===0?1:0)
      pillar(set,pos,-.6,edge-1,h)
      for(let k=0;k<3;k++) box(set,k===1?light:brown,pos,h-.65+k*.32,edge-1,3.75,.32,k===1?2.05:1.65)
      if(j%3===0) pennant(set,pos,h+.3,edge-1,1)
    }
  }
  if(i===2) {
    // A monumental pierced wheel rises behind the smaller, working sun disc.
    const y=7.5
    for(const r of [5.1,5.6,7.8,8.3]) hoop(set,r===5.6||r===8.3?light:ochre,x,y,edge-1,r,.19)
    for(let j=0;j<24;j++) {
      const a=j*TAU/24,point=r=>[x+Math.sin(a)*r,y+Math.cos(a)*r,edge-1]
      beam(set,gold,point(5.1),point(8.2),.16,.085)
      gem(set,j%2?cream:stone,...point(8.8),.32,j%2?.68:1.48,.29).rotation.z=-a
    }
  }
  for(const side of [-1,1]) {
    if(i===1) for(let j=0;j<5;j++) {
      const px=x+side*10,py=ground(px,z+j*4.3)
      pillar(set,px,py,z+j*4.3,4.6)
      box(set,light,px,py+4.63,z+j*4.3,1.6,.36,4.4)
    }
    if(i===2) for(let j=0;j<4;j++) {
      const px=x+side*(9+j*2.7)
      pillar(set,px,0,edge-.9,11-j*1.6)
      pennant(set,px,11-j*1.6,edge-.9,1.8)
    }
  }
  batch(set)
  return set
}

export function buildWorld(scene,reduced,focusDepth) {
  const dome=skyAndHills(scene)
  const trimTerrain=terrain(scene)
  const obstacles=[],canopies=[],landmarks=group(scene),jewels=sites.map(s=>shrine(scene,scene,s))
  for(const {x,z} of sites) {
    obstacles.push({x,z,r:1.05},{x:x+1.67,z:z-.6,r:.53},{x:x-1.67,z:z-.6,r:.53})
  }
  for(const [x,z,h] of [[-6.65,-4.59,1.14],[7.34,-7.7,1.16],[-7.8,-28,1.14],[-4,-52,1],[-16,-57,1.15],[3,-85,1.3],[15,-92,1],[10,-118,1.32],[-10,-118,1.32]]) {
    banner(landmarks,x,ground(x,z),z,h)
    obstacles.push({x,z,r:.55})
  }
  for(const [x,z,s] of [[-9,-8.82,3.9],[9,-13,3.47],[10.7,-13,2.63],[-7,-10,1.44],[-4.9,-17.4,2.4],[12,-31,3.5],[-18,-39,3.51],[3,-72,3.3],[-4,-86,2.55],[18,-100,3.4]]) {
    pillar(landmarks,x,ground(x,z),z,s)
    obstacles.push({x,z,r:s*.19})
  }
  const far=group(scene)
  far.name="temples"
  for(const [x,z,s,h] of [[-18,-45,1.49,7],[12,-53,1.52,7],[23,-55,1.3,5],[-28,-89,2.24,7],[25,-105,1.64,6],[0,-155,2.83,8],[15,-151,1.45,6],[-15,-151,1.45,6]]) {
    temple(far,x,ground(x,z)-.43,z,s,h)
    obstacles.push({x,z,r:3.4*s})
  }
  batch(far)
  for(let k=0;k<7;k++) {
    const start=7-k*24
    const forest=group(scene)
    for(let side of [-1,1]) {
      for(let i=0;i<16;i++) {
        const x=side*rand(26,38),z=rand(start-24,start),h=rand(1.3,9)
        gem(forest,pick([0x977059,0xa97652,0x805552,0x74473d]),x,h*.3-1,z,rand(2.4,6.2),h,rand(2,4.3))
        if(i%2===1) tree(canopies,forest,x,h*.67,z,rand(.86,1.74))
      }
      for(let i=0;i<11;i++) {
        const z=rand(start-24,start),x=pathX(z)+rand(7.74,24)*side
        if(Math.abs(x)>25||z<-115||Math.abs(x)<14&&z>-49||[...sites,...treasures,...obstacles].some(p=>distance(p,{x,z})<(p.r||1)+1.76)) continue
        tree(canopies,forest,x,ground(x,z),z,rand(.74,1.54),rand()<.129)
        obstacles.push({x,z,r:.71})
      }
      for(let i=0;i<68;i++) {
        const z=rand(start-24,start),x=pathX(z)+rand(4.36,24)*side,r=rand(.27,1.42)
        if(z<-114||[...sites,...treasures].some(s=>distance({x,z},s)<3.12)) continue
        const bush=i%3!==0
        const c=bush?pick([0x206547,0x51834b,0x185443,0x699646]):pick([0x936858,0xab8162,0xa37252,0x77524d])
        const y=ground(x,z)
        const shrub=gem(forest,c,x,y+r*.17,z,r,r*rand(.45,1.12),r*.84)
        shrub.rotation.y=rand(0,6)
        if(bush) {
          const top=gem(forest,0x71974c,x+r*.51,y+r*.69,z,r*.72,r*.46,r*.66)
          if(Math.abs(x-pathX(z))<12) {
            canopies.push({center:shrub.position,radius:shrub.scale,col:c,rotation:shrub.rotation.y})
            canopies.push({center:top.position,radius:top.scale,col:0x71974c})
          }
        } else if(r>1) obstacles.push({x,z,r:r*.81})
      }
    }
    batch(forest)
    if(k<6) decorate(group(scene),start)
  }
  for(const [x,z,s,pink] of [[-9.82,-4.57,1.58],[-9.4,-13.5,1.27,true],[11.26,-7.36,1.59],[11,-19,.91],[-8,-23,.96],[-4.64,-28.2,.81],[9,-33.4,1.031,true],[-21.4,-52,1.44,true],[17,-88,1.4,true],[-6,-97,1.4],[18,-129,1.88,true],[-18,-129,1.83,true]]) {
    tree(canopies,landmarks,x,ground(x,z),z,s,pink)
    obstacles.push({x,z,r:.7*s})
  }
  for(const s of [-1,1]) for(let i=0;i<7;i++) pillar(landmarks,16*s,0,-116-5*i,4.36)
  for(let k=0;k<4;k++) {
    const r=[14.4,13.94,9.4,4.6][k]
    const ring=new T.Mesh(new T.RingGeometry(r-.24,r,72),basic(k%2?0xffd275:0xa14f32,{side:T.DoubleSide}))
    ring.position.set(0,.061,-132); ring.rotation.x=-PI/2;scene.add(ring)
  }
  batch(landmarks)
  const coins=treasures.map(({x,z})=>{
    const c=group(scene,x,ground(x,z)+1,z)
    tube(c,0xffae10,0,0,0,.423,.423,.136,22).rotation.x=PI/2
    for(const side of [-1,1]) {
      hoop(c,cream,0,0,.07*side,.36,.038)
      gem(c,cream,0,0,.081*side,.189,.276,.043)
    }
    glow(c,0,0,0,0xffcb18,2.43)
    fuse(c)
    return c
  })
  const backdrops=sites.map((s,i)=>skyline(scene,s,i))
  for(const side of [-1,1]) for(let j=0;j<5;j++)
    obstacles.push({x:sites[1].x+side*10,z:sites[1].z+j*4.3,r:.64})
  // A second layer of trees closes the forest beyond the walkable trail.
  const village=buildVillage(scene,reduced),grove=group(scene)
  for(const side of [-1,1]) {
    for(let i=0;i<8;i++){
      const z=7-i*4.8,x=side*rand(14.5,19)
      tree(canopies,grove,x,ground(x,z),z,rand(1.25,1.9),i===5)
      for(let j=0;j<5;j++){
        const ray=x-side*rand(1,3)
        beam(grove,0x584134,[ray,6,z+.45*j],[ray+.16,rand(.6,3.7),z+.45*j],.055,.022,5)
      }
    }
    for(const x of [2,8,13])tree(canopies,grove,x*side,ground(x*side,22),22,1.5,x===8)
  }
  batch(grove)
  const air=valleyAir(scene,reduced,canopies,focusDepth)
  const trim=[]
  scene.traverse(o=>{if(o.userData.trim) trim.push(o.userData.trim)})
  const shadowGem=new T.Color(0xa560ed)
  let cell
  return {obstacles,animate(g,t,camera,low,dusk){
    const next=[Math.round(g.hero.x/3),Math.round(g.hero.z/3),low].join(',')
    if(next!==cell) {
      trimTerrain(g.hero,low)
      for(const select of trim) select(g.hero,low)
      cell=next
    }
    dome.position.copy(camera.position)
    dome.material.uniforms.dusk.value=dusk
    village(g.hero,t,dusk,camera)
    air(t,dusk)
    backdrops.forEach((set,i)=>set.visible=i===g.completed)
    jewels.forEach(({magic,jewel,aura,arch,symbol,sunDisc},i)=>{
      const dx=arch.position.x-g.hero.x, dz=arch.position.z-g.hero.z
      const cx=camera.position.x-g.hero.x,cz=camera.position.z-g.hero.z
      const along=(dx*cx+dz*cz)/Math.hypot(cx,cz)
      const across=(dx*cz-dz*cx)/Math.hypot(cx,cz)
      arch.visible=i===g.completed&&Math.abs(dz)<(low?42:75)&&(along<.45||along>Math.hypot(cx,cz)+1.7||Math.abs(across)>3.45)
      if(sunDisc) {
        sunDisc.visible=arch.visible
        if(!g.restoration) jewels[i].spin=t
        sunDisc.rotation.z=reduced?0:(t-jewels[i].spin)*.18*g.restoration
      }
      magic.visible=arch.visible
      jewel.rotation.y=reduced?0:t*2
      jewel.position.y=2.34+(reduced?0:.17*Math.sin(t*3))
      const light=symbol==='shield'?0x8feaff:symbol==='sun'?0xff942c:0xffce16
      const color=jewel.material.color.setHex(light).lerp(shadowGem,dusk)
      magic.children[0].material.color.copy(color)
      aura.material.color.copy(color)
    })
    coins.forEach((c,i)=>{
      c.visible=inField(g.completed,c.position.z)&&!g.coins.has(i)&&distance(c.position,g.hero)<32
      c.rotation.y=t*2+i; c.position.y=ground(c.position.x,c.position.z)+.95+Math.sin(t*3.14+i)*.123
    })
  }}
}
