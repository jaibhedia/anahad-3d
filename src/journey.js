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
    fact: 'The herbs growing on the mountain helped his friends.',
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
    fact: 'You can still see the stone chariot in Hampi today.',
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
    fact: 'All 24 wheels belong to one giant stone chariot.',
    source: 'https://whc.unesco.org/en/list/246/',
  },
]
export const arena = {x:0,z:-132,name:'Sun Temple'}
// The gate that opens when the King falls, and the lesson that wakes the Sun Blade.
export const rift = {
  x: 0, z: -141.2, name: 'Eclipse Gate', title: 'The shadow on the sun',
  subject: 'Indian astronomy • Aryabhata', symbol: 'eclipse', power: 'Sun Blade',
  effect: 'Every sword swing now throws a wave of sunlight.',
  story: 'Around the year 499, the astronomer Aryabhata wrote that eclipses are shadows, not monsters. When the Moon passes between the Sun and the Earth, its shadow falls on us and the day turns dark.',
  question: 'What makes a solar eclipse?',
  answers: ['The Sun goes out', 'The Moon blocks the Sun', 'A demon eats the Sun'], correct: 1,
  hint: 'Something passes between the Sun and the Earth. What moves around our planet?',
  fact: 'The Sun never goes out. The Moon’s shadow soon moves on, and the light returns.',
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
export const treasures = [
  [6.4,-7],[-8,-17],[14,-23],[-14,-33],[6,-39],[-19,-54],
  [-2,-58],[-18,-72],[12,-75],[18,-94],[0,-103],[14,-110],[-8,-114],
].map(([x,z])=>({x,z}))
