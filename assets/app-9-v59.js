  return parts.join(" + ");
}
function campaignChapterChestText(ci){
  if(!account||!account.chests)return "";
  const src=account.chests.sources,parts=[];
  parts.push("🧰 Baú Comum"+(src["camp-chapter-"+ci]?" ✓":""));
  if([1,3,5].includes(ci))
    parts.push("Baú Raro"+(src["camp-chapter-"+ci+"-raro"]?" ✓":""));
  if(ci===5)parts.push("Baú Supremo"+(src["camp-chapter-5-supremo"]?" ✓":""));
  return " Ao concluir: "+parts.join(" · ")+".";
}
function towerChestsFor(best){
  if(!account||!account.chests)return null;
  const out=[];
  const add=(type,key,label)=>{const e=grantChest(type,label,key);if(e)out.push(e)};
  if(best>=25)add("comum","tower-25","Andar 25 da Torre alcançado");
  if(best>=50)add("raro","tower-50","Andar 50 da Torre alcançado");
  if(best>=75)add("raro","tower-75","Andar 75 da Torre alcançado");
  if(best>=100)add("supremo","tower-100","Andar 100 da Torre alcançado");
  for(let f=10;f<=best;f+=10)
    add("matMaior","tower-mat-"+f,"Marco da Torre — andar "+f+" alcançado");
  return out.length?out:null;
}
function towerChestPreviewText(){
  if(!account||!account.chests)return "";
  const src=account.chests.sources;
  const sel=[[25,"Baú de Seleção Comum"],[50,"Baú de Seleção Raro"],
             [75,"Baú de Seleção Raro"],[100,"Baú de Seleção Supremo"]]
    .find(([f])=>!src["tower-"+f]);
  let nextMat=10;while(src["tower-mat-"+nextMat])nextMat+=10;
  return "🧰 <b>Baús da Torre:</b> "+
    (sel?"alcance o <b>andar "+sel[0]+"</b> e ganhe o <b>"+sel[1]+"</b> · "
        :"todos os baús de seleção da Torre já foram ganhos 🏆 · ")+
    "marco a cada 10 andares dá <b>Baú Maior de Materiais</b> (próximo: andar <b>"+nextMat+"</b>).";
}
function chestNamesText(entries){
  return (entries||[]).map(e=>"🧰 "+e.name).join(" + ");
}
function chestRewardHtml(entries){
  if(!entries||!entries.length)return "";
  return "<div class='drop-reward'>🧰 <b>Baú ganho!</b> Ficou guardado no inventário — abra quando quiser, na tela <b>Baús</b>.<br>"+
    entries.map(e=>accEsc(e.label)+": <b>🧰 "+accEsc(e.name)+"</b>").join("<br>")+"</div>";
}
function eligibleChestChars(type){
  if(type==="comum")return STANDARD_IDS.map(id=>byId[id]);
  if(type==="raro")return BANNERS.flatMap(b=>b.exclusives).map(id=>byId[id]);
  if(type==="supremo")return CHARS.filter(c=>rarityOf(c)==="alta");
  return [];
}
function copyOutcomePreview(charId){
  const c=byId[charId],st=account.characters[charId];
  if(!st.owned)return "✨ Novo desbloqueio: entra na sua coleção";
  if(st.upgrades.ex<5)
    return "👥 Vira +1 dupe dele (estoque: "+st.dupes+" → "+(st.dupes+1)+")";
  return rarityOf(c)==="alta"
    ?"💠 EX no máximo: a cópia vira +1 pó avançado"
    :"🧩 EX no máximo: a cópia vira +10 fragmentos de pó comum";
}
function openSelectionChest(type,charId){
  if(!account||!account.chests||!CHEST_DEFS[type]||
     CHEST_DEFS[type].kind!=="selecao")return null;
  if((account.chests.counts[type]||0)<1)return null;
  if(!eligibleChestChars(type).some(c=>c.id===charId))return null;
  account.chests.counts[type]--;
  const copy=receiveCopy(charId);
  if(account.banners.campaignUnlocks[charId]!=null)
    account.banners.campaignUnlocks[charId]=true;
  chestHistoryPush("abertura",type,CHEST_DEFS[type].name,copyResultText(copy));
  persistAccount();renderAccountHome();
  return {type,charId,copy};
}
function rollMaterialChest(type){
  const ri=(min,max)=>min+Math.floor(Math.random()*(max-min+1));
  if(type==="matPequeno")
    return {coins:50+10*ri(0,7),items:{po_comum:ri(1,3),fragmentos_po:ri(5,15)}};
  const r=Math.random();
  return {coins:150+10*ri(0,15),
    items:{po_comum:ri(3,6),fragmentos_po:ri(15,30),
           po_avancado:r<0.45?0:(r<0.85?1:2)}};
}
function openMaterialChest(type){
  if(!account||!account.chests||!CHEST_DEFS[type]||
     CHEST_DEFS[type].kind!=="material")return null;
  if((account.chests.counts[type]||0)<1)return null;
  account.chests.counts[type]--;
  const loot=rollMaterialChest(type);
  Object.keys(loot.items).forEach(id=>{
    if(loot.items[id]>0)account.inventory.items[id]+=loot.items[id];
  });
  const parts=["🪙 +"+accFmt(loot.coins)+" moedas"]
    .concat(Object.keys(loot.items).filter(id=>loot.items[id]>0)
      .map(id=>itemQtyText(id,loot.items[id])));
  chestHistoryPush("abertura",type,CHEST_DEFS[type].name,parts.join(" · "));
  addCoins(loot.coins,CHEST_DEFS[type].name+" — abertura");
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  return {type,coins:loot.coins,items:loot.items,parts};
}
/* ---------- tela de Baús ---------- */
let _chestView={mode:"list",type:null,selectedId:null,result:null};
function renderChestsHome(){
  if(!account||!account.chests)return;
  const total=chestTotal();
  const badge=$("homeChestsBadge");
  if(badge){badge.textContent=total;badge.classList.toggle("hidden",total===0)}
  const prog=$("homeProgChests");
  if(prog)prog.textContent=total>0
    ?"🧰 "+total+(total===1?" baú esperando":" baús esperando")+" para abrir"
    :"Escolha o personagem no baú de seleção; material vem no baú aleatório";
  const btn=$("btnOpenChests");
  if(btn)btn.setAttribute("aria-label","Baús"+
    (total>0?": "+total+(total===1?" baú":" baús")+" para abrir":""));
  const inv=$("homeProgInventory");
  if(inv&&total>0&&inv.textContent.indexOf("para abrir")<0)
    inv.textContent+=" · 🧰 "+total+(total===1?" baú":" baús")+" para abrir";
}
const _renderAccountHomeChests=renderAccountHome;
renderAccountHome=function(){_renderAccountHomeChests();renderChestsHome()};
/* Baús numa página só (2026-12-27): grade com os 5 baús, cada um
   com arte e cor próprias — quanto maior a raridade, mais bonito
   (madeira → cobre → esmeralda → safira → ouro supremo com coroa).
   Tocar num baú abre as informações dele numa folha por cima da
   grade, com o botão de abrir dentro. */
