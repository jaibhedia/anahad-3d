import {bindSound,cue} from './audio.js'
import './style.css'
import {loadCast} from './characters.js'
import {createScene} from './scene.js'
import {newGame,restartAtCheckpoint,update,usePower,guards,sites,treasures,WAVE_COUNT} from './journey.js'
import {buildUI} from './interface.js'
import {buildCinema} from './cinema.js'

const canvas=document.querySelector('#world')
const loading=document.querySelector('#loading')
const game=newGame()
const keys=new Set(),stick={x:0,y:0}
let scene,ui,cinema,joystick,stickID,drag,attackHeld=false,attackPressed=false,dashPressed=false,elapsed=0,previous=0,lastLock=-5
let chargeHeld=false,chargeTap=false,swap=false,blast=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function stop() {
  keys.clear()
  stick.x=stick.y=0
  if(joystick) joystick.firstElementChild.style.transform=''
  drag=stickID=null
  attackHeld=dashPressed=attackPressed=false
  chargeHeld=chargeTap=swap=blast=false
  game.hero.charge=0
}
function power(index) {
  if(!ui.paused && !game.won) usePower(game,index,onEvent)
}
function onEvent(type,value) {
  const h=game.hero
  cue(type,value)
  switch(type) {
    case 'message':ui.notify(value);break
    case 'locked':
      if(elapsed-lastLock>3) {
        ui.notify('Complete the three shrines to enter the temple.')
        lastLock=elapsed
      }
      break
    case 'battle':
      cinema.playFilm('battle')
      break
    case 'hurt':
      if(!reduced) ui.hurt()
      if(h.hp===0) cinema.results(false)
      break
    case 'defeat':
      scene.burst(value,0xffce25,32)
      if(game.won) cinema.playFilm('finale')
      else if(guards(game).length===0 && game.wave===WAVE_COUNT-1 && game.completed<3) ui.notify('+20 points! Head to the '+sites[game.completed].name+'.')
      else ui.notify('+20 points!',950)
      break
    case 'charging':break
    case 'storm':scene.combat.storm(h,value);scene.wave(h,0xffdf16,8+12*value.power);break
    case 'switch':ui.notify(value==='beam'?'Power beam ready!':'Sword ready!',850);break
    case 'blast':scene.combat.blast(value);scene.wave(value,0xc486ff,5.3);break
    case 'incoming':ui.notify('Wave '+value+' at the glowing gates!',1350);break
    case 'spawn':scene.burst(value,0xc079ff,13);break
    case 'wave':ui.notify('Wave '+value+' of '+WAVE_COUNT,900);break
    case 'lesson':ui.lesson();break
    case 'treasure':
      scene.burst(treasures[value],0xffcb24)
      ui.notify('+10 points!',900)
      break
    case 'dash':scene.combat.dash(h);break
    case 'thunder':scene.combat.thunder(value);break
    case 'smash':scene.wave(value,0xf84939,value.boss?5.4:2.6);break
    case 'power':{
      if(game.won) break
      const color=[0x86fd68,0x6afaff,0xffda29][value]
      if(value===2) scene.combat.solar(h,game.enemies.filter(e=>e.hit>0&&e.hp>0))
      scene.burst(h,color,36,4);scene.wave(h,color,[3,10,24][value])
      if(!game.won) ui.notify(sites[value].power+'!',930)
      break
    }
    case 'hit':scene.combat.impact(value,h.combo);break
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
    if(e.code==='Space') attackPressed=true
    if(e.code==='KeyX') swap=true
    if(e.code==='KeyB') blast=true
    if(e.code==='KeyF') chargeTap=true
    if(e.key==='Shift') dashPressed=true
    if(e.code==='KeyR') scene.reset()
    if(['Digit1','Digit2','Digit3'].includes(e.code)) power(+e.key-1)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',()=>{
    previous=performance.now()
    if(document.hidden && !ui.paused) ui.pause()
  })
  canvas.addEventListener('pointerdown',e=>{
    if(drag||ui.paused) return
    document.activeElement?.blur()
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
    if(drag?.id!==e.pointerId) return
    if(!drag.moved) attackPressed=true
    drag=null
  })
  canvas.addEventListener('pointercancel',()=>drag=null)
  document.querySelector('#swap').onclick=e=>{swap=true;e.currentTarget.blur()}
  document.querySelector('#blast').onclick=e=>{blast=true;e.currentTarget.blur()}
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
  const input={x,z,swap,blast,charge:chargeTap||chargeHeld||keys.has('KeyF'),dash:dashPressed,tap:attackPressed,attack:attackPressed||attackHeld||keys.has('Space')}
  update(game,dt,input,scene.obstacles,onEvent)
  chargeTap=swap=blast=false
  attackPressed=dashPressed=false
  return Math.hypot(x,z)>.04
}
function tick(now) {
  const delta=Math.max(0,(now-previous)*.001)
  const dt=Math.min(.15,delta)
  previous=now
  if(cinema.kind&&!ui.modal&&!document.hidden) cinema.draw(delta)
  else if(!ui.paused) {
    let running=false
    const steps=Math.ceil(dt*60)||1
    for(let i=0;i<steps&&!ui.paused;i++) running=step(dt/steps)
    elapsed+=dt
    if(!cinema.kind) {
      scene.render(game,elapsed,dt,running)
      ui.display(scene)
    }
  }
  requestAnimationFrame(tick)
}
async function start() {
  await loadCast()
  scene=createScene(canvas,game)
  const actions={
    stop,power,reduced,screen:()=>cinema?.kind||'',home:()=>cinema.home(true),
    celebrate:()=>{cue('unlock');scene.reset();scene.burst(game.hero,0xffcf19,33)},
    restart(){ Object.assign(game,newGame());scene.reset();lastLock=-5 },
    revive(){ restartAtCheckpoint(game);scene.reset();ui.notify('Back on the trail!',1100) }
  }
  ui=buildUI(game,actions)
  cinema=buildCinema(game,scene,ui,actions)
  bindSound(document.querySelector('#sound'))
  bindInput()
  scene.render(game,0,0,false)
  ui.display(scene)
  cinema.home()
  loading.remove()
  previous=performance.now()
  requestAnimationFrame(tick)
}
start().catch(error=>{
  console.error(error)
  loading.innerHTML='<div><strong>The valley could not load</strong>Open in a browser with WebGL 2 enabled, or reload to try again.</div>'
})
