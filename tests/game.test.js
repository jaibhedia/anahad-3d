import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {arena,distance,fields,laneWidth,pathX,realm,rift,sites,treasures} from '../src/journey.js'
import {CHARGE_TIME,HERO,MOVES,answer,encounters,enterRealm,harm,lessonOf,living,newGame,rank,remaining,restartAtCheckpoint,totalDemons,update,usePower} from '../src/battle.js'

const idle={x:0,z:0}
const quiet=()=>{}
function run(g,input=idle,n=1,log=quiet,rocks=[]) {for(let i=0;i<n;i++) update(g,1/60,input,rocks,log)}
// A lone demon that stands still, for testing one move at a time.
function dummy(g,type='imp',z=-2.5,x=0) {
  g.queue=[];g.engaged=true
  const e={...g.boss,id:900+g.enemies.length,boss:false,type,x,z,hp:MOVES[type].hp,max:MOVES[type].hp,radius:MOVES[type].radius,state:'roam',t:0,wait:99}
  g.enemies.push(e)
  return e
}
const recorder=()=>{const list=[];return [list,(type,value)=>list.push([type,value])]}
const count=(list,name)=>list.filter(([t])=>t===name).length

test('a determined player can finish the level on any seed',()=>{
  for(let seed=1;seed<=45;seed++) {
    const g=newGame(seed,['story','hero','legend'][seed%3]);let falls=0,fell=0
    for(let i=0;i<60*900&&!g.won;i++) {
      const h=g.hero
      if(g.lesson) {
        const site=lessonOf(g),before=g.score
        assert.equal(answer(g,(site.correct+1)%3),false)
        assert.equal(g.score,before)
        assert.equal(answer(g,site.correct),true)
        assert.equal(g.score,before+100)
        continue
      }
      if(h.hp<=0) {falls++;assert.ok(falls<16,'seed '+seed+' is too hard');restartAtCheckpoint(g);continue}
      const foe=living(g).filter(e=>e.state!=='spawn').sort((a,b)=>distance(a,h)-distance(b,h))[0]
      if(g.portal) g.portal.open=true
      const goal=foe||(g.portal?rift:sites[g.completed]||arena),d=distance(goal,h)||1
      const danger=g.enemies.some(e=>e.mark&&e.mark.k>.72&&distance(e,h)<6)
      if(g.battle) for(const p of [0,1,2]) if(!h.cooldowns[p]&&(p||h.hp<3)) usePower(g,p,quiet)
      const input={x:(goal.x-h.x)/d,z:(goal.z-h.z)/d,attack:foe&&d<4.5,tap:false,dash:danger&&i%3===0}
      if(danger) {const x=input.x;input.x=input.z;input.z=-x}
      update(g,1/60,input,[],type=>{if(type==='defeat') fell++;if(type==='enter') enterRealm(g)})
    }
    assert.ok(g.won,'seed '+seed+' reached z='+g.hero.z.toFixed(1)+' with '+remaining(g)+' left')
    assert.equal(g.defeated,totalDemons)
    assert.ok(fell>totalDemons)
    assert.ok(g.realm&&'SABC'.includes(rank(g)))
  }
})
test('demons arrive at random places and in random order, on open ground near Veer',()=>{
  const layouts=[1,2,3,4].map(seed=>{
    const g=newGame(seed),seen=[],rocks=[{x:0,z:-9,r:1}]
    Object.assign(g.hero,{x:3,z:-15,inv:999})
    for(let i=0;i<60*40;i++) {
      update(g,1/60,idle,rocks,(type,e)=>{
        if(type!=='spawn') return
        const d=distance(e,g.hero)
        assert.ok(d>3&&d<11,'gate '+d.toFixed(1)+' m away')
        assert.ok(Math.abs(e.x-pathX(e.z))<=8.5&&distance(e,rocks[0])>1.3)
        seen.push(e.type+Math.round(e.x)+','+Math.round(e.z))
      })
      assert.ok(living(g).length<=encounters[0].alive)
      if(i%200===0) for(const e of living(g)) if(e.state==='roam') harm(g,e,999,quiet)
      if(seen.length===encounters[0].count) break
    }
    assert.equal(seen.length,encounters[0].count)
    return seen.join()
  })
  assert.equal(new Set(layouts).size,4)
})
test('an unanswered demon hunts Veer down and hurts him',()=>{
  const g=newGame(5)
  g.hero.z=-6
  run(g,idle,60*30)
  assert.ok(g.hero.hp<5)
})
test('one press is one cut, holding chains all four, and pausing starts over',()=>{
  const g=newGame(1),[log,emit]=recorder(),e=dummy(g,'brute')
  e.hp=e.max=9999
  run(g,{...idle,tap:true},1,emit);run(g,idle,50,emit)
  assert.equal(count(log,'swing'),1)
  assert.equal(count(log,'hit'),1)
  log.length=0;run(g,idle,60,emit)
  run(g,{...idle,attack:true},100,emit)
  assert.deepEqual(log.filter(([t])=>t==='swing').slice(0,4).map(([,v])=>v),[0,1,2,3])
  assert.equal(count(log,'crash'),1)
})
test('a swing lunges to a demon that is out of reach and freezes the frame on contact',()=>{
  const g=newGame(1),e=dummy(g,'imp',-5.4)
  let stopped=false
  run(g,{...idle,tap:true})
  for(let i=0;i<20;i++) {run(g);stopped||=g.stop>0}
  assert.ok(e.hp<e.max)
  assert.ok(g.hero.z<-2.5)
  assert.ok(stopped)
  assert.ok(e.z<-5.6,'knocked back')
})
test('light cuts interrupt imps but a brute needs a heavy blow',()=>{
  const g=newGame(1),imp=dummy(g),brute=dummy(g,'brute',4)
  Object.assign(imp,{state:'attack',move:'attack',t:.1});Object.assign(brute,{state:'attack',move:'attack',t:.1})
  harm(g,imp,10,quiet);harm(g,brute,10,quiet)
  assert.equal(imp.state,'hurt');assert.equal(brute.state,'attack')
  harm(g,brute,32,quiet,{heavy:true})
  assert.equal(brute.state,'hurt')
})
test('a quick release cuts through a line and a full charge slams a whole crowd',()=>{
  const g=newGame(1),[log,emit]=recorder(),line=[-2,-4,-6].map(z=>dummy(g,'brute',z))
  run(g,{...idle,charge:true},12,emit);run(g,idle,40,emit)
  assert.equal(log.find(([t])=>t==='release')[1].name,'cut')
  assert.ok(line.every(e=>e.hp<e.max))
  const g2=newGame(1),ring=[0,1,2,3,4].map(i=>dummy(g2,'imp',Math.cos(i*1.25)*4,Math.sin(i*1.25)*4))
  run(g2,{...idle,charge:true},Math.ceil(CHARGE_TIME*60)+3)
  assert.ok(g2.hero.charge>=CHARGE_TIME,'keeps the charge until the button is let go')
  run(g2,idle,60)
  assert.ok(ring.every(e=>e.hp<=0))
})
test('the palm blast flies, explodes and costs prana, and holding it channels a beam',()=>{
  const g=newGame(1),[log,emit]=recorder(),e=dummy(g,'brute',-12)
  run(g,{...idle,blastTap:true},1,emit);run(g,idle,60,emit)
  assert.equal(count(log,'launch'),1);assert.equal(count(log,'blast'),1)
  assert.ok(e.hp<e.max)
  const before=e.hp;log.length=0
  g.hero.energy=100
  run(g,{...idle,blast:true},100,emit)
  assert.equal(count(log,'beam'),1)
  assert.ok(e.hp<before-25,'beam did '+(before-e.hp))
  assert.ok(g.hero.energy<80)
  g.hero.energy=0;g.hero.beam=null;run(g,{...idle,blastTap:true},1,emit)
  assert.equal(count(log,'empty'),1)
})
test('sword cuts send shadow orbs back',()=>{
  const g=newGame(1),e=dummy(g,'caster',-9),[log,emit]=recorder()
  g.orbs.push({x:0,z:-2.4,angle:Math.PI,speed:7,turn:1,life:4,from:e.id,t:0})
  run(g,{...idle,tap:true},1,emit);run(g,idle,60,emit)
  assert.equal(count(log,'deflect'),1)
  assert.ok(e.hp<=0)
  assert.equal(g.hero.hp,5)
})
test('dashing through a strike is a perfect dodge',()=>{
  const g=newGame(1),e=dummy(g,'imp',-1.4),[log,emit]=recorder()
  Object.assign(e,{state:'attack',move:'attack',t:.46,mark:null})
  g.hero.energy=10
  run(g,{...idle,dash:true},14,emit)
  assert.equal(count(log,'perfect'),1)
  assert.equal(g.hero.hp,5)
  assert.ok(g.hero.energy>=40)
})
test('a brute only hits inside the circle it drew',()=>{
  for(const [away,hp] of [[0,4],[6,5]]) {
    const g=newGame(1),e=dummy(g,'brute',-2.4)
    e.wait=0
    run(g,idle,42)
    assert.equal(e.mark?.shape,'circle')
    g.hero.z+=away
    run(g,idle,40)
    assert.equal(g.hero.hp,hp)
  }
})
test('each power changes the fight',()=>{
  const make=()=>{const g=newGame(1);g.completed=3;g.hero.z=-111;return g}
  let g=make(),e=dummy(g,'brute',-115)
  Object.assign(g.hero,{hp:1,energy:5});usePower(g,0,quiet);run(g,idle,30)
  assert.equal(g.hero.hp,5);assert.equal(g.hero.energy,100);assert.equal(e.state,'stun');assert.ok(e.hp<e.max)
  const [log,emit]=recorder();usePower(g,0,emit)
  assert.equal(log[0][0],'message')
  g=make();e=dummy(g,'brute',-113);usePower(g,1,quiet);run(g,idle,30)
  const hp=e.hp;Object.assign(e,{state:'attack',move:'attack',t:0});run(g,idle,90)
  assert.equal(g.hero.hp,5);assert.ok(e.hp<hp)
  g=make();const all=[-115,-116,-117].map(z=>dummy(g,'brute',z));usePower(g,2,quiet);run(g,idle,40)
  assert.ok(all.every(e=>e.hp<=0));assert.ok(g.hero.blaze>8)
})
test('locked powers, unfinished ambushes and wrong turns hold the line',()=>{
  const g=newGame(1)
  usePower(g,1,quiet);run(g,idle,40)
  assert.equal(g.hero.shield,0)
  Object.assign(g.hero,{x:3,z:-23,inv:999});run(g)
  assert.equal(g.lesson,false);assert.equal(answer(g,1),false)
  Object.assign(g.hero,{x:0,z:-114});run(g,{x:0,z:-1},90)
  assert.equal(g.hero.z,fields[0].north);assert.equal(g.battle,false)
})
test('a checkpoint retry keeps points, coins and demons already beaten',()=>{
  const g=newGame(1)
  g.hero.hp=3;Object.assign(g.hero,treasures[0]);run(g)
  assert.equal(g.hero.hp,4);assert.equal(g.score,10)
  const e=dummy(g);g.queue=['imp','imp','caster'];harm(g,e,999,quiet)
  assert.equal(remaining(g),3)
  g.hero.hp=0;restartAtCheckpoint(g)
  assert.equal(g.hero.hp,5);assert.equal(remaining(g),3);assert.equal(g.score,30);assert.equal(g.enemies.length,0)
  Object.assign(g.hero,treasures[0]);run(g)
  assert.equal(g.score,30)
})
test('the Senapati rushes, throws, calls for help and can be staggered',()=>{
  const g=newGame(3),[log,emit]=recorder()
  g.completed=3;Object.assign(g.hero,{z:-119.5});run(g,idle,1,emit)
  assert.ok(g.battle);assert.equal(count(log,'battle'),1)
  const moves=new Set()
  for(let i=0;i<60*60;i++) {g.hero.inv=9;if(i%600===0) Object.assign(g.hero,{x:i%1200?9:-9,z:-126});run(g,idle,1,emit);moves.add(g.boss.move);if(i===1500) g.boss.hp=g.boss.max*.5}
  for(const move of ['rush','volley','summon']) assert.ok(moves.has(move),move)
  assert.ok(living(g).length>1)
  Object.assign(g.boss,{state:'roam',poise:0});harm(g,g.boss,250,emit)
  assert.equal(g.boss.state,'stun')
  harm(g,g.boss,9999,emit)
  assert.equal(living(g).length,0)
  assert.equal(g.won,false);assert.ok(g.portal);assert.equal(g.battle,false)
})
test('the gate asks its question, lights the sword and leads to the Eclipse',()=>{
  const g=newGame(4),[log,emit]=recorder()
  Object.assign(g,{completed:3,portal:{open:false,t:0}});Object.assign(g.hero,{x:0,z:rift.z+2.5})
  run(g,idle,5,emit);assert.equal(g.lesson,false,'closed until the scene has played')
  g.portal.open=true;run(g,idle,1,emit)
  assert.equal(g.lesson,true);assert.equal(answer(g,0),false);assert.equal(answer(g,rift.correct),true)
  assert.ok(g.hero.radiant)
  run(g,{x:0,z:-1},60,emit);assert.equal(count(log,'enter'),1)
  enterRealm(g)
  assert.equal(g.boss.type,'grahan');assert.ok(distance(g.hero,realm)<14)
  g.hero.hp=0;restartAtCheckpoint(g)
  assert.ok(g.realm);assert.ok(g.hero.radiant);assert.equal(g.hero.hp,5);assert.equal(g.boss.hp,g.boss.max)
})
test('the Eclipse uses every pattern, grows furious and only its fall wins the game',()=>{
  const g=newGame(8),[log,emit]=recorder(),moves=new Set()
  Object.assign(g,{completed:3,portal:{open:true,t:0}});enterRealm(g)
  for(let i=0;i<60*90;i++) {
    g.hero.inv=9
    if(i%400===0) Object.assign(g.hero,{x:i%800?8:1,z:realm.z+(i%800?6:-3)})
    if(i===1800) g.boss.hp=g.boss.max*.45
    run(g,idle,1,emit);moves.add(g.boss.move)
    for(const e of [g.hero,...living(g)]) assert.ok(distance(e,realm)<14.5)
  }
  for(const move of ['attack','sweep','volley','ray','rain','summon']) assert.ok(moves.has(move),move)
  assert.equal(count(log,'enrage'),1);assert.ok(count(log,'meteor')>5)
  harm(g,g.boss,99999,emit);assert.ok(g.won)
})
test('ripples and falling stars hurt, and a dash slips through',()=>{
  for(const [dash,hp] of [[false,4],[true,5]]) {
    const g=newGame(2);Object.assign(g,{completed:3});enterRealm(g);g.boss.wait=99;g.hero.inv=0
    g.rings.push({x:g.hero.x,z:g.hero.z-3,r:1.5,t:0})
    run(g,{...idle},5);run(g,{x:0,z:-1,dash},1);run(g,idle,20)
    assert.equal(g.hero.hp,hp)
  }
  const g=newGame(2);Object.assign(g,{completed:3});enterRealm(g);g.boss.wait=99;g.hero.inv=0
  g.meteors.push({x:g.hero.x,z:g.hero.z,r:2,t:0,time:.5});run(g,idle,40)
  assert.equal(g.hero.hp,4)
})
test('the Sun Blade throws light, and levels change how tough demons are',()=>{
  const g=newGame(1),e=dummy(g,'brute',-8);g.hero.radiant=true
  run(g,{...idle,tap:true});run(g,idle,50);assert.ok(e.hp<e.max)
  assert.ok(newGame(1,'story').boss.max<newGame(1).boss.max&&newGame(1).boss.max<newGame(1,'legend').boss.max)
})
test('every Blender clip is as long as the rules expect',()=>{
  const clips=name=>{
    const file=readFileSync(new URL('../src/cast/'+name+'.glb',import.meta.url)),length=file.readUInt32LE(12)
    const gltf=JSON.parse(file.subarray(20,20+length))
    return Object.fromEntries(gltf.animations.map(a=>[a.name,Math.max(...a.samplers.map(s=>gltf.accessors[s.input].max[0]))]))
  }
  const near=(have,want,name)=>assert.ok(Math.abs(have-want)<.03,name+' '+have+' vs '+want)
  near(clips('king').command,4.2,'Senapati command')
  const veer=clips('veer')
  for(const name of ['slash1','slash2','slash3','slash4','cut','slam','blast','dash','hurt','cast','death']) near(veer[name],HERO[name].time,name)
  for(const type of ['imp','brute','caster','king','grahan']) {
    const have=clips(type)
    for(const name of ['spawn','hurt','death']) near(have[name],MOVES[type][name],type+' '+name)
    for(const name of ({king:['attack','sweep','rush','volley','summon'],grahan:['attack','sweep','volley','ray','rain','summon']}[type]||['attack'])) near(have[name],MOVES[type][name].time,type+' '+name)
  }
})