const CHEST_DISPLAY_ORDER=["matPequeno","comum","matMaior","raro","supremo"];
const CHEST_ART={
 matPequeno:{body:"#a06a38",body2:"#6f4520",lid:"#b57c44",band:"#54341a",trim:"#3f2712",gem:"#7fae4c"},
 comum:{body:"#c07a3e",body2:"#7e4a1e",lid:"#d99a58",band:"#6e3f16",trim:"#f0c078",gem:"#ffb347"},
 matMaior:{body:"#2e8a5c",body2:"#14532f",lid:"#3fae72",band:"#9fc9ae",trim:"#d9f2e2",gem:"#5eeaa0"},
 raro:{body:"#2f6fb4",body2:"#173f6e",lid:"#4aa3e8",band:"#bcd9f5",trim:"#e3f1ff",gem:"#7ce7ff"},
 supremo:{body:"#e0aa3e",body2:"#9a6a14",lid:"#ffd75e",band:"#fff0b8",trim:"#fff8dc",gem:"#dff6ff"}
};
function chestArtSvg(type,w){
  const a=CHEST_ART[type],t=CHEST_DEFS[type].tier,id="cg-"+type;
  const rivets=t>=2?[37,83].map(x=>[30,58,76].map(y=>
    "<circle cx='"+x+"' cy='"+y+"' r='2.1' fill='"+a.trim+"'/>").join("")).join(""):"";
  const planks=t===1?[39,60,81].map(x=>
    "<line x1='"+x+"' y1='52' x2='"+x+"' y2='82' stroke='rgba(40,22,8,.4)' stroke-width='2'/>").join(""):"";
  const corners=t>=3?[[20,52],[92,52],[20,74],[92,74]].map(([x,y])=>
    "<rect x='"+x+"' y='"+y+"' width='8' height='8' rx='2' fill='"+a.band+
    "' stroke='"+a.trim+"' stroke-width='1'/>").join(""):"";
  const crystals=t===4?
    "<polygon points='12,44 17,58 12,72 7,58' fill='#7ce7ff' stroke='#e3f1ff'/>"+
    "<polygon points='108,44 113,58 108,72 103,58' fill='#7ce7ff' stroke='#e3f1ff'/>":"";
  const spark=t>=4?[[16,18],[104,14],[98,34]].map(([x,y],i)=>{
    const r=t===5?6:4.5;
    return "<path d='M"+x+" "+(y-r)+" L"+(x+1.6)+" "+(y-1.6)+" L"+(x+r)+" "+y+
     " L"+(x+1.6)+" "+(y+1.6)+" L"+x+" "+(y+r)+" L"+(x-1.6)+" "+(y+1.6)+
     " L"+(x-r)+" "+y+" L"+(x-1.6)+" "+(y-1.6)+" Z' fill='#fff8dc' opacity='"+
     (i===1?.95:.7)+"'/>" }).join(""):"";
  const crown=t===5?
    "<polygon points='43,20 47,7 54,15 60,4 66,15 73,7 77,20' fill='#ffd75e'"+
    " stroke='#fff8dc' stroke-width='1.6' stroke-linejoin='round'/>"+
    "<circle cx='60' cy='13' r='2.6' fill='#ff5a7a'/>":"";
  const halo=t===5?"<circle cx='60' cy='48' r='42' fill='url(#"+id+"-h)'/>":"";
  const lock=t===5
    ?"<rect x='47' y='40' width='26' height='30' rx='6' fill='"+a.band+
     "' stroke='"+a.trim+"' stroke-width='2'/>"+
     "<polygon points='60,45 68,55 60,66 52,55' fill='"+a.gem+
     "' stroke='#ffffff' stroke-width='1.6'/>"+
     "<polygon points='60,45 64,55 60,66 56,55' fill='#ffffff' opacity='.65'/>"
    :"<rect x='50' y='42' width='20' height='24' rx='5' fill='"+a.band+
     "' stroke='"+a.trim+"' stroke-width='1.8'/>"+
     (t===1?"<circle cx='60' cy='52' r='3.4' fill='#2a1a08'/>"+
            "<rect x='58.6' y='54' width='2.8' height='6' rx='1.4' fill='#2a1a08'/>"
           :"<polygon points='60,47 66,54 60,62 54,54' fill='"+a.gem+
            "' stroke='#ffffff' stroke-width='1.2'/>");
  return "<svg viewBox='0 0 120 96'"+(w?" style='width:"+w+"px;height:auto'":"")+
   " aria-hidden='true' focusable='false'><defs>"+
   "<linearGradient id='"+id+"-b' x1='0' y1='0' x2='0' y2='1'>"+
   "<stop offset='0' stop-color='"+a.body+"'/><stop offset='1' stop-color='"+a.body2+"'/></linearGradient>"+
   "<linearGradient id='"+id+"-l' x1='0' y1='0' x2='0' y2='1'>"+
   "<stop offset='0' stop-color='"+a.lid+"'/><stop offset='1' stop-color='"+a.body+"'/></linearGradient>"+
   (t===5?"<radialGradient id='"+id+"-h'><stop offset='0' stop-color='#ffd75e' stop-opacity='.4'/>"+
          "<stop offset='1' stop-color='#ffd75e' stop-opacity='0'/></radialGradient>":"")+
   "</defs>"+halo+
   "<ellipse cx='60' cy='88' rx='42' ry='6' fill='rgba(0,0,0,.38)'/>"+crystals+
   "<rect x='18' y='46' width='84' height='38' rx='6' fill='url(#"+id+"-b)' stroke='"+a.trim+"' stroke-width='2'/>"+
   planks+
   "<path d='M18 48 L18 42 A42 26 0 0 1 102 42 L102 48 Z' fill='url(#"+id+"-l)' stroke='"+a.trim+"' stroke-width='2'/>"+
   "<rect x='33' y='22' width='8' height='62' fill='"+a.band+"' opacity='.92'/>"+
   "<rect x='79' y='22' width='8' height='62' fill='"+a.band+"' opacity='.92'/>"+
   "<rect x='18' y='44' width='84' height='7' fill='"+a.band+"'/>"+
   corners+rivets+lock+crown+spark+"</svg>";
}
function chestTileHtml(type){
  const d=CHEST_DEFS[type],n=account.chests.counts[type]||0;
  return "<button type='button' class='chest-tile tier"+d.tier+(n?" has":" empty")+
   "' style='--chest-c:"+d.color+"' data-chest-info='"+type+
   "' aria-label='"+accEsc(d.name)+", "+n+(n===1?" baú":" baús")+
   ". Toque para ver informações'>"+
   "<span class='tile-stars' aria-hidden='true'>"+"★".repeat(d.tier)+"</span>"+
   "<span class='tile-count' aria-hidden='true'>×"+accFmt(n)+"</span>"+
   "<span class='tile-art' aria-hidden='true'>"+chestArtSvg(type)+"</span>"+
   "<span class='tile-text'><span class='tile-name'>"+accEsc(d.name)+"</span>"+
   "<span class='tile-tag'>"+accEsc(d.tag)+"</span></span></button>";
}
function chestInfoSheetHtml(type){
  const d=CHEST_DEFS[type],n=account.chests.counts[type]||0;
  return "<div class='chest-sheet-back' data-chest-sheet-back='1'>"+
   "<div class='chest-sheet' role='dialog' aria-modal='true' aria-label='"+
   accEsc(d.name)+"' style='--chest-c:"+d.color+"'>"+
   "<div class='cs-head'><span class='cs-art' aria-hidden='true'>"+chestArtSvg(type)+"</span>"+
   "<span class='cs-title'><h3>"+accEsc(d.name)+"</h3>"+
   "<span class='cs-count'>"+"★".repeat(d.tier)+" · "+
   (n?accFmt(n)+(n===1?" baú esperando":" baús esperando"):"nenhum baú ainda")+"</span></span>"+
   "<button type='button' class='cs-close' data-chest-info-close='1' aria-label='Fechar informações'>✕</button></div>"+
   "<p>"+d.desc+"</p>"+
   "<p class='cs-where'>Onde ganha</p>"+
   "<ul class='chest-sources'>"+d.sources.map(s=>"<li>"+s+"</li>").join("")+"</ul>"+
   (n?"<button class='btn primary' type='button' data-chest-open='"+type+"'>"+
      (d.kind==="selecao"?"🧰 Abrir e escolher o personagem":"🧰 Abrir baú de materiais")+"</button>"
     :"<p class='cs-none'>Nenhum baú deste tipo ainda.</p>")+
   "</div></div>";
}
function chestHistorySheetHtml(){
  return "<div class='chest-sheet-back' data-chest-sheet-back='1'>"+
   "<div class='chest-sheet' role='dialog' aria-modal='true' aria-label='Histórico de baús'"+
   " style='--chest-c:#c9a84c'>"+
   "<div class='cs-head'><span class='cs-title'><h3>Histórico de baús</h3></span>"+
   "<button type='button' class='cs-close' data-chest-info-close='1' aria-label='Fechar histórico'>✕</button></div>"+
   chestHistoryHtml()+"</div></div>";
}
function chestHistoryHtml(){
  const rows=account.chests.history.slice(0,15);
  if(!rows.length)
    return "<p>Nenhum baú ganho ainda. Conclua um capítulo da campanha, suba na Torre ou complete as missões para ganhar o primeiro.</p>";
  return "<ul class='chest-history'>"+rows.map(h=>{
    const d=CHEST_DEFS[h.type];
    return "<li><b>"+(h.kind==="abertura"?"🧰 Aberto: ":"🎁 Ganho: ")+
      accEsc(d?d.name:h.type)+"</b> · "+accEsc(accDateTime(h.at))+
      (h.label&&h.kind==="ganho"?"<br>"+accEsc(h.label):"")+
      (h.summary?"<br>"+accEsc(h.summary):"")+"</li>";
  }).join("")+"</ul>";
}
function renderChests(){
  if(!account||!account.chests)return;
  const body=$("chestsBody");
  if(_chestView.mode==="select"){
    const type=_chestView.type,d=CHEST_DEFS[type],n=account.chests.counts[type]||0;
    const chars=eligibleChestChars(type);
    const sel=_chestView.selectedId?byId[_chestView.selectedId]:null;
    body.innerHTML=
     "<div class='acc-card'><h3>"+d.ico+" "+accEsc(d.name)+"</h3>"+
     "<p>"+d.desc+"</p>"+
     "<p>Você tem <b>"+accFmt(n)+"</b> "+(n===1?"baú":"baús")+" deste tipo. "+
     "Toque no nome de um personagem e confirme — escolher quem você já tem é permitido: a cópia vira dupe ou conversão, nada se perde. Toque no retrato para abrir as informações dele antes de escolher.</p>"+
     ""+
     "<div class='acc-actions'><button class='btn' type='button' data-chest-list='1'>← Voltar aos baús</button></div></div>"+
     "<div class='chest-grid'>"+
     chars.map(c=>{
       const st=account.characters[c.id];
       return "<button type='button' class='chest-pick"+(st.owned?"":" locked")+
        (_chestView.selectedId===c.id?" sel":"")+"' data-chest-pick='"+c.id+
        "' aria-pressed='"+(_chestView.selectedId===c.id)+"' aria-label='Escolher "+
        accEsc(c.name)+", "+rarityLabel(c).toLowerCase()+", "+
        (st.owned?"na coleção, "+st.dupes+" dupe(s)":"ainda não obtido")+"'>"+
        "<span class='cp-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='"+selArtStyle(c)+"'></span>"+
        "<span class='cp-meta'><span class='cp-name'>"+accEsc(c.name)+"</span>"+
        "<span class='cp-sub'><span class='rarity-chip"+(rarityOf(c)==="alta"?" alta":"")+"'>"+
        rarityLabel(c)+"</span><br>"+
        (st.owned?"✓ Na coleção · 👥 Dupes: <b>"+accFmt(st.dupes)+"</b>"
                 :"🔒 Ainda não obtido")+"</span>"+
        "<span class='cp-outcome'>"+copyOutcomePreview(c.id)+"</span>"+
        "</span></button>";
     }).join("")+"</div>"+
     (sel
       ?"<div class='chest-confirm' role='status'><h3>Confirmar escolha</h3>"+
        "<p>Abrir 1 <b>"+accEsc(d.name)+"</b> e receber <b>"+accEsc(sel.name)+"</b> ("+
        rarityLabel(sel)+")?<br>"+copyOutcomePreview(sel.id)+".</p>"+
        "<div class='acc-actions'>"+
        "<button class='btn primary' type='button' data-chest-confirm='1'>🧰 Confirmar e abrir o baú</button>"+
        "<button class='btn' type='button' data-chest-cancel='1'>Cancelar</button></div></div>"
       :"<p class='screen-sub' style='margin-top:12px;text-align:center'>Toque num personagem acima para escolher.</p>");
  }else if(_chestView.mode==="result"&&_chestView.result){
    const r=_chestView.result,d=CHEST_DEFS[r.type],n=account.chests.counts[r.type]||0;
    let inner="";
    if(r.charId){
      const c=byId[r.charId];
      inner="<div class='unlock-celebration'><h2>"+
        (r.copy&&r.copy.type==="novo"?"🎉 Novo personagem desbloqueado!":"🧰 Baú aberto!")+"</h2>"+
        "<div class='uc-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='"+selArtStyle(c)+"'></div>"+
        "<p><b>"+accEsc(c.name)+"</b> · "+rarityLabel(c)+"<br>"+
        accEsc(copyResultText(r.copy))+"</p></div>";
    }else{
      inner="<div class='acc-card chest-result'><div aria-hidden='true'>"+chestArtSvg(r.type,110)+"</div>"+
        "<h3>"+accEsc(d.name)+" aberto!</h3>"+
        "<p>Veio de material:</p><div class='chest-loot'>"+
        r.parts.map(p=>"<span>"+accEsc(p)+"</span>").join("")+"</div>"+
        "<p style='margin-top:11px'>Saldo agora: 🪙 <b>"+accFmt(account.wallet.coins)+
        " moedas</b> · ⚒️ "+accFmt(account.inventory.items.po_comum)+
        " pó comum · 💠 "+accFmt(account.inventory.items.po_avancado)+
        " pó avançado · 🧩 "+accFmt(account.inventory.items.fragmentos_po)+
        " fragmentos. Tudo registrado no histórico.</p></div>";
    }
    body.innerHTML=inner+
     "<div class='acc-card'><div class='acc-actions'>"+
     (n>0?"<button class='btn primary' type='button' data-chest-again='"+r.type+
       "'>🧰 Abrir outro "+accEsc(d.name)+" (restam "+accFmt(n)+")</button>":"")+
     (r.charId?"<button class='btn' type='button' data-chest-upgrade='"+r.charId+
       "'>⬆ Upgrade de "+accEsc(byId[r.charId].name)+"</button>":"")+
     "<button class='btn' type='button' data-chest-list='1'>🧰 Voltar aos baús</button>"+
     "<button class='btn' type='button' data-chest-inventory='1'>🎒 Abrir inventário</button>"+
     "</div></div>";
  }else{
    /* uma página só: os 5 baús na grade, do mais simples ao
       supremo; informações e histórico abrem por cima, sem rolar */
    const total=chestTotal();
    body.innerHTML=
     "<div class='chest-toprow'>"+
     (total>0
       ?"<span class='ct-total'>🧰 "+total+(total===1?" baú esperando":" baús esperando")+" para abrir</span>"
       :"<span class='ct-total wait'>Nenhum baú esperando agora</span>")+
     "<button type='button' class='chest-hist-btn' data-chest-history='1'>Histórico</button></div>"+
     "<div class='chest-tiles'>"+CHEST_DISPLAY_ORDER.map(chestTileHtml).join("")+"</div>"+
     "<p class='chest-hint'>Toque num baú para ver informações e abrir.</p>"+
     (_chestView.mode==="info"&&_chestView.type?chestInfoSheetHtml(_chestView.type)
      :_chestView.mode==="history"?chestHistorySheetHtml():"");
    const cb=body.querySelector(".cs-close");
    if(cb)cb.focus({preventScroll:true});
  }
  body.querySelectorAll("[data-chest-info]").forEach(b=>b.addEventListener("click",()=>{
    _chestView={mode:"info",type:b.dataset.chestInfo,selectedId:null,result:null};
    renderChests();
  }));
  body.querySelectorAll("[data-chest-history]").forEach(b=>b.addEventListener("click",()=>{
    _chestView={mode:"history",type:null,selectedId:null,result:null};
    renderChests();
  }));
  body.querySelectorAll("[data-chest-info-close]").forEach(b=>b.addEventListener("click",()=>{
    _chestView={mode:"list",type:null,selectedId:null,result:null};
    renderChests();
  }));
  body.querySelectorAll("[data-chest-sheet-back]").forEach(b=>b.addEventListener("click",e=>{
    if(e.target!==b)return;
    _chestView={mode:"list",type:null,selectedId:null,result:null};
    renderChests();
  }));
  body.querySelectorAll("[data-chest-open]").forEach(b=>b.addEventListener("click",()=>{
    const type=b.dataset.chestOpen;
    if(CHEST_DEFS[type].kind==="material"){
      const r=openMaterialChest(type);
      if(r){_chestView={mode:"result",type,selectedId:null,result:r};renderChests();window.scrollTo(0,0)}
    }else{
      _chestView={mode:"select",type,selectedId:null,result:null};
      renderChests();window.scrollTo(0,0);
    }
  }));
  body.querySelectorAll("[data-chest-pick]").forEach(b=>b.addEventListener("click",()=>{
    _chestView.selectedId=b.dataset.chestPick;renderChests();
    const cf=body.querySelector(".chest-confirm");
    if(cf)cf.scrollIntoView({behavior:"smooth",block:"nearest"});
  }));
  body.querySelectorAll("[data-chest-cancel]").forEach(b=>b.addEventListener("click",()=>{
    _chestView.selectedId=null;renderChests();
  }));
  body.querySelectorAll("[data-chest-confirm]").forEach(b=>b.addEventListener("click",()=>{
    const r=openSelectionChest(_chestView.type,_chestView.selectedId);
    if(r){_chestView={mode:"result",type:r.type,selectedId:null,result:r};
      renderChests();window.scrollTo(0,0)}
    else renderChests();
  }));
  body.querySelectorAll("[data-chest-again]").forEach(b=>b.addEventListener("click",()=>{
    const type=b.dataset.chestAgain;
    if(CHEST_DEFS[type].kind==="material"){
      const r=openMaterialChest(type);
      if(r){_chestView={mode:"result",type,selectedId:null,result:r};renderChests();window.scrollTo(0,0)}
    }else{
      _chestView={mode:"select",type,selectedId:null,result:null};
      renderChests();window.scrollTo(0,0);
    }
  }));
  body.querySelectorAll("[data-chest-list]").forEach(b=>b.addEventListener("click",()=>{
    _chestView={mode:"list",type:null,selectedId:null,result:null};
    renderChests();window.scrollTo(0,0);
  }));
  body.querySelectorAll("[data-chest-inventory]").forEach(b=>
    b.addEventListener("click",showInventory));
  body.querySelectorAll("[data-chest-upgrade]").forEach(b=>
    b.addEventListener("click",()=>showUpgrade(b.dataset.chestUpgrade)));
}
function showChests(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  _chestView={mode:"list",type:null,selectedId:null,result:null};
  renderChests();
  $("chestsScreen").classList.remove("hidden");window.scrollTo(0,0);
}
$("btnOpenChests").addEventListener("click",showChests);
/* navegação: Baús entra no voltar/menu como missões e banners */
const _hideAllChests=hideAllScreens;
hideAllScreens=function(){_hideAllChests();$("chestsScreen").classList.add("hidden")};
const _currentScreenChests=currentScreen;
currentScreen=function(){
  if(!$("detailModal").classList.contains("hidden"))return "detail";
  if(!$("chestsScreen").classList.contains("hidden"))return "chests";
  return _currentScreenChests();
};
const _goBackChests=goBack;
goBack=function(){
  if(currentScreen()==="chests"){
    if(_chestView.mode!=="list"){
      _chestView={mode:"list",type:null,selectedId:null,result:null};
      renderChests();window.scrollTo(0,0);return;
    }
    showHome();return;
  }
  _goBackChests();
};
/* ---------- painel de teste da Fase 5 (Minha conta) ---------- */
function grantChestTest(type){
  const e=grantChest(type,"Painel de teste (beta)");
  return e?account.chests.counts[type]:0;
}
function resetChestSourcesTest(){
  if(!account||!account.chests)return false;
  account.chests.sources={};
  if(account.rewards&&account.rewards.weekly)
    account.rewards.weekly.chestClaimed=false;
  persistAccount();renderAccountHome();
  return true;
}

