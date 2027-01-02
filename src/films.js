import {arena,clamp,fields,realm,rift,sites,trials} from './journey.js'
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
// A scripted performance, played on the clock of the recording it belongs to.
const perform=(who,pose,t)=>who('roam',t,{pose})
const patrol=facing=>[actor(-1,'imp',-.4,-14.5,facing),actor(-2,'brute',5.2,-17.5,facing-.3),actor(-3,'caster',1.1,-18.6,facing+.1),actor(-4,'imp',7.2,-13.6,facing-.5)]
const shrine=sites[0]
function ease(k) {
  const u=clamp(k,0,1)
  return u*u*(3-2*u)
}
const veer=(emote,s,length,extra)=>({...hero,emote,phase:Math.min(.999,s/length),...extra})
const gatehead={x:rift.x,y:3.5,z:rift.z},kingFace={x:boss.x,y:3.7,z:boss.z},eclipseFace={x:realm.x,y:4.9,z:realm.z-6}
// camera(u,k,s): u eases across the shot, k runs evenly and s counts seconds, which the speech follows.
// People face whoever they are talking to, and the lens goes where their faces are.
const films={
  intro:[
    {
      seconds:4.2,speaker:'Amara Village',voice:'theft',
      camera:(u,k)=>({focus:amara,dusk:.16+.82*ease(k),eye:[-2.7+2*u,6.6-3.2*u,-2+5*u],look:[0,2,13.5],fov:51}),
      beats:[[.25,()=>cue('bell')]]
    },
    {
      seconds:5.1,speaker:'The stolen sun',voice:'shadow',
      camera:(u,k,s)=>({focus:amara,dusk:1,demons:[s<1.35?grahan('spawn',s*1.15,{...amara,angle:0}):grahan('attack',(s-1.35)*.95,{...amara,angle:0,move:'summon'})],
        eye:[2-2.7*u,1.6+.78*u,-1+2*u],look:[0,3.1+.5*u,12],fov:52}),
      beats:[[1.55,scene=>{cue('thunder');scene.fx.thunder(amara)}],[2.3,scene=>{cue('roar',{type:'grahan'});scene.fx.wave(amara,0xb059e0,10)}]]
    },
    {
      seconds:4.6,speaker:'The forest shrine',voice:'siege',
      camera:u=>({focus:shrine,dusk:.88,demons:patrol(Math.PI),eye:[-1+5*u,3.1+1.5*u,-6-10*u],look:[3,2.45,-24],fov:46}),
      beats:[[2.6,scene=>{cue('storm');scene.fx.burst(shrine,0xb44dff,38,3);scene.fx.wave(shrine,0xb44dff,5)}]]
    },
    {
      seconds:5.1,speaker:'Senapati',voice:'order',title:['Senapati','Commander of Grahan’s army'],
      camera:(u,k,s)=>({focus:arena,demons:[king('command',s)],dusk:1,fill:1.5,eye:[-2.6+3.1*u,2+.5*u,-127.2-1.9*u],look:[0,3.25,-136],fov:42}),
      beats:[[2.3,scene=>{cue('switch');scene.fx.burst(boss,0xff8a3a,14,2)}]]
    },
    {
      seconds:5.1,speaker:'Veer',voice:'route',
      camera:(u,k,s)=>({dusk:.52,fill:1.1,hero:veer('vow',s,4.9,{angle:2.86+.18*u}),eye:[-1.9+2*u,1.55+.12*u,3.9-1.25*u],look:[0,1.72,0],fov:37}),
      beats:[[2.35,scene=>scene.fx.burst(hero,0xffd257,10,1)],[3.45,scene=>{cue('switch');scene.fx.wave(hero,0xffd257,3)}]]
    }
  ],
  battle:[
    {
      seconds:5.9,speaker:'Senapati',voice:'challenge',title:['Senapati','Keeper of the Eclipse Gate'],
      camera:(u,k,s)=>({focus:arena,hero:{...hero,x:1.5,z:-126.4,gaze:kingFace},demons:[perform(king,'taunt',s)],dusk:1,fill:1.1,
        eye:s<2.2?[-2.9+1.1*u,1.5+.2*u,-129.3]:[3.5-1.1*u,2.3,-123.3-1.3*u],look:s<2.2?[0,3.35,-136]:[-.1,2.9,-136],fov:s<2.2?40:43}),
      beats:[[4.15,scene=>{cue('storm');cue('roar',{type:'king'});scene.fx.thunder(boss);scene.fx.roar(boss)}]]
    },
    {
      seconds:3.7,speaker:'Veer',voice:'answer',
      camera:(u,k,s)=>({hero:veer('answer',s,3.4,{z:-125,angle:0,gaze:kingFace}),dusk:.87,fill:1.2,demons:[king()],
        ...(s<2.15?{eye:[-1.95+.5*s/2,1.5,-128.9+.15*s],look:[.12,1.78,-125],fov:38}:{eye:[2.5-.35*(s-2.1),2.35,-119.9],look:[-.5,2.5,-133],fov:45})}),
      beats:[[.44,()=>cue('swing',1)],[1.95,scene=>{cue('switch');scene.fx.burst({x:0,z:-125},0xffd81b,30)}]]
    }
  ],
  // The Senapati kneels, and the way to his master tears open behind him.
  rift:[
    {
      seconds:5,speaker:'Senapati',voice:'armour',
      camera:(u,k,s)=>({focus:arena,hero:{...hero,x:-1.75,z:-129.4,angle:-.16,gaze:s<2.1?{...kingFace,y:2.4}:gatehead},demons:[perform(king,'yield',s)],dusk:1,fill:1,
        gate:{rise:.2+.8*ease((s-1.9)/2.3),open:0},eye:s<1.85?[1.9-.25*s,1.55,-131.2]:[2.9-.9*u,1.9+.9*u,-125.6],look:s<1.85?[0,2.15,-136]:[-.1,2.7,-138.5],fov:s<1.85?38:47}),
      beats:[[1.9,scene=>{cue('gaterise');scene.fx.gateRise(rift)}],[3,scene=>scene.fx.gateRise(rift)]]
    },
    {
      seconds:4.7,speaker:'The Eclipse Gate',voice:'gate',
      camera:(u,k,s)=>({focus:rift,dusk:1,demons:s<2.15?[perform(king,'topple',s)]:s<3.5?[king('dead',2.69+(s-2.15)*.8)]:[],gate:{rise:1,open:ease((s-1.7)/1.6)},
        eye:[4.4-3.7*u,1.9+1.5*u,-127.6+1.2*u],look:[0,1.5+1.7*u,-138.4],fov:50,rush:s>1.9&&s<2.5?.6:0}),
      beats:[[1.25,scene=>{cue('smash',{...boss,boss:true});scene.fx.smash({x:boss.x,z:boss.z+1.4,r:2.2,boss:true})}],[2.2,scene=>{cue('defeat',{type:'king'});scene.fx.burst(boss,0xb44dff,60,5)}]]
    },
    {
      // First his face in the light of the gate, then what he is looking at.
      seconds:4.3,speaker:'Veer',voice:'found',
      camera:(u,k,s)=>({hero:veer('awe',s,3.2,{x:0,z:-130.4,angle:0,gaze:gatehead}),dusk:1,gate:{rise:1,open:1},
        ...(s<2?{fill:1.25,eye:[1.25-.35*s,1.62,-133.9+.3*s],look:[0,1.78,-130.4],fov:36}:{eye:[1.5-.2*(s-2),2.05,-125.9-.35*(s-2)],look:[0,2.9,-141],fov:47})}),
      beats:[[.35,()=>cue('switch')]]
    }
  ],
  eclipse:[
    {
      seconds:4.8,speaker:'Beyond the gate',voice:'island',
      camera:(u,k,s)=>({realm:true,focus:realm,hero:{...hero,radiant:true,x:realm.x,z:realm.z+9.5,angle:0,gaze:eclipseFace},demons:s>2.9?[grahan('spawn',(s-2.9)*.85)]:[],
        eye:[realm.x+15-13.5*u,10-6.2*u,realm.z+27-11*u],look:[realm.x,4.4+1.4*u,realm.z-10],fov:52,fade:1-ease(u*4),veil:0xf4e6ff}),
      beats:[[.2,()=>cue('title')],[2.95,scene=>{cue('spawn',grahan());scene.fx.gate({...boss,radius:1.7,x:realm.x,z:realm.z-6})}]]
    },
    {
      seconds:4.9,speaker:'Grahan',voice:'grahan',title:['Grahan','Lord of the eclipse'],
      camera:(u,k,s)=>({realm:true,focus:realm,demons:[perform(grahan,'decree',s)],eye:s<1.65?[realm.x-3.1+.9*s,2.1+.3*s,realm.z+2.2]:[realm.x+2.9-1.5*u,1.3+.5*u,realm.z+3.4],
        look:[realm.x,s<1.65?4.35:4.1+.8*u,realm.z-6],fov:s<1.65?42:54,rush:s>2.4&&s<2.9?.6:0}),
      beats:[[2.45,scene=>{cue('enrage');cue('title');scene.fx.roar({...boss,x:realm.x,z:realm.z-6});scene.fx.wave({x:realm.x,z:realm.z-6},0xffa040,15)}]]
    },
    {
      seconds:4.5,speaker:'Veer',voice:'defiance',
      camera:(u,k,s)=>({realm:true,focus:realm,hero:veer('defy',s,4.2,{radiant:true,x:realm.x,z:realm.z+6,angle:0,gaze:eclipseFace}),demons:[grahan('roam',s)],
        ...(s<1.72||s>2.75?{eye:[realm.x-1.7+.25*s,1.5+.03*s,realm.z+2.2+.12*s],look:[realm.x+.05,1.8,realm.z+6],fov:38,fill:1.7}:{eye:[realm.x+2.7,1.9,realm.z+10.6],look:[realm.x-.5,3,realm.z-4],fov:48})}),
      beats:[[2.1,()=>cue('swing',0)],[2.62,scene=>{cue('charged');scene.fx.wave({x:realm.x,z:realm.z+6},0xffd257,5);scene.fx.burst({x:realm.x,z:realm.z+6},0xffd257,34)}]]
    }
  ],
  finale:[
    {
      seconds:7.4,speaker:'Grahan',voice:'shatter',
      camera:(u,k,s)=>({
        realm:true,focus:realm,hero:s>3.4?{...hero,radiant:true,x:realm.x+2.6,z:realm.z+2.4,angle:.3,gaze:{...eclipseFace,y:2.5}}:null,
        ...(s<3.5?{eye:[realm.x-3.3+.55*s,1.9+.25*s,realm.z+2.6+.3*s],look:[realm.x,4.1,realm.z-6],fov:45}:{eye:[realm.x+4.6-.25*s,2.4+.12*s,realm.z+8.2],look:[realm.x-.2,2.9,realm.z-6],fov:50}),
        rush:s>2.4&&s<3.1?.7:0,demons:s<3.55?[perform(grahan,'burn',s)]:[grahan('dead',(s-3.55)*1.02)],
        dawn:ease((s-4.4)/2.2),fade:s>3.42&&s<3.7?1-Math.abs(s-3.56)/.14:Math.max(0,(s-6.9)*2),veil:0xfff4d8
      }),
      beats:[[.15,scene=>{cue('shatter');scene.fx.flash(realm,0xffd070,90,4)}],[2.3,scene=>scene.fx.shatter({...boss,x:realm.x,z:realm.z-6})],[3.5,()=>cue('defeat',{type:'grahan',boss:true})],[6.15,scene=>{cue('smash',{x:realm.x,boss:true});scene.fx.smash({x:realm.x,z:realm.z-4,r:3.4,boss:true})}]]
    },
    {
      seconds:4.7,speaker:'The Sun',voice:'dawn',
      camera:(u,k,s)=>({realm:true,focus:realm,dawn:1,hero:{...hero,radiant:true,x:realm.x-.9,z:realm.z+4,angle:0,gaze:{x:realm.x,y:10,z:realm.z-20}},eye:[realm.x+1.3,2.1+.5*u,realm.z+10.5-1.4*u],look:[realm.x,4.6+1.1*u,realm.z-10],fov:54,
        fade:clamp(Math.max(1-s*2,(k-.92)*12),0,1),veil:0xfff0cc}),
      beats:[[.4,scene=>{cue('unlock');scene.fx.wave({x:realm.x,z:realm.z},0xffe08a,15);scene.fx.burst({x:realm.x-.9,z:realm.z+4},0xffe24d,50,4)}]]
    },
    {
      seconds:4.7,speaker:'Veer',voice:'warmth',
      camera:(u,k,s)=>({hero:{...champion,emote:'relief',phase:Math.min(.999,s/4.4)},radiance:ease((k-.32)*3.8),eye:[-1.9+3.1*u,1.7+1.2*u,-127.9+4.2*u],look:[0,1.82,-132],fov:42,fade:Math.max(0,1-k*7),veil:0xfff0cc}),
      beats:[[1.7,scene=>{
        cue('unlock');scene.fx.wave(champion,0xffd257,9)
        for(const x of [-2.6,2.6]) scene.fx.burst({x,z:champion.z},0xffe24d,44,3)
      }]]
    },
    {
      seconds:5.6,speaker:'Amara Village',voice:'homecoming',
      camera:(u,k)=>({focus:amara,hero:{...hero,z:7.5,angle:Math.PI,gaze:{x:0,y:3.4,z:17}},dusk:.6*(1-ease(k*2.6)),
        eye:[-1.6+2.5*u,2.15+4.65*u,-.5-4*u],look:[0,1.4+.15*u,11],fov:52,fade:1-ease(k*5),veil:0xfff0cc}),
      beats:[[.42,scene=>{
        cue('bell');scene.fx.wave(amara,0xffdd72,11)
        for(const x of [-2.8,2.8])scene.fx.burst({x,z:13},0xffc55e,42,4)
      }]]
    }
  ]
}
export const filmNames=Object.keys(films)

