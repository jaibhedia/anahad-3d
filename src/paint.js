import * as T from 'three'

// One material paints every figure. Vertex colours carry the pigment and occlusion;
// the uv channel says how metallic (u) or self lit (v) each piece is.
export function figurePaint({rim=0xffd9a0,rimPower=.55}={}) {
  const live={flash:{value:0},flashColor:{value:new T.Color(0xffffff)},fade:{value:0},ember:{value:new T.Color(0xff8a3c)},heat:{value:0},
    rimColor:{value:new T.Color(rim)},rimPower:{value:rimPower}}
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  m.userData.live=live
  m.customProgramCacheKey=()=>'figure'
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,live)
    shader.vertexShader='varying vec2 vFinish;varying vec3 vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=uv;vRest=position;')
    shader.fragmentShader=`varying vec2 vFinish;varying vec3 vRest;
      uniform float flash,fade,heat,rimPower;uniform vec3 flashColor,ember,rimColor;
      float cell(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}
      float grain(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);
        vec2 e=vec2(0,1);
        return mix(mix(mix(cell(p),cell(p+e.yxx),f.x),mix(cell(p+e.xyx),cell(p+e.yyx),f.x),f.y),
          mix(mix(cell(p+e.xxy),cell(p+e.yxy),f.x),mix(cell(p+e.xyy),cell(p+e.yyy),f.x),f.y),f.z);}
      `+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float burn=0.;
        if(fade>0.){float g=grain(vRest*9.)*.65+grain(vRest*21.)*.35;if(g<fade*1.12-.06)discard;burn=1.-smoothstep(0.,.11,g-fade*1.12+.06);}`)
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition),nn=normalize(normal);
        float metal=vFinish.x,glowing=vFinish.y,facing=clamp(dot(nn,eye),0.,1.);
        #if NUM_DIR_LIGHTS > 0
          vec3 key=directionalLights[0].direction;
          float spec=pow(max(dot(nn,normalize(key+eye)),0.),mix(12.,46.,metal));
          outgoingLight+=directionalLights[0].color*spec*metal*mix(diffuseColor.rgb,vec3(1.),.45)*.36;
        #endif
        // Metals pick up a painted horizon instead of an environment map.
        vec3 bounce=reflect(-eye,nn);
        float sky=smoothstep(-.35,.75,bounce.y)*.75+smoothstep(.1,.16,bounce.y)*.25;
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*mix(vec3(.42,.27,.25),vec3(1.5,1.42,1.2),sky),step(.6,metal)*.62);
        float edge=pow(1.-facing,3.2);
        outgoingLight+=rimColor*edge*rimPower*(.35+.65*smoothstep(-.4,.7,nn.y))*(.35+diffuseColor.rgb);
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.55,glowing);
        outgoingLight+=ember*heat*(edge*1.6+.10);
        outgoingLight=mix(outgoingLight,flashColor*1.25,flash*(.62+.38*edge));
        outgoingLight=mix(outgoingLight,ember*2.4,burn);
        #include <opaque_fragment>`)
  }
  m.defines={...m.defines,USE_UV:''}
  return m
}