/* cartão de baús dentro do inventário */
function chestCardInventoryHtml(){
  if(!account||!account.chests)return "";
  const total=chestTotal();
  return "<div class='acc-card'><h3>🧰 Baús"+(total?" · "+total+" para abrir":"")+"</h3>"+
   "<p>"+CHEST_ORDER.map(t=>CHEST_DEFS[t].name+": <b>"+accFmt(account.chests.counts[t]||0)+"</b>").join(" · ")+"</p>"+
   "<p>Baú de <b>seleção</b> você escolhe o personagem; baú de <b>materiais</b> sorteia só material.</p>"+
   "<div class='acc-actions'><button class='btn primary' id='btnInvChests' type='button'>🧰 Abrir baús</button></div></div>";
}


/* ===== CORREIO (relatos do beta, 2026-12-25) =====
   Caixa de correio na inicial (canto superior direito, selo de
   pendentes): recompensas e avisos chegam como mensagens na conta
   (account.mail.messages), cada uma coletável UMA vez. Estrutura
   pronta para futuras recompensas: basta acrescentar uma mensagem
   com rewards {tickets, coins, items, charId, frames,
   chapterRewards, unlockChars, chests, axe, entitlements} — e a
   conferência retroativa abaixo manda sozinha o que conquista
   anterior à atualização tiver deixado de receber.
   Lançamento do beta: prêmio (30 bilhetes + Oxolufan) e as duas
   molduras novas chegam por aqui, para conta nova e existente.
   Sem nível de conta (vetado pelo Jeferson). */
function mailMessages(){return (account&&account.mail&&account.mail.messages)||[]}
function mailPendingCount(){return mailMessages().filter(m=>!m.claimed).length}
function renderMailHome(){
  const badge=$("mailBadge"),btn=$("btnOpenMail");
  const n=account?mailPendingCount():0;
  if(badge){badge.textContent=n>9?"9+":String(n);badge.classList.toggle("hidden",n===0)}
  if(btn)btn.setAttribute("aria-label",n
    ?"Abrir correio: "+n+(n===1?" recompensa para coletar":" recompensas para coletar")
    :"Abrir correio");
}
function mailAvatarSrc(){
  if(_profile.photo)return _profile.photo;
  if(_profile.avatarCharId&&byId[_profile.avatarCharId])
    return charAvatarSrc(_profile.avatarCharId);
  return _profileDefaultPhoto;
}
/* ===== CONFERÊNCIA RETROATIVA DE RECOMPENSAS (2026-12-26) =====
   Pedido do Jeferson: recompensa de conquista completada antes de
   uma atualização (mecânica ou recompensa que ainda não existia)
   chega pelo correio da conta. Ao abrir o jogo e ao abrir o
   correio, esta conferência analisa o progresso salvo — capítulos
   e fases da campanha, marcos da Torre, calendário, missões já
   coletadas, login/Torre diária/PvP do período — e manda pelo
   correio o que constar como não entregue:
   - capítulo completo: pacote com fundo do quadro (cenário do
     tema + personagem), título, anel, borda do capítulo e o
     personagem de desbloqueio (Ayrá/Apáòká), mais moedas/pó/baús
     do capítulo que constarem pendentes;
   - fase/marco já vencido sem registro de pagamento: moedas de
     primeira vitória e pó dos marcos;
   - Torre: pó, moedas e baús dos andares já alcançados;
   - calendário/semana/dia: baús e moedas já coletados sem
     registro de entrega no histórico (extrato de moedas e
     histórico de baús são a prova; histórico cheio não gera
     reenvio, para nunca duplicar o que já foi entregue).
   Cada direito é reservado na hora em que a mensagem é criada
   (flags de pagamento + registro mail.retro), então coletar paga
   uma vez só e abrir de novo não manda de novo. Recompensa nova,
   vencida já com a mecânica no ar, continua entregue na hora. */
