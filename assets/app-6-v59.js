      let pr;
      try{pr=vid.play()}catch(e){playPending=false;pr=null;
        if(e&&e.name==="NotAllowedError"&&!audioBlocked&&(typeof soundOn==="undefined"||soundOn)){
          audioBlocked=true;tryPlay()}return}
      if(pr&&pr.then)pr.then(()=>{playPending=false;
          if(vid.currentTime>0||!vid.paused)markStarted()})
        .catch(err=>{playPending=false;
          if(done||started)return;
          /* SÓ bloqueio de autoplay com som (NotAllowedError) muta.
             AbortError (play interrompido por load/troca de src) e
             qualquer outro erro tentam de novo SEM mutar — antes
             qualquer rejeição mutava a cutscene inteira e a voz
             nunca saía (relato do Christian no PC). */
          if(err&&err.name==="NotAllowedError"&&!audioBlocked&&(typeof soundOn==="undefined"||soundOn)){
            audioBlocked=true;tryPlay();return}
          if(retried<4){retried++;
            vid.addEventListener("canplay",()=>tryPlay(),{once:true});
            setTimeout(()=>{if(!started&&!done)tryPlay()},450*retried);}
        });
      else playPending=false;
    };
    const checkClock=()=>{
      if(done)return;
      if(vid.duration&&isFinite(vid.duration)){
        if(prog)prog.style.transform="scaleX("+clamp(vid.currentTime/vid.duration,0,1)+")";
        /* flash nos últimos 0,34s, crescendo até o corte para o campo */
        const remain=(vid.duration-vid.currentTime)/Math.max(vid.playbackRate,0.01);
        if(remain<=0.34)flash.style.opacity=clamp(1-remain/0.34,0,1);
        /* a voz é a do próprio vídeo, já sincronizada na faixa de áudio */
      }
    };
    const tick=()=>{if(done)return;
      if(!started&&vid.currentTime>0.03)markStarted();
      /* anti-congelamento: relógio parado >1,8s tocando = engasgo.
         1ª vez: cutuca (seek curto + play); 2ª: corta para o campo
         em vez de deixar a tela travada no frame. */
      if(started&&!vid.ended){
        if((typeof soundOn==="undefined"||soundOn)&&!audioBlocked&&(vid.muted||vid.volume===0))applySound();
        if(vid.currentTime>lastT+0.02){lastT=vid.currentTime;lastAdvance=performance.now()}
        else if(lastAdvance&&performance.now()-lastAdvance>1800){
          stalls++;lastAdvance=performance.now();
          if(stalls>=3){finish();return}
          /* seek só com buffer à frente; sem buffer, seek piora o engasgo */
          if(vid.readyState>=3){try{vid.currentTime=Math.min(vid.duration-0.1,vid.currentTime+0.08)}catch(e){}}
          const pr=vid.play();if(pr&&pr.catch)pr.catch(()=>{});
        }
      }
      checkClock();raf=requestAnimationFrame(tick)};
    vid.ontimeupdate=checkClock; /* mesmo relógio do vídeo, mesmo se o rAF atrasar */
    raf=requestAnimationFrame(tick);
    tryPlay();
  });
}

/* ===== Turnos ===== */
let timerInt=null,timeLeft=30;
function startTimer(){
  stopTimer();timeLeft=30;drawTimer();
  timerInt=setInterval(()=>{
    if(!B||B.over||B.turn!=="player"||B.busy)return;
    timeLeft-=0.25;drawTimer();
    if(timeLeft<=0){log("⏱ Tempo esgotado! Executando os slots.");executeQueue()}
  },250);
}
function drawTimer(){const t=$("timer");
  /* só escreve no DOM quando o segundo (ou o estado urgente) muda:
     o tick é de 250ms, mas a tela só muda 1x por segundo */
  const label=Math.max(0,Math.ceil(timeLeft))+"s";
  if(t.textContent!==label)t.textContent=label;
  const urg=timeLeft<=8;
  if(t.classList.contains("urgent")!==urg)t.classList.toggle("urgent",urg)}
function stopTimer(){if(timerInt)clearInterval(timerInt);timerInt=null}
function tickSide(side){
  const list=side==="player"?B.player:B.enemy;
  // Torre: debuffs permanentes de turno (não saem com limpeza)
  if(side==="player"){const tr=towerRule("poison");
    if(tr)list.filter(u=>u.alive).forEach(u=>{
      const dmg=Math.max(1,Math.round(u.maxHp*tr.val/100));
      u.hp-=dmg;u.stats.taken+=dmg;floatNum(u,"-"+dmg+" Veneno da Torre","");
      if(u.hp<=0)killUnit(null,u);});
    if(tr)log("🗼 Veneno da Torre: seu time perdeu "+tr.val+"% do HP.");}
  if(side==="enemy"){const tr=towerRule("enemyRegen");
    if(tr)list.filter(u=>u.alive&&u.hp<u.maxHp).forEach(u=>healUnit(u,u,tr.val));}
  // Encruzilhada em Chamas: inimigo queimando tem 50% de chance de perder 1 orbe no começo do turno dele
  list.filter(u=>u.alive&&hasFx(u,"burn")&&u.orbs>0).forEach(u=>{
    if(enemiesOf(u).some(x=>x.cid==="esuina")&&chance(50)){
      gainOrbs(u,-1);floatNum(u,"−1 orbe","miss");
      log("🔥 Encruzilhada em Chamas: "+u.c.name+" está queimando e perdeu 1 orbe para o fogo de Èṣù Iná.");
    }});
  list.filter(u=>u.alive&&!u.out).forEach(u=>{
    u.effects.slice().forEach(e=>{
      const dot={poison:1,disease:1,burn:1,bleed:1,electro:1}[e.k];
      if(dot&&u.alive){
        let pct=e.v*(e.stacks||1);
        if(e.k==="bleed")pct=e.v*(e.stacks||1);
        const frCut=u.c.race==="Família Real"?1-0.07*raceCount(u):1; // Família Real também reduz dano contínuo
        const unjiDot=unjiTierOfTeam(enemiesOf(u))>=3?1.10:1; // Família Unjí 3+: DoT nos inimigos +10%
        const ayraCut=(baseOf(u.cid)==="obatala"&&alliesOf(u).some(x=>x.cid==="ayra"))?0.70:1; // Chave que Guarda também no dano contínuo
        const dmg=Math.max(1,Math.round(u.maxHp*pct/100*frCut*unjiDot*ayraCut));
        u.hp-=dmg;u.stats.taken+=dmg;
        floatNum(u,"-"+dmg+" "+FXNAME[e.k],"");
        log(u.c.name+" sofreu "+dmg+" de "+FXNAME[e.k]+(unjiDot>1?" (Família Unjí +10%)":"")+".");
        if(e.k==="burn"&&e.src==="aganju"){ // Vulcão que Drena: fogo do Aganjú devolve 3% do HP dele
          const ag=enemiesOf(u).find(x=>x.cid==="xangoaganju");
          if(ag&&ag.hp<ag.maxHp){healUnit(ag,ag,3*passMult(ag));
            log("🌋 Vulcão que Drena: a queimadura de "+u.c.name+" drenou para Ṣàngó Aganjú (+3% do HP dele).")}}
        if(u.hp<=0)killUnit(null,u);
        else if(hasFx(u,"sono")){u.effects=u.effects.filter(x=>x.k!=="sono");
          floatNum(u,"Acordou!","miss")}
      }
      if(e.k==="regen"&&u.alive)healUnit(u,u,e.v);
    });
  });
  // passivas de rodada
  list.filter(u=>u.alive&&!u.out).forEach(u=>{
    if(u.cid==="cuca"&&chance(60*passMult(u))){
      const targets=shuffle(enemiesOf(u)).slice(0,3);
      targets.forEach(t=>{
        if(hasFx(t,"sonolento")){t.effects=t.effects.filter(e=>e.k!=="sonolento");
          applyFx(u,t,fx("sono",0,1));floatNum(t,"💤 Sono!","crit");
          log("💤 Dorme Neném: "+t.c.name+" já estava Sonolento e caiu em Sono.")}
        else{applyFx(u,t,fx("sonolento",20,3));
          log("💤 Dorme Neném: "+t.c.name+" ficou Sonolento por 3 turnos (ATQ −20%).")}
      });
    }
    if(u.cid==="iara"){
      alliesOf(u).forEach(x=>healUnit(u,x,10*passMult(u)));
      log("🌊 Canto das Águas: todos os aliados curaram 10%.");
    }
    if(u.cid==="boto"&&isTransformed(u)){
      healUnit(u,u,8*passMult(u));
      log("🐬 Boto transformado: curou 8% do HP no turno.");
    }
    if(u.cid==="mula"&&isTransformed(u)){
      const dmg=Math.max(1,Math.round(u.maxHp*3/100));
      u.hp-=dmg;u.stats.taken+=dmg;floatNum(u,"-"+dmg+" Fogo do Pescoço","");
      log("🔥 Galope Amaldiçoado: transformada, a Mula perdeu 3% do HP.");
      if(u.hp<=0)killUnit(null,u);
    }
    if(u.cid==="obaluaye"){healUnit(u,u,3*passMult(u));
      if(B.round%2===0)enemiesOf(u).forEach(f=>applyFx(u,f,fx("disease",5*passMult(u),2)));
      enemiesOf(u).forEach(f=>{const dis=getFx(f,"disease");
        if(dis&&(dis.stacks||1)>=2)applyDeath(u,f,15)})}
    if(u.cid==="yemoja"){const w=weakest(alliesOf(u),1)[0];
      if(w){healUnit(u,w,5*passMult(u));shieldUnit(u,w,5*passMult(u))}}
    if(u.cid==="nana"){const w=weakest(alliesOf(u),1)[0];if(w)healUnit(u,w,2.5*passMult(u))}
    if(u.cid==="obatala"){const hurt=alliesOf(u).find(x=>x.effects.some(e=>DEBUFFS[e.k]));
      if(hurt)cleanseCount(hurt,1)}
    if(u.cid==="oxolufan"){const w=weakest(alliesOf(u),1)[0];
      if(w){applyFx(u,w,fx("defUp",15*passMult(u),2,100,"a"));healUnit(u,w,4*passMult(u));
        log("Barro Sagrado: Oxolufan moldou "+w.c.name+" (+15% DEF e cura de 4%).")}}
  });
  /* Família Unjí 4+: no começo do turno da equipe, cada aliado limpa 1 debuff */
  if(unjiTierOfTeam(list)>=4){
    let cleaned=0;
    list.filter(u=>u.alive).forEach(u=>{cleaned+=cleanseCount(u,1)});
    if(cleaned)log("🌿 Família Unjí (4): a equipe limpou 1 debuff de cada aliado no começo do turno.");
  }
}
function decrementSide(side){
  (side==="player"?B.player:B.enemy).forEach(u=>{
    if(u.alive&&!u.out){
      const wasTf=isTransformed(u);
      if(wasTf){u.stacks.tf--;
        if(u.stacks.tf<=0)revertTransform(u)}
      if(!wasTf&&u.cid==="mula"&&!u._acted&&(u.stacks.fogo||0)>0){
        log("🔥 Galope Amaldiçoado: turno sem agir, o fogo da Mula apagou ("+u.stacks.fogo+" acúmulo(s) perdidos).");
        u.stacks.fogo=0}
      if(!wasTf&&u.cid==="lobisomem"&&!u._acted&&(u.stacks.lua||0)>0){
        u.stacks.lua--;
        log("🌕 Lua Cheia: turno sem agir, o Lobisomem perdeu 1 acúmulo ("+u.stacks.lua+"/4).")}
    }
    u._acted=false;
    if(u.out>0){u.out--;
      if(u.out<=0&&u.alive){
        floatNum(u,"Voltou!","heal");
        log("🌙 "+u.c.name+" voltou ao campo.");
        const neg=(side==="player"?B.player:B.enemy).find(x=>x.alive&&!x.out&&x.cid==="negrinho");
        if(neg&&u!==neg){shieldUnit(neg,u,8*passMult(neg));
          log("🕯 Vela da Madrinha: "+u.c.name+" voltou com escudo de 8%.")}
        if(u.outReturn)applyFx(u,u,u.outReturn);
        u.outReturn=null;
      }
      return; // efeitos congelados enquanto está fora de campo
    }
    u.effects.forEach(e=>e.t--);
    u.effects=u.effects.filter(e=>e.t>0);
  });
}
function makePlanEntry(actor,rank,isUlt){
  return {uid:cardSeq++,cid:actor.cid,rank:isUlt?0:rank,ult:!!isUlt,done:false,skipped:false};
}

/* ===== IA dos DOIS lados: agressiva, estratégica e inteligente =====
   O mesmo cérebro monta o NEXT do inimigo e joga pelo jogador no
   AUTO (maybeAutoPlay): funde cartas movendo quando rende, cura
   quem vai cair, limpa debuff, foca fraco/curandeiro/quem tem EX
   pronta, guarda a EX para o momento certo e ordena a sequência
   (reviver/limpar, salvar, preparar buff/debuff, bater, EX fecha).
   Antes de montar a sequência ela pontua cada ação possível: matar quem dá para
   matar, focar curandeiro/ameaça/quem está com EX pronta, curar quem vai cair,
   limpar debuff quando vale (atordoado, silenciado, Morte), guardar a EX para
   o momento certo, preparar combo (marca/DEF−/buff antes do dano) e não
   desperdiçar debuff em Orixá da Criação nem cura em time cheio. */
