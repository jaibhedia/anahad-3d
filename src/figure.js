import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import veer from './cast/veer.glb?url&inline'
import imp from './cast/imp.glb?url&inline'
import brute from './cast/brute.glb?url&inline'
import caster from './cast/caster.glb?url&inline'
import king from './cast/king.glb?url&inline'
import grahan from './cast/grahan.glb?url&inline'
import propsUrl from './cast/props.glb?url&inline'
import {figurePaint} from './paint.js'

const library={},props={}
// Scenery sculpted alongside the cast. Copies share geometry.
export function prop(name,material) {
  const o=new T.Mesh(props[name].geometry,material)
  o.castShadow=o.receiveShadow=true
  o.scale.copy(props[name].scale);o.userData.fit=props[name].scale.x
  const root=new T.Group();root.add(o);o.position.copy(props[name].offset)
  return root
}
export async function loadCast() {
  const loader=new GLTFLoader()
  const extra=loader.loadAsync(propsUrl).then(({scene})=>scene.traverse(o=>{
    if(o.isMesh) props[o.name]={geometry:o.geometry,scale:o.scale.clone(),offset:o.position.clone().setX(0)}
  }))
  await Promise.all(Object.entries({veer,imp,brute,caster,king,grahan}).map(async([name,url])=>{
    const {scene,animations}=await loader.loadAsync(url)
    const clips={}
    for(const clip of animations) {
      const tracks=[];let hips=null
      for(const track of clip.tracks) {
        const [bone,kind]=track.name.split('.')
        const curve=track.createInterpolant()
        if(kind==='quaternion') tracks.push([bone,curve])
        else if(kind==='position'&&bone==='hips') hips=curve
      }
      clips[clip.name]={duration:clip.duration,tracks,hips}
    }
    library[name]={scene,clips}
  }))
  await extra
}
const LOWER=/^(hips|thigh|shin|foot)/
const CHAIN=/^(scarf[AB]|pony|cape[ABC]|tail)(\d)$/
// How far each kind of cloth springs back to its sculpted shape, and how heavily it hangs.
const cloth={scarf:{spring:2.2,drag:2.4,weight:9,wind:7,back:.17},pony:{spring:26,drag:5,weight:3,wind:4,back:0},cape:{spring:4,drag:3,weight:15,wind:4,back:.3},tail:{spring:22,drag:4,weight:0,wind:2,back:0}}
const ease=k=>k*k*(3-2*k)
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),q=new T.Quaternion(),q2=new T.Quaternion(),turned=new T.Quaternion()

export class Figure {
  constructor(name,paint={}) {
    const {scene,clips}=library[name]
    this.clips=clips
    this.root=new T.Group()
    this.model=clone(scene)
    this.root.add(this.model)
    this.material=paint.material||figurePaint(paint)
    this.live=this.material.userData.live
    this.bones={}
    this.meshes=[]
    this.model.traverse(o=>{
      if(o.isBone) this.bones[o.name]=o
      if(!o.isMesh) return
      o.material=this.material
      o.castShadow=!paint.ghost;o.receiveShadow=!paint.ghost
      o.frustumCulled=false
      this.meshes.push(o)
    })
    this.names=Object.keys(this.bones).filter(n=>clips.idle.tracks.some(([t])=>t===n))
    this.index=Object.fromEntries(this.names.map((n,i)=>[n,i]))
    this.lower=this.names.map(n=>LOWER.test(n))
    const size=this.names.length*4+3
    this.now=new Float32Array(size);this.next=new Float32Array(size);this.from=new Float32Array(size)
    this.key='';this.fade=1;this.fadeTime=.1
    this.hip=this.bones.hips.position.clone()
    this.sample(this.now,'idle',0,true)
    this.chains=this.findChains()
  }
  sample(out,name,time,loop,only) {
    const clip=this.clips[name],n=this.names.length*4
    const t=loop?((time%clip.duration)+clip.duration)%clip.duration:Math.min(Math.max(0,time),clip.duration)
    for(const [bone,curve] of clip.tracks) {
      const i=this.index[bone]
      if(i===undefined||only!==undefined&&this.lower[i]!==only) continue
      const v=curve.evaluate(t)
      out[i*4]=v[0];out[i*4+1]=v[1];out[i*4+2]=v[2];out[i*4+3]=v[3]
    }
    if(clip.hips&&only!==false) {
      const v=clip.hips.evaluate(t)
      out[n]=v[0];out[n+1]=v[1];out[n+2]=v[2]
    }
  }
  // `base` drives the whole body. `upper`, when given, replaces everything above the hips.
  play(dt,base,upper,key,fade=.1,adjust) {
    const [name,time,loop]=base
    this.next.set(this.now)
    this.sample(this.next,name,time,loop,upper?true:undefined)
    if(upper) this.sample(this.next,...upper,false)
    // Layer pose adjustments before the crossfade so they ease out into the next clip.
    if(adjust) adjust(this.next,name,time)
    if(key!==this.key) {
      this.key=key;this.from.set(this.now);this.fade=0;this.fadeTime=fade
    }
    this.fade=Math.min(1,this.fade+dt/Math.max(.001,this.fadeTime))
    const k=ease(this.fade),n=this.names.length*4
    for(let i=0;i<n;i+=4) {
      q.fromArray(this.from,i).slerp(q2.fromArray(this.next,i),k).toArray(this.now,i)
    }
    for(let i=n;i<n+3;i++) this.now[i]=this.from[i]+(this.next[i]-this.from[i])*k
    this.apply()
  }
  apply() {
    const n=this.names.length
    for(let i=0;i<n;i++) this.bones[this.names[i]].quaternion.fromArray(this.now,i*4)
    this.bones.hips.position.fromArray(this.now,n*4)
  }
  copy(other) {
    for(const name in this.bones) this.bones[name].quaternion.copy(other.bones[name].quaternion)
    this.bones.hips.position.copy(other.bones.hips.position)
    this.root.position.copy(other.root.position)
    this.root.quaternion.copy(other.root.quaternion)
    this.root.scale.copy(other.root.scale)
  }
  point(name,out) {return this.bones[name].getWorldPosition(out)}

