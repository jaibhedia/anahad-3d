import {combatEffects,flyingBlast} from './combat.js'
import * as T from 'three'
import {makeHero,makeDemon} from './characters.js'
import {buildWorld} from './world.js'
import {ground,sites,arena,guards,distance,activeEnemy} from './journey.js'
import {rand,PI,basic,glow,group} from './art.js'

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
  let low=Boolean(software),slowFrames=0
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.08,325)
  scene.background=new T.Color(0xffefc0)
  scene.fog=new T.FogExp2(0xffe5c4,.0138)
  const sun=new T.DirectionalLight(0xffefc8,2.14)
  const skyLight=new T.HemisphereLight(0xe0eeff,0xffd3cf,2.04)
  scene.add(sun,sun.target,skyLight)
  sun.castShadow=true
  const shadow=sun.shadow
  shadow.mapSize.set(1024,1024)
  Object.assign(shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:102})
  shadow.normalBias=.029;shadow.bias=-.00017
  const world=buildWorld(scene)
  const wheel=sunWheel(scene)
  // Cut away foreground scenery when trees or stonework pass between Veer and the camera.
  const focusDepth={value:0}
  const scenery=new T.MeshLambertMaterial()
  scenery.onBeforeCompile=shader=>{
    shader.uniforms.focusDepth=focusDepth
    shader.fragmentShader='uniform float focusDepth;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
       if (vViewPosition.z < focusDepth - 0.6) {
         vec2 offset=vViewPosition.xy - vec2(0.0,0.092)*vViewPosition.z;
         float radius=1.8 + vViewPosition.z*0.09;
         if (length(offset) < radius) discard;
       }`)
  }
  scene.traverse(m=>{ if(m.isInstancedMesh && m.castShadow && m.geometry.attributes.position.count>9) m.material=scenery })
  const combat=combatEffects(scene,matchMedia('(prefers-reduced-motion: reduce)').matches)
  const player=makeHero(scene),orb=flyingBlast(scene)
  const gates=Array.from({length:4},()=>{
    const root=group(scene)
    for(const r of [1.1,1.28]) {
      const ring=new T.Mesh(new T.RingGeometry(r-.074,r,40),basic(0xc476ff,{side:T.DoubleSide}))
      ring.rotation.x=-PI/2;root.add(ring)
    }
    glow(root,0,.62,0,0xbe4dff,3.8)
    return root
  })
  const foes=game.enemies.map((e,i)=>makeDemon(scene,e.boss,i))
  const fx=[],projected=new T.Vector3()
  let yaw=0,pitch=0,pxRatio=1
  function resize() {
    pxRatio=Math.min(window.devicePixelRatio,1.45,Math.sqrt((low?395000:1750000)/(innerWidth*innerHeight)))
    renderer.setPixelRatio(pxRatio)
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect<1?66:52
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize',resize);resize()
  function burst(pos,color,count=15,r=2.1) {
    const geo=new T.BufferGeometry(),coord=[],velocity=[]
    for(let i=0;i<count;i++){
      const a=rand(0,2*PI),s=rand(1,r*1.7)
      coord.push(0,0,0);velocity.push(Math.cos(a)*s,rand(.4,5.3),Math.sin(a)*s)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(coord,3))
    const mesh=new T.Points(geo,new T.PointsMaterial({color,size:.139,transparent:true}))
    mesh.position.set(pos.x,ground(pos.x,pos.z)+1,pos.z)
    mesh.frustumCulled=false
    scene.add(mesh)
    fx.push({mesh,velocity,time:0})
  }
  function wave(pos,color,r) {
    const mesh=new T.Mesh(new T.RingGeometry(.83,1,56),basic(color,{side:T.DoubleSide,transparent:true,depthWrite:false}))
    mesh.rotation.x=-PI/2;mesh.position.set(pos.x,ground(pos.x,pos.z)+.24,pos.z)
    scene.add(mesh);fx.push({mesh,time:0,r})
  }
  function effects(dt) {
    for(let i=fx.length-1;i>=0;i--) {
      const effect=fx[i],{mesh,velocity,r}=effect,t=effect.time+=dt
      if(t>.57) {
        scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()
        fx.splice(i,1)
        continue
      }
      mesh.material.opacity=1-t/.57
      if(velocity) {
        const pos=mesh.geometry.attributes.position
        for(let k=0;k<pos.count;k++) pos.setXYZ(k,velocity[k*3]*t,velocity[k*3+1]*t-7*t*t,velocity[k*3+2]*t)
        pos.needsUpdate=true
      } else mesh.scale.setScalar(.18+r*Math.sin(t*2.75))
    }
  }
  function render(g,t,dt,running,shot) {
    if(!low&&dt>0){
      slowFrames=dt>.049?slowFrames+1:Math.max(0,slowFrames-1)
      if(slowFrames>=8) {
        low=true
        renderer.shadowMap.enabled=false
        resize()
      }
    }
    // The director supplies stand-ins, leaving live positions and combat timers untouched.
    const h=shot?.hero||g.hero,py=ground(h.x,h.z)
    player.root.visible=!shot||!!shot.hero
    player.root.position.set(h.x,py+.014,h.z)
    player.root.rotation.y=h.angle
    if(player.root.visible) player.animate(h,t,dt,running)
    foes.forEach(({root,animate},i)=>{
      const actor=g.enemies[i]
      const e=shot&&actor.boss?shot.boss:actor
      root.visible=shot?(actor.boss?!!e:shot.guards&&activeEnemy(g,e)):activeEnemy(g,e)
      if(!root.visible) return
      if(e.boss) root.scale.setScalar(2.23*(e.scale??1))
      root.position.set(e.x,ground(e.x,e.z)+.04,e.z)
      root.rotation.y=e.angle
      animate(e,t,camera)
    })
    orb(shot?null:g.orb,t)
    const arriving=!shot&&g.waveDelay>0?guards(g):[]
    gates.forEach((ring,i)=>{
      const e=arriving[i]
      ring.visible=!!e
      if(!e) return
      ring.position.set(e.x,ground(e.x,e.z)+.13,e.z)
      ring.scale.setScalar(.84+.16*Math.sin(t*12))
    })
    camera.rotation.order='YXZ'
    const fov=shot?.fov??(camera.aspect<1?66:52)
    if(camera.fov!==fov) {
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    if(shot) {
      camera.position.set(...shot.eye)
      camera.lookAt(...shot.look)
      focusDepth.value=0
    } else {
      // Pull the view up during combat so enemies stay visible behind the hero.
      const danger=g.enemies.some(e=>activeEnemy(g,e) && distance(e,h)<6)
      const extra=g.battle?.43:danger?.243:0
      pitch+=(extra-pitch)*(1-Math.exp(-dt*4))
      const dist=camera.aspect<1?7.29:9.27
      const zOffset=dist+Math.sin(pitch)*2
      camera.position.set(h.x+Math.sin(yaw)*zOffset,py+4.05+pitch*12,h.z+Math.cos(yaw)*zOffset)
      camera.rotation.set(-.194-pitch,yaw,0)
      focusDepth.value=Math.hypot(zOffset,camera.position.y-py-1.27)
    }
    const focus=shot?.focus||h
    wheel.visible=!!shot?.radiance
    if(wheel.visible) {
      wheel.scale.setScalar(shot.radiance)
      wheel.rotation.z=t*.17
    }
    const dusk=shot?.dusk||0
    skyLight.intensity=2.04-dusk*.9
    sun.intensity=2.14-dusk*1.15
    sun.color.setHex(dusk?0xffbaa0:0xffefc8)
    scene.fog.color.setHex(dusk?0x935890:0xffe5c4)
    const target=sun.target.position
    target.set(Math.round(focus.x),0,Math.round(focus.z)-8)
    sun.position.copy(target).add(new T.Vector3(-30,48,18))
    combat.animate(dt,camera)
    camera.updateMatrixWorld()
    world.animate(shot?{...g,hero:focus}:g,t,camera,low)
    effects(dt)
    renderer.render(scene,camera)
  }
  function project(loc,height) {
    projected.set(loc.x,ground(loc.x,loc.z)+height,loc.z).project(camera)
    const behind=projected.z>1
    return {x:(1+projected.x*(behind?-3:1))*.5*innerWidth,y:(1-projected.y)*.5*innerHeight,behind}
  }
  function marker(g) {
    const {hero:h}=g
    let site=sites[g.completed]||arena,enemy=false
    const remaining=guards(g)
    if(remaining.length && !g.waveDelay && (distance(h,site)<10||h.z<site.z||remaining.every(e=>e.z>h.z+2))) {
      site=remaining.sort((a,b)=>distance(a,h)-distance(b,h))[0]
      enemy=true
    }
    const dx=site.x-h.x,dz=site.z-h.z
    const direction=Math.atan2(dz,dx)+yaw
    return {...project(site,enemy?2.6:5.7),d:Math.ceil(distance(h,site)),enemy,direction}
  }
  return {render,combat,obstacles:world.obstacles,wave,burst,project,marker,
    rotate(delta){ yaw+=delta },
    reset(){
      yaw=0
      pitch=0
      combat.clear()
      for(const effect of fx) {
        scene.remove(effect.mesh)
        effect.mesh.geometry.dispose()
        effect.mesh.material.dispose()
      }
      fx.length=0
    },
    get yaw(){return yaw},
  }
}
