  $("formNote").textContent=activeSlot!==null
    ?"Escolhendo "+slotLabel(activeSlot)+" ↓"
    :n===5?"Time pronto ✓":"Faltam "+(5-n);
}
let selWarnTimer=null;
function showSelWarn(msg){const w=$("selWarn");w.textContent=msg;w.classList.remove("hidden");clearTimeout(selWarnTimer);selWarnTimer=setTimeout(()=>w.classList.add("hidden"),4200)}
function hideSelWarn(){clearTimeout(selWarnTimer);$("selWarn").classList.add("hidden")}
function renderSelect(){
  syncSlotsFromSelected();renderFormation();
  renderFilters();renderSynStrips();
  const g=$("selGrid");g.innerHTML="";
  const q=selNorm(selQuery.trim());
  const list=CHARS.filter(c=>(filterElem==="Todos"||hasElem(c,filterElem))&&(filterCls==="Todas"||clsOf(c)===filterCls)&&
    (!q||selNorm(c.name).includes(q)));
  if(!list.length)g.innerHTML='<p class="sel-empty">Nenhum personagem com esse nome/filtro.</p>';
  list.forEach(c=>{
    const idx=teamSlots.indexOf(c.id);
    const locked=!isUnlocked(c.id);
    const conflict=idx>=0?null:teamConflict(c.id,selected);
    const b=document.createElement("button");b.type="button";
    const ls0=labelsOf(c);
    b.className="pick rare-"+rarityOf(c)+(idx>=0?" sel":"")+(locked?" locked":"")+(conflict&&!locked?" blocked":"")+(ls0.length?" has-race"+ls0.map(l=>l.info.cls).join(""):"")+(ls0.length>1?" seals-2":"");b.style.setProperty("--c",c.color);
    b.setAttribute("aria-label",c.name+", "+c.role+", elemento "+elemLabel(c)+(clsOf(c)?", classe "+clsOf(c):"")+", "+rarityLabel(c).toLowerCase()+(ls0.length?", "+ls0.map(l=>l.kind.toLowerCase()+" "+l.name).join(", "):"")+(locked?", ainda não desbloqueado: "+unlockHowText(c.id):idx>=0?", no time, "+slotLabel(idx):conflict?", bloqueado: "+conflict.name+" já está no time e é o mesmo orixá":"")+". Toque no card para colocar ou tirar do time; as informações abrem no ícone de informação do card");
    /* arte limpa, raridade na moldura; rodapé enxuto: nome + grupo
       escrito (quem tem) + HP·ATQ·DEF e, no canto inferior direito,
       os ícones de elemento e classe; função fica no ⓘ */
    /* na seleção, tocar no retrato/card só seleciona (ou tira do
       time); a ficha abre só no ícone ⓘ do card (pedido do
       Jeferson, 2026-12-27) — por isso nada de data-portrait-info
       aqui nem nas casas da formação */
    b.innerHTML='<div class="art" style="'+selArtStyle(c)+'"></div>'+
      sealStack(c)+
      '<div class="ord">'+(idx>=0?(idx<formationFront?"F"+(idx+1):"T"+(idx-formationFront+1)):"")+'</div><div class="badge">'+(idx>=0?slotLabel(idx):"No time")+'</div>'+(locked?'<div class="lock-badge">🔒 Trancado</div>':conflict?'<div class="blocked-badge">⛔ Mesmo orixá</div>':"")+
      '<div class="meta"><div class="nm">'+c.name+'</div>'+raceNamesHtml(c)+
      '<div class="stats">HP '+c.hp+' · ATQ '+c.atk+' · DEF '+c.def+'%</div>'+(locked?'<div class="unlock-how">🔒 '+unlockHowText(c.id)+'</div>':"")+pickMetaIconsHtml(c)+'</div>';
    wirePickIcons(b,c);
    const info=document.createElement("button");info.type="button";info.className="info";info.textContent="ⓘ";
    info.setAttribute("aria-label","Detalhes de "+c.name);
    info.addEventListener("click",e=>{e.stopPropagation();showDetail(c)});
    b.appendChild(info);
    b.addEventListener("click",()=>{
      if(locked){ /* trancado: avisa como desbloquear, sem abrir a ficha nem selecionar */
        showSelWarn("🔒 "+c.name+" ainda não desbloqueado — "+unlockHowText(c.id)+". Toque no ⓘ do card para ver as informações dele.");
        b.classList.remove("warn-shake");void b.offsetWidth;b.classList.add("warn-shake");
        return;
      }
      if(typeof pvpState!=="undefined"&&pvpState.searching){
        showSelWarn("🌐 Procurando partida com esse time — cancele a busca para trocar o time.");
        return;
      }
      const i=teamSlots.indexOf(c.id);
      if(i>=0){
        if(activeSlot!==null&&activeSlot!==i){ /* move/troca para o espaço tocado */
          const t=teamSlots[activeSlot];teamSlots[activeSlot]=c.id;teamSlots[i]=t;activeSlot=null;
        }else teamSlots[i]=null; /* já estava no time: toque tira */
        commitSlots();hideSelWarn();
      }
      else if(conflict){
        showSelWarn("⚠ Não pode: "+c.name+" e "+conflict.name+" são o mesmo orixá. Na mesma equipe entra só um deles — retire "+conflict.name+" se quiser trocar.");
        b.classList.remove("warn-shake");void b.offsetWidth;b.classList.add("warn-shake");
        return;
      }
      else{
        let dest=(activeSlot!==null&&!teamSlots[activeSlot])?activeSlot:teamSlots.indexOf(null);
        if(dest<0){showSelWarn("⚠ Equipe cheia: já são 5 orixás. Retire um para trocar.");return}
        teamSlots[dest]=c.id;activeSlot=null;commitSlots();hideSelWarn();
      }
      renderSelect();if(gameMode==="campaign")renderCampaignPanel();
    });
    g.appendChild(b);
  });
  /* barra inferior fina: só contador e botões — as sinergias aparecem
     nas faixas acima da grade (renderSynStrips), sem esticar a barra */
  $("selCount").textContent=selected.length+"/5";
  const searching=typeof pvpState!=="undefined"&&pvpState.searching;
  $("btnBattle").disabled=selected.length!==5||searching;
  $("btnBattle").textContent=gameMode==="pvp"?(searching?"Procurando…":"Procurar partida")
    :gameMode==="campaign"?"Entrar na fase "+campLabel(campaign.sel):"Batalhar";
}
$("btnRandom").addEventListener("click",()=>{
  if(typeof pvpState!=="undefined"&&pvpState.searching)return;
  teamSlots=drawValidTeam(5,unlockedPool());activeSlot=null;commitSlots();hideSelWarn();renderSelect()});
$("btnClearTeam").addEventListener("click",()=>{
  if(typeof pvpState!=="undefined"&&pvpState.searching)return;
  teamSlots=[null,null,null,null,null];activeSlot=null;commitSlots();hideSelWarn();renderSelect()});
$("btnBattle").addEventListener("click",()=>{
  if(gameMode==="pvp")startPvpSearch();
  else startBattle(selected.slice());
});
$("btnModeCampaign").addEventListener("click",()=>setGameMode("campaign"));
$("btnModeFree").addEventListener("click",()=>setGameMode("free"));
$("btnModeTower").addEventListener("click",()=>setGameMode("tower"));
$("btnModePvp").addEventListener("click",()=>setGameMode("pvp"));
document.querySelectorAll(".form-btn").forEach(b=>b.addEventListener("click",()=>setFormationFront(Number(b.dataset.front))));
$("selSearch").addEventListener("input",e=>{selQuery=e.target.value;renderSelect()});
$("btnPvpCancel").addEventListener("click",()=>cancelPvpSearch(true));
$("pvpCode").addEventListener("keydown",e=>{
  if(e.key==="Enter"){e.preventDefault();if(selected.length===5)startPvpSearch()}
});
/* ===== Ícones universais + habilidades recolhidas (todos os 38) =====
   Vocabulário único do jogo inteiro: a pessoa aprende o desenho uma vez e
   reconhece em qualquer personagem. Padrão aprovado no exemplo do
   Oxolufan e aplicado a todos em 2026-12-26: ficha compacta, etiquetas
   em slots com nome embaixo, HP/ATQ/DEF em selinhos, habilidades
   recolhidas com os ícones das características reais de cada kit
   (SKILL_ICONS: p=passiva, h=H1, r=ícones por rank ★/★★/★★★, x=EX;
   passiva de grupo em GROUP_ICONS) e legenda de ícones. Personagem novo
   entra acrescentando a entrada dele em SKILL_ICONS (arte própria da
   habilidade é opcional, em SKILL_ART; sem ela, a mini moldura mostra
   o ícone da característica principal). */
const UICONS={
 dano:{name:"Dano",desc:"Bate em 1 inimigo."},
 area:{name:"Dano em área",desc:"Bate em vários inimigos de uma vez."},
 cura:{name:"Cura",desc:"Restaura HP (a vida) de aliado."},
 escudo:{name:"Escudo",desc:"Bloqueia o dano antes de ele chegar no HP."},
 limpeza:{name:"Limpeza",desc:"Tira debuffs (efeitos ruins) dos aliados."},
 veneno:{name:"Veneno",desc:"O alvo perde HP a cada turno."},
 perfuracao:{name:"Perfuração",desc:"Ignora parte da DEF do alvo: o golpe atravessa a defesa."},
 quebra:{name:"Quebra de armadura",desc:"A DEF do alvo cai ou o escudo dele quebra."},
 sono:{name:"Sono",desc:"O alvo dorme e não age no turno dele."},
 medo:{name:"Medo",desc:"O ATQ e a precisão do alvo caem."},
 queimadura:{name:"Queimadura",desc:"O alvo queima e perde HP a cada turno."},
 roubo:{name:"Roubo de buff",desc:"Tira um buff do inimigo e passa pra equipe."},
 revive:{name:"Revive",desc:"Traz um aliado caído de volta pra luta."},
 buff:{name:"Buff",desc:"Fortalece a equipe (ATQ, DEF, crítico...)."},
 debuff:{name:"Debuff",desc:"Enfraquece o inimigo (ATQ, DEF, precisão...)."},
 orbe:{name:"Orbe de Axé",desc:"Gera orbe pra equipe ou rouba orbe do inimigo."},
 contra:{name:"Contra-ataque",desc:"Revida quando é atacado."},
 critico:{name:"Crítico",desc:"Crítico garantido ou chance de crítico maior."},
 naocai:{name:"Não cai",desc:"Segura em 1 de HP: não cai enquanto durar."},
 imune:{name:"Imune",desc:"Debuff e controle não pegam nele."},
 marca:{name:"Marca",desc:"Alvo marcado: recebe mais dano e o crítico pega mais fácil nele."},
 doenca:{name:"Doença",desc:"O alvo perde HP a cada turno (acumula)."},
 sangramento:{name:"Sangramento",desc:"O alvo perde HP a cada turno."},
 eletro:{name:"Eletrocutado",desc:"Perde HP por turno e pode paralisar ao agir."},
 morte:{name:"Morte ☠",desc:"Acúmulos de Morte: com 3, o alvo cai de vez e revive comum não traz."},
 confusao:{name:"Confusão / charme",desc:"Pode atacar o próprio time ao agir."},
 cegueira:{name:"Cegueira",desc:"Chance de errar os ataques."},
 silencio:{name:"Silêncio",desc:"Não usa habilidades enquanto durar."},
 atordoado:{name:"Atordoado",desc:"Não age enquanto durar."},
 removebuff:{name:"Remove buff",desc:"Apaga buffs dos inimigos."},
 troca:{name:"Troca de efeitos",desc:"Copia, devolve, espalha ou embaralha efeitos entre os lados."},
 cartas:{name:"Cartas",desc:"Mexe nas cartas: carta extra para a equipe ou descarte no inimigo."},
 sacrificio:{name:"Sacrifício",desc:"Paga HP de um aliado (ou o próprio) por dano extra; com companheiro de rua, o vampirismo devolve vida a quem pagou."},
 ruafechada:{name:"Rua Fechada",desc:"Não recebe cura, buff nem escudo enquanto durar."},
 naolevanta:{name:"Não Levanta",desc:"Se cair marcado, revive comum não traz de volta."},
 destino:{name:"Destino",desc:"Mexe no destino: próximo ataque aliado no alvo é crítico garantido, ou troca quem cairia."},
 provocacao:{name:"Provocação",desc:"Puxa os ataques inimigos para si."},
 invisivel:{name:"Invisível",desc:"Escondido: os inimigos não miram nele."}
};
const UICON_ORDER=["dano","area","critico","perfuracao","quebra","marca","veneno","doenca","sangramento","queimadura","eletro","morte","confusao","sono","medo","cegueira","silencio","atordoado","debuff","removebuff","roubo","troca","orbe","cartas","sacrificio","ruafechada","naolevanta","destino","cura","escudo","limpeza","buff","contra","provocacao","invisivel","imune","naocai","revive"];
const uIcon=k=>'<span class="uico" aria-hidden="true"><svg viewBox="0 0 48 48"><use href="#ico-'+k+'"></use></svg></span>';
const uIconNames=ks=>ks.map(k=>UICONS[k].name).join(", ");
/* ícone clicável (linhas de habilidade, ranks e legenda): tocar mostra o
   balãozinho com nome + o que o ícone faz, sem abrir a habilidade */
const uIconBtn=k=>'<button type="button" class="uico-btn" data-uicon="'+k+'" aria-label="Ícone '+UICONS[k].name+': '+UICONS[k].desc+' Toque para ver a descrição.">'+uIcon(k)+"</button>";
let iconPopEl=null,iconPopWired=false;
function closeIconPop(){
  if(iconPopEl)iconPopEl.hidden=true;
  document.querySelectorAll(".tag-ico.on").forEach(b=>{
    b.classList.remove("on");b.setAttribute("aria-pressed","false");
  });
}
/* Fechar sozinho, de forma robusta no celular: listeners globais em
   fase de captura, registrados uma vez. Nada de preventDefault nem
   stopPropagation — o toque que fecha o balãozinho continua valendo
   para o botão/card embaixo (selecionar, abrir, voltar...). */
