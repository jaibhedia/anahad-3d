// Shrink the Blender exports: weld, drop redundant keys and quantize. Everything stays
// readable by three's plain GLTFLoader, so the offline build needs no decoder.
import {NodeIO} from '@gltf-transform/core'
import {KHRMeshQuantization} from '@gltf-transform/extensions'
import {dedup,prune,quantize,resample,sparse,weld} from '@gltf-transform/functions'
import {readdirSync,statSync,writeFileSync} from 'node:fs'
// The writer truncates normalized sparse values to zero. Put the real expression offsets back.
function restoreTargets(glb,doc) {
  const file=Buffer.from(glb),json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12))),start=28+file.readUInt32LE(12)
  doc.getRoot().listMeshes().forEach((mesh,i)=>mesh.listPrimitives().forEach((p,j)=>p.listTargets().forEach((target,k)=>{
    const from=target.getAttribute('POSITION').getArray(),{sparse}=json.accessors[json.meshes[i].primitives[j].targets[k].POSITION]
    if(!sparse) return
    const at=view=>start+(json.bufferViews[view.bufferView].byteOffset||0)+(view.byteOffset||0)
    const wide=sparse.indices.componentType===5125
    for(let n=0;n<sparse.count;n++) {
      const vertex=wide?file.readUInt32LE(at(sparse.indices)+n*4):file.readUInt16LE(at(sparse.indices)+n*2)
      for(let axis=0;axis<3;axis++) file.writeInt16LE(from[vertex*3+axis],at(sparse.values)+n*6+axis*2)
    }
  })))
  return file
}
const io=new NodeIO().registerExtensions([KHRMeshQuantization])
for(const file of readdirSync('src/cast').filter(f=>f.endsWith('.glb'))) {
  const path='src/cast/'+file,before=statSync(path).size,doc=await io.read(path)
  if(doc.getRoot().listExtensionsUsed().length) {console.log(file,'already packed');continue}
  // Marker, scarf and cape bones move at run time, so their constant tracks are dead weight.
  for(const clip of doc.getRoot().listAnimations()) for(const channel of clip.listChannels()) {
    const bone=channel.getTargetNode().getName(),kind=channel.getTargetPath()
    if(kind==='scale'||kind==='translation'&&bone!=='hips'||/^(scarf|pony|cape|tail|blade|palm|tip)/.test(bone)) channel.dispose()
  }
  // The materials look unused to the packer, yet their UVs tell the game's shader what is metal, skin or hair.
  await doc.transform(prune({keepLeaves:true,keepAttributes:true}),resample({tolerance:4e-4}),weld(),dedup(),
    quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:10,quantizeColor:8,quantizeWeight:8}),sparse({ratio:.5}))
  // Normalized 16 bit keys are plenty for rotations.
  for(const clip of doc.getRoot().listAnimations()) for(const s of clip.listSamplers()) {
    const out=s.getOutput()
    if(out.getType()!=='VEC4'||out.getNormalized()) continue
    out.setArray(Int16Array.from(out.getArray(),v=>Math.round(Math.max(-1,Math.min(1,v))*32767))).setNormalized(true)
  }
  writeFileSync(path,restoreTargets(await io.writeBinary(doc),doc))
  console.log(file,before,'->',statSync(path).size)
}
