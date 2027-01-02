import {arena,clamp,realm,rift,sites,trials} from './journey.js'
import {amara} from './village.js'
import {newGame} from './battle.js'
import {lines,mouthAt,shotDuration} from './dialogue.js'
import {cue} from './audio.js'

// All camera tracks use world coordinates. The cast has its own poses so even
// a finishing attack at the very edge of the arena can cut to the same shots.
const {hero,boss}=newGame(1)
const champion={...hero,x:0,z:arena.z,angle:2.86}
// Demons in the scenes are puppets with their own ids and clocks.
export const actor=(id,type,x,z,angle,state='roam',t=0,extra={})=>({...boss,id,type,boss:type==='king'||type==='grahan',x,z,angle,state,t,speed:0,root:0,...extra})
const king=(state='roam',t=0,extra={})=>actor(-10,'king',boss.x,boss.z,extra.angle??Math.PI,state,t,extra)
const grahan=(state='roam',t=0,extra={})=>actor(-11,'grahan',realm.x,realm.z-6,extra.angle??Math.PI,state,t,extra)
const act=(who,move,t)=>who('attack',t,{move})
const patrol=facing=>[actor(-1,'imp',-.4,-14.5,facing),actor(-2,'brute',5.2,-17.5,facing-.3),actor(-3,'caster',1.1,-18.6,facing+.1),actor(-4,'imp',7.2,-13.6,facing-.5)]
const shrine=sites[0]
function ease(k) {
  const u=clamp(k,0,1)
  return u*u*(3-2*u)
}
const films={
  intro:[
    {
      seconds:3.7,speaker:'Amara Village',voice:'theft',
      camera:(u,k)=>({focus:amara,dusk:.16+.82*ease(k),eye:[-2.7+2*u,6.6-3.2*u,-2+5*u],look:[0,2,13.5],fov:51}),
      at:.25,effect(){cue('bell')}
    },
    {
      seconds:4.9,speaker:'The stolen sun',voice:'shadow',
      camera:(u,k)=>({focus:amara,dusk:1,demons:[k<.23?grahan('spawn',k*5,{...amara,angle:0}):grahan('attack',(k-.23)*3.6,{...amara,angle:0,move:'summon'})],
        eye:[2-2.7*u,1.6+.78*u,-1+2*u],look:[0,3.1,12],fov:52}),
      at:1.55,effect(scene){cue('thunder');scene.fx.thunder(amara);scene.fx.wave(amara,0xb059e0,10)}
    },
    {
      seconds:4.4,speaker:'The forest shrine',voice:'siege',
      camera:u=>({focus:shrine,dusk:.88,demons:patrol(Math.PI),eye:[-1+5*u,3.1+1.5*u,-6-10*u],look:[3,2.45,-24],fov:46}),
      at:2.6,effect(scene){cue('storm');scene.fx.burst(shrine,0xb44dff,38,3);scene.fx.wave(shrine,0xb44dff,5)}
    },
    {
      seconds:4.6,speaker:'Senapati',voice:'order',title:['Senapati','Commander of Grahan’s army'],
      camera:(u,k)=>({focus:arena,demons:[king('command',4.2*k)],dusk:1,fill:1.5,eye:[-3+4*u,1.3+.9*u,-122.8-3.6*u],look:[0,3.24,-136],fov:46}),
      at:1.86,effect(){cue('switch')}
    },
    {
      seconds:3.6,speaker:'Veer · Sadhak of Amara',voice:'route',
      camera:(u,k)=>({dusk:.52,fill:1.15,hero:{...hero,angle:2.58+.34*u,emote:'resolve',phase:k},eye:[-3+3.6*u,1.2+.48*u,4.8-u],look:[0,1.45,0],fov:42}),
      at:1.2,effect(scene) {cue('switch');scene.fx.wave(hero,0xffd257,3)}
    }
  ],
  battle:[
    {
      seconds:3.6,speaker:'Senapati',voice:'challenge',title:['Senapati','Keeper of the Eclipse Gate'],
      camera:(u,k)=>({focus:arena,demons:[k>.12?act(king,'summon',(k-.12)*3.35):king()],dusk:1,eye:[-3+4*u,1.2+.45*u,-121.5-5*u],look:[0,2.75,-136],fov:46}),
      at:1.3,effect(scene) {cue('storm');cue('roar',{type:'king'});scene.fx.thunder(boss);scene.fx.roar(boss)}
    },
    {
      seconds:2.95,speaker:'Veer',voice:'answer',
      camera:u=>({hero:{...hero,z:-125,emote:'resolve',phase:u},dusk:.87,demons:[king()],eye:[2.8-u,2+1.4*u,-120-u],look:[-.65,1.8,-132],fov:48}),
      at:.55,effect(scene) {cue('switch');scene.fx.burst({x:0,z:-125},0xffd81b,30)}
    }
  ],
  // The Senapati falls and the way to his master opens.
  rift:[
    {
      seconds:3.4,speaker:'Senapati',voice:'armour',
      camera:(u,k)=>({focus:arena,demons:[k<.5?king('stun',k*3):king('dead',(k-.5)*3.4*1.25)],dusk:1,eye:[-3.4+3.4*u,1.5+1.1*u,-127.5+1.5*u],look:[0,2.2,-136],fov:44}),
      at:1.8,effect(scene) {cue('defeat',{type:'king',boss:true});scene.fx.burst(boss,0xb44dff,60,5)}
    },
    {
      seconds:4.8,speaker:'The Eclipse Gate',voice:'gate',
      camera:(u,k)=>({focus:rift,dusk:1,gate:{rise:ease(k*2.3),open:ease((k-.48)*2.6)},eye:[5.4-5.4*u,1.3+2*u,-128+2.4*u],look:[0,3.1+.3*u,rift.z],fov:50,rush:k>.46&&k<.6?.7:0}),
      at:.25,effect(scene) {cue('gaterise');scene.fx.gateRise(rift)}
    },
    {
      seconds:2.8,speaker:'Veer',voice:'found',
      camera:u=>({hero:{...hero,x:-.6,z:-131,angle:3.5-.25*u},dusk:1,gate:{rise:1,open:1},eye:[-2.2+.7*u,1.5+.1*u,-126.8],look:[.2,2,-134],fov:46}),
      at:.4,effect() {cue('switch')}
    }
  ],
  eclipse:[
    {
      seconds:4.3,speaker:'Beyond the gate',voice:'island',
      camera:u=>({realm:true,focus:realm,hero:{...hero,x:realm.x,z:realm.z+9.5,angle:0},eye:[realm.x+15-13.5*u,10-6.2*u,realm.z+27-11*u],look:[realm.x,4.4+1.4*u,realm.z-10],fov:52,fade:1-ease(u*4),veil:0xf4e6ff}),
      at:.2,effect() {cue('title')}
    },
    {
      seconds:4.6,speaker:'Grahan',voice:'grahan',title:['Grahan','Lord of the eclipse'],
      camera:(u,k)=>({realm:true,focus:realm,demons:[k<.34?grahan('spawn',k*4.6):act(grahan,'summon',(k-.34)*2.75)],eye:[realm.x-4.2+5.4*u,1.2+1.1*u,realm.z+4.6-1.2*u],look:[realm.x,3.2+.7*u,realm.z-6],fov:52,rush:k>.5&&k<.66?.6:0}),
      at:2.45,effect(scene) {cue('enrage');cue('title');scene.fx.roar({...boss,x:realm.x,z:realm.z-6});scene.fx.wave({x:realm.x,z:realm.z-6},0xffa040,15)}
    },
    {
      seconds:3.2,speaker:'Veer',voice:'defiance',
      camera:(u,k)=>({realm:true,focus:realm,hero:{...hero,radiant:true,x:realm.x,z:realm.z+6,angle:Math.PI-.35+.25*u,emote:'resolve',phase:k},eye:[realm.x-1.7+1.2*u,1.2+.5*u,realm.z+10.6-.5*u],look:[realm.x+.1,1.65,realm.z+6],fov:42}),
      at:.8,effect(scene) {cue('charged');cue('switch');scene.fx.wave({x:realm.x,z:realm.z+6},0xffd257,5);scene.fx.burst({x:realm.x,z:realm.z+6},0xffd257,34)}
    }
  ],
  finale:[
    {
      seconds:4.4,speaker:'Grahan',voice:'shatter',
      camera:(u,k)=>({
        realm:true,focus:realm,eye:[realm.x-4+6.5*u,1.6+2.4*u,realm.z+4+5*u],look:[realm.x,3.5+.6*u,realm.z-6],fov:50,rush:k>.37&&k<.6?.8:0,
        demons:[k<.42?grahan('stun',k*4.4):grahan('dead',(k-.42)*4.4*1.35)],dawn:ease((k-.5)*2.2),fade:k>.40&&k<.52?1-Math.abs(k-.46)/.06:0,veil:0xfff4d8
      }),
      at:.15,effect(scene) {cue('shatter');cue('defeat',{type:'grahan',boss:true});scene.fx.shatter({...boss,x:realm.x,z:realm.z-6})}
    },
    {
      seconds:3.8,speaker:'The Sun',voice:'dawn',
      camera:u=>({realm:true,focus:realm,dawn:1,hero:{...hero,radiant:true,x:realm.x-.9,z:realm.z+4,angle:0},eye:[realm.x+1.3,2.1+.5*u,realm.z+10.5-1.4*u],look:[realm.x,4.6+1.1*u,realm.z-10],fov:54,fade:Math.max(0,(u-.9)*8),veil:0xfff0cc}),
      at:.4,effect(scene) {cue('unlock');scene.fx.wave({x:realm.x,z:realm.z},0xffe08a,15);scene.fx.burst({x:realm.x-.9,z:realm.z+4},0xffe24d,50,4)}
    },
    {
      seconds:4.4,speaker:'Veer',voice:'warmth',
      camera:(u,k)=>({hero:{...champion,emote:'relief',phase:k},radiance:ease((k-.32)*3.8),eye:[-2.8+4.3*u,1.7+2*u,-126+6*u],look:[0,1.86,-132],fov:46,fade:Math.max(0,1-k*7),veil:0xfff0cc}),
      at:1.7,effect(scene) {
        cue('unlock');scene.fx.wave(champion,0xffd257,9)
        for(const x of [-2.6,2.6]) scene.fx.burst({x,z:champion.z},0xffe24d,44,3)
      }
    },
    {
      seconds:5.2,speaker:'Amara Village',voice:'homecoming',
      camera:(u,k)=>({focus:amara,hero:{...hero,z:7.5,angle:Math.PI},dusk:.6*(1-ease(k*2.6)),
        eye:[-1.6+2.5*u,2.15+4.65*u,-.5-4*u],look:[0,1.4+.15*u,11],fov:52,fade:1-ease(k*5),veil:0xfff0cc}),
      at:.42,effect(scene){
        cue('bell');scene.fx.wave(amara,0xffdd72,11)
        for(const x of [-2.8,2.8])scene.fx.burst({x,z:13},0xffc55e,42,4)
      }
    }
  ]
}
export const filmNames=Object.keys(films)