function retroLedger(){
  if(!account.mail)account.mail={seededLaunch:true,seededUpdate20261228:true,retro:{},messages:[]};
  if(!account.mail.retro||typeof account.mail.retro!=="object")
    account.mail.retro={};
  return account.mail.retro;
}
function chapterBgDelivered(ci){
  return !!(account&&account.mail&&account.mail.retro&&
    account.mail.retro["chapter-bg-delivered-"+ci]);
}
function markChapterBgDelivered(ci){
  if(!account)return;
  retroLedger()["chapter-bg-delivered-"+ci]=true;
  persistAccount();
}
let _retroReconciling=false;
function reconcileRetroRewards(opts){
  opts=opts||{};
  if(!account||!account.mail||!account.rewards||!account.chests||
     !account.drops||_retroReconciling)return 0;
  _retroReconciling=true;
  let createdCount=0;
  try{
    const retro=retroLedger(),now=new Date().toISOString();
    const today=accTodayKey(),monday=weekMondayKey();
    const ledger=account.wallet.ledger||[];
    const ledgerFull=ledger.length>=200;
    const entryDate=e=>{
      const d=new Date(e&&e.at);return isNaN(d)?"":accTodayKey(d);
    };
    const ledgerSum=pred=>ledger
      .filter(e=>e.delta>0&&pred(e))
      .reduce((s,e)=>s+e.delta,0);
    const newBucket=()=>({coins:0,axe:0,items:{},chests:[],
      entitlements:[],lines:[]});
    const bucketHas=b=>b.coins>0||b.axe>0||b.chests.length>0||
      Object.keys(b.items).some(id=>b.items[id]>0);
    const addItems=(bucket,items)=>{
      Object.keys(items||{}).forEach(id=>{
        if(items[id]>0)bucket.items[id]=(bucket.items[id]||0)+items[id];
      });
    };
    const queueChest=(bucket,type,label,sourceKey,histOpts)=>{
      histOpts=histOpts||{};
      const key="chest-"+sourceKey;
      if(retro[key])return false;
      const historyHas=account.chests.history.some(h=>
        h.kind==="ganho"&&h.type===type&&h.label===label&&
        (!histOpts.on||entryDate(h)===histOpts.on)&&
        (!histOpts.from||entryDate(h)>=histOpts.from));
      if(historyHas){
        /* histórico prova a entrega: só acerta os registros */
        account.chests.sources[sourceKey]=true;retro[key]=true;
        return false;
      }
      if(account.chests.sources[sourceKey]&&
         account.chests.history.length>=100)
        return false; /* histórico cheio: sem prova, não duplica */
      account.chests.sources[sourceKey]=true;retro[key]=true;
      bucket.chests.push({type,label,sourceKey});
      bucket.entitlements.push(key);
      bucket.lines.push("🧰 "+CHEST_DEFS[type].name+" — "+label+".");
      return true;
    };
    const queueEvidenceCoins=(bucket,amount,key,line,covered)=>{
      /* direito já coberto por flag pendente ou pelo extrato:
         registra como conferido, senão, depois da coleta pelo
         correio (extrato "Correio — ..."), a próxima conferência
         leria a mesma moeda como faltante e duplicaria */
      if(amount<=0&&covered&&!ledgerFull)retro[key]=true;
      if(amount<=0||ledgerFull||retro[key])return false;
      retro[key]=true;bucket.coins+=amount;
      bucket.entitlements.push(key);bucket.lines.push(line);
      return true;
    };
    const created=[];
    const pushMail=(id,title,body,bucket,extra)=>{
      extra=extra||{};
      created.push({id,kind:"recompensa",title,body,at:now,
        read:false,claimed:false,claimedAt:null,claimSummary:"",
        rewards:{tickets:0,coins:bucket.coins,items:bucket.items,
          charId:null,frames:[],
          chapterRewards:extra.chapterRewards||[],
          unlockChars:extra.unlockChars||[],
          chests:bucket.chests,axe:bucket.axe||0,
          entitlements:bucket.entitlements}});
    };
    const batchId=prefix=>prefix+"-"+Date.now().toString(36)+"-"+
      Math.random().toString(36).slice(2,8);
    /* ----- período (dia/semana): coletado sem registro de entrega.
       Na virada, roda antes do reset para nada se perder. ----- */
    const misc=newBucket();
    const rw=account.rewards;
    const dailyExpired=rw.daily.date<today;
    const weeklyExpired=rw.weekly.weekKey<monday;
    if(!opts.expiredOnly||dailyExpired){
      const dDate=rw.daily.date;
      const expectedDaily=DAILY_MISSIONS
        .filter(d=>rw.daily.claimed[d.id])
        .reduce((s,d)=>s+d.reward,0)+
        (rw.daily.bonusClaimed?DAILY_BONUS_REWARD:0);
      const paidDaily=ledgerSum(e=>entryDate(e)===dDate&&
        (e.reason.indexOf("Missão diária")===0||
         e.reason.indexOf("Bônus das missões do dia")===0));
      queueEvidenceCoins(misc,expectedDaily-paidDaily,
        "daily-missions-evidence-"+dDate,
        "Moedas de missões diárias já coletadas sem registro de entrega.",
        expectedDaily>0);
      if(rw.daily.bonusClaimed)
        queueChest(misc,"matPequeno","Bônus das 4 missões diárias",
          "daily-bonus-chest-"+dDate,{on:dDate});
      const loginDate=account.wallet.lastDailyClaim;
      if(loginDate&&(!opts.expiredOnly||loginDate<today)){
        const paidLogin=ledgerSum(e=>entryDate(e)===loginDate&&
          e.reason==="Login diário");
        queueEvidenceCoins(misc,DAILY_COINS-paidLogin,
          "login-evidence-"+loginDate,
          "Moedas do login diário já coletado sem registro de entrega.",
          true);
      }
      const td=rw.towerDaily;
      if(td.date&&td.amount>0&&(!opts.expiredOnly||td.date<today)){
        const paidTd=ledgerSum(e=>entryDate(e)===td.date&&
          e.reason.indexOf("Recompensa diária da Torre")===0);
        queueEvidenceCoins(misc,td.amount-paidTd,
          "tower-daily-evidence-"+td.date,
          "Moedas da recompensa diária da Torre já coletada sem registro de entrega.",
          true);
      }
      const pvp=rw.pvpDaily;
      if(pvp.date&&pvp.paid>0&&(!opts.expiredOnly||pvp.date<today)){
        const paidPvp=ledgerSum(e=>entryDate(e)===pvp.date&&
          e.reason.indexOf("PvP online")===0);
        queueEvidenceCoins(misc,
          pvp.paid*PVP_PARTICIPATION_COINS-paidPvp,
          "pvp-evidence-"+pvp.date,
          "Moedas de participação no PvP já registradas sem entrega no extrato.",
          true);
      }
    }
    if(!opts.expiredOnly||weeklyExpired){
      const wKey=rw.weekly.weekKey;
      const expectedWeekly=WEEKLY_MISSIONS
        .filter(d=>rw.weekly.claimed[d.id])
        .reduce((s,d)=>s+d.reward,0);
      const paidWeekly=ledgerSum(e=>e.reason.indexOf("Missão semanal")===0&&
        entryDate(e)>=wKey&&entryDate(e)<dateKeyAddDays(wKey,7));
      queueEvidenceCoins(misc,expectedWeekly-paidWeekly,
        "weekly-missions-evidence-"+wKey,
        "Moedas de missões semanais já coletadas sem registro de entrega.",
        expectedWeekly>0);
      if(WEEKLY_MISSIONS.every(d=>rw.weekly.claimed[d.id])){
        if(queueChest(misc,"matMaior",
             "Todas as missões semanais coletadas",
             "weekly-chest-"+wKey,{from:wKey}))
          rw.weekly.chestClaimed=true;
        else if(account.chests.history.some(h=>h.kind==="ganho"&&
             h.type==="matMaior"&&
             h.label==="Todas as missões semanais coletadas"&&
             entryDate(h)>=wKey))
          rw.weekly.chestClaimed=true;
      }
    }
    if(opts.expiredOnly){
      if(bucketHas(misc))
        pushMail(batchId("retro-periodo"),
          "🎁 Recompensas já concluídas",
          "Conferimos o dia/semana que virou: recompensa já concluída "+
          "que constava como não entregue chegou por aqui, uma vez só.\n\n"+
          misc.lines.join("\n"),misc);
    }else{
      /* ----- campanha: fases, marcos e capítulos já vencidos ----- */
      /* fase vencida = estrela registrada (save antigo de 5 fases
         migra só pelas âncoras: fase nova intermediária continua
         pagando normalmente ao ser jogada, não entra no resgate) */
      const stageDone=idx=>!!campaign.stars[idx];
      const chapterDone=ci=>stageDone(ci*20+19)||
        campaign.unlocked>ci*20+19||
        campaign.rewards.includes(CAMPAIGN[ci].reward.id);
      const paidCoins=account.rewards.campaignCoins;
      const campBuckets=CAMPAIGN.map(()=>newBucket());
      let expectedCampCoins=0,unpaidCampCoins=0,axeMinimum=0;
      CAMPAIGN.forEach((ch,ci)=>{
        const bucket=campBuckets[ci];
        let coinStages=0,dropMarks=0;
        ch.stages.forEach((st,si)=>{
          const idx=ci*20+si,kind=campKindOf(si);
          if(!stageDone(idx))return;
          const stageCoins=CAMPAIGN_COIN_STAGE+
            (kind?CAMPAIGN_COIN_MARK:0);
          expectedCampCoins+=stageCoins;
          axeMinimum+=15+({mini:5,elite:10,pre:15,boss:25}[kind]||0);
          if(!paidCoins.stages[idx]){
            paidCoins.stages[idx]=true;
            bucket.coins+=stageCoins;unpaidCampCoins+=stageCoins;
            bucket.entitlements.push("coin-stage-"+idx);
            coinStages++;
          }
          if(kind&&CAMP_DROPS[kind]&&
             !account.drops.campaign[kind+"-"+idx]){
            account.drops.campaign[kind+"-"+idx]=true;
            addItems(bucket,CAMP_DROPS[kind].items);
            bucket.entitlements.push("drop-"+kind+"-"+idx);
            dropMarks++;
          }
        });
        if(chapterDone(ci)){
          expectedCampCoins+=CAMPAIGN_COIN_CHAPTER;
          if(!paidCoins.chapters[ci]){
            paidCoins.chapters[ci]=true;
            bucket.coins+=CAMPAIGN_COIN_CHAPTER;
            unpaidCampCoins+=CAMPAIGN_COIN_CHAPTER;
            bucket.entitlements.push("coin-chapter-"+ci);
            bucket.lines.push("Moedas de conclusão do capítulo "+
              (ci+1)+" que constavam como não entregues.");
          }
          if(!account.drops.campaign["chapter-"+ci]){
            account.drops.campaign["chapter-"+ci]=true;
            addItems(bucket,{po_comum:3,po_avancado:2});
            bucket.entitlements.push("drop-chapter-"+ci);
            bucket.lines.push("Pó de conclusão do capítulo "+
              (ci+1)+" que constava como não entregue.");
          }
          queueChest(bucket,"comum",
            "Capítulo "+(ci+1)+" da campanha concluído",
            "camp-chapter-"+ci);
          if([1,3,5].includes(ci))
            queueChest(bucket,"raro",
              "Capítulo "+(ci+1)+" da campanha concluído",
              "camp-chapter-"+ci+"-raro");
          if(ci===5)
            queueChest(bucket,"supremo",
              "Capítulo 6 da campanha concluído",
              "camp-chapter-5-supremo");
        }
        if(coinStages)
          bucket.lines.push("Moedas de primeira vitória de "+
            coinStages+" fase(s)/marco(s) do capítulo "+(ci+1)+
            " que constavam como não entregues.");
        if(dropMarks)
          bucket.lines.push("Pó de primeira vitória de "+dropMarks+
            " marco(s) do capítulo "+(ci+1)+
            " que constava como não entregue.");
      });
      /* pacote de cada capítulo já completo (fundo/título/anel/
         borda/personagem) + pendências daquele capítulo */
      CAMPAIGN.forEach((ch,ci)=>{
        if(!chapterDone(ci))return;
        const id="retro-capitulo-"+(ci+1);
        const existing=mailMessages().find(m=>m.id===id);
        if(existing&&existing.claimed){
          if(!chapterBgDelivered(ci))
            retro["chapter-bg-delivered-"+ci]=true;
          return;
        }
        if(existing||chapterBgDelivered(ci))return;
        const bucket=campBuckets[ci];
        campBuckets[ci]=newBucket();
        const bg=CHAPTER_BG[ci];
        const unlock=CAMPAIGN_UNLOCKS.find(u=>u.ch===ci);
        bucket.entitlements.push("chapter-mail-"+ci);
        retro["chapter-mail-"+ci]=true;
        pushMail(id,
          "🏅 Capítulo "+(ci+1)+" completo — recompensas do capítulo",
          "Você completou o "+ch.name+" — e o pacote do capítulo "+
          "chegou pelo correio, como deve ser com conquista anterior "+
          "à atualização.\n\nO fundo do quadro de identificação "+
          bg.name+" (cenário do tema do capítulo, com a imagem do "+
          "personagem dele) já está desbloqueado pelo capítulo "+
          "completo — use quando quiser em Editar perfil → Fundo "+
          "do quadro de identificação. Colete este pacote para "+
          "entregar o resto do capítulo: o título "+
          ch.reward.title+", o anel do capítulo no campo e a borda "+
          "do capítulo"+
          (unlock?(", além de confirmar "+byId[unlock.charId].name+
            " desbloqueado na sua coleção"):"")+
          "."+
          (bucket.lines.length
            ?"\n\nTambém veio o que constava como não entregue "+
             "neste capítulo:\n"+bucket.lines.join("\n")
            :"")+
          "\n\nNada aqui duplica recompensa que já constava entregue.",
          bucket,{chapterRewards:[ch.reward.id],
            unlockChars:unlock?[unlock.charId]:[]});
      });
      const campRest=newBucket();
      campBuckets.forEach(bucket=>{
        campRest.coins+=bucket.coins;
        addItems(campRest,bucket.items);
        campRest.chests=campRest.chests.concat(bucket.chests);
        campRest.entitlements=campRest.entitlements
          .concat(bucket.entitlements);
        campRest.lines=campRest.lines.concat(bucket.lines);
      });
      const paidCampLedger=ledgerSum(e=>
        e.reason.indexOf("Campanha —")===0);
      queueEvidenceCoins(campRest,
        expectedCampCoins-paidCampLedger-unpaidCampCoins,
        "campaign-coins-evidence-v10",
        "Moedas de fases/capítulos já vencidos sem registro de entrega no extrato.",
        expectedCampCoins>0);
      const axeMissing=axeMinimum-(campaign.axe||0);
      if(axeMissing>0&&!retro["campaign-axe-evidence-v10"]){
        retro["campaign-axe-evidence-v10"]=true;
        campRest.axe=axeMissing;
        campRest.entitlements.push("campaign-axe-evidence-v10");
        campRest.lines.push("Axé mínimo das fases já vencidas que "+
          "constava como não entregue.");
      }
      if(bucketHas(campRest))
        pushMail(batchId("retro-campanha"),
          "🗺 Recompensas da campanha já vencidas",
          "Conferimos seu Caminho do Axé: recompensa de fase, marco "+
          "ou capítulo já vencido que constava como não entregue "+
          "chegou por aqui, uma vez só.\n\n"+
          campRest.lines.join("\n"),campRest);
      /* ----- Torre: andares já alcançados ----- */
      const towerBucket=newBucket();
      const best=tower.best||1;
      let towerDropMarks=0,unpaidTowerCoins=0;
      TOWER_MILESTONES.forEach(m=>{
        if(best>=m.floor&&!account.drops.tower[m.floor]){
          account.drops.tower[m.floor]=true;
          addItems(towerBucket,m.items);
          towerBucket.entitlements.push("drop-tower-"+m.floor);
          towerDropMarks++;
        }
      });
      for(let f=10;f<=best;f+=10){
        if(!account.rewards.towerMilestoneCoins[f]){
          account.rewards.towerMilestoneCoins[f]=true;
          towerBucket.coins+=300;unpaidTowerCoins+=300;
          towerBucket.entitlements.push("coin-tower-"+f);
        }
      }
      if(towerDropMarks)
        towerBucket.lines.push("Pó de "+towerDropMarks+
          " marco(s) da Torre já alcançado(s) sem registro de entrega.");
      if(unpaidTowerCoins)
        towerBucket.lines.push("Moedas de marco da Torre já "+
          "alcançado sem registro de entrega.");
      const paidTowerLedger=ledgerSum(e=>
        e.reason.indexOf("Marco da Torre")===0);
      queueEvidenceCoins(towerBucket,
        Math.floor(best/10)*300-paidTowerLedger-unpaidTowerCoins,
        "tower-coins-evidence-v10",
        "Moedas de marcos da Torre já alcançados sem registro de entrega no extrato.",
        best>=10);
      [[25,"comum"],[50,"raro"],[75,"raro"],[100,"supremo"]]
        .forEach(([floor,type])=>{
          if(best>=floor)
            queueChest(towerBucket,type,
              "Andar "+floor+" da Torre alcançado","tower-"+floor);
        });
      for(let f=10;f<=best;f+=10)
        queueChest(towerBucket,"matMaior",
          "Marco da Torre — andar "+f+" alcançado","tower-mat-"+f);
      if(bucketHas(towerBucket))
        pushMail(batchId("retro-torre"),
          "🗼 Recompensas da Torre já alcançadas",
          "Conferimos seu recorde da Torre (andar "+best+"): "+
          "recompensa de marco já alcançado que constava como não "+
          "entregue chegou por aqui, uma vez só.\n\n"+
          towerBucket.lines.join("\n"),towerBucket);
      /* ----- boas-vindas e calendário ----- */
      if(!account.wallet.welcomeClaimed){
        account.wallet.welcomeClaimed=true;
        misc.coins+=WELCOME_COINS;
        misc.entitlements.push("welcome-coins");
        retro["welcome-coins"]=true;
        misc.lines.push("Bônus de boas-vindas da conta que constava "+
          "como não entregue.");
      }
      const cal=account.rewards.calendar;
      const expectedCal=CALENDAR_COINS
        .slice(0,Math.max(0,cal.next-1))
        .reduce((s,v)=>s+v,0);
      const paidCal=ledgerSum(e=>
        e.reason.indexOf("Calendário de boas-vindas")===0);
      queueEvidenceCoins(misc,expectedCal-paidCal,
        "calendar-coins-evidence-v10",
        "Moedas do calendário de boas-vindas já coletadas sem registro de entrega.",
        expectedCal>0);
      if(cal.next>7)
        queueChest(misc,"raro","Dia 7 do calendário de boas-vindas",
          "calendar-day7");
      if(bucketHas(misc))
        pushMail(batchId("retro-recompensas"),
          "🎁 Recompensas já concluídas",
          "Conferimos sua conta: recompensa já concluída que "+
          "constava como não entregue chegou por aqui, uma vez só.\n\n"+
          misc.lines.join("\n"),misc);
    }
    if(created.length){
      account.mail.messages=created.concat(account.mail.messages);
      createdCount=created.length;
    }
    persistAccount();
    renderMailHome();
    if(!$("mailScreen").classList.contains("hidden"))renderMail();
  }catch(e){}
  _retroReconciling=false;
  return createdCount;
}
function mailRewardHtml(m){
  const r=m.rewards||{},out=[];
  (r.chapterRewards||[]).forEach(id=>{
    const ci=CAMPAIGN.findIndex(c=>c.reward.id===id);
    if(ci<0)return;
    const bg=CHAPTER_BG[ci],ch=CAMPAIGN[ci];
    out.push("<span class='mail-reward'><span class='mr-bg' aria-hidden='true'>"+
      "<span class='mr-scene' style='background-image:url("+bg.scene+
      ");background-position:"+(bg.scenePos||"50% 50%")+"'></span>"+
      (bg.art?"<span class='mr-char' style='background-image:url("+bg.art+
        ");background-position:"+bg.pos+"'></span>":"")+
      "</span><span>🖼 Fundo "+accEsc(bg.name)+" · Cap. "+(ci+1)+
      "<small>🏅 Título "+accEsc(ch.reward.title)+
      " · anel do capítulo · borda do capítulo<br>"+
      (m.claimed?"Desbloqueado — troque em Editar perfil → Fundo do quadro"
        :"Fundo já desbloqueado pelo capítulo completo — colete para entregar título, anel e borda")+
      "</small></span></span>");
  });
  (r.unlockChars||[]).forEach(id=>{
    if(!byId[id])return;
    out.push("<span class='mail-reward'><span class='mr-ring' "+
      "style='background:conic-gradient(from 210deg,#fff3b0,#c98f2b,#fff3b0)'>"+
      "<img src='"+accEsc(charAvatarSrc(id))+"' alt=''></span><span>"+
      accEsc(byId[id].name)+"<small>"+
      (m.claimed?"Desbloqueado na coleção"
        :"Desbloqueio do capítulo — entra na coleção, sem virar dupe")+
      "</small></span></span>");
  });
  (r.chests||[]).forEach(c=>{
    const d=CHEST_DEFS[c.type];if(!d)return;
    out.push("<span class='mail-reward'><span class='mr-ico' "+
      "aria-hidden='true'>🧰</span><span>"+accEsc(d.name)+
      "<small>"+accEsc(c.label||"Guardado em Baús")+
      " · abra em Baús quando quiser</small></span></span>");
  });
  if(r.axe)out.push("<span class='mail-reward'><span class='mr-ico' "+
    "aria-hidden='true'>◉</span><span>+"+accFmt(r.axe)+
    " Axé da campanha</span></span>");
  if(r.tickets)out.push("<span class='mail-reward'><span class='mr-ico' aria-hidden='true'>🎟️</span><span>"+
    accFmt(r.tickets)+" bilhetes de summon<small>1 bilhete = 1 summon em qualquer banner</small></span></span>");
  if(r.coins)out.push("<span class='mail-reward'><span class='mr-ico' aria-hidden='true'>🪙</span><span>"+
    accFmt(r.coins)+" moedas</span></span>");
  Object.keys(r.items||{}).forEach(id=>{
    const it=itemDef(id);if(!it)return;
    out.push("<span class='mail-reward'><span class='mr-ico' aria-hidden='true'>"+it.ico+"</span><span>"+
      accFmt(r.items[id])+" × "+accEsc(it.name)+"</span></span>");
  });
  if(r.charId&&byId[r.charId]){
    const c=byId[r.charId],owned=account.characters[r.charId].owned;
    out.push("<span class='mail-reward'><span class='mr-ring' style='background:conic-gradient(from 210deg,#fff3b0,#c98f2b,#fff3b0)'>"+
      "<img src='"+accEsc(charAvatarSrc(r.charId))+"' alt=''></span><span>"+
      accEsc(c.name)+"<small>"+(m.claimed?"Cópia entregue"
        :owned?"Você já tem: vira dupe (ou conversão se a EX estiver no máximo)"
        :"Cópia para desbloquear e compor seu time")+"</small></span></span>");
  }
  (r.frames||[]).forEach(id=>{
    const f=frameDefs().find(x=>x.id===id);if(!f)return;
    out.push("<span class='mail-reward'><span class='mr-ring"+
      (f.style==="launch"?" frame-launch":f.style==="collab"?" frame-collab":"")+
      "' style='--frame-a:"+f.a+";--frame-b:"+f.b+"'>"+
      "<img src='"+accEsc(mailAvatarSrc())+"' alt=''></span><span>"+
      accEsc(f.name)+"<small>"+accEsc(f.origin||"Borda do perfil")+
      " · equipe em Editar perfil</small></span></span>");
  });
  return out.length?"<div class='mail-rewards'>"+out.join("")+"</div>":"";
}
function claimMail(id,silent){
  if(!account)return null;
  const m=mailMessages().find(x=>x.id===id);
  if(!m||m.claimed)return null; /* coleta uma vez só */
  const r=m.rewards||{},parts=[];
  m.claimed=true;m.read=true;m.claimedAt=new Date().toISOString();
  (r.entitlements||[]).forEach(k=>{retroLedger()[k]=true});
  (r.chapterRewards||[]).forEach(id=>{
    const ci=CAMPAIGN.findIndex(c=>c.reward.id===id);
    if(ci<0)return;
    if(!campaign.rewards.includes(id))campaign.rewards.push(id);
    campaign.equipped=id;
    retroLedger()["chapter-bg-delivered-"+ci]=true;
    /* fundo já vem desbloqueado pelo capítulo completo: coletar o
       pacote entrega o resto e não desfaz o fundo que o jogador já
       escolheu (ex.: Templo); sem escolha salva, entra este */
    const keepBg=!!_profile.bgId&&_profile.bgId!==id;
    if(!keepBg){_profile.bgId=id;account.profile.bgId=id}
    _profile.titleId=id;
    account.profile.titleId=id;
    parts.push("🖼 Fundo "+CHAPTER_BG[ci].name+
      (keepBg?" já desbloqueado pelo capítulo (sua escolha de fundo foi mantida)"
        :" desbloqueado e já no quadro"));
    parts.push("🏅 Título "+CAMPAIGN[ci].reward.title+
      " + anel e borda do capítulo");
  });
  if((r.chapterRewards||[]).length){
    saveCampaign();saveProfile();applyCosmetic();applyHomeBg();
  }
  (r.unlockChars||[]).forEach(id=>{
    if(!byId[id]||!account.characters[id])return;
    account.characters[id].owned=true;
    account.characters[id].betaCopy=false;
    if(account.banners.campaignUnlocks[id]!=null)
      account.banners.campaignUnlocks[id]=true;
    parts.push("✨ "+byId[id].name+" desbloqueado na coleção");
  });
  (r.chests||[]).forEach(c=>{
    if(!CHEST_DEFS[c.type])return;
    if(c.sourceKey)account.chests.sources[c.sourceKey]=true;
    account.chests.counts[c.type]=
      (account.chests.counts[c.type]||0)+1;
    chestHistoryPush("ganho",c.type,
      c.label||("Correio — "+m.title),"");
    parts.push("🧰 "+CHEST_DEFS[c.type].name+" guardado em Baús");
  });
  if(r.axe){
    campaign.axe=(campaign.axe||0)+r.axe;
    saveCampaign();
    parts.push("◉ +"+accFmt(r.axe)+" Axé da campanha");
  }
  if(r.tickets){
    account.inventory.items.bilhete_summon=
      accInt(account.inventory.items.bilhete_summon,0)+r.tickets;
    parts.push("🎟️ +"+accFmt(r.tickets)+" bilhetes de summon");
  }
  Object.keys(r.items||{}).forEach(itemId=>{
    if(account.inventory.items[itemId]==null)return;
    account.inventory.items[itemId]+=r.items[itemId];
    parts.push(itemQtyText(itemId,r.items[itemId]));
  });
  (r.frames||[]).forEach(fid=>{
    if(!account.frames.owned.includes(fid))account.frames.owned.push(fid);
    const f=frameDefs().find(x=>x.id===fid);
    if(f)parts.push("🖼️ "+f.name+" na coleção de bordas");
  });
  if(r.charId&&byId[r.charId]){
    const copy=receiveCopy(r.charId); /* novo desbloqueia; repetido vira dupe/conversão */
    const name=byId[r.charId].name;
    parts.push(!copy?name+" entregue"
      :copy.type==="novo"?"✨ "+name+" desbloqueado!"
      :copy.type==="dupe"?"👥 +1 dupe de "+name
      :copy.type==="po_avancado"?"Cópia de "+name+" convertida: +1 pó avançado (EX no máximo)"
      :"Cópia de "+name+" convertida: +10 fragmentos (EX no máximo)");
  }
  if(r.coins){
    addCoins(r.coins,"Correio — "+m.title.replace(/^[^\wÀ-ÿ]+/,"").slice(0,80));
    parts.push("🪙 +"+accFmt(r.coins)+" moedas");
  }
  m.claimSummary=parts.join(" · ");
  persistAccount();renderAccountHome();renderCampaignPanel();
  if(!$("mailScreen").classList.contains("hidden"))renderMail();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  if(!$("bannerScreen").classList.contains("hidden"))renderBanners();
  if(!$("chestsScreen").classList.contains("hidden")&&
     typeof renderChests==="function")renderChests();
  if(!silent)accToast("📬 Coletado: "+(m.claimSummary||m.title));
  return m.claimSummary;
}
function claimAllMail(){
  const pending=mailMessages().filter(m=>!m.claimed);
  if(!pending.length)return 0;
  pending.forEach(m=>claimMail(m.id,true));
  accToast("📬 "+pending.length+(pending.length===1
    ?" recompensa coletada do correio!":" recompensas coletadas do correio!"));
  return pending.length;
}
function equipMailFrame(frameId){
  const f=frameDefs().find(x=>x.id===frameId&&x.unlocked);
  if(!f)return;
  _profile.frameId=f.id;
  account.profile.frameId=f.id;
  saveProfile();applyProfile();renderAccountHome();renderMail();
  accToast("🖼️ Moldura equipada: "+f.name);
}
function equipMailChapter(rewardId){
  const ci=CAMPAIGN.findIndex(c=>c.reward.id===rewardId);
  if(ci<0||!campaign.rewards.includes(rewardId)||
     !chapterBgDelivered(ci))return;
  campaign.equipped=rewardId;
  _profile.bgId=rewardId;_profile.titleId=rewardId;
  account.profile.bgId=rewardId;account.profile.titleId=rewardId;
  saveCampaign();saveProfile();applyCosmetic();
  applyProfile();renderAccountHome();renderCampaignPanel();renderMail();
  accToast("🖼 Fundo equipado: "+CHAPTER_BG[ci].name+
    " · 🏅 "+CAMPAIGN[ci].reward.title);
}
function renderMail(){
  if(!account)return;
  const pending=mailPendingCount();
  const msgs=mailMessages();
  $("mailBody").innerHTML=
   "<div class='mail-top'><p>"+(pending
     ?"<b style='color:#ffe9b0'>"+pending+(pending===1?" recompensa esperando":" recompensas esperando")+"</b> para coletar. Saldo: 🎟️ <b style='color:#ffe9b0'>"+
       accFmt(account.inventory.items.bilhete_summon||0)+" bilhetes</b> · 🪙 <b style='color:#ffe9b0'>"+accFmt(account.wallet.coins)+" moedas</b>."
     :"Tudo coletado por aqui. Recompensas e avisos novos chegam nesta caixa.")+"</p>"+
   (pending?"<button class='btn primary' id='btnMailClaimAll' type='button'>📬 Coletar tudo ("+pending+")</button>":"")+
   "</div>"+
   (msgs.length?msgs.map(m=>{
     const frameBtns=m.claimed?(m.rewards.frames||[]).map(fid=>{
       const f=frameDefs().find(x=>x.id===fid);
       if(!f||!f.unlocked)return "";
       const on=account.profile.frameId===fid;
       return "<button class='btn"+(on?"":" primary")+"' type='button' data-mail-equip='"+fid+"'"+
         (on?" disabled":"")+">"+(on?"✓ Moldura equipada":"🖼️ Equipar "+accEsc(f.name))+"</button>";
     }).join(""):"";
     const chapterBtns=m.claimed?(m.rewards.chapterRewards||[])
       .map(id=>{
         const ci=CAMPAIGN.findIndex(c=>c.reward.id===id);
         if(ci<0||!campaign.rewards.includes(id)||
            !chapterBgDelivered(ci))return "";
         const on=_profile.bgId===id&&_profile.titleId===id;
         return "<button class='btn"+(on?"":" primary")+
           "' type='button' data-mail-equip-chapter='"+id+"'"+
           (on?" disabled":"")+">"+
           (on?"✓ Fundo e título em uso"
             :"🖼 Usar fundo "+accEsc(CHAPTER_BG[ci].name)+
              " + título")+"</button>";
       }).join(""):"";
     return "<article class='mail-msg"+(m.claimed?" claimed":"")+"'>"+
      "<h3>"+accEsc(m.title)+"</h3>"+
      "<div class='mail-date'>"+accEsc(accDateTime(m.at))+
      (m.claimed?" · coletado em "+accEsc(accDateTime(m.claimedAt)):"")+"</div>"+
      "<p class='mail-body'>"+accEsc(m.body)+"</p>"+
      mailRewardHtml(m)+
      (m.claimed
        ?"<div class='mail-done'>✓ Coletado"+(m.claimSummary?": "+accEsc(m.claimSummary):"")+"</div>"+
          ((frameBtns||chapterBtns)
            ?"<div class='mail-actions'>"+chapterBtns+frameBtns+"</div>":"")
        :"<div class='mail-actions'><button class='btn primary' type='button' data-mail-claim='"+accEsc(m.id)+"'>🎁 Coletar</button></div>")+
      "</article>";
   }).join("")
   :"<div class='mail-empty'>Nenhuma mensagem ainda. Quando houver recompensa ou aviso, ele aparece aqui.</div>");
  const all=$("btnMailClaimAll");
  if(all)all.addEventListener("click",claimAllMail);
  document.querySelectorAll("[data-mail-claim]").forEach(b=>
    b.addEventListener("click",()=>claimMail(b.dataset.mailClaim)));
  document.querySelectorAll("[data-mail-equip]").forEach(b=>
    b.addEventListener("click",()=>equipMailFrame(b.dataset.mailEquip)));
  document.querySelectorAll("[data-mail-equip-chapter]").forEach(b=>
    b.addEventListener("click",()=>
      equipMailChapter(b.dataset.mailEquipChapter)));
  renderMailHome();
}
function showMail(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  /* conferência retroativa também ao abrir o correio: conquista
     anterior à atualização sem entrega aparece aqui na hora */
  reconcileRetroRewards();
  /* abrir lê as mensagens; o selo continua até coletar a recompensa */
  let changed=false;
  mailMessages().forEach(m=>{if(!m.read){m.read=true;changed=true}});
  if(changed)persistAccount();
  renderMail();
  $("mailScreen").classList.remove("hidden");window.scrollTo(0,0);
}
$("btnOpenMail").addEventListener("click",showMail);
/* navegação: correio entra no voltar/menu como as outras telas */
const _hideAllMail=hideAllScreens;
hideAllScreens=function(){_hideAllMail();$("mailScreen").classList.add("hidden")};
const _currentScreenMail=currentScreen;
currentScreen=function(){
  if(!$("detailModal").classList.contains("hidden"))return "detail";
  if(!$("mailScreen").classList.contains("hidden"))return "mail";
  return _currentScreenMail();
};
const _goBackMail=goBack;
goBack=function(){
  if(currentScreen()==="mail"){showHome();return}
  _goBackMail();
};

