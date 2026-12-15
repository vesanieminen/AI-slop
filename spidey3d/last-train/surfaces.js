import * as T from 'three'

// Vite packs the CC0 maps into the downloadable film. Color is sRGB,
// roughness and tangent-space normals are left in linear data space.
const urls=import.meta.glob('./maps/*.webp',{query:'?inline',import:'default',eager:true})
const maps={}
const requests=[]
const loader=new T.TextureLoader()
for(const [path,url] of Object.entries(urls)){
  const name=path.split('/').pop().split('.')[0]
  requests.push(new Promise((resolve,reject)=>{
    const map=loader.load(url,resolve,undefined,reject)
    if(name.endsWith('-color'))map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=4
    maps[name]=map
  }))
}
export const texturesReady=Promise.all(requests)
// Linear mean reflectance of each textile or weathered surface. Subtract the
// dye bias when tinting garments so the cloth retains the detail of the scan.
const gain={
  cloth:[.54,.41,.345,.8],concrete:[.206,.15,.092,.77],
  denim:[.039,.098,.188,.69],hide:[.212,.089,.042,.64],
  paint:[.163,.043,.021,.82],steel:[.088,.065,.044,.66],tiles:[.222,.173,.136,.72]
}
export function finish(mat,id,bump=.62,repeat=null){
  const [r,g,b,rough]=gain[id]
  const read=channel=>{
    const ref=maps[id+'-'+channel]
    if(!repeat)return ref
    const copy=ref.clone()
    copy.repeat.set(...repeat)
    texturesReady.then(()=>{copy.image=ref.image;copy.needsUpdate=true})
    return copy
  }
  mat.map=read('color')
  mat.normalMap=read('normal')
  mat.normalScale.setScalar(bump)
  mat.roughnessMap=read('rough')
  mat.color.multiply(new T.Color(1/r,1/g,1/b))
  mat.roughness/=rough
  return mat
}