// A single clock drives frames, subtitles and one-shot effects. Advancing over a
// cue on a slow frame must trigger it exactly once. Skipping discards the clock.
export function filmPlayer(name,scene,reduced,caption) {
  const shots=films[name].map(shot=>({...shot,seconds:shotDuration(shot)}))
  const total=shots.reduce((sum,s)=>sum+s.seconds,0)
  let index=-1,time=0,started=0,fired=false
  return {
    advance(dt,aspect) {
      time+=dt
      if(time>=total) return null
      if(index<0||time>=started+shots[index].seconds) {
        if(index>=0) started+=shots[index].seconds
        index++
        while(time>=started+shots[index].seconds) started+=shots[index++].seconds
        fired=false
        const shot=shots[index]
        caption(shot.speaker,lines[shot.voice].line,shot.title,shot.voice,time-started)
        if(index>0) cue('dash')
      }
      const shot=shots[index],local=time-started,k=local/shot.seconds
      if(!fired&&local>=shot.at) {
        fired=true
        shot.effect(scene)
      }
      const frame=shot.camera(reduced?.55:ease(k),k)
      if(frame.hero) frame.hero.mouth=mouthAt(shot.voice,local)
      if(reduced) frame.rush=0
      if(aspect<1) frame.fov+=Math.min(28,(1-aspect)*48)
      return {frame,progress:time/total}
    }
  }
}

