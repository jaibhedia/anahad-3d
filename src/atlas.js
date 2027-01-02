import mapArt from './paintings/valley-map.jpg?url'
import {chapters,chapterStatus} from './campaign.js'
import {history} from './settings.js'
import {cue} from './audio.js'
import {icon} from './icons.js'
import './atlas.css'

// The path sits in the image's coordinate space. Targets stay finger-sized
// independently of how the square illustration fits this screen.
export function atlas({dialog,open,close,stage,practice,advance,review,training=false,exploring=false}) {
  const record=history(),travel=!!advance
  const cleared=travel?stage:record.won?4:Math.max(Math.min(record.count,3),stage)
  const trail=travel&&!exploring&&stage>0?chapters[stage-1].trail:null
  const title=travel&&!exploring?'The journey continues':'Valley map'
  open('atlas',`
    <div class="valley">
      <img alt="" src="${mapArt}">
      <svg aria-hidden="true" viewBox="0 0 1000 1000">${chapters.slice(0,-1).map(({trail},i)=>
        `<path d="${trail}" class="${i<cleared?'lit':''}"/>`).join('')}
        ${trail?`<g class="traveller"><circle r="15" fill="#ffad36" opacity=".55"/><circle r="8" fill="#fffbd2"/>
          <animateMotion path="${trail}" dur="1.55s" fill="freeze"/></g>`:''}</svg>
      ${chapters.map(({point:[x,y],name},i)=>`<button type="button" aria-label="Level ${i+1} · ${name}" style="left:${x/10}%;top:${y/10}%" class="stop ${i<cleared?'done':''}" ${i===stage&&travel?'aria-current="step"':''} data-stage="${i}"><span>${['I','II','III','IV'][i]}</span></button>`).join('')}
    </div>
    <div class="itinerary">
      <div class="eyebrow">${training?'Practice':title} · Beta</div>
      <div class="atlas-heading"><button class="prev" aria-label="Previous level">‹</button><h1 id="panel-title"></h1><button class="next" aria-label="Next level">›</button></div>
      <div class="atlas-foe"></div>
      <p></p>
      <div class="teaching"></div>
      <button class="primary" id="travel"></button>
      <button class="text-link" id="return-map"></button>
    </div>`,!travel)
  const get=s=>dialog.querySelector(s),go=get('#travel'),back=get('#return-map')
  let selected=stage
  function select(i) {
    selected=(i+4)%4
    const {name,chapter,text,foe,lesson}=chapters[selected]
    const current=selected===stage,status=!travel&&selected>=cleared?'To learn':chapterStatus(selected,stage,cleared)
    for(const b of dialog.querySelectorAll('[data-stage]'))b.setAttribute('aria-pressed',String(+b.dataset.stage===selected))
    get('h1').textContent=name
    get('.atlas-foe').textContent=chapter+'  ·  '+foe
    get('p').textContent=text
    get('.teaching').innerHTML=icon(lesson.symbol)+'<span>'+lesson.power+'</span><small>'+status+'</small>'
    go.textContent=exploring?'Resume journey':travel?(current?'Enter level '+(stage+1):'Return to level '+(stage+1)):'Practise level '+(selected+1)
    back.textContent=exploring?'Back to journal':travel?'Review teachings':record.count?'Saved teachings':'Back to menu'
    go.onclick=()=>{
      cue('uiok')
      if(travel&&!exploring&&!current) return select(stage)
      close()
      if(!travel)practice(selected)
    }
  }
  for(const b of dialog.querySelectorAll('[data-stage]'))b.onclick=()=>{cue('uimove');select(+b.dataset.stage)}
  get('.prev').onclick=()=>{cue('uimove');select(selected-1)}
  get('.next').onclick=()=>{cue('uimove');select(selected+1)}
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
  const names=['Healing','Craft','Time','Astronomy']
  open('notebook',`
    <div class="eyebrow">${training?'Practice':'Sadhak’s journal'} · ${count} of 4</div>
    <h1 id="panel-title">What you learned</h1>
    <div class="memories">${chapters.map(({lesson:l},i)=>{
      const open=i<count,m=training?game.mastery[i]===2:record.mastery[i]
      return `<div class="memory">${icon(open?l.symbol:'lock')}<div><strong>${open?l.title:names[i]}</strong>
      <span>${open?l.fact:'Find this teaching in level '+(i+1)+'.'}</span>
      ${open?'<small>'+l.power+(m?' II':'')+'</small>':''}</div></div>`
    }).join('')}</div>
    <button class="primary">${back?'Back to map':'Back'}</button>`)
  dialog.querySelector('.primary').onclick=back||close
}
