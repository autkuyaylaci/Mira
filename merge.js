// Each editing session contributes a counter. Copies inherit their causal history.
const writer=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
function initializeVersions(data){
 if(!Array.isArray(data.removed))data.removed=[]
 const seen=new Set()
 for(const n of [...data.notes,...data.removed]){
  if(typeof n.id!=='string'||seen.has(n.id))throw Error('Yinelenen kimlik')
  seen.add(n.id)
  if(!n.rev)n.rev={legacy:Math.max(0,Math.floor(n.time||0))}
  if(typeof n.rev!=='object'||Array.isArray(n.rev)||!Object.entries(n.rev).every(([k,v])=>/^(legacy|[0-9-]+)$/.test(k)&&Number.isSafeInteger(v)&&v>=0))throw Error('Sürüm geçersiz')
 }
}
function revise(n){
 if(!n.rev)n.rev={}
 n.rev[writer]=(n.rev[writer]||0)+1
}
function eraseNote(d,n){
 revise(n)
 d.removed.push({id:n.id,rev:n.rev})
 d.notes=d.notes.filter(x=>x!==n)
}
function combine(a,b){
 initializeVersions(a);initializeVersions(b)
 const result={notes:[],removed:[],folders:[...new Set([...a.folders,...b.folders])]}
 let conflicts=0
 const entries=d=>new Map([...d.notes,...d.removed.map(({id,rev})=>({id,rev}))].map(n=>[n.id,n]))
 const left=entries(a),right=entries(b)
 const merged=new Map(),copies=[]
 for(const id of new Set([...left.keys(),...right.keys()])){
  let n=left.get(id),m=right.get(id)
  if(!n||!m){merged.set(id,n||m);continue}
  const keys=[...new Set([...Object.keys(n.rev),...Object.keys(m.rev)])].sort()
  const newer=(u,v)=>keys.some(k=>(u.rev[k]||0)>(v.rev[k]||0))
  let x=newer(n,m),y=newer(m,n)
  if(!x||!y){merged.set(id,y?m:n);continue}
  // Concurrent updates are ordered identically on both devices.
  const diff=keys.find(k=>n.rev[k]!==m.rev[k])
  if((n.rev[diff]||0)<(m.rev[diff]||0))[n,m]=[m,n]
  const rev=Object.fromEntries(keys.map(k=>[k,Math.max(n.rev[k]||0,m.rev[k]||0)]))
  if(n.title===undefined||m.title===undefined){
   if(n.title===undefined&&m.title!==undefined)n=m
  }else if(JSON.stringify({...n,time:0,rev:null})!==JSON.stringify({...m,time:0,rev:null})){
   copies.push({...m,id:id+'~'+diff+'-'+rev[diff],rev,title:(m.title||'Not')+' (diğer sürüm)'})
   conflicts++
  }
  merged.set(id,{...n,rev})
 }
 for(const c of copies)if(!merged.has(c.id))merged.set(c.id,{...c,rev:{...c.rev}})
 for(const n of merged.values())(n.title===undefined?result.removed:result.notes).push(n)
 return {result,conflicts}
}
