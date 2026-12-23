const sealed=n=>Number.isFinite(n.unlock)&&n.unlock>Date.now()
function plainNote(n){
 if(sealed(n))return ''
 return [n,...n.extra||[]].map(p=>[text(p),...p.items.map(i=>i.t)].join('\n')).join('\n')
}
document.body.insertAdjacentHTML('beforeend',`<dialog id="lab"><div class="row spread"><h2 id="labName"></h2><button id="exitLab" aria-label="Kapat">✕</button></div><section id="activity"></section></dialog>`)
const lab=$('lab'),activity=$('activity')
const labStyle=document.createElement('style')
labStyle.textContent=`
#lab{width:min(650px,94vw);padding:22px;background:#fffefa}
#activity{overflow-wrap:anywhere;line-height:1.55}
#activity button{background:#efefed;margin:5px;padding:11px 15px;text-align:left}
#activity button.primary{background:#ffce61}
#activity input:not([type=range]),#activity textarea{background:#f3f3ef;border-radius:12px;padding:14px;display:block;margin:10px 0;width:100%;border:0;font:inherit}
#activity .option{width:98%;justify-content:start}
#activity .correct{background:#baeac9}#activity .wrong{background:#ffd8d0}
#galaxy{position:relative;height:345px;overflow:hidden;background:radial-gradient(circle at center,#33416d,#11172e);border-radius:20px;margin:12px 0}
#galaxy button{position:absolute;transform:translate(-50%,-50%);width:24%;text-overflow:ellipsis;white-space:nowrap;overflow:hidden;display:block;padding:9px;text-align:center;margin:0;background:#35456c;color:white;border:1px solid #98a6cc;font-size:13px}
#galaxy button:first-of-type{background:#ffd46a;color:#17182a}
#galaxy svg{width:100%;height:100%}
#garden{background:linear-gradient(#edf7ff,#f6ffdc 78%,#d7efae 78%);text-align:center;font-size:36px;padding:35px 10px 15px;border-radius:18px}
#clock{font-size:42px;font-variant-numeric:tabular-nums;text-align:center}
#explore button{padding:8px 10px;min-height:39px;margin:0}
aside{padding-top:18px}#add{margin:16px 0 10px}
#gardenClock{position:fixed;bottom:15px;right:20px;background:#243929;color:white;z-index:3}
`
document.head.append(labStyle)
$('exitLab').onclick=()=>lab.close()
function panel(name){
 $('labName').textContent=name;activity.replaceChildren()
 if(!lab.open)lab.showModal()
}
function element(tag,content='',parent=activity){
 let el=document.createElement(tag);el.textContent=content;parent.append(el);return el
}
function action(name,fn,cls='',parent=activity){
 let b=element('button',name,parent);b.className=cls;b.onclick=fn;return b
}
function jump(n){
 lab.close();side.classList.remove('open');openNote(n)
}
function eligible(){return db.notes.filter(n=>!n.trash&&!sealed(n))}
function docsForStudy(){
 return eligible().filter(n=>!n.unlock).sort((a,b)=>b.time-a.time).map(n=>({id:n.id,folder:n.folder,title:n.title||'Başlıksız',plain:plainNote(n)}))
}
function quiz(){
 panel('Mini bilgi yarışması')
 let quiz=makeQuiz(docsForStudy().filter(d=>d.plain.trim().length>12)),pos=0,score=0
 function show(){
  activity.replaceChildren()
  if(!quiz.length){element('p','Soru üretmek için önce bir notuna birkaç cümle yaz.');return}
  if(pos===quiz.length){
   element('h2',score+' / '+quiz.length+' doğru')
   action('Yeni tur',()=>window.startQuiz(),'primary');return
  }
  const q=quiz[pos]
  element('small','Soru '+(pos+1)+' / '+quiz.length+'   ·   '+score+' doğru')
  element('h3',q.prompt)
  for(const value of q.choices){
   const btn=action(value,()=>{
    for(let choice of activity.querySelectorAll('.option')){
     choice.disabled=true
     if(choice.textContent===q.answer)choice.classList.add('correct')
    }
    if(value===q.answer)score++
    else btn.classList.add('wrong')
    element('p',value===q.answer?'Doğru!':'Notundaki cevap: '+q.answer)
    action(++pos===quiz.length?'Sonucu gör':'Sonraki soru',show,'primary')
   },'option')
  }
 }
 show()
}
window.startQuiz=quiz
function universe(){
 panel('Bilgi evreni')
 const docs=docsForStudy()
 if(!docs.length){element('p','Önce birkaç not oluştur.');return}
 const pick=element('select')
 for(let d of docs)pick.add(new Option(d.title,d.id))
 const links=knowledgeEdges(docs.slice(0,60)),score=new Map()
 for(let e of links)for(let id of [e.a,e.b])score.set(id,(score.get(id)||0)+1)
 if(score.size)pick.value=[...score].sort((a,b)=>b[1]-a[1])[0][0]
 const graph=element('div');graph.id='galaxy'
 const details=element('section')
 function show(){
  graph.replaceChildren();details.replaceChildren()
  const center=docs.find(d=>d.id===pick.value)
  const links=[]
  for(const other of docs){
   if(other===center)continue
   let edge=knowledgeEdges([center,other])[0]
   if(edge)links.push({other,label:edge.label})
  }
  let nodes=links.slice(0,8)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  graph.append(svg)
  action(center.title,()=>jump(db.notes.find(n=>n.id===center.id)),'',graph)
  graph.lastChild.style.cssText='left:50%;top:50%'
  nodes.forEach(({other},j)=>{
   let angle=j*2*Math.PI/nodes.length-Math.PI/2
   const x=50+36*Math.cos(angle),y=50+39*Math.sin(angle)
   const line=document.createElementNS(svg.namespaceURI,'line')
   for(let [key,value] of Object.entries({x1:'50%',y1:'50%',x2:x+'%',y2:y+'%',stroke:'#acb9e1'}))line.setAttribute(key,value)
   svg.append(line)
   action(other.title,()=>{pick.value=other.id;show()},'',graph).style.cssText='left:'+x+'%;top:'+y+'%'
  })
  element('p',links.length?'Merkezdeki nota dokunarak aç veya bir komşusuna geç.':'Bağlantı için notlarında ortak kelimeler veya klasörler kullan. Merkeze dokunarak notu açabilirsin.',details)
  for(let {other,label} of links)action(other.title+' · '+label,()=>jump(db.notes.find(n=>n.id===other.id)),'option',details)
 }
 pick.onchange=show;show()
}
function letter(){
 panel('Geleceğe mektup')
 const title=element('input');title.placeholder='Zarfın başlığı'
 const body=element('textarea');body.placeholder='Sevgili gelecekteki ben…';body.rows=7
 element('label','Açılacağı tarih ve saat')
 const date=element('input');date.type='datetime-local'
 let tomorrow=new Date(Date.now()+86400000);date.value=new Date(tomorrow-tomorrow.getTimezoneOffset()*60000).toISOString().slice(0,16)
 element('p','Mira mektubu bu zamana kadar gizler. Kayıt ve yedek dosyalarında içerik şifrelenmez.')
 action('Zarfı kapat',()=>{
  const unlock=Date.parse(date.value)
  if(!body.value.trim()||!(unlock>Date.now()))return alert('Bir mektup yaz ve ileri bir tarih seç.')
  let n=note(title.value||'Geleceğe mektup',esc(body.value).replaceAll('\n','<br>'),'Kişisel',1)
  n.unlock=unlock;n.time=Date.now();revise(n);db.notes.unshift(n)
  if(!save()){db.notes.shift();alert('Mektup kaydedilemedi.');return}
  lab.close();view=-1;$('query').value='';paint()
 },'primary')
 for(const n of db.notes.filter(n=>n.unlock&&!n.trash))action((sealed(n)?'🔒 ':'✉ ')+n.title+' · '+new Date(n.unlock).toLocaleString('tr'),()=>jump(n),'option')
}
function memories(){
 panel('Geçmişten bugün')
 const now=new Date()
 const older=eligible().map(n=>({n,date:new Date(n.created||n.time)})).filter(({date})=>date.toDateString()!==now.toDateString()).sort((a,b)=>b.date-a.date)
 const matches=older.filter(({date})=>date.getDate()===now.getDate()&&date.getMonth()===now.getMonth())
 element('p',matches.length?'Önceki yıllarda bugün yazdıkların':older.length?'Bugünün yıl dönümü yok. Geçmişten son notların':'Henüz eski bir not yok.')
 for(const {date,n} of matches.length?matches:older.slice(0,8))action(date.toLocaleDateString('tr')+'  ·  '+(n.title||'Başlıksız'),()=>jump(n),'option')
}

