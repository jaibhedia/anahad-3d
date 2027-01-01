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