function wireIconPopDismiss(){
  if(iconPopWired)return;iconPopWired=true;
  const isOpen=()=>!!iconPopEl&&!iconPopEl.hidden;
  /* tocar/clicar em qualquer espaço fora do balãozinho fecha na hora,
     já no pointerdown (o clique sozinho nem sempre dispara no toque,
     e handlers que param a propagação escondiam o clique do document).
     Dentro do balãozinho não fecha (o ✕ fecha); noutro ícone também
     não — o clique dele troca o conteúdo pelo showIconPop. O clique
     em captura é a rede de segurança p/ ativação por teclado. */
  const foraDoBalao=e=>{
    if(!isOpen())return;
    const t=e.target;
    if(iconPopEl.contains(t))return;
    if(t.closest&&t.closest("[data-uicon],.tag-ico,.stat-chip[data-pop-name],.pick-ico"))return;
    closeIconPop();
  };
  document.addEventListener("pointerdown",foraDoBalao,true);
  document.addEventListener("click",foraDoBalao,true);
  /* rolar fecha: o evento scroll não borbulha, mas na captura ele
     passa pelo document vindo de qualquer contêiner (página, ficha,
     grade de seleção). wheel/touchmove pegam o gesto de rolar antes
     do scroll começar — inclusive no fim da página, quando ela já
     não rola mais e nenhum scroll dispararia. */
  const aoRolar=()=>{if(isOpen())closeIconPop()};
  document.addEventListener("scroll",aoRolar,{capture:true,passive:true});
  document.addEventListener("wheel",aoRolar,{capture:true,passive:true});
  document.addEventListener("touchmove",aoRolar,{capture:true,passive:true});
  window.addEventListener("resize",aoRolar);
  window.addEventListener("orientationchange",aoRolar);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeIconPop()});
}
function showIconPop(anchor,iconHtml,name,desc){
  wireIconPopDismiss();
  if(!iconPopEl){
    iconPopEl=document.createElement("div");
    iconPopEl.className="icon-pop";iconPopEl.hidden=true;
    iconPopEl.setAttribute("role","dialog");
    document.body.appendChild(iconPopEl);
  }
  iconPopEl.innerHTML=iconHtml+"<div><b></b><p></p></div>"+
    '<button type="button" class="icon-pop-x" aria-label="Fechar descrição do ícone">✕</button>';
  iconPopEl.querySelector("b").textContent=name;
  iconPopEl.querySelector("p").textContent=desc;
  iconPopEl.setAttribute("aria-label",name+": "+desc);
  iconPopEl.querySelector(".icon-pop-x").addEventListener("click",closeIconPop);
  iconPopEl.hidden=false;
  const r=anchor.getBoundingClientRect(),pw=iconPopEl.offsetWidth,ph=iconPopEl.offsetHeight;
  const left=Math.max(12,Math.min(r.left+r.width/2-pw/2,window.innerWidth-pw-12));
  let top=r.bottom+9;
  if(top+ph>window.innerHeight-12)top=Math.max(12,r.top-ph-9);
  iconPopEl.style.left=left+"px";iconPopEl.style.top=top+"px";
}
const SKILL_ART={oxolufan:{passive:"art-oxolufan-passiva",passive2:"art-oxolufan-passiva",h1:"art-oxolufan-h1",ult:"art-oxolufan-ex"}};
/* características principais de cada kit, fiéis às descrições/números:
   dano=1 alvo, area=2+ alvos; remoção de Morte entra como limpeza */