const AI_HEALERS={osanyin:1,yemoja:1,oxum:1,jagun:1,apaoka:1,nanaibiri:1,obaluaye:1,ibeji:1,oxumiponda:1,oxolufan:1,obatala:1,nana:1,mulambo:1,orunmila:1};
function aiThreat(u){ // quanto esse orixá ameaça se continuar vivo
  let s=effAtk(u)*0.9+(AI_HEALERS[u.cid]?55:0)+(u.c.race?35:0)+(isUnji(u.c)?20+unjiTier(u)*8:0)+(isFire(u.c)?20+fireTier(u)*14:0)+(isRua(u.c)?25+ruaTier(u)*7:0)+(u.cid==="ayra"&&alliesOf(u).some(x=>baseOf(x.cid)==="obatala")?45:0);
  if(u.cid==="orunmila")s+=70; // destino: salva, limpa e revive de verdade
  if(u.cid==="iyami")s+=65; // noite: Medo em quem bate e Não Levanta
  if(hasFx(u,"naoLevanta"))s+=40;
  if(u.orbs>=5)s+=90;else if(u.orbs===4)s+=45;
  if(u.critReady)s+=35;
  s+=u.effects.filter(e=>GOODFX[e.k]).length*14;
  return s;
}
function aiDebuffWeight(u){ // gravidade dos debuffs num aliado da IA
  const W={stun:150,silence:140,confuse:105,blind:70,healDown:60,ruaFechada:85,atkDown:45,defDown:45,mark:40,poison:38,disease:42,burn:34,bleed:38,electro:55,medo:55,fraquezaRetorno:55,destinoSelado:95};
  let s=u.death*130; // Morte pesa muito: limpar/remover vira prioridade
  if(hasFx(u,"naoLevanta"))s+=170; // Não Levanta: limpar a marca vira prioridade (Oxolufan)
  u.effects.forEach(e=>{if(DEBUFFS[e.k])s+=(W[e.k]||30)*(e.stacks||1)*(e.t>1?1.25:1)});
  return s;
}
function aiAllyRisk(u){ // quem a IA protege primeiro: vai cair, está com DoT/Morte/debuff
  const hpPct=u.hp/u.maxHp;
  let s=(1-hpPct)*260+aiDebuffWeight(u)*0.55+aiThreat(u)*0.35;
  const dot=u.effects.filter(e=>["poison","disease","burn","bleed","electro"].includes(e.k))
    .reduce((a,e)=>a+e.v*(e.stacks||1),0);
  if(dot>=hpPct*100)s+=220; // o dano contínuo mata no próximo turno
  if(hpPct<0.35)s+=150;
  return s;
}
function aiSacrificePick(actor,sk){ // quem paga o sacrifício: prefere companheiro de rua saudável (exclusivo + vampirismo devolve a vida)
  const mates=alliesOf(actor).filter(u=>u!==actor);
  if(!mates.length)return actor;
  const score=u=>{
    let v=(u.hp/u.maxHp)*120-u.orbs*7-u.death*30-aiThreat(u)*0.12;
    if(isRua(u.c))v+=95; // exclusivo: dano maior e vampirismo cura ele
    if(u.hp/u.maxHp<0.35)v-=90; // não sacrifica quem está para cair
    if(u.orbs>=5)v-=55; // não fere quem está com a exclusiva pronta
    if(sk&&(sk.transferDebuffs||sk.cleanseSac))v+=aiDebuffWeight(u)*0.45; // Marabô/Mulambo: sacrificar quem está carregado de debuff limpa ele
    return v;
  };
  return mates.slice().sort((a,b)=>score(b)-score(a))[0];
}
function aiEstDamage(actor,sk,target){
  if(!sk.d)return 0;
  let pct=sk.d+(sk.explodeBurns?burnStacks(target)*sk.explodeBurns:0); // Vulcão de Oyó explode os acúmulos
  let dmg=effAtk(actor)*pct/100*(1-effDef(target)/100);
  if(isRua(actor.c)&&(sk.sac||sk.sacSelf)){ // Companhia de Èṣù: dano já com o bônus do sacrifício
    const ruaMate=alliesOf(actor).some(u=>u!==actor&&isRua(u.c)&&u.hp/u.maxHp>=0.35);
    dmg*=1+(sk.sacSelf?sk.sacDmg:(ruaMate?sk.sacRuaDmg:sk.sacDmg))/100;
  }
  if(hasFx(target,"burn")){
    if(actor.cid==="xangoaganju")dmg*=1.15;
    if(isFire(actor.c)&&fireTier(actor)>=2)dmg*=1.10; // Fogo Vivo (2+): +10% em queimando (estimativa da IA)
    const bd=fxSum(actor,"burnDmgUp");if(bd)dmg*=1+bd/100;
  }
  const mark=getFx(target,"mark");if(mark)dmg*=1+mark.v/100;
  if(underFolcloreControl(target)&&isFolclore(actor.c))
    dmg*=1+0.08*folcloreTierOfTeam(alliesOf(actor)); // História Contada (estimativa da IA)
  if((hasFx(target,"perdido")||hasFx(target,"perdidoForte"))&&
     alliesOf(actor).some(x=>x.cid==="curupira"))dmg*=1.10;
  if(target.c.race==="Família Real")dmg*=1-0.07*raceCount(target);
  if(alliesOf(target).some(x=>x.cid==="obatala"))dmg*=0.9;
  if(baseOf(target.cid)==="obatala"&&alliesOf(target).some(x=>x.cid==="ayra"))dmg*=0.70; // Chave que Guarda
  if(isWarrior(target)&&alliesOf(target).some(x=>x.cid==="ogun"))dmg*=0.92;
  const critP=hasFx(target,"destinoSelado")||sk.critGuaranteed||actor.critReady||(sk.critVsMark&&hasFx(target,"mark"))||
    (sk.critVsShieldMark&&(target.shield>0||hasFx(target,"mark")))?100:critChance(actor,target)+(sk.critBonus||0);
  dmg*=1+Math.min(100,critP)/100*(critMult(actor)-1); // valor esperado do crítico (160/165/185% nos caçadores/Família Real)
  if(B.round>=5)dmg*=1+Math.min(120,15*(B.round-4))/100;
  return dmg;
}
function aiTargetScore(actor,sk,target,planned){
  const est=aiEstDamage(actor,sk,target);
  const effHp=target.hp+(sk.ignoreShield?0:target.shield)-(planned&&planned[target.cid]||0);
  let s=aiThreat(target)*0.55+(1-target.hp/target.maxHp)*130;
  if(est>=effHp)s+=620+aiThreat(target); // dá para matar: foco total
  else if(est>=effHp*0.7)s+=190; // deixa no ponto de cair no próximo golpe
  if(planned&&planned[target.cid]>0)s+=85; // foco de fogo: termina quem o plano já feriu
  if(hasFx(target,"mark"))s+=45;
  if(hasFx(target,"destinoSelado"))s+=130; // Destino Selado: próximo golpe é crítico, foca nele
  if(hasFx(target,"naoLevanta"))s+=85; // marcado para não levantar: termina ele
  if(target.cid==="iyami"&&est<effHp)s-=45; // bater nas Ìyámi custa Medo
  if(target.cid==="orunmila")s+=55; // derrubar o destino cedo vale muito
  if(hasFx(target,"burn")&&(isFire(actor.c)||fxSum(actor,"burnDmgUp")>0))s+=55+burnStacks(target)*16; // fogo vivo foca quem queima
  if(sk.explodeBurns&&burnStacks(target)>=2)s+=90+burnStacks(target)*30; // explosão vale o alvo carregado
  if(target.cid==="oyaraiofogo"&&est<effHp)s-=35; // bater nela pode voltar queimadura
  if(target.death>0)s+=target.death*55;
  if(target.shield>0&&(sk.breakShield||sk.ignoreShield||actor.cid==="oxossi"))s+=70;
  if(hasFx(target,"ruaFechada")&&sk.d)s+=45; // rua fechada: não recebe cura/buff, vale focar
  if((sk.steal||sk.orb)&&target.orbs>=4)s+=target.orbs*38; // nega a EX do jogador
  if((sk.stealBuff||sk.removeBuff||sk.strip||sk.invertFx||sk.shuffleBuffs)&&target.effects.some(e=>GOODFX[e.k]))s+=80;
  if(sk.copyBuffTeam&&target.effects.some(e=>GOODFX[e.k]))s+=90;
  if(target.cid==="nanaibiri"&&est<effHp)s-=55; // bater nela custa orbe: só se matar
  const debuffy=[sk.fx,sk.fx2,sk.fx3,sk.fx4].some(f=>f&&DEBUFFS[f.k]&&f.on!=="allies"&&f.on!=="self")||sk.death;
  if(debuffy&&target.c.race==="Orixá da Criação")s-=260; // imune: não desperdiça
  if(hasFx(target,"invis"))s-=400;
  /* formação protege: alvo automático prioriza a frente; quem está atrás
     só vira foco se der para matar / estiver muito ferido. Dano em área
     (t:"all") não passa por aqui e atinge todos. Fora do PvP, onde os
     dois aparelhos precisam calcular o mesmo alvo. */
  if(B&&B.mode!=="pvp"&&target.row==="back"&&alliesOf(target).some(x=>x.alive&&x.row==="front"))s-=70;
  return s;
}
function aiPickFoes(actor,sk,planned){
  const foes=enemiesOf(actor);
  const taunter=foes.find(x=>hasFx(x,"taunt"));
  const vis=foes.filter(x=>!hasFx(x,"invis"));
  const pool=(vis.length?vis:foes).slice().sort((a,b)=>aiTargetScore(actor,sk,b,planned)-aiTargetScore(actor,sk,a,planned));
  if(taunter)return[taunter,...pool.filter(x=>x!==taunter)];
  return pool;
}
function aiScoreAction(actor,sk,isUlt,ctx){
  ctx=ctx||{};const planned=ctx.planned||{};
  const allies=alliesOf(actor),foes=enemiesOf(actor);
  let s=ctx.noRandom?0:rnd(0,14); // desempate: nem sempre a mesma jogada
  // --- dano: valor real, abate e foco ---
  if(sk.d){
    const targets=sk.t==="all"?foes:aiPickFoes(actor,sk,planned).slice(0,sk.t||1);
    targets.forEach(t=>{
      const est=aiEstDamage(actor,sk,t);
      const effHp=t.hp+(sk.ignoreShield?0:t.shield)-(planned[t.cid]||0);
      s+=Math.min(est,Math.max(0,effHp))*0.62;
      if(est>=effHp&&effHp>0)s+=560+aiThreat(t)*0.8;
      else if(effHp>0&&est>=effHp*0.72)s+=150;
      if(planned[t.cid]>0)s+=60;
    });
    if(sk.splash)s+=foes.length*38;
    if(sk.pierce)s+=55;
    if(sk.chainPct)s+=45;
    if(ctx.setup)s*=1.16; // combo: marca/DEF−/buff já entraram no plano
  }
  // --- cura: só vale quem está ferido; urgente se alguém vai cair ---
  const healPct=sk.h||sk.hunterHeal||0;
  if(healPct){
    const pool=sk.healHunters?allies.filter(isHunter):allies;
    const targets=sk.ht==="all"||sk.healHunters==="all"?pool:
      pool.slice().sort((a,b)=>aiAllyRisk(b)-aiAllyRisk(a)).slice(0,sk.ht||sk.healHunters||1);
    (targets.length?targets:allies).forEach(t=>{
      const missing=t.maxHp-t.hp;
      s+=Math.min(missing,t.maxHp*healPct/100)*0.85;
      if(t.hp/t.maxHp<0.35)s+=210; // salva quem ia cair
      if(t.death>=2)s+=120;
    });
    if(sk.restHeal)s+=allies.filter(u=>u.hp<u.maxHp*0.8).length*36;
  }
  // --- limpeza de debuff e remoção de Morte ---
  const cleanN=sk.cleanseAlliesN||sk.cleanseN||sk.cleanseTopN||sk.restCleanse||0;
  if(cleanN){
    const targets=sk.cleanseAlliesN||sk.restCleanse?allies:
      allies.slice().sort((a,b)=>aiDebuffWeight(b)-aiDebuffWeight(a))
        .slice(0,sk.cleanseTopN?(sk.cleanseTopTargets||2):(sk.ht||1));
    const deathIncl=sk.cleanseTopDeath||sk.cleanseAlliesDeath;
    const noRiseIncl=sk.cleanseTopNoRise||sk.cleanseAlliesNoRise;
    targets.forEach(t=>{s+=Math.min(aiDebuffWeight(t),cleanN>=99?420:cleanN*95+(deathIncl&&t.death>0?60:0)+(noRiseIncl&&hasFx(t,"naoLevanta")?150:0))});
  }
  if(sk.returnDebuffs||sk.debuffToDmg)s+=allies.reduce((a,u)=>a+aiDebuffWeight(u),0)*0.8;
  if(sk.removeDeathAllies||sk.removeDeathTargets)
    s+=allies.reduce((a,u)=>a+u.death*170,0);
  if(sk.removeDeathHunters)
    s+=allies.filter(isHunter).reduce((a,u)=>a+u.death*170,0);
  // --- escudo e buff: protege quem está em risco, arma quem bate ---
  if(sk.s||sk.warriorShield||sk.hunterShield||sk.creationShieldMissing){
    const hurt=allies.filter(u=>u.hp/u.maxHp<0.8).length;
    const missing=allies.reduce((a,u)=>a+(1-u.hp/u.maxHp),0);
    s+=(sk.s||sk.warriorShield||sk.hunterShield||14)*(hurt*2.2+missing*2.4);
    if(allies.some(u=>u.hp/u.maxHp<0.35))s+=110;
  }
  [sk.fx,sk.fx2,sk.fx3,sk.fx4].forEach(f=>{
    if(!f)return;
    if(f.on==="allies"||f.on==="hunters"||f.on==="warriors"||f.on==="a"||f.on==="self"){
      const n=f.on==="hunters"?allies.filter(isHunter).length:f.on==="warriors"?allies.filter(isWarrior).length:allies.length;
      if(!n){s-=60;return}
      const missingFrac=allies.reduce((a,u)=>a+(1-u.hp/u.maxHp),0)/Math.max(1,allies.length);
      s+=n*(f.k==="atkUp"?26:f.k==="critUp"?24:f.k==="defUp"?18:f.k==="regen"?46*missingFrac:f.k==="undying"?95:f.k==="immune"?55:16);
    }else{ // debuff nos inimigos: não joga fora em imune nem repete à toa
      const targets=f.on==="enemies"||sk.t==="all"?foes:aiPickFoes(actor,sk,planned).slice(0,sk.t||1);
      targets.forEach(t=>{
        if(t.c.race==="Orixá da Criação")return;
        if(hasFx(t,f.k)&&!["poison","disease","burn","bleed"].includes(f.k)){s+=8;return}
        s+=(f.k==="stun"?135:f.k==="confuse"?105:f.k==="silence"?120:f.k==="ruaFechada"?95:f.k==="mark"?62:f.k==="defDown"?58:f.k==="atkDown"?52:42)*(f.ch/100);
        if((f.k==="stun"||f.k==="silence"||f.k==="confuse")&&t.orbs>=4)s+=70; // trava quem ia soltar EX
        if((f.k==="stun"||f.k==="silence"||f.k==="confuse"||f.k==="sono"||f.k==="medo")&&AI_HEALERS[t.cid])s+=34; // trava o curandeiro antes de ele salvar o time
      });
      if(ctx.hasDamageAfter)s+=34; // setup antes do dano do plano
    }
  });
  if(sk.death)foes.forEach(t=>{if(t.c.race!=="Orixá da Criação")s+=sk.death*2.1+t.death*46});
  if(sk.steal||sk.stealRichest||sk.orb){
    const rich=foes.slice().sort((a,b)=>b.orbs-a.orbs)[0];
    if(rich)s+=rich.orbs*34+(rich.orbs>=5?150:0);
  }
  if(sk.orbA||sk.orbHunters||sk.orbWarriors||sk.orbTopAmt||sk.orbAlly)
    s+=allies.filter(u=>u.orbs>=3&&u.orbs<5).length*42+26;
  if(sk.strip||sk.stripEnemyBuffs||sk.invertFx||sk.shuffleBuffs)
    s+=foes.reduce((a,u)=>a+u.effects.filter(e=>GOODFX[e.k]).length,0)*46;
  if(sk.stealBuff||sk.removeBuff||sk.copyBuffTeam)
    s+=foes.some(u=>u.effects.some(e=>GOODFX[e.k]))?85:-70;
  if(sk.counterAlly||sk.shieldNextDmg||sk.shieldCritReady||sk.warriorNextDmg)s+=95;
  if(sk.extraCard)s+=120;
  if(sk.discardEnemy)s+=70;
  // --- reviver: ouro quando há caído, desperdício quando não há ---
  const team=actor.side==="player"?B.player:B.enemy;
  const dead=team.filter(u=>!u.alive);
  if(sk.reviveDead||sk.reviveFamily){
    const cand=sk.reviveFamily?dead.filter(u=>canCommonRevive(u)&&u.c.race==="Família Real"):dead.filter(canCommonRevive);
    const left=(actor.revivesUsed||0)<(sk.reviveMax||1);
    if(cand.length&&left)s+=520+aiThreat(cand[0])*0.5;
    else if(dead.length&&!cand.length)s-=260; // só caído por Morte/Não Levanta: revive comum desperdiça
  }
  if(sk.reviveHunter){ // sem caçador caído a EX ainda cura/escuda: só soma, não penaliza
    const cand=dead.filter(u=>canCommonRevive(u)&&isHunter(u));
    if(cand.length&&(actor.hunterRevivesUsed||0)<(sk.reviveHunterMax||1))
      s+=520+aiThreat(cand[0])*0.5;
  }
  if(sk.reviveDestino){ // revive verdadeiro: vale até em caído por Morte/Não Levanta
    if(dead.length&&(actor.revivesUsed||0)<1)
      s+=640+Math.max(...dead.map(u=>aiThreat(u)))*0.5;
    else s+=allies.filter(u=>u.hp/u.maxHp<0.75).length*55; // fallback cura+escudo
  }
  if(sk.destinoSelado)s+=95; // arma o crítico garantido do próximo aliado
  if(sk.naoLevanta)s+=foes.filter(u=>u.hp/u.maxHp<0.55).length*85+60; // marca quem está para cair
  if(sk.hits)s+=30; // três tempos: três chances de crítico
  // --- sinergia do time ---
  if(actor.cid==="apaoka"&&allies.some(isHunter))s+=70;
  if(actor.cid==="ogun"&&allies.filter(isWarrior).length>=2)s+=60;
  if(isFire(actor.c)){ // Fogo Vivo: a IA joga com o fogo que já está em campo
    const burning=foes.filter(u=>hasFx(u,"burn"));
    s+=fireTier(actor)*22;
    if(sk.d)s+=burning.length*34; // dano em queimando rende mais
    if(sk.explodeBurns)s+=foes.reduce((a,u)=>a+burnStacks(u),0)*46; // EX explode o que acumulou
    if(sk.renewBurn)s+=burning.length*40;
    if(sk.confuseBurning)s+=burning.length*52;
    if(actor.cid==="oyaraiofogo"&&burning.length&&foes.some(u=>!hasFx(u,"burn")))s+=48; // espalha
    if(actor.cid==="esuina"&&burning.length)s+=burning.length*13; // 50% de chance de cada queimando perder 1 orbe
  }
  if(isRua(actor.c)&&(sk.sac||sk.sacSelf)){ // Companhia de Èṣù na conta da IA
    if(sk.sac){
      const pick=aiSacrificePick(actor,sk);
      const cost=Math.min(pick.maxHp*sk.sac/100,Math.max(0,pick.hp-1));
      s-=cost*0.32; // HP do aliado tem preço
      if(pick!==actor&&isRua(pick.c))s+=85+sk.vamp*0.9; // exclusivo + vampirismo devolve a vida
      if(sk.transferDebuffs||sk.cleanseSac)s+=Math.min(aiDebuffWeight(pick),180)*0.5;
      if(pick.hp/pick.maxHp<0.35)s-=70;
    }else{ // EX: sacrifica o próprio HP, mas cura o time
      s-=Math.min(actor.maxHp*sk.sacSelf/100,Math.max(0,actor.hp-1))*0.36;
      s+=allies.reduce((a,u)=>a+Math.min(u.maxHp-u.hp,u.maxHp*sk.ruaHeal/100),0)*0.55;
      if(actor.hp/actor.maxHp<0.3)s-=60; // já está caindo: o preço pesa mais
    }
    s+=ruaTier(actor)*14;
  }
  if(sk.spreadDebuff)s+=foes.reduce((a,u)=>a+u.effects.filter(e=>DEBUFFS[e.k]).length,0)*38+30;
  if(actor.c.race&&raceCount(actor)>=3)s+=36;
  if(unjiTier(actor)>=3)s+=36; // Família Unjí 3+: debuff/DoT da IA pegam mais forte
  // --- EX: guarda para o momento certo, usa se for cair ou se decidir ---
  if(isUlt){
    const urgent=allies.some(u=>u.hp/u.maxHp<0.35)||dead.length>0;
    const kills=sk.d&&foes.some(t=>aiEstDamage(actor,sk,t)>=t.hp+(sk.ignoreShield?0:t.shield)-(planned[t.cid]||0));
    if(actor.hp/actor.maxHp<0.3)s+=260; // vai cair: solta antes de perder
    else if(!urgent&&!kills&&B.round<=2)s-=210; // cedo demais: guarda
    else if(!urgent&&!kills&&foes.every(t=>t.hp/t.maxHp>0.8)&&!sk.h)s-=120;
    if(ctx.ultsPlanned>0&&!kills)s-=170; // não gasta duas EX à toa no mesmo turno
    s+=40;
  }
  return s;
}
function aiPhase(actor,sk,isUlt){
  const allies=alliesOf(actor);
  const team=actor.side==="player"?B.player:B.enemy;
  if(sk.reviveDestino&&(actor.revivesUsed||0)<1&&team.some(u=>!u.alive))return 0;
  if(sk.reviveFamily&&team.some(u=>canCommonRevive(u)&&u.c.race==="Família Real"))return 0;
  if(sk.reviveDead&&(actor.revivesUsed||0)<(sk.reviveMax||1)&&
     team.some(canCommonRevive))return 0;
  if(sk.reviveHunter&&(actor.hunterRevivesUsed||0)<(sk.reviveHunterMax||1)&&
     team.some(u=>canCommonRevive(u)&&isHunter(u)))return 0;
  if((sk.cleanseAlliesN||sk.cleanseN||sk.cleanseTopN||sk.returnDebuffs||sk.debuffToDmg)&&allies.some(u=>aiDebuffWeight(u)>120))return 0;
  if((sk.h||sk.hunterHeal)&&allies.some(u=>u.hp/u.maxHp<0.35))return 1;
  if(!sk.d)return 2; // cura/escudo/buff/setup antes do dano
  const setup=[sk.fx,sk.fx2,sk.fx3,sk.fx4].some(f=>f&&DEBUFFS[f.k])&&sk.d<220;
  if(setup&&!isUlt)return 2;
  return isUlt?4:3; // EX fecha o turno como golpe final
}
/* A IA joga com a mão real sorteada (todas as chegadas aleatórias,
   fusões automáticas +1 orbe). Para montar o turno ela testa
   sequências inteiras (busca em feixe) e escolhe a melhor pela
   necessidade do momento: matar quem dá para matar, salvar/limpar
   quem vai cair, preparar combo antes do dano, focar o mesmo alvo,
   guardar EX/carta forte quando ainda não é a hora e segurar carta
   que pode fundir na próxima chegada. Usar habilidade dá +1 orbe. */
