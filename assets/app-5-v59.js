    const foes=enemiesOf(actor),kinds={};
    foes.forEach(u=>u.effects.filter(e=>DEBUFFS[e.k]).forEach(e=>{if(!kinds[e.k])kinds[e.k]=e}));
    const list=Object.values(kinds);
    if(list.length){
      let spread=0;
      list.forEach(e=>foes.forEach(u=>{if(!hasFx(u,e.k)){applyFx(actor,u,fx(e.k,e.v,e.t));spread++}}));
      if(spread)log("🌙 Gira das Saias: "+actor.c.name+" espalhou "+list.map(e=>FXNAME[e.k]).join(", ")+" para todos os inimigos!");
    }else if(sk.spreadFallback){
      foes.forEach(u=>applyFx(actor,u,fx("atkDown",sk.spreadFallback,2)));
      log("🌙 Gira das Saias: sem debuff em campo, o giro enfraqueceu todos os inimigos (ATQ −"+sk.spreadFallback+"% por 2 turnos).");
    }
  }
  if(ruaSkill&&sk.sacSelf&&sk.ruaHeal&&actor.alive){ // EX da rua: cura mínima no time
    alliesOf(actor).forEach(u=>healUnit(actor,u,sk.ruaHeal,{direct:1}));
    log("🌙 Companhia de Èṣù: o sacrifício de "+actor.c.name+" curou a equipe inteira em "+sk.ruaHeal+"% do HP máximo.");
  }
  if(actor._nextDmgUsed){actor.nextDmgBonus=0;actor._nextDmgUsed=false;
    log("O bônus de +30% de dano do próximo ataque de "+actor.c.name+" foi usado.")}
  if(sk.copyBuffTeam&&foeTargets[0]){
    const src=foeTargets[0],buff=src.effects.find(e=>GOODFX[e.k]);
    if(buff){alliesOf(actor).forEach(u=>applyFx(actor,u,fx(buff.k,buff.v,buff.t,100,"allies")));
      log("Rio que Volta: Nàná Ìbìrí copiou "+FXNAME[buff.k]+" de "+src.c.name+" para toda a equipe.")}
    else log("Rio que Volta: "+src.c.name+" não tinha buff para copiar.");
  }
  if(sk.returnDebuffs){
    const taken=[];
    alliesOf(actor).forEach(u=>{u.effects.filter(e=>DEBUFFS[e.k]).forEach(e=>taken.push(e));
      u.effects=u.effects.filter(e=>!DEBUFFS[e.k])});
    const foes=enemiesOf(actor);
    taken.forEach((e,i)=>{if(foes.length)applyFx(actor,foes[i%foes.length],fx(e.k,e.v,e.t))});
    log(taken.length?("Rio que Volta: "+taken.length+" debuff(s) da equipe devolvido(s) aos inimigos.")
                    :"Rio que Volta: nenhum debuff na equipe para devolver.");
  }
  if(sk.creationShieldMissing){
    const missing=clamp(Math.round((1-actor.hp/actor.maxHp)*100),10,30);
    alliesOf(actor).forEach(u=>shieldUnit(actor,u,missing*upgMult(actor,isUlt?"ex":"h1")));
    log("Berço da Terra: equipe ganhou escudo de "+missing+"% (o HP que faltava em Nàná Ìbìrí).");
  }
  if(sk.stripEnemyBuffs){
    let n=0;enemiesOf(actor).forEach(u=>{n+=u.effects.filter(e=>GOODFX[e.k]).length;
      u.effects=u.effects.filter(e=>!GOODFX[e.k])});
    log(actor.c.name+": inimigos perderam todos os buffs ("+n+" removido(s)).");
  }
  if(sk.counterAlly&&shieldTargets[0]&&shieldTargets[0].alive){
    const ally=shieldTargets[0],foe=aiPickFoes(ally,{d:sk.counterAlly,t:1})[0];
    if(foe){log("Mão que Cria: "+ally.c.name+" contra-atacou "+foe.c.name+" com "+sk.counterAlly+"%!");
      dealDamage(ally,foe,sk.counterAlly,{skill:1,critReadySingle:1});renderAll();await sleep(190)}
  }
  if(sk.shieldNextDmg)shieldTargets.forEach(u=>{if(u.alive){
    u.nextDmgBonus=Math.max(u.nextDmgBonus||0,sk.shieldNextDmg);floatNum(u,"ATQ+"+sk.shieldNextDmg+"%","crit")}});
  if(sk.shieldCritReady)alliesOf(actor).filter(u=>u.shield>0).forEach(u=>{
    u.critReady=true;floatNum(u,"CRIT garantido","crit")});
  if(sk.invertFx){
    let n=0;
    enemiesOf(actor).forEach(u=>{
      const buffs=u.effects.filter(e=>GOODFX[e.k]);
      u.effects=u.effects.filter(e=>!GOODFX[e.k]);
      buffs.forEach(b=>{n++;
        const inv={atkUp:"atkDown",defUp:"defDown",critUp:"atkDown",regen:"poison"}[b.k];
        if(inv)applyFx(actor,u,fx(inv,Math.max(b.v,10),2))});
    });
    log(n?("Caminho Trocado: "+n+" buff(s) inimigo(s) invertido(s) em debuffs.")
         :"Caminho Trocado: nenhum buff inimigo para inverter.");
  }
  if(sk.discardEnemy&&B.mode!=="pvp"){ /* PvP: sem descartar carta do adversário */
    if(actor.side==="player"){
      /* tira a carta mais perigosa do plano/mão da IA e ela perde
         1 ação neste turno (não substitui com outra carta) */
      const pool=[...(B.enemyPlan||[]).filter(e=>!e.done&&!e.skipped&&!e.move),...(B.enemyHand||[])];
      const seen=new Set(),candidates=pool.filter(c=>!seen.has(c.uid)&&seen.add(c.uid));
      if(candidates.length){
        const gone=candidates.slice().sort((a,b)=>aiCardValue(b,pool,"enemy")-aiCardValue(a,pool,"enemy"))[0];
        B.enemyPlan=(B.enemyPlan||[]).filter(e=>e.uid!==gone.uid);
        B.enemyHand=(B.enemyHand||[]).filter(c=>c.uid!==gone.uid);
        autoFuseHand("enemy"); /* vizinhas que se juntaram fundem */
        B.enemyDiscardPenalty=(B.enemyDiscardPenalty||0)+1;
        if(B.turn==="enemy")B.enemyActionLimit=Math.max(0,(B.enemyActionLimit||actionLimitFor("enemy"))-1);
        log("Todos os Caminhos: o adversário descartou a carta de "+byId[gone.cid].name+" e perdeu 1 ação.");
        floatNum(actor,"Descartou "+byId[gone.cid].name,"heal");
      }else log("Todos os Caminhos: o adversário não tinha carta para descartar.");
    }else{
      /* IA descarta a sua carta comum mais valiosa para o momento */
      const candidates=B.hand.filter(c=>!c.ult);
      if(candidates.length){
        const gone=candidates.slice().sort((a,b)=>aiCardValue(b,B.hand,"player")-aiCardValue(a,B.hand,"player"))[0];
        B.hand=B.hand.filter(c=>c.uid!==gone.uid);
        autoFuse(); /* vizinhas que se juntaram fundem */
        log("Todos os Caminhos: você descartou a carta de "+byId[gone.cid].name+" da mão.");
        floatNum(actor,"Descartou "+byId[gone.cid].name,"heal");
      }
    }
  }
  if(sk.extraCard&&B.mode!=="pvp"&&!actor._extraCardUsed){ actor._extraCardUsed=true; /* carta extra só 1x por batalha; PvP: sem carta extra fora da jogada enviada */
    if(actor.side==="player"){B.extraSlot=true;
      log("Todos os Caminhos: sua equipe joga 1 carta extra neste turno!")}
    else if(B.enemyPlan){
      /* carta extra da IA sai da mão real dela; se a mão esvaziou,
         sorteia uma nova (e funde na hora se duplicar) */
      if(!(B.enemyHand||[]).length){
        const drawn=drawCardFor("enemy");
        if(drawn){placeArrivingCard("enemy",drawn);fuseFeedback("enemy",autoFuseHand("enemy"))}
      }
      const candidates=(B.enemyHand||[]).filter(enemyUsableCard);
      if(candidates.length){
        const extra=candidates.slice().sort((a,b)=>aiCardValue(b,B.enemyHand,"enemy")-aiCardValue(a,B.enemyHand,"enemy"))[0];
        B.enemyHand=B.enemyHand.filter(c=>c.uid!==extra.uid);
        B.enemyPlan.push({...extra,done:false,skipped:false});
        log("Todos os Caminhos: o adversário ganhou 1 carta extra no NEXT ("+byId[extra.cid].name+").");
      }
    }
  }
  if(sk.warriorNextDmg){const ws=alliesOf(actor).filter(isWarrior);
    ws.forEach(u=>{u.nextDmgBonus=Math.max(u.nextDmgBonus||0,sk.warriorNextDmg);floatNum(u,"ATQ+"+sk.warriorNextDmg+"%","crit")});
    if(ws.length)log("Próximo ataque dos guerreiros ("+ws.map(u=>u.c.name).join(", ")+") com +"+sk.warriorNextDmg+"% de dano.")}
  const applyTo=(f)=>{
    if(!f)return;
    if(f.on==="self")applyFx(actor,actor,f);
    else if(f.on==="a")allyTargets.forEach(u=>applyFx(actor,u,f));
    else if(f.on==="hunters"){const hs=alliesOf(actor).filter(isHunter);(hs.length?hs:allyTargets).forEach(u=>applyFx(actor,u,f))}
    else if(f.on==="warriors")alliesOf(actor).filter(isWarrior).forEach(u=>applyFx(actor,u,f));
    else if(f.on==="allies")alliesOf(actor).forEach(u=>applyFx(actor,u,f));
    else if(f.on==="enemies")enemiesOf(actor).forEach(u=>applyFx(actor,u,f));
    else foeTargets.forEach(u=>{if(u.alive)applyFx(actor,u,f)});
  };
  applyTo(sk.fx);applyTo(sk.fx2);applyTo(sk.fx3);applyTo(sk.fx4);
  if(sk.neighborFx&&foeTargets[0]&&actor.alive)
    neighborsOf(foeTargets[0]).forEach(u=>applyFx(actor,u,sk.neighborFx));
  if(sk.neighborFx2&&foeTargets[0]&&actor.alive)
    neighborsOf(foeTargets[0]).forEach(u=>applyFx(actor,u,sk.neighborFx2));
  if(sk.swapRow&&foeTargets[0]&&foeTargets[0].alive)swapRow(foeTargets[0]);
  if(sk.cleanseSelf&&actor.alive){cleanseCount(actor,sk.cleanseSelf,actor);
    log("🐬 Mergulho: o Boto limpou 1 debuff dele mesmo.")}
  if(sk.cucaSleep&&foeTargets[0]&&foeTargets[0].alive){
    const t=foeTargets[0];
    if(hasFx(t,"sonolento")){t.effects=t.effects.filter(e=>e.k!=="sonolento");
      applyFx(actor,t,fx("sono",0,1));floatNum(t,"💤 Sono!","crit");
      log("💤 Garra da Velha: "+t.c.name+" já estava Sonolento e caiu em Sono.")}
    else applyFx(actor,t,fx("sonolento",20,3));
  }
  if(sk.cucaEx&&actor.alive){
    enemiesOf(actor).forEach(u=>{
      if(preSleepy&&preSleepy.has(u)){
        u.effects=u.effects.filter(e=>e.k!=="sonolento"&&e.k!=="sono");
        sendOut(actor,u,2,fx("medo",20,2,100,"e","cuca"),"🌙 A Cuca levou!");
      }else applyFx(actor,u,fx("sonolento",20,3));
    });
    banner("A Cuca vem pegar!");renderAll();
  }
  if(sk.mulaEx&&actor.alive){
    if(mulaSelfCost){const cost=Math.round(actor.maxHp*mulaSelfCost/100);
      actor.hp=Math.max(1,actor.hp-cost);actor.stats.taken+=cost;
      floatNum(actor,"-"+cost+" HP","");log("🔥 Sete Paróquias já transformada: a Mula perdeu "+cost+" de HP.")}
    setTransform(actor,3);
  }
  if(sk.saciEx&&actor.alive){
    const stolen=[];
    enemiesOf(actor).forEach(u=>{const i=u.effects.findIndex(e=>GOODFX[e.k]);
      if(i>=0)stolen.push(u.effects.splice(i,1)[0])});
    const mates=alliesOf(actor).slice().sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
    stolen.forEach((b,i)=>{if(mates.length)applyFx(actor,mates[i%mates.length],fx(b.k,b.v,b.t,100,"allies"))});
    if(stolen.length)log("🌀 Noite de Travessura: o Saci roubou "+stolen.length+" buff(s) e distribuiu aos aliados.");
    shuffle(enemiesOf(actor)).slice(0,2).forEach(u=>applyFx(actor,u,fx("confuse",50,1)));
    actor.effects=actor.effects.filter(e=>e.k!=="invis");
    actor.effects.push({k:"invis",v:50,t:2,stacks:1,src:"saci"});
    applyFx(actor,actor,fx("atkUp",20*passMult(actor),2,100,"self","saci"));
    floatNum(actor,"🌀 Sumiu!","crit");log("🌀 Noite de Travessura: o Saci sumiu garantido (+20% no próximo ataque).");
  }
  if(sk.critTopAllies&&actor.alive){
    alliesOf(actor).slice().sort((a,b)=>effAtk(b)-effAtk(a)).slice(0,sk.critTopAllies)
      .forEach(u=>{u.critReady=true;floatNum(u,"CRIT garantido","crit")});
    log("🧭 Caçada Invertida: os aliados com mais ATQ têm crítico garantido.");
  }
  if(sk.iaraEx&&actor.alive){
    const strong=enemiesOf(actor).slice().sort((a,b)=>effAtk(b)-effAtk(a))[0];
    if(strong){sendOut(actor,strong,1,fx("atkDown",20,2),"🌊 Fundo do Rio!");
      banner("Fundo do Rio!");renderAll()}
  }
  if(sk.botoEx&&actor.alive){
    healUnit(actor,actor,15,{direct:1});
    log("🐬 Amanhecer no Rio: ele se transformou em boto curando 15% do HP; volta a homem de chapéu no turno seguinte.");
    setTransform(actor,2);
  }
  if(sk.luaEx&&actor.alive){
    log("🌕 Noite de Sexta: ele se transformou na fera por 3 turnos"+(luaWasMax?" (já estava transformado: 270% e cura de 15% do dano)":"")+" — depois volta a homem e o contador zera.");
    setTransform(actor,3);
  }
  if(sk.negrinhoEx&&actor.alive){
    const team=actor.side==="player"?B.player:B.enemy;
    const out=team.filter(u=>u.alive&&u.out);
    if(out.length){out.forEach(u=>{u.out=0;floatNum(u,"Voltou!","heal");
        log("🕯 Achei o Perdido!: "+u.c.name+" voltou ao campo na hora.");
        if(u.outReturn)applyFx(u,u,u.outReturn);u.outReturn=null;
        healUnit(actor,u,12,{direct:1});shieldUnit(actor,u,10)});
      banner("Achei o Perdido!")}
    else alliesOf(actor).forEach(u=>shieldUnit(actor,u,10));
    renderAll();
  }
  if(sk.homemEx&&actor.alive){
    let removedBuffs=0;
    enemiesOf(actor).forEach(u=>{const i=u.effects.findIndex(e=>GOODFX[e.k]);
      if(i>=0){removedBuffs++;log("🎒 Dentro do Saco!: "+actor.c.name+" arrancou "+FXNAME[u.effects[i].k]+" de "+u.c.name+".");u.effects.splice(i,1)}});
    enemiesOf(actor).slice().sort((a,b)=>effAtk(b)-effAtk(a)).slice(0,2)
      .forEach(u=>applyFx(actor,u,fx("medo",20,1)));
    if(removedBuffs){const w=weakest(alliesOf(actor),1)[0];
      if(w)shieldUnit(actor,w,Math.min(16,removedBuffs*4))}
    gainPeso(actor,removedBuffs);renderAll();
  }
  if(sk.boitataEx&&actor.alive){
    preBurning.forEach(u=>{if(u.alive)applyFx(actor,u,fx("medo",20,1))});
    log("🔥 Olhos da Mata!: quem já queimava ganhou Medo.");renderAll();
  }
  if(sk.xibungoEx&&actor.alive){
    const strong=enemiesOf(actor).slice().sort((a,b)=>effAtk(b)-effAtk(a))[0];
    if(strong){sendOut(actor,strong,1,fx("atkDown",20,2),"🦷 Engolido!");banner("Boca das Costas!")}
    const amt=Math.min(actor.maxHp-actor.hp,Math.round(totalDmg*10/100),Math.round(actor.maxHp*18/100));
    if(amt>0){actor.hp+=amt;actor.stats.heal+=amt;floatNum(actor,"+"+amt,"heal");
      log("🦷 Boca das Costas!: o Xibungo curou "+amt+" (10% do dano da exclusiva, teto 18% do HP).")}
    renderAll();
  }
  if(sk.stealDmgPct&&totalDmg>0&&actor.alive){
    const amt=Math.min(actor.maxHp-actor.hp,Math.round(totalDmg*sk.stealDmgPct/100));
    if(amt>0){actor.hp+=amt;actor.stats.heal+=amt;floatNum(actor,"+"+amt,"heal");
      log("🦷 Curva e Engole: o Xibungo roubou "+amt+" de HP ("+sk.stealDmgPct+"% do dano).")}}
  if(sk.ibejiEx&&actor.alive){
    alliesOf(actor).filter(u=>u.hp/u.maxHp<0.30).forEach(u=>{gainOrbs(u,1);floatNum(u,"+1 orbe","heal")});
    log("🥁 Tambor em Dobro!: aliado abaixo de 30% do HP ganhou +1 orbe.");renderAll();
  }
  if(sk.secoEx&&actor.alive){
    let drained=0;
    enemiesOf(actor).filter(u=>hasFx(u,"secura")).forEach(u=>{
      const amt=Math.round(u.maxHp*10/100);drained+=amt;
      u.hp-=amt;u.stats.taken+=amt;floatNum(u,"-"+amt+" Secura","");
      if(u.hp<=0)killUnit(actor,u);
    });
    if(drained>0){const w=weakest(alliesOf(actor),1)[0];
      if(w){healUnit(actor,w,drained/w.maxHp*100,{direct:1});
        log("🏜 Sertão Sem Chuva: o Corpo Seco drenou "+drained+" e curou "+w.c.name+".")}}
    renderAll();
  }
  if(sk.renewBurn){ // Vendaval em Chamas: queimaduras inimigas voltam ao tempo cheio
    const full=3+(fireTier(actor)>=3?1:0);let n=0;
    enemiesOf(actor).forEach(u=>u.effects.forEach(e=>{if(e.k==="burn"){e.t=Math.max(e.t,full);n++}}));
    if(n)log("🔥 Vendaval em Chamas: a duração das queimaduras dos inimigos foi renovada para "+full+" turno(s).");
  }
  if(sk.confuseBurning) // Fogo na Encruzilhada ★★★: confusão em quem já estava queimando
    foeTargets.filter(t=>t.alive&&preBurning.has(t))
      .forEach(t=>applyFx(actor,t,fx("confuse",50,1,sk.confuseBurning)));
  if(sk.stealBuffChance)foeTargets.forEach(u=>{
    if(u.alive&&chance(sk.stealBuffChance)){
      const i=u.effects.findIndex(e=>GOODFX[e.k]);
      if(i>=0){const b=u.effects.splice(i,1)[0];actor.effects.push({...b});
        log(actor.c.name+" roubou "+FXNAME[b.k]+" de "+u.c.name+" ("+sk.stealBuffChance+"% de chance)!")}}});
  if(sk.stealBuff)foeTargets.forEach(u=>{
    for(let n=0;n<sk.stealBuff;n++){
      const i=u.effects.findIndex(e=>GOODFX[e.k]);
      if(i<0)break;
      const b=u.effects.splice(i,1)[0];actor.effects.push({...b});
      log(actor.c.name+" roubou "+FXNAME[b.k]+" de "+u.c.name+"!")}});
  if(sk.removeBuff){let removedBuffs=0;foeTargets.forEach(u=>{
    for(let n=0;n<sk.removeBuff;n++){
      const i=u.effects.findIndex(e=>GOODFX[e.k]);
      if(i<0)break;removedBuffs++;
      log(actor.c.name+" arrancou "+FXNAME[u.effects[i].k]+" de "+u.c.name+".");u.effects.splice(i,1)}});
    if(sk.removeBuffNeighbor&&foeTargets[0])
      neighborsOf(foeTargets[0]).forEach(u=>{const i=u.effects.findIndex(e=>GOODFX[e.k]);
        if(i>=0){removedBuffs++;log(actor.c.name+" arrancou "+FXNAME[u.effects[i].k]+" de "+u.c.name+" (vizinho).");u.effects.splice(i,1)}});
    gainPeso(actor,removedBuffs)}
  if(sk.death)foeTargets.forEach(u=>{if(u.alive)applyDeath(actor,u,sk.death)});
  if(sk.steal)foeTargets.forEach(u=>{
    const n=Math.min(sk.steal,u.orbs);if(n>0){gainOrbs(u,-n);gainOrbs(actor,n);
      log(actor.c.name+" roubou "+n+" orbe(s) de "+u.c.name+".")}});
  if(sk.stealRichest){
    const rich=enemiesOf(actor).slice().sort((a,b)=>b.orbs-a.orbs)[0];
    if(rich&&rich.orbs>0){gainOrbs(rich,-1);gainOrbs(actor,1);
      log(actor.c.name+" roubou 1 orbe de "+rich.c.name+" (o com mais orbes).")}}
  if(sk.orb)foeTargets.forEach(u=>gainOrbs(u,sk.orb));
  if(sk.orbA)alliesOf(actor).forEach(u=>gainOrbs(u,sk.orbA));
  if(sk.orbHunters){const hs=alliesOf(actor).filter(isHunter);
    hs.forEach(u=>gainOrbs(u,sk.orbHunters));
    if(hs.length)log("Copa da Jaqueira: +"+sk.orbHunters+" orbe para os caçadores ("+hs.map(u=>u.c.name).join(" e ")+").")}
  if(sk.orbWarriors){const ws=alliesOf(actor).filter(isWarrior);
    ws.forEach(u=>gainOrbs(u,sk.orbWarriors));
    if(ws.length)log("Bônus de guerreiro: +"+sk.orbWarriors+" orbe para os guerreiros ("+ws.map(u=>u.c.name).join(", ")+").")}
  if(sk.orbAlly)allyTargets.forEach(u=>gainOrbs(u,sk.orbAlly));
  if(sk.orbRandom)for(let i=0;i<sk.orbRandom;i++){
    const mates=alliesOf(actor);if(mates.length)gainOrbs(mates[ri(0,mates.length-1)],1)}
  if(sk.orbTopAmt){const top=alliesOf(actor).filter(u=>u!==actor).sort((a,b)=>b.orbs-a.orbs).slice(0,2);
    top.forEach(u=>gainOrbs(u,sk.orbTopAmt));
    if(top.length)log("+"+sk.orbTopAmt+" orbe para "+top.map(u=>u.c.name).join(" e ")+".")}
  if(sk.reviveFamily&&!actor.familyReviveUsed){
    const team=actor.side==="player"?B.player:B.enemy;
    const dead=team.find(u=>canCommonRevive(u)&&u.c.race==="Família Real");
    if(dead){actor.familyReviveUsed=true;const p=commonRevivePct(dead);
      log("✦ Chuva de Ouro: Ọ̀ṣun Ìpọ̀ndá reviveu "+dead.c.name+" da Família Real com "+p+"% do HP (revive comum, 1x por batalha)!");
      reviveUnit(actor,dead,p,false)}
  }
  if(sk.reviveHunter){ // Copa da Jaqueira: revive comum de caçador, 1x por batalha
    const team=actor.side==="player"?B.player:B.enemy;
    const dead=team.find(u=>canCommonRevive(u)&&isHunter(u));
    if(dead&&(actor.hunterRevivesUsed||0)<(sk.reviveHunterMax||1)){
      actor.hunterRevivesUsed=(actor.hunterRevivesUsed||0)+1;
      const p=commonRevivePct(dead);
      log("✦ Copa da Jaqueira: "+actor.c.name+" reviveu o caçador "+dead.c.name+" com "+p+"% do HP (revive comum, 1x por batalha)!");
      reviveUnit(actor,dead,p,false);
    }else if(dead){
      log("Copa da Jaqueira: o revive comum de caçador já foi usado 1x nesta batalha.");
    }
  }
  // Encruzilhada Viva: Èṣù Ònà repete habilidade comum aliada (30%)
  if(!isUlt&&actor.alive&&actor.cid!=="esuona"&&!B._esuRepeat){
    const esuO=alliesOf(actor).find(x=>x.cid==="esuona");
    if(esuO&&chance(30)){
      B._esuRepeat=true;
      log("🌀 Encruzilhada Viva: Èṣù Ònà repetiu "+skillName+" de graça!");
      banner("Èṣù Ònà repetiu!");
      await sleep(260);
      await useSkill(esuO,sk,chosen,false,skillName+" (repetida)",rank);
      B._esuRepeat=false;
    }
  }
  // Ìbéjì: 20% de um aliado ganhar orbe ao usar carta
  if(alliesOf(actor).some(x=>x.cid==="ibeji")&&chance(20)){
    const mates=alliesOf(actor);const lucky=mates[ri(0,mates.length-1)];
    gainOrbs(lucky,1);log("Sorte de Criança: "+lucky.c.name+" ganhou +1 orbe!")}
  if(actor.alive&&actor._acted){
    if(actor.cid==="mula"&&!isTransformed(actor)){
      actor.stacks.fogo=Math.min(7,(actor.stacks.fogo||0)+1);
      floatNum(actor,"🔥 Fogo do Pescoço "+actor.stacks.fogo+"/7","crit");
      if(actor.stacks.fogo>=7)setTransform(actor,3)}
    if(actor.cid==="lobisomem"&&!isTransformed(actor)){
      actor.stacks.lua=Math.min(4,(actor.stacks.lua||0)+1);
      floatNum(actor,"🌕 Lua Cheia "+actor.stacks.lua+"/4","crit");
      if(actor.stacks.lua>=4)setTransform(actor,3)}
    if(actor.cid==="saci"&&!hasFx(actor,"invis")&&chance(25*passMult(actor))){
      actor.effects.push({k:"invis",v:50,t:2,stacks:1,src:"saci"});
      applyFx(actor,actor,fx("atkUp",20*passMult(actor),2,100,"self","saci"));
      floatNum(actor,"🌀 Sumiu!","crit");
      log("🌀 Uma Perna Só: o Saci sumiu até o próximo turno (+20% no próximo ataque).")}
  }
  if(el)el.classList.remove("acting");
  endAction();
  renderAll();
  await sleep(90);
}
function checkEnd(){
  if(B.over)return true;
  const pAlive=B.player.some(u=>u.alive),eAlive=B.enemy.some(u=>u.alive);
  if(pAlive&&eAlive)return false;
  B.over=true;stopTimer();
  const myB=B; /* se sair nos 900ms, o resultado não puxa a tela de volta */
  setTimeout(()=>{if(B===myB&&!myB.left)showResult(pAlive)},900);
  return true;
}

