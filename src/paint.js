import * as T from 'three'

// One material paints every figure. Vertex colours carry the pigment and occlusion. The first uv
// says how metallic (u) or self lit (v) a piece is. The second names what it is made of (x) and
// how far along a strand it lies (y). Everything else is computed, so there are no textures to load.
const HEAD=`
  varying vec2 vFinish,vDetail;varying vec3 vRest,vStrand;
  uniform float flash,fade,heat,rimPower,lift;uniform vec3 flashColor,ember,rimColor;
  float cell(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}
  float grain(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);
    vec2 e=vec2(0,1);
    return mix(mix(mix(cell(p),cell(p+e.yxx),f.x),mix(cell(p+e.xyx),cell(p+e.yyx),f.x),f.y),
      mix(mix(cell(p+e.xxy),cell(p+e.yxy),f.x),mix(cell(p+e.xyy),cell(p+e.yyy),f.x),f.y),f.z);}
  bool made(float of){return abs(vDetail.x-of)<.09;}
  bool strands(){return made(.8)||made(.9)||made(.3);}
  // Fine detail fades out before it gets smaller than a pixel, so it never shimmers.
  float keep(float scale){return 1.-smoothstep(.25,.8,length(fwidth(vRest))*scale);}
  float weave(){vec3 p=vRest*150.;return (sin(p.x+p.y*.6+p.z)*sin(p.y-p.x*.7+p.z*.3))*.5*keep(26.)*.0011+(grain(vRest*34.)-.5)*.0032*keep(34.);}
  // Pebbled hide: raised cells with creases between them, finer over a coarse fold.
  float scales(vec3 p){
    vec3 c=floor(p),f=fract(p);float near=9.,next=9.;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
      vec3 g=vec3(float(x),float(y),float(z));float d=length(g+.5+.42*(vec3(cell(c+g),cell(c+g+17.),cell(c+g+41.))*2.-1.)-f);
      if(d<near){next=near;near=d;}else next=min(next,d);}
    return smoothstep(.02,.34,next-near);
  }
  float relief(float metal){
    if(made(.7)){float k=keep(46.);return k>0.?(scales(vRest*46.)*.0010*(.65+.5*grain(vRest*5.))+grain(vRest*130.)*.0008*keep(130.)+grain(vRest*13.)*.0042)*k:0.;}
    if(made(.5)) return (sin(vDetail.y*34.+grain(vRest*14.)*6.)*.0007+grain(vRest*70.)*.0012)*keep(70.);
    if(made(.2)) return weave();
    if(made(.4)) return (grain(vRest*95.)*.6+grain(vRest*210.)*.4)*.0042*keep(120.);
    if(made(.6)) return grain(vRest*170.)*.0009*keep(170.);
    if(metal>.6) return grain(vRest*26.)*.0052*keep(26.)+grain(vRest*90.)*.0008*keep(90.);
    return 0.;
  }
  vec3 bump(vec3 n,float h,float face){
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),a=cross(sy,n),b=cross(n,sx);
    float det=dot(sx,a)*face;
    if(h==0.||abs(det)<1e-12) return n;
    return normalize(abs(det)*n-sign(det)*(dFdx(h)*a+dFdy(h)*b));
  }
  float lobe(vec3 n,vec3 l,vec3 v,float rough){
    vec3 h=normalize(l+v);float a=rough*rough,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.05),d=nh*nh*(a2-1.)+1.;
    float k=(rough+1.)*(rough+1.)*.125;
    return a2/(3.14159*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));
  }
  // Light running across a bundle of strands rather than off a surface.
  float strand(vec3 t,vec3 l,vec3 v,float power){float th=dot(t,normalize(l+v));return pow(max(0.,1.-th*th),power*.5)*smoothstep(-1.,0.,th);}
`
const SHADE=`
  vec3 eye=normalize(vViewPosition),nn=normalize(normal);
  float metal=strands()?0.:vFinish.x,glowing=strands()?0.:vFinish.y,facing=clamp(dot(nn,eye),0.,1.);
  float edge=pow(1.-facing,3.6),lit=1.;
  vec3 base=diffuseColor.rgb,up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,sky=vec3(.5),earth=vec3(.3);
  #if NUM_HEMI_LIGHTS > 0
    sky=hemisphereLights[0].skyColor*.3183;earth=hemisphereLights[0].groundColor*.3183;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 key=directionalLights[0].direction,sunlight=directionalLights[0].color;
    float nl=dot(nn,key);
    // How much of the sun got past the shadow map.
    lit=nl>.02?clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(.002,dot(base*sunlight,vec3(.3183))*nl),0.,1.):0.;
    if(made(.7)){
      // Thick hide: a little bleed at the shadow's edge and a low, oily sheen.
      float wrap=max(0.,(nl+.35)/1.35)-max(0.,nl);
      outgoingLight+=base*sunlight*wrap*vec3(.20,.07,.06);
      outgoingLight+=sunlight*lobe(nn,key,eye,.44)*.055*lit+sky*(edge*.20+pow(max(0.,dot(reflect(-eye,nn),up)),4.)*.07);
    }else if(made(.5)){
      outgoingLight+=base*sunlight*max(0.,nl+.4)*.06+sunlight*lobe(nn,key,eye,.34)*.06*lit+sky*edge*.18;
    }else if(made(.6)){
      // Light bleeds red through skin around the edge of a shadow.
      float wrap=max(0.,(nl+.45)/1.45)-max(0.,nl);
      outgoingLight+=base*sunlight*wrap*vec3(.30,.085,.045);
      outgoingLight+=sunlight*lobe(nn,key,eye,.46)*.040*lit+sky*edge*.10;
    }else if(strands()){
      vec3 t=normalize(vStrand);
      float fibre=grain(vec3(vFinish.x*13.,vDetail.y*3.,vRest.x*9.)),shift=(fibre-.5)*.34;
      vec3 t1=normalize(t+nn*(.10+shift)),t2=normalize(t+nn*(-.14+shift));
      outgoingLight*=.72+.55*fibre;
      outgoingLight+=sunlight*(strand(t1,key,eye,150.)*.060+strand(t2,key,eye,34.)*vec3(.085,.050,.034))*(.30+.70*lit)*(made(.3)?.3:1.);
      outgoingLight+=sky*strand(t1,up,eye,46.)*(made(.3)?.03:.085)*(.4+.6*fibre);
    }else if(made(1.)){
      outgoingLight+=sunlight*lobe(nn,key,eye,.16)*.05+sky*pow(max(0.,dot(reflect(-eye,nn),up)),3.)*.10;
    }else{
      float rough=made(.2)?.88:made(.4)?.50:mix(.80,.30,metal);
      if(metal<.6) outgoingLight+=sunlight*lobe(nn,key,eye,rough)*(made(.2)?.020:.045+.06*metal)*lit;
      if(made(.2)) outgoingLight+=(base+.04)*(sky*.9+sunlight*.10*lit)*pow(1.-facing,2.2)*.75;
      if(made(.4)) outgoingLight+=sky*pow(1.-facing,4.)*.16;
    }
  #else
    vec3 key=up,sunlight=vec3(0.);
  #endif
  // Metals mirror the sky, the ground and the low sun of whichever field Veer stands in.
  float plate=step(.6,metal);
  if(plate>.5){
    vec3 r=reflect(-eye,nn);float h=dot(r,up),wear=grain(vRest*17.);
    float rough=mix(.20,.42,wear);
    vec3 world=mix(earth*.50,sky*1.15,smoothstep(-.30-rough*.4,.45+rough*.4,h));
    float band=(h-.16)/(.10+rough*.35);
    world+=(sky+sunlight*.10)*exp(-band*band)*.95;
    world+=sunlight*pow(max(dot(r,key),0.),mix(90.,16.,rough*2.))*(.22+.95*lit);
    vec3 f0=base*1.25+.03;f0+=(1.-f0)*pow(1.-facing,5.)*.75;
    outgoingLight=mix(outgoingLight*.30,vec3(0.),.15)+world*f0*(1.02+.25*metal)*mix(.80,1.08,wear);
  }
  // The lead gets a little light of his own, so he never sinks into a dark path.
  outgoingLight+=base*lift*(.55+.45*facing)*(made(.6)?.45:1.);
  float above=.35+.65*smoothstep(-.4,.7,dot(nn,up));
  // Strands are thinner than a pixel at their edges, where a rim would only sparkle.
  outgoingLight+=rimColor*pow(1.-facing,3.2)*rimPower*above*(.22+base)*(strands()?.18:1.);
  outgoingLight=mix(outgoingLight,base*1.55,glowing);
  outgoingLight+=ember*heat*(pow(1.-facing,2.4)*1.5+.07);
  // A struck body flares from its edges and keeps its form.
  outgoingLight=mix(outgoingLight,flashColor*(.55+1.15*pow(1.-facing,1.3)),flash*(.42+.50*pow(1.-facing,1.2)));
  outgoingLight=mix(outgoingLight,ember*2.4,burn);
`
export function figurePaint({rim=0xffd9a0,rimPower=.55,lift=0}={}) {
  const live={flash:{value:0},flashColor:{value:new T.Color(0xffffff)},fade:{value:0},ember:{value:new T.Color(0xff8a3c)},heat:{value:0},
    rimColor:{value:new T.Color(rim)},rimPower:{value:rimPower},lift:{value:lift}}
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.userData.live=live
  m.customProgramCacheKey=()=>'figure'
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,live)
    shader.vertexShader='attribute vec2 uv1;varying vec2 vFinish,vDetail;varying vec3 vRest,vStrand;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vFinish=uv;vDetail=uv1;vRest=position;
        // Hair stores the run of each strand in its colour. Bring that direction into view space.
        vStrand=vec3(color.r-.5,color.b-.5,.5-color.g)*2.; // Blender is Z up
        #ifdef USE_SKINNING
          vStrand=mat3(skinMatrix)*vStrand;
        #endif
        vStrand=normalMatrix*vStrand;`)
    shader.fragmentShader=shader.fragmentShader
      .replace('void main() {',HEAD+'void main() {')
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float burn=0.;
        if(fade>0.){float g=grain(vRest*9.)*.65+grain(vRest*21.)*.35;if(g<fade*1.12-.06)discard;burn=1.-smoothstep(0.,.11,g-fade*1.12+.06);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // Black hair, a dyed horsehair crest or brown fur.
        if(strands()) diffuseColor.rgb=(made(.8)?vec3(.050,.030,.033):made(.9)?vec3(.72,.075,.045):vec3(.20,.115,.070))*vFinish.y*vFinish.y;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=bump(normal,relief(vFinish.x),faceDirection);`)
      .replace('#include <opaque_fragment>',SHADE+'\n#include <opaque_fragment>')
  }
  m.defines={...m.defines,USE_UV:''}
  return m
}
