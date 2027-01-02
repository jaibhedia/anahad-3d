import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,statSync} from 'node:fs'
import {lead,lines,mouthAt,shotDuration} from '../src/dialogue.js'
import script from '../scripts/audio/dialogue.json' with {type:'json'}
import score from '../scripts/audio/score.json' with {type:'json'}
import {fields,trials} from '../src/journey.js'
import {space} from '../scripts/audio/space.mjs'

test('every caption has a local recording and a cast member',()=>{
  assert.deepEqual(Object.keys(lines),Object.keys(script.lines))
  assert.deepEqual(readdirSync('src/dialogue').sort(),Object.keys(lines).map(id=>id+'.mp3').sort())
  assert.equal(new Set(Object.values(script.cast).map(c=>c.voice_id)).size,7)
  for(const [id,{role,line,seconds}] of Object.entries(lines)){
    assert.ok(script.cast[role])
    assert.equal(role,script.lines[id].role)
    assert.equal(line,script.lines[id].line)
    assert.ok(seconds>0 && statSync('src/dialogue/'+id+'.mp3').size>seconds*11000)
  }
  for(const trial of trials) assert.equal(lines[trial.name.toLowerCase()].role,trial.name)
})
test('camera holds long enough for speech, retaining longer authored shots',()=>{
  assert.ok(shotDuration({voice:'challenge',seconds:3.6})>lead+lines.challenge.seconds)
  assert.equal(shotDuration({voice:'found',seconds:2.8}),2.8)
})
test('every character on screen follows the recorded syllables, and the narrator moves no lips',()=>{
  for(const [id,{seconds,role,mouth}] of Object.entries(lines)){
    assert.equal(mouthAt(id,0),0)
    assert.equal(mouthAt(id,lead+seconds+.02),0)
    const values=Array.from({length:Math.ceil(seconds*100)},(_,i)=>mouthAt(id,lead+i/100))
    assert.ok(values.every(v=>v>=0&&v<=1))
    if(role!=='Narrator'){
      assert.ok(Math.max(...values)>.5)
      assert.ok(Math.abs(mouth.length-25*seconds)<1.02)
    }else assert.equal(Math.max(...values),0)
  }
})

test('all score cues ship locally, with a separate theme for each warden',()=>{
  const cues=score.filter(t=>t.kind==='music')
  const names=cues.map(t=>t.name)
  assert.deepEqual(readdirSync('src/music').sort(),names.map(k=>k+'.mp3').sort())
  assert.deepEqual(fields.slice(0,3).map(field=>field.duel),['briar','rampart','mirage'])
  for(const id of ['menu','prologue','battle','king','rift','eclipse','totality','restored','victory','defeat',...fields.flatMap(f=>[f.music,f.duel])]){
    assert.ok(names.includes(id),id)
    assert.ok(statSync('src/music/'+id+'.mp3').size>60000,id)
  }
})
test('dialogue has a centred direct sound and a finite stereo tail',()=>{
  const impulse=new Float32Array(3200)
  impulse[0]=.6
  for(const role in script.cast){
    const output=space(impulse,role,32000)
    assert.ok(output.every(x=>Number.isFinite(x)&&Math.abs(x)<=.921))
    assert.equal(output[0],impulse[0])
    assert.equal(output[1],impulse[0])
    assert.ok(output.some((x,i)=>!(i%2)&&Math.abs(x-output[i+1])>.0001),role)
    assert.equal(Math.abs(output.at(-1)),0)
  }
})
