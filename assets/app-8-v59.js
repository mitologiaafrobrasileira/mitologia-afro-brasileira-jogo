   " · 👥 Dupes em estoque: <b>"+accFmt(st.dupes)+"</b></p></span></div>"+
   "<div class='upg-balances'>"+
   "<span class='upg-bal'><b>⚒️ "+accFmt(account.inventory.items.po_comum)+"</b>pó comum</span>"+
   "<span class='upg-bal'><b>💠 "+accFmt(account.inventory.items.po_avancado)+"</b>pó avançado</span>"+
   "<span class='upg-bal'><b>🧩 "+accFmt(account.inventory.items.fragmentos_po)+"</b>fragmentos de pó</span>"+
   "</div>"+
   "<p>H1 e passiva de "+accEsc(c.name)+" sobem com <b>"+powder.name.toLowerCase()+"</b> "+
   "(personagem "+(alta?"de raridade alta":"padrão")+"), custando 2, 4, 7 e 12. "+
   "A EX sobe com <b>dupes dele</b>, custando 1, 1, 2 e 2.</p>"+
   tracks.map(trackHtml).join("")+
   "<p>Nesta fase o upgrade é só o <b>bônus numérico</b>: +3% de efeito por nível acima do 1, "+
   "até +12% no nível 5. Os temperos únicos dos níveis 3 e 5 de cada personagem vêm numa fase posterior. "+
   "Vale na campanha, na Torre e na batalha livre; <b>no PvP online os upgrades não contam</b> (normalizado).</p>"+
   "<div class='acc-actions'>"+
   "<button class='btn' id='btnUpgradeDetail' type='button'>📖 Ver habilidades e passiva</button>"+
   "<button class='btn' id='btnUpgradeInventory' type='button'>🎒 Abrir inventário</button>"+
   "</div></div>";
  $("btnUpgradeGrid").addEventListener("click",()=>{
    _upgradeView="grid";_upgradeViaGrid=false;renderUpgrade();window.scrollTo(0,0);
  });
  document.querySelectorAll("[data-upg-track]").forEach(b=>
    b.addEventListener("click",()=>{
      const track=b.dataset.upgTrack;
      const r=upgradeChar(c.id,track);
      if(r.ok){
        renderUpgrade(track);
        const trackName=track==="h1"?"H1":track==="passive"?"Passiva":"EX";
        accToast("⬆ "+c.name+": "+trackName+" nível "+r.level+
          " (bônus de efeito +"+upgBonusPct(r.level)+"%)");
      }else renderUpgrade();
    }));
  $("btnUpgradeDetail").addEventListener("click",()=>showDetail(c));
  $("btnUpgradeInventory").addEventListener("click",showInventory);
}
/* ---------- inventário ---------- */
function ledgerHtml(limit){
  const rows=account.wallet.ledger.slice(0,limit||30);
  if(!rows.length)return "<p>Nenhum movimento de moedas ainda.</p>";
  return "<ul class='ledger'>"+rows.map(e=>
    "<li><span class='lg-main'><span class='lg-reason'>"+accEsc(e.reason)+"</span>"+
    "<span class='lg-date'>"+accEsc(accDateTime(e.at))+"</span></span>"+
    "<span class='lg-val "+(e.delta>0?"plus":"minus")+"'>"+(e.delta>0?"+":"−")+accFmt(Math.abs(e.delta))+" 🪙"+
    "<small>saldo "+accFmt(e.balance)+"</small></span></li>").join("")+"</ul>";
}
let _invTab="itens";
function renderInventory(){
  if(!account)return;
  const frag=account.inventory.items.fragmentos_po;
  const batches=Math.floor(frag/FRAG_PER_POWDER);
  const comum=account.inventory.items.po_comum;
  const shortName={bilhete_summon:"Bilhetes",po_comum:"Pó comum",
    po_avancado:"Pó avançado",fragmentos_po:"Fragmentos"};
  const tile=(ico,name,qty)=>"<div class='inv-item'><div class='ii-ico' aria-hidden='true'>"+ico+"</div>"+
    "<div class='ii-name'>"+name+"</div><div class='ii-qty'>× "+accFmt(qty)+"</div></div>";
  const chestTiles=(typeof CHEST_ORDER!=="undefined"&&account.chests)
    ?CHEST_ORDER.filter(t=>(account.chests.counts[t]||0)>0)
       .map(t=>tile(CHEST_DEFS[t].ico,CHEST_DEFS[t].name,account.chests.counts[t])).join(""):"";
  const itensHtml=
   "<div class='acc-card'><div class='inv-items'>"+
   tile("🪙","Moedas",account.wallet.coins)+
   ITEM_DEFS.map(it=>tile(it.ico,shortName[it.id]||it.name,account.inventory.items[it.id])).join("")+
   chestTiles+"</div>"+
   (typeof chestTotal==="function"&&chestTotal()>0
     ?"<div class='acc-actions'><button class='btn primary' id='btnInvChests' type='button'>🧰 Abrir baús · "+chestTotal()+"</button></div>":"")+
   "</div>"+
   "<div class='acc-actions'><button class='btn' id='btnInvUpgrade' type='button'>⬆ Upgrade de personagem</button></div>";
  const synthBox=(ico,name,qty,have)=>"<div class='synth-box'><span class='sb-ico' aria-hidden='true'>"+ico+"</span>"+
    "<span class='sb-name'>"+name+"</span><span class='sb-qty'>× "+accFmt(qty)+"</span>"+
    (have!=null?"<span class='sb-have'>você tem × "+accFmt(have)+"</span>":"")+"</div>";
  const sinteseHtml=
   "<div class='acc-card'>"+
   "<div class='synth-recipe'><div class='synth-eq'>"+
   synthBox("🧩","Fragmentos",FRAG_PER_POWDER,frag)+
   "<span class='synth-arrow' aria-hidden='true'>→</span>"+
   synthBox("⚒️","Pó comum",1,comum)+"</div>"+
   "<button class='btn primary' id='btnConvertFrag' type='button'"+(batches?"":" disabled")+">"+
   "Converter"+(batches>1?" × "+batches:"")+"</button>"+
   (batches?"":"<div class='synth-missing'>Faltam "+accFmt(FRAG_PER_POWDER-frag)+" fragmentos</div>")+
   "</div>"+
   "<div class='synth-recipe'><div class='synth-eq'>"+
   synthBox("⚒️","Pó comum",SYNTH_COST,comum)+
   "<span class='synth-arrow' aria-hidden='true'>→</span>"+
   synthBox("💠","Pó avançado",1,account.inventory.items.po_avancado)+"</div>"+
   "<button class='btn primary"+(_synthArmed?" armed":"")+"' id='btnSynth' type='button'"+(comum>=SYNTH_COST?"":" disabled")+">"+
   (_synthArmed?"Confirmar síntese":"Sintetizar")+"</button>"+
   (comum>=SYNTH_COST?"":"<div class='synth-missing'>Faltam "+accFmt(SYNTH_COST-comum)+" pós comuns</div>")+
   "</div></div>";
  $("inventoryBody").innerHTML=
   "<div class='inv-tabs' role='tablist' aria-label='Inventário'>"+
   "<button class='inv-tab"+(_invTab==="itens"?" on":"")+"' type='button' role='tab' data-inv-tab='itens' aria-selected='"+(_invTab==="itens")+"'>🎒 Itens</button>"+
   "<button class='inv-tab"+(_invTab==="sintese"?" on":"")+"' type='button' role='tab' data-inv-tab='sintese' aria-selected='"+(_invTab==="sintese")+"'>💠 Síntese</button>"+
   "</div>"+(_invTab==="sintese"?sinteseHtml:itensHtml);
  document.querySelectorAll("[data-inv-tab]").forEach(b=>b.addEventListener("click",()=>{
    _invTab=b.dataset.invTab;_synthArmed=false;renderInventory();
  }));
  const bic=$("btnInvChests");
  if(bic)bic.addEventListener("click",()=>{if(typeof showChests==="function")showChests()});
  const biu=$("btnInvUpgrade");
  if(biu)biu.addEventListener("click",()=>{
    const first=(typeof selected!=="undefined"&&selected.length&&isUnlocked(selected[0]))
      ?selected[0]:(CHARS.find(c=>isUnlocked(c.id))||CHARS[0]).id;
    showUpgrade(first,"grid");
  });
  const bc=$("btnConvertFrag");
  if(bc)bc.addEventListener("click",()=>{
    _synthArmed=false;
    const n=convertFragments();
    renderInventory();
    if(n)accToast("🧩 Convertido: +"+n+" "+(n===1?"pó comum":"pós comuns")+
      " (saldo: ⚒️ "+accFmt(account.inventory.items.po_comum)+")");
  });
  const bs=$("btnSynth");
  if(bs)bs.addEventListener("click",()=>{
    if(!_synthArmed){_synthArmed=true;renderInventory();return}
    _synthArmed=false;
    if(synthesizePowder()){
      renderInventory();
      accToast("💠 Síntese feita: +1 pó avançado (saldo: 💠 "+
        accFmt(account.inventory.items.po_avancado)+" · ⚒️ "+accFmt(account.inventory.items.po_comum)+" pós comuns)");
    }else renderInventory();
  });
}
/* ---------- conta: apagar / teste ----------
   SEM exportar/importar/copiar/baixar salvamento (decisão urgente
   do Jeferson, 2026-12-26): nada de mostrar o JSON da conta,
   copiar para a área de transferência, baixar arquivo ou colar/
   escolher arquivo para substituir a conta — isso deixava a
   pessoa copiar os dados do jogo. Não recolocar essas funções;
   o salvamento fica só automático neste aparelho. */