const SKILL_ICONS={
 esu:{p:["buff","orbe"],h:["dano","orbe","quebra","confusao"],
  r:[["dano","orbe"],["dano","orbe","quebra"],["dano","orbe","quebra","confusao"]],x:["area","troca","orbe"]},
 ogun:{p:["buff","orbe"],h:["area","quebra","escudo","buff"],
  r:[["area","quebra"],["area","quebra","escudo"],["area","quebra","buff"]],x:["area","escudo","buff"]},
 oxossi:{p:["critico","buff"],h:["dano","critico","marca","perfuracao"],
  r:[["dano","critico"],["dano","critico","marca"],["dano","critico","marca","perfuracao"]],x:["area","critico","marca"]},
 osanyin:{p:["cura","orbe","limpeza","revive"],h:["cura","limpeza","escudo","orbe"],
  r:[["cura","limpeza","orbe"],["cura","limpeza","escudo"],["cura","limpeza","escudo","orbe"]],x:["cura","limpeza","orbe","revive"]},
 obaluaye:{p:["doenca","cura","revive","morte"],h:["dano","cura","morte","doenca","imune"],
  r:[["dano","cura","morte"],["dano","cura","limpeza","morte","doenca"],["area","cura","morte","doenca","imune"]],x:["area","doenca","debuff","morte"]},
 oxumare:{p:["buff","debuff","orbe"],h:["area","veneno","roubo"],
  r:[["area","veneno"],["area","veneno","roubo"],["area","veneno","roubo"]],x:["area","orbe"]},
 xango:{p:["queimadura","buff"],h:["dano","queimadura","eletro"],
  r:[["dano","queimadura"],["dano","queimadura"],["dano","queimadura","eletro"]],x:["area","atordoado","eletro","queimadura"]},
 logun:{p:["critico","buff"],h:["dano","critico","perfuracao"],
  r:[["dano"],["dano","critico"],["dano","critico","perfuracao"]],x:["area","cura"]},
 oxum:{p:["cura","buff","revive"],h:["cura","quebra","veneno"],
  r:[["cura"],["cura","quebra"],["cura","quebra","veneno"]],x:["area","cura","veneno","orbe"]},
 oya:{p:["contra","queimadura","escudo","buff"],h:["area","queimadura","removebuff"],
  r:[["area","queimadura"],["area","queimadura"],["area","queimadura","removebuff"]],x:["area","removebuff","quebra","eletro"]},
 yemoja:{p:["cura","escudo","buff","revive"],h:["cura","confusao","escudo"],
  r:[["cura"],["cura","confusao"],["cura","escudo","confusao"]],x:["escudo","cura","confusao","provocacao"]},
 nana:{p:["imune","cura","revive"],h:["dano","cura","morte","debuff","imune"],
  r:[["dano","cura","morte"],["area","cura","morte","debuff"],["area","cura","morte","debuff","imune"]],x:["area","cura","orbe","morte"]},
 obatala:{p:["buff","limpeza","quebra"],h:["escudo","cura","provocacao","limpeza"],
  r:[["escudo"],["escudo","cura"],["escudo","cura","provocacao","limpeza"]],x:["cura","limpeza","escudo","debuff","revive"]},
 ibeji:{p:["critico","buff","orbe"],h:["dano","orbe","confusao"],
  r:[["dano","orbe"],["dano","orbe","confusao"],["area","orbe","confusao"]],x:["cura","buff","orbe","limpeza"]},
 ewa:{p:["invisivel","buff"],h:["area","cegueira","sangramento","buff"],
  r:[["dano","cegueira"],["area","cegueira","sangramento"],["area","cegueira","sangramento","buff"]],x:["dano","silencio","buff"]},
 oba:{p:["contra","buff"],h:["area","provocacao","escudo"],
  r:[["area","provocacao"],["area","escudo"],["area","escudo","provocacao"]],x:["area","escudo","buff","provocacao"]},
 ayra:{p:["buff","revive"],h:["dano","eletro","quebra","removebuff"],
  r:[["dano","eletro"],["dano","eletro","quebra"],["dano","eletro","quebra","removebuff"]],x:["area","eletro","buff"]},
 oxoguian:{p:["buff"],h:["area","buff","escudo"],
  r:[["dano","escudo","buff"],["area","escudo","buff"],["area","escudo","buff"]],x:["area","buff","escudo","orbe"]},
 jagun:{p:["cura","buff","limpeza"],h:["area","cura","limpeza"],
  r:[["dano","cura","limpeza"],["area","cura","limpeza"],["area","cura","limpeza"]],x:["area","doenca","cura","limpeza","orbe"]},
 oxumiponda:{p:["critico","cura","orbe"],h:["dano","critico","marca","cura","quebra"],
  r:[["dano","buff"],["dano","marca","cura"],["dano","critico","quebra","cura"]],x:["area","critico","cura","buff","revive"]},
 oxossiibualamo:{p:["critico","marca"],h:["dano","marca","critico","perfuracao"],
  r:[["dano","marca"],["dano","critico","marca"],["dano","critico","marca","perfuracao"]],x:["area","marca"]},
 logunprincipe:{p:["critico","buff"],h:["area","escudo","buff","critico"],
  r:[["dano","escudo"],["area","buff"],["area","critico","buff"]],x:["area","critico","buff","orbe"]},
 apaoka:{p:["critico","buff","orbe","escudo"],h:["cura","escudo","limpeza","buff","critico"],
  r:[["cura","escudo","limpeza"],["cura","escudo","limpeza","buff"],["cura","escudo","limpeza","critico"]],
  x:["cura","escudo","limpeza","critico","orbe","revive"]},
 nanaibiri:{p:["cura","orbe"],h:["area","troca","limpeza","dano"],
  r:[["dano","troca","buff"],["area","troca","debuff"],["area","limpeza","dano"]],x:["revive","escudo","removebuff"]},
 oxolufan:{p:["cura","buff","escudo"],h:["escudo","contra","buff","limpeza","critico"],
  r:[["escudo","contra"],["escudo","buff","limpeza"],["escudo","critico","limpeza"]],
  x:["area","escudo","limpeza","revive","naocai"]},
 esuona:{p:["troca","orbe"],h:["area","provocacao","orbe","troca"],
  r:[["dano","provocacao"],["area","orbe"],["area","troca","debuff"]],x:["area","cartas"]},
 ogunja:{p:["buff","dano"],h:["area","sangramento","quebra","escudo"],
  r:[["area","sangramento"],["area","sangramento","quebra","escudo"],["area","sangramento","quebra"]],
  x:["area","buff","limpeza"]},
 xangoaganju:{p:["queimadura","cura"],h:["area","queimadura"],
  r:[["dano","queimadura"],["area","queimadura"],["area","queimadura"]],x:["area","queimadura"]},
 oyaraiofogo:{p:["contra","queimadura"],h:["area","queimadura"],
  r:[["area","queimadura"],["area","queimadura"],["area","queimadura"]],x:["area","queimadura"]},
 esuina:{p:["queimadura","orbe"],h:["area","queimadura","orbe","confusao"],
  r:[["dano","queimadura","orbe"],["area","queimadura","orbe"],["area","queimadura","orbe","confusao"]],
  x:["area","queimadura","buff"]},
 trancarua:{p:["ruafechada","escudo"],h:["dano","sacrificio","ruafechada","cura","escudo"],
  r:[["dano","sacrificio","ruafechada","cura","escudo"],["dano","sacrificio","ruafechada","cura","escudo"],
     ["dano","sacrificio","ruafechada","cura","escudo"]],x:["area","sacrificio","escudo","cura"]},
 tiriri:{p:["perfuracao"],h:["dano","perfuracao","sacrificio","cura"],
  r:[["dano","perfuracao","sacrificio","cura"],["dano","perfuracao","sacrificio","cura"],
     ["dano","perfuracao","sacrificio","cura"]],x:["area","perfuracao","sacrificio","cura"]},
 marabo:{p:["troca","debuff"],h:["area","sacrificio","confusao","troca","cura"],
  r:[["area","sacrificio","confusao","troca","cura"],["area","sacrificio","confusao","troca","cura"],
     ["area","sacrificio","confusao","troca","cura"]],
  x:["area","sacrificio","removebuff","limpeza","troca","cura"]},
 padilha:{p:["roubo","confusao"],h:["dano","sacrificio","roubo","cura","confusao"],
  r:[["dano","sacrificio","roubo","cura"],["dano","sacrificio","roubo","cura"],
     ["dano","sacrificio","roubo","cura","confusao"]],x:["area","sacrificio","confusao","cura"]},
 mulambo:{p:["removebuff","limpeza"],h:["area","sacrificio","removebuff","limpeza","cura"],
  r:[["area","sacrificio","removebuff","limpeza","cura"],["area","sacrificio","removebuff","limpeza","cura"],
     ["area","sacrificio","removebuff","limpeza","cura"]],x:["area","sacrificio","limpeza","cura"]},
 setesaias:{p:["troca","debuff"],h:["area","sacrificio","debuff","cura"],
  r:[["area","sacrificio","debuff","cura"],["area","sacrificio","debuff","cura"],
     ["area","sacrificio","debuff","cura"]],x:["area","sacrificio","debuff","cura"]},
 orunmila:{p:["destino","naocai"],h:["dano","destino","critico","limpeza","marca"],
  r:[["dano","destino","critico","limpeza"],["dano","destino","critico","limpeza"],
     ["dano","destino","critico","limpeza","marca"]],
  x:["revive","limpeza","orbe","critico","cura","escudo"]},
 iyami:{p:["medo","imune","removebuff"],h:["dano","roubo","morte"],
  r:[["dano","roubo"],["dano","roubo"],["dano","roubo","morte"]],
  x:["area","removebuff","naolevanta","cura","buff"]},
 cuca:{p:["sono","debuff"],h:["dano","sono"],
  r:[["dano"],["dano","sono"],["dano","sono","cura"]],x:["area","sono","cura"]},
 mula:{p:["queimadura","buff"],h:["dano","queimadura"],
  r:[["dano","queimadura"],["dano","queimadura"],["area","queimadura"]],x:["area","queimadura","buff"]},
 saci:{p:["contra","invisivel","orbe"],h:["dano","troca"],
  r:[["dano"],["dano","troca","debuff"],["area","troca","confusao"]],x:["area","roubo","confusao","invisivel"]},
 curupira:{p:["debuff","dano"],h:["dano","debuff"],
  r:[["dano","debuff"],["dano","debuff"],["area","debuff"]],x:["area","debuff","critico"]},
 iara:{p:["confusao","cura"],h:["dano","confusao"],
  r:[["dano"],["dano","confusao"],["area","confusao"]],x:["area","confusao","escudo"]},
 boto:{p:["buff","debuff","orbe"],h:["dano","confusao"],
  r:[["dano"],["dano","confusao"],["area","confusao"]],x:["area","confusao","buff","cura"]},
 lobisomem:{p:["buff","cura"],h:["dano","sangramento"],
  r:[["dano"],["dano","sangramento"],["dano","sangramento","medo"]],x:["area","sangramento","buff"]},
 corposeco:{p:["debuff","cura"],h:["dano","debuff"],
  r:[["dano"],["dano","debuff"],["area","debuff"]],x:["area","debuff","cura"]},
 negrinho:{p:["cura","orbe","escudo"],h:["dano","debuff","cura"],
  r:[["dano","debuff"],["dano","debuff","cura"],["dano","debuff","cura"]],x:["area","debuff","cura","escudo"]},
 homemdosaco:{p:["buff","escudo"],h:["dano","medo","roubo"],
  r:[["dano","medo"],["dano","medo","roubo"],["dano","medo","roubo"]],x:["area","roubo","medo","escudo"]},
 boitata:{p:["queimadura","debuff"],h:["dano","queimadura","debuff"],
  r:[["dano","queimadura"],["dano","queimadura"],["area","queimadura"]],x:["area","queimadura","medo"]},
 xibungo:{p:["cura","dano"],h:["dano","medo","cura"],
  r:[["dano","medo"],["dano","medo","cura"],["dano","medo","cura"]],x:["area","cura"]}
};
/* ícones da passiva de grupo (Passiva 2 em diante) */
const GROUP_ICONS={
 "Guerreiro Branco":["buff","orbe"],
 "Família Real":["critico","escudo","orbe"],
 "Orixá da Criação":["imune","buff","orbe"],
 "Povo da Rua":["sacrificio","dano","cura","orbe"],
 "Família Unjí":["imune","cura","limpeza","revive"],
 "Fogo Vivo":["queimadura","dano"],
 "Folclore Brasileiro":["debuff","dano","sono"]
};
/* nome curto da passiva quando o texto não traz nome antes dos dois-pontos */
const PASSIVE_NAME={obaluaye:"Doença e retorno",oyaraiofogo:"Tempestade Acesa"};
function tagIconsHtml(c){
  /* cada slot: ícone + nome da característica escrito embaixo + tipo
     (Elemento, Classe, Grupo, Raridade) — padrão de todos os 38. */
  const items=[
    {html:elemUico(c),name:elemLabel(c),kind:elemsOf(c).length>1?"Elementos":"Elemento",
     desc:elemsOf(c).length>1
       ?c.name+" tem dois elementos: "+elemLabel(c)+". O símbolo é metade de um, metade do outro, e ele aparece nos filtros dos dois."
       :"Elemento de "+c.name+". A etiqueta de elemento identifica o personagem e serve para filtrar na seleção."},
  ];
  if(clsOf(c))items.push({icon:CLS_ICON[clsOf(c)],name:clsOf(c),kind:"Classe",
     desc:"Classe de "+c.name+": o estilo de luta dele. A etiqueta de classe identifica o personagem e serve para filtrar na seleção."});
  labelsOf(c).forEach(l=>items.push({seal:l.info.seal,name:l.info.plural,kind:"Grupo",
    desc:"Grupo de "+c.name+". Membros do mesmo grupo juntos em campo ativam a passiva do grupo (veja a Passiva 2 nas habilidades)."}));
  items.push(rarityOf(c)==="alta"
    ?{icon:"raridade",name:"Raridade alta",kind:"",
      desc:"Personagem de raridade alta: mais difícil de conseguir na Invocação. No revive comum, volta com 25% do HP."}
    :{icon:"raridade",name:"Padrão",kind:"Raridade",
      desc:"Personagem de raridade padrão. No revive comum, volta com 20% do HP."});
  return '<div class="tag-icons" role="group" aria-label="Características de '+c.name+' — nome escrito abaixo de cada ícone; toque num slot para ver a descrição">'+
    items.map(it=>{
      const label=it.kind?it.kind+": "+it.name:it.name;
      return '<button type="button" class="tag-ico" aria-pressed="false" title="'+label+'" '+
        'data-pop-name="'+label+'" data-pop-desc="'+it.desc+'" '+
        'aria-label="'+label+'. '+it.desc+' Toque para ver a descrição.">'+
        (it.seal||it.html||uIcon(it.icon))+
        '<span class="tag-cap-name">'+it.name+"</span>"+
        '<span class="tag-cap-kind" aria-hidden="true">'+(it.kind||"&nbsp;")+"</span></button>";
    }).join("")+"</div>";
}
function skillRowHtml(c,key,kind,name,frameCls,icons,bodyHtml,rankPips){
  /* arte própria se houver; senão a mini moldura mostra, grande, o
     ícone da característica principal da habilidade */
  const art=(SKILL_ART[c.id]&&SKILL_ART[c.id][key])||("ico-"+icons[0]);
  const vb=art.indexOf("art-")===0?"0 0 96 96":"0 0 48 48";
  return '<div class="skill-row'+(key==="ult"?" ex-row":"")+'">'+
    '<div class="skill-head" role="button" tabindex="0" aria-expanded="false" aria-controls="skbody-'+key+'" '+
      'aria-label="'+kind+" "+name+": "+uIconNames(icons)+'. Toque para ver a descrição completa. Toque num ícone para saber o que ele faz.">'+
      '<span class="sk-frame '+frameCls+'" aria-hidden="true"><svg viewBox="'+vb+'"><use href="#'+art+'"></use></svg></span>'+
      '<span class="skill-main"><span class="skill-kind">'+kind+'</span>'+
      '<span class="skill-name">'+name+'</span>'+
      '<span class="skill-icons">'+icons.map(uIconBtn).join("")+"</span>"+
      (rankPips?'<span class="skill-rankpips" aria-hidden="true"><span class="rankpip r1">'+rankStarIcons(1)+'bronze</span><span class="rankpip r2">'+rankStarIcons(2)+'prata</span><span class="rankpip r3">'+rankStarIcons(3)+'dourado</span></span>':"")+
      '</span><span class="skill-chev" aria-hidden="true">▾</span></div>'+
    '<div class="skill-body" id="skbody-'+key+'" hidden>'+bodyHtml+"</div></div>";
}
function skillIconsHtml(c){
  const kit=SKILL_ICONS[c.id];
  const passiveName=PASSIVE_NAME[c.id]||(c.passive.split(":")[0]||"").trim();
  const rows=[];
  rows.push(skillRowHtml(c,"passive",labelsOf(c).length?"Passiva 1":"Passiva",
    passiveName.length<=34?passiveName:"Passiva","passive",
    kit.p,"<p>"+rankStarsHtml(c.passive)+"</p>"));
  labelsOf(c).forEach((l,i)=>{
    rows.push(skillRowHtml(c,"passive"+(i+2),"Passiva "+(i+2),l.info.plural,"passive",
      GROUP_ICONS[l.name]||["buff"],"<p>"+rankStarsHtml(l.info.passive2)+"</p>"));
  });
  const rankLines=c.h1.ranks.map((r,i)=>{
    const ricons=(kit.r&&kit.r[i])||kit.h;
    const art=(SKILL_ART[c.id]&&SKILL_ART[c.id].h1)||("ico-"+ricons[0]);
    const vb=art.indexOf("art-")===0?"0 0 96 96":"0 0 48 48";
    return '<div class="skill-rankline"><span class="sk-frame mini rank'+(i+1)+'" aria-hidden="true"><svg viewBox="'+vb+'"><use href="#'+art+'"></use></svg></span>'+
      '<span class="rk-txt">'+rankStarIcons(i+1,"lg")+" "+skillText(r)+
      '<span class="skill-icons" style="margin-top:5px">'+ricons.map(uIconBtn).join("")+"</span></span></div>";
  }).join("");
  rows.push(skillRowHtml(c,"h1","Habilidade 1",c.h1.name,"rank3",kit.h,
    rankDescHtml(c.h1.desc)+rankLines,true));
  rows.push(skillRowHtml(c,"ult","Exclusiva ◆",c.ult.name,"ex",kit.x,
    rankDescHtml(c.ult.desc)+"<p>"+skillText(c.ult)+"</p>"));
  return '<div class="skills-head"><h3>Habilidades</h3>'+
    '<button type="button" class="legend-btn" id="btnIconLegend" aria-expanded="false" aria-controls="iconLegend">'+
    uIcon("legenda")+"Legenda dos ícones</button></div>"+
    '<p class="skills-hint">Toque num ícone para saber o que ele faz. Toque na habilidade para abrir a descrição completa.</p>'+
    '<div class="icon-legend" id="iconLegend" hidden><h4>O que cada ícone quer dizer</h4><div class="legend-grid">'+
    UICON_ORDER.map(k=>'<button type="button" class="legend-item" data-uicon="'+k+'" aria-label="Ícone '+UICONS[k].name+': '+UICONS[k].desc+'">'+uIcon(k)+"<div><b>"+UICONS[k].name+"</b><span>"+UICONS[k].desc+"</span></div></button>").join("")+
    "</div></div>"+
    '<div class="skill-rows">'+rows.join("")+"</div>";
}
function wireSkillIcons(box){
  box.querySelectorAll(".skill-head").forEach(head=>{
    const toggle=()=>{
      const row=head.parentElement,body=row.querySelector(".skill-body");
      const open=body.hidden;
      body.hidden=!open;
      row.classList.toggle("open",open);
      head.setAttribute("aria-expanded",open);
      closeIconPop();
    };
    head.addEventListener("click",e=>{
      if(e.target.closest(".uico-btn"))return; /* ícone tem o toque dele */
      toggle();
    });
    head.addEventListener("keydown",e=>{
      if((e.key==="Enter"||e.key===" ")&&!e.target.closest(".uico-btn")){
        e.preventDefault();toggle();
      }
    });
  });
  /* tocar num ícone universal (habilidade, rank ou legenda) mostra o
     balãozinho com nome e descrição — é assim que a pessoa aprende a
     identificar todos os ícones do jogo */
  box.querySelectorAll("[data-uicon]").forEach(btn=>{
    btn.addEventListener("click",e=>{
      e.stopPropagation();
      const k=btn.dataset.uicon;
      showIconPop(btn,uIcon(k),UICONS[k].name,UICONS[k].desc);
    });
  });
  box.querySelectorAll(".tag-ico,.stat-chip[data-pop-name]").forEach(btn=>{
    btn.addEventListener("click",e=>{
      e.stopPropagation();
      const was=btn.classList.contains("on");
      box.querySelectorAll(".tag-ico.on").forEach(b=>{b.classList.remove("on");b.setAttribute("aria-pressed","false")});
      if(btn.classList.contains("tag-ico")&&!was){btn.classList.add("on");btn.setAttribute("aria-pressed","true")}
      const ico=btn.querySelector(".uico,.race-seal");
      showIconPop(btn,ico?ico.outerHTML:"",btn.dataset.popName,btn.dataset.popDesc);
    });
  });
  const legendBtn=box.querySelector("#btnIconLegend"),legend=box.querySelector("#iconLegend");
  if(legendBtn&&legend)legendBtn.addEventListener("click",()=>{
    legend.hidden=!legend.hidden;
    legendBtn.setAttribute("aria-expanded",!legend.hidden);
    closeIconPop();
  });
  /* rolar a ficha (ou qualquer contêiner) fecha o balãozinho pelo
     listener global em captura de wireIconPopDismiss */
}
let battleDetailUnit=null,battleDetailTimer=null;
function showDetail(c){
  battleDetailUnit=null;$("detailModal").classList.remove("battle-detail");
  const vars=variantsOf(c);
  const icons=!!SKILL_ICONS[c.id]; /* ficha compacta de ícones: padrão de todos os 38 */
  const ranks=c.h1.ranks.map((r,i)=>"<li>"+rankStarIcons(i+1,"lg")+" "+skillText(r)+"</li>").join("");
  $("detailBox").classList.toggle("detail-compact",icons);
  closeIconPop();
  $("detailBox").innerHTML='<div class="back-row"><button class="back-btn" type="button" data-nav="back">← Voltar</button></div>'+'<div class="detail-head">'+detailArtHtml(c)+'<div class="detail-info">'+
   (icons?'<div class="detail-title-row"><h2>'+c.name+'</h2><span class="detail-role">'+c.role+"</span></div>"
     :"<h2>"+c.name+"</h2><p style='color:var(--gold2);font-style:italic;margin:0'>"+c.role+"</p>")+
   (icons?tagIconsHtml(c)
     :'<div class="ec-row" style="display:flex;gap:5px;margin-top:7px;flex-wrap:wrap"><span class="ec-chip">'+elemLabel(c)+'</span>'+(clsOf(c)?'<span class="ec-chip cls">'+clsOf(c)+'</span>':"")+'<span class="rarity-chip'+(rarityOf(c)==="alta"?" alta":"")+'">'+rarityLabel(c)+"</span></div>"+
      detailLabelsHtml(c))+
   (icons?'<div class="stat-chips">'+
     '<button type="button" class="stat-chip" data-pop-name="HP — vida" data-pop-desc="Pontos de vida de '+c.name+': quando o HP chega a zero, ele cai. Cura e escudo protegem o HP." aria-label="HP '+c.hp+'. Toque para ver a descrição.">'+uIcon("hp")+"<small>HP</small> "+c.hp+"</button>"+
     '<button type="button" class="stat-chip" data-pop-name="ATQ — ataque" data-pop-desc="Ataque de '+c.name+': é a base do dano das habilidades (os % da descrição multiplicam este número)." aria-label="ATQ '+c.atk+'. Toque para ver a descrição.">'+uIcon("atk")+"<small>ATQ</small> "+c.atk+"</button>"+
     '<button type="button" class="stat-chip" data-pop-name="DEF — defesa" data-pop-desc="Defesa de '+c.name+': reduz em '+c.def+'% o dano que ele recebe. Perfuração ignora parte dela." aria-label="DEF '+c.def+'%. Toque para ver a descrição.">'+uIcon("def")+"<small>DEF</small> "+c.def+"%</button></div>"
     :"<p>HP "+c.hp+" · ATQ "+c.atk+" · DEF "+c.def+"%"+"</p>")+
   '</div></div>'+
   (vars.length?(icons
     ?'<div class="detail-variant">⚠ '+(c.base?"Variante de "+byId[c.base].name:"Mesmo orixá que "+vars.map(v=>v.name).join(" e "))+" — só um por equipe.</div>"
     :'<div class="detail-variant">⚠ '+(c.base?"Variante de "+byId[c.base].name+". ":"")+"Não entra na mesma equipe que "+vars.map(v=>v.name).join(" nem ")+" — mesmo orixá, só um por equipe.</div>"):"")+
   (window.__accReady&&!isUnlocked(c.id)
     ?'<div class="detail-locked">🔒 Ainda não desbloqueado — '+unlockHowText(c.id)+'. Enquanto estiver trancado, ele não entra no time nem recebe upgrade.</div>'
     :"")+
   (icons?skillIconsHtml(c)
     :passivesHtml(c)+
      "<h3>Habilidade — "+c.h1.name+"</h3>"+rankDescHtml(c.h1.desc)+"<ul>"+ranks+"</ul>"+
      "<h3>Exclusiva — "+c.ult.name+"</h3>"+rankDescHtml(c.ult.desc)+"<p>"+skillText(c.ult)+"</p>")+
   (window.__accReady&&typeof showUpgrade==="function"&&isUnlocked(c.id)
     ?'<button class="btn" id="btnDetailUpgrade" type="button" style="width:100%;margin-top:10px;min-height:50px">⬆ Upgrade de '+c.name+" ("+rarityLabel(c).toLowerCase()+")</button>":"")+
   '<button class="btn primary" type="button" style="width:100%;margin-top:10px" data-nav="back">← Voltar</button>';
  $("detailModal").classList.remove("hidden");
  $("detailBox").scrollTop=0;
  if(icons)wireSkillIcons($("detailBox"));
  const ub=$("btnDetailUpgrade");
  if(ub)ub.addEventListener("click",()=>showUpgrade(c.id));
}
$("detailModal").addEventListener("click",e=>{if(e.target.id==="detailModal"){e.currentTarget.classList.add("hidden");closeIconPop()}});
/* Retrato do personagem também abre as informações (pedido do Jeferson,
   2026-12-27): tocar na arte marcada com data-portrait-info abre a
   ficha completa na hora, sem disparar a ação da tela (upgrade,
   prioridade, baú) — essa continua no nome/rodapé do card. Na tela
   de seleção é o contrário (pedido dele no mesmo dia): tocar no
   card/retrato só seleciona, e a ficha abre só no ícone ⓘ do card,
   por isso a grade de seleção e as casas da formação não levam
   data-portrait-info. Carta já colocada no slot de ação abre o
   detalhe da carta. Na batalha, o personagem no campo já abria a ficha
   resumida ao toque (onUnitTap); a carta na mão continua tocando para
   jogar e segurando para detalhes, para não quebrar o planejamento. */
