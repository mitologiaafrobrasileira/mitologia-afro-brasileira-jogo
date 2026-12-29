function goMenuPrincipal(){
  const from=currentScreen();
  const underBattleOrResult=!$("battleScreen").classList.contains("hidden")||!$("resultScreen").classList.contains("hidden");
  if(underBattleOrResult&&B&&B.teamIds&&B.teamIds.length)
    selected=B.teamIds.slice(); /* time da batalha é mantido */
  if(typeof pvpState!=="undefined"&&pvpState.searching)cancelPvpSearch(false);
  leaveBattleCleanup();
  navPrev=null;updateSelectBack();
  showHome();
  if(from==="home")banner("Menu principal");
}
function goBack(){
  const from=currentScreen();
  if(from==="detail"){$("detailModal").classList.add("hidden");return}
  if(from==="battle"){ /* anterior: montar time */
    if(B&&B.teamIds)selected=B.teamIds.slice();
    leaveBattleCleanup();showSelectScreen();return;
  }
  if(from==="result"){
    if(B&&B.teamIds)selected=B.teamIds.slice();
    leaveBattleCleanup();showSelectScreen();
    navPrev="result";updateSelectBack();return;
  }
  if(from==="select"){openModeInfo(gameMode);return} /* anterior: info do modo */
  if(from==="info"||from==="chars"){showHome();return}
  banner("Menu principal"); /* home: já é o começo */
}
function sairJogo(){
  if(typeof pvpState!=="undefined"&&pvpState.searching)cancelPvpSearch(false);
  leaveBattleCleanup();
  B=null;selected=[];teamSlots=[null,null,null,null,null];activeSlot=null;saveFormation();
  navPrev=null;updateSelectBack();
  filterElem="Todos";filterCls="Todas";selQuery="";$("selSearch").value="";
  setGameMode("free");
  showHome();
}
let pvpPendingNav=null;
function runNav(action){
  if(action==="back")goBack();
  else if(action==="menu")goMenuPrincipal();
  else if(action==="exit")sairJogo();
}
document.addEventListener("click",e=>{
  const b=e.target.closest?e.target.closest("[data-nav]"):null;
  if(!b)return;
  const action=b.dataset.nav,from=currentScreen();
  const inPvpBattle=B&&B.mode==="pvp"&&!B.over&&!B.left&&
    !$("battleScreen").classList.contains("hidden");
  if(inPvpBattle&&!(from==="detail"&&action==="back")){
    pvpPendingNav=action;
    $("detailModal").classList.add("hidden");
    $("pvpLeaveModal").classList.remove("hidden");
    return;
  }
  runNav(action);
});
$("btnPvpStay").addEventListener("click",()=>{
  pvpPendingNav=null;$("pvpLeaveModal").classList.add("hidden");
});
$("btnPvpAbandon").addEventListener("click",()=>{
  const action=pvpPendingNav||"menu";pvpPendingNav=null;
  $("pvpLeaveModal").classList.add("hidden");
  runNav(action); /* leaveBattleCleanup avisa o abandono ao servidor */
});

/* ===== Barra superior da batalha ===== */
let soundOn=true,autoOn=false;
const _btnCalm=$("btnCalm");if(_btnCalm)_btnCalm.addEventListener("click",e=>{
  const on=document.body.classList.toggle("calm");
  e.currentTarget.classList.toggle("on",on);e.currentTarget.setAttribute("aria-pressed",on);
  e.currentTarget.textContent=on?"Ágil":"Calmo"; // Calmo = efeitos suaves; Ágil volta ao ritmo cheio
});
$("btnExFast").addEventListener("click",()=>{
  skipCutscenes=!skipCutscenes;
  applySkipCutscenesUI();
  if(typeof account!=="undefined"&&account&&account.settings){
    account.settings.skipCutscenes=skipCutscenes;
    if(typeof persistAccount==="function")persistAccount();
  }
  if(typeof accToast==="function")accToast(skipCutscenes
    ?"⏩ Pular cutscenes ligado: a EX e a ★★★ entram direto no efeito, sem vídeo nem animação."
    :"🎬 Pular cutscenes desligado: a cutscene da EX e o corte da ★★★ voltam a tocar.");
});
$("btnSound").addEventListener("click",e=>{
  soundOn=!soundOn;if(!soundOn)stopExVoice();
  /* o som original da cutscene em vídeo obedece ao botão na hora */
  const cv=$("csVideo");
  if(cv){cv.muted=!soundOn;cv.defaultMuted=!soundOn;cv.volume=soundOn?1:0;
    if(soundOn)cv.removeAttribute("muted");else cv.setAttribute("muted","")}
  /* religou: destrava o áudio e desmuta a cutscene em andamento já */
  if(soundOn){unlockAudio();if(_csUnmute)_csUnmute()}
  e.currentTarget.classList.toggle("on",soundOn);e.currentTarget.setAttribute("aria-pressed",soundOn);
  e.currentTarget.textContent=(soundOn?"🔊":"🔇")+" Som";
  e.currentTarget.setAttribute("aria-label","Som "+(soundOn?"ligado. Toque para desligar":"desligado. Toque para ligar"));
});
/* botão >> de acelerar removido (2026-12-26): a velocidade já é
   controlada pelo botão Velocidade do trilho lateral */
document.querySelectorAll(".speed-btn").forEach(b=>
  b.addEventListener("click",()=>setSpeed(b.dataset.speed)));
$("btnSpeed").addEventListener("click",()=>{
  const order=["lento","normal","rapido"];
  setSpeed(order[(order.indexOf(speedMode)+1)%order.length]);
});
setSpeed("normal"); /* padrão: normal, mais lento que o ritmo antigo */
$("btnAuto").addEventListener("click",e=>{
  if(B&&B.mode==="pvp")return; /* PvP sem AUTO */
  autoOn=!autoOn;
  e.currentTarget.classList.toggle("on",autoOn);e.currentTarget.setAttribute("aria-pressed",autoOn);
  if(autoOn)maybeAutoPlay();
});
function maybeAutoPlay(){
  /* AUTO inteligente: o mesmo cérebro da IA inimiga joga pelo
     jogador — move carta para fundir quando rende, cura quem vai
     cair, limpa debuff, prepara buff/debuff antes do dano, foca
     fraco/curandeiro, guarda a EX para o momento certo e fecha a
     sequência com ela. Uma decisão por vez, replanejando a cada
     carta tirada da mão (usar a do meio junta iguais e funde). */
  if(!autoOn||!B||B.mode==="pvp"||B.over||B.turn!=="player"||B.busy)return;
  const myB=B;
  setTimeout(()=>{
    if(!autoOn||B!==myB||B.over||B.left||B.turn!=="player"||B.busy)return;
    let guard=0,moves=0;const chosen=[];
    while(B.actions>0&&guard++<16){
      if(moves<2){
        const mv=aiChooseMove("player",B.actions);
        if(mv){
          moves++;
          chosen.push("↔ mover "+byId[mv.cid].name+" para fundir");
          moveCard(mv.from,mv.to); /* 1 ação, +1 orbe, fusão +1 orbe */
          if(B!==myB||B.busy||B.over)return;
          continue;
        }
      }
      const plan=aiPlanSequence(B.hand,B.actions,"player");
      if(!plan.seq.length)break; /* só EX guardada / ninguém pode agir: segura a mão */
      const card=plan.seq[0];
      chosen.push(byId[card.cid].name+(card.ult?" ◆ EX":" "+"★".repeat(card.rank)));
      queueCard(card.uid,null); /* alvo e sacrifício: aiPickFoes/aiAllyRisk/aiSacrificePick no uso */
      if(B!==myB||B.busy||B.over)return;
    }
    if(chosen.length)
      log("🤖 AUTO montou a sequência pela necessidade do momento: "+chosen.join(" → ")+".");
    /* sobrou ação porque a IA guardou a EX/carta: executa o que
       montou em vez de travar esperando os slots fecharem */
    if(B.actions>0&&B.turn==="player"&&!B.busy&&!B.over)executeQueue();
  },650);
}

/* ===== PvP online (API do PWA publicado) =====
   Fila pareia 2 jogadores online sem código de sala. Os dois planejam ao
   mesmo tempo (30s), enviam a jogada e cada aparelho resolve a rodada de
   forma determinística: mesma semente, ordem canônica Jogador 1 → Jogador 2,
   tick de cada lado só na sua fase de execução. Sem IA adaptando a carta do
   adversário, sem AUTO e sem extraCard/discardEnemy no PvP. */
const PVP_API="https://jogo-dos-orixas.vercel.app/api/pvp";
const PVP_CODE_KEY="orixas-activation-v1";
const PVP_DEVICE_KEY="orixas-device-id";
let pvpState={searching:false,ticket:null,searchSeq:0,matchId:null,
  heartbeatTimer:null,matchPollTimer:null,queuePollTimer:null,
  /* travas anti-sobreposição: um request de cada tipo por vez, mesmo
     com rede lenta (antes os ticks empilhavam chamadas em paralelo) */
  heartbeatInFlight:false,matchPollInFlight:false,queuePollInFlight:false,
  codeError:false,status:"",leaveSentFor:null,deviceId:null};
