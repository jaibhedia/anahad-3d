// Shrink the Blender exports: weld, drop redundant keys and quantize. Everything stays
// readable by three's plain GLTFLoader, so the offline build needs no decoder.
import {NodeIO} from '@gltf-transform/core'
import {KHRMeshQuantization} from '@gltf-transform/extensions'
import {dedup,prune,quantize,resample,weld} from '@gltf-transform/functions'
import {readdirSync,statSync} from 'node:fs'
const io=new NodeIO().registerExtensions([KHRMeshQuantization])
for(const file of readdirSync('src/cast').filter(f=>f.endsWith('.glb'))) {
  const path='src/cast/'+file,before=statSync(path).size,doc=await io.read(path)
  if(doc.getRoot().listExtensionsUsed().length) {console.log(file,'already packed');continue}
  // Marker, scarf and cape bones move at run time, so their constant tracks are dead weight.
  for(const clip of doc.getRoot().listAnimations()) for(const channel of clip.listChannels()) {
    const bone=channel.getTargetNode().getName(),kind=channel.getTargetPath()
    if(kind==='scale'||kind==='translation'&&bone!=='hips'||/^(scarf|pony|cape|tail|blade|palm|tip)/.test(bone)) channel.dispose()
  }
  await doc.transform(prune({keepLeaves:true}),resample({tolerance:4e-4}),weld(),dedup(),
    quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:8,quantizeColor:8,quantizeWeight:8}))
  // Normalized 16 bit keys are plenty for rotations.
  for(const clip of doc.getRoot().listAnimations()) for(const s of clip.listSamplers()) {
    const out=s.getOutput()
    if(out.getType()!=='VEC4'||out.getNormalized()) continue
    out.setArray(Int16Array.from(out.getArray(),v=>Math.round(Math.max(-1,Math.min(1,v))*32767))).setNormalized(true)
  }
  await io.write(path,doc)
  console.log(file,before,'->',statSync(path).size)
}
