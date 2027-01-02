// Build a compact, cacheable site and a second fully inlined file for offline play.
import {build} from 'vite'
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const config={base:'./',logLevel:'warn'}
await build({...config,build:{assetsInlineLimit:0,copyPublicDir:false}})
for(const file of ['manifest.webmanifest','veer-180.png','veer-192.png','veer-512.png']){
  copyFileSync('public/'+file,'dist/'+file)
}
// The WebView has local assets. Leave the service worker and standalone copy out of its bundle.
if(process.argv.includes('--mobile'))execFileSync('cap',['sync'],{stdio:'inherit'})
await import('./pwa.mjs')
const {output}=await build({...config,logLevel:'error',build:{
  write:false,assetsInlineLimit:Infinity,rollupOptions:{output:{inlineDynamicImports:true}}
}})
const read=name=>{
  const file=output.find(f=>f.fileName===name.replace(/^\.\//,''))
  if(!file)throw Error('Missing bundled file '+name)
  return file.code??file.source
}
const favicon='data:image/png;base64,'+readFileSync('dist/veer-192.png').toString('base64')
const licenses=['three','@fontsource/cinzel','@fontsource/khand','@fontsource/hind'].map(name=>readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n')
const html=read('index.html').replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>/g,'')
  .replace(/<link rel="icon" href="[^"]+">/,()=>'<link rel="icon" href="'+favicon+'">')
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/,(_,css)=>'<style>'+read(css)+'</style>')
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,js)=>
    '<script type="module">'+read(js).replaceAll('</script','<\\/script')+'</script>')
if(html.includes('crossorigin src=')||html.includes('crossorigin href='))throw Error('Unexpected bundle structure')
writeFileSync('dist/Veer.html',html+'\n<!--\n'+licenses.replaceAll('--','- -')+'\n-->\n')
console.log('Built site and standalone game in dist/')