/* ===== Mão de cartas, fusão, slots e gestos (Grand Cross) =====
   Mecânica copiada do 7DS Grand Cross (vídeo + pesquisa, aprovada
   pelo Jeferson em 2026-12-27), adaptada ao 5 contra 5:
   - Mão de 8 cartas; ações por vivos como já eram (5=4, 4=3,
     3=2, 2=2, 1=2 — actionLimitForCount). O número de cartas não
     cai com os vivos; quem cai é só o número de ações.
   - Chegada da direita para a esquerda, uma por uma, sempre rank
     ★ (o rank só sobe fundindo) e 100% ALEATÓRIA entre os vivos
     (pedido do Jeferson em 2026-12-27): SEM garantir 1 de cada —
     pode vir 1 de cada, 2 ou 3 do mesmo personagem, ou ninguém de
     um aliado naquele turno. Repetida que cai do lado de igual
     funde automática na chegada, e é isso que abre espaço para
     mais cartas chegarem até fechar 8. Carta não usada FICA na
     mão para o próximo turno; só chegam cartas para repor os
     espaços livres, sorteadas do mesmo jeito.
   - Fusão SÓ de cartas iguais LADO A LADO (mesmo personagem e
     nível, vizinhas na fileira): fundem sozinhas e sobem o rank
     (+1 orbe). Igual separada NÃO funde — nem na chegada.
   - Mover carta na mão (arrastar) custa 1 ação e dá +1 orbe ao
     personagem da carta; encostar em igual funde na hora.
   - Usar a carta do meio faz as iguais dos lados se juntarem:
     fusão de graça de quem planeja (vale também ao selecionar).
   - Usar, mover ou fundir = +1 orbe do personagem; com 5 orbes a
     EX entra como carta na mão no turno dele.
   A mão é uma bandeja de 8 espaços: os vazios ficam à esquerda e
   as cartas encostadas à direita (renderHand/renderEnemyNext),
   então cada chegada ocupa o espaço livre mais à direita e
   nenhuma carta antiga muda de lugar. Vale para jogador, IA e
   PvP. */