function pvpStoredCode(){
  try{
    const raw=localStorage.getItem(PVP_CODE_KEY);
    if(!raw)return "";
    const t=String(raw).trim();
    if(t.startsWith("{")){
      const o=JSON.parse(t);
      return String(o.code||o.activation||o.activationCode||"").trim();
    }
    return t;
  }catch(e){return ""}
}
function pvpDeviceId(){
  if(pvpState.deviceId)return pvpState.deviceId;
  try{
    let id=localStorage.getItem(PVP_DEVICE_KEY);
    if(!id){
      id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID()
        :"dev-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,12);
      localStorage.setItem(PVP_DEVICE_KEY,id);
    }
    pvpState.deviceId=id;return id;
  }catch(e){
    pvpState.deviceId="dev-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,12);
    return pvpState.deviceId;
  }
}
function pvpCurrentCode(){
  const input=$("pvpCode");
  return ((input&&input.value.trim())||pvpStoredCode()||"").trim();
}
function renderPvpPanel(){
  const p=$("pvpPanel");if(!p)return;
  p.classList.toggle("hidden",gameMode!=="pvp");
  if(gameMode!=="pvp")return;
  $("pvpCodeRow").classList.toggle("hidden",!!pvpStoredCode()&&!pvpState.codeError);
  $("btnPvpCancel").classList.toggle("hidden",!pvpState.searching);
  const st=$("pvpStatus");
  st.textContent="";
  if(pvpState.searching){
    const dot=document.createElement("span");
    dot.className="pvp-searching-dot";dot.setAttribute("aria-hidden","true");
    st.appendChild(dot);
  }
  st.appendChild(document.createTextNode(pvpState.status));
}
function setPvpStatus(msg){pvpState.status=msg||"";renderPvpPanel()}
async function pvpApi(action,payload,opts){
  opts=opts||{};
  const code=(opts.code||pvpCurrentCode()||"").trim();
  const res=await fetch(PVP_API,{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify(Object.assign({action,code,deviceId:pvpDeviceId()},payload||{})),
    keepalive:!!opts.keepalive
  });
  let data=null;
  try{data=await res.json()}catch(e){}
  if(!res.ok||(data&&data.ok===false)){
    const err=new Error((data&&(data.error||data.message))||("Erro "+res.status+" no servidor PvP"));
    err.status=res.status;err.data=data;throw err;
  }
  return data||{};
}
function pvpIsAuthError(e){
  return e&&(e.status===401||e.status===403||
    /c[oó]digo|code|ativ|acesso|autoriz|inv[aá]lid/i.test(String(e.message||"")));
}
function pvpValidTeam(ids){
  if(!Array.isArray(ids)||ids.length!==5)return null;
  const used=new Set(),out=[];
  for(const id of ids){
    if(!byId[id]||used.has(baseOf(id)))return null;
    used.add(baseOf(id));out.push(id);
  }
  return out;
}
async function startPvpSearch(){
  if(pvpState.searching)return;
  if(selected.length!==5){setPvpStatus("Monte seu time de 5 orixás para procurar partida.");return}
  if(window.__accReady&&selected.some(id=>!isUnlocked(id))){
    setPvpStatus("🔒 Seu time tem personagem ainda trancado — troque por um desbloqueado para procurar partida.");
    showSelWarn("🔒 Personagem trancado não entra no time do PvP. Desbloqueie na Invocação ou na campanha.");
    return;
  }
  const code=pvpCurrentCode();
  if(!code){
    pvpState.codeError=true;
    setPvpStatus("Digite o código de acesso do jogo para entrar no PvP online.");
    const input=$("pvpCode");if(input)input.focus();
    return;
  }
  const seq=++pvpState.searchSeq;
  pvpState.searching=true;pvpState.ticket=null;pvpState.codeError=false;
  setPvpStatus("Procurando jogador online…");renderSelect();
  try{
    const resp=await pvpApi("queue",{team:selected.slice()},{code});
    try{localStorage.setItem(PVP_CODE_KEY,code)}catch(e){}
    if(seq!==pvpState.searchSeq){ /* cancelou enquanto a fila respondia */
      if(resp.ticket)pvpApi("cancel",{ticket:resp.ticket},{code}).catch(()=>{});
      if(resp.matchId)pvpApi("leave",{matchId:resp.matchId},{code}).catch(()=>{});
      return;
    }
    if(resp.matchId){pvpState.searching=false;startPvpBattleFromResponse(resp);return}
    if(!resp.ticket)throw new Error("O servidor não devolveu o ticket da fila.");
    pvpState.ticket=resp.ticket;
    setPvpStatus("Na fila — aguardando outro jogador online entrar…");
    schedulePvpQueuePoll(seq,1200);
  }catch(e){
    if(seq!==pvpState.searchSeq)return;
    pvpState.searching=false;pvpState.ticket=null;
    if(pvpIsAuthError(e)){
      pvpState.codeError=true;
      setPvpStatus("Código de acesso não aceito. Confira o código e tente de novo.");
    }else setPvpStatus("Não deu para entrar na fila: "+e.message);
    renderSelect();
  }
}
function schedulePvpQueuePoll(seq,ms){
  clearTimeout(pvpState.queuePollTimer);
  pvpState.queuePollTimer=setTimeout(()=>pollPvpQueue(seq),ms);
}
async function pollPvpQueue(seq){
  if(pvpState.queuePollInFlight)return; /* quem está em voo reagenda */
  if(!pvpState.searching||seq!==pvpState.searchSeq||!pvpState.ticket)return;
  pvpState.queuePollInFlight=true;
  try{
    const resp=await pvpApi("poll",{ticket:pvpState.ticket});
    if(!pvpState.searching||seq!==pvpState.searchSeq){
      if(resp.matchId)pvpApi("leave",{matchId:resp.matchId}).catch(()=>{});
      return;
    }
    if(resp.matchId){pvpState.searching=false;pvpState.ticket=null;startPvpBattleFromResponse(resp);return}
    schedulePvpQueuePoll(seq,1500);
  }catch(e){
    if(!pvpState.searching||seq!==pvpState.searchSeq)return;
    if(pvpIsAuthError(e)||e.status===404||e.status===410||
       /ticket|fila|expir|n[aã]o encontr/i.test(String(e.message||""))){
      pvpState.searching=false;pvpState.ticket=null;
      if(pvpIsAuthError(e))pvpState.codeError=true;
      setPvpStatus(pvpIsAuthError(e)
        ?"Código de acesso não aceito. Confira o código e tente de novo."
        :"A busca expirou. Toque em Procurar partida para entrar na fila de novo.");
      renderSelect();return;
    }
    setPvpStatus("Conexão instável — continuando na fila…");
    schedulePvpQueuePoll(seq,2200);
  }finally{pvpState.queuePollInFlight=false}
}
function cancelPvpSearch(notify){
  if(!pvpState.searching){renderPvpPanel();return}
  pvpState.searchSeq++;
  pvpState.searching=false;
  clearTimeout(pvpState.queuePollTimer);
  const ticket=pvpState.ticket;pvpState.ticket=null;
  setPvpStatus(notify?"Busca cancelada.":"");
  renderSelect();
  if(ticket)pvpApi("cancel",{ticket}).catch(()=>{});
}
function startPvpBattleFromResponse(resp){
  const opponentTeam=pvpValidTeam(resp.opponentTeam||(resp.opponent&&resp.opponent.team));
  const myTeam=pvpValidTeam(resp.team)||selected.slice();
  const playerIndex=Number(resp.playerIndex)===1?1:0;
  if(!resp.matchId||!opponentTeam){
    setPvpStatus("Partida encontrada, mas o servidor mandou dados incompletos. Procure de novo.");
    renderSelect();return;
  }
  pvpState.matchId=resp.matchId;pvpState.leaveSentFor=null;
  setPvpStatus("Partida encontrada! Você é o Jogador "+(playerIndex+1)+".");
  renderSelect();
  startBattle(myTeam,{matchId:resp.matchId,seed:Number(resp.seed)||0,playerIndex,opponentTeam});
}
function stopPvpMatchLoops(){
  clearInterval(pvpState.heartbeatTimer);pvpState.heartbeatTimer=null;
  clearTimeout(pvpState.matchPollTimer);pvpState.matchPollTimer=null;
}
function notifyPvpLeave(matchId){
  const id=matchId||(B&&B.pvpMatchId)||pvpState.matchId;
  if(!id||pvpState.leaveSentFor===id)return;
  pvpState.leaveSentFor=id;
  pvpApi("leave",{matchId:id},{keepalive:true}).catch(()=>{});
}
function startPvpHeartbeat(){
  clearInterval(pvpState.heartbeatTimer);
  pvpState.heartbeatInFlight=false;
  const beat=async()=>{
    if(pvpState.heartbeatInFlight)return; /* rede lenta: não empilha */
    if(!B||B.mode!=="pvp"||B.over||B.left){clearInterval(pvpState.heartbeatTimer);return}
    pvpState.heartbeatInFlight=true;
    try{
      const resp=await pvpApi("heartbeat",{matchId:B.pvpMatchId});
      if(resp&&resp.opponentLeft)handlePvpOpponentLeft();
    }catch(e){/* rede oscilou: o próximo heartbeat tenta de novo */}
    finally{pvpState.heartbeatInFlight=false}
  };
  beat();
  pvpState.heartbeatTimer=setInterval(beat,4000);
}
function handlePvpOpponentLeft(){
  if(!B||B.mode!=="pvp"||B.over||B.left)return;
  const myB=B;
  stopTimer();stopPvpMatchLoops();
  B.over=true;B.busy=false;B.executing=false;
  B.pvpEndReason="🌐 O adversário saiu ou desconectou — você vence o PvP online.";
  banner("Adversário saiu — vitória!");
  renderAll();
  setTimeout(()=>{if(B===myB&&!myB.left)showResult(true)},800);
}
window.addEventListener("pagehide",()=>{
  if(B&&B.mode==="pvp"&&!B.over&&!B.left)notifyPvpLeave();
  else if(pvpState.searching&&pvpState.ticket)
    pvpApi("cancel",{ticket:pvpState.ticket},{keepalive:true}).catch(()=>{});
});
/* delta do planejamento (mover/fundir gera orbe e stacks; Èṣù pode drenar):
   diff contra o estado comum do início da rodada, antes de encher a mão */
const PVP_NUM_FIELDS=["hp","shield","orbs","death","critPity","nextDmgBonus","shieldExplode","revivesUsed","hunterRevivesUsed","ayraSaves","out"];
const PVP_BOOL_FIELDS=["alive","reviveUsed","familyReviveUsed","esuDrainUsed","critReady","destinoTrocadoUsed"];
const PVP_STACK_CAPS={vento:6,rio:5,xango:5,ibeji:3,noite:10,lua:5,luaHold:2,luaArmed:1,fogo:7,chapeu:1,tf:3};
function pvpDeltaFor(list,side){
  const base=(B.pvpRoundStartUnits||[]).filter(u=>u.side===side);
  return list.map(u=>{
    const b=base.find(x=>x.cid===u.cid);if(!b)return null;
    const d={cid:u.cid};
    PVP_NUM_FIELDS.forEach(f=>{const diff=(u[f]||0)-(b[f]||0);if(diff)d[f]=diff});
    PVP_BOOL_FIELDS.forEach(f=>{if(!!u[f]!==!!b[f])d[f]=!!u[f]});
    const stacks={};
    Object.keys(u.stacks||{}).forEach(k=>{
      const diff=(u.stacks[k]||0)-((b.stacks||{})[k]||0);if(diff)stacks[k]=diff;
    });
    if(Object.keys(stacks).length)d.stacks=stacks;
    if(JSON.stringify(u.effects)!==JSON.stringify(b.effects))
      d.effects=JSON.parse(JSON.stringify(u.effects));
    return Object.keys(d).length>1?d:null;
  }).filter(Boolean);
}
function applyPvpDelta(list,delta){
  if(!Array.isArray(delta))return;
  delta.forEach(d=>{
    if(!d||!d.cid)return;
    const u=list.find(x=>x.cid===d.cid);if(!u)return;
    PVP_NUM_FIELDS.forEach(f=>{if(typeof d[f]==="number")u[f]=(u[f]||0)+d[f]});
    PVP_BOOL_FIELDS.forEach(f=>{if(typeof d[f]==="boolean")u[f]=d[f]});
    if(d.stacks)Object.keys(d.stacks).forEach(k=>{
      u.stacks[k]=clamp((u.stacks[k]||0)+d.stacks[k],0,PVP_STACK_CAPS[k]||99);
    });
    if(Array.isArray(d.effects))u.effects=JSON.parse(JSON.stringify(d.effects));
    u.hp=clamp(u.hp,0,u.maxHp);u.shield=Math.max(0,u.shield);
    u.orbs=clamp(u.orbs,0,5);u.death=clamp(u.death,0,3);
    if(u.hp<=0&&u.alive){u.alive=false}
  });
}
function pvpStateHash(){
  const units=B.pvpRoundStartUnits||[];
  const mine=units.filter(u=>u.side==="player"),theirs=units.filter(u=>u.side==="enemy");
  const canonical=B.pvpPlayerIndex===0?mine.concat(theirs):theirs.concat(mine);
  const s=B.round+"|"+canonical.map(u=>[
    u.cid,Math.round(u.hp*1000),Math.round(u.shield*1000),u.orbs,u.death,
    u.alive?1:0,u.critReady?1:0,u.critPity||0,
    JSON.stringify(u.stacks),JSON.stringify(u.effects)
  ].join(":")).join("|");
  let h=0x811c9dc5;
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}
  return ("0000000"+(h>>>0).toString(16)).slice(-8);
}
async function startPvpRound(){
  if(!B||B.mode!=="pvp"||B.over||B.left)return;
  const myB=B;
  stopTimer();timeLeft=30;drawTimer(); /* planejamento só depois que as cartas chegam */
  B.turn="player";B.actionLimit=actionLimitFor("player");B.actions=B.actionLimit;
  B.enemyActionLimit=actionLimitFor("enemy");B.enemyHand=[];B.enemyDiscardPenalty=0;
  B.movesUsed=0;B.queue=[];B.enemyPlan=[];
  B.targeting=null;B.prompt=null;B.executing=false;B.executingIndex=-1;
  B.enemyExecutingIndex=-1;B.lastFusedUid=null;B.lastEnemyFusedUid=null;B.pvpSubmitted=false;
  B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
  B.drawFusions={player:0,enemy:0};
  B.pvpResolving=false;B.pvpSubmitInFlight=false;B.busy=true;
  B.pvpRoundStartUnits=snapshotPlanning().units;
  renderAll();
  /* Mão semeada: seed ^ rodada*2654435761 ^ (playerIndex+1)*97.
     O RNG vai explícito para a compra carta a carta, sem ficar no
     combatRng global durante a animação — nada consome a sequência
     semeada enquanto as cartas chegam. No aparelho do adversário
     acontece o mesmo com a mão dele. */
  const handRng=makeSeededRng((B.pvpSeed^Math.imul(B.round,2654435761)^
    Math.imul(B.pvpPlayerIndex+1,97))>>>0);
  let completed=false;
  try{completed=await fillHand(handRng)}
  catch(e){console.error("Compra do turno PvP interrompida",e);completed=drawStillCurrent(myB)}
  if(!completed||!drawStillCurrent(myB))return;
  B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
  B.snapshot=snapshotPlanning();
  B.busy=false;
  renderAll();
  startTimer(); /* planejamento simultâneo de 30s; timeout envia */
  startPvpMatchPoll();
}
function pvpOpponentFrom(resp){
  if(!resp)return null;
  if(resp.opponent)return resp.opponent;
  if(resp.opponentQueue)return {queue:resp.opponentQueue,
    teamDelta:resp.opponentTeamDelta,oppDelta:resp.opponentOppDelta};
  if(resp.opponentSubmission)return resp.opponentSubmission;
  return null;
}
async function submitPvpQueue(force){
  if(!B||B.mode!=="pvp"||B.over||B.left||B.pvpResolving)return;
  if(B.pvpSubmitted&&!force)return;
  if(B.turn!=="player"&&!force)return;
  const myB=B,round=B.round;
  stopTimer();
  if(B.autoTimer)clearTimeout(B.autoTimer);
  B.pvpSubmitted=true;B.pvpSubmitInFlight=true;B.busy=true;B.turn="waiting";
  $("timer").textContent="…";$("timer").classList.remove("urgent");
  renderAll();
  const payload={
    matchId:B.pvpMatchId,round,
    queue:B.queue.map(e=>({cid:e.card.cid,rank:e.card.ult?0:e.card.rank,ult:!!e.card.ult})),
    teamDelta:pvpDeltaFor(B.player,"player"),
    oppDelta:pvpDeltaFor(B.enemy,"enemy"),
    stateHash:pvpStateHash()
  };
  try{
    const resp=await pvpApi("submit",payload);
    if(B!==myB||myB.left)return;
    myB.pvpSubmitInFlight=false;
    if(resp&&resp.opponentLeft){handlePvpOpponentLeft();return}
    const opponent=pvpOpponentFrom(resp);
    if(opponent){resolvePvpRound(opponent);return}
    startPvpMatchPoll();
  }catch(e){
    if(B!==myB||myB.left||myB.over)return;
    myB.pvpSubmitInFlight=false;
    banner("Conexão instável — tentando enviar de novo");
    startPvpMatchPoll(); /* se o servidor recebeu, o poll traz o adversário */
    setTimeout(()=>{
      if(B===myB&&!myB.left&&!myB.over&&myB.round===round&&!myB.pvpResolving)
        submitPvpQueue(true);
    },2200);
  }
}
async function pollPvpMatch(){
  if(pvpState.matchPollInFlight)return; /* quem está em voo reagenda */
  if(!B||B.mode!=="pvp"||B.over||B.left||B.pvpResolving)return;
  const myB=B,round=B.round;
  pvpState.matchPollInFlight=true;
  try{
    const resp=await pvpApi("pollMatch",{matchId:B.pvpMatchId,round});
    if(B!==myB||myB.left||myB.over||myB.pvpResolving)return;
    if(resp&&resp.opponentLeft){handlePvpOpponentLeft();return}
    const opponent=pvpOpponentFrom(resp);
    if(myB.pvpSubmitted&&opponent){resolvePvpRound(opponent);return}
  }catch(e){/* tenta de novo no próximo poll */}
  finally{pvpState.matchPollInFlight=false}
  if(B===myB&&!myB.left&&!myB.over&&!myB.pvpResolving){
    clearTimeout(pvpState.matchPollTimer);
    pvpState.matchPollTimer=setTimeout(pollPvpMatch,1400);
  }
}
function startPvpMatchPoll(){
  clearTimeout(pvpState.matchPollTimer);
  /* se um poll já está em voo, ele mesmo reagenda ao terminar:
     nunca duas cadeias de poll em paralelo */
  if(pvpState.matchPollInFlight)return;
  pvpState.matchPollTimer=setTimeout(pollPvpMatch,900);
}
async function executePvpSide(side){
  const myB=B;
  const list=side==="player"?B.player:B.enemy;
  const entries=side==="player"
    ?B.queue.map(e=>({card:e.card,entry:e}))
    :B.enemyPlan.map(e=>({card:e,entry:e}));
  for(let i=0;i<entries.length;i++){
    if(B!==myB||myB.left||myB.over)return;
    const card=entries[i].card,entry=entries[i].entry;
    if(side==="player")B.executingIndex=i;else B.enemyExecutingIndex=i;
    renderAll();await sleep(150);
    const actor=list.find(u=>u.cid===card.cid);
    if(!actor||!actor.alive||hasFx(actor,"silence")||hasFx(actor,"stun")||hasFx(actor,"sono")||actor.out||(card.ult&&actor.orbs<5)){
      entry.skipped=true;renderAll();await sleep(210);continue;
    }
    if(card.ult){actor.orbs=0;actor.stats.ults++;renderAll();await playCutscene(actor,actor.c.ult.name)}
    else{gainOrbs(actor,1);floatNum(actor,"+1 orbe","heal"); /* usar habilidade dá +1 orbe, dos dois lados */
      if(card.rank===3){renderAll();await playRank3(actor,actor.c.h1.name)}}
    if(B!==myB||myB.left)return;
    renderAll();
    /* alvo automático igual nos dois lados; carta do adversário nunca é adaptada */
    await useSkill(actor,cardSkill(card),null,card.ult,
      card.ult?actor.c.ult.name:actor.c.h1.name+(side==="enemy"?" ★".repeat(card.rank):""),card.rank,null);
    if(B!==myB||myB.left)return;
    entry.done=true;
    if(side==="player")B.executingIndex=-1;else B.enemyExecutingIndex=-1;
    renderAll();
    if(checkEnd())return;
    await sleep(130);
  }
  if(side==="player")B.executingIndex=-1;else B.enemyExecutingIndex=-1;
}
async function resolvePvpRound(opponent){
  if(!B||B.mode!=="pvp"||B.over||B.left||B.pvpResolving)return;
  const myB=B;
  B.pvpResolving=true;
  clearTimeout(pvpState.matchPollTimer);
  const oppQueue=Array.isArray(opponent)?opponent:((opponent&&opponent.queue)||[]);
  if(opponent&&!Array.isArray(opponent)){
    applyPvpDelta(B.enemy,opponent.teamDelta);
    applyPvpDelta(B.player,opponent.oppDelta);
  }
  B.enemyPlan=oppQueue.slice(0,4)
    .filter(e=>e&&B.enemy.some(u=>u.cid===e.cid))
    .map(e=>({uid:cardSeq++,cid:e.cid,
      rank:e.ult?0:clamp(Math.floor(Number(e.rank))||1,1,3),
      ult:!!e.ult,done:false,skipped:false}));
  B.executing=true;B.busy=true;renderAll();
  banner("Resolvendo o turno…");
  /* combate semeado uma vez, no início da resolução canônica:
     seed ^ rodada*40503 — mesma sequência nos dois aparelhos */
  combatRng=makeSeededRng((B.pvpSeed^Math.imul(B.round,40503))>>>0);
  try{
    const sides=B.pvpPlayerIndex===0?["player","enemy"]:["enemy","player"];
    sides.forEach(side=>{
      (side==="player"?B.player:B.enemy).forEach(u=>{
        if(u.cid==="logun"&&u.alive&&B.round>1&&!u.attacked)u.critReady=true;
        u.attacked=false;
      });
    });
    for(const side of sides){ /* Jogador 1 → Jogador 2 */
      if(B!==myB||myB.left||myB.over)break;
      B.turn=side;
      tickSide(side); /* tick só na fase de execução do próprio lado */
      renderAll();await sleep(240);
      if(B!==myB||myB.left)break;
      if(checkEnd())break;
      await executePvpSide(side);
      if(B!==myB||myB.left)break;
      decrementSide(side);
      renderAll();
      if(checkEnd())break;
      await sleep(180);
    }
  }finally{
    combatRng=null;
    if(B===myB){B.executing=false;B.executingIndex=-1;B.enemyExecutingIndex=-1}
  }
  if(B!==myB||myB.left)return;
  B.busy=false;B.pvpResolving=false;
  if(B.over){renderAll();return}
  B.round++;
  startPvpRound();
}

