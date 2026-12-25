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
    case 'swing':play(['slash','return','rush'][value],.68,value===2?.85:1);break
    case 'hit':play('impact',.51,value.boss?.81:1.21);play('clang',.38);break
    case 'beam':play('beam',.34,1.18);break
    case 'cast':play('field',.32,1.63);break
    case 'launch':play('rush',.53,.91);break
    case 'release':play('slash',.48,.9);break
    case 'blast':play('field',.43,1.45);play('thud',.49);break
    case 'switch':play('clang',.39,1.4);break
    case 'charging':play('field',.27,.83);play('zap',.18,1.35);break
    case 'storm':
      play('zap',.54,.87)
      play('thud',.7,.68,.038)
      play('chop',.39,.74,.115)
      play('impact',.35,.6,.21)
      break
    case 'wave':play('field',.23,1.3);break
    case 'thunder':play('zap',.39,1.26);play('thud',.4);break
    case 'dash':play('rush',.58,1.18);break
    case 'smash':play('chop',.49,value.boss?.63:.86);break
    case 'hurt':play('impact',.6,.73);break
    case 'defeat':play('coins',.55);if(value.boss) play('magic',.63);break
    case 'treasure':play('coins',.75);break
    case 'lesson':play('page',.65);break
    case 'unlock':play('magic',.55);break
    case 'power':
      play(['magic','field','zap'][value],value===1?.32:.53)
      if(value===2) play('thud',.64,.83)
      break
  }
}
