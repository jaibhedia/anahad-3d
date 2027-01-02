import {learned} from './campaign.js'
// Preferences and progress live in the browser. Private windows simply forget them.
const read=(key,fallback)=>{try {return JSON.parse(localStorage.getItem(key))??fallback} catch {return fallback}}
const write=(key,value)=>{try {value===null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value))} catch {}}
export const settings={music:.7,voice:.95,effects:.9,shake:1,quality:'high',level:'hero',...read('veer-settings',{})}
const listeners=new Set()
export function change(key,value) {
  settings[key]=value
  write('veer-settings',settings)
  for(const fn of listeners) fn(key,value)
}
export const watch=fn=>listeners.add(fn)
export const loadGame=()=>read('veer-progress',null)
export const saveGame=data=>write('veer-progress',data)
export const loadBest=()=>read('veer-best',null)
export const saveBest=run=>{const best=loadBest();if(!best||run.score>best.score) write('veer-best',run)}

// Completed teachings outlive a finished campaign and a new save slot.
// Practice leaves the player's permanent record alone.
export function history() {
  const data=read('veer-lessons',null)
  // Carry over a checkpoint or a completed campaign from before the journal.
  const previous=data?null:loadGame(),won=data?!!data.won:!!loadBest()
  const count=data?.count??(previous?.radiant?4:previous?.completed)
  return {count:won?4:Math.min(4,Math.max(0,Math.floor(Number(count)||0))),won,
    mastery:[0,1,2].map(i=>!!data?.mastery?.[i]||previous?.mastery?.[i]===2)}
}
export function remember(g) {
  if(g.practice!==null) return
  const data=history()
  data.count=Math.max(data.count,learned(g))
  data.won||=g.won
  data.mastery=data.mastery.map((v,i)=>v||g.mastery[i]===2)
  write('veer-lessons',data)
}
