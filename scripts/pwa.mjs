import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&!['Veer.html','sw.js'].includes(entry.name))
  .map(entry=>[entry.parentPath,entry.name].join('/').replaceAll('\\','/').slice(5)).sort()
const hash=createHash('sha256')
const worker=readFileSync('scripts/offline-worker.js','utf8')
hash.update(worker)
for(const file of files)hash.update(file).update(readFileSync('dist/'+file))
const version=hash.digest('hex').slice(0,16)
writeFileSync('dist/sw.js',`const CACHE='${version}',FILES=${JSON.stringify(files)}\n${worker}`)