/* API interna para as próximas fases (campanha/banners) */
window.JornadaDoAxe={
  get account(){return account},
  addCoins,spendCoins:(n,reason)=>addCoins(-Math.abs(Math.floor(Number(n))||0),reason),
  grantItem,addFragments,claimDaily,receiveCopy,upgradeChar,
  banners:BANNERS,supremeOnlyIds:SUPREME_ONLY_IDS,doSummon,isUnlocked,unlockHowText,summonExclusiveChance,
  playSummonVideo,summonVideo:SUMMON_VIDEO,
  convertFragments,synthesizePowder,rarityOf,rarityLabel,
  claimCalendar,claimTowerDaily,claimMission,missionProgress,
  chests:{defs:CHEST_DEFS,order:CHEST_ORDER,supremeIds:CHARS.filter(c=>rarityOf(c)==="alta").map(c=>c.id),
    total:chestTotal,grant:grantChest,grantTest:grantChestTest,
    resetSourcesTest:resetChestSourcesTest,
    openSelection:openSelectionChest,openMaterial:openMaterialChest,
    eligible:eligibleChestChars,campaignChestsFor,towerChestsFor,show:showChests},
  normalizeAccount,summonPayment,
  mail:{messages:mailMessages,pending:mailPendingCount,claim:claimMail,
    claimAll:claimAllMail,show:showMail,
    reconcile:reconcileRetroRewards,
    chapterBgDelivered},
  frames:frameDefs,
  readyRewardsCount,refreshRewards,showMissions,
  simulateDayRollover,simulateWeekRollover,
  completeDailyMissionsTest,completeWeeklyMissionsTest,resetCalendarTest,
  economy:{calendar:CALENDAR_COINS,dailyMissions:DAILY_MISSIONS,
    dailyBonus:DAILY_BONUS_REWARD,weeklyMissions:WEEKLY_MISSIONS,
    towerDailyTiers:TOWER_DAILY_TIERS,
    pvpParticipation:PVP_PARTICIPATION_COINS,pvpPaidCap:PVP_PAID_CAP},
  upgradeCosts:{powder:UPG_COST_POWDER,dupe:UPG_COST_DUPE},
  save:()=>syncAccountFromGame(),
  prices:{summon:SUMMON_PRICE,summon10:SUMMON10_PRICE,pity:SUMMON_PITY}};
