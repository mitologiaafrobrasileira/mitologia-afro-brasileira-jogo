  else if(B.executing)info.textContent=B.mode==="pvp"?"Resolvendo o turno dos dois jogadores…":"";
  else if(B.mode==="pvp"&&B.pvpSubmitted)info.textContent="Jogada enviada — aguardando o adversário…";
  else if(B.turn!=="player")info.textContent="Turno inimigo — IA com "+(B.enemyActionLimit||actionLimitFor("enemy"))+" ação(ões) · "+aliveCount("enemy")+" vivo(s)";
  else if(B.prompt)info.textContent=B.prompt;
  else if(B.actions>0){
    /* resumo da compra na frente da linha: quantas repetidas
       fundiram neste turno (e os orbes que renderam), para a
       fusão automática nunca passar despercebida */
    const df=B.drawFusions||{player:0,enemy:0};
    const fuseSummary=df.player||df.enemy
      ?"★ Chegada: você "+df.player+" (+"+df.player+"◉)"+
       (B.mode!=="pvp"?" · adv. "+df.enemy:"")+" · ":"";
    info.textContent=fuseSummary+(B.mode==="pvp"?"PvP · Turno "+B.round+" — ":"Turno "+B.round+" — ")+
    aliveCount("player")+" vivos · "+actionLimit+" ações: escolha "+B.actions+
    (aliveCount("player")===1?" (último vivo ganha 2)":"");}
  else info.textContent=B.mode==="pvp"?"Slots completos — enviando a jogada…":"Slots completos — batalha começando…";
  clear.disabled=B.busy||B.turn!=="player"||B.over||(!B.queue.length&&!B.movesUsed);
}
let _handSig="";
function renderHand(){
  const el=$("hand");
  const sig=B.hand.map(card=>{if(!card)return"-";const u=B.player.find(x=>x.cid===card.cid);
    return card.uid+":"+card.rank+(card.ult?"u":"")+(u&&isTransformed(u)?"T"+u.stacks.tf:"")+(!u||!u.alive||u.out||hasFx(u,"silence")||hasFx(u,"stun")||hasFx(u,"sono")?"x":"")}).join(",")+
    "|"+(B.targeting?B.targeting.cardUid:"")+"|"+B.lastFusedUid+
    "|"+(B.drawingSide||"")+"|"+(B.drawArrivingUid||0)+"|"+(B.drawPairUids||[]).join("-");
  if(sig===_handSig)return;_handSig=sig;
  el.innerHTML="";
  el.style.gridTemplateColumns="repeat("+Math.max(HAND_MAX,B.hand.length)+",minmax(0,1fr))";
  /* espaços livres à esquerda da bandeja de 8: as cartas ficam
     encostadas à direita e cada chegada (unshift em
     placeArrivingCard) ocupa o espaço livre mais à direita, sem
     nenhuma carta antiga mudar de lugar */
  for(let i=B.hand.length;i<HAND_MAX;i++){
    const empty=document.createElement("div");
    empty.className="hand-empty";empty.setAttribute("aria-hidden","true");
    el.appendChild(empty);
  }
  for(let i=0;i<B.hand.length;i++){
    const card=B.hand[i];
    if(!card)continue;
    const u=B.player.find(x=>x.cid===card.cid),c=byId[card.cid],sk=cardSkill(card);
    const blocked=!u||!u.alive||u.out||hasFx(u,"silence")||hasFx(u,"stun")||hasFx(u,"sono");
    if(card.ult&&!blocked)preloadExVideo(card.cid,true); /* EX na mão: vídeo já carregando */
    const b=document.createElement("button");b.type="button";
    const handTf=u&&isTransformed(u)?TF_FORMS[card.cid]:null;
    b.className="hcard "+(card.ult?"ult-card":"rank"+card.rank)+(blocked?" disabled":"")+
      (B.targeting&&B.targeting.cardUid===card.uid?" selected":"")+
      (handTf?" transformed":"")+
      (card.uid===B.lastFusedUid?" fused-pop":"")+
      (B.drawingSide==="player"&&card.uid===B.drawArrivingUid?" card-arriving":"")+
      (B.drawingSide==="player"&&(B.drawPairUids||[]).includes(card.uid)?" fusion-pair":"");
    b.dataset.idx=i;b.dataset.uid=card.uid;b.dataset.cid=card.cid;
    if(handTf){b.style.setProperty("--tf-c",handTf.color);
      b.style.setProperty("--tf-glow",handTf.glow)}
    b.setAttribute("aria-label",(card.ult?"Exclusiva ":"Habilidade nível "+card.rank+" "+RANK_NAME[card.rank]+" ")+
      (card.ult?c.ult.name:c.h1.name)+" de "+c.name+", "+skillText(sk)+". Toque para colocar no slot; arraste para mover na mão (custa 1 ação, +1 orbe; iguais lado a lado fundem); segure para detalhes.");
    b.innerHTML=cardFaceHTML(card,0,true);
    attachCardGestures(b,i);
    const wrap=document.createElement("div");
    wrap.className="hcard-wrap";
    wrap.appendChild(b);
    el.appendChild(wrap);
  }
}
function isFusable(i){
  const card=B.hand[i];if(!card||card.ult||card.rank>=3)return false;
  return [B.hand[i-1],B.hand[i+1]].some(o=>o&&!o.ult&&o.cid===card.cid&&o.rank===card.rank);
}
function renderAll(){renderTeams();renderEnemyNext();renderSlots();renderHand();markTargets();
  const sb=$("btnSkipAnim");if(sb){sb.classList.toggle("hidden",!(B&&B.busy));sb.classList.toggle("on",skipBoost);sb.setAttribute("aria-pressed",skipBoost)}
  /* a mão/slots podem mudar a altura do deck (e do campo) depois que
     os times já foram posicionados pela altura antiga: se o campo
     mudou de altura, reposiciona uma vez com a altura real — é o
     que garante a placa do inimigo encostada no topo sem cortar */
  const field=$("field"),fh=field?field.clientHeight:0;
  if(fh)requestAnimationFrame(()=>{const bs=$("battleScreen");
    if(B&&bs&&!bs.classList.contains("hidden")&&field.clientHeight!==fh)renderTeams()});}


/* ===== Efeitos cinematográficos por atributo (habilidades comuns) ===== */
const ELEM={esu:{c:"#ff5a3c",c2:"#ffd23c",kind:"fire"},ogun:{c:"#7ec8ff",c2:"#e8f6ff",kind:"slash"},
 oxossi:{c:"#3fe0c8",c2:"#d8fff4",kind:"arrow"},osanyin:{c:"#5ee06a",c2:"#d2ffb0",kind:"leaf"},
 obaluaye:{c:"#e8c85a",c2:"#fff2c4",kind:"straw"},oxumare:{c:"#ff9ad5",c2:"#7ee0ff",kind:"rainbow"},
 xango:{c:"#ff7a2e",c2:"#ffe95e",kind:"bolt"},logun:{c:"#4aa8ff",c2:"#bfe8ff",kind:"water"},
 oxum:{c:"#ffc93c",c2:"#fff3b0",kind:"gold"},oya:{c:"#c9b8ff",c2:"#ffffff",kind:"wind"},
 yemoja:{c:"#3ca8ff",c2:"#c8f0ff",kind:"water"},nana:{c:"#b48ae0",c2:"#e8d8ff",kind:"mud"},
 obatala:{c:"#ffffff",c2:"#fff6d8",kind:"light"},ibeji:{c:"#ffb03c",c2:"#ffe8b0",kind:"spark"},
 ewa:{c:"#e8a8cc",c2:"#f4e8ff",kind:"mist"},oba:{c:"#ff6a5a",c2:"#ffc8b0",kind:"water"},
 ayra:{c:"#ffe9a8",c2:"#ffffff",kind:"bolt"},oxoguian:{c:"#eef4ff",c2:"#ffd75e",kind:"slash"},
 jagun:{c:"#8fe6a8",c2:"#ffffff",kind:"leaf"},oxumiponda:{c:"#ffc93c",c2:"#fff3b0",kind:"arrow"},
 oxossiibualamo:{c:"#5ee08a",c2:"#e2ffd8",kind:"arrow"},logunprincipe:{c:"#6ab8ff",c2:"#ffe9a8",kind:"water"},
 apaoka:{c:"#8fd14f",c2:"#fff6d8",kind:"leaf"},nanaibiri:{c:"#e8e2f4",c2:"#ffffff",kind:"mud"},
 oxolufan:{c:"#ffffff",c2:"#fff6d8",kind:"light"},esuona:{c:"#ffe9a8",c2:"#ffffff",kind:"spark"},
 ogunja:{c:"#8fe06a",c2:"#ffffff",kind:"slash"},
 xangoaganju:{c:"#ff6a26",c2:"#ffe95e",kind:"fire"},oyaraiofogo:{c:"#ff7a2e",c2:"#fff2c4",kind:"wind"},
 esuina:{c:"#ff4a2e",c2:"#ffd23c",kind:"fire"},
 trancarua:{c:"#ff2a3c",c2:"#e8b64c",kind:"spark"},tiriri:{c:"#ff5a3c",c2:"#ffd23c",kind:"slash"},
 marabo:{c:"#9a5aff",c2:"#e8d8ff",kind:"mist"},padilha:{c:"#ff2a5a",c2:"#ffb0c0",kind:"spark"},
 mulambo:{c:"#b48ae0",c2:"#e8d8ff",kind:"mist"},setesaias:{c:"#ff9a2e",c2:"#ffe95e",kind:"wind"},
 orunmila:{c:"#3fae6a",c2:"#ffe9a8",kind:"leaf"},iyami:{c:"#7a5fd0",c2:"#d8ccff",kind:"mist"},
 cuca:{c:"#9a7fe0",c2:"#e8dcff",kind:"mist"},mula:{c:"#ff7a2e",c2:"#ffd23c",kind:"fire"},
 saci:{c:"#ff5a3c",c2:"#ffe9a8",kind:"wind"},curupira:{c:"#ff8a3c",c2:"#d8ffd0",kind:"leaf"},
 iara:{c:"#4ac8e8",c2:"#d8f6ff",kind:"water"},boto:{c:"#f28bb4",c2:"#ffe0ee",kind:"water"},
 lobisomem:{c:"#a8c0e8",c2:"#ffffff",kind:"slash"},corposeco:{c:"#d8b45e",c2:"#fff2d0",kind:"straw"},
 negrinho:{c:"#e8b64c",c2:"#fff2c4",kind:"spark"},homemdosaco:{c:"#a8825a",c2:"#e8d8b0",kind:"mist"},
 boitata:{c:"#ff6a26",c2:"#ffd23c",kind:"fire"},xibungo:{c:"#7fae4a",c2:"#e0ffd0",kind:"slash"}};
const calmMode=()=>document.body.classList.contains("calm");
function unitCenter(u){
  const el=unitEl(u),arena=$("field")||$("arena");if(!el||!arena)return{x:0,y:0};
  const r=el.getBoundingClientRect(),ar=arena.getBoundingClientRect();
  return{x:r.left-ar.left+r.width/2,y:r.top-ar.top+r.height*0.42,w:r.width,h:r.height};
}
/* ===== Motor FX em canvas: um só loop rAF, partículas por elemento, 60fps ===== */
const FX={cv:null,ctx:null,W:0,H:0,parts:[],rings:[],flashes:[],bolts:[],slashes:[],projs:[],domes:[],motes:[],sigs:[],hits:[],raf:0,last:0,freezeUntil:0,sprites:new Map()};
/* Orçamento anti-travamento: no celular, metade das partículas e teto baixo.
   Antes o teto era 460 e uma EX em área sozinha gerava ~336 de uma vez.
   PERF PC (2026-12-25): desktop também enxuto — teto 120→72 e spawn
   .5→.38 (arena de PC é grande; partícula a mais lá custa área de tela).
   Mobile inalterado (56 / .3). */
const fxMobile=()=>Math.min(window.innerWidth||999,window.innerHeight||999)<700;
/* PC = tela larga com mouse: arena grande, cada partícula custa área.
   Orçamento menor que o do celular em nº, igual em leitura. */
