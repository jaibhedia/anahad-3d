import './cinema.css'
import art from './valley.jpg?inline'
import {cue} from './audio.js'
import {filmPlayer} from './films.js'
import {icon} from './icons.js'
import {sites,treasures} from './journey.js'

const $=selector=>document.querySelector(selector)
const sunSeal=`<svg class="sun-seal" aria-hidden="true" viewBox="-146 -30 292 60">
  <g fill="currentColor">
    ${[1,-1].map(x=>`<g transform="scale(${x} 1)">
      <path d="M30 0 37 -2 43 -1 124 0 43 1 37 2Z M41 0 46 -3 51 0 46 3Z M123 0 127 -2 131 0 127 2Z"/>
      <path d="M30 6 Q55 14 75 4 Q50 11 30 6Z"/>
    </g>`).join('')}
    ${Array.from({length:16},(_,i)=>`<path transform="rotate(${22.5*i})" d="M0 ${i%2?-22:-29} -2.45 -15 0 -12.5 2.45 -15Z"/>`).join('')}
    <circle r="11.6" fill="none" stroke="currentColor" stroke-width="1.3"/>
    <circle r="8.5"/><path fill="#a84e15" d="M0-6 3.7 0 0 6-3.7 0Z"/>
  </g>
</svg>`
const playIcon='<svg aria-hidden="true" viewBox="0 0 22 24"><path fill="currentColor" d="M4 2Q4 0 6 1L21 11Q22 12 21 13L6 23Q4 24 4 22Z"/></svg>'
const guideIcon='<svg aria-hidden="true" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M14 6Q8 2 2 3V19Q8 18 14 22Q20 18 26 19V3Q20 2 14 6V22M5 8L11 10M5 12L11 14M17 10L23 8M17 14L23 12"/></svg>'
const action=label=>`<button id="play" class="gilt"><span>${playIcon}${label}</span></button>`
const motes=Array.from({length:30},(_,i)=>`<i style="left:${(i*37)%100}%;bottom:${(i*19)%85}%;animation-delay:-${(i*2.23)%6}s;animation-duration:${5+i%5}s"></i>`).join('')

