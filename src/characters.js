import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import castUrl from './cast.glb?url&inline'
import {swordMotion,weaponEffects} from './combat.js'
import {clamp,strikes} from './journey.js'
import {group,glow,basic,shadow,PI,TAU} from './art.js'

let cast
export async function loadCast() {
  cast=(await new GLTFLoader().loadAsync(castUrl)).scene
  // One shared vertex-paint material keeps cloned guards inexpensive.
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  cast.traverse(part=>{
    if(!part.isMesh) return
    part.material=paint
    part.castShadow=part.receiveShadow=true
  })
}
function actor(scene,name) {
  const root=group(scene),body=cast.getObjectByName(name).clone()
  body.position.set(0,0,0)
  root.add(body)
  return {root,body,part:key=>body.getObjectByName(key)}
}
const down=new T.Vector3(0,-1,0)
function armRig(part,side) {
  const prefix=side===1?'R':'L',upper=part(prefix+'Upper'),lower=part(prefix+'Wrist')
  const start=upper.position,elbow=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3()
  return hand=>{
    axis.subVectors(hand,start)
    const length=clamp(axis.length(),.12,.78)
    axis.normalize()
    bend.set(side*.48,-.66,.7)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    const along=(length*length+.41**2-.376**2)/(length*2)
    elbow.copy(start).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(.41**2-along**2))
    upper.quaternion.setFromUnitVectors(down,axis.subVectors(elbow,start).normalize())
    lower.position.copy(elbow)
    lower.quaternion.setFromUnitVectors(down,axis.subVectors(hand,elbow).normalize())
  }
}
function legRig(part,side) {
  const prefix=side===1?'R':'L',leg=part(prefix+'Thigh'),boot=part(prefix+'Boot')
  leg.add(boot)
  boot.position.set(0,-.442,0)
  return (walk,lunge)=>{
    leg.rotation.x=side*(walk*.81+lunge*.39)
    leg.rotation.z=side*(.086+lunge*.09)
    boot.rotation.x=-Math.max(0,side*walk)*.76-.25*lunge
  }
}
function scarf(body) {
  return [0,1].map(i=>{
    const geo=new T.PlaneGeometry(1,1,14,1)
    const m=new T.Mesh(geo,new T.MeshLambertMaterial({color:i?0xc31725:0xff3826,side:T.DoubleSide}))
    m.position.set(-.185,1.61,.29)
    m.frustumCulled=false
    body.add(m)
    return (t,wind)=>{
      const p=geo.attributes.position
      for(let j=0;j<p.count;j++) {
        const f=j%15/14,side=j<15?1:-1
        p.setXYZ(j,-f*(i?.91:1.29)+side*f*.064,
          Math.sin(f*6-t*5+i*.67)*f*.139+side*(i?.079:.12)-f*(i?.55:.32)+f*wind*.35,
          .61*f+.084*Math.sin(f*7-t*4)+i*.09+f*wind*.78)
      }
      p.needsUpdate=true;geo.computeVertexNormals()
    }
  })
}
export function makeHero(scene) {
  const {root,body,part}=actor(scene,'Veer')
  const face=part('VeerFace'),blade=part('Astra'),chest=part('Tunic')
  const left=armRig(part,-1),right=armRig(part,1)
  const legs=[legRig(part,-1),legRig(part,1)]
  const tails=scarf(body),swing=swordMotion(body,blade),magic=weaponEffects(root)
  const hand=new T.Vector3(),palm=new T.Vector3(),aim=new T.Vector3()
  const castGlow=glow(body,0,0,0,0xc75bff,1.55)
  const shield=new T.Mesh(new T.IcosahedronGeometry(1.68,2),basic(0x45efff,{transparent:true,wireframe:true,opacity:.34}))
  shield.position.y=1.38;root.add(shield)
  const healing=Array.from({length:8},()=>glow(root,0,0,0,0x58ff43,.96,.94))
  shadow(root,.72)
  let stride=0
  return {root,animate(h,t,dt,running) {
    const k=h.swing?1-h.swing/strikes[h.combo].duration:0
    const wind=Math.sin(k*PI),move=running&&!h.slam&&!h.blast
    if(move) stride+=dt*(h.charge?8:14)
    const walk=move?Math.sin(stride):0
    const smash=h.slam?Math.sin(PI*h.slam/.43):0
    const lift=clamp(h.charge*4,0,1)
    const thrust=clamp(Math.min((.44-h.blast)*7,h.blast*7),0,1)
    const shoot=h.beam?clamp(h.beam*18,0,1):0
    body.position.y=.015+(move?Math.abs(Math.cos(stride))*.072:Math.sin(t*3.3)*.017)+lift*.21-smash*.1
    body.position.z=-wind*.225-.12*thrust
    body.rotation.x=h.dash?-.51:smash?-.25*smash:move&&!h.beam?-.1:0
    chest.rotation.y=walk*.093+wind*Math.sin(k*TAU)*.38*(h.combo===1?-1:1)
    face.rotation.set(.12*(h.salute||lift),h.swing?0:Math.sin(t*1.55)*.065,0)
    legs.forEach(f=>f(walk,wind+thrust))
    hand.set(.59,.82+.14*Math.abs(walk),-.19+walk*.28)
    palm.set(-.58,.82+.12*Math.abs(walk),-.19-walk*.28)
    hand.lerp(aim.set(.05,1.49,-.694),shoot)
    palm.lerp(aim.set(-.1,1.41,-.585),shoot)
    if(h.blast) palm.lerp(aim.set(-.07,1.47,-.69),thrust)
    if(lift||smash||h.salute) palm.lerp(aim.set(-1.06,1.23,-.21),lift||smash||h.salute)
    swing(h,hand)
    left(palm);right(hand)
    castGlow.visible=h.blast>.22
    castGlow.position.copy(palm)
    castGlow.scale.setScalar(.3+1.7*thrust)
    magic(h,t)
    shield.visible=h.shield>0;shield.rotation.y=t
    healing.forEach((p,i)=>{
      p.visible=h.regen>0
      if(p.visible) p.position.set(Math.sin(i*2+t*3)*.87,(t*1.57+i*.39)%3,Math.cos(i*2+t*3)*.87)
    })
    for(const tail of tails) tail(t,move?1:wind)
  }}
}

