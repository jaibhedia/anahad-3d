import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {ground} from '../src/journey.js'
import {createStance} from '../src/stance.js'

test('Veer keeps both boots planted through a full breath on the trail and in the arena',async()=>{
  const file=readFileSync(new URL('../src/cast/veer.glb',import.meta.url))
  const {scene:root,animations}=await new GLTFLoader().parseAsync(file.buffer,'')
  const clips=Object.fromEntries(animations.map(clip=>[clip.name,clip]))
  const bones={}
  root.traverse(b=>{if(b.isBone) bones[b.name]=b})
  const names=clips.idle.tracks.filter(t=>t.name.endsWith('.quaternion')).map(t=>t.name.split('.')[0])
  const index=Object.fromEntries(names.map((n,i)=>[n,i]))
  const pose=new Float32Array(names.length*4+3)
  const adjust=createStance({root,bones,index,clips})
  const pos=name=>bones[name].getWorldPosition(new Vector3())
  for(const name of ['idle','guard','slash1']) {
    const {tracks,duration}=clips[name]
    const curves=tracks.map(track=>{
      const [bone,kind]=track.name.split('.')
      return [kind==='position'?pose.length-3:index[bone]*4,track.createInterpolant()]
    })
    for(const [x,z,yaw] of [[0,-132,Math.PI],[2,-12,0],[12,-39,1.3]]) {
      root.rotation.y=yaw
      root.position.set(x,ground(x,z),z)
      let left,right
      for(let i=0;i<=24;i++) {
        const t=i*duration/24
        for(const [offset,curve] of curves) pose.set(curve.evaluate(t),offset)
        const original=pose.slice()
        adjust(pose,name,t)
        if(name==='slash1') {
          assert.deepEqual(pose,original)
          continue
        }
        for(const n of names) bones[n].quaternion.fromArray(pose,index[n]*4)
        bones.hips.position.fromArray(pose,pose.length-3)
        const tip=pos('bladeB')
        assert.ok(tip.y>ground(tip.x,tip.z),'blade clipped the ground in '+name)
        if(name==='guard') {
          assert.ok(tip.y>pos('head').y)
          assert.ok(root.worldToLocal(pos('palm')).x<-.1,'free hand crossed the centre line')
        }
        left??=pos('footL')
        right??=pos('footR')
        assert.ok(left.distanceTo(right)>(name==='guard'?.8:.55))
        for(const [boot,anchor] of [['footL',left],['footR',right]]) {
          const point=pos(boot)
          assert.ok(point.distanceTo(anchor)<.001,'boot slipped in '+name)
          assert.ok(Math.abs(point.y-ground(point.x,point.z)-.12)<.001,'boot left ground in '+name)
        }
      }
    }
  }
})

test('cinematic performances move the face and keep the blade below the hand and above ground',async()=>{
  const file=readFileSync(new URL('../src/cast/veer.glb',import.meta.url))
  const {scene,animations}=await new GLTFLoader().parseAsync(file.buffer,'')
  const {AnimationMixer}=await import('three')
  const mixer=new AnimationMixer(scene)
  const model=scene.getObjectByProperty('isSkinnedMesh',true)
  assert.deepEqual(model.morphTargetDictionary,{Blink:0,Resolve:1,Speak:2})
  assert.deepEqual(model.morphTargetInfluences,[0,0,0])
  for(const p of model.geometry.morphAttributes.position) assert.ok(p.array.some(n=>n!==0))
  const tip=new Vector3(),hand=new Vector3()
  for(const name of ['resolve','relief']) {
    const clip=animations.find(c=>c.name===name),action=mixer.clipAction(clip)
    action.play()
    for(let i=0;i<100;i++){
      mixer.setTime(clip.duration*i/100)
      scene.getObjectByName('bladeB').getWorldPosition(tip)
      scene.getObjectByName('handR').getWorldPosition(hand)
      assert.ok(tip.y>.05&&tip.y<hand.y,name+' at '+i+'% had blade at '+tip.y)
    }
    action.stop()
  }
})

test('every figure ships the surface data that tells metal, cloth, skin and hair apart',()=>{
  // The packer once dropped these channels as unused, and all the armour turned to matte plastic.
  for(const name of ['veer','imp','brute','caster','king','grahan','props']) {
    const file=readFileSync(new URL('../src/cast/'+name+'.glb',import.meta.url)),length=file.readUInt32LE(12)
    const gltf=JSON.parse(file.subarray(20,20+length))
    for(const {primitives} of gltf.meshes) for(const {attributes} of primitives) {
      assert.ok('TEXCOORD_0' in attributes&&'TEXCOORD_1' in attributes,name+' lost its materials')
    }
    if(name==='veer') for(const pose of ['vigil','kneel','triumph']) assert.ok(gltf.animations.some(a=>a.name===pose),pose)
  }
})
