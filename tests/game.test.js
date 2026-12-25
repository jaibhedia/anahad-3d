import test from 'node:test'
import assert from 'node:assert/strict'
import {answer,arena,distance,guards,newGame,restartAtCheckpoint,sites,treasures,update,usePower} from '../src/journey.js'

const idle={x:0,z:0,attack:false,dash:false}
const emit=()=>{}
function tick(g,input=idle,n=1) {
  for(let i=0;i<n;i++) update(g,1/60,input,[],emit)
}
function approach(g,to,reach=1) {
  for(let i=0;i<600;i++) {
    const d=distance(g.hero,to)
    if(d<reach||g.lesson) return
    tick(g,{x:(to.x-g.hero.x)/d,z:(to.z-g.hero.z)/d,attack:true})
  }
  assert.fail('Could not approach '+JSON.stringify(to))
}
test('a full playthrough, incorrect answers, retries and all three powers',()=>{
  const g=newGame()
  for(const [i,site] of sites.entries()) {
    for(let i=0;i<2 && guards(g).length;i++) {
      while(g.waveDelay) tick(g)
      for(const guard of guards(g)) {
        if(!guard.hp) continue
      approach(g,guard,2)
      tick(g,{...idle,attack:true},110)
      assert.equal(guard.hp,0)
      }
    }
    approach(g,site)
    assert.equal(g.lesson,true)
    const before=g.score
    assert.equal(answer(g,(site.correct+1)%3),false)
    assert.equal(g.score,before)
    assert.equal(g.completed,i)
    assert.equal(answer(g,site.correct),true)
    assert.equal(g.completed,i+1)
    assert.equal(g.score,before+100)
    assert.equal(answer(g,site.correct),false)
  }
  approach(g,arena,13)
  assert.ok(g.battle)
  tick(g,idle,310)
  assert.ok(g.hero.hp<5)
  usePower(g,0,emit)
  assert.equal(g.hero.hp,5)
  usePower(g,1,emit)
  tick(g,idle,240)
  assert.equal(g.hero.hp,5)
  usePower(g,2,emit)
  assert.equal(g.boss.hp,12)
  usePower(g,2,emit)
  assert.equal(g.boss.hp,12)
  tick(g,{...idle,attack:true},480)
  assert.ok(g.won)
  assert.equal(g.score,910+g.coins.size*10)
})
test('guards gate quizzes and locked powers stay inactive',()=>{
  const g=newGame()
  Object.assign(g.hero,{x:3,z:-23})
  tick(g)
  assert.equal(g.lesson,false)
  assert.equal(answer(g,1),false)
  usePower(g,1,emit)
  assert.equal(g.hero.shield,0)
  Object.assign(g.hero,{x:0,z:-114})
  tick(g,{...idle,z:-1},90)
  assert.equal(g.hero.z,-114)
  assert.equal(g.battle,false)
})
test('hearts, fallen guards and points survive a checkpoint retry without extra coin rewards',()=>{
  const g=newGame()
  g.completed=1
  for(const e of g.enemies.filter(e=>!e.stage)) e.hp=0
  Object.assign(g.hero,treasures[0],{hp:3})
  tick(g,idle,10)
  assert.equal(g.hero.hp,4)
  assert.equal(g.score,10)
  Object.assign(g.hero,{x:g.enemies[2].x,z:g.enemies[2].z})
  tick(g,idle,1200)
  assert.equal(g.hero.hp,0)
  restartAtCheckpoint(g)
  assert.equal(g.hero.hp,5)
  assert.equal(g.completed,1)
  assert.equal(g.score,10)
  assert.equal(g.enemies[0].hp,0)
  assert.ok(distance(g.hero,sites[0])<3.4)
  Object.assign(g.hero,treasures[0])
  tick(g)
  assert.equal(g.score,10)
})
test('one tap hits on contact, holding chains lightning, and waiting resets the combo',()=>{
  const game=newGame(),events=[]
  const target=game.enemies[0]
  target.x=0;target.z=-2.5
  const step=(attack=false)=>update(game,1/60,{...idle,attack},[],(event,payload)=>events.push([event,payload]))
  step(true)
  assert.equal(target.hp,2)
  for(let i=0;i<10;i++)step()
  assert.equal(target.hp,1)
  for(let i=0;i<41;i++)step(true)
  assert.deepEqual(events.filter(([n])=>n==='swing').map(([,i])=>i),[0,1,2])
  assert.equal(events.filter(([n])=>n==='thunder').length,1)
  assert.equal(target.hp,0)
  assert.equal(game.score,20)
  for(let i=0;i<60;i++)step()
  step(true)
  assert.equal(game.hero.combo,0)
})
test('swap to beam, zap at range and return to the sword',()=>{
 const g=newGame()
 tick(g,{...idle,swap:true,attack:true})
 assert.equal(g.hero.weapon,'beam')
 assert.equal(guards(g)[0].hp,1)
 tick(g,{...idle,swap:true})
 assert.equal(g.hero.weapon,'sword')
 assert.equal(g.hero.beam,0)
})
test('both waves gate the shrine and charged lightning only hits active enemies',()=>{
 const g=newGame()
 Object.assign(g.hero,{z:-9})
 tick(g,{...idle,charge:true},70)
 assert.ok(g.hero.stormCd>0)
 assert.equal(g.wave,1)
 assert.equal(g.score,40)
 assert.ok(g.waveDelay>0)
 Object.assign(g.hero,sites[0])
 tick(g,{...idle,attack:true},35)
 assert.equal(g.lesson,false)
 assert.equal(guards(g).length,2)
 tick(g,idle,55)
 assert.equal(g.waveDelay,0)
 assert.equal(g.lesson,false)
 tick(g,{...idle,attack:true},230)
 assert.equal(g.lesson,true)
 assert.equal(g.score,80)
})
test('tap charge releases a weaker strike and blast has a cooldown',()=>{
 const g=newGame()
 const events=[]
 const run=input=>update(g,1/60,{...idle,...input},[],(type,value)=>events.push([type,value]))
 run({charge:true});run({})
 for(let i=0;i<10;i++)run({})
 assert.ok(events.find(([t])=>t==='storm')[1].power<1)
 tick(g,idle,40)
 run({blast:true});run({blast:true})
 for(let i=0;i<52;i++)run({})
 assert.equal(events.filter(([t])=>t==='blast').length,1)
})
