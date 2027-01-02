import test from 'node:test'
import assert from 'node:assert/strict'
import {chapters,chapterStatus,learned} from '../src/campaign.js'
import {history,remember,saveGame,loadGame} from '../src/settings.js'
import {practiceGame,newGame,harm,enterRealm,restore,snapshot} from '../src/battle.js'
import {fields,rift,sites,trials} from '../src/journey.js'

test('the four map stops follow the playable levels and their teachings',()=>{
  assert.deepEqual(chapters.map(c=>c.name),fields.map(f=>f.name))
  assert.deepEqual(chapters.map(c=>c.lesson),[...sites,rift])
  assert.deepEqual(chapters.slice(0,3).map(c=>c.foe),trials.map(t=>t.name))
  assert.match(chapters[3].foe,/Senapati.*Grahan/)
  assert.deepEqual(chapters.map((_,i)=>chapterStatus(i,2,2)),['Cleared','Cleared','Current','Sealed'])
  assert.deepEqual(chapters.map((_,i)=>chapterStatus(i,3,4)),Array(4).fill('Cleared'))
})

test('the army gains mace bearers in level two and sorcerers in level three',()=>{
  for(let seed=1;seed<=100;seed++){
    const queue=i=>practiceGame(i,'hero',seed).queue
    assert.deepEqual(new Set(queue(0)),new Set(['imp']))
    assert.ok(queue(1).includes('brute')&&!queue(1).includes('caster'))
    assert.ok(queue(2).includes('brute')&&queue(2).includes('caster'))
    assert.deepEqual(queue(3),[])
  }
})

test('the Senapati leaves a resumable gate checkpoint and only Grahan ends the game',()=>{
  const g=newGame(1)
  Object.assign(g,{completed:3,queue:[],battle:true,enemies:[g.boss]})
  harm(g,g.boss,9999,()=>{})
  assert.ok(g.portal&&!g.won&&!g.realm)
  assert.equal(learned(g),3)
  const resumed=newGame()
  assert.ok(restore(resumed,snapshot(g)))
  assert.ok(resumed.portal.open&&!resumed.hero.radiant&&!resumed.battle)
  enterRealm(resumed)
  assert.equal(resumed.boss.type,'grahan')
  assert.equal(learned(resumed),4)
  harm(resumed,resumed.boss,9999,()=>{})
  assert.ok(resumed.won)
})

test('teachings survive victory, new campaigns and practice without replacing a live checkpoint',t=>{
  const items=new Map(),previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>items.get(key),setItem:(key,value)=>items.set(key,value),removeItem:key=>items.delete(key)
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
  const g=newGame()
  g.completed=2;g.mastery=[2,1,0]
  saveGame(snapshot(g))
  assert.deepEqual(history(),{count:2,won:false,mastery:[true,false,false]})
  remember(g)
  const practice=practiceGame(3,'hero')
  practice.won=true;practice.mastery.fill(2)
  remember(practice)
  assert.deepEqual(history(),{count:2,won:false,mastery:[true,false,false]})
  assert.deepEqual(loadGame(),snapshot(g))
  g.completed=3;g.hero.radiant=true;g.won=true
  remember(g);saveGame(null)
  const fresh=newGame()
  remember(fresh)
  assert.equal(loadGame(),null)
  assert.equal(learned(fresh),0)
  assert.deepEqual(history(),{count:4,won:true,mastery:[true,false,false]})
})
