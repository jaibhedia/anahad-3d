import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {lines} from '../../src/dialogue.js'
import script from './dialogue.json' with {type:'json'}

const chapters=[
  ['The stolen light','theft shadow siege order route'],
  ['Forest Shrine','briar roots leaf'],
  ['Stone Courtyard','rampart standing shield'],
  ['Sun Pavilion','mirage truth sun'],
  ['The Senapati','challenge answer'],
  ['Eclipse Gate','armour gate found blade'],
  ['Grahan','island grahan defiance'],
  ['Daybreak','shatter dawn warmth homecoming']
]
const chaptersIds=chapters.flatMap(([,ids])=>ids.split(' '))
if(new Set(chaptersIds).size!==Object.keys(lines).length) throw Error('Incomplete dialogue')
const html=`<!DOCTYPE html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Veer · Voice performances</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:840px;padding:18px 22px 90px;background:#071c23;color:#fff6de;font:16px/1.5 system-ui}
h1,h2{font:normal 27px Georgia,serif;color:#ffdc94}h1{font-size:34px;margin:5px 0}h2{margin:36px 0 10px}
header{position:sticky;top:0;padding:12px 0 18px;background:linear-gradient(#071c23 94%,transparent)}
audio{width:100%;height:42px}p{margin:6px 0 12px;color:#c6d8d7}
button,a{font:inherit;color:inherit}button{background:none;text-align:left;border:none;cursor:pointer;padding:13px 0}
#all{float:right;padding:8px 15px;margin-top:5px;background:#ffdc94;color:#071c23;border-radius:3px}
article{display:flex;align-items:center;gap:16px;border-top:1px solid #ffdc9444}article button{flex:1}
b{color:#ffdc94;font-size:15px}small{color:#bcd1d0}span{display:block;margin-top:3px}a{font-size:14px;color:#c4d9d7}
button:is(:hover,[aria-pressed=true]),button[aria-pressed=true] b{color:#8bffdd}
@media(max-width:520px){h1{font-size:24px}small{display:block}header p{font-size:14px;min-height:40px}#all{padding:6px 10px;font-size:14px;margin-top:0}}
</style>
<header><button id="all">Play all</button><h1>Veer · Dialogue</h1>
<p id="current" role="status">ElevenLabs · ${chaptersIds.length} lines · ${Object.keys(script.cast).length} voices</p>
<audio controls></audio></header>
${chapters.map(([name,ids])=>`<h2>${name}</h2>${ids.split(' ').map(id=>{
 const {role,line}=lines[id],actor=script.cast[role].name
 const url='data:audio/mpeg;base64,'+readFileSync('src/dialogue/'+id+'.mp3').toString('base64')
 return `<article><button data-name="${id}" aria-pressed="false"><b>▶ &nbsp;${role}</b> <small>· ${actor}</small><span>${line}</span></button><a href="${url}" download="Veer-${id}.mp3">MP3 ↓</a></article>`
}).join('')}`).join('')}
<script>
const player=document.querySelector('audio'),buttons=[...document.querySelectorAll('[data-name]')]
function play(i,all){
 document.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
 const button=buttons[i]
 button.setAttribute('aria-pressed','true')
 document.querySelector('#current').textContent=button.querySelector('b').textContent+' · '+button.querySelector('span').textContent
 player.src=button.nextElementSibling.href
 player.onended=()=>{button.setAttribute('aria-pressed','false');if(all&&i+1<buttons.length)play(i+1,true)}
 player.play()
}
buttons.forEach((button,i)=>button.onclick=()=>play(i,false))
document.querySelector('#all').onclick=()=>play(0,true)
</script></html>`
mkdirSync('releases',{recursive:true})
writeFileSync('releases/Veer-Dialogue.html',html)
