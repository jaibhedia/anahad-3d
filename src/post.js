import * as T from 'three'

// Film finish: multisampled edges, bloom, a gentle grade and a pull towards the centre on
// heavy blows. Colours stay in display space so that every existing material looks as designed.
const VERT='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:VERT,fragmentShader,uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}])),depthTest:false,depthWrite:false})
export function createFinish(renderer) {
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad)
  const target=(samples=0,depth=false)=>{
    const t=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples,depthBuffer:depth,colorSpace:T.SRGBColorSpace})
    // Three writes linear colour to ordinary targets. This flag keeps the sRGB output transform.
    t.isXRRenderTarget=true
    return t
  }
  const main=target(4,true),levels=Array.from({length:5},()=>[target(),target()])
  const bright=pass(`uniform sampler2D map;uniform vec2 texel;uniform float cut;varying vec2 vUv;
    vec3 tap(vec2 o){vec3 c=texture2D(map,vUv+o*texel).rgb;if(any(isnan(c)))return vec3(0.);c=clamp(texture2D(map,vUv+o*texel).rgb,vec3(0.),vec3(3.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(cut,cut+.45,l)/(1.+l*.25);}
    void main(){gl_FragColor=vec4((tap(vec2(-1,-1))+tap(vec2(1,-1))+tap(vec2(-1,1))+tap(vec2(1,1)))*.25,1.);}`,{map:null,texel:new T.Vector2(),cut:.95})
  const blur=pass(`uniform sampler2D map;uniform vec2 dir;varying vec2 vUv;
    void main(){vec3 c=texture2D(map,vUv).rgb*.227;c+=(texture2D(map,vUv+dir*1.385).rgb+texture2D(map,vUv-dir*1.385).rgb)*.316;c+=(texture2D(map,vUv+dir*3.231).rgb+texture2D(map,vUv-dir*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`,{map:null,dir:new T.Vector2()})
  const join=pass(`uniform sampler2D map,b0,b1,b2,b3,b4;uniform float glow,rush,shade,warm,fade,time,aspect,sat;uniform vec3 veil;uniform vec4 shock[3];varying vec2 vUv;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      // Heavy blows push a ring of bent light across the frame.
      vec2 at=vUv;float bend=0.;
      for(int i=0;i<3;i++){if(shock[i].w<=0.)continue;vec2 d=(vUv-shock[i].xy)*vec2(aspect,1.);float l=length(d),off=(l-shock[i].z)/(.018+shock[i].z*.16),band=exp(-off*off)*shock[i].w;at-=d/max(l,.001)/vec2(aspect,1.)*band*.019;bend+=band;}
      vec2 p=vUv-.5;float r=length(p*vec2(aspect,1.)/max(1.,aspect*.8));vec3 c;
      if(rush>.002){ // radial smear with a trace of colour fringing
        c=vec3(0.);float w=0.;for(int i=0;i<7;i++){float k=float(i)/6.*rush*.11*smoothstep(.05,.7,r);vec2 q=at-p*k;c+=vec3(texture2D(map,q+p*rush*.012).r,texture2D(map,q).g,texture2D(map,q-p*rush*.012).b);w+=1.;}c/=w;
      }else if(bend>.01){vec2 f=(at-vUv)*.12;c=vec3(texture2D(map,at+f).r,texture2D(map,at).g,texture2D(map,at-f).b);}
      else c=texture2D(map,vUv).rgb;
      vec3 b=texture2D(b0,vUv).rgb*.32+texture2D(b1,vUv).rgb*.27+texture2D(b2,vUv).rgb*.22+texture2D(b3,vUv).rgb*.18+texture2D(b4,vUv).rgb*.16;
      c+=b*glow*(1.-.45*clamp(c,0.,1.));
      float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);
      if(any(isnan(c)))c=texture2D(map,vUv+vec2(.0017,.0023)).rgb;
      // Roll bright colour off gently so that fire stays orange instead of clipping to white.
      vec3 over=max(c-.78,0.);c=min(c,.78)+.22*(1.-exp(-over/.30));
      c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.14); // a touch of contrast
      c*=mix(vec3(.97,.99,1.04),vec3(1.04,1.,.95),warm);
      c*=1.-shade*smoothstep(.32,1.02,r);
      c+=(hash(vUv*917.+fract(time))-.5)*.013;
      c=mix(c,veil,fade);
      gl_FragColor=vec4(c,1.);
    }`,{map:null,b0:null,b1:null,b2:null,b3:null,b4:null,glow:.9,rush:0,shade:.32,warm:.6,fade:0,time:0,aspect:1,sat:1.06,veil:new T.Color(0,0,0),shock:[0,1,2].map(()=>new T.Vector4())})
  function draw(material,to) {quad.material=material;renderer.setRenderTarget(to);renderer.render(scene,camera)}
  return {
    look:join.uniforms,cut:bright.uniforms.cut,
    size(w,h) {main.setSize(w,h);let x=w,y=h;for(const pair of levels) {x=Math.max(2,x>>1);y=Math.max(2,y>>1);for(const t of pair) t.setSize(x,y)} join.uniforms.aspect.value=w/h},
    render(world,view) {
      renderer.setRenderTarget(main);renderer.render(world,view)
      const auto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false
      let source=main
      levels.forEach(([a,b],i)=>{
        if(!i) {bright.uniforms.map.value=main.texture;bright.uniforms.texel.value.set(1/main.width,1/main.height);draw(bright,a)}
        else {blur.uniforms.map.value=source.texture;blur.uniforms.dir.value.set(1/source.width,0);draw(blur,a)}
        blur.uniforms.map.value=a.texture;blur.uniforms.dir.value.set(1/a.width,0);draw(blur,b)
        blur.uniforms.map.value=b.texture;blur.uniforms.dir.value.set(0,1/a.height);draw(blur,a)
        source=a;join.uniforms['b'+i].value=a.texture
      })
      join.uniforms.map.value=main.texture
      draw(join,null)
      renderer.shadowMap.autoUpdate=auto
    },
  }
}
