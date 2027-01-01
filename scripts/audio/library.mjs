import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {effects,requestFor} from './effects.mjs'
import jobs from './score.json' with {type:'json'}
const music=jobs.filter(t=>t.kind==='music')
mkdirSync('releases',{recursive:true})
const titles=Object.fromEntries(music.map(t=>[t.name,t.title]))
const lists=[
 ['Original score',music.map(t=>t.name).join(' ')],
 ['Movement and combat','stepA stepB effortA effortB hurtA heart cutA cutB cutC rush chop slash smack impact clang crunch thud parry return'],
 ['Powers','chargeup chargehold chargefail ready zap shoot beam beamloop magic heal stone sunburst thunder quake field explode'],
 ['Enemies','impA impB impDie bruteA bruteDie casterA orbfire orbpop kingRoar grahanRoar'],
 ['Temple and journey','coins gate gong portalloop portalopen traverse warp'],
 ['Menus and lessons','uimove uiok uiback page right wrong']
]
const names=lists.flatMap(([,keys])=>keys.split(' '))
if(new Set(names).size!==effects.length+music.length||effects.some(([name])=>!names.includes(name)))throw Error('Incomplete library')
const html=`<!DOCTYPE html><html lang="en"><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1">
<title>Veer · ElevenLabs sound library</title>
<style>
*{box-sizing:border-box}body{max-width:1000px;margin:auto;padding:24px;color:#fcf2de;background:#061d28;font:16px/1.5 system-ui}
header{position:sticky;top:0;background:linear-gradient(#061d28 95%,transparent);padding:8px 0 24px}h1,h2{font:normal 26px Georgia,serif;color:#f7d392}h1{font-size:34px;margin:8px 0}audio{width:100%}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr));gap:12px}article{border-top:1px solid #caa36766;padding:10px}button{border:0;background:none;color:#ffe0a0;padding:6px 0;cursor:pointer;font:bold 16px system-ui}a{color:#adede5;float:right;padding:6px;font-size:14px}small{display:block;color:#c2d4d7}button[aria-pressed=true]{color:#8affc8}#title{margin:0 0 12px}
</style>
<header><h1>Veer · Sound library</h1><p id="title">ElevenLabs · ${music.length} music cues and ${effects.length} effects · Select a take to listen.</p><audio controls></audio></header>
${lists.map(([heading,names])=>`<h2>${heading}</h2><section>${names.split(' ').map(name=>{
 const piece=music.find(t=>t.name===name)
 const row=effects.find(([k])=>k===name)
 const prompt=piece?piece.prompt.split('. ')[1].replace(/\.$/,''):row[2].replace(/\.$/,'')
 const ext=piece?'mp3':'wav',key=name
 const loop=piece?!['victory','defeat','prologue'].includes(name):requestFor(row).loop
 const url='data:audio/'+(piece?'mpeg':'wav')+';base64,'+readFileSync('src/'+(piece?'music':'sounds')+'/'+key+'.'+ext).toString('base64')
 return `<article><a href="${url}" download="${key}.${ext}">${ext.toUpperCase()} ↓</a><button data-loop="${loop}" aria-pressed="false" data-name="${key}">▶ &nbsp;${titles[key]||key}</button><small>${prompt}.</small></article>`
}).join('')}</section>`).join('')}
<script>
const el=document.querySelector('audio')
for(const btn of document.querySelectorAll('button'))btn.onclick=()=>{
 const name=btn.dataset.name
 document.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
 btn.setAttribute('aria-pressed','true')
 el.src=btn.previousElementSibling.href
 el.loop=btn.dataset.loop==='true'
 document.querySelector('#title').textContent=btn.textContent.trim()+(el.loop?' · Looping':'')
 el.play()
}
</script></html>`
writeFileSync('releases/Veer-Sounds.html',html)
await import('./dialogue-library.mjs')
