import * as T from 'three'
import {group,box,beam,tube,batch,fuse,glow,basic,PI} from './art.js'
import {ground} from './journey.js'

// The opening and homecoming revisit the same lane, just south of the trail.
export const amara={x:0,z:12}
// Lay coloured powder on the sloping ground. Each petal is two triangles,
// and the whole pattern shares one draw call.
function rangoli(parent) {
  const positions=[],colors=[]
  function diamond(angle,near,far,width,paint){
    const c=new T.Color(paint),middle=(near+far)*.5
    function point(r,offset){
      const x=r*Math.sin(angle)+offset*Math.cos(angle)
      const z=11.5+r*Math.cos(angle)-offset*Math.sin(angle)
      positions.push(x,ground(x,z)+.041,z)
      colors.push(c.r,c.g,c.b)
    }
    point(near,0);point(middle,width);point(far,0)
    point(near,0);point(far,0);point(middle,-width)
  }
  for(let i=0;i<16;i++){
    const a=i*PI/8
    diamond(a,.14,1.24,.127,i%2?0xf59932:0xe95b36)
    diamond(a+PI/16,.68,1.56,.088,0xffefce)
    diamond(a,1.42,1.83,.15,0xf59c2a)
    diamond(a+PI/16,1.82,1.98,.078,0xffebbc)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  parent.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
}

export function buildVillage(parent,reduced) {
  const town=group(parent),houses=group(town),lamps=[]
  const clay=0xc95530,wood=0x642939,marigold=0xe9a139,cream=0xffd591
  rangoli(town)
  const windowLight=basic(0xffc057)
  function diya(g,x,y,z) {
    tube(g,wood,x,y-.06,z,.14,.08,.10,8)
    const light=glow(g,x,y,z,0xff9b32,1.55,.68)
    lamps.push(light)
  }
  function hut(x,z,turn,scale,paint) {
    const g=group(houses,x,ground(x,z)-.24,z)
    g.rotation.y=turn;g.scale.setScalar(scale)
    box(g,0x77423a,0,.1,0,4.55,.78,3.98)
    box(g,paint,0,1.53,0,4.04,2.28,3.48)
    for(let i=0;i<3;i++)box(g,0xe4a164,0,.11+i*.145,2.55-i*.22,1.84,.14,1)
    for(let i=0;i<6;i++)box(g,paint,0,2.7+i*.19,0,3.85-i*.64,.2,3.44)
    for(const y of [.56,2.46])box(g,wood,0,y,0,4.16,.12,3.59)
    for(const side of [-1,1]){
      const roof=group(g,0,3.85,.05)
      roof.rotation.z=-side*.49
      box(roof,wood,side*1.37,-.08,0,2.94,.19,4.64)
      box(roof,clay,side*1.39,.025,0,2.9,.13,4.68)
      for(let i=0;i<17;i++)box(roof,i%3===0?0xed7b43:0x96392c,side*1.4,.105,-2.28+.285*i,2.92,.065,.052)
      box(g,wood,side*1.32,1.66,1.76,.76,.91,.08)
      box(g,windowLight,side*1.32,1.64,1.815,.56,.71,.05)
      for(const dx of [-.145,.145])box(g,wood,side*1.32+dx,1.66,1.86,.042,.79,.042)
      box(g,wood,side*1.32,1.31,1.88,.84,.07,.23)
      box(g,wood,side*.55,1.38,1.79,.12,1.95,.21)
      diya(g,side*1.04,.61,1.91)
      box(g,wood,side*1.88,1.47,1.98,.13,2.2,.13)
    }
    box(g,wood,0,1.34,1.79,1,1.86,.12)
    box(g,0x351b2d,0,1.31,1.87,.83,1.65,.03)
    for(let i=-4;i<=4;i++)box(g,i%2?clay:marigold,i*.16,2.28+.076*Math.abs(i),1.97,.13,.16,.09)
    box(g,cream,0,3.94,.02,.19,.14,4.76)
    box(g,wood,0,2.45,2.03,4.05,.14,.35)
  }
  for(let s of [-1,1]){
    hut(5.8*s,9.2,-s*1.99,.98,s>0?0xdfaf68:0xe68b53)
    hut(5.4*s,14.9,-s*2.21,1.08,s>0?0xec9958:0xe6bc80)
    hut(10.2*s,17.5,-s*2.8,1.16,0xd47742)
    hut(5.6*s,20.7,PI,.93,0xeabc83)
  }
  // Low walls and the last row of lamps frame the bell from the lane.
  for(const s of [-1,1]) {
    box(houses,0xc7834e,s*5,.22,20,10,1.86,.42)
    box(houses,wood,s*5,1.18,20,10,.08,.52)
    for(let i=0;i<4;i++){
      const x=s*(2.6-.18*i),z=8.55+1.9*i
      const y=ground(x,z)
      tube(houses,wood,x,y+.1,z,.19,.26,.24,8)
      tube(houses,marigold,x,y+.24,z,.16,.19,.08,8)
      diya(houses,x,y+.38,z)
      tube(houses,windowLight,x,y+.45,z,.006,.057,.18,7)
    }
  }
  // A bronze bell beneath a red tiled canopy at the head of the lane.
  const b=group(houses,0,ground(0,17),17)
  for(let j=0;j<3;j++)box(b,0xbc754c,0,j*.17,0,3.6-j*.3,.2,3.6-j*.3)
  for(let side of [-1,1]){
    for(let end of [-1,1]){
      box(b,wood,1.17*side,1.9,end*1.15,.23,3.12,.23)
      for(const y of [.55,2.97,3.31])box(b,marigold,1.17*side,y,end*1.15,.33,.155,.33)
    }
    diya(b,side*1.09,.75,-1.4)
  }
  box(b,wood,0,3.46,0,3.54,.28,3.54)
  for(let j=0;j<4;j++)box(b,j===3?marigold:clay,0,3.7+j*.26,0,3.84-j*.84,.29,3.84-j*.84)
  tube(b,marigold,0,4.92,0,.015,.215,.82)
  const bell=group(town,0,ground(0,17)+3.33,17)
  for(const [y,r,t,h] of [[-.15,.05,.05,.36],[-.52,.19,.42,.46],[-.98,.42,.6,.52],[-1.28,.66,.69,.12],[-1.49,.095,.135,.38]])tube(bell,marigold,0,y,0,r,t,h,16)
  for(const z of [9,13]){
    for(let i=-9;i<=9;i++) {
      const y=2.85+.009*i*i
      beam(houses,wood,[i*.45,y,z],[(i+1)*.45,2.85+.009*(i+1)**2,z],.024,.024,5)
      if(i%2)tube(houses,i%3?clay:marigold,i*.45,y-.18,z,.18,.005,.4,4)
    }
  }
  batch(houses)
  fuse(bell)
  return (hero,time,dusk,camera)=>{
    town.visible=hero.z>5||(hero.z>-16&&camera.position.z<hero.z+2)
    if(!town.visible)return
    if(!reduced)bell.rotation.z=Math.sin(time*3.1)*.21
    windowLight.color.setRGB(2*(1-dusk)+.25,.12+.87*(1-dusk),.045)
    for(let i=0;i<lamps.length;i++)lamps[i].material.opacity=(1-.9*dusk)*(.72+(reduced?0:.18*Math.sin(8*time+i)))
  }
}
