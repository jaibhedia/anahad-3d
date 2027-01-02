import lines from './dialogue.json' with {type:'json'}

export {lines}
export const lead=.16
export const shotDuration=shot=>Math.max(shot.seconds,lead+lines[shot.voice].seconds+.23)

// Sample a speaker's recorded voice at the same point as the camera, even with audio muted.
export function mouthAt(id,elapsed) {
  const {mouth,seconds}=lines[id]
  const t=elapsed-lead
  if(!mouth||t<0||t>=seconds) return 0
  const frame=t*25,i=Math.floor(frame),mix=frame-i
  const a=parseInt(mouth[i],16),b=parseInt(mouth[i+1]||'0',16)
  return (a+(b-a)*mix)/15
}
