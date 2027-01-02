import {defs,icon} from './icons.js'
import {corner} from './menuArt.js'
import {sites,arena,rift,clamp,trials,fields} from './journey.js'
import {cue,speak,stopDialogue} from './audio.js'
import {lines,lead} from './dialogue.js'
import {atlas,notebook} from './atlas.js'
import {change,settings,history} from './settings.js'
import {answer,approach,master,cooldown,sadhakLevel,lessonOf,remaining,CHARGE_TIME,MAX_ENERGY,SHIELD_TIME,BLAZE_TIME,HERO} from './battle.js'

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
        <div class="portrait"><span id="sadhak"></span><img src="${document.querySelector('link[rel=icon]').href}" alt="Veer"></div>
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
      <div id="dialogue" role="status" hidden><b></b> <span></span></div>
      <div id="message" role="status"></div>
      <div id="level-card" hidden><span></span><strong></strong></div>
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
  const message=$('#message'),subtitle=$('#dialogue')
  let subtitleTimer
  function hideSubtitle() {
    subtitle.hidden=true
    g.hero.reply=null
  }
  function quiet() {
    stopDialogue()
    clearTimeout(subtitleTimer)
    hideSubtitle()
  }
  function say(id) {
    const {role,line,seconds}=lines[id]
    clearTimeout(subtitleTimer)
    subtitle.querySelector('b').textContent=role
    subtitle.querySelector('span').textContent=line
    subtitle.hidden=false
    g.hero.reply=lines[id].mouth?{id,at:performance.now()}:null
    speak(id)
    subtitleTimer=setTimeout(hideSubtitle,1000*(lead+seconds+.32))
  }
  let toastTimer,kind='',shown='',lastMark=''
  const setText=(el,text)=>{if(el.textContent!==String(text))el.textContent=text}
  function notify(text,ms=2300) {
    clearTimeout(toastTimer)
    message.textContent=text
    message.classList.add('show')
    toastTimer=setTimeout(()=>message.classList.remove('show'),ms)
  }
  function hideCard() {
    const card=$('#level-card')
    card.getAnimations().forEach(a=>a.cancel())
    card.hidden=true
  }
  function announce(restored=false) {
    const card=$('#level-card'),field=fields[g.completed]
    if(!restored&&(g.portal||g.battle||g.restoration)) return
    hideCard()
    if(restored) message.classList.remove('show')
    card.hidden=false
    card.querySelector('span').textContent=restored?trials[g.completed].name+' defeated':field.chapter
    card.querySelector('strong').textContent=restored?field.relief:field.name
    const fade=card.animate([{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.75},{opacity:0}],{duration:restored?2350:1950})
    fade.onfinish=()=>card.hidden=true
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
    const warden=g.enemies.find(e=>e.warden&&e.hp>0)
    const forward=approach(g)
    const key=[forward,warden?.id,warden?.hp,warden?.phase,...g.mastery,h.hp,n,battle,boss.hp,boss.type,g.score,left,gate,h.radiant,g.engaged].join('-')
    if(key!==shown) {
      shown=key
      hearts.setAttribute('aria-label',h.hp+' of 5 hearts')
      Array.from(hearts.children).forEach((el,i)=>el.classList.toggle('lost',i>=h.hp))
      setText(score,g.score)
      $('#hints').hidden=!!(g.engaged||n)
      setText($('#sadhak'),'Lv. '+sadhakLevel(g))
      $('#map').classList.toggle('quest-ready',g.mastery.includes(1))
      setText(title,warden?warden.warden.name:battle?boss.type==='grahan'?'Grahan, the Eclipse':'Senapati':n<3?['I','II','III'][n]+' · '+s.name:s.name)
      setText(task,warden?warden.phase?['Dodge the rush','Dash through the ripple','Return the five orbs'][n]:['Dodge sideways','Leave the circle','Slash to return orbs'][n]:battle?boss.type==='grahan'?'Bring back the sun!':'Break the commander’s armour':gate?h.radiant?'Step through the gate':'Read the shadow on the sun':n===3?'Challenge the Senapati':forward?(left===1?'Approach the warden':'Advance to the shrine'):left?
        left+(left===1?' demon left':' demons left'):'Walk to the glowing shrine')
      $('#attack').classList.toggle('radiant',h.radiant)
      progress.forEach((p,i)=>{
        p.classList.toggle('done',i<n);p.classList.toggle('current',i===n)
      })
      $('#objective').classList.toggle('battle',battle||!!warden)
      const rival=warden||boss
      $('#boss-meter i').style.width=(100*rival.hp/rival.max)+'%'
      powers.forEach((b,i)=>{
        b.classList.toggle('locked',i>=n)
        b.classList.toggle('mastered',g.mastery[i]===2)
        const text=i<n?sites[i].power+' Lv. '+(g.mastery[i]===2?2:1)+' • '+sites[i].effect:'Unlock at the '+sites[i].name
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
    pointer.hidden=battle||dialog.open||!$('#level-card').hidden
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

  let crossing=false,returnTo
  function open(type,content,dismiss=true) {
    returnTo=null
    dialog.onkeydown=null
    kind=type
    quiet()
    hideCard()
    actions.stop()
    message.classList.remove('show')
    dialog.className=type
    dialog.innerHTML='<div class="paper"><div class="panel-gilt">'+corner.repeat(4)+'</div>'+(dismiss?`<button class="exit" aria-label="Close">${icon('close')}</button>`:'')+content+'</div>'
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    dialog.querySelector('.exit')?.addEventListener('click',close)
    dialog.querySelector('.primary,.choice')?.focus({preventScroll:true})
    dialog.scrollTop=0
  }
  function close() {
    quiet()
    if(returnTo) return returnTo()
    if(kind==='prize'&&!g.portal) return route()
    if(kind==='story'||kind==='quiz'||kind==='prize') {
      if(g.lesson) {
        g.lesson=false
        const s=lessonOf(g)
        const dx=g.hero.x-s.x,dz=g.hero.z-s.z,len=Math.hypot(dx,dz)||1
        g.hero.x=s.x+3.65*dx/len;g.hero.z=s.z+3.65*dz/len
      }
    }
    const next=crossing
    crossing=false
    dialog.onkeydown=null
    kind=''
    dialog.close()
    document.activeElement?.blur()
    actions.stop()
    if(next) actions.crossing()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  const heading=(small,title)=>`<div class="eyebrow">${small}</div><h1 id="panel-title">${title}</h1>`
  const mainButton=text=>`<button class="primary">${text}${icon('arrow')}</button>`
  const medallion=(name,i)=>`<div class="seal p${i}">${icon(name)}</div>`
  function chapters(start) {
    const stage=Math.min(3,actions.saved()?.completed??history().count)
    atlas({dialog,open,close,stage,practice:start,review:()=>lessons(()=>chapters(start),false)})
  }
  function route() {
    crossing=true
    atlas({dialog,open,close,stage:g.completed,advance:()=>lessons(route),training:g.practice!==null})
  }
  function lessons(back,training=g.practice!==null) {
    notebook({dialog,open,close,back,training,game:g})
    if(back) returnTo=back
  }
  function challenge(i) {
    const trial=trials[i],site=sites[i]
    open('challenge',heading(site.subject,trial.quest)+`
      <p>${trial.story}</p><h2>${trial.question}</h2>
      <div class="options">${trial.answers.map((a,k)=>`<button class="choice"><b>${'ABC'[k]}</b>${a}</button>`).join('')}</div>
      <p id="hint" role="status"></p>
      <button class="text-link" id="journal-back">Back to journal</button>`)
    $('#journal-back').onclick=map
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!master(g,i,k)){
        cue('wrong');b.classList.add('miss');b.disabled=true
        $('#hint').textContent=trial.hint
        return
      }
      cue('right');actions.celebrate(i)
      open('mastered',medallion(site.symbol,i)+heading('Sadhak Lv. '+sadhakLevel(g)+' · +50 points',site.power+' II')+
        `<p>Ready again in ${cooldown(g,i)} seconds. You’ve cut four seconds from each cooldown.</p>`+mainButton('Back to the trail'))
      $('.primary').onclick=close
    })
  }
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
      ${heading(i<3?'Level '+(i+1)+' of 4':'The last lesson',s.question)}
      <div class="options">${s.answers.map((a,k)=>`<button class="choice"><b>${'ABC'[k]}</b>${a}</button>`).join('')}</div>
      <p id="hint" role="status"></p>
      <button class="text-link" id="read">${book} Read the story again</button>`)
    $('#read').onclick=()=>lesson()
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!answer(g,k)) {
        b.classList.add('miss')
        b.disabled=true
        $('#hint').textContent='Try again. '+s.hint
        cue('wrong')
        return
      }
      cue('right')
      actions.celebrate(i)
      const id=['leaf','shield','sun','blade'][i]
      open('prize',`${medallion(s.symbol,i)}${heading(i<3?'Level '+(i+1)+' complete · Sadhak Lv. '+sadhakLevel(g):'The Eclipse Gate',s.power+' unlocked')}
        <p class="reward-line"><b>${lines[id].role}</b> “${lines[id].line}”</p>
        <p>${s.fact}</p>
        <div class="reward-summary">${i<3?`Use ${s.power} <kbd>${i+1}</kbd><br>`:''}${s.effect}</div>
        ${i<3?`<p class="mini">${trials[i].goal}, then open the journal to earn level II.</p>`:''}
        ${mainButton(i<3?'Open valley map':'Continue')}`)
      speak(id)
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
    const [x,y]=g.realm?[96,16]:coords(g.hero)
    const stopLabel=(s,i)=>{
      if(i<g.completed) return 'Read story again'
      if(i<3) return i===g.completed?'Next stop':s.power
      if(g.realm) return 'Beyond the gate · Grahan'
      if(g.portal) return 'Eclipse Gate'
      return g.battle?'Face the Senapati':'Boss fight'
    }
    open('journal',`
      ${heading('Veer · Sadhak Lv. '+sadhakLevel(g),g.practice===null?'Trail journal':'Practice journal')}
      <div class="journey">
        <svg viewBox="0 0 192 375" aria-label="Route map with your position">
          <path d="M96 346 Q86 334 106 293 C121 255 53 264 63 217 S134 182 126 137 Q124 95 96 53" fill="none" stroke="#c99757" stroke-width="4" stroke-dasharray="5 7"/>
          ${dots}
          <circle cx="${x}" cy="${y}" r="8" fill="#017bbb" stroke="#fff" stroke-width="3"/>
        </svg>
        <div><strong class="map-label">A Sadhak learns through practice. Earn a level for each trial and mastery quest.</strong>
        ${locs.map((s,i)=>`<button class="entry" data-site="${i}" ${i>=g.completed?'disabled':''}><b>${i+1}. ${s.name}</b><span>${stopLabel(s,i)}</span></button>`).join('')}
        <div class="legend"><i></i> You are here</div></div>
      </div>
      <button class="text-link" id="open-atlas">Valley map</button><div class="quests">${sites.map((s,i)=>i>=g.completed?'':`<button class="quest" data-quest="${i}" ${g.mastery[i]===1?'':'disabled'}>
        ${icon(s.symbol)}<span><b>${s.power} ${g.mastery[i]===2?'II':'I'}</b>
        <small>${g.mastery[i]===2?'Mastered · '+cooldown(g,i)+'s cooldown':g.mastery[i]===1?trials[i].quest+' · Answer now':trials[i].goal+' to begin'}</small></span></button>`).join('')}</div>
      ${mainButton('Back to the trail')}`)
    $('#open-atlas').onclick=()=>atlas({dialog,open,close,stage:g.completed,training:g.practice!==null,advance:map,exploring:true})
    for(const b of dialog.querySelectorAll('[data-quest]:enabled')) b.onclick=()=>challenge(+b.dataset.quest)
    dialog.querySelectorAll('.entry:enabled').forEach(b=>b.onclick=()=>lesson(Number(b.dataset.site),true))
    $('.primary').onclick=close
  }
  function guide(fromPause=false) {
    const touch=matchMedia('(pointer: coarse)').matches
    const moves=[
      ['Move','WASD or arrows','Left stick'],
      ['Look around','Drag or Q / E','Drag on the trail'],
      ['Sword combo','Hold Space or click','Hold the sword'],
      ['Dash and dodge','Shift','Tap the arrow'],
      ['Palm blast','B or right click','Tap Blast'],
      ['Power beam','Hold B','Hold Blast'],
      ['Thunder slam','Hold F and release when full','Hold Charge, then let go'],
      ['Powers','1 &nbsp; 2 &nbsp; 3','Tap a power'],
      ['Trail map','M','Tap the map']
    ]
    open('help',`
      ${heading('The Sun Temple','How to play')}
      <p>A hit breaks your charge. Dodge first or use Stone Shield. Beat each warden and answer the shrine’s question to earn a power.</p>
      <div class="guide">
        ${moves.map(([name,key,button])=>`<div><b>${name}</b>${touch?button:key}</div>`).join('')}
      </div>
      <p class="mini">Dash out of red marks just before impact to slow time. Strike incoming orbs to return them.</p>
      ${mainButton('Back')}`)
    $('.primary').onclick=()=>options(fromPause)
  }
  function pause() {
    const training=g.practice!==null
    open('paused',heading(training?'Practice':'Sadhak Lv. '+sadhakLevel(g),g.realm?'The Eclipse':sites[g.completed]?.name||arena.name)+
      `<div class="pause-menu">${mainButton('Resume')}
        <button id="map-link">Journal</button>
        <button id="tune">Options</button>
        <button id="trail">Retry checkpoint</button>
        <button id="restart">${training?'Restart level':'Restart journey'}</button>
        <button id="home">${training?'End practice':'Main menu'}</button>
      </div>`)
    $('.primary').onclick=close
    $('#map-link').onclick=map
    $('#trail').onclick=()=>{actions.revive();close()}
    $('#restart').onclick=()=>{
      if(!training) return confirmRestart(actions.restart)
      close()
      actions.practice(g.practice)
    }
    $('#tune').onclick=()=>options(true)
    $('#home').onclick=()=>{close();actions.home()}
  }
  function options(paused=false) {
    const slider=(key,label,max=1)=>`<label class="slider"><b>${label}</b><input type="range" min="0" max="${max}" step=".05" value="${settings[key]}" data-key="${key}"><output>${Math.round(settings[key]/max*100)}</output></label>`
    open('options',`${heading('The Sun Temple','Options')}
      <div class="guide sliders">${slider('music','Music')}${slider('voice','Dialogue')}${slider('effects','Sound effects')}${slider('shake','Camera shake')}
        <div class="slider"><b>Graphics</b><span class="choice-pair"><button data-quality="high" aria-pressed="${settings.quality==='high'}">Cinematic</button><button data-quality="low" aria-pressed="${settings.quality==='low'}">Performance</button></span></div>
      </div>
      <button id="instructions" class="text-link">How to play</button>
      ${mainButton(paused?'Back to pause':'Done')}`)
    $('#instructions').onclick=()=>guide(paused)
    dialog.querySelectorAll('input').forEach(i=>i.oninput=()=>{change(i.dataset.key,+i.value);i.nextElementSibling.textContent=Math.round(i.value/i.max*100)})
    dialog.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>{change('quality',b.dataset.quality);cue('uiok');dialog.querySelectorAll('[data-quality]').forEach(o=>o.setAttribute('aria-pressed',String(o===b)))})
    $('.primary').onclick=()=>{cue('uiback');paused?pause():close()}
  }
  function confirmRestart(restart) {
    open('confirm',heading('The Sun Temple','Start over?')+'<p>Your powers and points will be reset.</p>'+mainButton('Keep my progress')+'<button class="text-link" id="reset">Start over</button>')
    $('.primary').onclick=close
    $('#reset').onclick=()=>{close();restart()}
  }
  $('#pause').onclick=pause;$('#map').onclick=map
  powers.forEach((b,i)=>b.onclick=()=>{actions.power(i); b.blur()})
  return {display,announce,hideCard,lessons,say,quiet,number,combo,lesson,chapters,pause,map,close,guide,options,confirmRestart,notify,
    lowPrana(){ if(!actions.reduced) $('.prana').animate([{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:90,iterations:3}) },
    hurt(){ $('#damage').animate([{opacity:1},{opacity:0}],{duration:480}) },
    get paused(){return dialog.open||Boolean(actions.screen())},
    get modal(){return dialog.open},
    get kind(){return kind||actions.screen()},
  }
}
