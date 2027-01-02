import {fields,sites,rift,trials} from './journey.js'

// The illustration and the SVG trail share a 1000-unit square.
export const chapters=[
  {point:[258,826], trail:'M258 826 Q349 864 459 813 T502 728 Q592 705 620 630 T640 550',
    foe:'Briar',text:'Grahan has stolen the sun. In the dark, the people of Amara still ring the morning bell. Veer, their young Sadhak, follows the imps into the banyan forest.'},
  {point:[640,550], trail:'M640 550 Q531 569 455 513 Q421 486 489 478 Q508 456 390 429 T295 362',
    foe:'Rampart',text:'Briar has fallen. The Senapati sends his mace bearers to break the stone chariot. Reach it before Rampart buries the second teaching.'},
  {point:[295,362], trail:'M295 362 Q358 441 471 372 T568 329 Q689 307 591 282 Q636 259 700 236 T787 196',
    foe:'Mirage',text:'Only one shrine still lies in shadow. Mirage hides its wheel among a hundred false suns. Turn her sorcery against her.'},
  {point:[787,196],foe:'Senapati  ·  Grahan',text:'Grahan’s commander holds the last gate. Break his armour, then carry all three teachings into the eclipse. Restore dharma before the shadow spreads across the world.'}
].map((c,i)=>({...c,name:fields[i].name,chapter:fields[i].chapter,lesson:sites[i]||rift,tactic:trials[i]?.tactic}))
export function chapterStatus(index,current,cleared) {
  if(index<cleared) return 'Cleared'
  return index===current?'Current':'Sealed'
}
export const learned=g=>g.won?4:Math.min(3,g.completed)+(g.hero.radiant?1:0)