/* ---------- início: carrega a conta ou migra os saves antigos ---------- */
(function initAccount(){
  let raw=null;
  try{raw=JSON.parse(localStorage.getItem(ACCOUNT_KEY)||"null")}catch(e){}
  const acc=raw?normalizeAccount(raw):null;
  if(acc&&raw&&typeof raw==="object"&&(raw.wallet||raw.profile)){
    applyAccountToGame(acc);
  }else{
    /* primeira vez: perfil/Torre/campanha/formação já carregados
       viram a conta, sem perder nada, com o bônus de boas-vindas */
    createAccountFromGame();
    enforceTeamUnlocked(true);
    syncAccountFromGame();
  }
  /* conferência retroativa: conquista anterior à atualização sem
     entrega (fundo de capítulo, moedas, pó, baús) chega pelo
     correio desta conta, uma vez só */
  const retroCreated=reconcileRetroRewards();
  renderAccountHome();renderCampaignPanel();
  if(retroCreated)
    setTimeout(()=>accToast("📬 Conferência de recompensas: "+
      retroCreated+(retroCreated===1
        ?" recompensa de conquista anterior chegou ao correio!"
        :" recompensas de conquistas anteriores chegaram ao correio!")),450);
})();


/* ===== RANKING + PERFIL DE JOGADOR + AMIZADES (2026-12-25) =====
   Top 30 da Torre e da Campanha, perfil clicável e solicitação de
   amizade. A lista vem do servidor do PvP (mesma API/código do jogo):
   ao abrir, o jogo envia seu perfil público + progresso e pede o
   ranking. Sem resposta do servidor, mostra só o SEU progresso real
   neste aparelho — nenhum jogador inventado entra na lista. */
const FRIENDS_KEY="jogo-dos-orixas:amizades:v1";
let _rankBoard="tower",_rankCache={},_rankFriendsServer=[],_rankSoloRetries=0;
function publicProfile(){
  return {name:_profile.name,bio:_profile.bio||"",age:_profile.age||null,
    gender:_profile.gender||"",santo:_profile.santo||"",orunko:_profile.orunko||"",
    avatarCharId:_profile.avatarCharId||null,
    photo:(_profile.photo&&_profile.photo.length<90000)?_profile.photo:"",
    title:typeof equippedTitle==="function"?equippedTitle():""};
}
function myProgress(){
  const done=Object.keys(campaign.stars).length;
  return {towerBest:tower.best||1,towerFloor:tower.floor||1,
    campaignStage:done>=CAMPAIGN_TOTAL?CAMPAIGN_TOTAL:campaign.unlocked,
    campaignDone:done,campaignTotal:CAMPAIGN_TOTAL,
    stars:Object.values(campaign.stars).reduce((a,b)=>a+b,0),axe:campaign.axe||0};
}
function rankScoreText(board,pr){
  if(board==="tower")return {main:"Andar "+(pr.towerBest||1),sub:"recorde da Torre"};
  const done=pr.campaignDone||0;
  return {main:done>=(pr.campaignTotal||CAMPAIGN_TOTAL)?"Caminho completo 🏆"
      :"Fase "+campLabel(Math.min(pr.campaignStage||0,CAMPAIGN_TOTAL-1)),
    sub:done+"/"+(pr.campaignTotal||CAMPAIGN_TOTAL)+" fases · ★ "+(pr.stars||0)};
}
function sentFriends(){
  try{const a=JSON.parse(localStorage.getItem(FRIENDS_KEY)||"[]");
    return Array.isArray(a)?a.filter(x=>x&&x.id):[]}catch(e){return[]}
}
function saveSentFriends(list){
  try{localStorage.setItem(FRIENDS_KEY,JSON.stringify(list.slice(0,100)))}catch(e){}
}
function playerAvatarSrc(pl){
  if(pl.photo&&(pl.photo.startsWith("data:image/")||pl.photo.startsWith("https://")||pl.photo.startsWith("assets/")))return pl.photo;
  if(pl.avatarCharId&&byId[pl.avatarCharId])return charAvatarSrc(pl.avatarCharId);
  return _profileDefaultPhoto;
}
function normRankEntry(raw,i){
  if(!raw||typeof raw!=="object")return null;
  const pr=(raw.progress&&typeof raw.progress==="object")?raw.progress:raw;
  const pf=(raw.profile&&typeof raw.profile==="object")?raw.profile:raw;
  return {id:String(raw.id||raw.playerId||raw.accountId||("jogador-"+i)),
    name:String(pf.name||raw.name||"Jogador").slice(0,40),
    bio:String(pf.bio||"").slice(0,160),
    age:(Number(pf.age)>=5&&Number(pf.age)<=120)?Math.floor(Number(pf.age)):null,
    gender:GENDER_LABEL[pf.gender]?pf.gender:"",
    santo:String(pf.santo||"").slice(0,40),orunko:String(pf.orunko||"").slice(0,60),
    photo:typeof pf.photo==="string"?pf.photo:"",
    avatarCharId:byId[pf.avatarCharId]?pf.avatarCharId:null,
    title:String(pf.title||"").slice(0,60),online:!!raw.online,lastSeen:Number(raw.lastSeen)||0,
    progress:{towerBest:accInt(pr.towerBest!=null?pr.towerBest:pr.best,1),
      towerFloor:accInt(pr.towerFloor!=null?pr.towerFloor:pr.floor,1),
      campaignStage:accInt(pr.campaignStage!=null?pr.campaignStage:pr.stage,0),
      campaignDone:accInt(pr.campaignDone!=null?pr.campaignDone:pr.done,0),
      campaignTotal:accInt(pr.campaignTotal,0)||CAMPAIGN_TOTAL,
      stars:accInt(pr.stars,0),axe:accInt(pr.axe,0)}};
}
function rankRowHtml(pl,pos,board,isMe){
  const sc=rankScoreText(board,pl.progress);
  const meta=[profileMetaText(pl),pl.title?"🏅 "+pl.title:""].filter(Boolean).join(" · ");
  return "<button class='rank-row"+(isMe?" me":"")+(pos===1?" top1":"")+"' type='button' data-rank-player='"+accEsc(pl.id)+"'"+
    " aria-label='Ver perfil de "+accEsc(pl.name)+(isMe?" (você)":"")+", "+pos+"º lugar'>"+
    "<span class='rank-pos'>"+(pos===1?"🥇":pos===2?"🥈":pos===3?"🥉":pos+"º")+"</span>"+
    "<img class='rank-ava' src='"+accEsc(playerAvatarSrc(pl))+"' alt=''>"+
    "<span class='rank-main'><span class='rank-name'>"+accEsc(pl.name)+(isMe?" (você)":"")+"</span>"+
    "<span class='rank-sub'>"+accEsc(meta||pl.bio||"Toque para ver o perfil")+"</span></span>"+
    "<span class='rank-score'>"+accEsc(sc.main)+"<small>"+accEsc(sc.sub)+"</small></span></button>";
}
let _rankPlayers={};
async function renderRanking(force){
  const body=$("rankingBody");if(!body)return;
  $("rankTabTower").classList.toggle("on",_rankBoard==="tower");
  $("rankTabCampaign").classList.toggle("on",_rankBoard==="campaign");
  $("rankTabTower").setAttribute("aria-selected",_rankBoard==="tower");
  $("rankTabCampaign").setAttribute("aria-selected",_rankBoard==="campaign");
  const board=_rankBoard,me=Object.assign(publicProfile(),
    {id:"eu",progress:myProgress()});
  body.innerHTML="<div class='rank-empty'>Sincronizando e carregando os 30 melhores…</div>";
  let list=null,note="";
  try{
    /* forca a sincronizacao do proprio perfil ANTES de listar: quem
       acabou de abrir/ativar entra no ranking na hora */
    if(typeof socSync==="function")await socSync();
    const resp=await pvpApi("leaderboard",{board,profile:publicProfile(),progress:myProgress()});
    const raw=(resp&&(resp.players||resp.ranking||resp.list||resp.top))||null;
    if(Array.isArray(raw)){
      list=raw.map(normRankEntry).filter(Boolean);
      const key=board==="tower"?(x=>x.progress.towerBest):(x=>x.progress.campaignStage*1000+x.progress.stars);
      list.sort((a,b)=>key(b)-key(a));list=list.slice(0,30);
      if(resp.meId&&typeof _soc!=="undefined")_soc.meId=resp.meId;
      if(Array.isArray(resp.friends))_rankFriendsServer=resp.friends.map(normRankEntry).filter(Boolean);
      if(typeof socSync==="function")socSync();
    }else note="O servidor ainda não devolveu a lista de jogadores.";
  }catch(e){
    note=(typeof pvpIsAuthError==="function"&&pvpIsAuthError(e))
      ?"Para sincronizar com os outros jogadores, entre uma vez no PvP online com seu código de acesso."
      :"Sem conexão com o ranking online agora — tente de novo em instantes.";
  }
  if(board!==_rankBoard)return; /* trocou de aba enquanto carregava */
  _rankCache[board]={at:Date.now(),list,note};
  drawRanking(board,list,me,note);
  if(list&&list.length<=1&&_rankSoloRetries<3){_rankSoloRetries++;
    setTimeout(()=>{const scr=$("rankingScreen");
      if(scr&&!scr.classList.contains("hidden"))renderRanking(true)},10000);}
}
function drawRanking(board,list,me,note){
  const body=$("rankingBody");_rankPlayers={eu:me};
  if(list&&list.length){
    list.forEach(pl=>{_rankPlayers[pl.id]=pl});
    const myName=me.name;
    body.innerHTML="<div class='rank-list'>"+list.map((pl,i)=>
      rankRowHtml(pl,i+1,board,pl.id==="eu"||(typeof _soc!=="undefined"&&_soc.meId&&pl.id===_soc.meId))).join("")+"</div>"+
      (list.length===1?"<div class='rank-empty' style='margin-top:10px'><b>Por enquanto só você sincronizou neste ranking.</b><br>"+
        "Os outros jogadores aparecem aqui assim que abrirem o jogo uma vez na versão atual, com internet — "+
        "não precisa fazer nada além de jogar. Esta tela confere de novo sozinha em instantes.</div>":"")+
      (list.some(pl=>pl.name===myName)?"":
        "<p class='screen-sub' style='margin-top:10px'>Você ainda não entrou nos 30 — seu progresso: <b>"+
        accEsc(rankScoreText(board,me.progress).main)+"</b>. Continue jogando para subir.</p>");
  }else{
    body.innerHTML="<div class='rank-list'>"+rankRowHtml(me,1,board,true)+"</div>"+
      "<div class='rank-empty' style='margin-top:10px'><b>Ainda não há outros jogadores sincronizados neste ranking.</b><br>"+
      accEsc(note||"")+"<br>Seu progresso acima já é o que vale para a sua posição: "+
      (board==="tower"?"recorde no andar "+me.progress.towerBest+" da Torre."
        :me.progress.campaignDone+" de "+CAMPAIGN_TOTAL+" fases da campanha vencidas.")+"</div>";
  }
  body.querySelectorAll("[data-rank-player]").forEach(b=>
    b.addEventListener("click",()=>{
      const pl=_rankPlayers[b.dataset.rankPlayer];
      if(pl)openPlayerProfile(pl,pl.id==="eu");
    }));
  renderFriends();
}
function renderFriends(){
  const el=$("friendsBody");if(!el)return;
  const sent=sentFriends();
  const rows=_rankFriendsServer.map(pl=>
    "<div class='friend-row'><img class='rank-ava' src='"+accEsc(playerAvatarSrc(pl))+"' alt=''>"+
    "<span class='rank-main'><span class='rank-name'>"+accEsc(pl.name)+"</span>"+
    "<span class='rank-sub'>"+accEsc(profileMetaText(pl)||pl.bio||"Amigo")+"</span></span>"+
    "<span class='friend-state'>Amigo ✓</span></div>").join("")+
    sent.map(f=>
    "<div class='friend-row'><img class='rank-ava' src='"+accEsc(playerAvatarSrc(f))+"' alt=''>"+
    "<span class='rank-main'><span class='rank-name'>"+accEsc(f.name)+"</span>"+
    "<span class='rank-sub'>Solicitação enviada"+(f.localOnly?" (guardada neste aparelho até sincronizar)":"")+"</span></span>"+
    "<span class='friend-state'>Pendente</span></div>").join("");
  el.innerHTML=rows||"<div class='rank-empty'>Nenhuma amizade ainda. Toque num jogador do ranking e envie uma solicitação de amizade.</div>";
}
function openPlayerProfile(pl,isMe){
  const pr=pl.progress||myProgress();
  const meta=profileMetaText(pl);
  const facts=[
    "<span class='player-fact'>🗼 Torre <b>recorde andar "+(pr.towerBest||1)+"</b></span>",
    "<span class='player-fact'>🗺 Campanha <b>"+(pr.campaignDone||0)+"/"+(pr.campaignTotal||CAMPAIGN_TOTAL)+" fases</b></span>",
    "<span class='player-fact'>★ <b>"+(pr.stars||0)+" estrelas</b></span>"];
  if(pl.santo)facts.push("<span class='player-fact'>Santo iniciado <b>"+accEsc(pl.santo)+"</b></span>");
  if(pl.orunko)facts.push("<span class='player-fact'>Orunkó <b>"+accEsc(pl.orunko)+"</b></span>");
  const already=sentFriends().some(f=>f.id===pl.id);
  $("playerBox").innerHTML=
    "<span class='player-ava-wrap'><img class='player-ava' src='"+accEsc(playerAvatarSrc(pl))+"' alt='Foto de perfil de "+accEsc(pl.name)+"'></span>"+
    (meta?"<div class='player-meta'>"+accEsc(meta)+"</div>":"")+
    "<h2 id='playerModalName'>"+accEsc(pl.name)+(isMe?" (você)":"")+"</h2>"+
    (pl.title?"<div class='player-meta'>🏅 "+accEsc(pl.title)+"</div>":"")+
    (pl.bio?"<p class='player-bio'>"+accEsc(pl.bio)+"</p>"
      :"<p class='player-bio' style='color:var(--dim);font-style:italic'>Sem biografia ainda.</p>")+
    "<div class='player-facts'>"+facts.join("")+"</div>"+
    "<div class='player-actions'>"+
    (isMe
      ?"<button class='btn primary' id='btnPlayerEdit' type='button'>✎ Editar meu perfil</button>"
      :"<button class='btn primary' id='btnPlayerFriend' type='button'"+(already?" disabled":"")+">"+
       (already?"🤝 Solicitação enviada ✓":"🤝 Adicionar como amigo")+"</button>")+
    "<button class='btn' id='btnPlayerBack' type='button'>← Voltar</button></div>"+
    "<div class='acc-msg' id='playerMsg' role='status' aria-live='polite'></div>";
  $("playerModal").classList.remove("hidden");
  $("btnPlayerBack").addEventListener("click",()=>$("playerModal").classList.add("hidden"));
  const ed=$("btnPlayerEdit");
  if(ed)ed.addEventListener("click",()=>{
    $("playerModal").classList.add("hidden");openProfileEditor("bio")});
  const fr=$("btnPlayerFriend");
  if(fr)fr.addEventListener("click",async()=>{
    fr.disabled=true;fr.textContent="Enviando solicitação…";
    let localOnly=false;
    try{await pvpApi("friendRequest",{targetId:pl.id,profile:publicProfile()})}
    catch(e){localOnly=true}
    const sent=sentFriends();
    if(!sent.some(f=>f.id===pl.id)){
      sent.unshift({id:pl.id,name:pl.name,photo:pl.photo||"",
        avatarCharId:pl.avatarCharId||null,localOnly,at:new Date().toISOString()});
      saveSentFriends(sent);
    }
    fr.textContent="🤝 Solicitação enviada ✓";
    $("playerMsg").textContent=localOnly
      ?"Solicitação guardada neste aparelho — ela sincroniza quando o servidor responder."
      :"Solicitação de amizade enviada para "+pl.name+".";
    renderFriends();
  });
}
$("playerModal").addEventListener("click",e=>{
  if(e.target.id==="playerModal")e.currentTarget.classList.add("hidden")});
