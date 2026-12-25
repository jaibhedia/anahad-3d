import {arena,clamp,realm,rift,sites} from './journey.js'
import {newGame} from './battle.js'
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
      seconds:3.7, speaker:'Sun Temple Valley',line:'The Shadow King has stolen the temple’s light.',
      camera:(u,k)=>({focus:arena,demons:[k>.35?act(king,'summon',(k-.35)*3.7):king('roam',k)],dusk:1,eye:[9-8*u,12-8*u,-111-12*u],look:[0,6-2.4*u,-142],fov:45}),
      at:2.25,effect(scene) {cue('thunder');cue('roar',{type:'king'});scene.fx.thunder(boss);scene.fx.roar(boss)}
    },
    {
      seconds:3.9,speaker:'The forest shrine',line:'Three shrines guard the secret to bringing it back.',
      camera:u=>({focus:shrine,demons:patrol(Math.PI),eye:[-1+5*u,3.1+1.5*u,-6-10*u],look:[3,2.45,-24],fov:46}),
      at:2.6,effect(scene) {cue('unlock');scene.fx.burst(shrine,0xffed54,38,3);scene.fx.wave(shrine,0xffdf55,5)}
    },
    {
      seconds:3.6,speaker:'Veer',line:'I’ll follow the trail and learn from all three!',
      camera:(u,k)=>({hero:{...hero,angle:2.58+.34*u,...(k>.3?{salute:1}:{})},eye:[-3+3.6*u,1.2+.48*u,4.8-u],look:[0,1.45,0],fov:42}),
      at:1.2,effect(scene) {cue('switch');scene.fx.wave(hero,0xffd257,3)}
    }
  ],
  battle:[
    {
      seconds:3.6,speaker:'The Shadow King',line:'Three powers? Let’s see you use them!',title:['The Shadow King','Thief of the temple light'],
      camera:(u,k)=>({focus:arena,demons:[k>.12?act(king,'summon',(k-.12)*3.35):king()],dusk:1,eye:[-3+4*u,1.2+.45*u,-121.5-5*u],look:[0,2.75,-136],fov:46}),
      at:1.3,effect(scene) {cue('storm');cue('roar',{type:'king'});scene.fx.thunder(boss);scene.fx.roar(boss)}
    },
    {
      seconds:2.95,speaker:'Veer',line:'I’ll dodge his strikes and use my powers!',
      camera:u=>({hero:{...hero,z:-125,...(u>.08?{salute:1}:{})},demons:[king()],eye:[2.8-u,2+1.4*u,-120-u],look:[-.65,1.8,-132],fov:48}),
      at:.55,effect(scene) {cue('switch');scene.fx.burst({x:0,z:-125},0xffd81b,30)}
    }
  ],
  // The King falls, and the way to whoever sent him opens.
  rift:[
    {
      seconds:3.4,speaker:'The Shadow King',line:'I was only a servant. My master swallowed your sun!',
      camera:(u,k)=>({focus:arena,demons:[k<.5?king('stun',k*3):king('dead',(k-.5)*3.4*1.25)],dusk:1,eye:[-3.4+3.4*u,1.5+1.1*u,-127.5+1.5*u],look:[0,2.2,-136],fov:44}),
      at:1.8,effect(scene) {cue('defeat',{type:'king',boss:true});scene.fx.burst(boss,0xb44dff,60,5)}
    },
    {
      seconds:4.8,speaker:'The Eclipse Gate',line:'It opens for those who understand the shadow.',
      camera:(u,k)=>({focus:rift,dusk:1,gate:{rise:ease(k*2.3),open:ease((k-.48)*2.6)},eye:[5.4-5.4*u,1.3+2*u,-128+2.4*u],look:[0,3.1+.3*u,rift.z],fov:50,rush:k>.46&&k<.6?.7:0}),
      at:.25,effect(scene) {cue('gaterise');scene.fx.gateRise(rift)}
    },
    {
      seconds:2.8,speaker:'Veer',line:'Then I’m going in after it.',
      camera:u=>({hero:{...hero,x:-.6,z:-131,angle:3.5-.25*u},dusk:1,gate:{rise:1,open:1},eye:[-2.2+.7*u,1.5+.1*u,-126.8],look:[.2,2,-134],fov:46}),
      at:.4,effect() {cue('switch')}
    }
  ],
  eclipse:[
    {
      seconds:4.3,speaker:'Beyond the gate',line:'An island adrift in the dark, under a stolen sun.',
      camera:u=>({realm:true,focus:realm,hero:{...hero,x:realm.x,z:realm.z+9.5,angle:0},eye:[realm.x+15-13.5*u,10-6.2*u,realm.z+27-11*u],look:[realm.x,4.4+1.4*u,realm.z-10],fov:52,fade:1-ease(u*4),veil:0xf4e6ff}),
      at:.2,effect() {cue('title')}
    },
    {
      seconds:4.6,speaker:'Grahan',line:'Little spark. I have swallowed the sun itself.',title:['Grahan','The Eclipse'],
      camera:(u,k)=>({realm:true,focus:realm,demons:[k<.34?grahan('spawn',k*4.6):act(grahan,'summon',(k-.34)*2.75)],eye:[realm.x-4.2+5.4*u,1.2+1.1*u,realm.z+4.6-1.2*u],look:[realm.x,3.2+.7*u,realm.z-6],fov:52,rush:k>.5&&k<.66?.6:0}),
      at:2.45,effect(scene) {cue('enrage');cue('title');scene.fx.roar({...boss,x:realm.x,z:realm.z-6});scene.fx.wave({x:realm.x,z:realm.z-6},0xffa040,15)}
    },
    {
      seconds:3.2,speaker:'Veer',line:'You’re only a shadow. And shadows pass!',
      camera:(u,k)=>({realm:true,focus:realm,hero:{...hero,radiant:true,x:realm.x,z:realm.z+6,angle:Math.PI-.35+.25*u,...(k>.25?{salute:1}:{})},eye:[realm.x-1.7+1.2*u,1.2+.5*u,realm.z+10.6-.5*u],look:[realm.x+.1,1.65,realm.z+6],fov:42}),
      at:.8,effect(scene) {cue('charged');cue('switch');scene.fx.wave({x:realm.x,z:realm.z+6},0xffd257,5);scene.fx.burst({x:realm.x,z:realm.z+6},0xffd257,34)}
    }
  ],
  finale:[
    {
      seconds:4.4,speaker:'Grahan',line:'No! The light… it is moving again!',
      camera:(u,k)=>({
        realm:true,focus:realm,eye:[realm.x-4+6.5*u,1.6+2.4*u,realm.z+4+5*u],look:[realm.x,3.5+.6*u,realm.z-6],fov:50,rush:k>.37&&k<.6?.8:0,
        demons:[k<.42?grahan('stun',k*4.4):grahan('dead',(k-.42)*4.4*1.35)],dawn:ease((k-.5)*2.2),fade:k>.40&&k<.52?1-Math.abs(k-.46)/.06:0,veil:0xfff4d8
      }),
      at:.15,effect(scene) {cue('shatter');cue('defeat',{type:'grahan',boss:true});scene.fx.shatter({...boss,x:realm.x,z:realm.z-6})}
    },
    {
      seconds:3.8,speaker:'The Sun',line:'The Moon’s shadow slides away, and daylight returns.',
      camera:u=>({realm:true,focus:realm,dawn:1,hero:{...hero,radiant:true,x:realm.x-.9,z:realm.z+4,angle:0},eye:[realm.x+1.3,2.1+.5*u,realm.z+10.5-1.4*u],look:[realm.x,4.6+1.1*u,realm.z-10],fov:54,fade:Math.max(0,(u-.9)*8),veil:0xfff0cc}),
      at:.4,effect(scene) {cue('unlock');scene.fx.wave({x:realm.x,z:realm.z},0xffe08a,15);scene.fx.burst({x:realm.x-.9,z:realm.z+4},0xffe24d,50,4)}
    },
    {
      seconds:4.4,speaker:'Veer',line:'Look! The sun is shining over the valley again!',
      camera:(u,k)=>({hero:{...champion,...(k>.05?{salute:1}:{})},radiance:ease((k-.32)*3.8),eye:[-2.8+4.3*u,1.7+2*u,-126+6*u],look:[0,1.86,-132],fov:46,fade:Math.max(0,1-k*7),veil:0xfff0cc}),
      at:1.7,effect(scene) {
        cue('unlock');scene.fx.wave(champion,0xffd257,9)
        for(const x of [-2.6,2.6]) scene.fx.burst({x,z:champion.z},0xffe24d,44,3)
      }
    }
  ]
}
export const filmNames=Object.keys(films)

