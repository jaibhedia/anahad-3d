import {arena,clamp,sites} from './journey.js'
import {newGame} from './battle.js'
import {cue} from './audio.js'

// All camera tracks use world coordinates. The cast has its own poses so even
// a finishing attack at the very edge of the arena can cut to the same shots.
const {hero,boss}=newGame()
const champion={...hero,x:0,z:arena.z,angle:2.86}
// Demons in the scenes are puppets with their own ids and clocks.
const actor=(id,type,x,z,angle,state='roam',t=0,extra={})=>({...boss,id,type,boss:type==='king',x,z,angle,state,t,speed:0,...extra})
const king=(state='roam',t=0,extra={})=>actor(-10,'king',boss.x,boss.z,extra.angle??Math.PI,state,t,extra)
const patrol=(k,facing)=>[actor(-1,'imp',-.4,-14.5,facing),actor(-2,'brute',5.2,-17.5,facing-.3),actor(-3,'caster',1.1,-18.6,facing+.1),actor(-4,'imp',7.2,-13.6,facing-.5)]
const shrine=sites[0]
function ease(k) {
  const u=clamp(k,0,1)
  return u*u*(3-2*u)
}
const films={
  intro:[
    {
      seconds:3.7, speaker:'Sun Temple Valley',line:'The Shadow King has stolen the temple’s light.',
      camera:(u,k)=>({focus:arena,demons:[k>.35?king('attack',(k-.35)*3.7,{move:'summon'}):king('roam',k)],dusk:1,eye:[9-8*u,12-8*u,-111-12*u],look:[0,6-2.4*u,-142],fov:45}),
      at:2.25,effect(scene) {cue('thunder');scene.fx.thunder(boss);scene.fx.roar(boss)}
    },
    {
      seconds:3.9,speaker:'The forest shrine',line:'Three shrines guard the secret to bringing it back.',
      camera:(u,k)=>({focus:shrine,demons:patrol(k,Math.PI),eye:[-1+5*u,3.1+1.5*u,-6-10*u],look:[3,2.45,-24],fov:46}),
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
      seconds:3.35,speaker:'The Shadow King',line:'Three powers? Let’s see you use them!',
      camera:(u,k)=>({focus:arena,demons:[k>.12?king('attack',(k-.12)*3.35,{move:'summon'}):king()],dusk:1,eye:[-3+4*u,1.2+.45*u,-121.5-5*u],look:[0,2.75,-136],fov:46}),
      at:1.3,effect(scene) {cue('storm');scene.fx.thunder(boss);scene.fx.roar(boss)}
    },
    {
      seconds:2.95,speaker:'Veer',line:'I’ll dodge his strikes and use my powers!',
      camera:u=>({hero:{...hero,z:-125,...(u>.08?{salute:1}:{})},demons:[king()],eye:[2.8-u,2+1.4*u,-120-u],look:[-.65,1.8,-132],fov:48}),
      at:.55,effect(scene) {cue('charging');scene.fx.burst({x:0,z:-125},0xffd81b,30)}
    }
  ],
  finale:[
    {
      seconds:2.8,speaker:'The Shadow King',line:'Oh no! The light is too strong!',
      camera:(u,k)=>({
        focus:arena,eye:[-2.8+5*u,2+1.9*u,-126+3*u],look:[0,2.3,-136],fov:44,
        demons:[k<.36?king('stun',k*2.8):king('dead',(k-.36)*2.8*1.35)],
        dusk:k<.43?1:0
      }),
      at:1.1,effect(scene) {
        cue('storm');scene.fx.power(2,boss,[{x:boss.x,z:boss.z,boss:true}]);scene.fx.burst(boss,0xffba29,64,5)
      }
    },
    {
      seconds:4.2,speaker:'Veer',line:'Look! The sun is shining over the valley again!',
      camera:(u,k)=>({hero:{...champion,...(k>.05?{salute:1}:{})},radiance:ease((k-.32)*3.8),eye:[-2.8+4.3*u,1.7+2*u,-126+6*u],look:[0,1.86,-132],fov:46}),
      at:1.7,effect(scene) {
        cue('unlock');scene.fx.wave(champion,0xffd257,9)
        for(const x of [-2.6,2.6]) scene.fx.burst({x,z:champion.z},0xffe24d,44,3)
      }
    }
  ]
}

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
        caption(shot.speaker,shot.line)
        if(index>0) cue('dash')
      }
      const shot=shots[index],local=time-started,k=local/shot.seconds
      if(!fired&&local>=shot.at) {
        fired=true
        shot.effect(scene)
      }
      const frame=shot.camera(reduced?.55:ease(k),k)
      if(aspect<1) frame.fov+=Math.min(28,(1-aspect)*48)
      return {frame,progress:time/total}
    }
  }
}
