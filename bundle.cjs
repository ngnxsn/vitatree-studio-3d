const fs=require('fs'),zlib=require('zlib'),esbuild=require('esbuild');
function pack(name){
 let b=fs.readFileSync('assets/phong-quay-'+name+'.glb'),n=b.readUInt32LE(12),s=JSON.parse(b.toString('utf8',20,n+20))
 if(name==='dung'){
   s.scenes[0].nodes=[s.nodes.findIndex(x=>x.name==='Standing_MOVE')]
   const keep=new Set()
   function visit(i){let node=s.nodes[i];if(node.mesh!=null)for(let p of s.meshes[node.mesh].primitives)for(let j of [...Object.values(p.attributes),p.indices])keep.add(s.accessors[j].bufferView);for(let j of node.children||[])visit(j)}
   visit(s.scenes[0].nodes[0])
   s.bufferViews.forEach((v,i)=>{if(!keep.has(i))b.fill(0,28+n+(v.byteOffset||0),28+n+(v.byteOffset||0)+v.byteLength)})
   const raw=Buffer.from(JSON.stringify(s));if(raw.length>n)throw Error('JSON length');b.fill(32,20,n+20);raw.copy(b,20)
 }
 return zlib.gzipSync(b,{level:8}).toString('base64')
}
async function run(){
 const {outputFiles}=await esbuild.build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',target:'es2021',minify:true,legalComments:'inline'})
 const font=part=>fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-'+part+'-wght-normal.woff2').toString('base64')
 const logo=fs.readFileSync('assets/wordmark.png')
 const page=fs.readFileSync('src/page.html','utf8').replace('VIET',font('vietnamese')).replace('LATIN',font('latin')).replace('WORDMARK',logo.toString('base64')).replace('GLB1',pack('ngoi')).replace('GLB2',pack('dung')).replace('APPJS',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 const credits=['three','lucide','@fontsource-variable/inter'].map(pkg=>pkg+'\n'+fs.readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n\n')
 fs.writeFileSync('index.html',page.replace('</body></html>',()=>'<script type="text/plain" id="licenses">'+credits+'</script></body></html>'))
 console.log(page.length)
}
run()

