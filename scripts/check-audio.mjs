// Exercise real Web Audio and game events while advancing the simulation by hand.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {lines} from '../src/dialogue.js'
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'chrome',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1110,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.looping=new Set()
    window.sources=[]
    const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop
    proto.start=function(...args){
      start.apply(this,args)
      if(this.loop) looping.add(this)
      else sources.push(this)
    }
    proto.stop=function(...args){
      this.stopped=true
      looping.delete(this)
      stop.apply(this,args)
    }
  })
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replaceAll('requestAnimationFrame(tick)','void 0')+`
      import {stats as audioStats,speak,stopDialogue} from "/src/audio.js"
      import {filmPlayer,filmNames} from "/src/films.js"
      import {lines} from "/src/dialogue.js"
      import {trials} from "/src/journey.js"
      window.testAudio={game,score,audioStats,keys,cue,playMusic,speak,stopDialogue,lines,trials,onEvent,
        get cinema(){return cinema},get ui(){return ui},
        timeline(){
          const fx=new Proxy({},{get:()=>()=>{}})
          const rows=[]
          for(const name of filmNames){
            const timeline=filmPlayer(name,{fx},false,(speaker,line,title,id)=>rows.push([id,line]))
            while(timeline.advance(.025,1.6)){}
          }
          return rows
        },
        go(n) {
        for(let i=0;i<n;i++) {if(!ui.paused)step(1/60);score()}
      }}
    `
    await route.fulfill({response,body})
  })
  await page.goto(server.resolvedUrls.local[0])
  const played=async name=>page.waitForFunction(n=>testAudio.audioStats.played.has(n),name,{timeout:5500})
  const advance=n=>page.evaluate(n=>testAudio.go(n),n)
  await page.locator('#start').click()
  await played('music:menu')
  await page.locator('#settings').click()
  const slider=page.locator('input[data-key=voice]')
  await slider.press('Home')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('veer-settings')).voice),0)
  await page.locator('#panel .primary').click()
  await page.evaluate(()=>testAudio.cinema.playFilm('intro'))
  assert.equal(await page.locator('#caption span').textContent(),lines.theft.line)
  assert.equal(await page.evaluate(()=>testAudio.audioStats.played.has('voice:theft')),false)
  await page.locator('#skip').click()
  await page.evaluate(()=>testAudio.cinema.home(false))
  await page.locator('#settings').click()
  assert.equal(await slider.inputValue(),'0')
  await slider.press('End')
  await page.locator('#panel .primary').click()
  await page.evaluate(()=>testAudio.cinema.playFilm('intro'))
  await played('voice:theft')
  await played('music:prologue')
  await page.locator('#skip').click()
  assert.ok(await page.evaluate(()=>sources.some(s=>s.stopped&&Math.abs(s.buffer.duration-testAudio.lines.theft.seconds)<.08)))
  await page.evaluate(()=>{
    testAudio.cinema.playFilm('battle')
    document.querySelector('#skip').click()
  })
  await page.evaluate(()=>testAudio.cinema.home(false))
  assert.equal(await page.evaluate(()=>testAudio.audioStats.played.has('voice:challenge')),false)
  await page.locator('#chapters').click()
  await page.locator('[data-stage="0"]').click()
  await page.locator('#travel').click()
  await advance(1)
  await played('music:valley')
  await page.keyboard.down('w')
  await advance(24)
  await page.keyboard.up('w')
  await played('stepA')
  await page.keyboard.down('f')
  await advance(65)
  for(const n of ['chargeup','chargehold','ready'])await played(n)
  assert.equal(await page.evaluate(()=>looping.size),2)
  await page.evaluate(()=>{
    const {hero:h,orbs}=testAudio.game
    h.inv=0
    orbs.push({x:h.x,z:h.z-.25,angle:Math.PI,speed:6,turn:0,life:3,t:0,from:42})
  })
  await advance(55)
  await played('chargefail')
  assert.equal(await page.evaluate(()=>looping.size),1)
  assert.equal(await page.evaluate(()=>testAudio.game.hero.charge),0)
  await page.keyboard.up('f')
  await advance(1)
  await page.keyboard.down('f')
  await advance(63)
  await page.keyboard.up('f')
  await advance(1)
  assert.equal(await page.evaluate(()=>testAudio.game.hero.act.name),'slam')
  assert.equal(await page.evaluate(()=>looping.size),1)
  await page.evaluate(()=>{testAudio.game.engaged=true;testAudio.score()})
  await played('music:battle')
  await page.evaluate(()=>{testAudio.game.enemies.push({warden:true,hp:1});testAudio.score()})
  await played('music:briar')
  await page.evaluate(()=>{testAudio.game.restoration=.55;testAudio.score()})
  await played('music:restored')
  for(const [i,field,duel] of [[1,'stonefield','rampart'],[2,'pavilion','mirage']]){
    await page.evaluate(i=>{
      Object.assign(testAudio.game,{completed:i,enemies:[],engaged:false,restoration:0})
      testAudio.score()
    },i)
    await played('music:'+field)
    await page.evaluate(()=>{testAudio.game.enemies.push({warden:true,hp:1});testAudio.score()})
    await played('music:'+duel)
  }
  await page.evaluate(()=>{
    const {game:g}=testAudio
    Object.assign(g,{completed:3,engaged:false,restoration:0,enemies:[],portal:{t:2,open:true},queue:[]})
    Object.assign(g.hero,{z:-130,x:0,act:null,lunge:null,walk:0,speed:0})
  })
  await page.keyboard.down('w')
  await advance(24)
  await played('stepB')
  await played('portalloop')
  await played('music:rift')
  await page.keyboard.up('w')
  await page.evaluate(()=>{testAudio.cue('gaterise');testAudio.cue('enter')})
  await played('portalopen')
  await played('traverse')
  await page.evaluate(()=>{testAudio.game.battle=true;testAudio.score()})
  await played('music:king')
  await page.evaluate(()=>{testAudio.game.realm=true;testAudio.score()})
  await played('music:eclipse')
  await page.evaluate(()=>{testAudio.game.boss.phase=2;testAudio.score()})
  await played('music:totality')
  await page.evaluate(()=>{testAudio.game.boss.phase=3;testAudio.score()})
  assert.equal(await page.evaluate(()=>testAudio.audioStats.played.get('music:totality')),1)
  assert.equal(await page.evaluate(()=>looping.size),1)
  for(const s of ['victory','defeat']) {
    await page.evaluate(s=>testAudio.playMusic(s),s)
    await played('music:'+s)
    assert.equal(await page.evaluate(()=>looping.size),0)
  }
  const shots=await page.evaluate(()=>testAudio.timeline())
  assert.equal(new Set(shots.map(([id])=>id)).size,17)
  for(const [id,line] of shots)assert.equal(lines[id].line,line)
  for(const [i,reply] of ['roots','standing','truth'].entries()){
    await page.evaluate(i=>{
      testAudio.game.completed=i
      testAudio.onEvent('warden',testAudio.trials[i])
    },i)
    const id=['briar','rampart','mirage'][i]
    await played('voice:'+id)
    assert.equal(await page.locator('#dialogue span').textContent(),lines[id].line)
    await page.evaluate(i=>testAudio.onEvent('cleared',i),i)
    await played('voice:'+reply)
    assert.equal(await page.locator('#dialogue span').textContent(),lines[reply].line)
  }
  await page.locator('#pause').click()
  assert.equal(await page.locator('#dialogue').isVisible(),false)
  const durations=await page.evaluate(async()=>{
    const results={}
    for(const id of Object.keys(testAudio.lines)){
      await testAudio.speak(id,0)
      results[id]=sources.at(-1).buffer.duration
      testAudio.stopDialogue()
    }
    return results
  })
  for(const [id,line] of Object.entries(lines)){
    assert.ok(Math.abs(durations[id]-line.seconds)<.08,id+' duration')
    await played('voice:'+id)
  }
  console.log('Web Audio checks passed',await page.evaluate(()=>Object.fromEntries(testAudio.audioStats.played)))
  if(existsSync('releases/Veer-Sounds.html')){
    await page.goto(pathToFileURL(resolve('releases/Veer-Sounds.html')).href)
    await page.locator('[data-name="chargeup"]').click()
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>0)
    console.log('Sound library played locally.')
  }
  if(existsSync('releases/Veer-Dialogue.html')){
    await page.goto(pathToFileURL(resolve('releases/Veer-Dialogue.html')).href)
    assert.equal(await page.locator('[data-name]').count(),Object.keys(lines).length)
    await page.locator('#all').click()
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>0)
    await page.locator('[data-name="shadow"][aria-pressed=true]').waitFor({timeout:6500})
    await page.locator('[data-name="grahan"]').click()
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>0)
    console.log('Dialogue library played individually and in sequence.')
  }
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server.close()
}