const HAND_MAX=8;
function teamForSide(side){return side==="player"?B.player:B.enemy}
function handForSide(side){return side==="player"?B.hand:(B.enemyHand||(B.enemyHand=[]))}
function setHandForSide(side,hand){if(side==="player")B.hand=hand;else B.enemyHand=hand}
const sameFusable=(a,b)=>!!(a&&b&&!a.ult&&!b.ult&&a.rank<3&&a.cid===b.cid&&a.rank===b.rank);
function mergeAdjacentCards(hand){
  /* Fusão só entre vizinhas: varre a fileira fundindo cada par
     igual lado a lado (a fundida fica no lugar do par) e volta um
     passo para a cadeia — ★+★=★★ encostando em outra ★★ funde de
     novo. Muta o array recebido; quem chama cuida dos orbes. */
  let count=0,last=null;const merged=[];
  let i=0;
  while(i<hand.length-1){
    if(sameFusable(hand[i],hand[i+1])){
      const m={uid:cardSeq++,cid:hand[i].cid,rank:hand[i].rank+1,ult:false};
      hand.splice(i,2,m);count++;last=m;merged.push(m);
      i=Math.max(0,i-1);
    }else i++;
  }
  return {count,last,merged};
}
function drawQueueFor(side,rng){
  /* Fila da chegada do turno: sorteio 100% aleatório entre os
     vivos, carta a carta, SEM garantir 1 de cada (2026-12-27).
     Pode repetir o mesmo personagem várias vezes — e é a repetida
     caindo do lado de igual que funde automática e abre espaço
     para a próxima da fila. Por isso a fila é bem mais longa que
     os espaços livres. rng explícito no PvP (mão semeada, os dois
     aparelhos sorteiam igual); fora dele, rand01. */
  const alive=teamForSide(side).filter(u=>u.alive&&!u.out);
  if(!alive.length)return [];
  const rnd=()=>rng?rng():rand01();
  const queue=[];
  while(queue.length<40)queue.push(alive[Math.floor(rnd()*alive.length)].cid);
  return queue;
}
function drawCardFor(side,forcedCid,rng){
  const alive=teamForSide(side).filter(u=>u.alive&&!u.out);if(!alive.length)return null;
  /* rng explícito no PvP: a sequência semeada da mão não pode ser
     consumida por outra coisa enquanto as cartas chegam uma a uma */
  const u=(forcedCid&&alive.find(x=>x.cid===forcedCid))||
    alive[rng?Math.floor(rng()*alive.length):ri(0,alive.length-1)];
  return {uid:cardSeq++,cid:u.cid,rank:1,ult:false};
}
function drawCard(){return drawCardFor("player")}
function handCounts(hand){
  const counts={};hand.forEach(c=>{counts[c.cid]=(counts[c.cid]||0)+1});return counts;
}
function drawStillCurrent(myB){return B===myB&&!myB.left&&!myB.over}
function placeArrivingCard(side,card){
  /* Chegada da direita para a esquerda: a carta nova entra no
     INÍCIO do array (espaço livre mais à direita da bandeja) e
     nenhuma carta antiga muda de lugar. Ela só funde se a vizinha
     dela — a carta que já estava mais à esquerda — for igual;
     igual em outro ponto da mão não funde (regra do 7DS). Com a
     mão já no máximo (EX chegando), troca uma carta comum:
     primeiro a do próprio personagem, depois uma repetida de
     outro, sempre a de menor nível. A mão nunca passa de 8. */
  const hand=handForSide(side);
  if(hand.length<HAND_MAX){
    const match=sameFusable(card,hand[0])?hand[0]:null;
    hand.unshift(card);
    setHandForSide(side,hand);
    return match;
  }
  const counts=handCounts(hand);
  const candidates=hand.map((c,i)=>({c,i})).filter(x=>!x.c.ult)
    .sort((a,b)=>
      ((b.c.cid===card.cid)-(a.c.cid===card.cid))||
      ((counts[b.c.cid]>1)-(counts[a.c.cid]>1))||
      a.c.rank-b.c.rank||counts[b.c.cid]-counts[a.c.cid]);
  const target=candidates.find(x=>x.c.cid===card.cid||counts[x.c.cid]>1)||candidates[0];
  if(target)hand[target.i]=card;else hand[hand.length-1]=card;
  setHandForSide(side,hand);
  return null;
}
function findFusionPair(hand,preferredUid){
  /* Só par lado a lado funde. Com carta preferida (a que acabou de
     chegar ou de fundir), olha só as vizinhas dela. */
  const pi=hand.findIndex(c=>c.uid===preferredUid);
  if(pi>=0){
    if(sameFusable(hand[pi],hand[pi+1]))return {a:hand[pi],b:hand[pi+1]};
    if(sameFusable(hand[pi-1],hand[pi]))return {a:hand[pi-1],b:hand[pi]};
    return null;
  }
  for(let i=0;i<hand.length-1;i++)
    if(sameFusable(hand[i],hand[i+1]))return {a:hand[i],b:hand[i+1]};
  return null;
}
async function resolveFusionsSequentially(side,myB,preferredUid,firstPairShown){
  /* Uma fusão por vez, com o par vizinho aceso onde está antes de
     virar a carta de nível maior: a fundida fica no lugar do par
     e nenhuma outra carta muda de lugar. Se o resultado iguala a
     nova vizinha, funde de novo (cadeia), sempre visível. */
  let currentUid=preferredUid,pairShown=!!firstPairShown,guard=0;
  while(guard++<30){
    if(!drawStillCurrent(myB))return false;
    const hand=handForSide(side);
    const pair=findFusionPair(hand,currentUid);
    if(!pair)return true;
    const ia=hand.indexOf(pair.a),ib=hand.indexOf(pair.b);
    if(!pairShown){
      B.drawingSide=side;B.drawArrivingUid=null;
      B.drawPairUids=[pair.a.uid,pair.b.uid];
      renderAll();
      /* par aceso tempo suficiente para a pessoa VER as duas
         iguais antes de fundirem (antes era um piscar) */
      await sleep(side==="enemy"?300:480);
      if(!drawStillCurrent(myB))return false;
    }
    const merged={uid:cardSeq++,cid:pair.a.cid,rank:pair.a.rank+1,ult:false};
    const lo=Math.min(ia,ib),hi=Math.max(ia,ib);
    hand[hi]=merged;hand.splice(lo,1);
    setHandForSide(side,hand);
    if(side==="player")B.lastFusedUid=merged.uid;else B.lastEnemyFusedUid=merged.uid;
    B.drawingSide=side;B.drawArrivingUid=null;B.drawPairUids=[];
    const u=teamForSide(side).find(x=>x.cid===merged.cid);
    if(!B.drawFusions)B.drawFusions={player:0,enemy:0};
    B.drawFusions[side]=(B.drawFusions[side]||0)+1;
    log("★ Fusão "+("★".repeat(merged.rank))+" "+RANK_NAME[merged.rank]+" de "+
      byId[merged.cid].name+" (+1 orbe).");
    if(u&&u.alive)onFuse(u,side);
    renderAll();
    fuseFeedback(side,{count:1,last:merged});
    /* carta fundida fica em destaque antes de chegar a próxima */
    await sleep(side==="enemy"?360:560);
    currentUid=merged.uid;pairShown=false;
  }
  return drawStillCurrent(myB);
}
async function showArrivingCard(side,myB,card,match,slow){
  /* Ritmo legível de propósito: a chegada é o momento de VER a
     carta entrar da direita, acender junto da vizinha igual e fundir —
     rápida demais, a fusão acontecia sem a pessoa perceber
     (relato do Jeferson: "não faço mais nem uma fundição"). Carta
     que vai fundir fica acesa com a igual; a EX também tem seu
     tempo. Os versos
     do adversário chegam um tico mais
     rápido que a sua mão, mas a fusão dele também se vê. */
  B.drawingSide=side;
  B.drawArrivingUid=card.uid;
  B.drawPairUids=match?[match.uid,card.uid]:[];
  if(side==="player")B.lastFusedUid=null;else B.lastEnemyFusedUid=null;
  renderAll();
  await sleep(side==="enemy"?(match?340:slow?180:120):(match?520:slow?270:185));
  return drawStillCurrent(myB);
}
function restoreGuaranteedCard(side,cid){
  /* EX saiu porque os orbes caíram: entra uma carta comum ALEATÓRIA
     entre os vivos no lugar, sem garantir ninguém (chegada sempre
     aleatória) — e se ela igualar outra da mão, funde na hora
     (+1 orbe). O sorteio usa Math.random
     direto para não consumir o RNG semeado do PvP. */
  const actor=teamForSide(side).find(u=>u.cid===cid);
  if(!actor||!actor.alive)return;
  const alive=teamForSide(side).filter(u=>u.alive);
  if(!alive.length)return;
  const card={uid:cardSeq++,cid:alive[Math.floor(Math.random()*alive.length)].cid,rank:1,ult:false};
  placeArrivingCard(side,card); /* espaço livre mais à direita; mão nunca passa de 8 */
  fuseFeedback(side,autoFuseHand(side));
}
function ultCardsToInsert(side,onlyNewReady){
  const team=teamForSide(side),hand=handForSide(side);
  return team.filter(u=>u.alive&&u.orbs>=5&&
    (!onlyNewReady||!(B.enemyUltReadyAtFill||[]).includes(u.cid))&&
    !hand.some(c=>c.ult&&c.cid===u.cid)&&
    !(side==="player"&&B.queue.some(e=>e.card.ult&&e.card.cid===u.cid))&&
    !(side==="enemy"&&(B.enemyPlan||[]).some(e=>e.ult&&e.cid===u.cid)))
    .map(u=>({uid:cardSeq++,cid:u.cid,rank:0,ult:true}));
}
function insertUltCardsFor(side,onlyNewReady){
  ultCardsToInsert(side,onlyNewReady).forEach(card=>{
    placeArrivingCard(side,card);
    log("◆ Exclusiva de "+byId[card.cid].name+" entrou na mão neste turno.");
  });
}
function insertUltCards(){insertUltCardsFor("player",false)}
async function fillHandFor(side,rng){
  /* A chegada do turno, carta por carta, até a mão fechar em 8:
     1) EX de quem já estava com 5 orbes chega (uma por vez);
     2) pares vizinhos que sobraram na mão fundem um por vez;
     3) as cartas da fila (drawQueueFor: sorteio 100% aleatório
        entre os vivos, pode repetir) chegam uma por uma, da direita
        para a esquerda, repondo os espaços — quem sobrou do turno
        anterior fica onde estava. Chegou igual à vizinha, funde
        na hora (+1 orbe), abre espaço e a próxima da fila chega,
        até fechar 8. */
  const myB=B,team=teamForSide(side);
  const kept=handForSide(side).filter(c=>team.some(u=>u.cid===c.cid&&u.alive));
  const removedDead=kept.length!==handForSide(side).length;
  setHandForSide(side,kept);
  B.drawingSide=side;B.drawArrivingUid=null;B.drawPairUids=[];
  renderAll();
  if(removedDead){ /* carta de quem caiu sai antes de chegarem as novas */
    await sleep(100);
    if(!drawStillCurrent(myB))return false;
  }
  const readyBeforeFuse=team.filter(u=>u.alive&&u.orbs>=5).map(u=>u.cid);
  for(const card of ultCardsToInsert(side,false)){
    placeArrivingCard(side,card);
    log("◆ Exclusiva de "+byId[card.cid].name+" entrou na mão neste turno.");
    if(!await showArrivingCard(side,myB,card,null,true))return false;
  }
  if(!await resolveFusionsSequentially(side,myB,null,false))return false;
  const queue=drawQueueFor(side,rng);
  let guard=0,qi=0;
  while(handForSide(side).length<HAND_MAX&&guard++<90){
    const cid=queue[qi++];
    const unit=cid&&team.find(u=>u.cid===cid&&u.alive&&!u.out);
    const card=unit?{uid:cardSeq++,cid,rank:1,ult:false}:drawCardFor(side,null,rng);
    if(!card)break;
    const match=placeArrivingCard(side,card);
    if(!await showArrivingCard(side,myB,card,match))return false;
    if(match&&!await resolveFusionsSequentially(side,myB,card.uid,true))return false;
    B.drawArrivingUid=null;B.drawPairUids=[];
  }
  if(side==="enemy")B.enemyUltReadyAtFill=readyBeforeFuse;
  B.drawArrivingUid=null;B.drawPairUids=[];
  renderAll();
  return drawStillCurrent(myB);
}
function fillHand(rng){return fillHandFor("player",rng)}
function fillEnemyHand(){return B.mode!=="pvp"?fillHandFor("enemy"):Promise.resolve(true)}
function onFuse(unit,side){
  gainOrbs(unit,1); /* fundir dá +1 orbe, dos dois lados */
  floatNum(unit,"Fusão +1 orbe","heal");
  if(unit.cid==="oxumare"){gainOrbs(unit,1);log("Ciclo da Serpente: fusão de Òṣùmàrè deu +1 orbe extra.")}
  if(unit.cid==="lobisomem"&&!isTransformed(unit)){ /* fundir carta dele acende a Lua Cheia */
    unit.stacks.lua=Math.min(4,(unit.stacks.lua||0)+1);
    floatNum(unit,"🌕 Lua Cheia "+unit.stacks.lua+"/4","crit");
    log("🌕 Lua Cheia: a fusão deu +1 acúmulo para o Lobisomem ("+unit.stacks.lua+"/4).");
    if(unit.stacks.lua>=4)setTransform(unit,3)}
  [...B.player,...B.enemy].filter(u=>u.alive&&u.cid==="xango").forEach(x=>{
    x.stacks.xango=Math.min(5,x.stacks.xango+1);
    log("Fogo que Fica: Ṣàngó ganhou +5% de ATQ com a fusão (total +"+x.stacks.xango*5+"%).")});
}
let fuseToastTimer=null;
function fuseToast(txt,dur){
  const el=$("fuseToast");if(!el)return;
  el.textContent=txt;el.classList.remove("hidden");
  clearTimeout(fuseToastTimer);
  fuseToastTimer=setTimeout(()=>el.classList.add("hidden"),dur||2100);
}
function fuseFeedback(side,result,delay){
  if(!result||!result.count||!result.last||!B||(B.busy&&B.drawingSide!==side))return;
  const myB=B;
  const show=()=>{
    if(B!==myB||B.over)return;
    const who=side==="enemy"?"Fusão inimiga! ":"Fusão! ";
    /* carta inimiga é virada: o aviso mostra o nível, não o personagem */
    fuseToast(result.count>1
      ?(who+"Cadeia de "+result.count+"× Rank Up ★ (+1 orbe em cada)")
      :side==="enemy"
        ?(who+"Carta subiu para "+"★".repeat(result.last.rank)+" (+1 orbe)")
        :(who+byId[result.last.cid].name+" subiu para "+"★".repeat(result.last.rank)+" (+1 orbe)"),
      B.drawingSide===side?1800:2100); /* na compra, aviso fica até a próxima carta chegar */
  };
  if(delay)setTimeout(show,delay);else show();
}
let _autoFusing=false;
function autoFuseHand(side){
  if(_autoFusing)return {count:0,last:null,merged:[]}; /* fusão já rodando: ela mesma varre a mão de novo */
  _autoFusing=true;
  try{return autoFuseHandInner(side)}finally{_autoFusing=false}
}
function autoFuseHandInner(side){
  /* Fusão só de iguais lado a lado — é o que acontece ao mover
     uma carta para encostar na igual, ao usar/selecionar a carta
     do meio (as dos lados se juntam) e em qualquer remoção que
     junte duas iguais. Cada fusão dá +1 orbe ao personagem. */
  const hand=handForSide(side);
  const result=mergeAdjacentCards(hand);
  setHandForSide(side,hand);
  result.merged.forEach(m=>{
    if(side==="player")B.lastFusedUid=m.uid;else B.lastEnemyFusedUid=m.uid;
    const u=teamForSide(side).find(x=>x.cid===m.cid);
    log("★ Fusão "+("★".repeat(m.rank))+" "+RANK_NAME[m.rank]+" de "+byId[m.cid].name+" (+1 orbe).");
    if(u&&u.alive)onFuse(u,side);
  });
  return result;
}
function autoFuse(){
  /* Retorna o resultado {count,last,merged} da fusão: quem chama
     (moveCard) usa fused.count para decidir o aviso — sem este
     return, mover uma carta quebrava logo após o movimento. */
  const result=autoFuseHand("player");
  fuseFeedback("player",result);
  return result;
}
function showCardDetail(card){
  battleDetailUnit=null;$("detailModal").classList.remove("battle-detail");
  const c=byId[card.cid],sk=cardSkill(card);
  const title=card.ult?c.ult.name:c.h1.name;
  const rank=card.ult?"Exclusiva ◆":("★".repeat(card.rank)+" "+RANK_NAME[card.rank]+" · nível "+card.rank);
  $("detailBox").innerHTML='<div class="back-row"><button class="back-btn" type="button" data-nav="back">← Voltar</button></div>'+detailArtHtml(c)+
   "<h2>"+c.name+"</h2><p style='color:var(--gold2);font-style:italic;margin:0'>"+rank+"</p>"+
   "<h3>"+title+"</h3>"+rankDescHtml(card.ult?c.ult.desc:c.h1.desc)+"<p>"+skillText(sk)+"</p>"+
   detailLabelsHtml(c)+passivesHtml(c)+
   '<button class="btn primary" type="button" style="width:100%;margin-top:10px" data-nav="back">← Voltar</button>';
  $("detailModal").classList.remove("hidden");
}
function handInsertIndexAt(x,fromIdx){
  /* Onde a carta arrastada entraria na fileira: conta quantos
     centros das OUTRAS cartas estão à esquerda do dedo — soltar
     na metade esquerda de uma carta entra antes dela, na metade
     direita entra depois. É assim que se encosta a carta na igual
     (dos dois lados funde) ou se enfia entre duas cartas. */
  let pos=0;
  document.querySelectorAll(".hcard").forEach(c=>{
    if(Number(c.dataset.idx)===fromIdx)return;
    const r=c.getBoundingClientRect();
    if(x>r.left+r.width/2)pos++;
  });
  return pos;
}
function attachCardGestures(el,idx){
  let startX=0,startY=0,dragging=false,pid=null,longTimer=null,longPressed=false;
  const clearLong=()=>{if(longTimer)clearTimeout(longTimer);longTimer=null};
  /* a carta arrastada passa por cima de todas no caminho: sobe a
     carta E o wrap dela na grade da mão (só o z-index da carta
     não bastava — ela ficava por baixo das vizinhas seguintes) */
  const setDragLayer=on=>{
    el.classList.toggle("dragging",on);
    const wrap=el.parentElement;
    if(wrap&&wrap.classList.contains("hcard-wrap"))
      wrap.classList.toggle("dragging-wrap",on);
  };
  el.addEventListener("pointerdown",e=>{
    if(B.busy||B.turn!=="player"||B.over)return;
    pid=e.pointerId;startX=e.clientX;startY=e.clientY;dragging=false;longPressed=false;
    try{el.setPointerCapture(pid)}catch(err){}
    clearLong();
    longTimer=setTimeout(()=>{
      if(!dragging&&pid!==null){
        const card=B.hand.find(c=>c.uid===Number(el.dataset.uid));
        if(card){longPressed=true;showCardDetail(card)}
      }
    },520);
  });
  el.addEventListener("pointermove",e=>{
    if(pid!==e.pointerId||longPressed)return;
    const dx=e.clientX-startX,dy=e.clientY-startY;
    if(!dragging&&Math.hypot(dx,dy)>14){dragging=true;clearLong();setDragLayer(true)}
    if(!dragging)return;
    el.style.transform="translate("+dx+"px,"+dy+"px) scale(1.07)";
    const slots=$("actionSlots"),sr=slots.getBoundingClientRect();
    slots.classList.toggle("drop-ready",e.clientX>=sr.left-8&&e.clientX<=sr.right+8&&e.clientY>=sr.top-14&&e.clientY<=sr.bottom+14);
    /* acende a vizinha igual com quem ela fundiria ao soltar aqui */
    const pos=handInsertIndexAt(e.clientX,idx);
    const others=B.hand.filter((c,j)=>j!==idx),dragged=B.hand[idx];
    const fuseUids=new Set([others[pos-1],others[pos]]
      .filter(o=>sameFusable(dragged,o)).map(o=>o.uid));
    document.querySelectorAll(".hcard").forEach(cardEl=>{
      cardEl.classList.toggle("drop-target",fuseUids.has(Number(cardEl.dataset.uid)));
    });
  });
  const finish=e=>{
    if(pid!==e.pointerId)return;pid=null;clearLong();
    setDragLayer(false);el.style.transform="";
    $("actionSlots").classList.remove("drop-ready");
    document.querySelectorAll(".hcard.drop-target").forEach(x=>x.classList.remove("drop-target"));
    if(longPressed){longPressed=false;return}
    if(B.busy||B.turn!=="player"||B.over)return;
    if(dragging){
      const sr=$("actionSlots").getBoundingClientRect();
      if(e.clientX>=sr.left-8&&e.clientX<=sr.right+8&&e.clientY>=sr.top-14&&e.clientY<=sr.bottom+14){tapCard(idx);return}
      const hr=$("hand").getBoundingClientRect();
      if(e.clientY>=hr.top-24&&e.clientY<=hr.bottom+24){
        moveCard(idx,handInsertIndexAt(e.clientX,idx));return;
      }
      renderAll();return;
    }
    tapCard(idx);
  };
  el.addEventListener("pointerup",finish);
  el.addEventListener("pointercancel",()=>{pid=null;clearLong();setDragLayer(false);el.style.transform="";
    $("actionSlots").classList.remove("drop-ready");
    document.querySelectorAll(".hcard.drop-target").forEach(x=>x.classList.remove("drop-target"))});
}
function scheduleAutoExecute(){
  /* Completou os slots, a batalha começa sozinha — sem botão Executar
     (no PvP, completar envia a jogada). Ao lado dos slots só fica o
     Limpar: tocar nele na janelinha antes do disparo desfaz a
     montagem (clearSlots cancela este timer). */
  if(!B||B.actions!==0||B.turn!=="player"||B.busy||B.over||B.pvpSubmitted)return;
  log(B.mode==="pvp"?"Slots completos — enviando a jogada.":"Slots completos — a batalha começa na ordem escolhida.");
  if(B.autoTimer)clearTimeout(B.autoTimer);
  const myB=B;
  B.autoTimer=setTimeout(()=>{if(B===myB&&B.actions===0&&B.turn==="player"&&!B.busy&&!B.over&&!B.pvpSubmitted)executeQueue()},500);
}
function moveCard(from,to){
  /* Mover carta na mão custa 1 ação e dá +1 orbe ao personagem
     (7DS Grand Cross). Soltar no mesmo lugar não custa nada.
     Encostou em igual, funde na hora (+1 orbe da fusão também). */
  if(from===to||B.actions<=0){renderAll();return}
  const card=B.hand[from];if(!card){renderAll();return}
  B.hand.splice(from,1);B.hand.splice(to,0,card);
  B.actions--;B.movesUsed++;
  const u=B.player.find(x=>x.cid===card.cid);
  if(u){gainOrbs(u,1);floatNum(u,"↔ +1 orbe","heal");
    log(u.c.name+" moveu a carta: 1 ação gasta (+1 orbe).")}
  const fused=autoFuse()||{count:0}; /* fundiu: o aviso da fusão já aparece; sem fusão, aviso do movimento */
  if(!fused.count)fuseToast("↔ Carta movida (−1 ação, +1 ◉) · iguais lado a lado fundem",1700);
  renderAll();scheduleAutoExecute();
}
function needsChoice(card){
  const c=byId[card.cid],sk=cardSkill(card);
  if(sk.t&&sk.t!=="all")return "enemy";
  if(sk.ht===1&&!sk.t&&!sk.healHunters)return "ally";
  return null;
}
function ruaSacChoice(card){ // H1 do Povo da Rua: jogador escolhe quem paga o sacrifício
  const c=byId[card.cid],sk=cardSkill(card);
  return !card.ult&&isRua(c)&&sk.sac&&B.player.filter(x=>x.alive).length>1;
}
function tapCard(idx){ // sem marcar alvo: escolheu a habilidade, o jogo ataca sozinho
  const card=B.hand[idx];if(!card)return;
  if(B.actions<=0){B.prompt="Slots completos";renderAll();return}
  const u=B.player.find(x=>x.cid===card.cid);
  if(!u||!u.alive)return;
  if(hasFx(u,"silence")){floatNum(u,"Silenciado","miss");return}
  if(hasFx(u,"stun")){floatNum(u,"Atordoado","miss");return}
  queueCard(card.uid,null);
}
function queueCard(cardUid,target,sacTarget){
  const idx=B.hand.findIndex(c=>c.uid===cardUid);
  if(idx<0||B.actions<=0)return;
  const card=B.hand.splice(idx,1)[0];
  B.queue.push({card,target:target?{side:target.side,cid:target.cid}:null,
    sacTarget:sacTarget?{side:sacTarget.side,cid:sacTarget.cid}:null,done:false,skipped:false});
  B.actions--;B.targeting=null;B.prompt=null;
  log("Slot "+B.queue.length+": "+byId[card.cid].name+" "+
    (card.ult?"◆ exclusiva":("★".repeat(card.rank)+" "+RANK_NAME[card.rank]))+" na fila"+
    (sacTarget?". 🌙 Sacrifício: "+sacTarget.c.name+" paga "+cardSkill(card).sac+"% do HP máximo"+
      (isRua(sacTarget.c)?" (exclusivo de rua: vampirismo cura ele)":" (sem exclusivo: só o dano extra normal)"):"")+".");
  autoFuse(); /* saiu a do meio: iguais dos lados se juntam e fundem de graça */
  renderAll();scheduleAutoExecute();
}
function markTargets(){/* sem marcar alvo: nada para destacar */}
function onUnitTap(u){ // tocar no personagem (aliado ou inimigo, a qualquer
  // momento da batalha, inclusive durante a execução) abre a ficha resumida
  // com os buffs/debuffs atuais — sem pausar a partida
  if(!B)return;
  showBattleDetail(u);
}
function snapshotPlanning(){
  const clone=o=>JSON.parse(JSON.stringify(o));
  return {hand:clone(B.hand),enemyHand:clone(B.enemyHand||[]),queue:clone(B.queue),
    enemyPlan:clone(B.enemyPlan||[]),actions:B.actions,actionLimit:B.actionLimit,
    enemyActionLimit:B.enemyActionLimit,enemyDiscardPenalty:B.enemyDiscardPenalty||0,
    movesUsed:B.movesUsed,cardSeq,
    drawingSide:B.drawingSide||null,drawArrivingUid:B.drawArrivingUid||null,
    drawPairUids:[...(B.drawPairUids||[])],
    lastFusedUid:B.lastFusedUid,lastEnemyFusedUid:B.lastEnemyFusedUid||null,
    enemyRevivedNeedsCard:[...(B.enemyRevivedNeedsCard||[])],
    enemyUltReadyAtFill:[...(B.enemyUltReadyAtFill||[])],
    unjiReviveUsed:{...B.unjiReviveUsed},
    units:[...B.player,...B.enemy].map(u=>({side:u.side,cid:u.cid,hp:u.hp,shield:u.shield,orbs:u.orbs,
      effects:clone(u.effects),stacks:{...u.stacks},alive:u.alive,out:u.out||0,reviveUsed:u.reviveUsed,revivesUsed:u.revivesUsed||0,familyReviveUsed:u.familyReviveUsed,hunterRevivesUsed:u.hunterRevivesUsed||0,ayraSaves:u.ayraSaves||0,destinoTrocadoUsed:!!u.destinoTrocadoUsed,stats:{...u.stats},death:u.death,esuDrainUsed:u.esuDrainUsed,critReady:u.critReady,critPity:u.critPity||0,attacked:u.attacked,shieldExplode:u.shieldExplode}))};
}
function clearSlots(){
  if(!B||B.busy||B.turn!=="player"||!B.snapshot)return;
  if(B.autoTimer)clearTimeout(B.autoTimer);
  const snap=JSON.parse(JSON.stringify(B.snapshot));
  B.hand=snap.hand;B.enemyHand=snap.enemyHand||[];B.queue=snap.queue;
  B.enemyPlan=snap.enemyPlan||[];B.actions=snap.actions;B.actionLimit=snap.actionLimit;
  B.enemyActionLimit=snap.enemyActionLimit;B.enemyDiscardPenalty=snap.enemyDiscardPenalty||0;
  B.movesUsed=snap.movesUsed;B.prompt=null;
  B.drawingSide=snap.drawingSide||null;B.drawArrivingUid=snap.drawArrivingUid||null;
  B.drawPairUids=snap.drawPairUids||[];
  B.lastFusedUid=snap.lastFusedUid;B.lastEnemyFusedUid=snap.lastEnemyFusedUid||null;
  B.enemyRevivedNeedsCard=snap.enemyRevivedNeedsCard||[];
  B.enemyUltReadyAtFill=snap.enemyUltReadyAtFill||[];
  cardSeq=snap.cardSeq;B.targeting=null;B.executingIndex=-1;B.enemyExecutingIndex=-1;
  if(snap.unjiReviveUsed)B.unjiReviveUsed={...snap.unjiReviveUsed};
  snap.units.forEach(su=>{
    const u=(su.side==="player"?B.player:B.enemy).find(x=>x.cid===su.cid);if(!u)return;
    u.hp=su.hp;u.shield=su.shield;u.orbs=su.orbs;u.effects=su.effects;u.stacks=su.stacks;
    u.alive=su.alive;u.out=su.out||0;u.reviveUsed=su.reviveUsed;u.revivesUsed=su.revivesUsed||0;u.familyReviveUsed=su.familyReviveUsed;u.hunterRevivesUsed=su.hunterRevivesUsed||0;u.ayraSaves=su.ayraSaves||0;u.destinoTrocadoUsed=!!su.destinoTrocadoUsed;u.stats=su.stats;u.death=su.death||0;u.esuDrainUsed=su.esuDrainUsed;u.critReady=su.critReady;u.critPity=su.critPity||0;u.attacked=su.attacked;u.shieldExplode=su.shieldExplode||0;
  });
  log("Slots limpos: monte a ordem de novo.");
  renderAll();
}
async function executeQueue(){
  if(B&&B.mode==="pvp"){submitPvpQueue();return} /* Enviar jogada / timeout */
  if(!B||B.busy||B.turn!=="player"||B.over)return;
  const myB=B;
  if(B.autoTimer)clearTimeout(B.autoTimer);
  B.targeting=null;B.prompt=null;stopTimer();B.busy=true;B.executing=true;renderAll();
  if(!B.queue.length)log(B.movesUsed?"Turno encerrado só com movimento de cartas.":"Você passou o turno.");
  for(let i=0;i<B.queue.length;i++){
    const entry=B.queue[i],card=entry.card;
    B.executingIndex=i;renderAll();await sleep(150);
    const actor=B.player.find(u=>u.cid===card.cid);
    if(!actor||!actor.alive||hasFx(actor,"silence")||hasFx(actor,"stun")||hasFx(actor,"sono")||actor.out||(card.ult&&actor.orbs<5)){
      entry.skipped=true;
      log("Slot "+(i+1)+" pulado: "+byId[card.cid].name+" não pôde agir.");
      renderAll();await sleep(210);continue;
    }
    let chosen=null;
    if(entry.target){
      chosen=(entry.target.side==="enemy"?B.enemy:B.player).find(u=>u.cid===entry.target.cid)||null;
      if(chosen&&chosen.side==="enemy"&&(!chosen.alive||(hasFx(chosen,"invis")&&B.enemy.some(x=>x.alive&&!hasFx(x,"invis"))))){
        const vis=B.enemy.filter(u=>u.alive&&!hasFx(u,"invis"));
        chosen=weakest(vis.length?vis:B.enemy.filter(u=>u.alive),1)[0]||null;
        if(chosen)log("Alvo trocado para "+chosen.c.name+".");
      }
      if(chosen&&chosen.side==="player"&&!chosen.alive)
        chosen=weakest(B.player.filter(u=>u.alive),1)[0]||null;
    }
    log("▶ Slot "+(i+1)+"/"+B.queue.length+": "+actor.c.name+" "+
      (card.ult?"◆":("★".repeat(card.rank)+" "+RANK_NAME[card.rank])));
    if(card.ult){actor.orbs=0;actor.stats.ults++;renderAll();await playCutscene(actor,actor.c.ult.name)}
    else{gainOrbs(actor,1);floatNum(actor,"+1 orbe","heal"); /* usar habilidade dá +1 orbe */
      if(card.rank===3){renderAll();await playRank3(actor,actor.c.h1.name)}}
    let sacChosen=null;
    if(entry.sacTarget){
      sacChosen=B.player.find(u=>u.cid===entry.sacTarget.cid)||null;
      if(sacChosen&&!sacChosen.alive){sacChosen=null;
        log("🌙 Quem ia pagar o sacrifício caiu: a companhia escolhe outro aliado.")}
    }
    renderAll();
    await useSkill(actor,cardSkill(card),chosen,card.ult,card.ult?actor.c.ult.name:actor.c.h1.name,card.rank,sacChosen);
    if(B!==myB||myB.left)return; /* saiu da batalha no meio da execução */
    entry.done=true;B.executingIndex=-1;renderAll();
    if(checkEnd()){B.busy=false;B.executing=false;renderAll();return}
    await sleep(130);
  }
  B.executing=false;B.executingIndex=-1;B.busy=false;
  if(B.extraSlot&&!B.over&&B.player.some(u=>u.alive)){
    B.extraSlot=false;B.queue=[];B.movesUsed=0;B.actionLimit=1;B.actions=1;B.turn="player";
    const extra=drawCardFor("player"); /* carta extra aleatória, entra da direita como as outras */
    if(extra&&B.hand.length<HAND_MAX)placeArrivingCard("player",extra);
    autoFuse();B.snapshot=snapshotPlanning();renderAll();
    banner("Carta extra!");
    log("Todos os Caminhos: jogue 1 carta extra neste turno.");
    startTimer();maybeAutoPlay();return;
  }
  if(B!==myB||myB.left)return;
  renderAll();
  await finishPlayerTurn();
}