document.addEventListener("click",e=>{
  const slotCard=e.target.closest?e.target.closest("[data-slot-card-info]"):null;
  if(slotCard){
    const entry=B&&B.queue.find(x=>x.card.uid===Number(slotCard.dataset.slotCardInfo));
    if(entry){e.preventDefault();e.stopPropagation();showCardDetail(entry.card)}
    return;
  }
  const portrait=e.target.closest?e.target.closest("[data-portrait-info]"):null;
  if(!portrait)return;
  /* soltar o arrasto da formação não abre a ficha sem querer */
  const sup=typeof slotDragSuppress!=="undefined"?slotDragSuppress:null;
  if(sup&&Date.now()-sup.t<600&&Math.hypot(e.clientX-sup.x,e.clientY-sup.y)<6)return;
  const c=byId[portrait.dataset.portraitInfo];
  if(!c)return;
  e.preventDefault();e.stopPropagation();
  /* resultado do summon fica acima da ficha: sobe a ficha só nesse caso */
  $("detailModal").style.zIndex=portrait.closest("#summonModal")?"130":"";
  showDetail(c);
},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&battleDetailUnit&&!$("detailModal").classList.contains("hidden"))
    $("detailModal").classList.add("hidden");
});

/* ===== Ficha resumida na batalha: toque em qualquer personagem (aliado ou
   inimigo, em qualquer momento) — efeitos atuais primeiro, com descrição
   curta e turnos restantes; habilidades só nos números, sem o texto longo.
   A batalha NÃO pausa: o relógio de planejamento e a execução continuam
   atrás da ficha, e a parte "Agora" se atualiza sozinha enquanto ela
   estiver aberta. Fecha no ✕, no Fechar, tocando fora ou com Esc. */
const BD_FXICON={burn:"🔥",poison:"☠",disease:"☣",bleed:"🩸",electro:"⚡",confuse:"💫",stun:"✦",silence:"🤐",blind:"👁",mark:"🎯",atkDown:"⚔",defDown:"🛡",atkUp:"⚔",defUp:"🛡",critUp:"🎯",regen:"✚",invis:"🌫",taunt:"📣",healDown:"✚",immune:"🛡",undying:"♾",death:"☠",burnDmgUp:"🔥",ruaFechada:"🔒",medo:"🌙",destinoSelado:"✦",naoLevanta:"🌑",fraquezaRetorno:"↩",sonolento:"💤",sono:"🌙",perdido:"🧭",perdidoForte:"🧭",encantado:"💗",secura:"🏜",precDown:"👁"};
const bdNum=v=>{const n=Math.round(v*10)/10;return Number.isInteger(n)?String(n):String(n).replace(".",",")};
function bdFxDesc(k,val){
  const v=bdNum(val);
  switch(k){
    case "poison":case "disease":case "burn":case "bleed":
      return "Perde "+v+"% do HP por turno.";
    case "electro":return "Perde "+v+"% do HP por turno e tem 35% de chance de paralisar ao agir.";
    case "confuse":return v+"% de chance de atacar um aliado ao agir.";
    case "stun":return "Não age enquanto durar.";
    case "silence":return "Não usa habilidades enquanto durar.";
    case "blind":case "precDown":return v+"% de chance de errar os ataques.";
    case "mark":return "Recebe +"+v+"% de dano.";
    case "atkDown":return "Ataque reduzido em "+v+"%.";
    case "defDown":return "Defesa reduzida em "+v+"%.";
    case "healDown":return "Cura recebida reduzida em "+v+"%.";
    case "atkUp":return "Ataque aumentado em "+v+"%.";
    case "defUp":return "Defesa aumentada em "+v+"%.";
    case "critUp":return "Chance de crítico aumentada em "+v+"%.";
    case "regen":return "Cura "+v+"% do HP por turno.";
    case "invis":return "Não é alvo direto e recebe metade do dano em área. Sai da névoa ao atacar.";
    case "taunt":return "Os inimigos focam os ataques nele.";
    case "immune":return "Não recebe debuffs enquanto durar.";
    case "undying":return "Não cai: fica com 1 de HP.";
    case "burnDmgUp":return "+"+v+"% de dano em quem está queimando.";
    case "ruaFechada":return "Não recebe cura, buff nem escudo.";
    case "medo":return "Medo das Ìyámi: ataque reduzido em "+v+"%.";
    case "destinoSelado":return "O próximo ataque inimigo nele é crítico garantido.";
    case "naoLevanta":return "Se cair marcado, revive comum não traz de volta. Só Ọ̀rúnmìlà quebra; a limpeza de Oxolufan tira a marca.";
    case "fraquezaRetorno":return "Voltou de revive comum: ataque reduzido em "+v+"%.";
    case "sonolento":return "Sonolento da Cuca: ataque reduzido em "+v+"%. Se a Cuca repetir, vira Sono.";
    case "sono":return "Dormindo: não age. Acorda ao receber dano.";
    case "perdido":return "Perdido do Curupira: precisão reduzida em "+v+"%. Aliados do Curupira causam +10% de dano nele e curam 5% do HP ao acertá-lo.";
    case "perdidoForte":return "Perdido forte: precisão reduzida em "+v+"% e as habilidades perdem 1 rank.";
    case "encantado":return "Encantado: "+v+"% de chance de não agir ao usar uma habilidade.";
    case "secura":return "Secura do Corpo Seco: não pode curar enquanto durar.";
    default:return "";
  }
}
function bdFxRows(u){
  if(!u.alive)return '<div class="bd-empty">Caído em batalha.</div>';
  const rows=[];
  if(u.death>0)rows.push({good:false,icon:"☠",name:"Morte "+u.death+"/3",
    desc:"Com 3 acúmulos, cai na hora. Limpeza comum não remove.",turns:""});
  const groups={};
  u.effects.forEach(e=>{
    const key=e.k+"|"+e.t;
    const g=groups[key]||(groups[key]={k:e.k,t:e.t,stacks:0,val:0});
    g.stacks+=(e.stacks||1);g.val+=(e.v||0)*(e.stacks||1);
  });
  Object.values(groups)
    .sort((a,b)=>(GOODFX[a.k]?1:0)-(GOODFX[b.k]?1:0))
    .forEach(g=>{
      let name=FXNAME[g.k]||g.k;
      if(g.k==="atkUp")name="ATQ +"+bdNum(g.val)+"%";
      else if(g.k==="defUp")name="DEF +"+bdNum(g.val)+"%";
      else if(g.k==="critUp")name="CRIT +"+bdNum(g.val)+"%";
      else if(g.k==="atkDown")name="ATQ −"+bdNum(g.val)+"%";
      else if(g.k==="defDown")name="DEF −"+bdNum(g.val)+"%";
      else if(g.k==="healDown")name="Cura −"+bdNum(g.val)+"%";
      else if(g.stacks>1)name+=" ×"+g.stacks;
      rows.push({good:!!GOODFX[g.k],icon:BD_FXICON[g.k]||"✦",name:name,
        desc:bdFxDesc(g.k,g.val),turns:g.k==="destinoSelado"?"até o próximo ataque":g.t+" turno"+(g.t>1?"s":"")});
    });
  if(u.shield>0)rows.push({good:true,icon:"🛡",name:"Escudo",
    desc:"Absorve "+Math.round(u.shield)+" de dano antes do HP."+
      (u.shieldExplode?" Ao quebrar, explode "+u.shieldExplode+"% nos inimigos.":""),turns:""});
  if(u.critReady)rows.push({good:true,icon:"🎯",name:"Crítico garantido",
    desc:"O próximo ataque é crítico.",turns:""});
  if(u.nextDmgBonus>0)rows.push({good:true,icon:"⚔",name:"Próximo ataque +"+u.nextDmgBonus+"%",
    desc:"Dano extra só no próximo ataque.",turns:""});
  const st=u.stacks||{};
  if(st.vento>0)rows.push({good:true,icon:"🌪",name:"Vento ×"+st.vento,
    desc:"ATQ +"+(st.vento*5)+"%.",turns:""});
  if(st.rio>0)rows.push({good:true,icon:"🌊",name:"Rio ×"+st.rio,
    desc:"ATQ +"+(st.rio*6)+"% · DEF +"+(st.rio*4)+"%.",turns:""});
  if(st.xango>0)rows.push({good:true,icon:"🔥",name:"Fogo que Fica ×"+st.xango,
    desc:"ATQ +"+(st.xango*5)+"%.",turns:""});
  if(st.ibeji>0)rows.push({good:true,icon:"🧒",name:"Alegria ×"+st.ibeji,
    desc:"DEF +"+(st.ibeji*6)+"% · cura recebida +"+(st.ibeji*8)+"%.",turns:""});
  if(u.out)rows.push({good:false,icon:"🌙",name:"Fora de campo",
    desc:"Levado pelo folclore: não age, não é alvo nem pode ser curado. Volta em "+u.out+" turno"+(u.out>1?"s":"")+".",turns:""});
  if(isTransformed(u)){const tf=TF_FORMS[u.cid];
    rows.push({good:true,icon:tf.icon,name:"Transformado: "+tf.form,
      desc:u.cid==="lobisomem"?"ATQ +15% extra, ataques causam Sangramento, imune a Medo e roubo de vida de 20% do dano. Volta a homem e o contador de Lua Cheia zera."
        :u.cid==="boto"?"Esquiva +20% e cura 8% do HP por turno. Volta a homem de chapéu no fim do turno."
        :"Ataques queimam os vizinhos do alvo e perde 3% do HP por turno. Volta a mulher e os acúmulos zeram.",
      turns:st.tf+" turno"+(st.tf>1?"s":"")});}
  if(st.lua>0)rows.push({good:true,icon:"🌕",name:"Lua Cheia ×"+st.lua,
    desc:"ATQ +"+(st.lua*5)+"% e cura "+(isTransformed(u)?"20% do dano causado (roubo de vida da fera). Transformado na fera.":"5% do dano causado. Ganha acúmulo ao usar e ao fundir cartas dele; com 4 ele se transforma na fera por 3 turnos."),turns:""});
  if(st.fogo>0)rows.push({good:true,icon:"🔥",name:"Fogo do Pescoço ×"+st.fogo,
    desc:"ATQ +"+(st.fogo*6)+"%."+(isTransformed(u)?" Transformada na mula.":" Com 7 acúmulos ela se transforma na mula por 3 turnos. Um turno sem agir apaga todos os acúmulos."),turns:""});
  if(u.cid==="boto"&&!isTransformed(u))rows.push(st.chapeu
    ?{good:true,icon:"🎩",name:"Chapéu de Festa posto",desc:"ATQ +15% e inimigos com −15% de precisão contra ele. Crítico derruba o chapéu: ele se transforma em boto (+2 orbes).",turns:""}
    :{good:false,icon:"🎩",name:"Chapéu caiu",desc:"Sem o bônus da festa.",turns:""});
  if(st.noite>0)rows.push({good:true,icon:"🌙",name:"Fome da Noite ×"+st.noite,
    desc:"ATQ +"+(st.noite*10)+"% permanente (alimentou-se de quedas).",turns:""});
  if(!rows.length)return '<div class="bd-empty">Sem buff nem debuff agora.</div>';
  return '<div class="bd-fx">'+rows.map(r=>
    '<div class="bd-fxrow '+(r.good?"good":"bad")+'"><div class="bd-fxico" aria-hidden="true">'+r.icon+"</div>"+
    '<div class="bd-fxmain"><b>'+r.name+"</b>"+(r.desc?"<span>"+r.desc+"</span>":"")+"</div>"+
    (r.turns?'<span class="bd-turns">'+r.turns+"</span>":"")+"</div>").join("")+"</div>";
}
function battleLiveHtml(u){
  const hpPct=clamp(u.hp/u.maxHp*100,0,100);
  const planning=B&&!B.over&&!B.busy&&B.turn==="player";
  const atk=Math.round(effAtk(u)),def=Math.round(effDef(u));
  const crit=Math.min(100,Math.round(critChance(u,null)));
  return '<div class="bd-hpbar"><div class="bd-hpfill'+(u.side==="enemy"?" foe":"")+(hpPct<35?" low":"")+
    '" style="width:'+hpPct+'%"></div><div class="bd-hpnum">HP '+Math.max(0,Math.round(u.hp))+" / "+u.maxHp+
    (u.shield>0?" · 🛡 "+Math.round(u.shield):"")+"</div></div>"+
    '<div class="bd-stats">'+
    '<span class="bd-stat">ATQ '+atk+(atk!==Math.round(u.atkBase||u.c.atk)?' <small>(base '+Math.round(u.atkBase||u.c.atk)+")</small>":"")+"</span>"+
    '<span class="bd-stat">DEF '+def+"%"+(def!==u.c.def?' <small>(base '+u.c.def+"%)</small>":"")+"</span>"+
    '<span class="bd-stat">CRIT '+crit+"%</span>"+
    '<span class="bd-stat" aria-label="Orbes '+u.orbs+' de 5">Orbes <span aria-hidden="true"><span class="orbs-on">'+"◉".repeat(u.orbs)+'</span><span class="orbs-off">'+"◉".repeat(Math.max(0,5-u.orbs))+"</span></span></span>"+
    (planning?'<span class="bd-stat timer'+(timeLeft<=8?" urgent":"")+'">⏱ '+Math.max(0,Math.ceil(timeLeft))+"s para planejar</span>":"")+
    "</div>"+
    (u.upg&&(u.upg.h1>1||u.upg.passive>1||u.upg.ex>1)
      ?'<div class="bd-stats"><span class="bd-stat">⬆ Upgrades: H1 nv '+u.upg.h1+" (+"+((u.upg.h1-1)*3)+"%) · Passiva nv "+u.upg.passive+" (+"+((u.upg.passive-1)*3)+"%) · EX nv "+u.upg.ex+" (+"+((u.upg.ex-1)*3)+"%)</span></div>"
      :"")+
    '<div class="bd-sec">Agora — buffs e debuffs</div>'+bdFxRows(u);
}
function shortSkillText(sk,fallback){
  let t=skillText(sk);
  if(sk.sac)t=t.replace(/^🌙 SACRIFÍCIO \(Companhia de Èṣù\)[^·]*/,
    "🌙 Sacrifício: "+sk.sac+"% do HP de 1 aliado → +"+sk.sacDmg+"% de dano (de rua: +"+sk.sacRuaDmg+"% e vampirismo de "+sk.vamp+"%)");
  if(sk.sacSelf)t=t.replace(/^🌙 SACRIFÍCIO PRÓPRIO \(Companhia de Èṣù\)[^·]*/,
    "🌙 Sacrifício próprio: "+sk.sacSelf+"% do HP → +"+sk.sacDmg+"% de dano e a equipe cura "+sk.ruaHeal+"%");
  if(sk.explodeBurns)t=t.replace(/Explode as queimaduras[^·]*/,
    "Explode as queimaduras: +"+sk.explodeBurns+"% por acúmulo, zera e reaplica");
  return t||fallback||"";
}
function showBattleDetail(u){
  if(!B||!u)return;
  const c=u.c;
  battleDetailUnit=u;
  $("detailBox").classList.remove("detail-compact");closeIconPop();
  const labelChips=labelsOf(c).map(l=>{
    const n=Math.min(l.info.max,alliesOf(u).filter(x=>hasLabel(x.c,l.name)).length);
    const bonus=n>0?l.info.bonus(n):"";
    return '<span class="bd-label">'+l.info.plural+" "+n+"/"+l.info.max+(bonus?" · "+bonus:"")+"</span>";
  }).join("");
  const ranks=c.h1.ranks.map((r,i)=>
    '<div class="bd-rank"><b>'+"★".repeat(i+1)+"</b><span>"+shortSkillText(r,c.h1.desc)+"</span></div>").join("");
  const tfInfo=isTransformed(u)?TF_FORMS[u.cid]:null;
  $("detailBox").innerHTML=
    '<div class="bd-head"><div class="bd-thumb" style="'+artStyle(c,tfInfo?(c.artTf||c.art):null)+';--c:'+c.color+'"></div>'+
    '<div class="bd-title"><h2>'+c.name+(tfInfo?" · "+tfInfo.icon+" "+tfInfo.form:"")+'<span class="bd-side '+(u.side==="player"?"ally":"foe")+'">'+
      (u.side==="player"?"Aliado":"Inimigo")+"</span></h2>"+
    '<div class="bd-sub">'+c.role+" · "+elemLabel(c)+(clsOf(c)?" · "+clsOf(c):"")+"</div></div>"+
    '<button class="bd-close" type="button" data-nav="back" aria-label="Fechar detalhes de '+c.name+'">✕</button></div>'+
    '<div id="bdLive">'+battleLiveHtml(u)+"</div>"+
    '<div class="bd-sec">Habilidades</div>'+
    '<div class="bd-skill"><h4><span class="bd-tag">H1</span>'+c.h1.name+
      (u.upg&&u.upg.h1>1?' <small>· nv '+u.upg.h1+", bônus de efeito +"+((u.upg.h1-1)*3)+"%</small>":"")+"</h4>"+ranks+"</div>"+
    '<div class="bd-skill ex"><h4><span class="bd-tag">EX ◆</span>'+c.ult.name+
      (u.upg&&u.upg.ex>1?' <small>· nv '+u.upg.ex+", bônus de efeito +"+((u.upg.ex-1)*3)+"%</small>":"")+"</h4>"+
      '<div class="bd-rank"><b>◆</b><span>'+shortSkillText(c.ult,c.ult.desc)+"</span></div></div>"+
    '<div class="bd-sec">Passiva'+(u.upg&&u.upg.passive>1?" · nv "+u.upg.passive+", bônus de efeito +"+((u.upg.passive-1)*3)+"%":"")+'</div><p class="bd-passive">'+c.passive+"</p>"+
    (labelChips?'<div class="bd-labels">'+labelChips+"</div>":"")+
    '<button class="btn primary" type="button" style="width:100%;margin-top:14px" data-nav="back">← Voltar</button>';
  const modal=$("detailModal");
  modal.classList.add("battle-detail");
  modal.classList.remove("hidden");
  $("detailBox").scrollTop=0;
  const closeBtn=$("detailBox").querySelector(".bd-close");
  if(closeBtn)closeBtn.focus({preventScroll:true});
  /* a batalha segue atrás da ficha: só a parte "Agora" se atualiza */
  if(battleDetailTimer)clearInterval(battleDetailTimer);
  let lastLive=$("bdLive").innerHTML;
  battleDetailTimer=setInterval(()=>{
    if(battleDetailUnit!==u||modal.classList.contains("hidden")||!B){
      clearInterval(battleDetailTimer);battleDetailTimer=null;return;
    }
    if(document.hidden)return; /* aba oculta: nada para atualizar */
    const live=$("bdLive");if(!live)return;
    const html=battleLiveHtml(u);
    if(html!==lastLive){lastLive=html;live.innerHTML=html}
  },1000);
}