let _deleteArmed=false,_testResetArmed=false;
function renderAccount(keep){
  if(!account)return;
  const keepTestOpen=!!(keep&&keep.testOpen);
  const frame=equippedFrame(),title=equippedTitle();
  $("accountBody").innerHTML=
   "<div class='acc-card'><h3>"+accEsc(account.profile.name||"Seu nome")+(title?" · 🏅 "+accEsc(title):"")+"</h3>"+
   "<p>🪙 <b>"+accFmt(account.wallet.coins)+" moedas</b> · 🎟️ <b>"+accFmt(account.inventory.items.bilhete_summon||0)+" bilhetes</b> · borda: <b>"+accEsc(frame.name)+"</b>"+
   " · Torre: andar "+tower.floor+" (recorde "+tower.best+")"+
   " · Campanha: "+Object.keys(campaign.stars).length+"/"+CAMPAIGN_TOTAL+" fases"+
   " · Vitórias PvP: "+account.stats.pvpWins+"</p>"+
   "<p>🎴 Coleção: <b>"+CHARS.filter(c=>account.characters[c.id].owned).length+"/"+CHARS.length+" desbloqueados</b>"+
   " · invocações desde o último exclusivo: <b>"+account.banners.pity+"/40</b> (garantido em "+(40-account.banners.pity)+")"+
   (typeof chestTotal==="function"?" · 🧰 <b>"+chestTotal()+(chestTotal()===1?" baú":" baús")+" para abrir</b>":"")+
   (account.banners.guarantee?" · ⭐ garantia de prioridade ativa":"")+"</p>"+
   "<p>Conta criada em "+accEsc(accDateTime(account.createdAt))+" · salvamento automático neste aparelho"+
   " · versão do save "+account.saveVersion+"</p>"+
   "<p class='acc-id'>ID da conta: "+accEsc(account.accountId)+"</p>"+
   "<div class='acc-actions'>"+
   "<button class='btn primary' id='btnAccEditProfile' type='button'>✎ Editar perfil, título, borda e fundo</button>"+
   "<button class='btn' id='btnAccInventory' type='button'>🎒 Abrir inventário</button>"+
   "<button class='btn' id='btnAccMail' type='button'>📬 Correio"+(mailPendingCount()?" ("+mailPendingCount()+" para coletar)":"")+"</button>"+
   "<button class='btn' id='btnAccSkip' type='button' aria-pressed='"+skipCutscenes+"'>⏩ Pular cutscenes da EX: "+(skipCutscenes?"ligado ✓":"desligado")+"</button></div>"+
   "<p>Com <b>pular cutscenes</b> ligado, nenhuma cutscene da EX (vídeo ou arte) nem do ★★★ toca — o dano entra direto. É o mesmo botão <b>Pular EX</b> da barra da batalha, e a escolha fica salva na conta.</p></div>"+
   "<div class='acc-card'><h3>Apagar conta</h3>"+
   "<p>Apaga deste aparelho: perfil, moedas, inventário, personagens, time, progresso da Torre e da campanha. "+
   "O código de acesso do PvP não é apagado. Depois de apagar, uma conta nova é criada com o bônus de boas-vindas.</p>"+
   "<div class='acc-actions'><button class='btn danger' id='btnDeleteAccount' type='button'>Apagar minha conta deste aparelho</button></div>"+
   "<div class='acc-msg' id='deleteMsg' role='status' aria-live='polite'></div></div>"+
   "<details class='test-panel' id='testPanel'"+(keepTestOpen?" open":"")+">"+
   "<summary>🧪 Painel de teste (beta) — experimentar a economia</summary>"+
   "<p style='font-size:12.5px;color:var(--dim);line-height:1.5;margin:8px 0 0'>Só no aplicativo de teste. Tudo que você conceder aqui entra no histórico de moedas marcado como teste.</p>"+
   "<p style='font-size:12.5px;color:var(--dim);line-height:1.5;margin:8px 0 0'>Coleção agora: <b>"+
   CHARS.filter(c=>account.characters[c.id].owned).length+"/"+CHARS.length+" desbloqueados</b> · pity <b>"+
   account.banners.pity+"/40</b>"+(account.banners.guarantee?" · ⭐ garantia ativa":" · sem garantia")+
   (BETA_TODOS_LIBERADOS?". No beta fechado todos já vêm liberados; trancar de novo está desativado enquanto a chave estiver ligada.":". Trancar de novo volta à coleção inicial sem apagar moedas nem upgrades.")+"</p>"+
   "<div class='test-grid'>"+
   "<button class='btn' type='button' data-test-coins='100'>+100 moedas (teste)</button>"+
   "<button class='btn' type='button' data-test-coins='900'>+900 moedas (teste)</button>"+
   "<button class='btn' type='button' data-test-coins='1800'>+1.800 moedas (teste)</button>"+
   "<button class='btn' type='button' data-test-spend='100'>Gastar 100 · simular summon (teste)</button>"+
   "<button class='btn' type='button' data-test-powder='po_comum' data-qty='10'>+10 pó comum (teste)</button>"+
   "<button class='btn' type='button' data-test-powder='po_avancado' data-qty='5'>+5 pó avançado (teste)</button>"+
   "<button class='btn' type='button' data-test-powder='fragmentos_po' data-qty='100'>+100 fragmentos de pó (teste)</button>"+
   "<button class='btn' type='button' data-test-daily='1'>Resetar login diário de hoje (teste)</button>"+
   "<button class='btn' type='button' data-test-day-rollover='1'>Simular virada de dia (teste)</button>"+
   "<button class='btn' type='button' data-test-week-rollover='1'>Simular virada de semana (teste)</button>"+
   "<button class='btn' type='button' data-test-complete-daily='1'>Completar missões do dia (teste)</button>"+
   "<button class='btn' type='button' data-test-complete-weekly='1'>Completar missões da semana (teste)</button>"+
   "<button class='btn' type='button' data-test-pvp-mission='1'>Avançar missão semanal de PvP +1 (teste)</button>"+
   "<button class='btn' type='button' data-test-reset-calendar='1'>Resetar calendário de 7 dias (teste)</button>"+
   "<button class='btn' type='button' data-test-chest='comum'>+1 Baú de Seleção Comum (teste)</button>"+
   "<button class='btn' type='button' data-test-chest='raro'>+1 Baú de Seleção Raro (teste)</button>"+
   "<button class='btn' type='button' data-test-chest='supremo'>+1 Baú de Seleção Supremo (teste)</button>"+
   "<button class='btn' type='button' data-test-chest='matPequeno'>+1 Baú Pequeno de Materiais (teste)</button>"+
   "<button class='btn' type='button' data-test-chest='matMaior'>+1 Baú Maior de Materiais (teste)</button>"+
   "<button class='btn' type='button' data-test-chest-reset='1'>Resetar fontes de baú (teste)</button>"+
   "<select id='testFragChar' aria-label='Personagem para os testes de cópia e fragmentos'>"+
   CHARS.map(c=>"<option value='"+c.id+"'>"+accEsc(c.name)+" · "+rarityLabel(c)+"</option>").join("")+"</select>"+
   "<button class='btn' type='button' data-test-copy='1'>Simular cópia do personagem acima (teste)</button>"+
   "<button class='btn' type='button' data-test-maxex='1'>Deixar EX no nível 5 do personagem acima (teste)</button>"+
   "<button class='btn' type='button' data-test-frag='10'>+10 fragmentos do personagem acima (teste)</button>"+
   "<button class='btn' type='button' data-test-unlock-all='1'>Desbloquear todos os personagens (teste)</button>"+
   (BETA_TODOS_LIBERADOS
     ?"<button class='btn' type='button' data-test-relock='1' disabled title='Desativado: no beta fechado todos os personagens ficam liberados'>Trancar exclusivos — desativado no beta</button>"
     :"<button class='btn' type='button' data-test-relock='1'>Trancar exclusivos de novo (teste)</button>")+
   "<button class='btn' type='button' data-test-pity='29'>Pity em 29 · soft pity no próximo (teste)</button>"+
   "<button class='btn' type='button' data-test-pity='39'>Pity em 39 · próximo summon garantido (teste)</button>"+
   "<button class='btn' type='button' data-test-pity-reset='1'>Zerar pity e garantia (teste)</button>"+
   "<button class='btn' type='button' data-test-guarantee='1'>Ativar garantia de prioridade (teste)</button>"+
   "<button class='btn"+(_testResetArmed?" armed":"")+"' type='button' data-test-reset-upg='1'>"+
   (_testResetArmed?"Confirmar: zerar upgrades e dupes de todos (teste)":"Zerar upgrades e dupes de todos (teste)")+"</button>"+
   "</div><div class='acc-msg' id='testMsg' role='status' aria-live='polite'></div></details>";
  _deleteArmed=false;
  const rerender=msg=>renderAccount({testOpen:$("testPanel")&&$("testPanel").open});
  $("btnAccEditProfile").addEventListener("click",()=>openProfileEditor("name"));
  $("btnAccInventory").addEventListener("click",showInventory);
  $("btnAccMail").addEventListener("click",showMail);
  $("btnAccSkip").addEventListener("click",()=>{
    skipCutscenes=!skipCutscenes;
    account.settings.skipCutscenes=skipCutscenes;
    persistAccount();applySkipCutscenesUI();renderAccount(keep);
  });
  $("btnDeleteAccount").addEventListener("click",()=>{
    const btn=$("btnDeleteAccount"),msg=$("deleteMsg");
    if(!_deleteArmed){
      _deleteArmed=true;btn.classList.add("armed");
      btn.textContent="Tem certeza? Toque de novo para apagar tudo";
      msg.textContent="Isso apaga perfil, moedas, inventário, Torre, campanha e time deste aparelho. Não tem volta.";
      return;
    }
    deleteAccount();
  });
  document.querySelectorAll("[data-test-coins]").forEach(b=>b.addEventListener("click",()=>{
    const n=Number(b.dataset.testCoins);
    addCoins(n,"Teste (beta): concessão de moedas");
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 +"+accFmt(n)+" moedas de teste. Saldo: 🪙 "+accFmt(account.wallet.coins);
  }));
  document.querySelectorAll("[data-test-spend]").forEach(b=>b.addEventListener("click",()=>{
    const n=Number(b.dataset.testSpend);
    const ok=addCoins(-n,"Teste (beta): summon simulado");
    rerender();
    const m=$("testMsg");if(m)m.textContent=ok
      ?"🧪 Summon simulado: −"+accFmt(n)+" moedas. Saldo: 🪙 "+accFmt(account.wallet.coins)
      :"⚠ Moedas insuficientes para simular o summon.";
  }));
  document.querySelectorAll("[data-test-powder]").forEach(b=>b.addEventListener("click",()=>{
    const id=b.dataset.testPowder,n=Number(b.dataset.qty)||0;
    grantItem(id,n);rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 "+itemQtyText(id,n)+" de teste (saldo: "+
      accFmt(account.inventory.items[id])+"). Veja no inventário.";
  }));
  document.querySelectorAll("[data-test-daily]").forEach(b=>b.addEventListener("click",()=>{
    account.wallet.lastDailyClaim=null;persistAccount();renderAccountHome();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Login diário resetado: já pode coletar de novo na página inicial ou no inventário.";
  }));
  document.querySelectorAll("[data-test-day-rollover]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof simulateDayRollover==="function")simulateDayRollover();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Virada de dia simulada: missões diárias resetadas, login/calendário/recompensa da Torre disponíveis de novo e teto do PvP zerado. Moedas e progresso ficaram intactos (saldo: 🪙 "+accFmt(account.wallet.coins)+").";
  }));
  document.querySelectorAll("[data-test-week-rollover]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof simulateWeekRollover==="function")simulateWeekRollover();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Virada de semana simulada: missões semanais resetadas (como na segunda-feira). Moedas intactas (saldo: 🪙 "+accFmt(account.wallet.coins)+").";
  }));
  document.querySelectorAll("[data-test-complete-daily]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof completeDailyMissionsTest==="function")completeDailyMissionsTest();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Missões do dia completas (teste): abra Missões e colete cada uma + o bônus de 200.";
  }));
  document.querySelectorAll("[data-test-complete-weekly]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof completeWeeklyMissionsTest==="function")completeWeeklyMissionsTest();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Missões da semana completas (teste): abra Missões e colete as 5 (1.800 moedas no total).";
  }));
  document.querySelectorAll("[data-test-pvp-mission]").forEach(b=>b.addEventListener("click",()=>{
    const n=typeof advancePvpMissionTest==="function"?advancePvpMissionTest():0;
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Missão semanal de PvP avançada (teste): "+n+"/3 partidas.";
  }));
  document.querySelectorAll("[data-test-reset-calendar]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof resetCalendarTest==="function")resetCalendarTest();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Calendário de 7 dias resetado (teste): dia 1 já pode ser coletado em Missões.";
  }));
  document.querySelectorAll("[data-test-chest]").forEach(b=>b.addEventListener("click",()=>{
    const type=b.dataset.testChest;
    const n=typeof grantChestTest==="function"?grantChestTest(type):0;
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 +1 "+(typeof CHEST_DEFS!=="undefined"?CHEST_DEFS[type].name:type)+
      " de teste (estoque: "+n+"). Abra na tela Baús.";
  }));
  document.querySelectorAll("[data-test-chest-reset]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof resetChestSourcesTest==="function")resetChestSourcesTest();
    rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Fontes de baú resetadas (teste): concluir capítulo, alcançar andar de baú e coletar o dia 7 voltam a pagar baú. Baús guardados e histórico ficaram intactos.";
  }));
  document.querySelectorAll("[data-test-frag]").forEach(b=>b.addEventListener("click",()=>{
    const id=$("testFragChar").value,n=Number(b.dataset.testFrag);
    addFragments(id,n);rerender();
    const sel=$("testFragChar");if(sel)sel.value=id;
    const m=$("testMsg");if(m)m.textContent="🧪 +"+n+" fragmentos de "+byId[id].name+
      " (total "+accFmt(account.characters[id].fragments)+").";
  }));
  document.querySelectorAll("[data-test-copy]").forEach(b=>b.addEventListener("click",()=>{
    const id=$("testFragChar").value;
    const r=receiveCopy(id);rerender();
    const sel=$("testFragChar");if(sel)sel.value=id;
    const m=$("testMsg");if(m)m.textContent="🧪 "+copyResultText(r);
  }));
  document.querySelectorAll("[data-test-maxex]").forEach(b=>b.addEventListener("click",()=>{
    const id=$("testFragChar").value;
    account.characters[id].owned=true;
    account.characters[id].upgrades.ex=5;
    persistAccount();renderAccountHome();rerender();
    const sel=$("testFragChar");if(sel)sel.value=id;
    const m=$("testMsg");if(m)m.textContent="🧪 EX de "+byId[id].name+
      " no nível 5 (teste). Simule uma cópia dele para ver a conversão do excedente.";
  }));
  document.querySelectorAll("[data-test-unlock-all]").forEach(b=>b.addEventListener("click",()=>{
    CHARS.forEach(c=>{account.characters[c.id].owned=true});
    account.banners.campaignUnlocks={ayra:true,apaoka:true};
    persistAccount();renderAccountHome();renderSelect();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Todos os "+CHARS.length+" personagens desbloqueados (teste).";
  }));
  document.querySelectorAll("[data-test-relock]").forEach(b=>b.addEventListener("click",()=>{
    if(BETA_TODOS_LIBERADOS){
      /* beta com tudo liberado: relock não tranca ninguém */
      CHARS.forEach(c=>{account.characters[c.id].owned=true});
      account.banners.campaignUnlocks={ayra:true,apaoka:true};
      persistAccount();renderAccountHome();renderSelect();rerender();
      const m=$("testMsg");if(m)m.textContent="🧪 No beta fechado todos os "+CHARS.length+
        " personagens ficam liberados — nada foi trancado.";
      return;
    }
    CHARS.forEach(c=>{if(rarityOf(c)!=="padrao")account.characters[c.id].owned=false});
    account.banners.campaignUnlocks={ayra:false,apaoka:false};
    const removed=enforceTeamUnlocked(false);
    persistAccount();renderAccountHome();renderSelect();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Exclusivos trancados de novo: coleção inicial com os 16 padrão"+
      (removed.length?" · time ajustado (saiu: "+removed.map(id=>byId[id].name).join(", ")+", entrou padrão no lugar)":"")+
      ". Moedas e upgrades ficaram intactos.";
  }));
  document.querySelectorAll("[data-test-pity]").forEach(b=>b.addEventListener("click",()=>{
    account.banners.pity=Number(b.dataset.testPity)||0;
    persistAccount();renderAccountHome();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Pity em "+account.banners.pity+"/40 (teste): "+
      (account.banners.pity>=39?"o próximo summon é garantido exclusivo do banner."
        :"o próximo summon já entra no soft pity (7,5% de exclusivo).");
  }));
  document.querySelectorAll("[data-test-pity-reset]").forEach(b=>b.addEventListener("click",()=>{
    account.banners.pity=0;account.banners.guarantee=false;
    persistAccount();renderAccountHome();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Pity e garantia zerados (teste).";
  }));
  document.querySelectorAll("[data-test-guarantee]").forEach(b=>b.addEventListener("click",()=>{
    account.banners.guarantee=true;
    persistAccount();renderAccountHome();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Garantia de prioridade ativa (teste): o próximo exclusivo será a prioridade marcada no banner em que ele sair.";
  }));
  document.querySelectorAll("[data-test-reset-upg]").forEach(b=>b.addEventListener("click",()=>{
    if(!_testResetArmed){
      _testResetArmed=true;rerender();
      const m=$("testMsg");if(m)m.textContent="🧪 Toque de novo para zerar upgrades (todos no nível 1) e dupes de todos os personagens.";
      return;
    }
    _testResetArmed=false;
    CHARS.forEach(c=>{
      account.characters[c.id].upgrades={h1:1,passive:1,ex:1};
      account.characters[c.id].dupes=0;
    });
    persistAccount();renderAccountHome();rerender();
    const m=$("testMsg");if(m)m.textContent="🧪 Upgrades e dupes zerados: todos no nível 1, prontos para retestar.";
  }));
}
function deleteAccount(){
  try{
    localStorage.removeItem(ACCOUNT_KEY);
    localStorage.removeItem(TOWER_SAVE_KEY);
    localStorage.removeItem(CAMPAIGN_SAVE_KEY);
    localStorage.removeItem(FORM_SAVE_KEY);
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(ELEM_SAVE_KEY);elemEdits={};
  }catch(e){}
  tower={floor:1,best:1,wins:0,enemyIds:null,teamName:null,teamDesc:null,rules:[],lastTeam:null,lastRules:[]};
  campaign={v:2,unlocked:0,sel:0,stars:{},axe:0,rewards:[],equipped:null};
  formationFront=2;teamSlots=[null,null,null,null,null];selected=[];activeSlot=null;
  _profile={name:"Jeferson",photo:"",avatarCharId:null,titleId:null,frameId:"padrao",bgId:null,
    bio:"",age:null,gender:"",santo:"",orunko:""};
  account=null;window.__accReady=false;_welcomeJustGranted=false;
  applyCosmetic();
  createAccountFromGame();
  renderCampaignPanel();renderTowerPanel();renderPvpPanel();renderSelect();
  applyProfile();
  showHome();
  accToast("Conta apagada. Conta nova criada: +"+accFmt(WELCOME_COINS)+" moedas 🎁");
  _welcomeJustGranted=false;
}
/* ===== JORNADA DO AXÉ · FASE 3 (banners temáticos + coleção trancada) =====
   Decisões do Jeferson (2026-12-25): sem banner padrão — os 16 padrão
   vêm dentro de todos os banners temáticos; banner pode ter vários
   exclusivos (Povo da Rua é um só, Èṣùs e Pombagiras juntos, 6);
   jogador marca um exclusivo como prioridade/rate-up; contador de
   summons até o garantido sempre visível; qualquer raridade alta que
   sair é sempre exclusivo daquele banner. AYRÁ INTILÉ e Apáòká não
   têm banner: desbloqueiam na campanha, vencendo o chefão que é o
   próprio personagem. Na grade, exclusivo não obtido aparece com o
   retrato apagado e só entra no time depois de obtido; os 16 padrão
   já vêm com uma cópia desbloqueada para começar o progresso.
   Sorteio: 1,5% de exclusivo por summon; soft pity a partir do 30º
   summon sem exclusivo, +6 pontos percentuais por summon (30º: 7,5%,
   31º: 13,5%, 32º: 19,5%, 33º: 25,5%, 34º: 31,5%, 35º: 37,5%,
   36º: 43,5%, 37º: 49,5%, 38º: 55,5%, 39º: 61,5%) e o 40º é
   garantido. Saindo exclusivo: 50% é a prioridade marcada, os outros
   50% divididos igualmente entre os demais (banner de 3: 25% cada;
   Povo da Rua: 10% cada um dos outros 5). Perdeu a prioridade, o
   próximo exclusivo é garantido ser a prioridade marcada naquele
   momento (garantia na conta, vale trocando de banner). Pity único e
   compartilhado entre banners, zera ao sair qualquer exclusivo.
   Não saindo exclusivo, vem um dos 16 padrão, sorteado igualmente.
   Cada cópia passa por receiveCopy (novo desbloqueia, repetido vira
   dupe, EX no máximo converte). */