/* ===== ★★★ em tela cheia (igual ao vídeo): arte, nome e habilidade =====
   PULAR CUTSCENE (relato do beta, 2026-12-25): o botão antigo só
   acelerava a EX ("EX ⏩") e a cutscene continuava aparecendo.
   Agora o botão é "Pular EX": ligado, NENHUMA cutscene toca — nem
   o vídeo da EX, nem a cinematográfica de arte, nem a do ★★★.
   O dano e os efeitos entram direto no campo, sem voz por cima.
   A escolha fica salva na conta (settings.skipCutscenes). */
let skipCutscenes=false;
function applySkipCutscenesUI(){
  const b=$("btnExFast");if(!b)return;
  b.classList.toggle("on",skipCutscenes);
  b.setAttribute("aria-pressed",skipCutscenes);
  const lbl=b.querySelector(".rail-lbl");
  if(lbl)lbl.textContent=skipCutscenes?"Pulado ✓":"Pular EX";else b.textContent=skipCutscenes?"Pulado ✓":"Pular EX";
}
/* ===== Cutscenes EX em VÍDEO (galeria do Jeferson, um por um) =====
   PADRÃO (2026-12-26): estes vídeos são SÓ das habilidades EX. A
   habilidade nível 3 (★★★) nunca usa este vídeo — ela tem a animação
   curtinha de perfil + nome (playRank3). Não ligar EX_VIDEO à ★★★.
   Ele envia cada vídeo com o nome do orixá embaixo; ao receber, salvar em
   https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/<id>.mp4 e acrescentar UMA linha aqui, ex.:
     esu:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/esu.mp4",
   Quem estiver neste registro usa o vídeo na EX COM O ÁUDIO ORIGINAL do
   vídeo (a voz já está no momento exato da fala; nada de voz de IA por
   cima); quem não estiver, segue na cutscene de arte
   cinematográfica. Os vídeos antigos que já estavam na pasta NÃO entram
   sozinhos: só entra o que ele enviar e confirmar, um por um, para não
   misturar cutscene de um orixá com a de outro. */