/* ===== Batalha: estado ===== */
let B=null; // {player:[units],enemy:[units],hand:[],enemyHand:[],actions,round,turn,busy,over,targeting}
let session={}; // desempenho acumulado da sessão p/ ranking
let cardSeq=1;
/* Ações por turno conforme quem está vivo no começo do turno do lado:
   5 vivos = 4 ações · 4 = 3 · 3 = 2 · 2 = 2 · 1 = 2. Isso é só o
   número de USO: as cartas continuam chegando no mesmo número do
   início (mão enche até 8, ver fillHandFor), sem cair junto com os
   vivos. Vale para jogador, IA e PvP. */
function aliveCount(side){return B?(side==="player"?B.player:B.enemy).filter(u=>u.alive&&!u.out).length:0}
function actionLimitForCount(n){return n>=5?4:n===4?3:n===3?2:n===2?2:n===1?2:0}
function actionLimitFor(side){return actionLimitForCount(aliveCount(side))}
function makeUnit(cid,side,mult){
  const c=byId[cid];
  const maxHp=Math.round(c.hp*(mult?mult.hp:1));
  return {cid,side,c,hp:maxHp,maxHp,atkBase:c.atk*(mult?mult.atk:1),orbs:0,shield:0,effects:[],alive:true,
    upg:{h1:1,passive:1,ex:1}, /* Fase 2: níveis de upgrade (preenchidos no início; PvP/inimigos ficam 1) */
    stacks:{vento:0,rio:0,xango:0,ibeji:0,noite:0,lua:0,luaHold:0,luaArmed:0,fogo:0,peso:0,chapeu:cid==="boto"?1:0,tf:0},out:0,outReturn:null,_acted:false,reviveUsed:false,revivesUsed:0,familyReviveUsed:false,hunterRevivesUsed:0,ayraSaves:0,destinoTrocadoUsed:false,death:0,esuDrainUsed:false,critReady:false,critPity:0,nextDmgBonus:0,attacked:false,shieldExplode:0,shieldOwner:null,
    stats:{dmg:0,heal:0,taken:0,kills:0,ults:0}};
}
/* Fase 2 — bônus de upgrade na batalha: +3% de efeito por nível acima
   do 1 (até +12% no nível 5), só nos valores numéricos que o motor já
   calcula (dano, cura, escudo e equivalentes). Chances, durações e
   orbes não sobem. Nível 1 = multiplicador 1: luta exatamente como
   antes. PvP normalizado: ninguém entra com upgrade (startBattle). */
function upgMult(u,track){
  const lv=u&&u.upg?Math.max(1,Math.min(5,Math.floor(u.upg[track])||1)):1;
  return 1+0.03*(lv-1);
}
const passMult=u=>upgMult(u,"passive");
const UPG_FX_KINDS={atkUp:1,atkDown:1,defUp:1,defDown:1,critUp:1,mark:1,burn:1,poison:1,bleed:1,disease:1,electro:1,regen:1,healDown:1,burnDmgUp:1};
function scaleSkillForUpgrade(actor,sk,isUlt){
  const m=upgMult(actor,isUlt?"ex":"h1");
  if(m===1||!sk||sk._upgScaled)return sk;
  const out={...sk,_upgScaled:true};
  ["d","h","s","splash","chainPct","counterAlly","explodeBurns","debuffToDmg",
   "warriorShield","warriorHeal","warriorNextDmg","shieldNextDmg","shieldExplode",
   "hunterHeal","hunterShield","restHeal",
   "ruaHeal","ruaShieldSac","selfHealDmg","vamp","spreadFallback"]
   .forEach(k=>{if(typeof out[k]==="number")out[k]=out[k]*m});
  ["fx","fx2","fx3","fx4"].forEach(k=>{
    const f=out[k];
    if(f&&UPG_FX_KINDS[f.k]&&typeof f.v==="number")out[k]={...f,v:f.v*m};
  });
  return out;
}
/* ===== Transformação (Lobisomem, Boto e Mula) =====
   stacks.tf = turnos restantes da forma transformada, contados no
   fim do turno do dono (decrementSide): 2 = o resto deste turno +
   o próximo turno dele. A imagem troca no campo e na carta
   (artTf; placeholder da arte base com aura até as artes de
   transformação chegarem) e a borda do card brilha no momento da
   troca (classe .transform-flash). */
const TF_FORMS={
 lobisomem:{form:"Fera",short:"Fera",back:"Homem",icon:"🐺",color:"#a8c0e8",glow:"rgba(168,192,232,.95)"},
 boto:{form:"Boto",short:"Boto",back:"Homem de chapéu",icon:"🐬",color:"#f28bb4",glow:"rgba(242,139,180,.95)"},
 mula:{form:"Mula sem Cabeça",short:"Mula",back:"Mulher",icon:"🔥",color:"#ff7a2e",glow:"rgba(255,122,46,.95)"}};
const isTransformed=u=>!!(u&&TF_FORMS[u.cid]&&u.stacks&&u.stacks.tf>0);
const tfArtOf=u=>isTransformed(u)?(u.c.artTf||u.c.art):u.c.art;
function flashTransform(u){
  if(!B)return;
  const info=TF_FORMS[u.cid];if(!info)return;
  const els=[];
  const ue=unitEl(u);if(ue)els.push(ue);
  if(u.side==="player")document.querySelectorAll(
    '.hcard[data-cid="'+u.cid+'"],.slot-card[data-cid="'+u.cid+'"]')
    .forEach(el=>els.push(el));
  els.forEach(el=>{
    el.style.setProperty("--tf-c",info.color);
    el.style.setProperty("--tf-glow",info.glow);
    el.classList.remove("transform-flash");void el.offsetWidth;
    el.classList.add("transform-flash");
    clearTimeout(el._tfTimer);
    el._tfTimer=setTimeout(()=>el.classList.remove("transform-flash"),1400);
  });
  try{const c=unitCenter(u);
    spawnParticles(c.x,c.y,ELEM[u.cid]||{c:info.color,c2:"#ffffff",kind:"spark"},22,64,true);
    impactRing(c.x,c.y,{c:info.color,c2:"#ffffff"},3);}catch(e){}
}
function setTransform(u,turns){
  const info=TF_FORMS[u.cid];
  if(!info||!u.alive)return false;
  const was=isTransformed(u);
  u.stacks.tf=Math.max(u.stacks.tf||0,turns||2);
  if(u.cid==="lobisomem"){u.stacks.lua=4;
    u.effects=u.effects.filter(e=>e.k!=="medo")}
  if(u.cid==="mula")u.stacks.fogo=7;
  if(u.cid==="boto")u.stacks.chapeu=0;
  if(!was){
    floatNum(u,info.icon+" "+info.form.toUpperCase()+"!","crit");
    log(info.icon+" TRANSFORMAÇÃO: "+u.c.name+" virou "+info.form+" por "+u.stacks.tf+" turno(s)!");
  }
  if(B)renderAll();
  flashTransform(u);
  return true;
}
function revertTransform(u){
  const info=TF_FORMS[u.cid];if(!info)return;
  u.stacks.tf=0;
  if(u.cid==="lobisomem"){u.stacks.lua=0;u.stacks.luaArmed=0;u.stacks.luaHold=0}
  if(u.cid==="mula")u.stacks.fogo=0;
  if(u.cid==="boto")u.stacks.chapeu=1;
  if(u.alive){floatNum(u,info.icon+" Voltou: "+info.back,"miss");
    log(info.icon+" "+u.c.name+" voltou a ser "+info.back+".")}
  if(B)renderAll();
  flashTransform(u);
}
function resetForm(u){ /* morte/revive: volta à forma base, sem brilho */
  if(!TF_FORMS[u.cid])return;
  u.stacks.tf=0;
  if(u.cid==="lobisomem"){u.stacks.lua=0;u.stacks.luaArmed=0;u.stacks.luaHold=0}
  if(u.cid==="mula")u.stacks.fogo=0;
  if(u.cid==="boto")u.stacks.chapeu=1;
}
function alliesOf(u){return (u.side==="player"?B.player:B.enemy).filter(x=>x.alive&&!x.out)}
function enemiesOf(u){return (u.side==="player"?B.enemy:B.player).filter(x=>x.alive&&!x.out)}
function hasFx(u,k){return u.effects.some(e=>e.k===k)}
function getFx(u,k){return u.effects.find(e=>e.k===k)}
function fxSum(u,k){return u.effects.filter(e=>e.k===k).reduce((s,e)=>s+e.v*(e.stacks||1),0)}
function fxSumSrc(u,k,src){return u.effects.filter(e=>e.k===k&&e.src===src).reduce((s,e)=>s+e.v*(e.stacks||1),0)}
function neighborsOf(u){const team=u.side==="player"?B.player:B.enemy;
  return team.filter(x=>x.alive&&!x.out&&x!==u&&x.row===u.row&&Math.abs((x.rowPos||0)-(u.rowPos||0))===1)}