const pcPerf=()=>window.innerWidth>=901&&window.matchMedia&&matchMedia("(pointer:fine)").matches;
const fxPartCap=()=>fxMobile()?56:(pcPerf()?48:72);
const fxPartScale=()=>fxMobile()?.3:(pcPerf()?.3:.38);
/* Limpeza completa do overlay: nada de resíduo colorido sobre o tabuleiro. */
function fxClear(){
  FX.parts.length=FX.rings.length=FX.flashes.length=FX.bolts.length=0;
  FX.slashes.length=FX.projs.length=FX.domes.length=FX.motes.length=0;
  if(FX.hits)FX.hits.length=0;
  if(FX.sigs)FX.sigs.length=0;
  if(FX.ctx)FX.ctx.clearRect(0,0,FX.W,FX.H);
}
function fxSprite(color){
  let c=FX.sprites.get(color);if(c)return c;
  c=document.createElement("canvas");c.width=c.height=64;
  const g=c.getContext("2d"),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,"#ffffff");gr.addColorStop(.25,color);gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr;g.fillRect(0,0,64,64);
  FX.sprites.set(color,c);return c;
}
function fxResize(){
  const cv=$("fxCanvas"),arena=$("field")||$("arena");if(!cv||!arena)return;
  FX.cv=cv;FX.ctx=cv.getContext("2d");
  const w=arena.clientWidth,h=arena.clientHeight;if(!w||!h)return;
  /* PERF PC: DPR do canvas FX no máximo 1.25 também no desktop (era 2 =
     canvas de ~3,7Mpx numa arena de PC, redesenhado a cada frame) */
  const dpr=pcPerf()?1:Math.min(window.devicePixelRatio||1,1.25);
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){
    cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
    cv.style.width=w+"px";cv.style.height=h+"px";
  }
  FX.W=w;FX.H=h;FX.ctx.setTransform(dpr,0,0,dpr,0,0);
}
function fxActive(){return FX.parts.length||FX.bolts.length||FX.slashes.length||FX.projs.length||(FX.hits&&FX.hits.length)}
function fxKick(){
  if(FX.raf)return;
  FX.last=performance.now();
  const step=now=>{
    FX.raf=0;
    const battleVisible=!$("battleScreen").classList.contains("hidden");
    if(!battleVisible&&!fxActive())return;
    if(document.hidden){FX.raf=requestAnimationFrame(step);FX.last=now;return}
    /* cutscene na tela: campo congela (igual ao Gemini) e o aparelho
       dedica tudo ao vídeo — sem partículas disputando o frame */
    if(document.body.classList.contains("cs-on")){
      FX.last=now;
      if(fxActive())FX.raf=requestAnimationFrame(step);else fxClear();
      return;
    }
    let dt=Math.min(now-FX.last,40)/1000;FX.last=now;
    const ts=now<FX.freezeUntil?0.08:Math.max(animSpeed,0.01);
    fxDraw(dt*ts,now/1000);
    /* o loop DESLIGA quando o efeito acaba e limpa o canvas: tabuleiro
       limpo e nenhum redesenho à toa travando o celular entre os golpes */
    if(fxActive())FX.raf=requestAnimationFrame(step);
    else fxClear();
  };
  FX.raf=requestAnimationFrame(step);
}
function fxHitstop(ms){FX.freezeUntil=performance.now()+ms}
const fxDelay=(ms,fn)=>setTimeout(fn,ms/Math.max(animSpeed,0.01));
function fxDraw(dt,t){
  if(!FX.ctx)fxResize();if(!FX.ctx)return;
  const g=FX.ctx;g.clearRect(0,0,FX.W,FX.H);
  /* IMPACTO LIMPO (pedido do Jeferson): nada de anel/onda/halo/flash
     cobrindo o campo. Só um clarão curto e pequeno no alvo atingido,
     partículas pequenas, tremida e o número do dano. */
  FX.hits=(FX.hits||[]).filter(h=>{
    h.life-=dt;if(h.life<=0)return false;
    const k=h.life/h.max,r=h.r*(1.25-.45*k);
    const gr=g.createRadialGradient(h.x,h.y,0,h.x,h.y,r);
    gr.addColorStop(0,"rgba(255,255,255,"+(.85*k)+")");
    gr.addColorStop(.45,h.color);
    gr.addColorStop(1,"rgba(0,0,0,0)");
    g.globalCompositeOperation="lighter";g.globalAlpha=.55*k;
    g.fillStyle=gr;g.beginPath();g.arc(h.x,h.y,r,0,6.283);g.fill();
    g.globalAlpha=1;g.globalCompositeOperation="source-over";
    return true;
  });
  /* projéteis com rastro */
  FX.projs=FX.projs.filter(p=>{
    p.t+=dt/p.dur;
    const k=Math.min(p.t,1),e=k*k*(0.6+0.4*k);
    const mx=(p.x0+p.x1)/2,my=(p.y0+p.y1)/2-p.arc;
    const x=(1-e)*(1-e)*p.x0+2*(1-e)*e*mx+e*e*p.x1;
    const y=(1-e)*(1-e)*p.y0+2*(1-e)*e*my+e*e*p.y1;
    p.x=x;p.y=y;
    if(!fxMobile()&&(p._tf=!p._tf))spawnParticles(x,y,p.elem,1,5,false,true);
    g.globalCompositeOperation="lighter";
    const sz=p.size*4.6;g.globalAlpha=.95;
    g.drawImage(fxSprite(p.elem.c),x-sz/2,y-sz/2,sz,sz);
    g.globalAlpha=1;g.globalCompositeOperation="source-over";
    if(p.t>=1){if(p.onArrive)p.onArrive();return false}
    return true;
  });
  /* raios */
  FX.bolts=FX.bolts.filter(b=>{
    b.life-=dt;if(b.life<=0)return false;
    const a=(b.life/b.max)*(0.55+Math.random()*0.45);
    g.globalCompositeOperation="lighter";g.lineJoin="round";g.lineCap="round";
    [[b.width*2,b.color,.3],[b.width,"#ffffff",.95]].forEach(([w,col,al])=>{
      g.globalAlpha=a*al;g.strokeStyle=col;g.lineWidth=w;g.beginPath();
      b.pts.forEach((pt,i)=>{const jx=pt.x+rnd(-3,3),jy=pt.y+rnd(-2,2);i?g.lineTo(jx,jy):g.moveTo(jx,jy)});
      g.stroke();
    });
    g.globalAlpha=1;g.globalCompositeOperation="source-over";
    return true;
  });
  /* cortes em arco */
  FX.slashes=FX.slashes.filter(sl=>{
    sl.life-=dt;if(sl.life<=0)return false;
    const k=1-sl.life/sl.max,a=Math.sin(Math.min(k*1.2,1)*Math.PI);
    g.save();g.translate(sl.x,sl.y);g.rotate(sl.ang);
    g.globalCompositeOperation="lighter";g.globalAlpha=a;
    const gr=g.createLinearGradient(-sl.len/2,0,sl.len/2,0);
    gr.addColorStop(0,"rgba(0,0,0,0)");gr.addColorStop(.5,"#ffffff");gr.addColorStop(.72,sl.color);gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr;g.beginPath();
    const w=sl.len*(0.35+0.65*Math.sin(Math.min(k*1.4,1)*Math.PI/2)),th=sl.len*.085*(1-k*.5);
    g.moveTo(-w/2,0);g.quadraticCurveTo(0,-th*2.1,w/2,0);g.quadraticCurveTo(0,th*1.1,-w/2,0);g.fill();
    g.restore();g.globalAlpha=1;g.globalCompositeOperation="source-over";
    return true;
  });
  /* partículas */
  FX.parts=FX.parts.filter(p=>{
    p.life-=dt;if(p.life<=0)return false;
    p.vy+=p.grav*dt;
    const dr=Math.pow(p.drag,dt*60);p.vx*=dr;p.vy*=dr;
    if(p.kind==="leaf")p.vx+=Math.sin(t*7+p.seed)*46*dt;
    if(p.kind==="fire")p.vx+=Math.sin(t*11+p.seed)*30*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
    const k=p.life/p.max,a=Math.min(1,k*2.4)*p.alpha;
    if(p.add)g.globalCompositeOperation="lighter";
    g.globalAlpha=a;
    if(p.kind==="leaf"){
      g.save();g.translate(p.x,p.y);g.rotate(p.rot);
      g.fillStyle=p.color;g.beginPath();g.ellipse(0,0,p.size*1.5,p.size*.62,0,0,6.283);g.fill();g.restore();
    }else if(p.kind==="streak"){
      g.strokeStyle=p.color;g.lineWidth=Math.max(1,p.size*.55);g.lineCap="round";
      g.beginPath();g.moveTo(p.x-p.vx*.045,p.y-p.vy*.045);g.lineTo(p.x,p.y);g.stroke();
    }else if(p.kind==="star"){
      const r=p.size*1.35*(0.75+0.45*Math.sin(t*16+p.seed));
      g.save();g.translate(p.x,p.y);g.rotate(p.rot);g.fillStyle=p.color;
      g.beginPath();
      for(let i=0;i<8;i++){const rr=i%2?r*.34:r,an=i*Math.PI/4;
        i?g.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):g.moveTo(Math.cos(an)*rr,Math.sin(an)*rr)}
      g.closePath();g.fill();g.restore();
    }else if(p.kind==="drop"){
      g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(p.vy,p.vx));
      g.fillStyle=p.color;g.beginPath();g.ellipse(0,0,p.size*1.7,p.size*.72,0,0,6.283);g.fill();g.restore();
    }else{
      const flick=p.kind==="fire"?(0.8+0.45*Math.sin(t*26+p.seed)):1;
      const sz=p.size*3*flick;
      g.drawImage(fxSprite(p.color),p.x-sz/2,p.y-sz/2,sz,sz);
    }
    g.globalAlpha=1;g.globalCompositeOperation="source-over";
    return true;
  });
}
const RAINBOW=["#ff5a5a","#ffb03c","#ffe95e","#5ee06a","#4aa8ff","#b48ae0"];
function spawnParticles(cx,cy,elem,n,spread,up,trail){
  if(calmMode()||!elem)return;
  if(!FX.ctx)fxResize();
  n=Math.max(1,Math.round(n*fxPartScale()));spread=Math.min(spread,54);
  for(let i=0;i<n;i++){
    if(FX.parts.length>=fxPartCap())break;
    const ang=rnd(0,Math.PI*2),sp=rnd(spread*.35,spread*1.15);
    const p={x:cx+rnd(-4,4),y:cy+rnd(-4,4),vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp*.82,
      life:0,max:rnd(.28,.55),size:rnd(1.2,2.4),rot:rnd(0,6.28),vr:rnd(-7,7),seed:rnd(0,20),
      grav:120,drag:.94,alpha:1,add:true,grow:false,
      color:(i%3?elem.c:elem.c2),kind:"glow"};
    if(up){p.vy=-Math.abs(p.vy)*.9-rnd(30,110);p.vx*=.55}
    switch(elem.kind){
      case "fire":p.vy-=rnd(40,110);p.vx*=.6;p.grav=-160;p.max=rnd(.26,.5);p.size=rnd(1.5,2.8);break;
      case "water":p.kind="drop";p.grav=560;p.drag=.985;p.add=false;p.alpha=.92;break;
      case "bolt":p.kind="streak";p.vx*=1.7;p.vy*=1.7;p.grav=0;p.max=rnd(.18,.4);p.size=rnd(1.2,2.2);break;
      case "wind":case "straw":p.kind="streak";p.vx=(p.vx<0?-1:1)*rnd(70,150);p.vy*=.3;p.grav=-26;p.max=rnd(.2,.4);break;
      case "leaf":p.kind="leaf";p.add=false;p.grav=66;p.drag=.965;p.vy-=rnd(15,55);p.max=rnd(.45,.8);p.size=rnd(1.7,2.8);break;
      case "gold":case "spark":case "light":p.kind="star";p.grav=up?-34:52;p.drag=.95;p.max=rnd(.3,.6);break;
      case "mist":p.size=rnd(2,3.4);p.alpha=.14;p.grav=-22;p.drag=.97;p.max=rnd(.4,.7);p.add=false;break;
      case "mud":p.grav=640;p.add=false;p.size=rnd(1.8,3);p.alpha=.95;break;
      case "slash":p.kind="streak";{const d=Math.random()<.5?-1:1;p.vx=d*rnd(80,170);p.vy=-d*rnd(45,110)}p.grav=0;p.max=rnd(.16,.32);break;
      case "arrow":p.kind="streak";p.vx*=1.5;p.vy*=1.5;p.grav=30;p.max=rnd(.18,.34);break;
      case "rainbow":p.kind="star";p.grav=40;break;
    }
    if(trail){p.max=rnd(.24,.46);p.vx*=.25;p.vy*=.25;p.size*=.8}
    p.life=p.max;
    FX.parts.push(p);
  }
  fxKick();
}
function impactRing(cx,cy,elem,rank,flat){
  /* sem anel: só clarão curto e pequeno no ponto do impacto */
  if(calmMode())return;if(!FX.ctx)fxResize();
  FX.hits=FX.hits||[];
  if(FX.hits.length>14)FX.hits.splice(0,FX.hits.length-14);
  FX.hits.push({x:cx,y:cy,r:15+clamp(rank||1,1,3)*5,life:.2,max:.2,color:elem.c});
  fxKick();
}
/* flash de tela cheia removido: nada cobre o campo inteiro */
function fxFlash(elem,alpha,mode){}
function arenaFlash(elem,rank){}
function vignetteFlash(elem,rank){}
function beamFx(a,b,elem,rank,onArrive){
  if(calmMode()){if(onArrive)onArrive();return}
  if(!FX.ctx)fxResize();
  FX.projs.push({x0:a.x,y0:a.y,x1:b.x,y1:b.y,x:a.x,y:a.y,t:0,
    dur:elem.kind==="arrow"?.17:.24,arc:rnd(14,44)*(a.x<b.x?1:-1)*.4+22,
    size:2.1+rank*.75,elem:elem,onArrive:onArrive});
  fxKick();
}
function slashFx(b,elem,rank){
  if(calmMode())return;if(!FX.ctx)fxResize();
  const n=rank>=3?2:1;
  for(let i=0;i<n;i++){
    fxDelay(i*70,()=>{
      FX.slashes.push({x:b.x+rnd(-6,6),y:b.y+rnd(-14,14),ang:rnd(-.85,-.42)+(i%2?1.25:0),
        len:52+rank*11,life:.26,max:.26,color:elem.c});
      spawnParticles(b.x,b.y,elem,6,44,false);
      fxKick();
    });
  }
}
function boltFx(b,elem,rank){
  if(calmMode())return;if(!FX.ctx)fxResize();
  const topY=Math.max(0,b.y-rnd(84,128)),pts=[],seg=6;
  for(let i=0;i<=seg;i++){
    const k=i/seg;
    pts.push({x:b.x+rnd(-26,26)*(1-k)+Math.sin(k*9)*10*(1-k),y:topY+(b.y-topY)*k});
  }
  FX.bolts.push({pts:pts,life:.24,max:.24,color:elem.c,width:1.4+rank*.6});
  spawnParticles(b.x,b.y,elem,10+rank*4,52,false);
  impactRing(b.x,b.y,elem,rank);
  fxKick();
}
/* efeitos-assinatura de campo inteiro removidos (onda, espiral,
   arco-íris, névoa e halo cobriam o tabuleiro): impacto fica no alvo */
function signatureFx(elem,targetsY,rank,isUlt){}
function arenaShake(rank){
  if(calmMode())return;
  const amp=[0,2.5,4.5,7][clamp(rank,1,3)],dur=[0,240,320,420][clamp(rank,1,3)];
  ["enemyTeam","playerTeam","enemyNext","enemySlots"].forEach(id=>{
    const el=$(id);if(!el)return;
    el.getAnimations().forEach(a=>{if(a.id==="fxshake")a.cancel()});
    const an=el.animate([
      {transform:"translate(0,0)"},
      {transform:"translate("+(-amp)+"px,"+(amp*.45)+"px)",offset:.18},
      {transform:"translate("+amp+"px,"+(-amp*.4)+"px)",offset:.38},
      {transform:"translate("+(-amp*.62)+"px,"+(amp*.3)+"px)",offset:.58},
      {transform:"translate("+(amp*.36)+"px,"+(-amp*.18)+"px)",offset:.78},
      {transform:"translate(0,0)"}
    ],{duration:dur/Math.max(animSpeed,0.01),easing:"ease-out"});
    an.id="fxshake";
  });
}
function shieldDome(u){
  if(calmMode())return;
  const c=unitCenter(u);if(!c.w)return;
  impactRing(c.x,c.y,{c:"#7ec8ff"},1);
  spawnParticles(c.x,c.y,{c:"#7ec8ff",c2:"#e8f6ff",kind:"spark"},8,38,true);
}
function healFx(u){
  if(calmMode())return;
  const c=unitCenter(u);
  spawnParticles(c.x,c.y+16,{c:"#57c46a",c2:"#c8ffd2",kind:"spark"},10,34,true);
  impactRing(c.x,c.y+c.h*.34,{c:"#57c46a"},1,.30);
  const el=unitEl(u),fig=el&&el.querySelector(".fig");
  if(fig)fig.animate([{filter:"brightness(1)"},{filter:"brightness(1.5) saturate(1.25)",offset:.4},{filter:"brightness(1)"}],
    {duration:620/Math.max(animSpeed,0.01),easing:"ease-out"});
}
function figHit(u,crit){
  const el=unitEl(u),fig=el&&el.querySelector(".fig");if(!fig||calmMode())return;
  const d=crit?11:6;
  fig.animate([
    {transform:"translate(0,0) scale(1)"},
    {transform:"translate("+(-d)+"px,1px) scale("+(crit?1.07:1.03)+") rotate(-1.6deg)",offset:.22},
    {transform:"translate("+(d*.72)+"px,-1px) scale(1.01) rotate(1.2deg)",offset:.48},
    {transform:"translate("+(-d*.38)+"px,0) rotate(-.6deg)",offset:.72},
    {transform:"translate(0,0) scale(1) rotate(0deg)"}
  ],{duration:(crit?520:360)/Math.max(animSpeed,0.01),easing:"cubic-bezier(.22,1,.36,1)"});
}
function lunge(actor,target,rank){
  const el=unitEl(actor);if(!el||calmMode())return;
  const a=unitCenter(actor),b=unitCenter(target);
  const dx=(b.x-a.x)*.52,dy=(b.y-a.y)*.52;
  el.style.zIndex=30;
  const tr=(x,y,s)=>"translate(calc(-50% + "+x+"px),"+y+"px) scale("+s+")";
  const an=el.animate([
    {transform:tr(0,0,1)},
    {transform:tr(-dx*.13,-dy*.13+3,.975),offset:.20},
    {transform:tr(dx,dy,1.05+rank*.02),offset:.50},
    {transform:tr(dx,dy,1.05+rank*.02),offset:.68},
    {transform:tr(0,0,1)}
  ],{duration:660/Math.max(animSpeed,0.01),easing:"cubic-bezier(.22,1,.36,1)"});
  an.onfinish=()=>{el.style.zIndex=""};
}
/* Voz da EX — SÓ para quem NÃO tem vídeo de cutscene: fala só o nome da
   habilidade, terminando na explosão. Quem tem vídeo (EX_VIDEO) usa a voz
   ORIGINAL do próprio vídeo, no momento exato, sem voz de IA por cima.
   Arquivos em assets/voz-ex/<id>.mp3; durações p/ sincronizar o fim da fala. */
