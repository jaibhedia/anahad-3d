import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {lines} from '../src/dialogue.js'
import cues from './audio/score.json' with {type:'json'}

const server=await preview({base:'/veer/',preview:{host:'127.0.0.1',port:0}})
const address=server.httpServer.address()
let browser
try {
  browser=await chromium.launch({
    channel:existsSync(chromium.executablePath())?undefined:'chrome',
    args:['--enable-unsafe-swiftshader']
  })
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url().slice(0,90)))
  await page.goto('http://127.0.0.1:'+address.port+'/veer/')
  const manifest=await page.evaluate(async()=>{
    await navigator.serviceWorker.ready
    return (await fetch(document.querySelector('link[rel=manifest]').href)).json()
  })
  assert.equal(manifest.start_url,'./')
  assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512'])
  const cached=await page.evaluate(async()=>{
    const name=(await caches.keys()).find(key=>key.startsWith('veer:'))
    return (await (await caches.open(name)).keys()).map(req=>req.url)
  })
  assert.equal(cached.filter(u=>u.endsWith('.wav')).length,58)
  assert.equal(cached.filter(u=>u.endsWith('.mp3')).length,cues.filter(t=>t.kind==='music').length+Object.keys(lines).length)
  assert.equal(cached.filter(u=>u.endsWith('.glb')).length,7)
  assert.equal(cached.some(u=>u.endsWith('Veer.html')),false)
  await page.waitForSelector('#start')
  await page.context().setOffline(true)
  const response=await page.reload()
  assert.ok(response.fromServiceWorker())
  const opening=page.waitForResponse(res=>res.url().includes('/assets/theft-')&&res.url().endsWith('.mp3'),{timeout:8000})
  await page.locator('#start').tap()
  await page.locator('#play').tap()
  assert.ok((await opening).fromServiceWorker())
  assert.equal(await page.locator('#caption span').textContent(),lines.theft.line)
  await page.locator('#skip').tap()
  await page.locator('#pause').tap()
  await page.locator('#home').tap()
  const save=await page.evaluate(()=>localStorage.getItem('veer-progress'))
  assert.ok(save)
  await page.locator('#chapters').tap()
  await page.locator('[data-stage="2"]').tap()
  await page.locator('#travel').tap()
  await page.waitForSelector('#hud:not([hidden])')
  assert.equal(await page.locator('.power:not(.locked)').count(),2)
  await page.locator('#pause').tap()
  await page.locator('#tune').tap()
  await page.locator('[data-quality="low"]').tap()
  assert.equal(await page.locator('[data-quality="low"]').getAttribute('aria-pressed'),'true')
  await page.setViewportSize({width:375,height:812})
  await page.locator('.primary').tap()
  await page.locator('#home').tap()
  assert.equal(await page.evaluate(()=>localStorage.getItem('veer-progress')),save)
  // Import a checkpoint from before the journal, then start over while offline.
  await page.evaluate(()=>{
    const checkpoint=JSON.parse(localStorage.getItem('veer-progress'))
    Object.assign(checkpoint,{completed:2,mastery:[2,1,0],left:14})
    localStorage.setItem('veer-progress',JSON.stringify(checkpoint))
    localStorage.removeItem('veer-lessons')
  })
  await page.reload()
  await page.locator('#start').tap()
  await page.locator('#chapters').tap()
  await page.locator('#return-map').tap()
  assert.deepEqual(await page.locator('.memory small').allTextContents(),['Healing Leaf II','Stone Shield'])
  await page.locator('.primary').tap()
  await page.locator('.exit').tap()
  await page.locator('#new-game').tap()
  await page.locator('#reset').tap()
  await page.locator('#skip').tap()
  assert.equal(await page.locator('.power:not(.locked)').count(),0)
  await page.locator('#pause').tap()
  await page.locator('#home').tap()
  await page.reload()
  await page.locator('#start').tap()
  await page.locator('#chapters').tap()
  await page.locator('#return-map').tap()
  assert.deepEqual(await page.locator('.memory small').allTextContents(),['Healing Leaf II','Stone Shield'])
  console.log('Offline checkpoint migration and journal retention passed.')
  assert.deepEqual(errors,[])
  console.log('Offline PWA passed under /veer/ · '+cached.length+' cached assets · touch, rotation and options')
  if(process.argv.includes('--mobile')){
    for(const root of ['android/app/src/main/assets/public','ios/App/App/public']){
      for(const url of cached){
        const path=new URL(url).pathname.slice('/veer/'.length)
        assert.ok(readFileSync(root+'/'+path).equals(readFileSync('dist/'+path)),root+'/'+path)
      }
      for(const file of ['sw.js','Veer.html','.env.local'])assert.equal(existsSync(root+'/'+file),false)
    }
    console.log('Both native web bundles match the tested site.')
    await page.close()
    // Inject only the event bridge. This checks Veer's listeners independently
    // of the device, without treating a browser run as an OS gesture test.
    const view=await browser.newPage({viewport:{width:412,height:915},hasTouch:true,isMobile:true})
    view.on('pageerror',e=>errors.push(e.message))
    await view.addInitScript(()=>{
      window.androidBridge={}
      window.events={}
      window.Capacitor={
        PluginHeaders:[{name:'App',methods:[{name:'addListener',rtype:'callback'}]}],
        nativeCallback(plugin,method,{eventName},fn){window.events[eventName]=fn;return eventName}
      }
    })
    await view.goto('http://127.0.0.1:'+address.port+'/veer/')
    await view.locator('#start').tap()
    await view.locator('#chapters').tap()
    await view.locator('[data-stage="1"]').tap()
    await view.locator('#travel').tap()
    await view.evaluate(()=>window.events.backButton({canGoBack:false}))
    await view.waitForSelector('#panel.paused')
    await view.evaluate(()=>window.events.backButton({canGoBack:false}))
    assert.equal(await view.locator('#panel').isVisible(),false)
    await view.evaluate(()=>window.events.appStateChange({isActive:false}))
    await view.waitForSelector('#panel.paused')
    assert.deepEqual(errors,[])
    console.log('Simulated Capacitor events passed · Android Back and app backgrounding')
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
