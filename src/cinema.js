import './cinema.css'
import {corner,trim,wordmark} from './menuArt.js'
import {icon} from './icons.js'
import {lead} from './dialogue.js'
import {cue,playMusic,speak} from './audio.js'
import {filmPlayer,galleryShot,roster,stageShot} from './films.js'
import {fields,treasures} from './journey.js'
import {encounters,levels,rank,totalDemons} from './battle.js'
import {change,saveBest,settings} from './settings.js'

const $=selector=>document.querySelector(selector)
// Screens staged live in the game world, with Veer himself behind the words.
const staged=['splash','menu','dead','win']
const primary=label=>`<button id="play" class="gilt">${trim}<span>${label}</span></button>`
const entry=(id,label)=>`<button class="item entry-row" id="${id}"><span>${label}</span></button>`
export const clockText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')

export function buildCinema(game,scene,ui,{stop,restart,practice,revive,resumeSaved,saved,filmDone,reduced}) {
  const theater=document.createElement('div')
  theater.id='theater'
  theater.innerHTML=`
    <div id="backdrop" aria-hidden="true"><div class="corners">${corner.repeat(4)}</div></div>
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
      full.setAttribute('aria-label',exit?'Exit full screen':'Full screen')
      full.innerHTML=icon(exit?'shrink':'expand')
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
  function show(name,content,playingFilm=false) {
    stop()
    ui.hideCard()
    ui.quiet()
    film=null
    const swap=kind!==name
    const oldTitle=!reduced&&kind==='splash'&&name==='menu'&&screen.querySelector('.wordmark').getBoundingClientRect()
    if(staged.includes(name)&&swap&&!oldTitle) scene.reset()
    $('#backdrop').hidden=!staged.includes(name)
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
    if(oldTitle) {
      // Keep the title in view while it moves up to make space for the options.
      const title=screen.querySelector('.wordmark')
      const rect=title.getBoundingClientRect()
      const dy=oldTitle.top-rect.top,scale=oldTitle.width/rect.width
      title.animate([{transform:`translateY(${dy}px) scale(${scale})`},{transform:'none'}],
        {duration:480,easing:'cubic-bezier(.2,.75,.25,1)'})
    } else if(swap&&kind&&!playingFilm&&!reduced) {
      veil.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-out'})
    }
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
  // The title waits for a first key press, which also lets the browser start sound.
  function splash() {
    show('splash',`<main class="menu-pane">${wordmark}
      <button id="start" class="item" aria-label="Start"><span>${document.documentElement.dataset.input==='touch'?'Tap to start':'Press any key'}</span></button>
    </main>`)
    $('#start').onclick=()=>{cue('title');home(false)}
    playMusic('menu')
  }
  function levelRow() {
    const names=Object.keys(levels),l=levels[settings.level]
    return `<div class="level" role="group" aria-label="Difficulty">
      <button data-step="-1" aria-label="Easier" ${settings.level===names[0]?'disabled':''}>${icon('arrow')}</button>
      <b aria-live="polite">${l.name}</b>
      <button data-step="1" aria-label="Harder" ${settings.level===names.at(-1)?'disabled':''}>${icon('arrow')}</button>
    </div>`
  }
  function home(current=inProgress) {
    inProgress=current&&!game.won&&game.practice===null
    const resumable=inProgress||saved()
    show('menu',`
      <main class="menu-pane">
        ${wordmark}
        <div class="menu-buttons">
          ${primary(resumable?'Continue':'Begin Journey')}
          ${resumable?entry('new-game','New Game'):''}
          ${entry('chapters','Valley Map')}
          ${entry('gallery','Characters')}
          ${entry('settings','Options')}
        </div>
        ${levelRow()}
      </main>`)
    playMusic('menu')
    $('#play').onclick=()=>{cue('uiok');resumable?resume():begin()}
    if(resumable) $('#new-game').onclick=()=>ui.confirmRestart(begin)
    $('#gallery').onclick=()=>{cue('uiok');gallery()}
    $('#chapters').onclick=()=>{cue('uiok');ui.chapters(train)}
    $('#settings').onclick=()=>{cue('uiok');ui.options()}
    bindLevel()
  }
  function train(stage) {
    practice(stage)
    inProgress=true
    enterGame()
    ui.announce()
  }
  function bindLevel() {
    for(const b of screen.querySelectorAll('.level button')) b.onclick=()=>stepLevel(+b.dataset.step)
  }
  function stepLevel(by) {
    const names=Object.keys(levels),next=names[names.indexOf(settings.level)+by]
    if(!next) return
    change('level',next);cue('uimove')
    const level=screen.querySelector('.level'),focused=level.contains(document.activeElement)
    level.querySelector('b').textContent=levels[next].name
    for(const b of level.querySelectorAll('button')) b.disabled=!names[names.indexOf(next)+Number(b.dataset.step)]
    if(focused&&!level.contains(document.activeElement)) level.querySelector('button:enabled').focus()
  }
  // Every character on a turntable, performing their own attacks.
  function gallery() {
    show('gallery',`<main class="gallery"><div class="card"></div><div class="browse"><button class="turn" data-step="-1" aria-label="Previous">${icon('arrow')}</button><div class="pips">${roster.map(()=>'<i></i>').join('')}</div><button class="turn" data-step="1" aria-label="Next">${icon('arrow')}</button></div>
      ${entry('back','Back')}</main>`)
    playMusic('menu')
    for(const b of screen.querySelectorAll('.turn')) b.onclick=()=>choose(+b.dataset.step)
    $('#back').onclick=()=>{cue('uiback');home()}
    choose(0)
  }
  function choose(step) {
    pick=(pick+step+roster.length)%roster.length;pickAt=clock
    const r=roster[pick]
    if(step) cue('uimove')
    screen.querySelector('.card').innerHTML=`<h1>${r.name}</h1><p>${r.role}</p>`
    screen.querySelectorAll('.pips i').forEach((p,i)=>p.classList.toggle('on',i===pick))
  }
  function results(won) {
    const s=game.stats,grade=rank(game)
    const training=game.practice!==null
    if(won&&!training) saveBest({rank:grade,score:game.score,time:s.time})
    if(won) inProgress=false
    const count=training?encounters.slice(game.practice).reduce((n,e)=>n+e.count,0):totalDemons
    const rows=[['Time',clockText(s.time)],['Best combo',s.combo],count?['Demons',game.defeated+' / '+count]:['Bosses',(won?2:game.portal?1:0)+' / 2'],['Coins',game.coins.size+' / '+(training?treasures.filter(p=>p.z<=fields[game.practice].south).length:treasures.length)],['Perfect dodges',s.perfect],['Hits taken',s.hurt]]
    show(won?'win':'dead',`
      <main class="menu-pane results">
        <h1>${won?training?'Level Cleared':'Dharma Restored':'You Have Fallen'}</h1>
        <div class="summary">
          ${won?`<div class="grade" aria-label="Rank ${grade}"><b>${grade}</b></div>`:''}
          <div class="total">${icon('coin')}<strong>${game.score.toLocaleString('en-IN')}</strong></div>
        </div>
        <div class="tally">${(won?rows:rows.slice(1,4)).map(([label,n])=>`<div><b>${n}</b>${label}</div>`).join('')}</div>
        <div class="menu-buttons">
          ${primary(won?'Play Again':'Rise Again')}
          ${won?entry('learnings','Teachings'):''}
          ${entry('to-menu','Main Menu')}
        </div>
      </main>`)
    if(won) $('#learnings').onclick=()=>ui.lessons()
    playMusic(won?'victory':'defeat')
    $('#play').onclick=()=>{cue('uiok');won?(training?train(game.practice):begin()):resume()}
    $('#to-menu').onclick=()=>{cue('uiback');home(!won)}
  }
  function finishFilm() {
    const last=kind
    if(last==='finale') {scene.reset();results(true);return}
    filmDone(last)
    enterGame()
    if(last==='intro') ui.announce()
  }
  function playFilm(name) {
    scene.reset()
    show(name,`
      <div class="letterbox" aria-hidden="true"></div>
      <button id="skip">Skip ${icon('dash')}</button>
      <div id="title-card" aria-hidden="true"></div>
      <div id="caption" role="status"></div>
      <div id="film-track"><i></i></div>`,true)
    playMusic({intro:'prologue',battle:'king',rift:'rift',eclipse:'eclipse',finale:'restored'}[name]||'')
    $('#skip').onclick=finishFilm
    const caption=$('#caption'),card=$('#title-card')
    film=filmPlayer(name,scene,reduced,(speaker,line,title,id,local)=>{
      if(id==='order') playMusic('king')
      speak(id,lead-local)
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
    if(kind==='warp') scene.render(game,clock,step,null,0)
    if(staged.includes(kind)) scene.render(game,clock,step,stageShot(kind,clock,aspect,game,reduced))
    if(kind==='gallery') scene.render(game,clock,step,galleryShot(roster[pick].id,clock-pickAt,aspect))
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
    if(kind==='splash') {
      if(e.target.closest('#tools')&&['Space','Enter'].includes(code)) return
      if(!e.repeat&&!['Tab','ShiftLeft','ShiftRight'].includes(code)) {e.preventDefault();$('#start').click()}
      return
    }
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
