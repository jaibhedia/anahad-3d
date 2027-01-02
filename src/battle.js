import MOVES from './moves.json' with {type:'json'}
import {arena,clamp,confine,distance,fields,inField,pathX,realm,rift,sites,treasures,trials} from './journey.js'

export {MOVES}
export const HERO=MOVES.hero
export const CHARGE_TIME=.95
export const MAX_ENERGY=100
export const SHIELD_TIME=8,BLAZE_TIME=10
const COMBO=['slash1','slash2','slash3','slash4']
const TAU=Math.PI*2
// How many demons each stretch of trail sends, how many fight at once, and who they are.
export const encounters=[
  {count:8,approach:[],alive:3,tokens:1,must:[],mix:{imp:1}},
  {count:11,approach:[[6,17]],alive:4,tokens:2,must:['brute','brute','brute'],mix:{imp:.78,brute:.22}},
  {count:14,approach:[[9,19],[5,14]],alive:5,tokens:2,must:['brute','caster','caster','caster'],mix:{imp:.52,caster:.33,brute:.15}},
]
// How the three difficulty levels bend the numbers.
export const levels={
  story:{name:'Story',note:'Gentler demons and more time to dodge',hp:.68,inv:1.7,wait:1.4,tokens:0},
  hero:{name:'Hero',note:'Standard damage and attack speed',hp:1,inv:1.15,wait:1,tokens:0},
  legend:{name:'Legend',note:'Tougher, faster and they attack together',hp:1.35,inv:.9,wait:.7,tokens:1},
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const heading=(from,to)=>Math.atan2(from.x-to.x,from.z-to.z)
const ahead=(p,angle,d)=>({x:p.x-Math.sin(angle)*d,z:p.z-Math.cos(angle)*d})

// A small seeded generator. Every run differs, while tests can replay one exactly.
function random(g) {
  g.seed=(g.seed+0x6D2B79F5)|0
  let t=Math.imul(g.seed^g.seed>>>15,1|g.seed)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
const between=(g,a,b)=>a+(b-a)*random(g)

function rollQueue(g,stage,count) {
  const plan=encounters[stage]
  if(!plan) return []
  const list=plan.must.slice(0,Math.max(0,count-1))
  while(list.length<count-1) {
    let r=random(g)
    list.push(Object.entries(plan.mix).find(([,w])=>(r-=w)<=0)?.[0]||'imp')
  }
  for(let i=list.length-1;i>0;i--) {
    const j=Math.floor(random(g)*(i+1));[list[i],list[j]]=[list[j],list[i]]
  }
  // Open every stretch with an imp so the first clash is a readable one.
  const imp=list.indexOf('imp')
  if(imp>0) [list[0],list[imp]]=[list[imp],list[0]]
  // The last gate is a one-on-one duel. Restoring a partial wave keeps it last.
  if(count) list.push(trials[stage].type)
  return list
}
const freshHero=()=>({x:0,z:0,angle:0,hp:5,inv:0,shield:0,regen:0,blaze:0,energy:MAX_ENERGY,cooldowns:[0,0,0],
  act:null,combo:0,chain:0,focus:0,riposte:0,radiant:false,buffer:null,charge:0,chargeBlocked:false,beam:null,held:0,recover:0,lunge:null,speed:0,walk:0})
const makeBoss=(id,type,x,z,level)=>Object.assign(makeEnemy({nextId:id,level},type,x,z),{state:'roam',turn:1})
export function newGame(seed=Math.floor(Math.random()*2**31),level='hero') {
  const boss=makeBoss(0,'king',arena.x,arena.z-4,level)
  const g={hero:freshHero(),enemies:[],boss,seed,nextId:2,level,shots:[],orbs:[],drops:[],waves:[],rings:[],meteors:[],
    portal:null,realm:false,combo:0,comboTime:0,stats:{time:0,combo:0,perfect:0,hurt:0,falls:0},queue:[],gap:.5,attackGap:0,engaged:false,
    practice:null,restoration:0,mastery:[0,0,0],
    stop:0,slow:0,score:0,defeated:0,completed:0,coins:new Set(),battle:false,won:false,lesson:false,time:0,dt:0}
  g.queue=rollQueue(g,0,encounters[0].count)
  return g
}
export function practiceGame(stage,level,seed) {
  if(!Number.isInteger(stage)||!fields[stage]) throw new RangeError('Unknown trial')
  const g=newGame(seed,level)
  g.practice=g.completed=stage
  g.queue=rollQueue(g,stage,encounters[stage]?.count||0)
  Object.assign(g.hero,fields[stage].entry,{inv:1.7})
  return g
}
// Mastery records unused, practised and mastered. Only a completed cast qualifies.
export const sadhakLevel=g=>1+g.completed+g.mastery.filter(v=>v===2).length
export const cooldown=(g,i)=>sites[i].cooldown-(g.mastery[i]===2?4:0)
export function master(g,i,answerIndex) {
  if(!trials[i]||i>=g.completed||g.mastery[i]!==1||answerIndex!==trials[i].correct) return false
  g.mastery[i]=2
  g.hero.cooldowns[i]=Math.max(0,g.hero.cooldowns[i]-4)
  g.score+=50
  return true
}
// The circle the current boss fight is held in.
const ring=g=>g.realm?realm:arena
export const totalDemons=encounters.reduce((n,e)=>n+e.count,0)
function makeEnemy(g,type,x,z) {
  const m=MOVES[type],hp=Math.round(m.hp*levels[g.level||'hero'].hp)
  return {id:g.nextId++,type,boss:type==='king'||type==='grahan',x,z,angle:Math.PI,hp,max:hp,radius:m.radius,state:'spawn',t:0,vx:0,vz:0,y:0,vy:0,speech:0,
    wait:0,slot:0,turn:0,flash:0,poise:0,root:0,shieldHit:0,speed:0,walk:0,move:null,hitHero:false,mark:null,phase:0}
}
export const living=g=>g.enemies.filter(e=>e.hp>0)
export const remaining=g=>g.queue.length+g.enemies.filter(e=>e.hp>0&&!e.boss).length
const targetable=e=>e.hp>0&&(e.state!=='spawn'||e.t>.3)
function within(g,p,r) {
  return g.enemies.filter(e=>targetable(e)&&distance(e,p)-e.radius<=r).sort((a,b)=>distance(a,p)-distance(b,p))
}

// ------------------------------------------------------------------ arrivals
function openGround(g,x,z,obstacles,room) {
  if(!inField(g.completed,z)||Math.abs(x-pathX(z))>8.5||Math.abs(x)>23) return false
  if(obstacles.some(o=>distance(o,{x,z})<o.r+room+.35)) return false
  if(sites.some(s=>distance(s,{x,z})<3.6)) return false
  return !g.enemies.some(e=>e.hp>0&&distance(e,{x,z})<e.radius+room+.8)
}
function spawn(g,type,obstacles,emit,near) {
  const h=g.hero,room=MOVES[type].radius,site=sites[g.completed]
  const goal=near||(site?heading(h,site):h.angle)
  for(let tries=0;tries<44;tries++) {
    // Most gates open ahead of Veer. The rest can open anywhere, including behind.
    const front=random(g)<.68,angle=goal+(front?between(g,-1.25,1.25):between(g,-Math.PI,Math.PI))
    const p=ahead(h,angle,(type==='caster'?between(g,7,10.5):between(g,4.8,9))*(tries>30?.7:1))
    if(g.battle?distance(p,ring(g))>12.5:!openGround(g,p.x,p.z,obstacles,room)) continue
    const e=makeEnemy(g,type,p.x,p.z)
    if(!g.battle&&g.queue.length===1) {
      const warden=trials[g.completed]
      const hp=Math.round(warden.hp*levels[g.level].hp)
      Object.assign(e,{warden,scale:1.36,hp,max:hp,radius:e.radius*1.22})
      e.speech=3.6 // stands its ground to speak, until somebody hits it
    }
    Object.assign(e,{angle:heading(p,h),slot:between(g,0,TAU),wait:between(g,.1,.9),turn:random(g)<.5?-1:1})
    g.enemies.push(e)
    emit('spawn',e)
    return e
  }
}
// Each wave seals a section of the route. A warden only materialises
// within sight of its own shrine, even if Veer kites a pack to the entrance.
export function approach(g) {
  const field=encounters[g.completed]
  if(!field||!g.queue.length||living(g).length) return false
  const next=g.queue.length===1?10:field.approach.find(([count])=>g.queue.length<=count)?.[1]
  return !!next&&distance(g.hero,sites[g.completed])>next
}
function direct(g,dt,obstacles,emit) {
  const plan=encounters[g.completed]
  if(!plan||g.battle||!g.queue.length) return
  const h=g.hero,start=fields[g.completed].entry
  if(!g.engaged) {
    if(distance(h,start)<3.4) return
    g.engaged=true;g.gap=.15
    emit('ambush',g.completed)
  }
  g.gap-=dt
  const alive=living(g).length
  if(!alive) g.gap=Math.min(g.gap,.7)
  if(g.gap>0||alive>=plan.alive) return
  if(approach(g)) return
  const threshold=plan.approach.find(([count])=>count<g.queue.length)?.[0]||1
  if(alive&&(g.queue.length===1||plan.approach.some(([count])=>count===g.queue.length))) return
  const pack=Math.min(plan.alive-alive,Math.max(1,g.queue.length-threshold),1+Math.floor(random(g)*(alive?2:3)))
  for(let i=0;i<pack;i++) if(spawn(g,g.queue[0],obstacles,emit)) g.queue.shift()
  g.gap=between(g,1.1,3.2)
}

// ------------------------------------------------------------------ harm
function knock(e,angle,power,lift=false) {
  const k=e.boss?.12:e.warden?.26:e.type==='brute'?.45:1
  e.vx=-Math.sin(angle)*power*4.6*k
  e.vz=-Math.cos(angle)*power*4.6*k
  // Heavy blows lift the lighter demons off their feet.
  if(lift&&k===1) e.vy=Math.max(e.vy,4.2+power*.45)
}
export function harm(g,e,amount,emit,{angle=0,push=0,heavy=false,source='sword',stop=0}={}) {
  if(e.hp<=0) return
  const h=g.hero
  if((source==='sword'||source==='wave')&&h.blaze>0) amount*=1.6
  if(e.state==='stun') amount*=1.25
  const damage=Math.max(1,Math.round(amount*between(g,.92,1.08)))
  e.hp=Math.max(0,e.hp-damage)
  e.flash=1
  e.speech=0
  e.poise+=damage
  g.combo++;g.comboTime=2.3
  g.stats.combo=Math.max(g.stats.combo,g.combo)
  g.stop=Math.max(g.stop,stop)
  if(source==='sword') h.energy=Math.min(MAX_ENERGY,h.energy+6)
  emit('hit',{e,damage,heavy:heavy||damage>=28,source,angle,x:e.x,z:e.z})
  if(!e.hp) return fell(g,e,angle,push,emit,heavy)
  if(e.boss) {
    if(e.poise>(e.type==='king'?210:300)&&e.state!=='stun') {
      Object.assign(e,{state:'stun',t:0,stun:2.4,poise:0,mark:null,move:null})
      emit('stagger',e)
    }
    return
  }
  if(e.warden) {
    if(!e.phase&&e.hp<=e.max/2) {e.phase=1;emit('fury',e)}
    // A single light cut cannot cancel a telegraphed strike.
    if(e.state!=='stun'&&(e.poise>=65||source==='orb'||source==='sword'&&heavy)) {
      knock(e,angle,push)
      Object.assign(e,{state:'stun',t:0,stun:.72,poise:0,mark:null,move:null})
    }
    return
  }
  knock(e,angle,push,heavy)
  // Brutes shrug off light cuts. Heavy blows, or enough cuts in a row, break their swing.
  const flinch=e.type!=='brute'||heavy||e.poise>42
  if(flinch&&e.state!=='stun') Object.assign(e,{state:'hurt',t:0,poise:0,mark:null,wait:between(g,.35,1)})
}
function fell(g,e,angle,push,emit,heavy) {
  Object.assign(e,{state:'dead',t:0,mark:null,angle:wrap(angle+Math.PI)})
  knock(e,angle,Math.max(2.4,push*1.15),heavy)
  g.score+=MOVES[e.type].score
  if(e.boss) {
    if(e.type==='grahan') g.won=true
    else {
      // The valley is free, but the stolen light lies on the far side of a gate.
      Object.assign(g,{battle:false,orbs:[],portal:{open:false,t:0}})
      g.hero.inv=3
    }
    g.slow=1.1
    Object.assign(g,{rings:[],meteors:[]})
    for(const other of g.enemies) if(other!==e&&other.hp>0) Object.assign(other,{hp:0,state:'dead',t:0})
  } else {
    if(!g.battle) g.defeated++
    const luck=random(g)
    const type=g.hero.hp<5&&luck<(g.hero.hp<3?.55:.24)?'heart':luck<.8?'energy':null
    if(type) g.drops.push({type,x:e.x,z:e.z,t:0})
  }
  emit('defeat',e)
  if(!e.boss&&!g.battle&&!remaining(g)&&g.completed<3) {
    // A slain warden cannot land a stray hit after the reveal.
    Object.assign(g,{slow:.55,orbs:[],rings:[],restoration:.001})
    emit('cleared',g.completed)
  }
}
// Slipping away in the last quarter second slows the world and refunds prana.
function perfect(g,emit) {
  const h=g.hero
  if(h.act.perfect) return
  h.act.perfect=true
  g.slow=.55
  g.stats.perfect++
  h.energy=Math.min(MAX_ENERGY,h.energy+30)
  h.riposte=1.5 // the next swing is a finisher
  emit('perfect',{x:h.x,z:h.z})
}
const threatened=g=>g.meteors.some(m=>m.time-m.t<.26&&distance(m,g.hero)<m.r+.2)||g.orbs.some(o=>!o.friendly&&distance(o,g.hero)<1.9)||g.enemies.some(e=>{
  if(e.hp<=0||e.state!=='attack'||e.type==='caster') return false
  const m=moveOf(e),left=m.contact-e.t
  if(!m.reach||left>.26||e.t>m.end) return false
  return e.mark?.shape==='circle'?distance(e.mark,g.hero)<e.mark.r+.2:distance(e,g.hero)<m.reach+Math.min(m.lunge,3)
})
function wound(g,from,emit,push=3) {
  const h=g.hero
  if(g.won||h.hp<=0) return false
  if(h.shield>0) {
    emit('block',from)
    if(from.type&&!from.boss) {
      Object.assign(from,{state:'stun',t:0,stun:1.3,mark:null})
      knock(from,heading(h,from),2)
    }
    return false
  }
  if(h.act?.name==='dash'&&h.act.t<.26) {perfect(g,emit);return false}
  if(h.inv>0) return false
  h.hp--
  h.inv=levels[g.level].inv
  g.combo=0;g.stats.hurt++
  g.stop=Math.max(g.stop,.09)
  const a=heading(from,h)
  if(h.charge) {
    Object.assign(h,{charge:0,chargeBlocked:true,buffer:null})
    emit('interrupted',from)
  }
  if(h.act?.name!=='slam') {
    h.act={name:'hurt',t:0,hit:new Set()}
    h.lunge={x:-Math.sin(a)*push*3,z:-Math.cos(a)*push*3,t:0,time:.2}
    h.beam=null;h.combo=0;h.chain=0
  }
  emit('hurt',from)
  if(h.hp<=0) {h.act={name:'death',t:0,hit:new Set()};g.stats.falls++;emit('down')}
  return true
}

// ------------------------------------------------------------------ Veer
function aim(g,input,range,cone=Math.PI) {
  const h=g.hero,want=Math.hypot(input.x,input.z)>.2?Math.atan2(-input.x,-input.z):h.angle
  let best=null,score=Infinity
  for(const e of within(g,h,range)) {
    const off=Math.abs(wrap(heading(h,e)-want))
    if(off>cone) continue
    // Stay on the demon already being fought unless the stick clearly picks another.
    const s=distance(h,e)-e.radius+off*2.1-(e.id===h.focus?1.1:0)
    if(s<score) {score=s;best=e}
  }
  if(best) h.focus=best.id
  return {target:best,want}
}
function begin(h,name,extra) {h.act={name,t:0,hit:new Set(),fired:false,...extra};h.buffer=null;return h.act}
// Close the gap to the chosen target so that a well aimed swing always connects.
function step(h,target,time,keep,most,idle) {
  const gap=target?clamp(distance(h,target)-target.radius-keep,-.2,most):idle
  h.lunge={x:-Math.sin(h.angle)*gap/time,z:-Math.cos(h.angle)*gap/time,t:0,time}
}
function slash(g,input,emit) {
  const h=g.hero,name=h.riposte>0?'slash4':COMBO[h.chain>0?h.combo:0],m=HERO[name]
  const {target,want}=aim(g,input,name==='slash4'?6.2:5.4)
  h.angle=target?heading(h,target):want
  begin(h,name,{riposte:h.riposte>0})
  h.riposte=0
  step(h,target,m.contact,name==='slash4'?1.5:1.05,name==='slash4'?5:4.2,name==='slash4'?1.6:.7)
  h.combo=(COMBO.indexOf(name)+1)%COMBO.length
  h.chain=m.time+.4
  emit('swing',COMBO.indexOf(name))
}
function release(g,input,emit) {
  const h=g.hero,power=clamp(h.charge/CHARGE_TIME,0,1)
  h.charge=0
  if(power>=1) {
    const {target,want}=aim(g,input,8.5),m=HERO.slam
    h.angle=target?heading(h,target):want
    begin(h,'slam',{power})
    step(h,target,m.contact,.9,7,2.4)
    h.inv=Math.max(h.inv,m.chain)
  } else {
    const {target,want}=aim(g,input,8.5)
    h.angle=target?heading(h,target):want
    begin(h,'cut',{power})
    h.lunge={x:-Math.sin(h.angle)*(4+3.2*power)/.22,z:-Math.cos(h.angle)*(4+3.2*power)/.22,t:-.05,time:.22}
    h.inv=Math.max(h.inv,.34)
  }
  emit('release',{power,name:h.act.name})
}
const canAct=h=>!h.act||h.act.t>=(HERO[h.act.name].chain??HERO[h.act.name].time)
function control(g,input,dt,emit) {
  const h=g.hero
  if(!input.charge) h.chargeBlocked=false
  if(input.dash) h.buffer={kind:'dash',t:.2}
  else if(input.tap) h.buffer={kind:'attack',t:.32}
  else if(input.blastTap) h.buffer={kind:'blast',t:.25}
  if(h.buffer&&(h.buffer.t-=dt)<=0) h.buffer=null
  h.held=input.blast?h.held+dt:0
  const name=h.act?.name,want=h.buffer?.kind
  if(want==='dash'&&!h.recover&&!['slam','hurt','cast'].includes(name)) {
    const still=Math.hypot(input.x,input.z)<.1
    if(!still) h.angle=Math.atan2(-input.x,-input.z)
    const close=threatened(g)
    begin(h,'dash')
    Object.assign(h,{charge:0,beam:null,recover:.55,combo:0,chain:0})
    h.lunge={x:-Math.sin(h.angle)*19,z:-Math.cos(h.angle)*19,t:0,time:.23,ease:true}
    emit('dash')
    if(close) perfect(g,emit)
    return
  }
  if(h.beam) return
  if(h.charge) {
    if(input.charge) {
      const before=h.charge
      h.charge+=dt
      if(before<CHARGE_TIME&&h.charge>=CHARGE_TIME) emit('charged')
      const {target}=aim(g,input,10)
      if(target) h.angle+=clamp(wrap(heading(h,target)-h.angle),-dt*7,dt*7)
    } else release(g,input,emit)
    return
  }
  if(!canAct(h)) return
  if(input.charge&&!h.chargeBlocked) {
    h.act=null;h.buffer=null
    h.charge=dt
    emit('charging')
  } else if(want==='attack'||input.attack) slash(g,input,emit)
  else if(want==='blast') {
    if(h.energy<HERO.blast.cost) {h.buffer=null;emit('empty')}
    else {
      const {target,want:to}=aim(g,input,20)
      h.angle=target?heading(h,target):to
      begin(h,'blast',{target})
      h.energy-=HERO.blast.cost
      emit('cast')
    }
  } else if(h.held>.3&&h.energy>=HERO.beam.cost) {
    h.act=null
    h.beam={t:0,tick:0,on:false,length:HERO.beam.range}
    emit('gather')
  }
}
function perform(g,dt,emit) {
  const h=g.hero,a=h.act
  if(!a) return
  const m=HERO[a.name],before=a.t
  a.t+=dt
  if(a.name==='blast') {
    if(!a.fired&&a.t>=m.contact) {
      a.fired=true
      if(a.target?.hp>0) h.angle=heading(h,a.target)
      const p=ahead(h,h.angle,.95)
      const shot={...p,angle:h.angle,range:21,target:a.target,t:0}
      g.shots.push(shot)
      emit('launch',shot)
    }
  } else if(a.name==='cast') {
    if(!a.fired&&a.t>=m.contact) {a.fired=true;unleash(g,a.power,emit)}
  } else if(m.damage) {
    const landing=a.name==='slash4'||a.name==='slam'
    if(landing&&!a.fired&&a.t>=m.contact) {
      a.fired=true
      emit(a.name==='slam'?'slam':'crash',{...ahead(h,h.angle,a.name==='slam'?.9:1.9),angle:h.angle})
    }
    if(h.radiant&&!a.sent&&a.t>=m.contact) {
      a.sent=true
      g.waves.push({...ahead(h,h.angle,1.4),angle:h.angle,range:9.5,t:0,wide:landing||a.name==='slash3'?1.9:1.35,hit:new Set(a.hit)})
      emit('wave',h)
    }
    if(a.t>=m.contact&&before<=m.end) {
      const centre=landing&&a.name==='slash4'?ahead(h,h.angle,1.7):h
      for(const e of within(g,centre,landing&&a.name==='slash4'?2.35:m.reach)) {
        if(a.hit.has(e)) continue
        const at=heading(h,e),d=distance(h,e)-e.radius
        if(!landing&&d>.35&&Math.abs(wrap(at-h.angle))>m.arc) continue
        a.hit.add(e)
        const falloff=a.name==='slam'?(d<3.4?1:.62):a.name==='cut'?.65+.35*a.power:a.riposte?1.5:1
        harm(g,e,m.damage*falloff,emit,{angle:at,push:m.push*(a.name==='slam'?1.15-d*.07:1),heavy:m.damage>=30,stop:m.stop})
        if(a.name==='slam'&&e.hp>0&&!e.boss) Object.assign(e,{state:'stun',t:0,stun:1.3})
      }
      // A clean cut sends a shadow orb straight back to whoever threw it.
      for(const o of g.orbs) if(!o.friendly&&distance(o,h)<m.reach+.4) reflect(g,o,emit)
    }
  }
  if(a.t>=m.time&&a.name!=='death') h.act=null
}
function reflect(g,o,emit) {
  const back=g.enemies.find(e=>e.id===o.from&&e.hp>0)||within(g,o,16)[0]
  Object.assign(o,{friendly:true,target:back,speed:21,life:2,angle:back?heading(o,back):o.angle+Math.PI})
  emit('deflect',{x:o.x,z:o.z})
}
function channel(g,input,dt,emit) {
  const h=g.hero,b=h.beam,m=HERO.beam
  if(!b) return
  b.t+=dt
  const {target}=aim(g,input,m.range+2,Math.PI*.8)
  if(target) h.angle+=clamp(wrap(heading(h,target)-h.angle),-dt*(b.on?2.7:9),dt*(b.on?2.7:9))
  else if(Math.hypot(input.x,input.z)>.2) h.angle+=clamp(wrap(Math.atan2(-input.x,-input.z)-h.angle),-dt*2.7,dt*2.7)
  if(!b.on) {
    if(b.t<m.windup) {if(!input.blast&&b.t>.12) h.beam=null;return}
    b.on=true;b.t=0;b.tick=0
    emit('beam')
  }
  h.energy=Math.max(0,h.energy-m.drain*dt)
  const dx=-Math.sin(h.angle),dz=-Math.cos(h.angle),struck=[]
  for(const e of within(g,h,m.range)) {
    const x=e.x-h.x,z=e.z-h.z,along=x*dx+z*dz
    if(along>0&&Math.abs(x*dz-z*dx)<m.width*.5+e.radius) struck.push({e,along})
  }
  const wall=struck.find(s=>s.e.boss)
  b.length=wall?wall.along-.6:m.range
  b.tick-=dt
  if(b.tick<=0) {
    b.tick+=m.tick
    for(const {e} of struck) harm(g,e,m.damage,emit,{angle:h.angle,push:.45,source:'beam'})
  }
  for(const o of g.orbs) {
    const x=o.x-h.x,z=o.z-h.z
    if(!o.friendly&&x*dx+z*dz>0&&Math.abs(x*dz-z*dx)<1) {o.life=0;emit('fizzle',o)}
  }
  if(b.t>.45&&(!input.blast||h.energy<=0)||h.energy<=0) {h.beam=null;emit('beamend')}
}
export function usePower(g,i,emit) {
  const h=g.hero
  if(h.hp<=0||g.won) return
  if(i>=g.completed) return emit('message','Unlocks at the '+sites[i].name)
  if(h.cooldowns[i]>0) return emit('message',sites[i].power+' ready in '+Math.ceil(h.cooldowns[i])+'s')
  if(h.act?.name==='slam'||h.act?.name==='cast') return
  Object.assign(h,{charge:0,beam:null,lunge:null})
  h.cooldowns[i]=cooldown(g,i)
  h.inv=Math.max(h.inv,1)
  begin(h,'cast',{power:i})
  emit('invoke',i)
}
function unleash(g,i,emit) {
  const h=g.hero,struck=[]
  if(i===0) {
    Object.assign(h,{hp:5,regen:8,energy:MAX_ENERGY})
    for(const e of within(g,h,9)) {
      harm(g,e,16,emit,{angle:heading(h,e),source:'power'})
      if(e.hp>0) {e.root=e.boss?1.6:4;e.mark=null;Object.assign(e,{state:'stun',t:0,stun:e.root});struck.push(e)}
    }
  } else if(i===1) {
    h.shield=SHIELD_TIME
    g.rings=[]
    for(const e of within(g,h,5)) harm(g,e,14,emit,{angle:heading(h,e),push:3,heavy:true,source:'power'})
  } else {
    h.blaze=BLAZE_TIME
    for(const e of within(g,h,30)) {
      struck.push({x:e.x,z:e.z,boss:e.boss})
      harm(g,e,e.boss?150:130,emit,{angle:heading(h,e),push:3,heavy:true,source:'power',stop:.14})
    }
    for(const o of g.orbs) o.life=0
  }
  const first=g.mastery[i]===0
  if(first) g.mastery[i]=1
  emit('power',{i,struck,first})
}

// ------------------------------------------------------------------ demons
function strike(g,e,name) {
  const h=g.hero
  Object.assign(e,{state:'attack',move:name,t:0,hitHero:false,shots:0,speed:0})
  e.angle=heading(e,h)
}
const moveOf=e=>MOVES[e.type][e.move||'attack']
function think(g,e,dt) {
  const h=g.hero,d=distance(e,h),m=MOVES[e.type]
  const plan=g.battle?{tokens:2}:encounters[g.completed]||encounters[2],tokens=plan.tokens+levels[g.level].tokens
  const busy=g.enemies.filter(o=>o!==e&&o.hp>0&&o.state==='attack'&&o.type!=='caster').length
  if(e.speech>0) {
    e.speech-=dt;e.speed*=Math.exp(-dt*9)
    e.angle+=wrap(heading(e,h)-e.angle)*Math.min(1,dt*9)
    return
  }
  let goal=h,speed=m.speed,near=0
  if(e.warden) speed*=e.type==='imp'?(e.phase?1.72:1.38):1.12
  e.slot+=e.turn*dt*(e.type==='caster'?.32:.5)
  if(random(g)<dt*.35) e.turn*=-1
  const circle=r=>({x:h.x+Math.sin(e.slot)*r,z:h.z+Math.cos(e.slot)*r})
  const ready=e.wait<=0&&h.hp>0&&(e.type==='caster'||busy<tokens&&g.attackGap<=0)
  if(e.type==='grahan') {
    if(ready) {
      const hurt=e.hp/e.max
      if(e.phase===0&&hurt<.72||e.phase===2&&hurt<.3) {e.phase++;strike(g,e,'summon')}
      else if(e.phase===1&&hurt<.5) {e.phase=2;strike(g,e,'rain');return 'enrage'}
      else {
        // Never the same trick twice in a row.
        const close=d<m.range+.8,pool=(close?['attack','sweep','sweep','volley']:['ray','volley','rain','rain']).filter(n=>n!==e.last)
        e.last=pool[Math.floor(random(g)*pool.length)]
        strike(g,e,e.last)
      }
    }
    near=3.8
    speed*=e.phase>1?1.25:1
  } else if(e.boss) {
    if(ready&&d<17) {
      const hurt=e.hp/e.max
      if(e.phase===0&&hurt<.68||e.phase===1&&hurt<.36) {e.phase++;strike(g,e,'summon')}
      else if(d<m.range+.6) strike(g,e,random(g)<.55?'attack':'sweep')
      else if(d>5.5) strike(g,e,random(g)<.55?'rush':'volley')
    }
    near=3.2
  } else if(e.type==='caster') {
    goal=d<5.5?{x:e.x*2-h.x,z:e.z*2-h.z}:circle(8)
    if(ready&&d<13) return strike(g,e,'attack')
  } else if(ready) {
    if(d<m.range) return strike(g,e,'attack')
    speed*=e.type==='imp'?1.3:1.1
  } else {
    // Without a turn to attack, circle at arm's length and look for an opening.
    goal=circle(e.type==='brute'?3.9:3.6+(e.id%3)*.55)
    speed*=d>7?1:.62
  }
  if(e.state!=='roam') return
  const dx=goal.x-e.x,dz=goal.z-e.z,l=Math.hypot(dx,dz)
  const pace=l>near+.15?speed*Math.min(1,(l-near)*1.6):0
  e.speed+=(pace-e.speed)*Math.min(1,dt*9)
  if(l>.01) {e.x+=dx/l*e.speed*dt;e.z+=dz/l*e.speed*dt}
  const look=e.type==='imp'&&d>7?Math.atan2(-dx,-dz):heading(e,h)
  e.angle+=wrap(look-e.angle)*Math.min(1,dt*9)
}
function fight(g,e,dt,emit) {
  const h=g.hero,m=moveOf(e),before=e.t-dt,eclipse=e.type==='grahan',fury=eclipse&&e.phase>1
  const crossed=t=>before<t&&e.t>=t
  const smash=e.move==='attack'&&(e.type==='brute'||e.boss)
  const lockAt=m.contact-(e.type==='imp'?.12:.32)
  if(e.t<lockAt) {
    e.angle+=wrap(heading(e,h)-e.angle)*Math.min(1,dt*(e.boss?5:7))
    // The marker shows exactly what will be hit, so stepping out of it always works.
    if(smash) {
      const reach=clamp(distance(e,h),1.6,e.boss?4.6:2.6),p=ahead(e,e.angle,reach)
      e.mark={shape:'circle',x:p.x,z:p.z,r:eclipse?4.3:e.boss?3.9:e.warden?3.45:2.5}
    } else if(e.move==='sweep') e.mark={shape:'fan',x:e.x,z:e.z,r:m.reach+.6,angle:e.angle}
    else if(e.move==='ray') e.mark={shape:'lane',x:e.x,z:e.z,length:27,width:2.6,angle:e.angle}
    else if(e.move==='rush') e.mark={shape:'lane',x:e.x,z:e.z,length:m.lunge*(m.end-m.contact)+2.4,width:3.4,angle:e.angle}
    else if(e.type==='imp') e.mark={shape:'lane',x:e.x,z:e.z,length:3.2,width:1.1,angle:e.angle}
  }
  if(e.mark) e.mark.k=clamp(e.t/m.contact,0,1)
  const live=e.t>=m.contact&&before<=m.end
  if(m.lunge&&e.t>=m.contact-.1&&e.t<=m.end) {
    const v=e.move==='rush'?m.lunge:m.lunge/(m.end-m.contact+.1)
    if(e.move==='rush'||distance(e,h)>e.radius+.75) Object.assign(e,ahead(e,e.angle,v*dt))
  }
  if(crossed(m.contact)) {
    if(smash) {
      const ripple=eclipse||!!(e.warden&&e.phase)
      emit('smash',{x:e.mark.x,z:e.mark.z,r:e.mark.r,boss:e.boss,ripple})
      if(distance(h,e.mark)<e.mark.r+.1) wound(g,e,emit,4)
      // The Eclipse sends a ripple through the island. Dash through it.
      if(ripple) for(let i=0;i<(fury?2:1);i++) g.rings.push({x:e.mark.x,z:e.mark.z,r:1.5-i*4.4,t:0,done:false})
      e.mark=null
    } else if(e.type==='caster') {
      const p=ahead(e,e.angle,1.1)
      for(const offset of e.warden?(e.phase?[-.64,-.32,0,.32,.64]:[-.37,0,.37]):[0]) {
        g.orbs.push({...p,angle:heading(p,h)+offset,speed:7.4,turn:offset?.35:1.5,life:4.2,from:e.id,t:0})
      }
      emit('orb',p)
    } else if(e.move==='ray') emit('ray',e)
    else if(e.move==='volley') emit('volley',e)
    else if(e.move==='rain') {
      const count=fury?9:6
      for(let i=0;i<count;i++) {
        const a=between(g,0,TAU),r=i?between(g,2.4,7.5):0,p={x:h.x+Math.sin(a)*r,z:h.z+Math.cos(a)*r}
        inside(p,ring(g),13.4)
        g.meteors.push({...p,r:2.05,t:-i*.13,time:1.05})
      }
      emit('rain',e)
    } else if(eclipse&&e.move==='summon') {
      for(const type of fury?['brute','imp','imp']:['imp','imp','caster']) spawn(g,type,[],emit,random(g)*TAU)
      emit('roar',e)
    } else if(e.move==='summon') {
      for(const type of ['imp','imp',e.phase===2?'caster':'imp']) spawn(g,type,[],emit,random(g)*TAU)
      emit('roar',e)
    } else emit('lash',e)
  }
  if(eclipse&&e.move==='volley'&&live&&e.t>=m.contact+e.shots*.13) {
    // Arms of orbs unwind from the Eclipse, leaving lanes to step through.
    const arms=fury?4:3
    for(let i=0;i<arms;i++) {
      const angle=e.angle+i*TAU/arms+e.shots*.27*e.turn,p=ahead(e,angle,1.9)
      g.orbs.push({...p,angle,speed:6.6,turn:0,life:2.5,from:e.id,t:2})
    }
    e.shots++
    if(e.shots%3===1) emit('orb',ahead(e,e.angle,1.9))
  }
  if(e.move==='ray'&&live) {
    e.angle+=clamp(wrap(heading(e,h)-e.angle),-dt*(fury?.62:.44),dt*(fury?.62:.44))
    Object.assign(e.mark,{angle:e.angle,x:e.x,z:e.z,firing:true})
    const x=h.x-e.x,z=h.z-e.z,dx=-Math.sin(e.angle),dz=-Math.cos(e.angle)
    if(x*dx+z*dz>0&&Math.abs(x*dz-z*dx)<1.35) wound(g,e,emit,3)
  }
  if(!eclipse&&e.move==='volley'&&live&&e.shots<5&&e.t>=m.contact+e.shots*.085) {
    const spread=(e.shots-2)*.24,p=ahead(e,e.angle,1.9)
    g.orbs.push({...p,angle:e.angle+spread,speed:9.5,turn:.45,life:3.2,from:e.id,t:0})
    e.shots++
    emit('orb',p)
  }
  if(live&&!e.hitHero&&(e.type==='imp'||e.move==='sweep'||e.move==='rush')) {
    const d=distance(e,h),off=Math.abs(wrap(heading(e,h)-e.angle))
    const near=e.move==='rush'?d<m.reach:d<m.reach+(e.boss?.6:.35)&&off<(e.boss?1.5:.95)
    if(near) {e.hitHero=true;wound(g,e,emit,e.move==='rush'?6:3)}
  }
  if(e.t>=m.contact&&!live) e.mark=null
  if(e.t>=m.time) {
    e.state='roam';e.mark=null;e.move=null
    const angry=(e.warden?(e.phase?.43:.76):e.boss?1-.5*(1-e.hp/e.max):1)*levels[g.level].wait
    e.wait=(e.boss?between(g,.45,1.15):e.type==='caster'?between(g,1.6,3):between(g,.9,2.2))*angry
    g.attackGap=Math.max(g.attackGap,between(g,.15,.55))
  }
}
function airborne(e,dt) {
  if(!e.y&&!e.vy) return
  e.y+=e.vy*dt;e.vy-=24*dt
  if(e.y<=0) e.y=e.vy=0
}
function updateEnemy(g,e,dt,obstacles,emit) {
  const h=g.hero,m=MOVES[e.type],from={x:e.x,z:e.z}
  e.t+=dt
  e.flash=Math.max(0,e.flash-dt*7)
  e.wait=Math.max(0,e.wait-dt)
  e.poise=Math.max(0,e.poise-dt*(e.boss?9:16))
  e.shieldHit=Math.max(0,e.shieldHit-dt)
  e.root=Math.max(0,e.root-dt)
  e.x+=e.vx*dt;e.z+=e.vz*dt
  const drag=Math.exp(-dt*(e.state==='dead'?4:7.5));e.vx*=drag;e.vz*=drag
  airborne(e,dt)
  const hold=p=>g.battle?inside(p,ring(g),13.2):confine(p,g.completed)
  if(e.state==='dead') {hold(e);return}
  if(e.state==='spawn') {if(e.t>=m.spawn) {e.state='roam';if(e.warden) emit('warden',e.warden)}}
  else if(e.state==='hurt') {if(e.t>=m.hurt) e.state='roam'}
  else if(e.state==='stun') {if(e.t>=e.stun) {e.state='roam';e.wait=Math.max(e.wait,.3)}}
  else if(e.state==='attack') fight(g,e,dt,emit)
  else {
    if(think(g,e,dt)==='enrage') emit('enrage',e)
    if(e.state==='attack') emit('windup',e)
  }
  e.walk+=e.speed*dt
  if(e.state!=='roam') e.speed*=Math.exp(-dt*10)
  if(h.shield>0&&distance(e,h)-e.radius<2.75&&!e.shieldHit&&e.state!=='spawn'&&e.hp>0) {
    e.shieldHit=.38
    harm(g,e,15,emit,{angle:heading(h,e),push:2.1,source:'wheel'})
    if(e.hp<=0) return
  }
  for(const o of g.enemies) {
    if(o===e||o.hp<=0) continue
    const d=distance(e,o),gap=e.radius+o.radius+.25
    if(d>0&&d<gap) {const k=Math.min(dt*5,(gap-d)*.5)*(e.boss?.1:1)/d;e.x+=(e.x-o.x)*k;e.z+=(e.z-o.z)*k}
  }
  const d=distance(e,h),gap=e.radius+.42
  // Ease bodies apart. A demon pinned against the verge gives way instead of trembling there.
  if(d>0&&d<gap&&e.state!=='attack') {const k=(gap-d)*Math.min(1,dt*14)/d;e.x+=(e.x-h.x)*k;e.z+=(e.z-h.z)*k}
  settle(e,from,g.battle?[]:obstacles,e.radius*.8,hold)
  if(!g.battle) {
    // Demons left far behind slip through the shadows and catch up.
    if(!e.warden&&distance(e,h)>25&&e.state==='roam') {
      g.queue.unshift(e.type);g.gap=Math.min(g.gap,.8)
      Object.assign(e,{hp:0,gone:true})
    }
  }
}
function updateOrbs(g,dt,obstacles,emit) {
  const h=g.hero
  for(const o of g.orbs) {
    o.t+=dt;o.life-=dt
    const target=o.friendly?o.target?.hp>0&&o.target:o.t<1.7&&h
    if(target) o.angle+=clamp(wrap(heading(o,target)-o.angle),-dt*(o.friendly?20:o.turn),dt*(o.friendly?20:o.turn))
    Object.assign(o,ahead(o,o.angle,o.speed*dt))
    if(o.life<=0) continue
    if(o.friendly) {
      const e=g.enemies.find(e=>targetable(e)&&distance(e,o)<e.radius+.5)
      if(e) {o.life=0;emit('pop',o);harm(g,e,34,emit,{angle:o.angle,push:3,heavy:true,source:'orb',stop:.07})}
    } else if(h.shield>0&&distance(o,h)<2.2) reflect(g,o,emit)
    else if(distance(o,h)<.62) {
      if(h.inv>0&&h.act?.name!=='dash') {o.life=0;emit('pop',o);continue}
      if(wound(g,o,emit,2.4)) {o.life=0;emit('pop',o)}
    } else if(!g.battle&&obstacles.some(b=>distance(b,o)<b.r)) {o.life=0;emit('pop',o)}
  }
  g.orbs=g.orbs.filter(o=>o.life>0)
}
function updateShots(g,dt,obstacles,emit) {
  const m=HERO.blast
  for(const s of g.shots) {
    s.t+=dt
    if(s.target?.hp>0) s.angle+=clamp(wrap(heading(s,s.target)-s.angle),-dt*5,dt*5)
    const step=Math.min(s.range,dt*29)
    Object.assign(s,ahead(s,s.angle,step))
    s.range-=step
    const direct=g.enemies.find(e=>targetable(e)&&distance(e,s)<e.radius+.45)
    const wall=!g.battle&&obstacles.some(o=>distance(o,s)<o.r)
    if(!direct&&!wall&&s.range>0) continue
    s.done=true
    emit('blast',{x:s.x,z:s.z,angle:s.angle,direct:!!direct})
    for(const e of within(g,s,m.radius)) harm(g,e,m.damage*(e===direct?1.15:.7),emit,{angle:e===direct?s.angle:heading(s,e),push:m.push,heavy:e===direct,source:'blast',stop:.045})
    for(const o of g.orbs) if(!o.friendly&&distance(o,s)<m.radius) {o.life=0;emit('fizzle',o)}
  }
  g.shots=g.shots.filter(s=>!s.done)
}

// Ripples, falling stars and Veer's own waves of light.
function updateHazards(g,dt,emit) {
  const h=g.hero
  for(const r of g.rings) {
    r.t+=dt;r.r+=dt*9.2
    if(r.done||r.r<1.4||Math.abs(distance(h,r)-r.r)>.5) continue
    r.done=true
    wound(g,r,emit,2.6)
  }
  g.rings=g.rings.filter(r=>r.r<21)
  for(const m of g.meteors) {
    m.t+=dt
    if(m.t<m.time) continue
    m.done=true
    emit('meteor',m)
    if(distance(h,m)<m.r+.1) wound(g,m,emit,3)
  }
  g.meteors=g.meteors.filter(m=>!m.done)
  for(const w of g.waves) {
    const step=dt*24
    w.t+=dt;w.range-=step
    Object.assign(w,ahead(w,w.angle,step))
    for(const e of within(g,w,w.wide)) {
      if(w.hit.has(e)) continue
      w.hit.add(e)
      harm(g,e,13,emit,{angle:w.angle,push:1,source:'wave'})
    }
    for(const o of g.orbs) if(!o.friendly&&distance(o,w)<w.wide) {o.life=0;emit('fizzle',o)}
  }
  g.waves=g.waves.filter(w=>w.range>0)
}

// ------------------------------------------------------------------ the world
function blocked(p,obstacles,pad) {
  for(const o of obstacles) {
    const d=distance(o,p),gap=o.r+pad
    if(d<gap) {
      const a=d?Math.atan2(p.z-o.z,p.x-o.x):0
      p.x=o.x+gap*Math.cos(a);p.z=o.z+gap*Math.sin(a)
    }
  }
}
const overlap=(p,obstacles,pad)=>obstacles.reduce((most,o)=>Math.max(most,o.r+pad-distance(o,p)),0)
// Rocks push one way and the edge of the clearing pushes back. Let them agree over a few
// passes, and where no spot satisfies both simply stay put rather than flicker between them.
function settle(p,from,obstacles,pad,hold) {
  const near=obstacles.filter(o=>Math.abs(o.x-p.x)<o.r+2&&Math.abs(o.z-p.z)<o.r+2)
  for(let i=0;i<4;i++) {blocked(p,near,pad);hold(p)}
  const left=overlap(p,near,pad)
  if(left>.02&&overlap(from,near,pad)<=left) {p.x=from.x;p.z=from.z;hold(p)}
}
function inside(p,c,limit) {
  const d=distance(p,c)
  if(d>limit) {p.x=c.x+(p.x-c.x)*limit/d;p.z=c.z+(p.z-c.z)*limit/d}
}
function travel(g,input,dt,obstacles,emit) {
  const h=g.hero,name=h.act?.name,push=Math.hypot(input.x,input.z),from={x:h.x,z:h.z}
  const settling=h.act&&h.act.t>(HERO[name].chain??HERO[name].contact??0)
  let speed=8.2
  if(h.charge) speed=3.1
  else if(h.beam) speed=h.beam.on?1.3:2.2
  else if(name==='blast') speed=5.6
  else if(name==='hurt'||name==='cast'||name==='death'||name==='slam'||name==='dash') speed=0
  else if(name) speed=settling?4.6:1.6
  if(h.lunge) {
    const l=h.lunge
    l.t+=dt
    if(l.t>0) {
      const k=l.ease?Math.max(.25,1.45-l.t/l.time*.95):1
      h.x+=l.x*k*dt;h.z+=l.z*k*dt
    }
    if(l.t>=l.time) h.lunge=null
  }
  h.speed+=(push*speed-h.speed)*Math.min(1,dt*14)
  if(push>.01) {
    h.x+=input.x*speed*dt;h.z+=input.z*speed*dt
    // Leave a finished swing early by simply walking away from it.
    if(settling&&push>.3&&COMBO.includes(name)&&!input.attack) h.act=null
    if(!h.act&&!h.beam&&!h.charge) h.angle+=wrap(Math.atan2(-input.x,-input.z)-h.angle)*Math.min(1,dt*18)
  }
  h.walk+=h.speed*dt
  if(!['slam','cut','dash'].includes(name)) for(const e of g.enemies) {
    if(e.hp<=0||e.state==='spawn') continue
    const d=distance(h,e),gap=e.radius+.38
    if(d>0&&d<gap&&(e.boss||e.type==='brute')) {h.x+=(h.x-e.x)/d*(gap-d);h.z+=(h.z-e.z)/d*(gap-d)}
  }
  if(h.z<fields[g.completed].north&&g.completed<3) emit('locked')
  const circle=g.battle||g.portal&&h.z<-119
  settle(h,from,g.realm?[]:obstacles,.38,p=>g.realm?inside(p,realm,13.9):circle?inside(p,arena,13.6):confine(p,g.completed,.4))
}
function collect(g,dt,emit) {
  const h=g.hero
  treasures.forEach((t,i)=>{
    if(!inField(g.completed,t.z)||g.coins.has(i)||distance(h,t)>=1.5) return
    g.coins.add(i);g.score+=10;h.hp=Math.min(h.hp+1,5)
    emit('treasure',i)
  })
  for(const d of g.drops) {
    d.t+=dt
    const l=distance(d,h)
    if(d.t>.45&&l<4.2) {const v=Math.min(l,dt*(5+d.t*7));d.x+=(h.x-d.x)/l*v;d.z+=(h.z-d.z)/l*v}
    if(d.t>.4&&distance(d,h)<.7) {
      d.taken=true
      if(d.type==='heart') h.hp=Math.min(5,h.hp+1)
      else h.energy=Math.min(MAX_ENERGY,h.energy+22)
      emit('pickup',d)
    }
  }
  g.drops=g.drops.filter(d=>!d.taken&&d.t<14)
}
export function update(g,real,input,obstacles,emit) {
  g.dt=0
  if(g.lesson) return
  g.time+=real
  if(g.restoration>0) g.restoration=Math.min(1,g.restoration+real/2.45)
  if(g.hero.hp>0&&!g.won) g.stats.time+=real
  let dt=real
  if(g.stop>0) {g.stop=Math.max(0,g.stop-real);dt*=.05}
  else if(g.slow>0) {g.slow=Math.max(0,g.slow-real);dt*=.32}
  g.dt=dt
  const h=g.hero
  if(g.won||h.hp<=0) {
    if(h.act) h.act.t+=dt
    for(const e of g.enemies) {
      e.flash=Math.max(0,e.flash-dt*7)
      e.t+=dt
      if(e.state==='dead') {e.x+=e.vx*dt;e.z+=e.vz*dt;e.vx*=.93;e.vz*=.93}
      airborne(e,dt)
    }
    return
  }
  for(const k of ['inv','shield','recover','chain','blaze','riposte']) h[k]=Math.max(0,h[k]-dt)
  if(h.regen>0) {
    const left=Math.max(0,h.regen-dt)
    if(Math.ceil(left/2)<Math.ceil(h.regen/2)) h.hp=Math.min(5,h.hp+1)
    h.regen=left
  }
  if((g.comboTime-=dt)<=0) g.combo=0
  if(!h.beam) h.energy=Math.min(MAX_ENERGY,h.energy+dt*(h.regen>0?26:9))
  h.cooldowns=h.cooldowns.map(t=>Math.max(0,t-dt))
  g.attackGap=Math.max(0,g.attackGap-dt)
  control(g,input,dt,emit)
  travel(g,input,dt,obstacles,emit)
  if(g.completed===3&&!g.battle&&!g.portal&&distance(h,arena)<14) {
    Object.assign(g,{battle:true,shots:[],orbs:[],enemies:[g.boss]})
    Object.assign(h,{act:null,charge:0,beam:null,lunge:null})
    g.boss.wait=1
    emit('battle')
    return
  }
  collect(g,dt,emit)
  perform(g,dt,emit)
  channel(g,input,dt,emit)
  updateShots(g,dt,obstacles,emit)
  updateHazards(g,dt,emit)
  if(g.won||h.hp<=0) return
  direct(g,dt,obstacles,emit)
  for(const e of g.enemies) {
    updateEnemy(g,e,dt,obstacles,emit)
    if(h.hp<=0||g.won) return
  }
  updateOrbs(g,dt,obstacles,emit)
  g.enemies=g.enemies.filter(e=>!e.gone&&(e.state!=='dead'||e.boss||e.t<MOVES[e.type].death+.55))
  if(g.portal&&!g.realm) {
    g.portal.t+=dt
    if(g.portal.open&&distance(h,rift)<3.1) {
      Object.assign(h,{act:null,charge:0,beam:null,lunge:null})
      if(h.radiant) {if(!g.portal.entered) {g.portal.entered=true;emit('enter')}}
      else {g.lesson=true;emit('lesson')}
    }
    return
  }
  const site=sites[g.completed]
  if(site&&!remaining(g)&&(!g.restoration||g.restoration===1)&&!g.slow&&distance(h,site)<3.25) {
    g.lesson=true
    Object.assign(h,{act:null,charge:0,beam:null,lunge:null})
    emit('lesson')
  }
}

// ------------------------------------------------------------------ progress
export const lessonOf=g=>g.portal?rift:sites[g.completed]
export function answer(g,index) {
  const site=lessonOf(g)
  if(!g.lesson||!site||index!==site.correct) return false
  g.score+=100
  g.lesson=false
  if(site===rift) {
    Object.assign(g.hero,{hp:5,energy:MAX_ENERGY,radiant:true,z:rift.z+4.4,inv:1.7})
    g.hero.cooldowns.fill(0)
    return true
  }
  g.completed++
  startField(g,encounters[g.completed]?.count||0)
  return true
}
function startField(g,left) {
  Object.assign(g.hero,freshHero(),fields[g.completed].entry,{inv:1.7})
  Object.assign(g,{battle:false,lesson:false,restoration:left||g.completed===3?0:1,
    enemies:[],shots:[],orbs:[],drops:[],waves:[],rings:[],meteors:[],combo:0,comboTime:0,
    engaged:false,gap:.5,attackGap:0,stop:0,slow:0,queue:rollQueue(g,g.completed,left)})
}
// Progress worth keeping between visits. Fights always restart from their checkpoint.
export function snapshot(g) {
  return {v:1,level:g.level,mastery:[...g.mastery],completed:g.completed,score:g.score,coins:[...g.coins],defeated:g.defeated,stats:{...g.stats},radiant:g.hero.radiant,portal:!!g.portal,realm:g.realm,left:g.battle?0:remaining(g)}
}
export function restore(g,s) {
  if(s?.v!==1||!levels[s.level]) return false
  Object.assign(g,newGame(undefined,s.level),{completed:s.completed,score:s.score,coins:new Set(s.coins),defeated:s.defeated,stats:{...g.stats,...s.stats}})
  g.queue=rollQueue(g,g.completed,Math.min(s.left??99,encounters[g.completed]?.count||0))
  g.mastery=sites.map((_,i)=>i<s.completed&&[1,2].includes(s.mastery?.[i])?s.mastery[i]:0)
  g.hero.radiant=s.radiant
  if(s.portal) {g.portal={open:true,t:9};g.boss.hp=0}
  g.realm=s.realm
  restartAtCheckpoint(g)
  return true
}
// Step through the gate, onto the island.
export function enterRealm(g) {
  g.boss=makeBoss(1,'grahan',realm.x,realm.z-6,g.level)
  g.boss.wait=1.4
  Object.assign(g.hero,freshHero(),{x:realm.x,z:realm.z+9.5,inv:2,radiant:true})
  Object.assign(g,{realm:true,battle:true,enemies:[g.boss],shots:[],orbs:[],drops:[],waves:[],rings:[],meteors:[],stop:0,slow:0,combo:0})
}
// S needs a quick, clean run. Falls and wounds cost the most.
export function rank(g) {
  const {time,hurt,falls,perfect,combo}=g.stats
  const points=100-falls*14-hurt*1.6-Math.max(0,time-480)/18+Math.min(12,perfect*1.5)+Math.min(10,combo/6)+g.coins.size*.6
  return points>=98?'S':points>=84?'A':points>=66?'B':'C'
}
export function restartAtCheckpoint(g) {
  if(g.realm) return enterRealm(g)
  if(g.portal) {
    Object.assign(g.hero,freshHero(),{x:arena.x,z:arena.z+4,inv:2.5,radiant:g.hero.radiant})
    Object.assign(g,{enemies:[],shots:[],orbs:[],drops:[],waves:[],rings:[],meteors:[],stop:0,slow:0})
    return
  }
  startField(g,g.battle?0:remaining(g))
  g.hero.inv=2.5
  Object.assign(g.boss,{x:arena.x,z:arena.z-4,hp:g.boss.max,state:'roam',t:0,phase:0,poise:0,mark:null,move:null,wait:1,vx:0,vz:0})
}