function swapRow(u){const team=u.side==="player"?B.player:B.enemy;
  const other=team.filter(x=>x.alive&&!x.out&&x!==u&&x.row!==u.row)
    .sort((a,b)=>Math.abs((a.rowPos||0)-(u.rowPos||0))-Math.abs((b.rowPos||0)-(u.rowPos||0)))[0];
  if(!other)return false;
  [u.row,other.row]=[other.row,u.row];[u.rowPos,other.rowPos]=[other.rowPos,u.rowPos];
  [u.rowCount,other.rowCount]=[other.rowCount,u.rowCount];
  floatNum(u,"↕ trocou de fileira","miss");floatNum(other,"↕ trocou de fileira","miss");
  log("🌀 "+u.c.name+" trocou de fileira com "+other.c.name+".");return true}
/* Homem do Saco: Peso vira DEF; com 5, escudo e zera */
function gainPeso(actor,n){
  if(!actor||actor.cid!=="homemdosaco"||!actor.alive||!n)return;
  actor.stacks.peso=Math.min(5,(actor.stacks.peso||0)+n);
  floatNum(actor,"🎒 Peso "+actor.stacks.peso+"/5","crit");
  log("🎒 Saco Pesado: "+actor.c.name+" arrancou buff e o saco pesou ("+actor.stacks.peso+"/5, +"+(actor.stacks.peso*3)+"% de DEF).");
  if(actor.stacks.peso>=5){actor.stacks.peso=0;shieldUnit(actor,actor,12*passMult(actor));
    log("🎒 Saco Pesado: saco cheio — escudo de 12% e cargas zeradas.")}
}
function sendOut(actor,u,turns,returnFx,label){
  if(!u.alive||u.out)return false;
  u.out=turns;u.outReturn=returnFx||null;
  floatNum(u,label||"Fora de campo!","crit");
  log("🌙 "+u.c.name+" foi levado: fora de campo por "+turns+" turno(s).");
  return true}
function raceCount(u){return u.c.race?Math.min((RACES[u.c.race]||{}).max||3,alliesOf(u).filter(x=>x.c.race===u.c.race).length):0}
function auraAtk(u){let a=0;alliesOf(u).forEach(x=>{if(x.cid==="esu")a+=10*passMult(x);if(x.cid==="yemoja")a+=6*passMult(x);
  if(x.cid==="ogun"&&isWarrior(u))a+=10*passMult(x);
  if(x.cid==="ogunja"&&isWarrior(u))a+=12*passMult(x)});return a} // Ferreiro dos Guerreiros +10% · Matilha de Ògúnjá +12% (guerreiros)
function effAtk(u){
  let pct=100+(u.cid==="ayra"?20*passMult(u):0)+auraAtk(u)+(u.c.race==="Guerreiro Branco"?raceCount(u)*5:0)+(u.c.race==="Orixá da Criação"?10:0)+fxSum(u,"atkUp")-fxSum(u,"atkDown")
    -fxSum(u,"medo")-fxSum(u,"fraquezaRetorno")-fxSum(u,"sonolento")
    +(u.cid==="lobisomem"?(u.stacks.lua||0)*5*passMult(u):0)
    +(u.cid==="lobisomem"&&isTransformed(u)?15*passMult(u):0)
    +(u.cid==="mula"?(u.stacks.fogo||0)*6*passMult(u):0)
    +(u.cid==="boto"&&u.stacks.chapeu?15*passMult(u):0)
    +(u.stacks.vento*5+u.stacks.rio*6+u.stacks.xango*5)*passMult(u)+(u.stacks.noite||0)*10;
  const tr=u.side==="player"?towerRule("atkDown"):null;if(tr)pct-=tr.val; // Torre: Axé Pesado
  return (u.atkBase||u.c.atk)*Math.max(20,pct)/100;
}
function effDef(u){
  let d=u.c.def+(u.cid==="homemdosaco"?(u.stacks.peso||0)*3*passMult(u):0)+(u.c.race==="Guerreiro Branco"?raceCount(u)*3:0)+(u.c.race==="Orixá da Criação"?10:0)+fxSum(u,"defUp")-fxSum(u,"defDown")+(u.stacks.rio*4+u.stacks.ibeji*6)*passMult(u);
  const tr=u.side==="player"?towerRule("defDown"):null;if(tr)d-=tr.val; // Torre: Corpo Aberto
  const obAura=enemiesOf(u).find(x=>x.cid==="obatala");
  if(obAura)d*=1-0.10*passMult(obAura); // Paz que Sustenta: DEF inimiga −10%
  return clamp(d,0,75);
}
const isHunter=u=>baseOf(u.cid)==="oxossi"||baseOf(u.cid)==="logun"; // caçadores da Sombra da Jaqueira (base e variantes)
const apaokaBuffed=u=>isHunter(u)||u.cid==="oxumiponda"; // a Caçadora Dourada também recebe a Sombra da Jaqueira
const isCritIdentity=u=>isHunter(u)||u.c.race==="Família Real"; // mira que acumula até critar
const critMult=u=>u.cid==="oxumiponda"?1.85:u.c.race==="Família Real"?1.65:isHunter(u)?1.6:1.5;
/* Guerreiros (classe): Ògún e sua variante Ògúnjá (base:"ogun"), Ṣàngó, Ọya, Ọba e os Guerreiros Brancos.
   Ajustar esta lista quando Jeferson marcar a classe de cada orixá na grade. */
const WARRIORS={ogun:1,xango:1,oya:1,oba:1,ayra:1,oxoguian:1,jagun:1,lobisomem:1,xibungo:1};
const isWarrior=u=>!!WARRIORS[baseOf(u.cid)];
function critChance(u,target){let c=15+fxSum(u,"critUp")+(u.c.race==="Família Real"?raceCount(u)*10:0);
  if(isCritIdentity(u))c+=(u.critPity||0)*15; // mira acumulada: +15% por ataque sem critar, até critar
  const apaAura=alliesOf(u).find(x=>x.cid==="apaoka");
  if(apaokaBuffed(u)&&apaAura)c+=10*passMult(apaAura); // Sombra da Jaqueira: +10% de crítico
  alliesOf(u).forEach(x=>{if(x.cid==="oxossi"||x.cid==="ibeji")c+=10*passMult(x)});
  if(u.cid==="oxossi"&&target&&(target.shield>0||hasFx(target,"mark")))c+=25*passMult(u);
  if(u.cid==="oxossiibualamo"&&target&&hasFx(target,"mark"))c+=25*passMult(u);
  if(target&&B){const oru=alliesOf(target).find(x=>x.cid==="orunmila");
    if(oru)c-=15*passMult(oru)} // Olhos de Ifá: −15% de crítico contra o time dele
  const trE=u.side==="enemy"?towerRule("enemyCrit"):null;if(trE)c+=trE.val; // Torre: Olho do Caçador
  const trP=u.side==="player"?towerRule("critDown"):null;if(trP)c-=trP.val; // Torre: Mira Embaçada
  return Math.max(0,c)}
function log(msg){/* batalha limpa: sem log narrando a partida — só campo, efeitos e números */}
let skillCallTimer=null;
function skillCall(actor,skillName,isUlt,rank){
  if(isUlt||rank>=3)return; // EX tem cutscene e ★★★ tem o corte de perfil, ambos com o nome
  const el=$("skillCall");if(!el)return;
  const elem=ELEM[actor.cid]||{c:"#e6b85c"};
  el.style.setProperty("--sc",elem.c);
  el.innerHTML="<small>"+actor.c.name+" · Habilidade 1</small><b>"+skillName+(rank?" "+"★".repeat(rank):"")+"</b>";
  el.classList.remove("hidden","show");void el.offsetWidth;el.classList.add("show");
  clearTimeout(skillCallTimer);
  skillCallTimer=setTimeout(()=>el.classList.add("hidden"),1080/Math.max(animSpeed,0.01));
}
function banner(txt){const b=$("banner");$("bannerText").textContent=txt;b.classList.remove("hidden");
  const s=$("bannerText");s.style.animation="none";void s.offsetWidth;s.style.animation="";
  setTimeout(()=>b.classList.add("hidden"),1450/Math.max(animSpeed,0.01))}
const floatStack=new Map();
function floatNum(unit,txt,cls){
  const isSac=cls==="sac"||cls==="sac-heal"||cls==="sac-bonus";
  if(!isSac)txt=String(txt).replace(/^(-\d+)\s+.*$/,"$1").replace(" orbe"," ◉")
    .replace("CRIT garantido","CRIT!").replace("✦ reviveu","✦");
  const el=unitEl(unit);if(!el)return;
  const arena=$("field")||$("arena"),r=el.getBoundingClientRect(),ar=arena.getBoundingClientRect();
  const now=performance.now(),key=unit.side+"-"+unit.cid;
  const prev=floatStack.get(key)||{t:0,n:0};
  const n=(now-prev.t<420)?Math.min(prev.n+1,3):0;
  floatStack.set(key,{t:now,n});
  const s=document.createElement("span");s.className="floatnum "+(cls||"");
  if(cls==="critdmg"){ // golpe crítico: fonte, cor e tamanho bem diferentes do dano comum
    s.innerHTML='<span class="crit-label">CRÍTICO!</span><span class="crit-value">'+txt+"</span>";
    s.style.left=clamp(r.left-ar.left+r.width/2+rnd(-10,10),66,Math.max(66,ar.width-66))+"px";
    s.style.top=Math.max(2,r.top-ar.top-30)+"px";
    arena.appendChild(s);setTimeout(()=>s.remove(),1600);return;
  }
  if(cls==="sac"||cls==="sac-heal"){
    s.innerHTML='<span class="sac-label">'+(cls==="sac"?"🌙 SACRIFÍCIO":"🌙 VAMPIRISMO")+'</span><span class="sac-value">'+txt+"</span>";
    s.style.left=clamp(r.left-ar.left+r.width/2,58,Math.max(58,ar.width-58))+"px";
    s.style.top=Math.max(2,r.top-ar.top-26-n*20)+"px";
  }else{
    s.textContent=txt;
    s.style.left=(r.left-ar.left+r.width/2+rnd(-14,14))+"px";
    s.style.top=(r.top-ar.top+6-n*17)+"px";
  }
  arena.appendChild(s);
  const dur=(isSac?1550:cls==="heal"?1050:950)/Math.max(animSpeed,0.01);
  const rise=isSac?-78:-46;
  s.animate([
    {transform:"translate(-50%,10px) scale(.7)",opacity:0},
    {transform:"translate(-50%,0) scale(1.18)",opacity:1,offset:.14},
    {transform:"translate(-50%,-10px) scale(1)",opacity:1,offset:.36},
    {transform:"translate(-50%,"+rise+"px) scale(1)",opacity:0}
  ],{duration:dur,easing:"cubic-bezier(.22,1,.36,1)"}).onfinish=()=>s.remove();
}
let critLineTimer=null;
function critLine(actor,target,dmg){/* batalha limpa: o número CRÍTICO! já diz tudo */}
function critBurst(unit){ // explosão dourada + micro-pausa de impacto (hitstop)
  if(calmMode())return;
  const c=unitCenter(unit),gold={c:"#ffd23c",c2:"#fff3c4",kind:"spark"};
  spawnParticles(c.x,c.y,gold,14,50,false);
  impactRing(c.x,c.y,gold,3);
  arenaShake(2);fxHitstop(75);sfx("crit");
}
function unitEl(u){return document.querySelector('[data-unit="'+u.side+"-"+u.cid+'"]')}
const POS={enemy:{x:[11,30.5,50,69.5,89],y:[54,49,56,49,54],w:"min(18.5vw,126px)"},
           player:{x:[11,30.5,50,69.5,89],y:[97,92,99,92,97],w:"min(21vw,162px)"}};
function skillType(sk,isUlt){
  if(isUlt)return{cls:"ex",lbl:"EX"};
  if(sk.d)return{cls:"atq",lbl:"ATQ"};
  if(sk.h)return{cls:"cura",lbl:"CURA"};
  if(sk.fx&&DEBUFFS[sk.fx.k]&&!sk.s)return{cls:"debuff",lbl:"DEBUFF"};
  return{cls:"buff",lbl:"BUFF"};
}
/* Funções reais da habilidade (só para o rótulo acessível do slot;
   a barra colorida acima do card foi retirada): ataque = dano direto,
   dano contínuo (queimadura, veneno
   etc.), Morte e contra-ataque; defesa = escudo, DEF+, imune, não cai
   e provocação; cura = cura, cura contínua, reviver e o vampirismo/
   cura do sacrifício; suporte = buffs, orbes, limpeza de debuffs e
   controle/debuff nos inimigos (confusão, ATQ−, roubar orbe/buff...).
   A ordem é fixa (ataque, defesa, cura, suporte). */
