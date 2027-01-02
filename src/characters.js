import * as T from 'three'
import {Figure,loadCast,traceBlade} from './figure.js'
import {mouthAt} from './dialogue.js'
import {createStance} from './stance.js'
import {SwordTrail,ghostPaint} from './combat.js'
import {CHARGE_TIME,HERO,MOVES} from './battle.js'
import {clamp,distance} from './journey.js'
import {group,basic,shadow,PI} from './art.js'
export {loadCast}

const SWINGS=['slash1','slash2','slash3','slash4','cut','slam']
export function makeHero(scene,fx) {
  const figure=new Figure('veer',{rim:0xffe2b0,rimPower:1.05,lift:.34}),{root}=figure
  scene.add(root)
  const paths=Object.fromEntries(SWINGS.map(name=>[name,traceBlade(figure,name)]))
  const stance=createStance(figure)
  const trail=new SwordTrail(root)
  const blob=shadow(root,.62)
  const ghosts=[0,1].map(()=>{
    const ghost=new Figure('veer',{ghost:true,material:ghostPaint()})
    scene.add(ghost.root);ghost.root.visible=false
    return {ghost,life:0}
  })
  let nod=0,tilt=0,expression=0,nextGhost=0,lastGhost=0,angle=0,lift=0,lastStep=-1,gaze=0,bank=0,surge=0,pace=0
  const twist=new T.Quaternion(),held=new T.Quaternion(),vertical=new T.Vector3(0,0,1),across=new T.Vector3(1,0,0)
  // Eyes lead, shoulders follow. Joint axes are right, forward and up.
  function turnTo(pose) {
    for(const [bone,share,beat] of [['chest',.20,.25],['neck',.30,.3],['head',.42,1]]) {
      const i=figure.index[bone]*4
      held.fromArray(pose,i).premultiply(twist.setFromAxisAngle(vertical,gaze*share)).premultiply(twist.setFromAxisAngle(across,tilt*share-nod*beat)).toArray(pose,i)
    }
  }
  const boot=new T.Vector3()
  const palm=new T.Vector3(),bladeA=new T.Vector3(),bladeB=new T.Vector3()
  return {root,figure,palm,bladeA,bladeB,animate(h,t,dt,foes=[]) {
    // The body turns quickly rather than snapping, so target switches stay readable.
    const turn=Math.atan2(Math.sin(h.angle-angle),Math.cos(h.angle-angle))
    angle=dt>0&&Math.abs(turn)<3.1?angle+turn*Math.min(1,dt*(h.act?34:22)):h.angle
    root.rotation.y=angle
    const act=h.act,moving=h.speed>.7,stride=h.walk/(h.speed>4.4?3.5:1.9)
    const gait=h.speed>4.4?'run':'sneak',legs=[gait,stride*figure.clips[gait].duration,true]
    const alert=h.chain>0||foes.some(e=>distance(e,h)<11)
    let base,upper,key,fade=.09
    if(h.emote) {base=[h.emote,h.phase*figure.clips[h.emote].duration,false];key=h.emote;fade=.16}
    else if(act?.name==='blast') {
      base=moving?legs:['blast',act.t,false];upper=moving?['blast',act.t,false]:null
      key='blast'+moving+(act.id??=Math.random());fade=.05
    } else if(act) {base=[act.name,act.t,false];key=act.id??=act.name+Math.random();fade=act.name.startsWith('slash')?.045:.06}
    else if(h.beam) {const pose=h.beam.on?'beam':'gather';base=[pose,h.beam.t,true];key=pose;fade=h.beam.on?.07:.16}
    else if(h.charge) {base=moving?legs:['charge',h.charge,true];upper=moving?['charge',h.charge,true]:null;key='charge'+moving;fade=.14}
    else if(moving) {base=legs;key=gait;fade=.12}
    else {base=[alert?'guard':'idle',t,true];key=base[0];fade=.18}
    let foe=null,near=13
    if(!act&&!h.emote&&!h.beam) for(const e of foes) {const d=distance(e,h);if(d<near) {near=d;foe=e}}
    // In a scene Veer watches whoever or whatever the shot names. In play it is the nearest demon, or the gate.
    const watch=h.gaze||foe||(h.act?null:h.drawn),bearing=watch?Math.atan2(h.x-watch.x,h.z-watch.z)-angle:0
    const look=watch?clamp(Math.atan2(Math.sin(bearing),Math.cos(bearing)),-1.25,1.25):0
    const rise=watch?.y===undefined?0:clamp(Math.atan2(watch.y-2,Math.max(1,distance(watch,h))),-.5,.7)
    gaze+=(look-gaze)*(1-Math.exp(-dt*(h.gaze?6:9)));tilt+=(rise-tilt)*(1-Math.exp(-dt*5))
    const speaking=h.mouth??(h.reply?mouthAt(h.reply.id,(performance.now()-h.reply.at)/1000):0)
    // Stressed syllables carry the head and chest with them.
    nod+=(speaking*.085-nod)*(1-Math.exp(-dt*(speaking>nod*12?16:6)))
    figure.play(dt,base,upper,key,fade,(pose,name,time)=>{stance(pose,name,time);if(Math.abs(gaze)+Math.abs(tilt)+nod>.004) turnTo(pose)})
    // Lean into a turn, dig in when setting off and rock back when pulling up.
    const speed=h.act||h.emote?0:h.speed,push=dt>0?clamp((speed-pace)/Math.max(dt,.008)*.0042,-.15,.13):0
    pace=speed
    surge+=(push-surge)*(1-Math.exp(-dt*10))
    bank+=((h.act?0:clamp(turn*speed*.055,-.24,.24))-bank)*(1-Math.exp(-dt*9))
    figure.model.rotation.set(-surge,0,bank)
    // Three Blender shape keys sit over the skeletal performance. Blinks
    // follow the nod in dialogue and the first beat of a hit in combat.
    const u=h.phase||0,determined=['resolve','vow','answer','defy'].includes(h.emote)||!h.emote&&(h.charge||h.beam||alert||act)
    const target=determined?.94:h.emote==='relief'?Math.max(0,.75-u*2.6):.3
    expression+=(target-expression)*(1-Math.exp(-dt*11))
    const blink=h.emote==='relief'||h.emote==='resolve'?Math.abs(u-(h.emote==='relief'?.12:.565))*3.6:Math.abs((t+.36*Math.sin(t*1.5))%3.42-2)
    const lids=act?.name==='death'?clamp((act.t-1.1)*2.4,0,1):act?.name==='hurt'&&act.t<.16?.92:clamp((.115-blink)*14,0,1)
    for(const mesh of figure.meshes) {
      const weights=mesh.morphTargetInfluences,idx=mesh.morphTargetDictionary
      weights[idx.Blink]=lids
      weights[idx.Resolve]=expression
      weights[idx.Speak]=speaking
    }
    figure.sway(dt,t,h.act||moving?.55:.22)
    // A charge draws Veer up onto his toes and full power makes him hum.
    lift+=((h.charge>=CHARGE_TIME?.06:0)-lift)*Math.min(1,dt*8)
    figure.model.position.y=lift+(h.charge>=CHARGE_TIME?Math.sin(t*46)*.008:0)
    figure.live.heat.value=h.blaze>0?.42+.12*Math.sin(t*9):h.regen>0?.35:0
    figure.live.ember.value.setHex(h.blaze>0?0xffa42a:0x5dff6a)
    figure.live.flash.value=h.inv>.9&&act?.name==='hurt'&&act.t<.1?1:h.inv>0&&!act&&Math.sin(t*38)>.55?.05:0
    root.updateMatrixWorld(true)
    // Kick up dust from the trailing boot as its toe leaves the path.
    const step=base===legs&&gait==='run'&&!upper?Math.floor(stride*2+.08):-1
    if(step>=0&&lastStep>=0&&step!==lastStep&&dt>0) {
      figure.point(step%2?'footR':'footL',boot)
      fx.footfall(boot,h.radiant)
    }
    lastStep=step
    figure.point('palm',palm);figure.point('bladeA',bladeA);figure.point('bladeB',bladeB)
    const path=act&&paths[act.name]
    trail.update(path,act,HERO[act?.name],h.blaze>0||h.radiant,t)
    blob.visible=true
    lastGhost-=dt
    if((act?.name==='dash'||act?.name==='cut'&&act.t<.24)&&lastGhost<=0&&dt>0) {
      lastGhost=.055
      const slot=ghosts[nextGhost++%ghosts.length]
      slot.ghost.copy(figure);slot.life=1
    }
    for(const slot of ghosts) {
      slot.life-=dt*4.2
      slot.ghost.root.visible=slot.life>0
      slot.ghost.material.uniforms.strength.value=Math.max(0,slot.life)
    }
  },reset() {for(const slot of ghosts) {slot.life=0;slot.ghost.root.visible=false} trail.mesh.visible=false}}
}

