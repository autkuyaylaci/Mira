const c=$('canvas'), drawing=$('drawing')
c.insertAdjacentHTML('beforebegin','<div id="boardBar"><button id="wide">Tam ekran</button><button id="palm">Yalnız kalem</button><button id="hand">Taşı</button><button id="less">−</button><button id="fit">Sığdır</button><button id="more">+</button><label>Basınç <input id="pressure" type="range" min="0" max="2" value="1" step=".1"></label><span id="pdfInfo" hidden><button id="prevPage">‹</button><span id="pageNo"></span><button id="nextPage">›</button><button id="pdfOut">PDF kaydet</button></span></div><div id="stage"></div>')
$('stage').append(c)
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)
let penColor=inks[0],favorites=[]
try{favorites=JSON.parse(localStorage.getItem('mira-favorites')||'[]').filter(hex)}catch{}
$('pens').insertAdjacentHTML('beforeend','<button id="customPen" title="Renk, favoriler ve kalem ayarları">＋</button>')
const thickness=document.createElement('label')
thickness.append('Kalınlık',$('size'))
$('sliders').append(thickness,$('pressure').parentElement)
function updatePalette(){
 const b=$('customPen')
 b.style.background=penColor
 b.style.color=[1,3,5].reduce((v,k,i)=>v+parseInt(penColor.slice(k,k+2),16)*[.3,.59,.11][i],0)>150?'black':'white'
 $('tint').value=penColor
 $('star').textContent=favorites.includes(penColor)?'★ Çıkar':'☆ Favori'
 $('favorites').replaceChildren()
 for(const color of favorites){
  const sw=document.createElement('button')
  sw.style.background=color;sw.title=color;sw.style.border='1px solid #9996'
  sw.onclick=()=>{chooseInk(color);$('palette').close()}
  $('favorites').append(sw)
 }
 if(!favorites.length)$('favorites').textContent='Sevdiğin bir rengi seçip ☆ Favori’ye dokun.'
}
function chooseInk(color){
 penColor=color;updatePalette();if(cur)style()
}
$('customPen').onclick=()=>{$('palette').showModal()}
$('paletteDone').onclick=()=>$('palette').close()
$('tint').oninput=e=>chooseInk(e.target.value)
$('star').onclick=()=>{
 const next=favorites.includes(penColor)?favorites.filter(x=>x!==penColor):[penColor,...favorites]
 try{localStorage.setItem('mira-favorites',JSON.stringify(next));favorites=next;updatePalette()}
 catch{alert('Favoriler kaydedilemedi.')}
}
updatePalette()
// Keep the PDF and finished strokes on the base canvas during pen motion.
const liveInk=document.createElement('canvas')
liveInk.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
$('stage').append(liveInk)
let inkFrame=0
function clearInk(){
 cancelAnimationFrame(inkFrame);inkFrame=0
 liveInk.getContext('2d').clearRect(0,0,liveInk.width,liveInk.height)
}
function queueInk(){
 if(!inkFrame)inkFrame=requestAnimationFrame(paintInk)
}
function paintInk(){
 inkFrame=0
 if(!activeStroke||!cur)return
 const {line,drawn=0}=activeStroke
 if(drawn===line.p.length)return
 const g=liveInk.getContext('2d'),d=Math.min(devicePixelRatio,2)
 g.save();g.scale(d,d);g.translate(camera.x,camera.y);g.scale(camera.z,camera.z)
 if(backdrop){
  g.beginPath();g.rect(0,0,1200,1200*backdrop.height/backdrop.width);g.clip()
 }
 brushStroke(g,{...line,p:line.p.slice(Math.max(0,drawn-1))})
 activeStroke.drawn=line.p.length
 g.restore()
}
$('sketch').insertAdjacentHTML('afterend','<button id="importPdf">PDF aç</button>')
const camera={x:0,y:0,z:1},fingers=new Map()
let page=1,backdrop=null,doc=null,renderJob=0,activeStroke=null,frame=0,pan=null,lastPen=-1000,autoFit=true
const on=id=>$(id).classList.contains('on')
const belongs=l=>(l.page||1)===page
function stroke(g,l){
 g.strokeStyle=g.fillStyle=penDisplay(g,l);g.lineCap=g.lineJoin='round'
 let prev=l.p[0]
 if(l.p.length>1&&l.p.every(p=>p[2]===prev[2])){
  g.lineWidth=Math.max(.2,l.w*(prev[2]??1));g.beginPath();g.moveTo(prev[0],prev[1])
  for(let i=1;i<l.p.length;i++)g.lineTo(l.p[i][0],l.p[i][1])
  g.stroke();return
 }
 for(const p of l.p){
  g.lineWidth=Math.max(.2,l.w*((p[2]??1)+(prev[2]??1))/2)
  g.beginPath();g.moveTo(prev[0],prev[1]);g.lineTo(p[0]+.01,p[1]);g.stroke();prev=p
 }
}
function bounds(lines){
 let a=Infinity,b=Infinity,r=-Infinity,d=-Infinity
 for(const l of lines)for(const [x,y] of l.p){a=Math.min(a,x);b=Math.min(b,y);r=Math.max(r,x);d=Math.max(d,y)}
 return a===Infinity?[0,0,1200,720]:[a-55,b-55,r-a+110,d-b+110]
}
function thumbnail(canvas,n){
 const lines=n.lines.filter(l=>(l.page||1)===(n.lines[0].page||1))
 const [x,y,w,h]=bounds(lines),zoom=Math.min(canvas.width/w,canvas.height/h)
 const g=canvas.getContext('2d')
 g.setTransform(zoom,0,0,zoom,(canvas.width-w*zoom)/2-x*zoom,(canvas.height-h*zoom)/2-y*zoom)
 lines.forEach(l=>brushStroke(g,l))
}
function fit(){
 if(!cur||!c.clientWidth)return
 if(!cur.pdf&&(!stage.classList.contains('ink')||!cur.lines.some(belongs)))return homeText()
 const [x,y,w,h]=cur.pdf?[0,0,1200,backdrop?1200*backdrop.height/backdrop.width:1600]:bounds(cur.lines.filter(belongs))
 const z=Math.min(c.clientWidth/w,c.clientHeight/h,2)
 Object.assign(camera,{z,x:(c.clientWidth-w*z)/2-x*z,y:(c.clientHeight-h*z)/2-y*z})
 autoFit=true;redraw()
}
function zoomAt(z,x,y,dx=0,dy=0){
 z=Math.min(12,Math.max(.015,z))
 camera.x=x+dx-(x-camera.x)*z/camera.z;camera.y=y+dy-(y-camera.y)*z/camera.z
 camera.z=z;autoFit=false;redraw()
}
function redraw(){if(!frame)frame=requestAnimationFrame(paintBoard)}
function paintBoard(){
 frame=0
 if(!cur||!c.clientWidth||!c.clientHeight)return
 const d=Math.min(devicePixelRatio,2),w=c.clientWidth,h=c.clientHeight
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 pagePosition()
 const g=c.getContext('2d'),{z}=camera,x=camera.x-textPane.scrollLeft,y=camera.y-textPane.scrollTop
 g.setTransform(d,0,0,d,0,0);g.fillStyle=cur.pdf?'#85888d':sheetColor(cur.color);g.fillRect(0,0,w,h)
 if(!cur.pdf)paperGrid(g,x,y,z,w,h)
 g.save();g.translate(x,y);g.scale(z,z)
 if(backdrop){
  let height=1200*backdrop.height/backdrop.width
  g.drawImage(backdrop,0,0,1200,height)
  g.beginPath();g.rect(0,0,1200,height);g.clip()
 }
 for(const l of cur.lines)if(belongs(l))brushStroke(g,l)
 if(liveInk.width!==c.width||liveInk.height!==c.height){liveInk.width=c.width;liveInk.height=c.height}
 clearInk()
 if(activeStroke){activeStroke.drawn=0;paintInk()}
 g.restore()
 $('fit').textContent=Math.round(z*100)+'% · Sığdır'
}
new ResizeObserver(()=>autoFit?fit():redraw()).observe(c)
function toggle(id){
 $(id).classList.toggle('on');$(id).setAttribute('aria-pressed',String(on(id)))
}
$('hand').onclick=()=>toggle('hand')
$('palm').onclick=()=>toggle('palm')
$('fit').onclick=fit
for(let [id,r] of [['more',1.35],['less',1/1.35]])$(id).onclick=()=>zoomAt(camera.z*r,c.clientWidth/2,c.clientHeight/2)
function draw(){inputMode(true)}
function startBoard(){
 page=1;autoFit=true;$('pdfInfo').hidden=!cur.pdf
 if(cur.pdf)loadPdf(cur)
 requestAnimationFrame(fit)
}
function stopBoard(){
 finishStroke();renderJob++;fingers.clear();pan=null;backdrop=null
 if(doc)doc.destroy()
 doc=null;stage.classList.remove('ink')
}
function xy(e){
 const r=c.getBoundingClientRect()
 return {x:e.clientX-r.left,y:e.clientY-r.top}
}
function sample(e){
 const {x,y}=xy(e),z=camera.z
 const sensitivity=Number($('pressure').value)*({brush:1.5,fountain:1.25,soft:.85}[$('brush').value]||1)
 const pressure=e.pointerType==='pen'?Math.max(.12,Math.min(2.8,1+(e.pressure*2-1)*sensitivity)):1
 const tilt=e.pointerType==='pen'&&['hb','soft','brush'].includes($('brush').value)?Math.min(1,Math.hypot(e.tiltX||0,e.tiltY||0)/75):0
 return [Math.round((x-camera.x)/z*10)/10,Math.round((y-camera.y)/z*10)/10,Math.round(pressure*(1+.75*tilt)*100)/100]
}
function gesture(){
 let [a,b=a]=fingers.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
}
function finishStroke(){
 if(activeStroke&&cur){
  const l=activeStroke.line;activeStroke=null
  if(l.tool==='magic')l.p=magicPath(l.p)
  rememberColor()
  mark('Kalem çizimi')
  cur.lines.push(l);redo=[];autoFit=false;sync();redraw()
 }
}
c.onpointerdown=e=>{
 if(!cur||cur.pdf&&!backdrop)return
 const finger=e.pointerType==='touch',pen=e.pointerType==='pen'
 if(finger&&((on('palm')&&!on('hand'))||activeStroke?.pen||performance.now()-lastPen<500||Math.max(e.width,e.height)>40))return
 if(pen){lastPen=performance.now();fingers.clear();pan=null;if(activeStroke&&!activeStroke.pen){activeStroke=null;clearInk()}}
 if(activeStroke?.pen)return
 c.setPointerCapture(e.pointerId)
 if(finger||on('hand')||e.button===1)fingers.set(e.pointerId,xy(e))
 if(fingers.size>1||on('hand')||e.button===1){
  activeStroke=null;pan=gesture();redraw();return
 }
 if(activeStroke)return
 const p=sample(e)
 if(backdrop&&(p[0]<0||p[0]>1200||p[1]<0||p[1]>1200*backdrop.height/backdrop.width))return
 if($('brush').value==='eraser'){eraseAt(e);return}
 activeStroke={id:e.pointerId,pen,line:{tool:$('brush').value,i:ink,color:penColor,w:+$('size').value*2,page,p:[p]}}
 queueInk()
}
c.onpointermove=e=>{
 if(e.pointerType==='pen')lastPen=performance.now()
 if(fingers.has(e.pointerId)){
  fingers.set(e.pointerId,xy(e))
  if(pan){
   let next=gesture()
   zoomAt(camera.z*next.d/pan.d,pan.x,pan.y,next.x-pan.x,next.y-pan.y);pan=next;return
  }
 }
 if(activeStroke?.id!==e.pointerId)return
 let samples=e.getCoalescedEvents?.()
 for(const p of samples?.length?samples:[e])activeStroke.line.p.push(sample(p))
 queueInk()
}
c.onpointerup=c.onlostpointercapture=c.onpointercancel=e=>{
 if(activeStroke?.id===e.pointerId){
  if(e.type==='pointercancel'){activeStroke=null;redraw()}else finishStroke()
 }
 fingers.delete(e.pointerId)
 pan=pan&&fingers.size?gesture():null
}
c.onwheel=e=>{e.preventDefault();const p=xy(e);zoomAt(camera.z*Math.exp(-e.deltaY*.0015),p.x,p.y)}
function historyMove(from,to){
 for(let i=from.length-1;i>=0;i--)if(belongs(from[i])){to.push(from.splice(i,1)[0]);redraw();sync();return}
}