loadFormation(); /* formação + time salvos neste aparelho */
renderCampaignPanel(); // mostra "continuar na fase X (salvo)" se houver progresso
renderTowerPanel(); // mostra "continuar no andar X (salvo)" se houver progresso
renderPvpPanel();
renderSelect();

/* ===== Perfil editável (relato 25/12): foto da galeria + nome livre
   com diacríticos, salvo neste aparelho. Foto é reduzida/recortada
   em quadrado antes de salvar para não estourar o armazenamento. */
const PROFILE_KEY="jogo-dos-orixas:perfil:v1";
const _profileDefaultPhoto=($("homeAvatar")||{}).src||"";
let _profile={name:"",photo:"",bio:"",age:null,gender:"",santo:"",orunko:"",bgId:null};
const GENDER_LABEL={masculino:"Masculino",feminino:"Feminino",outro:"Outro"};
function profileMetaText(pr){
  const parts=[];
  if(pr&&pr.age)parts.push(pr.age+" anos");
  if(pr&&GENDER_LABEL[pr.gender])parts.push(GENDER_LABEL[pr.gender]);
  return parts.join(" · ");
}
try{const s=JSON.parse(localStorage.getItem(PROFILE_KEY)||"null");
  if(s&&typeof s==="object")_profile={name:String(s.name||"Jeferson").slice(0,40)||"Jeferson",
    photo:typeof s.photo==="string"&&s.photo.startsWith("data:image/")?s.photo:"",
    bio:String(s.bio||"").slice(0,160),
    age:(Number(s.age)>=5&&Number(s.age)<=120)?Math.floor(Number(s.age)):null,
    gender:GENDER_LABEL[s.gender]?s.gender:"",
    santo:String(s.santo||"").slice(0,40),orunko:String(s.orunko||"").slice(0,60),
    bgId:typeof s.bgId==="string"?s.bgId.slice(0,24):null}}catch(e){}
function applyProfile(){
  const img=$("homeAvatar"),nm=$("homeName");
  if(img){img.src=_profile.photo||_profileDefaultPhoto;img.alt="Foto de perfil de "+_profile.name}
  if(nm)nm.textContent=_profile.name;
  const meta=$("homeMeta");if(meta){meta.textContent=profileMetaText(_profile)||"Idade · gênero";
    meta.style.opacity=profileMetaText(_profile)?"1":".65"}
  const metaBtn=$("btnEditMeta");if(metaBtn)metaBtn.classList.remove("hidden");
  const bio=$("homeBio");if(bio)bio.textContent=_profile.bio||"";
  document.title="Mitologia Afro-Brasileira — "+_profile.name;
}
function saveProfile(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(_profile))}catch(e){}if(typeof syncAccountFromGame==="function")syncAccountFromGame()}
let _profileDraftPhoto=null; /* null = sem mudança; "" = padrão */
function openProfileEditor(mode){
  _profileDraftPhoto=null;
  $("profileName").value=_profile.name;
  $("profileAge").value=_profile.age||"";
  $("profileGender").value=_profile.gender||"";
  $("profileBio").value=_profile.bio||"";
  $("profileSanto").value=_profile.santo||"";
  $("profileOrunko").value=_profile.orunko||"";
  $("profilePreview").src=_profile.photo||_profileDefaultPhoto;
  $("profilePhoto").value="";
  $("profileModal").classList.remove("hidden");
  if(mode==="photo"){
    /* lapisinho da foto: abre direto a galeria; o modal fica
       atrás para salvar ou voltar à foto padrão */
    setTimeout(()=>{try{$("profilePhoto").click()}catch(e){}},80);
  }else if(mode==="bio"){
    setTimeout(()=>{const n=$("profileBio");n.focus()},60);
  }else if(mode==="meta"){
    setTimeout(()=>{const n=$("profileAge");n.focus()},60);
  }else if(mode==="bg"){
    /* fundo do quadro: sem foco no nome; a grade rola até a seção */
  }else{
    setTimeout(()=>{const n=$("profileName");n.focus();n.select()},60);
  }
}
function closeProfileEditor(){$("profileModal").classList.add("hidden")}
$("btnEditPhoto").addEventListener("click",()=>openProfileEditor("photo"));
$("btnEditName").addEventListener("click",()=>openProfileEditor("name"));
$("btnEditBio").addEventListener("click",()=>openProfileEditor("bio"));
$("btnEditMeta").addEventListener("click",()=>openProfileEditor("meta"));
$("btnProfileCancel").addEventListener("click",closeProfileEditor);
$("profileModal").addEventListener("click",e=>{if(e.target.id==="profileModal")closeProfileEditor()});
$("btnProfileRemovePhoto").addEventListener("click",()=>{
  _profileDraftPhoto="";$("profilePreview").src=_profileDefaultPhoto;$("profilePhoto").value=""});
$("profilePhoto").addEventListener("change",e=>{
  const file=e.target.files&&e.target.files[0];if(!file)return;
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
    try{
      const size=256,cv=document.createElement("canvas");cv.width=cv.height=size;
      const side=Math.min(img.naturalWidth,img.naturalHeight);
      cv.getContext("2d").drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
      _profileDraftPhoto=cv.toDataURL("image/jpeg",0.85);
      $("profilePreview").src=_profileDraftPhoto;
    }catch(err){banner("Não consegui usar essa foto")}
    URL.revokeObjectURL(url);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);banner("Não consegui abrir essa foto")};
  img.src=url;
});
$("btnProfileSave").addEventListener("click",()=>{
  const name=$("profileName").value.trim().slice(0,24);
  if(name)_profile.name=name;
  const ageN=Math.floor(Number($("profileAge").value));
  _profile.age=(ageN>=5&&ageN<=120)?ageN:null;
  _profile.gender=GENDER_LABEL[$("profileGender").value]?$("profileGender").value:"";
  _profile.bio=$("profileBio").value.trim().slice(0,160);
  _profile.santo=$("profileSanto").value.trim().slice(0,40);
  _profile.orunko=$("profileOrunko").value.trim().slice(0,60);
  if(_profileDraftPhoto!==null)_profile.photo=_profileDraftPhoto;
  saveProfile();applyProfile();closeProfileEditor();
  banner("Perfil salvo ✓");
});
/* ===== PROJETO JORNADA DO AXÉ · FASE 1 (teste) =====
   Conta/salvamento versionado neste aparelho: um registro só com
   perfil, moedas, inventário, personagens (posse/upgrades/
   fragmentos), time/formação, Torre e campanha. Migra os saves
   antigos (perfil/Torre/campanha/formação) sem perder nada e mantém
   as chaves antigas espelhadas, para nada do jogo atual quebrar.
   Personagens NÃO têm nível nem XP (decisão do Jeferson,
   2026-12-25): save antigo com esses campos/itens é migrado
   descartando só eles, sem perder conta/moedas/progresso.
   Fase 3: banners temáticos + coleção trancada (padrão já
   desbloqueado; exclusivo pelo summon; Ayrá/Apáòká na campanha;
   Ọ̀rúnmìlà/Ìyámi sem banner, só no Baú de Seleção Supremo).
   Fase 4: moedas do dia a dia (calendário de 7 dias, missões
   diárias/semanais, recompensa diária da Torre, moedas de primeira
   vitória da campanha e participação no PvP com teto diário).
   Estrutura pronta para sincronizar com servidor depois:
   saveVersion + accountId gerado no aparelho. */
