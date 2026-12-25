import * as T from 'three'
import {glow,group,rand,PI,TAU,basic} from './art.js'
import {arc,clamp,ground,strikes,BLAST_RADIUS} from './journey.js'

const blue=0x25ccff,gold=0xff9d16,white=0xfffdeb
const light=(color,opacity=1)=>basic(color,{transparent:true,opacity,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
const ease=x=>x*x*(3-2*x)
const down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0)
function sweep(out,combo,u) {
  if(combo===2) {
    const v=1.34-u*1.87
    return out.set(-.16,Math.sin(v),-Math.cos(v)).normalize()
  }
  const a=arc(combo,u)
  return out.set(Math.sin(a),.38*Math.sin(a)-(combo===1?.05:.12),-Math.cos(a)).normalize()
}

// Return the grip to the arm rig, and sample that very same blade path to
// build the bright leading edge and fading inner ribbon.
export function swordMotion(body,blade) {
  const tip=glow(blade,0,1.81,0,blue,1.1)
  const strips=[],dir=new T.Vector3(),grip=new T.Vector3(),rest=new T.Vector3(),count=24
  for(let i=0;i<3;i++) {
    const strip=new T.Mesh(new T.PlaneGeometry(1,1,count,1),light(white))
    strip.frustumCulled=false
    body.add(strip);strips.push(strip)
  }
  return (h,hand)=>{
    const style=h.combo,move=strikes[style]
    const time=h.swing?move.duration-h.swing:0
    const phase=h.swing?(time-move.contact)/(move.end-move.contact):0
    const k=clamp(phase,0,1)
    const weight=h.swing?Math.min(1,time/move.contact,h.swing/(move.duration-move.end)):0
    const color=style===1?gold:blue
    const lifting=h.charge?clamp(h.charge*3.9,0,1):h.slam?clamp((h.slam-.29)/.14,0,1):h.salute||0
    const slam=h.slam?Math.min(1,h.slam*5)*(1-lifting):0
    rest.set(.61,.61,-.58).normalize()
    if(h.swing) {
      sweep(dir,style,k)
      grip.set(.31,1.49,0).addScaledVector(dir,.756)
      if(style===2) grip.x=.22
      hand.lerp(grip,weight)
      rest.lerp(dir,weight).normalize()
    }
    if(lifting) {
      hand.lerp(grip.set(.72,2.18,-.19),lifting)
      rest.lerp(dir.set(.21,.978,-.04),lifting).normalize()
    }
    if(slam) {
      hand.lerp(grip.set(.33,1.07,-.61),slam)
      rest.lerp(dir.set(-.12,-.49,-.86),slam).normalize()
    }
    blade.position.copy(hand)
    blade.quaternion.setFromUnitVectors(up,rest)
    blade.visible=h.weapon==='sword'||!!lifting||!!h.slam
    tip.material.color.setHex(lifting||slam?0xffd62b:color)
    tip.material.opacity=Math.max(lifting,slam,weight)
    const active=h.swing>0&&phase>0&&phase<1.52
    for(const strip of strips) strip.visible=active
    if(!active) return
    const begin=clamp(phase-.52,0,1)
    for(let j=0;j<=count;j++) {
      const f=j/count
      sweep(dir,style,begin+(k-begin)*f)
      const fade=Math.sin(Math.PI*f*.91)*Math.min(1,phase*4)
      for(let i=0;i<3;i++) {
        const position=strips[i].geometry.attributes.position
        const r=[2.48,2.54,2.58][i]
        for(let side=0;side<2;side++) {
          const span=side?r:r-[1.24,.36,.085][i]*fade
          position.setXYZ(j+(count+1)*side,.31+dir.x*span,1.49+dir.y*span,dir.z*span)
        }
      }
    }
    strips.forEach((strip,i)=>{
      strip.geometry.attributes.position.needsUpdate=true
      strip.material.color.setHex(i===2?white:color)
      strip.material.opacity=[.33,.78,1][i]*Math.min(1,(1.52-phase)*2)
    })
  }
}

function jagged(start,end,n,scatter) {
  const pts=[]
  for(let i=0;i<=n;i++) {
    const v=start.clone().lerp(end,i/n)
    if(i&&i<n) v.add(new T.Vector3(rand(-1,1),rand(-.38,.38),rand(-.7,.7)).multiplyScalar(scatter))
    pts.push(v)
  }
  return pts
}

export function combatEffects(scene,reduced) {
  const active=[]
  // Hold on to the GPU buffers and shader programs that repeat with each combo.
  const spare={sparks:[],bolt:[]}
  function instances(kind,count,color) {
    let mesh=spare[kind].pop()
    if(!mesh) {
      const sparks=kind==='sparks'
      const shape=sparks?new T.OctahedronGeometry():new T.CylinderGeometry(1,1,1,5,1,true)
      mesh=new T.InstancedMesh(shape,light(color),sparks?40:70)
      mesh.userData.pool=kind
      mesh.frustumCulled=false
      mesh.material.forceSinglePass=true
    }
    mesh.count=count
    mesh.material.color.setHex(color)
    mesh.instanceMatrix.needsUpdate=true
    return mesh
  }
  let shake=0
  function effect(position,duration) {
    const root=group(scene,position.x,ground(position.x,position.z),position.z)
    const entry={root,duration,time:0,update:()=>{}}
    active.push(entry)
    return entry
  }
  function add(e,geo,mat) {
    const mesh=new T.Mesh(geo,mat)
    e.root.add(mesh)
    return mesh
  }
  function remove(idx) {
    const {root}=active[idx]
    root.traverse(o=>{
      if(o.isInstancedMesh) {
        const pool=spare[o.userData.pool]
        if(pool.length<18) {pool.push(o);return}
        o.dispose()
      }
      if(o.isMesh) o.geometry.dispose()
      if(o.material) o.material.dispose()
    })
    root.clear()
    root.removeFromParent()
    active.splice(idx,1)
  }
  function flare(p,color,power=1,y=1) {
    const e=effect(p,.36)
    const f=glow(e.root,0,y,0,color,3.8*power)
    const count=reduced?7:Math.floor(21*power)
    const sparks=instances('sparks',count,white)
    const rays=[],obj=new T.Object3D()
    for(let i=0;i<count;i++) {
      const a=i*2.4
      const v=new T.Vector3(Math.cos(a),rand(-.36,1.23),Math.sin(a)).normalize()
      rays.push({v,speed:rand(3.5,10)*power,rotation:new T.Quaternion().setFromUnitVectors(down,v)})
      sparks.setColorAt(i,new T.Color(i%3===0?white:color))
    }
    sparks.instanceColor.needsUpdate=true
    e.root.add(sparks)
    e.update=k=>{
      f.material.opacity=(1-k)**3*(reduced?.48:1.15)
      sparks.material.opacity=1-k*k
      rays.forEach(({v,speed,rotation},i)=>{
        obj.position.copy(v).multiplyScalar(.36+speed*(1-(1-k)**2)*.262)
        obj.position.y+=y-1.21*k*k
        obj.quaternion.copy(rotation)
        obj.scale.set(.048*(1-k),(.12+.026*speed)*(1-k),.047*(1-k))
        obj.updateMatrix()
        sparks.setMatrixAt(i,obj.matrix)
      })
      sparks.instanceMatrix.needsUpdate=true
    }
  }
  function bolt(p,solar=false) {
    const e=effect(p,solar?.55:.33)
    const color=solar?0xffd212:blue
    const segments=[]
    function strand(pts,width) {
      for(let i=1;i<pts.length;i++) {
        const v=pts[i].clone().sub(pts[i-1])
        const center=pts[i-1].clone().lerp(pts[i],.5)
        const quat=new T.Quaternion().setFromUnitVectors(down,v.clone().normalize())
        for(const [w,shade] of [[1,white],[2.5,color],[5.9,color]]) {
          segments.push({center,quat,length:v.length()+.04,radius:width*w,shade,w})
        }
      }
    }
    const main=jagged(new T.Vector3(0,.19,0),new T.Vector3(1.2,12,0),21,.52)
    strand(main,.064)
    if(!reduced) for(let i=0;i<6;i++) {
      const a=main[3+2*i]
      const end=new T.Vector3((i%2?-1:1)*rand(1.3,2.8),i<2?.16:a.y-2.5,rand(-.9,.94))
      strand(jagged(a,end,8,.275),.026)
    }
    const streams=[]
    for(const [w,opacity] of [[1,1],[2.5,.56],[5.9,.145]]) {
      const parts=segments.filter(s=>s.w===w)
      const mesh=instances('bolt',parts.length,parts[0].shade)
      const matrix=new T.Matrix4()
      parts.forEach(({center,quat,radius,length},i)=>{
        mesh.setMatrixAt(i,matrix.compose(center,quat,new T.Vector3(radius,length,radius)))
      })
      e.root.add(mesh)
      streams.push({mesh,opacity})
    }
    const flash=glow(e.root,0,1,0,color,6)
    e.update=k=>{
      const strength=(1-k)**1.6
      flash.material.opacity=strength*(reduced?.28:1)
      streams.forEach(({mesh,opacity})=>mesh.material.opacity=opacity*strength)
    }
    flare(p,color,1.3,.43)
    shake=reduced?0:.119
  }
  function wheel(p,solar=false) {
    const e=effect(p,solar?.81:.51)
    const color=solar?0xffd212:blue
    const outer=add(e,new T.RingGeometry(.97,1,80),light(color))
    const inner=add(e,new T.RingGeometry(.972,1,80),light(white))
    outer.rotation.x=inner.rotation.x=-PI/2
    outer.position.y=inner.position.y=.17
    const rays=[]
    for(let i=0;i<16;i++) {
      const a=i*PI/8,b=a+PI/16,r=i%2?.85:1.15
      const at=(u,r)=>[Math.sin(u)*r,.18,Math.cos(u)*r]
      rays.push(...at(a-.14,.63),...at(a,r),...at(a+.14,.63),
        ...at(b-.021,.45),...at(b,1.25),...at(b+.021,.45))
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(rays,3))
    const disc=add(e,geo,light(color))
    e.update=k=>{
      const r=(solar?5.4:2.63)*(.25+.75*ease(Math.min(1,k*2.55)))
      disc.scale.set(r,1,r)
      disc.rotation.y=k*.93
      inner.scale.setScalar(r*.66);outer.scale.setScalar(r*.98)
      inner.material.opacity=outer.material.opacity=1-k
      disc.material.opacity=.55*(1-k)
    }
  }
  return {
    impact(p,style) {
      flare(p,style===0?blue:gold,p.boss?1.19:.96,p.boss?2:1.12)
      if(!reduced) shake=Math.max(shake,.051)
    },
    thunder(p) {bolt(p);wheel(p)},
    storm(hero,{power,foes}) {
      bolt(hero,true)
      wheel(hero,true)
      for(const target of foes.slice(0,4)) {
        if(power>.68) bolt(target,true)
        const e=effect(hero,.41)
        const start=new T.Vector3(.64,2.94,0)
        const end=new T.Vector3(target.x-hero.x,ground(target.x,target.z)-e.root.position.y+1,target.z-hero.z)
        const redraw=current(e.root,start,end,0xffeb15,.07,.43,18)
        redraw()
        e.update=k=>{ if(k<.65) redraw(); e.root.children[0].material.opacity=1-k }
      }
    },
    blast(p) {
      const e=effect(p,.52)
      const bubble=add(e,new T.SphereGeometry(1,30,12,0,TAU,0,PI/2),light(0x9435ff,.2))
      const ring=add(e,new T.RingGeometry(.937,1,52),light(0xba65ff))
      const rim=add(e,new T.RingGeometry(.99,1,52),light(white))
      ring.rotation.x=rim.rotation.x=-PI/2
      ring.position.y=rim.position.y=.41
      e.update=k=>{
        const r=.2+(BLAST_RADIUS-.2)*(1-(1-k)**3)
        ring.scale.setScalar(r);rim.scale.setScalar(.94*r)
        bubble.scale.set(r,r*.45,r)
        bubble.material.opacity=.38*(1-k)
        ring.material.opacity=rim.material.opacity=1-k*k
      }
      flare(p,0xea74ff,1.75)
    },
    solar(hero,targets) {
      wheel(hero,true)
      for(const p of targets) bolt(p,true)
      flare(hero,gold,1.75)
    },
    dash(p) {
      const e=effect(p,.25)
      e.root.rotation.y=p.angle
      for(let i=0;i<9;i++) {
        const a=i*TAU/9
        const ray=add(e,new T.OctahedronGeometry(),light(i%2?blue:white))
        ray.scale.set(.022,.029,rand(.6,1.7))
        ray.position.set(Math.cos(a)*.68,1+.68*Math.sin(a),0)
      }
      e.update=k=>e.root.children.forEach(o=>{o.position.z=-3.6*k;o.material.opacity=1-k})
    },
    animate(dt,camera) {
      for(let i=active.length-1;i>=0;i--) {
        const fx=active[i]
        fx.time+=dt
        if(fx.time>=fx.duration) remove(i)
        else fx.update(fx.time/fx.duration)
      }
      if(shake>.001) {
        camera.position.x+=rand(-shake,shake)
        camera.position.y+=rand(-shake,shake)*.57
        shake*=Math.exp(-dt*25)
      }
    },
    clear() {while(active.length) remove(active.length-1);shake=0},
  }
}

// A reusable lightning ribbon. Each segment is a pair of triangles, so the entire
// electrical arc draws in a single pass as its points move.
function current(root,from,to,color,width,bend,n=12) {
  const geo=new T.PlaneGeometry(1,1,n,1)
  const mesh=new T.Mesh(geo,light(color))
  mesh.frustumCulled=false
  root.add(mesh)
  const p=geo.attributes.position
  const angle=Math.atan2(to.y-from.y,to.x-from.x)
  const dx=-Math.sin(angle)*width,dy=Math.cos(angle)*width
  return ()=>{
    for(let i=0;i<=n;i++) {
      const f=i/n,noise=(i===0||i===n)?0:bend
      const x=from.x+(to.x-from.x)*f+rand(-noise,noise)
      const y=from.y+(to.y-from.y)*f+rand(-noise,noise)
      const z=from.z+(to.z-from.z)*f+rand(-noise,noise)*Math.min(1,Math.abs(to.z-from.z)/8)
      p.setXYZ(i,x+dx,y+dy,z)
      p.setXYZ(i+n+1,x-dx,y-dy,z)
    }
    p.needsUpdate=true
  }
}

export function weaponEffects(root) {
  const charge=group(root),beam=group(root),arcs=[],v=(...pos)=>new T.Vector3(...pos)
  const crown=glow(charge,1.09,3.97,-.26,0xffde12,2.4)
  const band=new T.Mesh(new T.RingGeometry(1,1.08,48),light(0xffd414))
  band.rotation.x=-PI/2;band.position.y=.15;charge.add(band)
  for(let i=0;i<5;i++) {
    const a=i*TAU/5
    arcs.push(current(charge,v(1.09,3.97,-.26),v(1.28*Math.sin(a),.12,1.28*Math.cos(a)),0xffdc09,.035,.21))
  }
  const tip=glow(beam,0,0,0,0x37faff,2)
  const core=new T.Mesh(new T.SphereGeometry(.2,10,8),light(white))
  beam.add(core)
  const currents=[]
  for(const [radius,color,opacity] of [[.07,white,.99],[.19,0x03dafa,.7],[.39,0x1284ff,.2]]) {
    const tube=new T.Mesh(new T.CylinderGeometry(radius*1.5,radius,1,8),light(color,opacity))
    tube.rotation.x=-PI/2;tube.position.z=-.5;beam.add(tube)
  }
  for(const s of [-1,1]) currents.push(current(beam,v(0,0,0),v(s*.25,0,-1),0x4effff,.031,.26,20))
  let flicker=-1
  return (h,t)=>{
    charge.visible=h.charge>0
    beam.visible=h.beam>0
    if(!beam.visible&&!charge.visible) return
    if(beam.visible) {
      beam.position.set(.035,1.49,-.71)
      const scale=Math.min(1,h.beam*11)
      beam.scale.set(scale,scale,17.3)
      // Sprites and the muzzle sphere retain their world-space depth.
      core.scale.z=1/17.3;tip.scale.z=1/17.3
      tip.material.opacity=scale
    }
    if(charge.visible) {
      band.scale.setScalar(.8+h.charge)
      crown.scale.setScalar(1.8+h.charge*2)
    }
    if(Math.abs(t-flicker)>.052) {
      flicker=t
      for(const redraw of (beam.visible?currents:arcs)) redraw()
    }
  }
}

export function flyingBlast(scene) {
  const root=group(scene)
  const flame=new T.Mesh(new T.IcosahedronGeometry(.39,1),light(0xb35fff,.86))
  root.add(flame)
  root.add(new T.Mesh(new T.SphereGeometry(.21,16,8),light(white)))
  glow(root,0,0,0,0x9d44ff,2.75)
  const trails=[]
  for(let i=0;i<3;i++) {
    const trail=new T.Mesh(new T.CylinderGeometry(.17-i*.04,.004,2.4,10),light(i?0xf9ceff:0xa75aff,.74))
    trail.rotation.x=-PI/2
    trail.position.set(0,0,1.24)
    root.add(trail);trails.push(trail)
  }
  return (orb,t)=>{
    root.visible=!!orb
    if(!orb) return
    root.position.set(orb.x,ground(orb.x,orb.z)+1.46,orb.z)
    root.rotation.set(0,orb.angle,t*14)
    flame.rotation.y=t*11
    trails[1].position.x=.22;trails[2].position.x=-.22
    root.scale.z=clamp((19-orb.range)/2.4,.25,1)
  }
}
