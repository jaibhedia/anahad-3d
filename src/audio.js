// Vite embeds these short CC0 recordings so the same mix works in the standalone game.
const files=import.meta.glob('./sounds/*.wav',{eager:true,query:'?inline',import:'default'})
const samples=new Map()
const latest=new Map()
let ctx,bus,muted=false

function unlock() {
  const AudioEngine=window.AudioContext||window.webkitAudioContext
  if(!AudioEngine) return
  if(!ctx) {
    ctx=new AudioEngine({latencyHint:'interactive'})
    bus=ctx.createGain()
    bus.gain.value=muted?0:.72
    bus.connect(ctx.destination)
    for(const [path,url] of Object.entries(files)) {
      const name=path.split('/').pop().slice(0,-4)
      samples.set(name,fetch(url).then(r=>r.arrayBuffer()).then(buf=>ctx.decodeAudioData(buf)).catch(()=>null))
    }
  }
  if(ctx.state==='suspended'||ctx.state==='interrupted') ctx.resume().catch(()=>{})
}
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
    if(bus) bus.gain.setTargetAtTime(muted?0:.72,ctx.currentTime,.012)
    if(!muted) play('coins',.55)
    update()
    button.blur()
  }
}

async function play(name,level,rate=1,delay=0) {
  if(!ctx||muted||document.hidden) return
  const start=ctx.currentTime
  if(start-(latest.get(name)??-1)<.066) return
  latest.set(name,start)
  const buffer=await samples.get(name)
  if(!buffer||muted||ctx.currentTime-start>.2) return
  const sample=ctx.createBufferSource(),gain=ctx.createGain()
  sample.buffer=buffer
  sample.playbackRate.value=rate
  gain.gain.value=level
  sample.connect(gain).connect(bus)
  sample.start(ctx.currentTime+delay)
}

export function cue(event,value) {
  switch(event) {
    case 'swing':play(['slash','return','rush','slash'][value],.68,[1.05,1.1,.95,.78][value]);if(value===3) play('rush',.4,.8,.12);break
    case 'hit':
      if(value.source==='beam') {play('impact',.22,1.7);break}
      if(value.heavy) {play('thud',.62,1.05);play('impact',.55,.78);play('clang',.34,.8)}
      else {play('impact',.55,1.1+Math.random()*.25);play('clang',.32,.95+Math.random()*.3)}
      break
    case 'spawn':play('field',.26,.7);break
    case 'ambush':play('field',.4,.55);play('chop',.25,.6);break
    case 'cleared':play('magic',.4,1.15);break
    case 'cast':play('field',.3,1.7);break
    case 'launch':play('beam',.42,1.25);play('rush',.4,1.1);break
    case 'blast':play('thud',.6,1.05);play('zap',.34,1.35);break
    case 'gather':play('field',.42,1.05);break
    case 'beam':play('beam',.6,.72);play('field',.35,1.3);play('zap',.3,.8);break
    case 'beamend':play('rush',.25,.7);break
    case 'empty':play('chop',.2,1.7);break
    case 'charging':play('field',.3,.83);play('zap',.16,1.35);break
    case 'charged':play('zap',.4,1.5);play('clang',.4,1.5);break
    case 'release':play('slash',.6,.8);play('rush',.45,.9);break
    case 'crash':play('zap',.42,1.2);play('thud',.55);break
    case 'slam':
      play('zap',.62,.8)
      play('thud',.85,.62)
      play('chop',.42,.7,.05)
      play('impact',.45,.55,.09)
      break
    case 'switch':play('clang',.39,1.4);break
    case 'thunder':play('zap',.39,1.26);play('thud',.4);break
    case 'storm':play('zap',.54,.87);play('thud',.7,.68,.038);play('impact',.35,.6,.21);break
    case 'dash':play('rush',.58,1.18);break
    case 'perfect':play('magic',.5,1.5);play('return',.3,.6);break
    case 'deflect':play('clang',.7,1.25);play('zap',.25,1.7);break
    case 'block':play('clang',.5,.7);play('thud',.35,1.3);break
    case 'orb':play('magic',.28,.62);break
    case 'pop':play('field',.2,1.8);break
    case 'smash':play('chop',.55,value.boss?.6:.82);play('thud',.5,value.boss?.7:1);break
    case 'lash':play('return',.34,value.type==='imp'?1.4:.65);break
    case 'roar':play('field',.5,.45);play('chop',.4,.45);break
    case 'stagger':play('clang',.6,.6);play('magic',.35,.8);break
    case 'hurt':play('impact',.6,.73);break
    case 'defeat':play('coins',.42);play('field',.24,.6);if(value.boss) play('magic',.63);break
    case 'treasure':play('coins',.75);break
    case 'pickup':play('coins',.4,1.4);if(value.type==='heart') play('magic',.3,1.3);break
    case 'lesson':play('page',.65);break
    case 'unlock':play('magic',.55);break
    case 'invoke':play('rush',.4,.75);break
    case 'power':
      play(['magic','field','zap'][value.i],value.i===1?.45:.6)
      if(value.i===1) play('thud',.6,.7)
      if(value.i===2) {play('thud',.8,.66);play('magic',.4,.9)}
      break
  }
}