export function makeDemon(scene,boss,index) {
  const name=boss?'King':'Guard'
  const {root,body,part}=actor(scene,name)
  const head=part(name+'Mask'),left=part(name+'Left'),right=part(name+'Right')
  const size=boss?2.23:1
  root.scale.setScalar(size)
  shadow(root,.77)
  const spark=glow(head,0,-.04,-.53,0xff7711,.92,.38)
  const warning=new T.Mesh(new T.RingGeometry(.93,1,48),basic(0xff4529,{transparent:true,opacity:.91,side:T.DoubleSide}))
  warning.rotation.x=-PI/2;warning.position.y=.068;root.add(warning)
  const disc=new T.Mesh(new T.CircleGeometry(1,48),basic(0xff4329,{transparent:true,opacity:.17,side:T.DoubleSide}))
  warning.add(disc)
  warning.scale.setScalar((boss?5.4:2.6)/size)
  const bar=group(root,0,2.49,0)
  const bg=new T.Mesh(new T.PlaneGeometry(1.41,.154),basic(0x251332))
  const fill=new T.Mesh(new T.PlaneGeometry(1.31,.082),basic(0xff7355))
  bar.add(bg,fill)
  const flash=glow(body,0,1.11,-.52,0xffcf6b,2.8)
  return {root,animate(e,t,camera) {
    const hit=Math.sin(PI*e.hit/.19),attack=e.charge?1-e.charge/(boss?.95:.83):0
    body.position.y=Math.abs(Math.sin(t*3.6+index))*.125+attack*.32
    body.rotation.x=-.47*hit+.31*attack
    body.position.z=hit*.18
    head.rotation.z=Math.sin(t*2.8+index)*.074+(e.stun?.22:0)
    left.rotation.z=-.25-attack*1.88-hit
    right.rotation.z=.25+attack*1.88+hit
    right.rotation.x=left.rotation.x=.37+.23*Math.cos(t*3)
    spark.material.opacity=.35+attack*.65
    flash.visible=hit>0;flash.material.opacity=.72*hit
    warning.visible=e.charge>0
    disc.scale.setScalar(.12+.88*attack)
    disc.material.opacity=.3+.37*attack
    bar.visible=!boss&&e.hp<e.max
    if(bar.visible) {
      bar.lookAt(camera.position)
      fill.scale.x=e.hp/e.max
      fill.position.set(-.655*(1-fill.scale.x),0,.009)
    }
  }}
}
