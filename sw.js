/* Keeps the app working with no signal. The cache name changes with every new version. */
const CACHE='project1m-0c79f27716';
const FILES=['./','manifest.webmanifest','icon-180.png','icon-512.png','widget.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.includes('1m-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(r.mode==='navigate'?page(r):caches.open(CACHE).then(c=>c.match(r)).then(m=>m||fetch(r)));
});
/* newest version if the signal is good, saved one if it isn't */
async function page(r){
  const c=await caches.open(CACHE);
  const net=fetch(r).then(x=>{if(x.ok)c.put('./',x.clone());return x});net.catch(()=>{});
  const slow=new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),2500));
  try{const x=await Promise.race([net,slow]);if(x.ok)return x}catch(e){}
  return(await c.match('./'))||net;
}
