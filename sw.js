const CACHE='orixas-v59-20261228-mula';
const PRECACHE=["/", "/apple-touch-icon.png", "/assets/apaoka-v56.webp", "/assets/app-1-v59.css", "/assets/app-1-v59.js", "/assets/app-2-v59.css", "/assets/app-2-v59.js", "/assets/app-3-v59.css", "/assets/app-3-v59.js", "/assets/app-4-v59.js", "/assets/app-5-v59.js", "/assets/app-6-v59.js", "/assets/app-7-v59.js", "/assets/app-8-v59.js", "/assets/app-9-v59.js", "/assets/arena.webp", "/assets/saci-v56.webp", "/assets/mula-transformada-v56.webp", "/assets/mula-mulher-v57.webp", "/assets/lobisomem-v56.webp", "/assets/lobisomem-homem-v56.webp", "/assets/iara-v56.webp", "/assets/curupira-v56.webp", "/assets/cuca-v56.webp", "/assets/corposeco-v56.webp", "/assets/xibungo-v56.webp", "/assets/boitata-v56.webp", "/assets/homemdosaco-v56.webp", "/assets/negrinho-v56.webp", "/assets/boto-v56.webp", "/assets/boto-homem-v56.webp", "/assets/bg-cap1-encruzilhada.webp", "/assets/bg-cap2-forja.webp", "/assets/bg-cap3-rio.webp", "/assets/bg-cap4-mata.webp", "/assets/bg-cap5-vulcao.webp", "/assets/bg-cap6-rua.webp", "/assets/art-esu-v56.webp", "/assets/art-ewa-v56.webp", "/assets/art-ibeji-v56.webp", "/assets/art-nana-v56.webp", "/assets/art-oba-v56.webp", "/assets/art-obaluaye-v56.webp", "/assets/art-obatala-v56.webp", "/assets/art-ogun-v56.webp", "/assets/art-osanyin-v56.webp", "/assets/art-oxum-v56.webp", "/assets/art-oxumare-v56.webp", "/assets/art-oya-v56.webp", "/assets/art-xango-v56.webp", "/assets/art-yemoja-v56.webp", "/assets/ayra-v56.webp", "/assets/ayra-v56.webp", "/assets/back1.webp", "/assets/back2.webp", "/assets/back3.webp", "/assets/back4.webp", "/assets/back5.webp", "/assets/esu-ina-v56.webp", "/assets/esu-ona-v56.webp", "/assets/front1.webp", "/assets/front2.webp", "/assets/front3.webp", "/assets/front4.webp", "/assets/front5.webp", "/assets/iyami-v56.webp", "/assets/jagun-v56.webp", "/assets/jagun-v56.webp", "/assets/logun-v56.webp", "/assets/marabo.webp", "/assets/maria-mulambo.webp", "/assets/maria-padilha.webp", "/assets/nana-ibiri-v56.webp", "/assets/iyami-v56.webp", "/assets/orunmila-v56.webp", "/assets/ogunja-v56.webp", "/assets/orunmila-v56.webp", "/assets/oxoguian-v56.webp", "/assets/oxoguian-v56.webp", "/assets/oxolufan-v56.webp", "/assets/oxossi-v56.webp", "/assets/oxossi-ibualamo-v56.webp", "/assets/logun-principe-v56.webp", "/assets/oxum-iponda-v56.webp", "/assets/oxum-iponda-v56.webp", "/assets/oya-raio-de-fogo-v56.webp", "/assets/sete-saias.webp", "/assets/sheet1.webp", "/assets/sheet2.webp", "/assets/sheet3.webp", "/assets/sheet4.webp", "/assets/sheet5.webp", "/assets/summon-comum-poster.jpg", "/assets/summon-exclusivo-poster.jpg", "/assets/summon-intro-poster.jpg", "/assets/tiriri.webp", "/assets/tranca-rua.webp", "/assets/voz-ex/apaoka.mp3", "/assets/voz-ex/ayra.mp3", "/assets/voz-ex/esu.mp3", "/assets/voz-ex/esuina.mp3", "/assets/voz-ex/esuona.mp3", "/assets/voz-ex/ewa.mp3", "/assets/voz-ex/ibeji.mp3", "/assets/voz-ex/iyami.mp3", "/assets/voz-ex/jagun.mp3", "/assets/voz-ex/logun.mp3", "/assets/voz-ex/logunprincipe.mp3", "/assets/voz-ex/marabo.mp3", "/assets/voz-ex/mulambo.mp3", "/assets/voz-ex/nana.mp3", "/assets/voz-ex/nanaibiri.mp3", "/assets/voz-ex/oba.mp3", "/assets/voz-ex/obaluaye.mp3", "/assets/voz-ex/obatala.mp3", "/assets/voz-ex/ogun.mp3", "/assets/voz-ex/ogunja.mp3", "/assets/voz-ex/orunmila.mp3", "/assets/voz-ex/osanyin.mp3", "/assets/voz-ex/oxoguian.mp3", "/assets/voz-ex/oxolufan.mp3", "/assets/voz-ex/oxossi.mp3", "/assets/voz-ex/oxossiibualamo.mp3", "/assets/voz-ex/oxum.mp3", "/assets/voz-ex/oxumare.mp3", "/assets/voz-ex/oxumiponda.mp3", "/assets/voz-ex/oya.mp3", "/assets/voz-ex/oyaraiofogo.mp3", "/assets/voz-ex/padilha.mp3", "/assets/voz-ex/setesaias.mp3", "/assets/voz-ex/tiriri.mp3", "/assets/voz-ex/trancarua.mp3", "/assets/voz-ex/xango.mp3", "/assets/voz-ex/xangoaganju.mp3", "/assets/voz-ex/yemoja.mp3", "/assets/xango-aganju-v56.webp", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/index.html", "/manifest.webmanifest"];
const saveData=()=>{try{return !!(navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||'')))}catch(e){return false}};
const putSafe=(req,res)=>caches.open(CACHE).then(c=>c.put(req,res)).catch(()=>{}); /* quota cheia nao pode virar erro */
const isCritical=u=>u==='/'||u==='/index.html'||u==='/manifest.webmanifest'||/\/assets\/app-[1-9]-v59\.(js|css)$/.test(u);
/* roda tarefas com concorrencia limitada, na ordem */
async function pool(items,limit,fn){
  let next=0;
  async function worker(){while(next<items.length){const i=next++;await fn(items[i]);}}
  await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
}
self.addEventListener('install',e=>{
  /* v42: so o critico (index/manifest/codigo versionado) entra no
     install, com no maximo 3 downloads por vez e aproveitando o
     cache HTTP (arquivos versionados sao imutaveis). Se um critico
     falhar, a instalacao falha e o SW antigo continua valendo, sem
     apagar o cache bom anterior. Artes/vozes (~15MB) NAO competem
     mais com o boot: sao reaproveitadas do cache anterior no
     activate e o que faltar entra sob demanda. */
  const critical=PRECACHE.filter(isCritical);
  e.waitUntil(caches.open(CACHE).then(c=>pool(critical,3,async u=>{
    const hit=await c.match(u);
    if(hit)return;
    const r=await fetch(u);
    if(!r||!r.ok)throw new Error('precache critico falhou: '+u);
    await c.put(u,r);
  })).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    const optional=PRECACHE.filter(u=>!isCritical(u));
    /* reaproveita artes/vozes do cache anterior sem baixar de novo */
    await pool(optional,4,async u=>{
      if(await c.match(u))return;
      const old=await caches.match(u);
      if(old)await c.put(u,old).catch(()=>{});
    });
    const ks=await caches.keys();
    await Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
/* revalidacao de arte/voz em segundo plano: adiada e com fila curta,
   para nunca competir com o carregamento do jogo */
const revalQueue=[];let revalRunning=0;
function scheduleRevalidate(req){
  if(saveData())return;
  const key=req.url;
  if(revalQueue.some(q=>q.key===key))return;
  revalQueue.push({key,req});
  setTimeout(pumpRevalidate,15000);
}
function pumpRevalidate(){
  while(revalRunning<2&&revalQueue.length){
    const {req}=revalQueue.shift();
    revalRunning++;
    fetch(req).then(r=>{
      if(r&&r.status===200)return putSafe(req,r.clone());
    }).catch(()=>{}).then(()=>{revalRunning--;pumpRevalidate();});
  }
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;
  if(url.pathname.startsWith('/api/'))return; /* PvP/ativacao: sempre rede */
  // pagina: rede primeiro (atualizacao chega sozinha), cache como reserva.
  if(req.mode==='navigate'||url.pathname==='/'||url.pathname.endsWith('.html')){
    e.respondWith(fetch(req).then(r=>{
      if(r&&r.ok)e.waitUntil(putSafe('/index.html',r.clone()));
      return r;
    }).catch(()=>caches.match('/index.html').then(hit=>hit||new Response('Sem conexao e sem copia offline ainda. Abra o jogo uma vez com internet.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}))));
    return;
  }
  // CODIGO versionado (app-N-v56.js/css): o nome muda a cada versao,
  // entao o conteudo e imutavel — cache primeiro, baixa uma vez so.
  // (Na v41 era rede-primeiro com reload a cada abertura, somando
  // 12 downloads ao precache e derrubando o boot no celular.)
  if(/\/assets\/app-[1-9]-v\d+\.(?:js|css)$/.test(url.pathname)){
    e.respondWith(caches.match(req).then(hit=>{
      if(hit)return hit;
      return fetch(req).then(r=>{
        if(r&&r.ok)e.waitUntil(putSafe(req,r.clone()));
        return r;
      });
    }));
    return;
  }
  if(url.pathname.endsWith('.webmanifest')){
    e.respondWith(fetch(req).then(r=>{
      if(r&&r.ok)e.waitUntil(putSafe(req,r.clone()));
      return r;
    }).catch(()=>caches.match(req).then(hit=>hit||new Response('Sem conexao.',{status:503}))));
    return;
  }
  // Video com Range: fatia a copia em cache (cutscene offline).
  if(req.headers.has('range')){
    e.respondWith(caches.match(req,{ignoreSearch:true}).then(async hit=>{
      if(!hit)return fetch(req);
      const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');
      if(!m)return hit;
      const buf=await hit.arrayBuffer(),total=buf.byteLength;
      let start=m[1]?parseInt(m[1],10):0;
      let end=m[2]?parseInt(m[2],10):total-1;
      if(!m[1]&&m[2]){start=Math.max(0,total-parseInt(m[2],10));end=total-1;}
      if(start>=total)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
      end=Math.min(end,total-1);
      return new Response(buf.slice(start,end+1),{status:206,headers:{
        'Content-Type':hit.headers.get('Content-Type')||'video/mp4',
        'Content-Range':'bytes '+start+'-'+end+'/'+total,
        'Accept-Ranges':'bytes',
        'Content-Length':String(end-start+1)
      }});
    }).catch(()=>fetch(req)));
    return;
  }
  // imagens/vozes: cache na hora; revalidacao adiada e limitada.
  // videos: cache depois do 1o toque, sem baixar de novo.
  const isVideo=url.pathname.endsWith('.mp4');
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(hit=>{
    if(hit){
      if(!isVideo)scheduleRevalidate(req);
      return hit;
    }
    return fetch(req).then(r=>{
      if(r&&r.status===200){
        const len=parseInt(r.headers.get('Content-Length')||'0',10);
        if(!isVideo||!len||len<=8*1024*1024)e.waitUntil(putSafe(req,r.clone()));
      }
      return r;
    });
  }));
});