// ------------------------------------------------------------------ character gallery
export const roster=[
  {id:'veer',name:'Veer',role:'Sadhak of the valley',text:'A student of the sword. Veer grows stronger by practising each new skill and learning its story.',zoom:5.2,look:1.2},
  {id:'imp',name:'Imp',role:'Shadow scout',text:'Circles in packs, then leaps with both claws. Any clean cut interrupts the jump.',zoom:4.9,look:1.05},
  {id:'brute',name:'Brute',role:'Mace bearer',text:'Shrugs off light cuts. Step out of the red circle, then answer with a heavy blow.',zoom:7.6,look:1.45},
  {id:'caster',name:'Sorcerer',role:'Masked orb thrower',text:'Keeps its distance. Cut a shadow orb and it flies straight back to its owner.',zoom:6.4,look:1.4},
  {id:'king',name:'Senapati',role:'Commander of Grahan’s army',text:'Smashes, sweeps and charges. Hit him hard enough and he is dazed.',zoom:12.2,look:2.4},
  {id:'grahan',name:'Grahan',role:'The Eclipse',text:'Four arms, falling stars and a stolen sun. Dash through the ripples.',zoom:16.5,look:3.3},
  ...trials.map((w,i)=>({id:w.name,warden:w,name:w.name,role:'Warden of the '+sites[i].name,
    text:w.tactic,zoom:[6,9.3,8.5][i],look:[1.3,1.75,1.7][i]}))
]
const shows={veer:['slash1','slash2','slash3','slash4'],imp:['attack'],brute:['attack'],caster:['attack'],king:['attack','sweep','summon'],grahan:['sweep','rain','volley','attack']}
export function galleryShot(pick,pickTime,aspect) {
  const tall=aspect<=1
  const r=roster.find(r=>r.id===pick),far=pick==='grahan',home=far?realm:arena,x=home.x,z=home.z+(far?0:2)
  const type=r.warden?.type??pick
  const turn=pickTime*.32,list=shows[type],cycle=3.4,k=pickTime%cycle,move=list[Math.floor(pickTime/cycle)%list.length]
  const moving=k>1.3,zoom=r.zoom*(tall?1.5:1),a=.25+Math.sin(turn)*.55,shift=tall?0:-zoom*.2
  const shot={focus:{x,z},fill:1.5,dusk:far?0:.55,realm:far,gate:far?null:{rise:1,open:1},eye:[x+Math.sin(a)*zoom-shift*Math.cos(a),r.look+zoom*.13,z+Math.cos(a)*zoom+shift*Math.sin(a)],look:[x-shift*Math.cos(a),r.look+(tall?-zoom*.12:0),z+shift*Math.sin(a)],fov:40}
  if(pick==='veer') shot.hero={...hero,x,z,angle:Math.PI,radiant:true,act:moving?{name:move,t:k-1.3,id:Math.floor(pickTime/cycle)}:null}
  else shot.demons=[actor(-30-roster.indexOf(r),type,x,z,Math.PI,moving?'attack':'roam',moving?k-1.3:pickTime,{move,warden:r.warden,scale:r.warden?1.36:1})]
  return shot
}