const ACCOUNT_KEY="jogo-dos-orixas:conta:v1";
const ACCOUNT_SAVE_VERSION=10; /* v10: conferência retroativa de recompensas pelo correio (capítulo já completo recebe título/anel/fundo/borda/personagem e o que constar como não entregue de moedas, pó e baús; registro em mail.retro impede duplicar). v9: correio (prêmio de lançamento: 30 bilhetes + Oxolufan; molduras de Lançamento e de Colaborador), bilhete de summon no inventário e opção de pular cutscenes salva na conta — save antigo migra sem perder nada e recebe as mensagens uma vez só. v8: campanha de 20 fases por capítulo (120 no total) — progresso, moedas, pó e baús do formato de 5 fases migram pelas fases-âncora 1/5/10/15/20, sem perder nem pagar de novo. v7: Ọ̀rúnmìlà e Ìyámi fora de banner */
const WELCOME_COINS=1800,DAILY_COINS=300;
const SUMMON_PRICE=100,SUMMON10_PRICE=900,SUMMON_PITY=40;
const ITEM_DEFS=[
 {id:"bilhete_summon",ico:"🎟️",name:"Bilhete de invocação",desc:"1 bilhete = 1 invocação em qualquer banner. É gasto antes das moedas; pity e garantia contam igual."},
 {id:"po_comum",ico:"⚒️",name:"Pó comum",desc:"Upa H1 e passiva de personagem padrão."},
 {id:"po_avancado",ico:"💠",name:"Pó avançado",desc:"Upa H1 e passiva de personagem de raridade alta."},
 {id:"fragmentos_po",ico:"🧩",name:"Fragmentos de pó comum",desc:"50 fragmentos viram 1 pó comum. Vêm de cópia padrão excedente."}];
const itemDef=id=>ITEM_DEFS.find(it=>it.id===id);
/* Molduras especiais do correio: posse fica em account.frames.owned;
   equipar continua sendo profile.frameId, como as outras bordas. */
const SPECIAL_FRAME_IDS=["lancamento","colaborador"];
const MAIL_LAUNCH_IDS=["premio-lancamento-beta","moldura-lancamento","moldura-colaborador"];
function launchMailMessages(now){
  return [
   {id:"premio-lancamento-beta",kind:"recompensa",
    title:"🎉 Prêmio de lançamento do beta",
    body:"O beta fechado de Mitologia Afro-Brasileira está no ar — e quem chegou agora já começa com ajuda de verdade.\n\nVocê ganhou 30 bilhetes de summon (1 bilhete = 1 summon em qualquer banner, gasto antes das moedas) e uma cópia de Oxolufan, dos Orixás da Criação: ele cura, limpa debuffs da equipe e segura a linha de frente para compor seu time desde o começo.\n\nSe Oxolufan já estiver na sua coleção, a cópia vira dupe dele (ou conversão, se a EX já estiver no máximo), pelas regras de sempre. Obrigado por jogar e relatar — cada relato melhora o jogo.",
    at:now,read:false,claimed:false,claimedAt:null,claimSummary:"",
    rewards:{tickets:30,coins:0,items:{},charId:"oxolufan",frames:[]}},
   {id:"moldura-lancamento",kind:"recompensa",
    title:"★ Moldura de Lançamento",
    body:"Uma moldura dourada de celebração, com estrela no topo, para marcar quem estava aqui no lançamento do beta fechado.\n\nColete e equipe em Editar perfil → Borda do perfil. Ela fica na sua coleção para sempre.",
    at:now,read:false,claimed:false,claimedAt:null,claimSummary:"",
    rewards:{tickets:0,coins:0,items:{},charId:null,frames:["lancamento"]}},
   {id:"moldura-colaborador",kind:"recompensa",
    title:"🍃 Moldura de Colaborador",
    body:"Verde e dourada, com folhas: esta é para quem colaborou com o beta — jogando, testando e relatando o que encontrou. O jogo está ficando melhor por causa de vocês.\n\nColete e equipe em Editar perfil → Borda do perfil. Ela fica na sua coleção para sempre.",
    at:now,read:false,claimed:false,claimedAt:null,claimSummary:"",
    rewards:{tickets:0,coins:0,items:{},charId:null,frames:["colaborador"]}}];
}
/* Aviso de atualização 2026-12-28 (pedido do Jeferson): relatório
   breve do que mudou + 10 bilhetes de invocação, pelo correio, uma
   vez por jogador. A trava é mail.seededUpdate20261228 (gravada na
   primeira abertura desta versão, receba ou não) + o id fixo da
   mensagem: reabrir, coletar ou republicar nunca manda de novo.
   Conta criada depois de 2026-12-28 não recebe o aviso. */
const MAIL_UPDATE_20261228_ID="aviso-atualizacao-2026-12-28";
function updateMailMessage20261228(now){
  return {id:MAIL_UPDATE_20261228_ID,kind:"recompensa",
   title:"✨ Atualização — o folclore chegou!",
   body:"O jogo foi atualizado! O que mudou:\n\n• Folclore brasileiro chegou: 8 personagens novos, com transformações.\n• Elementos e classes em todos os personagens — incluindo a classe Suporte.\n• Batalha nova: mão de 8 cartas, fusão de iguais e IA mais esperta.\n• Balanceamento ajustado: batalhas mais justas e rápidas.\n• Telas mais enxutas e campanha com imagens nos capítulos.\n\nPara comemorar, você ganhou 10 bilhetes de invocação. Colete e boa invocação!",
   at:now,read:false,claimed:false,claimedAt:null,claimSummary:"",
   rewards:{tickets:10,coins:0,items:{},charId:null,frames:[]}};
}
let account=null,_accSyncing=false,_welcomeJustGranted=false;
const accEsc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const accFmt=n=>Math.floor(Number(n)||0).toLocaleString("pt-BR");
const accInt=(v,min,max)=>{const n=Math.floor(Number(v));return isFinite(n)?Math.max(min,max==null?n:Math.min(max,n)):min};
function accId(prefix){
  try{if(window.crypto&&crypto.randomUUID)return prefix+"-"+crypto.randomUUID()}catch(e){}
  return prefix+"-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
}
function accTodayKey(d){
  d=d||new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}