const BANNERS=[
 {id:"guerreiros-brancos",name:"Guerreiros Brancos",ico:"🛡",color:"#dfe8f2",
  desc:"Oxoguian, Jagun e Ògúnjá, o trio branco: ATQ e DEF sobem a cada um vivo, e Jagun cura e limpa os debuffs do grupo.",
  exclusives:["oxoguian","jagun","ogunja"]},
 {id:"familia-real",name:"Família Real",ico:"👑",color:"#f0c35e",
  desc:"Ọ̀ṣun Ìpọ̀ndá, Ọ̀ṣọ́ọ̀sì Ìbualámo e Lógun Ẹ̀dẹ Príncipe: crítico altíssimo que acumula até acertar, escudo inicial e menos dano recebido.",
  exclusives:["oxumiponda","oxossiibualamo","logunprincipe"]},
 {id:"orixas-da-criacao",name:"Orixás da Criação",ico:"🤍",color:"#f2ead8",
  desc:"Nàná Ìbìrí, Oxolufan e Èṣù Ònà, de roupas brancas: imunes a debuff, devolvem o que recebem e seguram qualquer burst.",
  exclusives:["nanaibiri","oxolufan","esuona"]},
 {id:"fogo-vivo",name:"Fogo Vivo",ico:"🔥",color:"#ff6a26",
  desc:"Ṣàngó Aganjú, Ọya — Raio de Fogo e Èṣù Iná, o trio do fogo: os ataques incendeiam, o dano em quem está queimando sobe e a queimadura dura mais.",
  exclusives:["xangoaganju","oyaraiofogo","esuina"]},
 {id:"povo-da-rua",name:"Povo da Rua",ico:"🌙",color:"#c81f3a",
  desc:"A Companhia de Èṣù num banner só, Èṣùs e Pombagiras juntos: Tranca Rua, Tiriri, Marabô, Maria Padilha, Maria Mulambo e Sete Saias sacrificam aliado por dano extra, com vampirismo de rua.",
  exclusives:["trancarua","tiriri","marabo","padilha","mulambo","setesaias"]}
];
/* Ọ̀rúnmìlà e Ìyámi NÃO ficam em banner (decisão do Jeferson,
   2026-12-25): o banner Destino e Noite foi removido. Os dois
   continuam no elenco, raridade alta, trancados até obter, e só
   vêm no Baú de Seleção Supremo (acesso total às 22 raridades
   altas). Quem já obteve os dois pelo banner no teste mantém os
   personagens; pity/garantia acumulados continuam valendo nos
   outros banners (o contador é da conta, não do banner).
   SUPREME_ONLY_IDS fica junto da raridade, mais acima no arquivo. */
const STANDARD_IDS=CHARS.filter(c=>rarityOf(c)==="padrao").map(c=>c.id);
/* Chefões de desbloqueio: AYRÁ INTILÉ no capítulo 2 (Guerreiros,
   guarda branca/Oxalá — ele já era o chefão de lá) e Apáòká no
   capítulo 3 (Águas e Família Real — suporte dos caçadores, lidera
   o time do chefão). idx = última fase do capítulo. */
const CAMPAIGN_UNLOCKS=[{charId:"ayra",ch:1},{charId:"apaoka",ch:2}].map(u=>{
  let base=0;for(let i=0;i<u.ch;i++)base+=CAMPAIGN[i].stages.length;
  return {charId:u.charId,ch:u.ch,idx:base+CAMPAIGN[u.ch].stages.length-1};
});
function isUnlocked(charId){
  if(!window.__accReady||!account)return true; /* antes da conta carregar, nada tranca */
  const st=account.characters[charId];
  return !st||!!st.owned;
}
function bannerOfChar(charId){return BANNERS.find(b=>b.exclusives.includes(charId))||null}
function unlockHowText(charId){
  if(BETA_TODOS_LIBERADOS)return "Liberado no beta fechado — todos os 50 estão na sua coleção";
  if(SUPREME_ONLY_IDS.includes(charId))return "Só no Baú de Seleção Supremo";
  const b=bannerOfChar(charId);
  if(b)return "Invocação no banner "+b.name+" ou Baú de Seleção Raro";
  if(byId[charId]&&isFolclore(byId[charId]))return "Folclore Brasileiro — entrada no banner/recompensa ainda em definição; no beta fechado já está liberado";
  const u=CAMPAIGN_UNLOCKS.find(x=>x.charId===charId);
  if(u)return "Vença o chefão do capítulo "+(u.ch+1)+" da campanha (fase "+campLabel(u.idx)+") ou Baú de Seleção Supremo";
  return "Personagem padrão, já desbloqueado";
}
function unlockedPool(){return CHARS.filter(c=>isUnlocked(c.id))}
/* Time salvo com personagem que ficou trancado (migração,
   trancar de novo no teste): troca automaticamente por padrão
   equivalente (a versão base, quando der) nos mesmos espaços, para
   nenhuma batalha quebrar, e avisa na tela. */
function enforceTeamUnlocked(notify){
  if(!window.__accReady||!account)return [];
  const removed=[],used=new Set();
  teamSlots=teamSlots.map(id=>{
    if(!id)return null;
    if(isUnlocked(id)){used.add(baseOf(id));return id}
    removed.push(id);return null;
  });
  if(removed.length){
    let need=removed.length;
    const candidates=CHARS.filter(c=>rarityOf(c)==="padrao"&&!used.has(baseOf(c)))
      .map(c=>c.id);
    removed.forEach(id=>{ /* equivalente primeiro: variante -> versão base */
      const i=candidates.indexOf(baseOf(id));
      if(i>0){candidates.splice(i,1);candidates.unshift(baseOf(id))}
    });
    for(let i=0;i<5&&need>0;i++){
      if(teamSlots[i])continue;
      const cand=candidates.find(id=>!used.has(baseOf(id)));
      if(cand){teamSlots[i]=cand;used.add(baseOf(cand));need--}
    }
    selected=teamSlots.filter(Boolean);
    saveFormation();
    if(notify)setTimeout(()=>accToast("🔒 "+removed.map(id=>byId[id].name).join(", ")+
      " ainda está trancado — troquei por personagem padrão no seu time para ele continuar jogável."),650);
  }
  return removed;
}
/* Trava final do time do jogador (batalha livre, campanha, Torre e
   PvP): mesmo orixá uma vez só e só personagem desbloqueado. O time
   inimigo da campanha/Torre continua podendo usar qualquer um. */
function sanitizePlayerTeam(ids){
  const clean=sanitizeTeam(ids);
  if(!window.__accReady||!account)return clean;
  if(clean.every(id=>isUnlocked(id)))return clean;
  const used=new Set(clean.filter(id=>isUnlocked(id)).map(id=>baseOf(id)));
  const candidates=shuffle(CHARS.filter(c=>rarityOf(c)==="padrao"&&isUnlocked(c.id)))
    .concat(shuffle(CHARS.filter(c=>rarityOf(c)!=="padrao"&&isUnlocked(c.id))));
  return clean.map(id=>{
    if(isUnlocked(id))return id;
    const cand=candidates.find(c=>!used.has(baseOf(c.id)));
    if(cand){used.add(baseOf(cand.id));return cand.id}
    return id;
  });
}
function campaignUnlockInfo(sel){
  const u=CAMPAIGN_UNLOCKS.find(x=>x.idx===sel.idx);
  if(!u)return null;
  return {charId:u.charId,name:byId[u.charId].name,owned:isUnlocked(u.charId)};
}
/* Venceu o chefão que é o próprio personagem: desbloqueia uma vez só.
   Vencer de novo com ele já na coleção não duplica nem paga de novo. */