// The title, a fall and the victory are staged in the game itself. `x` and `y` place Veer in the
// frame as a share of its width and height, so the same shot suits a phone and an ultrawide.
function portrait(at,{angle=0,dist,rise,height,fov,x=0,y=0},aspect) {
  const tall=2*dist*Math.tan(fov*Math.PI/360),side=-x*tall*aspect,drop=-y*tall
  const dx=side*Math.cos(angle),dz=-side*Math.sin(angle)
  return {eye:[at.x+Math.sin(angle)*dist+dx,rise+drop,at.z+Math.cos(angle)*dist+dz],look:[at.x+dx,height+drop,at.z+dz],fov}
}
export function stageShot(name,t,aspect,game,reduced) {
  const upright=aspect<1,drift=reduced?0:Math.sin(t*.13),wide=clamp(aspect,1,2.4)
  if(name==='win') {
    const at={x:arena.x-(upright?0:.25*wide),z:arena.z}
    return {hero:{...champion,...at,angle:Math.PI-.18,emote:'triumph',phase:(t/4)%1},radiance:1,focus:at,fill:1.1,
      ...portrait(at,{angle:.10+drift*.07,dist:upright?6.4:5,rise:1.15,height:1.75,fov:42,x:upright?0:.21,y:upright?.19:.02},aspect)}
  }
  if(name==='dead') {
    const at=game.realm?realm:fields[game.completed].entry
    return {realm:game.realm,hero:{...hero,x:at.x,z:at.z,angle:Math.PI+.42,emote:'kneel',phase:(t/5)%1},focus:at,dusk:1,fill:game.realm?1.5:.95,
      ...portrait(at,{angle:.16+drift*.06,dist:upright?6:5,rise:.95,height:.98,fov:38,x:upright?0:.20,y:upright?.17:.03},aspect)}
  }
  // The eclipse hangs due north. Turn the camera so that it always rises behind Veer's shoulder.
  const title=name==='splash',fov=upright?50:40,x=upright?0:title?.17:.20
  const angle=Math.atan((x+(upright?.10:.055))*2*Math.tan(fov*Math.PI/360)*(upright?aspect:wide))
  const at={x:realm.x,z:realm.z+7}
  return {realm:true,focus:at,fill:1.55,hero:{...hero,radiant:true,...at,angle:Math.PI-.62+angle,emote:'vigil',phase:(t/6)%1},
    ...portrait(at,{angle:angle+drift*.035,dist:(title?4.9:4.1)*(upright?1.12:1),rise:.82,height:1.62,fov,x,y:upright?(title?.10:.17):-.06},aspect)}
}

