import {chapters,chapterStatus} from './campaign.js'
import {history} from './settings.js'
import {cue} from './audio.js'
import {icon} from './icons.js'
import {contours} from './contours.js'
import {trim} from './menuArt.js'
import './atlas.css'

let sheet
// The path sits in the sheet's coordinate space. Targets stay finger-sized
// independently of how the square map fits this screen.
export function atlas({dialog,open,close,stage,practice,advance,review,training=false,exploring=false}) {
  const record=history(),travel=!!advance
  const cleared=travel?stage:record.won?4:Math.max(Math.min(record.count,3),stage)
  const trail=travel&&!exploring&&stage>0?chapters[stage-1].trail:null
  sheet??=contours().map((d,i)=>`<path class="line${i%4===3?' index':''}" d="${d}"/>`).join('')
  open('atlas',`
    <div class="valley">
      <svg aria-hidden="true" viewBox="0 0 1000 1000">${sheet}${chapters.slice(0,-1).map(({trail},i)=>
        `<path d="${trail}" class="trail ${i<cleared?'lit':''}"/>`).join('')}
        ${trail?`<circle class="traveller" r="11"><animateMotion path="${trail}" dur="1.55s" fill="freeze"/></circle>`:''}</svg>
      ${chapters.map(({point:[x,y],name,lesson},i)=>`<button type="button" aria-label="Level ${i+1}, ${name}" style="left:${x/10}%;top:${y/10}%" class="stop ${i<cleared?'done':''}" ${i===stage&&travel?'aria-current="step"':''} data-stage="${i}">${icon(lesson.symbol)}</button>`).join('')}
    </div>
    <div class="itinerary">
      <h1 id="panel-title"></h1>
      <p class="atlas-foe"></p>
      <div class="teaching"></div>
      <button class="primary gilt" id="travel">${trim}<span></span></button>
      <button class="text-link" id="return-map"></button>
    </div>`,!travel||training)
  const get=s=>dialog.querySelector(s),go=get('#travel'),back=get('#return-map')
  let selected=stage
  function select(i) {
    selected=(i+4)%4
    const {name,foe,lesson}=chapters[selected]
    const current=selected===stage,status=!travel&&selected>=cleared?'':chapterStatus(selected,stage,cleared)
    for(const b of dialog.querySelectorAll('[data-stage]'))b.setAttribute('aria-pressed',String(+b.dataset.stage===selected))
    get('h1').textContent=name
    get('.atlas-foe').textContent=foe
    get('.teaching').innerHTML=icon(lesson.symbol)+'<span>'+lesson.power+'</span>'+(status?'<small>'+status+'</small>':'')
    go.querySelector('span').textContent=exploring?'Resume':travel?(current?'Enter':'Return to level '+(stage+1)):'Practise'
    back.textContent=exploring?'Journal':travel||record.count?'Teachings':'Menu'
    go.onclick=()=>{
      cue('uiok')
      if(travel&&!exploring&&!current) return select(stage)
      close()
      if(!travel)practice(selected)
    }
  }
  for(const b of dialog.querySelectorAll('[data-stage]'))b.onclick=()=>{cue('uimove');select(+b.dataset.stage)}
  dialog.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault();select(selected+(e.key==='ArrowRight'?1:-1));cue('uimove')
  }
  back.onclick=travel?advance:record.count?review:close
  select(stage)
  go.focus({preventScroll:true})
}

export function notebook({dialog,open,close,back,training,game}) {
  const record=history()
  const count=training?(game.won||game.hero.radiant?4:game.completed):record.count
  open('notebook',`
    <h1 id="panel-title">Teachings</h1>
    <div class="memories">${chapters.map(({name,lesson:l},i)=>{
      const open=i<count,m=training?game.mastery[i]===2:record.mastery[i]
      return `<div class="memory${open?'':' sealed'}">${icon(open?l.symbol:'lock')}<div><strong>${open?l.title:name}</strong>
      ${open?'<span>'+l.fact+'</span><small>'+l.power+(m?' II':'')+'</small>':''}</div></div>`
    }).join('')}</div>
    <button class="primary gilt">${trim}<span>Back</span></button>`)
  dialog.querySelector('.primary').onclick=back||close
}
