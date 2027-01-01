// Master ElevenLabs takes locally. This script never sends a generation request.
import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync} from 'node:fs'
import takes from './score.json' with {type:'json'}
const originals='.elevenlabs-cache',mixed=originals+'/mixed',rate=44100
const ffmpeg=(args,input)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error',...args],{input,maxBuffer:24*1024*1024})
const tracks=takes.filter(t=>t.kind==='music')
if(process.argv.includes('--list')){
  for(const t of takes) console.log(t.name,t.duration_seconds,t.model,t.prompt)
  process.exit()
}
// Compare low and high frequency energy in 10 ms windows. Look for a
// tail with accents that line up with the opening phrase, then crossfade.
function seam(pcm) {
  const step=441,bins=Math.floor(pcm.length/(2*step)),window=94
  const env=[]
  for(let i=0;i<bins;i++) {
    let bass=0,air=0,last=0
    for(let j=i*step*2;j<(i+1)*step*2;j+=2) {
      const mid=(pcm[j]+pcm[j+1])*.5
      bass+=mid*mid;air+=(mid-last)**2;last=mid
    }
    env.push([Math.log(bass+.001),Math.log(air+.001)])
  }
  let best=Infinity,frame=bins-window
  for(let start=bins-Math.min(Math.floor(bins*.17),430);start<=bins-window;start++) {
    let cost=.001*(bins-start)
    for(let k=0;k<window;k++) {
      const a=env[k],b=env[start+k],weight=Math.sin(k*Math.PI/window)
      cost+=weight*((a[0]-b[0])**2+(a[1]-b[1])**2)/window
    }
    if(cost<best){best=cost;frame=start}
  }
  return [frame*step,window*step]
}
mkdirSync(mixed,{recursive:true})
for(const {name,source,duration_seconds,arrangement} of tracks){
  const path=originals+'/'+source
  if(!existsSync(path))throw Error('Missing source take '+path)
  const args=['-i',path]
  let filters='highpass=f=30,bass=f=93:g=2,equalizer=f=390:t=q:w=1:g=-1.2,treble=f=8600:g=1'
  // The title quotes the victory horns, then settles into the valley's flute.
  if(arrangement==='overture'){
    const fanfare=tracks.find(t=>t.name==='victory')
    args.push('-i',originals+'/'+fanfare.source,'-filter_complex',
      '[1:a]atrim=end=15.6,asetpts=PTS-STARTPTS[horns];[horns][0:a]acrossfade=d=2.4:c1=qsin:c2=qsin,'+filters)
  }else{
    // Grahan starts in a lower register and goes straight into the fastest
    // passage of his theme when he calls down the meteor shower.
    if(arrangement==='slow')filters+=',aresample=44100,asetrate=37044,aresample=44100'
    if(arrangement==='climax')filters+=',atrim=start=17.6,asetpts=PTS-STARTPTS,atempo=1.045'
    args.push('-af',filters)
  }
  const raw=ffmpeg([...args,'-ar',rate,'-ac',2,'-f','f32le','pipe:1'])
  const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
  const frames=pcm.length/2
  if(frames/rate<duration_seconds*(arrangement==='climax'?.4:.8)||!pcm.every(Number.isFinite)||!pcm.some(s=>Math.abs(s)>.01))throw Error('Check recording '+name)
  const loop=!['victory','defeat','prologue'].includes(name)
  const [end,overlap]=loop?seam(pcm):[frames,0]
  for(let i=0;i<overlap;i++){
    const a=(Math.PI/2)*i/overlap
    for(let c=0;c<2;c++) {
      const j=2*(end+i)+c
      pcm[j]=pcm[j]*Math.cos(a)+pcm[2*i+c]*Math.sin(a)
    }
  }
  const body=pcm.subarray(overlap*2,(end+overlap)*2)
  // Keep the dynamic contour of each performance and round only the loudest peaks.
  const energy=body.reduce((acc,s)=>acc+s*s,0)
  const gain=Math.min(3.2,.138/Math.sqrt(energy/body.length))
  for(let i=0;i<body.length;i++){
    const x=body[i]*gain
    body[i]=Math.abs(x)<.71?x:Math.sign(x)*(.71+.20*Math.tanh((Math.abs(x)-.71)*5))
  }
  ffmpeg(['-ar',rate,'-ac',2,'-f','f32le','-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','128k','-y',mixed+'/'+name+'.mp3'],body)
  console.log(name,(body.length/(rate*2)).toFixed(1)+'s',loop?'loop':'one-shot')
}
for(const {name} of tracks) copyFileSync(mixed+'/'+name+'.mp3','src/music/'+name+'.mp3')
