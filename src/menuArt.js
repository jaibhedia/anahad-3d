// The temple's sun disc, the title and the edge ornaments share the same brass inlay.
const mirror=shape=>shape+'<g transform="scale(-1 1)">'+shape+'</g>'
const repeat=(count,shape)=>Array.from({length:count},(_,i)=>
  `<g transform="rotate(${360*i/count})">${shape}</g>`).join('')

export const crest=`<svg class="crest" viewBox="-180 -58 360 110" fill="currentColor" aria-hidden="true">
  ${mirror(`<path d="M51 0 68-1.5 77 0 68 1.5ZM78 0 84-3 90 0 84 3ZM90 0 107-1 158 0 107 1Z"/>
    <path d="M42 11Q54 19 77 5Q58 22 42 11ZM48 9Q57 9 69 5Q51 16 48 9Z"/>
    <circle cx="97" r="1.6"/><circle cx="164" r="1.8"/>`)}
  <g class="sun-rays">
    ${repeat(16,`<path d="M0-50Q-1-41-4-32L0-26 4-32Q1-41 0-50ZM0-40 1.6-32 0-29-1.6-32Z" fill-rule="evenodd"/>
      <path d="M0-38Q-1-32-2-29L0-25 2-29Z" transform="rotate(11.25)"/>
      <circle cx="0" cy="-42" r="1" transform="rotate(11.25)"/>`)}
    <g fill="none" stroke="currentColor">
      <circle r="30" opacity=".5" stroke-width=".75"/><circle r="24" stroke-width="1.4"/><circle r="16"/>
      ${repeat(16,'<path d="M0-23Q-5-19 0-17Q5-19 0-23Z" stroke-width=".85"/>')}
    </g>
  </g>
  <circle r="13" fill="#ffcc66"/>
  <path fill="#fff5bc" d="M0-15Q1-2 11 0Q1 2 0 15Q-1 2-11 0Q-1-2 0-15"/>
</svg>`

// Draw the name as paths so its proportions and the extended R stay fixed at every size.
export const wordmark=`<h1 class="wordmark" aria-label="Veer — The Sun Temple">
  ${crest}
  <svg class="veer" viewBox="0 0 462 140" aria-hidden="true">
    <defs>
      <linearGradient id="gold-leaf" x2="0" y2="1">
        <stop stop-color="#fff6c5"/><stop offset=".24" stop-color="#ffdf8a"/>
        <stop offset=".48" stop-color="#fff3bd"/><stop offset=".51" stop-color="#ffdf8a"/>
        <stop offset=".8" stop-color="#dc923d"/><stop offset=".94" stop-color="#ffe497"/>
        <stop offset="1" stop-color="#ffcc68"/>
      </linearGradient>
      <path id="letter-e" d="M0 14H72Q83 14 88 11L84 38H82Q81 22 68 22H35V62H63Q72 62 78 57L75 82H73Q72 70 61 70H35V111H67Q86 111 92 91H94L87 119H0V116Q13 116 13 104V30Q13 17 0 17Z"/>
      <g id="lettering">
        <path d="M1 10H57V13Q42 13 49 29L74 93 98 29Q104 13 87 13V10H117V13Q111 14 106 29L67 128H65L20 29Q13 13 1 13Z"/>
        <use href="#letter-e" x="122"/><use href="#letter-e" x="223"/>
        <path fill-rule="evenodd" d="M324 14H378C429 14 429 58 397 72C418 101 436 128 461 128V130Q428 139 405 115L375 77H359V103Q359 116 373 116V119H324V116Q337 116 337 103V30Q337 17 324 17ZM359 22V69Q393 76 393 45Q393 17 359 22Z"/>
      </g>
    </defs>
    <use href="#lettering" y="2.5" fill="#824719" stroke="#582915" stroke-width="1.9"/>
    <use href="#lettering" fill="url(#gold-leaf)" stroke="#ffecaa" stroke-width=".95"/>
    <path d="M28 23L67 112M150 20V112M251 20V112M352 20V112M389 76Q424 127 440 126" fill="none" stroke="#ad5b28" stroke-width="1.4" opacity=".61"/>
    <path d="M26 23L65 112M148 20V112M249 20V112M350 20V112" fill="none" stroke="#fff6c2" stroke-width="1"/>
  </svg>
  <span class="subtitle">The Sun Temple</span>
</h1>`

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
