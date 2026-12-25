export const sites = [
  {
    x: 3, z: -24, name: 'Forest Shrine', title: 'Hanuman’s mountain',
    subject: 'Hindu epic • Ramayana', symbol: 'leaf', power: 'Healing Leaf',
    effect: 'Restore all hearts and heal for 6 seconds.', cooldown: 10,
    story: 'In the Ramayana, Hanuman flew to the Himalayas to find healing herbs for his friends. He carried back an entire mountain peak with the herbs still growing on it!',
    question: 'Why did Hanuman bring back a mountain peak?',
    answers: ['To build a palace', 'To bring healing herbs', 'To hide a treasure'], correct: 1,
    hint: 'His friends were hurt. What would help them feel better?',
    fact: 'The herbs growing on the mountain helped his friends.',
    source: 'https://www.metmuseum.org/art/collection/search/37988',
  },
  {
    x: -10, z: -58, name: 'Stone Courtyard', title: 'The chariot at Hampi',
    subject: 'Indian history • Karnataka', symbol: 'shield', power: 'Stone Shield',
    effect: 'Block all attacks for five seconds.', cooldown: 10,
    story: 'Hampi was once the capital of the Vijayanagara Empire. At its Vittala Temple, artists carved a little shrine that looks like a chariot. Even its wheels are made of stone!',
    question: 'Which city is home to this stone chariot?',
    answers: ['Hampi', 'Jaipur', 'Delhi'], correct: 0,
    hint: 'Look at the title of the story again. The name starts with H.',
    fact: 'You can still see the stone chariot in Hampi today.',
    source: 'https://whc.unesco.org/en/list/241/',
  },
  {
    x: 9, z: -94, name: 'Sun Pavilion', title: 'Surya’s stone wheels',
    subject: 'Temple history • Odisha', symbol: 'sun', power: 'Sun Burst',
    effect: 'Strike all nearby foes for 10 damage.', cooldown: 7,
    story: 'Over 700 years ago, builders in Odisha shaped the Konark Sun Temple like the chariot of Surya, the Hindu sun god. They carved 12 pairs of huge wheels. That makes 24 wheels in all!',
    question: 'How many wheels did the builders carve?',
    answers: ['7 wheels', '12 wheels', '24 wheels'], correct: 2,
    hint: 'Each pair has two wheels. Add 12 and 12 together.',
    fact: 'All 24 wheels belong to one giant stone chariot.',
    source: 'https://whc.unesco.org/en/list/246/',
  },
]
export const arena = {x:0,z:-132,name:'Sun Temple'}
export const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))
export const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)
const bends = [[0,0],[24,3],[40,-5],[58,-10],[74,0],[94,9],[110,5],[128,0]]
export function pathX(z) {
  for (let i=1;i<bends.length;i++) {
    const [start,x] = bends[i-1], [end,y] = bends[i]
    if (-z<=end) return x + (y-x)*(.5-.5*Math.cos(Math.PI*clamp((-z-start)/(end-start),0,1)))
  }
  return 0
}
export function ground(x,z) {
  const edge = clamp((Math.abs(x-pathX(z))-3)/9,0,1)
  const elevation = .46*Math.sin(-z*.12) + .55*Math.sin(-z*.044)
  const meadow = edge*edge*(1.2+.82*Math.sin(x*.37+z*.26)+.58*Math.cos(z*.38-x*.24))
  return (meadow+elevation)*clamp((z+117)/12,0,1)
}
export const stages = [
  [[-1.45,-10],[4.4,-15.5]],
  [[-1,-36],[-6,-40],[-3,-43]],
  [[-9,-68],[-5,-71],[-12,-74],[-1,-76]]
]
export const WAVE_COUNT=2
export const CHARGE_TIME=.9
export const BLAST_RADIUS=5.3
export const treasures = [
  [6.4,-7],[-8,-17],[14,-23],[-14,-33],[6,-39],[-19,-54],
  [-2,-58],[-18,-72],[12,-75],[18,-94],[0,-103],[14,-110],[-8,-114],
].map(([x,z])=>({x,z}))
// The rendered sword and its swept hit test use the same angular track.
export const strikes=[
  {duration:.31,contact:.075,end:.219,reach:3.04},
  {duration:.3,contact:.071,end:.216,reach:3.1},
  {duration:.46,contact:.172,end:.26,reach:4.35}
]
export function arc(combo,u) {
  return combo===2?0:(combo===1?-1:1)*(1.48-2.96*clamp(u,0,1))
}
const swordReady={swing:0,combo:-1,chain:0,pending:false,queued:0,hitSet:null}
const ready={...swordReady,charge:0,stormCd:0,slam:0,beam:0,blastCd:0,blast:0,cast:false,regen:0,stormPower:0}
export function newGame() {
  const hero = {weapon:"sword",x:0,z:0,angle:0,hp:5,inv:0,shield:0,cooldowns:[0,0,0],...ready,dash:0,recover:0}
  const enemies = stages.flatMap((group,stage)=>group.map(([x,z],i)=>({
    x,z,home:{x,z},stage,hp:2+stage,max:2+stage,angle:Math.PI,seed:i*3+stage,
    wait:0,hit:0,charge:0,stun:0,push:0,boss:false,
  })))
  for(const e of enemies.slice()) {
    e.wave=0
    const count=stages[e.stage].length
    const i=stages[e.stage].findIndex(([x,z])=>e.x===x&&e.z===z)
    const z=sites[e.stage].z+5+1.5*(i%2)
    const x=pathX(z)+(i-(count-1)/2)*2.32
    enemies.push({...e,x,z,wave:1,home:{x,z}})
  }
  const boss = {x:0,z:-136,home:{x:0,z:-136},hp:22,max:22,boss:true,stage:3,angle:Math.PI,
    wait:0,hit:0,charge:0,stun:0,push:0,seed:2}
  enemies.push(boss)
  return {hero,enemies,boss,orb:null,attackGap:0,wave:0,waveDelay:0,rallied:false,score:0,completed:0,coins:new Set(),battle:false,won:false,lesson:false}
}
export function guards(game) {
  return game.enemies.filter(e=>e.stage===game.completed && e.wave===game.wave && e.hp>0 && !e.boss)
}
export function activeEnemy(g,e) {
  return e.hp>0 && (e.boss ? g.battle : !g.waveDelay&&e.stage===g.completed&&e.wave===g.wave)
}
function inRange(g,r) {
  return g.enemies.filter(e=>activeEnemy(g,e)&&distance(e,g.hero)<=r)
    .sort((a,b)=>distance(a,g.hero)-distance(b,g.hero))
}
function face(hero,target) {
  if(target) hero.angle=Math.atan2(hero.x-target.x,hero.z-target.z)
}
function nextWave(g,emit) {
  g.wave++
  g.waveDelay=1.45
  g.rallied=true
  emit('incoming',g.wave+1)
}
function spawnWave(g,emit) {
  const group=guards(g)
  guards(g).forEach((e,i)=>{
    Object.assign(e,{wait:.82+.16*i,hit:0,stun:0,push:0,charge:0})
    emit('spawn',e)
  })
  emit('wave',g.wave+1)
}
export function answer(game,index) {
  if (!game.lesson || !sites[game.completed] || index!==sites[game.completed].correct) return false
  game.score+=100
  const portal=sites[game.completed]
  Object.assign(game.hero,{x:portal.x,z:portal.z-3.3,angle:0,inv:1.7,...ready,dash:0})
  game.completed++
  game.orb=null;game.attackGap=0
  game.wave=0;game.waveDelay=0;game.rallied=false
  game.hero.hp=5
  game.hero.cooldowns.fill(0)
  game.lesson=false
  return true
}
export function restartAtCheckpoint(game) {
  const p = sites[game.completed-1]
  Object.assign(game.hero,{x:p?.x||0,z:p?p.z-3.3:0,hp:5,inv:2.5,shield:0,angle:0,...ready,dash:0,recover:0})
  game.hero.cooldowns.fill(0)
  game.battle=false;game.orb=null;game.attackGap=0
  game.rallied=false
  for(const e of game.enemies) if(e.hp>0) Object.assign(e,e.home,{hp:e.max,wait:1,charge:0,hit:0,stun:0,push:0})
}
export function usePower(game,i,emit) {
  const h=game.hero
  if(i>=game.completed) return emit('message','Learn at the '+sites[i].name+' to unlock this power.')
  if(h.cooldowns[i]>0) return emit('message',sites[i].power+' ready in '+Math.ceil(h.cooldowns[i])+'s')
  h.cooldowns[i]=sites[i].cooldown
  if(i===0) {
    h.hp=5;h.regen=6;h.inv=Math.max(h.inv,.9)
  } else if(i===1) {
    h.shield=7
    for(const e of inRange(game,10)) repel(e,h,1.3,4)
  } else {
    for(const e of inRange(game,30)) {
      repel(e,h,1.25,2)
      hit(game,e,10,emit)
    }
  }
  emit('power',i)
}
function repel(e,source,stun,push) {
  e.stun=Math.max(e.stun,stun)
  e.push=e.boss?0:push
  e.pushAngle=Math.atan2(e.x-source.x,e.z-source.z)
  e.charge=0
  e.wait=Math.max(e.wait,stun+.24)
}
function hit(g,e,damage,emit) {
  e.hp=Math.max(0,e.hp-damage)
  e.hit=.19;e.damage=damage
  emit('hit',e)
  if(!e.hp) {
    g.score+=e.boss?250:20
    if(e.boss) g.won=true
    emit('defeat',e)
    if(!e.boss && !guards(g).length && g.wave+1<WAVE_COUNT) nextWave(g,emit)
  }
}
function keepInside(p,center,limit) {
  const d=distance(p,center)
  if(d>limit) {
    p.x=center.x+(p.x-center.x)*limit/d
    p.z=center.z+(p.z-center.z)*limit/d
  }
}
export function update(g,dt,input,obstacles,emit) {
  if(g.won || g.hero.hp<=0 || g.lesson) return
  const h=g.hero
  if(h.regen>0) {
    const left=Math.max(0,h.regen-dt)
    if(Math.ceil(left)<Math.ceil(h.regen)) h.hp=Math.min(h.hp+1,5)
    h.regen=left
  }
  g.attackGap=Math.max(0,g.attackGap-dt)
  for (const k of ['swing','chain','dash','recover','inv','shield','queued','stormCd','blastCd','slam','beam','blast']) h[k]=Math.max(0,h[k]-dt)
  h.cooldowns=h.cooldowns.map(t=>Math.max(0,t-dt))
  if(g.waveDelay>0) {
    g.waveDelay=Math.max(0,g.waveDelay-dt)
    if(!g.waveDelay) spawnWave(g,emit)
  }
  const speed=h.dash>0?21:h.slam||h.blast?1.4:h.charge?3.3:h.swing?5:8
  if(Math.hypot(input.x,input.z)>.01 && !h.dash && !h.swing && !h.blast && !h.slam && !h.beam) h.angle=Math.atan2(-input.x,-input.z)
  if(input.dash && !h.recover&&!h.slam&&!h.blast) {
    Object.assign(h,swordReady,{charge:0,beam:0})
    h.dash=.19; h.recover=.95; h.inv=Math.max(h.inv,.38)
    emit('dash')
  }
  h.x+=(h.dash?-Math.sin(h.angle):input.x)*dt*speed
  h.z+=(h.dash?-Math.cos(h.angle):input.z)*dt*speed
  for(const rock of obstacles) {
    const d=distance(rock,h)
    if(d<rock.r+.36) {
      const a=Math.atan2(h.z-rock.z,h.x-rock.x)
      h.x=rock.x+(rock.r+.36)*Math.cos(a)
      h.z=rock.z+(rock.r+.36)*Math.sin(a)
    }
  }
  h.x=clamp(h.x,-24,24)
  h.z=clamp(h.z,-144,5)
  if(g.completed<3 && h.z< -114) {
    h.z=-114
    emit('locked')
  }
  if(g.completed===3 && !g.battle && distance(h,arena)<14) {
    g.battle=true
    g.orb=null
    emit('battle')
    return
  }
  if(g.battle) keepInside(h,arena,14)
  treasures.forEach((t,i)=>{
    if(!g.coins.has(i) && distance(h,t)<1.5) {
      g.coins.add(i); g.score+=10; h.hp=Math.min(h.hp+1,5)
      emit('treasure',i)
    }
  })
  if(input.swap&&!h.slam&&!h.blast&&!h.charge) {
    h.weapon=h.weapon==='beam'?'sword':'beam'
    Object.assign(h,swordReady,{beam:0})
    emit('switch',h.weapon)
  }
  if(!h.dash) attack(g,input,dt,emit)
  if(g.orb) fly(g,dt,emit)
  if(g.won) return
  if(!g.rallied&&(input.x||input.z||input.attack||input.charge||input.blast||input.tap)&&inRange(g,10).length) g.rallied=true
  for(const e of g.enemies) {
    if(!activeEnemy(g,e)) continue
    if(e.push>0) {
      const step=Math.min(e.push,dt*14)
      e.push-=step
      e.x=clamp(e.x+Math.sin(e.pushAngle)*step,-24,24)
      e.z=clamp(e.z+Math.cos(e.pushAngle)*step,-113,4)
    }
    const d=distance(h,e)
    e.wait=Math.max(0,e.wait-dt)
    e.hit=Math.max(0,e.hit-dt)
    e.stun=Math.max(0,e.stun-dt)
    if(e.stun) continue
    const range=e.boss?5.4:2.6
    if(e.charge>0) {
      e.charge=Math.max(0,e.charge-dt)
      if(!e.charge) {
        e.wait=e.boss?.95:1.35
        emit('smash',e)
        if(d<range && !h.inv && !h.shield) {
          h.hp--; h.inv=1.45
          emit('hurt')
          if(h.hp<=0) return
        }
      }
      continue
    }
    const following=e.boss || g.rallied || d<5 || h.z<e.home.z
    if(following && d<range-.48 && !e.wait&&!g.attackGap&&!e.hit) {
      g.attackGap=.64
      e.charge=e.boss?.95:.83
    }
    const target=following?h:e.home
    const reach=following?(e.boss?2.6:1.5):.1
    const length=distance(target,e)
    if(following||length>reach) e.angle=Math.atan2(e.x-target.x,e.z-target.z)
    else e.angle=Math.PI
    if(!e.hit&&!e.charge&&length>reach) {
      const step=Math.min((e.boss?3.5:2.55)*dt,length-reach)
      e.x+=(target.x-e.x)/length*step
      e.z+=(target.z-e.z)/length*step
    }
    if(!e.boss&&following) {
      // Give each approaching guard a lane instead of letting them stack.
      for(const other of g.enemies) {
        if(e===other||!activeEnemy(g,other)) continue
        const gap=distance(e,other)
        if(gap>0&&gap<1.7) {
          const offset=Math.min(dt*3,(1.7-gap)*.5)/gap
          e.x+=(e.x-other.x)*offset;e.z+=(e.z-other.z)*offset
        }
      }
    }
  }
  const site=sites[g.completed]
  if(site && distance(h,site)<3.25 && !g.waveDelay && !guards(g).length) {
    g.lesson=true
    emit('lesson')
  }
}