async function openDocument(data){
 if(window.MiraAndroid&&!globalThis.pdfjsWorker)await import('./pdf/pdf.worker.min.mjs')
 const engine=await import('./pdf/pdf.min.mjs')
 engine.GlobalWorkerOptions.workerSrc=new URL('pdf/pdf.worker.min.mjs',location.href).href
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 return engine.getDocument({data:bytes,isEvalSupported:false,useWasm:false,useSystemFonts:true}).promise
}
async function loadPdf(n){
 const ticket=++renderJob
 $('pageNo').textContent='Açılıyor…'
 try{
  const d=await openDocument(n.pdf)
  if(ticket!==renderJob||cur!==n){d.destroy();return}
  doc=d;await goPage(1)
 }catch{if(cur===n)alert('PDF açılamadı. Şifresiz bir PDF seç ve WebView sürümünü kontrol et.')}
}
async function raster(d,no){
 const p=await d.getPage(no),v=p.getViewport({scale:1})
 const view=p.getViewport({scale:Math.min(1800/v.width,2400/v.height)})
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(view.width));canvas.height=Math.max(1,Math.round(view.height))
 await p.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
 return canvas
}
async function goPage(no){
 if(!doc||no<1||no>doc.numPages)return
 finishStroke()
 let ticket=++renderJob;page=no;backdrop=null;redraw()
 $('pageNo').textContent=no+' / '+doc.numPages
 $('prevPage').disabled=no===1;$('nextPage').disabled=no===doc.numPages
 try{
  let canvas=await raster(doc,no)
  if(ticket===renderJob){backdrop=canvas;fit()}
 }catch{if(ticket===renderJob)alert('Sayfa görüntülenemedi.')}
}
$('prevPage').onclick=()=>goPage(page-1)
$('nextPage').onclick=()=>goPage(page+1)
$('importPdf').onclick=()=>$('pdfFile').click()
$('pdfFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 if(file.size>12*1024*1024){alert('En fazla 12 MB boyutunda PDF seç.');return}
 $('importPdf').disabled=true
 try{
  let encoded=await new Promise((ok,fail)=>{
   let r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(file)
  })
  const d=await openDocument(encoded)
  let n=note(file.name.replace(/\.pdf$/i,''),'',db.folders[view]||'')
  n.pdf=encoded;n.pages=d.numPages;n.time=Date.now();await d.destroy()
  if(cur||$('pair').open)return
  db.notes.unshift(n);revise(n)
  if(!save()){db.notes.shift();save();throw Error()}
  openNote(n)
 }catch{alert('PDF eklenemedi. Şifreyi, dosya biçimini ve boş alanı kontrol et.')}
 finally{$('importPdf').disabled=false}
}
$('pdfOut').onclick=async()=>{
 if(!doc)return
 const n=cur,d=doc,button=$('pdfOut')
 button.disabled=true
 try{
  if(!window.PDFLib)await new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src='pdf/pdf-lib.min.js';s.onload=ok;s.onerror=fail;document.head.append(s)
  })
  const out=await PDFLib.PDFDocument.create()
  for(let i=1;i<=d.numPages;i++){
   if(cur!==n)return
   button.textContent=i+' / '+d.numPages
   const canvas=await raster(d,i),g=canvas.getContext('2d')
   g.scale(canvas.width/1200,canvas.width/1200)
   for(const l of n.lines)if((l.page||1)===i)brushStroke(g,l)
   const v=(await d.getPage(i)).getViewport({scale:1})
   const image=await out.embedJpg(canvas.toDataURL('image/jpeg',.9))
   out.addPage([v.width,v.height]).drawImage(image,{width:v.width,height:v.height})
   canvas.width=0
  }
  if(window.MiraAndroid){
   const data=await out.saveAsBase64()
   window.MiraAndroid.pdfStart()
   for(let i=0;i<data.length;i+=262144)window.MiraAndroid.pdfPart(data.slice(i,i+262144))
   window.MiraAndroid.pdfFinish()
  }else{
   let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([await out.save()],{type:'application/pdf'}))
   link.download=(n.title||'Mira')+' - notlar.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
 }catch{if(cur===n)alert('PDF dışa aktarılamadı. Daha küçük bir belge dene.')}
 finally{button.disabled=false;button.textContent='PDF kaydet'}
}
