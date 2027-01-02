import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
const options={args:['--enable-unsafe-swiftshader']}
// Without Playwright's own Chromium, use the Chrome that is already installed.
if (!existsSync(chromium.executablePath())) options.channel='chrome'
const browser=await chromium.launch(options)
const out=resolve('playwright-report')
mkdirSync(out,{recursive:true})
const errors=[]
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
// Test the unmodified offline release with the real animation loop and no server access.
await page.addInitScript(()=>{
  window.cues=[]
  const play=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args) {
    if(this.buffer?.length) window.cues.push(this.buffer.duration)
    return play.apply(this,args)
  }
})
const onlyCombat=process.argv.includes('--combat')
if(!onlyCombat) {
await page.context().setOffline(true)
await page.goto(pathToFileURL(resolve('dist/Veer.html')).href)
await page.waitForSelector('#start')
await page.waitForFunction(()=>document.querySelector('#backdrop img').naturalWidth>0)
await page.waitForTimeout(660)
await page.screenshot({path:join(out,'title.jpg'),quality:93})
await page.keyboard.press('Enter')
await page.waitForSelector('#play')
await page.waitForTimeout(900)
await page.screenshot({path:join(out,'live-menu.jpg'),quality:93})
await page.keyboard.press('Enter')
await page.waitForSelector('#skip')
await page.keyboard.press('Space')
await page.waitForSelector('.portrait img')
assert.ok(await page.evaluate(()=>document.querySelector('.portrait img').naturalWidth>0))
await page.screenshot({path:join(out,'offline.jpg'),quality:90})
await page.keyboard.down('w')
await page.keyboard.down('Space')
await page.waitForFunction(()=>document.querySelector('#points').textContent!=='0',null,{timeout:30000})
await page.keyboard.up('w')
await page.keyboard.up('Space')
await page.waitForFunction(()=>window.cues.length>=2,null,{timeout:6000})
console.log('Offline sound clips played',await page.evaluate(()=>window.cues.length))
await page.keyboard.press('KeyV')
assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Turn sound on')
await page.keyboard.press('KeyV')
assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Mute sounds')
await page.keyboard.press('Escape')
await page.waitForSelector('#panel.paused')
await page.locator('.primary').click()
assert.deepEqual(errors,[])
console.log('Standalone game loaded and scored offline.')
await page.context().setOffline(false)
const phone=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
phone.on('pageerror',e=>errors.push(e.message))
await phone.context().setOffline(true)
await phone.goto(pathToFileURL(resolve('dist/Veer.html')).href)
await phone.locator('#start').tap()
await phone.waitForTimeout(700)
await phone.screenshot({path:join(out,'phone-menu.jpg'),quality:90})
await phone.locator('#gallery').tap()
await phone.locator('.turn').last().tap()
await phone.waitForTimeout(1900)
await phone.screenshot({path:join(out,'phone-gallery.jpg'),quality:90})
await phone.locator('#back').tap()
await phone.locator('#settings').tap()
await phone.locator('#instructions').tap()
await phone.locator('#panel.help .primary').tap()
await phone.locator('#panel.options .primary').tap()
await phone.locator('#play').tap()
await phone.locator('#skip').tap()
await phone.locator('#blast').tap()
await phone.waitForFunction(()=>parseFloat(document.querySelector('.prana i').style.transform.slice(7))<.95)
await phone.locator('#pause').tap()
await phone.locator('#home').tap()
const beforePractice=await phone.evaluate(()=>localStorage.getItem('veer-progress'))
assert.ok(beforePractice)
for(let stage=0;stage<4;stage++){
 await phone.locator('#chapters').tap()
 await phone.locator('[data-stage="'+stage+'"]').tap()
 await phone.locator('#travel').tap()
 assert.equal(await phone.locator('.power:not(.locked)').count(),stage)
 await phone.locator('#pause').tap()
 await phone.locator('#home').tap()
 assert.equal(await phone.evaluate(()=>localStorage.getItem('veer-progress')),beforePractice)
}
await phone.locator('#play').tap()
assert.equal(await phone.locator('.power:not(.locked)').count(),0)
await phone.waitForSelector('#hud:not([hidden])')
await phone.close()
console.log('Touch menu, skip, pause and resume passed offline.')
}
// Use a deterministic clock to exercise the full level and edge cases in the dev build.
await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  const original=await response.text()
  const body=original.replaceAll('requestAnimationFrame(tick)','void 0')+`
    let clock=0
    let accumulated=0,pending=0
    const tick1=(dt,skip=false)=>{
      accumulated+=step(dt);clock+=dt;pending+=dt
      if(!ui.paused&&(!skip||pending>=.24)){
        scene.render(game,clock,pending,null,accumulated)
        pending=accumulated=0
      }
      score()
    }
    window.inspectGame={cue,game,get ui(){return ui},get scene(){return scene},get cinema(){return cinema},stick,keys,step:tick1,sites,living,draw:(t=.02)=>{if(cinema.kind) cinema.draw(t);else {scene.render(game,clock+=t,t);ui.display(scene)}}}
  `
  await route.fulfill({response,body})
})
await page.goto('http://127.0.0.1:5173')
const shot=async name=>{
 await page.waitForTimeout(100);await page.evaluate(()=>window.inspectGame.draw())
 await page.waitForTimeout(await page.locator('#theater').isVisible()?590:150)
 await page.screenshot({path:join(out,name+'.jpg'),quality:89})
}
const click=selector=>page.locator(selector).click({timeout:4500})
const checkMenu=async()=>{
  await page.locator('#backdrop img').evaluate(img=>img.decode())
  assert.ok(await page.locator('#backdrop').isVisible())
  assert.ok(await page.locator('#screen').evaluate(el=>el.scrollHeight<=el.clientHeight && el.scrollWidth<=el.clientWidth),'Menu should fit the viewport')
}
const state=()=>page.evaluate(()=>{let {game:g,ui}=inspectGame;return [ui.kind,g.completed,g.score,Math.round(g.hero.x),Math.round(g.hero.z),g.hero.hp,g.battle,g.boss.hp]})
const ticks=n=>page.evaluate(n=>{for(let i=0;i<n&&!inspectGame.ui.paused;i++)inspectGame.step(1/60)},n)
// Walk to the nearest demon, or on to the shrine once the ambush is over.
const path=async index=>page.evaluate(index=>{
 const {game:g,step,stick,ui,sites,living,cinema}=inspectGame
 for(let i=0;i<60*240&&!ui.paused;i++) {
   g.hero.hp=Math.max(g.hero.hp,3)
   if(cinema.kind) break
   const foe=living(g).sort((a,b)=>Math.hypot(a.x-g.hero.x,a.z-g.hero.z)-Math.hypot(b.x-g.hero.x,b.z-g.hero.z))[0]
   const to=foe||sites[index]||{x:0,z:g.realm?-420:-132},dx=to.x-g.hero.x,dz=to.z-g.hero.z,d=Math.hypot(dx,dz)||1
   // Slide sideways now and then so that trees and pillars never block the way.
   const side=i%240>200?1:0
   stick.x=(dx+side*dz)/d*.95;stick.y=(dz-side*dx)/d*.95
   step(1/60,true)
 }
 stick.x=stick.y=0
},index)
try {
 await page.waitForFunction(()=>window.inspectGame?.ui)
 const advance=seconds=>page.evaluate(t=>inspectGame.draw(t),seconds)
 await shot('splash')
 await page.keyboard.press('Enter');await advance(2)
 await shot('menu')
 await checkMenu()
 await page.keyboard.press('ArrowRight')
 assert.equal(await page.locator('.level b').textContent(),'Legend')
 assert.ok(await page.getByRole('button',{name:'Harder'}).isDisabled())
 await click('.level button[data-step="-1"]')
 assert.equal(await page.locator('.level b').textContent(),'Hero')
 await click('#gallery');await advance(1.8);await shot('gallery')
 for(let i=0;i<5;i++) await page.keyboard.press('ArrowRight')
 await advance(2);await shot('gallery-boss');await click('#back')
 await click('#chapters');await shot('atlas');await page.keyboard.press('Escape')
 await click('#settings');await shot('settings');await page.keyboard.press('Escape')
 await click('#settings');await click('#instructions')
 await shot('help')
 await page.keyboard.press('Escape')
 await click('#sound')
 assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Turn sound on')
 await page.keyboard.press('KeyV')
 await page.setViewportSize({width:375,height:812});await shot('menu-mobile');await checkMenu()
 await page.setViewportSize({width:844,height:390});await shot('menu-wide');await checkMenu()
 await page.setViewportSize({width:1280,height:720})
 await click('#play')
 assert.equal((await state())[0],'intro')
 await advance(2.5);await shot('intro')
 await advance(4.2);await shot('shadow')
 await advance(5);await shot('shrine')
 await advance(5);await shot('senapati')
 await advance(5.1);await shot('veer')
 await page.setViewportSize({width:375,height:812});await shot('veer-mobile')
 await page.setViewportSize({width:1280,height:720})
 await advance(4.7)
 assert.deepEqual(await state(),['',0,0,0,0,5,false,850])
 await shot('desktop')
 await page.keyboard.down('Space')
 await ticks(9);await shot('slash')
 await ticks(16);await shot('return')
 await ticks(22);await shot('spin')
 await ticks(36);await shot('finisher')
 await page.keyboard.up('Space');await ticks(50)
 await page.keyboard.press('b');await ticks(8);await shot('palm');await ticks(12);await shot('blast');await ticks(50)
 await page.keyboard.down('b');await ticks(70);await shot('beam');await page.keyboard.up('b');await ticks(60)
 await page.keyboard.down('f');await ticks(64);await shot('charging')
 await page.keyboard.up('f');await ticks(31);await shot('slam');await ticks(40)
 await page.keyboard.press('Escape')
 await click('#trail')
 await ticks(1)
 assert.equal((await state())[0],'')
 await page.keyboard.press('Escape')
 await click('#restart');await click('#reset')
 if(!onlyCombat){
 await page.setViewportSize({width:375,height:812});await shot('mobile')
 await click('#map');await shot('map');await click('#open-atlas')
 await click('#return-map');await click('.primary')
 await page.setViewportSize({width:768,height:1024});await shot('tablet')
 await page.setViewportSize({width:1000,height:705})
 await page.keyboard.down('w');await ticks(55);await page.keyboard.up('w');await shot('combat')
 for(let i=0;i<40&&(await state())[0]!=='dead';i++) await page.evaluate(()=>{for(let i=0;i<300&&!inspectGame.ui.paused;i++) inspectGame.step(1/60,true)})
 console.log('death',await state())
 assert.equal((await state())[0],'dead')
 await shot('lost')
 await checkMenu()
 assert.equal(await page.locator('.tally b').count(),3)
 await click('#to-menu')
 await click('#play')
 assert.equal((await state())[5],5)
 for(let i=0;i<3;i++) {
   await page.keyboard.down('Space')
   await path(i)
   await page.keyboard.up('Space')
   console.log('lesson',await state())
   await shot('story'+i)
   assert.equal((await state())[0],'story')
   await click('.primary')
   const answer=[1,0,2][i]
   await page.locator('.choice').nth((answer+1)%3).click()
   assert.equal((await state())[0],'quiz')
   if(!i){await shot('quiz');await click('#read');await click('.primary')}
   await page.locator('.choice').nth(answer).click()
   assert.equal((await state())[0],'prize')
   assert.match(await page.locator('.reward-line').textContent(),[/wounds/,/wheels/,/in my hand/][i])
   if(!i)await shot('prize')
   await click('.primary')
   assert.equal((await state())[0],'atlas')
   assert.equal(await page.locator('[data-stage][aria-pressed=true]').getAttribute('data-stage'),String(i+1))
   if(!i){
     await click('#return-map')
     assert.equal((await state())[0],'notebook')
     await click('.primary')
     await shot('next-level')
   }
   await click('#travel')
   if(!i) {
    const saved=await state()
    await page.keyboard.press('Escape')
    await click('#home')
    await shot('continue')
    await click('#new-game');await click('.primary')
    await click('#play')
    assert.deepEqual(await state(),saved)
    await click('#map');await click('.entry:enabled');await click('.primary');await click('.primary')
   }
   await page.keyboard.down('w');await ticks(70);await page.keyboard.up('w')
   await shot('next'+i)
 }
 await path(3)
 console.log('boss',await state())
 const atGate=await state()
 assert.equal(atGate[0],'battle')
 await advance(1.39);await shot('reveal')
 await advance(5.35);await shot('versus')
 assert.deepEqual(await state(),atGate)
 await click('#skip')
 await ticks(150)
 await shot('boss')
 for(const key of '123') {await page.keyboard.press(key);await ticks(24);await shot('power'+key);await ticks(40)}
 console.log('powers',await state())
 await click('#map');await shot('mastery')
 for(const [i,k] of [0,2,1].entries()) {
   await click('[data-quest="'+i+'"]')
   await page.locator('.choice').nth((k+1)%3).click()
   assert.equal((await state())[0],'challenge')
   await page.locator('.choice').nth(k).click()
   assert.equal((await state())[0],'mastered')
   await click('.primary')
   if(i<2)await click('#map')
 }
 assert.equal(await page.evaluate(()=>inspectGame.game.mastery.every(v=>v===2)),true)
 await page.keyboard.down('Space');await path(3);await page.keyboard.up('Space')
 // The Senapati falls, the gate rises, and its lesson lights the sword.
 assert.equal((await state())[0],'rift')
 await advance(5.4);await shot('gate-rises');await click('#skip')
 await ticks(80);await shot('gate')
 await page.keyboard.down('w');await ticks(200);await page.keyboard.up('w')
 assert.equal((await state())[0],'story');await shot('eclipse-lesson')
 await click('.primary');await page.locator('.choice').nth(1).click()
 assert.match(await page.locator('.reward-line').textContent(),/For the valley/)
 await click('.primary')
 await page.keyboard.down('w');await ticks(60);await page.keyboard.up('w')
 await page.waitForFunction(()=>inspectGame.cinema.kind==='eclipse',null,{timeout:5000})
 await advance(2.2);await shot('realm');await advance(4.6);await shot('grahan');await click('#skip')
 await ticks(110);await shot('eclipse-fight')
 // Progress survives a reload.
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('veer-progress')))
 assert.equal(saved.realm,true);assert.equal(saved.radiant,true)
 await page.keyboard.down('Space');await path(3);await page.keyboard.up('Space')
 assert.equal((await state())[0],'finale')
 await advance(1.14);await shot('finale')
 await advance(4.6);await shot('victory')
 await advance(5);await shot('light')
 await advance(5.6);await shot('homecoming')
 await advance(4);await shot('end')
 await checkMenu()
 assert.equal(await page.locator('.tally b').count(),6)
 assert.match(await page.locator('.grade b').textContent(),/^[SABC]$/)
 await page.setViewportSize({width:375,height:812});await shot('end-mobile')
 await checkMenu()
 console.log('finish',await state())
 assert.equal((await state())[0],'win')
 await click('#learnings')
 await shot('learnings')
 assert.equal(await page.locator('.memory small').count(),4)
 const journal=await page.evaluate(()=>JSON.parse(localStorage.getItem('veer-lessons')))
 assert.deepEqual(journal,{count:4,won:true,mastery:[true,true,true]})
 await click('.primary')
 await click('#play')
 assert.equal((await state())[0],'intro')
 await click('#skip')
 await page.keyboard.press('Escape')
 await click('#home')
 assert.equal((await state())[0],'menu')
 await click('#new-game')
 await click('#reset')
 await click('#skip')
 assert.deepEqual(await state(),['',0,0,0,0,5,false,850])
 }
 assert.deepEqual(errors,[])
 console.log('success')
} finally {
 await browser.close()
}