const looks={
  imp:{rim:0xff9ae8,rimPower:.75,stride:2.3,bar:2.25},
  brute:{rim:0xffb080,rimPower:.6,stride:1.9,bar:3},
  caster:{rim:0xc79aff,rimPower:.9,stride:0,bar:2.95},
  king:{rim:0xff8a9a,rimPower:.7,stride:2.4,bar:5},
  grahan:{rim:0xffa040,rimPower:1.7,stride:0,bar:7},
}
// Lines spoken on the battlefield, by the warden who stands still to say them.
const nodding=new T.Quaternion(),sideways=new T.Vector3(1,0,0),resting=new T.Quaternion()
const clipFor={command:'command',roam:'idle',spawn:'spawn',hurt:'hurt',stun:'stun',dead:'death'}
// A separate silhouette for each duel. Reuse the same instanced stones when
// the character pool lends this body to a later encounter.
function regalia(root,type,color) {
  const heavy=type==='brute',high=type==='caster',count=heavy?6:high?12:9
  const crown=group(root,0,heavy?1.85:high?2:1.25,.34)
  const radius=heavy?.96:high?.88:.64
  const hoop=new T.Mesh(new T.TorusGeometry(radius,.024,5,48),basic(0xffcc79))
  const gems=new T.InstancedMesh(new T.OctahedronGeometry(1),basic(color),count)
  const stone=new T.Object3D()
  for(let i=0;i<count;i++){
    const angle=i*2*PI/count
    stone.rotation.z=angle
    stone.position.set(-Math.sin(angle)*radius,Math.cos(angle)*radius,0)
    stone.scale.set(heavy?.17:.068,high&&i%2?.1:heavy?.22:.245,.084)
    stone.updateMatrix()
    gems.setMatrixAt(i,stone.matrix)
  }
  crown.add(hoop,gems)
  crown.rotation.x=heavy?-1.1:-.18
  return crown
}
export function makeDemon(scene,type) {
  const look=looks[type],figure=new Figure(type,look),{root}=figure,m=MOVES[type]
  scene.add(root)
  const blob=shadow(root,m.radius*1.25)
  const bar=group(scene)
  bar.add(new T.Mesh(new T.PlaneGeometry(1.36,.17),basic(0x24102c)))
  const fill=new T.Mesh(new T.PlaneGeometry(1.26,.09),basic(0xff5a4a)),ghost=new T.Mesh(fill.geometry,basic(0xffe6a8))
  ghost.position.z=.006;fill.position.z=.012;bar.add(ghost,fill)
  let shown=1,crown,nod=0
  const tip=new T.Vector3()
  return {root,figure,type,tip,busy:false,
    release() {this.busy=false;root.visible=bar.visible=false;shown=1;figure.live.fade.value=0;figure.key='';for(const chain of figure.chains) chain.ready=false},
    animate(e,t,dt,camera,y) {
      root.visible=true
      const size=e.scale??1
      if(e.warden&&!crown) crown=regalia(root,type,e.warden.color)
      if(crown){
        crown.visible=!!e.warden&&e.hp>0
        crown.rotation.z=t*(type==='imp'?-1:.56)
      }
      let base,key=e.state,fade=.1,sink=0
      if(e.state==='attack') {base=[e.move,e.t,false];key=e.move}
      else if(e.pose) {base=[e.pose,e.t,false];key=e.pose;fade=.22}
      else if(e.warden&&e.speech>0&&e.state==='roam') {base=['taunt',3.6-e.speech,false];key='taunt';fade=.18}
      else if(e.state==='roam'&&e.speed>.5) {base=['walk',look.stride?e.walk/look.stride*figure.clips.walk.duration:t,true];key='walk';fade=.16}
      else {base=[clipFor[e.state],e.state==='roam'?t+e.id*.37:e.t,e.state==='roam'||e.state==='stun'];fade=e.state==='hurt'||e.state==='dead'?.04:.16}
      if(e.state==='hurt'&&e.t<dt*1.5) key='hurt'+t
      if(e.state==='spawn') {
        const k=clamp(e.t/(m.spawn*.55),0,1)
        sink=(1-k)*(1-k)*({king:5,brute:3,grahan:8}[type]||2.3)
      }
      const speaking=e.mouth||0
      nod+=(speaking*(e.boss?.11:.15)-nod)*(1-Math.exp(-dt*(speaking>nod*7?16:6)))
      figure.play(dt,base,null,key,fade,nod>.003?pose=>{
        for(const [bone,share] of [['head',1],['chest',.3]]) {
          const i=figure.index[bone]*4
          resting.fromArray(pose,i).premultiply(nodding.setFromAxisAngle(sideways,-nod*share)).toArray(pose,i)
        }
      }:undefined)
      for(const mesh of figure.meshes) if(mesh.morphTargetInfluences) mesh.morphTargetInfluences[0]=Math.min(1,speaking*1.15)
      const shake=e.flash>.35&&e.state!=='dead'?Math.sin(t*95)*e.flash*.045*size:0
      root.position.set(e.x+Math.cos(e.angle)*shake,y-sink+(e.y||0),e.z-Math.sin(e.angle)*shake)
      root.rotation.y=e.angle
      const punch=e.state==='dead'?0:e.flash*.09
      root.scale.set(size*(1+punch),size*(1-punch*.8),size*(1+punch))
      figure.sway(dt,t,e.speed>.5||e.state==='attack'?.5:.15)
      const {live}=figure
      live.flash.value=clamp(e.flash*1.5-.35,0,1)
      const winding=e.state==='attack'&&e.t<(e.boss?m[e.move]:m.attack).contact
      live.heat.value=e.root>0?.55:winding?.25+.75*(e.t/(e.boss?m[e.move]:m.attack).contact)**2:e.state==='spawn'?1-clamp(e.t/m.spawn,0,1):0
      live.ember.value.setHex(e.root>0?0x5dff6a:e.state==='spawn'||e.state==='dead'?0xb44dff:0xff3a1e)
      const gone=e.state==='dead'?clamp((e.t-m.death*.84)/(m.death*.16+.5),0,1):0
      live.fade.value=gone
      for(const mesh of figure.meshes) mesh.castShadow=gone<.3
      blob.visible=sink<.4&&gone<.3&&(e.y||0)<2
      figure.bones.tip.getWorldPosition(tip)
      bar.visible=!e.boss&&!e.warden&&e.hp>0&&e.hp<e.max
      shown+=(e.hp/e.max-shown)*Math.min(1,dt*5)
      if(bar.visible) {
        bar.position.set(e.x,y+look.bar*size,e.z);bar.quaternion.copy(camera.quaternion)
        bar.scale.setScalar(type==='brute'?1.35:1)
        for(const [part,k] of [[fill,e.hp/e.max],[ghost,Math.max(shown,e.hp/e.max)]]) {part.scale.x=k;part.position.x=-.63*(1-k)}
      }
    }}
}
