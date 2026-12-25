import { chromium } from 'playwright'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
const options={args:['--enable-unsafe-swiftshader']}
if (!existsSync(chromium.executablePath()) && process.platform==='darwin') {
  const cache=join(homedir(),'Library/Caches/ms-playwright')
  const shell=readdirSync(cache).filter(file=>file.startsWith('chromium_headless_shell-')).sort().pop()
  if(shell) options.executablePath=join(cache,shell,'chrome-headless-shell-mac-arm64/chrome-headless-shell')
}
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
await page.waitForSelector('#play')
await page.waitForFunction(()=>document.querySelector('#backdrop img').naturalWidth>0)
await page.waitForTimeout(660)
await page.screenshot({path:join(out,'title.jpg'),quality:93})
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
await phone.locator('#instructions').tap()
await phone.locator('#panel.help .primary').tap()
await phone.locator('#play').tap()
await phone.locator('#skip').tap()
await phone.locator('#swap').tap()
await phone.waitForSelector('#attack.beam-on')
await phone.locator('#pause').tap()
await phone.locator('#home').tap()
await phone.locator('#play').tap()
await phone.waitForSelector('#attack.beam-on')
await phone.close()
console.log('Touch menu, skip, pause and resume passed offline.')
}
// Use a deterministic clock to exercise the full level and edge cases in the dev build.
await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  const original=await response.text()
  const body=original.replaceAll('requestAnimationFrame(tick)','void 0')+`
    window.inspectGame={game,get ui(){return ui},get scene(){return scene},get cinema(){return cinema},stick,keys,step,sites,guards,draw:(t=.04)=>{if(cinema.kind) cinema.draw(t);else {scene.render(game,t,t,false);ui.display(scene)}}}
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
const state=()=>page.evaluate(()=>{let {game:g,ui}=inspectGame;return [ui.kind,g.completed,g.score,Math.round(g.hero.x),Math.round(g.hero.z),g.hero.hp,g.battle,g.boss.hp]})
const ticks=n=>page.evaluate(n=>{for(let i=0;i<n&&!inspectGame.ui.paused;i++)inspectGame.step(1/60)},n)
const path=async(index)=>{
 await page.evaluate(index=>{
   const {game:g,step,stick,ui,sites,guards}=inspectGame
   const walk=(to,reach=1.8)=>{
     for(let i=0;i<620;i++){
       const dx=to.x-g.hero.x,dz=to.z-g.hero.z,d=Math.hypot(dx,dz)
       if(d<=reach||ui.paused)break
       stick.x=dx/d;stick.y=dz/d
       step(1/60)
     }
     stick.x=stick.y=0
   }
   if(index<3) {
     for(let wave=0;wave<2&&!ui.paused&&guards(g).length;wave++) {
      while(g.waveDelay&&!ui.paused)step(1/60)
      for(let e of guards(g)) {
       if(!e.hp)continue
       walk(e)
       for(let i=0;i<110&&!ui.paused;i++)step(1/60)
      }
     }
     walk(sites[index])
   } else walk({x:0,z:-132},12)
 },index)
}
try {
 await page.waitForFunction(()=>window.inspectGame?.ui)
 const advance=seconds=>page.evaluate(t=>inspectGame.draw(t),seconds)
 await shot('menu')
 await click('#instructions')
 await shot('help')
 await page.keyboard.press('Escape')
 await click('#sound')
 assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Turn sound on')
 await page.keyboard.press('KeyV')
 await page.setViewportSize({width:375,height:812});await shot('menu-mobile')
 await page.setViewportSize({width:844,height:390});await shot('menu-wide')
 await page.setViewportSize({width:1280,height:720})
 await click('#play')
 assert.equal((await state())[0],'intro')
 await advance(2.5);await shot('intro')
 await advance(3.35);await shot('shrine')
 await advance(3.4);await shot('veer')
 await page.setViewportSize({width:375,height:812});await shot('veer-mobile')
 await page.setViewportSize({width:1280,height:720})
 await advance(3)
 assert.deepEqual(await state(),['',0,0,0,0,5,false,22])
 await shot('desktop')
 await page.keyboard.down('Space')
 await ticks(9);await shot('slash')
 await ticks(16);await shot('return')
 await ticks(20);await shot('thunder')
 await page.keyboard.up('Space')
 await ticks(36)
 await page.evaluate(()=>inspectGame.scene.reset())
 await page.keyboard.press('x')
 await ticks(1)
 await page.keyboard.down('Space');await ticks(4);await shot('beam')
 await page.keyboard.up('Space')
 await page.keyboard.press('x');await ticks(1)
 await page.keyboard.press('b');await ticks(8);await shot('palm');await ticks(11);await shot('blast');await ticks(9);await shot('burst')
 await ticks(30)
 await page.keyboard.down('f');await ticks(48);await shot('charging')
 await page.keyboard.up('f');await ticks(11);await shot('storm')
 await page.keyboard.press('Escape')
 await click('#trail')
 await ticks(1)
 assert.equal((await state())[0],'')
 await page.keyboard.press('Escape')
 await click('#restart');await click('#reset')
 if(!onlyCombat){
 await page.setViewportSize({width:375,height:812});await shot('mobile')
 await click('#map');await shot('map');await click('.primary')
 await page.setViewportSize({width:768,height:1024});await shot('tablet')
 await page.setViewportSize({width:1000,height:705})
 await page.keyboard.down('w');await ticks(55);await page.keyboard.up('w');await shot('combat')
 await ticks(700)
 console.log('death',await state())
 assert.equal((await state())[0],'dead')
 await shot('lost')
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
   await click('.primary')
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
 await advance(2.6);await shot('versus')
 assert.deepEqual(await state(),atGate)
 await click('#skip')
 await ticks(260)
 await shot('boss')
 await page.keyboard.press('1');await page.keyboard.press('2');await page.keyboard.press('3')
 await ticks(4);await shot('powers')
 console.log('powers',await state())
 await page.keyboard.down('Space');await ticks(500);await page.keyboard.up('Space')
 assert.equal((await state())[0],'finale')
 await advance(1.14);await shot('finale')
 await advance(3.45);await shot('victory')
 await advance(1.4);await shot('light')
 await advance(3);await shot('end')
 await page.setViewportSize({width:375,height:812});await shot('end-mobile')
 console.log('finish',await state())
 assert.equal((await state())[0],'win')
 await click('#play')
 assert.equal((await state())[0],'intro')
 await click('#skip')
 await page.keyboard.press('Escape')
 await click('#home')
 assert.equal((await state())[0],'menu')
 await click('#new-game')
 await click('#reset')
 await click('#skip')
 assert.deepEqual(await state(),['',0,0,0,0,5,false,22])
 }
 assert.deepEqual(errors,[])
 console.log('success')
} finally {
 await browser.close()
}
