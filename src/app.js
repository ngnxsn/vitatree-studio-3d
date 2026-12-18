import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {Share2,createElement,Box,Video,Layers,RotateCcw,Download,Maximize2,Maximize,Plus,Minus,Scan,Grid3x3,Sun,Camera,MousePointer2,Armchair,PersonStanding} from 'lucide'
const icons={Share2,Box,Video,Layers,RotateCcw,Download,Maximize2,Maximize,Plus,Minus,Scan,Grid3x3,Sun,Camera,MousePointer2,Armchair,PersonStanding}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=T.MathUtils.clamp,V=T.Vector3,rad=T.MathUtils.degToRad
const stage=$('#stage'),main=$('#scene'),mini=$('#feed'),options=$('#options'),output=main.getContext('2d'),ctx=mini.getContext('2d')
const defaults=()=>({pose:0,ratio:'9:16',grid:false,cameras:[{mm:72,dist:140,height:132,side:0,aim:101,pan:0},{mm:51,dist:140,height:140,side:0,aim:124,pan:0}],ambient:62,lights:[{on:true,power:72,k:5400,x:137.5,y:-78.9,h:207.5},{on:true,power:54,k:4800,x:-101.5,y:-95.8,h:162.7},{on:true,power:65,hex:'#9BD7FF',x:124.5,y:110.1,h:117}]})
let state=defaults(),mode='room',tab='cam',index=0,frameRequested=false,rebuild=true,renderer,studio,orbit,observer,cam,tripod,sky,rigs=[],isReady=false,fade,focusPos,dirty=true,feedDirty=true
const labels=['Softbox phải','Đèn lồng trái','Đèn sau'],names=['Softbox','Lantern','Strip'],key='vitatree.studio.v2.1'
try{let p=JSON.parse(localStorage.getItem(key));if(p?.cameras?.length===2&&p.lights?.length===3)state=p}catch{}

// A share link carries only the camera, lighting and view parameters in its fragment.
const site='https://ngnxsn.github.io/vitatree-studio-3d/'
function encodeShot(){
 const s=state
 const frame=[mode,tab,index,s.pose,s.ratio,+s.grid,s.ambient,
  ...s.cameras.flatMap(c=>[c.mm,c.dist,c.height,c.side,c.aim,c.pan]),
  ...s.lights.flatMap((l,i)=>[+l.on,l.power,i===2?l.hex.slice(1):l.k,l.x,l.y,l.h]),
  ...[...observer.position.toArray(),...orbit.target.toArray(),observer.zoom].map(x=>+x.toFixed(5))]
 return site+'#v1='+frame.join(',')
}
function openShot(){
 if(!location.hash.startsWith('#v1=')||location.hash.length>600)return
 const values=location.hash.slice(4).split(',')
 const pick=opts=>{const v=values.shift();if(!opts.includes(v))throw Error();return v}
 const num=(lo,hi)=>{const v=Number(values.shift());if(!Number.isFinite(v)||v<lo||v>hi)throw Error();return v}
 const view=pick(['room','plan','shoot']),section=pick(['cam','lights']),light=+pick(['0','1','2'])
 const s=defaults()
 s.pose=+pick(['0','1']);s.ratio=pick(['9:16','1:1','4:5','16:9']);s.grid=!!num(0,1);s.ambient=num(0,100)
 for(const c of s.cameras)Object.assign(c,{mm:num(20,135),dist:num(60,170),height:num(78,185),side:num(-105,125),aim:num(50,190),pan:num(-80,80)})
 s.lights.forEach((l,i)=>{
  l.on=!!num(0,1);l.power=num(0,100)
  if(i===2){const code=values.shift();if(!/^[\da-f]{6}$/i.test(code))throw Error();l.hex='#'+code}
  else l.k=num(2500,9000)
  l.x=num(-140,178);l.y=num(-195,145);l.h=num(85,235)
 })
 const point=()=>new V(num(-1000,1000),num(-1000,1000),num(-1000,1000))
 const eye=point(),center=point(),zoom=num(.55,6)
 if(values.length||eye.distanceTo(center)<.1)throw Error()
 state=s;tab=section;index=light;setView(view);panel()
 observer.position.copy(eye);orbit.target.copy(center);observer.zoom=zoom;observer.updateProjectionMatrix();orbit.update()
 dirty=feedDirty=rebuild=true;request()
}
function importLink(){
 try{openShot()}catch{notify('Liên kết góc quay không hợp lệ')}
}
window.addEventListener('hashchange',()=>{if(isReady)importLink()})
$('#share').onclick=async()=>{
 if(!isReady)return
 const url=encodeShot()
 try{await navigator.clipboard.writeText(url);notify('Đã sao chép link góc quay và ánh sáng')}
 catch{window.prompt('Sao chép đường dẫn để chia sẻ góc quay',url)}
}