  findChains() {
    const groups={}
    for(const name in this.bones) {
      const m=CHAIN.exec(name)
      if(m) (groups[m[1]]??=[])[+m[2]]=this.bones[name]
    }
    return Object.entries(groups).map(([name,bones])=>{
      // Joint offsets in each parent's own frame, with one extra tip beyond the last bone.
      const offsets=bones.slice(1).map(o=>o.position.clone())
      offsets.push(offsets.at(-1).clone())
      return {style:cloth[name.replace(/[ABC]$/,'')],bones,offsets,points:offsets.map(()=>new T.Vector3()),last:offsets.map(()=>new T.Vector3()),ready:false,phase:name.charCodeAt(name.length-1)}
    })
  }
  // Verlet cloth: every joint swings from its parent and is pulled towards the sculpted shape.
  sway(dt,t,wind=.4) {
    this.root.updateMatrixWorld(true)
    const step=Math.min(dt,1/30),size=this.root.scale.x
    this.root.getWorldQuaternion(turned)
    for(const chain of this.chains) {
      const {bones,offsets,points,last,style,phase}=chain,parentQ=q2
      bones[0].parent.getWorldQuaternion(parentQ)
      let anchor=bones[0].getWorldPosition(a)
      if(chain.ready&&points[0].distanceTo(anchor)>4*size) chain.ready=false
      const blow=b.set(Math.sin(t*2.3+phase)*.35,.12+.1*Math.sin(t*3.1+phase),.8).applyQuaternion(turned).multiplyScalar(style.wind*wind)
      const held=new T.Vector3()
      for(let i=0;i<bones.length;i++) {
        const length=offsets[i].length()*size
        const rest=c.copy(offsets[i]).applyQuaternion(parentQ).multiplyScalar(size).add(anchor)
        const p=points[i],old=last[i]
        if(!chain.ready) {p.copy(rest);old.copy(rest)}
        if(step>0) {
          const drag=Math.exp(-style.drag*step)
          held.copy(p)
          p.x+=(p.x-old.x)*drag+(blow.x+(rest.x-p.x)*style.spring*9)*step*step
          p.y+=(p.y-old.y)*drag+(blow.y-style.weight+(rest.y-p.y)*style.spring*9)*step*step
          p.z+=(p.z-old.z)*drag+(blow.z+(rest.z-p.z)*style.spring*9)*step*step
          old.copy(held)
        }
        if(style.back) {
          // Keep cloth behind the body rather than letting it swing through.
          held.copy(p).sub(this.root.position).applyQuaternion(q.copy(turned).invert())
          const min=style.back*size+i*.03*size
          if(held.z<min) {held.z=min;p.copy(held.applyQuaternion(turned).add(this.root.position))}
          p.y=Math.max(p.y,this.root.position.y+.05)
        }
        p.sub(anchor).setLength(length).add(anchor)
        held.copy(p).sub(anchor).applyQuaternion(q.copy(parentQ).invert()).normalize()
        bones[i].quaternion.setFromUnitVectors(c.copy(offsets[i]).normalize(),held)
        parentQ.multiply(bones[i].quaternion)
        anchor=a.copy(p)
      }
      chain.ready=true
    }
  }
}
// Blade positions through a whole clip, in the figure's own space, for smooth sword trails.
export function traceBlade(figure,name,rate=240) {
  const {duration}=figure.clips[name],n=Math.ceil(duration*rate)+1,points=new Float32Array(n*6),v=new T.Vector3()
  const keep=figure.now.slice()
  figure.root.updateMatrixWorld(true)
  const inverse=figure.root.matrixWorld.clone().invert()
  for(let i=0;i<n;i++) {
    figure.sample(figure.now,name,i/rate,false);figure.apply()
    figure.model.updateMatrixWorld(true)
    figure.point('bladeA',v).applyMatrix4(inverse).toArray(points,i*6)
    figure.point('bladeB',v).applyMatrix4(inverse).toArray(points,i*6+3)
  }
  figure.now.set(keep);figure.apply()
  return {points,rate,count:n}
}
