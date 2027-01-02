import {lead} from './dialogue.js'
import {settings,watch} from './settings.js'
// Vite supplies local URLs on mobile and embeds the same recordings in the standalone game.
const url=files=>Object.fromEntries(Object.entries(files).map(([path,u])=>[path.split('/').pop().replace(/\.\w+$/,''),u]))
const effects=url(import.meta.glob('./sounds/*.wav',{eager:true,query:'?url',import:'default'}))
const tracks=url(import.meta.glob('./music/*.mp3',{eager:true,query:'?url',import:'default'}))
const dialogueFiles=url(import.meta.glob('./dialogue/*.mp3',{eager:true,query:'?url',import:'default'}))
export const soundNames=Object.keys(effects)
const samples=new Map(),music=new Map(),latest=new Map(),loops=new Map()
let ctx,master,bed,voiceBus,sfx,score,duck,scoreBed,presence,echo,muted=false,scene='',ear=0
let current,transition=0,chargeVoice,chargeId=0
const load=u=>fetch(u).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null)
export const stats={played:new Map()}

function unlock() {
  const AudioEngine=window.AudioContext||window.webkitAudioContext
  if(!AudioEngine) return
  if(!ctx) {
    ctx=new AudioEngine({latencyHint:'interactive'})
    master=ctx.createGain();master.gain.value=muted?0:1
    const limit=ctx.createDynamicsCompressor()
    Object.assign(limit.threshold,{value:-9});limit.knee.value=8;limit.ratio.value=9;limit.attack.value=.003;limit.release.value=.16
    master.connect(limit).connect(ctx.destination)
    bed=ctx.createGain();bed.connect(master)
    voiceBus=ctx.createGain();voiceBus.gain.value=settings.voice;voiceBus.connect(master)
    sfx=ctx.createGain();sfx.gain.value=settings.effects;sfx.connect(bed)
    duck=ctx.createGain();score=ctx.createGain();score.gain.value=settings.music
    scoreBed=ctx.createGain()
    presence=ctx.createBiquadFilter();presence.type='peaking'
    presence.frequency.value=1800;presence.Q.value=.74;presence.gain.value=0
    score.connect(duck).connect(presence).connect(scoreBed).connect(master)
    // A quiet early reflection of the recorded effect on the courtyard walls.
    const wall=ctx.createDelay(.1)
    wall.delayTime.value=.076
    echo=ctx.createGain();echo.gain.value=.22;echo.connect(wall).connect(sfx)
    if(settings.voice) recording('theft')
    for(const [name,u] of Object.entries(effects)) samples.set(name,load(u))
    if(scene) {const want=scene;scene='';playMusic(want)}
  }
  if(ctx.state==='suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{})
}
watch((key,value)=>{
  if(!ctx) return
  if(key==='voice') voiceBus.gain.setTargetAtTime(value,ctx.currentTime,.025)
  if(key==='music') score.gain.setTargetAtTime(value,ctx.currentTime,.04)
  if(key==='effects') {sfx.gain.setTargetAtTime(value,ctx.currentTime,.04);play('uiok',.5)}
})
document.addEventListener('visibilitychange',()=>{if(ctx) document.hidden?ctx.suspend():ctx.resume()})
export function bindSound(button) {
  for(const type of ['keydown','pointerdown','touchend']) window.addEventListener(type,unlock,{capture:true,passive:true})
  const update=()=>{
    const text=muted?'Turn sound on':'Mute sounds'
    button.setAttribute('aria-label',text)
    button.title=text+' (V)'
    button.classList.toggle('muted',muted)
  }
  update()
  button.onclick=()=>{
    unlock()
    muted=!muted
    if(master) master.gain.setTargetAtTime(muted?0:1,ctx.currentTime,.012)
    if(!muted) play('uiok',.6)
    update()
    button.blur()
  }
}

// One speaker at a time. A skip or a new scene also invalidates unfinished decodes.
const speech=new Map()
let lineToken=0,speaking
function recording(id) {
  if(!speech.has(id)) {
    if(speech.size>=5) speech.delete(speech.keys().next().value)
    speech.set(id,load(dialogueFiles[id]))
  }
  return speech.get(id)
}
// Give speech space in the middle of the orchestra while preserving its bass,
// and pull back the sharper attacks and enemy cries more strongly.
function mixDialogue(active) {
  const now=ctx.currentTime,fade=active?.045:.23
  bed.gain.setTargetAtTime(active?.32:1,now,fade)
  scoreBed.gain.setTargetAtTime(active?.62:1,now,fade)
  presence.gain.setTargetAtTime(active?-3.8:0,now,fade)
}
export function stopDialogue() {
  lineToken++
  if(!speaking) return
  const now=ctx.currentTime
  speaking.gain.gain.setTargetAtTime(0,now,.009)
  speaking.source.stop(now+.045)
  speaking=null
  mixDialogue(false)
}
export async function speak(id,delay=lead) {
  stopDialogue()
  if(!ctx||!settings.voice||document.hidden||!dialogueFiles[id]) return
  const token=lineToken,start=ctx.currentTime+delay
  const buffer=await recording(id)
  if(token!==lineToken||!buffer) return
  const now=ctx.currentTime,offset=Math.max(0,now-start)
  if(offset>=buffer.duration) return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer
  source.connect(gain).connect(voiceBus)
  speaking={source,gain}
  mixDialogue(true)
  source.onended=()=>{
    gain.disconnect()
    if(speaking?.source===source) {
      speaking=null
      mixDialogue(false)
    }
  }
  source.start(Math.max(now,start),offset)
  stats.played.set('voice:'+id,(stats.played.get('voice:'+id)||0)+1)
}

// ------------------------------------------------------------------ the score
// Decode only two recent pieces. A pending decode must never override a
// later transition (for example, skipping both intro shots on a phone).
function track(name) {
  if(!music.has(name)) {
    if(music.size>=2) music.delete(music.keys().next().value)
    music.set(name,load(tracks[name]))
  }
  return music.get(name)
}
export async function playMusic(name) {
  if(name&&!tracks[name]) throw new Error('Missing score cue '+name)
  if(name===scene) return
  scene=name
  const id=++transition
  if(!ctx) return
  const buffer=name&&await track(name)
  if(id!==transition) return
  const now=ctx.currentTime,sting=name==='victory'||name==='defeat',impact=sting||name==='totality'||name==='prologue'
  if(current) {
    current.gain.gain.setTargetAtTime(0,now,impact?.065:.23)
    current.source.stop(now+(impact?.42:1.35))
    current=null
  }
  if(!buffer) return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer;source.loop=!sting&&name!=='prologue'
  gain.gain.value=0
  const level={menu:.77,prologue:.74,battle:.58,king:.71,rift:.76,eclipse:.73,totality:.8,victory:.84,defeat:.78}[name]??.66
  gain.gain.setTargetAtTime(level,now,impact?.028:.23)
  source.connect(gain).connect(score)
  current={source,gain}
  source.onended=()=>{if(current?.source===source) current=null;gain.disconnect()}
  source.start(now)
  stats.played.set('music:'+name,(stats.played.get('music:'+name)||0)+1)
}

// ------------------------------------------------------------------ effects
async function play(name,volume,rate=1,delay=0,pan=0,wet=.3) {
  if(!ctx||muted||document.hidden) return
  const start=ctx.currentTime
  if(start-(latest.get(name)??-1)<.05) return
  latest.set(name,start)
  const buffer=await samples.get(name)
  if(!buffer||muted||ctx.currentTime-start>.2) return
  stats.played.set(name,(stats.played.get(name)||0)+1)
  const sample=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner(),send=ctx.createGain()
  sample.buffer=buffer
  sample.playbackRate.value=rate
  gain.gain.value=volume;side.pan.value=Math.max(-.8,Math.min(.8,pan));send.gain.value=wet
  sample.connect(gain).connect(side).connect(sfx);side.connect(send).connect(echo)
  sample.start(ctx.currentTime+delay)
}
// Dip the score under the biggest moments.
function dip(depth=.45,time=.5) {
  if(!ctx) return
  const now=ctx.currentTime
  duck.gain.cancelScheduledValues(now);duck.gain.setTargetAtTime(depth,now,.03);duck.gain.setTargetAtTime(1,now+time,.35)
}
// The rise is a cancellable one-shot. The hum under it sustains at full
// charge, then falls away on a hit, release, dodge, cutscene or pause.
export function chargeSound(amount) {
  hold('chargehold',amount>0?.10+amount*.22:0,.64+amount*.39)
  if(amount<=0&&chargeVoice) {
    ++chargeId
    const voice=chargeVoice
    chargeVoice=null
    if(voice.source) {
      voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.014)
      voice.source.stop(ctx.currentTime+.08)
    }
  }
}
async function rise() {
  if(!ctx||document.hidden) return
  chargeSound(0)
  const id=++chargeId,at=ctx.currentTime
  chargeVoice={}
  const buffer=await samples.get('chargeup')
  const elapsed=ctx.currentTime-at
  if(!buffer||id!==chargeId||elapsed>=buffer.duration) return
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer;gain.gain.value=.56
  source.connect(gain).connect(sfx)
  source.start(ctx.currentTime,elapsed)
  chargeVoice={source,gain}
  stats.played.set('chargeup',(stats.played.get('chargeup')||0)+1)
}
export function hold(name,volume,rate=1) {
  if(!ctx) return
  let l=loops.get(name)
  if(!l) {
    if(volume<=0) return
    l={gain:ctx.createGain(),source:null,want:0,rate}
    loops.set(name,l)
    l.gain.gain.value=0;l.gain.connect(sfx)
    const take=samples.get(name)
    take?.then(buffer=>{
      if(!buffer||loops.get(name)!==l) return
      l.source=ctx.createBufferSource()
      l.source.buffer=buffer;l.source.loop=true
      l.source.playbackRate.value=l.rate
      l.source.connect(l.gain);l.source.start()
      stats.played.set(name,(stats.played.get(name)||0)+1)
    })
  }
  if(!volume) {
    loops.delete(name)
    l.gain.gain.setTargetAtTime(0,ctx.currentTime,.023)
    if(l.source) {
      l.source.onended=()=>l.gain.disconnect()
      l.source.stop(ctx.currentTime+.14)
    } else l.gain.disconnect()
    return
  }
  if(Math.abs(l.want-volume)>.002) {
    l.want=volume;l.gain.gain.setTargetAtTime(volume,ctx.currentTime,.05)
  }
  if(l.rate!==rate) {
    l.rate=rate
    l.source?.playbackRate.setTargetAtTime(rate,ctx.currentTime,.035)
  }
}
export function silence() {chargeSound(0);for(const name of loops.keys()) hold(name,0)}
export function listen(x) {ear=x}