function attack(g,input,dt,emit) {
  const h=g.hero
  if(h.blast) {
    if(h.cast&&h.blast<=.29) {
      h.cast=false
      const dx=-Math.sin(h.angle),dz=-Math.cos(h.angle)
      g.orb={x:h.x+dx*.74,z:h.z+dz*.74,dx,dz,range:19,angle:h.angle}
      emit('launch',g.orb)
    }
    return
  }
  if(h.slam) {
    if(h.stormPower&&h.slam<=.29) {
      const power=h.stormPower
      h.stormPower=0
      const foes=inRange(g,8+power*12)
      emit('storm',{power,foes})
      for(const e of foes) {
        repel(e,h,.5+power,2.3)
        hit(g,e,2+Math.round(power*6),emit)
      }
    }
    return
  }
  if(input.blast&&!h.blastCd&&!h.charge) {
    Object.assign(h,swordReady,{beam:0,blast:.44,blastCd:2.25,cast:true})
    face(h,inRange(g,20)[0])
    emit('cast')
    return
  }
  if(input.charge&&!h.stormCd) {
    if(!h.charge) {
      Object.assign(h,swordReady,{beam:0})
      emit('charging')
    }
    h.charge=Math.min(CHARGE_TIME,h.charge+dt)
    face(h,inRange(g,20)[0])
  }
  if(h.charge) {
    if(!input.charge||h.charge>=CHARGE_TIME) {
      const power=h.charge/CHARGE_TIME
      h.charge=0;h.slam=.43;h.stormCd=.85+power*2.65
      h.inv=Math.max(h.inv,.72)
      h.stormPower=power
      emit('release',power)
    }
    return
  }
  if(h.weapon==='sword') return swordAttack(g,input,dt,emit)
  if((input.tap||input.attack)&&!h.beam) {
    face(h,inRange(g,18)[0])
    h.beam=.24
    const dx=-Math.sin(h.angle),dz=-Math.cos(h.angle)
    const targets=inRange(g,18).filter(e=>{
      const x=e.x-h.x,z=e.z-h.z
      return dx*x+dz*z>=0 && Math.abs(dx*z-dz*x)<(e.boss?1.65:1.05)
    })
    emit('beam',targets[0])
    for(const e of targets) hit(g,e,1,emit)
  }
}