function showRanking(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  $("rankingScreen").classList.remove("hidden");window.scrollTo(0,0);
  _rankSoloRetries=0;renderRanking(true);
}
$("btnOpenRanking").addEventListener("click",showRanking);
$("rankTabTower").addEventListener("click",()=>{_rankBoard="tower";renderRanking(false)});
$("rankTabCampaign").addEventListener("click",()=>{_rankBoard="campaign";renderRanking(false)});
const _hideAllRank=hideAllScreens;
hideAllScreens=function(){_hideAllRank();$("rankingScreen").classList.add("hidden")};
const _currentScreenRank=currentScreen;
currentScreen=function(){
  if(!$("rankingScreen").classList.contains("hidden"))return "ranking";
  return _currentScreenRank();
};
const _goBackRank=goBack;
goBack=function(){
  if(currentScreen()==="ranking"){showHome();return}
  _goBackRank();
};
const _showHomeRank=showHome;
showHome=function(){
  _showHomeRank();
  const el=$("homeProgRanking");
  if(el)el.textContent="Você: Torre andar "+(tower.best||1)+" · Campanha "+
    Object.keys(campaign.stars).length+"/"+CAMPAIGN_TOTAL+" fases";
};

/* ===== VOLTAR INFERIOR (2026-12-25) =====
   Botão fixo embaixo nas telas internas que rolam, para voltar sem
   rolar até o topo (pedido do Jeferson). Usa o mesmo data-nav do
   Voltar do topo, então o destino é sempre o mesmo de cada tela —
   inclusive Baús, onde voltar fecha primeiro a escolha/resultado.
   Fora dele: inicial (já é o começo), batalha (campo fixo, Voltar
   na barra do topo), resultado e ficha (Voltar fixo no topo da
   própria tela/ficha). Na seleção de time ele fica acima da barra
   de Limpar/Aleatórios/Batalhar. */
const BACK_BOTTOM_SCREENS={info:1,chars:1,elems:1,ranking:1,missions:1,banners:1,
  chests:1,inventory:1,account:1,upgrade:1,select:1,mail:1};
function updateBackBottom(){
  const b=$("btnBackBottom");if(!b)return;
  const scr=currentScreen();
  b.classList.toggle("hidden",!BACK_BOTTOM_SCREENS[scr]);
  b.classList.toggle("above-selbar",scr==="select");
}
document.addEventListener("click",()=>{updateBackBottom();setTimeout(updateBackBottom,0)});
window.addEventListener("scroll",updateBackBottom,{passive:true});
setInterval(updateBackBottom,400);
updateBackBottom();

applyProfile();
showHome(); /* tela inicial: perfil + modos + personagens, sem seleção */
if(_welcomeJustGranted)setTimeout(()=>accToast("🎁 Bônus de boas-vindas: +"+accFmt(WELCOME_COINS)+" moedas"),350);


/* ===== SOCIAL v2 (2026-12-26): presença, busca, amizade completa,
   mensagens/emojis entre amigos. Identidade = código de acesso
   (nunca exposto); perfil público é o que o jogador preencheu. */