const EX_VOICE_DUR={esu:1.41,ogun:1.25,oxossi:1.36,osanyin:1.49,obaluaye:1.38,oxumare:1.1,xango:1.1,logun:1.34,oxum:1.26,oya:1.21,yemoja:0.97,nana:1.98,obatala:1.59,ewa:1.42,oba:1.17,ayra:1.33,oxoguian:1.27,jagun:1.55,oxumiponda:1.26,oxossiibualamo:1.44,logunprincipe:1.04,apaoka:1.27,nanaibiri:1.56,oxolufan:1.08,esuona:1.13,ogunja:1.08,xangoaganju:1.42,oyaraiofogo:1.83,esuina:1.02,trancarua:1.27,tiriri:1.41,marabo:1.17,padilha:1.65,mulambo:1.18,setesaias:1.91,orunmila:1.65,iyami:1.33};
const _exVoiceCache={},_exVoiceBuf={};let _exVoice=null,_exVoiceSrc=null;
let _csUnmute=null,_exVoiceRetry=null,_exVoiceToken=0,_csUnlockBusy=false; /* callbacks de destrave no gesto (voz da cutscene / voz EX) */
function exVoiceRate(){return clamp(animSpeed,1,1.8)}
/* A voz é baixada E decodificada (WebAudio) já no começo da batalha:
   quando a EX dispara, ela toca no mesmo instante em que é chamada.
   Antes era um <audio> criado sem load(): no celular o arquivo só era
   buscado/decodificado na hora da fala e a voz saía depois da explosão. */
const _saveData=()=>!!(navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||"")));
function preloadExVoice(cid){
  if(!EX_VOICE_DUR[cid])return null; /* Folclore Brasileiro: voz da EX ainda não gravada */
  if(_exVoiceCache[cid])return _exVoiceCache[cid]; /* buf decodificado sem elemento: cria a reserva mesmo assim */
  const a=new Audio("assets/voz-ex/"+cid+".mp3");a.preload="none"; /* bytes vem do fetch+decode abaixo; o elemento e so reserva */
  _exVoiceCache[cid]=a;
  try{
    _ac=_ac||new (window.AudioContext||window.webkitAudioContext)();
    if(_saveData())return a; /* economia de dados: voz baixa so se tocar */
    fetch("assets/voz-ex/"+cid+".mp3").then(r=>r.arrayBuffer())
      .then(b=>new Promise((res,rej)=>{const p=_ac.decodeAudioData(b,res,rej);if(p&&p.then)p.then(res,rej)}))
      .then(buf=>{_exVoiceBuf[cid]=buf})
      .catch(()=>{try{a.preload="auto";a.load()}catch(e){}});
  }catch(e){}
  return a;
}
function stopExVoice(){
  _exVoiceToken++;_exVoiceRetry=null;
  if(_exVoiceSrc){try{_exVoiceSrc.stop()}catch(e){} _exVoiceSrc=null}
  if(_exVoice){try{_exVoice.pause();_exVoice.currentTime=0}catch(e){} _exVoice=null}
}
function playExVoice(unit){
  if(!EX_VOICE_DUR[unit.cid])return; /* sem voz gravada ainda: cutscene de arte sem fala */
  if(typeof soundOn!=="undefined"&&!soundOn)return;
  stopExVoice();
  const token=_exVoiceToken;
  const alive=()=>token===_exVoiceToken&&(typeof soundOn==="undefined"||soundOn);
  const fallbackAudio=()=>{ /* reserva <audio>: sempre desmutado, volume cheio */
    if(!alive())return;
    try{
      const a=preloadExVoice(unit.cid);
      a.muted=false;a.removeAttribute("muted");a.volume=1;
      a.currentTime=0;try{a.preservesPitch=true;a.webkitPreservesPitch=true;a.mozPreservesPitch=true}catch(e){}a.playbackRate=exVoiceRate();_exVoice=a;
      const tryAudio=(isRetry)=>{
        if(!alive())return;
        a.muted=false;a.removeAttribute("muted");a.volume=1;
        const pr=a.play();
        if(pr&&pr.catch)pr.catch(()=>{ /* bloqueado: um único retry no próximo gesto, em até 2,5s */
          if(isRetry||!alive())return;
          const until=performance.now()+2500;
          _exVoiceRetry=()=>{if(alive()&&performance.now()<=until)tryAudio(true)};
        });
      };
      tryAudio(false);
    }catch(e){/* sem voz, a cutscene segue */}
  };
  try{
    const buf=_exVoiceBuf[unit.cid];
    if(buf&&_ac){ /* caminho rápido: já decodificada */
      const startBuf=()=>{
        if(!alive())return;
        try{
          const src=_ac.createBufferSource();src.buffer=buf;
          src.playbackRate.value=exVoiceRate();
          const g=_ac.createGain();g.gain.value=1;
          src.connect(g);g.connect(_ac.destination);src.start();
          _exVoiceSrc=src;
        }catch(e){fallbackAudio()}
      };
      if(_ac.state==="running"){startBuf();return}
      /* contexto suspenso (iPhone/Chrome sem gesto recente): espera o
         resume() resolver ANTES de startar — startar suspenso perdia a
         fala em silêncio. Timeout/rejeição cai na reserva <audio>. */
      let settled=false;
      const timer=setTimeout(()=>{if(!settled){settled=true;fallbackAudio()}},350);
      try{
        const rp=_ac.resume();
        if(rp&&rp.then)rp.then(()=>{
          if(settled)return;settled=true;clearTimeout(timer);
          if(_ac.state==="running")startBuf();else fallbackAudio();
        }).catch(()=>{if(!settled){settled=true;clearTimeout(timer);fallbackAudio()}});
        else{settled=true;clearTimeout(timer);fallbackAudio()}
      }catch(e){if(!settled){settled=true;clearTimeout(timer);fallbackAudio()}}
      return;
    }
    fallbackAudio();
  }catch(e){/* sem voz, a cutscene segue */}
}
function unlockAudio(){
  /* unlock de áudio (iOS/Android/Chrome): contexto nasce/retoma DENTRO do
     gesto e um buffer silencioso destrava a saída; sem isso a voz podia
     não sair mesmo com o som ligado */
  try{
    _ac=_ac||new (window.AudioContext||window.webkitAudioContext)();
    if(_ac.state!=="running")_ac.resume();
    if(!_ac._unlocked){_ac._unlocked=1;
      const b=_ac.createBuffer(1,1,22050),src=_ac.createBufferSource();
      src.buffer=b;src.connect(_ac.destination);src.start(0);}
  }catch(e){}
  /* cutscene tocando mutada por bloqueio: o gesto desmuta na hora */
  if(_csUnmute){try{_csUnmute()}catch(e){}}
  /* voz EX bloqueada esperando gesto */
  if(_exVoiceRetry){const r=_exVoiceRetry;_exVoiceRetry=null;try{r()}catch(e){}}
  /* destrava o próprio #csVideo primado (iOS/Chrome exigem play com som
     dentro de gesto p/ liberar o elemento): play breve volume=0 fora de
     cutscene, uma vez por arquivo primado, sem mexer na pré-carga */
  try{
    const vid=$("csVideo");
    if(vid&&!_csUnlockBusy&&vid.dataset.primed&&vid.dataset.unlockedSrc!==vid.dataset.primed
       &&vid.paused&&vid.readyState>=2&&!document.body.classList.contains("cs-on")){
      _csUnlockBusy=true;vid.dataset.unlockedSrc=vid.dataset.primed;
      vid.muted=false;vid.defaultMuted=false;vid.volume=0;vid.removeAttribute("muted");
      const restore=()=>{_csUnlockBusy=false;
        if(document.body.classList.contains("cs-on"))return; /* EX começou no meio do destrave: não pausar nem remutar */
        try{vid.pause();vid.currentTime=0}catch(e){}
        vid.muted=true;vid.defaultMuted=true;vid.volume=0;vid.setAttribute("muted","")};
      const pr=vid.play();
      if(pr&&pr.then)pr.then(()=>setTimeout(restore,60)).catch(restore);
      else setTimeout(restore,60);
    }
  }catch(e){_csUnlockBusy=false}
}
["pointerdown","touchend","keydown","click"].forEach(ev=>
  document.addEventListener(ev,unlockAudio,{passive:true}));
/* PC: depois do clique do mouse, tira o foco do botão — senão apertar
   Espaço/Enter depois "clicava" de novo em AUTO/Executar/Batalhar e a
   batalha parecia jogar sozinha. Teclado (detail=0) mantém o foco. */
document.addEventListener("click",e=>{
  if(e.detail>0&&e.target.closest){const b=e.target.closest("button");
    if(b&&b.blur)b.blur()}
});
/* som sintetizado curtinho (respeita o botão Som): EX, crítico e cura */
let _ac=null;
let _sfxLast={};
function sfx(type){
  if(typeof soundOn!=="undefined"&&!soundOn)return;
  const nowMs=performance.now();
  if(type!=="ult"&&nowMs-(_sfxLast[type]||0)<280)return;
  _sfxLast[type]=nowMs;
  try{
    _ac=_ac||new (window.AudioContext||window.webkitAudioContext)();
    if(_ac.state!=="running")_ac.resume();
    const t=_ac.currentTime,out=_ac.createGain();out.connect(_ac.destination);
    if(type==="ult"){
      const o=_ac.createOscillator(),g=_ac.createGain();
      /* explosão curta: sobe rápido e estoura junto do flash/corte p/ o dano */
      o.type="sawtooth";o.frequency.setValueAtTime(120,t);
      o.frequency.exponentialRampToValueAtTime(760,t+.16);
      o.frequency.exponentialRampToValueAtTime(52,t+.55);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.11,t+.14);
      g.gain.exponentialRampToValueAtTime(.001,t+.6);
      o.connect(g);g.connect(out);o.start(t);o.stop(t+.65);
      const o2=_ac.createOscillator(),g2=_ac.createGain();
      o2.type="sine";o2.frequency.setValueAtTime(64,t+.15);
      o2.frequency.exponentialRampToValueAtTime(32,t+.7);
      g2.gain.setValueAtTime(0,t+.15);g2.gain.linearRampToValueAtTime(.34,t+.21);
      g2.gain.exponentialRampToValueAtTime(.001,t+.78);
      o2.connect(g2);g2.connect(out);o2.start(t+.15);o2.stop(t+.82);
    }else if(type==="rank3"){
      /* corte curtinho da ★★★: varredura leve, sem explosão (isso é da EX) */
      const o=_ac.createOscillator(),g=_ac.createGain();
      o.type="triangle";
      o.frequency.setValueAtTime(520,t);
      o.frequency.exponentialRampToValueAtTime(980,t+.16);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.05);
      g.gain.exponentialRampToValueAtTime(.001,t+.34);
      o.connect(g);g.connect(out);o.start(t);o.stop(t+.38);
    }else if(type==="crit"){
      [1560,2340].forEach((f,i)=>{
        const o=_ac.createOscillator(),g=_ac.createGain();
        o.type="triangle";o.frequency.value=f;
        g.gain.setValueAtTime(.07,t+i*.05);
        g.gain.exponentialRampToValueAtTime(.001,t+i*.05+.28);
        o.connect(g);g.connect(out);o.start(t+i*.05);o.stop(t+i*.05+.3);
      });
    }else if(type==="heal"){
      [880,1318].forEach((f,i)=>{
        const o=_ac.createOscillator(),g=_ac.createGain();
        o.type="sine";o.frequency.value=f;
        g.gain.setValueAtTime(0,t+i*.09);g.gain.linearRampToValueAtTime(.045,t+i*.09+.05);
        g.gain.exponentialRampToValueAtTime(.001,t+i*.09+.5);
        o.connect(g);g.connect(out);o.start(t+i*.09);o.stop(t+i*.09+.55);
      });
    }
  }catch(e){/* sem som, sem problema */}
}
/* Coreografia da habilidade: carrega → avança/projétil → impacto sincronizado
   com o número que vem logo depois. rank 1 simples · 2 presença · 3/EX caprichado. */