function aiCardActor(card,side){
  return teamForSide(side||"enemy").find(u=>u.cid===card.cid)||null;
}
function enemyUsableCard(card){
  const actor=aiCardActor(card,"enemy");
  return !!(actor&&actor.alive&&!actor.out&&!hasFx(actor,"silence")&&!hasFx(actor,"stun")&&!hasFx(actor,"sono")&&
    (!card.ult||actor.orbs>=5));
}
function aiCardUrgentKind(sk){
  return {
    revive:!!(sk.reviveDead||sk.reviveFamily||sk.reviveHunter||sk.reviveDestino),
    heal:!!(sk.h||sk.hunterHeal),
    cleanse:!!(sk.cleanseAlliesN||sk.cleanseN||sk.cleanseTopN||sk.restCleanse||
      sk.returnDebuffs||sk.debuffToDmg||sk.removeDeathAllies||sk.removeDeathTargets||
      sk.removeDeathHunters)
  };
}
function aiNecessityBonus(actor,sk,card){
  const allies=alliesOf(actor),foes=enemiesOf(actor),kind=aiCardUrgentKind(sk);
  const team=actor.side==="player"?B.player:B.enemy;
  let s=0;
  if(kind.revive&&team.some(u=>!u.alive))s+=190;
  if(kind.heal&&allies.some(u=>u.hp/u.maxHp<0.35))s+=130;
  else if(kind.heal&&allies.some(u=>u.hp/u.maxHp<0.6))s+=55;
  if(kind.cleanse&&allies.some(u=>aiDebuffWeight(u)>120||u.death>=2))s+=125;
  else if(kind.cleanse&&allies.some(u=>aiDebuffWeight(u)>55))s+=45;
  if(sk.d&&foes.some(t=>aiEstDamage(actor,sk,t)>=t.hp+(sk.ignoreShield?0:t.shield)))s+=95;
  if(sk.d&&foes.length===1)s+=45; /* fechar a partida */
  if(actor.hp/actor.maxHp<0.3)s+=75; /* usa antes de cair */
  else if(actor.hp/actor.maxHp<0.5)s+=28;
  if(allies.length===1)s+=35; /* último vivo: as 2 ações precisam render */
  if(foes.some(t=>t.orbs>=5)&&(sk.d||kind.heal||kind.cleanse))s+=32;
  return s;
}
function aiReserveValue(card,cards,actor,sk){
  let v=card.ult?105:card.rank===3?58:card.rank===2?42:24;
  /* fusão é só lado a lado: segurar vale quando há igual separada
     para mover/encostar depois, ou rank acima para cadeia */
  if(!card.ult&&cards.some(o=>o.uid!==card.uid&&!o.ult&&o.cid===card.cid&&o.rank===card.rank))
    v+=46; /* igual na mão: mover (1 ação) ou usar a do meio funde */
  else if(!card.ult&&cards.some(o=>o.uid!==card.uid&&!o.ult&&o.cid===card.cid&&o.rank===card.rank+1))
    v+=30; /* fundindo outra igual, encosta nesta e funde em cadeia */
  const allies=alliesOf(actor),foes=enemiesOf(actor),kind=aiCardUrgentKind(sk);
  const team=actor.side==="player"?B.player:B.enemy;
  if(kind.revive&&team.some(u=>!u.alive))v*=0.2;
  else if(kind.heal&&allies.some(u=>u.hp/u.maxHp<0.35))v*=0.3;
  else if(kind.cleanse&&allies.some(u=>aiDebuffWeight(u)>120||u.death>=2))v*=0.3;
  else if(sk.d&&foes.some(t=>aiEstDamage(actor,sk,t)>=t.hp+(sk.ignoreShield?0:t.shield)))v*=0.45;
  if(actor.hp/actor.maxHp<0.3)v*=0.35;
  else if(actor.hp/actor.maxHp<0.5)v*=0.65;
  if(B.round>=7)v*=0.6; /* fim de partida: guardar rende menos */
  return v;
}
function aiCardValue(card,cards,side,state){
  state=state||{};
  const actor=aiCardActor(card,side||"enemy");
  if(!actor||!actor.alive)return -999;
  if(hasFx(actor,"silence")||hasFx(actor,"stun")||hasFx(actor,"sono")||actor.out)return -500;
  if(card.ult&&actor.orbs<5)return -500;
  const sk=cardSkill(card);
  const raw=aiScoreAction(actor,sk,card.ult,{
    planned:state.planned||{},ultsPlanned:state.ultsPlanned||0,
    setup:!!state.setup,hasDamageAfter:!!state.hasDamageAfter,noRandom:true});
  const necessity=aiNecessityBonus(actor,sk,card);
  let s=raw+necessity-aiReserveValue(card,cards||[],actor,sk);
  if(!card.ult)s+=actor.orbs>=5?6:actor.orbs===4?58:30; /* usar habilidade: +1 orbe */
  const used=state.counts&&state.counts[actor.cid]||0;
  if(used)s-=used*(necessity>=100?55:150); /* repetir o mesmo rende menos */
  const phase=aiPhase(actor,sk,card.ult),depth=state.depth||0,limit=state.limit||1;
  if(depth===0&&phase<=2)s+=24; /* salva/prepara antes de bater */
  /* ordem do turno: reviver/limpar, salvar quem vai cair, preparar,
     bater e EX por último — sair dessa ordem custa no plano */
  if(state.maxPhase&&phase<state.maxPhase)
    s-=(state.maxPhase-phase)*(phase===0?25:70);
  if(!sk.d&&state.hasDamageAfter)s+=22;
  if(sk.d&&state.setup)s+=24;
  if(card.ult&&depth<limit-1&&phase>=3)s-=38; /* EX fecha a sequência */
  if(card.ult&&raw<150&&necessity<80&&actor.hp/actor.maxHp>=0.3)s-=160; /* guarda a EX */
  return s;
}
function aiPlanCards(cards,limit,side){
  side=side||"enemy";
  if(!limit||limit<1)return [];
  const usableAll=(cards||[]).filter(card=>{
    const actor=aiCardActor(card,side);
    return actor&&actor.alive&&!actor.out&&!hasFx(actor,"silence")&&
      !hasFx(actor,"stun")&&!hasFx(actor,"sono")&&
      (!card.ult||actor.orbs>=5);
  });
  /* preenche os espaços de ação com cartas comuns; a EX só entra
     quando o momento pede (matar, salvar, reviver, vai cair).
     Sem nenhuma carta comum utilizável, solta a EX em vez de
     passar o turno inteiro guardando. */
  const hasNormal=usableAll.some(card=>!card.ult);
  const usable=usableAll.filter(card=>{
    if(!card.ult)return true;
    const v=aiCardValue(card,cards,side,{depth:limit-1,limit,maxPhase:3,setup:true});
    return v>0||(!hasNormal&&v>-140);
  });
  let beam=[{seq:[],used:new Set(),planned:{},ults:0,setup:false,counts:{},maxPhase:0,score:0}];
  let best={seq:[],score:-1e9};
  for(let depth=0;depth<limit;depth++){
    const next=[];
    beam.forEach(state=>{
      usable.forEach(card=>{
        if(state.used.has(card.uid))return;
        const actor=aiCardActor(card,side),sk=cardSkill(card);
        const hasDamageAfter=usable.some(o=>o.uid!==card.uid&&!state.used.has(o.uid)&&cardSkill(o).d);
        const inc=aiCardValue(card,cards,side,{
          planned:state.planned,ultsPlanned:state.ults,setup:state.setup,
          hasDamageAfter,counts:state.counts,depth,limit,maxPhase:state.maxPhase});
        const planned={...state.planned};
        if(sk.d){
          const targets=sk.t==="all"?enemiesOf(actor):aiPickFoes(actor,sk,planned).slice(0,sk.t||1);
          targets.forEach(t=>{planned[t.cid]=(planned[t.cid]||0)+aiEstDamage(actor,sk,t)});
        }
        const setup=state.setup||!sk.d||
          [sk.fx,sk.fx2,sk.fx3,sk.fx4].some(f=>f&&(DEBUFFS[f.k]||GOODFX[f.k]));
        next.push({
          seq:state.seq.concat(card),
          used:new Set([...state.used,card.uid]),
          planned,ults:state.ults+(card.ult?1:0),setup,
          counts:{...state.counts,[actor.cid]:(state.counts[actor.cid]||0)+1},
          maxPhase:Math.max(state.maxPhase,aiPhase(actor,sk,card.ult)),
          score:state.score+inc
        });
      });
    });
    if(!next.length)break;
    next.sort((a,b)=>b.score-a.score);
    const seen=new Set();beam=[];
    for(const state of next){
      const key=state.seq.map(c=>c.uid).slice().sort((a,b)=>a-b).join(",")+"|"+
        state.seq[state.seq.length-1].uid;
      if(seen.has(key))continue;
      seen.add(key);beam.push(state);
      if(beam.length>=30)break;
    }
    if(beam[0])best=beam[0]; /* sequência mais longa que coube nos espaços */
  }
  return best.seq;
}
function aiChooseMove(side,actionsLeft){
  /* A IA também joga a mecânica: testa todos os movimentos da mão
     e, se algum funde cartas rendendo (★★★, cadeia, duas fusões,
     orbes para a EX, ação sobrando), gasta 1 ação movendo.
     Urgência de reviver/salvar/limpar disputando as ações segura
     o movimento. Devolve {from,to} na mão do lado, ou null.
     Vale para o inimigo e para o AUTO do jogador. */
  if(actionsLeft<2)return null;
  const hand=handForSide(side);
  if(mergeAdjacentCards(hand.slice()).count)return null; /* igual já encostada funde de graça no próximo passo */
  const usable=c=>{const a=aiCardActor(c,side);
    return a&&a.alive&&!a.out&&!hasFx(a,"silence")&&!hasFx(a,"stun")&&!hasFx(a,"sono")&&
      (!c.ult||a.orbs>=5)};
  const urgent=hand.some(c=>usable(c)&&aiPhase(aiCardActor(c,side),cardSkill(c),c.ult)<=1);
  const usableCount=hand.filter(usable).length;
  let best=null;
  for(let from=0;from<hand.length;from++)for(let to=0;to<hand.length;to++){
    if(from===to)continue;
    const moved=hand[from],actor=aiCardActor(moved,side);
    if(!actor||!actor.alive||actor.out)continue;
    const copy=hand.slice();copy.splice(from,1);copy.splice(to,0,moved);
    const result=mergeAdjacentCards(copy);
    if(!result.count)continue;
    /* quem funde precisa poder agir depois para a fusão render */
    if(result.merged.some(m=>{const a=aiCardActor(m,side);
      return !a||!a.alive||a.out||hasFx(a,"silence")||hasFx(a,"stun")||hasFx(a,"sono")}))continue;
    let score=result.merged.reduce((a,m)=>a+(m.rank===3?92:46),0);
    if(result.count>1)score+=30; /* cadeia / duas fusões num movimento só */
    result.merged.forEach(m=>{const a=aiCardActor(m,side);
      if(a&&a.orbs>=3)score+=20;if(a&&a.orbs===4)score+=16}); /* fusão empurra para a EX */
    if(actor.orbs===4)score+=22;else if(actor.orbs>=3)score+=10; /* o movimento em si dá +1 orbe */
    if(usableCount<actionsLeft)score+=42; /* ação sobrando: mover rende orbe */
    if(urgent)score-=58;
    if(actionsLeft<=2)score-=18;
    if(score>=72&&(!best||score>best.score))
      best={from,to,score,cid:result.merged[0].cid,rank:result.merged[0].rank};
  }
  return best;
}
function aiPlanSequence(hand,limit,side){
  /* Seleciona uma ação por vez, como o jogador: tirar a carta da
     mão junta as vizinhas e iguais fundem na hora — a fundida
     pode ser a próxima ação do mesmo turno. Trabalha numa cópia;
     devolve a sequência, a mão que sobra e as fusões ocorridas
     (quem aplica de verdade cuida dos orbes). */
  const pool=(hand||[]).slice(),seq=[],fusions=[];
  let left=limit;
  while(left>0&&pool.length){
    const plan=aiPlanCards(pool,left,side);
    if(!plan.length)break;
    const card=plan[0];seq.push(card);left--;
    const idx=pool.findIndex(c=>c.uid===card.uid);
    if(idx>=0)pool.splice(idx,1);
    fusions.push(...mergeAdjacentCards(pool).merged);
  }
  return {seq,pool,fusions};
}
function generateEnemyPlan(){
  if(B.mode==="pvp")return;
  B.enemyActionLimit=Math.max(0,actionLimitFor("enemy")-(B.enemyDiscardPenalty||0));
  /* prévia do NEXT (sem mexer na mão nem nos orbes): a IA fecha o
     plano de verdade no turno dela, quando pode mover para fundir */
  const seq=aiPlanSequence(B.enemyHand||[],B.enemyActionLimit,"enemy").seq;
  B.enemyPlan=seq.map(card=>({...card,done:false,skipped:false}));
  B.enemyExecutingIndex=-1;
}
function ensureEnemyRevivedCards(){
  /* A chegada já repõe os espaços dos dois lados (sorteio 100%
     aleatório, pode repetir) e iguais vizinhas fundem (+1 orbe). */
  B.enemyRevivedNeedsCard=[];
}
async function prepareEnemyTurnPlan(){
  const myB=B;
  ensureEnemyRevivedCards();
  /* EX de quem encheu os orbes no seu turno chega agora, uma por
     vez e visível nos versos, antes de a IA fechar o plano */
  for(const card of ultCardsToInsert("enemy",true)){
    placeArrivingCard("enemy",card);
    log("◆ Exclusiva de "+byId[card.cid].name+" entrou na mão neste turno.");
    if(!await showArrivingCard("enemy",myB,card,null,true))return false;
  }
  B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
  B.enemyActionLimit=Math.max(0,actionLimitFor("enemy")-(B.enemyDiscardPenalty||0));
  let limit=B.enemyActionLimit;
  const plan=[];
  /* a IA também move carta para fundir, gastando 1 ação (+1 orbe
     do movimento, +1 da fusão) — visível nos versos e no NEXT.
     Até 2 movimentos, reavaliando se o próximo ainda rende. */
  for(let moves=0;moves<2;moves++){
  const mv=aiChooseMove("enemy",limit);
  if(mv){
    const card=B.enemyHand[mv.from];
    B.enemyHand.splice(mv.from,1);B.enemyHand.splice(mv.to,0,card);
    const actor=B.enemy.find(u=>u.cid===card.cid);
    if(actor)gainOrbs(actor,1);
    B.drawingSide="enemy";
    const fused=autoFuseHand("enemy");
    plan.push({uid:card.uid,cid:card.cid,rank:card.rank,ult:false,move:true,done:false,skipped:false});
    limit--;
    log("↔ IA moveu a carta de "+byId[card.cid].name+" para fundir (1 ação, +1 orbe"+
      (fused.count?", fusão +1 orbe":"")+").");
    renderAll();fuseFeedback("enemy",fused);
    await sleep(430);
    if(!drawStillCurrent(myB))return false;
    B.drawingSide=null;
  }else break;
  }
  const planned=aiPlanSequence(B.enemyHand||[],limit,"enemy");
  B.enemyHand=planned.pool;
  planned.fusions.forEach(m=>{ /* usar a do meio juntou iguais: +1 orbe cada */
    B.lastEnemyFusedUid=m.uid;
    const u=B.enemy.find(x=>x.cid===m.cid);
    log("★ Fusão "+("★".repeat(m.rank))+" "+RANK_NAME[m.rank]+" de "+byId[m.cid].name+" (+1 orbe).");
    if(u&&u.alive)onFuse(u,"enemy");
  });
  B.enemyPlan=plan.concat(planned.seq.map(card=>({...card,done:false,skipped:false})));
  B.enemyExecutingIndex=-1;
  log("🧠 IA montou "+B.enemyPlan.length+" ação(ões) com "+aliveCount("enemy")+" vivo(s), pela necessidade do momento.");
  return true;
}
function aiReplanEnemyTail(index){
  if(B.mode==="pvp")return false;
  const oldTail=B.enemyPlan.slice(index).filter(e=>!e.done&&!e.skipped);
  if(oldTail.some(e=>e.move))return false; /* movimento já decidido não se refaz */
  const poolMap=new Map();
  oldTail.forEach(e=>poolMap.set(e.uid,{uid:e.uid,cid:e.cid,rank:e.rank,ult:e.ult}));
  (B.enemyHand||[]).forEach(c=>poolMap.set(c.uid,c));
  const pool=[...poolMap.values()];
  /* mantém o tamanho do plano (carta guardada continua guardada);
     só amplia se surgir urgência nova: reviver, salvar ou limpar */
  const room=Math.max(0,(B.enemyActionLimit||0)-index);
  const urgentAvailable=pool.some(card=>{
    if(oldTail.some(e=>e.uid===card.uid)||!enemyUsableCard(card))return false;
    const actor=aiCardActor(card,"enemy");
    return actor&&aiPhase(actor,cardSkill(card),card.ult)<=1;
  });
  const capacity=Math.min(Math.max(oldTail.length,room&&urgentAvailable?oldTail.length+1:0),
    Math.max(oldTail.length,room));
  if(capacity<=0)return false;
  const seq=aiPlanCards(pool,capacity,"enemy");
  const same=seq.length===oldTail.length&&seq.every((c,i)=>oldTail[i]&&c.uid===oldTail[i].uid);
  if(same)return false;
  const current=oldTail[0];
  if(current&&enemyUsableCard(current)){
    const curVal=aiCardValue(current,pool,"enemy",{depth:0,limit:capacity});
    const newVal=seq[0]?aiCardValue(seq[0],pool,"enemy",{depth:0,limit:capacity}):-999;
    const newActor=seq[0]&&aiCardActor(seq[0],"enemy");
    const urgent=!!(seq[0]&&newActor&&aiPhase(newActor,cardSkill(seq[0]),seq[0].ult)<=1);
    if(curVal>=45&&!urgent&&newVal<curVal+95)return false;
  }
  const seqUids=new Set(seq.map(c=>c.uid));
  oldTail.forEach(e=>{
    if(seqUids.has(e.uid))return;
    const actor=B.enemy.find(u=>u.cid===e.cid);
    if(actor&&actor.alive&&!(e.ult&&actor.orbs<5)&&
       !(B.enemyHand||[]).some(c=>c.uid===e.uid))
      B.enemyHand.unshift({uid:e.uid,cid:e.cid,rank:e.rank,ult:e.ult}); /* volta no espaço livre mais à direita */
  });
  B.enemyHand=(B.enemyHand||[]).filter(c=>!seqUids.has(c.uid));
  autoFuseHand("enemy"); /* remontar o plano juntou vizinhas iguais: fundem (+1 orbe) */
  B.enemyPlan=B.enemyPlan.slice(0,index)
    .concat(seq.map(card=>({...card,done:false,skipped:false})));
  log("🧠 IA refez o plano pela necessidade do momento.");
  return true;
}
async function startPlayerTurn(){
  const myB=B;
  stopTimer();timeLeft=30;drawTimer(); /* relógio parado em 30s até as cartas chegarem */
  B.turn="player";B.movesUsed=0;B.queue=[];B.targeting=null;B.prompt=null;
  B.executing=false;B.executingIndex=-1;B.lastFusedUid=null;B.lastEnemyFusedUid=null;
  B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
  B.drawFusions={player:0,enemy:0}; /* resumo da compra deste turno */
  B.enemyDiscardPenalty=0;
  [...B.player,...B.enemy].forEach(u=>{
    if(u.cid==="logun"&&u.alive&&B.round>1&&!u.attacked){u.critReady=true;
      log("Jovem Caçador: Lógun Ẹ̀dẹ não foi atacado — próximo ataque crítico garantido!")}
    u.attacked=false;});
  tickSide("player");
  if(checkEnd()){B.busy=false;renderAll();return}
  B.actionLimit=actionLimitFor("player");
  B.actions=B.actionLimit;
  B.busy=true; /* ninguém joga enquanto as cartas estão chegando */
  renderAll();
  let completed=false;
  try{
    /* primeiro as suas, depois as do adversário — uma por uma,
       da direita para a esquerda, até fechar 8 */
    completed=await fillHand()&&await fillEnemyHand();
  }catch(e){
    console.error("Compra do turno interrompida",e);
    completed=drawStillCurrent(myB);
  }
  if(!completed||!drawStillCurrent(myB))return;
  B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
  generateEnemyPlan(); /* a IA só fecha o plano com a mão já completa */
  B.snapshot=snapshotPlanning();
  B.busy=false;
  renderAll();
  log("— Rodada "+B.round+": "+aliveCount("player")+" vivo(s), "+B.actionLimit+" ação(ões). "+
    "Mão de 8: chegada 100% aleatória (pode vir repetida do mesmo personagem), da direita para a esquerda. "+
    "Iguais lado a lado fundem (+1 orbe); arrastar move (1 ação, +1 orbe)."+
    " NEXT mostra as cartas do adversário.");
  if(B.round>=5)log("Axé crescente: dano +"+Math.min(120,15*(B.round-4))+"% nesta rodada, subindo a cada rodada.");
  if(B.round>=9)log("Cura cansada: cura recebida −"+Math.min(50,10*(B.round-8))+"% nesta rodada.");
  startTimer();
  maybeAutoPlay();
}
async function finishPlayerTurn(){
  if(!B||B.over||B.left)return;
  const myB=B;
  B.targeting=null;stopTimer();decrementSide("player");
  B.queue=[];B.movesUsed=0;B.actions=0;
  B.turn="enemy";renderAll();
  await sleep(460);
  await enemyTurn();
  if(B!==myB||myB.over||myB.left)return;
  decrementSide("enemy");
  B.round++;
  startPlayerTurn();
}
/* PERF PC: resize com throttle por rAF (arrastar a janela do PC disparava
   fxResize dezenas de vezes por segundo, realocando o canvas) e passive;
   sem fxKick — redimensionar não é efeito, o loop só roda com efeito ativo */