function campaignUnlockFor(info){
  if(!account||!info)return null;
  const u=CAMPAIGN_UNLOCKS.find(x=>x.idx===info.idx);
  if(!u)return null;
  const st=account.characters[u.charId];
  const newly=!st.owned;
  st.owned=true;st.betaCopy=false; /* venceu o chefão: conquista de verdade */
  account.banners.campaignUnlocks[u.charId]=true;
  persistAccount();renderAccountHome();
  return {charId:u.charId,newly};
}
/* ---------- sorteio ---------- */
function summonExclusiveChance(pity){
  const n=pity+1; /* número deste summon desde o último exclusivo */
  if(n>=40)return 100;
  if(n>=30)return 1.5+6*(n-29); /* soft pity: +6 p.p. por summon a partir do 30º */
  return 1.5;
}
function copyOutcomeLabel(type){
  return type==="novo"?"✨ Novo!":type==="dupe"?"👥 Dupe +1"
    :type==="po_avancado"?"+1 pó avançado":"+10 fragmentos";
}
function rollSummon(banner){
  const st=account.banners,priority=st.priority[banner.id];
  let charId,exclusive=false,isPriority=false;
  if(Math.random()*100<summonExclusiveChance(st.pity)){
    exclusive=true;
    if(st.guarantee||Math.random()<0.5)charId=priority;
    else{
      const others=banner.exclusives.filter(id=>id!==priority);
      charId=others[Math.floor(Math.random()*others.length)];
    }
    isPriority=charId===priority;
    st.pity=0;
    st.guarantee=!isPriority; /* perdeu a prioridade: próximo exclusivo é ela */
  }else{
    charId=STANDARD_IDS[Math.floor(Math.random()*STANDARD_IDS.length)];
    st.pity=Math.min(39,st.pity+1);
  }
  const copy=receiveCopy(charId);
  return {charId,exclusive,priority:isPriority,copyType:copy?copy.type:"dupe"};
}
/* Pagamento do summon: bilhete primeiro (1 bilhete = 1 summon em
   qualquer banner), moeda completa o que faltar. No x10, cada
   summon que falta sai pelo preço do pacote (900/10 = 90 moedas):
   com 3 bilhetes, o x10 usa 3 bilhetes + 630 moedas. Pity e
   garantia contam igual, pagando com bilhete ou com moeda. */
function summonPayment(count){
  const ticketsHave=account?accInt(account.inventory.items.bilhete_summon,0):0;
  const tickets=Math.min(ticketsHave,count);
  const missing=count-tickets;
  const coins=missing===0?0:(count===10?missing*(SUMMON10_PRICE/10):SUMMON_PRICE);
  return {tickets,coins,
    can:!!account&&account.wallet.coins>=coins,
    label:(tickets?"🎟️ "+tickets+(tickets===1?" bilhete":" bilhetes"):"")+
      (tickets&&coins?" + ":"")+(coins?"🪙 "+accFmt(coins):"")};
}
function doSummon(bannerId,count){
  const banner=BANNERS.find(b=>b.id===bannerId);
  if(!account||!banner||![1,10].includes(count))return null;
  const pay=summonPayment(count);
  if(!pay.can)return null;
  if(pay.tickets)account.inventory.items.bilhete_summon-=pay.tickets;
  if(pay.coins&&!addCoins(-pay.coins,"Invocação x"+count+" — banner "+banner.name+
    (pay.tickets?" ("+pay.tickets+" bilhete(s) + moedas)":""))){
    if(pay.tickets)account.inventory.items.bilhete_summon+=pay.tickets;
    return null;
  }
  const cost=pay.coins;
  const results=[];
  for(let i=0;i<count;i++)results.push(rollSummon(banner));
  account.banners.history.unshift({
    at:new Date().toISOString(),banner:banner.id,bannerName:banner.name,
    count,cost,tickets:pay.tickets,
    summary:results.map(r=>byId[r.charId].name+" ("+copyOutcomeLabel(r.copyType)+")").join(", "),
    results:results.map(r=>({charId:r.charId,type:r.copyType,
      exclusive:r.exclusive,priority:r.priority}))});
  account.banners.history=account.banners.history.slice(0,50);
  persistAccount();renderAccountHome();
  /* Fase 4: summon avança a missão diária e a semanal de summons */
  if(typeof missionProgress==="function")missionProgress("summon",count);
  results.payment=pay;
  return results;
}
/* ---------- tela de banners ---------- */
let _bannerSel="guerreiros-brancos",_summonArmed=0;
function showBanners(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  _summonArmed=0;
  renderBanners();
  $("bannerScreen").classList.remove("hidden");window.scrollTo(0,0);
}
function renderBanners(){
  if(!account)return;
  const banner=BANNERS.find(b=>b.id===_bannerSel)||BANNERS[0];
  const st=account.banners,priority=st.priority[banner.id];
  const coins=account.wallet.coins;
  const othersPct=50/(banner.exclusives.length-1);
  const fmtPct=v=>String(Math.round(v*10)/10).replace(".",",")+"%";
  const ticketsHave=accInt(account.inventory.items.bilhete_summon,0);
  const summonBtn=count=>{
    const pay=summonPayment(count),can=pay.can,armed=_summonArmed===count;
    return "<button class='btn primary"+(armed?" armed":"")+"' type='button' data-summon='"+count+"'"+(can?"":" disabled")+">"+
      (armed?"Confirmar invocação x"+count+" por "+pay.label+"? Depois: 🎟️ "+accFmt(ticketsHave-pay.tickets)+" · 🪙 "+accFmt(coins-pay.coins)
        :"🎴 Invocar x"+count+" · "+pay.label+(can?"":" (faltam 🪙 "+accFmt(pay.coins-coins)+")"))+"</button>";
  };
  $("bannerBody").innerHTML=
   "<div class='acc-card'><div class='banner-wallet'>"+
   "<span class='coin-pill' aria-label='Saldo de moedas'><span class='coin-ico' aria-hidden='true'>🪙</span>"+accFmt(coins)+"<small>moedas</small></span>"+
   "<span class='ticket-pill' aria-label='Saldo de bilhetes de invocação'><span aria-hidden='true'>🎟️</span>"+accFmt(ticketsHave)+"<small>bilhetes</small></span>"+
   "<span class='rarity-chip alta'>Coleção: "+CHARS.filter(c=>isUnlocked(c.id)).length+"/"+CHARS.length+" desbloqueados</span></div>"+
   "<div class='pity-box' role='status' aria-live='polite'>"+
   "<div class='pity-main'>Invocações desde o último exclusivo: <b>"+st.pity+"/40</b> — garantido em <b>"+(40-st.pity)+"</b></div>"+
   "<div class='pity-bar' aria-hidden='true'><i style='width:"+Math.round(st.pity/40*100)+"%'></i></div>"+
   (st.guarantee?"<div class='pity-guarantee'>⭐ Garantia ativa: o próximo exclusivo será a prioridade marcada no banner em que ele sair.</div>":"")+
   "<div style='font-size:12.5px;color:var(--dim);margin-top:6px'>O contador é único e compartilhado entre todos os banners — trocar de banner não perde o progresso.</div>"+
   (BETA_TODOS_LIBERADOS?"<div style='font-size:12.5px;color:#c9f2d2;margin-top:6px'>🎁 Beta fechado: todos os 50 já estão liberados — a invocação agora serve para pegar dupe e upar a EX (ou conversão, com a EX no máximo).</div>":"")+
   "</div>"+
   "<div class='banner-tabs' role='tablist' aria-label='Banners temáticos'>"+
   BANNERS.map(b=>"<button type='button' class='banner-tab"+(b.id===banner.id?" on":"")+"' data-banner-tab='"+b.id+"' role='tab' aria-selected='"+(b.id===banner.id)+"'>"+
     b.ico+" "+accEsc(b.name)+"<small>"+b.exclusives.length+" exclusivos · "+
     b.exclusives.filter(id=>isUnlocked(id)).length+" na coleção</small></button>").join("")+
   "</div>"+
   "<div class='banner-hero' style='--banner-c:"+banner.color+"'>"+
   "<div class='banner-hero-arts'>"+
   banner.exclusives.map(id=>"<span class='"+(isUnlocked(id)?"":"locked-art")+"' data-portrait-info='"+id+"' title='Toque para ver as informações de "+accEsc(byId[id].name)+"' style='"+selArtStyle(byId[id])+"'></span>").join("")+"</div>"+
   "<div class='banner-hero-txt'><h3>"+banner.ico+" "+accEsc(banner.name)+"</h3><p>"+banner.desc+"</p>"+
   "<p>Prioridade marcada: <b>⭐ "+accEsc(byId[priority].name)+"</b> — toque no nome de um exclusivo abaixo para trocar a prioridade deste banner; toque no retrato dele para abrir as informações.</p></div></div>"+
   "<div class='banner-excl-grid'"+(banner.exclusives.length===2?" style='grid-template-columns:repeat(2,1fr)'":"")+">"+
   banner.exclusives.map(id=>{
     const c=byId[id],owned=isUnlocked(id),isPrio=id===priority;
     return "<button type='button' class='banner-excl"+(owned?"":" locked")+(isPrio?" priority":"")+
      "' data-banner-priority='"+id+"' aria-pressed='"+isPrio+"' aria-label='"+accEsc(c.name)+
      ", exclusivo do banner "+accEsc(banner.name)+(owned?", na coleção":", ainda não obtido")+
      (isPrio?", prioridade marcada":". Toque para marcar como prioridade")+"'>"+
      "<span class='be-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='display:block;"+selArtStyle(c)+"'></span>"+
      (isPrio?"<span class='be-priority-badge'>⭐ Prioridade</span>":"")+
      (owned?"":"<span class='be-lock-badge' aria-hidden='true'>🔒</span>")+
      "<span class='be-meta'><span class='be-name'>"+accEsc(c.name)+"</span>"+
      "<span class='be-sub' style='display:block'>Raridade alta · "+(owned?"✓ Na coleção":"🔒 Ainda não obtido")+
      "<br>"+(isPrio?"50% quando sair exclusivo":"Toque para priorizar")+"</span></span></button>";
   }).join("")+
   "</div>"+
   "<div class='summon-actions'>"+summonBtn(1)+summonBtn(10)+"</div>"+
   (_summonArmed?"<p class='banner-rates' style='text-align:center'>Toque de novo no mesmo botão para confirmar o gasto, ou toque em outro banner/prioridade para cancelar.</p>":"")+
   "<p class='banner-rates'><b>Pagamento:</b> o <b>bilhete de invocação</b> é gasto antes das moedas — <b>1 bilhete = 1 invocação</b> em qualquer banner. "+
   "No x10, os bilhetes que você tiver entram primeiro e as moedas completam o resto a <b>90 por invocação</b> (ex.: 3 bilhetes + 630 moedas). "+
   "Sem bilhete, x1 custa <b>🪙 100</b> e x10 custa <b>🪙 900</b>. <b>Pity e garantia contam igual</b>, pagando com bilhete ou com moeda.</p>"+
   "<p class='banner-rates'><b>Como funciona:</b> cada invocação tem <b>1,5%</b> de chance de exclusivo deste banner. "+
   "A partir da <b>30ª invocação</b> sem exclusivo a chance sobe <b>+6 pontos percentuais por invocação</b> "+
   "(7,5% no 30º, 13,5% no 31º … 61,5% no 39º) e o <b>40º é garantido</b>. "+
   "Saindo exclusivo, <b>50%</b> é a prioridade marcada e os outros 50% se dividem igualmente entre os demais ("+fmtPct(othersPct)+" cada neste banner). "+
   "Se sair um exclusivo que não é a prioridade, o <b>próximo exclusivo é garantido ser a prioridade</b> marcada naquele momento, mesmo trocando de banner. "+
   "Não saindo exclusivo, vem um dos <b>16 padrão</b>. Cópia repetida vira <b>dupe</b>; com a EX no máximo, vira "+
   "<b>+10 fragmentos</b> (padrão) ou <b>+1 pó avançado</b> (raridade alta). "+
   (BETA_TODOS_LIBERADOS
     ?"<b>AYRÁ INTILÉ</b>, <b>Apáòká</b>, <b>Ọ̀rúnmìlà</b> e <b>Ìyámi</b> não estão em banner nenhum — e no <b>beta fechado</b> já estão liberados, como todos os 50. "+
      "Cópia que sair aqui vira dupe (ou conversão, com a EX no máximo), para upar a EX."
     :"<b>AYRÁ INTILÉ</b> e <b>Apáòká</b> não estão em banner nenhum: desbloqueiam vencendo o chefão deles na campanha (capítulos 2 e 3). "+
      "<b>Ọ̀rúnmìlà</b> e <b>Ìyámi</b> também não estão em banner: eles só vêm no <b>Baú de Seleção Supremo</b>.")+
   "</p></div>"+
   "<div class='acc-card'><h3>Histórico de invocações</h3>"+
   (st.history.length
     ?"<ul class='banner-history'>"+st.history.slice(0,10).map(h=>
       "<li><b>"+accEsc(h.bannerName)+"</b> · invocação x"+h.count+" · "+
       (h.tickets?"🎟️ "+accFmt(h.tickets)+(h.cost?" + ":""):"")+(h.cost||!h.tickets?"🪙 "+accFmt(h.cost):"")+" · "+
       accEsc(accDateTime(h.at))+"<br>"+accEsc(h.summary)+"</li>").join("")+"</ul>"
     :"<p>Nenhuma invocação ainda. Seu primeiro exclusivo pode sair a qualquer invocação — e no máximo na 40ª.</p>")+
   "</div>";
  document.querySelectorAll("[data-banner-tab]").forEach(b=>b.addEventListener("click",()=>{
    _bannerSel=b.dataset.bannerTab;_summonArmed=0;renderBanners();
  }));
  document.querySelectorAll("[data-banner-priority]").forEach(b=>b.addEventListener("click",()=>{
    const id=b.dataset.bannerPriority;
    if(account.banners.priority[banner.id]!==id){
      account.banners.priority[banner.id]=id;
      persistAccount();
      accToast("⭐ Prioridade do banner "+banner.name+": "+byId[id].name);
    }
    _summonArmed=0;renderBanners();
  }));
  document.querySelectorAll("[data-summon]").forEach(b=>b.addEventListener("click",()=>{
    const count=Number(b.dataset.summon);
    if(_summonArmed!==count){_summonArmed=count;renderBanners();return}
    _summonArmed=0;
    const results=doSummon(banner.id,count);
    renderBanners();
    /* invocação: intro + final comum/exclusivo, resultado só depois
       (Pular encerra a sequência inteira e mostra o resultado) */
    if(results)playSummonVideo(results.some(r=>r.exclusive))
      .then(()=>showSummonResult(banner,results));
  }));
}
function showSummonResult(banner,results){
  const hasExclusive=results.some(r=>r.exclusive);
  $("summonBox").innerHTML=
   "<h2 id='summonModalTitle'>"+(hasExclusive
     ?"⭐ Exclusivo do banner "+accEsc(banner.name)+"!"
     :"🎴 Resultado da invocação")+"</h2>"+
   "<p>Banner <b>"+accEsc(banner.name)+"</b> · saldo agora: 🪙 <b>"+accFmt(account.wallet.coins)+"</b> · 🎟️ <b>"+accFmt(account.inventory.items.bilhete_summon||0)+" bilhetes</b> · "+
   "invocações desde o último exclusivo: <b>"+account.banners.pity+"/40</b>"+
   (account.banners.guarantee?" · ⭐ garantia de prioridade ativa":"")+"</p>"+
   "<div class='summon-grid"+(results.length===1?" single":"")+"'>"+
   results.map(r=>{
     const c=byId[r.charId];
     return "<div class='summon-card"+(r.exclusive?" exclusive":"")+"'>"+
      "<div class='sc-art' data-portrait-info='"+c.id+"' title='Toque para ver as informações de "+accEsc(c.name)+"' style='"+selArtStyle(c)+"'></div>"+
      (r.priority?"<span class='sc-badge'>⭐ Prioridade</span>"
        :r.exclusive?"<span class='sc-badge'>⭐ Exclusivo</span>":"")+
      "<div class='sc-meta'><div class='sc-name'>"+accEsc(c.name)+"</div>"+
      "<div class='sc-sub'>"+rarityLabel(c)+(r.exclusive?" · exclusivo do banner":"")+"</div>"+
      "<div class='sc-outcome'>"+copyOutcomeLabel(r.copyType)+"</div></div></div>";
   }).join("")+
   "</div>"+
   "<div class='acc-actions'><button class='btn primary' id='btnSummonClose' type='button'>Fechar e voltar ao banner</button></div>";
  $("summonModal").classList.remove("hidden");
  $("btnSummonClose").addEventListener("click",()=>{
    $("summonModal").classList.add("hidden");renderBanners();
  });
}
$("summonModal").addEventListener("click",e=>{
  if(e.target.id==="summonModal"){e.currentTarget.classList.add("hidden");renderBanners()}
});
$("btnOpenBanners").addEventListener("click",showBanners);
/* navegação: banners entram no voltar/menu como inventário e conta;
   ficha aberta por cima fecha primeiro, sem sair da tela de baixo */