function cardRoles(sk){
  const r=new Set();
  if(sk.d||sk.death||sk.counterAlly)r.add("atq");
  if(sk.s||sk.warriorShield||sk.hunterShield||sk.creationShieldMissing||
     sk.reviveShield||sk.ruaShieldSac)r.add("def");
  if(sk.h||sk.hunterHeal||sk.restHeal||sk.ruaHeal||sk.warriorHeal||sk.selfHealDmg||sk.vamp||
     sk.reviveDead||sk.reviveFamily||sk.reviveHunter||sk.reviveDestino)r.add("cura");
  if(sk.orbA||sk.orbAlly||sk.orbTopAmt||sk.orbRandom||sk.orbWarriors||sk.orbHunters||
     sk.cleanseN||sk.cleanseAlliesN||sk.cleanseTopN||sk.cleanseSac||sk.cleanseWeakest||
     sk.hunterCleanse||sk.restCleanse||
     sk.removeDeathAllies||sk.removeDeathTargets||sk.removeDeathHunters||
     sk.warriorNextDmg||sk.shieldNextDmg||sk.shieldCritReady||sk.hunterCritReady||
     sk.critBonus||sk.extraCard||sk.copyBuffTeam||
     sk.steal||sk.stealRichest||sk.orb||sk.stealBuff||sk.removeBuff||sk.strip||
     sk.stripEnemyBuffs||sk.shuffleBuffs||sk.invertFx||sk.spreadDebuff||
     sk.transferDebuffs||sk.returnDebuffs||sk.discardEnemy||sk.confuseBurning||sk.swapRow||sk.saciEx||sk.critTopAllies||sk.iaraEx||sk.cucaEx||
     sk.breakShield)r.add("sup");
  [sk.fx,sk.fx2,sk.fx3,sk.fx4].forEach(f=>{
    if(!f)return;
    if(f.k==="burn"||f.k==="poison"||f.k==="disease"||f.k==="bleed"||f.k==="electro")r.add("atq");
    else if(f.k==="defUp"||f.k==="immune"||f.k==="undying"||f.k==="taunt"||f.k==="invis")r.add("def");
    else if(f.k==="regen")r.add("cura");
    else r.add("sup");
  });
  const roles=["atq","def","cura","sup"].filter(k=>r.has(k));
  return roles.length?roles:["sup"];
}
const ROLE_NAME={atq:"ataque",def:"defesa",cura:"cura",sup:"suporte"};

/* Personagem em pé no campo (estilo 7DS Grand Cross): todos de frente (pedido 25/12), corpo inteiro das artes front/back e das artes
   individuais altas. Folha 2x2: o quadrante é enquadrado no centro da
   figura estreita (pos 3%/97% da folha vira 16,5%/83,5% na figura). */
function spriteStyle(c,side,u){
  const quad=(sheet)=>{
    const xy=String(c.pos||"3% 3%").split(" ").map(v=>parseFloat(v));
    const x=xy[0]>50?83.5:16.5,y=xy[1]>50?99:1;
    return "background-image:url(assets/"+sheet+c.sheet+".webp);background-size:388% 204%;background-position:"+x+"% "+y+"%";
  };
  const art=u?tfArtOf(u):c.art;
  if(art)return "background-image:url("+art+");background-size:contain;background-position:50% 100%";
  return quad("front");
}
/* Formação escalonada com profundidade: fileira de trás mais alta e
   menor no olhar, fileira da frente mais baixa; aliados embaixo e um
   pouco à esquerda, inimigos em cima e um pouco à direita (diagonal
   do 7DS Grand Cross), sem um corpo cobrir o outro. */
/* Formação frente/trás: posições 0,2,4 = frente, 1,3 = trás (menor e
   recuada). Quem vai para a frente é quem aguenta mais (DEF+HP): o tank
   fica no centro da frente e os mais sensíveis atrás dele. Só muda o
   lugar no campo, não a ordem/mecânica da batalha. Grande vão no meio:
   pés da frente inimiga a 52% e da frente aliada a 13% da altura. */
/* Centros espalhados até as bordas (2026-12-26, teste): frente
   13/50/87 e trás 31,5/68,5 — com a placa de HP padrão (--hpw no CSS,
   igual para todos) e as figuras um pouco menores, nenhum personagem
   cobre imagem, nome, HP ou buffs do vizinho. */
/* Centros um tico mais espalhados (2026-12-26, teste): frente
   11,5/50/88,5 e trás 30,8/69,2 — diagonal frente/trás de 19,2vw,
   que é o que permite a figura maior (18,8/17,8vw no CSS) sem
   atravessar a fronteira do vizinho. */
const ROW_X={1:[50],2:[30.8,69.2],3:[11.5,50,88.5],4:[11.5,37.2,62.8,88.5]};
/* Campo na largura toda (pedido do Jeferson, 2026-12-26, sincronizado
   com o oficial): os botões AUTO/Pular EX/Velocidade saíram da lateral
   do campo para o canto inferior direito do deck, então ninguém mais
   desvia para a esquerda — x é o centro cheio da formação (frente
   20/50/80, trás 34/66), sem um personagem cobrir imagem, nome, HP
   ou buffs/debuffs do outro. Profundidade: o y do inimigo sai da
   altura real do campo reservando o topo da placa inteira
   (buffs/debuffs + HP + orbes), com o time inimigo na parte
   superior da tela (pedido do Jeferson em 2026-12-27 — medidas
   no fieldPos abaixo); aliados com a frente mais para cima
   (12%, perto do centro/inimigos) e a trás mais para baixo (1%,
   perto do jogador) — a frente é o meio de campo, frente a
   frente com a frente inimiga. Vale para Torre, Campanha, Livre e
   PvP, em qualquer altura de tela; sem campo medido, cai no
   percentual. */