function accDateTime(iso){
  const d=new Date(iso);if(isNaN(d))return "";
  return d.toLocaleDateString("pt-BR")+" às "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
}
function accCharDefault(){return {owned:true,fragments:0,dupes:0,upgrades:{h1:1,ex:1,passive:1}}}
function normalizeAccount(raw){
  if(!raw||typeof raw!=="object")return null;
  const now=new Date().toISOString();
  const prof=(raw.profile&&typeof raw.profile==="object")?raw.profile:{};
  const wallet=(raw.wallet&&typeof raw.wallet==="object")?raw.wallet:{};
  const inv=(raw.inventory&&typeof raw.inventory==="object")?raw.inventory:{};
  const itemsIn=(inv.items&&typeof inv.items==="object")?inv.items:{};
  const fragIn=(inv.fragments&&typeof inv.fragments==="object")?inv.fragments:{};
  const charsIn=(raw.characters&&typeof raw.characters==="object")?raw.characters:{};
  const characters={},fragments={};
  const rawVersion=accInt(raw.saveVersion,0);
  const isFase2=rawVersion>=2;
  const isFase3=rawVersion>=3;
  /* campanha antiga (5 fases/capítulo) migra antes de qualquer
     leitura de estrela/chefão, para desbloqueio e recompensas
     apontarem para as fases novas equivalentes */
  const campIn0=(raw.campaign&&typeof raw.campaign==="object")?migrateCampaignData(raw.campaign):{};
  const starsIn0=(campIn0.stars&&typeof campIn0.stars==="object")?campIn0.stars:{};
  const bannersIn=(raw.banners&&typeof raw.banners==="object")?raw.banners:{};
  const campUnlockIn=(bannersIn.campaignUnlocks&&typeof bannersIn.campaignUnlocks==="object")
    ?bannersIn.campaignUnlocks:{};
  CHARS.forEach(c=>{
    const s=(charsIn[c.id]&&typeof charsIn[c.id]==="object")?charsIn[c.id]:{};
    const up=(s.upgrades&&typeof s.upgrades==="object")?s.upgrades:{};
    const frag=accInt(s.fragments!=null?s.fragments:fragIn[c.id],0);
    /* nível/XP de saves antigos são descartados aqui (migração).
       Upgrade antigo era contador a partir do 0; na Fase 2 é nível
       1–5: contador 0 vira nível 1, contador N vira nível N+1. */
    const lvl=v=>isFase2?accInt(v,1,5):Math.max(1,Math.min(5,accInt(v,0,10)+1));
    const upLevels={h1:lvl(up.h1),ex:lvl(up.ex),passive:lvl(up.passive)};
    /* Coleção: com BETA_TODOS_LIBERADOS (topo do script), todos os
       38 vêm com 1 cópia — conta nova, existente ou
       recriada; só o owned é forçado, moedas/perfil/bordas/
       progresso/dupes/fragmentos/upgrades ninguém perde, e cópia
       nova de summon/baú/correio vira dupe (ou conversão com EX no
       máximo). Quem ganhou a cópia só pelo beta fica marcado
       (betaCopy). Com a chave desligada volta a Fase 3: os 16
       padrão liberados, exclusivo trancado até obter — e quem tem
       dupe, upgrade acima do nível 1 ou fragmento do exclusivo
       mantém ele (conquistou/investiu), mesmo que a primeira cópia
       tenha vindo do beta. */
    const evidence=accInt(s.dupes,0)>0||upLevels.h1>1||upLevels.ex>1||
      upLevels.passive>1||frag>0;
    characters[c.id]={
      owned:BETA_TODOS_LIBERADOS?true:
        rarityOf(c)==="padrao"?true:
        evidence?true:
        (isFase3?(s.owned===true&&!s.betaCopy):false),
      betaCopy:(BETA_TODOS_LIBERADOS&&rarityOf(c)!=="padrao"&&s.owned!==true)
        ?true:!!s.betaCopy,
      fragments:frag,
      dupes:accInt(s.dupes,0),
      upgrades:upLevels};
    fragments[c.id]=frag;
  });
  /* "Pó de Ferro da Forja" (material_upgrade) vira Pó comum, mesma quantidade */
  const items={
    bilhete_summon:accInt(itemsIn.bilhete_summon,0),
    po_comum:accInt(itemsIn.po_comum,0)+accInt(itemsIn.material_upgrade,0),
    po_avancado:accInt(itemsIn.po_avancado,0),
    fragmentos_po:accInt(itemsIn.fragmentos_po,0)};
  /* Drops de primeira vez já pagos. Save anterior à Fase 2: o que já
     foi vencido/alcançado NÃO entra como pago — fica pendente e a
     conferência retroativa manda pelo correio (decisão do Jeferson,
     2026-12-26: recompensa de conquista anterior à atualização
     chega pelo correio, uma vez só). */
  const dropsIn=(raw.drops&&typeof raw.drops==="object")?raw.drops:null;
  const drops={campaign:{},tower:{}};
  if(dropsIn){
    const dc=(dropsIn.campaign&&typeof dropsIn.campaign==="object")?dropsIn.campaign:{};
    Object.keys(dc).forEach(k=>{
      if(!dc[k])return;
      let key=String(k).slice(0,40);
      /* v8: pó já pago no formato antigo — elite antiga (fase 4) é o
         guardião novo (fase 15) e chefão antigo é o chefão novo */
      if(rawVersion<8){
        const m=/^(elite|boss)-(\d+)$/.exec(key);
        if(m)key=(m[1]==="elite"?"pre-":"boss-")+campOldToNewIdx(m[2]);
      }
      drops.campaign[key]=true;
    });
    const dt=(dropsIn.tower&&typeof dropsIn.tower==="object")?dropsIn.tower:{};
    Object.keys(dt).forEach(k=>{if(dt[k])drops.tower[String(k).slice(0,10)]=true});
  }
  /* sem registro de drops: nada é marcado como pago aqui; quem já
     venceu marco/capítulo ou alcançou andar recebe o pó pendente
     pelo correio na conferência retroativa */
  /* Fase 3: AYRÁ INTILÉ e Apáòká — quem já venceu o chefão deles
     antes desta fase desbloqueia automaticamente na migração,
     sem precisar refazer a fase. */
  const campaignUnlocks={};
  CAMPAIGN_UNLOCKS.forEach(u=>{
    if(BETA_TODOS_LIBERADOS){
      /* beta: Ayrá/Apáòká já liberados, vença ou não o chefão */
      campaignUnlocks[u.charId]=true;
      if(characters[u.charId])characters[u.charId].owned=true;
    }else{
      /* chave desligada: vale o chefão vencido ou a conquista
         registrada sem marca de cópia do beta (ex.: Baú Supremo) */
      const earned=!!starsIn0[u.idx]||
        (!!campUnlockIn[u.charId]&&!(characters[u.charId]&&characters[u.charId].betaCopy));
      campaignUnlocks[u.charId]=earned;
      if(earned&&characters[u.charId]){
        characters[u.charId].owned=true;
        characters[u.charId].betaCopy=false;
      }
    }
  });
  const bannerPriority={};
  BANNERS.forEach(b=>{
    const marked=bannersIn.priority&&bannersIn.priority[b.id];
    bannerPriority[b.id]=b.exclusives.includes(marked)?marked:b.exclusives[0];
  });
  const summonHistory=(Array.isArray(bannersIn.history)?bannersIn.history:[])
    .slice(0,50).map(h=>{
      if(!h||typeof h!=="object")return null;
      const b=BANNERS.find(x=>x.id===h.banner);
      return {at:String(h.at||now),banner:b?b.id:String(h.banner||"").slice(0,40),
        bannerName:String(h.bannerName||(b?b.name:"Banner")).slice(0,60),
        count:accInt(h.count,1,10),cost:accInt(h.cost,0),tickets:accInt(h.tickets,0),
        summary:String(h.summary||"").slice(0,600),
        results:(Array.isArray(h.results)?h.results:[]).slice(0,10)
          .filter(r=>r&&byId[r.charId])
          .map(r=>({charId:r.charId,
            type:["novo","dupe","fragmentos","po_avancado"].includes(r.type)?r.type:"dupe",
            exclusive:!!r.exclusive,priority:!!r.priority}))};
    }).filter(Boolean);
  const banners={pity:accInt(bannersIn.pity,0,39),guarantee:!!bannersIn.guarantee,
    priority:bannerPriority,history:summonHistory,campaignUnlocks};
  const ledger=(Array.isArray(wallet.ledger)?wallet.ledger:[]).slice(0,200).map(e=>({
    id:String((e&&e.id)||accId("mov")),
    at:String((e&&e.at)||now),
    delta:Math.floor(Number(e&&e.delta))||0,
    balance:accInt(e&&e.balance,0),
    reason:String((e&&e.reason)||"Movimento de moedas").slice(0,120)
  })).filter(e=>e.delta!==0);
  /* Fase 4: calendário/missões/Torre diária/campanha/PvP. Save
     anterior: calendário começa hoje no dia 1 (ninguém é punido por
     já jogar no beta), missões começam do zero hoje/esta semana, e
     fase/capítulo/marco já vencidos ficam como moeda pendente para
     a conferência retroativa mandar pelo correio (2026-12-26). */
  const rewards=normalizeRewards(raw.rewards,rawVersion>=4,
    starsIn0,campIn0,accInt(raw.tower&&raw.tower.best,0),
    rawVersion>=5,rawVersion>=8);
  /* Fase 5: baús — fonte já concluída em save anterior fica
     pendente para a conferência retroativa mandar pelo correio */
  const chests=normalizeChests(raw.chests,rawVersion>=5,
    starsIn0,campIn0,accInt(raw.tower&&raw.tower.best,0),rewards.calendar.next);
  /* v9: correio. Save antigo (sem correio) e conta nova recebem as
     três mensagens de lançamento uma única vez (seededLaunch);
     save que já tem correio mantém mensagens, leitura e coleta
     exatamente como estavam — nada é pago de novo. */
  const mailIn=(raw.mail&&typeof raw.mail==="object")?raw.mail:{};
  const normRewards=r=>{
    r=(r&&typeof r==="object")?r:{};
    const ri=(r.items&&typeof r.items==="object")?r.items:{};
    const items={};
    ITEM_DEFS.forEach(it=>{const q=accInt(ri[it.id],0);if(q>0)items[it.id]=q});
    return {tickets:accInt(r.tickets,0),coins:accInt(r.coins,0),items,
      charId:byId[r.charId]?r.charId:null,
      frames:(Array.isArray(r.frames)?r.frames:[])
        .filter(id=>SPECIAL_FRAME_IDS.includes(id)),
      /* v10: pacote retroativo — capítulo (título/anel/fundo/borda),
         personagem desbloqueado sem virar dupe, baús guardados,
         Axé da campanha e as chaves de direito já reservadas */
      chapterRewards:(Array.isArray(r.chapterRewards)?r.chapterRewards:[])
        .filter(id=>CAMPAIGN.some(c=>c.reward.id===id)),
      unlockChars:(Array.isArray(r.unlockChars)?r.unlockChars:[])
        .filter(id=>!!byId[id]),
      chests:(Array.isArray(r.chests)?r.chests:[]).slice(0,40)
        .filter(c=>c&&typeof c==="object"&&CHEST_DEFS[c.type])
        .map(c=>({type:c.type,label:String(c.label||"").slice(0,140),
          sourceKey:c.sourceKey?String(c.sourceKey).slice(0,60):null})),
      axe:accInt(r.axe,0),
      entitlements:(Array.isArray(r.entitlements)?r.entitlements:[])
        .slice(0,300).map(k=>String(k).slice(0,80))};
  };
  const mailMessages=(Array.isArray(mailIn.messages)?mailIn.messages:[])
    .slice(0,100).map(m=>{
      if(!m||typeof m!=="object"||!m.id)return null;
      return {id:String(m.id).slice(0,60),
        kind:String(m.kind||"aviso").slice(0,20),
        title:String(m.title||"Mensagem").slice(0,120),
        body:String(m.body||"").slice(0,2000),
        at:String(m.at||now),
        read:!!m.read,claimed:!!m.claimed,
        claimedAt:m.claimedAt?String(m.claimedAt):null,
        claimSummary:String(m.claimSummary||"").slice(0,400),
        rewards:normRewards(m.rewards)};
    }).filter(Boolean);
  const seededLaunch=!!mailIn.seededLaunch;
  const hadMailBefore=mailMessages.length>0;
  if(!seededLaunch){
    const have=new Set(mailMessages.map(m=>m.id));
    launchMailMessages(now).forEach(m=>{if(!have.has(m.id))mailMessages.push(m)});
  }
  /* aviso de atualização 2026-12-28: entra uma vez para quem já
     jogava (correio já semeado, mensagens existentes ou conta
     criada até 2026-12-28 -03); a trava seededUpdate20261228 é
     gravada já nesta primeira passagem, então conta nova criada
     depois não recebe nem numa abertura seguinte, e quem recebeu
     nunca recebe de novo — nem se a mensagem sair da lista. */
  const seededUpdate20261228=!!mailIn.seededUpdate20261228;
  if(!seededUpdate20261228){
    const createdMs=Date.parse(raw.createdAt||"");
    const existedBefore=seededLaunch||hadMailBefore||
      (isFinite(createdMs)&&createdMs<Date.parse("2026-12-29T03:00:00.000Z"));
    if(existedBefore&&
       !mailMessages.some(m=>m.id===MAIL_UPDATE_20261228_ID))
      mailMessages.push(updateMailMessage20261228(now));
  }
  /* v10: registro da conferência retroativa — direito já mandado
     pelo correio ou fundo de capítulo já entregue nunca repete */
  const retroIn=(mailIn.retro&&typeof mailIn.retro==="object")?mailIn.retro:{};
  const retro={};
  Object.keys(retroIn).slice(0,600).forEach(k=>{
    if(retroIn[k])retro[String(k).slice(0,80)]=true;
  });
  const mail={seededLaunch:true,seededUpdate20261228:true,retro,messages:mailMessages};
  const framesIn=(raw.frames&&typeof raw.frames==="object")?raw.frames:{};
  const frames={owned:(Array.isArray(framesIn.owned)?framesIn.owned:[])
    .filter(id=>SPECIAL_FRAME_IDS.includes(id))};
  const settingsIn=(raw.settings&&typeof raw.settings==="object")?raw.settings:{};
  const settings={skipCutscenes:!!settingsIn.skipCutscenes};
  return {
    app:"mitologia-afro-brasileira",
    saveVersion:ACCOUNT_SAVE_VERSION,
    accountId:String(raw.accountId||accId("conta")),
    createdAt:String(raw.createdAt||now),
    updatedAt:String(raw.updatedAt||now),
    profile:{
      name:String(prof.name||"Jeferson").slice(0,40)||"Jeferson",
      photo:typeof prof.photo==="string"&&prof.photo.startsWith("data:image/")?prof.photo:"",
      avatarCharId:byId[prof.avatarCharId]?prof.avatarCharId:null,
      titleId:typeof prof.titleId==="string"?prof.titleId:null,
      frameId:typeof prof.frameId==="string"&&prof.frameId?prof.frameId:"padrao",
      bgId:typeof prof.bgId==="string"?prof.bgId.slice(0,24):null,
      bio:String(prof.bio||"").slice(0,160),
      age:(Number(prof.age)>=5&&Number(prof.age)<=120)?Math.floor(Number(prof.age)):null,
      gender:GENDER_LABEL[prof.gender]?prof.gender:"",
      santo:String(prof.santo||"").slice(0,40),
      orunko:String(prof.orunko||"").slice(0,60)},
    wallet:{
      coins:accInt(wallet.coins,0),
      welcomeClaimed:!!wallet.welcomeClaimed,
      lastDailyClaim:/^\d{4}-\d{2}-\d{2}$/.test(wallet.lastDailyClaim||"")?wallet.lastDailyClaim:null,
      ledger},
    inventory:{items,fragments},
    characters,
    drops,
    banners,
    rewards,
    chests,
    mail,
    frames,
    settings,
    team:(raw.team&&typeof raw.team==="object")?raw.team:{front:2,slots:[null,null,null,null,null]},
    tower:(raw.tower&&typeof raw.tower==="object")?raw.tower:null,
    campaign:(raw.campaign&&typeof raw.campaign==="object")?campIn0:null,
    stats:{pvpWins:accInt(raw.stats&&raw.stats.pvpWins,0),
           pvpBattles:accInt(raw.stats&&raw.stats.pvpBattles,0)}};
}
function towerSnapshot(){
  return {floor:tower.floor,best:tower.best,wins:tower.wins,
    enemyIds:tower.enemyIds,teamName:tower.teamName,teamDesc:tower.teamDesc,
    rules:(tower.rules||[]).map(r=>({id:r.id,val:r.val})),
    lastTeam:tower.lastTeam,lastRules:tower.lastRules};
}
function persistAccount(){
  if(!account)return;
  account.updatedAt=new Date().toISOString();
  /* fragmentos espelhados: inventário e personagem nunca divergem */
  CHARS.forEach(c=>{account.inventory.fragments[c.id]=account.characters[c.id].fragments});
  try{localStorage.setItem(ACCOUNT_KEY,JSON.stringify(account))}catch(e){}
}
/* chamado pelos saves antigos (Torre/campanha/formação/perfil):
   qualquer mudança do jogo entra na conta na hora */