let _fxResizeRaf=0;
function scheduleFxResize(){
  if(_fxResizeRaf)return;
  _fxResizeRaf=requestAnimationFrame(()=>{_fxResizeRaf=0;fxResize()});
}
window.addEventListener("resize",scheduleFxResize,{passive:true});
if(window.ResizeObserver)new ResizeObserver(scheduleFxResize).observe($("arena"));
$("btnClearSlots").addEventListener("click",()=>clearSlots());

/* ===== IA inimiga executando: refaz o resto do plano se a
   necessidade mudar no meio do turno (alguém caiu, reviveu, ficou
   crítico ou a carta planejada perdeu o sentido) ===== */
async function enemyTurn(){
  const myB=B;
  B.busy=true;
  tickSide("enemy");renderAll();
  if(checkEnd()){B.busy=false;return}
  if(!await prepareEnemyTurnPlan())return; /* EX chegando + ações pelos vivos agora */
  renderAll();
  await sleep(270);
  for(let i=0;i<Math.max(B.enemyPlan.length,B.enemyActionLimit||0);i++){
    if(B!==myB||myB.left||myB.over)break;
    aiReplanEnemyTail(i);
    if(i>=B.enemyPlan.length)break;
    const entry=B.enemyPlan[i];
    B.enemyExecutingIndex=i;renderAll();await sleep(150);
    const actor=B.enemy.find(u=>u.cid===entry.cid);
    if(entry.move){ /* movimento já aplicado ao montar o plano: só mostra a ação */
      if(actor&&actor.alive)floatNum(actor,"↔ moveu e fundiu","heal");
      entry.done=true;B.enemyExecutingIndex=-1;renderAll();
      await sleep(240);continue;
    }
    if(!actor||!actor.alive||hasFx(actor,"silence")||hasFx(actor,"stun")||hasFx(actor,"sono")||actor.out||(entry.ult&&actor.orbs<5)){
      entry.skipped=true;
      log("NEXT "+(i+1)+" pulado: "+byId[entry.cid].name+" não pôde agir.");
      B.enemyExecutingIndex=-1;renderAll();await sleep(210);continue;
    }
    const sk=cardSkill(entry);
    let chosen=null;
    if(sk.t&&sk.t!=="all"){
      /* foco pensando nas próximas cartas do plano, não só nesta */
      const planned={};
      B.enemyPlan.slice(i+1).forEach(e=>{
        if(e.done||e.skipped)return;
        const a=B.enemy.find(u=>u.cid===e.cid),esk=cardSkill(e);
        if(!a||!a.alive||!esk.d)return;
        const targets=esk.t==="all"?enemiesOf(a):aiPickFoes(a,esk,planned).slice(0,esk.t||1);
        targets.forEach(t=>{planned[t.cid]=(planned[t.cid]||0)+aiEstDamage(a,esk,t)});
      });
      chosen=aiPickFoes(actor,sk,planned)[0]||null;
    }
    if(sk.ht===1&&!sk.t)chosen=alliesOf(actor).slice().sort((a,b)=>aiAllyRisk(b)-aiAllyRisk(a))[0];
    log("▶ NEXT "+(i+1)+"/"+B.enemyPlan.length+": "+actor.c.name+" "+
      (entry.ult?"◆":("★".repeat(entry.rank)+" "+RANK_NAME[entry.rank])));
    if(entry.ult){actor.orbs=0;actor.stats.ults++;renderAll();await playCutscene(actor,actor.c.ult.name)}
    else{gainOrbs(actor,1);floatNum(actor,"+1 orbe","heal"); /* usar habilidade dá +1 orbe, IA também */
      if(entry.rank===3){renderAll();await playRank3(actor,actor.c.h1.name)}}
    renderAll();
    await useSkill(actor,sk,chosen,entry.ult,(entry.ult?actor.c.ult.name:actor.c.h1.name)+(entry.ult?"":" "+"★".repeat(entry.rank)),entry.rank);
    if(B!==myB||myB.left)return; /* saiu da batalha no turno inimigo */
    entry.done=true;B.enemyExecutingIndex=-1;renderAll();
    if(checkEnd())break;
    await sleep(130);
  }
  B.enemyExecutingIndex=-1;B.enemyDiscardPenalty=0;B.busy=false;renderAll();
}

