import {defs,icon} from './icons.js'
import {sites,arena,rift,clamp} from './journey.js'
import {cue} from './audio.js'
import {change,settings} from './settings.js'
import {answer,lessonOf,remaining,CHARGE_TIME,MAX_ENERGY,SHIELD_TIME,BLAZE_TIME,HERO} from './battle.js'

const $=selector=>document.querySelector(selector)
const stars=()=>'<i class="ornament"></i>'
const book=icon('book')
export function buildUI(game,actions) {
  const g=game
  $('#game').innerHTML=defs+`
    <div id="hud">
      <div class="status">
        <div class="vitals">
          <div class="hearts" role="img">${icon('heart').repeat(5)}</div>
          <div class="tallies">
            <div class="score">${icon('coin')}<strong id="points">0</strong><span>PTS</span></div>
            <div class="prana" title="Prana powers the palm blast and beam"><i></i><span>PRANA</span></div>
          </div>
        </div>
        <div class="portrait"><img src="${document.querySelector('link[rel=icon]').href}" alt="Veer"></div>
      </div>
      <div id="objective">
        <div class="silhouette"></div>
        <div id="title"></div>
        <div id="task"></div>
        <div id="quest-progress">${stars().repeat(3)}</div>
        <div id="boss-meter"><i></i></div>
      </div>
      <nav>
        <button class="round" id="sound" aria-label="Mute sounds">
          <svg viewBox="0 0 48 48" fill="currentColor" class="icon" aria-hidden="true">
            <path d="M3 17h8L24 6v36L11 31H3Z"/>
            <g stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round">
              <path class="on" d="M30 16q8 8 0 16M36 9q15 15 0 30"/>
              <path class="off" d="m30 18 12 12m0-12L30 30"/>
            </g>
          </svg>
        </button>
        <button class="round" id="map" title="Trail map and journal (M)" aria-label="Trail map and journal">${icon('map')}</button>
        <button class="round" id="pause" title="Pause game (Esc)" aria-label="Pause game">${icon('pause')}</button>
      </nav>
      <div id="pointer" aria-hidden="true"><div id="pointer-icon">${book}</div><b></b></div>
      <div id="message" role="status"></div>
      <div id="hints">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Move</span></div>
        <div><kbd>Shift</kbd><span>Dash</span></div>
        <div>${icon('mouse')}<span>Drag to look</span></div>
      </div>
      <div class="touch" id="joystick"><i></i></div>
      <div id="charge-meter" hidden><span>Thunder</span><i></i></div>
      <div class="specials">
        <button id="blast" title="Tap B for a palm blast, hold for the beam" aria-label="Palm blast. Hold for a beam">${icon('blast')}<span>Blast</span><kbd>B</kbd></button>
        <button id="charge" title="Hold F to charge the sword, release to strike" aria-label="Hold to charge the sword">${icon('bolt')}<span>Charge</span><kbd>F</kbd></button>
      </div>
      <div class="actions">
        ${sites.map((s,i)=>`<button class="round power p${i} locked" data-power="${i}" aria-label="${s.power}">
          ${icon(s.symbol)}<i>${icon('lock')}</i><small></small><kbd>${i+1}</kbd></button>`).join('')}
        <button id="dash" class="round touch" aria-label="Dash">${icon('arrow')}</button>
        <button id="attack" class="round" title="Swing sword (Space)" aria-label="Swing sword">${icon('sword')}<kbd>Space</kbd></button>
      </div>
      <div id="numbers" aria-hidden="true"></div>
      <div id="combo" aria-hidden="true"><b></b><span>HITS</span></div>
      <div id="damage"></div>
    </div>
    <dialog aria-labelledby="panel-title" id="panel"></dialog>`
  const title=$('#title'),task=$('#task'),pointer=$('#pointer'),hearts=$('.hearts'),score=$('#points'),dialog=$('#panel')
  const powers=[...document.querySelectorAll('.power')]
  const progress=[...document.querySelectorAll('.ornament')]
  const message=$('#message')
  let toastTimer,kind='',shown='',lastMark=''
  const setText=(el,text)=>{if(el.textContent!==String(text))el.textContent=text}
  function notify(text,ms=2300) {
    clearTimeout(toastTimer)
    message.textContent=text
    message.classList.add('show')
    toastTimer=setTimeout(()=>message.classList.remove('show'),ms)
  }
  // Damage numbers reuse a small set of elements.
  const numbers=Array.from({length:14},()=>$('#numbers').appendChild(document.createElement('b')))
  let nextNumber=0,shownCombo=0
  function number(at,value,style) {
    if(at.behind) return
    const el=numbers[nextNumber++%numbers.length],x=at.x+(nextNumber*37%46)-23
    el.textContent=value;el.className=style
    el.getAnimations().forEach(a=>a.cancel())
    const place=(y,s)=>`translate(${x}px,${at.y+y}px) translate(-50%,-50%) scale(${s})`
    el.animate(actions.reduced?[{opacity:1,transform:place(-20,1)},{opacity:0,transform:place(-20,1)}]:
      [{opacity:1,transform:place(6,.5)},{opacity:1,transform:place(-24,1.35),offset:.16},{opacity:1,transform:place(-34,1),offset:.5},{opacity:0,transform:place(-62,.85)}],{duration:style==='heavy'?820:620,easing:'ease-out'})
  }
  function combo(reset) {
    const hits=reset===0?0:g.combo
    if(hits===shownCombo) return
    shownCombo=hits
    if(hits<3) {$('#combo').classList.remove('show');return}
    const el=$('#combo')
    el.classList.add('show');setText(el.querySelector('b'),hits)
    if(!actions.reduced) el.querySelector('b').animate([{transform:'scale(1.45)'},{transform:'scale(1)'}],{duration:160})
  }
  function display(scene,dt=0) {
    combo()
    const {hero:h,completed:n,battle,boss}=g
    const gate=g.portal&&!battle,s=gate?rift:sites[n]||arena,left=remaining(g)
    const key=[h.hp,n,battle,boss.hp,boss.type,g.score,left,gate,h.radiant].join('-')
    if(key!==shown) {
      shown=key
      hearts.setAttribute('aria-label',h.hp+' of 5 hearts')
      Array.from(hearts.children).forEach((el,i)=>el.classList.toggle('lost',i>=h.hp))
      setText(score,g.score)
      setText(title,battle?boss.type==='grahan'?'Grahan, the Eclipse':'The Shadow King':s.name)
      setText(task,battle?boss.type==='grahan'?'Bring back the sun!':'Use your powers!':gate?h.radiant?'Step through the gate':'Read the shadow on the sun':n===3?'Challenge the Shadow King':left?
        left+(left===1?' demon left':' demons left'):'Walk to the glowing shrine')
      $('#attack').classList.toggle('radiant',h.radiant)
      progress.forEach((p,i)=>{
        p.classList.toggle('done',i<n);p.classList.toggle('current',i===n)
      })
      $('#objective').classList.toggle('battle',battle)
      $('#boss-meter i').style.width=(100*boss.hp/boss.max)+'%'
      powers.forEach((b,i)=>{
        b.classList.toggle('locked',i>=n)
        const text=i<n?sites[i].power+' • '+sites[i].effect:'Unlock at the '+sites[i].name
        b.title=text;b.setAttribute('aria-label',text)
      })
    }
    powers.forEach((b,i)=>{
      const cd=h.cooldowns[i]
      b.classList.toggle('cooling',cd>0)
      setText(b.querySelector('small'),cd?Math.ceil(cd):'')
      const active=[h.regen/8,h.shield/SHIELD_TIME,h.blaze/BLAZE_TIME][i]
      b.classList.toggle('active',active>0)
      b.style.setProperty('--left',active)
    })
    $('.prana i').style.transform='scaleX('+(h.energy/MAX_ENERGY).toFixed(3)+')'
    $('.prana').classList.toggle('low',h.energy<HERO.blast.cost)
    const meter=$('#charge-meter')
    meter.hidden=!h.charge
    const full=h.charge>=CHARGE_TIME
    meter.classList.toggle('full',full)
    if(h.charge) {
      meter.querySelector('i').style.transform='scaleX('+Math.min(1,h.charge/CHARGE_TIME)+')'
      setText(meter.querySelector('span'),full?'Release!':'Charging')
    }
    $('#attack').classList.toggle('using',!!h.act?.name.startsWith('slash'))
    $('#blast').classList.toggle('cooling',h.energy<HERO.blast.cost)
    $('#blast').classList.toggle('using',!!h.beam)
    $('#dash').classList.toggle('cooling',h.recover>0)
    pointer.hidden=battle||dialog.open
    if(!pointer.hidden) {
      const m=scene.marker(g)
      const edge=m.behind||m.x<36||m.x>innerWidth-36||m.y>innerHeight*.82
      const type=edge?'arrow':m.enemy||n===3&&!gate?'sword':gate?'eclipse':'book'
      // On screen demons are plain to see. Only point at the ones that are not.
      pointer.style.visibility=m.enemy&&!edge?'hidden':''
      if(type!==lastMark) {
        $('#pointer-icon').innerHTML=icon(type)
        lastMark=type
      }
      const mobile=innerWidth<700
      const top=mobile?209:165
      const offset=mobile?26:34
      const x=edge?innerWidth*(.5+.39*Math.cos(m.direction)):clamp(m.x,39,innerWidth-39)
      const y=edge?innerHeight*(.5+.26*Math.sin(m.direction)):clamp(m.y-offset,Math.min(top,innerHeight*.35),innerHeight*.69)
      pointer.style.transform='translate3d('+x+'px,'+y+'px,0)'
      if(edge) $('#pointer-icon .icon').style.transform='rotate('+(m.direction-Math.PI/4)+'rad)'
      pointer.classList.toggle('target',m.enemy)
      setText(pointer.querySelector('b'),m.d+' m')
    }
  }

  function open(type,content,dismiss=true) {
    kind=type
    actions.stop()
    message.classList.remove('show')
    dialog.className=type
    dialog.innerHTML='<div class="paper">'+(dismiss?`<button class="exit" aria-label="Close">${icon('close')}</button>`:'')+content+'</div>'
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('.exit')?.addEventListener('click',close)
    dialog.querySelector('.primary,.choice')?.focus({preventScroll:true})
    dialog.scrollTop=0
  }
  function close() {
    if(kind==='story'||kind==='quiz'||kind==='prize') {
      if(g.lesson) {
        g.lesson=false
        const s=lessonOf(g)
        const dx=g.hero.x-s.x,dz=g.hero.z-s.z,len=Math.hypot(dx,dz)||1
        g.hero.x=s.x+3.65*dx/len;g.hero.z=s.z+3.65*dz/len
      }
    }
    kind=''
    dialog.close()
    document.activeElement?.blur()
    actions.stop()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  const heading=(small,title)=>`<div class="eyebrow">${small}</div><h1 id="panel-title">${title}</h1>`
  const mainButton=text=>`<button class="primary">${text}${icon('arrow')}</button>`
  const medallion=(name,i)=>`<div class="seal p${i}">${icon(name)}</div>`
  function lesson(index=g.portal?3:g.completed,review=false) {
    const s=sites[index]||rift
    open(review?'review':'story',`
      ${medallion(s.symbol,index)}${heading(s.subject,s.title)}
      <p>${s.story}</p>
      ${review?`<div class="reward-summary">${s.power} · ${s.effect}</div>`:''}
      ${mainButton(review?'Back to journal':'Answer a question')}
    `)
    $('.primary').onclick=review?map:quiz
  }
  function quiz() {
    const i=g.portal?3:g.completed,s=lessonOf(g)
    open('quiz',`
      ${heading(i<3?'Checkpoint '+(i+1)+' of 3':'The last lesson',s.question)}
      <div class="options">${s.answers.map((a,k)=>`<button class="choice"><b>${'ABC'[k]}</b>${a}</button>`).join('')}</div>
      <p id="hint" role="status"></p>
      <button class="text-link" id="read">${book} Read the story again</button>`)
    $('#read').onclick=()=>lesson()
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!answer(g,k)) {
        b.classList.add('miss')
        b.setAttribute('aria-disabled','true')
        $('#hint').textContent='Try again. '+s.hint
        cue('wrong')
        return
      }
      cue('right')
      actions.celebrate(i)
      open('prize',`${medallion(s.symbol,i)}${heading('Correct!  +100 points',s.power+' unlocked')}
        <p>${s.fact}</p>
        <div class="reward-summary">${i<3?`Use ${s.power} <kbd>${i+1}</kbd><br>`:''}${s.effect}</div>
        ${mainButton('Continue')}`)
      $('.primary').onclick=close
    })
    $('.choice').focus()
  }
  function map() {
    const locs=[...sites,arena]
    const coords=(p)=>[96+p.x*3.35,346+p.z*2.22]
    const dots=locs.map((p,i)=>{
      const [x,y]=coords(p)
      return `<circle cx="${x}" cy="${y}" r="14" fill="${i<g.completed?'#147952':i===g.completed?'#ae5016':'#84593e'}" stroke="#fff1bd" stroke-width="2"/><text x="${x}" y="${y+5}">${i<g.completed?'✓':i+1}</text>`
    }).join('')
    const [x,y]=g.realm?[96,-40]:coords(g.hero)
    open('journal',`
      ${heading('Level 1 • The Sun Temple','Trail map')}
      <div class="journey">
        <svg viewBox="0 0 192 375" aria-label="Route map with your position">
          <path d="M96 346 Q86 334 106 293 C121 255 53 264 63 217 S134 182 126 137 Q124 95 96 53" fill="none" stroke="#985625" stroke-width="5" stroke-dasharray="5 7"/>
          ${dots}
          <circle cx="${x}" cy="${y}" r="8" fill="#017bbb" stroke="#fff" stroke-width="3"/>
        </svg>
        <div><strong class="map-label">Learn at all 3 shrines to face the Shadow King.</strong>
        ${locs.map((s,i)=>`<button class="entry" data-site="${i}" ${i>=g.completed?'disabled':''}><b>${i+1}. ${s.name}</b><span>${i<g.completed?'Read story again':i===g.completed&&!g.portal?'Next stop':i===3?g.portal?'The Eclipse Gate is open':'Boss fight':s.power}</span></button>`).join('')}
        <div class="legend"><i></i> You are here</div></div>
      </div>
      ${mainButton('Back to the trail')}`)
    dialog.querySelectorAll('.entry:enabled').forEach(b=>b.onclick=()=>lesson(Number(b.dataset.site),true))
    $('.primary').onclick=close
  }
  function guide(paused=false) {
    const touch=matchMedia('(pointer: coarse)').matches
    const moves=[
      ['Move','WASD or arrows','Left stick'],
      ['Look around','Drag or Q / E','Drag on the trail'],
      ['Sword combo','Hold Space or click','Hold the sword'],
      ['Dash and dodge','Shift','Tap the arrow'],
      ['Palm blast','B or right click','Tap Blast'],
      ['Power beam','Hold B','Hold Blast'],
      ['Thunder slam','Hold F, release when full','Hold Charge, then let go'],
      ['Powers','1 &nbsp; 2 &nbsp; 3','Tap a power'],
      ['Trail map','M','Tap the map']
    ]
    open(paused?'paused':'help',`
      ${heading('The Sun Temple',paused?'Game paused':'How to play')}
      <p>Demons ambush the trail before each shrine. Beat them all, read the shrine’s story and answer a question to unlock a power. Take all three powers to the Shadow King, and find out who he serves.</p>
      <div class="guide">
        ${moves.map(([name,key,button])=>`<div><b>${name}</b>${touch?button:key}</div>`).join('')}
      </div>
      <p class="mini">The fourth sword strike calls down lightning. Red marks show where a demon will hit. Dash away at the last moment to slow time. Cut shadow orbs to send them back.</p>
      ${mainButton(paused?'Resume':'Back to menu')}
      ${paused?`<div class="pause-links">
        <button class="text-link" id="trail">Return to the trail</button>
        <button class="text-link" id="tune">Settings</button>
        <button class="text-link" id="restart">Restart level</button>
        <button class="text-link" id="home">Main menu</button>
      </div>`:''}`)
    $('.primary').onclick=close
    if(!paused) return
    $('#trail').onclick=()=>{actions.revive();close()}
    $('#restart').onclick=()=>confirmRestart(actions.restart)
    $('#tune').onclick=()=>options(true)
    $('#home').onclick=()=>{close();actions.home()}
  }
  function pause() {guide(true)}
  function options(paused=false) {
    const slider=(key,label,max=1)=>`<label class="slider"><b>${label}</b><input type="range" min="0" max="${max}" step=".05" value="${settings[key]}" data-key="${key}"><output>${Math.round(settings[key]/max*100)}</output></label>`
    open('options',`${heading('The Sun Temple','Settings')}
      <div class="guide sliders">${slider('music','Music')}${slider('effects','Sound effects')}${slider('shake','Camera shake')}
        <div class="slider"><b>Graphics</b><span class="choice-pair"><button data-quality="high" class="${settings.quality==='high'?'on':''}">Cinematic</button><button data-quality="low" class="${settings.quality==='low'?'on':''}">Fast</button></span></div>
      </div>
      <p class="mini">Choose Fast if the game stutters. Progress is saved in this browser at every checkpoint.</p>
      ${mainButton(paused?'Back to pause':'Done')}`)
    dialog.querySelectorAll('input').forEach(i=>i.oninput=()=>{change(i.dataset.key,+i.value);i.nextElementSibling.textContent=Math.round(i.value/i.max*100)})
    dialog.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>{change('quality',b.dataset.quality);cue('uiok');dialog.querySelectorAll('[data-quality]').forEach(o=>o.classList.toggle('on',o===b))})
    $('.primary').onclick=()=>{cue('uiback');paused?pause():close()}
  }
  function confirmRestart(restart) {
    open('confirm',heading('The Sun Temple','Start over?')+'<p>Your powers and points will be reset.</p>'+mainButton('Keep my progress')+'<button class="text-link" id="reset">Start over</button>')
    $('.primary').onclick=close
    $('#reset').onclick=()=>{close();restart()}
  }
  $('#pause').onclick=pause;$('#map').onclick=map
  powers.forEach((b,i)=>b.onclick=()=>{actions.power(i); b.blur()})
  return {display,number,combo,lesson,pause,map,close,guide,options,confirmRestart,notify,
    lowPrana(){ if(!actions.reduced) $('.prana').animate([{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:90,iterations:3}) },
    hurt(){ $('#damage').animate([{opacity:1},{opacity:0}],{duration:480}) },
    get paused(){return dialog.open||Boolean(actions.screen())},
    get modal(){return dialog.open},
    get kind(){return kind||actions.screen()},
  }
}