function syncAccountFromGame(){
  if(!window.__accReady||!account||_accSyncing)return;
  _accSyncing=true;
  try{
    account.profile.name=_profile.name;
    account.profile.photo=_profile.photo||"";
    account.profile.avatarCharId=_profile.avatarCharId||null;
    account.profile.titleId=_profile.titleId||null;
    account.profile.frameId=_profile.frameId||"padrao";
    account.profile.bgId=_profile.bgId||null;
    account.profile.bio=_profile.bio||"";account.profile.age=_profile.age||null;
    account.profile.gender=_profile.gender||"";
    account.profile.santo=_profile.santo||"";account.profile.orunko=_profile.orunko||"";
    account.team={front:formationFront,slots:teamSlots.slice()};
    account.tower=towerSnapshot();
    account.campaign=JSON.parse(JSON.stringify(campaign));
    persistAccount();
    renderAccountHome();
  }catch(e){}
  _accSyncing=false;
}
function createAccountFromGame(){
  const acc=normalizeAccount({
    accountId:accId("conta"),createdAt:new Date().toISOString(),
    profile:{name:_profile.name,photo:_profile.photo||"",
      avatarCharId:_profile.avatarCharId||null,
      titleId:_profile.titleId||campaign.equipped||null,
      frameId:_profile.frameId||"padrao",bgId:_profile.bgId||null,
      bio:_profile.bio||"",age:_profile.age||null,gender:_profile.gender||"",
      santo:_profile.santo||"",orunko:_profile.orunko||""},
    wallet:{coins:0,welcomeClaimed:false,lastDailyClaim:null,ledger:[]},
    team:{front:formationFront,slots:teamSlots.slice()},
    tower:towerSnapshot(),
    campaign:JSON.parse(JSON.stringify(campaign))});
  account=acc;
  window.__accReady=true;
  if(!account.wallet.welcomeClaimed){
    account.wallet.welcomeClaimed=true;
    account.wallet.coins+=WELCOME_COINS;
    account.wallet.ledger.unshift({id:accId("mov"),at:new Date().toISOString(),
      delta:WELCOME_COINS,balance:account.wallet.coins,
      reason:"Bônus de boas-vindas da conta"});
    _welcomeJustGranted=true;
  }
  persistAccount();
  return account;
}
function applyAccountToGame(acc){
  account=acc;
  window.__accReady=true;
  /* espelha nas chaves antigas e recarrega pelos carregadores atuais,
     que já validam Torre/campanha/formação */
  try{
    if(account.tower)localStorage.setItem(TOWER_SAVE_KEY,JSON.stringify(account.tower));
    else localStorage.removeItem(TOWER_SAVE_KEY);
    if(account.campaign)localStorage.setItem(CAMPAIGN_SAVE_KEY,JSON.stringify(account.campaign));
    else localStorage.removeItem(CAMPAIGN_SAVE_KEY);
    localStorage.setItem(FORM_SAVE_KEY,JSON.stringify(account.team||{front:2,slots:[null,null,null,null,null]}));
    localStorage.setItem(PROFILE_KEY,JSON.stringify(account.profile));
  }catch(e){}
  tower={floor:1,best:1,wins:0,enemyIds:null,teamName:null,teamDesc:null,rules:[],lastTeam:null,lastRules:[]};
  campaign={v:2,unlocked:0,sel:0,stars:{},axe:0,rewards:[],equipped:null};
  formationFront=2;teamSlots=[null,null,null,null,null];selected=[];activeSlot=null;
  loadTower();loadCampaign();loadFormation();
  _profile={name:account.profile.name,photo:account.profile.photo,
    avatarCharId:account.profile.avatarCharId,
    titleId:account.profile.titleId,frameId:account.profile.frameId,bgId:account.profile.bgId||null,
    bio:account.profile.bio||"",age:account.profile.age||null,
    gender:account.profile.gender||"",santo:account.profile.santo||"",
    orunko:account.profile.orunko||""};
  skipCutscenes=!!(account.settings&&account.settings.skipCutscenes);
  applySkipCutscenesUI();
  applyCosmetic();
  enforceTeamUnlocked(true); /* time salvo com trancado: troca por padrão e avisa */
  persistAccount();
  renderCampaignPanel();renderTowerPanel();renderPvpPanel();renderSelect();
  applyProfile();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  if(!$("accountScreen").classList.contains("hidden"))renderAccount();
  if(!$("upgradeScreen").classList.contains("hidden"))renderUpgrade();
  if(!$("bannerScreen").classList.contains("hidden"))renderBanners();
  if(!$("missionsScreen").classList.contains("hidden")&&typeof renderMissions==="function")renderMissions();
  if(!$("chestsScreen").classList.contains("hidden")&&typeof renderChests==="function"){
    _chestView={mode:"list",type:null,selectedId:null,result:null};renderChests();
  }
  if(!$("mailScreen").classList.contains("hidden")&&typeof renderMail==="function")renderMail();
}
/* ---------- títulos e bordas ---------- */
function titleDefs(){
  return [{id:null,name:"Sem título",unlocked:true,how:""}].concat(
    CAMPAIGN.map(c=>({id:c.reward.id,name:c.reward.title,
      unlocked:campaign.rewards.includes(c.reward.id),
      how:"Vença o chefão do "+c.name.split("—")[0].trim()})));
}
function equippedTitle(){
  const t=titleDefs().find(x=>x.id&&x.id===account.profile.titleId&&x.unlocked);
  return t?t.name:"";
}
function groupOwned(label){
  const members=CHARS.filter(c=>hasLabel(c,label));
  return members.length>0&&members.every(c=>account.characters[c.id].owned);
}
function frameDefs(){
  const best=tower.best||1,wins=account.stats.pvpWins||0;
  const ownedSpecial=(account.frames&&account.frames.owned)||[];
  const defs=[
   {id:"padrao",name:"Dourada clássica",how:"Borda inicial da conta",a:"#e8b64c",b:"#8a5d10",unlocked:true},
   {id:"lancamento",name:"Moldura de Lançamento",style:"launch",anim:true,
    how:"Prêmio do lançamento do beta — colete no correio 📬",
    origin:"Lançamento do beta fechado",
    a:"#fff3b0",b:"#b91c1c",unlocked:ownedSpecial.includes("lancamento")},
   {id:"colaborador",name:"Moldura de Colaborador",style:"collab",anim:true,
    how:"Para quem colaborou no beta — colete no correio 📬",
    origin:"Colaboração no beta fechado",
    a:"#22c55e",b:"#14532d",unlocked:ownedSpecial.includes("colaborador")},
   {id:"torre30",name:"Folhas da Torre",how:"Chegue ao andar 30 da Torre (recorde: "+best+")",a:"#5ee06a",b:"#1e6b34",unlocked:best>=30},
   {id:"torre50",name:"Prata da Torre",how:"Chegue ao andar 50 da Torre (recorde: "+best+")",a:"#e8eef4",b:"#7d8b99",unlocked:best>=50},
   {id:"torre75",name:"Ouro da Torre",how:"Chegue ao andar 75 da Torre (recorde: "+best+")",a:"#ffd23c",b:"#b8860b",unlocked:best>=75},
   {id:"torre100",name:"Coroa da Torre",how:"Chegue ao andar 100 da Torre (recorde: "+best+")",a:"#fff3b0",b:"#e8b64c",anim:true,unlocked:best>=100}];
  CAMPAIGN.forEach(c=>defs.push({
    id:"camp_"+c.reward.id,name:"Capítulo · "+c.reward.title,
    how:"Vença o chefão do "+c.name.split("—")[0].trim()+" da campanha",
    a:c.reward.ring,b:c.color,unlocked:campaign.rewards.includes(c.reward.id)}));
  defs.push(
   {id:"pvp1",name:"Primeira vitória PvP",how:"Vença 1 partida PvP online ("+wins+"/1)",a:"#5aa9e6",b:"#1d4e79",unlocked:wins>=1},
   {id:"pvp10",name:"Veterano do PvP",how:"Vença 10 partidas PvP online ("+wins+"/10)",a:"#b388ff",b:"#4a2a8a",unlocked:wins>=10});
  [["Guerreiro Branco","Guerreiros Brancos","#faf6e6","#c9a84c"],
   ["Família Real","Família Real","#ffd23c","#8a5d10"],
   ["Orixá da Criação","Orixás da Criação","#ffffff","#b8b09a"],
   ["Família Unjí","Família Unjí","#8fd14f","#334d12"],
   ["Fogo Vivo","Fogo Vivo","#ff7a2e","#8a2c05"],
   ["Povo da Rua","Povo da Rua","#ff2a5a","#6e0f24"],
   ["Folclore Brasileiro","Folclore Brasileiro","#7fd6a4","#14532d"]].forEach(g=>{
    defs.push({id:"grupo_"+g[0],name:"Coleção · "+g[1],
      how:"Tenha todos os "+g[1]+" na coleção",
      a:g[2],b:g[3],unlocked:groupOwned(g[0])});
  });
  return defs;
}
function equippedFrame(){
  const defs=frameDefs();
  return defs.find(f=>f.id===account.profile.frameId&&f.unlocked)||defs[0];
}
function applyFrameTo(el,frame){
  if(!el)return;
  el.style.setProperty("--frame-a",frame.a);
  el.style.setProperty("--frame-b",frame.b);
  el.classList.toggle("frame-anim",!!frame.anim);
  el.classList.toggle("frame-launch",frame.style==="launch");
  el.classList.toggle("frame-collab",frame.style==="collab");
}
/* ---------- fundo do quadro de identificação ---------- */
function homeBgDefs(){
  return [Object.assign({},DEFAULT_HOME_BG,{unlocked:true,how:"Fundo inicial do quadro"})].concat(
    CHAPTER_BG.map((b,ci)=>{
      const bossIdx=ci*20+19;
      const completed=campaign.rewards.includes(b.id)||
        !!campaign.stars[bossIdx]||campaign.unlocked>bossIdx;
      /* capítulo completo desbloqueia o fundo na hora, mesmo sem
         coletar o pacote retroativo no correio: o correio continua
         entregando o resto do capítulo (título, anel, borda,
         moedas/pó/baús pendentes), uma vez só, sem duplicar */
      return Object.assign({},b,{
        unlocked:completed,
        how:completed
          ?"Capítulo completo ✓ — fundo desbloqueado"
          :"Complete o "+CAMPAIGN[ci].name+" — vença o chefão da fase "+(ci+1)+"-20"});
    }));
}
function equippedHomeBg(){
  const defs=homeBgDefs();
  const picked=defs.find(b=>b.id===(_profile&&_profile.bgId)&&b.unlocked);
  if(picked)return picked;
  /* sem escolha salva (ou escolha ainda trancada): vale o fundo do
     capítulo completo mais recente; nenhum capítulo = Templo */
  const unlocked=defs.filter(b=>b.unlocked&&b.id!=="padrao");
  return unlocked.length?unlocked[unlocked.length-1]:defs[0];
}
function applyHomeBg(){
  const hero=$("homeHero");if(!hero)return;
  const bg=equippedHomeBg();
  /* URL absoluta resolvida a partir da página: url(assets/...) numa
     variável CSS resolve a partir da folha de estilo que usa a
     variável — no oficial o CSS externo mora em assets/ e o caminho
     virava assets/assets/... (404, fundo não aparecia). Absoluta,
     cenário e personagem carregam no teste e no oficial. */
  const absUrl=p=>{try{return new URL(p,document.baseURI).href}catch(e){return p}};
  const sceneUrl=absUrl(bg.scene),artUrl=bg.art?absUrl(bg.art):"";
  hero.style.setProperty("--bg-scene",'url("'+sceneUrl+'")');
  hero.style.setProperty("--bg-scene-pos",bg.scenePos||"50% 50%");
  hero.style.setProperty("--bg-art",artUrl?'url("'+artUrl+'")':"none");
  hero.style.setProperty("--bg-pos",bg.pos);
  hero.style.setProperty("--bg-c",bg.c);
  /* cenário também direto no elemento do fundo (inline não depende
     de onde o CSS foi parar) */
  const layer=$("homeBg");
  if(layer){
    layer.style.backgroundImage='url("'+sceneUrl+'")';
    layer.style.backgroundPosition=bg.scenePos||"50% 50%";
    layer.style.setProperty("--bg-art",artUrl?'url("'+artUrl+'")':"none");
    layer.style.setProperty("--bg-pos",bg.pos);
  }
  hero.dataset.bg=bg.id;
  const chip=$("homeBgChip");
  if(chip){
    chip.textContent="🖼 "+bg.name+(bg.cap?" · Cap. "+bg.cap:"");
    chip.title="Fundo do quadro: "+bg.name+" — toque para trocar";
    chip.setAttribute("aria-label","Fundo do quadro de identificação: "+bg.name+
      (bg.cap?", recompensa do capítulo "+bg.cap:"")+". Toque para trocar o fundo");
  }
}
function equipChapterBg(id){
  /* recompensa nova já entra no quadro, como título e anel;
     trocar depois é em Editar perfil → Fundo do quadro */
  _profile.bgId=id;saveProfile();applyHomeBg();
}
const _homeBgChip=$("homeBgChip");
if(_homeBgChip)_homeBgChip.addEventListener("click",()=>openProfileEditor("bg"));
function charAvatarSrc(id){const c=byId[id];return c?(CS_ART[c.id]||c.art||""):""}
/* ---------- moedas ---------- */
function addCoins(delta,reason){
  if(!account)return false;
  delta=Math.floor(Number(delta))||0;
  if(!delta)return false;
  if(delta<0&&account.wallet.coins+delta<0)return false;
  account.wallet.coins+=delta;
  account.wallet.ledger.unshift({id:accId("mov"),at:new Date().toISOString(),
    delta,balance:account.wallet.coins,reason:String(reason||"Movimento de moedas").slice(0,120)});
  account.wallet.ledger=account.wallet.ledger.slice(0,200);
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  if(!$("missionsScreen").classList.contains("hidden")&&typeof renderMissions==="function")renderMissions();
  if(typeof renderTowerPanel==="function")renderTowerPanel();
  return true;
}
function dailyClaimedToday(){return account&&account.wallet.lastDailyClaim===accTodayKey()}
function claimDaily(){
  if(!account||dailyClaimedToday())return false;
  account.wallet.lastDailyClaim=accTodayKey();
  addCoins(DAILY_COINS,"Login diário");
  accToast("🎁 Login diário: +"+accFmt(DAILY_COINS)+" moedas");
  return true;
}
function grantItem(id,qty){
  if(id==="material_upgrade")id="po_comum"; /* nome antigo do Pó comum */
  if(!account||account.inventory.items[id]==null)return false;
  account.inventory.items[id]=Math.max(0,account.inventory.items[id]+(Math.floor(Number(qty))||0));
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  return true;
}
function addFragments(charId,qty){
  if(!account||!byId[charId])return false;
  const st=account.characters[charId];
  st.fragments=Math.max(0,st.fragments+(Math.floor(Number(qty))||0));
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  return true;
}
let _accToastTimer=null;
function accToast(txt){
  let el=$("accToast");
  if(!el){el=document.createElement("div");el.id="accToast";el.className="acc-toast hidden";
    el.setAttribute("role","status");el.setAttribute("aria-live","polite");document.body.appendChild(el)}
  el.textContent=txt;el.classList.remove("hidden");
  clearTimeout(_accToastTimer);
  _accToastTimer=setTimeout(()=>el.classList.add("hidden"),3600);
}
function recordPvpWin(){
  if(!window.__accReady||!account)return;
  account.stats.pvpWins++;account.stats.pvpBattles++;
  persistAccount();renderAccountHome();
}
/* ---------- home: saldo, login diário, título, borda ---------- */
function renderAccountHome(){
  if(!account)return;
  if(typeof refreshRewards==="function")refreshRewards(); /* virada de dia/semana */
  const coins=$("homeCoins");if(coins)coins.textContent=accFmt(account.wallet.coins);
  if(typeof renderMailHome==="function")renderMailHome();
  const daily=$("btnDailyHome");
  if(daily){
    if(dailyClaimedToday()){
      daily.disabled=true;
      daily.textContent="✓ Login de hoje coletado · volta amanhã";
    }else{
      daily.disabled=false;
      daily.textContent="🎁 Coletar login diário · +"+accFmt(DAILY_COINS);
    }
  }
  const title=$("homeTitle");if(title)title.textContent=equippedTitle()?"🏅 "+equippedTitle():"";
  applyFrameTo($("homeAvatarWrap"),equippedFrame());
  applyHomeBg();
  const inv=$("homeProgInventory");
  if(inv){
    const owned=CHARS.filter(c=>account.characters[c.id].owned).length;
    inv.textContent="🪙 "+accFmt(account.wallet.coins)+" moedas · "+owned+"/"+CHARS.length+" personagens · ⚒️ "+accFmt(account.inventory.items.po_comum)+" pó comum · 💠 "+accFmt(account.inventory.items.po_avancado)+" pó avançado";
  }
  const acc=$("homeProgAccount");
  if(acc)acc.textContent="Salvo neste aparelho · "+account.accountId.slice(0,18)+"…";
  const ban=$("homeProgBanners");
  if(ban)ban.textContent="🪙 "+accFmt(account.wallet.coins)+" moedas · pity "+
    account.banners.pity+"/40 (garantido em "+(40-account.banners.pity)+")"+
    (account.banners.guarantee?" · ⭐ garantia de prioridade ativa":"")+
    " · coleção "+CHARS.filter(c=>account.characters[c.id].owned).length+"/"+CHARS.length;
  const ch=$("homeProgChars");
  if(ch)ch.textContent=CHARS.filter(c=>account.characters[c.id].owned).length+"/"+CHARS.length+
    (BETA_TODOS_LIBERADOS?" desbloqueados · beta fechado: todos liberados para testar"
      :" desbloqueados · exclusivo trancado aparece com o retrato apagado");
  const pill=$("betaUnlockPill");
  if(pill)pill.style.display=BETA_TODOS_LIBERADOS?"":"none";
  const sub=$("charsScreenSub");
  if(sub)sub.textContent=BETA_TODOS_LIBERADOS
    ?"Toque num personagem para ver habilidades e passivas. No beta fechado, os 50 personagens estão liberados para uso direto. Aqui é só consulta — o time se monta dentro de cada modo."
    :"Toque num personagem para ver habilidades e passivas. Exclusivo ainda não obtido aparece com o retrato apagado e o caminho para desbloquear. Aqui é só consulta — o time se monta dentro de cada modo.";
  if(typeof renderMissionsHome==="function")renderMissionsHome();
}
/* perfil com avatar de personagem + título + borda por cima do original */
const _applyProfileOrig=applyProfile;
applyProfile=function(){
  _applyProfileOrig();
  if(!account)return;
  const img=$("homeAvatar");
  if(img&&!_profile.photo&&_profile.avatarCharId&&byId[_profile.avatarCharId]){
    img.src=charAvatarSrc(_profile.avatarCharId);
    img.style.objectPosition=SEL_POS[_profile.avatarCharId]||"50% 12%";
    img.alt="Avatar de "+byId[_profile.avatarCharId].name;
  }else if(img)img.style.objectPosition="50% 50%";
  renderAccountHome();
};
const _showHomeOrig=showHome;
showHome=function(){_showHomeOrig();renderAccountHome()};
const _hideAllOrig=hideAllScreens;
hideAllScreens=function(){
  _hideAllOrig();
  $("inventoryScreen").classList.add("hidden");
  $("accountScreen").classList.add("hidden");
  $("upgradeScreen").classList.add("hidden");
};
const _currentScreenOrig=currentScreen;
currentScreen=function(){
  if(!$("upgradeScreen").classList.contains("hidden"))return "upgrade";
  if(!$("inventoryScreen").classList.contains("hidden"))return "inventory";
  if(!$("accountScreen").classList.contains("hidden"))return "account";
  return _currentScreenOrig();
};
const _goBackOrig=goBack;
goBack=function(){
  const from=currentScreen();
  if(from==="upgrade"){returnFromUpgrade();return}
  if(from==="inventory"||from==="account"){showHome();return}
  _goBackOrig();
};
function showInventory(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  _invTab="itens";_synthArmed=false;
  renderInventory();
  $("inventoryScreen").classList.remove("hidden");window.scrollTo(0,0);
}
function showAccount(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  renderAccount();
  $("accountScreen").classList.remove("hidden");window.scrollTo(0,0);
}
/* ===== JORNADA DO AXÉ · FASE 2 (upgrades: dois pós, dupe e síntese) =====
   H1 e passiva sobem com pó (comum p/ padrão, avançado p/ raridade
   alta) custando 2/4/7/12; EX sobe com dupes do próprio personagem
   custando 1/1/2/2. Nível 1–5, +3% de efeito por nível acima do 1.
   Sem nível de personagem e sem XP. */
