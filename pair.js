let timer=0
const tablet=!!window.MiraAndroid
function pairOpen(){return $('pair').open}
function endPair(){
 if(picking)stopShared('Seçim iptal edildi.')
 clearInterval(timer)
 if(native)native.disconnect()
 $('pairCode').value=''
 $('pair').close()
}
$('pairEnd').onclick=endPair
$('pair').oncancel=e=>{e.preventDefault();endPair()}
$('pairFields').hidden=tablet
const pairButton=document.createElement('button')
pairButton.innerHTML=icon('redo')+'Cihazları eşitle'
pairButton.hidden=!native
$('bottom').prepend(pairButton)
pairButton.onclick=()=>{
 side.classList.remove('open')
 $('pairState').textContent=tablet?'Bağlantıyı başlat ve Windows’ta Cihazları eşitle menüsünü aç.':'Önce tablette bağlantıyı başlat. Ardından adresi ve kodu gir.'
 $('pairStart').textContent=tablet?'Bağlantıyı başlat':'Eşitle'
 $('pairStart').disabled=false
 $('pair').showModal()
}
$('pairStart').onclick=()=>{
 if(linked||picking)stopShared('Ortak dosya bağlantısı kapatıldı.')
 const state=$('pairState'),pin=$('pairCode').value,ip=$('ip').value.trim()
 if(!tablet&&(!/^\d{8}$/.test(pin)||!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip))){
  state.textContent='Tablette görünen IP adresini ve 8 haneli kodu gir.';return
 }
 if(!save()){state.textContent='Önce yerel kayıt hatasını düzelt.';return}
 $('pairStart').disabled=true
 function finish(message){
  clearInterval(timer);native.disconnect();$('pairCode').value=''
  state.textContent=message;$('pairStart').disabled=false
 }
 try{
  if(tablet)native.share(JSON.stringify(db))
  else native.join(ip,pin,JSON.stringify(db))
  timer=setInterval(()=>{
   try{
    const status=native.progress()
    if(status==='OK'){
     const peer=validate(JSON.parse(native.incoming()))
     const {result,conflicts}=combine(db,peer)
     store.setItem(key,JSON.stringify(result))
     db=result;dirty=false;view=-1;paint()
     finish('Eşitleme tamamlandı · '+db.notes.length+' not.'+(conflicts?' İki cihazda değiştirilen '+conflicts+' notun diğer sürümü de saklandı.':''))
    }else if(status.startsWith('Bağlantı kurulamadı')||status.startsWith('Bağlantı süresi')||status.startsWith('Eşitleme sınırı'))finish(status)
    else state.textContent=status
   }catch{finish('Veri birleştirilemedi. İki cihazda da sonucu kontrol et.')}
  },450)
 }catch{finish('Eşitleme başlatılamadı.')}
}
let linked=false,picking=false,checkTimer=0
function stopShared(message){
 clearTimeout(checkTimer);linked=picking=false
 native.dropShared()
 $('linkShared').textContent='Dosya seç'
 $('fileState').textContent=message
 pairButton.innerHTML=icon('redo')+'Cihazları eşitle'
}
function serializeShared(data){
 const json=JSON.stringify({miraSync:1,data})
 if(new Blob([json]).size>33554432)throw Error('Eşitleme sınırı 32 MB.')
 return json
}
function pollShared(){
 if(!linked&&!picking)return
 if(cur||document.hidden){checkTimer=setTimeout(pollShared,2500);return}
 try{
  const raw=native.readShared()
  if(raw==='?'){checkTimer=setTimeout(pollShared,800);return}
  if(!raw){stopShared('Dosya seçilmedi.');return}
  const packet=JSON.parse(raw)
  if(packet.miraSync!==1)throw Error()
  const peer=validate(packet.data)
  const {result,conflicts}=combine(peer,db)
  const next=serializeShared(result)
  if(next!==serializeShared(db)){
   store.setItem(key,JSON.stringify(result));db=result;dirty=false;view=-1;paint()
  }
  if(next!==raw&&!native.writeShared(next))throw Error()
  picking=false;linked=true
  $('linkShared').textContent='Bağlantıyı kes'
  $('fileState').textContent='Eşitlendi · '+new Date().toLocaleTimeString('tr')+(conflicts?' · Diğer sürümler korundu.':'')
  pairButton.innerHTML=icon('check')+'Dosya bağlı'
  checkTimer=setTimeout(pollShared,20000)
 }catch{
  stopShared('Dosya işlenemedi. Son değişiklikleri ve dosyanın yazılabilir olduğunu kontrol et. Sınır 32 MB.')
  pairButton.innerHTML=icon('redo')+'Eşitleme durdu'
 }
}
$('linkShared').onclick=()=>{
 if(linked||picking){stopShared('Bağlantı kapatıldı.');return}
 if(timer&&$('pairStart').disabled)return
 picking=true;native.chooseShared();$('linkShared').textContent='İptal'
 checkTimer=setTimeout(pollShared,500)
}
$('makeShared').onclick=()=>{
 try{
  const json=serializeShared(db)
  if(tablet)native.backup(json)
  else{
   const a=document.createElement('a')
   a.download='Mira-Sync.json'
   a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  $('fileState').textContent='Kaydettikten sonra her iki cihazda da aynı dosyayı seç.'
 }catch{$('fileState').textContent='Dosya oluşturulamadı. Sınır 32 MB.'}
}
