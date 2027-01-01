// Offline stereo reflections of the performed line. Keep the actor centred
// and return just the diffuse sound at the sides. No live effects on phones.
// Per role: pre-delay (ms), decay to -60 dB (s), send level, tail to keep (s).
const rooms={
  Veer:[18,.8,.10,.14],Narrator:[44,1.9,.19,.30],
  Briar:[22,.95,.13,.18],Rampart:[28,1.4,.17,.24],Mirage:[54,2.1,.24,.4],
  'The Shadow King':[42,1.95,.22,.4],Grahan:[51,2.6,.27,.5]
}
export function space(mono,role,hz) {
  const [delay,decay,send,tail]=rooms[role]
  const pre=Math.round(hz*delay/1000)
  const out=new Float32Array(2*(mono.length+Math.round(hz*tail)))
  const taps=[23.3,29.7,32.1,37.9,42.7,48.9,53.3,61.1].map(ms=>{
    const n=Math.round(ms*hz/1000)|1
    return {samples:new Float32Array(n),gain:10**(-3*n/(hz*decay)),pos:0,low:0}
  })
  const a=new Float32Array(8)
  for(let i=0;i<out.length/2;i++){
    const dry=mono[i]||0,x=(mono[i-pre]||0)*send*.5
    for(let k=0;k<8;k++){
      const tap=taps[k]
      tap.low+=.67*(tap.samples[tap.pos]-tap.low)
      a[k]=tap.low
    }
    // Orthogonal feedback spreads each reflection across all eight delays.
    for(let step=1;step<8;step*=2)for(let j=0;j<8;j++)if(!(j&step)){
      const left=a[j],right=a[j+step]
      a[j]=left+right
      a[j+step]=left-right
    }
    for(let k=0;k<8;k++){
      const tap=taps[k]
      tap.samples[tap.pos]=x+tap.gain*a[k]*Math.SQRT1_2*.5
      tap.pos=(tap.pos+1)%tap.samples.length
    }
    const fade=Math.min(1,(out.length/2-i-1)/(.12*hz))
    out[i*2]=dry+fade*(a[3]+a[5])*.52
    out[i*2+1]=dry+fade*(a[2]+a[7])*.52
  }
  const peak=out.reduce((p,s)=>Math.max(p,Math.abs(s)),0)
  if(peak>.92)for(let i=0;i<out.length;i++)out[i]*=.92/peak
  return out
}
