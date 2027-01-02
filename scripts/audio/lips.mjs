// Trace mouth shapes for every speaking character from the recordings that ship with the game.
// Veer keeps the envelope taken from his dry studio voice. The others are read from the finished mix.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'

const path='src/dialogue.json',lines=JSON.parse(readFileSync(path,'utf8')),hz=16000,hop=hz/25
for(const [id,line] of Object.entries(lines)) {
  if(['Veer','Narrator'].includes(line.role)) continue
  const raw=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-i','src/dialogue/'+id+'.mp3','-af','highpass=f=180,lowpass=f=3400','-ac','1','-ar',hz,'-f','f32le','pipe:1'],{maxBuffer:8*1024*1024})
  const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4),loud=[]
  for(let i=0;i<Math.ceil(line.seconds*25);i++) {
    const block=pcm.subarray(i*hop,(i+1)*hop)
    loud.push(block.length?Math.sqrt(block.reduce((sum,v)=>sum+v*v,0)/block.length):0)
  }
  // The echo after each word must not hold the jaw open, so measure against the recent peak.
  const top=[...loud].sort((a,b)=>b-a)[Math.floor(loud.length*.06)]
  let recent=0
  line.mouth=loud.map(v=>{
    recent=Math.max(v,recent*.86)
    const open=Math.max(0,v/top-.10-.30*Math.max(0,recent-v)/top)
    return Math.round(15*Math.min(1,open*1.25)).toString(16)
  }).join('')
  console.log(id.padEnd(10),line.role.padEnd(9),line.mouth)
}
writeFileSync(path,JSON.stringify(lines,null,2)+'\n')