test('a hit breaks Thunder until the held input is released, but shielded hits do not',()=>{
  for(const shield of [0,3]) {
    const g=newGame(45),[log,emit]=recorder()
    const held={...idle,charge:true}
    run(g,held,61,emit)
    g.hero.shield=shield
    g.orbs.push({x:0,z:-.4,angle:Math.PI,speed:6,turn:0,life:3,t:0,from:42})
    run(g,held,60,emit)
    assert.equal(count(log,'interrupted'),shield?0:1)
    assert.equal(count(log,'charging'),1)
    assert.equal(g.hero.hp,shield?5:4)
    assert.equal(g.hero.charge>=CHARGE_TIME,!!shield)
    run(g,idle,1,emit)
    assert.equal(count(log,'release'),shield?1:0)
    if(!shield) {
      run(g,held,65,emit)
      run(g,idle,1,emit)
      assert.equal(g.hero.act.name,'slam')
    }
  }
})

test('coins sit on the verge of the trail, inside their own field',()=>{
  for(const t of treasures) {
    const off=Math.abs(t.x-pathX(t.z))
    assert.ok(off>=3&&off<=4.5,'coin at '+t.x+','+t.z+' is '+off.toFixed(1)+' from the trail')
    assert.ok(fields.some(f=>t.z<f.south&&t.z>f.north))
  }
})