const _hideAllBanner=hideAllScreens;
hideAllScreens=function(){_hideAllBanner();$("bannerScreen").classList.add("hidden")};
const _currentScreenBanner=currentScreen;
currentScreen=function(){
  if(!$("detailModal").classList.contains("hidden"))return "detail";
  if(!$("bannerScreen").classList.contains("hidden"))return "banners";
  return _currentScreenBanner();
};
const _goBackBanner=goBack;
goBack=function(){
  if(currentScreen()==="banners"){showHome();return}
  _goBackBanner();
};

/* ===== JORNADA DO AXÉ · FASE 4 (moedas do dia a dia) =====
   Economia aprovada por Jeferson (2026-12-25), números fechados:
   base de 900/dia = login 300 + missões diárias 400 + bônus 200;
   calendário dos 7 primeiros dias somando 4.500 (além das boas-
   vindas de 1.800 e do login diário); campanha 900 por capítulo na
   primeira conclusão (repetir fase não rende moeda); recompensa
   diária da Torre por faixa de recorde (50–400/dia); missões
   semanais somando 1.800; PvP +30 por participar, teto 150/dia.
   AYRÁ INTILÉ (chefão do capítulo 2) e Apáòká (capítulo 3) ficam
   onde estão — repetir os dois como recompensa/dupe em fases mais
   adiante é decisão futura de Jeferson, não entra agora.
   Nada é creditado sem coletar, exceto onde já era assim (moedas de
   primeira vitória da campanha, marco da Torre e participação no
   PvP entram direto e aparecem na tela de resultado/histórico).
   Virada de dia/semana pela data local do aparelho ao abrir/usar o
   jogo; missão de ontem não coletada expira sem pagar. */
const CALENDAR_COINS=[300,400,500,600,700,900,1100]; /* soma 4.500 */
const DAILY_MISSIONS=[
 {id:"win",ico:"🏆",name:"Vencer 1 batalha",target:1,reward:100,
  desc:"Qualquer modo: campanha, Torre, batalha livre ou PvP."},
 {id:"play",ico:"🗺",name:"Jogar 1 fase ou andar",target:1,reward:100,
  desc:"Entrar numa fase da campanha ou num andar da Torre — vencer ou não, contou que jogou."},
 {id:"tower",ico:"🗼",name:"Coletar a recompensa da Torre",target:1,reward:100,
  desc:"A recompensa diária pelo seu recorde de andar, aqui em Missões ou na Torre."},
 {id:"summonUpgrade",ico:"🎴",name:"Invocação ou upgrade",target:1,reward:100,
  desc:"Fazer 1 invocação em qualquer banner ou 1 upgrade de habilidade (H1, passiva ou EX)."}];
const DAILY_BONUS_REWARD=200;
const WEEKLY_MISSIONS=[
 {id:"wins",ico:"🏆",name:"Vencer 10 batalhas",target:10,reward:300,
  desc:"Qualquer modo: campanha, Torre, batalha livre ou PvP."},
 {id:"campaign",ico:"🗺",name:"Vencer 5 fases da campanha",target:5,reward:400,
  desc:"Vitórias em fases do Caminho do Axé, repetir fase também conta."},
 {id:"tower",ico:"🗼",name:"Subir 5 andares da Torre",target:5,reward:400,
  desc:"Vitórias em andares da Torre dos Orixás."},
 {id:"summons",ico:"🎴",name:"Fazer 10 invocações",target:10,reward:300,
  desc:"Invocações em qualquer banner temático (pacote de 10 conta os 10)."},
 {id:"pvp",ico:"🌐",name:"Jogar 3 partidas de PvP",target:3,reward:400,
  desc:"Participar já conta — não precisa vencer."}];
const PVP_PARTICIPATION_COINS=30,PVP_PAID_CAP=5; /* teto 150/dia */
const CAMPAIGN_COIN_STAGE=25,CAMPAIGN_COIN_MARK=50,
      CAMPAIGN_COIN_CHAPTER=200; /* 25x20 fases + 50 nos 4 marcos + 200 do capítulo = 900/capítulo */
const _dateKeyOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"");
function dateKeyAddDays(key,delta){
  const p=String(key).split("-").map(Number);
  return accTodayKey(new Date(p[0],p[1]-1,p[2]+delta));
}
function weekMondayKey(d){
  d=d||new Date();
  const day=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  day.setDate(day.getDate()-((day.getDay()+6)%7)); /* segunda-feira */
  return accTodayKey(day);
}
function freshDailyState(){
  const progress={},claimed={};
  DAILY_MISSIONS.forEach(d=>{progress[d.id]=0;claimed[d.id]=false});
  return {date:accTodayKey(),progress,claimed,bonusClaimed:false};
}
function freshWeeklyState(){
  const progress={},claimed={};
  WEEKLY_MISSIONS.forEach(d=>{progress[d.id]=0;claimed[d.id]=false});
  return {weekKey:weekMondayKey(),progress,claimed,chestClaimed:false};
}
function normalizeRewards(raw,isFase4,starsIn,campIn,bestIn,isFase5,isCamp20){
  const r=(raw&&typeof raw==="object")?raw:{};
  const has=isFase4&&raw&&typeof raw==="object";
  const prog=(defs,src)=>{
    const o={};const s=(src&&typeof src==="object")?src:{};
    defs.forEach(d=>{o[d.id]=accInt(s[d.id],0,d.target)});return o;
  };
  const claimedMap=(defs,src)=>{
    const o={};const s=(src&&typeof src==="object")?src:{};
    defs.forEach(d=>{o[d.id]=!!s[d.id]});return o;
  };
  /* calendário: próximo dia a liberar (1–7; 8 = terminou) */
  const calIn=(r.calendar&&typeof r.calendar==="object")?r.calendar:{};
  const calNext=has?accInt(calIn.next,1,8):1;
  const calendar={next:calNext,
    claimed:CALENDAR_COINS.map((_,i)=>i<calNext-1),
    lastClaimDate:has&&_dateKeyOk(calIn.lastClaimDate)?calIn.lastClaimDate:null};
  const dailyIn=(r.daily&&typeof r.daily==="object")?r.daily:{};
  const daily={date:has&&_dateKeyOk(dailyIn.date)?dailyIn.date:accTodayKey(),
    progress:prog(DAILY_MISSIONS,has?dailyIn.progress:null),
    claimed:claimedMap(DAILY_MISSIONS,has?dailyIn.claimed:null),
    bonusClaimed:has?!!dailyIn.bonusClaimed:false};
  const weeklyIn=(r.weekly&&typeof r.weekly==="object")?r.weekly:{};
  const weekly={weekKey:has&&_dateKeyOk(weeklyIn.weekKey)?weeklyIn.weekKey:weekMondayKey(),
    progress:prog(WEEKLY_MISSIONS,has?weeklyIn.progress:null),
    claimed:claimedMap(WEEKLY_MISSIONS,has?weeklyIn.claimed:null),
    /* Fase 5: Baú Maior da semana — semana já toda coletada antes
       desta fase fica pendente para o correio retroativo */
    chestClaimed:has&&isFase5?!!weeklyIn.chestClaimed:false};
  const tdIn=(r.towerDaily&&typeof r.towerDaily==="object")?r.towerDaily:{};
  const towerDaily={date:has&&_dateKeyOk(tdIn.date)?tdIn.date:null,
    amount:has?accInt(tdIn.amount,0):0,floor:has?accInt(tdIn.floor,0):0};
  /* moedas de campanha já pagas por fase/capítulo */
  const campaignCoins={stages:{},chapters:{}};
  if(has){
    const cc=(r.campaignCoins&&typeof r.campaignCoins==="object")?r.campaignCoins:{};
    const st=(cc.stages&&typeof cc.stages==="object")?cc.stages:{};
    Object.keys(st).forEach(k=>{
      if(!st[k])return;
      /* v8: moeda já paga na fase antiga entra na fase-âncora nova,
         para não pagar de novo; fase nova paga normalmente */
      campaignCoins.stages[isCamp20?String(k).slice(0,10):campOldToNewIdx(k)]=true;
    });
    const ch=(cc.chapters&&typeof cc.chapters==="object")?cc.chapters:{};
    Object.keys(ch).forEach(k=>{if(ch[k])campaignCoins.chapters[String(k).slice(0,10)]=true});
  }
  /* sem registro da Fase 4: fase/capítulo já vencidos ficam como
     moeda pendente para a conferência retroativa do correio */
  const pvpIn=(r.pvpDaily&&typeof r.pvpDaily==="object")?r.pvpDaily:{};
  const pvpDaily={date:has&&_dateKeyOk(pvpIn.date)?pvpIn.date:null,
    paid:has?accInt(pvpIn.paid,0,PVP_PAID_CAP):0};
  const towerMilestoneCoins={};
  if(has){
    const tm=(r.towerMilestoneCoins&&typeof r.towerMilestoneCoins==="object")
      ?r.towerMilestoneCoins:{};
    Object.keys(tm).forEach(k=>{if(tm[k])towerMilestoneCoins[String(k).slice(0,10)]=true});
  }
  /* sem registro: marco da Torre já alcançado fica como moeda
     pendente para a conferência retroativa do correio */
  return {calendar,daily,weekly,towerDaily,campaignCoins,pvpDaily,towerMilestoneCoins};
}
/* virada de dia/semana pela data local: missão que expirou sem
   coletar some sem pagar, mas recompensa já concluída/coletada
   que constar como não entregue vai para o correio antes do
   reset; moedas e progresso permanente nunca são apagados */