const UPG_COST_POWDER=[2,4,7,12]; /* nível 1→2, 2→3, 3→4, 4→5 (total 25) */
const UPG_COST_DUPE=[1,1,2,2];    /* EX: total 4 dupes */
const FRAG_PER_POWDER=50,SYNTH_COST=10;
const powderItemFor=c=>rarityOf(c)==="alta"?"po_avancado":"po_comum";
const upgBonusPct=lvl=>(Math.max(1,Math.min(5,lvl))-1)*3;
function itemQtyText(id,qty){
  const it=itemDef(id);
  const name=id==="bilhete_summon"?(qty===1?"bilhete de invocação":"bilhetes de invocação")
    :id==="po_comum"?(qty===1?"pó comum":"pós comuns")
    :id==="po_avancado"?(qty===1?"pó avançado":"pós avançados")
    :(qty===1?"fragmento de pó comum":"fragmentos de pó comum");
  return (it?it.ico+" ":"")+"+"+accFmt(qty)+" "+name;
}
function dropItemsText(items){
  return Object.keys(items).filter(id=>items[id]>0)
    .map(id=>itemQtyText(id,items[id])).join(" · ");
}
function dropRewardHtml(rewards){
  if(!rewards||!rewards.length)return "";
  return "<div class='drop-reward'>🎁 <b>Recompensa de primeira vez</b> (já entrou no inventário)<br>"+
    rewards.map(r=>{
      const parts=[];
      if(r.items&&dropItemsText(r.items))parts.push(dropItemsText(r.items));
      if(r.coins)parts.push("🪙 +"+accFmt(r.coins)+" moedas");
      if(r.chests&&r.chests.length&&typeof chestNamesText==="function")
        parts.push(chestNamesText(r.chests)+" (guardado — abra em Baús)");
      return accEsc(r.label)+": <b>"+parts.join(" · ")+"</b>";
    }).join("<br>")+"</div>";
}
function grantDropItems(items){
  Object.keys(items).forEach(id=>{
    if(account.inventory.items[id]!=null)account.inventory.items[id]+=items[id];
  });
}
/* Campanha: pó de primeira vitória nos marcos de cada capítulo
   (5 mini-chefão, 10 elite, 15 guardião, 20 chefão) e na conclusão
   do capítulo. Cada drop paga uma vez só (registro no save). */
const CAMP_DROPS={
 mini:{items:{po_comum:1},label:"Mini-chefão ⚔ — primeira vitória"},
 elite:{items:{po_comum:1},label:"Fase elite ⭐ — primeira vitória"},
 pre:{items:{po_comum:2},label:"Guardião 🛡 — primeira vitória"},
 boss:{items:{po_comum:2,po_avancado:1},label:"Chefão 👑 — primeira vitória"}};
function campaignDropFor(info){
  if(!account||!info)return null;
  const rewards=[];
  const pay=(key,items,label)=>{
    if(account.drops.campaign[key])return;
    account.drops.campaign[key]=true;
    grantDropItems(items);
    rewards.push({label,items});
  };
  if(info.kind&&CAMP_DROPS[info.kind])
    pay(info.kind+"-"+info.idx,CAMP_DROPS[info.kind].items,CAMP_DROPS[info.kind].label);
  if(info.boss)
    pay("chapter-"+info.ch,{po_comum:3,po_avancado:2},"Capítulo concluído 🏅 — primeira vez");
  if(!rewards.length)return null;
  persistAccount();renderAccountHome();
  return rewards;
}
function campaignDropPreview(info){
  if(!account||!info)return "";
  const parts=[];
  if(info.kind&&CAMP_DROPS[info.kind]&&!account.drops.campaign[info.kind+"-"+info.idx])
    parts.push(dropItemsText(CAMP_DROPS[info.kind].items));
  if(info.boss&&!account.drops.campaign["chapter-"+info.ch])
    parts.push("capítulo: "+dropItemsText({po_comum:3,po_avancado:2}));
  return parts.join(" · ");
}
/* Torre: marcos de andar alcançados pela primeira vez na conta.
   Marco já alcançado antes da Fase 2, sem registro de pagamento,
   rende o pó pendente pelo correio retroativo. */
const TOWER_MILESTONES=[
 {floor:10,items:{po_comum:2}},{floor:20,items:{po_comum:2}},
 {floor:30,items:{po_comum:3,po_avancado:1}},{floor:40,items:{po_comum:3,po_avancado:1}},
 {floor:50,items:{po_avancado:2}},{floor:75,items:{po_avancado:2}},
 {floor:100,items:{po_avancado:2}}];
function towerMilestoneDrop(best){
  if(!account)return null;
  const rewards=[],byFloor={};
  TOWER_MILESTONES.forEach(m=>{
    if(best>=m.floor&&!account.drops.tower[m.floor]){
      account.drops.tower[m.floor]=true;
      grantDropItems(m.items);
      const entry={label:"Marco da Torre 🗼 — andar "+m.floor+" alcançado",items:m.items};
      byFloor[m.floor]=entry;rewards.push(entry);
    }
  });
  /* Fase 4: bônus único de 300 moedas ao alcançar andar redondo
     (10, 20, 30…) pela primeira vez, junto do pó do marco — sem
     duplicar com a recompensa diária. Marco já alcançado antes
     desta fase, sem registro, rende pelo correio retroativo. */
  /* Fase 5: baús da Torre (seleção nos andares 25/50/75/100 e
     Baú Maior de Materiais a cada 10 andares), uma vez só por fonte */
  const chestEntries=typeof towerChestsFor==="function"?towerChestsFor(best):null;
  if(chestEntries&&chestEntries.length){
    const byLabel={};
    chestEntries.forEach(e=>{
      if(!byLabel[e.label])byLabel[e.label]=[];
      byLabel[e.label].push(e);
    });
    Object.keys(byLabel).forEach(label=>{
      const existing=rewards.find(r=>r.label===label);
      if(existing)existing.chests=(existing.chests||[]).concat(byLabel[label]);
      else rewards.push({label,items:{},chests:byLabel[label]});
    });
  }
  const coinPaid=account.rewards&&account.rewards.towerMilestoneCoins;
  if(coinPaid){
    for(let f=10;f<=best;f+=10){
      if(coinPaid[f])continue;
      coinPaid[f]=true;
      if(byFloor[f])byFloor[f].coins=300;
      else rewards.push({label:"Marco da Torre 🗼 — andar "+f+" alcançado",items:{},coins:300});
      addCoins(300,"Marco da Torre — andar "+f+" alcançado pela primeira vez");
    }
  }
  if(!rewards.length)return null;
  persistAccount();renderAccountHome();
  return rewards;
}
function nextTowerMilestoneText(){
  if(!account)return "";
  const m=TOWER_MILESTONES.find(x=>!account.drops.tower[x.floor]);
  if(!m)return "todos os marcos de pó da Torre já foram coletados 🏆";
  const coinNote=m.floor%10===0&&account.rewards&&!account.rewards.towerMilestoneCoins[m.floor]
    ?" e <b>🪙 +300 moedas</b>":"";
  return "alcance o <b>andar "+m.floor+"</b> pela primeira vez e ganhe <b>"+
    dropItemsText(m.items)+"</b>"+coinNote+" (uma vez só).";
}
/* Cópia repetida (pronta para o banner da Fase 4): não tem →
   desbloqueia; tem e EX abaixo do 5 → +1 dupe dele; EX no máximo →
   excedente converte (padrão: +10 fragmentos; raridade alta:
   +1 pó avançado). Retorna o que aconteceu para a tela usar. */
