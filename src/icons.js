const glyphs={
  bolt:'<path d="M27 3 7 28h14l-4 17 24-27H27l7-15Z" fill="url(#brass)" stroke="#fff3b3" stroke-width="3"/>',
  beam:'<path d="M8 40 42 6" stroke="#16e4ff" stroke-width="10"/><path d="M8 40 42 6" stroke="white" stroke-width="4"/><path d="m16 6 3 13-13-3m36 16-13-3 3 13" stroke="#9ceeff" stroke-width="3" fill="none"/><circle cx="11" cy="37" r="6" fill="white"/>',
  blast:'<path d="m24 1 4 15L42 6l-9 15 14 3-14 4 8 14-13-9-4 14-4-14-14 9 9-14-14-4 14-3L6 6l14 10Z" fill="#d189ff" stroke="#ffd9ff" stroke-width="2"/><circle cx="24" cy="24" r="7" fill="white"/>',
  heart:'<path d="M24 43C21 40 3 28 3 16 3 4 17 2 24 11 31 2 45 4 45 16 45 28 28 40 24 43Z" fill="url(#hp)" stroke="#60192a" stroke-width="3"/><path d="M9 17Q10 9 17 12" stroke="#fff7ce" fill="none" stroke-width="3.5"/>',
  coin:'<circle cx="24" cy="24" r="22" fill="url(#brass)" stroke="#753512" stroke-width="2"/><circle cx="24" cy="24" r="16.5" fill="#ec8f10" stroke="#b66311" stroke-width="2"/><path d="m24 8 4.2 10.5L40 20l-9 7.4 2.5 11.3L24 32l-9.5 6.7L17 27.4 8 20l11.8-1.5Z" fill="#fff392" stroke="#c66d10" stroke-width="1.4"/>',
  map:'<path d="m4 10 13-5 14 5 13-5v33l-13 5-14-5-13 5z" fill="url(#paper)" stroke="#724221" stroke-width="2"/><path d="M17 6v31M31 11v30" stroke="#bd7322" stroke-width="2"/><path d="M10 32Q12 21 20 25T35 16" stroke="#a45121" stroke-width="2.8" stroke-dasharray="2 6" fill="none"/><path d="m31 13 7 7m0-7-7 7" stroke="#b83b20" stroke-width="3.5"/>',
  pause:'<rect x="10.5" y="7" width="10" height="34" rx="2.5"/><rect x="27.5" y="7" width="10" height="34" rx="2.5"/>',
  close:'<path d="m12 12 24 24m0-24L12 36" stroke="currentColor" stroke-width="5"/>',
  check:'<path d="m7 25 10 10L41 11" fill="none" stroke="currentColor" stroke-width="6"/>',
  lock:'<path d="M13 24V16a11 11 0 0 1 22 0v8" stroke="#fce7b0" stroke-width="6" fill="none"/><rect x="6" y="20" width="36" height="25" rx="5" fill="url(#paper)"/><circle cx="24" cy="31" r="4.25" fill="#644725"/><path d="M24 33v5" stroke="#644725" stroke-width="4"/>',
  sword:'<path d="M18 34 37 15l5-12-12 4-19 20Z" fill="url(#ice)" stroke="#492334" stroke-width="2.4"/><path d="M42 3 15 31 11 27 30 7Z" fill="#fffceb"/><path d="m17 31-11 11" stroke="#30182a" stroke-width="9"/><path d="m17 31-11 11" stroke="#ce552a" stroke-width="5"/><path d="m7 23 6 1 11 11 1 6-4-1L6 25Z" fill="url(#brass)" stroke="#602317" stroke-width="2"/><circle cx="6" cy="42" r="4.4" fill="url(#brass)" stroke="#6b2c0d" stroke-width="2"/><rect x="11" y="27" width="9" height="9" rx="1.7" transform="rotate(45 15 31)" fill="#2bcee4" stroke="#ffce4d" stroke-width="2.5"/>',
  leaf:'<path d="M11 38C-6 10 31 14 40 3Q48 40 16 40Z" fill="#8fee5b" stroke="#174a31" stroke-width="2.4"/><path d="M6 45Q21 23 34 15" stroke="#e9ff9d" stroke-width="4" fill="none"/><path d="M19 31h11M25 24l-1-5" stroke="#e9ff9d" stroke-width="3"/>',
  shield:'<path d="m24 3 18 7c0 14-2 24-18 35C8 34 6 24 6 10Z" fill="#4ccafa" stroke="url(#paper)" stroke-width="4"/><path d="M24 7v33C36 31 39 23 39 12Z" fill="#087dd6"/><path d="m24 13 6 10-6 10-6-10Z" fill="#fffaba"/>',
  eclipse:'<circle cx="24" cy="24" r="17" fill="#ffd257"/><path d="m24 1 3 9h-6Zm0 46 3-9h-6ZM1 24l9-3v6Zm46 0-9-3v6ZM8 8l8 4-4 4Zm32 32-8-4 4-4ZM40 8l-4 8-4-4ZM8 40l4-8 4 4Z" fill="#ffb52e"/><circle cx="21" cy="24" r="14.5" fill="#1a1030"/><path d="M35 15a14 14 0 0 1 0 18" stroke="#fff6c8" stroke-width="3" fill="none"/>',
  sun:'<path d="m24 1 5 11 11-5-4 12 11 5-11 5 4 12-11-5-5 11-5-11-11 5 4-12L1 24l11-5L8 7l11 5Z" fill="url(#brass)"/><circle cx="24" cy="24" r="10" fill="#ffdb67" stroke="#fc8319" stroke-width="3"/><circle cx="24" cy="24" r="6" fill="#fff9bd"/>',
  book:'<path d="M24 14Q16 7 4 9v27q11-2 20 4 9-6 20-4V9q-12-2-20 5Z" fill="url(#paper)"/><path d="M24 14v25M9 16l9 2m-9 4 9 2m21-8-9 2m9 4-9 2" stroke="#a45619" stroke-width="2.4"/>',
  mouse:'<rect x="10" y="3" width="28" height="42" rx="14" fill="none" stroke="currentColor" stroke-width="3.3"/><path d="M24 11v8" stroke="currentColor" stroke-width="3"/>',
  arrow:'<path d="M6 24h35M28 10l14 14-14 14" stroke="currentColor" fill="none" stroke-width="5"/>',
  pin:'<path d="M24 45C20 38 7 29 7 19a17 17 0 1 1 34 0C41 29 28 38 24 45Z" fill="url(#brass)"/><circle cx="24" cy="19" r="8" fill="#743e1b"/>',
}
export const defs=`<svg class="defs" width="0" height="0" aria-hidden="true"><defs>
<linearGradient id="brass" x2="0" y2="1"><stop stop-color="#fff292"/><stop offset=".53" stop-color="#ffcc36"/><stop offset="1" stop-color="#ef7911"/></linearGradient>
<linearGradient id="paper" x2="0" y2="1"><stop stop-color="#fffbe2"/><stop offset="1" stop-color="#ffd678"/></linearGradient>
<linearGradient id="ice" x2="0" y2="1"><stop stop-color="#d9ffff"/><stop offset="1" stop-color="#61b4dd"/></linearGradient>
<linearGradient id="hp" x2="0" y2="1"><stop stop-color="#ff7b51"/><stop offset=".48" stop-color="#ff3232"/><stop offset="1" stop-color="#bf0c34"/></linearGradient>
</defs></svg>`
export const icon=name=>`<svg viewBox="0 0 48 48" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" fill="currentColor" class="icon ${name}">${glyphs[name]}</svg>`