let _rewardsRefreshing=false;
function refreshRewards(){
  if(!account||!account.rewards||_rewardsRefreshing)return false;
  _rewardsRefreshing=true;
  let changed=false;
  try{
    const rw=account.rewards,today=accTodayKey(),monday=weekMondayKey();
    if((rw.daily.date<today||rw.weekly.weekKey<monday)&&
       typeof reconcileRetroRewards==="function")
      reconcileRetroRewards({expiredOnly:true});
    if(rw.daily.date<today){rw.daily=freshDailyState();changed=true}
    if(rw.weekly.weekKey<monday){rw.weekly=freshWeeklyState();changed=true}
    if(rw.pvpDaily.date&&rw.pvpDaily.date<today){
      rw.pvpDaily={date:today,paid:0};changed=true;
    }
    if(changed)persistAccount();
  }catch(e){}
  _rewardsRefreshing=false;
  return changed;
}
const dailyMissionComplete=d=>(account.rewards.daily.progress[d.id]||0)>=d.target;
const weeklyMissionComplete=d=>(account.rewards.weekly.progress[d.id]||0)>=d.target;
const dailyBonusComplete=()=>DAILY_MISSIONS.every(dailyMissionComplete);
function calendarAvailable(){
  const cal=account.rewards.calendar;
  return cal.next<=7&&cal.lastClaimDate!==accTodayKey();
}
function towerDailyClaimedToday(){
  return !!account&&!!account.rewards&&account.rewards.towerDaily.date===accTodayKey();
}
function readyRewardsCount(){
  if(!account||!account.rewards)return 0;
  refreshRewards();
  let n=0;
  if(!dailyClaimedToday())n++;
  if(calendarAvailable())n++;
  if(!towerDailyClaimedToday())n++;
  DAILY_MISSIONS.forEach(d=>{
    if(dailyMissionComplete(d)&&!account.rewards.daily.claimed[d.id])n++;
  });
  if(dailyBonusComplete()&&!account.rewards.daily.bonusClaimed)n++;
  WEEKLY_MISSIONS.forEach(d=>{
    if(weeklyMissionComplete(d)&&!account.rewards.weekly.claimed[d.id])n++;
  });
  return n;
}
function renderMissionsHome(){
  if(!account||!account.rewards)return;
  const ready=readyRewardsCount();
  const badge=$("homeMissionsBadge");
  if(badge){
    badge.textContent=ready;
    badge.classList.toggle("hidden",ready===0);
  }
  const prog=$("homeProgMissions");
  if(prog)prog.textContent=ready>0
    ?"🎁 "+ready+(ready===1?" recompensa pronta":" recompensas prontas")+" para coletar · 🪙 "+accFmt(account.wallet.coins)+" moedas"
    :"Nada pronto para coletar · 🪙 "+accFmt(account.wallet.coins)+" moedas";
  const btn=$("btnOpenMissions");
  if(btn)btn.setAttribute("aria-label","Missões e recompensas"+
    (ready>0?": "+ready+(ready===1?" recompensa pronta":" recompensas prontas")+" para coletar":""));
}
/* progresso das missões: retorna os nomes que completaram agora */
function bumpMissionProgress(event,qty){
  if(!account||!account.rewards)return [];
  refreshRewards();
  const rw=account.rewards,newly=[];
  const bonusWas=dailyBonusComplete();
  const addDaily=(id,amt)=>{
    const d=DAILY_MISSIONS.find(x=>x.id===id);if(!d)return;
    const before=rw.daily.progress[id]||0;
    rw.daily.progress[id]=Math.min(d.target,before+(amt||1));
    if(before<d.target&&rw.daily.progress[id]>=d.target&&!rw.daily.claimed[id])
      newly.push(d.name);
  };
  const addWeekly=(id,amt)=>{
    const d=WEEKLY_MISSIONS.find(x=>x.id===id);if(!d)return;
    const before=rw.weekly.progress[id]||0;
    rw.weekly.progress[id]=Math.min(d.target,before+(amt||1));
    if(before<d.target&&rw.weekly.progress[id]>=d.target&&!rw.weekly.claimed[id])
      newly.push(d.name+" (semanal)");
  };
  if(event==="win"){addDaily("win");addWeekly("wins")}
  else if(event==="play")addDaily("play");
  else if(event==="campaignWin")addWeekly("campaign");
  else if(event==="towerWin")addWeekly("tower");
  else if(event==="towerClaim")addDaily("tower");
  else if(event==="summon"){addDaily("summonUpgrade");addWeekly("summons",qty||1)}
  else if(event==="upgrade")addDaily("summonUpgrade");
  else if(event==="pvp")addWeekly("pvp");
  if(!bonusWas&&dailyBonusComplete()&&!rw.daily.bonusClaimed)
    newly.push("Bônus das missões do dia (+200)");
  persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  return newly;
}
function missionProgress(event,qty){
  const newly=bumpMissionProgress(event,qty);
  /* "jogar fase/andar" completa dentro da batalha e summon completa
     com o resultado abrindo: sem toast por cima da luta/modal — o
     selo de Missões já mostra que tem coleta */
  if(newly.length&&event!=="play"&&$("bannerScreen").classList.contains("hidden"))
    accToast("🎯 Missão completa: "+newly.join(" · ")+" — colete em Missões.");
  return newly;
}
/* ---------- coletas (nada entra sem coletar) ---------- */
function claimCalendar(){
  if(!account||!account.rewards)return false;
  refreshRewards();
  const cal=account.rewards.calendar;
  if(!calendarAvailable())return false;
  const day=cal.next,amount=CALENDAR_COINS[day-1];
  cal.claimed[day-1]=true;cal.next=day+1;cal.lastClaimDate=accTodayKey();
  addCoins(amount,"Calendário de boas-vindas — dia "+day+" de 7");
  /* Fase 5: dia 7 também dá o Baú de Seleção Raro (uma vez só) */
  const chest=day===7&&typeof grantChest==="function"
    ?grantChest("raro","Dia 7 do calendário de boas-vindas","calendar-day7"):null;
  accToast("🎁 Calendário de boas-vindas, dia "+day+": +"+accFmt(amount)+
    " moedas (saldo: 🪙 "+accFmt(account.wallet.coins)+")"+
    (chest?" · 🧰 +1 Baú de Seleção Raro guardado — abra em Baús":"")+
    (day===7?" · calendário completo: 4.500 moedas no total 🏆":""));
  return true;
}
function claimTowerDaily(){
  if(!account||!account.rewards)return false;
  refreshRewards();
  if(towerDailyClaimedToday())return false;
  const r=towerDailyReward(tower.best);
  account.rewards.towerDaily={date:accTodayKey(),amount:r.coins,floor:r.floor};
  const newly=bumpMissionProgress("towerClaim");
  addCoins(r.coins,"Recompensa diária da Torre — recorde andar "+r.floor);
  accToast("🗼 Recompensa diária da Torre: +"+accFmt(r.coins)+
    " moedas (saldo: 🪙 "+accFmt(account.wallet.coins)+")"+
    (newly.length?" · 🎯 Missão completa: "+newly.join(" · ")+" — colete em Missões.":""));
  if(typeof renderTowerPanel==="function")renderTowerPanel();
  return true;
}
function claimMission(kind,id){
  if(!account||!account.rewards)return false;
  refreshRewards();
  const rw=account.rewards;
  if(kind==="daily"&&id==="bonus"){
    if(!dailyBonusComplete()||rw.daily.bonusClaimed)return false;
    rw.daily.bonusClaimed=true;
    addCoins(DAILY_BONUS_REWARD,"Bônus das missões do dia — as 4 completas");
    /* Fase 5: bônus do dia também dá 1 Baú Pequeno de Materiais */
    const chest=typeof grantChest==="function"
      ?grantChest("matPequeno","Bônus das 4 missões diárias"):null;
    accToast("🎯 Bônus do dia: +"+accFmt(DAILY_BONUS_REWARD)+
      " moedas (saldo: 🪙 "+accFmt(account.wallet.coins)+")"+
      (chest?" · 🧰 +1 Baú Pequeno de Materiais guardado — abra em Baús":""));
    return true;
  }
  const defs=kind==="weekly"?WEEKLY_MISSIONS:DAILY_MISSIONS;
  const state=kind==="weekly"?rw.weekly:rw.daily;
  const d=defs.find(x=>x.id===id);
  if(!d||(state.progress[id]||0)<d.target||state.claimed[id])return false;
  state.claimed[id]=true;
  addCoins(d.reward,(kind==="weekly"?"Missão semanal":"Missão diária")+" — "+d.name);
  /* Fase 5: coletar a última missão semanal dá 1 Baú Maior de Materiais */
  let chest=null;
  if(kind==="weekly"&&!rw.weekly.chestClaimed&&
     WEEKLY_MISSIONS.every(x=>rw.weekly.claimed[x.id])){
    rw.weekly.chestClaimed=true;
    if(typeof grantChest==="function")
      chest=grantChest("matMaior","Todas as missões semanais coletadas");
    persistAccount();
  }
  accToast("🎯 "+d.name+": +"+accFmt(d.reward)+
    " moedas (saldo: 🪙 "+accFmt(account.wallet.coins)+")"+
    (chest?" · 🧰 +1 Baú Maior de Materiais guardado — abra em Baús":""));
  return true;
}
/* ---------- moedas da campanha (900 por capítulo, 1ª vez) ---------- */
function campaignCoinsFor(info){
  if(!account||!account.rewards||!info)return null;
  const paid=account.rewards.campaignCoins;
  if(paid.stages[info.idx])return null; /* repetir fase não paga */
  paid.stages[info.idx]=true;
  const parts=[{label:"Fase "+campLabel(info.idx)+" — primeira vitória",coins:CAMPAIGN_COIN_STAGE}];
  if(info.kind)parts.push({label:CAMP_KIND[info.kind].name+" "+CAMP_KIND[info.kind].ico+" — bônus de primeira vitória",coins:CAMPAIGN_COIN_MARK});
  if(info.boss){
    if(!paid.chapters[info.ch]){
      paid.chapters[info.ch]=true;
      parts.push({label:"Capítulo "+(info.ch+1)+" concluído 🏅 — primeira vez",coins:CAMPAIGN_COIN_CHAPTER});
    }
  }
  parts.forEach(p=>addCoins(p.coins,"Campanha — "+p.label));
  persistAccount();renderAccountHome();
  return parts;
}
function campaignCoinPreview(info){
  if(!account||!account.rewards||!info)return "";
  const paid=account.rewards.campaignCoins;
  if(paid.stages[info.idx])return "";
  let total=CAMPAIGN_COIN_STAGE;
  const bits=[CAMPAIGN_COIN_STAGE+" da fase"];
  if(info.kind){total+=CAMPAIGN_COIN_MARK;bits.push(CAMPAIGN_COIN_MARK+" do marco "+CAMP_KIND[info.kind].ico)}
  if(info.boss){
    if(!paid.chapters[info.ch]){total+=CAMPAIGN_COIN_CHAPTER;bits.push(CAMPAIGN_COIN_CHAPTER+" do capítulo 🏅")}
  }
  return "🪙 +"+accFmt(total)+" moedas ("+bits.join(" + ")+")";
}
function campaignFirstWinPreview(info){
  const parts=[];
  const coins=campaignCoinPreview(info);
  if(coins)parts.push(coins);
  const drop=typeof campaignDropPreview==="function"?campaignDropPreview(info):"";
  if(drop)parts.push(drop);
  const chest=typeof campaignChestPreview==="function"?campaignChestPreview(info):"";
  if(chest)parts.push(chest);
  return parts.join(" · ");
}
function coinRewardHtml(parts){
  if(!parts||!parts.length)return "";
  const total=parts.reduce((s,p)=>s+p.coins,0);
  return "<div class='drop-reward'>🪙 <b>Moedas da campanha — primeira vitória</b> (já entraram no saldo)<br>"+
    parts.map(p=>accEsc(p.label)+": <b>+"+accFmt(p.coins)+" moedas</b>").join("<br>")+
    "<br>Total: <b>+"+accFmt(total)+" moedas</b> · saldo agora: 🪙 <b>"+
    accFmt(account.wallet.coins)+"</b></div>";
}
/* ---------- PvP: participação rende moeda, com teto diário ---------- */
function recordPvpParticipation(abandoned){
  if(typeof B==="undefined"||!B||!account||!account.rewards)return null;
  if(B._pvpRewardCounted)return B._pvpCoins||null;
  B._pvpRewardCounted=true;
  refreshRewards();
  const today=accTodayKey(),pvp=account.rewards.pvpDaily;
  if(pvp.date!==today){pvp.date=today;pvp.paid=0}
  const newly=bumpMissionProgress("pvp");
  let amount=0;
  if(pvp.paid<PVP_PAID_CAP){
    pvp.paid++;amount=PVP_PARTICIPATION_COINS;
    addCoins(amount,"PvP online — participação ("+pvp.paid+"/"+PVP_PAID_CAP+" partidas pagas hoje)");
  }else persistAccount();
  B._pvpCoins={amount,paid:pvp.paid,cap:PVP_PAID_CAP};
  renderAccountHome();
  if(abandoned)
    accToast(amount>0
      ?"🌐 PvP: +"+amount+" moedas por participar ("+pvp.paid+"/"+PVP_PAID_CAP+" partidas pagas hoje)"
      :"🌐 PvP: teto diário de moedas atingido ("+PVP_PAID_CAP+"/"+PVP_PAID_CAP+") — volta a render amanhã");
  else if(newly.length)
    accToast("🎯 Missão completa: "+newly.join(" · ")+" — colete em Missões.");
  return B._pvpCoins;
}
/* ---------- tela de Missões ---------- */
function missionRowHtml(kind,d,progress,claimed){
  const complete=progress>=d.target;
  const pct=Math.round(Math.min(progress,d.target)/d.target*100);
  const side=claimed
    ?"<span class='msn-state done'>✓ Coletado</span>"
    :complete
    ?"<button class='btn primary' type='button' data-claim-kind='"+kind+"' data-claim-id='"+d.id+
     "' aria-label='Coletar "+d.reward+" moedas: "+accEsc(d.name)+"'>Coletar</button>"
    :"<span class='msn-state'>Faltam "+(d.target-progress)+"</span>";
  return "<div class='msn-row"+(complete&&!claimed?" ready":"")+"'>"+
   "<span class='msn-ico' aria-hidden='true'>"+d.ico+"</span>"+
   "<span class='msn-main'><span class='msn-name'>"+accEsc(d.name)+
   (d.target>1?" <span class='msn-prog'>"+Math.min(progress,d.target)+"/"+d.target+"</span>":"")+"</span>"+
   (d.short?"<span class='msn-desc' style='display:block'>"+d.short+"</span>":"")+
   (d.target>1?"<span class='msn-bar' style='display:block' aria-hidden='true'><i style='width:"+pct+"%'></i></span>":"")+
   "</span>"+
   "<span class='msn-side'><span class='msn-reward'>🪙 +"+accFmt(d.reward)+"</span>"+side+"</span></div>";
}
function renderMissions(){
  if(!account||!account.rewards)return;
  refreshRewards();
  const rw=account.rewards,ready=readyRewardsCount();
  const cal=rw.calendar,calDone=cal.next>7,calAvail=calendarAvailable();
  const td=towerDailyReward(tower.best),tdClaimed=towerDailyClaimedToday();
  const dailyDone=DAILY_MISSIONS.filter(dailyMissionComplete).length;
  const mondayParts=rw.weekly.weekKey.split("-");
  const mondayLabel=mondayParts[2]+"/"+mondayParts[1];
  const towerRow="<div class='msn-row"+(!tdClaimed?" ready":"")+"'>"+
   "<span class='msn-ico' aria-hidden='true'>🗼</span>"+
   "<span class='msn-main'><span class='msn-name'>Recompensa da Torre</span>"+
   "<span class='msn-desc' style='display:block'>recorde: andar "+td.floor+
   (td.nextFloor?" · faltam "+td.missing+" p/ "+td.nextCoins+"/dia (andar "+td.nextFloor+")":" · faixa máxima 🏆")+
   "</span></span>"+
   "<span class='msn-side'><span class='msn-reward'>🪙 +"+accFmt(tdClaimed?rw.towerDaily.amount:td.coins)+"</span>"+
   (tdClaimed?"<span class='msn-state done'>✓ Coletado</span>"
     :"<button class='btn primary' type='button' data-claim-tower='1' aria-label='Coletar recompensa diária da Torre'>Coletar</button>")+
   "</span></div>";
  const calendarHtml=calDone?""
   :"<div class='msn-subhead'>📅 Boas-vindas · dia "+Math.min(cal.next,7)+"/7</div>"+
    "<div class='cal-grid'>"+
    CALENDAR_COINS.map((v,i)=>{
      const day=i+1,claimed=cal.claimed[i],isNext=day===cal.next;
      return "<div class='cal-day"+(claimed?" claimed":isNext&&calAvail?" today":"")+"'>"+
       "<span class='cd-lbl'>Dia "+day+"</span>"+
       "<span class='cd-val'>"+(claimed?"✓ ":"")+accFmt(v)+"</span>"+
       "<span class='cd-sub'>"+(day===7?"🧰 Baú Raro":claimed?"coletado":isNext&&calAvail?"hoje":"")+"</span></div>";
    }).join("")+"</div>"+
    (calAvail
      ?"<div class='acc-actions'><button class='btn primary' type='button' data-claim-calendar='1'>🎁 Coletar dia "+cal.next+" · +"+accFmt(CALENDAR_COINS[cal.next-1])+" moedas"+(cal.next===7?" + 🧰 Baú Raro":"")+"</button></div>"
      :"<p class='msn-note'>✓ Dia "+(cal.next-1)+" coletado · o dia "+cal.next+" libera amanhã.</p>");
  $("missionsBody").innerHTML=
   "<div class='msn-top'><span>🪙 <b>"+accFmt(account.wallet.coins)+"</b> moedas</span>"+
   (ready>0?"<span class='msn-ready'>🎁 "+ready+(ready===1?" recompensa pronta":" recompensas prontas")+"</span>"
     :"<span class='msn-ready wait'>✓ Nada esperando coleta</span>")+"</div>"+
   (typeof chestTotal==="function"&&chestTotal()>0
     ?"<div class='chest-pending-note'>🧰 "+chestTotal()+(chestTotal()===1?" baú":" baús")+" para abrir."+
      "<button class='btn primary' type='button' data-open-chests='1'>🧰 Abrir baús</button></div>":"")+
   "<div class='acc-card'><h3>🎯 Hoje · "+dailyDone+"/4 <small>reseta à meia-noite</small></h3>"+
   missionRowHtml("login",{id:"login",ico:"🎁",name:"Login diário",target:1,reward:DAILY_COINS},
     1,dailyClaimedToday())+
   towerRow+
   calendarHtml+
   DAILY_MISSIONS.map(d=>missionRowHtml("daily",d,rw.daily.progress[d.id],rw.daily.claimed[d.id])).join("")+
   missionRowHtml("daily",{id:"bonus",ico:"⭐",name:"Bônus das 4 missões",target:4,
     reward:DAILY_BONUS_REWARD,short:"🧰 + Baú Pequeno de Materiais"},
     dailyDone,rw.daily.bonusClaimed)+"</div>"+
   "<div class='acc-card'><h3>📆 Semana de "+mondayLabel+" <small>reseta na segunda · 🧰 Baú Maior ao coletar todas"+(rw.weekly.chestClaimed?" ✓":"")+"</small></h3>"+
   WEEKLY_MISSIONS.map(d=>missionRowHtml("weekly",d,rw.weekly.progress[d.id],rw.weekly.claimed[d.id])).join("")+"</div>"+
   "<details class='collapse-card'><summary>🪙 Histórico de moedas</summary>"+
   "<div class='collapse-body'>"+ledgerHtml(15)+"</div></details>";
  document.querySelectorAll("[data-claim-kind]").forEach(b=>b.addEventListener("click",()=>{
    const kind=b.dataset.claimKind,id=b.dataset.claimId;
    if(kind==="login"){if(claimDaily())renderMissions()}
    else if(claimMission(kind,id))renderMissions();
  }));
  document.querySelectorAll("[data-claim-calendar]").forEach(b=>b.addEventListener("click",()=>{
    if(claimCalendar())renderMissions();
  }));
  document.querySelectorAll("[data-claim-tower]").forEach(b=>b.addEventListener("click",()=>{
    if(claimTowerDaily())renderMissions();
  }));
  document.querySelectorAll("[data-open-chests]").forEach(b=>b.addEventListener("click",()=>{
    if(typeof showChests==="function")showChests();
  }));
}
function showMissions(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  renderMissions();
  $("missionsScreen").classList.remove("hidden");window.scrollTo(0,0);
}
$("btnOpenMissions").addEventListener("click",showMissions);
/* navegação: Missões entra no voltar/menu como banners e conta */
const _hideAllMissions=hideAllScreens;
hideAllScreens=function(){_hideAllMissions();$("missionsScreen").classList.add("hidden")};
const _currentScreenMissions=currentScreen;
currentScreen=function(){
  if(!$("detailModal").classList.contains("hidden"))return "detail";
  if(!$("missionsScreen").classList.contains("hidden"))return "missions";
  return _currentScreenMissions();
};
const _goBackMissions=goBack;
goBack=function(){
  if(currentScreen()==="missions"){showHome();return}
  _goBackMissions();
};
/* ---------- painel de teste da Fase 4 (Minha conta) ---------- */
function simulateDayRollover(){
  if(!account||!account.rewards)return false;
  const yesterday=dateKeyAddDays(accTodayKey(),-1),rw=account.rewards;
  rw.daily.date=yesterday;
  if(rw.towerDaily.date)rw.towerDaily.date=yesterday;
  if(rw.pvpDaily.date)rw.pvpDaily.date=yesterday;
  if(rw.calendar.lastClaimDate)rw.calendar.lastClaimDate=yesterday;
  if(account.wallet.lastDailyClaim)account.wallet.lastDailyClaim=yesterday;
  refreshRewards();persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  if(typeof renderTowerPanel==="function")renderTowerPanel();
  return true;
}
function simulateWeekRollover(){
  if(!account||!account.rewards)return false;
  account.rewards.weekly.weekKey=dateKeyAddDays(weekMondayKey(),-7);
  refreshRewards();persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  return true;
}
function completeDailyMissionsTest(){
  if(!account||!account.rewards)return false;
  refreshRewards();
  DAILY_MISSIONS.forEach(d=>{account.rewards.daily.progress[d.id]=d.target});
  persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  return true;
}
function completeWeeklyMissionsTest(){
  if(!account||!account.rewards)return false;
  refreshRewards();
  WEEKLY_MISSIONS.forEach(d=>{account.rewards.weekly.progress[d.id]=d.target});
  persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  return true;
}
function advancePvpMissionTest(){
  bumpMissionProgress("pvp");
  return account?account.rewards.weekly.progress.pvp:0;
}
function resetCalendarTest(){
  if(!account||!account.rewards)return false;
  account.rewards.calendar={next:1,claimed:CALENDAR_COINS.map(()=>false),lastClaimDate:null};
  persistAccount();renderAccountHome();
  if(!$("missionsScreen").classList.contains("hidden"))renderMissions();
  return true;
}

