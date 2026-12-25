// Produce a copy that opens via file://, including all fonts and art.
import { readFileSync, writeFileSync } from 'node:fs'
const read=path=>readFileSync(path,'utf8')
const data=(path,type)=>'data:'+type+';base64,'+readFileSync(path).toString('base64')
const portrait=data('dist/veer.png','image/png')
const licenses=['three','@fontsource/cinzel','@fontsource/nunito'].map(name=>read('node_modules/'+name+'/LICENSE')).join('\n')
const source=read('dist/index.html')
const html=source.replace(/<link rel="icon" href="[^"]+">/,()=>'<link rel="icon" href="'+portrait+'">')
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/,(_,css)=>{
    const styles=read('dist'+css).replace(/url\(([^)]+)\.(woff2?)\)/g,(_,url,ext)=>
      'url('+data('dist'+url+'.'+ext,'font/'+ext)+')')
    return '<style>'+styles+'</style>'
  })
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,js)=>{
    const code=read('dist'+js).replaceAll('</script','<\\/script')
    return '<script type="module">'+code+'</script>'
  })
if(html.includes('crossorigin src=')||html.includes('crossorigin href=')) throw new Error('Unexpected bundle structure')
writeFileSync('dist/Veer.html',html+'\n<!--\n'+licenses.replaceAll('--','- -')+'\n-->\n')
