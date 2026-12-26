import {Euler,MathUtils,Quaternion,Vector3} from 'three'
import {ground} from './journey.js'

// Veer's quiet poses share the original breathing, head turns and wrist motion.
// Work in model space until we need the terrain height under each boot.
export function createStance({root,bones,index,clips}) {
  const hips=new Quaternion(),upper=new Quaternion(),lower=new Quaternion(),boot=new Quaternion()
  const turn=new Quaternion(),rotation=new Euler(),dir=new Vector3(),knee=new Vector3(),v=new Vector3()
  const legs=[-1,1].map(side=>{
    const suffix=side<0?'L':'R',thigh='thigh'+suffix,shin='shin'+suffix,foot='foot'+suffix
    const a=bones[shin].position.length(),b=bones[foot].position.length()
    return {side,thigh,shin,foot,a,b,offset:new Vector3(),ankle:new Vector3()}
  })
  function rotate(pose,name,x,y,z) {
    const i=index[name]*4,d=MathUtils.DEG2RAD
    turn.setFromEuler(rotation.set(x*d,y*d,z*d))
    upper.fromArray(pose,i).premultiply(turn).toArray(pose,i)
  }
  // Bend the knee towards the toes, keeping both bone lengths and the clip's foot rotation.
  function plant(pose,centre,{side,thigh,shin,foot,a,b,offset,ankle}) {
    upper.fromArray(pose,index[thigh]*4).premultiply(hips)
    lower.fromArray(pose,index[shin]*4).premultiply(upper)
    boot.fromArray(pose,index[foot]*4).premultiply(lower)
    dir.copy(ankle).sub(centre).sub(offset)
    const length=dir.length(),along=(a*a-b*b+length*length)/(2*length)
    dir.normalize()
    knee.set(side>0?.68:-.28,0,-1).projectOnPlane(dir).setLength(Math.sqrt(Math.max(0,a*a-along*along)))
    knee.addScaledVector(dir,along)
    dir.multiplyScalar(length).sub(knee)
    upper.premultiply(turn.setFromUnitVectors(v.copy(bones[shin].position).applyQuaternion(upper).normalize(),knee.normalize()))
    lower.premultiply(turn.setFromUnitVectors(v.copy(bones[foot].position).applyQuaternion(lower).normalize(),dir.normalize()))
    turn.copy(hips).invert().multiply(upper).toArray(pose,index[thigh]*4)
    turn.copy(upper).invert().multiply(lower).toArray(pose,index[shin]*4)
    turn.copy(lower).invert().multiply(boot).toArray(pose,index[foot]*4)
  }
  const centre=new Vector3()
  return (pose,name,time)=>{
    if(name!=='idle'&&name!=='guard') return
    const guard=name==='guard',sway=Math.sin(time*2*Math.PI/clips[name].duration)
    const start=pose.length-3
    centre.fromArray(pose,start)
    centre.x+=guard?-.025+.018*sway:.023+.012*sway
    centre.y-=guard?.075:.037
    centre.z+=guard?-.045+.012*sway:.012
    hips.fromArray(pose,index.hips*4)
    const floor=ground(root.position.x,root.position.z)
    for(const leg of legs) {
      const {side,thigh,offset,ankle,a,b}=leg
      offset.copy(bones[thigh].position).applyQuaternion(hips)
      ankle.set(side*(guard?.32:.26),0,side*(guard?.29:.16)+.02)
      v.copy(ankle).applyQuaternion(root.quaternion).add(root.position)
      ankle.y=.12+ground(v.x,v.z)-floor
      // Settle lower on uneven ground before either knee locks straight.
      v.copy(ankle).sub(offset).sub(centre)
      const reach=Math.sqrt(Math.max(0,((a+b)*.99)**2-v.x*v.x-v.z*v.z))
      centre.y=Math.min(centre.y,ankle.y-offset.y+reach)
    }
    centre.toArray(pose,start)
    for(const leg of legs) plant(pose,centre,leg)
    // Local rig axes are right, forward and up. Lead with the open palm
    // and leave a clear gap between the talwar, the face and the scarf.
    if(guard) {
      rotate(pose,'armL',10,16,9)
      rotate(pose,'foreL',-5,0,27)
      rotate(pose,'handL',17,14,-33)
      rotate(pose,'armR',18,-6,2)
      rotate(pose,'handR',-6,0,9)
      rotate(pose,'head',-4,0,0)
    } else {
      rotate(pose,'armL',5,6,0)
      rotate(pose,'armR',9,-9,0)
      rotate(pose,'handR',0,0,-5)
    }
  }
}