/* ===== Início e resultado ===== */
function startBattle(teamIds,pvpOpts){
  if(gameMode==="pvp"&&!pvpOpts){startPvpSearch();return} /* PvP nunca cai na IA */
  teamIds=sanitizePlayerTeam(teamIds); // trava final: sem mesmo orixá duas vezes e só personagem desbloqueado no time do jogador
  const isPvp=!!pvpOpts;
  const isTower=!isPvp&&gameMode==="tower";
  const isCampaign=!isPvp&&gameMode==="campaign";
  if(isTower)ensureTowerFloor();
  const camp=isCampaign?campStageAt(campaign.sel):null;
  const enemyIds=isPvp?pvpOpts.opponentTeam.slice()
    :isTower?tower.enemyIds.slice()
    :isCampaign?camp.stage.team.slice():drawValidTeam(5);
  const scaling=isTower?towerScaling(tower.floor)
    :isCampaign?campScaling(camp.idx,camp.boss,camp.kind):null;
  B={player:teamIds.map(id=>makeUnit(id,"player")),
     enemy:enemyIds.map(id=>makeUnit(id,"enemy",scaling)),
     hand:[],enemyHand:[],queue:[],enemyPlan:[],actions:4,actionLimit:4,enemyActionLimit:4,
     enemyDiscardPenalty:0,enemyRevivedNeedsCard:[],enemyUltReadyAtFill:[],
     movesUsed:0,round:1,turn:"player",busy:false,executing:false,
     executingIndex:-1,enemyExecutingIndex:-1,over:false,targeting:null,snapshot:null,
     lastFusedUid:null,lastEnemyFusedUid:null,
     drawingSide:null,drawArrivingUid:null,drawPairUids:[],
     drawFusions:{player:0,enemy:0},
     autoTimer:null,extraSlot:false,teamIds:teamIds.slice(),enemyIds:enemyIds.slice(),
     mode:isPvp?"pvp":isTower?"tower":isCampaign?"campaign":"free",floor:isTower?tower.floor:0,
     campaign:camp?{idx:camp.idx,ch:camp.ch,si:camp.si,boss:camp.boss,name:camp.stage.name}:null,
     pvpMatchId:isPvp?pvpOpts.matchId:null,pvpSeed:isPvp?(pvpOpts.seed>>>0):0,
     pvpPlayerIndex:isPvp?pvpOpts.playerIndex:0,pvpSubmitted:false,pvpEndReason:null,
     rules:isTower?tower.rules.map(r=>({...r})):isCampaign?[campRule(camp.stage)]:[],towerReviveUsed:false,unjiReviveUsed:{player:false,enemy:false}};
  /* Fase 2: upgrades do jogador valem em campanha/Torre/batalha livre.
     PvP normalizado: os dois lados lutam como nível 1 de upgrade.
     Inimigos da IA também ficam no nível 1. */
  if(!isPvp&&window.__accReady&&typeof account!=="undefined"&&account){
    B.player.forEach(u=>{
      const st=account.characters[u.cid];
      if(st&&st.upgrades)u.upg={h1:st.upgrades.h1,passive:st.upgrades.passive,ex:st.upgrades.ex};
    });
  }
  /* Fase 4: missão diária "jogar 1 fase da campanha ou 1 andar da
     Torre" conta ao entrar, vencer ou não */
  if((isCampaign||isTower)&&typeof missionProgress==="function")missionProgress("play");
  [...B.player,...B.enemy].forEach(u=>{if(u.cid==="ewa")u.effects.push({k:"invis",v:50,t:2,stacks:1})});
  // Família Real: escudo inicial de 6% do HP por membro vivo no início (trio = 18%)
  [B.player,B.enemy].forEach(team=>{
    const fam=team.filter(u=>u.c.race==="Família Real");
    fam.forEach(u=>{u.shield=Math.max(u.shield,u.maxHp*6*Math.min(3,fam.length)/100)});
  });
  if(isTower||isCampaign){ // regras da fase/andar que já entram em campo
    const trShield=towerRule("enemyShield"),trOrbs=towerRule("enemyOrbs");
    B.enemy.forEach(u=>{
      if(trShield)u.shield=Math.max(u.shield,u.maxHp*trShield.val/100);
      if(trOrbs)u.orbs=trOrbs.val;
      if(isTower&&B.floor>=12&&!trOrbs)u.orbs=Math.max(u.orbs,1); // alto da torre: inimigo já entra carregando Axé
    });
  }
  const fb=$("floorBadge");
  fb.classList.toggle("hidden",!isTower);
  if(isTower)fb.textContent="🗼 Andar "+B.floor+(scaling.boss?" · Guardião":"");
  const tb=$("towerBanner");
  tb.classList.toggle("hidden",!(isTower||isCampaign));
  if(isTower)tb.textContent="Torre Andar "+B.floor+(scaling.boss?" ★ Guardião":"")+
    (B.rules.length?" · "+B.rules.map(r=>r.name).join(" · "):"");
  if(isCampaign)tb.textContent="🗺 Fase "+campLabel(camp.idx)+" — "+camp.stage.name+(camp.kind?" "+CAMP_KIND[camp.kind].ico+" "+CAMP_KIND[camp.kind].name:"")+
    (B.rules.length?" · ⚠ "+B.rules.map(r=>r.name).join(" · "):"");
  $("arena").classList.toggle("tower-on",isTower);
  $("arena").classList.toggle("campaign-on",isCampaign);
  /* AUTO nunca atravessa de uma batalha para outra (relato PC:
     "batalha sozinha"): toda batalha começa manual, o jogador liga
     o AUTO se quiser. PvP nem mostra o botão. */
  autoOn=false;$("btnAuto").classList.remove("on");$("btnAuto").setAttribute("aria-pressed","false");
  $("btnAuto").classList.toggle("hidden",isPvp);
  /* formação: jogador entra exatamente nos espaços que escolheu
     (teamIds vem na ordem dos espaços); inimigo mantém formação
     automática 3/2 por quem aguenta mais (DEF+HP), tank no centro */
  B.formationFront=formationFront;
  B.player.forEach((u,i)=>{
    u.row=i<formationFront?"front":"back";
    u.rowPos=i<formationFront?i:i-formationFront;
    u.rowCount=i<formationFront?formationFront:5-formationFront;
  });
  const foeRank=B.enemy.map((u,i)=>i).sort((a,b)=>{
    const sc=u=>u.c.def*35+u.maxHp/8;
    return sc(B.enemy[b])-sc(B.enemy[a])||B.enemy[a].cid.localeCompare(B.enemy[b].cid)});
  const foePlace=[["front",1],["front",0],["front",2],["back",0],["back",1]];
  foeRank.forEach((unitIdx,r)=>{
    const u=B.enemy[unitIdx];
    u.row=foePlace[r][0];u.rowPos=foePlace[r][1];u.rowCount=u.row==="front"?3:2;
  });
  navPrev=null;updateSelectBack();
  $("homeScreen").classList.add("hidden");$("modeInfoScreen").classList.add("hidden");
  $("charsScreen").classList.add("hidden");
  $("selectScreen").classList.add("hidden");$("selBar").classList.add("hidden");
  $("resultScreen").classList.add("hidden");$("battleScreen").classList.remove("hidden");
  document.body.classList.add("in-battle"); /* batalha fixa, sem rolagem */
  if(isTower){
    log("🗼 Torre dos Orixás — Andar "+B.floor+(scaling.boss?" (Guardião)":"")+": "+tower.teamName+".");
    B.rules.forEach(r=>log("⚠ "+r.name+" (permanente): "+r.desc));
  }
  if(isCampaign){
    log("🗺 Campanha Caminho do Axé — Fase "+campLabel(camp.idx)+": "+camp.stage.name+".");
    B.rules.forEach(r=>log("⚠ "+r.name+" (permanente): "+r.desc));
  }
  log("Inimigos: "+B.enemy.map(u=>u.c.name).join(" · "));
  [["Seu time",B.player],["Time inimigo",B.enemy]].forEach(([lbl,team])=>{
    const parts=Object.keys(LABELS).map(rn=>{
      const r=LABELS[rn],n=Math.min(r.max,team.filter(u=>hasLabel(u.c,rn)).length);
      return n?r.plural+" "+n+"/"+r.max+" ("+(r.selBonus?r.selBonus(n):r.bonus(n))+")":"";
    }).filter(Boolean);
    if(parts.length)log(lbl+": "+parts.join(" · ")+".");
  });
  window.scrollTo(0,0);
  _handSig="";_slotsSig="";_nextSig="";
  fxClear();
  document.querySelectorAll(".unit.acting").forEach(e=>e.classList.remove("acting"));
  [...B.player,...B.enemy].forEach(u=>{ /* arte e voz prontas antes da EX */
    const img=new Image();
    img.src=csArtOf(u.c);
    if(!exVideoOf(u.cid))preloadExVoice(u.cid); /* quem tem vídeo usa a voz original dele */
    if(img.decode&&!pcPerf())img.decode().catch(()=>{});
  });
  /* Aquece os vídeos do time UM por vez em idle (jogador primeiro),
     começando depois da abertura da batalha — cutscene pronta na EX
     sem os 10 downloads paralelos que travavam o PC. */
  setTimeout(()=>{if(B&&!B.over)B.player.forEach(u=>warmExVideo(u.cid))},2600);
  /* PERF PC (2026-12-25): nada de pré-carregar os vídeos dos 10
     personagens no início da batalha — eram até 10 downloads/decodificadores
     disputando rede e CPU com o começo do jogo (travamento relatado no
     computador). Só pré-carrega a EX que entra na mão ou no NEXT inimigo
     (preloadExVideo urgente em renderHand/renderEnemyNext). */
  fxResize();fxKick();
  if(isPvp){
    banner("🌐 PvP online — você é o Jogador "+(B.pvpPlayerIndex+1));
    startPvpHeartbeat();
    startPvpRound();
  }else startPlayerTurn();
}
function perfTable(units,title){
  const rows=units.slice().sort((a,b)=>(b.stats.dmg+b.stats.heal)-(a.stats.dmg+a.stats.heal)).map(u=>
    "<tr><td>"+u.c.name+(u.alive?"":" ✝")+"</td><td>"+Math.round(u.stats.dmg)+"</td><td>"+Math.round(u.stats.heal)+
    "</td><td>"+Math.round(u.stats.taken)+"</td><td>"+u.stats.kills+"</td><td>"+u.stats.ults+"</td></tr>").join("");
  return "<h2 class='sec'>"+title+"</h2><table class='perf'><tr><th>Orixá</th><th>Dano</th><th>Cura</th><th>Recebido</th><th>Abates</th><th>Exclusivas</th></tr>"+rows+"</table>";
}
/* ===== Vídeos da invocação/summon (2026-12-25) =====
   SOMENTE no summon — nada na abertura do jogo nem no final da
   campanha. Ao confirmar o summon toca a intro (0–9,83s do original,
   2,83s na tela, até o pé da Gameleira) e em seguida o final: comum
   (10s até o fade, 2,0s na tela; total ~4,83s) se nenhum exclusivo
   saiu, ou exclusivo (10s até o pico do flash dourado/verde, 4,0s na
   tela; total ~6,83s) se saiu exclusivo. Só depois aparece o
   resultado. Pular (botão, Esc/Enter) encerra a sequência inteira.
   Arquivos em 540×960 com o som original dos clipes. Um só <video>,
   preload "none": nada baixa antes do summon, nada toca em segundo
   plano e o src sai ao fechar, liberando o decodificador — leve no
   PC e no celular. Travas anti-congelamento por clipe: se não
   começar em 7s, travar 6s sem avançar ou passar da duração+5s,
   fecha sozinho e o resultado aparece — vídeo nenhum prende a tela. */