/* ---------- editor de perfil: avatar, título e borda ---------- */
let _draftAvatarChar=null,_draftTitleId=null,_draftFrameId="padrao",_draftBgId=null;
function renderProfileExtras(){
  const grid=$("avatarGrid");
  if(grid)grid.innerHTML=CHARS.map(c=>
    "<button type='button' class='avatar-opt"+(_draftAvatarChar===c.id?" on":"")+
    "' data-avatar-char='"+c.id+"' aria-label='Usar "+accEsc(c.name)+" como avatar'"+
    " aria-pressed='"+(_draftAvatarChar===c.id)+"' style='"+selArtStyle(c)+"'></button>").join("");
  if(grid)grid.querySelectorAll("[data-avatar-char]").forEach(b=>b.addEventListener("click",()=>{
    _draftAvatarChar=b.dataset.avatarChar;
    _profileDraftPhoto="";
    const prev=$("profilePreview");
    prev.src=charAvatarSrc(_draftAvatarChar);
    prev.style.objectPosition=SEL_POS[_draftAvatarChar]||"50% 12%";
    $("profilePhoto").value="";
    renderProfileExtras();
  }));
  const chips=$("titleChips");
  if(chips){
    chips.innerHTML=titleDefs().map(t=>
      "<button type='button' class='title-chip"+((_draftTitleId||null)===t.id?" on":"")+
      "' data-title-id='"+(t.id||"")+"'"+(t.unlocked?"":" disabled")+
      " aria-pressed='"+((_draftTitleId||null)===t.id)+"'"+
      (t.unlocked?"":" aria-label='Título "+accEsc(t.name)+", trancado: "+accEsc(t.how)+"'")+">"+
      (t.unlocked?"🏅 ":"🔒 ")+accEsc(t.name)+"</button>").join("")+
      titleDefs().filter(t=>!t.unlocked).map(t=>
        "<span class='pf-hint' style='flex:1 1 100%;margin:0'>🔒 "+accEsc(t.name)+": "+accEsc(t.how)+"</span>").join("");
    chips.querySelectorAll("[data-title-id]").forEach(b=>b.addEventListener("click",()=>{
      _draftTitleId=b.dataset.titleId||null;renderProfileExtras();
    }));
  }
  const frames=$("frameGrid");
  if(frames){
    const avatarSrc=_profileDraftPhoto||(_draftAvatarChar?charAvatarSrc(_draftAvatarChar)
      :(_profile.photo||(_profile.avatarCharId?charAvatarSrc(_profile.avatarCharId):_profileDefaultPhoto)));
    frames.innerHTML=frameDefs().map(f=>
      "<button type='button' class='frame-opt"+(_draftFrameId===f.id?" on":"")+(f.unlocked?"":" locked")+
      "' data-frame-id='"+accEsc(f.id)+"'"+(f.unlocked?"":" disabled")+
      " aria-pressed='"+(_draftFrameId===f.id)+"' aria-label='Borda "+accEsc(f.name)+
      (f.unlocked?"":", trancada: "+accEsc(f.how))+"'>"+
      "<span class='fr-ring"+(f.style==="launch"?" frame-launch":f.style==="collab"?" frame-collab":"")+
      "' style='--frame-a:"+f.a+";--frame-b:"+f.b+"'><img src='"+accEsc(avatarSrc)+"' alt=''></span>"+
      "<span class='fr-name'>"+(f.unlocked?"":"🔒 ")+accEsc(f.name)+"</span>"+
      "<span class='fr-how'>"+accEsc(f.unlocked
        ?(f.id==="padrao"?"Borda inicial":(f.origin?f.origin+" ✓":"Desbloqueada ✓"))
        :f.how)+"</span></button>").join("");
    frames.querySelectorAll("[data-frame-id]").forEach(b=>b.addEventListener("click",()=>{
      _draftFrameId=b.dataset.frameId;
      const f=frameDefs().find(x=>x.id===_draftFrameId);
      if(f)applyFrameTo($("profilePreviewWrap"),f);
      renderProfileExtras();
    }));
  }
  const bgs=$("bgGrid");
  if(bgs){
    const current=equippedHomeBg().id;
    bgs.innerHTML=homeBgDefs().map(b=>
      "<button type='button' class='bg-opt"+((_draftBgId||current)===b.id?" on":"")+(b.unlocked?"":" locked")+
      "' data-bg-id='"+accEsc(b.id)+"'"+(b.unlocked?"":" disabled")+
      " aria-pressed='"+((_draftBgId||current)===b.id)+"' aria-label='Fundo "+accEsc(b.name)+
      (b.unlocked?"":", trancado: "+accEsc(b.how))+"'>"+
      "<span class='bg-thumb' style='background-image:url("+b.scene+");background-position:"+(b.scenePos||"50% 50%")+"'>"+
      (b.art?"<i class='bg-thumb-char' style='background-image:url("+b.art+");background-position:"+b.pos+"'></i>":"")+"</span>"+
      "<span class='bg-name'>"+(b.unlocked?"🖼 ":"🔒 ")+accEsc(b.name)+(b.cap?" · Cap. "+b.cap:"")+"</span>"+
      "<span class='bg-how'>"+accEsc(b.unlocked
        ?(b.id==="padrao"?"Fundo inicial do quadro":"Desbloqueado ✓ — toque para usar")
        :b.how)+"</span></button>").join("");
    bgs.querySelectorAll("[data-bg-id]").forEach(btn=>btn.addEventListener("click",()=>{
      _draftBgId=btn.dataset.bgId;renderProfileExtras();
    }));
  }
}
const _openProfileOrig=openProfileEditor;
openProfileEditor=function(mode){
  _openProfileOrig(mode);
  _draftAvatarChar=_profile.avatarCharId||null;
  _draftTitleId=_profile.titleId||null;
  _draftFrameId=_profile.frameId||"padrao";
  _draftBgId=_profile.bgId||null;
  const prev=$("profilePreview");
  if(!_profile.photo&&_draftAvatarChar){
    prev.src=charAvatarSrc(_draftAvatarChar);
    prev.style.objectPosition=SEL_POS[_draftAvatarChar]||"50% 12%";
  }else prev.style.objectPosition="50% 50%";
  const f=frameDefs().find(x=>x.id===_draftFrameId&&x.unlocked)||frameDefs()[0];
  applyFrameTo($("profilePreviewWrap"),f);
  renderProfileExtras();
  if(mode==="bg")setTimeout(()=>{const sec=$("bgSec");
    if(sec)sec.scrollIntoView({behavior:"smooth",block:"start"})},90);
};
$("profilePhoto").addEventListener("change",()=>{
  _draftAvatarChar=null;
  const prev=$("profilePreview");if(prev)prev.style.objectPosition="50% 50%";
  renderProfileExtras();
});
$("btnProfileRemovePhoto").addEventListener("click",()=>{
  _draftAvatarChar=null;
  const prev=$("profilePreview");if(prev)prev.style.objectPosition="50% 50%";
  renderProfileExtras();
});
$("btnProfileSave").addEventListener("click",()=>{
  _profile.avatarCharId=_draftAvatarChar||null;
  _profile.titleId=_draftTitleId||null;
  _profile.frameId=_draftFrameId||"padrao";
  if(_draftBgId)_profile.bgId=_draftBgId;
  saveProfile();applyProfile();renderAccountHome();
  if(!$("accountScreen").classList.contains("hidden"))renderAccount();
});
$("btnDailyHome").addEventListener("click",()=>{claimDaily()});
$("btnOpenInventory").addEventListener("click",showInventory);
$("btnOpenAccount").addEventListener("click",showAccount);
/* salvar ao fechar / sair do app */
window.addEventListener("beforeunload",()=>{syncAccountFromGame()});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)syncAccountFromGame();
  else{ /* virou o dia/semana com o app aberto: tudo reseta na hora */
    if(typeof refreshRewards==="function")refreshRewards();
    renderAccountHome();
    if(!$("missionsScreen").classList.contains("hidden")&&typeof renderMissions==="function")renderMissions();
    if(typeof renderTowerPanel==="function")renderTowerPanel();
  }
});
/* ===== JORNADA DO AXÉ · FASE 5 (baús) =====
   Decisão do Jeferson (2026-12-25): dois caminhos para personagem —
   banner é a sorte; baú de seleção é a escolha, fora do banner,
   ganho ao avançar na campanha/Torre/calendário. Baú aleatório é
   só de material, nunca de personagem. Fonte de primeira vez já
   concluída antes da atualização (capítulo, andar, dia 7) sem
   registro de entrega chega pelo correio retroativo, uma vez só.
   Baú ganho fica guardado na conta/inventário
   e o jogador abre quando quiser; cópia repetida passa pelas
   regras existentes (dupe/conversão de receiveCopy). */