const EX_VIDEO={
 yemoja:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/yemoja.mp4",
 logun:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/logun.mp4",
 oxum:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxum.mp4",
 oya:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oya.mp4",
 nana:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/nana.mp4",
 obatala:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/obatala.mp4",
 esu:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/esu.mp4",
 ogun:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/ogun.mp4",
 oxossi:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxossi.mp4",
 osanyin:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/osanyin.mp4",
 obaluaye:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/obaluaye.mp4",
 oxumare:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxumare.mp4",
 xango:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/xango.mp4",
 oxumiponda:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxumiponda.mp4",
 logunprincipe:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/logunprincipe.mp4",
 oxossiibualamo:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxossiibualamo.mp4",
 esuina:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/esuina.mp4",
 ogunja:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/ogunja.mp4",
 ayra:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/ayra.mp4",
 oxoguian:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxoguian.mp4",
 jagun:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/jagun.mp4",
 nanaibiri:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/nanaibiri.mp4",
 oxolufan:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oxolufan.mp4",
 esuona:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/esuona.mp4",
 apaoka:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/apaoka.mp4",
 xangoaganju:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/xangoaganju.mp4",
 oyaraiofogo:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oyaraiofogo.mp4",
 oba:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/oba.mp4",
 ewa:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/ewa.mp4",
 trancarua:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/trancarua.mp4",
 tiriri:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/tiriri.mp4",
 marabo:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/marabo.mp4",
 padilha:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/padilha.mp4",
 mulambo:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/mulambo.mp4",
 setesaias:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/setesaias.mp4",
 cuca:"https://mitologia-afro-brasileira-arquivos-mitologiaafrobrasileira-3593.vercel.app/cutscenes/cuca.mp4"
};
const exVideoOf=cid=>EX_VIDEO[cid]||null;
/* Pré-carga dos vídeos da EX (PERF PC 2026-12-25): NÃO existe mais fila
   dos 10 personagens no início da batalha. Só quem está com a carta EX
   na mão (ou no NEXT inimigo) pré-carrega, e baixa UMA vez só, direto
   no #csVideo que vai tocar (primeCsVideo) — antes o mesmo arquivo
   baixava em dois <video> ao mesmo tempo (cache oculto + csVideo),
   dobrando rede/CPU/decodificador no meio da batalha. */
const _exVideoCache={},_exPreloadQueue=[],_exPreloadOrder=[];let _exPreloadBusy=false,_csPrimeAt=0,_csPrimePending=null;
/* Aquecimento sequencial (relato 25/12: cutscene travando/não reproduzindo):
   baixa o arquivo INTEIRO de cada vídeo do time, UM por vez e em idle,
   para o cache do aparelho (SW/HTTP). Antes só baixava quando a EX já
   estava na mão — no 4G o arquivo de ~3MB não chegava e a arte assumia
   ou o vídeo engasgava no meio. Sequencial = sem disputar rede/CPU. */
const _exWarmDone=new Set(),_exWarmQueue=[];let _exWarmBusy=false,_exWarmAbort=null;
function warmExVideo(cid){
  /* PC: nada de baixar os vídeos do time em segundo plano — era rede/CPU
     disputando com a batalha e com a própria cutscene (travava no meio).
     No PC a EX pré-carrega só quando a carta entra na mão/NEXT. */
  if(pcPerf()||_saveData()||_exWarmDone.has(cid)||_exWarmQueue.includes(cid))return;
  if(!exVideoOf(cid))return;
  _exWarmQueue.push(cid);pumpExWarm();
}
function pumpExWarm(){
  if(_exWarmBusy||!_exWarmQueue.length)return;
  if(document.body.classList.contains("cs-on")||document.hidden){
    setTimeout(pumpExWarm,1200);return}
  const cid=_exWarmQueue.shift(),src=exVideoOf(cid);
  if(!src){pumpExWarm();return}
  _exWarmBusy=true;
  const idle=window.requestIdleCallback||(fn=>setTimeout(fn,250));
  idle(()=>{
    if(document.body.classList.contains("cs-on")){_exWarmBusy=false;_exWarmQueue.unshift(cid);setTimeout(pumpExWarm,1200);return}
    _exWarmAbort=(window.AbortController)?new AbortController():null;
    fetch(src,{cache:"force-cache",signal:_exWarmAbort?_exWarmAbort.signal:undefined})
      .then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()})
      .then(()=>{_exWarmDone.add(cid)})
      .catch(()=>{/* offline/falhou/cutscene começou: tenta de novo depois */})
      .finally(()=>{_exWarmAbort=null;_exWarmBusy=false;pumpExWarm()});
  },{timeout:1500});
}
/* Teto de vídeos residentes: cada <video> pré-carregado segura buffer e um
   decodificador do aparelho. Ficam só os 2 mais recentes (era 4; os bytes
   seguem no cache HTTP, recarregar é barato). */
