import * as T from 'three'

// Light travels almost parallel to the street. Cache only the fixed skyline,
// so long cast shadows cost a single depth pass per 80 metres of travel.
const direction = new T.Vector3(-0.37, 0.265, -1).normalize()
export class Sunlight {
  camera = new T.OrthographicCamera(-432, 432, 432, -432, 450, 2350)
  depth = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  uniforms = {
    sunDepth: { value: null },
    sunClip: { value: new T.Matrix4() },
    sunDirection: { value: direction },
    sunTexel: { value: 0 },
  }
  capture(renderer, scene, road, s, tier) {
    const u = this.uniforms
    if (tier < 2) {
      this.release()
      return
    }
    const size = Math.min(tier === 3 ? 3072 : 2048, renderer.capabilities.maxTextureSize)
    const cell = Math.floor(s / 80)
    if (this.map?.width === size && cell === this.lastCell) return
    if (this.map?.width !== size) {
      this.release()
      this.map = new T.WebGLRenderTarget(size, size, {
        format: T.RedFormat,
        depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType),
      })
    }
    const camera = this.camera
    const focus = cell * 80 + 132
    const at = new T.Vector3(road.x(focus), 205, -focus)
    camera.layers.set(3)
    camera.position.copy(at).addScaledVector(direction, 1560)
    camera.lookAt(at)
    camera.updateMatrixWorld()
    // Snap to the same light-space texel lattice across consecutive captures
    // to prevent small shadows from shimmering as the camera moves.
    const v = camera.matrixWorldInverse.elements
    const offset = (value) => value - (Math.round((value * size) / 864) * 864) / size
    camera.translateX(offset(v[12]))
    camera.translateY(offset(v[13]))
    camera.updateMatrixWorld()
    u.sunClip.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const old = scene.overrideMaterial
    scene.overrideMaterial = this.depth
    try {
      renderer.setRenderTarget(this.map)
      renderer.render(scene, camera)
    } finally {
      scene.overrideMaterial = old
    }
    u.sunDepth.value = this.map.depthTexture
    u.sunTexel.value = 1 / size
    this.lastCell = cell
  }
  release() {
    this.map?.dispose()
    this.map = null
    this.uniforms.sunDepth.value = null
    this.uniforms.sunTexel.value = 0
  }
  dispose() {
    this.release()
    this.depth.dispose()
  }
}

export const sunlight = /* glsl */ `
  uniform sampler2D sunDepth;
  uniform mat4 sunClip;
  uniform float sunTexel;
  uniform vec3 sunDirection;
  float sunVisibility(vec3 p,vec3 n) {
    if(sunTexel<=0.) return 1.;
    vec3 uv=(sunClip*vec4(p+n*sunTexel*920.,1.)).xyz*.5+.5;
    float edge=max(max(abs(uv.x-.5),abs(uv.y-.5)),abs(uv.z-.5));
    if(edge>=.5)return 1.;
    float light=0.;
    // Four bilinear weights keep the penumbra stable during close flybys.
    vec2 grid=uv.xy/sunTexel-.5;
    vec2 delta=fract(grid);
    vec2 base=(floor(grid)+.5)*sunTexel;
    for(int i=0;i<4;i++){
      vec2 offset=vec2(float(i%2),float(i/2));
      vec2 w=mix(1.-delta,delta,offset);
      float depth=textureLod(sunDepth,base+offset*sunTexel,0.).r;
      light+=w.x*w.y*smoothstep(-.0008,-.00015,depth-uv.z);
    }
    return mix(light,1.,smoothstep(.374,.49,edge));
  }`

// Integrate scattered sunlight along each visible ray. Stop at the opaque
// surface from the main camera depth buffer, including the chased vehicle.
// March a quarter-resolution buffer and filter before compositing.
export const shafts = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D source,sunDepth;
  uniform mat4 fromClip;
  uniform vec3 lightEye;
  uniform vec2 projectionScale;
  void main(){
    float z=texture2D(source,vUv).r;
    vec4 projected=fromClip*vec4(vec3(vUv,z)*2.-1.,1.);
    float ray=length(vec3((vUv-.5)*projectionScale,1.))/max(.0001,projected.w);
    vec3 delta=(projected.xyz/projected.w-lightEye)*.5;
    float forward=clamp(-delta.z*1900./ray,0.,1.);
    float limit=min(1.,525./ray);
    vec3 rayStart=lightEye*.5+.5;
    float scatter=0.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int i=0;i<16;i++){
      float stepNo=(float(i)+jitter)*.0625;
      vec3 p=rayStart+delta*(limit*stepNo);
      float depth=textureLod(sunDepth,p.xy,0.).r;
      float edge=max(abs(p.x-.5),abs(p.y-.5));
      float lit=smoothstep(-.0002,.001,depth-p.z)*(1.-smoothstep(.41,.5,edge));
      scatter+=lit*(1.-stepNo*.6);
    }
    float energy=(.15+.85*pow(forward,6.))*scatter*min(1.,ray/525.)*.084;
    gl_FragColor=vec4(vec3(energy),1.);
  }`
