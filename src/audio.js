import {settings,watch} from './settings.js'
// Vite embeds every recording, so the same mix works in the standalone game.
const url=files=>Object.fromEntries(Object.entries(files).map(([path,u])=>[path.split('/').pop().replace(/\.\w+$/,''),u]))
const effects=url(import.meta.glob('./sounds/*.wav',{eager:true,query:'?inline',import:'default'}))
const tracks=url(import.meta.glob('./music/*.mp3',{eager:true,query:'?inline',import:'default'}))
export const soundNames=Object.keys(effects)
const samples=new Map(),music=new Map(),latest=new Map(),loops=new Map(),playing=new Map()
const PAD=.25
// Bars in each loop at its tempo. The files carry a quarter second of themselves on both ends.
const length={menu:64*60/76,valley:64*60/118,battle:64*60/118,king:64*60/146,eclipse:128*60/158}
const level={menu:.66,valley:.8,battle:.56,king:.6,eclipse:.62}
let ctx,master,sfx,score,duck,echo,muted=false,scene='',tension=0,ear=0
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
    sfx=ctx.createGain();sfx.gain.value=settings.effects;sfx.connect(master)
    duck=ctx.createGain();score=ctx.createGain();score.gain.value=settings.music;score.connect(duck).connect(master)
    // A short synthetic hall ties the dry recordings together.
    const hall=ctx.createConvolver(),n=ctx.sampleRate*1.3|0,buf=ctx.createBuffer(2,n,ctx.sampleRate)
    for(let c=0;c<2;c++) {const d=buf.getChannelData(c);let y=0;for(let i=0;i<n;i++) {y+=.35*((Math.random()*2-1)-y);d[i]=y*Math.exp(-i/n*6)*Math.min(1,i/300)}}
    hall.buffer=buf;echo=ctx.createGain();echo.gain.value=.22;echo.connect(hall).connect(sfx)
    const load=(map,files)=>{for(const [name,u] of Object.entries(files)) map.set(name,fetch(u).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null))}
    load(samples,effects);load(music,tracks)
    if(scene) {const want=scene;scene='';playMusic(want)}
  }
  if(ctx.state==='suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{})
}
watch((key,value)=>{
  if(!ctx) return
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

// ------------------------------------------------------------------ the score
// The valley and battle tracks share every bar. They start together and only their levels move.
async function begin(name,gain,at) {
  const buffer=await music.get(name)
  if(!buffer) return null
  const source=ctx.createBufferSource(),g=ctx.createGain()
  source.buffer=buffer;source.loop=true;source.loopStart=PAD/2;source.loopEnd=PAD/2+length[name]
  g.gain.value=gain;source.connect(g).connect(score);source.start(at??ctx.currentTime+.05,PAD/2)
  return {source,g}
}
export async function playMusic(name) {
  if(name===scene) return
  scene=name
  if(!ctx) return
  const now=ctx.currentTime,old=[...playing.values()].flat()
  playing.clear()
  for(const {source,g} of old) {g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.35);source.stop(now+2)}
  if(!name) return
  const names=name==='valley'?['valley','battle']:[name]
  await Promise.all(names.map(n=>music.get(n)))
  if(scene!==name) return
  const at=ctx.currentTime+.08,parts=(await Promise.all(names.map(n=>begin(n,0,at)))).filter(Boolean)
  if(scene!==name) {for(const p of parts) p.source.stop();return}
  playing.set(name,parts)
  if(parts[0]) parts[0].g.gain.setTargetAtTime(level[name],at,old.length?.45:.15)
  tension=-1
}
// 0 is a quiet walk and 1 is a full fight.
export function setTension(value) {
  if(!ctx||scene!=='valley'||Math.abs(value-tension)<.05) return
  const parts=playing.get('valley')
  if(!parts?.[1]) return
  tension=value
  parts[1].g.gain.setTargetAtTime(level.battle*value,ctx.currentTime,value?.35:1.1)
  parts[0].g.gain.setTargetAtTime(level.valley*(1-.45*value),ctx.currentTime,.6)
}
export async function sting(name) {
  playMusic('')
  const buffer=ctx&&await music.get(name)
  if(!buffer) return
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffer;g.gain.value=.85;s.connect(g).connect(score);s.start(ctx.currentTime+.05)
  stats.played.set('music:'+name,1)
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
// Held sounds follow a level that the game sets every frame.
export function hold(name,volume,rate=1) {
  if(!ctx) return
  let l=loops.get(name)
  if(!l) {
    if(volume<=0) return
    loops.set(name,l={gain:ctx.createGain(),source:null,want:0});l.gain.gain.value=0;l.gain.connect(sfx)
    samples.get(name)?.then(buffer=>{if(!buffer) return;l.source=ctx.createBufferSource();l.source.buffer=buffer;l.source.loop=true;l.source.connect(l.gain);l.source.start();stats.played.set(name,1)})
  }
  if(l.want!==volume) {l.want=volume;l.gain.gain.setTargetAtTime(volume,ctx.currentTime,volume?.05:.09)}
  if(l.source) l.source.playbackRate.value=rate
}
export function silence() {for(const name of loops.keys()) hold(name,0)}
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
    case 'charging':play('chargeup',.42);break
    case 'charged':play('ready',.5);play('thunder',.2,1.7);break
    case 'release':play('cutC',.55,.85);play('effortB',.36,vary());break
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
    case 'step':play(any('stepA','stepB'),value?.stone?.2:.15,(value?.stone?1.35:1)*vary(.88,1.12),0,0,value?.stone?.6:.15);break
    case 'treasure':play('coins',.6);play('right',.16,1.5);break
    case 'pickup':play('coins',.3,1.4);play(value.type==='heart'?'heal':'ready',.26,1.4);break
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
    case 'enrage':play('grahanRoar',.9,.85);play('quake',.8,.8);dip(.2,1.4);break
    case 'shatter':play('thunder',.45,.7);play('sunburst',.6,.8);play('quake',.5,.7);play('explode',.65,.6,1.6);dip(.15,2.4);break
    case 'gaterise':play('portalopen',.95);play('quake',.5,.7);dip(.4,2);break
    case 'enter':play('warp',.9);dip(.2,1.6);break
    case 'heart':play('heart',.5);break
    case 'uimove':play('uimove',.3);break
    case 'uiok':play('uiok',.42);break
    case 'uiback':play('uiback',.4);break
    case 'title':play('gong',.34);play('sunburst',.14,.8);break
  }
}