function notify(s){let el=$('#toast');el.innerText=s;el.style.display='block';clearTimeout(fade);fade=setTimeout(()=>el.style.display='none',2000)}
const pose=()=>state.cameras[state.pose],aspect=()=>({'9:16':9/16,'16:9':16/9,'1:1':1,'4:5':.8})[state.ratio]
const get=(name)=>studio.getObjectByName(name)
const iconize=()=>$$('[data-icon]').forEach(i=>i.replaceWith(createElement(icons[i.dataset.icon])))
function selected(el,flag){el.classList.toggle('active',flag);el.setAttribute('aria-pressed',String(flag))}
const lampColor=(l,i)=>i===2?l.hex:temperature(l.k)
function temperature(k){
 const t=k/100,byte=v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')
 return '#'+byte(t<=66?255:329.698727446*(t-60)**-.13320476)+byte(t<=66?99.4708*Math.log(t)-161.1196:288.12217*(t-60)**-.07551485)+byte(t>=66?255:t<=19?0:138.5177*Math.log(t-10)-305.0448)
}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
function request(sceneChanged=false){
 if(!isReady)return
 if(sceneChanged){dirty=true;feedDirty=true;save()}
 if(frameRequested)return
 frameRequested=true;requestAnimationFrame(()=>{frameRequested=false;draw()})
}
const tmp=new T.Object3D(),rx=new T.Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2),rz=new T.Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/2)
function compact(group){
 group.updateWorldMatrix(true,true)
 const inv=group.matrixWorld.clone().invert(),batches=new Map(),remove=[]
 group.traverse(m=>{
  if(!m.isMesh||m.material.map||m.name==='Desk_LogoPNG')return
  let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  for(const k of Object.keys(g.attributes))if(!['normal','position'].includes(k))g.deleteAttribute(k)
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
  let mat=m.material
  if(!batches.has(mat))batches.set(mat,[])
  batches.get(mat).push(g);remove.push(m)
 })
 remove.forEach(m=>m.removeFromParent())
 for(const [mat,gs] of batches){
  let o=new T.Mesh(mergeGeometries(gs),mat);o.name=group.name+'_'+mat.name;group.add(o);gs.forEach(g=>g.dispose())
 }
}
function mobilize(name,head,match,h){
 let base=get(name+'_MOVE'),stem=new T.Group(),hub=new T.Group(),tilt=get(name+'_'+head)
 base.add(stem,hub);hub.position.y=h
 for(let o of [...base.children]){
  if(o===stem||o===hub||o===tilt)continue
  if(match.test(o.name)){o.position.y-=h;hub.add(o)}else stem.add(o)
 }
 compact(stem);compact(hub);compact(tilt)
 return {base,stem,hub,tilt,h,setHeight(y){stem.scale.y=(y-(name==='CameraA'?.19:0))/(h-(name==='CameraA'?.19:0));hub.position.y=tilt.position.y=y}}
}
async function load(i){
 const zipped=Uint8Array.from(atob(files[i]),x=>x.charCodeAt(0))
 const buffer=await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const glb=await new GLTFLoader().parseAsync(buffer,'')
 return glb.scene
}
async function setup(){
 renderer=new T.WebGLRenderer({alpha:true,powerPreference:'high-performance',antialias:true,preserveDrawingBuffer:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07
 studio=new T.Scene()
 const seated=await load(0);studio.add(seated)
 const extra=await load(1);studio.add(extra.getObjectByName('Standing_MOVE'))
 let room=get('Room_MOVE')
 for(const [title,pattern] of [['Drapes',/Drape|Eyelet|Rail|Baluster|Frame|Window|Track/],['Rear',/Wall|Skirting/]]){
  const q=new T.Group();q.name=title;studio.add(q)
  for(const o of [...room.children])if(pattern.test(o.name))q.add(o)
  compact(q)
 }
 for(const name of ['Seated','Standing','Room','Backdrop','Planter','Pachira','Chair','Shelf','Storage','Desk'])compact(get(name+'_MOVE'))
 tripod=mobilize('CameraA','Portrait',/FluidHead|Plate|Handle|Grip/,1.32)
 rigs=names.map((n,i)=>{
  const r=mobilize(n,'Tilt',/Hinge|Spigot/,[2.075,1.627,1.17][i])
  const src=new T.SpotLight(0xffffff,1,6,rad([53,62,57][i]),.9,1.6)
  src.castShadow=true;src.shadow.mapSize.set(1024,1024);src.shadow.radius=i===2?3:6;src.shadow.intensity=i===2?.76:.58;src.shadow.normalBias=.004;src.shadow.bias=-.00012;src.shadow.camera.near=.04;src.shadow.camera.far=6
  studio.add(src,src.target)
  r.source=src;r.silk=[]
  r.tilt.traverse(o=>{if(o.isMesh&&o.material.name==='M_Diffusion'){o.material=o.material.clone();r.silk.push(o.material)}})
  return r
 })
 studio.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true;o.castShadow=!o.material.map&&!['M_Diffusion','M_Window'].includes(o.material.name)
  if(o.material.map){o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());o.material.depthWrite=false;o.material.polygonOffset=true;o.material.polygonOffsetFactor=-1}
  if(o.material.name==='M_Window')o.material.emissiveIntensity=.59
  if(o.material.name==='M_Panel')o.material.emissiveIntensity=.06
  if(o.material.metalness>.3)o.material.metalness*=.45
 })
 sky=new T.HemisphereLight(0xf1f7ff,0xffefde,1.5);studio.add(sky)
 const day=new T.DirectionalLight(0xfffbf6,1);day.position.set(-3,6,4);day.castShadow=true
 Object.assign(day.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:.1,far:18})
 day.shadow.mapSize.set(1024,1024);day.shadow.radius=6;day.shadow.intensity=.48;day.shadow.bias=-.00022;day.shadow.normalBias=.0025;day.shadow.camera.updateProjectionMatrix();studio.add(day)
 sky.userData.day=day
 const df=document.createElement('canvas');df.width=df.height=512
 const pen=df.getContext('2d');pen.fillStyle='#192e24';pen.filter='blur(12px)';pen.fillRect(47,40,418,432)
 const shade=new T.Mesh(new T.PlaneGeometry(4.8,5.7),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(df),opacity:.26,depthWrite:false}))
 shade.position.x=.20;shade.position.z=.1
 shade.rotation.x=-Math.PI/2;shade.position.y=-.112;studio.add(shade)
 observer=new T.OrthographicCamera(-3,3,3,-3,.03,70)
 cam=new T.PerspectiveCamera(34,9/16,.018,20)
 orbit=new OrbitControls(observer,main);orbit.enableDamping=false;orbit.minZoom=.55;orbit.maxZoom=6;orbit.maxPolarAngle=Math.PI/2-.035;orbit.zoomSpeed=.8
 orbit.addEventListener('change',()=>request())
 isReady=true;setView('room');importLink();$('#busy').hidden=true
}
function updateScene(){
 const c=pose(),ratio=aspect()
 get('Standing_MOVE').visible=!!state.pose
 get('Seated_MOVE').visible=get('Chair_MOVE').visible=!state.pose
 cam.aspect=ratio;cam.fov=T.MathUtils.radToDeg(2*Math.atan(18/c.mm/Math.max(1,ratio)));cam.updateProjectionMatrix()
 cam.position.set(c.side/100,c.height/100,.225+c.dist/100)
 cam.lookAt(c.pan/100,c.aim/100,-.46)
 const dir=cam.getWorldDirection(new V())
 const yaw=Math.atan2(-dir.x,-dir.z)
 tripod.base.rotation.y=yaw
 tripod.base.position.set(cam.position.x+.21*Math.sin(yaw),0,cam.position.z+.21*Math.cos(yaw))
 tripod.setHeight(c.height/100)
 tripod.tilt.quaternion.copy(cam.quaternion).premultiply(new T.Quaternion().setFromAxisAngle(new V(0,1,0),-yaw)).multiply(rz).multiply(rx)
 sky.intensity=state.ambient*.031;sky.userData.day.intensity=state.ambient*.009
 rigs.forEach((r,i)=>{
  const l=state.lights[i],col=lampColor(l,i),p=l.on?l.power/100:0
  r.setHeight(l.h/100);r.base.position.set(l.x/100,0,-l.y/100)
  let target=new V(0,state.pose?1.44:1.09,-.46),org=new V(l.x/100,l.h/100,-l.y/100)
  const forward=target.clone().sub(org).normalize()
  tmp.position.copy(org);tmp.lookAt(target);tmp.rotateY(Math.PI)
  r.tilt.quaternion.copy(tmp.quaternion).multiply(rx)
  r.source.position.copy(org).addScaledVector(forward,[.61,.76,.092][i])
  r.source.target.position.copy(target);r.source.color.set(col)
  r.source.intensity=[6.9,4.8,4.3][i]*p
  r.silk.forEach(m=>{m.emissive.set(col);m.emissiveIntensity=p*1.85;m.color.set(p?col:0x808386)})
 })
 studio.updateMatrixWorld(true);renderer.shadowMap.needsUpdate=true;dirty=false
}
function home(){
 if(!isReady)return
 if(mode==='shoot'){Object.assign(pose(),defaults().cameras[state.pose]);panel();request(true);return}
 orbit.enableRotate=mode==='room'
 observer.zoom=1;observer.up.set(0,1,0)
 const top=mode==='plan'
 orbit.target.set(.16,top?0:1.25,.08)
 observer.position.copy(orbit.target).add(top?new V(0,10,.0001):new V(2.98,5.23,8.8))
 observer.lookAt(orbit.target);orbit.update();observer.updateProjectionMatrix();request()
}
function setView(which){
 const old=mode;mode=which;rebuild=true
 $$('[data-view]').forEach(b=>selected(b,b.dataset.view===mode))
 stage.classList.toggle('shooting',mode==='shoot')
 $('#hint').textContent=mode==='shoot'?'Kéo để chỉnh tâm khung. Cuộn để thay đổi tiêu cự.':mode==='plan'?'Kéo đèn hoặc máy quay để đổi vị trí. Cuộn để thu phóng.':'Kéo để xoay, cuộn để thu phóng. Bấm vào đèn hoặc máy quay để chỉnh.'
 if(orbit){orbit.enabled=mode!=='shoot';if(mode!=='shoot'&&(old!==mode||!focusPos)){focusPos=true;home()}}
 request()
}
function sizeFor(w,h){
 let a=aspect()
 const height=Math.min(h,w/a)
 return [Math.round(height*a),Math.round(height)]
}
function planInk(c,w,h){
 const scale=Math.max(.82,Math.min(w,h)/820)
 const xy=(x,y)=>{const p=new V(x,0,-y).project(observer);return [(p.x+1)*w/2,(1-p.y)*h/2]}
 const seg=(a,b,col,dash=false)=>{
  c.strokeStyle=col;c.lineWidth=scale*1.8;c.setLineDash(dash?[6*scale,4*scale]:[])
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
 }
 function label(x,y,txt,col){
  c.font='600 '+(scale*12)+'px Inter,Arial';c.textAlign='center';c.textBaseline='middle'
  const W=c.measureText(txt).width+18*scale
  c.beginPath();c.roundRect(x-W/2,y-11*scale,W,22*scale,6*scale);c.fillStyle=col;c.fill()
  c.fillStyle='#fff';c.fillText(txt,x,y+.5*scale)
 }
 function marker(p,color,r=5){
  c.setLineDash([]);c.beginPath();c.arc(...p,r*scale,0,Math.PI*2);c.lineWidth=scale*2;c.strokeStyle='white';c.fillStyle=color;c.fill();c.stroke()
 }
 function measure(a,b,t){
  const p=xy(...a),q=xy(...b),col='#986033'
  seg(p,q,col,true);marker(p,col,3.3);marker(q,col,3.3)
  label((p[0]+q[0])/2,(p[1]+q[1])/2,t,col)
 }
 c.save()
 const m=pose(),a=m.side/100,b=-.225-m.dist/100,ang=Math.atan2(m.pan/100-a,.46-b),half=Math.atan(18/m.mm*Math.min(aspect(),1))
 const u=xy(a,b),len=Math.hypot(m.pan/100-a,.46-b)
 const ends=[-1,1].map(s=>xy(a+len*Math.sin(ang+s*half)/Math.cos(half),b+len*Math.cos(ang+s*half)/Math.cos(half)))
 c.beginPath();c.moveTo(...u);ends.forEach(pt=>c.lineTo(...pt));c.closePath();c.fillStyle='#0089671c';c.fill()
 for(const pt of ends)seg(u,pt,'#08775aa8')
 measure([a,b],[a,-.225],m.dist+' cm')
 const l=state.lights[2];measure([.50,.225],[l.x/100,l.y/100],Math.round(Math.hypot(l.x-50,l.y-22.5))+' cm')
 for(const [i,r] of [...rigs,tripod].entries()){
  const p=xy(r.base.position.x,-r.base.position.z),active=i===3?tab==='cam':tab==='lights'&&index===i
  marker(p,active?'#087758':'#263c37',active?8:6)
  if(w>530||active)label(p[0],p[1]+(i===3?-1:1)*28*scale,['300 W','Đèn lồng','RGB','Máy quay'][i],active?'#087758':'#233a35eb')
 }
 c.restore()
}
function render(target,w,h,through,grid=false){
 const sceneCam=through?cam:observer
 tripod.base.visible=!through
 get('Drapes').visible=through||observer.position.x>-1.69
 get('Rear').visible=through||observer.position.z>-2.25
 if(!through){
  const fit=mode==='plan'?Math.max(5.87,4.9*h/w):Math.max(6.44,6.6*h/w)
  observer.left=-fit*w/h/2;observer.right=-observer.left;observer.top=fit/2;observer.bottom=-fit/2;observer.updateProjectionMatrix()
 }
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
 renderer.setClearColor(0xe9efec,through?1:0)
 renderer.render(studio,sceneCam)
 if(target.canvas.width!==w||target.canvas.height!==h){target.canvas.width=w;target.canvas.height=h}
 target.clearRect(0,0,w,h);target.drawImage(renderer.domElement,0,0,w,h)
 if(!through&&mode==="plan")planInk(target,w,h)
 if(grid){
  target.strokeStyle='#ffffff99';target.lineWidth=1.5
  for(let r of [1/3,2/3]){target.beginPath();target.moveTo(w*r,0);target.lineTo(w*r,h);target.moveTo(0,h*r);target.lineTo(w,h*r);target.stroke()}
 }
 tripod.base.visible=true;get('Drapes').visible=get('Rear').visible=true
}
function draw(){
 if(dirty)updateScene()
 let w=stage.clientWidth,h=stage.clientHeight
 if(w<1||h<1)return
 let shooting=mode==='shoot',dpr=Math.min(devicePixelRatio||1,1.75)
 if(shooting)[w,h]=sizeFor(w,h)
 let box={width:w+'px',height:h+'px',left:(stage.clientWidth-w)/2+'px',top:(stage.clientHeight-h)/2+'px'}
 Object.assign(main.style,box);Object.assign($('#guide').style,box,{display:shooting&&state.grid?'block':'none'})
 render(output,Math.round(w*dpr),Math.round(h*dpr),shooting)
 if(!shooting&&(feedDirty||rebuild)){
  const [u,v]=sizeFor(Math.min(228,stage.clientWidth*.24),Math.min(245,stage.clientHeight*.35))
  mini.style.width=u+'px';mini.style.height=v+'px';$('#monitor').style.width=Math.max(98,u+8)+'px';mini.style.margin='0 auto'
  render(ctx,Math.round(u*2),Math.round(v*2),true,state.grid)
  feedDirty=false;rebuild=false
 }
 $('#zoom').textContent=shooting?pose().mm+' mm':Math.round(observer.zoom*100)+'%'
 selected($('#grid'),state.grid)
}
let contact=null
const ray=new T.Raycaster(),floor=new T.Plane(new V(0,1,0),0)
function floorAt(e){
 const box=main.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height),observer)
 return ray.ray.intersectPlane(floor,new V())
}
function pick(e){
 const hit=floorAt(e);if(!hit)return
 const groups=rigs.map(r=>r.base).concat(tripod.base)
 if(mode==='plan'){
  const points=groups.map(r=>r.position.clone().project(observer))
  const b=main.getBoundingClientRect()
  const deltas=points.map((pt,i)=>{
   const x=b.left+(pt.x+1)*b.width/2-e.clientX,y=b.top+(1-pt.y)*b.height/2-e.clientY
   return Math.min(Math.hypot(x,y),Math.hypot(x,y+(i===3?-1:1)*25))
  })
  const closest=Math.min(...deltas)
  if(closest<=32)return {pos:hit,id:deltas.indexOf(closest)}
 }
 let object=ray.intersectObjects(groups,true)[0]?.object
 while(object&&!groups.includes(object))object=object.parent
 if(object)return {pos:hit,id:groups.indexOf(object)}
}
function selectEquipment(id){
 tab=id===3?'cam':'lights'
 if(tab==='lights')index=id
 options.scrollTop=0;panel();request()
}
main.addEventListener('pointerdown',e=>{
 if(!isReady||mode==='shoot'||e.button!==0)return
 const obj=pick(e)
 if(!obj)return
 contact={...obj,x:e.clientX,y:e.clientY,origin:{...(obj.id===3?pose():state.lights[obj.id])}}
 if(mode==='plan'){
  orbit.enabled=false;main.setPointerCapture(e.pointerId);selectEquipment(obj.id);e.stopImmediatePropagation()
 }
},true)
main.addEventListener('pointermove',e=>{
 if(!contact||mode!=='plan'||e.buttons===0)return
 const {origin:o,id,pos}=contact,p=floorAt(e);if(!p)return
 const dx=100*(p.x-pos.x),dy=100*(pos.z-p.z)
 if(id===3){pose().dist=clamp(Math.round(o.dist-dy),60,170);pose().side=clamp(Math.round(o.side+dx),-105,125)}
 else{
  const l=state.lights[id];l.x=clamp(Math.round(o.x+dx),-140,178);l.y=clamp(Math.round(o.y+dy),-195,145)
  for(const k of ['x','y'])for(const el of $$('[data-key="'+k+'"]'))el.value=l[k]
 }
 reflect();request(true)
})
function release(e){
 if(!contact)return
 const {x,y,id}=contact;contact=null
 if(mode==='room'&&e.type==='pointerup'&&Math.hypot(e.clientX-x,e.clientY-y)<5)selectEquipment(id)
 orbit.enabled=mode!=='shoot'
}
main.addEventListener('pointerup',release,true)
main.addEventListener('pointercancel',release,true)
main.addEventListener('lostpointercapture',release,true)
function field(label,k,value,min,max,unit,step=1,css=''){
 return '<div class="field"><div class="row"><label for="s-'+k+'">'+label+'</label><div class="pair"><input type="number" aria-label="'+label+'" value="'+value+'" data-key="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'"><small>'+unit+'</small></div></div><input type="range" class="'+css+'" id="s-'+k+'" data-key="'+k+'" value="'+value+'" min="'+min+'" max="'+max+'" step="'+step+'"></div>'
}
function switcher(active,k,name){
 return '<button class="toggle '+(active?'active':'')+'" aria-label="'+name+'" aria-pressed="'+active+'" data-switch="'+k+'"></button>'
}
function updateRanges(){
 for(const v of $$('input[type=range]'))v.style.setProperty('--v',100*(+v.value-v.min)/(v.max-v.min)+'%')
}
function reflect(){
 if(tab==='cam'){
  for(let i of $$('input[data-key]'))i.value=pose()[i.dataset.key]
 }else{
  state.lights.forEach((l,i)=>{
   let row=$('#light'+i)
   row.querySelector('.percent').textContent=l.on?l.power+'%':'Tắt'
   row.querySelector('.swatch').style.background=lampColor(l,i)
   row.querySelector('small').textContent=['300 W  ·  ','','RGB  ·  '][i]+(i===2?l.hex:l.k+' K')
   selected(row.querySelector('.toggle'),l.on)
  })
  if(index===2){$('#picker').value=state.lights[2].hex;$('#hex').value=state.lights[2].hex}
 }
 updateRanges()
}
function panel(){
 const scroll=options.scrollTop
 $$('[data-tab]').forEach(b=>selected(b,b.dataset.tab===tab))
 if(tab==='cam'){
  const c=pose()
  options.innerHTML='<section><h3>Người mẫu</h3><div class="group pose"><button data-pose="0"><i data-icon="Armchair"></i>Ngồi</button><button data-pose="1"><i data-icon="PersonStanding"></i>Đứng</button></div></section>'+
  '<section><div class="row"><h3>Khung hình</h3><button class="small" id="openShot">Xem qua máy ↗</button></div><div class="group ratio spaced">'+['9:16','16:9','1:1','4:5'].map(r=>'<button data-ratio="'+r+'">'+r+'</button>').join('')+'</div>'+
  field('Tiêu cự quy đổi','mm',c.mm,20,135,'mm')+
  '<div class="labels"><span>Góc rộng</span><span>Cận cảnh</span></div></section>'+
  '<section><div class="row"><h3>Vị trí máy</h3><button class="small" id="resetCam">Khôi phục</button></div>'+
  field('Cách mép bàn','dist',c.dist,60,170,'cm')+
  field('Độ cao ống kính','height',c.height,78,185,'cm')+
  field('Dịch trái / phải','side',c.side,-105,125,'cm')+'</section>'+
  '<section><h3>Hướng ống kính</h3>'+
  field('Độ cao tâm khung','aim',c.aim,50,190,'cm')+field('Lệch tâm ngang','pan',c.pan,-80,80,'cm')+'</section>'
  $$('[data-pose]').forEach(b=>{selected(b,state.pose===+b.dataset.pose);b.onclick=()=>{state.pose=+b.dataset.pose;panel();request(true)}})
  $$('[data-ratio]').forEach(b=>{selected(b,state.ratio===b.dataset.ratio);b.onclick=()=>{state.ratio=b.dataset.ratio;panel();request(true)}})
  $('#openShot').onclick=()=>setView('shoot')
  $('#resetCam').onclick=()=>{state.cameras[state.pose]=defaults().cameras[state.pose];panel();request(true)}
 }else{
  const l=state.lights[index],rgb=index===2
  options.innerHTML='<section><div class="row"><h3>Bộ đèn</h3><button id="resetLights" class="small">Khôi phục</button></div><div class="spaced">'+state.lights.map((x,i)=>
   '<div class="light '+(i===index?'sel':'')+'" id="light'+i+'"><button class="pick" data-light="'+i+'"><span class="swatch"></span><span><b>'+labels[i]+'</b><small></small></span></button><span class="percent"></span>'+switcher(x.on,i,'Bật / tắt '+labels[i])+'</div>').join('')+'</div></section>'+
  '<section><h3>'+labels[index]+[' · 300 W','',' · RGB'][index]+'</h3>'+
  field('Độ sáng','power',l.power,0,100,'%')+(rgb?
  '<div class="colorEdit"><label for="picker" style="margin-right:auto;font-size:13px">Màu đèn</label><input id="picker" type="color"><input id="hex" class="hex" aria-label="Mã màu HEX" maxlength="7"></div><div class="chips">'+['#ff4353','#ff9539','#ffdf4d','#33df99','#22d4ff','#416dff','#be49ff','#ff4bb1','#ffffff'].map(c=>'<button data-color="'+c+'" aria-label="'+c+'" title="'+c+'" style="background:'+c+'"></button>').join('')+'</div><div id="rgbFields">'+['Đỏ','Lục','Lam'].map((name,i)=>field(name,'rgb'+i,parseInt(l.hex.slice(1+2*i,3+2*i),16),0,255,'')).join('')+'</div>':
  field('Nhiệt độ màu','k',l.k,2500,9000,'K',50,'kelvin')+'<div class="labels"><span>Ấm</span><span>Lạnh</span></div>')+'</section>'+
  '<section><details><summary>Vị trí chân đèn</summary>'+
  field('Trái / phải','x',l.x,-140,178,'cm',.1)+field('Trước / sau bàn','y',l.y,-195,145,'cm',.1)+field('Chiều cao','h',l.h,85,235,'cm',.1)+
  '<div class="sub">Tâm bàn là mốc 0. Chiều dương hướng sang phải và về phía phông.</div></details></section>'+
  '<section>'+field('Ánh sáng phòng','ambient',state.ambient,0,100,'%')+
  '<div class="sub spaced">Mức sáng và màu là mô phỏng. Dải Kelvin dùng để thử bố cục ánh sáng.</div></section>'
  $$('[data-light]').forEach(b=>b.onclick=()=>{index=+b.dataset.light;panel();request()})
  $$('[data-switch]').forEach(b=>b.onclick=()=>{const q=state.lights[+b.dataset.switch];q.on=!q.on;reflect();request(true)})
  $('#resetLights').onclick=()=>{state.lights=defaults().lights;state.ambient=defaults().ambient;panel();request(true)}
  if(rgb){
   const setColor=s=>{
    if(!/^#?[\da-f]{6}$/i.test(s)){reflect();return}
    l.hex='#'+s.replace('#','').toUpperCase();l.on=true
    for(let i=0;i<3;i++)for(let el of $$('[data-key=rgb'+i+']'))el.value=parseInt(l.hex.slice(1+i*2,3+i*2),16)
    reflect();request(true)
   }
   $('#picker').oninput=e=>setColor(e.target.value)
   $('#hex').onchange=e=>setColor(e.target.value.trim())
   $('#hex').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
   $$('[data-color]').forEach(b=>b.onclick=()=>setColor(b.dataset.color))
  }
 }
 for(let el of $$('input[data-key]')){
  const commit=()=>{
   const k=el.dataset.key,v=clamp(Number((Math.round((+el.value||0)/+el.step)*el.step).toFixed(1)),+el.min,+el.max)
   if(tab==='cam')pose()[k]=v
   else if(k==='ambient')state.ambient=v
   else{
    const l=state.lights[index]
    if(k.startsWith('rgb')){const start=+k[3]*2+1;l.hex=(l.hex.slice(0,start)+v.toString(16).padStart(2,'0')+l.hex.slice(start+2)).toUpperCase()}
    else l[k]=v
    if(['power','k'].includes(k)||k.startsWith('rgb'))l.on=true
   }
   for(let twin of $$('[data-key="'+k+'"]'))twin.value=v
   reflect();request(true)
  }
  if(el.type==='range')el.oninput=commit
  else{el.onchange=commit;el.onkeydown=e=>{if(e.key==='Enter')el.blur()}}
 }
 iconize();reflect();options.scrollTop=scroll
}
function zoomBy(v){
 if(!isReady)return
 if(mode==='shoot'){pose().mm=clamp(pose().mm+v*3,20,135);reflect();request(true)}
 else{observer.zoom=clamp(observer.zoom*1.14**v,.55,6);observer.updateProjectionMatrix();request()}
}
$$('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;options.scrollTop=0;panel();request()})
$$('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view))
$('#monitor').onclick=()=>setView('shoot')
$('#home').onclick=home;$('#minus').onclick=()=>zoomBy(-1);$('#plus').onclick=()=>zoomBy(1)
$('#grid').onclick=()=>{state.grid=!state.grid;request(true);notify(state.grid?'Đã bật lưới khung máy':'Đã tắt lưới')}
$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}catch{notify('Trình duyệt chưa hỗ trợ toàn màn hình')}}
$('#reset').onclick=()=>{state=defaults();index=0;setView('room');home();panel();request(true);notify('Đã khôi phục bố trí ban đầu')}
$('#snapshot').onclick=()=>{
 if(!isReady)return
 if(dirty)updateScene()
 const shooting=mode==='shoot',out=document.createElement('canvas'),c=out.getContext('2d')
 const [w,h]=shooting?sizeFor(1920,1920):[Math.round(1920*stage.clientWidth/Math.max(stage.clientHeight,stage.clientWidth)),Math.round(1920*stage.clientHeight/Math.max(stage.clientHeight,stage.clientWidth))]
 render(c,w,h,shooting)
 if(!shooting){c.globalCompositeOperation='destination-over';c.fillStyle='#e9efec';c.fillRect(0,0,w,h)}
 out.toBlob(blob=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Vitatree-'+['ngoi','dung'][state.pose]+'-'+mode+'-'+Date.now()+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  notify('Đã xuất PNG · '+w+' × '+h)
 })
 request()
}
let drag
main.addEventListener('pointerdown',e=>{if(mode==='shoot'){main.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,...pose()}}})
main.addEventListener('pointermove',e=>{if(!drag||mode!=='shoot')return
 const factor=36*(drag.dist+68.5)/drag.mm/Math.max(main.clientHeight,main.clientWidth)
 pose().pan=clamp(Math.round(drag.pan-(e.clientX-drag.x)*factor),-80,80);pose().aim=clamp(Math.round(drag.aim+(e.clientY-drag.y)*factor),50,190)
 reflect();request(true)
})
main.addEventListener('lostpointercapture',()=>drag=null)
main.addEventListener('wheel',e=>{if(mode==='shoot'){e.preventDefault();zoomBy(-Math.sign(e.deltaY))}},{passive:false})
new ResizeObserver(()=>{rebuild=true;request()}).observe(stage)
panel();setView('room');setup().catch(e=>{console.error(e);$('#busy').textContent='Không mở được cảnh 3D. Hãy bật tăng tốc đồ họa trong Edge hoặc Chrome rồi tải lại. '+e.message})