/* Baú Supremo = acesso total (decisão do Jeferson, 2026-12-25):
   qualquer personagem de raridade alta — os 18 exclusivos dos
   banners, Ọ̀rúnmìlà e Ìyámi (sem banner, só neste baú) mais
   AYRÁ INTILÉ e Apáòká, 22 no total. Sem lista provisória.
   Baú Raro = só os 18 exclusivos de banner (deriva de BANNERS). */
const CHEST_ORDER=["comum","raro","supremo","matPequeno","matMaior"];
const CHEST_DEFS={
 comum:{ico:"🧰",color:"#d08a4a",tier:2,tag:"Escolha 1 personagem padrão",name:"Baú de Seleção Comum",kind:"selecao",
  desc:"Escolha <b>1 dos 16 personagens padrão</b>. Como os padrão já vêm desbloqueados, ele serve para pegar a cópia do seu favorito e upar a EX dele.",
  sources:["Concluir <b>cada capítulo da campanha</b> (1 por capítulo, 6 no total)",
           "Alcançar o <b>andar 25 da Torre</b>"]},
 raro:{ico:"🧰",color:"#4aa3e8",tier:4,tag:"Escolha 1 exclusivo de banner",name:"Baú de Seleção Raro",kind:"selecao",
  desc:"Escolha <b>1 personagem de raridade alta dos banners</b> (os 18 exclusivos dos 5 banners temáticos). <b>Ọ̀rúnmìlà</b>, <b>Ìyámi</b>, <b>AYRÁ INTILÉ</b> e <b>Apáòká</b> não estão neste baú.",
  sources:["Concluir os <b>capítulos 2, 4 e 6</b> da campanha",
           "Alcançar os <b>andares 50 e 75 da Torre</b>",
           "Coletar o <b>dia 7 do calendário</b> de boas-vindas"]},
 supremo:{ico:"🧰",color:"#ffd75e",tier:5,tag:"Escolha qualquer raridade alta — acesso total",name:"Baú de Seleção Supremo",kind:"selecao",
  desc:"Acesso total: escolha <b>qualquer personagem de raridade alta</b> do jogo (os 22) — os 18 exclusivos dos banners, <b>Ọ̀rúnmìlà</b> e <b>Ìyámi</b> (que só vêm neste baú), mais <b>AYRÁ INTILÉ</b> e <b>Apáòká</b>. Serve para desbloquear quem falta ou pegar cópia e upar a EX.",
  sources:["Concluir o <b>capítulo 6</b> inteiro da campanha",
           "Alcançar o <b>andar 100 da Torre</b>",
           "Evento especial (no futuro)"]},
 matPequeno:{ico:"🧰",color:"#9c6b3d",tier:1,tag:"Sorte só de material",name:"Baú Pequeno de Materiais",kind:"material",
  desc:"Sorte só de material, nunca de personagem: <b>🪙 50–120 moedas</b>, <b>⚒️ 1–3 pós comuns</b> e <b>🧩 5–15 fragmentos</b> de pó comum.",
  sources:["Coletar o <b>bônus das 4 missões diárias</b> (1 por dia)"]},
 matMaior:{ico:"🧰",color:"#3fae72",tier:3,tag:"Sorte de material, em quantidade maior",name:"Baú Maior de Materiais",kind:"material",
  desc:"Sorte só de material, em quantidade maior: <b>🪙 150–300 moedas</b>, <b>⚒️ 3–6 pós comuns</b>, <b>🧩 15–30 fragmentos</b> e <b>chance de 💠 1–2 pós avançados</b>.",
  sources:["Completar e coletar <b>todas as missões semanais</b> (1 por semana)",
           "Marco da Torre <b>a cada 10 andares</b> alcançados pela primeira vez (10, 20, 30…)"]}
};
const chestDef=type=>CHEST_DEFS[type]||null;
function normalizeChests(rawChests,isFase5,starsIn,campIn,bestIn,calendarNext){
  const counts={};CHEST_ORDER.forEach(t=>{counts[t]=0});
  const sources={};let history=[];
  if(isFase5&&rawChests&&typeof rawChests==="object"){
    const cIn=(rawChests.counts&&typeof rawChests.counts==="object")?rawChests.counts:{};
    CHEST_ORDER.forEach(t=>{counts[t]=accInt(cIn[t],0)});
    const sIn=(rawChests.sources&&typeof rawChests.sources==="object")?rawChests.sources:{};
    Object.keys(sIn).forEach(k=>{if(sIn[k])sources[String(k).slice(0,60)]=true});
    history=(Array.isArray(rawChests.history)?rawChests.history:[]).slice(0,100)
      .filter(h=>h&&typeof h==="object"&&CHEST_DEFS[h.type])
      .map(h=>({at:String(h.at||new Date().toISOString()),
        kind:h.kind==="abertura"?"abertura":"ganho",type:h.type,
        label:String(h.label||"").slice(0,140),
        summary:String(h.summary||"").slice(0,220)}));
  }
  /* sem registro da Fase 5: capítulo/Torre/calendário já concluídos
     ficam como baú pendente para a conferência retroativa do
     correio — nenhuma fonte é marcada como paga aqui */
  return {counts,sources,history};
}
function chestTotal(){
  if(!account||!account.chests)return 0;
  return CHEST_ORDER.reduce((s,t)=>s+(account.chests.counts[t]||0),0);
}
function chestHistoryPush(kind,type,label,summary){
  account.chests.history.unshift({at:new Date().toISOString(),kind,type,
    label:String(label||"").slice(0,140),summary:String(summary||"").slice(0,220)});
  account.chests.history=account.chests.history.slice(0,100);
}
/* Ganha 1 baú (guardado, sem abrir). Com sourceKey, paga uma vez só. */
function grantChest(type,label,sourceKey){
  if(!account||!account.chests||!CHEST_DEFS[type])return null;
  if(sourceKey){
    if(account.chests.sources[sourceKey])return null;
    account.chests.sources[sourceKey]=true;
  }
  account.chests.counts[type]=(account.chests.counts[type]||0)+1;
  chestHistoryPush("ganho",type,label,"");
  persistAccount();renderAccountHome();
  if(!$("inventoryScreen").classList.contains("hidden"))renderInventory();
  if(!$("chestsScreen").classList.contains("hidden")&&_chestView.mode==="list")renderChests();
  return {type,name:CHEST_DEFS[type].name,label:String(label||"")};
}
function campaignChestsFor(info){
  if(!account||!info||!info.boss)return null;
  const out=[];
  const add=(type,key,label)=>{const e=grantChest(type,label,key);if(e)out.push(e)};
  add("comum","camp-chapter-"+info.ch,
    "Capítulo "+(info.ch+1)+" da campanha concluído");
  if([1,3,5].includes(info.ch))
    add("raro","camp-chapter-"+info.ch+"-raro",
      "Capítulo "+(info.ch+1)+" da campanha concluído");
  if(info.ch===5)
    add("supremo","camp-chapter-5-supremo","Capítulo 6 da campanha concluído");
  return out.length?out:null;
}
function campaignChestPreview(info){
  if(!account||!account.chests||!info||!info.boss)return "";
  const src=account.chests.sources,parts=[];
  if(!src["camp-chapter-"+info.ch])parts.push("🧰 Baú de Seleção Comum");
  if([1,3,5].includes(info.ch)&&!src["camp-chapter-"+info.ch+"-raro"])
    parts.push("🧰 Baú de Seleção Raro");
  if(info.ch===5&&!src["camp-chapter-5-supremo"])
    parts.push("🧰 Baú de Seleção Supremo");
