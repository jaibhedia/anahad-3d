// Offline mastering only. The source takes are ElevenLabs Sound Effects v3.
import {execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync} from 'node:fs'
import {effects,requestFor} from './effects.mjs'

const dir='.elevenlabs-cache',rate=32000
const seconds=effects.reduce((sum,row)=>sum+requestFor(row).duration_seconds,0)
if(process.argv.includes('--list')){
  console.log(effects.length+' effects, '+seconds.toFixed(2)+' source seconds')
  for(const row of effects) console.log(row[0],JSON.stringify(requestFor(row)))
  process.exit()
}
mkdirSync(dir+'/mixed',{recursive:true})
for(const row of effects){
  const [name,duration]=row,path=dir+'/'+name+'.mp3',loop=requestFor(row).loop
  if(!existsSync(path))throw Error('Missing ElevenLabs take '+path)
  const ffmpeg=(args,input)=>execFileSync('ffmpeg',['-loglevel','error','-nostdin',...args],{input})
  const inputs=['-i',path]
  if(name==='grahanRoar'){
    // The same throat as the Shadow King, doubled with the Eclipse's cracked
    // low growl. Keep the bellow under the first half-second of the attack.
    inputs.push('-i',dir+'/kingRoar.mp3','-i',dir+'/bruteA.mp3','-filter_complex',
      '[0:a]aresample=32000,asetrate=19400,aresample=32000,atrim=end=1.8,afade=t=out:st=0.42:d=1.3,lowpass=f=350[low];'+
      '[1:a]aresample=32000,asetrate=22800,aresample=32000,highpass=f=70,adelay=120:all=1[throat];'+
      '[2:a]aresample=32000,asetrate=19700,aresample=32000,adelay=38:all=1[snap];'+
      '[throat][low][snap]amix=inputs=3:weights=1 0.27 0.6,atrim=end=3.8,afade=t=out:st=2.4:d=1.4')
  }
  const raw=ffmpeg([...inputs,'-ar',rate,'-ac','1','-f','f32le','pipe:1'])
  const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
  let peak=0
  for(const x of pcm) peak=Math.max(peak,Math.abs(x))
  if(peak<.001||!Number.isFinite(peak))throw Error('Silent or damaged take '+name)
  // Leave a little air before the transient. Never cut into a sustained loop.
  const start=loop?0:Math.max(0,pcm.findIndex(x=>Math.abs(x)>.08*peak)-Math.round(.005*rate))
  const length=Math.min(pcm.length-start,Math.round(duration*rate))
  const fade=Math.round(rate*Math.min(.03,duration*.1))
  const samples=pcm.slice(start,start+length)
  if(samples.length<rate*.035)throw Error('Too short '+name)
  if(loop){
    // Crossfade the end into the beginning, then start after the overlap.
    for(let i=0;i<fade;i++){
      const k=i/fade,j=length-fade+i
      samples[j]=samples[j]*(1-k)+samples[i]*k
    }
  }else{
    for(let i=0;i<fade;i++)samples[length-i-1]*=i/fade
    for(let i=0;i<48;i++)samples[i]*=i/48
  }
  const mix=samples.subarray(loop?fade:0)
  const rms=Math.sqrt(mix.reduce((sum,x)=>sum+x*x,0)/mix.length)
  const gain=Math.min(.88/mix.reduce((p,x)=>Math.max(p,Math.abs(x)),0),.145/rms)
  if(!Number.isFinite(gain))throw Error('Empty mix '+name)
  for(let i=0;i<mix.length;i++)mix[i]*=gain
  ffmpeg(['-f','f32le','-ar',rate,'-ac',1,'-i','pipe:0','-map_metadata','-1','-bitexact','-y',dir+'/mixed/'+name+'.wav'],mix)
}
// Validate the entire bank before replacing any runtime assets.
for(const [name] of effects)copyFileSync(dir+'/mixed/'+name+'.wav','src/sounds/'+name+'.wav')
console.log('Imported '+effects.length+' effects.')