async function skillFx(actor,sk,foeTargets,allyTargets,rank,isUlt){
  const elem=ELEM[actor.cid]||{c:"#ffd75e",c2:"#fff",kind:"spark"};
  const R=isUlt?3:clamp(rank||1,1,3);
  if(calmMode()){await sleep(160);return}
  /* cada golpe começa com o canvas limpo: nada do anterior fica no campo */
  fxClear();
  fxResize();
  const a=unitCenter(actor);
  /* carregamento: aura subindo + anel nos pés */
  spawnParticles(a.x,a.y+8,elem,6+R*3,30+R*8,true);
  impactRing(a.x,a.y+a.h*.36,elem,R,.30);
  if(R>=2)vignetteFlash(elem,R);
  if(isUlt)arenaFlash(elem,3);
  if(sk.d&&foeTargets.length){
    const main=foeTargets[0];
    signatureFx(elem,foeTargets.reduce((sum,t)=>sum+unitCenter(t).y,0)/foeTargets.length,R,isUlt);
    if(foeTargets.length===1||R===3)lunge(actor,main,R);
    await sleep(170); /* antecipação */
    const from=unitCenter(actor);
    foeTargets.forEach((t,i)=>{
      fxDelay(i*78,()=>{
        const c=unitCenter(t);
        const impact=()=>{
          spawnParticles(c.x,c.y,elem,9+R*5,42+R*12,false);
          impactRing(c.x,c.y,elem,R);
          if(elem.kind==="slash"||elem.kind==="wind")slashFx(c,elem,R);
        };
        if(elem.kind==="bolt")boltFx(c,elem,R);
        else if(elem.kind==="slash"||elem.kind==="wind"){slashFx(c,elem,R);spawnParticles(c.x,c.y,elem,7+R*4,42+R*12,false);impactRing(c.x,c.y,elem,R)}
        else beamFx(from,c,elem,R,impact);
      });
    });
    fxDelay(elem.kind==="bolt"||elem.kind==="slash"||elem.kind==="wind"?60:210,()=>arenaShake(R));
    await sleep(330+foeTargets.length*78+R*36);
  }else{
    const targets=(allyTargets&&allyTargets.length)?allyTargets:[actor];
    signatureFx(elem,targets.reduce((sum,t)=>sum+unitCenter(t).y,0)/targets.length,R,isUlt);
    targets.forEach((t,i)=>{
      fxDelay(i*85,()=>{
        const c=unitCenter(t);
        spawnParticles(c.x,c.y+14,elem,7+R*4,32+R*10,true);
        impactRing(c.x,c.y+c.h*.36,elem,R,.30);
        if(t!==actor)beamFx(a,c,elem,1,null);
      });
    });
    await sleep(400+targets.length*60+R*40);
  }
}

/* ===== Motor de efeitos ===== */
const STACKABLE={poison:3,disease:4,burn:6,bleed:4,atkUp:99,atkDown:99,defUp:99,defDown:3,critUp:99};
function applyFx(actor,target,f){
  if(!target.alive)return;
  if(GOODFX[f.k]&&hasFx(target,"ruaFechada")){ // Rua Fechada: não recebe buff
    floatNum(target,"RUA FECHADA","miss");
    log("🔒 Rua Fechada: "+target.c.name+" não recebeu "+FXNAME[f.k]+".");return}
  /* Família Unjí 3+: resistência a efeito dos inimigos −20% (chance de pegar +20) */
  const pierce=(actor&&actor.alive&&actor.side!==target.side&&unjiTier(actor)>=3)?20:0;
  if(target.cid==="cuca"&&(f.k==="sono"||f.k==="confuse")){
    log("🌙 Dorme Neném: a Cuca é imune a "+FXNAME[f.k]+".");
    floatNum(target,"IMUNE","heal");return}
  if(target.cid==="lobisomem"&&isTransformed(target)&&f.k==="medo"){
    log("🐺 A fera não sente Medo: o Lobisomem transformado é imune.");
    floatNum(target,"IMUNE","heal");return}
  if(target.cid==="iyami"&&(f.k==="confuse"||f.k==="blind")){
    log("🌙 Olho que Não Dorme: as Ìyámi são imunes a "+FXNAME[f.k]+".");
    floatNum(target,"IMUNE","heal");return}
  const isDebuff=DEBUFFS[f.k]||f.k==="naoLevanta";
  if(!chance(isDebuff?Math.min(100,f.ch+pierce):f.ch))return;
  if(isDebuff){
    if(target.c.race==="Orixá da Criação"){
      log("✦ "+target.c.name+" é Orixá da Criação: imune a "+FXNAME[f.k]+".");
      floatNum(target,"IMUNE","heal");
      if(target.cid==="nanaibiri"&&target.alive){
        alliesOf(target).forEach(u=>healUnit(target,u,5*passMult(target)));
        log("Lama Viva: o debuff tentado em Nàná Ìbìrí virou cura de 5% para a equipe.");}
      return}
    if(hasFx(target,"immune")){log(target.c.name+" está imune a debuffs.");return}
    if(alliesOf(target).some(x=>x.cid==="nana")&&chance(Math.max(0,30-pierce))){log(target.c.name+" resistiu a "+FXNAME[f.k]+" (Memória Antiga).");return}
    if(unjiTier(target)>=1&&chance(Math.max(0,15-pierce))){log(target.c.name+" resistiu a "+FXNAME[f.k]+" (Família Unjí).");floatNum(target,"RESISTIU","miss");return}
    const trRes=target.side==="enemy"?towerRule("enemyResist"):null; // Torre: Pele de Pedra
    if(trRes&&chance(Math.max(0,trRes.val-pierce))){log(target.c.name+" resistiu a "+FXNAME[f.k]+" (Pele de Pedra da Torre).");floatNum(target,"RESISTIU","miss");return}
    if(alliesOf(target).some(x=>x.cid==="obaluaye"))f={...f,t:Math.max(1,f.t-1)};
    const trLong=target.side==="player"?towerRule("longDebuff"):null; // Torre: Praga Demorada
    if(trLong)f={...f,t:f.t+trLong.val};
    if(f.k==="burn"&&actor&&actor.alive&&isFire(actor.c)&&fireTier(actor)>=3)
      f={...f,t:f.t+1}; // Fogo Vivo (3): queimadura dos membros dura +1 turno
  }
  const ex=target.effects.find(e=>e.k===f.k&&(e.src||null)===(f.src||null));
  if(ex){
    if(STACKABLE[f.k]){ex.stacks=Math.min(STACKABLE[f.k],(ex.stacks||1)+1);ex.v=Math.max(ex.v,f.v)}
    else ex.v=Math.max(ex.v,f.v);
    ex.t=Math.max(ex.t,f.t);
  }else target.effects.push({k:f.k,v:f.v,t:f.t,stacks:1,src:f.src||null});
  log(target.c.name+": "+FXNAME[f.k]+(f.v?" "+f.v+"%":"")+" por "+f.t+" turno(s).");
  if(B&&actor&&actor.side!==target.side&&target.alive&&
     ["sonolento","sono","perdido","perdidoForte","confuse","encantado","medo","secura","stun"].includes(f.k)){
    const neg=alliesOf(target).find(x=>x.cid==="negrinho");
    if(neg){const key=B.round+"-"+B.turn+"-"+target.side;
      if(neg._velaKey!==key){neg._velaKey=key;gainOrbs(neg,1);floatNum(neg,"+1 orbe","heal");
        healUnit(neg,target,6*passMult(neg));
        log("🕯 Vela da Madrinha: "+target.c.name+" sofreu controle, curou 6% e o Negrinho ganhou +1 orbe.")}}}
  if(f.k==="burn"&&actor&&actor.alive&&actor.side!==target.side){
    const ina=alliesOf(actor).find(x=>x.cid==="esuina");
    if(ina&&!(B&&B._burnOrbAction&&B._burnOrbAction.has(ina.side))){
      if(B&&B._burnOrbAction)B._burnOrbAction.add(ina.side);
      const before=ina.orbs;gainOrbs(ina,1);
      if(ina.orbs>before){floatNum(ina,"+1 orbe","heal");
        log("🔥 Encruzilhada em Chamas: a queimadura pegou em "+target.c.name+" e Èṣù Iná ganhou +1 orbe.")}
    }
  }
}
function cleanse(u,onlyOne){
  const before=u.effects.length;
  if(onlyOne){const i=u.effects.findIndex(e=>DEBUFFS[e.k]);if(i>=0)u.effects.splice(i,1)}
  else u.effects=u.effects.filter(e=>!DEBUFFS[e.k]);
  if(u.effects.length<before)log(u.c.name+" teve efeitos negativos limpos.");
}
function cleanseCount(u,n,actor){
  let removed=0;
  for(let i=0;i<n;i++){const idx=u.effects.findIndex(e=>DEBUFFS[e.k]);if(idx<0)break;u.effects.splice(idx,1);removed++}
  if(removed)log(u.c.name+" teve "+removed+" debuff(s) limpo(s).");
  if(removed&&actor&&actor.cid==="jagun"&&u.alive&&u.side===actor.side){
    healUnit(actor,u,5*passMult(actor));
    log("Guerreiro que Cura: "+u.c.name+" recuperou 5% do HP ao ter debuff limpo por Jagun.");
  }
  return removed;
}
function removeDeath(u){
  if(u.alive&&u.death>0){u.death--;log("☠ "+u.c.name+" perdeu 1 acúmulo de Morte ("+u.death+"/3).");floatNum(u,"☠ −1","heal")}
}
/* Limpeza com Morte inclusa (Oxolufan ★★★/EX e Ọ̀rúnmìlà ★★★): a Morte
   entra na conta dos debuffs limpos — no máximo 1 acúmulo por aliado, com
   prioridade sobre os debuffs comuns; o restante sai nos debuffs normais.
   Só Oxolufan (inclNoRise) alcança também o Não Levanta das Ìyámi, que
   conta na limpeza e sai antes da Morte: é a marca que trava o revive. */
function cleanseWithDeath(u,n,actor,inclDeath,inclNoRise){
  let left=n;
  if(inclNoRise&&u.alive&&hasFx(u,"naoLevanta")&&left>0){
    u.effects=u.effects.filter(e=>e.k!=="naoLevanta");left--;
    log("✦ "+(actor?actor.c.name:"Oxolufan")+" tirou o Não Levanta de "+u.c.name+"!");
    floatNum(u,"🌑 Não Levanta saiu","heal");}
  if(inclDeath&&u.alive&&u.death>0&&left>0){removeDeath(u);left--}
  if(left>0)cleanseCount(u,left,actor);
}
/* ===== Revive comum nerfado + revive verdadeiro (Ọ̀rúnmìlà e Ìyámi) =====
   Todo revive comum: 1x por batalha por personagem, volta com 20% do HP
   (25% se quem volta é raridade alta), sem escudo de revive e com
   Fraqueza do Retorno (−20% de ATQ por 2 turnos). Quem caiu por Morte
   ☠☠☠ ou está com Não Levanta não volta por revive comum — só o revive
   verdadeiro de Ọ̀rúnmìlà (60%, limpo, sem fraqueza) quebra os dois. */