function fieldPos(side,u){
  const front=u.row!=="back";
  const baseX=ROW_X[u.rowCount||(front?3:2)][u.rowPos||0];
  const mobile=window.innerWidth<=700;
  let y;
  if(side==="enemy"){
    /* Time inimigo mais para cima, na parte superior da tela
       (pedido do Jeferson, 2026-12-27): a placa ancora quase no
       topo do campo em qualquer largura — trás a 6px e frente a
       40px do topo no celular (antes 36/82px), 4/16px nas telas
       maiores — reservando a altura inteira da placa (buffs em
       2 linhas + HP + orbes), então nada corta no topo e o centro
       do campo fica livre entre os dois times. A largura da
       figura segue as mesmas medidas do CSS em cada faixa. */
    const field=document.getElementById("field"),fh=field?field.clientHeight:0;
    if(fh>300){
      const vw=window.innerWidth,vh=window.innerHeight,short=vh<=700;
      const w=mobile?(front?Math.min(vw*.188,vh*(short?.089:.096))
                           :Math.min(vw*.178,vh*(short?.078:.084)))
             :vw>=901?(front?Math.min(vw*.142,vh*.106,190)
                             :Math.min(vw*.126,vh*.093,168))
             :(front?Math.min(vw*.188,vh*.102,176)
                    :Math.min(vw*.178,vh*.09,158));
      const unitH=w*25.8/13+50; /* figura 13/25,8 + placa compacta (buffs em 2 linhas/HP/orbes) */
      /* frente inimiga desce em direção ao meio de campo (frente a
         frente com a frente aliada), trás encosta no topo: a
         separação entre as fileiras cresce com a altura do campo */
      const top=front?Math.max(mobile?46:30,Math.min(mobile?74:54,fh*.115)):2;
      y=Math.max(24,Math.min(78,(fh-top-unitH)/fh*100));
    }else y=front?54:63;
  }
  /* aliado: frente mais para cima, em direção ao meio de campo
     (frente a frente com a frente inimiga); trás mais para baixo,
     perto do jogador — separação clara entre as fileiras */
  else y=front?14.5:0.5;
  return {x:baseX,y,front};
}
function renderTeams(){
  const draw=(list,elId,side)=>{
    const el=$(elId);
    const same=el.children.length===list.length&&list.every((u,i)=>el.children[i].dataset.unit===u.side+"-"+u.cid);
    if(!same)el.innerHTML="";
    list.forEach((u,i)=>{
      const hpPct=clamp(u.hp/u.maxHp*100,0,100),shPct=clamp(u.shield/u.maxHp*100,0,100);
      const fxGroups={};u.effects.forEach(e=>{const g=fxGroups[e.k]||(fxGroups[e.k]={stacks:0,t:0,v:0});g.stacks+=(e.stacks||1);g.t=Math.max(g.t,e.t);g.v+=(e.v||0)});
      const FXICON={burn:"🔥",poison:"☠",disease:"☣",bleed:"🩸",electro:"⚡",confuse:"💫",stun:"✦",silence:"🤐",blind:"👁",mark:"🎯",atkDown:"⚔",defDown:"🛡",atkUp:"⚔",defUp:"🛡",critUp:"🎯",regen:"✚",invis:"🌫",taunt:"📣",healDown:"✚",immune:"🛡",undying:"♾",death:"☠",burnDmgUp:"🔥",ruaFechada:"🔒",medo:"🌙",destinoSelado:"✦",naoLevanta:"🌑",fraquezaRetorno:"↩",sonolento:"💤",sono:"🌙",perdido:"🧭",perdidoForte:"🧭",encantado:"💗",secura:"🏜",precDown:"👁"};
      /* Chip compacto ícone+valor/turnos para aliado E inimigo
         (nome completo no título e na ficha ao tocar): a placa
         estreita não comporta o nome escrito sem invadir o vizinho. */
      const fxTxt=k=>{const g=fxGroups[k];
        if(k==="atkDown"||k==="defDown"||k==="healDown"||k==="medo"||k==="fraquezaRetorno"||k==="sonolento"||k==="perdido"||k==="perdidoForte")return FXICON[k]+"-"+Math.round(g.v)+"%";
        if(k==="atkUp"||k==="defUp"||k==="critUp")return FXICON[k]+"+"+Math.round(g.v)+"%";
        if(k==="burn"||k==="poison"||k==="disease"||k==="bleed")return FXICON[k]+g.stacks;
        if(k==="regen"||k==="immune"||k==="invis")return FXICON[k]+"+";
        return FXICON[k]+g.t};
      const critChip=u.alive&&isCritIdentity(u)?'<span class="fx good" title="Crítico '+Math.min(100,Math.round(critChance(u,null)))+'%">🎯'+Math.min(100,Math.round(critChance(u,null)))+'%</span>':"";
      const deathFx=u.death>0&&u.alive?'<span class="fx deathchip2" title="Morte '+u.death+' de 3">☠'+u.death+'/3</span>':"";
      const tfInfo=isTransformed(u)?TF_FORMS[u.cid]:null;
      const stackChips=[
        u.out?'<span class="fx" title="Fora de campo: volta em '+u.out+' turno'+(u.out>1?'s':'')+'">🌙 fora '+u.out+'</span>':"",
        tfInfo?'<span class="fx tfchip" style="--tf-c:'+tfInfo.color+'" title="Transformado: '+tfInfo.form+' por '+u.stacks.tf+' turno(s)">'+tfInfo.icon+" "+tfInfo.short+" "+u.stacks.tf+"</span>":"",
        (u.stacks.lua>0&&!tfInfo)?'<span class="fx good" title="Lua Cheia: ATQ +'+(u.stacks.lua*5)+'%">🌕'+u.stacks.lua+'/4</span>':"",
        (u.stacks.fogo>0&&!tfInfo)?'<span class="fx good" title="Fogo do Pescoço: ATQ +'+(u.stacks.fogo*6)+'%">🔥'+u.stacks.fogo+'/7</span>':"",
        (u.cid==="boto"&&u.stacks.chapeu&&!tfInfo)?'<span class="fx good" title="Chapéu de Festa posto: ATQ +15%, inimigos −15% de precisão contra ele. Crítico transforma em boto">🎩</span>':""
      ].filter(Boolean);
      const fxArr=[deathFx,critChip,...stackChips,
        u.critReady&&u.alive?'<span class="fx good" title="Crítico garantido">🎯!</span>':"",
        u.nextDmgBonus&&u.alive?'<span class="fx good" title="Próximo ataque +'+u.nextDmgBonus+'%">⚔+'+u.nextDmgBonus+'%</span>':"",
        ...Object.keys(fxGroups).map(k=>'<span class="fx'+(GOODFX[k]?" good":"")+'" title="'+FXNAME[k]+" · "+fxGroups[k].t+' turno(s)">'+fxTxt(k)+"</span>")].filter(Boolean);
      /* no máximo 4 chips + contador, em até 2 linhas dentro da placa */
      const fxs=(fxArr.length>5
        ?fxArr.slice(0,4).concat('<span class="fx" title="Toque no personagem para ver todos os buffs e debuffs">+'+(fxArr.length-4)+"</span>")
        :fxArr).join("");
      const labelChips=labelsOf(u.c).map(l=>{
        const n=Math.min(l.info.max,alliesOf(u).filter(x=>hasLabel(x.c,l.name)).length);
        return {l,n}});
      let nextChip="";
      if(side==="enemy"){
        const entry=B.enemyPlan?B.enemyPlan.find(e=>e.cid===u.cid&&!e.done&&!e.skipped):null;
        if(entry&&u.alive){const tp=entry.move?{cls:"buff",lbl:"↔"}:skillType(cardSkill(entry),entry.ult);
          const NX=entry.move?["↔","mover a carta e fundir"]:({atq:["⚔","ataque"],cura:["✚","cura"],buff:["⛨","suporte"],debuff:["☠","debuff"],ex:["◆","EX"]}[tp.cls]||["✦",tp.lbl]);
          nextChip='<span class="nextchip '+tp.cls+'" title="Próxima ação: '+NX[1]+'"><span class="nx-ico" aria-hidden="true">'+NX[0]+'</span><span class="nx-lbl">NEXT '+tp.lbl+"</span></span>";}
      }
      const aria=u.c.name+(tfInfo?", transformado: "+tfInfo.form+" por "+u.stacks.tf+" turno(s)":"")+labelChips.map(x=>", "+x.l.name+" "+x.n+" de "+x.l.info.max+", "+x.l.info.aria(x.n)).join("")+", HP "+Math.max(0,Math.round(u.hp))+" de "+u.maxHp+", "+u.orbs+" orbes de Axé"+(u.death?", Morte "+u.death+" de 3":"")+(u.alive&&isCritIdentity(u)?", chance de crítico "+Math.min(100,Math.round(critChance(u,null)))+"%":"")+(u.critReady&&u.alive?", próximo ataque com crítico garantido":"")+(u.nextDmgBonus&&u.alive?", próximo ataque com +"+u.nextDmgBonus+"% de dano":"")+", toque para ver habilidades, passiva e buffs e debuffs atuais";
      const fp=fieldPos(side,u),front=fp.front;
      let b=same?el.children[i]:null;
      if(!b){ // constrói uma vez por batalha; depois só atualiza os valores (animação nunca é cortada)
        b=document.createElement("button");b.type="button";
        b.style.setProperty("--c",u.c.color);
        b.style.setProperty("--idle",(2.7+i*0.23+(side==="enemy"?0.35:0)).toFixed(2)+"s");
        b.style.setProperty("--idle-delay",(-i*0.45)+"s");
        b.dataset.unit=u.side+"-"+u.cid;
        b.innerHTML='<div class="plate">'+(side==="enemy"?'<div class="nextslot"></div>':"")+
          '<div class="fxrow"></div>'+
          '<div class="hpbar"><div class="hpfill"></div><div class="shfill"></div><div class="hpnum"></div></div>'+
          '<div class="orbs">'+[0,1,2,3,4].map(()=>'<span class="orb"></span>').join("")+"</div></div>"+
          '<div class="fig"></div>'+
          '<div class="nm2">'+u.c.name+"</div>"+
          '<div class="ground"></div><div class="ring"></div>';
        b._r={hp:b.querySelector(".hpfill"),sh:b.querySelector(".shfill"),num:b.querySelector(".hpnum"),
          orbs:[...b.querySelectorAll(".orb")],fx:b.querySelector(".fxrow"),next:b.querySelector(".nextslot"),
          fig:b.querySelector(".fig"),nm:b.querySelector(".nm2"),art:""};
        b.addEventListener("click",()=>onUnitTap(u));
        el.appendChild(b);
      }
      const R=b._r;
      b.classList.add("unit",side);
      b.classList.toggle("row-front",front);
      b.classList.toggle("row-back",!front);
      b.style.left=fp.x+"%";
      b.style.bottom=fp.y+"%";
      b.style.zIndex=front?8:5; /* frente (meio de campo) por cima nos dois lados; trás recuada */
      b.classList.toggle("dead",!u.alive);
      b.classList.toggle("out",!!u.out);
      b.classList.toggle("invis",hasFx(u,"invis"));
      b.classList.toggle("transformed",!!tfInfo);
      if(tfInfo){b.style.setProperty("--tf-c",tfInfo.color);
        b.style.setProperty("--tf-glow",tfInfo.glow)}
      const figStyle=spriteStyle(u.c,side,u);
      if(R.art!==figStyle){R.art=figStyle;R.fig.setAttribute("style",figStyle)}
      const nmTxt=u.c.name+(tfInfo?" · "+tfInfo.icon+" "+tfInfo.short:"");
      if(R.nm.textContent!==nmTxt)R.nm.textContent=nmTxt;
      R.hp.style.width=hpPct+"%";R.hp.classList.toggle("low",hpPct<35);
      R.sh.style.width=shPct+"%";
      const numTxt=Math.max(0,Math.round(u.hp))+(u.shield>0?" +"+Math.round(u.shield):"");
      if(R.num.textContent!==numTxt)R.num.textContent=numTxt;
      R.orbs.forEach((o,j)=>o.classList.toggle("on",j<u.orbs));
      if(R.fx.innerHTML!==fxs)R.fx.innerHTML=fxs;
      if(R.next&&R.next.innerHTML!==nextChip)R.next.innerHTML=nextChip;
      if(b.getAttribute("aria-label")!==aria)b.setAttribute("aria-label",aria);
    });
  };
  draw(B.enemy,"enemyTeam","enemy");draw(B.player,"playerTeam","player");
  $("turnInfo").textContent=(B.mode==="pvp"?"🌐 PvP · Turno ":"Turno ")+B.round+
    (B.drawingSide?(B.drawingSide==="enemy"?" · cartas do adversário":" · recebendo cartas")
      :B.mode==="pvp"?(B.pvpSubmitted&&!B.executing?" · aguardando":B.executing?" · resolvendo":" · planejando")
      :(B.turn==="player"?"":" · inimigo"))+
    (B.round>=5?" · dano +"+Math.min(120,15*(B.round-4))+"%":"")+
    (B.round>=9?" · cura −"+Math.min(50,10*(B.round-8))+"%":"");
  const actionLimit=B.actionLimit||actionLimitFor("player");
  $("actionsInfo").innerHTML="Ações: <b>"+Math.min(actionLimit,B.queue.length+B.movesUsed)+" / "+actionLimit+"</b> · ";
}
const RANK_NAME={1:"cobre",2:"prata",3:"ouro"};
function cardSkill(card){const c=byId[card.cid];return card.ult?c.ult:c.h1.ranks[card.rank-1]}
function skillIcons(sk,isUlt){
  if(isUlt)return["◆"];
  const icons=[];
  if(sk.d)icons.push("⚔");
  if(sk.h)icons.push("✚");
  if(sk.s&&!sk.d&&!sk.h)icons.push("⛨");
  if(!icons.length&&sk.s)icons.push("⛨");
  if((sk.death||(sk.fx&&DEBUFFS[sk.fx.k]))&&icons.length<2)icons.push("☠");
  if((sk.orb||sk.orbA)&&icons.length<2)icons.push("◉");
  return icons.slice(0,2).length?icons.slice(0,2):["✦"];
}
function cardFaceHTML(card,order,showTags){
  const c=byId[card.cid],sk=cardSkill(card);
  const icons=skillIcons(sk,card.ult).map(i=>'<span aria-hidden="true">'+i+'</span>').join("");
  const unit=B?B.player.find(x=>x.cid===card.cid):null;
  const tfInfo=unit&&isTransformed(unit)?TF_FORMS[card.cid]:null;
  const art=tfInfo?(c.artTf||c.art):c.art;
  let tags="";
  /* sem rótulo de tipo (Ataque/Cura/Suporte/Debuff/Sacrifício) no card
     nem acima dele — a barra colorida foi retirada a pedido */
  if(showTags){
    tags='<span class="tag '+(card.ult?"ex":"h1")+'">'+(card.ult?"EX":"H1")+'</span>'+
         '<div class="cname">'+c.name+(tfInfo?" "+tfInfo.icon:"")+'</div>';}
  return '<div class="art" style="'+artStyle(c,tfInfo?art:null)+'"></div>'+
    (order?'<div class="ord">'+order+'</div>':"")+
    (showTags?tags:'<div class="type-icons">'+icons+'</div>')+
    '<div class="card-stars" aria-hidden="true">'+(card.ult?"◆":"★".repeat(card.rank))+'</div>';
}
let _nextSig="";
function renderEnemyNext(){
  const el=$("enemyNext");if(!el)return;
  const plan=B.enemyPlan||[],enemyHand=B.enemyHand||[];
  const sig=(B.turn!=="player"||B.executing?1:0)+"|"+B.enemyExecutingIndex+"|"+B.mode+"|"+
    (B.enemyActionLimit||actionLimitFor("enemy"))+"|"+(B.lastEnemyFusedUid||0)+"|"+
    (B.drawingSide||"")+"|"+(B.drawArrivingUid||0)+"|"+(B.drawPairUids||[]).join("-")+"|"+
    enemyHand.map(c=>c.uid+":"+c.rank+(c.ult?"u":"")).join(",")+"|"+
    plan.map(e=>e.uid+":"+e.cid+e.rank+(e.ult?"u":"")+(e.done?"d":"")+(e.skipped?"s":"")).join(",");
  if(sig===_nextSig)return;_nextSig=sig;
  el.innerHTML="";
  const positioned=B.turn!=="player"||B.executing;
  plan.forEach(e=>{if(e.ult&&!e.done&&!e.skipped)preloadExVideo(e.cid,true)});
  /* PvE: as cartas viradas são a mão real da IA (nível visível pela
     borda/estrelas, personagem escondido). No PvP a mão do adversário
     não é conhecida neste aparelho: ficam os versos genéricos. */
  const plannedUids=new Set(plan.map(e=>e.uid));
  const visibleHand=B.mode==="pvp"?null:
    enemyHand.filter(c=>!(positioned&&plannedUids.has(c.uid)));
  const handCount=B.mode==="pvp"?(positioned?Math.max(0,HAND_MAX-plan.length):HAND_MAX):visibleHand.length;
  /* espaços livres à esquerda: os versos ficam encostados à
     direita e a compra do adversário também preenche da direita
     para a esquerda, igual à mão do jogador */
  for(let i=handCount;i<HAND_MAX;i++){
    const empty=document.createElement("div");
    empty.className="ecard ecard-empty";empty.setAttribute("aria-hidden","true");
    el.appendChild(empty);
  }
  for(let i=0;i<handCount;i++){
    const card=visibleHand?visibleHand[i]:null;
    const d=document.createElement("div");
    d.className="ecard "+(card?(card.ult?"ult-card":"rank"+card.rank):"rank1")+
      (card&&card.uid===B.lastEnemyFusedUid?" fused-pop":"")+
      (card&&B.drawingSide==="enemy"&&card.uid===B.drawArrivingUid?" card-arriving":"")+
      (card&&B.drawingSide==="enemy"&&(B.drawPairUids||[]).includes(card.uid)?" fusion-pair":"");
    d.setAttribute("role","img");
    d.setAttribute("aria-label","Carta virada do adversário"+(card?(card.ult?", exclusiva":", nível "+card.rank):""));
    d.innerHTML="<span>"+(card?(card.ult?"EX":"★".repeat(card.rank)):"★")+"</span>";
    el.appendChild(d);
  }
  const slots=$("enemySlots");
  if(slots){slots.innerHTML="";
    const slotCount=Math.max(B.enemyActionLimit||actionLimitFor("enemy"),plan.length);
    for(let i=0;i<slotCount;i++){
      const chip=document.createElement("i"),entry=plan[i];
      if(positioned&&entry){
        if(entry.move){ /* IA gastou 1 ação movendo a carta para fundir */
          chip.className="filled move-chip"+(entry.done||entry.skipped?" done":"")+
            (B.enemyExecutingIndex===i?" active-now":"");
          chip.textContent="↔ +1◉";
        }else{
          chip.className="filled "+(entry.ult?"ult-card":"rank"+entry.rank)+
            (entry.done||entry.skipped?" done":"")+(B.enemyExecutingIndex===i?" active-now":"");
          chip.textContent=entry.ult?"EX":"★".repeat(entry.rank);
        }
      }
      slots.appendChild(chip);
    }
  }
}
let _slotsSig="";
function renderSlots(){
  const el=$("actionSlots");if(!el)return;
  const sig=B.queue.map(e=>e.card.uid+(e.done?"d":"")+(e.skipped?"s":"")).join(",")+"|"+B.player.map(u=>u.stacks.tf||0).join("-")+"|"+B.movesUsed+"|"+B.executingIndex+"|"+B.executing+"|"+B.turn+"|"+B.actions+"|"+(B.actionLimit||0)+"|"+(B.enemyActionLimit||0)+"|"+aliveCount("player")+"|"+aliveCount("enemy")+"|"+B.round+"|"+B.busy+"|"+B.over+"|"+(B.prompt||"")+"|"+B.lastFusedUid+"|"+B.mode+"|"+(B.pvpSubmitted?1:0)+"|"+(B.drawingSide||"")+"|"+B.hand.length+"|"+(B.enemyHand||[]).length+"|"+(B.drawArrivingUid||0)+"|"+((B.drawFusions||{}).player||0)+"-"+((B.drawFusions||{}).enemy||0);
  if(sig===_slotsSig)return;_slotsSig=sig;
  el.innerHTML="";
  B.queue.forEach((entry,i)=>{
    const slot=document.createElement("div");slot.className="action-slot";
    const card=document.createElement("div");
    const slotUnit=B.player.find(x=>x.cid===entry.card.cid);
    const slotTf=slotUnit&&isTransformed(slotUnit)?TF_FORMS[entry.card.cid]:null;
    card.className="slot-card "+(entry.card.ult?"ult-card":"rank"+entry.card.rank)+
      (entry.done?" done":"")+(entry.skipped?" skipped":"")+
      (B.executingIndex===i?" current":"")+
      (slotTf?" transformed":"")+
      (entry.card.uid===B.lastFusedUid?" fused-pop":"");
    card.dataset.cid=entry.card.cid;
    if(slotTf){card.style.setProperty("--tf-c",slotTf.color);
      card.style.setProperty("--tf-glow",slotTf.glow)}
    card.setAttribute("role","img");
    card.setAttribute("aria-label","Slot "+(i+1)+": "+byId[entry.card.cid].name+", "+
      cardRoles(cardSkill(entry.card)).map(r=>ROLE_NAME[r]).join(" e ")+", "+
      (entry.card.ult?"exclusiva":"nível "+entry.card.rank+" "+RANK_NAME[entry.card.rank]));
    card.innerHTML=cardFaceHTML(entry.card,i+1);card.dataset.slotCardInfo=entry.card.uid;card.title="Toque para ver as informações de "+byId[entry.card.cid].name;
    const wrap=document.createElement("div");wrap.className="slot-wrap";
    slot.appendChild(card);wrap.appendChild(slot);el.appendChild(wrap);
  });
  for(let i=0;i<B.movesUsed;i++){
    const slot=document.createElement("div");slot.className="action-slot move-slot";
    slot.innerHTML='<div class="move-icon">↔</div><small>+1 ◉</small>';
    const wrap=document.createElement("div");wrap.className="slot-wrap";
    wrap.appendChild(slot);el.appendChild(wrap);
  }
  const actionLimit=B.actionLimit||actionLimitFor("player");
  while(el.children.length<actionLimit){
    const slot=document.createElement("div");slot.className="action-slot";
    slot.innerHTML='<div class="slot-num">'+(el.children.length+1)+'</div>';
    const wrap=document.createElement("div");wrap.className="slot-wrap";
    wrap.appendChild(slot);el.appendChild(wrap);
  }
  const info=$("slotInfo"),clear=$("btnClearSlots");
  if(B.drawingSide==="player")
    info.textContent="Recebendo cartas uma a uma… "+B.hand.length+"/"+HAND_MAX;
  else if(B.drawingSide==="enemy")
    info.textContent="Adversário recebendo cartas uma a uma… "+(B.enemyHand||[]).length+"/"+HAND_MAX;
