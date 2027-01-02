// The valley as a survey sheet: height lines traced from a fixed field of hills.
// Peaks sit beneath the four stops, so the lines gather round each place on the trail.
const hills=[[258,800,.62,150],[640,540,.78,170],[295,345,.82,160],[800,190,1.28,190],[60,560,.55,210],[930,760,.70,230],[520,60,.60,190],[470,960,.40,200],[40,120,.66,200]]
function height(x,y) {
  let h=.16*Math.sin(x*.0102+y*.0051)+.13*Math.sin(y*.0137-x*.0068+1.3)+.06*Math.sin(x*.029+y*.021)
  for(const [cx,cy,tall,wide] of hills) h+=tall*Math.exp(-((x-cx)**2+(y-cy)**2)/(wide*wide))
  return h
}
const N=72,step=1000/N
export function contours(levels=13) {
  const field=Array.from({length:(N+1)*(N+1)},(_,i)=>height((i%(N+1))*step,Math.floor(i/(N+1))*step))
  const lines=[]
  for(let l=0;l<levels;l++) {
    const level=.10+l*.095,next=new Map(),point=new Map()
    // Each crossing lies on a grid edge. Name it by that edge so that neighbouring cells join up.
    const cross=(a,b)=>{
      const id=a<b?a+':'+b:b+':'+a
      if(!point.has(id)) {
        const k=(level-field[a])/(field[b]-field[a]),x=i=>(i%(N+1))*step,y=i=>Math.floor(i/(N+1))*step
        point.set(id,[x(a)+(x(b)-x(a))*k,y(a)+(y(b)-y(a))*k])
      }
      return id
    }
    const join=(p,q)=>{for(const [s,e] of [[p,q],[q,p]]) next.has(s)?next.get(s).push(e):next.set(s,[e])}
    for(let r=0;r<N;r++) for(let c=0;c<N;c++) {
      const a=r*(N+1)+c,corners=[a,a+1,a+N+2,a+N+1],hits=[]
      for(let i=0;i<4;i++) {const p=corners[i],q=corners[(i+1)%4];if((field[p]>level)!==(field[q]>level)) hits.push(cross(p,q))}
      if(hits.length>1) join(hits[0],hits[1])
      if(hits.length>3) join(hits[2],hits[3])
    }
    let d=''
    const ends=[...next.keys()].sort((p,q)=>next.get(p).length-next.get(q).length),seen=new Set()
    for(const start of ends) {
      if(seen.has(start)) continue
      const run=[]
      for(let at=start;at&&!seen.has(at);at=next.get(at).find(n=>!seen.has(n))) {seen.add(at);run.push(point.get(at))}
      if(run.length<7) continue
      const closed=next.get(start).length===2
      d+='M'+run.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L')+(closed?'Z':'')
    }
    lines.push(d)
  }
  return lines
}