const commonRevivePct=u=>rarityOf(u.c)==="alta"?25:20;
const canCommonRevive=u=>!u.alive&&u.death<3&&!hasFx(u,"naoLevanta");
function onRevived(unit,trueRevive){
  /* Reviver NÃO garante carta: quem levantou só volta ao sorteio
     aleatório das próximas chegadas, dos dois lados. */
  if(trueRevive)unit.effects=unit.effects.filter(e=>e.k!=="naoLevanta");
  else{unit.orbs=0; // revive comum: volta sem orbes
    unit.effects=unit.effects.filter(e=>e.k!=="fraquezaRetorno");
    unit.effects.push({k:"fraquezaRetorno",v:20,t:2,stacks:1,src:"retorno"});
    floatNum(unit,"↩ Fraqueza do Retorno","miss");}
  /* Olho que Não Dorme: inimigo que revive recebe Medo e perde 1 buff */
  const iyami=enemiesOf(unit).find(x=>x.cid==="iyami");
  if(iyami){
    const bi=unit.effects.findIndex(e=>GOODFX[e.k]);
    if(bi>=0){log("🌙 Olho que Não Dorme: "+unit.c.name+" reviveu e perdeu "+FXNAME[unit.effects[bi].k]+" para as Ìyámi.");
      unit.effects.splice(bi,1)}
    applyFx(iyami,unit,fx("medo",20*passMult(iyami),2));
    log("🌙 Olho que Não Dorme: "+unit.c.name+" reviveu sob o olhar das Ìyámi e recebeu Medo.");
  }
}
function reviveUnit(actor,dead,pct,trueRevive){
  dead.alive=true;dead.hp=dead.maxHp*pct/100;dead.death=0;resetForm(dead);
  dead.effects=dead.effects.filter(e=>e.k==="naoLevanta");
  dead.shield=0;dead.shieldExplode=0;dead.critReady=false;dead.nextDmgBonus=0;
  onRevived(dead,trueRevive);
  banner(dead.c.name+" levantou!");floatNum(dead,"✦ reviveu","heal");renderAll();
  return dead;
}
function applyDeath(actor,target,pctChance){
  const pierce=(actor&&actor.alive&&actor.side!==target.side&&unjiTier(actor)>=3)?20:0; // Família Unjí 3+
  if(!target.alive||!chance(Math.min(100,pctChance+pierce)))return;
  if(target.c.race==="Orixá da Criação"){log("✦ "+target.c.name+" é Orixá da Criação: imune à Morte.");floatNum(target,"IMUNE","heal");return}
  if(hasFx(target,"immune")){log(target.c.name+" está imune: a Morte não pegou.");return}
  if(alliesOf(target).some(x=>x.cid==="nana")&&chance(Math.max(0,30-pierce))){log(target.c.name+" resistiu à Morte (Memória Antiga).");return}
  if(unjiTier(target)>=1&&chance(Math.max(0,15-pierce))){log(target.c.name+" resistiu à Morte (Família Unjí).");floatNum(target,"RESISTIU","miss");return}
  target.death=Math.min(3,target.death+1);
  log("☠ MORTE em "+target.c.name+": "+target.death+"/3 acúmulo(s)!");
  floatNum(target,"☠ MORTE "+target.death+"/3","crit");
  const c=unitCenter(target);spawnParticles(c.x,c.y,{c:"#ff3a2a",c2:"#2a0505",kind:"spark"},14,48,true);impactRing(c.x,c.y,{c:"#ff3a2a"},3);
  if(target.death>=3){
    banner("☠ MORTE — "+target.c.name+"!");
    arenaShake(3);vignetteFlash({c:"#ff2010"},3);
    log("☠☠☠ "+target.c.name+" juntou 3 acúmulos de Morte e morreu instantaneamente!");
    killUnit(actor,target,{trueDeath:1});
  }
  renderAll();
}
function gainOrbs(u,n){
  if(!u.alive&&n>0)return;
  const before=u.orbs;
  u.orbs=clamp(u.orbs+n,0,5);
  if(before<5&&u.orbs>=5){
    const esu=enemiesOf(u).find(x=>x.cid==="esu"&&!x.esuDrainUsed);
    if(esu){esu.esuDrainUsed=true;u.orbs=4;
      log("Èṣù cruzou o caminho: "+u.c.name+" encheu os orbes e perdeu 1 (passiva, 1x por batalha).");}
  }
  if(before<5&&u.orbs>=5)
    log("◆ "+u.c.name+" completou 5 orbes: a exclusiva entra na mão no turno dele.");
  if(u.orbs<5){
    if(u.side==="player"){
      const hadUlt=B.hand.some(c=>c.ult&&c.cid===u.cid)||B.queue.some(e=>e.card.ult&&e.card.cid===u.cid);
      B.hand=B.hand.filter(c=>!(c.ult&&c.cid===u.cid));
      const beforeQueue=B.queue.length;
      B.queue=B.queue.filter((e,i)=>!(e.card.ult&&e.card.cid===u.cid&&i!==B.executingIndex));
      if(beforeQueue!==B.queue.length)
        B.actions=Math.min(B.actionLimit||actionLimitFor("player"),B.actions+(beforeQueue-B.queue.length));
      if(hadUlt){log("A exclusiva de "+u.c.name+" saiu porque os orbes caíram abaixo de 5.");
        restoreGuaranteedCard("player",u.cid)}
    }else if(B.enemyHand){
      const hadUlt=B.enemyHand.some(c=>c.ult&&c.cid===u.cid)||
        (B.enemyPlan||[]).some(e=>e.ult&&e.cid===u.cid);
      B.enemyHand=B.enemyHand.filter(c=>!(c.ult&&c.cid===u.cid));
      B.enemyPlan=(B.enemyPlan||[]).filter((e,i)=>!(e.ult&&e.cid===u.cid&&i!==B.enemyExecutingIndex));
      if(hadUlt){log("A exclusiva de "+u.c.name+" saiu porque os orbes caíram abaixo de 5.");
        restoreGuaranteedCard("enemy",u.cid)}
    }
  }
}
function healUnit(actor,target,pct,opts){
  if(!target.alive||!pct)return;
  if(hasFx(target,"secura")){floatNum(target,"SECURA","miss");
    log("🏜 Secura: "+target.c.name+" não pode curar.");return}
  if(hasFx(target,"ruaFechada")){floatNum(target,"RUA FECHADA","miss");
    if(opts&&opts.direct)log("🔒 Rua Fechada: "+target.c.name+" não recebeu cura.");return}
  let amt=target.maxHp*pct/100;
  if(B&&B.round>=9)amt*=1-Math.min(50,10*(B.round-8))/100; // Cura cansada: rodada 9+, cura recebida −10%/rodada (máx −50%)
  if(unjiTier(target)>=2)amt*=1.10; // Família Unjí 2+: cura da equipe +10%
  const hd=getFx(target,"healDown");if(hd)amt*=1-hd.v/100;
  const trH=target.side==="player"?towerRule("healDown"):null;if(trH)amt*=1-trH.val/100; // Torre: Águas Turvas
  if(target.cid==="ibeji")amt*=1+target.stacks.ibeji*0.08*passMult(target);
  const seco=enemiesOf(target).find(x=>x.cid==="corposeco");
  if(seco&&amt>0){const cut=amt*0.30*passMult(seco);amt-=cut;
    const back=Math.min(seco.maxHp-seco.hp,cut/2);
    if(back>0){seco.hp+=back;seco.stats.heal+=back;floatNum(seco,"+"+Math.round(back),"heal")}
    log("🏜 Terra Rachada: a cura de "+target.c.name+" foi cortada em 30% e metade do corte curou o Corpo Seco.")}
  amt=Math.min(amt,target.maxHp-target.hp);
  if(amt<=0)return;
  target.hp+=amt;actor.stats.heal+=amt;
  if(opts&&opts.direct&&actor!==target&&actor.side===target.side){
    if(actor.cid==="osanyin"){applyFx(actor,target,fx("defUp",20*passMult(actor),2,100,"a"));gainOrbs(target,1)}
    if(actor.cid==="oxum")applyFx(actor,target,fx("atkUp",15*passMult(actor),2,100,"a"));
    if(actor.cid==="jagun")applyFx(actor,target,fx("defUp",10*passMult(actor),2,100,"a"));
  }
  if(!(opts&&opts.quietFloat))floatNum(target,"+"+Math.round(amt),"heal");
  healFx(target);if(opts&&opts.direct)sfx("heal");
}
function shieldUnit(actor,target,pct,explode,additive,quiet){
  if(!target.alive||!pct)return;
  if(target.cid==="corposeco"){floatNum(target,"CORPO SECO","miss");
    log("🏜 Terra Rachada: corpo seco não segura água — sem escudo.");return}
  if(hasFx(target,"ruaFechada")){floatNum(target,"RUA FECHADA","miss");
    if(!quiet)log("🔒 Rua Fechada: "+target.c.name+" não recebeu escudo.");return}
  let amt=target.maxHp*pct/100;
  const trS=target.side==="player"?towerRule("shieldDown"):null;if(trS)amt*=1-trS.val/100; // Torre: Escudo Rachado
  if(additive){target.shield+=amt;if(!quiet)log(target.c.name+" ganhou escudo extra de "+Math.round(amt)+" (total "+Math.round(target.shield)+").")}
  else if(amt>target.shield){target.shield=amt;if(!quiet)log(target.c.name+" ganhou escudo de "+Math.round(amt)+(explode?" (explode se quebrar!)":"")+".")}
  if(explode){target.shieldExplode=explode;target.shieldOwner=actor}
  shieldDome(target);
}
function dealDamage(actor,target,pct,opts){
  opts=opts||{};
  if(!target.alive)return 0;
  const blind=getFx(actor,"blind");
  const medoPrec=actor.effects.filter(e=>e.k==="medo"&&e.src==="cuca").reduce((s,e)=>s+e.v,0);
  const boiAura=(actor.side!==target.side&&hasFx(actor,"burn")&&isFolclore(target.c))?
    alliesOf(target).find(x=>x.cid==="boitata"):null; // Olhos de Farol: queimando erra mais contra o folclore
  const missChance=(blind?blind.v:0)+fxSum(actor,"precDown")+fxSum(actor,"perdido")+fxSum(actor,"perdidoForte")+medoPrec
    +(boiAura?15*passMult(boiAura):0)
    +(target.cid==="boto"&&target.stacks.chapeu&&actor.side!==target.side?15*passMult(target):0)
    +(target.cid==="boto"&&isTransformed(target)&&actor.side!==target.side?30*passMult(target):0); // boto transformado: +30% de esquiva
  if(missChance>0&&chance(Math.min(80,missChance))){floatNum(target,"Errou!","miss");
    log(actor.c.name+" errou (precisão reduzida).");return 0}
  if(target.cid==="tiriri"&&opts.skill&&!opts.area&&!opts.noDodge&&actor.side!==target.side&&chance(15*passMult(target))){
    floatNum(target,"Esquivou!","miss");
    log("🌙 Passo pelas Costas: Èṣù Tiriri sumiu e esquivou de "+actor.c.name+".");
    return 0}
  if(target.cid==="saci"&&opts.skill&&!opts.area&&!opts.noDodge&&actor.side!==target.side&&chance(20*passMult(target))){
    floatNum(target,"Esquivou!","miss");
    log("🌀 Uma Perna Só: o Saci-Pererê esquivou de "+actor.c.name+", contra-atacou com 70% e ganhou +1 orbe!");
    gainOrbs(target,1);floatNum(target,"+1 orbe","heal");
    if(actor.alive)dealDamage(target,actor,70*passMult(target),{skill:1,noDodge:1});
    return 0}
  let dmg=effAtk(actor)*pct/100;
  if(actor.cid==="oxumare"&&B.round%2===1)dmg*=1+0.20*passMult(actor); // Ciclo da Serpente: rodada de dano
  if(actor.cid==="ewa"&&opts.fromInvis)dmg*=1+0.20*passMult(actor);
  if(actor.cid==="saci"&&opts.fromInvis)dmg*=1+0.20*passMult(actor); // sumiu: próximo ataque +20%
  if(actor.side!==target.side&&underFolcloreControl(target)){
    if(isFolclore(actor.c)){const n=folcloreTierOfTeam(alliesOf(actor));
      if(n>0)dmg*=1+0.08*n} // História Contada: +8% por Folclore vivo, trava +24%
    if((hasFx(target,"perdido")||hasFx(target,"perdidoForte"))&&
       alliesOf(actor).some(x=>x.cid==="curupira"))dmg*=1.10; // Pés Virados: +10% contra Perdido
  }
  const apaDmg=apaokaBuffed(actor)?alliesOf(actor).find(x=>x.cid==="apaoka"):null;
  if(apaDmg)dmg*=1+0.10*passMult(apaDmg); // Sombra da Jaqueira: caçadores +10% de dano
  const wasBurning=hasFx(target,"burn");
  const wasPerdido=hasFx(target,"perdido")||hasFx(target,"perdidoForte");
  if(wasBurning&&actor.side!==target.side){
    if(actor.cid==="xangoaganju")dmg*=1+0.15*passMult(actor); // Vulcão que Drena: +15% em queimando
    if(isFire(actor.c)&&fireTier(actor)>=2)dmg*=1.10; // Fogo Vivo (2+): +10% em queimando
    const bd=fxSum(actor,"burnDmgUp");if(bd)dmg*=1+bd/100; // Padê de Fogo: equipe +20% em queimando
  }
  if(opts.dmgBonusPct)dmg*=1+opts.dmgBonusPct/100;
  if(target.cid==="xibungo"&&actor.side!==target.side&&!underFolcloreControl(actor))
    dmg*=1+0.08*passMult(target); // Fome Antiga: +8% de dano de quem não está controlado
  if(opts.skill&&actor.nextDmgBonus){dmg*=1+actor.nextDmgBonus/100;actor._nextDmgUsed=true} // Escudo da Forja: próximo ataque +30%
  if(B.round>=5)dmg*=1+Math.min(120,15*(B.round-4))/100; // Axé crescente (rodada 5+, +15%/rodada, teto +120%): fecha partidas travadas
  const trArea=actor.side==="enemy"&&opts.area?towerRule("areaUp"):null;if(trArea)dmg*=1+trArea.val/100; // Torre: Eco da Torre
  let crit=false;
  const destinoHit=!!(opts.skill&&actor.side!==target.side&&hasFx(target,"destinoSelado"));
  if(destinoHit){crit=true;
    target.effects=target.effects.filter(e=>e.k!=="destinoSelado");
    log("✦ Destino Selado: o ataque de "+actor.c.name+" em "+target.c.name+" é crítico garantido!")}
  else if(opts.critGuaranteed)crit=true;
  else if(opts.critVsShieldMark&&(target.shield>0||hasFx(target,"mark")))crit=true;
  else if(opts.critVsMark&&hasFx(target,"mark"))crit=true;
  else if(actor.critReady&&opts.skill&&actor.side!==target.side)crit=true; // Jovem Caçador / Copa da Jaqueira: próximo ataque crítico garantido (em área, em todos os alvos)
  else if(chance(critChance(actor,target)+(opts.critBonus||0)))crit=true;
  if(crit){let cm=critMult(actor);
    if(cm>1.5)cm=1+(cm-1)*passMult(actor); // passiva de crítico maior também sobe com o upgrade dela
    dmg*=cm} // crítico: 150% comum · 160% caçador · 165% Família Real · 185% Caçadora Dourada
  let def=effDef(target);
  if(opts.ignoreDef)def*=1-opts.ignoreDef/100;
  dmg*=1-def/100;
  const mark=getFx(target,"mark");if(mark)dmg*=1+mark.v/100;
  const nanaAura=target.death>0?enemiesOf(target).find(x=>x.cid==="nana"):null;
  if(nanaAura)dmg*=1+0.10*passMult(nanaAura)*target.death; // Memória Antiga: +10% por acúmulo de Morte
  const ogunAura=isWarrior(target)?alliesOf(target).find(x=>x.cid==="ogun"):null;
  if(ogunAura)dmg*=1-0.08*passMult(ogunAura); // Ferreiro dos Guerreiros: guerreiros −8% de dano
  const obAura2=alliesOf(target).find(x=>x.cid==="obatala");
  if(obAura2)dmg*=1-0.10*passMult(obAura2); // Paz que Sustenta: equipe recebe 10% menos dano
  const ayraAura=baseOf(target.cid)==="obatala"?alliesOf(target).find(x=>x.cid==="ayra"):null;
  if(ayraAura)dmg*=1-0.30*passMult(ayraAura); // Chave que Guarda: Oxalá recebe 30% menos dano com AYRÁ INTILÉ vivo
  if(target.c.race==="Família Real")dmg*=1-0.07*raceCount(target); // Família Real: −7% de dano recebido por membro vivo
  if(opts.area&&hasFx(target,"invis")){
    const inv=getFx(target,"invis");
    if(!(inv&&(inv.src==="saci"||inv.src==="boto")))dmg*=0.5; // Saci/Boto: área acerta cheia
  }
  dmg=Math.max(1,Math.round(dmg));
  let rest=dmg,shieldBroke=false;
  if(opts.ignoreShield&&target.shield>0)log("🌙 "+actor.c.name+" passou pelo escudo de "+target.c.name+" (dano direto no HP).");
  if(target.shield>0&&!opts.ignoreShield){const absorbed=Math.min(target.shield,rest);target.shield-=absorbed;rest-=absorbed;
    if(target.shield<=0){target.shield=0;shieldBroke=true;log("O escudo de "+target.c.name+" quebrou!")}}
  target.hp-=rest;actor.stats.dmg+=dmg;target.stats.taken+=dmg;
  if(crit){floatNum(target,"-"+dmg,"critdmg");critBurst(target);critLine(actor,target,dmg);
    log("💥 CRÍTICO! "+actor.c.name+" acertou "+target.c.name+": -"+dmg+" de dano!")}
  else floatNum(target,"-"+dmg,"");
  figHit(target,crit);
  target.attacked=true;
  if(opts.skill&&actor.side!==target.side&&isCritIdentity(actor))
    actor.critPity=crit?0:Math.min(6,(actor.critPity||0)+1); // mira acumula até critar
  if(actor.critReady&&opts.skill&&actor.side!==target.side){
    if(opts.critReadySingle)actor.critReady=false; // contra-ataque consome na hora
    else actor._critReadyUsed=true; // consome no fim da habilidade: em área crita em todos
  }
  if(crit)alliesOf(actor).forEach(x=>{if(x.cid==="logun"&&x!==actor)applyFx(x,x,fx("atkUp",10*passMult(x),2,100,"self"))});
  if(crit&&actor.cid==="oxumiponda"&&actor.alive){
    const w=weakest(alliesOf(actor),1)[0];
    if(w){healUnit(actor,w,5*passMult(actor));log("Caçadora Dourada: o crítico de Ọ̀ṣun Ìpọ̀ndá curou "+w.c.name+" em 5% e deu +1 orbe para ela.")}
    gainOrbs(actor,1);floatNum(actor,"+1 orbe","heal");
  }
  if(crit&&actor.cid==="oxossiibualamo"&&actor.alive){
    const others=enemiesOf(actor).filter(x=>x!==target);
    const next=weakest(others.filter(x=>!hasFx(x,"mark")),1)[0]||weakest(others,1)[0];
    if(next){log("Olho Real: o crítico de Ọ̀ṣọ́ọ̀sì Ìbualámo marcou "+next.c.name+".");
      applyFx(actor,next,fx("mark",20,2))}
  }
  if(crit&&apaokaBuffed(actor)&&actor.alive){
    const apa=alliesOf(actor).find(x=>x.cid==="apaoka");
    if(apa){const before=apa.orbs;gainOrbs(apa,1);
      const shBefore=apa.shield;shieldUnit(apa,apa,8*passMult(apa),0,0,1); // Sombra da Jaqueira: escudo de 8% nela
      const gotOrb=apa.orbs>before,gotShield=apa.shield>shBefore;
      if(gotOrb)floatNum(apa,"+1 orbe","heal");
      if(gotShield)floatNum(apa,"⛨ "+Math.round(apa.shield),"heal");
      if(gotOrb||gotShield)log("Sombra da Jaqueira: o crítico de "+actor.c.name+" deu "+
        (gotOrb&&gotShield?"+1 orbe e escudo de 8%":gotOrb?"+1 orbe":"escudo de 8%")+" para Apáòká.")}}
  if(crit&&actor.cid==="logunprincipe"&&actor.alive){
    alliesOf(actor).forEach(u=>{if(fxSumSrc(u,"atkUp","herdeiro")<24*passMult(actor))applyFx(actor,u,fx("atkUp",8*passMult(actor),2,100,"allies","herdeiro"))});
    log("Herdeiro: o crítico de Lógun Ẹ̀dẹ Príncipe deu +8% de ATQ para a equipe (acumula até +24%).");
  }
  if(crit&&actor.alive&&actor.cid!=="esuona"){
    const esuO=enemiesOf(actor).find(x=>x.cid==="esuona");
    if(esuO&&actor.orbs>0){gainOrbs(actor,-1);gainOrbs(esuO,1);floatNum(esuO,"+1 orbe","heal");
      log("Encruzilhada Viva: "+actor.c.name+" critou e perdeu 1 orbe para Èṣù Ònà.")}}
  if(target.cid==="nanaibiri"&&actor!==target&&actor.alive&&actor.side!==target.side&&actor.orbs>0){
    gainOrbs(actor,-1);log("Lama Viva: "+actor.c.name+" atingiu Nàná Ìbìrí e perdeu 1 orbe.")}
  if(isWarrior(target)){ // Ferreiro dos Guerreiros: guerreiro atingido dá +1 orbe ao Ògún
    const og=alliesOf(target).find(x=>x.cid==="ogun"&&x.hp>0);
    if(og){const before=og.orbs;gainOrbs(og,1);
      if(og.orbs>before){floatNum(og,"+1 orbe","heal");
        log("Ferreiro dos Guerreiros: "+target.c.name+" foi atingido e Ògún ganhou +1 orbe.")}}}
  if(target.cid==="ibeji")target.stacks.ibeji=Math.min(3,target.stacks.ibeji+1);
  if(target.cid==="oba")target.stacks.rio=Math.min(5,target.stacks.rio+1);
  if(target.cid==="oya"&&actor!==target){ // Vento que Não Para
    if(actor.alive&&chance(60))applyFx(target,actor,fx("burn",2*passMult(target),3));
    if(target.hp>0)shieldUnit(target,target,6*passMult(target));
  }
  if(actor.cid==="xango"&&opts.skill&&target.alive&&chance(40))applyFx(actor,target,fx("burn",2*passMult(actor),3));
  if(target.cid==="oyaraiofogo"&&actor!==target&&actor.side!==target.side){ // Tempestade Acesa: revida com fogo
    if(actor.alive&&chance(50)){log("🔥 Tempestade Acesa: Ọya — Raio de Fogo revidou com queimadura em "+actor.c.name+"!");
      applyFx(target,actor,fx("burn",2*passMult(target),3))}}
  if(actor.cid==="oyaraiofogo"&&opts.skill&&wasBurning&&actor.alive&&actor.side!==target.side&&
     !(B&&B._oyaSpreadAction&&B._oyaSpreadAction.has(actor.side))){
    const other=weakest(enemiesOf(actor).filter(x=>x!==target&&!hasFx(x,"burn")),1)[0];
    if(other){if(B&&B._oyaSpreadAction)B._oyaSpreadAction.add(actor.side);
      log("🔥 Tempestade Acesa: o vendaval espalhou a queimadura de "+target.c.name+" para "+other.c.name+"!");
      applyFx(actor,other,fx("burn",2*passMult(actor),3))}}
  if(isFire(actor.c)&&opts.skill&&!opts.noFireProc&&actor.alive&&target.alive&&actor.side!==target.side&&chance(30))
    applyFx(actor,target,fx("burn",2,3,100,"e",actor.cid==="xangoaganju"?"aganju":null)); // Fogo Vivo (1+): ataques 30% queimadura
  if(shieldBroke&&target.shieldExplode&&!opts.noExplode){
    const boom=target.shieldExplode,owner=target.shieldOwner||target;
    target.shieldExplode=0;target.shieldOwner=null;
    log("💥 O Escudo da Forja de "+target.c.name+" explodiu nos inimigos!");
    banner("Escudo da Forja explodiu!");
    enemiesOf(target).forEach(f=>dealDamage(owner,f,boom,{skill:1,noExplode:1}));
  }
  if(target.cid==="iyami"&&target.alive&&actor!==target&&actor.alive&&actor.side!==target.side&&opts.skill){
    applyFx(target,actor,fx("medo",20*passMult(target),2));
    log("🌙 Olho que Não Dorme: "+actor.c.name+" atacou as Ìyámi e recebeu Medo (−20% de ATQ por 2 turnos).");}
  if(hasFx(target,"confuse")&&opts.skill){target.effects=target.effects.filter(e=>e.k!=="confuse");log("A confusão de "+target.c.name+" passou com o golpe.")}
  if(crit&&target.cid==="boto"&&target.alive&&target.stacks.chapeu&&!isTransformed(target)){
    gainOrbs(target,2);
    floatNum(target,"🎩 Chapéu caiu! +2 orbes","crit");
    log("🎩 Chapéu de Festa: o crítico derrubou o chapéu e o Boto se transformou (+2 orbes, +30% de esquiva, cura 8%/turno).");
    /* crítico no turno do adversário: volta no fim do turno seguinte
       dele (1 fim de turno próprio); no próprio turno, 2 */
    setTransform(target,actor.side!==target.side?1:2)}
  if(target.alive&&hasFx(target,"sono")&&dmg>0){
    target.effects=target.effects.filter(e=>e.k!=="sono");
    floatNum(target,"Acordou!","miss");log("🌙 "+target.c.name+" acordou com o golpe.")}
  if(opts.skill&&actor.side!==target.side&&actor.alive&&target.alive){
    if(target.cid==="curupira"){applyFx(target,actor,fx("perdido",20*passMult(target),2));
      log("🧭 Pés Virados: "+actor.c.name+" atacou o Curupira e ficou Perdido.")}
    if(target.cid==="iara"&&chance(30*passMult(target))){
      applyFx(target,actor,fx("encantado",50,1));
      if(hasFx(actor,"encantado")){floatNum(actor,"💗 Encantado","crit");
        log("💗 Canto das Águas: "+actor.c.name+" ficou Encantado pela Iara.")}}
    if(actor.cid==="mula"&&isTransformed(actor)&&!opts.noMulaBurn)
      neighborsOf(target).forEach(u=>applyFx(actor,u,fx("burn",5*passMult(actor),2)));
  }
  if(opts.skill&&wasPerdido&&actor.side!==target.side&&actor.alive&&actor.hp>0){
    const cur=alliesOf(actor).find(x=>x.cid==="curupira");
    if(cur){healUnit(cur,actor,5*passMult(cur));
      log("🧭 Pés Virados: "+actor.c.name+" acertou "+target.c.name+" Perdido e curou 5% do HP.");
      const orbKey=B.round+"-"+B.turn;
      if(cur._perdidoOrbKey!==orbKey){cur._perdidoOrbKey=orbKey;gainOrbs(cur,1);floatNum(cur,"+1 orbe","heal");
        log("🧭 Pés Virados: o Curupira ganhou +1 orbe (aliado acertou Perdido, 1x por turno).")}}}
  if(actor.cid==="xibungo"&&actor.alive&&actor.side!==target.side&&underFolcloreControl(target)&&dmg>0){
    const amt=Math.min(actor.maxHp-actor.hp,Math.round(dmg*15*passMult(actor)/100));
    if(amt>0){actor.hp+=amt;actor.stats.heal+=amt;floatNum(actor,"+"+amt,"heal");
      log("🦷 Fome Antiga: o Xibungo roubou "+amt+" de HP de "+target.c.name+" controlado.")}}
  if(target.cid==="boitata"&&target.alive&&actor.alive&&actor.side!==target.side&&opts.skill&&underFolcloreControl(actor)){
    const key=B.round+"-"+B.turn+"-"+actor.side;
    if(target._boiBurnKey!==key){target._boiBurnKey=key;
      applyFx(target,actor,fx("burn",5*passMult(target),2));
      log("🔥 Olhos de Farol: "+actor.c.name+" controlado atacou a Boitatá e pegou Queimadura.")}}
  if(target.hp<=0)killUnit(actor,target);
  return dmg;
}
function killUnit(actor,target,opts){
  if(!(opts&&opts.trueDeath)&&hasFx(target,"undying")){
    target.hp=1;log("✦ Mundo Novo: "+target.c.name+" não cai abaixo de 1 de HP!");floatNum(target,"1 HP","heal");return}
  target.hp=0;
  if(!(opts&&opts.trueDeath)){
    /* Destino Trocado: Ọ̀rúnmìlà dá da própria vida para o aliado não cair.
       Não é revive — é prevenção, então funciona mesmo com Não Levanta;
       não segura a Morte ☠☠☠ (trueDeath). */
    const oru=alliesOf(target).find(x=>x!==target&&x.cid==="orunmila"&&!x.destinoTrocadoUsed);
    if(oru){
      oru.destinoTrocadoUsed=true;
      const amt=oru.maxHp*25*passMult(oru)/100;
      oru.hp=Math.max(1,oru.hp-amt);target.hp=amt;target.death=0;
      log("✦ Destino Trocado: Ọ̀rúnmìlà transferiu "+Math.round(amt)+" do próprio HP e "+target.c.name+" sobreviveu!");
      banner("Destino Trocado!");floatNum(target,"✦ +"+Math.round(amt),"heal");
      floatNum(oru,"-"+Math.round(amt),"");renderAll();return}
    /* Não Levanta: nenhum revive comum segura a queda */
    if(!hasFx(target,"naoLevanta")){
      const selfRevIds={obaluaye:1,yemoja:1,nana:1};
      if(selfRevIds[target.cid]&&!target.reviveUsed){
        target.reviveUsed=true;const p=commonRevivePct(target);
        target.hp=target.maxHp*p/100;target.death=0;onRevived(target,false);
        log("✦ "+target.c.name+" ressuscitou com "+p+"% do HP (revive comum, 1x por batalha)!");
        banner(target.c.name+" ressuscitou!");return}
      if(baseOf(target.cid)==="obatala"){ // Chave que Guarda: AYRÁ transfere do próprio HP, 1x
        const ayra=alliesOf(target).find(x=>x.cid==="ayra"&&x.hp>0&&(x.ayraSaves||0)<1);
        if(ayra){ayra.ayraSaves=(ayra.ayraSaves||0)+1;
          const p=commonRevivePct(target);
          const amt=Math.min(ayra.hp/2,target.maxHp*p/100);
          ayra.hp-=amt;target.hp=amt;target.death=0;onRevived(target,false);
          log("🔑 Chave que Guarda: AYRÁ INTILÉ transferiu "+Math.round(amt)+" do próprio HP e "+target.c.name+" reviveu com "+p+"% do HP (1x por batalha)!");
          banner(target.c.name+" reviveu!");floatNum(target,"✦ reviveu","heal");floatNum(ayra,"-"+Math.round(amt),"");return}}
      const savior=alliesOf(target).find(x=>x!==target&&!x.reviveUsed&&(x.cid==="osanyin"||x.cid==="oxum"));
      if(savior){savior.reviveUsed=true;const p=commonRevivePct(target);
        target.hp=target.maxHp*p/100;target.death=0;
        log("✦ "+savior.c.name+" ressuscitou "+target.c.name+" com "+p+"% do HP (revive comum, 1x por batalha)!");
        banner(target.c.name+" ressuscitou!");
        if(savior.cid==="osanyin")alliesOf(savior).forEach(u=>cleanseCount(u,99));
        onRevived(target,false);return}
      const trRev=target.side==="enemy"?towerRule("enemyRevive"):null; // Torre: Guardião que Volta
      if(trRev&&!B.towerReviveUsed){B.towerReviveUsed=true;target.hp=target.maxHp*trRev.val/100;target.death=0;
        onRevived(target,false);
        log("🗼 Guardião que Volta: "+target.c.name+" levantou com "+trRev.val+"% do HP!");
        banner(target.c.name+" levantou!");return}
      /* Família Unjí 4+: revive comum de 1 membro, 1x por batalha por equipe */
      if(isUnji(target.c)&&B.unjiReviveUsed&&!B.unjiReviveUsed[target.side]&&
         alliesOf(target).filter(x=>x!==target&&isUnji(x.c)).length+1>=4){
        B.unjiReviveUsed[target.side]=true;const p=commonRevivePct(target);
        target.hp=target.maxHp*p/100;target.death=0;
        target.effects=target.effects.filter(e=>!DEBUFFS[e.k]);
        onRevived(target,false);
        log("🌿 Família Unjí: "+target.c.name+" reviveu com "+p+"% do HP (revive comum, 1x por batalha)!");
        banner(target.c.name+" reviveu!");floatNum(target,"✦ reviveu","heal");return}
    }else{
      log("🌑 Não Levanta: "+target.c.name+" caiu marcado e revive comum não traz de volta.");
      banner("Não Levanta — "+target.c.name+"!");}
  }
  const fellBurning=hasFx(target,"burn"); // Fogo Vivo (3): queda de queimando espalha o fogo
  target.alive=false;resetForm(target);target.shield=0;target.effects=target.effects.filter(e=>e.k==="naoLevanta");target.shieldExplode=0;target.nextDmgBonus=0;target.critReady=false;
  if(actor&&actor!==target)actor.stats.kills++;
  log("✝ "+target.c.name+" caiu!");
  const orbGiven=new Set(); // ninguém ganha 2 orbes da mesma queda (raça + etiqueta acumulam sem dobrar)
  const giveFallOrb=x=>{if(orbGiven.has(x))return;orbGiven.add(x);gainOrbs(x,1);floatNum(x,"+1 orbe","heal")};
  if(target.c.race){
    const mates=alliesOf(target).filter(x=>x.c.race===target.c.race);
    mates.forEach(giveFallOrb);
    if(mates.length)log(raceOf(target.c).plural+": "+mates.map(x=>x.c.name).join(" e ")+" ganhou +1 orbe com a queda de "+target.c.name+
      " (agora "+Math.min(raceOf(target.c).max||3,mates.length)+"/"+(raceOf(target.c).max||3)+": "+raceOf(target.c).bonus(Math.min(raceOf(target.c).max||3,mates.length))+").");
  }
  if(target.c.race!=="Orixá da Criação"){
    const creators=alliesOf(target).filter(x=>x.c.race==="Orixá da Criação");
    creators.forEach(giveFallOrb);
    if(creators.length)log("Orixás da Criação: "+creators.map(x=>x.c.name).join(" e ")+" ganhou +1 orbe com a queda de "+target.c.name+".");
  }
  if(isUnji(target.c)){ // Família Unjí 4+: queda de membro dá +1 orbe aos outros membros
    const mates=alliesOf(target).filter(x=>isUnji(x.c));
    if(mates.length+1>=4){
      mates.forEach(giveFallOrb);
      log("🌿 Família Unjí: "+mates.map(x=>x.c.name).join(" e ")+" ganhou +1 orbe com a queda de "+target.c.name+
        " (agora "+Math.min(4,mates.length)+"/4: "+TAGS["Família Unjí"].bonus(Math.min(4,mates.length))+").");
    }
  }
  if(fellBurning){
    const foes=enemiesOf(target);
    if(fireTierOfTeam(foes)>=3){
      const source=foes.find(x=>x.cid==="xangoaganju")||foes.find(x=>isFire(x.c));
      const mates=alliesOf(target);
      if(source&&mates.length){
        log("🔥 Fogo Vivo (3): "+target.c.name+" caiu queimando e o fogo se espalhou para "+mates.map(x=>x.c.name).join(", ")+"!");
        mates.forEach(u=>applyFx(source,u,fx("burn",2,3,100,"e",source.cid==="xangoaganju"?"aganju":null)));
      }
    }
  }
  if(target.side==="player")B.hand=B.hand.filter(c=>c.cid!==target.cid);
  else if(B.enemyHand){
    B.enemyHand=B.enemyHand.filter(c=>c.cid!==target.cid);
    B.enemyRevivedNeedsCard=(B.enemyRevivedNeedsCard||[]).filter(cid=>cid!==target.cid);
  }
}
function weakest(list,n){return list.slice().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp).slice(0,n)}
/* Alvo automático inteligente: termina quem dá para matar, prioriza quem
   tem menos HP, o mais forte/ameaçador (curandeiro, EX pronta, crítico pronto),
   respeita provocação e invisibilidade — igual para jogador e adversário. */
