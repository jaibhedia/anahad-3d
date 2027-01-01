import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {sites,trials,fields,treasures,inField} from '../src/journey.js'
import {answer,cooldown,encounters,harm,living,master,newGame,practiceGame,remaining,restartAtCheckpoint,restore,sadhakLevel,snapshot,update,usePower} from '../src/battle.js'
import {effects,requestFor} from '../scripts/audio/effects.mjs'

const quiet=()=>{}
function tick(g,frames=1) {
  for(let i=0;i<frames;i++) update(g,1/60,{x:0,z:0},[],quiet)
}
for(const [i,site] of sites.entries()) {
  test(site.name+' practice opens only earlier powers and ends with a single warden',()=>{
    for(const level of ['story','hero','legend']){
      const g=practiceGame(i,level,16)
      assert.equal(g.practice,i)
      assert.equal(g.completed,i)
      assert.equal(remaining(g),encounters[i].count)
      usePower(g,i,quiet)
      assert.equal(g.hero.act,null)
      Object.assign(g.hero,{x:site.x,z:site.z+8,inv:999})
      for(let t=0;t<60*90&&remaining(g)>1;t++) {
        tick(g)
        for(const e of living(g)){
          assert.equal(e.warden,undefined)
          harm(g,e,9999,quiet)
        }
      }
      assert.equal(remaining(g),1)
      tick(g,170)
      const [last]=living(g)
      assert.equal(last.warden,trials[i])
      assert.equal(last.type,trials[i].type)
      restartAtCheckpoint(g)
      g.hero.z-=6
      tick(g,130)
      assert.equal(living(g).length,0,'warden waits for Veer at the shrine')
      Object.assign(g.hero,{x:site.x,z:site.z+8})
      tick(g,130)
      assert.equal(living(g)[0].warden,trials[i])
      harm(g,living(g)[0],9999,quiet)
      Object.assign(g.hero,{x:site.x,z:site.z})
      tick(g,60)
      assert.ok(g.restoration>0&&g.restoration<1)
      assert.equal(g.lesson,false)
      tick(g,100)
      assert.equal(g.lesson,true)
      assert.equal(answer(g,site.correct),true)
      assert.equal(g.completed,i+1)
      assert.equal(g.practice,i)
    }
  })
  test(site.power+' mastery requires a cast and a correct answer, saves once and shortens recharge',()=>{
    const g=practiceGame(i,'hero',5),k=trials[i].correct
    assert.equal(master(g,i,k),false)
    g.lesson=true
    answer(g,site.correct)
    assert.equal(master(g,i,k),false)
    usePower(g,i,quiet)
    tick(g,30)
    assert.equal(g.mastery[i],1)
    assert.equal(master(g,i,(k+1)%3),false)
    const before=g.hero.cooldowns[i],score=g.score
    assert.ok(master(g,i,k))
    assert.equal(g.hero.cooldowns[i],before-4)
    assert.equal(master(g,i,k),false)
    assert.equal(g.score,score+50)
    const saved=snapshot(g)
    const copy=newGame(8)
    assert.ok(restore(copy,JSON.parse(JSON.stringify(saved))))
    assert.equal(sadhakLevel(copy),i+3)
    usePower(copy,i,quiet)
    assert.equal(copy.hero.cooldowns[i],site.cooldown-4)
    assert.equal(cooldown(copy,i),site.cooldown-4)
    delete saved.mastery
    assert.ok(restore(copy,saved))
    assert.equal(sadhakLevel(copy),i+2)
    assert.equal(cooldown(copy,i),site.cooldown)
  })
}
test('the 58 ElevenLabs effects have distinct, non-silent, mono PCM takes at the game sample rate',()=>{
  const sounds=new URL('../src/sounds/',import.meta.url)
  assert.equal(effects.length,58)
  assert.deepEqual(effects.map(([n])=>n+'.wav').sort(),readdirSync(sounds).filter(n=>n.endsWith('.wav')).sort())
  const unique=new Set()
  for(const row of effects){
    const [name,seconds]=row
    const spec=requestFor(row)
    assert.equal(spec.model_id,'eleven_text_to_sound_v3')
    assert.ok(spec.duration_seconds>=.5&&spec.duration_seconds<=30)
    assert.equal(spec.loop,['portalloop','beamloop','chargehold'].includes(name))
    const buf=readFileSync(new URL(name+'.wav',sounds))
    assert.equal(buf.toString('ascii',0,4),'RIFF')
    assert.equal(buf.readUInt16LE(20),1)
    assert.equal(buf.readUInt16LE(22),1)
    assert.equal(buf.readUInt32LE(24),32000)
    assert.equal(buf.readUInt16LE(34),16)
    const start=buf.indexOf('data')+8
    const samples=new Int16Array(buf.buffer,buf.byteOffset+start,(buf.length-start)/2)
    assert.ok(samples.length<=32000*seconds+1&&samples.length>=1100)
    assert.ok(samples.some(s=>Math.abs(s)>1000),name)
    assert.ok(samples.every(s=>Math.abs(s)<32000),name)
    unique.add(buf.toString('base64',start,start+2048))
  }
  assert.equal(unique.size,effects.length)
})

test('each field has a separate entrance, hard travel limits and an accessible share of treasure',()=>{
  for(const t of treasures) assert.equal(fields.filter((f,i)=>inField(i,t.z)).length,1)
  for(const [i,field] of fields.entries()){
    const g=practiceGame(i,'hero',33)
    assert.deepEqual({x:g.hero.x,z:g.hero.z},field.entry)
    assert.equal(g.hero.cooldowns.length,3)
    g.hero.z=field.south+8
    tick(g)
    assert.equal(g.hero.z,field.south)
    if(i<3) {
      g.hero.z=field.north-8
      tick(g)
      assert.equal(g.hero.z,field.north)
      assert.equal(g.battle,false)
      for(const e of living(g)) assert.ok(inField(i,e.z))
    }
    restartAtCheckpoint(g)
    assert.equal(g.hero.z,field.entry.z)
  }
})
