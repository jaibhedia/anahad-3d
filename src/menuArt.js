// A crescent cradling a disc. It is the chandrabindu of Devanagari and the game's eclipse at once.
const bindu='<path d="M6 14a26 26 0 0 0 52 0 30.200 30.200 0 0 1-52 0Z"/><circle class="disc" cx="32" cy="11" r="8.500"/>'
export const emblem=`<svg class="emblem" viewBox="0 0 64 44" fill="currentColor" aria-hidden="true">${bindu}</svg>`

// The letters hang from one headline bar, the way Devanagari is written. Drawn as paths so that
// the joins stay exact at every size.
const e='<path d="M0 12h25v46h46l-9 21H25v31h58l-10 22H0Z"/>'
export const wordmark=`<h1 class="wordmark" aria-label="Veer">
  <svg viewBox="0 -60 540 194" fill="currentColor" aria-hidden="true">
    <defs><linearGradient id="gold-leaf" gradientUnits="userSpaceOnUse" x1="0" y1="-50" x2="0" y2="134">
      <stop stop-color="#fff6c5"/><stop offset=".30" stop-color="#ffe08c"/><stop offset=".52" stop-color="#fff0b4"/><stop offset=".56" stop-color="#f4bd58"/><stop offset=".84" stop-color="#c9782c"/><stop offset="1" stop-color="#ffdb86"/>
    </linearGradient></defs>
    <g class="bindu" transform="translate(209 -58) scale(1.16)">${bindu}</g>
    <path class="bar" d="M0 0h540l-9 15H0Z"/>
    <path d="M12 12h28l27 76 27-76h28L79 132H55Z"/>
    <g transform="translate(152)">${e}</g><g transform="translate(262)">${e}</g>
    <path transform="translate(372)" d="M0 12h25v120H0ZM71 12h27v34c0 21-11 34-29 39l37 47H76L36 82V62h20c10 0 15-6 15-16Z"/>
  </svg>
</h1>`

// The brass inlay around buttons and panels is one drawing, mirrored.
const mirror=shape=>shape+'<g transform="scale(-1 1)">'+shape+'</g>'
export const corner=`<svg class="corner" viewBox="0 0 190 190" aria-hidden="true" fill="currentColor">
  <path d="M2 2H190L46 3H27Q27 27 3 27V46L2 190ZM3 3V25Q25 25 25 3Z" fill-rule="evenodd"/>
  <path d="M8 8Q20 8 10 10Q8 20 8 8ZM17 17Q18 7 7 7Q7 18 17 17Z"/>
  <path d="M23 23Q42 22 41 41Q22 42 23 23ZM32 32Q31 45 16 49Q16 36 32 32ZM32 32Q45 31 49 16Q36 16 32 32Z"/>
  <path d="M34 8H98L42 10 30 16ZM8 34V98L10 42 16 30ZM67 9 74 6 81 9 74 12ZM9 67 6 74 9 81 12 74Z"/>
  <circle cx="47" cy="47" r="2"/>
</svg>`

export const trim=`<svg class="trim" viewBox="-180 -34 360 68" fill="currentColor" aria-hidden="true" preserveAspectRatio="none">
  ${mirror(`<path d="M0-26H117Q132-26 133-17Q136-7 151 0Q136 7 133 17Q132 26 117 26H0" fill="none" stroke="currentColor"/>
    <path d="M0-23H116Q128-23 130-15Q132-7 145 0Q132 7 130 15Q128 23 116 23H0" fill="none" stroke="currentColor" stroke-width=".65"/>
    <path d="M106-26L123-28Q140-28 142-13Q136-23 123-24ZM106 26L123 28Q140 28 142 13Q136 23 123 24ZM113 0 120-5 127 0 120 5ZM133 0 142-2 152 0 142 2ZM151 0 160-4 176 0 160 4Z"/>
    <circle cx="103" r="1.5"/><circle cx="0" cy="-26" r="2.5"/><circle cx="0" cy="26" r="2.5"/>`)}
</svg>`