const any=(...list)=>list[Math.floor(Math.random()*list.length)],vary=(a=.92,b=1.08)=>a+Math.random()*(b-a)
const voices={imp:['impA',.34],brute:['bruteA',.5],caster:['casterA',.42],king:['kingRoar',.4],grahan:['grahanRoar',.34]}
export function cue(event,value) {
  const spot=value?.e||value,pan=typeof spot?.x==='number'?(spot.x-ear)/11:0
  const say=(name,volume,rate=1,delay=0,wet)=>play(name,volume,rate,delay,pan,wet)
  switch(event) {
    case 'swing':
      say(['cutA','cutB','cutC','cutA'][value],.5,[1.05,1.12,1,.72][value]*vary());say(['slash','return','rush','slash'][value],.36,[1.05,1.1,.95,.78][value])
      if(value===3) play('effortB',.34,vary());else if(value===1) play('effortA',.22,vary(1,1.12))
      break
    case 'hit':
      if(value.source==='beam') {say('impact',.2,1.7);break}
      if(value.source==='wave') {say('orbpop',.2,1.6);say('smack',.25,1.3);break}
      if(value.heavy) {say('crunch',.62,vary());say('clang',.26,.8);dip(.7,.12)}
      else {say('smack',.55,vary(.9,1.2));say('clang',.18,vary(.95,1.25))}
      break
    case 'windup':{const [name,volume]=voices[value.type];say(name==='impA'?any('impA','impB'):name,volume,vary(.92,1.1));}if(value.move==='ray') {play('chargeup',.6,.8)} break
    case 'spawn':say('gate',.42,vary());break
    case 'ambush':play('kingRoar',.16,1.25);play('quake',.22,1.3);break
    case 'cleared':play('right',.5,.75);play('magic',.3,1.15);break
    case 'cast':play('field',.22,1.7);break
    case 'launch':play('shoot',.5,vary());break
    case 'blast':say('explode',.6,vary(1,1.15));say('zap',.2,1.35);break
    case 'gather':play('chargeup',.5,1.9);break
    case 'beam':play('thunder',.36,1.3);play('shoot',.4,.6);dip(.6,.5);break
    case 'beamend':play('rush',.25,.7);break
    case 'empty':play('wrong',.3,1.3);break
    case 'charging':rise();break
    case 'interrupted':chargeSound(0);play('chargefail',.63,.87);break
    case 'warden':play('gong',.44,.83);dip(.67,.44);break
    case 'fury':say('quake',.42,1.22);break
    case 'charged':play('ready',.5);play('thunder',.2,1.7);break
    case 'release':chargeSound(0);play('cutC',.55,.85);play('effortB',.36,vary());break
    case 'wave':play('cutB',.24,1.7);play('magic',.10,1.9);break
    case 'crash':say('thunder',.44,1.15);say('explode',.4,1.2);dip(.65,.25);break
    case 'slam':play('thunder',.7,.85);play('quake',.8);play('thud',.5,.7);play('crunch',.5,.7);dip(.3,.8);break
    case 'switch':play('clang',.39,1.4);break
    case 'thunder':play('thunder',.6);break
    case 'storm':play('thunder',.65,.9);play('quake',.45,1.1);break
    case 'dash':play('rush',.5,1.18);play('cutA',.26,1.5);break
    case 'perfect':play('ready',.42,1.3);play('warp',.18,1.8);dip(.35,.5);break
    case 'deflect':say('parry',.6,vary());break
    case 'block':say('parry',.32,.62);say('stone',.35,1.4);break
    case 'orb':say('orbfire',.36,vary());break
    case 'fizzle':case 'pop':say('orbpop',.32,vary());break
    case 'smash':say(value.boss?'quake':'explode',value.boss?.72:.5,value.boss?1:.8);say('stone',.3,1.1);say('chop',.3,.8);break
    case 'lash':say('cutB',.34,value.type==='imp'?1.3:.6);break
    case 'roar':say('kingRoar',.6,value.type==='grahan'?.8:1);break
    case 'stagger':say('gong',.45,1.5);say('crunch',.5,.6);break
    case 'hurt':play('crunch',.42,1.25);play('hurtA',.5,vary());break
    case 'down':play('gong',.5);play('hurtA',.5,.8);break
    case 'defeat':
      say(value.type==='brute'?'bruteDie':value.type==='caster'?'casterA':'impDie',value.boss?0:.38,value.type==='caster'?.7:vary());say('gate',.24,1.5);play('coins',.26)
      if(value.boss) {play(value.type==='grahan'?'grahanRoar':'kingRoar',.75,.78);play('quake',.6,.8);dip(.2,1.6)}
      break
    case 'step':play(value.stone?'stepB':'stepA',value.run?.41:.30,vary(.91,1.11),0,value.side*.14,value.stone?.56:.14);break
    case 'treasure':play('coins',.6);play('right',.16,1.5);break
    case 'pickup':play('coins',.3,1.4);play(value.type==='heart'?'heal':'ready',.26,1.4);break
    case 'bell':play('gong',.58,1.07);break
    case 'lesson':play('page',.65);play('gong',.12,2);break
    case 'right':play('right',.6);break
    case 'wrong':play('wrong',.45);break
    case 'unlock':play('heal',.6);play('sunburst',.24,1.2);break
    case 'invoke':play('chargeup',.3,2.4);break
    case 'power':play(['heal','stone','sunburst'][value.i],[.75,.75,.85][value.i]);if(value.i===2) {play('quake',.5);dip(.3,1)} break
    // the Eclipse
    case 'ripple':say('quake',.4,1.3);break
    case 'rain':play('grahanRoar',.34,1.2);play('warp',.26,1.3);break
    case 'meteor':say('explode',.5,vary(.8,.95));break
    case 'ray':play('sunburst',.6,.7);play('beam',.5,.5);dip(.55,.6);break
    case 'volley':play('orbfire',.5,.6);play('gate',.4,.8);break
    case 'enrage':play('grahanRoar',.68,1);play('quake',.6,.8);dip(.52,.42);break
    case 'shatter':play('thunder',.45,.7);play('sunburst',.6,.8);play('quake',.5,.7);play('explode',.65,.6,1.6);dip(.42,.95);break
    case 'gaterise':play('portalopen',.95);play('quake',.5,.7);dip(.4,2);break
    case 'traverse':play('traverse',.54,1.1);dip(.64,.45);break
    case 'enter':play('warp',.65);play('traverse',.68,.9,.43);dip(.25,1.2);break
    case 'heart':play('heart',.5);break
    case 'uimove':play('uimove',.3);break
    case 'uiok':play('uiok',.42);break
    case 'uiback':play('uiback',.4);break
    case 'title':play('gong',.34);play('sunburst',.14,.8);break
  }
}