function pickEnemyTargets(actor,sk,chosen){
  const foes=enemiesOf(actor);if(!foes.length||!sk.t)return[];
  if(sk.t==="all")return foes;
  const sorted=aiPickFoes(actor,sk);
  if(sk.backRow&&!foes.some(x=>hasFx(x,"taunt"))){
    const back=sorted.filter(u=>u.row==="back");
    if(back.length)return back.slice(0,sk.t);
  }
  return sorted.slice(0,sk.t);
}
async function useSkill(actor,sk,chosen,isUlt,skillName,rank,sacChosen){
  let effRank=rank;
  if(!isUlt&&rank>1&&hasFx(actor,"perdidoForte")){
    sk=actor.c.h1.ranks[rank-2];effRank=rank-1;
    floatNum(actor,"🧭 Perdido! −1 rank","miss");
    log("🧭 Perdido forte: a habilidade de "+actor.c.name+" perdeu 1 rank.");
  }
  /* H1 muda com a forma transformada */
  if(!isUlt&&isTransformed(actor)){
    if(actor.cid==="lobisomem")
      sk={...sk,d:Math.round(sk.d*1.2)}; /* fera: H1 +20% de dano */
    else if(actor.cid==="boto"){
      sk={...sk,d:[200,245,295][Math.max(1,Math.min(3,effRank))-1],
        fx:undefined,neighborFx:undefined,cleanseSelf:1};
      skillName="Mergulho"+(rank?" "+"★".repeat(rank):"");}
  }
  /* EX da Mula/Lobisomem muda se já estiver transformado */
  let mulaSelfCost=0,luaWasMax=false;
  if(sk.mulaEx&&isTransformed(actor)){sk={...sk,d:320};mulaSelfCost=10}
  if(sk.luaEx&&isTransformed(actor)){sk={...sk,d:270,selfHealDmg:15};luaWasMax=true}
  sk=scaleSkillForUpgrade(actor,sk,isUlt); /* Fase 2: bônus +3%/nível da trilha (H1 ou EX) */
  const prevBurnOrb=B._burnOrbAction,prevOyaSpread=B._oyaSpreadAction;
  B._burnOrbAction=new Set();B._oyaSpreadAction=new Set(); // limites do Fogo Vivo por habilidade
  const endAction=()=>{B._burnOrbAction=prevBurnOrb;B._oyaSpreadAction=prevOyaSpread;
    if(actor._critReadyUsed){actor.critReady=false;actor._critReadyUsed=false}};
  const el=unitEl(actor);if(el)el.classList.add("acting");
  skillCall(actor,skillName,isUlt,rank);
  const conf=getFx(actor,"confuse");
  if(conf&&chance(conf.v)){
    log("🌀 "+actor.c.name+" está com o orí desalinhado!");
    if(sk.d){const mates=alliesOf(actor).filter(x=>x!==actor);
      if(mates.length){const t=mates[ri(0,mates.length-1)];dealDamage(actor,t,sk.d,{skill:1});
        if(actor._nextDmgUsed){actor.nextDmgBonus=0;actor._nextDmgUsed=false}
        renderAll();await sleep(430)}}
    if(el)el.classList.remove("acting");endAction();return;
  }
  if(hasFx(actor,"sono")){floatNum(actor,"💤 Dormindo","miss");
    if(el)el.classList.remove("acting");await sleep(430);endAction();return}
  if(hasFx(actor,"encantado")&&chance(50)){
    actor.effects=actor.effects.filter(e=>e.k!=="encantado");
    floatNum(actor,"💗 Encantado!","miss");
    log("💗 "+actor.c.name+" está Encantado e não agiu.");
    if(el)el.classList.remove("acting");await sleep(430);endAction();return}
  const elec=getFx(actor,"electro");
  if(elec&&chance(35)){log("⚡ "+actor.c.name+" ficou paralisado pelo eletrocutado!");floatNum(actor,"Paralisado!","miss");
    if(el)el.classList.remove("acting");await sleep(430);endAction();return}
  const fromInvis=hasFx(actor,"invis");
  if(fromInvis&&sk.d){actor.effects=actor.effects.filter(e=>e.k!=="invis");log(actor.c.name+" saiu da névoa ao atacar (+20% de dano).")}
  if(actor.cid==="oya")actor.stacks.vento=Math.min(6,actor.stacks.vento+1);
  if(actor.cid==="ewa")alliesOf(actor).forEach(u=>applyFx(actor,u,fx("atkUp",8*passMult(actor),2,100,"allies")));
  if(actor.cid==="oxoguian"){
    alliesOf(actor).forEach(u=>{if(fxSumSrc(u,"atkUp","jovem")<18*passMult(actor))applyFx(actor,u,fx("atkUp",6*passMult(actor),2,100,"allies","jovem"))});
    log("Jovem Guerreiro: equipe de Oxoguian ganhou +6% de ATQ (acumula até +18%).");
  }

  actor._acted=true;
  const foeTargets=pickEnemyTargets(actor,sk,chosen);
  const preSleepy=sk.cucaEx?new Set(enemiesOf(actor).filter(u=>hasFx(u,"sonolento")||hasFx(u,"sono"))):null;
  const preBurning=new Set(foeTargets.filter(u=>hasFx(u,"burn"))); // quem já queimava antes do golpe
  let allyTargets=[];
  if(sk.healHunters){
    const hunters=weakest(alliesOf(actor).filter(isHunter),99);
    if(sk.healHunters==="all")allyTargets=hunters.length?hunters:weakest(alliesOf(actor),2);
    else{allyTargets=hunters.slice(0,sk.healHunters);
      if(allyTargets.length<sk.healHunters)
        allyTargets=allyTargets.concat(weakest(alliesOf(actor).filter(u=>!allyTargets.includes(u)),sk.healHunters-allyTargets.length));}
    if(!hunters.length)log("Sem caçador vivo, "+skillName+" amparou os aliados mais feridos.");
  }
  else if(sk.ht==="all")allyTargets=alliesOf(actor);
  else if(sk.ht===1)allyTargets=[alliesOf(actor).slice().sort((a,b)=>aiAllyRisk(b)-aiAllyRisk(a))[0]];
  else if(sk.ht>1)allyTargets=alliesOf(actor).slice().sort((a,b)=>aiAllyRisk(b)-aiAllyRisk(a)).slice(0,sk.ht);
  allyTargets=allyTargets.filter(Boolean);
  let shieldTargets=[];
  const byRisk=list=>list.slice().sort((a,b)=>aiAllyRisk(b)-aiAllyRisk(a));
  if(sk.st==="hunters")shieldTargets=allyTargets.slice();
  else if(sk.st==="all")shieldTargets=alliesOf(actor);
  else if(sk.st==="self")shieldTargets=[actor];
  else if(sk.st===1)shieldTargets=[sk.ht===1?allyTargets[0]:byRisk(alliesOf(actor))[0]];
  else if(sk.st>1)shieldTargets=(sk.ht>1?allyTargets:byRisk(alliesOf(actor)).slice(0,sk.st));
  shieldTargets=shieldTargets.filter(Boolean);

  /* ===== Companhia de Èṣù: a passiva ativa primeiro, o sacrifício vem antes
     do golpe e a MESMA habilidade já bate com o dano extra. H1 sacrifica um
     aliado (escolhido automaticamente: rua mais saudável primeiro); exclusivo se ele for de rua,
     com vampirismo curando o sacrificado. EX sacrifica o próprio HP. ===== */
  let sacUnit=null,sacBonus=0,sacExclusive=false,sacTransferred=[];
  const ruaSkill=isRua(actor.c)&&(sk.sac||sk.sacSelf);
  if(ruaSkill&&sk.sacSelf){
    const cost=Math.max(0,Math.min(Math.round(actor.maxHp*sk.sacSelf/100),actor.hp-1));
    actor.hp-=cost;actor.stats.taken+=cost;sacBonus=sk.sacDmg;
    floatNum(actor,"-"+cost+" HP","sac");
    floatNum(actor,"🌙 +"+sk.sacDmg+"% de dano","sac-bonus");
    {const c0=unitCenter(actor);spawnParticles(c0.x,c0.y,{c:"#c81f3a",c2:"#e8b64c",kind:"spark"},12,46,true);impactRing(c0.x,c0.y,{c:"#c81f3a",c2:"#e8b64c",kind:"spark"},2)}
    log("🌙 Companhia de Èṣù: "+actor.c.name+" sacrificou "+cost+" do próprio HP ("+sk.sacSelf+"% do HP máximo) — a exclusiva causa +"+sk.sacDmg+"% de dano e cura a equipe em "+sk.ruaHeal+"%.");
    renderAll();await sleep(600);
  }else if(ruaSkill&&sk.sac){
    const mates=alliesOf(actor).filter(u=>u!==actor);
    sacUnit=(sacChosen&&sacChosen.alive&&sacChosen.side===actor.side&&sacChosen!==actor)?sacChosen
      :(mates.length?aiSacrificePick(actor,sk):actor);
    sacExclusive=sacUnit!==actor&&isRua(sacUnit.c);
    sacBonus=sacExclusive?sk.sacRuaDmg:sk.sacDmg;
    const cost=Math.max(0,Math.min(Math.round(sacUnit.maxHp*sk.sac/100),sacUnit.hp-1));
    sacUnit.hp-=cost;sacUnit.stats.taken+=cost;
    floatNum(sacUnit,"-"+cost+" HP","sac");
    floatNum(actor,"🌙 "+(sacExclusive?"EXCLUSIVO ":"")+"+"+sacBonus+"% de dano","sac-bonus");
    {const c0=unitCenter(sacUnit);spawnParticles(c0.x,c0.y,{c:"#c81f3a",c2:"#e8b64c",kind:"spark"},12,46,true);impactRing(c0.x,c0.y,{c:"#c81f3a",c2:"#e8b64c",kind:"spark"},2)}
    log("🌙 Companhia de Èṣù: "+actor.c.name+" sacrificou "+cost+" de HP de "+sacUnit.c.name+" ("+sk.sac+"% do HP máximo dele) antes de "+skillName+" — dano +"+sacBonus+"%"+
      (sacExclusive?". EXCLUSIVO de rua: vampirismo vai curar "+sacUnit.c.name+" em "+sk.vamp+"% do dano causado."
        :sacUnit===actor?". Sozinho em campo, sacrificou o próprio HP: dano extra normal, sem exclusivo."
        :". "+sacUnit.c.name+" não é do Povo da Rua: dano extra normal, sem vampirismo."));
    if(sk.transferDebuffs){ // Marabô: debuffs do sacrificado vão para o primeiro alvo
      const idxs=[];
      sacUnit.effects.forEach((e,i)=>{if(DEBUFFS[e.k]&&idxs.length<sk.transferDebuffs)idxs.push(i)});
      sacTransferred=idxs.map(i=>sacUnit.effects[i]);
      sacUnit.effects=sacUnit.effects.filter((e,i)=>!idxs.includes(i));
      if(sacTransferred.length)log("🌙 Troca de Caminho: "+sacTransferred.length+" debuff(s) saíram de "+sacUnit.c.name+" para o caminho do inimigo.");
    }
    if(sk.cleanseSac)cleanseCount(sacUnit,sk.cleanseSac,actor); // Mulambo limpa quem pagou
    renderAll();await sleep(600);
  }
  await skillFx(actor,sk,sk.splash?enemiesOf(actor):foeTargets,allyTargets,rank,isUlt);
  if(sk.cleanseN)allyTargets.forEach(u=>cleanseCount(u,sk.cleanseN,actor));
  if(sk.cleanseTopN){ // Oxolufan ★★/★★★ e Ọ̀rúnmìlà: limpa os aliados mais carregados
    const burden=u=>aiDebuffWeight(u)-(sk.cleanseTopDeath?0:u.death*130)
      -(sk.cleanseTopNoRise?0:(hasFx(u,"naoLevanta")?160:0));
    alliesOf(actor).slice().sort((a,b)=>burden(b)-burden(a))
      .slice(0,sk.cleanseTopTargets||2)
      .forEach(u=>cleanseWithDeath(u,sk.cleanseTopN,actor,sk.cleanseTopDeath,sk.cleanseTopNoRise));
  }
  if(sk.cleanseAlliesN)alliesOf(actor).forEach(u=>cleanseWithDeath(u,sk.cleanseAlliesN,actor,sk.cleanseAlliesDeath,sk.cleanseAlliesNoRise));
  if(sk.removeDeathTargets)allyTargets.forEach(removeDeath);
  if(sk.removeDeathHunters)allyTargets.filter(isHunter).forEach(removeDeath); // Apáòká: Morte ☠ só sai de caçador
  if(sk.removeDeathAllies)alliesOf(actor).forEach(removeDeath);
  if(sk.strip)foeTargets.forEach(u=>{u.effects=u.effects.filter(e=>!GOODFX[e.k]);
    if(u.cid==="oxolufan"&&u.shield>0)log("Barro Sagrado: Oxolufan não perde o escudo por debuff.");
    else{u.shield=0;u.shieldExplode=0}});
  if(sk.shuffleBuffs){
    const foes=enemiesOf(actor);
    let buffs=[];foes.forEach(u=>{buffs.push(...u.effects.filter(e=>GOODFX[e.k]));u.effects=u.effects.filter(e=>!GOODFX[e.k])});
    buffs=shuffle(buffs);
    buffs.forEach((b,i)=>foes[i%foes.length].effects.push(b));
    if(buffs.length)log("Èṣù embaralhou os buffs dos inimigos entre eles!");
  }
  if(sk.reviveDead){ // revive comum nerfado: 1x, 20%/25% por raridade de quem volta, sem escudo, sem orbes, com Fraqueza do Retorno
    const team=actor.side==="player"?B.player:B.enemy;
    const dead=team.find(canCommonRevive);
    const max=sk.reviveMax||1;
    if(dead&&(actor.revivesUsed||0)<max){
      actor.revivesUsed=(actor.revivesUsed||0)+1;
      const p=commonRevivePct(dead);
      log("✦ "+actor.c.name+" levantou "+dead.c.name+" com "+p+"% do HP (revive comum, "+actor.revivesUsed+"/"+max+" por batalha)!");
      reviveUnit(actor,dead,p,false);
    }else if(dead){
      log(actor.c.name+": o revive comum já foi usado "+max+"x nesta batalha.");
    }else if(team.some(u=>!u.alive)){
      log("☠ Quem caiu pela Morte ☠☠☠ ou com Não Levanta não volta por revive comum — só Ọ̀rúnmìlà traz.");
    }
  }
  if(sk.reviveDestino){ // Reescreve o Destino: revive verdadeiro de Ọ̀rúnmìlà
    const team=actor.side==="player"?B.player:B.enemy;
    const deadList=team.filter(u=>!u.alive)
      .sort((a,b)=>(b.atkBase-a.atkBase)||(b.maxHp-a.maxHp));
    if(deadList.length&&(actor.revivesUsed||0)<1){
      actor.revivesUsed=(actor.revivesUsed||0)+1;
      const dead=deadList[0];
      log("✦ Reescreve o Destino: Ọ̀rúnmìlà reviveu "+dead.c.name+" com 60% do HP, limpo de debuffs, +2 orbes e crítico garantido (revive verdadeiro, 1x por batalha)!");
      alliesOf(actor).forEach(u=>cleanseCount(u,1,actor));
      reviveUnit(actor,dead,60,true);
      gainOrbs(dead,2);dead.critReady=true;floatNum(dead,"CRIT garantido","crit");
    }else{
      alliesOf(actor).forEach(u=>{healUnit(actor,u,25,{direct:1});shieldUnit(actor,u,12)});
      log("✦ Reescreve o Destino: sem caído para trazer (ou revive verdadeiro já usado) — time curou 25% e ganhou escudo de 12%.");
    }
    renderAll();
  }
  allyTargets.forEach(u=>healUnit(actor,u,sk.h||0,{direct:1}));
  shieldTargets.forEach(u=>shieldUnit(actor,u,sk.s||0,sk.shieldExplode));
  if(sk.warriorHeal){const ws=alliesOf(actor).filter(isWarrior);
    ws.forEach(u=>healUnit(actor,u,sk.warriorHeal,{direct:1}));
    if(ws.length)log("Bônus de guerreiro: "+ws.map(u=>u.c.name).join(", ")+" curou "+sk.warriorHeal+"% a mais.")}
  if(sk.warriorShield){const ws=alliesOf(actor).filter(isWarrior);
    ws.forEach(u=>shieldUnit(actor,u,sk.warriorShield,0,1));
    if(ws.length)log("Guerreiros aliados ganharam escudo extra de "+sk.warriorShield+"%: "+ws.map(u=>u.c.name).join(", ")+".")}
  if(sk.hunterHeal){
    const hunters=alliesOf(actor).filter(isHunter);
    const rest=alliesOf(actor).filter(u=>!isHunter(u));
    rest.forEach(u=>{cleanseCount(u,sk.restCleanse,actor);healUnit(actor,u,sk.restHeal,{direct:1})});
    hunters.forEach(u=>{if(sk.hunterCleanse)cleanseCount(u,sk.hunterCleanse,actor);
      healUnit(actor,u,sk.hunterHeal,{direct:1});shieldUnit(actor,u,sk.hunterShield);
      if(sk.hunterCritReady){u.critReady=true;floatNum(u,"CRIT garantido","crit")}});
    log(hunters.length
      ?"Copa da Jaqueira: "+hunters.map(u=>u.c.name).join(" e ")+" curou "+sk.hunterHeal+"%, ganhou escudo de "+sk.hunterShield+"%"+(sk.hunterCleanse?", teve todos os debuffs limpos":"")+" e o próximo ataque com crítico garantido; o restante da equipe curou "+sk.restHeal+"% e teve os debuffs limpos."
      :"Copa da Jaqueira: sem caçador vivo, a equipe curou "+sk.restHeal+"% e teve os debuffs limpos.");
  }

  let rioBonus=0;
  if(sk.debuffToDmg){
    let removed=0;
    alliesOf(actor).forEach(u=>{const n=u.effects.filter(e=>DEBUFFS[e.k]).length;
      if(n){u.effects=u.effects.filter(e=>!DEBUFFS[e.k]);removed+=n}});
    rioBonus=Math.min(30,removed*sk.debuffToDmg);
    log(removed?("Rio que Volta: "+removed+" debuff(s) removido(s) da equipe viraram +"+rioBonus+"% de dano.")
               :"Rio que Volta: nenhum debuff na equipe para virar dano.");
  }
  let totalDmg=0,foeHitCount=0,foeFallCount=0;
  const foeAliveBefore=new Set(foeTargets.filter(u=>u.alive));
  if(sk.naoLevanta&&actor.alive){
    weakest(enemiesOf(actor),sk.naoLevanta).forEach(u=>{
      applyFx(actor,u,fx("naoLevanta",0,2));
      if(hasFx(u,"naoLevanta")){floatNum(u,"🌑 Não Levanta","crit");
        log("🌑 Fome da Noite: "+u.c.name+" marcado com Não Levanta por 2 turnos!")}});
    renderAll();
  }
  if(sk.d){
    for(let i=0;i<foeTargets.length;i++){
      const t=foeTargets[i];if(!t.alive)continue;
      let pct=sk.d;
      if(sk.secondBonus&&i===1)pct=Math.round(sk.d*(1+sk.secondBonus/100));
      if(sk.breakShield&&t.shield>0){t.shield=0;t.shieldExplode=0;log(actor.c.name+" quebrou o escudo de "+t.c.name+"!")}
      const opts={area:sk.t==="all"||sk.t>1,skill:1,fromInvis,
        critGuaranteed:sk.critGuaranteed,critVsShieldMark:sk.critVsShieldMark,critVsMark:sk.critVsMark,critBonus:sk.critBonus,
        ignoreDef:(sk.ignoreDefHigh&&t.hp/t.maxHp>0.5)?sk.ignoreDefHigh:0,ignoreShield:sk.ignoreShield,
        dmgBonusPct:rioBonus+sacBonus+((sk.xibungoBonus&&underFolcloreControl(t))?sk.xibungoBonus:0)};
      foeHitCount++;
      const hits=sk.hits||1;
      for(let hit=0;hit<hits;hit++){
        if(!t.alive)break;
        totalDmg+=dealDamage(actor,t,pct,opts);
        if(hit<hits-1){renderAll();await sleep(210)}
      }
      if(sk.destinoSelado&&t.alive){
        applyFx(actor,t,fx("destinoSelado",0,99));
        if(hasFx(t,"destinoSelado")){floatNum(t,"✦ Destino Selado","crit");
          log("✦ Consulta ao Destino: "+t.c.name+" com Destino Selado — próximo ataque aliado nele é crítico garantido.")}}
      if(sk.pierce&&t.alive!==undefined){
        const team=t.side==="player"?B.player:B.enemy;
        const idx=team.indexOf(t);
        const behind=team.slice(idx+1).find(u=>u.alive)||team.slice(0,idx).reverse().find(u=>u.alive);
        if(behind&&behind!==t){log("A flecha atravessou e atingiu "+behind.c.name+" atrás!");
          totalDmg+=dealDamage(actor,behind,Math.round(pct*sk.pierce/100),{skill:1,fromInvis});}
      }
      renderAll();await sleep(400);
      if(sk.chainPct&&!t.alive){const next=aiPickFoes(actor,sk)[0];
        if(next){log(actor.c.name+" derrubou e atacou outro!");totalDmg+=dealDamage(actor,next,sk.chainPct,{skill:1});renderAll();await sleep(170)}}
    }
    if(sk.neighborSplash&&foeTargets[0]){
      for(const t of neighborsOf(foeTargets[0])){
        if(!t.alive)continue;
        totalDmg+=dealDamage(actor,t,sk.neighborSplash,{area:1,skill:1,fromInvis});
        renderAll();await sleep(115);
      }
    }
    if(sk.splash){
      const others=enemiesOf(actor).filter(u=>!foeTargets.includes(u));
      for(const t of others){
        if(!t.alive)continue;
        log(actor.c.name+" atingiu "+t.c.name+" com o golpe em grupo ("+sk.splash+"%).");
        totalDmg+=dealDamage(actor,t,sk.splash,{area:1,skill:1,fromInvis});
          renderAll();await sleep(115);
      }
    }
    if(actor.cid==="ogunja"&&actor.alive){ // Matilha de Ògúnjá: o cachorro morde junto (+40%)
      const bite=weakest(foeTargets.filter(u=>u.alive),1)[0];
      if(bite){log("🐕 Matilha de Ògúnjá: o cachorro mordeu "+bite.c.name+" (+40% de dano)!");
        totalDmg+=dealDamage(actor,bite,40*passMult(actor),{skill:1,fromInvis});
        const c=unitCenter(bite);spawnParticles(c.x,c.y,ELEM.ogunja,10,58,false);
        renderAll();await sleep(170)}}
    if(actor.cid==="oxumare"&&B.round%2===0)
      foeTargets.forEach(u=>{if(u.alive)applyFx(actor,u,fx("atkDown",15*passMult(actor),2))});
    if(actor.cid==="lobisomem"&&isTransformed(actor)&&actor.alive)
      foeTargets.forEach(u=>{if(u.alive)applyFx(actor,u,fx("bleed",5*passMult(actor),2))});
    if(actor.cid==="lobisomem"&&totalDmg>0&&actor.alive){
      const pct=isTransformed(actor)?20:5;
      const amt=Math.min(actor.maxHp-actor.hp,Math.round(totalDmg*pct*passMult(actor)/100));
      if(amt>0){actor.hp+=amt;actor.stats.heal+=amt;floatNum(actor,"+"+amt,"heal");
        log(isTransformed(actor)?"🐺 Roubo de vida da fera: o Lobisomem se curou em "+amt+" (20% do dano).":"🌕 Lua Cheia: o Lobisomem se curou em "+amt+" (5% do dano).")}}
    if(sk.selfHealDmg&&totalDmg>0&&actor.alive){
      const amt=Math.min(actor.maxHp-actor.hp,Math.round(totalDmg*sk.selfHealDmg/100));
      if(amt>0){actor.hp+=amt;actor.stats.heal+=amt;floatNum(actor,"+"+amt,"heal");
        log(actor.c.name+" se curou em "+amt+" (20% do dano).")}}
    if(sk.explodeBurns&&actor.alive){ // Vulcão de Oyó: explode, ZERA o contador, depois reaplica do zero
      for(const t of foeTargets){
        if(!t.alive)continue;
        const stacks=burnStacks(t);
        if(!stacks)continue;
        t.effects=t.effects.filter(e=>e.k!=="burn"); // contador zerado: debuff de queimadura removido
        log("🌋 Vulcão de Oyó: as "+stacks+" queimadura(s) de "+t.c.name+" explodiram (+"+(stacks*sk.explodeBurns)+"% de dano) e o contador zerou!");
        banner("Queimadura explodiu!");
        const c=unitCenter(t);spawnParticles(c.x,c.y,ELEM.xangoaganju,14,50,false);impactRing(c.x,c.y,ELEM.xangoaganju,3);
        totalDmg+=dealDamage(actor,t,stacks*sk.explodeBurns,{area:1,skill:1,noFireProc:1});
        renderAll();await sleep(200);
      }
    }
  }
  if(sk.healPerHit||sk.atkPerKill){
    foeFallCount=[...foeAliveBefore].filter(u=>!u.alive).length;
    if(sk.healPerHit&&foeHitCount&&actor.alive){
      healUnit(actor,actor,sk.healPerHit*foeHitCount,{direct:1});
      log("🌙 Fome da Noite: as Ìyámi curaram "+(sk.healPerHit*foeHitCount)+"% ("+sk.healPerHit+"% por inimigo atingido).");}
    if(sk.atkPerKill&&foeFallCount&&actor.alive){
      actor.stacks.noite=(actor.stacks.noite||0)+foeFallCount;
      floatNum(actor,"🌙 ATQ +"+(foeFallCount*sk.atkPerKill)+"% permanente","crit");
      log("🌙 Fome da Noite: "+foeFallCount+" inimigo(s) caíram — as Ìyámi ganharam +"+(foeFallCount*sk.atkPerKill)+"% de ATQ permanente.");}
    renderAll();
  }
  if(ruaSkill&&sk.sac&&sacUnit){
    if(sacTransferred.length){const t0=foeTargets.find(u=>u.alive);
      if(t0){sacTransferred.forEach(e=>applyFx(actor,t0,fx(e.k,e.v,e.t)));
        log("🌙 Troca de Caminho: os debuffs de "+sacUnit.c.name+" caíram em "+t0.c.name+".")}}
    if(sk.cleanseWeakest){const w=alliesOf(actor).slice().sort((a,b)=>aiDebuffWeight(b)-aiDebuffWeight(a))[0];
      if(w){cleanseCount(w,sk.cleanseWeakest,actor);
        log("🌙 Descarrego: "+w.c.name+" (aliado mais ferido) teve debuff limpo por Maria Mulambo.")}}
    if(sacExclusive&&sacUnit.alive&&totalDmg>0){ // vampirismo cura quem foi sacrificado
      const vampAmt=Math.round(totalDmg*sk.vamp/100);
      const before=sacUnit.hp;
      healUnit(actor,sacUnit,vampAmt/sacUnit.maxHp*100,{quietFloat:1});
      const got=Math.round(sacUnit.hp-before);
      if(got>0)floatNum(sacUnit,"+"+got+" HP","sac-heal");
      if(got>0)log("🌙 Vampirismo da companhia: "+sacUnit.c.name+" recuperou "+got+" de HP ("+sk.vamp+"% do dano causado por "+actor.c.name+").");
      else log("🌙 Vampirismo da companhia: "+sacUnit.c.name+" já estava com o HP cheio.");
    }
    if(sacExclusive&&sk.ruaShieldSac&&sacUnit.alive){ // Tranca Rua protege quem pagou
      shieldUnit(actor,sacUnit,sk.ruaShieldSac);
      log("🔒 Rua Fechada por dentro: "+sacUnit.c.name+" ganhou escudo de "+sk.ruaShieldSac+"% por ter sido sacrificado por Èṣù Tranca Rua.");
    }
  }
  if(sk.spreadDebuff&&actor.alive){ // Sete Saias gira espalhando debuff
