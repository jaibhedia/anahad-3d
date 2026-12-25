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

try {
  await page.addInitScript(()=>{
    window.framesMs=[]
    let last=0
    function sample(now) {
      if(last&&document.querySelector('#points')) window.framesMs.push(Math.round(now-last))
      last=now
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  page.on('pageerror',e=>console.log(e.stack))
  await page.goto('http://127.0.0.1:5173')
  await page.locator('#play').click()
  await page.locator('#skip').click()
  await page.waitForSelector('#points')
  const sample=async()=>page.evaluate(()=>({frames:window.framesMs.splice(0),size:[document.querySelector('canvas').width,document.querySelector('canvas').height],score:document.querySelector('#points').textContent,distance:document.querySelector('#pointer b').textContent,dialog:document.querySelector('dialog').open}))
  await page.waitForTimeout(3000)
  console.log('Start', await sample())
  await page.keyboard.down('w')
  await page.keyboard.down('Space')
  await page.waitForTimeout(4000)
  await page.keyboard.up('w')
  await page.keyboard.up('Space')
  console.log('Moving and fighting',await sample(),errors)
  await page.screenshot({path:join(out,'live.jpg')})
} finally {await browser.close()}