function fly(g,dt,emit) {
  const orb=g.orb,step=Math.min(orb.range,dt*31)
  orb.x+=orb.dx*step;orb.z+=orb.dz*step;orb.range-=step
  const targets=g.enemies.filter(e=>activeEnemy(g,e)&&distance(orb,e)<=BLAST_RADIUS)
  if(orb.range>0&&!targets.some(e=>distance(orb,e)<(e.boss?1.87:1.06))) return
  g.orb=null
  emit('blast',orb)
  for(const e of targets) {
    repel(e,orb,.85,3.1)
    hit(g,e,4,emit)
  }
}
function swordAttack(g,input,dt,emit) {
  const h=g.hero
  if(input.tap) h.queued=.26
  if((input.attack||h.queued)&&!h.swing) {
    h.combo=h.chain?(h.combo+1)%strikes.length:0
    h.swing=strikes[h.combo].duration
    h.chain=h.swing+.36
    h.pending=true
    h.hitSet=new Set()
    h.queued=0
    const near=inRange(g,4.8)
    const front=near.find(e=>(h.z-e.z)*Math.cos(h.angle)+(h.x-e.x)*Math.sin(h.angle)>0)
    face(h,front||near[0])
    emit('swing',h.combo)
  }
  if(!h.swing) return
  const move=strikes[h.combo],time=move.duration-h.swing
  if(time<move.contact||time-dt>move.end) return
  const finisher=h.combo===2
  const phase=(time-move.contact)/(move.end-move.contact)
  const theta=arc(h.combo,phase),prior=arc(h.combo,phase-dt/(move.end-move.contact))
  if(finisher&&h.pending) {
    h.pending=false
    emit('thunder',{x:h.x-2.54*Math.sin(h.angle),z:h.z-2.54*Math.cos(h.angle)})
  }
  for(const e of inRange(g,move.reach+1)) {
    const d=distance(e,h)
    if(h.hitSet.has(e)||d>move.reach+(e.boss?1:0)) continue
    const diff=h.angle-Math.atan2(h.x-e.x,h.z-e.z)
    const offset=Math.atan2(Math.sin(diff),Math.cos(diff))
    const tolerance=finisher?1.25:Math.min(.66,(e.boss?1.24:.62)/Math.max(.1,d))
    if(d>.4&&(offset<Math.min(theta,prior)-tolerance||offset>Math.max(theta,prior)+tolerance)) continue
    h.hitSet.add(e)
    if(finisher||!e.boss) repel(e,h,finisher?.57:.11,finisher?1.6:.22)
    hit(g,e,finisher?3:1,emit)
  }
}
