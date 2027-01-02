import {icon} from './icons.js'
import {corner,trim} from './menuArt.js'
import {sites,arena,rift,clamp,trials,fields} from './journey.js'
import {cue,speak,stopDialogue} from './audio.js'
import {lines,lead} from './dialogue.js'
import {atlas,notebook} from './atlas.js'
import {change,settings,history} from './settings.js'
import {answer,master,cooldown,sadhakLevel,lessonOf,remaining,CHARGE_TIME,MAX_ENERGY,SHIELD_TIME,BLAZE_TIME,HERO} from './battle.js'

const $=selector=>document.querySelector(selector)
const action=(id,label,key,name=id)=>`<button class="act" id="${id}" aria-label="${label}">${icon(name)}<kbd>${key}</kbd></button>`
export function buildUI(game,actions) {
  const g=game
  $('#game').innerHTML=`
    <div id="hud">
      <div class="status">
        <div id="sadhak" role="img"><b></b></div>
        <div class="vitals">
          <div class="hearts" role="img">${'<i class="heart"></i>'.repeat(5)}</div>
          <div class="prana"><i></i></div>
          <div class="score">${icon('coin')}<strong id="points">0</strong></div>
        </div>
      </div>
      <div id="objective">
        <div class="plaque"></div>
        <div id="title"></div>
        <div id="boss-meter"><i></i></div>
        <div class="progress"><div id="quest-progress">${'<i class="ornament"></i>'.repeat(3)}</div><div id="task"></div></div>
      </div>
      <nav>
        <button class="round" id="sound" aria-label="Mute sounds">${icon('sound')}</button>
        <button class="round" id="map" aria-label="Journal">${icon('map')}</button>
        <button class="round" id="pause" aria-label="Pause game">${icon('pause')}</button>
      </nav>
      <div id="pointer" aria-hidden="true"><div id="pointer-icon"></div><b></b></div>
      <div id="dialogue" role="status" hidden><b></b> <span></span></div>
      <div id="message" role="status"></div>
      <div id="level-card" hidden><strong></strong></div>
      <div class="touch" id="joystick"><i></i></div>
      <div id="charge-meter" hidden><i></i></div>
      <div class="actions">
        ${sites.map((s,i)=>`<button class="act power p${i} locked" data-power="${i}" aria-label="${s.power}">${icon(s.symbol)}<small></small><kbd>${i+1}</kbd></button>`).join('')}
        ${action('blast','Palm blast. Hold for a beam','B')}
        ${action('charge','Hold to charge the sword','F','bolt')}
        ${action('dash','Dash','Shift')}
        ${action('attack','Swing sword','Space','sword')}
      </div>
      <div id="numbers" aria-hidden="true"></div>
      <div id="combo" aria-hidden="true"><b></b></div>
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
    g.hero.reply=g.speech=null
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
    const voice=lines[id].mouth?{id,role,at:performance.now()}:null
    g.hero.reply=role==='Veer'?voice:null
    g.speech=role==='Veer'?null:voice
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
    const key=[warden?.id,warden?.hp,warden?.phase,...g.mastery,h.hp,n,battle,boss.hp,boss.type,g.score,left,gate,h.radiant].join('-')
    if(key!==shown) {
      shown=key
      hearts.setAttribute('aria-label',h.hp+' of 5 hearts')
      Array.from(hearts.children).forEach((el,i)=>el.classList.toggle('lost',i>=h.hp))
      hearts.classList.toggle('last',h.hp===1)
      setText(score,g.score)
      setText($('#sadhak b'),sadhakLevel(g))
      $('#sadhak').setAttribute('aria-label','Level '+sadhakLevel(g))
      $('#map').classList.toggle('quest-ready',g.mastery.includes(1))
      setText(title,warden?warden.warden.name:battle?boss.type==='grahan'?'Grahan':'Senapati':s.name)
      setText(task,warden||battle||gate||n===3||!left?'':left+' left')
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
        b.setAttribute('aria-label',sites[i].power+(i<n?'':', locked'))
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
    meter.classList.toggle('full',h.charge>=CHARGE_TIME)
    if(h.charge) meter.querySelector('i').style.transform='scaleX('+Math.min(1,h.charge/CHARGE_TIME)+')'
    $('#attack').classList.toggle('using',!!h.act?.name.startsWith('slash'))
    $('#blast').classList.toggle('cooling',h.energy<HERO.blast.cost)
    $('#blast').classList.toggle('using',!!h.beam)
    $('#charge').classList.toggle('using',!!h.charge)
    $('#dash').classList.toggle('cooling',h.recover>0)
    pointer.hidden=battle||dialog.open||!$('#level-card').hidden
    if(!pointer.hidden) {
      const m=scene.marker(g)
      const edge=m.behind||m.x<36||m.x>innerWidth-36||m.y>innerHeight*.82
      const type=edge?'arrow':m.enemy||n===3&&!gate?'sword':gate?'eclipse':'shrine'
      // On screen demons are plain to see. Only point at the ones that are not.
      pointer.style.visibility=m.enemy&&!edge?'hidden':''
      if(type!==lastMark) {
        $('#pointer-icon').innerHTML=icon(type)
        lastMark=type
      }
      // Stay below the objective and above the thumbs.
      const ceiling=$('#objective').getBoundingClientRect().bottom+52
      const x=edge?innerWidth*(.5+.39*Math.cos(m.direction)):clamp(m.x,39,innerWidth-39)
      const y=edge?innerHeight*(.5+.26*Math.sin(m.direction)):clamp(m.y-20,Math.min(ceiling,innerHeight*.45),innerHeight*.69)
      pointer.style.transform='translate3d('+x+'px,'+y+'px,0)'
      if(edge) $('#pointer-icon .icon').style.transform='rotate('+m.direction+'rad)'
      pointer.classList.toggle('target',m.enemy)
      setText(pointer.querySelector('b'),m.enemy?'':m.d+' m')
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
    dialog.innerHTML='<div class="frame"><div class="paper">'+(dismiss?`<button class="exit" aria-label="Close">${icon('close')}</button>`:'')+content+'</div><div class="corners" aria-hidden="true">'+corner.repeat(4)+'</div></div>'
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
  // Arrow keys walk through the buttons of any panel, as they do on the main menu.
  dialog.addEventListener('keydown',e=>{
    if(!['ArrowDown','ArrowUp'].includes(e.key)||e.target.matches('input')) return
    e.preventDefault()
    const list=[...dialog.querySelectorAll('.paper button:enabled:not(.exit),.paper input')],i=list.indexOf(document.activeElement)
    list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length]?.focus();cue('uimove')
  })
  const heading=title=>`<h1 id="panel-title">${title}</h1>`
  const mainButton=text=>`<button class="primary gilt">${trim}<span>${text}</span></button>`
  const medallion=(name,i)=>`<div class="seal p${i}">${icon(name)}</div>`
  const choices=answers=>`<div class="options">${answers.map(a=>`<button class="choice">${a}</button>`).join('')}</div><p id="hint" role="status"></p>`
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
    open('challenge',heading(trial.question)+`<p>${trial.story}</p>${choices(trial.answers)}
      <button class="text-link" id="journal-back">Journal</button>`)
    $('#journal-back').onclick=map
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!master(g,i,k)){
        cue('wrong');b.classList.add('miss');b.disabled=true
        $('#hint').textContent=trial.hint
        return
      }
      cue('right');actions.celebrate(i)
      open('mastered',medallion(site.symbol,i)+heading(site.power+' II')+`<p>Recharges in ${cooldown(g,i)} seconds</p>`+mainButton('Continue'))
      $('.primary').onclick=close
    })
  }
  function lesson(index=g.portal?3:g.completed,review=false) {
    const s=sites[index]||rift
    open(review?'review':'story',medallion(s.symbol,index)+heading(s.title)+`<p>${s.story}</p>`+mainButton(review?'Journal':'Continue'))
    $('.primary').onclick=review?map:quiz
  }
  function quiz() {
    const i=g.portal?3:g.completed,s=lessonOf(g)
    open('quiz',heading(s.question)+choices(s.answers)+'<button class="text-link" id="read">Read again</button>')
    $('#read').onclick=()=>lesson()
    dialog.querySelectorAll('.choice').forEach((b,k)=>b.onclick=()=>{
      if(!answer(g,k)) {
        b.classList.add('miss')
        b.disabled=true
        $('#hint').textContent=s.hint
        cue('wrong')
        return
      }
      cue('right')
      actions.celebrate(i)
      const id=['leaf','shield','sun','blade'][i]
      open('prize',medallion(s.symbol,i)+heading(s.power)+`<p class="reward-summary">${s.effect}</p>
        <p class="reward-line"><b>${lines[id].role}</b> ${lines[id].line}</p>${mainButton('Continue')}`)
      speak(id)
      $('.primary').onclick=close
    })
  }
  function map() {
    open('journal',heading('Journal')+`
      <div class="stages">${[...sites,arena].map((s,i)=>{
        const done=i<g.completed,m=g.mastery[i]
        return `<div class="stage${done?'':i===g.completed?' here':' sealed'}">
          <button class="entry" data-site="${i}" ${done?'':'disabled'}>${icon(s.symbol||'eclipse')}${s.name}</button>
          ${done?`<button class="quest" data-quest="${i}" ${m===1?'':'disabled'}>${s.power} ${m===2?'II':'I'}<small>${m===2?'Mastered':m===1?'Master it':trials[i].goal}</small></button>`:''}</div>`
      }).join('')}</div>
      <div class="row">${mainButton('Resume')}<button class="text-link" id="open-atlas">Map</button></div>`)
    $('#open-atlas').onclick=()=>atlas({dialog,open,close,stage:g.completed,training:g.practice!==null,advance:map,exploring:true})
    for(const b of dialog.querySelectorAll('[data-quest]:enabled')) b.onclick=()=>challenge(+b.dataset.quest)
    dialog.querySelectorAll('.entry:enabled').forEach(b=>b.onclick=()=>lesson(Number(b.dataset.site),true))
    $('.primary').onclick=close
  }
  function guide(fromPause=false) {
    const touch=document.documentElement.dataset.input==='touch'
    const moves=[
      ['Move','W A S D','Left stick'],['Look','Drag, or Q and E','Drag the scene'],
      ['Sword','Space',icon('sword')],['Dash','Shift',icon('dash')],
      ['Palm blast','B',icon('blast')],['Beam','Hold B','Hold '+icon('blast')],
      ['Dash cut','F',icon('bolt')],['Thunder','Hold F','Hold '+icon('bolt')],
      ['Powers','1 2 3',sites.map(s=>icon(s.symbol)).join('')],['Journal','M',icon('map')]
    ]
    open('help',heading('Controls')+`<dl class="guide">${moves.map(([name,key,button])=>`<div><dt>${name}</dt><dd>${touch?button:key}</dd></div>`).join('')}</dl>${mainButton('Back')}`)
    $('.primary').onclick=()=>options(fromPause)
  }
  function pause() {
    const training=g.practice!==null
    open('paused',heading(g.realm?'The Eclipse':sites[g.completed]?.name||arena.name)+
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
    const slider=(key,label,max=1)=>`<label class="slider"><b>${label}</b><input type="range" min="0" max="${max}" step=".05" value="${settings[key]}" data-key="${key}" style="--at:${settings[key]/max}"></label>`
    open('options',`${heading('Options')}
      <div class="sliders">${slider('music','Music')}${slider('voice','Dialogue')}${slider('effects','Effects')}${slider('shake','Camera shake')}
        <div class="slider"><b>Graphics</b><span class="choice-pair"><button data-quality="high" aria-pressed="${settings.quality==='high'}">High</button><button data-quality="low" aria-pressed="${settings.quality==='low'}">Fast</button></span></div>
      </div>
      <div class="row">${mainButton('Done')}<button id="instructions" class="text-link">Controls</button></div>`)
    $('#instructions').onclick=()=>guide(paused)
    dialog.querySelectorAll('input').forEach(i=>i.oninput=()=>{change(i.dataset.key,+i.value);i.style.setProperty('--at',i.value/i.max)})
    dialog.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>{change('quality',b.dataset.quality);cue('uiok');dialog.querySelectorAll('[data-quality]').forEach(o=>o.setAttribute('aria-pressed',String(o===b)))})
    $('.primary').onclick=()=>{cue('uiback');paused?pause():close()}
  }
  function confirmRestart(restart) {
    open('confirm',heading('Start over?')+`<p>Your powers and points will be lost.</p><div class="row">${mainButton('Keep playing')}<button class="text-link" id="reset">Start over</button></div>`)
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