const floating=action('',garden,'',document.body)
floating.id='gardenClock';floating.hidden=true
let minutes=25,remaining=minutes*60,deadline=0,ambience=null,sound='Sessiz'
const grown=()=>Number(localStorage.getItem('mira-minutes')||0)
function silence(){if(ambience)ambience.close();ambience=null}
function playScene(){
 silence();if(sound==='Sessiz'||!deadline)return
 const ac=ambience=new AudioContext()
 const data=ac.createBuffer(1,ac.sampleRate*5,ac.sampleRate)
 const a=data.getChannelData(0)
 for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1
 const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),volume=ac.createGain()
 src.buffer=data;src.loop=true
 filter.type='lowpass';filter.frequency.value={'Yağmur':4200,'Dalgalar':700,'Rüzgâr':280}[sound]
 volume.gain.value=.065
 if(sound!=='Yağmur'){
  const oscillator=ac.createOscillator(),gain=ac.createGain()
  oscillator.frequency.value=sound==='Dalgalar'?.13:.23;gain.gain.value=.04
  oscillator.connect(gain).connect(volume.gain);oscillator.start()
 }
 src.connect(filter).connect(volume).connect(ac.destination);src.start()
}
function stamp(){return [Math.floor(remaining/60),remaining%60].map(v=>String(v).padStart(2,'0')).join(':')}
function garden(){
 panel('Çalışma bahçesi')
 const count=grown()
 const plot=element('div','🌱'.repeat(1)+(' 🌿'.repeat(Math.min(5,Math.floor(count/5))))+(' 🌷'.repeat(Math.min(5,Math.floor(count/25))))+(' 🌳'.repeat(Math.min(3,Math.floor(count/60)))))
 plot.id='garden'
 element('p',count+' dakika tamamladın. İlk 5 dakikada filiz, 25 dakikada çiçek, 60 dakikada ağaç kazan.')
 element('div',stamp()).id='clock'
 for(let n of [1,5,15,25,45])action(n+' dk',()=>{if(!deadline){minutes=n;remaining=n*60;garden()}},minutes===n?'primary':'').disabled=!!deadline
 const sounds=element('div');element('span','Ortam sesi ',sounds)
 let pick=element('select','',sounds)
 for(const name of ['Sessiz','Yağmur','Dalgalar','Rüzgâr'])pick.add(new Option(name,name,false,name===sound))
 pick.onchange=()=>{sound=pick.value;playScene()}
 action(deadline?'Duraklat':remaining===minutes*60?'Odaklan':'Sürdür',()=>{
  if(deadline){deadline=0;silence();floating.hidden=true}
  else{deadline=Date.now()+remaining*1000;playScene();floating.hidden=false;floating.textContent='🌱 '+stamp()}
  garden()
 },'primary')
 action('Sıfırla',()=>{deadline=0;remaining=minutes*60;silence();floating.hidden=true;garden()})
 element('p','Sayaç çalışırken pencereyi kapatıp not alabilirsin. Oturum bitene kadar uygulamayı açık tut.')
}
setInterval(()=>{
 if(!deadline)return
 remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 if($('clock'))$('clock').textContent=stamp()
 floating.textContent='🌱 '+stamp()
 if(!remaining){
  deadline=0;silence();floating.hidden=true
  localStorage.setItem('mira-minutes',String(grown()+minutes))
  remaining=minutes*60;if(lab.open&&$('clock'))garden()
 }
},500)
const explore=document.createElement('nav')
explore.id='explore';$('bottom').before(explore)
element('h4','KEŞFET',explore)
for(const [name,fn] of [['✉  Geleceğe mektup',letter],['✧  Bilgi evreni',universe],['?  Mini yarışma',quiz],['☘  Çalışma bahçesi',garden],['◷  Geçmişten bugün',memories]]){
 action(name,()=>{side.classList.remove('open');fn()},'',explore)
}
