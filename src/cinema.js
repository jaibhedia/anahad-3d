import './cinema.css'
import art from './valley.jpg?inline'
import {cue,playMusic,sting} from './audio.js'
import {filmPlayer,menuShot,roster} from './films.js'
import {icon} from './icons.js'
import {arena,realm,sites,treasures} from './journey.js'
import {levels,rank,totalDemons} from './battle.js'
import {change,loadBest,saveBest,settings} from './settings.js'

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
const motes=Array.from({length:30},(_,i)=>`<i style="left:${(i*37)%100}%;bottom:${(i*19)%85}%;animation-delay:-${(i*2.23)%6}s;animation-duration:${5+i%5}s"></i>`).join('')
const wordmark=`<h1 class="wordmark">${sunSeal}<strong>VEER</strong><span>The Sun Temple</span></h1>`
const primary=label=>`<button id="play" class="gilt"><span>${label}</span></button>`
const entry=(id,label,note='')=>`<button class="entry-row" id="${id}"><i></i><span>${label}</span>${note?`<small>${note}</small>`:''}</button>`
export const clockText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')

export function buildCinema(game,scene,ui,{stop,restart,revive,resumeSaved,saved,filmDone,reduced}) {
  const theater=document.createElement('div')
  theater.id='theater'
  theater.innerHTML=`
    <div id="backdrop">
      <img src="${art}" alt="" draggable="false">
      <div class="fireflies">${motes}</div>
    </div>
    <div id="screen"></div>
    <div id="tools"></div>
    <div id="veil"></div>`
  $('#game').append(theater)
  const screen=$('#screen'),hud=$('#hud'),tools=$('#tools'),sound=$('#sound'),veil=$('#veil')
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
  let kind='',film=null,clock=0,pick=0,pickAt=0,inProgress=false
  const mouse=[0,0],aim=[0,0]
  window.addEventListener('pointermove',e=>{aim[0]=e.clientX/innerWidth*2-1;aim[1]=e.clientY/innerHeight*2-1})
  function show(name,content,playingFilm=false) {
    stop()
    film=null
    const swap=kind!==name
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
    if(swap&&kind&&!playingFilm&&!reduced) veil.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-out'})
    for(const b of screen.querySelectorAll('button')) b.addEventListener('pointerenter',()=>{if(matchMedia('(hover:hover)').matches) cue('uimove')})
  }
  function enterGame() {
    show('','')
    scene.reset()
    scene.render(game,clock,0)
    ui.display(scene)
  }
  function begin() {
    restart()
    inProgress=true
    playFilm('intro')
  }
  function resume() {
    if(!inProgress&&saved()) {resumeSaved();inProgress=true;enterGame();return}
    const retry=game.hero.hp===0
    enterGame()
    if(retry) revive()
  }
  // The painted cover waits for a first key press, which also lets the browser start sound.
  function splash() {
    show('splash',`<button id="start" aria-label="Start">${wordmark}<em>Press any key</em></button>`)
    $('#start').onclick=()=>{cue('title');home(false)}
    playMusic('menu')
  }
  function levelRow() {
    const names=Object.keys(levels),l=levels[settings.level]
    return `<div class="entry-row level" role="group" aria-label="Difficulty"><button data-step="-1" aria-label="Easier" ${settings.level===names[0]?'disabled':''}>‹</button><span>Difficulty: ${l.name}<small>${l.note}</small></span><button data-step="1" aria-label="Harder" ${settings.level===names.at(-1)?'disabled':''}>›</button></div>`
  }
  function home(current=inProgress) {
    inProgress=current&&!game.won
    const resumable=inProgress||saved(),best=loadBest()
    show('menu',`
      <main class="menu-pane">
        ${wordmark}
        <div class="menu-buttons">
          ${primary(resumable?'Continue':'Play')}
          ${resumable?entry('new-game','New game'):''}
          ${levelRow()}
          ${entry('gallery','Heroes and demons')}
          ${entry('instructions','How to play')}
          ${entry('settings','Settings')}
        </div>
        ${best?`<div class="best">Best run <b class="rank-${best.rank}">${best.rank}</b> ${best.score} points in ${clockText(best.time)}</div>`:''}
      </main>`)
    playMusic('menu')
    $('#play').onclick=()=>{cue('uiok');resumable?resume():begin()}
    if(resumable) $('#new-game').onclick=()=>ui.confirmRestart(begin)
    $('#gallery').onclick=()=>{cue('uiok');gallery()}
    $('#instructions').onclick=()=>{cue('lesson');ui.guide()}
    $('#settings').onclick=()=>{cue('uiok');ui.options()}
    bindLevel()
  }
  function bindLevel() {
    for(const b of screen.querySelectorAll('.level button')) b.onclick=()=>stepLevel(+b.dataset.step)
  }
  function stepLevel(by) {
    const names=Object.keys(levels),next=names[names.indexOf(settings.level)+by]
    if(!next) return
    change('level',next);cue('uimove')
    screen.querySelector('.level').outerHTML=levelRow();bindLevel()
    if(inProgress||saved()) ui.notify('Applies to your next new game.',1600)
  }
  // Every character on a turntable, performing their own attacks.
  function gallery() {
    show('gallery',`<main class="gallery"><button class="turn" data-step="-1" aria-label="Previous">‹</button><div class="card"></div><button class="turn" data-step="1" aria-label="Next">›</button>
      <button class="entry-row" id="back"><i></i><span>Back</span></button></main>`)
    playMusic('menu')
    for(const b of screen.querySelectorAll('.turn')) b.onclick=()=>choose(+b.dataset.step)
    $('#back').onclick=()=>{cue('uiback');home()}
    choose(0)
  }
  function choose(step) {
    pick=(pick+step+roster.length)%roster.length;pickAt=clock
    const r=roster[pick]
    if(step) cue('uimove')
    screen.querySelector('.card').innerHTML=`<div class="eyebrow">${r.role}</div><h1>${r.name}</h1><p>${r.text}</p><div class="pips">${roster.map((_,i)=>`<i class="${i===pick?'on':''}"></i>`).join('')}</div>`
  }
  function results(won) {
    const s=game.stats,grade=rank(game)
    if(won) {saveBest({rank:grade,score:game.score,time:s.time});inProgress=false}
    const rows=[['Time',clockText(s.time)],['Best combo',s.combo],['Demons',game.defeated+' / '+totalDemons],['Coins',game.coins.size+' / '+treasures.length],['Perfect dodges',s.perfect],['Hits taken',s.hurt]]
    show(won?'win':'dead',`
      <main class="menu-pane results">
        ${sunSeal}
        <div class="result-kicker">${won?'The sun returns • '+levels[game.level].name:'Take a breath'}</div>
        <h1>${won?'The valley is free!':'Try again, Veer!'}</h1>
        <div class="summary">${won?`<div class="grade rank-${grade}" aria-label="Rank ${grade}"><b>${grade}</b><span>Rank</span></div>`:''}
        <div class="total">${icon('coin')} <strong>${game.score}</strong> points</div></div>
        <div class="tally">${(won?rows:rows.slice(1,4)).map(([label,n])=>`<div><b>${n}</b>${label}</div>`).join('')}</div>
        <p>${won?'You read the shadow on the sun and drove the Eclipse away.':'Your points and powers are safe. Dash out of the red marks before a demon strikes.'}</p>
        <div class="menu-buttons">
          ${primary(won?'Play again':game.realm?'Face the Eclipse again':game.completed?'Retry checkpoint':'Try again')}
          ${entry('to-menu','Main menu')}
        </div>
      </main>`)
    sting(won?'victory':'defeat')
    $('#play').onclick=()=>{cue('uiok');won?begin():resume()}
    $('#to-menu').onclick=()=>{cue('uiback');home(!won)}
  }
  function finishFilm() {
    const last=kind
    if(last==='finale') {scene.reset();results(true);return}
    filmDone(last)
    enterGame()
    if(last==='battle') ui.notify('Dodge the red marks. Use your three powers!',3600)
    if(last==='rift') ui.notify('Walk to the Eclipse Gate.',3200)
    if(last==='eclipse') ui.notify('Dash through the ripples. Your sword now throws light!',4200)
  }
  function playFilm(name) {
    scene.reset()
    show(name,`
      <div class="letterbox" aria-hidden="true"></div>
      <button id="skip">Skip <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4v16l12-8zM17 4h3v16h-3z"/></svg></button>
      <div id="title-card" aria-hidden="true"></div>
      <div id="caption" role="status"></div>
      <div id="film-track"><i></i></div>`,true)
    playMusic({intro:'menu',battle:'king',eclipse:'eclipse'}[name]||'')
    $('#skip').onclick=finishFilm
    const caption=$('#caption'),card=$('#title-card')
    film=filmPlayer(name,scene,reduced,(speaker,line,title)=>{
      caption.innerHTML=`<div><b>${speaker}</b><span>${line}</span></div>`
      card.innerHTML=title?`<div><strong>${title[0]}</strong><span>${title[1]}</span></div>`:''
    })
    draw(0)
  }
  // Light floods the screen, the world changes behind it, then a scene fades back in.
  function warp(then) {
    if(reduced) return then()
    theater.hidden=false;theater.dataset.screen='warp';screen.innerHTML='';kind='warp';stop()
    veil.classList.add('warp')
    veil.animate([{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1)',offset:.7},{opacity:1,transform:'scale(1)'}],{duration:1150,easing:'ease-in',fill:'forwards'}).finished.then(a=>{
      then();a.cancel();veil.classList.remove('warp')
    })
  }
  function draw(dt) {
    clock+=dt
    const step=Math.min(dt,.1),aspect=innerWidth/innerHeight
    if(film) {
      const state=film.advance(dt,aspect)
      if(!state) return finishFilm()
      $('#film-track i').style.transform='scaleX('+state.progress+')'
      scene.render(game,clock,step,state.frame)
      return
    }
    if(kind==='splash') return
    for(const i of [0,1]) mouse[i]+=((reduced?0:aim[i])-mouse[i])*Math.min(1,dt*3)
    let shot
    if(kind==='gallery') shot=menuShot(clock,{pick:roster[pick].id,pickTime:clock-pickAt,aspect})
    else if(kind==='warp') {scene.render(game,clock,step,null,0);return}
    else {
      shot=menuShot(clock,{mouse,aspect})
      if(kind==='win') {
        const tall=aspect<.9
        Object.assign(shot,{dusk:0,demons:[],gate:null,radiance:1,hero:{...shot.hero,x:tall?0:1.7,z:arena.z+1,salute:1},eye:[-.2+mouse[0]*.3,1.9,arena.z+(tall?10.5:7.4)],look:[-.1,tall?-1.1:2,arena.z],fov:tall?58:47})
      }
      if(kind==='dead') {
        const p=game.realm?{x:realm.x,z:realm.z+2}:{x:1.7,z:arena.z+5.4}
        Object.assign(shot,{realm:game.realm,gate:null,focus:p,hero:{...shot.hero,x:p.x+(game.realm?1.7:0),z:p.z,act:{name:'death',t:.6,id:'kneel'}},demons:[],eye:[p.x-(game.realm?.4:2.1)+mouse[0]*.3,1.35,p.z+5.4],look:[p.x-(game.realm?.2:1.9),1.25,p.z-3]})
      }
    }
    scene.render(game,clock,step,shot)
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
    if(kind==='warp') return
    if(kind==='splash') {if(!e.repeat&&!['Tab','ShiftLeft','ShiftRight'].includes(code)) {e.preventDefault();$('#start').click()}return}
    if(kind==='gallery') {
      if(['ArrowLeft','KeyA'].includes(code)) choose(-1)
      else if(['ArrowRight','KeyD'].includes(code)) choose(1)
      else if(code==='Escape'||code==='Backspace') $('#back').click()
      return
    }
    if((code==='ArrowLeft'||code==='ArrowRight')&&kind==='menu') return stepLevel(code==='ArrowLeft'?-1:1)
    if(code==='ArrowDown'||code==='ArrowUp') {
      e.preventDefault()
      const list=Array.from(screen.querySelectorAll('button:not(.level button)'))
      const i=list.indexOf(document.activeElement)
      list[i<0?0:(i+(code==='ArrowDown'?1:-1)+list.length)%list.length].focus();cue('uimove')
    } else if((code==='Enter'||code==='Space')&&!e.target.closest('button')) {
      e.preventDefault()
      if(!e.repeat) $('#play').click()
    }
  }
  return {get kind(){return kind},splash,home,playFilm,results,warp,draw,keydown,gallery}
}