export function buildCinema(game,scene,ui,{stop,restart,revive,reduced}) {
  const theater=document.createElement('div')
  theater.id='theater'
  theater.innerHTML=`
    <div id="backdrop">
      <img src="${art}" alt="" draggable="false">
      <div class="fireflies">${motes}</div>
    </div>
    <div id="screen"></div>
    <div id="tools"></div>`
  $('#game').append(theater)
  const screen=$('#screen'),hud=$('#hud'),tools=$('#tools'),sound=$('#sound')
  if(document.fullscreenEnabled) {
    const full=document.createElement('button')
    full.id='fullscreen'
    full.className='round'
    function sync() {
      const exit=Boolean(document.fullscreenElement)
      full.title=exit?'Exit full screen':'Full screen'
      full.setAttribute('aria-label',full.title)
      full.innerHTML=`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">
        <path d="${exit?'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5':'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/>
      </svg>`
    }
    sync()
    full.onclick=async()=>{
      full.blur()
      try {
        if(document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {full.hidden=true}
    }
    document.addEventListener('fullscreenchange',sync)
    tools.append(full)
  }
  let kind='',film=null,clock=0
  function show(name,content,playingFilm=false) {
    stop()
    film=null
    kind=name
    theater.hidden=!kind
    hud.hidden=!!kind
    theater.dataset.screen=kind
    theater.classList.toggle('film',playingFilm)
    if(kind) tools.prepend(sound)
    else $('#hud nav').prepend(sound)
    screen.innerHTML=content
    screen.scrollTop=0
    $('#message').classList.remove('show')
    document.activeElement?.blur()
  }
  function enterGame() {
    show('','')
    scene.render(game,clock,0,false)
    ui.display(scene)
  }
  function begin() {
    restart()
    playFilm('intro')
  }
  function resume() {
    const retry=game.hero.hp===0
    enterGame()
    if(retry) revive()
  }
  function home(inProgress=false) {
    show('menu',`
      <main class="menu-pane">
        <h1 class="wordmark">
          ${sunSeal}
          <strong>VEER</strong>
          <span>The Sun Temple</span>
        </h1>
        <div class="menu-buttons">
          ${action(inProgress?'Continue':'Play')}
          <button class="sub-action" id="instructions">${guideIcon}How to play</button>
          ${inProgress?'<button class="sub-action" id="new-game">New game</button>':''}
        </div>
      </main>`)
    $('#play').onclick=inProgress?resume:begin
    $('#instructions').onclick=()=>{cue('lesson');ui.guide()}
    if(inProgress) $('#new-game').onclick=()=>ui.confirmRestart(begin)
  }
  function results(won) {
    const defeated=game.enemies.filter(e=>!e.boss&&!e.hp).length
    const stats=[['Shrines',game.completed,sites.length],['Demons',defeated,game.enemies.length-1],['Coins',game.coins.size,treasures.length]]
    show(won?'win':'dead',`
      <main class="menu-pane results">
        ${sunSeal}
        <div class="result-kicker">${won?'Level complete':'Take a breath'}</div>
        <h1>${won?'The valley is free!':'Try again, Veer!'}</h1>
        <div class="total">${icon('coin')} <strong>${game.score}</strong> points</div>
        <div class="tally">${stats.map(([label,n,max])=>`<div><b>${n} / ${max}</b>${label}</div>`).join('')}</div>
        <p>${won?'With the wisdom of all three shrines, you defeated the Shadow King!':'Your points and powers are safe. Dodge the red circles before a demon strikes.'}</p>
        <div class="menu-buttons">
          ${action(won?'Play again':game.completed?'Retry checkpoint':'Try again')}
          <button class="sub-action" id="to-menu">Main menu</button>
        </div>
      </main>`)
    $('#play').onclick=won?begin:resume
    $('#to-menu').onclick=()=>home(!won)
  }
  function finishFilm() {
    const last=kind
    scene.reset()
    if(last==='finale') results(true)
    else {
      enterGame()
      if(last==='battle') ui.notify('Dodge the red circle. Use your three powers!',3600)
    }
  }
  function playFilm(name) {
    scene.reset()
    show(name,`
      <div class="letterbox" aria-hidden="true"></div>
      <button id="skip">Skip <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4v16l12-8zM17 4h3v16h-3z"/></svg></button>
      <div id="caption" role="status"></div>
      <div id="film-track"><i></i></div>`,true)
    $('#skip').onclick=finishFilm
    const caption=$('#caption')
    film=filmPlayer(name,scene,reduced,(speaker,line)=>{
      caption.innerHTML=`<div><b>${speaker}</b><span>${line}</span></div>`
    })
    cue(name==='battle'?'charging':'dash')
    draw(0)
  }
  function draw(dt) {
    if(!film) return
    clock+=dt
    const state=film.advance(dt,innerWidth/innerHeight)
    if(!state) return finishFilm()
    $('#film-track i').style.transform='scaleX('+state.progress+')'
    scene.render(game,clock,Math.min(dt,.1),false,state.frame)
  }
  function keydown(e) {
    const code=e.code
    if(film) {
      if(['Escape','Space','Enter'].includes(code)) {
        e.preventDefault()
        if(!e.repeat) finishFilm()
      }
      return
    }
    if(code==='ArrowDown'||code==='ArrowUp') {
      e.preventDefault()
      const list=Array.from(screen.querySelectorAll('button'))
      const i=list.indexOf(document.activeElement)
      list[i<0?0:(i+(code==='ArrowDown'?1:-1)+list.length)%list.length].focus()
    } else if((code==='Enter'||code==='Space')&&!e.target.closest('button')) {
      e.preventDefault()
      if(!e.repeat) $('#play').click()
    }
  }
  return {get kind(){return kind},home,playFilm,results,draw,keydown}
}
