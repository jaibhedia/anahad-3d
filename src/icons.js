// One solid set on a 48 unit grid. Every glyph is a few flat shapes in the current colour,
// split by gaps of the same width, so they read at thumb size over a moving scene.
const ray='<path d="M21 2h6l-3 9Z"/>'
const glyphs={
  sword:'<path d="M45 3 42 16 21 36l-9-9L32 6Z"/><path d="m7 24 17 17-4 4L3 28Z"/><path d="m8 35 5 5-6 6-5-5Z"/>',
  blast:'<path d="M4 24 15 13l11 11-11 11Z"/><path d="M19 6h8l18 18-18 18h-8l18-18Z"/>',
  bolt:'<path d="M30 2 9 27h12l-4 19 22-27H27Z"/>',
  dash:'<path d="M4 8h10l15 16-15 16H4l15-16Z"/><path d="M21 8h10l15 16-15 16H21l15-16Z"/>',
  leaf:'<path d="M43 5C20 5 7 15 7 29c0 3 .700 5.500 2 8L32 15 13 41c2.500 1.300 5 2 8 2C36 43 43 28 43 5Z"/>',
  shield:'<path fill-rule="evenodd" d="M24 3 42 9v13c0 12-7 19-18 24C13 41 6 34 6 22V9Zm3 9.500V36c5-3 8-7.500 8-14v-7Z"/>',
  sun:`<circle cx="24" cy="24" r="10"/>${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45} 24 24)">${ray}</g>`).join('')}`,
  eclipse:'<path fill-rule="evenodd" d="M24 3a21 21 0 1 0 0 42 21 21 0 0 0 0-42Zm4 5.500a15.500 15.500 0 1 1 0 31 15.500 15.500 0 0 1 0-31Z"/><circle cx="28" cy="24" r="6"/>',
  shrine:'<path d="M24 2 31 13H17Z"/><path d="M14 17h20l4 9H10Z"/><path d="M6 30h36v5H6Z"/><path d="M9 39h9v7H9ZM30 39h9v7h-9Z"/>',
  map:'<path d="m11 37 12-12m3-3 12-12" stroke="currentColor" stroke-width="4"/><circle cx="9" cy="39" r="6"/><circle cx="24.500" cy="23.500" r="6"/><path fill-rule="evenodd" d="M39 1a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"/>',
  coin:'<path fill-rule="evenodd" d="M24 3 45 24 24 45 3 24Zm0 13-8 8 8 8 8-8Z"/>',
  lock:'<path fill-rule="evenodd" d="M13 21v-5a11 11 0 0 1 22 0v5h4v24H9V21Zm6 0h10v-5a5 5 0 0 0-10 0Z"/>',
  pause:'<path d="M10 7h10v34H10ZM28 7h10v34H28Z"/>',
  close:'<path d="m11 6 13 13L37 6l5 5-13 13 13 13-5 5-13-13-13 13-5-5 13-13L6 11Z"/>',
  arrow:'<path d="M15 6 36 24 15 42Z"/>',
  sound:'<path d="M4 17h9L25 6v36L13 31H4Z"/><g fill="none" stroke="currentColor" stroke-width="4"><path class="on" d="M31 16q7 8 0 16M37 9q14 15 0 30"/><path class="off" d="m32 18 12 12m0-12L32 30"/></g>',
  expand:'<path d="M5 5h14v6h-8v8H5ZM29 5h14v14h-6v-8h-8ZM5 29h6v8h8v6H5ZM37 29h6v14H29v-6h8Z"/>',
  shrink:'<path d="M13 5h6v14H5v-6h8ZM29 5h6v8h8v6H29ZM5 29h14v14h-6v-8H5ZM29 29h14v6h-8v8h-6Z"/>',
}
export const icon=name=>`<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor" class="icon ${name}">${glyphs[name]}</svg>`
