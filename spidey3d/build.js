import {build} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

// The hosted URL and the downloadable file are exactly the same document.
// Bundle Three and the shaders as a classic script so file:// works offline.
for(const dir of ['spidey3d','spidey3d/last-train']) {
  const result=await build({
    configFile:false,publicDir:false,
    build:{
      write:false,
      minify:true,
      lib:{entry:dir+'/main.js',formats:['iife'],name:'AfterHours'}
    }
  })
  const chunks=(Array.isArray(result)?result:[result]).flatMap(out=>out.output)
  const scripts=chunks.filter(part=>part.type==='chunk')
  if(scripts.length!==1) throw Error('Expected one standalone script')
  const [template,license]=await Promise.all([
    readFile(dir+'/index.html','utf8'),
    readFile('node_modules/three/LICENSE','utf8')
  ])
  const js=scripts[0].code.replace(/<\/script/gi,'<\\/script')
  const page=template.replace('<script type="module" src="./main.js"></script>',
    ()=>'<script>\n/*\n'+license+'\n*/\n'+js+'\n</script>')
  await mkdir('dist/'+dir,{recursive:true})
  await writeFile('dist/'+dir+'/index.html',page)
}
