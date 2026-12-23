(async()=>{
 function expect(condition,msg){if(!condition)throw Error(msg)}
 try{
  for(let mode of ['black','slate','light','auto']){
   $('theme').value=mode;$('theme').onchange()
   if(mode!=='auto')expect((document.documentElement.dataset.dark||'light')===mode,'theme '+mode)
  }
  openNote(null,'draw')
  $('customPen').click();chooseInk('#bc22aa');$('star').click()
  expect(favorites.includes('#bc22aa'),'favorite')
  $('favorites').firstChild.click()
  $('title').value='İstanbul'
  c.setPointerCapture=()=>{}
  fit()
  const event=(id,type,x,pressure=.2)=>({pointerId:id,pointerType:type,clientX:x,clientY:122,pressure})
  c.onpointerdown(event(1,'pen',25))
  await new Promise(requestAnimationFrame)
  expect(activeStroke.drawn===1,'first ink frame')
  let basePainted=false
  const drawBase=paintBoard
  paintBoard=()=>{basePainted=true;drawBase()}
  c.onpointerdown(event(2,'touch',60))
  c.onpointermove(event(1,'pen',55,.9))
  await new Promise(requestAnimationFrame)
  expect(activeStroke.drawn===2&&!basePainted,'incremental ink')
  paintBoard=drawBase
  c.onpointerup(event(1,'pen',55))
  expect(cur.lines.length===1&&cur.lines[0].color==='#bc22aa'&&cur.lines[0].p[0][2]<cur.lines[0].p[1][2],'pressure')
  toggle('palm')
  c.onpointerdown(event(4,'touch',60))
  expect(!activeStroke,'touch')
  toggle('palm')
  const before=camera.x
  toggle('hand');c.onpointerdown(event(3,'mouse',22))
  c.onpointermove(event(3,'mouse',2222))
  c.onpointerup(event(3,'mouse',2222));toggle('hand')
  expect(camera.x-before>1900,'unbounded')
  $('undo').click();expect(!cur.lines.length,'undo')
  $('redo').click();expect(cur.lines.length===1,'redo')
  closeNote()
  const snap=()=>validate(JSON.parse(store.getItem(key)))
  let a=snap(),b=snap()
  expect(a.notes[0].title==='İstanbul'&&a.notes[0].lines[0].p[1][2]>1,'read')
  a.notes[0].title='A';a.notes[0].rev['1-2']=1
  b.notes[0].title='B';b.notes[0].rev['2-1']=1
  let result=combine(a,b)
  expect(result.conflicts===1&&result.result.notes.length===b.notes.length+1,'conflict')
  expect(combine(result.result,b).conflicts===0,'converge')
  const packet=JSON.parse(serializeShared(result.result))
  const again=combine(validate(packet.data),result.result)
  expect(again.conflicts===0&&serializeShared(again.result)===serializeShared(result.result),'file sync')
  eraseNote(a,a.notes[0])
  expect(combine(a,snap()).result.notes.length===a.notes.length,'delete')
  openNote(null)
  expect(!stage.classList.contains('ink')&&document.activeElement===$('body'),'writing at top')
  $('body').textContent='Birinci sayfa';sync()
  changePages('new')
  expect(page===2&&!$('body').textContent,'new page')
  $('body').textContent='İkinci sayfa';sync()
  cur.lines.push({i:1,w:3,page:2,p:[[10,10],[50,50]]})
  changePages('copy');changePages('left')
  expect(page===2&&cur.lines.length===2&&totalPages()===3,'copy page')
  changePages('grid');turn(1)
  expect($('body').textContent==='Birinci sayfa','switch page')
  closeNote()
  const saved=snap().notes[0]
  expect(saved.extra[0].ruling==='grid'&&plainNote(saved).includes('İkinci'),'stored pages')
  expect(magicPath([[0,0],[30,1],[45,1]]).length===2,'line')
  expect(magicPath([[0,0],[50,0],[50,50],[0,50],[1,0]]).length===5,'rectangle')
  expect(magicPath(Array.from({length:41},(_,j)=>[Math.cos(j*.157)*40,Math.sin(j*.157)*40])).length===81,'ellipse')
  let secret=note('Zarf','Gizli metin');secret.unlock=Date.now()+300000
  expect(sealed(secret)&&!plainNote(secret),'letter')
  for(const fn of [letter,quiz,garden,memories,universe]){
   fn();expect(lab.open&&activity.childElementCount>0,'lab '+fn.name);lab.close()
  }
  expect(makeQuiz(docsForStudy()).length>0&&knowledgeEdges(docsForStudy()).length>0,'neon')
  openNote(null)
  const ac=new AudioContext(),tone=ac.createOscillator(),destination=ac.createMediaStreamDestination()
  tone.connect(destination);tone.start()
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>destination.stream})
  window.confirm=()=>true
  await $('mic').onclick()
  expect(recorder?.state==='recording','start '+window.report)
  await new Promise(ok=>setTimeout(ok,1250))
  mark('Test işareti')
  stopRecording()
  for(let i=0;i<50&&recordBusy();i++)await new Promise(ok=>setTimeout(ok,50))
  expect(cur.clips?.[0]?.marks[0]?.label==='Test işareti'&&cur.clips[0].src.length>200,'audio marks '+ac.state+' '+cur.clips?.[0]?.src?.length+' '+window.report)
  tone.stop();ac.close()
  $('audioList').click();expect(activity.querySelector('audio'),'audio player');lab.close()
  closeNote()
  expect(snap().notes[0].clips.length===1,'audio persistence')
  await import('./pdf/pdf-lib.min.js')
  let sample=await PDFLib.PDFDocument.create()
  sample.addPage([200,300]).drawText('Test')
  sample.addPage([300,200])
  let n=note('Test PDF');n.pdf=await sample.saveAsBase64();n.pages=2
  await import('./pdf/pdf.worker.min.mjs')
  const pdf=await openDocument(n.pdf)
  expect(pdf.numPages===2,'pdf count')
  const pic=await raster(pdf,1)
  expect(pic.width>0,'pdf render')
  pdf.destroy()
  n.lines=[{w:5,i:2,p:[[20,35,1],[250,180,.4]],page:2}]
  db.notes.unshift(n);openNote(n)
  for(let i=0;i<100&&!backdrop;i++)await new Promise(ok=>setTimeout(ok,40))
  expect(backdrop&&doc,'open')
  await goPage(2)
  expect(backdrop.width>backdrop.height,'turn')
  let output
  const make=URL.createObjectURL
  URL.createObjectURL=function(data){if(data.type==='application/pdf')output=data;return make.call(this,data)}
  HTMLAnchorElement.prototype.click=()=>{}
  await $('pdfOut').onclick()
  expect(output&&(await PDFLib.PDFDocument.load(await output.arrayBuffer())).getPageCount()===2,'export')
  closeNote()
  window.report='passed'
 }catch(e){window.report=String(e)+' '+e.stack}
})()