function trimExVideoCache(keepCid){
  const resident=_exPreloadOrder.filter(id=>{const v=_exVideoCache[id];
    return v&&(v.dataset.loaded||v.dataset.loading)});
  while(resident.length>2){
    const old=resident.find(id=>id!==keepCid);if(!old)break;
    resident.splice(resident.indexOf(old),1);
    const v=_exVideoCache[old];
    try{v.pause();v.removeAttribute("src");v.load()}catch(e){}
    delete v.dataset.loaded;delete v.dataset.loading;
  }
}
function preloadExVideo(cid,urgent){
  if(_saveData())return; /* Save-Data/2g: video baixa so na hora da EX */
  const src=exVideoOf(cid);if(!src)return;
  const oi=_exPreloadOrder.indexOf(cid);
  if(oi>=0)_exPreloadOrder.splice(oi,1);
  _exPreloadOrder.push(cid);
  if(urgent){
    /* urgente = EX na mão/NEXT: download único, direto no #csVideo.
       Nenhum <video> oculto é criado nem carregado em paralelo. */
    if(!document.body.classList.contains("cs-on")){
      primeCsVideo(src);trimExVideoCache(cid);
    }
    return;
  }
  let v=_exVideoCache[cid];
  if(!v){
    v=document.createElement("video");
    v.muted=true;v.defaultMuted=true;v.volume=0;v.playsInline=true;v.preload="auto";
    v.setAttribute("muted","");v.setAttribute("playsinline","");
    v.setAttribute("webkit-playsinline","");v.setAttribute("disablepictureinpicture","");
    v.setAttribute("aria-hidden","true");
    /* no DOM, invisível: <video> destacado fora da página nem sempre
       baixa no Android/WebView — era a pré-carga que não pré-carregava */
    v.style.cssText="position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1";
    document.body.appendChild(v);
    _exVideoCache[cid]=v;
  }
  if(v.dataset.loaded||v.dataset.loading)return;
  if(!_exPreloadQueue.includes(cid))_exPreloadQueue.push(cid);
  pumpExPreload();
}
function primeCsVideo(src){
  const vid=$("csVideo");
  if(!vid||document.body.classList.contains("cs-on"))return;
  if(vid.dataset.primed===src)return; /* já primando/primado: não reinicia o download */
  /* trava anti-troca: várias EX na mão/NEXT chamavam prime em sequência e
     cada troca de src abortava o download anterior — nenhum terminava.
     Se um src diferente ainda está carregando (readyState<2), ele tem
     até 6s de exclusividade; depois disso a troca é liberada. */
  if(vid.dataset.primed&&vid.readyState<2&&performance.now()-_csPrimeAt<2500){
    _csPrimePending=src; /* não descarta: prima assim que liberar */
    setTimeout(()=>{if(_csPrimePending){const p=_csPrimePending;_csPrimePending=null;primeCsVideo(p)}},2600);
    return;
  }
  _csPrimeAt=performance.now();
  vid.muted=true;vid.defaultMuted=true;vid.volume=0;vid.playsInline=true;
  vid.setAttribute("muted","");vid.setAttribute("playsinline","");
  vid.setAttribute("webkit-playsinline","");
  vid.dataset.primed=src;vid.src=src;vid.load();
  const hold=()=>{if(document.body.classList.contains("cs-on"))return; /* cutscene já começou: nunca pausar */
    try{vid.pause();vid.currentTime=0}catch(e){}};
  vid.addEventListener("loadeddata",hold,{once:true});
}
function pumpExPreload(){
  if(_exPreloadBusy||!_exPreloadQueue.length)return;
  /* durante a cutscene nada baixa em segundo plano: rede e CPU são do
     vídeo que está tocando (a fila retoma logo depois) */
  if(document.body.classList.contains("cs-on")){setTimeout(pumpExPreload,900);return}
  const cid=_exPreloadQueue.shift(),v=_exVideoCache[cid],src=exVideoOf(cid);
  if(!v||!src||v.dataset.loaded||v.dataset.loading){pumpExPreload();return}
  _exPreloadBusy=true;v.dataset.loading="1";
  const next=()=>{_exPreloadBusy=false;v.dataset.loaded="1";delete v.dataset.loading;trimExVideoCache(cid);pumpExPreload()};
  const idle=window.requestIdleCallback||(fn=>setTimeout(fn,300));
  idle(()=>{
    v.addEventListener("canplay",next,{once:true});
    setTimeout(()=>{if(_exPreloadBusy)next()},7000); /* não trava a fila */
    v.src=src;v.load();
  },{timeout:1200});
}
/* Cutscene de ARTE da EX (só EX: quem ainda não tem vídeo, ou quando o
   vídeo falha; a ★★★ nunca passa por aqui — ver playRank3). Padrão
   Ìpọ̀ndá: close-up da arte, pausa dramática, só o nome da habilidade
   na tela E na voz (o orixá nunca fala o nome dele), partículas do
   elemento e corte em luz/explosão para o campo, com a fala terminando
   na explosão. Sem texto extra e sem vídeo. */
