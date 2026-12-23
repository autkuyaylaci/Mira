let recorder=null,starting=false,recordingAt=0,clip=null,recordTimer,recordNote=null
function recordBusy(){return !!recorder||starting}
function showClips(){
 $('audioList').hidden=!cur?.clips?.length
 $('audioList').textContent='▶ '+(cur?.clips?.length||0)
}
function resetAudio(){
 clearInterval(recordTimer);$('mic').classList.remove('recording');$('mic').textContent='● Ses'
 recorder=null;starting=false;clip=null;recordNote=null
}
function stopRecording(){if(recorder?.state==='recording')recorder.stop()}
function clockText(sec){return Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')}
function mark(label){
 if(!clip||recorder?.state!=='recording')return
 const t=(Date.now()-recordingAt)/1000
 const last=clip.marks.at(-1)
 if(last&&last.page===page&&t-last.t<3){last.label=label;return}
 clip.marks.push({page,t,label})
}
$('body').addEventListener('input',()=>{
 const selection=getSelection(),source=selection.anchorNode
 const part=source?.nodeType===3?source.textContent.slice(0,selection.anchorOffset):$('body').innerText
 mark(part.slice(-65)||'Metin')
})
$('tasks').addEventListener('input',e=>mark(e.target.value.slice(0,65)))
$('mic').onclick=async()=>{
 if(recordBusy()){stopRecording();return}
 if(!confirm('Mikrofon kaydı bu nota eklenir ve notla birlikte yedeklenir veya eşitlenir. Kayıttan önce katılımcılardan izin al. Başlatılsın mı?'))return
 starting=true
 let stream
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  const chunks=[]
  const media=recorder=new MediaRecorder(stream,{audioBitsPerSecond:32000})
  recordNote=cur;clip={marks:[],created:Date.now()}
  media.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  media.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop());clearInterval(recordTimer)
   try{
    if(!chunks.length)throw Error()
    clip.src=await new Promise((ok,fail)=>{
     const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail
     reader.readAsDataURL(new Blob(chunks,{type:media.mimeType||'audio/webm'}))
    })
    ;(recordNote.clips??=[]).push(clip);revise(recordNote)
    if(!save())throw Error()
   }catch{alert('Ses kaydı kaydedilemedi. Depolama alanını kontrol et.')}
   finally{resetAudio();showClips()}
  }
  media.start(250);recordingAt=Date.now();starting=false
  $('mic').classList.add('recording');$('mic').textContent='■ 0:00'
  recordTimer=setInterval(()=>{
   const t=(Date.now()-recordingAt)/1000
   $('mic').textContent='■ '+clockText(t)
   if(t>=900)stopRecording()
  },400)
 }catch{stream?.getTracks().forEach(t=>t.stop());resetAudio();alert('Mikrofon açılamadı. İzinleri ve cihaz desteğini kontrol et.')}
}
$('audioList').onclick=()=>{
 panel('Sesli notlar')
 for(const [i,k] of cur.clips.entries()){
  element('h3',new Date(k.created).toLocaleString('tr'))
  const player=element('audio')
  player.controls=true;player.src=k.src;player.style.width='100%'
  for(const m of k.marks)action(clockText(m.t)+' · s. '+m.page+' · '+m.label,()=>{
   if(cur.pdf)goPage(m.page);else turn(m.page)
   player.currentTime=Math.max(0,m.t-1);player.play().catch(()=>alert('Kayıt oynatılamadı.'))
  },'option')
  action('Kaydı sil',()=>{if(confirm('Bu ses kaydı silinsin mi?')){cur.clips.splice(i,1);sync();showClips();lab.close()}})
 }
}
lab.addEventListener('close',()=>activity.querySelectorAll('audio').forEach(el=>el.pause()))
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRecording()})
