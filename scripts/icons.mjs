// Draw every app icon and launch image from the emblem in src/menuArt.js.
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {emblem} from '../src/menuArt.js'

const res='android/app/src/main/res/mipmap-',ios='ios/App/App/Assets.xcassets/'
// How much of each square the emblem fills. Launchers crop the Android foreground to a circle.
const jobs=[['public/veer-180.png',180,.66],['public/veer-192.png',192,.66],['public/veer-512.png',512,.66],[ios+'AppIcon.appiconset/AppIcon-512@2x.png',1024,.66]]
for(const [name,k] of [['mdpi',1],['hdpi',1.5],['xhdpi',2],['xxhdpi',3],['xxxhdpi',4]]) {
  jobs.push([res+name+'/ic_launcher.png',48*k,.62],[res+name+'/ic_launcher_round.png',48*k,.54],[res+name+'/ic_launcher_foreground.png',108*k,.38])
}
for(const k of [1,2,3]) jobs.push([ios+`Splash.imageset/Veer-${k}.png`,144*k,.8,true])

const browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'chrome'})
const page=await browser.newPage()
for(const [path,size,fill,plain] of jobs) {
  await page.setViewportSize({width:size,height:size})
  await page.setContent(`<style>
    body{margin:0;height:100vh;display:grid;place-items:center;background:${plain?'#0e0818':'radial-gradient(circle at 50% 42%,#4a2468,#1a1030 52%,#0e0818 88%)'}}
    svg{width:${fill*100}vw;color:#f4ecdd;overflow:visible}.disc{fill:#ffb02e;filter:drop-shadow(0 0 2.5px #ff8a1e)}
  </style>${emblem}`)
  await page.screenshot({path})
}
await browser.close()
console.log('Drew',jobs.length,'icons')