function playCinematic(cfg){
  return new Promise(resolve=>{
    const unit=cfg.unit,elem=ELEM[unit.cid]||{c:"#e6b85c",c2:"#fff3c4",kind:"spark"};
    const box=cfg.box,art=box.querySelector(cfg.artSel),name=box.querySelector(cfg.nameSel),
      rays=box.querySelector(".cs-rays"),prog=box.querySelector(".cs-prog i"),
      line=box.querySelector(".cs-line"),flash=box.querySelector(".cs-flash"),
      tint=box.querySelector(".cs-tint"),bars=box.querySelectorAll(".cs-bar"),
      cv=box.querySelector("canvas"),skip=box.querySelector("button");
    box.style.setProperty("--cs",elem.c);
    const c=unit.c,csSrc=csArtOf(c),bg=box.querySelector(".cs-bg");
    /* arte certa daquele orixá, inteira (contain): sem corte e sem outro
       personagem junto; o fundo é a mesma arte desfocada preenchendo a tela */
    art.style.cssText="background-image:url("+csSrc+");background-size:contain;background-position:50% 50%";
    if(bg)bg.style.backgroundImage="url("+csSrc+")";
    tint.style.background="radial-gradient(ellipse at 50% 88%,"+elem.c+"55,transparent 62%)";
    flash.style.background="radial-gradient(circle at 50% 55%,#ffffff 0%,"+elem.c2+" 34%,"+elem.c+" 62%,transparent 100%)";
    flash.style.opacity=0;
    name.textContent=cfg.title;
    document.body.classList.add("cs-on"); /* campo congela atrás da cutscene */
    box.classList.remove("hidden");
    const lite=fxMobile()||pcPerf();
    const dpr=lite?1:Math.min(window.devicePixelRatio||1,1.25);
    cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;
    cv.style.width=innerWidth+"px";cv.style.height=innerHeight+"px";
    const g=cv.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);
    const W=innerWidth,H=innerHeight,parts=[];
    const seeds=Array.from({length:lite?18:34},()=>({x:Math.random(),y:Math.random(),
      s:.5+Math.random()*1.3,a:rnd(0,6.283),p:Math.random()}));
    const dur=(cfg.dur/Math.max(animSpeed,0.01));
    let start=performance.now(),done=false,raf=0,burstDone=false;
    /* EX: a fala (só o nome da habilidade) é agendada pela duração do áudio
       para TERMINAR na explosão/flash (90% da cutscene), explodindo no dano */
    let voiceDone=false,boomDone=false;
    const voiceMs=cfg.ult?(EX_VOICE_DUR[unit.cid]||1.3)*1000/exVoiceRate():0;
    const voiceAtK=cfg.ult?clamp((dur*.84-voiceMs)/dur,.08,.80):2; /* fala termina ANTES do corte, durante a explosão */
    const ease=k=>1-Math.pow(1-k,3);
    const finish=()=>{
      if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(watchdog);
      if(cfg.ult&&!voiceDone){voiceDone=true;playExVoice(unit)}
      if(cfg.ult&&!boomDone){boomDone=true;sfx("ult")}
      box.classList.add("hidden");
      document.body.classList.remove("cs-on"); /* campo volta a animar no corte */
      restoreBattleView(); /* tela inteira de volta: topo e mão visíveis */
      /* limpeza da cutscene: nenhum resíduo dela fica sobre o campo */
      try{g.clearRect(0,0,W,H)}catch(e){}
      flash.style.opacity=0;art.style.opacity=0;
      if(rays)rays.style.opacity=0;
      fxClear();
      /* o corte em luz revela o campo: clarão pequeno no ator */
      if(cfg.ult)["enemyTeam","playerTeam"].forEach(id=>{const el=$(id);if(el)
        el.animate([{transform:"scale(1.035) translateY(-4px)"},{transform:"scale(1) translateY(0)"}],
          {duration:300,easing:"cubic-bezier(.22,1,.36,1)"})});
      const cc=unitCenter(unit);
      if(cc.w){spawnParticles(cc.x,cc.y,elem,14,52,false);impactRing(cc.x,cc.y,elem,3)}
      resolve();
    };
    const watchdog=setTimeout(finish,dur+1600); /* rede de segurança anti-travamento */
    skip.onclick=()=>{ /* pular vai direto para o corte em luz */
      const elapsed=performance.now()-start;
      if(elapsed<dur*.86)start=performance.now()-dur*.86;
    };
    const frame=now=>{
      if(done)return;
      const k=Math.min((now-start)/dur,1);
      if(cfg.ult&&!voiceDone&&k>=voiceAtK){voiceDone=true;playExVoice(unit)}
      if(cfg.ult&&!boomDone&&k>=.80){boomDone=true;sfx("ult")} /* explosão no burst/flash */
      /* ATO 1 (0–42%): close-up carregando, raios girando atrás.
         ATO 2 (42–100%): a arte recua no escuro e o elemento toma a tela. */
      const act2=cfg.ult?clamp((k-.42)/.16,0,1):clamp((k-.55)/.2,0,1);
      art.style.opacity=Math.min(k/.14,1)*(1-act2*.78);
      const sc=1+ease(k)*.06;
      art.style.transform="scale("+sc+")";
      if(rays){
        rays.style.opacity=(cfg.ult?.30:.20)*Math.min(k/.2,1)*(1-act2*.85);
        rays.style.transform="translate(-50%,-50%) rotate("+(k*150)+"deg) scale("+(0.92+k*.34)+")";
      }
      if(prog)prog.style.transform="scaleX("+k+")";
      bars.forEach(b=>b.style.transform="scaleY("+ease(Math.min(k/.16,1))+")");
      /* nome da habilidade entra com peso, linha dourada varre */
      const nk=clamp((k-.20)/.20,0,1),ne=ease(nk);
      name.style.opacity=nk;
      name.style.transform="translateY("+((1-ne)*34)+"px) scale("+(1.14-ne*.14)+")";
      line.style.opacity=nk;
      line.style.transform="scaleX("+ease(clamp((k-.26)/.24,0,1))+")";
      /* partículas do elemento subindo; explosão antes do corte */
      if(!calmMode()){
        if(k<.82&&parts.length<(lite?55:105))for(let i=0;i<(lite?1:2);i++)
          parts.push({x:rnd(0,W),y:H+rnd(0,30),vx:rnd(-16,16),vy:rnd(-190,-70),
            s:rnd(1.6,4.6),life:rnd(.9,1.8),max:1.8,col:Math.random()<.3?elem.c2:elem.c});
        if(k>=.80&&!burstDone){burstDone=true;
          for(let i=0;i<(lite?24:44);i++){const an=rnd(0,6.283),sp=rnd(90,460);
            parts.push({x:W/2,y:H*.52,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,
              s:rnd(2,5.4),life:rnd(.4,.9),max:.9,col:Math.random()<.35?"#ffffff":elem.c});}}
        g.clearRect(0,0,W,H);g.globalCompositeOperation="lighter";
        for(let i=parts.length-1;i>=0;i--){const p=parts[i];
          p.life-=1/60;if(p.life<=0){parts.splice(i,1);continue}
          p.x+=p.vx/60;p.y+=p.vy/60;p.vy-=26/60;
          g.globalAlpha=Math.min(1,p.life*1.8)*.9;
          const sz=p.s*8;g.drawImage(fxSprite(p.col),p.x-sz/2,p.y-sz/2,sz,sz);
        }
        g.globalAlpha=1;g.globalCompositeOperation="source-over";
      }
      /* ATO 2: espetáculo elemental em tela cheia (qualidade Gemini) */
      if(!calmMode()&&k>(cfg.ult?.40:.5)){
        const q=clamp((k-(cfg.ult?.42:.52))/(cfg.ult?.58:.48),0,1);
        const grand=!!cfg.ult,kind=elem.kind;
        g.save();
        if(q>.55&&q<.94)g.translate(Math.sin(q*90)*(grand?7:4),Math.cos(q*80)*(grand?5:3));
        /* céu do elemento */
        const sky=g.createLinearGradient(0,0,0,H);
        sky.addColorStop(0,elem.c+"59");sky.addColorStop(.55,elem.c+"2e");sky.addColorStop(1,"rgba(5,3,2,.55)");
        g.globalAlpha=Math.min(q*3,1)*.55;g.fillStyle=sky;g.fillRect(-12,-12,W+24,H+24);
        g.globalAlpha=1;g.globalCompositeOperation="lighter";g.lineCap="round";
        const ring=(cx,cy,rx,ry,col,lw,al)=>{
          g.globalAlpha=clamp(al,0,1);g.strokeStyle=col;g.lineWidth=lw;
          g.beginPath();g.ellipse(cx,cy,Math.max(rx,1),Math.max(ry,1),0,0,6.283);g.stroke();g.globalAlpha=1};
        if(kind==="bolt"){
          /* nuvens de tempestade + raios bifurcados em 3 tempos */
          [[.22,.13,120],[.52,.09,145],[.82,.14,115]].forEach(([fx,fy,r],i)=>{
            const cx=W*fx+Math.sin(q*4.7+i)*26,cy=H*fy;
            g.globalCompositeOperation="source-over";g.fillStyle="rgba(24,10,10,.94)";
            g.beginPath();
            g.arc(cx,cy,r*.46,0,6.283);g.arc(cx-r*.38,cy+r*.1,r*.34,0,6.283);
            g.arc(cx+r*.4,cy+r*.08,r*.36,0,6.283);g.arc(cx,cy-r*.2,r*.32,0,6.283);g.fill();
            g.globalCompositeOperation="lighter";
            g.globalAlpha=.3;g.fillStyle=elem.c;
            g.beginPath();g.ellipse(cx,cy+r*.24,r*.62,r*.15,0,0,6.283);g.fill();g.globalAlpha=1;
          });
          const bolt=(x1,y1,x2,y2,th,seed)=>{
            const pts=[[x1,y1]];
            for(let i=1;i<9;i++){const t=i/9;
              pts.push([x1+(x2-x1)*t+Math.sin(t*21+seed*7)*32,y1+(y2-y1)*t])}
            pts.push([x2,y2]);
            [[th*3.4,elem.c,.35],[th*1.9,"#fde047",.8],[th*.8,"#ffffff",1]].forEach(([lw,col,al])=>{
              g.globalAlpha=al;g.strokeStyle=col;g.lineWidth=lw;g.lineJoin="round";
              g.beginPath();pts.forEach((pt,i)=>i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1]));g.stroke();
            });
            g.globalAlpha=1;
          };
          if(q>.1&&q<.36)bolt(W*.3,H*.13,W*.26,H*.85,grand?10:6,1.2);
          if(grand&&q>.38&&q<.62)bolt(W*.72,H*.13,W*.68,H*.85,11,3.5);
          if(q>.62&&q<.94){bolt(W*.5,H*.09,W*.5,H*.87,grand?14:8,6.1);
            if(grand){bolt(W*.24,H*.13,W*.38,H*.85,7,2.4);bolt(W*.78,H*.13,W*.62,H*.85,7,4.8)}}
          if(q>.24){const ip=clamp((q-.24)/.76,0,1);
            ring(W/2,H*.84,W*(.08+ip*.6),26+ip*18,"#fde047",6,1-ip*.75)}
        }else if(kind==="wind"||kind==="straw"){
          /* tornado: funil girando atravessando a tela + fitas de vento */
          const cx=W*(.14+q*.74),layers=grand?17:9;
          for(let i=0;i<(grand?13:6);i++){
            const wy=H*(.13+i/(grand?13:6)*.78),wx=((q*2.8+i*.17)%1.4-.2)*W;
            g.globalAlpha=.6;g.strokeStyle=i%2?elem.c2:elem.c;g.lineWidth=4+(i%3)*2;
            g.beginPath();g.moveTo(wx-95,wy);g.quadraticCurveTo(wx,wy-20,wx+95,wy);g.stroke();
          }
          g.globalAlpha=1;
          for(let j=0;j<layers;j++){
            const t=j/(layers-1),y=H*(.13+t*.73);
            const rx=(grand?148:84)*(1-t*.72)+Math.sin(q*24+j*.9)*14;
            const ox=Math.sin(q*18+j*.7)*24*(1-t*.45);
            g.globalAlpha=.24;g.fillStyle=elem.c;
            g.beginPath();g.ellipse(cx+ox,y,Math.max(16,rx),18,-.07,0,6.283);g.fill();
            g.globalAlpha=.85;g.strokeStyle=j%3===0?"#ffffff":elem.c2;g.lineWidth=4;
            g.beginPath();g.ellipse(cx+ox,y,Math.max(16,rx),18,-.07,0,6.283);g.stroke();
          }
          g.globalAlpha=1;
          seeds.slice(0,grand?34:16).forEach((sd,i)=>{
            const an=q*15+sd.a,rad=(grand?132:76)*(1-sd.y*.65)+12;
            const lx=cx+Math.cos(an)*rad,ly=H*(.18+sd.y*.68);
            g.save();g.translate(lx,ly);g.rotate(an);g.fillStyle=i%2?elem.c2:elem.c;
            g.beginPath();g.ellipse(0,0,9*sd.s,4*sd.s,0,0,6.283);g.fill();g.restore();
          });
        }else if(kind==="water"||kind==="gold"||kind==="mud"){
          /* tsunami em camadas subindo + spray luminoso */
          const rise=Math.sin(clamp(q*1.12,0,1)*Math.PI);
          const wy=H*(.97-rise*(grand?.68:.42));
          [0,1,2].slice(0,grand?3:2).forEach(layer=>{
            g.globalAlpha=.82-layer*.13;g.fillStyle=layer===0?elem.c:(layer===1?elem.c2:elem.c);
            g.beginPath();g.moveTo(-12,H+12);
            for(let x=-12;x<=W+12;x+=16){
              const crest=Math.sin(x*.022+q*(layer%2?-15:12)+layer)*(grand?27:17);
              g.lineTo(x,wy+layer*(grand?37:27)+crest);
            }
            g.lineTo(W+12,H+12);g.closePath();g.fill();
            g.globalAlpha=.92;g.strokeStyle="#ffffff";g.lineWidth=grand?5.5:3.5;g.stroke();
          });
          g.globalAlpha=1;
          seeds.forEach((sd,i)=>{
            const bx=W*sd.x+Math.sin(q*6+sd.a)*20;
            const by=wy+(sd.y-.5)*H*.45-Math.abs(Math.sin(q*4+sd.a))*42;
            g.globalAlpha=.7;g.fillStyle=i%3?"#ffffff":elem.c2;
            g.beginPath();g.arc(bx,by,(grand?4.4:3)*sd.s,0,6.283);g.fill();
          });
          g.globalAlpha=1;
          if(q>.35){const sp=clamp((q-.35)/.65,0,1);
            ring(W/2,H*.54,sp*Math.min(W,H)*.62,sp*Math.min(W,H)*.54,"#ffffff",6,1-sp*.55)}
        }else if(kind==="arrow"){
          /* barragem de flechas de luz */
          const count=grand?10:4;
          for(let i=0;i<count;i++){
            const ap=q*1.9-i*(grand?.065:.14);
            if(ap<0||ap>1.08)continue;
            const x1=W*.06,y1=H*(.22+(i%5)*.14),x2=W*.95,y2=H*(.7-(i%4)*.14);
            const ax=x1+(x2-x1)*clamp(ap,0,1),ay=y1+(y2-y1)*clamp(ap,0,1);
            const an=Math.atan2(y2-y1,x2-x1);
            g.save();g.translate(ax,ay);g.rotate(an);
            g.globalAlpha=.5;g.strokeStyle=elem.c;g.lineWidth=13;
            g.beginPath();g.moveTo(-120,0);g.lineTo(0,0);g.stroke();
            g.globalAlpha=1;g.strokeStyle="#fde68a";g.lineWidth=4.2;
            g.beginPath();g.moveTo(-64,0);g.lineTo(16,0);g.stroke();
            g.fillStyle="#f8fafc";
            g.beginPath();g.moveTo(36,0);g.lineTo(10,-10);g.lineTo(14,0);g.lineTo(10,10);g.closePath();g.fill();
            g.fillStyle=elem.c;
            g.beginPath();g.moveTo(-64,0);g.lineTo(-80,-9);g.lineTo(-56,0);g.lineTo(-80,9);g.closePath();g.fill();
            g.restore();
            if(ap>.8){const bp=(ap-.8)/.28;ring(x2,y2,bp*(grand?80:44),bp*(grand?80:44),elem.c2,5,1-bp)}
          }
        }else if(kind==="slash"){
          /* combo de cortes em arco atravessando a tela */
          const arc=(prog,x1,y1,x2,y2,curve,col,wid)=>{
            const e=clamp(prog,0,1);if(e<=.01)return;
            const mx=(x1+x2)/2+curve,my=(y1+y2)/2-curve*.4;
            const qx=(1-e)*(1-e)*x1+2*(1-e)*e*mx+e*e*x2;
            const qy=(1-e)*(1-e)*y1+2*(1-e)*e*my+e*e*y2;
            [[wid*1.45,col,.4],[wid*.72,col,.85],[Math.max(3,wid*.24),"#ffffff",1]].forEach(([lw,c2,al])=>{
              g.globalAlpha=al;g.strokeStyle=c2;g.lineWidth=lw;
              g.beginPath();g.moveTo(x1,y1);g.quadraticCurveTo(mx,my,qx,qy);g.stroke();
            });
            g.globalAlpha=1;
          };
          arc(q*2.5,W*.05,H*.15,W*.95,H*.77,-55,elem.c,grand?32:19);
          arc((q-.22)*2.6,W*.95,H*.17,W*.05,H*.79,55,elem.c2,grand?32:19);
          if(grand)arc((q-.44)*2.8,W*.04,H*.5,W*.96,H*.47,-35,"#fb923c",38);
          seeds.slice(0,grand?34:16).forEach((sd,i)=>{
            const sp=(q*1.6+sd.p)%1;
            g.globalAlpha=1-sp;g.fillStyle=i%2?"#fef08a":elem.c;
            g.beginPath();
            g.arc(W/2+Math.cos(sd.a)*sp*W*.52,H*.5+Math.sin(sd.a)*sp*H*.42,(grand?4:2.6)*sd.s,0,6.283);
            g.fill();
          });
          g.globalAlpha=1;
        }else if(kind==="leaf"){
          /* copa sagrada: folhas caindo em espiral + vaga-lumes */
          seeds.forEach((sd,i)=>{
            const fall=(q*1.25+sd.p)%1;
            const lx=W*sd.x+Math.sin(q*7+sd.a)*44,ly=-20+fall*(H+40);
            g.save();g.translate(lx,ly);g.rotate(q*6+sd.a);
            g.globalAlpha=.92;g.fillStyle=i%2?elem.c2:elem.c;
            g.beginPath();g.ellipse(0,0,(grand?13:9)*sd.s,(grand?6:4.4)*sd.s,0,0,6.283);g.fill();
            g.restore();
          });
          g.globalAlpha=1;
          if(q>.3){const sp=clamp((q-.3)/.7,0,1);
            ring(W/2,H*.55,sp*Math.min(W,H)*.6,sp*Math.min(W,H)*.5,elem.c2,6,1-sp*.5)}
        }else if(kind==="rainbow"){
          RAINBOW.forEach((c,i)=>{
            g.globalAlpha=Math.sin(Math.min(q*1.15,1)*Math.PI)*.9;
            g.strokeStyle=c;g.lineWidth=grand?9:6;
            g.beginPath();
            g.arc(W/2,H*.86,W*.56-i*10,Math.PI,Math.PI+Math.PI*Math.min(1,q*1.5));
            g.stroke();
          });
          g.globalAlpha=1;
        }else{
          /* fogo/luz/névoa/estrela: erupção radial + anéis de choque */
          seeds.forEach((sd,i)=>{
            const sp=(q*1.7+sd.p)%1;
            const ex=W/2+Math.cos(sd.a)*sp*W*.54;
            const ey=H*.56+Math.sin(sd.a)*sp*H*.46-(kind==="fire"?sp*H*.22:0);
            g.globalAlpha=1-sp;g.fillStyle=i%3===0?"#ffffff":(i%2?elem.c2:elem.c);
            const sz=(grand?15:10)*sd.s*(1-sp*.5);
            g.drawImage(fxSprite(g.fillStyle),ex-sz,ey-sz,sz*2,sz*2);
          });
          g.globalAlpha=1;
          [0,.18,.36].forEach((off,i)=>{
            const sp=clamp((q-off)/.64,0,1);if(sp<=0)return;
            ring(W/2,H*.56,sp*Math.min(W,H)*(.42+i*.14),sp*Math.min(W,H)*(.36+i*.12),
              i%2?elem.c2:elem.c,grand?7:4.5,1-sp*.8);
          });
          if(kind==="mist"){
            g.globalAlpha=Math.sin(Math.min(q*1.1,1)*Math.PI)*.4;g.fillStyle=elem.c;
            g.beginPath();g.ellipse(W/2,H*.55,W*.52,H*.3,0,0,6.283);g.fill();g.globalAlpha=1;
          }
        }
        /* flash do clímax */
        if(q>.6&&q<.72){g.globalAlpha=.5*(1-Math.abs(q-.66)/.06);
          g.fillStyle="#ffffff";g.fillRect(-12,-12,W+24,H+24);g.globalAlpha=1}
        g.restore();g.globalCompositeOperation="source-over";
      }
      /* corte em luz/explosão */
      flash.style.opacity=k<.86?0:ease(clamp((k-.86)/.12,0,1));
      if(k>=1){finish();return}
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
  });
}
/* ★★★ (nível 3): animação CURTINHA de corte — imagem de perfil do
   personagem + nome da habilidade numa faixa diagonal, campo visível
   atrás. PADRÃO (2026-12-26): vídeo de cutscene é SÓ da EX; a ★★★
   nunca toca o vídeo da EX nem a tela cheia cinematográfica, para
   nenhum dos 38. Aliado entra da esquerda e sai pela direita;
   inimigo entra da direita e sai pela esquerda. Sem voz. */
function playRank3(unit,skillName){
  if(skipCutscenes)return Promise.resolve(); /* pular ligado: entra direto no efeito */
  return new Promise(resolve=>{
    const box=$("rank3"),band=box.querySelector(".r3-band"),
      portrait=box.querySelector(".r3-portrait"),text=box.querySelector(".r3-text"),
      who=box.querySelector(".r3-who"),skill=box.querySelector(".r3-skill"),
      dim=box.querySelector(".r3-dim"),skip=$("r3Skip");
    const c=unit.c,elem=ELEM[unit.cid]||{c:"#e6b85c",c2:"#fff3c4"};
    const fromRight=unit.side==="enemy";
    box.style.setProperty("--r3",elem.c);
    box.classList.toggle("from-right",fromRight);
    /* imagem de perfil: arte individual do personagem, enquadrada no
       rosto (mesmo enquadramento da seleção/cartas) */
    portrait.style.backgroundImage="url("+csArtOf(c)+")";
    portrait.style.backgroundPosition=SEL_POS[c.id]||c.artPos||"50% 14%";
    who.textContent=c.name+" · Habilidade nível 3";
    skill.textContent=skillName;
    box.setAttribute("aria-label",c.name+", habilidade nível 3: "+skillName);
    box.classList.remove("hidden");
    sfx("rank3");
    const calm=calmMode()||window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur=(calm?620:880)/Math.max(animSpeed,0.01); /* curtinha: ~1,15s no Normal */
    const dir=fromRight?1:-1,anims=[];
    const run=(el,frames)=>{const a=el.animate(frames,{duration:dur,fill:"forwards"});
      anims.push(a);return a};
    run(dim,[{opacity:0,offset:0},{opacity:1,offset:.16},{opacity:1,offset:.82},
      {opacity:0,offset:1}]);
    if(calm){
      run(band,[{opacity:0,transform:"scale(.985)",offset:0},
        {opacity:1,transform:"scale(1)",offset:.22},
        {opacity:1,transform:"scale(1)",offset:.8},
        {opacity:0,transform:"scale(.995)",offset:1}]);
    }else{
      run(band,[{transform:"translateX("+(dir*108)+"%)",offset:0},
        {transform:"translateX(0)",offset:.24,easing:"cubic-bezier(.16,1,.3,1)"},
        {transform:"translateX(0)",offset:.8},
        {transform:"translateX("+(-dir*108)+"%)",offset:1,
         easing:"cubic-bezier(.55,0,.85,.4)"}]);
      run(portrait,[{transform:"scale(1.14)",offset:0},
        {transform:"scale(1)",offset:.8},{transform:"scale(1)",offset:1}]);
      run(text,[{opacity:0,transform:"translateX("+(dir*30)+"px)",offset:0},
        {opacity:0,transform:"translateX("+(dir*30)+"px)",offset:.14},
        {opacity:1,transform:"translateX(0)",offset:.34,
         easing:"cubic-bezier(.16,1,.3,1)"},
        {opacity:1,transform:"translateX(0)",offset:1}]);
    }
    let done=false;
    const finish=()=>{
      if(done)return;done=true;clearTimeout(watchdog);
      anims.forEach(a=>{try{a.cancel()}catch(e){}});
      box.classList.add("hidden");box.classList.remove("from-right");
      box.onclick=null;if(skip)skip.onclick=null;
      try{if(document.activeElement&&document.activeElement.blur)
        document.activeElement.blur()}catch(e){}
      resolve();
    };
    const watchdog=setTimeout(finish,dur+500); /* nunca prende a batalha */
    anims[1].onfinish=finish; /* a faixa manda no tempo */
    box.onclick=finish; /* tocar pula a animação curtinha */
    if(skip)skip.onclick=e=>{e.stopPropagation();finish()};
  });
}
/* Volta da cutscene EX (vídeo ou arte): restaura a tela do campo.
   Tira o foco do botão de pular (o foco fazia o navegador rolar a
   página para "mostrar" o botão e a tela voltava cortada), zera a
   rolagem e força um repaint da batalha — no Android, ao remover a
   camada do vídeo em tela cheia, a viewport às vezes volta com a
   altura antiga e o layout só se corrige num próximo resize. */
