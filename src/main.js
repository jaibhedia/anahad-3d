import {inject} from '@vercel/analytics'
import {Capacitor} from '@capacitor/core'
import {App} from '@capacitor/app'
import {bindSound,cue,hold,listen,playMusic,chargeSound,silence} from './audio.js'
import './style.css'
import {loadCast} from './characters.js'
import {createScene} from './scene.js'
import {CHARGE_TIME,enterRealm,living,newGame,practiceGame,restartAtCheckpoint,restore,snapshot,update,usePower} from './battle.js'
import {distance,fields,rift,sites,treasures} from './journey.js'
import credits from './credits.json' with {type:'json'}
import {loadGame,saveGame,settings,remember} from './settings.js'
import {buildUI} from './interface.js'
import {buildCinema} from './cinema.js'

if(import.meta.env.PROD&&/^https?:$/.test(location.protocol)&&!Capacitor.isNativePlatform()) {
  if('serviceWorker' in navigator&&isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline install failed',error))
  }
  if(navigator.onLine&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1') inject()
}

const canvas=document.querySelector('#world')
const loading=document.querySelector('#loading')
const game=newGame(undefined,settings.level)
const keys=new Set(),stick={x:0,y:0}
let scene,ui,cinema,joystick,stickID,drag,attackHeld=false,attackPressed=false,dashPressed=false,elapsed=0,previous=0,lastLock=-5
let chargeHeld=false,chargeTap=false,blastHeld=false,blastTap=false,lastEmpty=-5
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function stop() {
  keys.clear()
  stick.x=stick.y=0
  if(joystick) joystick.firstElementChild.style.transform=''
  drag=stickID=null
  attackHeld=dashPressed=attackPressed=false
  chargeHeld=chargeTap=blastHeld=blastTap=false
  game.hero.charge=0;game.hero.beam=null
  silence()
}
function power(index) {
  if(!ui.paused && !game.won) usePower(game,index,onEvent)
}
const foeHeight={imp:1.9,brute:2.7,caster:2.5,king:3.6,grahan:4.2}
let started=false,footfall=0,side=1,pulse=0
const keep=()=>{if(started&&!game.won&&game.practice===null) {saveGame(snapshot(game));remember(game)}}
// Let the last blow and the fall play out before the screen changes.
let finaleIn=0,downIn=0,riftIn=0
function onEvent(type,value) {
  const h=game.hero,{fx}=scene
  cue(type,value)
  switch(type) {
    case 'message':ui.notify(value);break
    case 'locked':
      if(elapsed-lastLock>3) {
        ui.notify(game.restoration?'Return to the glowing shrine.':'Defeat the warden to free this shrine.')
        lastLock=elapsed
      }
      break
    case 'empty':if(elapsed-lastEmpty>1.4) {ui.notify('Out of prana! Sword hits refill it.',1100);lastEmpty=elapsed} ui.lowPrana();break
    case 'battle':cinema.playFilm('battle');break
    case 'ambush':ui.hideCard();break
    case 'fury':fx.wave(value,value.warden.color,6);fx.burst(value,value.warden.color,32);break
    case 'interrupted':fx.burst(h,0xf67870,14);ui.notify('Charge broken · Release and try again',1450);break
    case 'warden':ui.say(value.name.toLowerCase());break
    case 'spawn':fx.gate(value);break
    case 'swing':fx.swing(h,value);break
    case 'hit':
      fx.hit(value)
      ui.number(scene.project(value.e,foeHeight[value.e.type]*(value.e.scale||1)),value.damage,value.heavy?'heavy':['beam','wave'].includes(value.source)?'small':'')
      break
    case 'defeat':
      fx.defeat(value)
      if(game.won&&game.practice===null) {remember(game);saveGame(null)}
      if(game.won) finaleIn=1.7
      else if(value.boss) {riftIn=2.2;keep()}
      break
    case 'cleared':
      fx.restore(sites[value],h,value)
      ui.announce(true);ui.say(['roots','standing','truth'][value]);keep();break
    case 'hurt':
      fx.hurt(h)
      if(!reduced) ui.hurt()
      break
    case 'down':ui.quiet();downIn=1.5;break
    case 'block':fx.block(value,h);break
    case 'perfect':fx.perfect(value);ui.notify('Perfect dodge!',800);break
    case 'deflect':fx.deflect(value);break
    case 'dash':fx.dash(h);break
    case 'crash':fx.crash(value);break
    case 'slam':fx.slam(value,living(game).filter(e=>Math.hypot(e.x-h.x,e.z-h.z)<8.5));break
    case 'charged':fx.charged(h);break
    case 'release':fx.release(h);break
    case 'launch':fx.launch(value);break
    case 'blast':fx.blast(value);break
    case 'orb':case 'fizzle':case 'pop':fx.pop(value);break
    case 'smash':fx.smash(value);if(value.ripple) {fx.ripple(value);cue('ripple',value)} break
    case 'lash':fx.lash(value);break
    case 'roar':fx.roar(value);ui.notify(value.type==='grahan'?'Shadows answer his call!':'The Senapati calls for reinforcements!',1300);break
    case 'rain':fx.rain(value);break
    case 'meteor':fx.meteor(value);break
    case 'ray':fx.ray(value);break
    case 'volley':fx.volley(value);break
    case 'enrage':fx.enrage(value);ui.notify('The Eclipse burns with fury!',1900);break
    case 'enter':
      cinema.warp(()=>{enterRealm(game);scene.reset();keep();cinema.playFilm('eclipse')})
      break
    case 'stagger':fx.stagger(value);ui.notify('He is dazed! Strike now!',1500);break
    case 'invoke':fx.invoke(h);break
    case 'power':
      fx.power(value.i,h,value.struck)
      if(value.first) {keep();ui.notify('Mastery question ready in the journal',2600)}
      else ui.notify(sites[value.i].power+'!',930)
      break
    case 'pickup':fx.pickup(value,value.type==='heart'?0xff4a5a:0x4fe0ff);break
    case 'lesson':ui.lesson();break
    case 'treasure':
      fx.burst(treasures[value],0xffcb24)
      ui.notify('+10 points!',900)
      break
  }
}
function bindInput() {
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return
    if(ui.modal) {
      if(e.code==='KeyM'&&ui.kind==='journal') ui.close()
      return
    }
    if(e.code==='KeyV'&&!e.repeat) {document.querySelector('#sound').click();return}
    if(cinema.kind) return cinema.keydown(e)
    if(e.target.tagName==='BUTTON'&&(e.code==='Space'||e.code==='Enter')) return
    if(e.code==='Escape'||e.code==='KeyP') {e.preventDefault();ui.pause();return}
    if(e.code==='KeyM') {ui.map();return}
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault()
    if(e.repeat) return
    keys.add(e.code)
    if(e.code==='Space'||e.code==='KeyJ') attackPressed=true
    if(e.code==='KeyB'||e.code==='KeyK') blastTap=true
    if(e.code==='KeyF'||e.code==='KeyL') chargeTap=true
    if(e.key==='Shift') dashPressed=true
    if(e.code==='KeyR') scene.reset()
    if(['Digit1','Digit2','Digit3'].includes(e.code)) power(+e.key-1)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',stop)
  function background() {
    stop()
    keep()
    if(!ui.paused) ui.pause()
  }
  document.addEventListener('visibilitychange',()=>{
    previous=performance.now()
    if(document.hidden) background()
  })
  if(Capacitor.isNativePlatform()){
    App.addListener('appStateChange',({isActive})=>{
      previous=performance.now()
      if(!isActive) background()
    })
    if(Capacitor.getPlatform()==='android') App.addListener('backButton',()=>{
      if(ui.modal) return ui.close()
      if(!cinema.kind) return ui.pause()
      if(cinema.kind==='menu'||cinema.kind==='splash') return App.minimizeApp()
      document.querySelector('#back,#skip,#to-menu')?.click()
    })
  }
  window.addEventListener('pagehide',keep)
  canvas.addEventListener('pointerdown',e=>{
    if(ui.paused) return
    document.activeElement?.blur()
    if(e.button===2) {blastTap=blastHeld=true;return}
    if(drag) return
    drag={id:e.pointerId,start:e.clientX,x:e.clientX,moved:false}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return
    if(Math.abs(drag.start-e.clientX)>4) drag.moved=true
    if(drag.moved) scene.rotate((drag.x-e.clientX)*.006)
    drag.x=e.clientX
  })
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId||e.button===2) return
    if(!drag.moved) attackPressed=true
    drag=null
  })
  canvas.addEventListener('pointercancel',()=>drag=null)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  window.addEventListener('pointerup',e=>{if(e.button===2) blastHeld=false})
  const palm=document.querySelector('#blast')
  palm.onpointerdown=e=>{
    palm.setPointerCapture(e.pointerId)
    blastTap=blastHeld=true
  }
  palm.onlostpointercapture=()=>blastHeld=false
  palm.onclick=e=>{if(!e.detail) blastTap=true;palm.blur()}
  const charge=document.querySelector('#charge')
  charge.onpointerdown=e=>{
    charge.setPointerCapture(e.pointerId)
    chargeTap=chargeHeld=true
  }
  charge.onlostpointercapture=()=>chargeHeld=false
  charge.onclick=e=>{if(!e.detail) chargeTap=true;charge.blur()}
  const attack=document.querySelector('#attack')
  attack.onpointerdown=e=>{
    attack.setPointerCapture(e.pointerId);attackHeld=attackPressed=true
  }
  attack.onlostpointercapture=()=>attackHeld=false
  attack.onclick=e=>{if(!e.detail) attackPressed=true; attack.blur()}
  document.querySelector('#dash').onclick=()=>dashPressed=true
  joystick=document.querySelector('#joystick')
  function moveStick(e) {
    if(e.pointerId!==stickID) return
    const b=joystick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
    const max=b.width*.35,d=Math.max(max,Math.hypot(x,y))
    stick.x=x/d;stick.y=y/d
    joystick.firstElementChild.style.transform='translate('+stick.x*max+'px,'+stick.y*max+'px)'
  }
  joystick.onpointerdown=e=>{
    joystick.setPointerCapture(e.pointerId)
    stickID=e.pointerId;moveStick(e)
  }
  joystick.onpointermove=moveStick
  joystick.onlostpointercapture=()=>{
    stick.x=stick.y=0;stickID=null
    joystick.firstElementChild.style.transform=''
  }
}
function step(dt) {
  scene.rotate((keys.has('KeyQ')-keys.has('KeyE'))*dt*2)
  const horiz=stick.x+(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft'))
  const vert=stick.y+(keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp'))
  const len=Math.max(1,Math.hypot(horiz,vert)),c=Math.cos(scene.yaw),s=Math.sin(scene.yaw)
  const x=(horiz*c+vert*s)/len,z=(vert*c-horiz*s)/len
  const input={x,z,dash:dashPressed,tap:attackPressed,attack:attackHeld||keys.has('Space')||keys.has('KeyJ'),
    charge:chargeTap||chargeHeld||keys.has('KeyF')||keys.has('KeyL'),blastTap,blast:blastHeld||keys.has('KeyB')||keys.has('KeyK')}
  update(game,dt,input,scene.obstacles,onEvent)
  chargeTap=blastTap=attackPressed=dashPressed=false
  if(finaleIn>0&&(finaleIn-=dt)<=0) cinema.playFilm('finale')
  if(downIn>0&&(downIn-=dt)<=0) cinema.results(false)
  if(riftIn>0&&(riftIn-=dt)<=0) cinema.playFilm('rift')
  const h=game.hero,run=h.speed>4.4
  if(!h.act&&h.speed>.7) {
    footfall+=h.speed*game.dt
    if(footfall>=(run?1.75:.95)) {
      footfall-=run?1.75:.95
      cue('step',{stone:game.completed===1||game.completed===3,side,run})
      side=-side
    }
  } else footfall=.55
  if(h.hp===1&&(pulse-=dt)<=0) {pulse=1.05;cue('heart')}
  return game.dt
}
function tick(now) {
  const delta=Math.max(0,(now-previous)*.001)
  const dt=Math.min(.15,delta)
  previous=now
  if(cinema.kind&&!document.hidden) cinema.draw(delta)
  else if(!ui.paused) {
    let simulated=0
    const steps=Math.ceil(dt*60)||1
    for(let i=0;i<steps&&!ui.paused;i++) simulated+=step(dt/steps)
    elapsed+=dt
    if(!cinema.kind) {
      scene.render(game,elapsed,dt,null,simulated)
      ui.display(scene,dt)
    }
  }
  score()
  requestAnimationFrame(tick)
}
// Match the score and the held sounds to what is happening.
function score() {
  const h=game.hero,playing=!cinema.kind
  listen(h.x)
  if(playing&&!ui.modal) {
    const field=fields[game.completed],duel=game.enemies.some(e=>e.warden&&e.hp>0)
    playMusic(h.hp<=0||game.won?'':game.realm?(game.boss.phase>1?'totality':'eclipse'):game.battle?'king':game.portal?'rift':
      game.restoration?'restored':duel?field.duel:game.engaged?'battle':field.music)
  }
  if(ui.paused) {
    hold('portalloop',!ui.modal&&['menu','gallery'].includes(cinema.kind)?.075:0)
    return
  }
  const ray=game.enemies.some(e=>e.mark?.firing)
  chargeSound(Math.min(1,h.charge/CHARGE_TIME))
  hold('beamloop',h.beam?.on?.42:ray?.5:0,h.beam?.on?1:.62)
  hold('portalloop',game.portal?.open&&!game.realm?Math.max(0,.46*(1-distance(h,rift)/24)):0)
}
async function start() {
  const label=loading.querySelector('small'),bar=loading.querySelector('progress')
  loading.querySelector('p').textContent=[credits.studio,credits.client].filter(Boolean).join('   ·   ')
  let loaded=0
  const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  await loadCast(()=>bar.value=++loaded)
  label.textContent='Entering the valley'
  await paint()
  scene=createScene(canvas,game)
  bar.value=8
  label.textContent='Lighting the temples'
  await paint()
  function resetRun() {
    footfall=0;scene.reset();lastLock=lastEmpty=-5;finaleIn=downIn=riftIn=0;started=true
  }
  const actions={
    stop,power,reduced,screen:()=>cinema?.kind||'',home:()=>{keep();cinema.home(game.practice===null)},saved:loadGame,
    resumeSaved(){ restore(game,loadGame());resetRun() },
    practice(stage){Object.assign(game,practiceGame(stage,settings.level));resetRun()},
    // What each scene changes in the world, whether it is watched or skipped.
    filmDone(name){ if(name==='rift') {game.portal={open:true,t:0};game.enemies=[];Object.assign(game.hero,{x:0,z:-129,angle:0,act:null,lunge:null})} },
    crossing(){
      footfall=0
      scene.reset()
      scene.render(game,elapsed,0)
      ui.display(scene)
      ui.announce()
      cue('traverse')
      if(!reduced) canvas.animate([{opacity:.12},{opacity:1}],{duration:740,easing:'ease-out'})
    },
    celebrate:()=>{cue('unlock');keep();scene.reset();scene.fx.burst(game.hero,0xffcf19,40)},
    restart(){ Object.assign(game,newGame(undefined,settings.level));resetRun();remember(game);saveGame(null) },
    revive(){ restartAtCheckpoint(game);scene.reset();finaleIn=downIn=riftIn=0;ui.notify('Back on the trail!',1100) }
  }
  ui=buildUI(game,actions)
  cinema=buildCinema(game,scene,ui,actions)
  bindSound(document.querySelector('#sound'))
  bindInput()
  scene.warm(game)
  scene.render(game,0,0)
  ui.display(scene)
  cinema.splash()
  bar.value=9
  await paint()
  loading.remove()
  previous=performance.now()
  requestAnimationFrame(tick)
}
start().catch(error=>{
  console.error(error)
  loading.innerHTML='<div><strong>The valley could not load</strong>Open in a browser with WebGL 2 enabled, or reload to try again.</div>'
})
