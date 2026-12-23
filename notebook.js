const stage=$('stage'),textPane=document.createElement('div'),paperText=document.createElement('div')
textPane.id='textPane';paperText.id='paperText'
paperText.append($('body'),$('tasks'));textPane.append(paperText);stage.append(textPane)
const head=document.querySelector('#paper header')
head.insertBefore($('title'),$('where'))
$('wide').hidden=true
$('draw').hidden=true
$('drawing').insertAdjacentHTML('afterbegin',`<div id="bookNav">
<button id="typing">⌨ Yaz</button><button id="inking">✎ Kalem</button>
<button id="backPg" aria-label="Önceki sayfa">‹</button><select id="pages" aria-label="Sayfa"></select><button id="forwardPg" aria-label="Sonraki sayfa">›</button>
<button id="insertPg">＋ Sayfa</button><select id="manage"><option value="">Sayfa ayarları</option><option value="blank">Boş</option><option value="dots">Noktalı</option><option value="grid">Kareli</option><option value="lined">Çizgili</option><option value="copy">Çoğalt</option><option value="left">Öne taşı</option><option value="right">Arkaya taşı</option><option value="delete">Sayfayı sil</option></select>
<button id="mic">● Ses</button><button id="audioList" hidden>Kayıtlar</button></div>`)
$('bookNav').after($('tools'))
$('pens').insertAdjacentHTML('afterbegin',`<select id="brush" aria-label="Kalem türü"><option value="ink">Tükenmez</option><option value="hb">HB kurşun</option><option value="soft">4B kurşun</option><option value="fountain">Dolma kalem</option><option value="highlight">Fosforlu</option><option value="brush">Fırça</option><option value="calligraphy">Kaligrafi</option><option value="magic">✧ Sihirli</option><option value="eraser">Silgi</option></select>`)
const layout=document.createElement('style')
layout.textContent=`
#dialog{width:100%;max-width:100%;height:100dvh;max-height:100dvh;border-radius:0;overflow:hidden}
#tools button.swatch{min-height:24px;height:24px;width:24px;padding:0}
#paper{height:100%;max-height:none}
#paper header{padding:6px 14px;flex-wrap:nowrap;background:#ffffff88;gap:5px}
#title{flex:3;margin:0;font-size:21px;min-width:65px}
#paper .sheet{display:flex;flex:1;min-height:0;padding:0;overflow:hidden}
#drawing{display:flex;flex-direction:column;width:100%;min-height:0;padding:0 10px 5px}
#stage{flex:1;height:auto;min-height:0;border-radius:10px;isolation:isolate}
#bookNav,#pens,#tools,#boardBar{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow-x:auto;flex-shrink:0;justify-content:flex-start;padding:4px 6px;scrollbar-width:thin;max-width:100%}
#bookNav>*,#boardBar>*,#tools>*,#pens>*{flex-shrink:0;white-space:nowrap}
#bookNav button,#bookNav select,#boardBar button,#tools button{font-size:14px;min-height:36px;padding:7px 10px}
#bookNav .on{background:#2d3543;color:white}
body #pens{flex-wrap:nowrap;justify-content:flex-start;align-self:center;margin:3px auto}
#boardBar{width:fit-content;align-self:center}#tools{border:0}
#textPane{position:absolute;inset:0;overflow:auto;overflow-x:hidden;scrollbar-width:none;touch-action:pan-y;overscroll-behavior:contain}
#textPane::-webkit-scrollbar{display:none}
#paperText{position:absolute;top:0;left:0;transform-origin:top left;width:1000px;min-height:100%;padding:28px 44px;overflow-wrap:anywhere}
#paperText #body{font-size:24px;line-height:40px;min-height:125px;white-space:pre-wrap}
#paperText #body:empty:before{content:"Buraya yaz veya Kalem’e dokun…"}
#paperText .todo input[type=text]{font-size:23px}
#paperText #tasks:empty{display:none}
#paperText #body:last-child{min-height:100%}
#stage.ink #textPane{pointer-events:none;overflow:hidden;user-select:none}
#stage.ink #body:empty:before{content:""}
#mic.recording{background:#b53434;color:white}
#paper .foot{padding:5px 14px}
@media(max-width:640px){#title{font-size:16px}#paper header{padding:2px;gap:0}#paper header button{min-width:32px;padding:6px}#where{max-width:80px}#drawing{padding:0 3px}#bookNav button,#bookNav select{padding:5px;min-width:32px}#paper .foot{font-size:11px}}
`
document.head.append(layout)
function sheetData(){return cur.pdf||page===1?cur:cur.extra[page-2]}
function leaf(n){return {body:n.body,items:n.items,ruling:n.ruling||'blank'}}
function totalPages(){return 1+(cur.extra?.length||0)}
function refreshPages(){
 $('pages').replaceChildren(...Array.from({length:totalPages()},(_,i)=>new Option((i+1)+' / '+totalPages(),i+1,false,i===page-1)))
 $('backPg').disabled=page===1;$('forwardPg').disabled=page===totalPages()
 $('manage').value=''
 if($('example'))$('example').hidden=page!==1
}
function pagePosition(){
 if(!cur||cur.pdf)return
 const {x,y,z}=camera
 paperText.style.transform='translate('+x+'px,'+y+'px) scale('+z+')'
}
function homeText(){
 Object.assign(camera,{x:0,y:0,z:stage.clientWidth/1000||1})
 textPane.scrollTop=0;textPane.scrollLeft=0
 autoFit=true;pagePosition();redraw()
}
function inputMode(pen,focus=true){
 pen=!!pen||!!cur.pdf
 if(pen){
  document.activeElement.blur();autoFit=!!cur.pdf
  camera.y-=textPane.scrollTop;camera.x-=textPane.scrollLeft
  textPane.scrollTop=0;textPane.scrollLeft=0
 }else{
  let offset=-camera.y
  if(stage.classList.contains('ink')){homeText();textPane.scrollTop=Math.max(0,offset)}
 }
 stage.classList.toggle('ink',pen)
 $('inking').classList.toggle('on',pen);$('typing').classList.toggle('on',!pen)
 $('pens').hidden=$('boardBar').hidden=!pen;$('tools').hidden=pen
 if(!pen&&focus)$('body').focus({preventScroll:true})
 pagePosition();redraw()
}
$('typing').onclick=()=>inputMode(false)
$('inking').onclick=()=>inputMode(true)
textPane.onscroll=()=>{if(!stage.classList.contains('ink'))redraw()}
textPane.onclick=e=>{if(e.target===textPane||e.target===paperText)$('body').focus({preventScroll:true})}
function beginBook(mode){
 drawing.hidden=false
 for(let id of ['typing','pages','insertPg','backPg','forwardPg','manage'])$(id).hidden=!!cur.pdf
 if($('example'))paperText.append($('example'))
 refreshPages();homeText()
 inputMode(mode==='draw'||cur.pdf,false)
 if(!cur.pdf&&mode!=='draw')$('body').focus({preventScroll:true})
 if(!cur.pdf&&cur.lines.length&&!plainNote(cur).trim()&&mode!=='task'){inputMode(true);fit()}
 showClips()
}
function turn(num){
 if(!cur||cur.pdf||num<1||num>totalPages())return
 finishStroke();page=num;redo=[]
 $('body').innerHTML=sheetData().body;tasks();refreshPages();homeText()
 $('words').textContent=($('body').innerText.match(/\S+/g)||[]).length+' kelime'
 if(!stage.classList.contains('ink'))$('body').focus({preventScroll:true})
}
function changePages(action){
 if(!action||cur.pdf)return
 finishStroke()
 const leaves=[leaf(cur),...(cur.extra||[])],i=page-1
 const order=leaves.map((_,i)=>i+1)
 let next=page
 if(action==='new'||action==='copy'){
  const copy=action==='copy'
  leaves.splice(page,0,copy?JSON.parse(JSON.stringify(leaves[i])):{body:'',items:[],ruling:leaves[i].ruling})
  order.splice(page,0,0);next++
  if(copy)cur.lines.push(...cur.lines.filter(belongs).map(l=>({...l,page:0})))
 }else if(action==='delete'){
  if(leaves.length===1||!confirm('Bu sayfa ve üzerindeki çizimler silinsin mi?')){refreshPages();return}
  leaves.splice(i,1);order.splice(i,1);next=Math.min(page,leaves.length)
 }else if(action==='left'||action==='right'){
  const j=i+(action==='left'?-1:1)
  if(!leaves[j]){refreshPages();return}
  for(let list of [leaves,order])[list[i],list[j]]=[list[j],list[i]]
  next=j+1
 }else leaves[i].ruling=action
 const map=new Map(order.map((v,k)=>[v,k+1]))
 cur.lines=cur.lines.filter(l=>map.has(l.page??1)).map(l=>({...l,page:map.get(l.page??1)}))
 for(let clip of cur.clips||[])for(let m of clip.marks)m.page=map.get(m.page)||next
 Object.assign(cur,leaves.shift());cur.extra=leaves
 turn(next);sync()
}
$('insertPg').onclick=()=>changePages('new')
$('manage').onchange=e=>changePages(e.target.value)
$('backPg').onclick=()=>turn(page-1)
$('forwardPg').onclick=()=>turn(page+1)
$('pages').onchange=e=>turn(+e.target.value)
function paperGrid(g,x,y,z,w,h){
 const rule=sheetData().ruling||'blank'
 if(rule==='blank')return
 const gap=40*z
 if(gap<6)return
 g.fillStyle='#8491a740'
 for(let j=(y+61*z)%gap;j<h;j+=gap){
  if(rule==='dots'){for(let i=x%gap;i<w;i+=gap)g.fillRect(i,j,2,2)}
  else g.fillRect(0,j,w,1)
 }
 if(rule==='grid')for(let i=x%gap;i<w;i+=gap)g.fillRect(i,0,1,h)
}
function magicPath(points){
 if(points.length<2)return points
 const [bx,by,bw,bh]=bounds([{p:points}]),x=bx+55,y=by+55,w=bw-110,h=bh-110
 const [a,b]=points[0],[u,v]=points.at(-1),span=Math.hypot(w,h)
 const distance=Math.hypot(u-a,v-b)
 if(span<3)return points
 if(distance>span*.78&&points.every(([i,j])=>Math.abs((i-a)*(v-b)-(j-b)*(u-a))<span*span*.09)){
  return [[a,b],[Math.abs(u-a)<span*.1?a:u,Math.abs(v-b)<span*.1?b:v]]
 }
 if(distance>span*.3||Math.min(w,h)<3)return points
 const normalized=points.map(([i,j])=>[(i-x)/w,(j-y)/h])
 const corners=[[0,0],[1,0],[1,1],[0,1]]
 if(corners.every(([i,j])=>normalized.some(([a,b])=>Math.hypot(i-a,j-b)<.12))){
  return [...corners,[0,0]].map(([i,j])=>[x+i*w,y+j*h])
 }
 if(normalized.every(([i,j])=>Math.abs(Math.hypot(i-.5,j-.5)-.5)<.2)){
  return Array.from({length:81},(_,i)=>[x+w*(1+Math.cos(i*Math.PI/40))/2,y+h*(1+Math.sin(i*Math.PI/40))/2])
 }
 return points
}
function penDisplay(g,l){
 const color=hex(l.color)?l.color:inks[l.i]
 if(!document.documentElement.hasAttribute('data-dark')||cur?.pdf||!g.canvas.isConnected)return color
 return color===inks[0]?'#edf1f6':color
}
function brushStroke(g,l){
 g.save()
 const scale={soft:1.55,hb:.6,highlight:5,brush:2.1,calligraphy:1.7,fountain:1.15}[l.tool]||1
 if(l.tool==='highlight')g.globalAlpha=.33
 if(l.tool==='hb'||l.tool==='soft')g.globalAlpha=l.tool==='hb'?.62:.78
 const p=l.tool==='highlight'?l.p.map(([x,y])=>[x,y]):l.p
 if(l.tool==='calligraphy'){
  const width=l.w*scale
  g.fillStyle=penDisplay(g,l)
  for(let i=1;i<p.length;i++){
   const [a,b,f=1]=p[i-1],[x,y,t=1]=p[i]
   g.beginPath();g.moveTo(a-width*f,b+width*f*.6);g.lineTo(a+width*f,b-width*f*.6)
   g.lineTo(x+width*t,y-width*t*.6);g.lineTo(x-width*t,y+width*t*.6);g.fill()
  }
 }else stroke(g,{...l,w:l.w*scale,p})
 g.restore()
}
function loadChoices(key){
 try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}
}
const recentColors=loadChoices('mira-recent'),presets=loadChoices('mira-brushes')
$('sliders').insertAdjacentHTML('afterend','<div id="recentRow"></div><div class="row"><select id="presetList" class="grow"></select><button id="keepBrush">☆ Kalemi kaydet</button></div>')
function recentList(){
 const host=$('recentRow')
 host.replaceChildren()
 if(recentColors.length)host.append('Son renkler ')
 for(let color of recentColors){
  let b=document.createElement('button');b.style.cssText='min-width:26px;min-height:26px;margin:3px;border:1px solid #9996;background:'+color
  b.title=color;b.onclick=()=>chooseInk(color);host.append(b)
 }
 $('presetList').replaceChildren(new Option('Kalemlerim',''),...presets.map((p,i)=>new Option(p.name+' · '+p.size+' · '+p.color,i)))
}
function rememberColor(){
 if(recentColors[0]===penColor)return
 let i=recentColors.indexOf(penColor)
 if(i>=0)recentColors.splice(i,1)
 recentColors.unshift(penColor);recentColors.splice(6)
 try{localStorage.setItem('mira-recent',JSON.stringify(recentColors))}catch{}
 recentList()
}
$('keepBrush').onclick=()=>{
 const p={name:$('brush').selectedOptions[0].textContent,tool:$('brush').value,size:$('size').value,pressure:$('pressure').value,color:penColor}
 if(!presets.some(x=>JSON.stringify(x)===JSON.stringify(p)))presets.unshift(p)
 localStorage.setItem('mira-brushes',JSON.stringify(presets));recentList()
 $('presetList').value=presets.findIndex(x=>JSON.stringify(x)===JSON.stringify(p))
}
$('presetList').onchange=e=>{
 const p=presets[e.target.value];if(!p)return
 $('brush').value=p.tool;$('size').value=p.size;$('pressure').value=p.pressure
 chooseInk(p.color);$('palette').close()
}
recentList()
function eraseAt(e){
 const [x,y]=sample(e)
 for(let i=cur.lines.length-1;i>=0;i--){
  const l=cur.lines[i]
  if(!belongs(l))continue
  if(l.p.some(([a,b],j)=>{
   let [u,v]=l.p[j-1]||[a,b],dx=a-u,dy=b-v
   let t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
   return Math.hypot(x-u-t*dx,y-v-t*dy)<14/camera.z+l.w/2
  })){redo.push(cur.lines.splice(i,1)[0]);sync();redraw();return}
 }
}