test('pressing into a rock at the edge of the clearing keeps Veer still and in bounds',()=>{
  const g=newGame(3),h=g.hero,z=-20,edge=pathX(z)+laneWidth(z)
  g.queue=[];Object.assign(h,{x:edge-1.5,z})
  const rocks=[{x:edge-.2,z:z-.9,r:.8},{x:edge-.2,z:z+.9,r:.8}],seen=[]
  for(let i=0;i<180;i++) {run(g,{x:1,z:0},1,quiet,rocks);if(i>90) seen.push([h.x,h.z])}
  const spread=axis=>Math.max(...seen.map(p=>p[axis]))-Math.min(...seen.map(p=>p[axis]))
  assert.ok(spread(0)<.02&&spread(1)<.02,'moved by '+spread(0)+','+spread(1))
  assert.ok(h.x<=edge)
})

test('the swing after a perfect dodge is a finisher',()=>{
  const g=newGame(1),e=dummy(g)
  g.hero.riposte=1.5
  const [log,note]=recorder()
  run(g,{...idle,attack:true,tap:true},1,note);run(g,idle,90,note)
  assert.equal(g.hero.riposte,0)
  const hit=log.find(([t])=>t==='hit')
  assert.ok(hit&&hit[1].heavy&&hit[1].damage>=HERO.slash4.damage)
  assert.ok(e.hp<e.max)
})

test('a warden stands still to speak until somebody hits it',()=>{
  const g=newGame(1),e=dummy(g,'imp',-6)
  Object.assign(e,{speech:3.6,wait:0})
  run(g,idle,60)
  assert.equal(e.state,'roam')
  assert.ok(Math.abs(e.z+6)<.3)
  harm(g,e,1,quiet)
  assert.equal(e.speech,0)
})