let _soc={meId:null,friends:[],requests:[],sent:[],unread:{},players:[],chatWith:null,chatTimer:null};
function socOnline(pl){return !!(pl&&(pl.online||(pl.lastSeen&&Date.now()-pl.lastSeen<90000)))}
function socDot(pl){return "<span class='soc-dot"+(socOnline(pl)?" on":"")+"' title='"+(socOnline(pl)?"Online agora":"Offline")+"'></span>"}
let _socSyncInFlight=null,_socRetryTimers=[];
async function socSync(){
  if(_socSyncInFlight)return _socSyncInFlight; /* um sync por vez */
  _socSyncInFlight=socSyncOnce();
  try{return await _socSyncInFlight}finally{_socSyncInFlight=null}
}
function socSyncRetry(){
  _socRetryTimers.forEach(clearTimeout);_socRetryTimers=[];
  [0,3000,10000].forEach(ms=>{_socRetryTimers.push(setTimeout(async()=>{
    const r=await socSync();
    if(r){_socRetryTimers.forEach(clearTimeout);_socRetryTimers=[];}
  },ms))});
}
async function socSyncOnce(){
  if(typeof pvpStoredCode!=="function"||!pvpStoredCode())return null;
  try{
    const r=await pvpApi("sync",{profile:publicProfile(),progress:myProgress()});
    _soc.meId=r.meId;_soc.friends=(r.friends||[]).map(normRankEntry).filter(Boolean);
    _soc.requests=(r.friendRequests||[]).map(normRankEntry).filter(Boolean);
    _soc.sent=(r.sentRequests||[]).map(normRankEntry).filter(Boolean);
    _soc.unread=r.unread||{};_rankFriendsServer=_soc.friends;
    _soc.friends.concat(_soc.requests,_soc.sent).forEach(p=>{_rankPlayers[p.id]=p});
    socBadge();if(typeof renderFriends==="function")renderFriends();
    return r;
  }catch(e){return null}
}
function socConfirm(msg){
  return new Promise(res=>{
    let m=document.getElementById("socConfirmModal");
    if(!m){m=document.createElement("div");m.id="socConfirmModal";m.className="modal hidden";
      m.innerHTML="<div class='modal-box'><p id='socConfirmMsg'></p>"+
        "<div class='res-btns'><button class='btn primary' id='socConfirmYes' type='button'>Sim</button>"+
        "<button class='btn' id='socConfirmNo' type='button'>Cancelar</button></div></div>";
      document.body.appendChild(m);}
    m.querySelector("#socConfirmMsg").textContent=msg;
    m.classList.remove("hidden");
    const done=v=>{m.classList.add("hidden");res(v)};
    m.querySelector("#socConfirmYes").onclick=()=>done(true);
    m.querySelector("#socConfirmNo").onclick=()=>done(false);
    m.onclick=e=>{if(e.target===m)done(false)};
  });
}
function socBadge(){
  const n=_soc.requests.length+Object.values(_soc.unread).reduce((a,b)=>a+b,0);
  let b=document.getElementById("socBadge");
  const card=document.getElementById("btnOpenRanking");
  if(card&&!b){b=document.createElement("span");b.id="socBadge";b.className="soc-badge";card.appendChild(b)}
  if(b){b.textContent=n>0?String(n):"";b.style.display=n>0?"":"none"}
}
renderFriends=function(){
  const el=$("friendsBody");if(!el)return;
  const row=(pl,actions,sub)=>"<div class='friend-row'><img class='rank-ava' src='"+accEsc(playerAvatarSrc(pl))+"' alt=''>"+
    "<span class='rank-main'><span class='rank-name'>"+socDot(pl)+accEsc(pl.name)+"</span>"+
    "<span class='rank-sub'>"+accEsc(sub||profileMetaText(pl)||pl.bio||(socOnline(pl)?"Online agora":"Offline"))+"</span></span>"+actions+"</div>";
  let html="";
  if(_soc.requests.length)html+="<p class='screen-sub'><b>Solicitações recebidas</b></p>"+_soc.requests.map(pl=>row(pl,
    "<span class='soc-actions'><button class='btn primary soc-btn' data-soc-accept='"+pl.id+"'>Aceitar</button>"+
    "<button class='btn soc-btn' data-soc-refuse='"+pl.id+"'>Recusar</button></span>","Quer ser seu amigo")).join("");
  html+=_soc.friends.map(pl=>{
    const un=_soc.unread[pl.id]||0;
    return row(pl,"<span class='soc-actions'><button class='btn primary soc-btn' data-soc-chat='"+pl.id+"'>💬 Conversar"+(un?" ("+un+")":"")+"</button>"+
    "<button class='btn soc-btn' data-soc-remove='"+pl.id+"' title='Remover amizade'>✕</button></span>");
  }).join("");
  html+=_soc.sent.map(pl=>row(pl,"<span class='friend-state'>Pendente</span>","Solicitação enviada")).join("");
  el.innerHTML=html||"<div class='rank-empty'>Nenhuma amizade ainda. Busque um jogador acima ou toque num nome do ranking e envie uma solicitação.</div>";
  el.querySelectorAll("[data-soc-accept]").forEach(b=>b.onclick=async()=>{await pvpApi("friendRespond",{targetId:b.dataset.socAccept,accept:true});await socSync()});
  el.querySelectorAll("[data-soc-refuse]").forEach(b=>b.onclick=async()=>{await pvpApi("friendRespond",{targetId:b.dataset.socRefuse,accept:false});await socSync()});
  el.querySelectorAll("[data-soc-remove]").forEach(b=>b.onclick=async()=>{if(await socConfirm("Remover esta amizade?")){await pvpApi("friendRemove",{targetId:b.dataset.socRemove});await socSync()}});
  el.querySelectorAll("[data-soc-chat]").forEach(b=>b.onclick=()=>socOpenChat(_rankPlayers[b.dataset.socChat]));
};
function socEnsureUi(){
  if(document.getElementById("socSearch"))return;
  const scr=$("rankingScreen");if(!scr)return;
  const wrap=document.createElement("div");wrap.className="soc-search";
  wrap.innerHTML="<input id='socSearch' type='search' placeholder='🔎 Buscar jogador pelo nome…' autocomplete='off'>"+
    "<div id='socResults'></div>";
  const tabs=scr.querySelector(".rank-tabs");scr.insertBefore(wrap,tabs);
  let t=null;
  wrap.querySelector("#socSearch").addEventListener("input",e=>{
    clearTimeout(t);const q=e.target.value.trim();
    t=setTimeout(async()=>{
      const box=$("socResults");
      if(q.length<2){box.innerHTML="";return}
      box.innerHTML="<div class='rank-empty'>Buscando…</div>";
      try{
        const r=await pvpApi("players",{q,profile:publicProfile(),progress:myProgress()});
        const list=(r.players||[]).map(normRankEntry).filter(Boolean);
        list.forEach(p=>{_rankPlayers[p.id]=p});
        box.innerHTML=list.length?list.map(pl=>"<button class='rank-row' type='button' data-soc-player='"+pl.id+"'>"+
          "<img class='rank-ava' src='"+accEsc(playerAvatarSrc(pl))+"' alt=''><span class='rank-main'>"+
          "<span class='rank-name'>"+socDot(pl)+accEsc(pl.name)+"</span><span class='rank-sub'>"+
          accEsc(socOnline(pl)?"Online agora":"Offline")+" · Torre andar "+(pl.progress.towerBest||1)+"</span></span></button>").join("")
          :"<div class='rank-empty'>Nenhum jogador com esse nome ainda. Ele precisa abrir o jogo uma vez para aparecer.</div>";
        box.querySelectorAll("[data-soc-player]").forEach(b=>b.onclick=()=>openPlayerProfile(_rankPlayers[b.dataset.socPlayer],false));
      }catch(err){box.innerHTML="<div class='rank-empty'>Sem conexão para buscar agora.</div>"}
    },350);
  });
  const modal=document.createElement("div");modal.id="socChatModal";modal.className="modal hidden";
  modal.innerHTML="<div class='modal-box soc-chat-box'><h2 id='socChatName'></h2>"+
    "<div id='socChatMsgs' class='soc-msgs'></div>"+
    "<div class='soc-emojis'>"+["😀","❤️","🔥","👏","🙏","⚔️","🏆","🌿"].map(e=>"<button type='button' data-soc-emoji='"+e+"'>"+e+"</button>").join("")+"</div>"+
    "<div class='soc-send'><input id='socChatInput' maxlength='500' placeholder='Mensagem…' autocomplete='off'>"+
    "<button class='btn primary' id='socChatSend' type='button'>Enviar</button></div>"+
    "<button class='btn' id='socChatClose' type='button'>← Voltar</button></div>";
  document.body.appendChild(modal);
  modal.querySelector("#socChatClose").onclick=socCloseChat;
  modal.addEventListener("click",e=>{if(e.target===modal)socCloseChat()});
  const send=async txt=>{
    const input=$("socChatInput");const text=(txt!=null?txt:input.value).trim();
    if(!text||!_soc.chatWith)return;input.value="";
    try{await pvpApi("msgSend",{targetId:_soc.chatWith.id,text});await socLoadMsgs()}
    catch(e){if(typeof accToast==="function")accToast(e.message||"Não foi possível enviar.")}
  };
  modal.querySelector("#socChatSend").onclick=()=>send();
  modal.querySelector("#socChatInput").addEventListener("keydown",e=>{if(e.key==="Enter")send()});
  modal.querySelectorAll("[data-soc-emoji]").forEach(b=>b.onclick=()=>send(b.dataset.socEmoji));
}
async function socLoadMsgs(){
  if(!_soc.chatWith)return;
  try{
    const r=await pvpApi("msgList",{targetId:_soc.chatWith.id});
    const box=$("socChatMsgs");
    box.innerHTML=(r.msgs||[]).map(m=>"<div class='soc-msg"+(m.from===_soc.meId?" me":"")+"'>"+accEsc(m.text)+
      "<small>"+new Date(m.at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})+"</small></div>").join("")
      ||"<div class='rank-empty'>Nenhuma mensagem ainda. Diga oi! 👋</div>";
    box.scrollTop=box.scrollHeight;
    if(_soc.unread[_soc.chatWith.id]){_soc.unread[_soc.chatWith.id]=0;socBadge();renderFriends()}
  }catch(e){}
}
function socOpenChat(pl){
  if(!pl)return;socEnsureUi();_soc.chatWith=pl;
  $("socChatName").innerHTML=socDot(pl)+accEsc(pl.name);
  $("socChatModal").classList.remove("hidden");socLoadMsgs();
  clearInterval(_soc.chatTimer);_soc.chatTimer=setInterval(socLoadMsgs,5000);
}
function socCloseChat(){
  $("socChatModal").classList.add("hidden");_soc.chatWith=null;clearInterval(_soc.chatTimer);socSync();
}
const _socOpenProfile=openPlayerProfile;
openPlayerProfile=function(pl,isMe){
  _socOpenProfile(pl,isMe);
  if(isMe||!pl||pl.id==="eu")return;
  const box=$("playerBox");if(!box)return;
  const isFriend=_soc.friends.some(f=>f.id===pl.id);
  const extra=document.createElement("div");extra.className="player-actions";
  extra.innerHTML=(isFriend?"<button class='btn primary' id='socProfChat' type='button'>💬 Conversar</button>":"")+
    "<button class='btn' id='socProfBlock' type='button'>🚫 Bloquear</button>";
  box.appendChild(extra);
  const c=extra.querySelector("#socProfChat");if(c)c.onclick=()=>{$("playerModal").classList.add("hidden");socOpenChat(pl)};
  extra.querySelector("#socProfBlock").onclick=async()=>{
    if(!await socConfirm("Bloquear "+pl.name+"? Ele não poderá te enviar solicitação nem mensagens."))return;
    await pvpApi("block",{targetId:pl.id});$("playerModal").classList.add("hidden");await socSync();
  };
};
(function socBoot(){
  let started=false;
  const start=()=>{
    if(started)return;started=true; /* sem duplicar interval/listeners */
    socEnsureUi();
    socSyncRetry(); /* 0s/3s/10s: cobre rede lenta e ativacao recem-feita */
    setInterval(()=>{if(!document.hidden)socSync()},45000);
    document.addEventListener("visibilitychange",()=>{
      if(!document.hidden)socSyncRetry()});
    window.addEventListener("online",()=>socSyncRetry());
    window.addEventListener("orixas-activated",()=>socSyncRetry());
    const gateBtn=document.getElementById("gateBtn");
    if(gateBtn)gateBtn.addEventListener("click",()=>{
      setTimeout(()=>socSyncRetry(),1200)});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();

/* ===== TESTE 2026-12-26: botões laterais + limpeza UI (só teste) ===== */
(function(){
  /* velocidade: Calmo/Normal/Ágil */
  if(typeof SPEED_LABEL!=="undefined"){SPEED_LABEL.lento="Calmo";SPEED_LABEL.rapido="Ágil";
    if(typeof setSpeed==="function"&&typeof speedMode!=="undefined")setSpeed(speedMode);}
  /* trilho no canto inferior direito do deck: AUTO / Pular EX /
     Velocidade fora do campo, para os personagens usarem a
     largura toda sem botão cobrindo ninguém */
  const arena=document.querySelector(".command-deck")||
    document.getElementById("field")||document.getElementById("arena");
  if(arena&&!document.getElementById("battleRail")){
    const rail=document.createElement("div");rail.id="battleRail";
    const mk=(id,ico,lbl)=>{const b=document.getElementById(id);if(!b)return;
      b.classList.add("rail-btn");
      b.innerHTML="<span class='rail-ico' aria-hidden='true'>"+ico+"</span><span class='rail-lbl'>"+lbl+"</span>";
      rail.appendChild(b);return b};
    mk("btnAuto","🤖","AUTO");
    mk("btnExFast","⏭",(typeof skipCutscenes!=="undefined"&&skipCutscenes)?"Pulado ✓":"Pular EX");
    const sp=mk("btnSpeed",(typeof SPEED_ICON!=="undefined"?SPEED_ICON[speedMode]:"⏱"),
      (typeof SPEED_LABEL!=="undefined"?SPEED_LABEL[speedMode]:"Normal"));
    arena.appendChild(rail);
    /* rótulo da velocidade acompanha o modo */
    if(sp){const sync=()=>{const l=sp.querySelector(".rail-lbl");
      if(l&&typeof SPEED_LABEL!=="undefined"&&typeof speedMode!=="undefined")l.textContent=SPEED_LABEL[speedMode];
      const ic=sp.querySelector(".rail-ico");
      if(ic&&typeof SPEED_ICON!=="undefined")ic.textContent=SPEED_ICON[speedMode];
      sp.classList.toggle("on",typeof speedMode!=="undefined"&&speedMode==="rapido")};
      sp.addEventListener("click",()=>setTimeout(sync,0));sync();}
  }
  /* inicial: secundários viram faixa de ícones */
  document.querySelectorAll(".home-modes .mc-title").forEach(t=>{
    t.textContent=t.textContent.replace("Invocação · banners temáticos","Invocação")
      .replace("Torre dos Orixás","Torre");});
  const modes=document.querySelector(".home-modes");
  if(modes&&!document.getElementById("homeStrip")){
    const strip=document.createElement("div");strip.id="homeStrip";
    /* ordem dos ícones pedida pelo Jeferson: 1º Invocação (desce do
       cartão grande), 2º Missões, 3º PvP, 4º Mochila; os outros
       depois, em qualquer ordem. Campanha, Torre e Personagens
       ficam nos cartões grandes. */
    const ordered=["#btnOpenBanners","#btnOpenMissions",
      '[data-open-mode="pvp"]',"#btnOpenInventory"]
      .map(sel=>modes.querySelector(sel)).filter(Boolean);
    const rest=[...modes.querySelectorAll(".mode-card")].filter(card=>
      !ordered.includes(card)&&card.id!=="btnOpenChars"&&
      card.dataset.openMode!=="campaign"&&card.dataset.openMode!=="tower");
    const sec=[...ordered,...rest];
    sec.forEach(card=>{
      card.classList.add("strip-btn");
      const t=card.querySelector(".mc-title");
      if(t)t.textContent=t.textContent.replace("Invocação · banners temáticos","Invocação")
        .replace("Batalha livre","Livre").replace("PvP online","PvP")
        .replace("Inventário","Mochila").replace("Minha conta","Conta");
      strip.appendChild(card);
    });
    modes.appendChild(strip);
  }
  /* girar/redimensionar reposiciona as fileiras (fieldPos depende da largura) */
  let rzT=null;
  window.addEventListener("resize",()=>{clearTimeout(rzT);rzT=setTimeout(()=>{
    const bs=document.getElementById("battleScreen");
    if(bs&&!bs.classList.contains("hidden")&&typeof B!=="undefined"&&B&&typeof renderTeams==="function")renderTeams();
  },120)});
})();

window.__orixasReady=true;
