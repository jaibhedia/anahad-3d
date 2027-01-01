import * as T from 'three'
import {ground,pathX,sites} from './journey.js'
import {batch,group,rand,tube} from './art.js'

// Shafts are anchored in gaps along the trail. Depth testing lets tree trunks,
// the hero and the temple interrupt the light as the camera turns.
function sunbeams(scene,uniforms) {
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      varying vec2 vUv;
      varying float depth;
      void main(){
        vUv=uv;
        vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=-view.z;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float time,day;
      varying vec2 vUv;
      varying float depth;
      void main(){
        float x=vUv.x+.009*sin(time*.42+vUv.y*1.7);
        float body=1.-smoothstep(.04,.49,abs(x-.5));
        float streaks=.35+.36*smoothstep(.05,.95,sin(x*27.+.26*sin(time*.6)))
                        +.29*smoothstep(.5,1.,sin(x*78.));
        float light=body*streaks*smoothstep(0.,.34,vUv.y)*(1.-smoothstep(.63,1.,vUv.y));
        light*=smoothstep(2.,9.,depth)*(1.-smoothstep(23.,43.,depth));
        gl_FragColor=vec4(1.,.76,.42,light*day*.235);
      }`,
  })
  const breaks=[[-3,-4,5],[4,-11,8],[-3,-15,3],[1,-26,6],[3,-34,5],[-2,-41,9],
    [5,-50,7],[-3,-54,4],[0,-65,6],[-3,-74,8],[4,-83,6],[0,-93,9],
    [-4,-101,4],[3,-108,8],[-5,-116,6],[7,-124,11],[-3,-132,7]]
  const beams=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,breaks.length)
  breaks.forEach(([offset,z,width],i)=>{
    const x=pathX(z)+offset
    // Shear each plane up towards the same patch of sky.
    beams.setMatrixAt(i,new T.Matrix4().set(
      width,-9,0,x-4.5,
      0,12,0,ground(x,z)+5.8,
      0,-4,1,z-2,
      0,0,0,1))
  })
  scene.add(beams)
}

// One brush of overlapping leaves, scattered around the outer crowns and shrubs.
function leaves(scene,canopies,uniforms) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  for(let i=0;i<36;i++) {
    const shade=Math.floor(rand(130,255))
    ctx.fillStyle=`rgb(${shade},${shade},${shade})`
    const a=i*2.4,r=rand(0,41)
    ctx.save()
    ctx.translate(64+r*Math.cos(a),64+r*Math.sin(a))
    ctx.rotate(a+rand(-.8,.8))
    ctx.scale(rand(.55,1.2),rand(.55,1.2))
    ctx.beginPath()
    ctx.moveTo(-14,0)
    ctx.quadraticCurveTo(-6,-14,18,0)
    ctx.quadraticCurveTo(1,10,-14,0)
    ctx.fill()
    ctx.restore()
  }
  const material=new T.ShaderMaterial({
    fog:true,uniforms:{...uniforms,...T.UniformsUtils.clone(T.UniformsLib.fog),brush:{value:new T.CanvasTexture(canvas)}},
    vertexShader:`
      #include <fog_pars_vertex>
      uniform float time,day,focusDepth;
      varying vec2 vUv;
      varying vec3 tint;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        vec4 mvPosition=modelViewMatrix*vec4(center,1.);
        float depth=-mvPosition.z;
        float size=instanceMatrix[0][0]*smoothstep(3.,6.,depth)*(1.-smoothstep(24.,39.,depth));
        // Cut back the leaves together with foreground scenery around Veer.
        if(depth<focusDepth-.6 && length(mvPosition.xy+vec2(0.,.092)*depth)<2.45+depth*.09)size=0.;
        mvPosition.xy+=position.xy*size;
        mvPosition.x+=.056*sin(center.x+center.y+time*1.12)*size;
        gl_Position=projectionMatrix*mvPosition;
        vUv=uv;
        tint=instanceColor*mix(vec3(.38,.34,.54),vec3(1.,.92,.94),day);
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      uniform sampler2D brush;
      varying vec2 vUv;
      varying vec3 tint;
      void main(){
        vec4 texel=texture2D(brush,vUv);
        if(texel.a<.46)discard;
        gl_FragColor=vec4(tint*texel.r,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const count=16
  const sprays=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,canopies.length*count)
  const m=new T.Matrix4(),p=new T.Vector3(),up=new T.Vector3(0,1,0),tint=new T.Color()
  let n=0
  for(const {center,radius,col,rotation=0} of canopies) {
    for(let i=0;i<count;i++) {
      const a=i*2.4,h=rand(center.y<3?0:-.95,.96),r=Math.sqrt(1-h*h)
      p.set(r*Math.cos(a),h,r*Math.sin(a)).multiply(radius).applyAxisAngle(up,rotation).add(center)
      const width=Math.min(1.45,radius.x*.93)*rand(.7,1.4)
      sprays.setMatrixAt(n,m.makeScale(width,width,width).setPosition(p))
      sprays.setColorAt(n++,tint.setHex(col).multiplyScalar((1.09+h*.61)*rand(.8,1.45)))
    }
  }
  scene.add(sprays)
}

// Group the brass bowls and draw all the flames and halos together.
function lamps(scene,uniforms) {
  const bowls=group(scene),points=[]
  for(const side of [-1,1]) {
    function row(x,z) {
      for(const [offset,forward,scale] of [[0,0,1],[.52,.15,.78],[-.46,.38,.57]]) {
        const u=x+offset*side,v=z+forward,y=ground(u,v)
        const bowl=group(bowls,u,y,v)
        bowl.scale.setScalar(scale)
        tube(bowl,0xb15e26,0,.1,0,.25,.11,.2,10)
        tube(bowl,0xffbc52,0,.205,0,.26,.26,.045,10)
        points.push(u,y+.34*scale,v,scale)
      }
    }
    row(side*3.52,-4)
    for(const {x,z} of sites) row(x+side*2.97,z+1.3)
    for(const z of [-120,-134,-141]) row(side*10,z)
  }
  batch(bowls,false)
  const geo=new T.BufferGeometry()
  const buffer=new T.InterleavedBuffer(new Float32Array(points),4)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0))
  geo.setAttribute('size',new T.InterleavedBufferAttribute(buffer,1,3))
  const flames=new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float time,height;
      attribute float size;
      varying float flicker;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        flicker=.9+.1*sin(time*8.+position.x*13.)*sin(time*3.+position.z);
        gl_PointSize=clamp(size*height*projectionMatrix[1][1]*flicker/max(1.,-p.z),1.,200.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float flicker;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float d=length(uv);
        uv.x+=sin(uv.y*15.)*(1.-flicker)*.08;
        float core=1.-smoothstep(.06,.112,length(uv*vec2(2.5-uv.y*9.,.88)));
        vec3 halo=vec3(1.,.41,.045)*pow(max(0.,1.-d*2.),3.);
        gl_FragColor=vec4(halo+vec3(1.,.9,.56)*core,flicker);
      }`,
  })
  scene.add(new T.Points(geo,flames))
}

export function valleyAir(scene,reduced,canopies,focusDepth) {
  const uniforms={time:{value:0},day:{value:1},height:{value:720},focusDepth}
  sunbeams(scene,uniforms)
  // Use a single depth-tested point cloud. Each seed controls the drift,
  // the tumble of a petal or the slow flicker of a firefly.
  const points=[],seeds=[]
  for(let i=0;i<1800;i++) {
    const z=rand(-143,6),x=pathX(z)+rand(-13,13)
    points.push(x,ground(x,z),z)
    seeds.push(rand(),rand(),rand())
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('seed',new T.Float32BufferAttribute(seeds,3))
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 seed;
      uniform float time,height;
      varying float opacity,angle,petal;
      void main(){
        petal=step(.82,seed.z);
        float phase=seed.x*6.283;
        float t=time*(.5+.5*seed.y)+phase;
        vec3 pos=position;
        float life=fract(seed.x-time*(.045+.05*seed.y));
        pos.x+=sin(t)*.7+petal*(.5-life)*4.;
        pos.y+=mix(.55+seed.x*5.+.35*sin(t*1.4),life*7.,petal);
        pos.z+=cos(t*.72)*.85;
        vec4 view=modelViewMatrix*vec4(pos,1.);
        float d=-view.z;
        angle=t*1.4;
        opacity=smoothstep(1.8,6.,d)*(1.-smoothstep(16.,33.,d));
        float flicker=.46+.4*sin(t*1.73);
        opacity*=mix(flicker,smoothstep(0.,.1,life)*(1.-smoothstep(.87,1.,life)),petal);
        float size=mix(.21,.13,petal)*(.68+seed.y*.84);
        gl_PointSize=clamp(height*projectionMatrix[1][1]*.5*size/max(d,1.),2.,44.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying float opacity,angle,petal;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        if(petal>.5){
          float c=cos(angle),s=sin(angle);
          uv=mat2(c,s,-s,c)*uv;
          uv.y=(uv.y+.26*uv.x*uv.x)/(.19+.37*abs(cos(angle*1.7)));
          vec3 color=mix(vec3(.98,.22,.30),vec3(1.,.77,.52),smoothstep(-.7,.85,uv.y));
          gl_FragColor=vec4(color,opacity*(1.-smoothstep(.72,1.,length(uv))));
        }else{
          float r=length(uv);
          float core=1.-smoothstep(.04,.28,r);
          gl_FragColor=vec4(1.+core,.65+.45*core,.15+.54*core,opacity*(core+.48*pow(max(0.,1.-r),2.)));
        }
      }`,
  })
  const drift=new T.Points(geometry,material)
  drift.onBeforeRender=renderer=>{uniforms.height.value=renderer.domElement.height}
  scene.add(drift)
  leaves(scene,canopies,uniforms)
  lamps(scene,uniforms)
  return (time,dusk)=>{
    uniforms.time.value=reduced?0:time
    uniforms.day.value=1-dusk*.86
  }
}