function restoreBattleView(){
  try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}catch(e){}
  window.scrollTo(0,0);
  requestAnimationFrame(()=>{
    window.scrollTo(0,0);
    const bs=$("battleScreen");
    if(bs&&!bs.classList.contains("hidden")){
      bs.style.transform="translateZ(0)"; /* repaint pós-vídeo */
      requestAnimationFrame(()=>{bs.style.transform="";window.scrollTo(0,0)});
    }
  });
  setTimeout(()=>window.scrollTo(0,0),160); /* barra do aparelho voltando */
}
window.addEventListener("resize",()=>{
  const bs=$("battleScreen");
  if(bs&&!bs.classList.contains("hidden")&&!document.body.classList.contains("cs-on"))
    window.scrollTo(0,0);
});
/* tocar em pular não pode focar o botão (foco = rolagem da página) */
["csSkip","r3Skip","btnSkipAnim"].forEach(id=>{
  const b=$(id);if(b)b.addEventListener("pointerdown",e=>e.preventDefault());
});
function playCutscene(unit,skillName){
  /* pular ligado: nenhuma cutscene EX toca (vídeo ou arte) e
     nenhuma voz entra — quem chamou segue direto para o dano */
  if(skipCutscenes)return Promise.resolve();
  const src=exVideoOf(unit.cid);
  if(src)return playVideoCutscene(unit,skillName,src);
  return playCinematic({unit:unit,title:skillName,box:$("cutscene"),
    artSel:".cs-art",nameSel:".cs-name .what",dur:2620,ult:true});
}
/* EX em vídeo (padrão fixo): vídeo refeito do ORIGINAL enviado, só
   cortado do início parado até o pico da explosão, 540×960, 24fps, COM
   a faixa de áudio original (AAC) — a voz já está no momento exato da
   fala, então NÃO entra voz de IA por cima. Cutscene no padrão longo
   (arquivo de 7,5s ou mais; as atuais têm 7,7s–8,9s) toca INTEIRA
   com playbackRate calculado = duração/5,5 (≈1,40×–1,62×): o
   playbackRate acelera vídeo e áudio embutido juntos, na mesma faixa
   e com preservesPitch, então nada sai de sincronia nem muda o tom
   da voz — ela fica 5,5s na tela, com trava de segurança de 6,5s
   após começar a tocar para nunca prender a tela. Arquivo mais
   curto mantém o original (1,0×; EX rápido/acelerar, escolha do
   jogador, toca a 2,0× também nas longas). Inteiro na
   tela (contain, sem corte) com o nome da habilidade por cima, flash
   branco/cor do orixá nos últimos 0,34s, corta para o campo e o
   dano/efeito entra logo em seguida. Botão ⏩ pula.
   O som do vídeo respeita o botão Som. Se o vídeo falhar (arquivo,
   rede, aparelho), cai na cutscene de arte. No corte, efeito limpo:
   clarão pequeno no ator e tremida leve do campo. */
function playVideoCutscene(unit,skillName,src){
  return new Promise(resolve=>{
    const box=$("cutscene"),vid=$("csVideo"),name=box.querySelector(".cs-name .what"),
      line=box.querySelector(".cs-line"),flash=box.querySelector(".cs-flash"),
      prog=box.querySelector(".cs-prog i"),skip=$("csSkip"),
      elem=ELEM[unit.cid]||{c:"#e6b85c",c2:"#fff3c4",kind:"spark"};
    box.style.setProperty("--cs",elem.c);
    flash.style.background="radial-gradient(circle at 50% 55%,#ffffff 0%,"+elem.c2+" 34%,"+elem.c+" 62%,transparent 100%)";
    flash.style.opacity=0;
    /* fundo = arte do orixá desfocada: preenche as sobras do contain
       (vídeo inteiro, sem corte) e cobre o instante de carregamento */
    const bg=box.querySelector(".cs-bg");
    if(bg)bg.style.backgroundImage="url("+csArtOf(unit.c)+")";
    vid.classList.remove("ready");
    name.textContent=skillName;name.style.opacity=1;name.style.transform="none";
    line.style.opacity=1;line.style.transform="scaleX(1)";
    if(prog)prog.style.transform="scaleX(0)";
    let done=false,started=false,raf=0,watchdog=0,loadTimer=0,retried=0,audioBlocked=false,lastT=0,lastAdvance=0,stalls=0,
      playPending=false,unmuteTimer=0,unmuteAt=0,tryUnmute=null;
    /* rede e CPU só do vídeo que vai tocar: cancela aquecimento em voo */
    if(_exWarmAbort){try{_exWarmAbort.abort()}catch(e){}}
    _csUnlockBusy=false;
    stopExVoice(); /* vídeo tem voz própria: nenhuma voz de IA por cima */
    const cleanup=()=>{
      document.body.classList.remove("cs-on");
      cancelAnimationFrame(raf);clearTimeout(watchdog);clearTimeout(loadTimer);clearTimeout(unmuteTimer);
      if(_csUnmute&&_csUnmute===tryUnmute)_csUnmute=null;
      vid.onended=vid.onerror=vid.onloadedmetadata=vid.onloadeddata=vid.oncanplay=vid.onplaying=vid.ontimeupdate=vid.onratechange=vid.onpause=vid.onwaiting=null;
      vid.classList.remove("ready");
      /* mantém o src primado: repetir a mesma EX toca na hora, sem
         baixar/decodificar de novo (era parte do travamento) */
      try{vid.pause();vid.currentTime=0;vid.playbackRate=1;vid.defaultPlaybackRate=1;
        vid.muted=true;vid.volume=0;vid.setAttribute("muted","")}catch(e){}
      vid.classList.add("hidden");box.classList.remove("video-mode");
    };
    const fallback=()=>{ /* vídeo não rolou: arte cinematográfica, sem travar */
      if(done)return;done=true;cleanup();box.classList.add("hidden");
      playCinematic({unit:unit,title:skillName,box:box,
        artSel:".cs-art",nameSel:".cs-name .what",dur:2620,ult:true}).then(resolve);
    };
    const finish=()=>{
      if(done)return;done=true;
      flash.style.opacity=1; /* corte em luz para o campo, no pico da explosão
        do próprio vídeo (sem voz de IA e sem explosão sintética por cima) */
      setTimeout(()=>{
        cleanup();box.classList.add("hidden");flash.style.opacity=0;
        restoreBattleView(); /* pós-vídeo EX: sem corte no topo nem na mão */
        fxClear();
        /* corte limpo: clarão pequeno no ator + tremida leve */
        ["enemyTeam","playerTeam"].forEach(id=>{const el=$(id);if(el)
          el.animate([{transform:"scale(1.035) translateY(-4px)"},{transform:"scale(1) translateY(0)"}],
            {duration:300,easing:"cubic-bezier(.22,1,.36,1)"})});
        const cc=unitCenter(unit);
        if(cc.w){spawnParticles(cc.x,cc.y,elem,16,54,false);
          impactRing(cc.x,cc.y,elem,3)}
        resolve();
      },150);
    };
    /* som ORIGINAL do vídeo (voz no momento exato), respeitando o botão
       Som: ligado = vídeo com som; desligado = mutado. Se o aparelho
       bloquear o autoplay com som, tenta de novo mutado para o vídeo
       rodar mesmo assim (nunca cai na arte por causa do áudio). */
    const applySound=()=>{
      const on=(typeof soundOn==="undefined"||soundOn)&&!audioBlocked;
      vid.muted=!on;vid.defaultMuted=!on;vid.volume=on?1:0;
      if(on)vid.removeAttribute("muted");else vid.setAttribute("muted","");
    };
    applySound();
    /* começou mutada só por bloqueio de autoplay com som: tenta desmutar
       ~250ms depois de tocar e de novo a cada gesto do jogador (callback
       global limpo no cleanup). Com o botão Som desligado, nunca desmuta.
       Se desmutar pausar o vídeo (política do aparelho), volta a mutar e
       dá play — a cutscene nunca congela por causa do áudio. */
    tryUnmute=()=>{
      if(done||!audioBlocked||(typeof soundOn!=="undefined"&&!soundOn))return;
      audioBlocked=false;unmuteAt=performance.now();applySound();
      if(started&&vid.paused&&!vid.ended){
        const pr=vid.play();
        if(pr&&pr.catch)pr.catch(()=>{if(!done){audioBlocked=true;applySound();
          const p2=vid.play();if(p2&&p2.catch)p2.catch(()=>{})}});
      }
    };
    _csUnmute=tryUnmute;
    vid.onpause=()=>{
      if(done||!started||vid.ended||audioBlocked)return;
      if(performance.now()-unmuteAt>1200)return; /* pausa que não veio do desmutar */
      audioBlocked=true;applySound(); /* remuta e retoma; próximo gesto tenta de novo */
      const pr=vid.play();if(pr&&pr.catch)pr.catch(()=>{});
    };
    vid.playsInline=true;vid.preload="auto";
    vid.setAttribute("playsinline","");
    vid.setAttribute("webkit-playsinline","");
    vid.setAttribute("disablepictureinpicture","");
    /* tom da voz preservado ao acelerar; vídeo e áudio embutido andam
       juntos no mesmo playbackRate, sem dessincronizar */
    try{vid.preservesPitch=true;vid.webkitPreservesPitch=true;
      vid.mozPreservesPitch=true}catch(e){}
    let rate=skipBoost?2.0:1.0;
    const applyRate=()=>{
      /* padrão longo (7,5s+): playbackRate = duração/5,5, para a
         cutscene completa (vídeo + áudio embutido juntos) durar
         5,5s na tela. Mais curta: fica no original acima. EX
         rápido/acelerar (escolha do jogador) mantém 2,0×. Só
         decide com os metadados deste arquivo já lidos
         (readyState>=1). */
      if(vid.readyState>=1&&vid.duration&&isFinite(vid.duration)&&vid.duration>=7.5)
        rate=skipBoost?2.0:vid.duration/5.5;
      try{vid.preservesPitch=true;vid.webkitPreservesPitch=true;
        vid.mozPreservesPitch=true}catch(e){}
      try{vid.defaultPlaybackRate=rate;
        if(Math.abs(vid.playbackRate-rate)>0.01)vid.playbackRate=rate}catch(e){}};
    /* se o navegador zerar a velocidade ao carregar/tocar, reaplica */
    vid.onratechange=()=>{if(!done)applyRate()};
    /* se a pré-carga já preparou ESTE arquivo no #csVideo, reaproveita:
       nada de baixar/decodificar de novo na hora da EX */
    const primed=vid.dataset.primed===src&&vid.readyState>=2;
    if(!primed){vid.dataset.primed=src;vid.src=src;vid.load()}
    else{try{vid.currentTime=0}catch(e){}}
    document.body.classList.add("cs-on"); /* campo congela atrás do vídeo */
    box.classList.add("video-mode");box.classList.remove("hidden");
    vid.classList.remove("hidden");
    /* fallback SÓ se o vídeo falhar de verdade: 7s sem nenhum frame
       (antes eram 1,6s — no 4G o arquivo de 2MB nem chegava ao primeiro
       frame e a arte assumia sempre; parecia que o vídeo não existia).
       Enquanto carrega, a arte desfocada + nome da habilidade cobrem. */
    loadTimer=setTimeout(()=>{if(!started)fallback()},7000);
    const markStarted=()=>{
      if(started)return;started=true;clearTimeout(loadTimer);lastT=vid.currentTime;lastAdvance=performance.now();
      if(audioBlocked)unmuteTimer=setTimeout(()=>{if(tryUnmute)tryUnmute()},250);
      vid.classList.add("ready");applyRate();
      /* watchdog só depois que tocou: duração/velocidade + folga;
         na longa (5,5s na tela pelo playbackRate calculado), trava
         de segurança de 6,5s para nunca prender a tela mesmo se o
         navegador engasgar */
      const longFast=vid.duration&&isFinite(vid.duration)&&vid.duration>=7.5;
      const durMs=longFast?6500:
        (vid.duration&&isFinite(vid.duration)?vid.duration/rate*1000:4500)+2800;
      clearTimeout(watchdog);watchdog=setTimeout(finish,durMs);
    };
    vid.onloadedmetadata=applyRate;
    vid.onloadeddata=()=>{vid.classList.add("ready");applyRate()};
    vid.oncanplay=()=>{vid.classList.add("ready");applyRate();
      if(!started&&vid.paused)tryPlay()};
    vid.onplaying=()=>{markStarted();applySound()}; /* som original garantido ao começar */
    vid.onwaiting=()=>{lastAdvance=performance.now()}; /* buffering de rede não é congelamento */
    vid.onerror=()=>{if(!started)fallback();else finish()};
    vid.onended=finish;
    skip.onclick=()=>finish();
    const tryPlay=()=>{
      if(done||started||playPending)return;
      applySound();applyRate();playPending=true;
