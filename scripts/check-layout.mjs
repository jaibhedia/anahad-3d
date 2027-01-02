import {chromium} from 'playwright'
import {existsSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {fields} from '../src/journey.js'

const sizes=[[320,568],[568,320],[375,812],[844,390],[768,1024],[1024,768],[1280,720],[1920,1080],[2560,1440],[3440,1440]]
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'chrome',args:['--enable-unsafe-swiftshader']})
mkdirSync('playwright-report',{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:1060,height:640}})
  const errors=[]
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  await page.route('**/src/main.js*',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replaceAll('requestAnimationFrame(tick)','void 0')+
      '\nwindow.preview={get cinema(){return cinema},get game(){return game}}'
    await route.fulfill({response,body})
  })
  const snap=async name=>page.screenshot({path:'playwright-report/'+name+'.jpg',quality:90,animations:'disabled'})
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
  await page.waitForSelector('#loading')
  await snap('loading')
  await page.locator('#start').click()
  async function check(name,selector) {
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForTimeout(700)
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const [x,y]=await page.locator(selector).evaluate(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])
      if(x>1||y>1){
        console.log(name,width,height,'overflow',x,y)
        errors.push([name,width,height,x,y])
      }
      if([320,568,375,844,768,1280,2560].includes(width))await snap(name+'-'+width)
    }
  }
  await check('menu','#screen')
  await page.locator('#chapters').click()
  assert.ok(await page.locator('.valley .line').count()>6,'the map should draw its contours')
  await check('atlas','#panel')
  for(const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    for(const i of [1,2,3,0]){
      await page.locator('[data-stage="'+i+'"]').click()
      const overflow=await page.locator('#panel').evaluate(e=>e.scrollHeight-e.clientHeight)
      if(overflow>1)errors.push(['level '+i,width,height,overflow])
      assert.equal(await page.locator('#panel-title').textContent(),fields[i].name)
    }
  }
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:1060,height:640})
  await page.locator('#play').click()
  const draw=async (time,shot)=>{
    await page.evaluate(dt=>preview.cinema.draw(dt),time)
    await page.waitForTimeout(380)
    await snap(shot)
  }
  await draw(1.7,'village')
  await draw(5.2,'invasion')
  await draw(9.5,'order')
  await page.evaluate(()=>preview.cinema.playFilm('finale'))
  await draw(16.1,'home')
  await page.locator('#skip').click()
  await check('win','#screen')
  assert.deepEqual(errors,[])
  console.log('Menus, map selection, and victory tested at',sizes.length,'sizes.')
} finally {
  await browser.close()
  await server.close()
}