// A single clock drives frames, subtitles and one-shot effects. Advancing over a
// cue on a slow frame must trigger it exactly once. Skipping discards the clock.
export function filmPlayer(name,scene,reduced,caption) {
  const shots=films[name]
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
        caption(shot.speaker,shot.line,shot.title)
        if(index>0) cue('dash')
      }
      const shot=shots[index],local=time-started,k=local/shot.seconds
      if(!fired&&local>=shot.at) {
        fired=true
        shot.effect(scene)
      }
      const frame=shot.camera(reduced?.55:ease(k),k)
      if(reduced) frame.rush=0
      if(aspect<1) frame.fov+=Math.min(28,(1-aspect)*48)
      return {frame,progress:time/total}
    }
  }
}

// ------------------------------------------------------------------ the living title screen
export const roster=[
  {id:'veer',name:'Veer',role:'Hero of the valley',text:'A quick blade, an open palm and a sharp mind. He learns from every shrine he saves.',zoom:5.2,look:1.2},
  {id:'imp',name:'Imp',role:'Shadow scout',text:'Circles in packs, then leaps with both claws. Any clean cut interrupts the jump.',zoom:4.9,look:1.05},
  {id:'brute',name:'Brute',role:'Mace bearer',text:'Shrugs off light cuts. Step out of the red circle, then answer with a heavy blow.',zoom:7.6,look:1.45},
  {id:'caster',name:'Sorcerer',role:'Masked orb thrower',text:'Keeps its distance. Cut a shadow orb and it flies straight back to its owner.',zoom:6.4,look:1.4},
  {id:'king',name:'The Shadow King',role:'Thief of the temple light',text:'Smashes, sweeps and charges. Hit him hard enough and he is dazed.',zoom:12.2,look:2.4},
  {id:'grahan',name:'Grahan',role:'The Eclipse',text:'Four arms, falling stars and a stolen sun. Dash through the ripples.',zoom:16.5,look:3.3},
]
const shows={veer:['slash1','slash2','slash3','slash4'],imp:['attack'],brute:['attack'],caster:['attack'],king:['attack','sweep','summon'],grahan:['sweep','rain','volley','attack']}
export function menuShot(t,{pick=null,pickTime=0,mouse=[0,0],aspect=1.7}={}) {
  const tall=aspect<.9
  if(pick) {
    const r=roster.find(r=>r.id===pick),far=pick==='grahan',home=far?realm:arena,x=home.x,z=home.z+(far?0:2)
    const turn=pickTime*.32,list=shows[pick],cycle=3.4,k=pickTime%cycle,move=list[Math.floor(pickTime/cycle)%list.length]
    const moving=k>1.3,zoom=r.zoom*(tall?1.5:1),a=.25+Math.sin(turn)*.55,shift=tall?0:-zoom*.2
    const shot={focus:{x,z},fill:1.5,dusk:far?0:.55,realm:far,gate:far?null:{rise:1,open:1},eye:[x+Math.sin(a)*zoom-shift*Math.cos(a),r.look+zoom*.13,z+Math.cos(a)*zoom+shift*Math.sin(a)],look:[x-shift*Math.cos(a),r.look+(tall?-zoom*.12:0),z+shift*Math.sin(a)],fov:40}
    if(pick==='veer') shot.hero={...hero,x,z,angle:Math.PI,radiant:true,act:moving?{name:move,t:k-1.3,id:Math.floor(pickTime/cycle)}:null}
    else shot.demons=[actor(-30-roster.indexOf(r),pick,x,z,Math.PI,moving?'attack':'roam',moving?k-1.3:pickTime,{move})]
    return shot
  }
  // Veer stands before the open gate at dusk while its watchers prowl behind him.
  const sway=Math.sin(t*.13),z=arena.z
  return {focus:{x:0,z:z+4},dusk:1,fill:1.15,gate:{rise:1,open:1},
    hero:{...hero,x:tall?.2:1.75,z:z+5.4,angle:Math.PI-.42,radiant:true},
    demons:[actor(-41,'imp',-4.8,z-2.6,Math.PI+.35,'roam',t),actor(-42,'imp',6.7,z-1.2,Math.PI-.5,'roam',t+2),actor(-43,'brute',-7.4,z-5.2,Math.PI+.4,'roam',t),actor(-44,'caster',7.6,z-5.4,Math.PI-.4,'roam',t)],
    eye:[(tall?0:-.55)+sway*.55+mouse[0]*.35,1.62+Math.sin(t*.17)*.12-mouse[1]*.2,z+(tall?12.6:10.6)],look:[(tall?0:-.15)+sway*.15,tall?-.75:2.05,z-3],fov:tall?58:47}
}
