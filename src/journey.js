// The trail, its shrines and their lessons. Fighting lives in battle.js.
export const sites = [
  {
    x: 3, z: -24, name: 'Forest Shrine', title: 'Hanuman’s mountain',
    subject: 'Hindu epic • Ramayana', symbol: 'leaf', power: 'Healing Leaf',
    effect: 'Restore every heart and all prana. Vines trap nearby demons.', cooldown: 18,
    story: 'In the Ramayana, Hanuman flew to the Himalayas to find healing herbs for his friends. He carried back an entire mountain peak with the herbs still growing on it!',
    question: 'Why did Hanuman bring back a mountain peak?',
    answers: ['To build a palace', 'To bring healing herbs', 'To hide a treasure'], correct: 1,
    hint: 'His friends were hurt. What would help them feel better?',
    fact: 'In the Ramayana, Hanuman carried a mountain peak so the healers could find the right herbs.',
    source: 'https://www.metmuseum.org/art/collection/search/37988',
  },
  {
    x: -10, z: -58, name: 'Stone Courtyard', title: 'The chariot at Hampi',
    subject: 'Indian history • Karnataka', symbol: 'shield', power: 'Stone Shield',
    effect: 'Four stone wheels block every hit and grind demons for 8 seconds.', cooldown: 18,
    story: 'Hampi was once the capital of the Vijayanagara Empire. At its Vittala Temple, artists carved a little shrine that looks like a chariot. Even its wheels are made of stone!',
    question: 'Which city is home to this stone chariot?',
    answers: ['Hampi', 'Jaipur', 'Delhi'], correct: 0,
    hint: 'Look at the title of the story again. The name starts with H.',
    fact: 'Artisans at Hampi carved a shrine in the shape of a chariot, right down to its stone wheels.',
    source: 'https://whc.unesco.org/en/list/241/',
  },
  {
    x: 9, z: -94, name: 'Sun Pavilion', title: 'Surya’s stone wheels',
    subject: 'Temple history • Odisha', symbol: 'sun', power: 'Sun Burst',
    effect: 'Sunfire hits every demon in sight, then your sword burns for 10 seconds.', cooldown: 20,
    story: 'Over 700 years ago, builders in Odisha shaped the Konark Sun Temple like the chariot of Surya, the Hindu sun god. They carved 12 pairs of huge wheels. That makes 24 wheels in all!',
    question: 'How many wheels did the builders carve?',
    answers: ['7 wheels', '12 wheels', '24 wheels'], correct: 2,
    hint: 'Each pair has two wheels. Add 12 and 12 together.',
    fact: 'The Konark Sun Temple takes the form of Surya’s chariot, with 12 pairs of wheels.',
    source: 'https://whc.unesco.org/en/list/246/',
  },
]
// Each field has its own entrance, return boundary and backdrop beyond the shrine.
// The last level leads past Grahan’s Senapati to the Eclipse Gate.
export const fields = [
  {name:'Forest Shrine', chapter:'Level I', entry:{x:0,z:0}, north:-29, south:5,
    haze:0x547486, sky:0x93b6ff, sun:0xffb7ab, music:'valley', duel:'briar',
    relief:'The forest breathes again.'},
  {name:'Stone Courtyard', chapter:'Level II', entry:{x:-3,z:-35}, north:-64, south:-31,
    haze:0x90687e, sky:0xb5a2ed, sun:0xffb476, music:'stonefield', duel:'rampart',
    relief:'The stones glow again.'},
  {name:'Sun Pavilion', chapter:'Level III', entry:{x:-1,z:-70}, north:-106, south:-66,
    haze:0x645a99, sky:0xaba8ff, sun:0xff9f93, music:'pavilion', duel:'mirage',
    relief:'The sun wheel turns again.'},
  {name:'Sun Temple', chapter:'Level IV', entry:{x:4,z:-109}, north:-146, south:-108,
    haze:0x634060, sky:0xc097dc, sun:0xff9058, music:'pavilion', duel:'king'},
]
export const inField=(i,z)=>z>=fields[i].north&&z<=fields[i].south
// The wardens are fictional. Each codex entry shares its site's museum or heritage source.
export const trials = [
  {
    name:'Briar', hp:160, type:'imp', color:0x54ffe0,
    quest:'The mountain bearer', goal:'Cast Healing Leaf',
    story:'A painting made around 1790 tells the story in two moments. Above, Hanuman flies with the peak. Below, he brings its herbs to Rama and Lakshmana.',
    question:'Who receives the herbs in the painting?',
    answers:['Rama and Lakshmana','The five Pandavas','Surya and his horses'], correct:0,
    hint:'Look at the two brothers in the second moment.'
  },
  {
    name:'Rampart', hp:280, type:'brute', color:0xffac52,
    quest:'A city of stone', goal:'Raise Stone Shield',
    story:'Between the 14th and 16th centuries, travellers wrote about the palaces and temples at Hampi. It was the last capital of the Vijayanagara Empire.',
    question:'Which empire made Hampi its capital?',
    answers:['Maurya','Chola','Vijayanagara'], correct:2,
    hint:'The name begins with V.'
  },
  {
    name:'Mirage', hp:235, type:'caster', color:0xf28aff,
    quest:'First light on the coast', goal:'Release Sun Burst',
    story:'On the coast of Odisha, sunlight reaches Konark from across the Bay of Bengal. Its builders gave the temple the shape of Surya’s chariot, with rows of stone wheels along the base.',
    question:'Which body of water lies off the coast of Konark?',
    answers:['Arabian Sea','Bay of Bengal','Gulf of Kutch'], correct:1,
    hint:'Odisha faces east. Look for the bay.'
  }
]
export const arena = {x:0,z:-132,name:'Sun Temple'}
// The gate that opens when the Senapati falls, and the lesson that wakes the Sun Blade.
export const rift = {
  x: 0, z: -141.2, name: 'Eclipse Gate', title: 'The shadow on the sun',
  subject: 'Indian astronomy • Aryabhata', symbol: 'eclipse', power: 'Sun Blade',
  effect: 'Every sword swing now throws a wave of sunlight.',
  story: 'Around the year 499, the astronomer Aryabhata wrote that eclipses are shadows, not monsters. When the Moon passes between the Sun and the Earth, its shadow falls on us and the day turns dark.',
  question: 'What makes a solar eclipse?',
  answers: ['The Sun goes out', 'The Moon blocks the Sun', 'A demon eats the Sun'], correct: 1,
  hint: 'Something passes between the Sun and the Earth. What moves around our planet?',
  fact: 'During a solar eclipse, the Moon passes between Earth and the Sun, casting a shadow on Earth.',
  source: 'https://mathshistory.st-andrews.ac.uk/Biographies/Aryabhata_I/',
}
// An island in the dark, far beyond the valley.
export const realm = {x:0,z:-420,name:'The Eclipse',r:15.5}
export const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))
export const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)
const bends = [[0,0],[24,3],[40,-5],[58,-10],[74,0],[94,9],[110,5],[128,0]]
export function pathX(z) {
  for (let i=1;i<bends.length;i++) {
    const [start,x] = bends[i-1], [end,y] = bends[i]
    if (-z<=end) return x + (y-x)*(.5-.5*Math.cos(Math.PI*clamp((-z-start)/(end-start),0,1)))
  }
  return 0
}
export function ground(x,z) {
  if (z<-300) return 0
  const edge = clamp((Math.abs(x-pathX(z))-3)/9,0,1)
  const elevation = .46*Math.sin(-z*.12) + .55*Math.sin(-z*.044)
  const meadow = edge*edge*(1.2+.82*Math.sin(x*.37+z*.26)+.58*Math.cos(z*.38-x*.24))
  return (meadow+elevation)*clamp((z+117)/12,0,1)
}
// Veer and the demons stay on the clearing either side of the trail. It opens out around the arena.
export const laneWidth=z=>11+3*clamp((-z-112)/6,0,1)
export function confine(p,i,pad=0) {
  p.z=clamp(p.z,fields[i].north,fields[i].south)
  const middle=pathX(p.z),half=laneWidth(p.z)-pad
  p.x=clamp(p.x,middle-half,middle+half)
}
// Coins mark the verge of the trail, left and right in turn, where they can be seen and reached.
export const treasures = [
  [-7,3.1],[-12.5,-3.2],[-17,3.3],[-21.5,-4.2],
  [-38,3.1],[-43,-3.2],[-48,3.2],[-53.5,3.6],
  [-74.5,-3.2],[-79.5,3.2],[-84.5,-3.4],[-89.5,3.2],
  [-112.5,-3.2],
].map(([z,side])=>({x:+(pathX(z)+side).toFixed(2),z}))
