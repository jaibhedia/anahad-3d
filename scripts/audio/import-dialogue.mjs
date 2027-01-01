// Local mastering only. The two original ElevenLabs takes per line live outside the build.
import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {space} from './space.mjs'
import script from './dialogue.json' with {type:'json'}

const root='.elevenlabs-cache/epic',mixed=root+'/mixed',hz=32000
const ff=(args,input)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error',...args],{input,maxBuffer:4*1024*1024})
const read=(path,role)=>{
  // Keep the actor in front. A darker, delayed double gives the masked voices
  // weight on headphones and leaves the consonants intact on phone speakers.
  const shadow={'The Shadow King':[.89,27,.27],Grahan:[.76,46,.51],Rampart:[.84,31,.32],Briar:[.91,19,.18]}[role]
  const presence=role==='Veer'?'bass=g=1.6:f=190':role==='Narrator'?'bass=g=1:f=155':'bass=g=2:f=115'
  let filter='highpass=f=64,'+presence+',equalizer=f=2900:t=q:w=1.2:g=1.4,aresample=32000'
  if(shadow){
    const [ratio,delay,weight]=shadow
    filter+=`,asplit=2[clear][low];[low]asetrate=${hz*ratio},aresample=${hz},atempo=${1/ratio},lowpass=f=1800,adelay=${delay}:all=1[deep];[clear][deep]amix=inputs=2:weights=1 ${weight}`
  }
  const data=ff(['-i',path,'-af',filter,'-ac','1','-ar',hz,'-f','f32le','pipe:1'])
  return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
}
const lines={}
mkdirSync(mixed,{recursive:true})
for(const [id,{role,line,take=1}] of Object.entries(script.lines)){
  const pcm=read(root+'/vo-'+id+'-'+take+'.mp3',role)
  const peak=pcm.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
  if(!Number.isFinite(peak)||peak<.015)throw Error('Bad take for '+id)
  const voiced=s=>Math.abs(s)>peak*.012
  const lo=Math.max(0,pcm.findIndex(voiced)-.035*hz)
  const hi=Math.min(pcm.length,pcm.findLastIndex(voiced)+.105*hz)
  const clip=pcm.slice(lo,hi)
  const rms=Math.sqrt(clip.reduce((sum,x)=>sum+x*x,0)/clip.length)
  if(clip.length<hz*.32||rms<.001)throw Error('Incomplete speech for '+id)
  const gain=.155/rms
  for(let j=0;j<clip.length;j++){
    const fade=Math.min(1,j/(hz*.009),(clip.length-j-1)/(hz*.05))
    clip[j]=fade*.86*Math.tanh(clip[j]*gain/.86)
  }
  const out=mixed+'/'+id+'.mp3'
  const stereo=space(clip,role,hz)
  ff(['-ar',hz,'-ac',2,'-f','f32le','-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','128k','-y',out],stereo)
  const seconds=Number((stereo.length/(hz*2)).toFixed(3))
  // A compact 25 Hz envelope follows syllables, including pauses, even with voices muted.
  let mouth=''
  if(role==='Veer'){
    const hop=hz/25
    for(let j=0;j<stereo.length/2;j+=hop){
      const block=clip.subarray(j,j+hop)
      const energy=block.length?Math.sqrt(block.reduce((s,v)=>s+v*v,0)/block.length):0
      mouth+=Math.round(15*Math.min(1,Math.max(0,(energy-.014)*4.4))).toString(16)
    }
  }
  lines[id]={role,line,seconds,...(mouth?{mouth}:{})}
  console.log(id,take,seconds)
}
mkdirSync('src/dialogue',{recursive:true})
for(const id in lines)copyFileSync(mixed+'/'+id+'.mp3','src/dialogue/'+id+'.mp3')
writeFileSync('src/dialogue.json',JSON.stringify(lines,null,2)+'\n')
