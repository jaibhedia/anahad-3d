import {createEffects} from './combat.js'
import * as T from 'three'
import {makeHero,makeDemon} from './characters.js'
import {buildWorld} from './world.js'
import {ground,sites,fields,arena,realm,rift,distance,pathX,laneWidth,clamp} from './journey.js'
import {mouthAt} from './dialogue.js'
import {createGate,createRealm} from './realm.js'
import {createFinish} from './post.js'
import {settings,watch} from './settings.js'
import {living,remaining} from './battle.js'
import {PI,basic,glow,group} from './art.js'

// The temple's sun emblem unfolds behind Veer as the light returns.
function sunWheel(scene) {
  const wheel=group(scene,arena.x,2.14,arena.z-2.25)
  const gold=basic(0xffd257,{transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  glow(wheel,0,0,0,0xff9a25,11,.84)
  for(const [r,w] of [[1.33,.025],[1.48,.06],[1.62,.02],[2.09,.026]]) {
    wheel.add(new T.Mesh(new T.RingGeometry(r,r+w,96),gold))
  }
  const rays=new T.InstancedMesh(new T.OctahedronGeometry(),gold,48)
  const ray=new T.Object3D()
  for(let i=0;i<48;i++) {
    const a=i*PI/24
    const length=i%2?.22:i%4?.57:.98
    const r=1.68+length
    ray.position.set(-Math.sin(a)*r,Math.cos(a)*r,0)
    ray.rotation.z=a
    ray.scale.set(i%2?.045:.103,length,.06)
    ray.updateMatrix()
    rays.setMatrixAt(i,ray.matrix)
  }
  wheel.add(rays)
  return wheel
}

export function createScene(canvas,game) {
  const context=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
  if(!context) throw new Error('WebGL2 unavailable')
  const renderer=new T.WebGLRenderer({canvas,context})
  const debug=context.getExtension('WEBGL_debug_renderer_info')
  const software=debug&&/swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  const finish=createFinish(renderer)
  let low=Boolean(software)||settings.quality==='low',slowFrames=0
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.08,325)
  scene.background=new T.Color(0xffefc0)
  scene.fog=new T.FogExp2(0xffe5c4,.0138)
  const sun=new T.DirectionalLight(0xffefc8,2.14)
  const skyLight=new T.HemisphereLight(0xe0eeff,0xffd3cf,2.04)
  scene.add(sun,sun.target,skyLight)
  // A soft light from the camera's side keeps faces readable at dusk and in the realm.
  const fill=new T.DirectionalLight(0xfff0e0,0);scene.add(fill,fill.target)
  sun.castShadow=true
  const shadow=sun.shadow
  shadow.mapSize.set(1024,1024)
  Object.assign(shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:102})
  shadow.normalBias=.029;shadow.bias=-.00017
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const focusDepth={value:0}
  const valley=group(scene),world=buildWorld(valley,reduced,focusDepth),gate=createGate(scene),island=createRealm(scene)
  const wheel=sunWheel(scene)
  // Cut away foreground scenery when trees or stonework pass between Veer and the camera.
  const scenery=new T.MeshLambertMaterial()
  scenery.onBeforeCompile=shader=>{
    shader.uniforms.focusDepth=focusDepth
    shader.fragmentShader='uniform float focusDepth;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
       if (vViewPosition.z < focusDepth - 0.6) {
         vec2 offset=vViewPosition.xy - vec2(0.0,0.092)*vViewPosition.z;
         float radius=1.8 + vViewPosition.z*0.09;
         // Dissolve towards the rim so that the opening never reads as a cut-out circle.
         float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
         if (length(offset) < radius*mix(.62,1.12,grain)) discard;
       }`)
  }
  scene.traverse(m=>{ if(m.isInstancedMesh && m.castShadow && m.geometry.attributes.position.count>9) m.material=scenery })
  const fx=createEffects(scene,reduced),player=makeHero(scene,fx)
  // Demon bodies are recycled. The first few of each kind are built before play starts.
  const bodies=[],cast=new Map()
  function body(type) {
    let b=bodies.find(b=>b.type===type&&!b.busy)
    if(!b) bodies.push(b=makeDemon(scene,type))
    b.busy=true
    return b
  }
  for(const [type,count] of [['imp',6],['brute',3],['caster',3],['king',1],['grahan',1]]) Array.from({length:count},()=>body(type)).forEach(b=>b.release())
  const projected=new T.Vector3(),lens=new T.Vector3(),pull=new T.Vector3()
  const desired=new T.Vector3(),islandSun=new T.Vector3(-14,46,-26),valleySun=new T.Vector3(-30,40,-16)
  const touch=matchMedia('(pointer:coarse)')
  let settled=false,wide=0
  let yaw=0,pitch=0,pxRatio=1,stale=false
  function resize() {
    stale=true
    const pixels=low?395000:touch.matches?1500000:3686400
    pxRatio=Math.min(window.devicePixelRatio,1.45,Math.sqrt(pixels/(innerWidth*innerHeight)))
    renderer.setPixelRatio(pxRatio)
    renderer.setSize(innerWidth,innerHeight,false)
    if(!low) finish.size(renderer.domElement.width,renderer.domElement.height)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<1?66:52
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize',resize);resize()
  // Some phones report the old size until a turn has finished.
  window.addEventListener('orientationchange',()=>setTimeout(resize,260))
  watch((key,value)=>{
    if(key!=='quality') return
    low=software||value==='low';slowFrames=0
    renderer.shadowMap.enabled=!low;resize()
    scene.traverse(o=>{if(o.isMesh) for(const m of [o.material].flat()) m.needsUpdate=true})
  })
  // How far back the camera may sit before it would leave the clearing and bury itself in the scenery.
  let space=1,steered=-9,time=0
  function room(g,p,real) {
    const dx=Math.sin(yaw),dz=Math.cos(yaw),field=fields[g.completed]
    let clear=1
    for(let k=.3;k<=1;k+=.05) {
      const x=p.x+dx*13*k,z=p.z+dz*13*k
      const trail=Math.abs(x-pathX(z))<laneWidth(z)+4.5
      const free=g.realm?Math.hypot(x-realm.x,z-realm.z)<25:g.battle||g.portal?z>-147.2&&(Math.hypot(x-arena.x,z-arena.z)<20||z>arena.z&&trail):trail&&z<field.south+11&&z>field.north-4
      if(!free) {clear=Math.max(.38,k);break}
    }
    space+=(clear-space)*(1-Math.exp(-real*(clear<space?9:2)))
    return space
  }
  // When the fight moves behind the lens, swing round gently to find it. A hand on the camera always wins.
  function seek(g,h,near,real) {
    time+=real
    const goal=near.length?{x:h.x+near.reduce((n,e)=>n+e.x-h.x,0)/near.length,z:h.z+near.reduce((n,e)=>n+e.z-h.z,0)/near.length}:g.portal&&!g.realm?rift:null
    if(!goal||time-steered<1.6||reduced) return
    const off=Math.atan2(h.x-goal.x,h.z-goal.z)-yaw,turn=Math.atan2(Math.sin(off),Math.cos(off)),spare=near.length?.95:.25
    if(Math.abs(turn)>spare) yaw+=Math.sign(turn)*Math.min((Math.abs(turn)-spare)*1.3,1.15)*real
  }
  const tint=new T.Color()
  let rush=0
  function render(g,t,real,shot,simulated=real) {
    stale=false
    if(!low&&real>0){
      slowFrames=real>.049?slowFrames+1:Math.max(0,slowFrames-1)
      if(slowFrames>=8) {
        low=true
        renderer.shadowMap.enabled=false
        resize()
      }
    }
    // Hit stop and slow motion scale the bodies and effects, never the camera.
    const dt=shot?real:simulated
    // The director supplies stand-ins, leaving live positions and combat timers untouched.
    const h=shot?.hero||g.hero,py=ground(h.x,h.z)
    const demons=shot?shot.demons||[]:g.enemies
    player.root.visible=!shot||!!shot.hero
    player.root.position.set(h.x,py+.014,h.z)
    if(player.root.visible) {
      // A quiet moment after each duel. Any movement or action takes priority.
      const rest=!shot&&g.restoration>.16&&g.restoration<1&&!h.act&&!h.beam&&!h.charge&&h.speed<.5
      const rising=!shot&&g.portal&&!g.realm&&h.hp>0
      const pose=rest?{...h,emote:'relief',phase:(g.restoration-.16)/.84}:rising?{...h,drawn:{x:rift.x,y:3.3,z:rift.z}}:h
      player.animate(pose,t,dt,demons.filter(e=>e.hp>0))
    }
    for(const [id,b] of cast) if(!demons.some(e=>e.id===id&&e.type===b.type)) {b.release();cast.delete(id)}
    for(const e of demons) {
      if(!cast.has(e.id)) cast.set(e.id,body(e.type))
      const b=cast.get(e.id)
      b.animate(e,t,dt,camera,ground(e.x,e.z)+.03)
      if(!shot) e.mouth=g.speech&&e.warden?.name===g.speech.role?mouthAt(g.speech.id,(performance.now()-g.speech.at)/1000):0
      if(e.type==='grahan') e.eye=b.figure.point('eye',e.eye||new T.Vector3())
    }
    const away=shot?!!shot.realm:g.realm
    valley.visible=!away
    // The gate breaks the ground the moment the Senapati is beaten.
    const portal=shot?shot.gate:g.portal&&!g.realm?{rise:g.portal.open?1:Math.min(.2,g.portal.t*.2),open:g.portal.open?Math.min(1,g.portal.t):0}:null
    gate.update(portal?.rise||0,portal?.open||0,t)
    camera.rotation.order='YXZ'
    let fov=shot?.fov??(camera.aspect<1?66:52)
    if(shot) {
      camera.position.set(...shot.eye)
      camera.lookAt(...shot.look)
      focusDepth.value=0
      settled=false
    } else {
      // Follow smoothly, lean towards the fight and rise so that demons stay in view.
      const near=living(g).filter(e=>distance(e,h)<12)
      pull.set(0,0,0)
      for(const e of near) pull.x+=(e.x-h.x)/near.length,pull.z+=(e.z-h.z)/near.length
      pull.multiplyScalar(.2).clampLength(0,1.9)
      if(!settled||lens.distanceTo(desired.copy(pull).add(player.root.position))>9) {lens.copy(player.root.position).add(pull);settled=true}
      const follow=1-Math.exp(-real*9)
      lens.x+=(h.x+pull.x-lens.x)*follow;lens.y+=(py-lens.y)*follow;lens.z+=(h.z+pull.z-lens.z)*follow
      wide+=((g.battle?1.5:Math.min(1,near.length/3))-wide)*(1-Math.exp(-real*2.5))
      const extra=g.battle?.36:near.length?.225:0
      pitch+=(extra-pitch)*(1-Math.exp(-real*3.5))
      const dist=(camera.aspect<1?7.9:9.4)+wide*1.25+(g.realm?1.9:0)
      seek(g,h,near,real)
      // With less room behind, the lens widens, climbs and looks down instead.
      const zOffset=(dist+Math.sin(pitch)*2)*room(g,lens,real),climb=1-space
      camera.position.set(lens.x+Math.sin(yaw)*zOffset,lens.y+4.05+pitch*12+wide*.35-(g.realm?.5:0)+climb*(1.1-pitch*9),lens.z+Math.cos(yaw)*zOffset)
      camera.rotation.set(-.194-pitch*.93+(g.realm?.155:0)-climb*(.78-pitch*1.2),yaw,0)
      fov+=climb*18
      focusDepth.value=Math.hypot(zOffset,camera.position.y-py-1.27)
    }
    const kick=fx.animate(g,player,dt,real,t,camera,shot)
    if(!reduced) fov+=kick*(shot?3:5)*settings.shake
    if(Math.abs(camera.fov-fov)>.01) {
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    const focus=shot?.focus||h
    wheel.visible=!!shot?.radiance
    if(wheel.visible) {
      wheel.scale.setScalar(shot.radiance)
      wheel.rotation.z=t*.17
    }
    const field=fields[shot?.focus===arena||shot?.focus===rift?3:g.completed],sunrise=g.restoration*g.restoration*(3-2*g.restoration)
    const dusk=shot?(shot.dusk||0):(1-sunrise)*(g.battle?.96:.82),dawn=shot?.dawn||0
    const fury=island.update(away,t,real,(shot?shot.fury:g.boss.phase>1)&&!dawn,dawn,camera)||0
    if(away) {
      // Moonless violet from above and a hot rim from the hidden sun.
      skyLight.color.setHex(0xa48cff);skyLight.groundColor.setHex(0x6a3a7a);skyLight.intensity=1.5+dawn*.9
      sun.intensity=2+dawn*.8;sun.color.setHex(dawn>.4?0xffe0a0:fury>.5?0xff9a80:0xffc89a)
      scene.fog.color.setHex(dawn>.4?0xc07a50:0x1c0f38);scene.fog.density=.0085
    } else {
      skyLight.color.setHex(0xc2daff).lerp(tint.setHex(field.sky),dusk)
      skyLight.groundColor.setHex(0xb69ac3).lerp(tint.setHex(0x785778),dusk)
      skyLight.intensity=1.6-dusk*.41
      sun.intensity=2.63-dusk*1.53
      sun.color.setHex(0xffd9b5).lerp(tint.setHex(field.sun),dusk)
      scene.fog.color.setHex(0xf1c1b5).lerp(tint.setHex(field.haze),dusk)
      scene.fog.density=.019+dusk*.012
    }
    const target=sun.target.position
    target.set(Math.round(focus.x),0,Math.round(focus.z)-8)
    sun.position.copy(target).add(away?islandSun:valleySun)
    fill.intensity=shot?.fill??(away?shot?1.75:1.5:.59);fill.color.setHex(away?0xd8c8ff:0xffe2c4)
    fill.target.position.set(focus.x,1,focus.z);fill.position.copy(camera.position).y+=4
    camera.updateMatrixWorld()
    if(!away) world.animate(shot?{...g,hero:focus}:g,t,camera,low,dusk)
    if(low) {renderer.setRenderTarget(null);renderer.render(scene,camera);return}
    const {look,cut}=finish,h1=!shot&&g.hero.hp===1
    rush+=((shot?.rush??Math.min(1,kick*.8+(g.hero.act?.name==='dash'?.35:0)+(g.slow>0?.3:0)))-rush)*Math.min(1,real*14)
    look.rush.value=reduced?0:rush;look.time.value=t%10;look.glow.value=away?.95:.67+dusk*.17;cut.value=away?.78:.87
    look.shade.value=.30+(away?.12:0)+dusk*.1+(h1?.14+.06*Math.sin(t*6):0)+(g.slow>0&&!shot?.12:0);look.warm.value=away?.35+dawn*.6:.47-dusk*.35;look.sat.value=h1?.82:g.slow>0&&!shot?.8:away?1.07:1
    look.shock.value.forEach((slot,i)=>{
      const wave=fx.shocks[i]
      if(!wave) return slot.set(0,0,0,0)
      projected.copy(wave.at);const k=wave.t/.55,far=projected.distanceTo(camera.position);projected.project(camera)
      if(projected.z>1) return slot.set(0,0,0,0)
      slot.set(projected.x*.5+.5,projected.y*.5+.5,(1-(1-k)**2.4)*wave.size*5.2/far,wave.power*(1-k)**1.6)
    })
    look.fade.value=shot?.fade||0;look.veil.value.setHex(shot?.veil??0,T.LinearSRGBColorSpace)
    finish.render(scene,camera)
  }
  function project(loc,height) {
    projected.set(loc.x,ground(loc.x,loc.z)+height,loc.z).project(camera)
    const behind=projected.z>1
    return {x:(1+projected.x*(behind?-3:1))*.5*innerWidth,y:(1-projected.y)*.5*innerHeight,behind}
  }
  // Point at the shrine, unless the last demons of an ambush are out of sight.
  function marker(g) {
    const {hero:h}=g
    let site=g.portal?rift:sites[g.completed]||arena,enemy=false
    if(g.engaged&&remaining(g)) {
      const foe=living(g).sort((a,b)=>distance(a,h)-distance(b,h))[0]
      if(foe) {site=foe;enemy=true}
    }
    const dx=site.x-h.x,dz=site.z-h.z
    const direction=Math.atan2(dz,dx)+yaw
    return {...project(site,enemy?({imp:2.5,brute:3.3,caster:3.2}[site.type]||4.9):5.7),d:Math.ceil(distance(h,site)),enemy,direction}
  }
  // Compile every effect up front so that the first blast does not stutter.
  function warm(g) {
    const p={x:0,z:-2,angle:0,r:2},e={...g.boss,id:-1}
    fx.slam(p,[e]);fx.blast(p);fx.gate(e);fx.power(2,p,[p]);fx.power(0,p,[]);fx.hit({e,damage:40,heavy:true,angle:0,source:'sword',x:0,z:-2})
    fx.enrage(e);fx.shatter(e);fx.meteor(p);
    fx.animate(g,player,.12,.12,0,camera)
    for(const b of bodies) b.root.visible=true
    renderer.compile(scene,camera)
    render(g,0,0,{hero:g.hero,demons:[],eye:[0,3,6],look:[0,1,0]})
    render(g,0,0,{realm:true,demons:[],eye:[realm.x,3,realm.z+9],look:[realm.x,2,realm.z],gate:{rise:1,open:1},focus:realm})
    for(const b of bodies) if(!b.busy) b.root.visible=false
    fx.clear()
  }
  return {render,warm,fx,obstacles:world.obstacles,project,marker,
    rotate(delta){ if(delta) {yaw+=delta;steered=time} },
    reset(){
      yaw=pitch=wide=0;space=1;steered=-9
      settled=false
      fx.clear();player.reset()
      for(const b of cast.values()) b.release()
      cast.clear()
    },
    get yaw(){return yaw},
    get stale(){return stale},
  }
}