const SUMMON_VIDEO={
  intro:{src:"assets/summon-intro.mp4",poster:"assets/summon-intro-poster.jpg",label:"Invocação"},
  comum:{src:"assets/summon-comum.mp4",poster:"assets/summon-comum-poster.jpg",label:"Invocação"},
  exclusivo:{src:"assets/summon-exclusivo.mp4",poster:"assets/summon-exclusivo-poster.jpg",label:"Invocação exclusiva"}
};
let _cineBusy=false;
function playSummonVideo(hasExclusive){
  if(_cineBusy)return Promise.resolve();
  _cineBusy=true;
  const kinds=["intro",hasExclusive?"exclusivo":"comum"];
  return new Promise(resolve=>{
    const box=$("cineBox"),vid=$("cineVideo"),skip=$("cineSkip"),
      hint=$("cineSoundHint"),bg=$("cineBg");
    const soundWanted=(typeof soundOn==="undefined"||soundOn);
    let idx=-1,done=false,started=false,audioBlocked=false;
    let loadTimer=0,watchdog=0,stallTimer=0,lastT=0,lastAdvance=0;
    const clearTimers=()=>{
      clearTimeout(loadTimer);clearTimeout(watchdog);clearInterval(stallTimer);
    };
    /* encerra a sequência inteira (Pular, erro ou trava): resultado já */
    const finishAll=()=>{
      if(done)return;done=true;
      clearTimers();
      document.removeEventListener("keydown",onKey,true);
      box.removeEventListener("click",onTap);
      skip.removeEventListener("click",onSkip);
      vid.onended=vid.onerror=vid.onplaying=null;
      try{vid.pause();vid.removeAttribute("src");vid.removeAttribute("poster");vid.load()}catch(e){}
      hint.classList.add("hidden");
      box.classList.add("hidden");
      document.body.classList.remove("cine-on");
      _cineBusy=false;
      resolve();
    };
    const onSkip=e=>{e.stopPropagation();finishAll()};
    const onKey=e=>{
      if(e.key==="Escape"||e.key==="Enter"){e.preventDefault();finishAll()}
    };
    /* toque no vídeo: só desmuta (quem pula é o botão Pular) */
    const onTap=()=>{
      if(!audioBlocked)return;
      audioBlocked=false;hint.classList.add("hidden");
      vid.muted=false;vid.volume=1;vid.removeAttribute("muted");
      const p=vid.play();
      if(p&&p.catch)p.catch(()=>{ /* aparelho não deixou: volta a mutar e segue */
        audioBlocked=true;hint.classList.remove("hidden");
        vid.muted=true;vid.volume=0;
        const p2=vid.play();if(p2&&p2.catch)p2.catch(()=>finishAll());
      });
    };
    const next=()=>{
      idx++;
      if(idx>=kinds.length){finishAll();return}
      playClip(SUMMON_VIDEO[kinds[idx]]);
    };
    const playClip=cfg=>{
      clearTimers();started=false;
      box.setAttribute("aria-label",cfg.label);
      bg.style.backgroundImage="url("+cfg.poster+")";
      vid.poster=cfg.poster;
      vid.preload="auto"; /* só agora baixa: preload="none" até aqui */
      const muted=!soundWanted||audioBlocked;
      vid.muted=muted;vid.volume=muted?0:1;
      if(muted)vid.setAttribute("muted","");else vid.removeAttribute("muted");
      vid.src=cfg.src;
      box.classList.remove("hidden");
      document.body.classList.add("cine-on");
      /* trava de segurança 1: nenhum frame em 7s = fecha e o jogo segue */
      loadTimer=setTimeout(()=>{if(!started)finishAll()},7000);
      vid.onended=next; /* intro termina -> final comum/exclusivo */
      vid.onerror=finishAll;
      vid.onplaying=()=>{
        if(started)return;started=true;clearTimeout(loadTimer);
        lastT=vid.currentTime;lastAdvance=performance.now();
        /* trava de segurança 2: duração + 5s no máximo na tela */
        const dur=(vid.duration&&isFinite(vid.duration))?vid.duration:10;
        watchdog=setTimeout(finishAll,(dur+5)*1000);
        /* trava de segurança 3: 6s sem avançar (rede/decodificador) fecha */
        stallTimer=setInterval(()=>{
          if(vid.currentTime>lastT+0.05){lastT=vid.currentTime;lastAdvance=performance.now()}
          else if(performance.now()-lastAdvance>6000)finishAll();
        },1000);
      };
      const p=vid.play();
      if(p&&p.catch)p.catch(err=>{
        if(done)return;
        if(err&&err.name==="NotAllowedError"&&soundWanted&&!audioBlocked){
          /* som bloqueado pelo aparelho: toca mutado na hora e o toque
             ativa o som — nunca trava esperando */
          audioBlocked=true;hint.classList.remove("hidden");
          vid.muted=true;vid.volume=0;vid.setAttribute("muted","");
          const p2=vid.play();if(p2&&p2.catch)p2.catch(()=>finishAll());
        }else finishAll();
      });
    };
    skip.addEventListener("click",onSkip);
    box.addEventListener("click",onTap);
    document.addEventListener("keydown",onKey,true);
    next();
  });
}
function showResult(won){
  if(!B||B.left)return; /* já saiu: resultado não reabre sozinho */
  if(B.mode==="pvp"){stopPvpMatchLoops();
    if(won&&!B._pvpWinCounted){B._pvpWinCounted=true;
      if(typeof recordPvpWin==="function")recordPvpWin()}
    /* Fase 4: participar do PvP rende moeda (teto diário) e avança
       a missão semanal, vencendo ou perdendo */
    if(typeof recordPvpParticipation==="function")recordPvpParticipation()}
  /* Fase 4: missões de vitória (diária + semanais por modo), uma vez
     só por batalha */
  if(!B._missionCounted){B._missionCounted=true;
    if(won&&typeof missionProgress==="function"){
      missionProgress("win");
      if(B.mode==="campaign")missionProgress("campaignWin");
      if(B.mode==="tower")missionProgress("towerWin");
    }}
  fxClear();
  [...B.player,...B.enemy].forEach(u=>{
    const s=session[u.cid]||(session[u.cid]={battles:0,wins:0,dmg:0,heal:0,kills:0});
    s.battles++;s.dmg+=u.stats.dmg;s.heal+=u.stats.heal;s.kills+=u.stats.kills;
    if((u.side==="player")===won)s.wins++;
  });
  const ranking=Object.keys(session).map(id=>({c:byId[id],s:session[id]}))
    .sort((a,b)=>((b.s.dmg+b.s.heal)/b.s.battles)-((a.s.dmg+a.s.heal)/a.s.battles));
  const rankRows=ranking.map((r,i)=>"<tr><td>"+(i+1)+"º "+r.c.name+"</td><td>"+r.s.battles+"</td><td>"+r.s.wins+
    "</td><td>"+Math.round(r.s.dmg/r.s.battles)+"</td><td>"+Math.round(r.s.heal/r.s.battles)+"</td><td>"+r.s.kills+"</td></tr>").join("");
  $("battleScreen").classList.add("hidden");
  document.body.classList.remove("in-battle","cs-on");
  const rs=$("resultScreen");rs.classList.remove("hidden");
  const isTower=B.mode==="tower",isPvp=B.mode==="pvp",isCamp=B.mode==="campaign",floor=B.floor;
  let towerHtml="",towerBtns="",campHtml="",campBtns="";
  if(isCamp){
    const res=campApplyResult(won),s=res.s;
    if(won){
      campHtml=(res.unlock&&res.unlock.newly
        ?"<div class='unlock-celebration'><h2>🎉 Novo personagem desbloqueado!</h2>"+
         "<div class='uc-art' style='"+selArtStyle(byId[res.unlock.charId])+"'></div>"+
         "<p><b>"+byId[res.unlock.charId].name+"</b> · "+rarityLabel(byId[res.unlock.charId])+"<br>"+
         "Ele entrou na sua coleção: já pode montar seu time e receber upgrade.</p></div>":"")+
        "<div class='tower-panel' style='margin-bottom:6px'><h2>🗺 Fase "+campLabel(s.idx)+" vencida! "+"★".repeat(res.stars)+"</h2>"+
        (res.coins&&typeof coinRewardHtml==="function"?coinRewardHtml(res.coins):"")+
        (res.drop&&typeof dropRewardHtml==="function"?dropRewardHtml(res.drop):"")+
        (res.chests&&typeof chestRewardHtml==="function"?chestRewardHtml(res.chests):"")+
        "<p class='tower-sub'>+"+res.axeGain+" Axé (total "+campaign.axe+")"+
        (!res.coins?" · repetir fase não rende moeda (só a primeira vitória paga)":"")+
        (res.reward?" · 🏅 Título desbloqueado: <b>"+res.reward.title+"</b> — anel dos aliados na cor do capítulo e o quadro de identificação ganhou o fundo <b>"+homeBgName(res.reward.id)+"</b>":"")+
        (res.next!==null?" · próxima fase desbloqueada: "+campLabel(res.next)+" — "+campStageAt(res.next).stage.name
          :" · 🏆 Caminho do Axé completo!")+"</p></div>";
      campBtns=(res.next!==null?"<button class='btn primary' type='button' id='btnCampNext'>⚔ Próxima fase "+campLabel(res.next)+"</button>":"")+
        (res.chests&&res.chests.length?"<button class='btn' type='button' id='btnResultChests'>🧰 Abrir baús</button>":"")+
        "<button class='btn"+(res.next!==null?"":" primary")+"' type='button' id='btnCampMap'>🗺 Voltar ao mapa</button>"+
        "<button class='btn' type='button' id='btnNewTeam'>Trocar time</button>";
    }else{
      campHtml="<div class='tower-panel' style='margin-bottom:6px'><h2>🗺 A fase "+campLabel(s.idx)+" espera por você</h2>"+
        "<p class='tower-sub'>Mesma fase, mesmo time inimigo e mesma regra ("+campRule(s.stage).name+"). Ajuste o time ou tente de novo.</p></div>";
      campBtns="<button class='btn primary' type='button' id='btnCampRetry'>↻ Tentar de novo a fase "+campLabel(s.idx)+"</button>"+
        "<button class='btn' type='button' id='btnCampMap'>🗺 Voltar ao mapa</button>"+
        "<button class='btn' type='button' id='btnNewTeam'>Trocar time</button>";
    }
  }
  if(isTower&&won){
    if(!B._towerApplied){ /* vitória e marco de pó contam uma vez só */
      B._towerApplied=true;
      tower.wins++;tower.floor=floor+1;tower.best=Math.max(tower.best,tower.floor);
      const milestoneDrop=typeof towerMilestoneDrop==="function"?towerMilestoneDrop(tower.best):null;
      tower.enemyIds=null;ensureTowerFloor(); // próximo andar já sorteado para mostrar
      const sc=towerScaling(tower.floor);
      B._towerHtml="<div class='tower-panel' style='margin-bottom:6px'><h2>🗼 Andar "+floor+" vencido!</h2>"+
        (milestoneDrop&&typeof dropRewardHtml==="function"?dropRewardHtml(milestoneDrop):"")+
        "<p class='tower-sub'>Próximo: andar "+tower.floor+(sc.boss?" · Guardião":"")+" — "+tower.teamName+
        " · HP "+Math.round(sc.hp*100)+"% / ATQ "+Math.round(sc.atk*100)+"%</p>"+
        "<div class='tower-team'>"+tower.enemyIds.map(id=>"<span>"+byId[id].name+"</span>").join("")+"</div>"+
        tower.rules.map(r=>"<span class='rule-chip'><b>⚠ "+r.name+":</b> "+r.desc+"</span>").join("")+"</div>";
      B._towerBtns="<button class='btn primary' type='button' id='btnNextFloor'>⬆ Subir para o andar "+tower.floor+"</button>"+
        (milestoneDrop&&milestoneDrop.some(r=>r.chests&&r.chests.length)
          ?"<button class='btn' type='button' id='btnResultChests'>🧰 Abrir baús</button>":"")+
        "<button class='btn' type='button' id='btnNewTeam'>Trocar time (mantém o andar)</button>";
    }
    towerHtml=B._towerHtml;towerBtns=B._towerBtns;
  }else if(isTower){
    saveTower(); // perdeu: o andar em que parou fica salvo para a próxima vez
    towerHtml="<div class='tower-panel' style='margin-bottom:6px'><h2>🗼 A torre espera no andar "+floor+"</h2>"+
      "<p class='tower-sub'>Mesmo andar, mesmo time ("+tower.teamName+") e mesma regra.</p>"+
      tower.rules.map(r=>"<span class='rule-chip'><b>⚠ "+r.name+":</b> "+r.desc+"</span>").join("")+"</div>";
    towerBtns="<button class='btn primary' type='button' id='btnNextFloor'>↻ Tentar de novo o andar "+floor+"</button>"+
      "<button class='btn' type='button' id='btnNewTeam'>Trocar time (mantém o andar)</button>";
  }
  const pvpHtml=isPvp&&B._pvpCoins
    ?"<div class='tower-panel' style='margin-bottom:6px'><h2>🌐 PvP online</h2>"+
     "<p class='tower-sub'>"+(B._pvpCoins.amount>0
       ?"🪙 <b>+"+B._pvpCoins.amount+" moedas</b> por participar ("+B._pvpCoins.paid+"/"+B._pvpCoins.cap+
        " partidas pagas hoje · teto de 150/dia). Saldo: 🪙 "+accFmt(account.wallet.coins)+"."
       :"🪙 Teto diário do PvP atingido ("+B._pvpCoins.cap+"/"+B._pvpCoins.cap+
        " partidas pagas hoje = 150 moedas) — a participação volta a render amanhã.")+"</p></div>"
    :"";
  /* botões de avançar/editar time logo abaixo do quadro de vitória;
     desempenho e ranking (estatísticas) ficam abaixo deles */
  rs.innerHTML="<div class='back-row'><button class='back-btn' type='button' data-nav='back' aria-label='Voltar para a tela anterior (montar time)'>← Voltar</button><button class='back-btn' type='button' data-nav='menu'>⌂ Menu principal</button><button class='back-btn sair' type='button' data-nav='exit'>Sair</button></div>"+
    "<h1>"+(won?"🏆 Vitória!":"Derrota")+"</h1>"+
    "<p class='sub'>"+(isPvp
      ?(B.pvpEndReason||(won?"🌐 Você venceu o PvP online em "+B.round+" rodada(s).":"🌐 Você perdeu o PvP online na rodada "+B.round+"."))
      :isCamp
      ?(won?"Fase "+campLabel(B.campaign.idx)+" da Campanha vencida em "+B.round+" rodada(s).":"Seu time caiu na fase "+campLabel(B.campaign.idx)+", na rodada "+B.round+".")
      :isTower
      ?(won?"Andar "+floor+" da Torre vencido em "+B.round+" rodada(s).":"Seu time caiu no andar "+floor+", na rodada "+B.round+".")
      :(won?"Seu time venceu em "+B.round+" rodada(s).":"Seu time caiu na rodada "+B.round+"."))+"</p>"+
    towerHtml+campHtml+pvpHtml+
    "<div class='res-btns'>"+(isPvp?
    "<button class='btn primary' type='button' id='btnPvpAgain'>🌐 Procurar outra partida</button>"+
    "<button class='btn' type='button' id='btnNewTeam'>Trocar time</button>"
    :isTower?towerBtns:
    isCamp?campBtns:
    "<button class='btn primary' type='button' id='btnRematch'>Revanche (novo inimigo)</button>"+
    "<button class='btn' type='button' id='btnNewTeam'>Trocar time</button>"+
    "<button class='btn' type='button' id='btnRandomBattle'>Sortear time e batalhar</button>")+"</div>"+
    perfTable(B.player,"Seu time — desempenho")+perfTable(B.enemy,"Time inimigo — desempenho")+
    "<h2 class='sec'>Ranking da sessão (para você rankear)</h2>"+
    "<table class='perf'><tr><th>Orixá</th><th>Batalhas</th><th>Vitórias</th><th>Dano/batalha</th><th>Cura/batalha</th><th>Abates</th></tr>"+rankRows+"</table>";
  window.scrollTo(0,0);
  if(isTower)updateTowerModeBtn();
  if(isCamp)updateCampaignModeBtn();
  const goSelectFromResult=()=>{ /* Voltar e Trocar time: tela anterior, time mantido */
    rs.classList.add("hidden");$("homeScreen").classList.add("hidden");
    $("modeInfoScreen").classList.add("hidden");$("charsScreen").classList.add("hidden");
    $("selectScreen").classList.remove("hidden");$("selBar").classList.remove("hidden");
    selected=B.teamIds.slice();renderCampaignPanel();renderTowerPanel();renderPvpPanel();renderSelect();window.scrollTo(0,0);
    navPrev="result";updateSelectBack()};
  if(isPvp)$("btnPvpAgain").addEventListener("click",()=>{
    goSelectFromResult();setGameMode("pvp");startPvpSearch();
  });
  else if(isTower)$("btnNextFloor").addEventListener("click",()=>startBattle(B.teamIds));
  else if(isCamp){
    const nx=$("btnCampNext"),rt=$("btnCampRetry"),mp=$("btnCampMap");
    if(nx)nx.addEventListener("click",()=>startBattle(B.teamIds)); /* campaign.sel já é a próxima fase */
    if(rt)rt.addEventListener("click",()=>{campaign.sel=B.campaign.idx;saveCampaign();startBattle(B.teamIds)});
    if(mp)mp.addEventListener("click",()=>{selected=B.teamIds.slice();rs.classList.add("hidden");openModeInfo("campaign")});
  }
  else{
    $("btnRematch").addEventListener("click",()=>startBattle(B.teamIds));
    $("btnRandomBattle").addEventListener("click",()=>startBattle(drawValidTeam(5,unlockedPool())));
  }
  $("btnNewTeam").addEventListener("click",goSelectFromResult);
  const rcb=$("btnResultChests");
  if(rcb)rcb.addEventListener("click",()=>{if(typeof showChests==="function")showChests()});
  /* Voltar/Menu/Sair do resultado: delegação data-nav (fim do arquivo) */
}