function receiveCopy(charId){
  if(!account||!byId[charId])return null;
  const c=byId[charId],st=account.characters[charId];
  let result;
  if(!st.owned){
    st.owned=true;st.betaCopy=false; /* conquista de verdade, não cópia do beta */
    result={type:"novo",charId};
  }else if(st.upgrades.ex<5){
    st.dupes++;
    result={type:"dupe",charId,dupes:st.dupes};
  }else if(rarityOf(c)==="alta"){
    account.inventory.items.po_avancado++;
    result={type:"po_avancado",charId,qty:1};
  }else{
    account.inventory.items.fragmentos_po+=10;
    result={type:"fragmentos",charId,qty:10};
  }
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  if(!$("upgradeScreen").classList.contains("hidden"))renderUpgrade();
  return result;
}
function copyResultText(r){
  if(!r)return "";
  const name=byId[r.charId].name;
  if(r.type==="novo")return "✨ Novo personagem desbloqueado: "+name+"!";
  if(r.type==="dupe")return "👥 Cópia de "+name+" virou +1 dupe dele (estoque: "+r.dupes+"). Use na EX, na tela de upgrade.";
  if(r.type==="po_avancado")return "💠 EX de "+name+" já está no máximo: a cópia excedente virou +1 pó avançado.";
  return "🧩 EX de "+name+" já está no máximo: a cópia excedente virou +10 fragmentos de pó comum.";
}
/* Conversões do inventário */
function convertFragments(){
  if(!account)return 0;
  const batches=Math.floor(account.inventory.items.fragmentos_po/FRAG_PER_POWDER);
  if(!batches)return 0;
  account.inventory.items.fragmentos_po-=batches*FRAG_PER_POWDER;
  account.inventory.items.po_comum+=batches;
  persistAccount();renderAccountHome();
  return batches;
}
function synthesizePowder(){
  if(!account||account.inventory.items.po_comum<SYNTH_COST)return false;
  account.inventory.items.po_comum-=SYNTH_COST;
  account.inventory.items.po_avancado++;
  persistAccount();renderAccountHome();
  return true;
}
/* Upar uma trilha (h1 | passive | ex). Retorna o resultado para a tela. */
function upgradeChar(charId,track){
  if(!account||!byId[charId]||!["h1","passive","ex"].includes(track))
    return {ok:false,reason:"invalido"};
  const c=byId[charId],st=account.characters[charId],lvl=st.upgrades[track];
  if(!st.owned)return {ok:false,reason:"trancado",level:lvl};
  if(lvl>=5)return {ok:false,reason:"maximo",level:5};
  if(track==="ex"){
    const cost=UPG_COST_DUPE[lvl-1];
    if(st.dupes<cost)return {ok:false,reason:"sem-dupe",cost,balance:st.dupes,level:lvl};
    st.dupes-=cost;
    st.upgrades.ex=lvl+1;
    persistAccount();renderAccountHome();
    if(typeof missionProgress==="function")missionProgress("upgrade");
    return {ok:true,track,level:lvl+1,cost,currency:"dupe",balance:st.dupes};
  }
  const itemId=powderItemFor(c),cost=UPG_COST_POWDER[lvl-1];
  if(account.inventory.items[itemId]<cost)
    return {ok:false,reason:"sem-po",cost,itemId,balance:account.inventory.items[itemId],level:lvl};
  account.inventory.items[itemId]-=cost;
  st.upgrades[track]=lvl+1;
  persistAccount();renderAccountHome();
  if(typeof missionProgress==="function")missionProgress("upgrade");
  return {ok:true,track,level:lvl+1,cost,itemId,balance:account.inventory.items[itemId]};
}
/* ---------- tela de upgrade do personagem ---------- */
let _upgradeCharId=null,_upgradeFrom="inventory",_synthArmed=false;
/* grade de imagens x habilidades do personagem escolhido (2026-12-27) */
let _upgradeView="grid",_upgradeViaGrid=false;
function showUpgrade(charId,view){
  if(!account||!byId[charId])return;
  if(!$("bannerScreen").classList.contains("hidden"))_upgradeFrom="banners";
  else if(!$("inventoryScreen").classList.contains("hidden"))_upgradeFrom="inventory";
  else if(!$("charsScreen").classList.contains("hidden"))_upgradeFrom="chars";
  else if(!$("selectScreen").classList.contains("hidden"))_upgradeFrom="select";
  else if(!$("accountScreen").classList.contains("hidden"))_upgradeFrom="account";
  else if(!$("chestsScreen").classList.contains("hidden"))_upgradeFrom="chests";
  _upgradeCharId=charId;
  _upgradeView=view==="grid"?"grid":"detail";
  _upgradeViaGrid=false;
  hideAllScreens();$("detailModal").classList.add("hidden");
  renderUpgrade();
  $("upgradeScreen").classList.remove("hidden");window.scrollTo(0,0);
}
function returnFromUpgrade(){
  if(_upgradeView==="detail"&&_upgradeViaGrid){
    _upgradeView="grid";_upgradeViaGrid=false;
    renderUpgrade();window.scrollTo(0,0);return;
  }
  if(_upgradeFrom==="banners")showBanners();
  else if(_upgradeFrom==="chars")showChars();
  else if(_upgradeFrom==="select")showSelectScreen();
  else if(_upgradeFrom==="account")showAccount();
  else if(_upgradeFrom==="chests"&&typeof showChests==="function")showChests();
  else showInventory();
}
function upgFirstSentence(txt){
  const m=String(txt||"").match(/^[^.!?]+[.!?]/);
  return m?m[0]:String(txt||"");
}
function renderUpgradeGrid(){
  const card=x=>{
    const st=account.characters[x.id],locked=!isUnlocked(x.id);
    const sub=locked
      ?rarityLabel(x)+" · 🔒 Trancado"
      :rarityLabel(x)+" · H1 nv "+st.upgrades.h1+" · Pas. nv "+st.upgrades.passive+" · EX nv "+st.upgrades.ex;
    return "<button class='upg-pick"+(rarityOf(x)==="alta"?" alta":"")+(locked?" locked":"")+
     (x.id===_upgradeCharId?" on":"")+"' type='button' data-upg-pick='"+x.id+"'"+
     " aria-label='Abrir habilidades e upgrade de "+accEsc(x.name)+", "+accEsc(sub)+"'>"+
     "<span class='upg-pick-art' style='"+selArtStyle(x)+"'></span>"+
     (locked?"<span class='upg-pick-badge'>🔒</span>"
       :st.dupes>0?"<span class='upg-pick-badge'>👥 × "+accFmt(st.dupes)+"</span>":"")+
     "<span class='upg-pick-meta'><span class='upg-pick-name'>"+accEsc(x.name)+"</span>"+
     "<span class='upg-pick-sub'>"+accEsc(sub)+"</span></span></button>";
  };
  $("upgradeBody").innerHTML=
   "<div class='acc-card'><h3>Personagens</h3>"+
   "<p>Toque na imagem de um personagem para abrir as habilidades dele e fazer upgrade.</p>"+
   "<div class='upg-balances'>"+
   "<span class='upg-bal'><b>⚒️ "+accFmt(account.inventory.items.po_comum)+"</b>pó comum</span>"+
   "<span class='upg-bal'><b>💠 "+accFmt(account.inventory.items.po_avancado)+"</b>pó avançado</span>"+
   "<span class='upg-bal'><b>🧩 "+accFmt(account.inventory.items.fragmentos_po)+"</b>fragmentos de pó</span>"+
   "</div>"+
   "<div class='upg-grid'>"+CHARS.map(card).join("")+"</div></div>";
  document.querySelectorAll("[data-upg-pick]").forEach(b=>
    b.addEventListener("click",()=>{
      _upgradeCharId=b.dataset.upgPick;
      _upgradeView="detail";_upgradeViaGrid=true;
      renderUpgrade();window.scrollTo(0,0);
    }));
}
function renderUpgrade(flashTrack){
  if(!account||!_upgradeCharId||!byId[_upgradeCharId])return;
  if(_upgradeView==="grid"){renderUpgradeGrid();return}
  const c=byId[_upgradeCharId],st=account.characters[c.id];
  const alta=rarityOf(c)==="alta",powderId=powderItemFor(c),powder=itemDef(powderId);
  if(!isUnlocked(c.id)){ /* trancado: apagado, caminho de desbloqueio, sem upgrade */
    $("upgradeBody").innerHTML=
     "<div class='acc-card'>"+
     "<button class='btn btn-upg-grid' id='btnUpgradeGrid' type='button'>← Grade de personagens</button>"+
     "<div class='upg-head'>"+
     "<span class='upg-art locked-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='"+selArtStyle(c)+"'></span>"+
     "<span><h3>"+accEsc(c.name)+"</h3>"+
     "<p><span class='rarity-chip alta'>"+rarityLabel(c)+"</span></p>"+
     "<p>"+accEsc(c.role)+"</p>"+
     "<p>🔒 <b>Ainda não desbloqueado</b></p></span></div>"+
     "<div class='detail-locked'>🔒 "+unlockHowText(c.id)+
     ". O upgrade de H1, passiva e EX só abre depois que ele entrar na sua coleção.</div>"+
     "<div class='acc-actions'>"+
     (SUPREME_ONLY_IDS.includes(c.id)
       ?"<button class='btn primary' id='btnUpgradeChests' type='button'>🧰 Abrir baús (Baú de Seleção Supremo)</button>"
       :bannerOfChar(c.id)
       ?"<button class='btn primary' id='btnUpgradeBanners' type='button'>🎴 Abrir Invocação</button>"
       :"<button class='btn primary' id='btnUpgradeCampaign' type='button'>🗺 Ir para a campanha</button>")+
     "<button class='btn' id='btnUpgradeDetail' type='button'>📖 Ver habilidades e passiva</button>"+
     "<button class='btn' id='btnUpgradeInventory' type='button'>🎒 Abrir inventário</button>"+
     "</div></div>";
    $("btnUpgradeGrid").addEventListener("click",()=>{
      _upgradeView="grid";_upgradeViaGrid=false;renderUpgrade();window.scrollTo(0,0);
    });
    const bb=$("btnUpgradeBanners");
    if(bb)bb.addEventListener("click",showBanners);
    const bch=$("btnUpgradeChests");
    if(bch)bch.addEventListener("click",()=>{if(typeof showChests==="function")showChests()});
    const bc=$("btnUpgradeCampaign");
    if(bc)bc.addEventListener("click",()=>openModeInfo("campaign"));
    $("btnUpgradeDetail").addEventListener("click",()=>showDetail(c));
    $("btnUpgradeInventory").addEventListener("click",showInventory);
    return;
  }
  const tracks=[
   {id:"h1",title:"Habilidade 1 — "+c.h1.name,desc:upgFirstSentence(c.h1.desc),
    effect:"dano, cura, escudo e valores da H1 nos ranks ★/★★/★★★"},
   {id:"passive",title:"Passiva",desc:upgFirstSentence(c.passive),
    effect:"valores numéricos da passiva"},
   {id:"ex",title:"Ultimate / EX — "+c.ult.name,desc:upgFirstSentence(c.ult.desc),
    effect:"dano, cura, escudo e valores da EX"}];
  const trackHtml=t=>{
    const lvl=st.upgrades[t.id],max=lvl>=5;
    const cost=max?null:(t.id==="ex"?UPG_COST_DUPE[lvl-1]:UPG_COST_POWDER[lvl-1]);
    const balance=t.id==="ex"?st.dupes:account.inventory.items[powderId];
    const currency=t.id==="ex"
      ?(cost===1?"dupe de "+c.name:"dupes de "+c.name)
      :(powderId==="po_comum"?(cost===1?"pó comum":"pós comuns"):(cost===1?"pó avançado":"pós avançados"));
    const can=!max&&balance>=cost;
    return "<div class='upg-track"+(flashTrack===t.id?" just-upgraded":"")+"'>"+
     "<h4>"+accEsc(t.title)+"</h4>"+
     "<p class='upg-desc'>"+accEsc(t.desc)+"</p>"+
     "<div class='upg-lvlrow'><span class='upg-lvl'>Nível "+lvl+"/5</span>"+
     "<span class='upg-pips' aria-hidden='true'>"+
     [1,2,3,4,5].map(i=>"<span class='upg-pip"+(i<=lvl?" on":"")+"'></span>").join("")+"</span></div>"+
     "<p class='upg-desc'>Efeito atual: <b>bônus de efeito +"+upgBonusPct(lvl)+"%</b> sobre "+t.effect+"."+
     (max?" Nível máximo.":" Próximo nível: <b>bônus de efeito +"+upgBonusPct(lvl+1)+"%</b>.")+"</p>"+
     (max
       ?"<button class='btn' type='button' disabled>Máximo</button>"
       :"<button class='btn primary' type='button' data-upg-track='"+t.id+"'"+(can?"":" disabled")+">"+
        "⬆ Upar para o nível "+(lvl+1)+" · custo "+cost+" "+accEsc(currency)+" (saldo: "+accFmt(balance)+")</button>"+
        (can?"":"<div class='upg-hint'>Faltam "+accFmt(cost-balance)+" "+accEsc(currency)+" para upar.</div>"))+
     "</div>";
  };
  $("upgradeBody").innerHTML=
   "<div class='acc-card'>"+
   "<button class='btn btn-upg-grid' id='btnUpgradeGrid' type='button'>← Grade de personagens</button>"+
   "<div class='upg-head'>"+
   "<span class='upg-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='"+selArtStyle(c)+"'></span>"+
   "<span><h3>"+accEsc(c.name)+"</h3>"+
   "<p><span class='rarity-chip"+(alta?" alta":"")+"'>"+rarityLabel(c)+"</span></p>"+
   "<p>"+accEsc(c.role)+"</p>"+
   "<p>"+(st.owned?"✓ Na coleção":"🔒 Trancado")+