// A single clock drives frames, subtitles and one-shot effects. Advancing over a
// beat on a slow frame must trigger it exactly once. Skipping discards the clock.
const speakers={Senapati:'king',Grahan:'grahan'}
export function filmPlayer(name,scene,reduced,caption) {
  const shots=films[name].map(shot=>({...shot,seconds:shotDuration(shot)}))
  const total=shots.reduce((sum,s)=>sum+s.seconds,0)
  let index=-1,time=0,started=0,beat=0
  return {
    total,
    advance(dt,aspect) {
      time+=dt
      if(time>=total) return null
      if(index<0||time>=started+shots[index].seconds) {
        if(index>=0) started+=shots[index].seconds
        index++
        while(time>=started+shots[index].seconds) started+=shots[index++].seconds
        beat=0
        const shot=shots[index]
        caption(shot.speaker,lines[shot.voice].line,shot.title,shot.voice,time-started)
      }
      const shot=shots[index],local=time-started,k=local/shot.seconds
      while(beat<shot.beats.length&&local>=shot.beats[beat][0]) shot.beats[beat++][1](scene)
      const frame=shot.camera(reduced?.55:ease(k),k,local),role=lines[shot.voice].role,mouth=mouthAt(shot.voice,local)
      if(frame.hero) frame.hero.mouth=role==='Veer'?mouth:0
      for(const e of frame.demons||[]) e.mouth=speakers[role]===e.type?mouth:0
      if(reduced) frame.rush=0
      if(aspect<1) frame.fov+=Math.min(28,(1-aspect)*48)
      return {frame,progress:time/total}
    }
  }
}

// ------------------------------------------------------------------ character gallery
export const roster=[
  {id:'veer',name:'Veer',role:'Sadhak of Amara',zoom:5.2,look:1.2},
  {id:'imp',name:'Imp',role:'Shadow scout',zoom:4.9,look:1.05},
  {id:'brute',name:'Brute',role:'Mace bearer',zoom:7.6,look:1.45},
  {id:'caster',name:'Sorcerer',role:'Orb thrower',zoom:6.4,look:1.4},
  {id:'king',name:'Senapati',role:'Commander of Grahan’s army',zoom:12.2,look:2.4},
  {id:'grahan',name:'Grahan',role:'The Eclipse',zoom:16.5,look:3.3},
  ...trials.map((w,i)=>({id:w.name,warden:w,name:w.name,role:'Warden of the '+sites[i].name,zoom:[6,9.3,8.5][i],look:[1.3,1.75,1.7][i]}))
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
