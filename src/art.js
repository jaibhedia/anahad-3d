import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const PI=Math.PI, TAU=2*PI
let seed=2724
export function rand(a=0,b=1) {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return a+(b-a)*seed/4294967296
}
export const pick=a=>a[Math.floor(rand(0,a.length))]
export function group(parent,x=0,y=0,z=0) {
  const o=new T.Group()
  parent.add(o); o.position.set(x,y,z)
  return o
}
const mats=new Map(), geos=new Map()
export function lambert(c) {
  if(c.isMaterial) return c
  if(!mats.has(c)) mats.set(c,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
  return mats.get(c)
}
export function basic(color,extra={}) { return new T.MeshBasicMaterial({color,...extra}) }
function cached(id,fn) {
  if(!geos.has(id)) geos.set(id,fn())
  return geos.get(id)
}
export function part(g,geo,color,x=0,y=0,z=0,w=1,h=1,d=1) {
  const o=new T.Mesh(geo,lambert(color))
  o.position.set(x,y,z);o.scale.set(w,h,d)
  o.castShadow=true;o.receiveShadow=true; g.add(o)
  return o
}
export const box=(g,c,x,y,z,w,h,d)=>part(g,cached('cube',()=>new T.BoxGeometry()),c,x,y,z,w,h,d)
export const ball=(g,c,x,y,z,w,h=w,d=w)=>part(g,cached('ball',()=>new T.SphereGeometry(1,12,8)),c,x,y,z,w,h,d)
export const gem=(g,c,x,y,z,w,h=w,d=w,n=0)=>part(g,cached('gem'+n,()=>new T.DodecahedronGeometry(1,n)),c,x,y,z,w,h,d)
export function tube(g,c,x,y,z,rt,rb,h,n=12) {
  const ratio=Number((rt/rb).toFixed(3))
  return part(g,cached('cy'+n+'-'+ratio,()=>new T.CylinderGeometry(ratio,1,1,n)),c,x,y,z,rb,h,rb)
}
export function beam(g,c,a,b,ra,rb=ra,n=9) {
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),mid=new T.Vector3(...a).addScaledVector(dir,.5)
  const m=tube(g,c,...mid,rb,ra,dir.length(),n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  return m
}
export function hoop(g,c,x,y,z,r,t) {
  return part(g,cached('hoop'+r+'-'+t,()=>new T.TorusGeometry(r,t,7,32)),c,x,y,z)
}
// Collapse rigid parts of articulated figures into a single draw call.
const multiColor=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export function fuse(root) {
  const geometries=[]
  for(const m of root.children.slice()) {
    if(!m.isMesh || !m.material.isMeshLambertMaterial || m.material.vertexColors) continue
    m.updateMatrix()
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
    geo.applyMatrix4(m.matrix)
    const color=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<color.length;i+=3) m.material.color.toArray(color,i)
    geo.setAttribute('color',new T.BufferAttribute(color,3))
    geo.deleteAttribute('uv')
    geometries.push(geo)
    root.remove(m)
  }
  if(geometries.length) {
    const merged=mergeGeometries(geometries)
    part(root,merged,multiColor)
    geometries.forEach(g=>g.dispose())
  }
}
// Batch the repeated scenery by shape, keeping moving and glowing parts separate.
export function batch(root,cast=true) {
  const batches=new Map()
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  root.traverse(m=>{
    if(!m.isMesh||!m.material.isMeshLambertMaterial||m.material.map) return
    if(!batches.has(m.geometry)) batches.set(m.geometry,[])
    batches.get(m.geometry).push(m)
  })
  for(const [geo,meshes] of batches) {
    const packed=new T.InstancedMesh(geo,lambert(0xffffff),meshes.length)
    meshes.forEach((m,i)=>{
      packed.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
      packed.setColorAt(i,m.material.color)
      m.removeFromParent()
    })
    packed.castShadow=cast;packed.receiveShadow=true
    if(meshes.length>8 && root.name!=="hills") {
      // Keep one packed buffer per shape. Refill only after crossing a cell boundary.
      const matrices=packed.instanceMatrix.array.slice(),colors=packed.instanceColor.array.slice()
      const centres=new Float32Array(meshes.length*2)
      for(let i=0;i<meshes.length;i++){
        centres[2*i]=matrices[16*i+12]+root.position.x
        centres[2*i+1]=matrices[16*i+14]+root.position.z
      }
      packed.userData.trim=(h,low)=>{
        const radius=root.name==='temples'?(low?70:109):cast?(low?41:86):(low?17:35)
        let n=0
        for(let i=0;i<meshes.length;i++){
          const dx=h.x-centres[2*i],dz=h.z-centres[2*i+1]
          if(dx*dx+dz*dz>radius*radius) continue
          packed.instanceMatrix.array.set(matrices.subarray(16*i,16*i+16),16*n)
          packed.instanceColor.array.set(colors.subarray(3*i,3*i+3),3*n++)
        }
        packed.count=n
        packed.visible=n>0
        packed.instanceMatrix.needsUpdate=packed.instanceColor.needsUpdate=true
      }
      packed.computeBoundingSphere()
    }
    root.add(packed)
  }
}
let haloMap
export function glow(parent,x,y,z,color,size,opacity=.8) {
  if(!haloMap) {
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=96
    const ctx=canvas.getContext('2d'),bg=ctx.createRadialGradient(48,48,0,48,48,48)
    bg.addColorStop(0,'#fff');bg.addColorStop(.22,'#fff7');bg.addColorStop(1,'#fff0')
    ctx.fillStyle=bg;ctx.fillRect(0,0,96,96)
    haloMap=new T.CanvasTexture(canvas)
  }
  const o=new T.Sprite(new T.SpriteMaterial({map:haloMap,color,blending:T.AdditiveBlending,depthWrite:false,opacity}))
  parent.add(o); o.position.set(x,y,z); o.scale.setScalar(size)
  return o
}
export function shadow(parent,r,z=0) {
  const mesh=part(parent,new T.CircleGeometry(r,30),basic(0x421f39,{transparent:true,opacity:.27,depthWrite:false}),0,.045,z)
  mesh.rotation.x=-PI/2; mesh.scale.y=.68
  mesh.castShadow=false
  return mesh
}