/* ===== Voltar · Menu principal · Sair em TODAS as telas (2026-12-23) =====
   Reclamação do Jeferson: os botões não funcionavam em todas as telas.
   Causas: na seleção o Voltar nascia desligado (sem anterior) e o Menu
   não fazia nada visível; nos detalhes os botões usavam onclick inline;
   e sair da batalha podia ser desfeito pelo resultado/loop assíncrono.
   Agora: uma delegação data-nav cobre seleção, batalha, resultado e
   detalhes; Voltar sempre tem destino (detalhe fecha, batalha/resultado
   voltam a montar time, Torre volta ao modo livre, resultado volta da
   seleção) e a batalha abandonada nunca puxa a tela de volta (B.left). */
let navPrev=null;
function updateSelectBack(){const b=$("btnBackSelect");if(b){b.classList.remove("off");b.removeAttribute("aria-disabled")}}
function currentScreen(){
  if(!$("detailModal").classList.contains("hidden"))return "detail";
  if(!$("battleScreen").classList.contains("hidden"))return "battle";
  if(!$("resultScreen").classList.contains("hidden"))return "result";
  if(!$("modeInfoScreen").classList.contains("hidden"))return "info";
  if(!$("charsScreen").classList.contains("hidden"))return "chars";
  if(!$("homeScreen").classList.contains("hidden"))return "home";
  return "select";
}
function leaveBattleCleanup(){
  stopTimer();stopExVoice();fxClear();
  if(B&&B.mode==="pvp"){
    if(!B.over&&!B.left){
      /* Fase 4: abandonar pelo menu também encerra a partida pelo
         caminho existente — participação registrada uma vez só */
      if(typeof recordPvpParticipation==="function")recordPvpParticipation(true);
      notifyPvpLeave(); /* sair avisa o abandono */
    }
    stopPvpMatchLoops();
  }
  if(B){B.over=true;B.left=true;B.drawingSide=null;B.drawArrivingUid=null;B.drawPairUids=[];
    if(B.autoTimer)clearTimeout(B.autoTimer)}
  const cv=$("csVideo");if(cv){try{cv.pause();cv.removeAttribute("src");cv.load()}catch(e){}delete cv.dataset.primed;cv.classList.add("hidden")}
  $("cutscene").classList.add("hidden");$("cutscene").classList.remove("video-mode");
  $("rank3").classList.add("hidden");$("detailModal").classList.add("hidden");
  $("banner").classList.add("hidden");$("skillCall").classList.add("hidden");
  document.body.classList.remove("in-battle","cs-on");
}
function hideAllScreens(){
  closeIconPop(); /* mudar de tela fecha o balãozinho do ícone */
  ["homeScreen","modeInfoScreen","charsScreen","selectScreen","battleScreen","resultScreen"]
    .forEach(id=>$(id).classList.add("hidden"));
  $("selBar").classList.add("hidden");
}
function showSelectScreen(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  $("selectScreen").classList.remove("hidden");$("selBar").classList.remove("hidden");
  renderCampaignPanel();renderTowerPanel();renderPvpPanel();renderSelect();window.scrollTo(0,0);
}
function showHome(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  const done=Object.keys(campaign.stars).length;
  const starTotal=Object.values(campaign.stars).reduce((a,b)=>a+b,0);
  $("homeProgCampaign").textContent=done>=CAMPAIGN_TOTAL
    ?"🏆 Caminho completo · ★ "+starTotal+"/"+(CAMPAIGN_TOTAL*3)+" · "+campaign.axe+" Axé"
    :done>0||campaign.unlocked>0
    ?"Continuar na fase "+campLabel(campaign.unlocked)+" · "+done+"/"+CAMPAIGN_TOTAL+" fases · ★ "+starTotal+" · "+campaign.axe+" Axé"
    :"Começar a jornada — "+CAMPAIGN_TOTAL+" fases em "+CAMPAIGN.length+" capítulos";
  $("homeProgTower").textContent=tower.floor>1||tower.best>1
    ?"Continuar no andar "+tower.floor+" · recorde: andar "+tower.best
    :"Começar do andar 1 — até onde você sobe?";
  $("homeProgFree").textContent=selected.length===5
    ?"Seu time salvo ("+formationFront+"/"+(5-formationFront)+") já entra pronto"
    :"Monte o time e teste formações e sinergias";
  $("homeProgChars").textContent=CHARS.length+" personagens para conhecer";
  /* perfil: andar/recorde da Torre, capítulo/fase da história e conquistas */
  $("homeStatTower").textContent="Andar "+tower.floor;
  $("homeStatTowerSub").textContent="Recorde: andar "+tower.best+(tower.wins?" · "+tower.wins+" vitória(s)":"");
  const cur=campStageAt(campaign.unlocked);
  $("homeStatCamp").textContent=done>=CAMPAIGN_TOTAL?"Caminho completo 🏆"
    :"Capítulo "+(cur.ch+1)+" · Fase "+campLabel(campaign.unlocked);
  $("homeStatCampSub").textContent=done+"/"+CAMPAIGN_TOTAL+" fases vencidas";
  const titles=campaign.rewards.map(id=>{const r=campRewardById(id);return r?r.title:null}).filter(Boolean);
  $("homeStatAch").textContent=titles.length?titles.join(" · "):"Nenhum título ainda";
  $("homeStatAchSub").textContent="★ "+starTotal+"/"+(CAMPAIGN_TOTAL*3)+" · "+campaign.axe+" Axé";
  $("homeScreen").classList.remove("hidden");window.scrollTo(0,0);
}
const MODE_INFO={
 campaign:{title:"🗺 Campanha — Caminho do Axé",
   desc:"Capítulos, fases e chefões — toque numa fase para jogar.",
   facts:["<b>"+CAMPAIGN.length+" capítulos, "+CAMPAIGN_TOTAL+" fases</b> — a última de cada capítulo é chefão 👑.",
     "Cada fase tem <b>time inimigo e regra própria</b>, mostrados na fase antes de entrar.",
     "Vencer dá <b>★ estrelas e Axé</b>; chefão vencido desbloqueia <b>título + cor de anel</b> para os aliados e o <b>fundo temático do quadro de identificação</b>, um por capítulo.",
     "Cada capítulo tem <b>20 fases</b>, com marcos na <b>5 (mini-chefão ⚔), 10 (elite ⭐), 15 (guardião 🛡) e 20 (chefão 👑)</b> — primeira vitória nos marcos e na conclusão do capítulo rende <b>pó de upgrade</b> (uma vez só).",
     "Primeira vitória também rende <b>moedas</b>: +25 por fase, +50 em cada marco e +200 ao concluir o capítulo — <b>900 moedas por capítulo</b>, uma vez só. Repetir fase não rende moeda.",
     BETA_TODOS_LIBERADOS?"🎁 <b>AYRÁ INTILÉ</b> (fim do capítulo 2) e <b>Apáòká</b> (fim do capítulo 3) são chefões especiais — no beta fechado os dois já estão liberados na sua coleção, como todos os 50.":"🎁 Chefão especial desbloqueia personagem: vença <b>AYRÁ INTILÉ</b> no fim do capítulo 2 e <b>Apáòká</b> no fim do capítulo 3 para eles entrarem na sua coleção.",
     "🧰 <b>Baús de seleção</b>: concluir cada capítulo dá 1 <b>Baú Comum</b> (escolha 1 padrão); capítulos 2, 4 e 6 dão também 1 <b>Baú Raro</b> (escolha 1 exclusivo de banner); concluir o capítulo 6 dá ainda o <b>Baú Supremo</b>. Abra quando quiser, na tela <b>Baús</b>.",
     "Progresso <b>salvo neste aparelho</b> — pode parar e continuar depois."],
   go:"Montar time para a fase"},
 tower:{title:"🗼 Torre dos Orixás",
   desc:"Modo aventura infinita: um andar atrás do outro, cada vez mais forte, até o seu time aguentar.",
   facts:["Cada andar tem <b>time temático e regras próprias</b>, dentro do quadrado principal da Torre.",
     "A cada <b>5 andares, um Guardião</b> — inimigos mais fortes e com mais Axé.",
     "Perdeu? O andar fica <b>salvo</b>: mesmo time, mesma regra, tente de novo ou troque a formação.",
     "<b>Recompensa diária pelo recorde</b>: andar 1–9 = 50 · 10–19 = 100 · 20–29 = 150 · 30–49 = 200 · 50–74 = 250 · 75–99 = 300 · 100+ = 400 moedas/dia, coletável aqui na Torre ou em <b>Missões</b>. Subiu de faixa depois de coletar? O valor maior vale <b>a partir de amanhã</b>. Marco de andar redondo (10, 20, 30…) dá <b>+300 moedas</b> uma vez só, além do pó.",
     "🧰 <b>Baús da Torre</b>: andar 25 = <b>Baú de Seleção Comum</b>, andares 50 e 75 = <b>Baú de Seleção Raro</b>, andar 100 = <b>Baú de Seleção Supremo</b>; marco a cada 10 andares dá <b>Baú Maior de Materiais</b>.",
     "Seu <b>recorde</b> fica registrado neste aparelho."],
   go:"Montar time para o andar"},
 free:{title:"⚔ Batalha livre",
   desc:"Treino sem compromisso: monte o time, escolha a formação e enfrente um time inimigo aleatório.",
   facts:["Inimigo <b>sorteado na hora</b>, sem regra extra e sem progresso em jogo.",
     "Ideal para <b>testar formações</b> (2/3, 3/2, 1/4) e sinergias de raça/etiqueta.",
     "Revanche gera <b>novo inimigo</b>; dá para sortear até o seu time."],
   go:"Montar time"},
 pvp:{title:"🌐 PvP online",
   desc:"Partida contra outro jogador de verdade, pareada automaticamente — sem código de sala.",
   facts:["Os dois <b>planejam ao mesmo tempo por 30s</b> e enviam a jogada; a resolução é simultânea.",
     "Abandonar por ~45s ou sair da batalha <b>conta como derrota</b> e avisa o adversário.",
     "Sua <b>formação aparece no seu campo</b>; a proteção frente/trás do alvo automático vale nos modos contra a IA.",
     "⚖ <b>PvP normalizado:</b> upgrades de H1, passiva e EX não contam — os dois lutam como nível 1 de upgrade.",
     "Participar rende <b>+30 moedas por partida</b>, até 5 partidas pagas por dia (teto de 150/dia) — vitória não é exigida.",
     "Na primeira vez, o jogo pede o <b>código de acesso</b> do aparelho (validado uma vez)."],
   go:"Montar time e procurar partida"}
};
function openModeInfo(m){
  setGameMode(m);
  const info=MODE_INFO[m]||MODE_INFO.free;
  $("modeInfoTitle").textContent=info.title;
  $("modeInfoDesc").textContent=info.desc;
  $("modeInfoDesc").classList.toggle("hidden",m==="campaign"||m==="tower");
  const facts=info.facts.slice();
  if(m==="tower"){
    if(typeof nextTowerMilestoneText==="function"&&nextTowerMilestoneText())
      facts.push("⬆ <b>Marco de pó:</b> "+nextTowerMilestoneText());
    if(typeof towerChestPreviewText==="function"&&towerChestPreviewText())
      facts.push(towerChestPreviewText());
  }
  $("modeInfoFacts").innerHTML=facts.map(f=>"<li>"+f+"</li>").join("");
  $("btnModeGo").textContent=selected.length===5
    ?info.go+" (time salvo "+formationFront+"/"+(5-formationFront)+")"
    :info.go;
  /* Campanha/Torre: montar/entrar fica no painel; as informações
     gerais ficam num botão ℹ que abre e fecha, no fim da tela.
     Batalha livre/PvP: como estava. */
  const screen=$("modeInfoScreen"),factsEl=$("modeInfoFacts"),
        factsTitle=$("modeInfoFactsTitle"),details=$("modeInfoDetails");
  factsTitle.classList.add("hidden");
  if(m==="campaign"||m==="tower"){
    $("btnModeGo").classList.add("hidden");
    $("modeInfoSummary").textContent=m==="campaign"?"ℹ Informações gerais":"ℹ Sobre a Torre";
    details.open=false;
    details.classList.remove("hidden");
    details.appendChild(factsEl);
    screen.appendChild(details);
  }else{
    $("btnModeGo").classList.remove("hidden");
    details.classList.add("hidden");
    screen.insertBefore(factsEl,$("campaignPanel"));
    screen.appendChild(details);
  }
  hideAllScreens();$("detailModal").classList.add("hidden");
  $("modeInfoScreen").classList.remove("hidden");
  renderCampaignPanel();renderTowerPanel();renderPvpPanel();
  window.scrollTo(0,0);
}
let charQuery="",charElem="Todos";
const normTxt=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function renderChars(){
  const f=$("charsFilters");
  f.innerHTML='<div class="frow" role="group" aria-label="Elemento">'+
    ["Todos",...ELEMENTS].map(o=>
      '<button type="button" class="fchip'+(o===charElem?" on":"")+'" data-celem="'+o+'" aria-pressed="'+(o===charElem)+'">'+
      (o==="Todos"?"Elemento: ":"")+o+"</button>").join("")+"</div>";
  f.querySelectorAll("[data-celem]").forEach(b=>b.addEventListener("click",()=>{
    charElem=b.dataset.celem;renderChars()}));
  const q=normTxt(charQuery.trim());
  const list=CHARS.filter(c=>(charElem==="Todos"||hasElem(c,charElem))&&
    (!q||normTxt(c.name).includes(q)||normTxt(c.role).includes(q)));
  const ownedCount=window.__accReady?CHARS.filter(c=>isUnlocked(c.id)).length:CHARS.length;
  $("charsCount").textContent=list.length+" de "+CHARS.length+" personagens · "+ownedCount+"/"+CHARS.length+" desbloqueados na coleção";
  const g=$("charsGrid");g.innerHTML="";
  list.forEach(c=>{
    const ls0=labelsOf(c);
    const locked=!isUnlocked(c.id);
    const b=document.createElement("button");b.type="button";
    b.className="pick rare-"+rarityOf(c)+(locked?" locked":"")+(ls0.length?" has-race"+ls0.map(l=>l.info.cls).join(""):"")+(ls0.length>1?" seals-2":"");
    b.style.setProperty("--c",c.color);
    b.setAttribute("aria-label","Detalhes de "+c.name+", "+c.role+", elemento "+elemLabel(c)+(clsOf(c)?", classe "+clsOf(c):"")+", "+rarityLabel(c).toLowerCase()+(ls0.length?", "+ls0.map(l=>l.kind.toLowerCase()+" "+l.name).join(", "):"")+(locked?", ainda não desbloqueado: "+unlockHowText(c.id):""));
    b.innerHTML='<div class="art" style="'+selArtStyle(c)+'"></div>'+sealStack(c)+
      (locked?'<div class="lock-badge">🔒 Trancado</div>':"")+
      '<div class="meta"><div class="nm">'+c.name+'</div>'+raceNamesHtml(c)+
      '<div class="stats">HP '+c.hp+' · ATQ '+c.atk+' · DEF '+c.def+'%</div>'+
      (locked?'<div class="unlock-how">🔒 '+unlockHowText(c.id)+'</div>':"")+pickMetaIconsHtml(c)+'</div>';
    wirePickIcons(b,c);
    b.addEventListener("click",()=>showDetail(c));
    g.appendChild(b);
  });
  if(!list.length)g.innerHTML='<p class="screen-sub">Nenhum personagem com esse nome/elemento.</p>';
}
function showChars(){
  hideAllScreens();$("detailModal").classList.add("hidden");
  renderChars();
  $("charsScreen").classList.remove("hidden");window.scrollTo(0,0);
}
document.querySelectorAll("[data-open-mode]").forEach(b=>
  b.addEventListener("click",()=>openModeInfo(b.dataset.openMode)));
$("btnOpenChars").addEventListener("click",showChars);
$("btnModeGo").addEventListener("click",showSelectScreen);
$("charsSearch").addEventListener("input",e=>{charQuery=e.target.value;renderChars()});
/* (v51) A opção de editar elementos saiu do jogo a pedido do Jeferson: elementos/classes marcados seguem valendo nos cards, filtros e ficha; a edição vive só na grade do Muse. */
