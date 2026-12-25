import {defs,icon} from './icons.js'
import {guards,sites,arena,clamp,answer,CHARGE_TIME,WAVE_COUNT} from './journey.js'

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
          <div class="score">${icon('coin')}<strong id="points">0</strong><span>PTS</span></div>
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
        <button id="swap" title="Switch sword and power beam (X)" aria-label="Switch to power beam">${icon('beam')}<span>Beam</span><kbd>X</kbd></button>
        <button id="blast" title="Power blast (B)" aria-label="Power blast">${icon('blast')}<span>Blast</span><kbd>B</kbd></button>
        <button id="charge" title="Hold F to charge yellow lightning" aria-label="Hold to charge lightning">${icon('bolt')}<span>Hold</span><kbd>F</kbd></button>
      </div>
      <div class="actions">
        ${sites.map((s,i)=>`<button class="round power p${i} locked" data-power="${i}" aria-label="${s.power}">
          ${icon(s.symbol)}<i>${icon('lock')}</i><small></small><kbd>${i+1}</kbd></button>`).join('')}
        <button id="dash" class="round touch" aria-label="Dash">${icon('arrow')}</button>
        <button id="attack" class="round" title="Swing sword (Space)" aria-label="Swing sword">${icon('sword')}<kbd>Space</kbd></button>
      </div>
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
  function display(scene) {
    const {hero:h,completed:n,battle,boss}=g
    const s=sites[n]||arena, remaining=guards(g).length
    const key=[h.hp,n,battle,boss.hp,g.score,remaining,g.wave,!!g.waveDelay,h.weapon].join('-')
    if(key!==shown) {
      shown=key
      hearts.setAttribute('aria-label',h.hp+' of 5 hearts')
      Array.from(hearts.children).forEach((el,i)=>el.classList.toggle('lost',i>=h.hp))
      setText(score,g.score)
      setText(title,battle?'The Shadow King':s.name)
      setText(task,battle?'Use your powers!':n===3?'Challenge the Shadow King':remaining?
        g.waveDelay?'Next wave incoming!':'Wave '+(g.wave+1)+' / '+WAVE_COUNT+'  •  '+remaining+(remaining===1?' demon left':' demons left'):'Walk to the glowing shrine')
      const beam=h.weapon==='beam',next=beam?'Sword':'Beam'
      const swap=$('#swap'),attack=$('#attack')
      if(swap.dataset.mode!==h.weapon) {
        swap.dataset.mode=h.weapon
        swap.querySelector('.icon').outerHTML=icon(beam?'sword':'beam')
        setText(swap.querySelector('span'),next)
        swap.setAttribute('aria-label','Switch to '+next)
        attack.querySelector('.icon').outerHTML=icon(h.weapon)
        attack.title=beam?'Fire power beam (Space)':'Swing sword (Space)'
        attack.setAttribute('aria-label',attack.title)
        attack.classList.toggle('beam-on',beam)
      }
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
      b.classList.toggle('active',i===1&&h.shield>0)
    })
    const meter=$('#charge-meter')
    meter.hidden=!h.charge
    if(h.charge) meter.querySelector('i').style.transform='scaleX('+h.charge/CHARGE_TIME+')'
    for(const [id,time,caption] of [['blast',h.blastCd,'Blast'],['charge',h.stormCd,'Hold']]) {
      const el=$('#'+id)
      el.classList.toggle('cooling',time>0)
      setText(el.querySelector('span'),time>0?Math.ceil(time)+'s':caption)
    }
    $('#attack').classList.toggle('using',h.swing>.125||h.beam>.11)
    $('#dash').classList.toggle('cooling',h.recover>0)
    pointer.hidden=battle||dialog.open
    if(!pointer.hidden) {
      const m=scene.marker(g)
      const edge=m.behind||m.x<36||m.x>innerWidth-36||m.y>innerHeight*.82
      const type=edge?'arrow':m.enemy||n===3?'sword':'book'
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
        const s=sites[g.completed]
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
  function lesson(index=g.completed,review=false) {
    const s=sites[index]
    open(review?'review':'story',`
      ${medallion(s.symbol,index)}${heading(s.subject,s.title)}
      <p>${s.story}</p>
      ${review?`<div class="reward-summary">${s.power} · ${s.effect}</div>`:''}
      ${mainButton(review?'Back to journal':'Answer a question')}
    `)
    $('.primary').onclick=review?map:quiz
  }
  function quiz() {
    const i=g.completed,s=sites[i]
    open('quiz',`
      ${heading('Checkpoint '+(i+1)+' of 3',s.question)}
      <div class="options">${s.answers.map((a,k)=>`<button class="choice"><b>${'ABC'[k]}</b>${a}</button>`).join('')}</div>
      <p id="hint" role="status"></p>
      <button class="text-link" id="read">${book} Read the story again</button>`)
    $('#read').onclick=()=>lesson()
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!answer(g,k)) {
        b.classList.add('miss')
        b.setAttribute('aria-disabled','true')
        $('#hint').textContent='Try again. '+s.hint
        return
      }
      actions.celebrate(i)
      open('prize',`${medallion(s.symbol,i)}${heading('Correct!  +100 points',s.power+' unlocked')}
        <p>${s.fact}</p>
        <div class="reward-summary">Use ${s.power} <kbd>${i+1}</kbd><br>${s.effect}</div>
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
    const [x,y]=coords(g.hero)
    open('journal',`
      ${heading('Level 1 • The Sun Temple','Trail map')}
      <div class="journey">
        <svg viewBox="0 0 192 375" aria-label="Route map with your position">
          <path d="M96 346 Q86 334 106 293 C121 255 53 264 63 217 S134 182 126 137 Q124 95 96 53" fill="none" stroke="#985625" stroke-width="5" stroke-dasharray="5 7"/>
          ${dots}
          <circle cx="${x}" cy="${y}" r="8" fill="#017bbb" stroke="#fff" stroke-width="3"/>
        </svg>
        <div><strong class="map-label">Learn at all 3 shrines to face the Shadow King.</strong>
        ${locs.map((s,i)=>`<button class="entry" data-site="${i}" ${i>=g.completed?'disabled':''}><b>${i+1}. ${s.name}</b><span>${i<g.completed?'Read story again':i===g.completed?'Next stop':i===3?'Boss fight':s.power}</span></button>`).join('')}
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
      ['Attack','Hold Space','Hold sword or beam'],
      ['Dash','Shift','Tap the arrow'],
      ['Switch weapon','X','Tap Beam or Sword'],
      ['Power blast','B','Tap Blast'],
      ['Thunder','Hold F, then release','Hold the lightning bolt'],
      ['Powers','1 &nbsp; 2 &nbsp; 3','Tap a power'],
      ['Trail map','M','Tap the map']
    ]
    open(paused?'paused':'help',`
      ${heading('The Sun Temple',paused?'Game paused':'How to play')}
      <p>Beat two waves of demons at each shrine. Read its story and answer a question to unlock a power. Take all three powers to the Shadow King!</p>
      <div class="guide">
        ${moves.map(([name,key,button])=>`<div><b>${name}</b>${touch?button:key}</div>`).join('')}
      </div>
      <p class="mini">Every third sword strike calls down lightning. Dodge red circles and collect coins to heal.</p>
      ${mainButton(paused?'Resume':'Back to menu')}
      ${paused?`<div class="pause-links">
        <button class="text-link" id="trail">Return to the trail</button>
        <button class="text-link" id="restart">Restart level</button>
        <button class="text-link" id="home">Main menu</button>
      </div>`:''}`)
    $('.primary').onclick=close
    if(!paused) return
    $('#trail').onclick=()=>{actions.revive();close()}
    $('#restart').onclick=()=>confirmRestart(actions.restart)
    $('#home').onclick=()=>{close();actions.home()}
  }
  function pause() {guide(true)}
  function confirmRestart(restart) {
    open('confirm',heading('The Sun Temple','Start over?')+'<p>Your powers and points will be reset.</p>'+mainButton('Keep my progress')+'<button class="text-link" id="reset">Start over</button>')
    $('.primary').onclick=close
    $('#reset').onclick=()=>{close();restart()}
  }
  $('#pause').onclick=pause;$('#map').onclick=map
  powers.forEach((b,i)=>b.onclick=()=>{actions.power(i); b.blur()})
  return {display,lesson,pause,map,close,guide,confirmRestart,notify,
    hurt(){ $('#damage').animate([{opacity:1},{opacity:0}],{duration:480}) },
    get paused(){return dialog.open||Boolean(actions.screen())},
    get modal(){return dialog.open},
    get kind(){return kind||actions.screen()},
  }
}
