import {fields,sites,rift} from './journey.js'

// The map's contours and trail share a 1000-unit square.
export const chapters=[
  {point:[258,826], trail:'M258 826 Q349 864 459 813 T502 728 Q592 705 620 630 T640 550', foe:'Briar'},
  {point:[640,550], trail:'M640 550 Q531 569 455 513 Q421 486 489 478 Q508 456 390 429 T295 362', foe:'Rampart'},
  {point:[295,362], trail:'M295 362 Q358 441 471 372 T568 329 Q689 307 591 282 Q636 259 700 236 T787 196', foe:'Mirage'},
  {point:[787,196],foe:'Senapati, then Grahan'}
].map((c,i)=>({...c,name:fields[i].name,lesson:sites[i]||rift}))
export function chapterStatus(index,current,cleared) {
  if(index<cleared) return 'Cleared'
  return index===current?'Current':'Sealed'
}
export const learned=g=>g.won?4:Math.min(3,g.completed)+(g.hero.radiant?1:0)
