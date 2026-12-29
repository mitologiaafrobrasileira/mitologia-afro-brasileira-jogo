
"use strict";
/* ===== BETA FECHADO: TODOS LIBERADOS (decisão do Jeferson, 2026-12-26) =====
   Enquanto o beta durar, todos os 38 personagens vêm com 1 cópia
   liberada para todo mundo: conta nova já nasce completa e conta
   existente ganha os que faltam ao abrir, sem perder moedas,
   progresso, dupes, fragmentos nem upgrades. Summon, baús e correio
   continuam valendo: cópia que sair vira dupe (ou conversão, com a
   EX no máximo). A cópia concedida pelo beta fica marcada no save
   (betaCopy): PARA DESLIGAR no lançamento, trocar true por false
   aqui embaixo e republicar — volta a coleção trancada da Fase 3
   (16 padrão liberados; exclusivo pelo summon/campanha/baú), quem
   só tinha a cópia do beta volta a ficar trancado, e quem conquistou
   de verdade (dupe, upgrade, fragmento, chefão vencido) mantém. */
const BETA_TODOS_LIBERADOS=true;
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a); /* só visual/FX: nunca decide combate no PvP */
/* RNG de combate separado: no PvP ele é semeado (mão e resolução), para os
   dois aparelhos calcularem a mesma partida. FX continua em Math.random e
   não consome a sequência do combate. */
let combatRng=null;
const rand01=()=>combatRng?combatRng():Math.random();
function makeSeededRng(seed){
  let a=seed>>>0;
  return function(){
    a|=0;a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return((t^t>>>14)>>>0)/4294967296;
  };
}
const ri=(a,b)=>a+Math.floor(rand01()*(b-a+1));
const chance=p=>rand01()*100<p;
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand01()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* Velocidade da batalha (pedido do Jeferson: estava rápida demais).
   Normal já é mais lento que o ritmo antigo (1); Lento p/ acompanhar cada
   golpe; Rápido p/ quem quer acelerar. O botão ⏩ durante a execução é um
   empurrão temporário por cima da velocidade escolhida (vale no AUTO). */
const SPEED_FACTOR={lento:.52,normal:.76,rapido:1.3};
const SPEED_LABEL={lento:"Calmo",normal:"Normal",rapido:"Ágil"};
const SPEED_ICON={lento:"🐢",normal:"⏱",rapido:"🐇"};
let speedMode="normal",skipBoost=false;
let animSpeed=SPEED_FACTOR.normal;
function applySpeed(){animSpeed=SPEED_FACTOR[speedMode]*(skipBoost?2.6:1)}
function setSpeed(mode){
  if(!SPEED_FACTOR[mode])return;
  speedMode=mode;applySpeed();
  document.querySelectorAll(".speed-btn").forEach(b=>{
    const on=b.dataset.speed===mode;
    b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)});
  document.body.classList.toggle("calm",mode==="lento"); /* Calmo: ritmo lento + efeitos suaves */
  const bs=$("btnSpeed");
  if(bs){const lbl=bs.querySelector(".rail-lbl"),ico=bs.querySelector(".rail-ico");
    if(lbl)lbl.textContent=SPEED_LABEL[mode];else bs.textContent=SPEED_LABEL[mode];
    if(ico)ico.textContent=SPEED_ICON[mode];
    bs.classList.toggle("on",mode==="rapido");
    bs.setAttribute("aria-label","Velocidade da batalha: "+SPEED_LABEL[mode]+". Toque para mudar")}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms/animSpeed));
const fx=(k,v,t,ch,on,src)=>({k,v:v||0,t:t||1,ch:ch==null?100:ch,on:on||"e",src:src||null});

/* ===== Dados da grade de balanceamento de Jeferson (tabela completa) =====
   d=dano %ATQ · t=nº de inimigos (1=escolhe o alvo, "all"=todos) · h=cura %HP máx
   ht=nº de aliados curados · s=escudo %HP máx · st=nº de aliados com escudo
   orb=orbes removidos dos alvos · orbA=orbes dados aos aliados · cleanse=limpa debuffs */
const CHARS=[
{id:"esu",name:"Èṣù",role:"Ataque / Controle",hp:950,atk:105,def:12,color:"#d64541",sheet:1,pos:"3% 3%",art:"assets/art-esu-v56.webp",back:"assets/art-esu-v56.webp",artPos:"50% 14%",
 passive:"Senhor dos Caminhos: aliados com +10% de ATQ enquanto Èṣù estiver vivo; quando um inimigo enche os 5 orbes, ele perde 1 orbe (1x por batalha).",
 h1:{name:"Encruzilhada",desc:"Dano em 1 inimigo e rouba orbes de Axé dele; no ★★★ também confunde.",ranks:[
  {d:205,t:1,steal:1},{d:255,t:1,steal:1,fx:fx("defDown",15,2)},{d:305,t:1,steal:2,fx:fx("defDown",20,2),fx2:fx("confuse",40,1,40)}]},
 ult:{name:"Caminhos Cruzados",desc:"Dano em todos, embaralha os buffs dos inimigos entre eles e +1 orbe para 2 aliados.",d:285,t:"all",shuffleBuffs:1,orbTopAmt:1}},
{id:"ogun",name:"Ògún",role:"Dano / suporte dos guerreiros",hp:1250,atk:95,def:28,color:"#3f7fbf",sheet:1,pos:"97% 3%",art:"assets/art-ogun-v56.webp",back:"assets/art-ogun-v56.webp",artPos:"50% 14%",
 passive:"Ferreiro dos Guerreiros: guerreiros aliados (Ògún, Ògúnjá, Ṣàngó e Ọya e suas variantes, Ọba, AYRÁ INTILÉ, Oxoguian e Jagun) ganham +10% de ATQ e recebem 8% menos dano enquanto Ògún estiver vivo; quando um guerreiro aliado é atingido, Ògún ganha +1 orbe de Axé.",
 h1:{name:"Corte que Abre Estrada",desc:"Dano em 2 inimigos e DEF deles −10% por 2 turnos (acumula até 3x); no ★★ os guerreiros aliados ganham escudo de 7%; no ★★★ quebra os escudos dos alvos e o ATQ dos guerreiros aliados sobe +15% por 2 turnos.",ranks:[
  {d:165,t:2,fx:fx("defDown",10,2)},{d:210,t:2,warriorShield:7,fx:fx("defDown",10,2)},{d:255,t:2,breakShield:1,fx:fx("defDown",10,2),fx2:fx("atkUp",15,2,100,"warriors")}]},
 ult:{name:"Escudo da Forja",desc:"Dano em 2 inimigos, escudo de 12% nos guerreiros aliados e o próximo ataque deles causa +30% de dano.",d:300,t:2,warriorShield:12,warriorNextDmg:30}},
{id:"oxossi",name:"Ọ̀ṣọ́ọ̀sì",role:"Dano preciso",hp:950,atk:120,def:12,color:"#2fb3a6",sheet:1,pos:"3% 97%",art:"assets/oxossi-v56.webp",back:"assets/oxossi-v56.webp",artPos:"50% 8%",
 passive:"Olho do Caçador: +25% de crítico contra inimigo com escudo ou marcado; o time todo ganha +10% de crítico. O crítico dele causa 160% de dano e a mira acumula: cada ataque dele que não crita dá +15% de chance de crítico no próximo, até critar.",
 h1:{name:"Flecha Certeira",desc:"Dano em 1 inimigo; crítico garantido se o alvo tiver escudo ou marca; no ★★★ atravessa e atinge quem está atrás com 50% do dano.",ranks:[
  {d:235,t:1,critVsShieldMark:1},{d:295,t:1,critVsShieldMark:1,fx:fx("mark",20,2)},{d:355,t:1,critVsShieldMark:1,pierce:50,fx:fx("mark",25,2)}]},
 ult:{name:"Caçada Perfeita",desc:"Dano em 3 inimigos, crítico garantido nos marcados e marca todos por 2 turnos.",d:350,t:3,critVsMark:1,fx:fx("mark",25,2)}},
{id:"osanyin",tags:["Família Unjí"],name:"Ọ̀sányìn",role:"Suporte",hp:950,atk:75,def:14,color:"#58b368",sheet:1,pos:"97% 97%",art:"assets/art-osanyin-v56.webp",back:"assets/art-osanyin-v56.webp",artPos:"50% 10%",
 passive:"Folha que Cura: quem ele cura ganha DEF +20% por 2 turnos e +1 orbe; levanta 1 aliado caído, 1x por batalha, limpando os debuffs da equipe ao levantar (revive comum: volta com 20% do HP, 25% se for raridade alta, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não levanta quem caiu por Morte nem com Não Levanta).",
 h1:{name:"Folha Certa",desc:"Cura e limpa debuffs; no ★★★ rouba 1 orbe do inimigo com mais orbes e remove 1 Morte dos aliados curados.",ranks:[
  {h:26,ht:1,cleanseN:1,orbAlly:1},{h:30,ht:2,cleanseN:2,s:10,st:2},{h:34,ht:2,cleanseN:99,s:12,st:2,stealRichest:1,removeDeathTargets:1,fx:fx("regen",6,2,100,"a")}]},
 ult:{name:"Banho de Folhas",desc:"Cura a equipe, limpa todos os debuffs, remove 1 Morte de cada aliado, cura contínua, +1 orbe para todos e levanta 1 caído (revive comum: 20% do HP, 25% se for raridade alta, 1x por batalha, sem escudo, sem orbes e com Fraqueza do Retorno).",h:20,ht:"all",cleanseAlliesN:99,removeDeathAllies:1,orbA:1,reviveDead:20,reviveMax:1,fx:fx("regen",7,2,100,"a")}},
{id:"obaluaye",tags:["Família Unjí"],name:"Ọbalúayé",role:"Suporte / Controle",hp:1050,atk:80,def:18,color:"#c9a24b",sheet:2,pos:"3% 3%",art:"assets/art-obaluaye-v56.webp",back:"assets/art-obaluaye-v56.webp",artPos:"50% 14%",
 passive:"Debuffs nos aliados duram −1 turno; a cada 2 turnos aplica doença (5%) nos inimigos; regenera 3% por turno; levanta 1x por batalha com 20% do HP (25% se for raridade alta), sem escudo, sem orbes e com Fraqueza do Retorno (−20% de ATQ por 2 turnos); não levanta se cair por Morte nem com Não Levanta; inimigo com 2+ acúmulos de doença tem 15% de chance de ganhar 1 Morte por turno.",
 h1:{name:"Palha que Limpa",desc:"Golpeia inimigos, cura 1 aliado e tem chance de aplicar Morte em cada alvo.",ranks:[
  {d:135,t:1,h:20,ht:1,death:10},{d:170,t:1,h:23,ht:1,cleanseN:99,death:15,fx:fx("disease",4,3)},{d:205,t:2,h:25,ht:1,death:20,fx:fx("disease",4,3),fx2:fx("immune",0,1,100,"a")}]},
 ult:{name:"Doença que Ensina",desc:"Dano em todos, 2 acúmulos de doença, ATQ inimigo −15%, cura inimiga −50% e 25% de Morte em cada inimigo.",d:270,t:"all",death:25,fx:fx("disease",4,3),fx2:fx("disease",4,3),fx3:fx("atkDown",15,2),fx4:fx("healDown",50,2)}},
{id:"oxumare",tags:["Família Unjí"],name:"Òṣùmàrè",role:"Ataque / Controle",hp:1000,atk:100,def:15,color:"#e3b34c",sheet:2,pos:"97% 3%",art:"assets/art-oxumare-v56.webp",back:"assets/art-oxumare-v56.webp",artPos:"50% 14%",
 passive:"Ciclo da Serpente: alterna a cada rodada — numa ganha +20% de dano, na outra os ataques dele reduzem o ATQ inimigo em 15%. Ao fundir uma carta dele, +1 orbe extra.",
 h1:{name:"Bote do Arco-Íris",desc:"Dano e veneno; no ★★ e ★★★ rouba 1 buff de cada alvo.",ranks:[
  {d:150,t:2,fx:fx("poison",6,2)},{d:190,t:2,stealBuff:1,fx:fx("poison",8,2)},{d:225,t:3,stealBuff:1,fx:fx("poison",8,2)}]},
 ult:{name:"Céu que Gira",desc:"Dano em todos e remove 1 orbe de cada inimigo.",d:305,t:"all",orb:-1}},
{id:"xango",name:"Ṣàngó",role:"Híbrido dano / tanque",hp:1200,atk:110,def:25,color:"#e04a3a",sheet:2,pos:"3% 97%",art:"assets/art-xango-v56.webp",back:"assets/art-xango-v56.webp",artPos:"50% 14%",
 passive:"Fogo que Fica: 40% de chance de queimadura (2% por turno, acumula até 6x) ao atacar; quando qualquer carta é fundida, +5% de ATQ, até +25%.",
 h1:{name:"Machado de Fogo",desc:"Dano pesado em 1 inimigo com queimadura; no ★★, se derrotar o alvo, ataca outro com 150%.",ranks:[
  {d:260,t:1,fx:fx("burn",2,3)},{d:320,t:1,chainPct:150,fx:fx("burn",2,3)},{d:380,t:1,fx:fx("burn",2,3),fx2:fx("burn",2,3),fx3:fx("electro",4,2)}]},
 ult:{name:"Trovão no Céu",desc:"Dano em todos, 40% de atordoar cada um por 1 turno, eletrocutado em todos e 60% de queimadura em todos os inimigos.",d:305,t:"all",fx:fx("stun",0,1,40),fx2:fx("electro",4,2),fx3:fx("burn",2,3,60)}},
{id:"logun",name:"Lógun Ẹ̀dẹ",role:"Dano preciso",hp:930,atk:118,def:12,color:"#4a7fd6",sheet:2,pos:"97% 97%",art:"assets/logun-v56.webp",back:"assets/logun-v56.webp",artPos:"50% 15%",
 passive:"Jovem Caçador: se não for atacado num turno, o próximo ataque dele é crítico garantido; quando um aliado acerta crítico, ele ganha +10% de ATQ por 2 turnos. O crítico dele causa 160% de dano e a mira acumula: cada ataque dele que não crita dá +15% de chance de crítico no próximo, até critar.",
 h1:{name:"Flecha do Rio",desc:"Dano alto em 1 inimigo; no ★★★ crítico garantido e ignora 25% da DEF se o alvo estiver acima de 50% do HP.",ranks:[
  {d:245,t:1},{d:300,t:1,fx:fx("critUp",15,2,100,"self")},{d:365,t:1,critGuaranteed:1,ignoreDefHigh:25}]},
 ult:{name:"Caça e Água",desc:"Dano em 2 inimigos — o segundo recebe 50% a mais — e ele se cura em 20% do dano causado.",d:385,t:2,secondBonus:50,selfHealDmg:20}},
{id:"oxum",name:"Ọ̀ṣun",role:"Híbrido suporte / controle",hp:960,atk:82,def:14,color:"#f0b93e",sheet:3,pos:"3% 3%",art:"assets/art-oxum-v56.webp",back:"assets/art-oxum-v56.webp",artPos:"50% 14%",
 passive:"Doçura que Protege: aliado curado por ela ganha +15% de ATQ por 2 turnos; levanta 1 aliado caído, 1x por batalha (revive comum: volta com 20% do HP, 25% se for raridade alta, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não levanta quem caiu por Morte nem com Não Levanta).",
 h1:{name:"Água Doce",desc:"Cura 2 aliados; reduz a DEF inimiga e no ★★★ envenena todos os inimigos.",ranks:[
  {h:17,ht:2},{h:20,ht:2,fx:fx("defDown",12,2,100,"enemies")},{h:22,ht:2,fx:fx("defDown",15,2,100,"enemies"),fx2:fx("poison",6,2,100,"enemies")}]},
 ult:{name:"Espelho de Ouro",desc:"Dano em todos os inimigos, cura 18% da equipe e veneno de 8% nos inimigos.",d:270,t:"all",h:18,ht:"all",fx:fx("poison",8,2)}},
{id:"oya",name:"Ọya",role:"Dano em área",hp:1020,atk:115,def:16,color:"#b0503c",sheet:3,pos:"97% 3%",art:"assets/art-oya-v56.webp",back:"assets/art-oya-v56.webp",artPos:"50% 14%",
 passive:"Vento que Não Para: ao receber dano, 60% de chance de aplicar queimadura no atacante por 3 turnos e ela ganha escudo de 6% do HP máximo (renova, não acumula); cada habilidade que ela usa dá +5% de ATQ para ela por 3 turnos, acumulando.",
 h1:{name:"Rajada",desc:"Dano em todos com queimadura; no ★★★ queimadura dupla e remove 1 buff de cada inimigo.",ranks:[
  {d:130,t:"all",fx:fx("burn",2,3,60)},{d:155,t:"all",fx:fx("burn",2,3)},{d:195,t:"all",removeBuff:1,fx:fx("burn",2,3),fx2:fx("burn",2,3)}]},
 ult:{name:"Tempestade",desc:"Dano grande em todos, remove todos os buffs e escudos dos inimigos e eletrocutado em todos.",d:345,t:"all",strip:1,fx:fx("electro",4,2)}},
{id:"yemoja",name:"Yemoja",role:"Suporte",hp:1020,atk:78,def:17,color:"#5aa9e6",sheet:3,pos:"3% 97%",art:"assets/art-yemoja-v56.webp",back:"assets/art-yemoja-v56.webp",artPos:"50% 14%",
 passive:"Colo da Mãe: no começo de cada turno, o aliado mais ferido recupera 5% e ganha escudo de 5%; equipe com +6% de ATQ; ela levanta se cair, 1x por batalha, com 20% do HP (25% se for raridade alta), sem escudo, sem orbes e com Fraqueza do Retorno (−20% de ATQ por 2 turnos); não levanta se cair por Morte nem com Não Levanta.",
 h1:{name:"Águas que Acolhem",desc:"Cura a equipe e tem chance de confundir os inimigos.",ranks:[
  {h:13,ht:"all"},{h:15,ht:"all",fx:fx("confuse",50,1,40,"enemies")},{h:18,ht:"all",s:7,st:"all",fx:fx("confuse",50,1,50,"enemies")}]},
 ult:{name:"Manto do Mar",desc:"Escudo de 12% na equipe, cura 15%, confusão de 60% nos inimigos e provocação nela por 1 turno.",h:15,ht:"all",s:12,st:"all",fx:fx("confuse",60,1,60,"enemies"),fx2:fx("taunt",0,1,100,"self")}},
{id:"nana",tags:["Família Unjí"],name:"Nàná",role:"Suporte",hp:1000,atk:76,def:20,color:"#9a6fd6",sheet:3,pos:"97% 97%",art:"assets/art-nana-v56.webp",back:"assets/art-nana-v56.webp",artPos:"50% 14%",
 passive:"Memória Antiga: equipe com 30% de resistência a debuffs; o aliado mais ferido recupera 2,5% por rodada; ela levanta se cair, 1x por batalha, com 20% do HP (25% se for raridade alta), sem escudo, sem orbes e com Fraqueza do Retorno (−20% de ATQ por 2 turnos); não levanta se cair por Morte nem com Não Levanta; inimigo com Morte recebe +10% de dano por acúmulo.",
 h1:{name:"Lama que Acolhe",desc:"Dano, cura 1 aliado e chance de Morte em cada alvo; no ★★★ o aliado curado ganha imunidade a debuff por 1 turno.",ranks:[
  {d:140,t:1,h:20,ht:1,death:10},{d:175,t:2,h:23,ht:1,death:15,fx:fx("atkDown",15,2)},{d:210,t:2,h:25,ht:1,death:25,fx:fx("atkDown",20,2),fx2:fx("immune",0,1,100,"a")}]},
 ult:{name:"Sabedoria das Águas Paradas",desc:"Dano em todos os inimigos, cura 18% da equipe, +2 orbes para os aliados, inimigos perdem 1 orbe e 20% de Morte em cada inimigo.",d:220,t:"all",h:18,ht:"all",orbA:2,orb:-1,death:20}},
{id:"obatala",name:"Ọ̀bàtálá",role:"Híbrido tanque / suporte",hp:1350,atk:72,def:30,color:"#e8e2d4",sheet:4,pos:"3% 3%",art:"assets/art-obatala-v56.webp",back:"assets/art-obatala-v56.webp",artPos:"50% 14%",
 passive:"Paz que Sustenta: a equipe recebe 10% menos dano; a cada rodada limpa 1 debuff comum da equipe (não remove Morte); DEF dos inimigos −10% enquanto ele viver.",
 h1:{name:"Manto Branco",desc:"Escudo em toda a equipe; no ★★★ provocação nele e remove 1 Morte de cada aliado.",ranks:[
  {s:7,st:"all"},{s:8,st:"all",fx:fx("regen",4,2,100,"allies")},{s:9,st:"all",removeDeathAllies:1,fx:fx("regen",5,2,100,"allies"),fx2:fx("taunt",0,1,100,"self")}]},
 ult:{name:"Criação e Calma",desc:"Cura 18% da equipe, limpa todos os debuffs, remove 1 Morte de cada aliado, ATQ inimigo −15% por 2 turnos, escudo de 10% na equipe e revive 1 aliado caído (revive comum: 20% do HP, 25% se for raridade alta, 1x por batalha, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não revive quem caiu pela Morte ☠☠☠ nem com Não Levanta).",h:18,ht:"all",s:10,st:"all",cleanseAlliesN:99,removeDeathAllies:1,reviveDead:20,reviveMax:1,fx:fx("atkDown",15,2,100,"enemies")}},
{id:"ibeji",name:"Ìbéjì",role:"Controle",hp:927,atk:88,def:9,color:"#e67e5a",sheet:4,pos:"97% 3%",art:"assets/art-ibeji-v56.webp",back:"assets/art-ibeji-v56.webp",artPos:"50% 16%",
 passive:"Sorte de Criança: equipe com +10% de crítico; ao serem atingidos, +6% de DEF e +8% de cura recebida por acúmulo, até 3x; 20% de chance de um aliado ganhar 1 orbe extra ao usar uma carta.",
 h1:{name:"Brincadeira",desc:"Dano e remoção/roubo de orbes, com confusão.",ranks:[
  {d:175,t:1,orb:-1},{d:225,t:1,orb:-1,fx:fx("confuse",50,1,40)},{d:265,t:2,steal:1,fx:fx("confuse",50,1,50)}]},
 ult:{name:"Tambor em Dobro!",desc:"O tambor bate em dobro: 210% de dano em todos os inimigos, em dois impactos de 105%. Os aliados curam 12% do HP e ganham +15% de chance de crítico no próximo turno. Aliado abaixo de 30% do HP ganha +1 orbe.",d:105,t:"all",hits:2,h:12,ht:"all",fx:fx("critUp",15,2,100,"allies"),ibejiEx:1}},
{id:"ewa",tags:["Família Unjí"],name:"Ewà",role:"Controle / Dano",hp:900,atk:108,def:12,color:"#e58bb1",sheet:4,pos:"3% 97%",art:"assets/art-ewa-v56.webp",back:"assets/art-ewa-v56.webp",artPos:"50% 14%",
 passive:"Névoa que Esconde: começa invisível por 2 turnos; enquanto invisível, +20% de dano; cada habilidade dela dá +8% de ATQ para a equipe por 2 turnos.",
 h1:{name:"Véu da Névoa",desc:"Dano alto em 1 ou 2 inimigos com cegueira e sangramento, buffando o ATQ da equipe.",ranks:[
  {d:200,t:1,fx:fx("blind",40,1)},{d:250,t:2,fx:fx("blind",40,1),fx2:fx("bleed",4,2)},{d:300,t:2,fx:fx("blind",40,1),fx2:fx("bleed",4,2),fx3:fx("atkUp",15,2,100,"allies")}]},
 ult:{name:"Mistério que Corta",desc:"Dano de 450% em 1 inimigo, ATQ da equipe +20% por 2 turnos e silêncio no alvo por 1 turno.",d:450,t:1,fx:fx("silence",0,1),fx2:fx("atkUp",20,2,100,"allies")}},
{id:"oba",name:"Ọba",role:"Híbrido dano / tanque",hp:1180,atk:104,def:24,color:"#c94f4f",sheet:4,pos:"97% 97%",art:"assets/art-oba-v56.webp",back:"assets/art-oba-v56.webp",artPos:"50% 14%",
 passive:"Rio que Não Recua: cada vez que recebe dano, ganha +6% de ATQ e +4% de DEF, até +30% de ATQ e +20% de DEF.",
 h1:{name:"Correnteza",desc:"Dano em 2 ou 3 inimigos, com provocação e escudo nela.",ranks:[
  {d:140,t:2,fx:fx("taunt",0,1,100,"self")},{d:175,t:2,s:10,st:"self"},{d:215,t:3,s:13,st:"self",fx:fx("taunt",0,1,100,"self")}]},
 ult:{name:"Rio Revolto",desc:"Dano em todos, escudo de 13% nela, DEF +12% por 2 turnos e provocação em todos por 1 turno.",d:325,t:"all",s:13,st:"self",fx:fx("defUp",12,2,100,"self"),fx2:fx("taunt",0,1,100,"self")}},
{id:"ayra",name:"AYRÁ INTILÉ",role:"Dano pesado / guardião de Oxalá",rare:true,hp:1150,atk:102,def:20,color:"#e9d9a8",sheet:5,pos:"3% 3%",art:"assets/ayra-v56.webp",back:"assets/ayra-v56.webp",artPos:"50% 0%",
 passive:"Chave que Guarda: Ọ̀bàtálá e Oxolufan aliados recebem 30% menos dano enquanto AYRÁ INTILÉ estiver vivo, e AYRÁ INTILÉ tem +20% de ATQ permanente. Se Ọ̀bàtálá ou Oxolufan cair, AYRÁ INTILÉ transfere do próprio HP para o Oxalá reviver, 1x por batalha (revive comum: volta com 20% do HP, 25% se for raridade alta, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não segura a Morte ☠☠☠ nem o Não Levanta).",
 h1:{name:"Raio Sereno",desc:"Dano pesado em 1 inimigo com eletrocutado; no ★★★ também reduz a DEF e remove 1 buff do alvo.",ranks:[
  {d:200,t:1,fx:fx("electro",4,2,60)},{d:245,t:1,fx:fx("electro",4,2,80),fx2:fx("defDown",15,2)},{d:300,t:1,removeBuff:1,fx:fx("electro",4,2),fx2:fx("defDown",20,2)}]},
 ult:{name:"Fogo que Equilibra",desc:"Dano em todos os inimigos, 70% de eletrocutado em cada um e ATQ da equipe +15% por 2 turnos.",d:280,t:"all",fx:fx("electro",4,2,70),fx2:fx("atkUp",15,2,100,"allies")}},
{id:"oxoguian",name:"Oxoguian",role:"Alvo único e grupo + buffs",race:"Guerreiro Branco",hp:1200,atk:110,def:24,color:"#dfe8f2",sheet:5,pos:"97% 3%",art:"assets/oxoguian-v56.webp",back:"assets/oxoguian-v56.webp",
 passive:"Jovem Guerreiro: quando ele usa habilidade, a equipe ganha +6% de ATQ por 2 turnos, acumulando até +18%.",
 h1:{name:"Espada Jovem",desc:"Dano forte em 1 inimigo (no ★★ e ★★★ os outros também recebem dano), buff de ATQ na equipe e escudo baixo.",ranks:[
  {d:195,t:1,s:6,st:"self",fx:fx("atkUp",8,2,100,"allies")},{d:240,t:1,splash:120,s:7,st:"all",fx:fx("atkUp",10,2,100,"allies")},{d:295,t:1,splash:140,s:8,st:"all",fx:fx("atkUp",12,2,100,"allies"),fx2:fx("defUp",10,2,100,"allies")}]},
 ult:{name:"Marcha Branca",desc:"Dano em todos os inimigos, ATQ da equipe +20% e DEF +15% por 2 turnos, escudo de 9% na equipe e +1 orbe para todos os aliados. Bônus de guerreiro: guerreiros aliados ganham escudo extra de 8% e +1 orbe a mais.",d:295,t:"all",s:9,st:"all",orbA:1,warriorShield:8,orbWarriors:1,fx:fx("atkUp",20,2,100,"allies"),fx2:fx("defUp",15,2,100,"allies")}},
{id:"jagun",name:"Jagun",role:"Cura e limpeza com dano",race:"Guerreiro Branco",hp:1100,atk:86,def:22,color:"#bfe3c8",sheet:5,pos:"3% 97%",art:"assets/jagun-v56.webp",back:"assets/jagun-v56.webp",
 passive:"Guerreiro que Cura: aliado curado por ele ganha +10% de DEF por 2 turnos; quando ele limpa um debuff, o aliado recupera 5% do HP.",
 h1:{name:"Lança que Cura",desc:"Dano nos inimigos, cura aliados e limpa debuffs desde a primeira estrela; no ★★★ também remove 1 Morte dos aliados curados.",ranks:[
  {d:150,t:1,h:16,ht:1,cleanseN:1},{d:200,t:2,h:20,ht:2,cleanseN:2},{d:235,t:2,h:24,ht:2,cleanseN:3,removeDeathTargets:1}]},
 ult:{name:"Guerra e Cura",desc:"Dano em todos os inimigos, espalha doença com 1 acúmulo em cada inimigo, cura 18% da equipe, limpa todos os debuffs, remove 1 Morte de cada aliado e +1 orbe para a equipe. Bônus de guerreiro: guerreiros aliados curam 10% a mais e ganham +1 orbe a mais.",d:250,t:"all",h:18,ht:"all",cleanseAlliesN:99,removeDeathAllies:1,orbA:1,warriorHeal:10,orbWarriors:1,fx:fx("disease",4,3)}},
{id:"oxumiponda",base:"oxum",name:"Ọ̀ṣun Ìpọ̀ndá",role:"Dano crítico / buff e cura",race:"Família Real",rare:true,hp:1150,atk:116,def:19,color:"#ffcf4d",sheet:3,pos:"3% 3%",art:"assets/oxum-iponda-v56.webp",back:"assets/oxum-iponda-v56.webp",artPos:"50% 12%",
 passive:"Caçadora Dourada: o crítico dela causa 185% de dano (em vez de 150%); ao critar, cura o aliado mais fraco em 5% do HP e ganha +1 orbe.",
 h1:{name:"Flecha Dourada",desc:"Flecha de dano crítico em 1 inimigo, com buff e cura para a família: no ★ ATQ da equipe +6%; no ★★ marca o alvo e cura 1 aliado em 12%; no ★★★ crítico garantido, DEF do alvo −20% e cura 2 aliados em 15%.",ranks:[
  {d:200,t:1,fx:fx("atkUp",6,2,100,"allies")},
  {d:250,t:1,h:12,ht:1,fx:fx("mark",20,2)},
  {d:300,t:1,h:15,ht:2,critGuaranteed:1,fx:fx("defDown",20,2)}]},
 ult:{name:"Chuva de Ouro",desc:"Dano em todos os inimigos com +25% de chance de crítico, cura 16% da equipe, ATQ da equipe +12% por 2 turnos e revive 1 membro da Família Real caído com 25% do HP, 1x por batalha, sem escudo, sem orbes e com Fraqueza do Retorno (−20% de ATQ por 2 turnos); não revive quem caiu por Morte nem com Não Levanta.",d:285,t:"all",h:16,ht:"all",critBonus:25,reviveFamily:25,fx:fx("atkUp",12,2,100,"allies")}},
{id:"oxossiibualamo",base:"oxossi",name:"Ọ̀ṣọ́ọ̀sì Ìbualámo",role:"Dano preciso / marca",race:"Família Real",rare:true,hp:1100,atk:120,def:17,color:"#3fae5a",sheet:1,pos:"3% 97%",art:"assets/oxossi-ibualamo-v56.webp",back:"assets/oxossi-ibualamo-v56.webp",artPos:"50% 8%",
 passive:"Olho Real: +25% de chance de crítico contra inimigo marcado; ao critar, marca outro inimigo por 2 turnos.",
 h1:{name:"Flecha Real",desc:"Flecha em 1 inimigo que marca o alvo; no ★★ crítico garantido se o alvo estiver marcado; no ★★★ atravessa e atinge o vizinho atrás com 160%.",ranks:[
  {d:220,t:1,fx:fx("mark",20,2)},
  {d:280,t:1,critVsMark:1,fx:fx("mark",20,2)},
  {d:335,t:1,pierce:50,critVsMark:1,fx:fx("mark",20,2)}]},
 ult:{name:"Chuva de Flechas",desc:"Dano de 305% em todos os inimigos e marca todos por 2 turnos.",d:305,t:"all",fx:fx("mark",20,2)}},
{id:"logunprincipe",base:"logun",name:"Lógun Ẹ̀dẹ Príncipe",role:"Dano crítico / buff da equipe",race:"Família Real",rare:true,hp:1080,atk:118,def:18,color:"#5a9be6",sheet:2,pos:"97% 97%",art:"assets/logun-principe-v56.webp",back:"assets/logun-principe-v56.webp",artPos:"50% 15%",
 passive:"Herdeiro: ao critar, a equipe ganha +8% de ATQ por 2 turnos, acumulando até +24%.",
 h1:{name:"Lança do Príncipe",desc:"Lança do herdeiro: no ★ dano em 1 inimigo e escudo de 6% nele; no ★★ dano em 2 inimigos e ATQ da equipe +10%; no ★★★ dano em 2, crítico garantido nos marcados e mantém o buff da equipe.",ranks:[
  {d:215,t:1,s:6,st:"self"},
  {d:220,t:2,fx:fx("atkUp",10,2,100,"allies")},
  {d:270,t:2,critVsMark:1,fx:fx("atkUp",10,2,100,"allies")}]},
 ult:{name:"Herança Real",desc:"Dano de 305% em todos os inimigos, crítico da equipe +25% por 2 turnos e +1 orbe para a equipe.",d:305,t:"all",orbA:1,fx:fx("critUp",25,2,100,"allies")}},
{id:"apaoka",name:"Apáòká",role:"Suporte dos caçadores",rare:true,hp:1200,atk:80,def:22,color:"#8fd14f",sheet:1,pos:"3% 3%",art:"assets/apaoka-v56.webp",back:"assets/apaoka-v56.webp",artPos:"50% 28%",
 passive:"Sombra da Jaqueira: caçadores aliados (Ọ̀ṣọ́ọ̀sì, Lógun Ẹ̀dẹ e suas variantes — e Ọ̀ṣun Ìpọ̀ndá, a Caçadora Dourada) ganham +10% de chance de crítico e +10% de dano enquanto Apáòká estiver viva; quando um deles acerta um crítico, Apáòká ganha +1 orbe de Axé e escudo de 8% do HP máximo dela.",
 h1:{name:"Fruto que Sustenta",desc:"O fruto da jaqueira sustenta os caçadores: no ★ cura 16% do caçador aliado mais ferido, dá escudo de 8% a ele e limpa 1 debuff dele; no ★★ cura 20% de até 2 caçadores, dá escudo de 10% neles, limpa 1 debuff de cada um e o ATQ deles sobe +10% por 2 turnos; no ★★★ cura 24% de todos os caçadores aliados, dá escudo de 12% neles, limpa todos os debuffs deles, remove 1 acúmulo de Morte ☠ de cada um e o crítico deles aumenta +15% por 2 turnos. Se faltar caçador vivo, ela ampara os aliados mais feridos.",ranks:[
  {h:16,ht:1,healHunters:1,s:8,st:1,cleanseN:1},
  {h:20,ht:2,healHunters:2,s:10,st:2,cleanseN:1,fx:fx("atkUp",10,2,100,"hunters")},
  {h:24,ht:"hunters",healHunters:"all",s:12,st:"hunters",cleanseN:99,removeDeathHunters:1,fx:fx("critUp",15,2,100,"hunters")}]},
 ult:{name:"Copa da Jaqueira",desc:"Sob a copa da jaqueira, os caçadores aliados vivos curam 20%, ganham escudo de 15%, têm todos os debuffs limpos, perdem 1 acúmulo de Morte ☠ cada um, +1 orbe de Axé e o próximo ataque com crítico garantido; o restante da equipe cura 10% e também tem todos os debuffs limpos; e ela revive 1 caçador caído, 1x por batalha (revive comum: 20% do HP, 25% se for raridade alta, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não revive quem caiu por Morte nem com Não Levanta).",ht:"all",hunterHeal:20,hunterShield:15,hunterCleanse:99,removeDeathHunters:1,orbHunters:1,hunterCritReady:1,restHeal:10,restCleanse:99,reviveHunter:20,reviveHunterMax:1}},
{id:"nanaibiri",tags:["Família Unjí"],base:"nana",name:"Nàná Ìbìrí",role:"Suporte supremo / devolve debuffs",race:"Orixá da Criação",rare:true,hp:1150,atk:82,def:22,color:"#cfc4e8",sheet:3,pos:"97% 97%",art:"assets/nana-ibiri-v56.webp",back:"assets/nana-ibiri-v56.webp",artPos:"50% 2%",
 passive:"Lama Viva: todo debuff que tentam pôr nela vira cura de 5% para a equipe; inimigo que a atinge perde 1 orbe de Axé.",
 h1:{name:"Rio que Volta",desc:"O rio devolve o que recebe: no ★ dano de 180% em 1 inimigo e copia 1 buff do alvo para toda a equipe; no ★★ dano de 220% em 2 inimigos e devolve os debuffs da equipe para os inimigos; no ★★★ dano de 220% em todos, limpa os debuffs da equipe e cada debuff removido vira +5% de dano (até +30%).",ranks:[
  {d:180,t:1,copyBuffTeam:1},
  {d:220,t:2,returnDebuffs:1},
  {d:220,t:"all",debuffToDmg:5}]},
 ult:{name:"Berço da Terra",desc:"Revive 1 aliado caído (revive comum: 20% do HP, 25% se for raridade alta, 1x por batalha, sem escudo, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não revive quem caiu por Morte nem com Não Levanta), a equipe ganha escudo igual ao HP que falta nela (mínimo 10%, máximo 30%) e os inimigos perdem todos os buffs.",reviveDead:20,reviveMax:1,creationShieldMissing:1,stripEnemyBuffs:1}},
{id:"oxolufan",base:"obatala",name:"Oxolufan",role:"Tanque supremo / escudo e criação",race:"Orixá da Criação",rare:true,hp:1300,atk:82,def:28,color:"#f2ead8",sheet:4,pos:"3% 3%",art:"assets/oxolufan-v56.webp",back:"assets/oxolufan-v56.webp",artPos:"50% 2%",
 passive:"Barro Sagrado: a cada turno, molda a equipe — o aliado mais fraco ganha +15% de DEF por 2 turnos e cura 4%; ele nunca perde o escudo por debuff.",
 h1:{name:"Mão que Cria",desc:"A mão que molda o barro protege e arma a equipe: ★ escudo de 10% no aliado mais fraco e ele contra-ataca o inimigo mais fraco com 130%; ★★ escudo de 10% em 2 aliados, próximo ataque deles +25% e limpa 1 debuff de 2 aliados; ★★★ escudo de 10% na equipe, crítico garantido para quem tiver escudo e limpa 1 debuff de 2 aliados (Não Levanta e Morte inclusos — a limpeza dele alcança até a marca das Ìyámi).",ranks:[
  {s:10,st:1,counterAlly:130},
  {s:10,st:2,shieldNextDmg:25,cleanseTopN:1,cleanseTopTargets:2},
  {s:10,st:"all",shieldCritReady:1,cleanseTopN:1,cleanseTopTargets:2,cleanseTopDeath:1,cleanseTopNoRise:1}]},
 ult:{name:"Mundo Novo",desc:"Dano de 250% em todos os inimigos, escudo de 30% na equipe, limpa 2 debuffs de todos os aliados (Não Levanta e Morte inclusos — a limpeza dele alcança até a marca das Ìyámi), por 2 turnos ninguém da equipe cai abaixo de 1 de HP (exceto Morte ☠☠☠) e revive 1 aliado caído (revive comum: 20% do HP, 25% se for raridade alta, 1x por batalha, sem escudo de revive, sem orbes e com Fraqueza do Retorno, −20% de ATQ por 2 turnos; não revive quem caiu pela Morte ☠☠☠ nem com Não Levanta).",d:250,t:"all",s:30,st:"all",cleanseAlliesN:2,cleanseAlliesDeath:1,cleanseAlliesNoRise:1,reviveDead:20,reviveMax:1,fx:fx("undying",0,2,100,"allies")}},
{id:"esuona",base:"esu",name:"Èṣù Ònà",role:"Controle supremo / troca os caminhos",race:"Orixá da Criação",rare:true,hp:1100,atk:108,def:18,color:"#e8dcc0",sheet:1,pos:"3% 3%",art:"assets/esu-ona-v56.webp",back:"assets/esu-ona-v56.webp",artPos:"50% 18%",
 passive:"Encruzilhada Viva: quando um aliado usa uma habilidade comum (H1), 30% de chance de Èṣù Ònà repetir a mesma habilidade de graça; inimigo que acerta crítico perde 1 orbe de Axé para ele.",
 h1:{name:"Caminho Trocado",desc:"Ele troca os caminhos da batalha: no ★ dano de 200% em 1 inimigo e puxa para si os próximos ataques inimigos (provocação); no ★★ dano de 210% em 2 inimigos e rouba 1 orbe de cada um (2 no total); no ★★★ dano de 180% em todos e inverte os buffs dos inimigos, virando-os em debuffs.",ranks:[
  {d:200,t:1,fx:fx("taunt",0,1,100,"self")},
  {d:210,t:2,steal:1},
  {d:180,t:"all",invertFx:1}]},
 ult:{name:"Todos os Caminhos",desc:"Dano de 300% em todos os inimigos, a equipe joga 1 carta extra neste turno (1x por batalha) e os inimigos descartam 1 carta (perdem 1 carta do NEXT).",d:300,t:"all",extraCard:1,discardEnemy:1}},
{id:"ogunja",base:"ogun",name:"Ògúnjá",role:"Dano em área / guerreiros",race:"Guerreiro Branco",rare:true,hp:1200,atk:100,def:24,color:"#7fae4c",sheet:1,pos:"97% 3%",art:"assets/ogunja-v56.webp",back:"assets/ogunja-v56.webp",artPos:"50% 23%",
 passive:"Matilha de Ògúnjá: guerreiros aliados ganham +12% de ATQ enquanto Ògúnjá estiver vivo; quando ele ataca com uma habilidade, o cachorro morde junto o inimigo mais ferido atingido, causando +40% de dano extra.",
 h1:{name:"Alfanje que Abre",desc:"O alfanje abre a estrada reta: no ★ dano em 2 inimigos com sangramento; no ★★ a DEF dos alvos cai 15% e os guerreiros aliados ganham escudo de 8%; no ★★★ dano em todos, quebrando os escudos.",ranks:[
  {d:175,t:2,fx:fx("bleed",4,2)},
  {d:220,t:2,warriorShield:8,fx:fx("bleed",4,2),fx2:fx("defDown",15,2)},
  {d:220,t:"all",breakShield:1,fx:fx("bleed",4,2),fx2:fx("defDown",15,2)}]},
 ult:{name:"Estrada Reta",desc:"Dano em todos os inimigos, o próximo ataque dos guerreiros aliados causa +30% de dano e a equipe limpa 1 debuff de cada aliado.",d:305,t:"all",warriorNextDmg:30,cleanseAlliesN:1}},
{id:"xangoaganju",tags:["Fogo Vivo"],base:"xango",name:"Ṣàngó Aganjú",role:"Dano em área / vulcão",hp:1250,atk:115,def:24,color:"#ff6a26",sheet:2,pos:"3% 97%",art:"assets/xango-aganju-v56.webp",back:"assets/xango-aganju-v56.webp",artPos:"50% 6%",
 passive:"Vulcão que Drena: Ṣàngó Aganjú causa +15% de dano em inimigo queimando; a queimadura aplicada por ele drena o alvo — quando ela queima no turno, Aganjú recupera 3% do HP máximo dele por inimigo queimando com o fogo dele.",
 h1:{name:"Oxé do Vulcão",desc:"O oxé aceso abre a terra: no ★ 220% de dano em 1 inimigo com 60% de queimadura; no ★★ 260% em 2 inimigos com queimadura forte (5% do HP por turno, por 3 turnos, 80% de chance) em cada um; no ★★★ 230% em todos com 70% de queimadura em cada um. Queimadura comum: 2% do HP por turno, por 3 turnos, acumulando.",ranks:[
  {d:220,t:1,fx:fx("burn",2,3,60,"e","aganju")},
  {d:260,t:2,fx:fx("burn",5,3,80,"e","aganju")},
  {d:230,t:"all",fx:fx("burn",2,3,70,"e","aganju")}]},
 ult:{name:"Vulcão de Oyó",desc:"Dano de 305% em todos os inimigos e as queimaduras que já estavam neles explodem: +30% de dano por acúmulo de queimadura em cada alvo. A explosão ZERA e remove o debuff de queimadura dos alvos explodidos — o contador acaba. Depois, uma queimadura nova e garantida é aplicada em todos, começando do zero.",d:305,t:"all",explodeBurns:30,fx:fx("burn",2,3,100,"e","aganju")}},
{id:"oyaraiofogo",tags:["Fogo Vivo"],base:"oya",name:"Ọya — Raio de Fogo",role:"Dano em área / espalha o fogo",hp:1150,atk:112,def:20,color:"#e04a2e",sheet:3,pos:"97% 3%",art:"assets/oya-raio-de-fogo-v56.webp",back:"assets/oya-raio-de-fogo-v56.webp",artPos:"50% 2%",
 passive:"Tempestade Acesa (criação do jogo, variante de Ọya): ao receber dano, 50% de chance de aplicar queimadura no atacante por 3 turnos; quando ela acerta um inimigo que já está queimando, o vendaval espalha 1 queimadura para outro inimigo que ainda não esteja queimando.",
 h1:{name:"Fagulha do Vendaval",desc:"O vento carrega a fagulha: no ★ dano em 2 inimigos com 50% de queimadura em cada um; no ★★ dano em todos com 50% de queimadura em cada um; no ★★★ 200% de dano em todos com 70% de queimadura em cada um. Queimadura: 2% do HP por turno, por 3 turnos, acumulando.",ranks:[
  {d:175,t:2,fx:fx("burn",2,3,50)},
  {d:150,t:"all",fx:fx("burn",2,3,50)},
  {d:200,t:"all",fx:fx("burn",2,3,70)}]},
 ult:{name:"Vendaval em Chamas",desc:"Dano de 300% em todos os inimigos, queimadura garantida em todos e o vendaval renova a duração de todas as queimaduras dos inimigos para o tempo cheio.",d:300,t:"all",renewBurn:1,fx:fx("burn",2,3)}},
{id:"esuina",tags:["Fogo Vivo"],base:"esu",name:"Èṣù Iná",role:"Controle / fogo e orbes",hp:1100,atk:110,def:18,color:"#d63a26",sheet:1,pos:"3% 3%",art:"assets/esu-ina-v56.webp",back:"assets/esu-ina-v56.webp",artPos:"50% 6%",
 passive:"Encruzilhada em Chamas: no começo do turno dele, cada inimigo queimando tem 50% de chance de perder 1 orbe de Axé; quando uma queimadura da equipe pega em um inimigo, Èṣù Iná ganha +1 orbe (1x por habilidade).",
 h1:{name:"Fogo na Encruzilhada",desc:"O fogo cobra pedágio no caminho: no ★ dano em 1 inimigo, 60% de queimadura e rouba 1 orbe dele; no ★★ dano em 2 inimigos com 60% de queimadura em cada um e rouba 1 orbe do inimigo com mais orbes; no ★★★ 220% de dano em todos com 70% de queimadura em cada um, rouba 1 orbe do inimigo com mais orbes e quem já estava queimando tem 50% de chance de ficar confuso. Queimadura: 2% do HP por turno, por 3 turnos, acumulando.",ranks:[
  {d:210,t:1,steal:1,fx:fx("burn",2,3,60)},
  {d:220,t:2,stealRichest:1,fx:fx("burn",2,3,60)},
  {d:220,t:"all",stealRichest:1,confuseBurning:50,fx:fx("burn",2,3,70)}]},
 ult:{name:"Padê de Fogo",desc:"Dano de 290% em todos os inimigos, queimadura garantida em todos e a equipe inteira causa +20% de dano em inimigo queimando por 2 turnos.",d:290,t:"all",fx:fx("burn",2,3),fx2:fx("burnDmgUp",20,2,100,"allies")}},
{id:"trancarua",name:"Èṣù Tranca Rua",role:"Tanque / fecha a rua",race:"Povo da Rua",hp:1375,atk:95,def:29,color:"#b02020",sheet:1,pos:"3% 3%",art:"assets/tranca-rua.webp",back:"assets/tranca-rua.webp",artPos:"50% 8%",
 passive:"Guardião da Rua Fechada: o alvo da H1 dele fica de Rua Fechada por 1 turno — não recebe cura, buff nem escudo (limpeza de debuff abre a rua de novo). No exclusivo da Companhia (sacrificado de rua), o sacrificado ainda ganha escudo de 12%/15%/18% do HP máximo conforme o rank ★/★★/★★★.",
 h1:{name:"Chave que Fecha",desc:"SACRIFÍCIO em cada rank, antes do golpe: ★ sacrifica 5% do HP máximo de um aliado, causa 200% de dano em 1 inimigo com +10% (efetivo 220%) e fecha a rua dele por 1 turno (sem cura/buff/escudo); se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 240%), vampirismo cura o sacrificado em 70% do dano causado e ele ganha escudo de 12%. ★★ sacrifica 6%, 250% +15% (efetivo 288%), rua fechada 1 turno; exclusivo rua +30% (efetivo 325%), vampirismo de 80% e escudo de 15% no sacrificado. ★★★ sacrifica 8%, 300% +20% (efetivo 360%), rua fechada 1 turno; exclusivo rua +40% (efetivo 420%), vampirismo de 90% e escudo de 18% no sacrificado. Sacrificado que não é de rua: só o dano extra normal, sem vampirismo nem escudo.",ranks:[
  {d:200,t:1,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70,ruaShieldSac:12,fx:fx("ruaFechada",0,1)},
  {d:250,t:1,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80,ruaShieldSac:15,fx:fx("ruaFechada",0,1)},
  {d:300,t:1,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90,ruaShieldSac:18,fx:fx("ruaFechada",0,1)}]},
 ult:{name:"Rua Trancada",desc:"EXCLUSIVA com sacrifício próprio: Èṣù Tranca Rua sacrifica 20% do próprio HP máximo, causa 290% de dano em todos os inimigos com +25% (efetivo 363%), a equipe inteira ganha escudo de 12% do HP máximo e cura 8% do HP máximo. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:290,t:"all",s:12,st:"all",sacSelf:20,sacDmg:25,ruaHeal:8}},
{id:"tiriri",name:"Èṣù Tiriri",role:"Dano rápido / pelas costas",race:"Povo da Rua",hp:1188,atk:112,def:17,color:"#e03a2a",sheet:1,pos:"3% 3%",art:"assets/tiriri.webp",back:"assets/tiriri.webp",artPos:"50% 10%",
 passive:"Passo pelas Costas: a H1 e a exclusiva dele ignoram o escudo do alvo — o dano passa direto para o HP (o escudo continua lá, a DEF continua valendo). Quem se esconde atrás de escudo não se esconde do Tiriri. E ele some: +15% de esquiva contra ataque de alvo único.",
 h1:{name:"Some e Aparece",desc:"SACRIFÍCIO em cada rank, antes do golpe, e o dano ignora escudo: ★ sacrifica 5% do HP máximo de um aliado, causa 220% de dano em 1 inimigo com +10% (efetivo 242%) ignorando o escudo dele; se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 264%) e vampirismo cura o sacrificado em 70% do dano causado. ★★ sacrifica 6%, 280% +15% (efetivo 322%) ignorando escudo; exclusivo rua +30% (efetivo 364%) e vampirismo de 80%. ★★★ sacrifica 8%, 335% +20% (efetivo 402%) ignorando escudo; exclusivo rua +40% (efetivo 469%) e vampirismo de 90%. Sacrificado que não é de rua: só o dano extra normal, sem vampirismo.",ranks:[
  {d:220,t:1,ignoreShield:1,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70},
  {d:280,t:1,ignoreShield:1,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80},
  {d:335,t:1,ignoreShield:1,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90}]},
 ult:{name:"Some e Volta",desc:"EXCLUSIVA com sacrifício próprio: Èṣù Tiriri sacrifica 20% do próprio HP máximo, causa 320% de dano em 2 inimigos com +25% (efetivo 400% em cada um) ignorando o escudo deles, e a equipe inteira cura 8% do HP máximo. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:320,t:2,ignoreShield:1,sacSelf:20,sacDmg:25,ruaHeal:8}},
{id:"marabo",name:"Èṣù Marabô",role:"Híbrido / troca de caminho",race:"Povo da Rua",hp:1210,atk:103,def:21,color:"#7a3fd1",sheet:1,pos:"3% 3%",art:"assets/marabo.webp",back:"assets/marabo.webp",artPos:"50% 8%",
 passive:"Troca de Caminho: ao sacrificar um aliado na H1, até 2 debuffs do sacrificado são tirados dele e jogados no primeiro inimigo atingido. Na exclusiva, a troca é geral: os inimigos perdem todos os buffs e os debuffs da equipe são devolvidos para os inimigos.",
 h1:{name:"Caminho Trocado da Rua",desc:"SACRIFÍCIO em cada rank, antes do golpe, com confusão e troca de debuff: ★ sacrifica 5% do HP máximo de um aliado, causa 175% de dano em 2 inimigos com +10% (efetivo 193% em cada um), 50% de confusão em cada alvo e transfere até 2 debuffs do sacrificado para o primeiro alvo; se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 210%) e vampirismo cura o sacrificado em 70% do dano total causado. ★★ sacrifica 6%, 220% +15% (efetivo 253%) em 2, confusão de 60%, transfere até 2 debuffs do sacrificado; exclusivo rua +30% (efetivo 286%) e vampirismo de 80%. ★★★ sacrifica 8%, 270% +20% (efetivo 324%) em 2, confusão de 70%, transfere até 2 debuffs do sacrificado; exclusivo rua +40% (efetivo 378%) e vampirismo de 90%. Sacrificado que não é de rua: dano extra normal e a troca de debuff acontece, mas sem vampirismo.",ranks:[
  {d:175,t:2,transferDebuffs:2,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70,fx:fx("confuse",50,1,50)},
  {d:220,t:2,transferDebuffs:2,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80,fx:fx("confuse",50,1,60)},
  {d:270,t:2,transferDebuffs:2,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90,fx:fx("confuse",50,1,70)}]},
 ult:{name:"Troca de Caminho",desc:"EXCLUSIVA com sacrifício próprio: Èṣù Marabô sacrifica 20% do próprio HP máximo, causa 300% de dano em todos os inimigos com +25% (efetivo 375%), os inimigos perdem todos os buffs, os debuffs da equipe são limpos e devolvidos para os inimigos, e a equipe inteira cura 8% do HP máximo. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:300,t:"all",returnDebuffs:1,stripEnemyBuffs:1,sacSelf:20,sacDmg:25,ruaHeal:8}},
{id:"padilha",name:"Maria Padilha",role:"Charme / dano",race:"Povo da Rua",hp:1155,atk:109,def:19,color:"#d61f3f",sheet:1,pos:"3% 3%",art:"assets/maria-padilha.webp",back:"assets/maria-padilha.webp",artPos:"50% 10%",
 passive:"Rainha da Encruzilhada: a H1 dela rouba buff do alvo para ela (1 buff no ★ e no ★★, 2 buffs no ★★★); no ★★★ o alvo ainda tem 70% de chance de ficar de charme (confusão: pode atacar o próprio time). Na exclusiva, todos os inimigos têm 60% de chance de charme.",
 h1:{name:"Leque da Rainha",desc:"SACRIFÍCIO em cada rank, antes do golpe, roubando buff: ★ sacrifica 5% do HP máximo de um aliado, causa 220% de dano em 1 inimigo com +10% (efetivo 242%) e rouba 1 buff dele; se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 264%) e vampirismo cura o sacrificado em 70% do dano causado. ★★ sacrifica 6%, 270% +15% (efetivo 311%), rouba 1 buff; exclusivo rua +30% (efetivo 351%) e vampirismo de 80%. ★★★ sacrifica 8%, 330% +20% (efetivo 396%), rouba 2 buffs e 70% de charme (confusão) no alvo; exclusivo rua +40% (efetivo 462%) e vampirismo de 90%. Sacrificado que não é de rua: só o dano extra normal, sem vampirismo.",ranks:[
  {d:220,t:1,stealBuff:1,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70},
  {d:270,t:1,stealBuff:1,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80},
  {d:330,t:1,stealBuff:2,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90,fx:fx("confuse",60,1,70)}]},
 ult:{name:"Rainha da Encruzilhada",desc:"EXCLUSIVA com sacrifício próprio: Maria Padilha sacrifica 20% do próprio HP máximo, causa 305% de dano em todos os inimigos com +25% (efetivo 381%), todos os inimigos têm 60% de chance de charme (confusão: podem atacar o próprio time) e a equipe inteira cura 8% do HP máximo. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:305,t:"all",sacSelf:20,sacDmg:25,ruaHeal:8,fx:fx("confuse",60,1,60)}},
{id:"mulambo",name:"Maria Mulambo",role:"Limpeza / descarrego",race:"Povo da Rua",hp:1188,atk:87,def:21,color:"#8a4fd6",sheet:1,pos:"3% 3%",art:"assets/maria-mulambo.webp",back:"assets/maria-mulambo.webp",artPos:"50% 12%",
 passive:"Descarrego: a H1 dela remove buffs dos inimigos atingidos e limpa debuffs do sacrificado (e do aliado mais ferido nos ranks altos). Na exclusiva, ela limpa todos os debuffs da equipe inteira. Sacrificar com ela também é limpar quem pagou o preço.",
 h1:{name:"Vassoura do Descarrego",desc:"SACRIFÍCIO em cada rank, antes do golpe, removendo buff e limpando debuff: ★ sacrifica 5% do HP máximo de um aliado, causa 190% de dano em 2 inimigos com +10% (efetivo 209% em cada um), remove 1 buff de cada alvo e limpa 1 debuff do sacrificado; se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 228%) e vampirismo cura o sacrificado em 70% do dano total causado. ★★ sacrifica 6%, 225% +15% (efetivo 259%) em 2, remove 1 buff de cada alvo, limpa todos os debuffs do sacrificado e 1 debuff do aliado mais ferido; exclusivo rua +30% (efetivo 293%) e vampirismo de 80%. ★★★ sacrifica 8%, 260% +20% (efetivo 312%) em 2, remove 2 buffs de cada alvo, limpa todos os debuffs do sacrificado e todos os debuffs do aliado mais ferido; exclusivo rua +40% (efetivo 364%) e vampirismo de 90%. Sacrificado que não é de rua: dano extra normal e a limpeza acontece, mas sem vampirismo.",ranks:[
  {d:190,t:2,removeBuff:1,cleanseSac:1,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70},
  {d:225,t:2,removeBuff:1,cleanseSac:99,cleanseWeakest:1,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80},
  {d:260,t:2,removeBuff:2,cleanseSac:99,cleanseWeakest:99,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90}]},
 ult:{name:"Descarrego",desc:"EXCLUSIVA com sacrifício próprio: Maria Mulambo sacrifica 20% do próprio HP máximo, causa 250% de dano em todos os inimigos com +25% (efetivo 313%), limpa todos os debuffs da equipe inteira, a equipe cura 8% do HP máximo e 2 aliados ganham +1 orbe. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:250,t:"all",cleanseAlliesN:99,orbTopAmt:1,sacSelf:20,sacDmg:25,ruaHeal:8}},
{id:"setesaias",name:"Sete Saias",role:"Dano em área / gira",race:"Povo da Rua",hp:1122,atk:106,def:18,color:"#ff7a2e",sheet:1,pos:"3% 3%",art:"assets/sete-saias.webp",back:"assets/sete-saias.webp",artPos:"50% 14%",
 passive:"Gira das Saias: a H1 e a exclusiva dela giram em área e espalham os debuffs que já estão nos inimigos para todos os inimigos vivos (cada tipo de debuff presente passa para quem ainda não tem). Se nenhum inimigo tiver debuff, o giro enfraquece todos: ATQ −10%/−12%/−15% por 2 turnos conforme o rank da H1 (na exclusiva, ATQ −15%).",
 h1:{name:"Gira que Espalha",desc:"SACRIFÍCIO em cada rank, antes do golpe, em área espalhando debuff: ★ sacrifica 5% do HP máximo de um aliado, causa 125% de dano em todos os inimigos com +10% (efetivo 138% em cada um) e espalha os debuffs dos inimigos para todos eles (sem debuff em campo: ATQ de todos −10% por 2 turnos); se o sacrificado for do Povo da Rua, exclusivo: +20% (efetivo 150%) e vampirismo cura o sacrificado em 70% do dano total causado em todos os alvos. ★★ sacrifica 6%, 150% +15% (efetivo 173%) em todos, espalha debuff (sem debuff: ATQ −12%); exclusivo rua +30% (efetivo 195%) e vampirismo de 80% do dano total. ★★★ sacrifica 8%, 190% +20% (efetivo 228%) em todos, espalha debuff (sem debuff: ATQ −15%); exclusivo rua +40% (efetivo 266%) e vampirismo de 90% do dano total. Sacrificado que não é de rua: só o dano extra normal, sem vampirismo.",ranks:[
  {d:125,t:"all",spreadDebuff:1,spreadFallback:10,sac:5,sacDmg:10,sacRuaDmg:20,vamp:70},
  {d:150,t:"all",spreadDebuff:1,spreadFallback:12,sac:6,sacDmg:15,sacRuaDmg:30,vamp:80},
  {d:190,t:"all",spreadDebuff:1,spreadFallback:15,sac:8,sacDmg:20,sacRuaDmg:40,vamp:90}]},
 ult:{name:"Gira das Sete Saias",desc:"EXCLUSIVA com sacrifício próprio: Sete Saias sacrifica 20% do próprio HP máximo, causa 300% de dano em todos os inimigos com +25% (efetivo 375%), espalha os debuffs dos inimigos para todos eles, o ATQ de todos os inimigos cai 15% por 2 turnos e a equipe inteira cura 8% do HP máximo. O sacrifício nunca derruba quem sacrifica (fica com pelo menos 1 HP).",d:300,t:"all",spreadDebuff:1,sacSelf:20,sacDmg:25,ruaHeal:8,fx:fx("atkDown",15,2)}},
{id:"orunmila",name:"Ọ̀rúnmìlà",role:"Destino / suporte supremo",rare:true,hp:1250,atk:118,def:20,color:"#2e8f5b",sheet:1,pos:"3% 3%",art:"assets/orunmila-v56.webp",back:"assets/orunmila-v56.webp",artPos:"50% 20%",
 passive:"Destino Trocado + Olhos de Ifá: inimigos têm −15% de chance de crítico contra o time dele. Quando um aliado receberia dano fatal, 1x por batalha, Ọ̀rúnmìlà troca o destino: o aliado sobrevive recuperando 25% da vida máxima de Ọ̀rúnmìlà, e Ọ̀rúnmìlà perde esse mesmo HP (se isso o derrubaria, ele fica com 1 de HP).",
 h1:{name:"Consulta ao Destino",desc:"Dano em 1 inimigo e marca Destino Selado nele: o próximo ataque aliado nesse alvo é crítico garantido. Também limpa debuff de aliados: ★ 1 debuff de 1 aliado; ★★ 1 debuff de 2 aliados; ★★★ 1 debuff de 3 aliados, incluindo 1 acúmulo de Morte de cada um, e o Destino Selado reforçado faz o alvo receber +20% de dano por 2 turnos.",ranks:[
  {d:190,t:1,destinoSelado:1,cleanseTopN:1,cleanseTopTargets:1},
  {d:235,t:1,destinoSelado:1,cleanseTopN:1,cleanseTopTargets:2},
  {d:285,t:1,destinoSelado:1,cleanseTopN:1,cleanseTopTargets:3,cleanseTopDeath:1,fx:fx("mark",20,2)}]},
 ult:{name:"Reescreve o Destino",desc:"Revive o aliado caído mais forte com 60% do HP, limpo de debuffs, com +2 orbes e crítico garantido no próximo ataque, e limpa 1 debuff de todo o time. 1x por batalha, traz de volta até quem caiu por Morte ☠☠☠ ou com Não Levanta. Se ninguém caiu (ou o revive verdadeiro já foi usado), cura o time em 25% e dá escudo de 12% em todos.",reviveDestino:1}},
{id:"iyami",name:"Ìyámi",role:"Noite / três mães ancestrais",rare:true,hp:1100,atk:115,def:18,color:"#5a3fae",sheet:1,pos:"3% 3%",art:"assets/iyami-v56.webp",back:"assets/iyami-v56.webp",artPos:"50% 28%",
 passive:"Olho que Não Dorme: as três mães estão sempre olhando — quem atacar as Ìyámi recebe Medo (−20% de ATQ por 2 turnos). Inimigo que reviver também recebe Medo e perde 1 buff. Imunes a confusão e cegueira.",
 h1:{name:"Três Pássaros",desc:"Os três pássaros voam sobre 1 inimigo em três tempos: ★ 60% + 60% + 60% de dano e 50% de chance de roubar 1 buff do alvo; ★★ 75% x3 e rouba 1 buff garantido; ★★★ 90% x3, rouba 1 buff e tem 35% de chance de aplicar 1 Morte ☠ (nunca garantida).",ranks:[
  {d:60,t:1,hits:3,stealBuffChance:50},
  {d:75,t:1,hits:3,stealBuff:1},
  {d:90,t:1,hits:3,stealBuff:1,death:35}]},
 ult:{name:"Fome da Noite",desc:"As três mães fecham a noite: 260% de dano em todos os inimigos, apaga todos os buffs deles e marca Não Levanta nos 2 inimigos com menos HP por 2 turnos — se caírem marcados, revive comum não traz de volta; só o revive verdadeiro de Ọ̀rúnmìlà quebra a marca (e a limpeza de Oxolufan tira a marca). As Ìyámi curam 10% por inimigo atingido e ganham +10% de ATQ permanente por inimigo que cair nessa exclusiva.",d:260,t:"all",stripEnemyBuffs:1,naoLevanta:2,healPerHit:10,atkPerKill:10}},
{id:"cuca",tags:["Folclore Brasileiro"],name:"Cuca",role:"Controle / sono",rare:true,hp:1150,atk:108,def:18,color:"#7a5fd0",sheet:1,pos:"3% 3%",art:"assets/cuca-v56.webp",back:"assets/cuca-v56.webp",artPos:"50% 8%",
 passive:"Dorme Neném (Aura da Cuca): no início do turno dela, 60% de chance de deixar 3 inimigos aleatórios Sonolentos por 3 turnos (ATQ −20%); quem já está Sonolento cai em Sono por 1 turno (não age e acorda ao receber dano). A Cuca é imune a Sono e Confusão.",
 h1:{name:"Garra da Velha",desc:"A garra prioriza a fileira de trás: ★ 175% de dano em 1 inimigo da fileira de trás; ★★ 225% e Sonolento garantido (ATQ −20% por 3 turnos); ★★★ 280%, Sono garantido se o alvo já estiver Sonolento (senão Sonolento por 3 turnos) e ela se cura em 15% do dano causado.",ranks:[
  {d:175,t:1,backRow:1},
  {d:225,t:1,backRow:1,fx:fx("sonolento",20,3)},
  {d:280,t:1,backRow:1,cucaSleep:1,selfHealDmg:15}]},
 ult:{name:"A Cuca Vem Pegar",desc:"170% de dano em todos os inimigos e Sonolento em todos (ATQ −20% por 3 turnos); quem já estava Sonolento ou dormindo é levado: fica fora de campo por 2 turnos (não age nem pode ser curado) e volta com Medo por 2 turnos (ATQ e precisão −20%). Os aliados curam 15% do HP.",d:170,t:"all",cucaEx:1,h:15,ht:"all"}},
{id:"mula",tags:["Folclore Brasileiro"],name:"Mula sem Cabeça",role:"Dano / queimadura",rare:true,hp:1127,atk:118,def:14,color:"#ff7a2e",sheet:1,pos:"3% 3%",art:"assets/mula-mulher-v57.webp",artTf:"assets/mula-transformada-v56.webp",back:"assets/mula-mulher-v57.webp",artPos:"55% 12%",
 passive:"Galope Amaldiçoado: ela começa como mulher. A cada turno em que age, ganha 1 acúmulo de Fogo do Pescoço (máx. 7 — as sete paróquias), +6% de ATQ por acúmulo. Um turno sem agir apaga todos os acúmulos: parar apaga o fogo dela. Com 7 acúmulos, ela se TRANSFORMA na mula sem cabeça por 3 turnos: os ataques queimam também os vizinhos do alvo (Queimadura de 5% por 2 turnos) e ela perde 3% do HP por turno; depois volta a mulher e os acúmulos zeram. Ela é só do Folclore Brasileiro (não é do Fogo Vivo), mas a Queimadura dela é a mesma do Fogo Vivo e alimenta a sinergia deles.",
 h1:{name:"Coice de Fogo",desc:"Coice em 1 inimigo com queimadura: ★ 175% e Queimadura de 5% do HP por 2 turnos; ★★ 220% e Queimadura forte de 8% por 2 turnos; ★★★ 280%, Queimadura forte no alvo e ela espalha para os vizinhos dele. Transformada em mula: os ataques queimam também os vizinhos do alvo.",ranks:[
  {d:175,t:1,fx:fx("burn",5,2)},
  {d:220,t:1,fx:fx("burn",8,2)},
  {d:280,t:1,fx:fx("burn",8,2),neighborFx:fx("burn",8,2)}]},
 ult:{name:"Sete Paróquias!",desc:"240% de dano em todos os inimigos, Queimadura forte de 8% por 2 turnos em todos e ela ganha os 7 acúmulos de Fogo do Pescoço, se TRANSFORMANDO na mula na hora, por 3 turnos. Se já estiver com 7 acúmulos (transformada): 320% de dano em todos, mas ela perde 10% do HP máximo.",d:240,t:"all",mulaEx:1,fx:fx("burn",8,2)}},
{id:"saci",tags:["Folclore Brasileiro"],name:"Saci-Pererê",role:"Travessura / esquiva",rare:true,hp:950,atk:115,def:12,color:"#e03a2a",sheet:1,pos:"3% 3%",art:"assets/saci-v56.webp",back:"assets/saci-v56.webp",artPos:"50% 12%",
 passive:"Uma Perna Só: +20% de esquiva contra ataque de alvo único — ao esquivar, contra-ataca com 70% e ganha +1 orbe. Depois de agir, 25% de chance de sumir até o próximo turno: invisível, não é alvo único e o próximo ataque dele causa +20% de dano (dano em área ainda acerta).",
 h1:{name:"Redemoinho",desc:"O redemoinho bagunça a formação: ★ 170% de dano em 1 inimigo; ★★ 215%, troca o alvo de fileira e ATQ dele −15% por 2 turnos; ★★★ 260% no alvo, 110% nos vizinhos dele, troca o alvo de fileira e Confusão por 1 turno.",ranks:[
  {d:170,t:1},
  {d:215,t:1,swapRow:1,fx:fx("atkDown",15,2)},
  {d:260,t:1,neighborSplash:110,swapRow:1,fx:fx("confuse",50,1)}]},
 ult:{name:"Noite de Travessura",desc:"200% de dano em todos os inimigos, rouba 1 buff de cada um e distribui entre os aliados, Confusão em 2 inimigos por 1 turno e ele some garantido: invisível até o próximo turno, com +20% de dano no próximo ataque.",d:200,t:"all",saciEx:1}},
{id:"curupira",tags:["Folclore Brasileiro"],name:"Curupira",role:"Caçador / perde o caminho",rare:true,hp:1000,atk:116,def:13,color:"#ff5a2e",sheet:1,pos:"3% 3%",art:"assets/curupira-v56.webp",back:"assets/curupira-v56.webp",artPos:"50% 8%",
 passive:"Pés Virados: quem ataca o Curupira fica Perdido (precisão −20% por 2 turnos). Os aliados causam +10% de dano contra inimigo Perdido e curam 5% do HP quando acertam um inimigo Perdido — e o Curupira ganha +1 orbe quando um aliado acerta um Perdido (1x por turno). Perdido forte: além da precisão −20%, as habilidades do alvo perdem 1 rank por 2 turnos.",
 h1:{name:"Assobio da Mata",desc:"O assobio faz o inimigo se perder e anima a mata: ★ 175% de dano em 1 inimigo, Perdido (precisão −20% por 2 turnos) e os aliados ganham +10% de ATQ por 2 turnos; ★★ 220%, Perdido forte (−1 rank nas habilidades e precisão −20% por 2 turnos), aliados +10% de ATQ por 2 turnos e curam 10% do HP; ★★★ 275%, Perdido forte no alvo, Perdido nos vizinhos dele, aliados +15% de ATQ por 2 turnos e curam 15% do HP.",ranks:[
  {d:175,t:1,fx:fx("perdido",20,2),fx2:fx("atkUp",10,2,100,"allies")},
  {d:220,t:1,fx:fx("perdidoForte",20,2),fx2:fx("atkUp",10,2,100,"allies"),h:10,ht:"all"},
  {d:275,t:1,fx:fx("perdidoForte",20,2),neighborFx:fx("perdido",20,2),fx2:fx("atkUp",15,2,100,"allies"),h:15,ht:"all"}]},
 ult:{name:"Caçada Invertida",desc:"200% de dano em todos os inimigos, Perdido forte em todos por 2 turnos (−1 rank nas habilidades e precisão −20%), os 2 aliados com mais ATQ ganham crítico garantido no próximo ataque, e todos os aliados curam 15% do HP e ganham +10% de ATQ por 2 turnos.",d:200,t:"all",fx:fx("perdidoForte",20,2),fx2:fx("atkUp",10,2,100,"allies"),critTopAllies:2,h:15,ht:"all"}},
{id:"iara",tags:["Folclore Brasileiro"],name:"Iara",role:"Controle / encanto",rare:true,hp:980,atk:112,def:12,color:"#3ca8c8",sheet:1,pos:"3% 3%",art:"assets/iara-v56.webp",back:"assets/iara-v56.webp",artPos:"50% 10%",
 passive:"Canto das Águas: quem ataca a Iara tem 30% de chance de ficar Encantado (50% de chance de não agir no próximo turno). No início do turno dela, TODOS os aliados curam 10% do HP (não só os de Água).",
 h1:{name:"Correnteza",desc:"A correnteza puxa, encanta e cura: ★ 170% de dano em 1 inimigo e cura o aliado mais ferido em 15% do HP; ★★ 215%, Encantado garantido (50% de chance de não agir no próximo turno) e cura o aliado mais ferido em 20%; ★★★ 265% no alvo, 110% nos vizinhos dele, Encantado no alvo e cura todos os aliados em 25%.",ranks:[
  {d:170,t:1,h:15,ht:1},
  {d:215,t:1,fx:fx("encantado",50,1),h:20,ht:1},
  {d:265,t:1,neighborSplash:110,fx:fx("encantado",50,1),h:25,ht:"all"}]},
 ult:{name:"Fundo do Rio",desc:"210% de dano em todos os inimigos, todos Encantados, e o inimigo com maior ATQ é puxado para o fundo: fora de campo por 1 turno, volta com ATQ −20% por 2 turnos. Os aliados ganham escudo de 10% do HP máximo e curam 25% do HP.",d:210,t:"all",fx:fx("encantado",50,1),iaraEx:1,s:10,st:"all",h:25,ht:"all"}},
{id:"boto",tags:["Folclore Brasileiro"],name:"Boto Cor-de-Rosa",role:"Charme / confusão",rare:true,hp:1020,atk:114,def:16,color:"#f28bb4",sheet:1,pos:"3% 3%",art:"assets/boto-homem-v56.webp",artTf:"assets/boto-v56.webp",back:"assets/boto-homem-v56.webp",artPos:"50% 10%",
 passive:"Chapéu de Festa: de chapéu, como homem, os inimigos têm −15% de precisão contra ele e ele ganha +15% de ATQ. Se receber dano crítico, o chapéu cai e ele se TRANSFORMA em boto: ganha +2 orbes, +30% de esquiva e cura 8% do HP por turno; no fim do turno seguinte volta a homem de chapéu.",
 h1:{name:"Dança da Festa",desc:"Ele dança e confunde: ★ 175% de dano em 1 inimigo; ★★ 220% e Confuso por 1 turno; ★★★ 270% e Confusão no alvo e nos vizinhos dele. Transformado em boto, vira Mergulho: ★ 200%, ★★ 245%, ★★★ 295% de dano em 1 inimigo e limpa 1 debuff dele mesmo.",ranks:[
  {d:175,t:1},
  {d:220,t:1,fx:fx("confuse",50,1)},
  {d:270,t:1,fx:fx("confuse",50,1),neighborFx:fx("confuse",50,1)}]},
 ult:{name:"Amanhecer no Rio",desc:"220% de dano em todos os inimigos, todos Confusos por 1 turno, e ele se TRANSFORMA em boto curando 15% do HP; no turno seguinte volta a homem de chapéu.",d:220,t:"all",fx:fx("confuse",50,1),botoEx:1}},
{id:"lobisomem",tags:["Folclore Brasileiro"],name:"Lobisomem",role:"Guerreiro / lua cheia",rare:true,hp:1100,atk:117,def:18,color:"#8fa8d8",sheet:1,pos:"3% 3%",art:"assets/lobisomem-homem-v56.webp",artTf:"assets/lobisomem-v56.webp",back:"assets/lobisomem-homem-v56.webp",artPos:"60% 16%",
 passive:"Lua Cheia: ganha 1 acúmulo de Lua Cheia ao usar uma carta dele e 1 ao fundir cartas dele: +5% de ATQ por acúmulo (máx. 4 = +20%) e ele cura 5% do dano causado. Com 4 acúmulos, ele se TRANSFORMA na fera por 3 turnos: +15% de ATQ extra, os ataques causam Sangramento, ele fica imune a Medo e ganha roubo de vida de 20% do dano causado; depois volta a homem e o contador zera. Um turno sem agir perde 1 acúmulo.",
 h1:{name:"Fera da Encruzilhada",desc:"A fera ataca em 1 inimigo: ★ 175% de dano; ★★ 215% e Sangramento de 5% do HP por 2 turnos; ★★★ 265%, Sangramento forte de 8% por 2 turnos e Medo por 1 turno (ATQ −20%). Transformado na fera: +20% de dano em todos os ranks.",ranks:[
  {d:175,t:1},
  {d:215,t:1,fx:fx("bleed",5,2)},
  {d:265,t:1,fx:fx("bleed",8,2),fx2:fx("medo",20,1)}]},
 ult:{name:"Noite de Sexta",desc:"230% de dano em todos os inimigos, Sangramento em todos e ele se TRANSFORMA na fera na hora, por 3 turnos. Se já estiver transformado: 270% de dano e ele se cura em 15% do dano.",d:230,t:"all",fx:fx("bleed",5,2),luaEx:1}},
{id:"corposeco",tags:["Folclore Brasileiro"],name:"Corpo Seco",role:"Anti-cura / secura",rare:true,hp:1080,atk:113,def:16,color:"#c9a24b",sheet:1,pos:"3% 3%",art:"assets/corposeco-v56.webp",back:"assets/corposeco-v56.webp",artPos:"50% 10%",
 passive:"Terra Rachada: os inimigos curam 30% menos, e metade do que foi cortado vira cura para o Corpo Seco. Ele não pode receber escudo — corpo seco não segura água.",
 h1:{name:"Mão de Galho",desc:"A mão seca agarra 1 inimigo: ★ 175% de dano; ★★ 220% e Secura por 2 turnos (o alvo não pode curar); ★★★ 270% e Secura no alvo e nos vizinhos dele.",ranks:[
  {d:175,t:1},
  {d:220,t:1,fx:fx("secura",100,2)},
  {d:270,t:1,fx:fx("secura",100,2),neighborFx:fx("secura",100,2)}]},
 ult:{name:"Sertão Sem Chuva",desc:"220% de dano em todos os inimigos, Secura em todos por 2 turnos (ninguém cura), e o Corpo Seco drena 10% do HP máximo de cada inimigo com Secura, curando o aliado com menos HP com o total drenado.",d:220,t:"all",fx:fx("secura",100,2),secoEx:1}},
{id:"negrinho",tags:["Folclore Brasileiro"],name:"Negrinho do Pastoreio",role:"Suporte / luz que acha o perdido",rare:true,hp:970,atk:109,def:12,color:"#e8b64c",sheet:1,pos:"3% 3%",art:"assets/negrinho-v56.webp",back:"assets/negrinho-v56.webp",artPos:"32% 52%",
 passive:"Vela da Madrinha: a primeira vez em cada turno que um aliado sofrer controle (Sonolento, Sono, Perdido, Confusão, Encantado, Medo, Secura ou Atordoado), o Negrinho ganha +1 orbe e esse aliado cura 6% do HP. Aliado que voltar de fora de campo ganha escudo de 8% do HP máximo.",
 h1:{name:"Caminho de Cera",desc:"A vela marca o caminho e o inimigo se perde: ★ 165% de dano em 1 inimigo e Perdido por 1 turno (precisão −20%); ★★ 210%, Perdido por 2 turnos e o aliado mais ferido cura 8% do HP; ★★★ 260%, Perdido forte por 2 turnos (−1 rank nas habilidades e precisão −20%) e o aliado mais ferido cura 12%.",ranks:[
  {d:165,t:1,fx:fx("perdido",20,1)},
  {d:210,t:1,fx:fx("perdido",20,2),h:8,ht:1},
  {d:260,t:1,fx:fx("perdidoForte",20,2),h:12,ht:1}]},
 ult:{name:"Achei o Perdido!",desc:"180% de dano em todos os inimigos, Perdido em todos por 1 turno e os aliados curam 12% do HP. Quem estava fora de campo volta na hora, com os buffs e debuffs retomados e escudo de 10% do HP máximo; se ninguém estava fora, todos os aliados ganham o escudo de 10%.",d:180,t:"all",fx:fx("perdido",20,1),negrinhoEx:1,h:12,ht:"all"}},
{id:"homemdosaco",tags:["Folclore Brasileiro"],name:"Homem do Saco",role:"Controle / roubo de vantagem",rare:true,hp:1030,atk:111,def:15,color:"#8a6a4a",sheet:1,pos:"3% 3%",art:"assets/homemdosaco-v56.webp",back:"assets/homemdosaco-v56.webp",artPos:"50% 12%",
 passive:"Saco Pesado: cada buff que ele arranca de um inimigo vira 1 carga de Peso (máx. 5), +3% de DEF por carga. Com 5 cargas, ele ganha escudo de 12% do HP máximo e o saco esvazia (cargas zeram).",
 h1:{name:"Arrasta pra Praça",desc:"Ele arrasta o inimigo pelo medo e esvazia os bolsos dele: ★ 170% de dano em 1 inimigo e Medo por 1 turno (ATQ −20%); ★★ 215%, Medo por 2 turnos e remove 1 buff do alvo; ★★★ 265%, Medo por 2 turnos e remove 1 buff do alvo e 1 buff de cada vizinho dele.",ranks:[
  {d:170,t:1,fx:fx("medo",20,1)},
  {d:215,t:1,fx:fx("medo",20,2),removeBuff:1},
  {d:265,t:1,fx:fx("medo",20,2),removeBuff:1,removeBuffNeighbor:1}]},
 ult:{name:"Dentro do Saco!",desc:"195% de dano em todos os inimigos, remove 1 buff de cada inimigo, Medo por 1 turno nos 2 inimigos de maior ATQ, e cada buff removido vira escudo para o aliado com menos HP (4% por buff, até 16%).",d:195,t:"all",homemEx:1}},
{id:"boitata",tags:["Folclore Brasileiro"],name:"Boitatá",role:"Guardiã / olhos de fogo",rare:true,hp:1120,atk:116,def:16,color:"#ff6a26",sheet:1,pos:"3% 3%",art:"assets/boitata-v56.webp",back:"assets/boitata-v56.webp",artPos:"42% 32%",
 passive:"Olhos de Farol: inimigo com Queimadura tem −15% de precisão contra aliados do Folclore Brasileiro. Inimigo sob controle do folclore que atacar a Boitatá recebe Queimadura de 5% por 2 turnos, 1x por turno. O fogo dela protege a mata.",
 h1:{name:"Olhar que Cega",desc:"Os olhos de fogo queimam e cegam a mira: ★ 170% de dano em 1 inimigo, Queimadura de 5% por 2 turnos e precisão −15% por 2 turnos; ★★ 215%, Queimadura forte de 8% por 2 turnos e precisão −20% por 2 turnos; ★★★ 270% no alvo, 110% nos vizinhos dele, e todos com Queimadura forte e precisão −20% por 2 turnos.",ranks:[
  {d:170,t:1,fx:fx("burn",5,2),fx2:fx("precDown",15,2)},
  {d:215,t:1,fx:fx("burn",8,2),fx2:fx("precDown",20,2)},
  {d:270,t:1,neighborSplash:110,fx:fx("burn",8,2),fx2:fx("precDown",20,2),neighborFx:fx("burn",8,2),neighborFx2:fx("precDown",20,2)}]},
 ult:{name:"Olhos da Mata!",desc:"215% de dano em todos os inimigos, Queimadura forte de 8% por 2 turnos e precisão −25% por 2 turnos em todos. Quem já estava queimando antes do golpe ganha Medo por 1 turno (ATQ −20%).",d:215,t:"all",fx:fx("burn",8,2),fx2:fx("precDown",25,2),boitataEx:1}},
{id:"xibungo",tags:["Folclore Brasileiro"],name:"Xibungo",role:"Predador / boca das costas",rare:true,hp:1080,atk:117,def:14,color:"#6a8f3a",sheet:1,pos:"3% 3%",art:"assets/xibungo-v56.webp",back:"assets/xibungo-v56.webp",artPos:"50% 14%",
 passive:"Fome Antiga: contra inimigo sob controle do folclore, ele rouba 15% do dano causado como HP. Em troca, recebe +8% de dano de quem não está sob controle — a fome dele só caça quem já está assombrado.",
 h1:{name:"Curva e Engole",desc:"Ele se curva e a boca das costas morde: ★ 175% de dano em 1 inimigo e Medo por 1 turno (ATQ −20%); ★★ 220%, Medo por 2 turnos e ele rouba 20% do dano como HP; ★★★ 275%, Medo por 2 turnos e, se o alvo já estiver sob controle do folclore, +20% de dano e rouba 25% do dano como HP.",ranks:[
  {d:175,t:1,fx:fx("medo",20,1)},
  {d:220,t:1,fx:fx("medo",20,2),stealDmgPct:20},
  {d:275,t:1,fx:fx("medo",20,2),stealDmgPct:25,xibungoBonus:20}]},
 ult:{name:"Boca das Costas!",desc:"225% de dano em todos os inimigos. O inimigo de maior ATQ é engolido: fora de campo por 1 turno, volta com ATQ −20% por 2 turnos. O Xibungo cura 10% do dano total da exclusiva, até 18% do HP máximo.",d:225,t:"all",xibungoEx:1}}

];
/* ===== Ajuste de ritmo das batalhas (teste no Space, 2026-12-23) =====
   Batalhas terminando rápido demais (4–6 turnos, morte já no 2º):
   dano geral −15% (via ATQ, base de todas as habilidades) e HP geral
   +10%, para TODOS os personagens — jogador e inimigos (a escala da
   Torre continua aplicada por cima destes valores). Meta: partidas
   de ~8–9 turnos. Aguardando aprovação de Jeferson antes de ir para
   a base geral do aplicativo; para reverter, basta remover este bloco. */
/* ===== Nivelamento dos novos (teste no Space, 2026-12-23) =====
   Pedido de Jeferson: os novos estavam absurdos (Ògúnjá e até o Ògún
   base). Dano dos 20 novos nivelado à média base comparável (mesmo
   papel e mesmo nº de alvos/rank dos 16 base) e depois +5% — o teto
   já embute os 5%: H1 em 1 alvo 220/280/335, em 2 alvos 175/220/270,
   em todos 125/150/190 (antes até 330 em todos, nível de EX base,
   cuja média em todos é 291); EX em todos até 305. Suporte com dano
   fica abaixo (Jagun, Mulambo, Nàná Ìbìrí, Oxolufan). ATQ dos novos
   nivelado ao papel: suporte 80–92 (antes 95–100), Ògúnjá 100,
   AYRÁ 102 (a passiva de +20% continua), caçadores/críticos como
   estavam. Povo da Rua: bônus do sacrifício 10/15/20%, EX +25%.
   Simulação (teste no Space, 2026-12-23): Povo da Rua com HP +10%
   e DEF +3 (morriam primeiro), exclusivo da companhia 20/30/40%.
   Contra sinergias o nerf (vampirismo 45/55/65%, ATQ −5%) baixou
   demais: metade voltou primeiro (48/58/68%, dano +2,5%) e, a
   pedido de Jeferson ("alimenta só um pouquinho"), o resto também
   voltou — vampirismo 50/60/70% e dano +2,5% adicional sobre o
   atual (ATQ logo abaixo). Só no Space, aguardando ele testar.
   Ògún base: H1 em 2 alvos 200/250/300 → 165/210/255 (média base
   em 2 alvos; a EX dele já estava abaixo da média). Kits, passivas
   e sinergias de raça/etiqueta intactos: o destaque dos novos vem
   deles, não de número bruto. HP/DEF não mexidos neste ajuste. */
CHARS.forEach(c=>{c.hp=Math.round(c.hp*1.10);c.atk=Math.round(c.atk*0.85)});
/* Povo da Rua (teste): nerf devolvido em duas metades de +2,5% de
   dano (ATQ é a base de H1 e EX), junto do vampirismo 50/60/70%.
   Sobrevivência um pouquinho maior (2026-12-23, só no Space):
   HP +5% e DEF +2 só neles, sem mexer no dano — contra sinergia
   forte eles morriam antes de girar o sacrifício. */
CHARS.forEach(c=>{if(c.race==="Povo da Rua"){c.atk=Math.round(c.atk*1.025*1.025);c.hp=Math.round(c.hp*1.05);c.def+=2}});
const byId={};CHARS.forEach(c=>byId[c.id]=c);
/* ===== Regra de seleção: mesmo orixá não entra duas vezes na mesma equipe,
   nem em variante diferente (Ọ̀ṣun/Ìpọ̀ndá, Ọ̀ṣọ́ọ̀sì/Ìbualámo, Lógun/Príncipe).
   Variante futura: basta declarar base:"<id do orixá base>" nela. ===== */
const baseOf=x=>{const c=typeof x==="string"?byId[x]:x;return c?(c.base||c.id):x};
const variantsOf=c=>CHARS.filter(x=>x.id!==c.id&&baseOf(x)===baseOf(c));
function teamConflict(id,teamIds){const other=(teamIds||[]).find(x=>x!==id&&baseOf(x)===baseOf(id));return other?byId[other]:null}
function drawValidTeam(n,pool){const used=new Set(),out=[];for(const c of shuffle(pool&&pool.length?pool:CHARS)){if(out.length>=(n||5))break;const b=baseOf(c);if(used.has(b))continue;used.add(b);out.push(c.id)}return out}
function sanitizeTeam(ids){const used=new Set(),out=[];for(const id of ids||[]){if(!byId[id]||used.has(baseOf(id)))continue;used.add(baseOf(id));out.push(id);if(out.length===5)break}if(out.length<5)for(const c of shuffle(CHARS)){if(out.length===5)break;if(used.has(baseOf(c)))continue;used.add(baseOf(c));out.push(c.id)}return out}

/* ===== Modo Aventura: Torre dos Orixás =====
   Times inimigos aleatórios, mas sempre com uma sinergia que faz sentido.
   Cada andar tem regra(s) com debuff permanente contra o jogador, mostrada
   antes da luta. Perdeu: tenta de novo o mesmo andar, mesmo time e regra.
   Venceu: sobe um andar, time e regra novos, dificuldade maior. */
const TOWER_TEAMS=[
 {name:"Guerreiros Brancos",desc:"Oxoguian, Jagun e Ògúnjá, o trio branco: ATQ e DEF sobem a cada um vivo, e Jagun cura e limpa os debuffs do grupo.",min:4,core:["oxoguian","jagun","ogunja"],pool:["ogun","xango","oba","oya","obatala"]},
 {name:"Família Real",desc:"Ọ̀ṣun Ìpọ̀ndá, Ọ̀ṣọ́ọ̀sì Ìbualámo e Lógun Príncipe: crítico altíssimo que acumula até acertar, escudo inicial e menos dano recebido.",min:4,core:["oxumiponda","oxossiibualamo","logunprincipe"],pool:["apaoka","osanyin","yemoja","ewa","oxumare"]},
 {name:"Orixás da Criação",desc:"Nàná Ìbìrí, Oxolufan e Èṣù Ònà, de roupas brancas: imunes a debuff, devolvem o que recebem e seguram qualquer burst.",min:7,core:["nanaibiri","oxolufan","esuona"],pool:["yemoja","xango","oya","ibeji","obaluaye"]},
 {name:"Família Unjí",desc:"Ọbalúayé, Ọ̀sányìn e Nàná juntos, com Ewà e Òṣùmàrè por perto: resistência a debuff, cura maior, doença e veneno mais fortes — com 4 membros, limpam debuff todo turno e um deles revive.",min:3,core:["obaluaye","osanyin","nana"],pool:["ewa","oxumare","yemoja","obatala"]},
 {name:"Caçadores da Jaqueira",desc:"Apáòká sustenta os caçadores: cura, escudo, revive, orbe e crítico garantido para Ọ̀ṣọ́ọ̀sì e Lógun Ẹ̀dẹ caçarem o alvo mais fraco.",min:1,core:["apaoka"],hunters:2,pool:["osanyin","ewa","oxumare","ibeji","yemoja","esu"]},
 {name:"Guerreiros de Ògún",desc:"Ògún forja os guerreiros: +ATQ, menos dano recebido, escudo e orbe sempre que um guerreiro é atingido.",min:1,core:["ogun"],pool:["xango","oya","oba","ayra","oxoguian","jagun"]},
 {name:"Doença e Morte",desc:"Ọbalúayé e Nàná espalham doença e acúmulos de Morte enquanto Ọ̀sányìn e Ọ̀ṣun mantêm o time de pé.",min:2,core:["obaluaye","nana"],pool:["osanyin","oxum","obatala","yemoja","oxumare"]},
 {name:"Controle dos Caminhos",desc:"Èṣù, Ìbéjì e Òṣùmàrè roubam orbes e buffs, confundem e atrasam suas exclusivas.",min:1,core:["esu","ibeji"],pool:["oxumare","ewa","yemoja","oxossi","logun"]},
 {name:"Fogo e Tempestade",desc:"Ṣàngó e Ọya queimam a equipe inteira em área, com AYRÁ INTILÉ e Èṣù pressionando quem tentar curar.",min:2,core:["xango","oya"],pool:["ayra","esu","oxumare","oba","ogun"]},
 {name:"Fogo Vivo",desc:"Ṣàngó Aganjú, Ọya — Raio de Fogo e Èṣù Iná, o trio do fogo: os ataques incendeiam, o dano em quem está queimando sobe, a queimadura dura mais e quem cai queimando espalha o fogo para o resto do time.",min:3,core:["xangoaganju","oyaraiofogo","esuina"],pool:["ogun","oba","ayra","oxumare","obaluaye"]},
 {name:"Águas que Sustentam",desc:"Ọ̀sányìn, Yemoja, Ọ̀ṣun e Ọ̀bàtálá: cura, escudo, limpeza de debuffs e revive — derrubar alguém exige foco total.",min:1,core:["osanyin","yemoja"],pool:["oxum","obatala","nana","ibeji","apaoka"]},
 {name:"Caçada Precisa",desc:"Caçadores com marca e crítico garantido em quem tem escudo ou marca: ninguém ferido fica escondido.",min:3,core:[],hunters:2,pool:["apaoka","ewa","esu","ibeji","oxumare","osanyin"]},
 {name:"Povo da Rua",desc:"A Companhia de Èṣù em campo: antes da H1, cada entidade sacrifica HP de um aliado e a mesma habilidade bate com dano extra; sacrificando companheiro de rua, o dano é maior e o vampirismo cura quem foi sacrificado. Tranca Rua fecha cura e buff, Padilha rouba buff e encanta, Mulambo limpa o time — e as exclusivas sacrificam o próprio HP para bater forte e curar a equipe.",min:3,core:["trancarua","padilha","mulambo"],pool:["tiriri","marabo","setesaias","esu","ewa","ibeji"]},
 {name:"Folclore Brasileiro",desc:"As lendas juntas contando a história: Cuca põe Sonolento e Sono, Saci esquiva e some, Curupira faz todo mundo se perder — e quem está sob controle do folclore apanha +8% de dano por Folclore vivo (História Contada, até +24%).",min:3,core:["cuca","saci","curupira"],pool:["mula","iara","boto","lobisomem","corposeco","negrinho","homemdosaco","boitata","xibungo","ewa","ibeji"]}
];
const HUNTER_IDS=["oxossi","oxossiibualamo","logun","logunprincipe"];
function towerTeam(floor,lastName){
  const boss=floor%5===0;
  let options=TOWER_TEAMS.filter(t=>floor>=t.min);
  if(boss)options=options.filter(t=>t.core.length>=3).length?options.filter(t=>t.core.length>=3):options;
  const fresh=options.filter(t=>t.name!==lastName);
  const tpl=(fresh.length?fresh:options)[ri(0,(fresh.length?fresh:options).length-1)];
  const ids=tpl.core.slice();
  if(tpl.hunters){
    const bases=shuffle(["oxossi","logun"]);
    bases.slice(0,tpl.hunters).forEach(b=>{
      const variants=HUNTER_IDS.filter(id=>baseOf(id)===b);
      ids.push(variants[ri(0,variants.length-1)]);
    });
  }
  for(const id of shuffle(tpl.pool)){if(ids.length>=5)break;if(!ids.includes(id)&&!ids.some(x=>baseOf(x)===baseOf(id)))ids.push(id)}
  return {ids:sanitizeTeam(ids),name:tpl.name,desc:tpl.desc};
}
/* Regras do andar: debuff permanente (não sai com limpeza) contra o jogador.
   A intensidade cresce a cada 5 andares. */
const TOWER_RULES=[
 {id:"atkDown",name:"Axé Pesado",desc:v=>"Seu time tem −"+v+"% de ATQ a batalha inteira.",val:t=>8+t*4},
 {id:"defDown",name:"Corpo Aberto",desc:v=>"Seu time tem −"+v+" pontos de DEF a batalha inteira.",val:t=>6+t*3},
 {id:"healDown",name:"Águas Turvas",desc:v=>"Toda cura do seu time é "+v+"% menor.",val:t=>20+t*10},
 {id:"poison",name:"Veneno da Torre",desc:v=>"No começo de cada turno seu, cada orixá seu perde "+v+"% do HP.",val:t=>2+t},
 {id:"enemyCrit",name:"Olho do Caçador",desc:v=>"Os inimigos têm +"+v+"% de chance de crítico.",val:t=>10+t*5},
 {id:"enemyShield",name:"Muralha Viva",desc:v=>"Os inimigos começam a batalha com escudo de "+v+"% do HP.",val:t=>10+t*5},
 {id:"enemyOrbs",name:"Axé Adiantado",desc:v=>"Os inimigos começam a batalha com "+v+" orbe(s) de Axé.",val:t=>Math.min(3,1+t)},
 {id:"enemyRegen",name:"Raiz que Cura",desc:v=>"No começo do turno inimigo, cada inimigo recupera "+v+"% do HP.",val:t=>2+t},
 {id:"longDebuff",name:"Praga Demorada",desc:v=>"Debuffs no seu time duram +"+v+" turno(s).",val:t=>1},
 {id:"enemyResist",name:"Pele de Pedra",desc:v=>"Os inimigos têm "+v+"% de resistência a debuffs.",val:t=>20+t*10},
 {id:"shieldDown",name:"Escudo Rachado",desc:v=>"Escudos do seu time valem "+v+"% menos.",val:t=>25+t*10},
 {id:"critDown",name:"Mira Embaçada",desc:v=>"Seu time tem −"+v+"% de chance de crítico.",val:t=>10+t*5},
 {id:"enemyRevive",name:"Guardião que Volta",desc:v=>"O primeiro inimigo que cair levanta com "+v+"% do HP, 1x na batalha.",val:t=>15+t*5},
 {id:"areaUp",name:"Eco da Torre",desc:v=>"Habilidades inimigas em área causam +"+v+"% de dano.",val:t=>12+t*6}
];
let gameMode="free"; // "free" | "tower" | "pvp"
let tower={floor:1,best:1,wins:0,enemyIds:null,teamName:null,teamDesc:null,rules:[],lastTeam:null,lastRules:[]};
/* Progresso da Torre salvo neste aparelho: fechou o jogo, ao abrir de novo
   continua no andar em que parou, com o mesmo time inimigo e a mesma regra. */
const TOWER_SAVE_KEY="jogo-dos-orixas:torre:v1";
function saveTower(){
  try{localStorage.setItem(TOWER_SAVE_KEY,JSON.stringify({
    floor:tower.floor,best:tower.best,wins:tower.wins,
    enemyIds:tower.enemyIds,teamName:tower.teamName,teamDesc:tower.teamDesc,
    rules:tower.rules.map(r=>({id:r.id,val:r.val})),
    lastTeam:tower.lastTeam,lastRules:tower.lastRules}))}catch(e){}
  if(typeof syncAccountFromGame==="function")syncAccountFromGame();
}
function loadTower(){
  try{
    const s=JSON.parse(localStorage.getItem(TOWER_SAVE_KEY)||"null");
    if(!s)return;
    const floor=Math.floor(Number(s.floor));
    if(!(floor>=1))return;
    tower.floor=floor;
    tower.best=Math.max(floor,Math.floor(Number(s.best))||floor);
    tower.wins=Math.max(0,Math.floor(Number(s.wins))||0);
    const ids=Array.isArray(s.enemyIds)?s.enemyIds.filter(id=>byId[id]):[];
    const rules=Array.isArray(s.rules)?s.rules.map(r=>{
      const def=TOWER_RULES.find(x=>x.id===(r&&r.id));if(!def)return null;
      const val=Number(r.val),v=isFinite(val)?val:def.val(towerTier(floor));
      return {id:def.id,name:def.name,val:v,desc:def.desc(v)};
    }).filter(Boolean):[];
    if(ids.length===5&&rules.length&&typeof s.teamName==="string"&&typeof s.teamDesc==="string"){
      tower.enemyIds=ids;tower.teamName=s.teamName;tower.teamDesc=s.teamDesc;tower.rules=rules;
    }
    tower.lastTeam=typeof s.lastTeam==="string"?s.lastTeam:tower.teamName;
    tower.lastRules=Array.isArray(s.lastRules)
      ?s.lastRules.filter(id=>TOWER_RULES.some(r=>r.id===id))
      :tower.rules.map(r=>r.id);
  }catch(e){}
}
loadTower();
function updateTowerModeBtn(){
  const b=$("btnModeTower");if(!b)return;
  const s=b.querySelector("small");
  if(s)s.textContent=tower.floor>1
    ?"continuar no andar "+tower.floor+" (salvo)"
    :"Torre dos Orixás: suba os andares";
}
function towerTier(floor){return Math.min(4,Math.floor((floor-1)/5))}
function towerScaling(floor){
  const boss=floor%5===0;
  return {boss,
    hp:Math.min(2.3,(0.9+0.045*(floor-1))*(boss?1.12:1)),
    atk:Math.min(1.95,(0.9+0.035*(floor-1))*(boss?1.1:1))};
}
function ensureTowerFloor(){
  if(tower.enemyIds)return;
  const t=towerTeam(tower.floor,tower.lastTeam);
  tower.enemyIds=t.ids;tower.teamName=t.name;tower.teamDesc=t.desc;tower.lastTeam=t.name;
  const nRules=tower.floor>=16?3:tower.floor>=8?2:1;
  let pool=TOWER_RULES.filter(r=>!tower.lastRules.includes(r.id));
  if(pool.length<nRules)pool=TOWER_RULES.slice();
  tower.rules=shuffle(pool).slice(0,nRules).map(r=>({id:r.id,name:r.name,val:r.val(towerTier(tower.floor)),desc:r.desc(r.val(towerTier(tower.floor)))}));
  tower.lastRules=tower.rules.map(r=>r.id);
  saveTower(); // andar sorteado já fica salvo, mesmo sem lutar
}
function towerRule(id){return (typeof B!=="undefined"&&B&&(B.mode==="tower"||B.mode==="campaign"))?B.rules.find(r=>r.id===id):null}

/* Recompensa DIÁRIA da Torre (Fase 4): faixa pelo RECORDE de andar
   da conta, números aprovados por Jeferson; coletável 1x/dia aqui
   na Torre ou na tela de Missões. Subir de faixa depois de coletar
   não muda o valor de hoje — o maior vale a partir de amanhã. */
const TOWER_DAILY_TIERS=[[1,50],[10,100],[20,150],[30,200],[50,250],[75,300],[100,400]];
function towerDailyReward(best){
  const b=Math.max(1,Math.floor(Number(best)||1));
  let cur=TOWER_DAILY_TIERS[0],next=null;
  for(const t of TOWER_DAILY_TIERS){if(b>=t[0])cur=t;else{next=t;break}}
  return {floor:b,coins:cur[1],tierFloor:cur[0],
    nextFloor:next?next[0]:null,nextCoins:next?next[1]:null,
    missing:next?next[0]-b:0};
}
function towerDailyHtml(){
  const r=towerDailyReward(tower.best);
  const claimed=typeof towerDailyClaimedToday==="function"&&towerDailyClaimedToday();
  const td=claimed&&typeof account!=="undefined"&&account?account.rewards.towerDaily:null;
  return "<div class='tower-weekly'>🎁 <b>"+(claimed?td.amount:r.coins)+" moedas"+(claimed?" coletadas hoje ✓":"/dia")+"</b>"+
    " · recorde: andar "+r.floor+
    (r.nextFloor?" · faltam <b>"+r.missing+"</b> p/ <b>"+r.nextCoins+"/dia</b>":" · faixa máxima 🏆")+
    "<div class='tower-daily-claim'><button type='button' class='btn primary' id='btnTowerDailyClaim'"+(claimed?" disabled":"")+">"+
    (claimed?"✓ Recompensa de hoje coletada · volta amanhã"
      :"🎁 Coletar · +"+r.coins+" moedas")+"</button></div></div>";
}
function renderTowerPanel(){
  updateTowerModeBtn();
  const p=$("towerPanel");if(!p)return;
  p.classList.toggle("hidden",gameMode!=="tower");
  if(gameMode!=="tower")return;
  ensureTowerFloor();
  const sc=towerScaling(tower.floor);
  const floors=[0,1,2,3,4,5,6].map(i=>{
    const f=tower.floor-3+i;if(f<1)return '<i style="height:14px;opacity:.25"></i>';
    const cls=(f<tower.floor?"done":f===tower.floor?"now":"")+((f%5===0)?" boss":"");
    return '<i class="'+cls+'" style="height:'+(16+((f-1)%5)*7)+'px" title="Andar '+f+'"></i>';
  }).join("");
  const TOWER_SHORT={
   "Guerreiros Brancos":"trio branco: ATQ/DEF sobem com cada um vivo; Jagun cura e limpa.",
   "Família Real":"crítico alto que acumula, escudo inicial e menos dano recebido.",
   "Orixás da Criação":"roupas brancas: imunes a debuff e seguram qualquer burst.",
   "Família Unjí":"resistência a debuff, cura maior, doença e veneno fortes; revive com 4.",
   "Caçadores da Jaqueira":"Apáòká sustenta os caçadores no alvo mais fraco.",
   "Guerreiros de Ògún":"Ògún dá +ATQ, escudo e orbe aos guerreiros atingidos.",
   "Doença e Morte":"doença e acúmulos de Morte, com cura mantendo o time de pé.",
   "Controle dos Caminhos":"roubam orbes e buffs, confundem e atrasam suas exclusivas.",
   "Fogo e Tempestade":"queimam a equipe em área e pressionam quem cura.",
   "Fogo Vivo":"trio do fogo: incendeiam, queimadura dura mais e se espalha na queda.",
   "Águas que Sustentam":"cura, escudo, limpeza e revive: derrubar exige foco total.",
   "Caçada Precisa":"marca e crítico garantido: ninguém ferido fica escondido.",
   "Povo da Rua":"sacrificam aliado antes da H1 por dano extra, com vampirismo de rua.",
   "Folclore Brasileiro":"controle em cadeia: Sonolento, Perdido, Confusão — História Contada pune quem está assombrado."};
  /* Quadrado principal enxuto: andar, recorde, recompensa, regras do
     andar e time inimigo dentro dele, Montar time no fim. Marco de pó
     e baús foram para o botão ℹ Sobre a Torre. */
  const teamReady=typeof selected!=="undefined"&&selected.length===5;
  p.innerHTML="<div class='tower-hero'>"+
   "<div class='th-floor'>🗼 Torre — Andar "+tower.floor+(sc.boss?" · Guardião":"")+"</div>"+
   "<div class='th-meta'>Recorde: andar "+tower.best+(tower.wins?" · "+tower.wins+" vitória(s)":"")+"</div>"+towerDailyHtml()+
   "<div class='tower-in'>"+
   "<h3>Regras do andar</h3>"+
   tower.rules.map(r=>"<span class='rule-chip'><b>⚠ "+r.name+":</b> "+r.desc+"</span>").join("")+
   "<h3>Time inimigo — "+tower.teamName+
   " <span class='th-hpatq'>HP "+Math.round(sc.hp*100)+"% · ATQ "+Math.round(sc.atk*100)+"%</span></h3>"+
   (TOWER_SHORT[tower.teamName]?"<p class='tower-short'>"+TOWER_SHORT[tower.teamName]+"</p>":"")+
   "<div class='tower-team'>"+tower.enemyIds.map(id=>"<span>"+byId[id].name+"</span>").join("")+"</div>"+
   "</div>"+
   "<div class='tower-floors' aria-hidden='true'>"+floors+"</div>"+
   "<button type='button' class='btn primary' id='btnTowerGo'>👥 Montar time para o andar "+tower.floor+
   (teamReady?" (meu time salvo)":"")+"</button></div>"+
   (tower.floor>1
     ?"<div class='tower-reset-row'><button class='tower-reset' id='btnTowerReset' type='button'>↺ Recomeçar do andar 1</button></div>"
     :"");
  const tgo=$("btnTowerGo");
  if(tgo)tgo.addEventListener("click",showSelectScreen);
  const tdc=$("btnTowerDailyClaim");
  if(tdc)tdc.addEventListener("click",()=>{
    if(typeof claimTowerDaily==="function"&&claimTowerDaily())renderTowerPanel();
  });
  const rb=$("btnTowerReset");
  if(rb)rb.addEventListener("click",()=>{
    if(rb.dataset.armed!=="1"){
      rb.dataset.armed="1";rb.classList.add("armed");
      rb.textContent="Tem certeza? Toque de novo para voltar ao andar 1";
      return;
    }
    tower.floor=1;tower.wins=0;tower.enemyIds=null;tower.teamName=null;
    tower.teamDesc=null;tower.rules=[];tower.lastTeam=null;tower.lastRules=[];
    ensureTowerFloor(); // sorteia o andar 1 e salva (o recorde fica)
    renderTowerPanel();renderSelect();
  });
}

/* ===== Campanha: Caminho do Axé =====
   Jornada com objetivo: 6 capítulos por família/reino, 20 fases cada
   (120 no total; marcos na 5 mini-chefão, 10 elite, 15 guardião e
   20 chefão — decisão do Jeferson, 2026-12-25: capítulo de 5 fases
   era pequeno demais),
   desbloqueio em sequência, regra própria por fase (reaproveita as
   regras da Torre), chefão no fim do capítulo, estrelas + Axé por fase
   e recompensa cosmética por capítulo (título + cor do anel dos
   aliados no campo). Progresso salvo neste aparelho. Balanceamento,
   kits, cutscenes, Torre e PvP intactos. */
const CAMPAIGN=[
 {name:"Capítulo 1 — Encruzilhada",sub:"Os caminhos se cruzam: controle, orbes e travessura.",color:"#d64541",
  reward:{id:"caminho",title:"Filho do Caminho",ring:"#ff5a3c"},
  stages:[
   {name:"Primeira Encruzilhada",story:"A jornada começa onde todos os caminhos se encontram. Èṣù observa quem chega — e cobra atenção de quem passa.",team:["esu", "ibeji", "oxumare", "osanyin", "ewa"],rule:"critDown",val:8},
   {name:"Pedra e Folha",story:"Èṣù cobra o pedágio e Ọ̀sányìn esconde a folha certa. Passe sem tropeçar.",team:["esu", "osanyin", "oxossi", "ibeji", "ewa"],rule:"atkDown",val:6},
   {name:"Riso dos Gêmeos",story:"Ìbéjì riem de quem mira sempre no mesmo alvo. Espalhe o dano com calma.",team:["ibeji", "esu", "logun", "oxum", "ewa"],rule:"critDown",val:10},
   {name:"Arco-Íris Torto",story:"Òṣùmàrè gira o céu e os buffs mudam de dono. Nada fica onde estava.",team:["oxumare", "ewa", "nana", "oxossi", "osanyin"],rule:"healDown",val:15},
   {name:"Travessura dos Ìbéjì",story:"Mini-chefão: os gêmeos escondem as cartas do caminho. Quem se distrai, perde o turno.",team:["ibeji", "esu", "ewa", "oxossi", "logun"],rule:"enemyOrbs",val:1},
   {name:"Caçada que se Perde",story:"Ọ̀ṣọ́ọ̀sì e Lógun Ẹ̀dẹ somem na névoa de Ewà. Mire antes que a trilha feche.",team:["oxossi", "logun", "ewa", "esu", "osanyin"],rule:"defDown",val:5},
   {name:"Água na Encruzilhada",story:"Ọ̀ṣun e Yemoja molham a pedra de Èṣù: o time inimigo se recupera sem parar.",team:["oxum", "yemoja", "ibeji", "oxumare", "esu"],rule:"enemyRegen",val:2},
   {name:"Névoa Baixa",story:"A névoa desce até os joelhos e a doença anda junto. Debuff aqui pega mal.",team:["ewa", "osanyin", "obaluaye", "ibeji", "oxumare"],rule:"enemyResist",val:18},
   {name:"Troca de Lugares",story:"Èṣù troca os caminhos no meio da luta e o dano em área ecoa.",team:["esu", "oxumare", "logun", "nana", "ewa"],rule:"areaUp",val:10},
   {name:"Ciclo da Serpente",story:"Elite: Òṣùmàrè gira o céu e troca os buffs de lugar. Nada fica onde estava.",team:["oxumare", "esu", "nana", "yemoja", "oxum"],rule:"healDown",val:20},
   {name:"Folha que Esconde",story:"Ọ̀sányìn cobre os caçadores de folha: escudo do seu time vale menos.",team:["osanyin", "ewa", "oxossi", "obaluaye", "ibeji"],rule:"shieldDown",val:22},
   {name:"Dois Caminhos, Um Preço",story:"Èṣù mostra dois caminhos e cobra nos dois. O crítico inimigo está afiado.",team:["esu", "ibeji", "oxum", "logun", "oxumare"],rule:"enemyCrit",val:10},
   {name:"Lama na Soleira",story:"Nàná e Ọbalúayé deixam lama e doença na porta da encruzilhada, e Lógun Ẹ̀dẹ caça na névoa de Ewà.",team:["nana", "obaluaye", "logun", "ewa", "yemoja"],rule:"poison",val:2},
   {name:"Sete Voltas",story:"Sete voltas na encruzilhada e o Axé do seu time fica pesado.",team:["oxumare", "esu", "ewa", "oxossi", "oxum"],rule:"atkDown",val:10},
   {name:"Névoa de Ewà",story:"Guardião: a névoa cobre a estrada e os alvos somem da vista. Mire com calma.",team:["ewa", "ibeji", "osanyin", "obaluaye", "oxumare"],rule:"enemyResist",val:16},
   {name:"Guardiões Menores",story:"Os guardiões menores fecham a passagem com escudo e cura.",team:["esu", "osanyin", "ewa", "logun", "yemoja"],rule:"enemyShield",val:8},
   {name:"O Riso Vira Armadilha",story:"O riso dos gêmeos vira armadilha: quem acerta crítico, tropeça.",team:["ibeji", "esu", "oxumare", "oxum", "obaluaye"],rule:"critDown",val:10},
   {name:"Estrada Sem Placa",story:"Sem placa e sem trilha: caçadores e névoa abrem seu corpo para o dano.",team:["ewa", "oxossi", "logun", "nana", "esu"],rule:"defDown",val:6},
   {name:"Antes do Guardião",story:"A última pedra antes do guardião: o primeiro que cair, levanta.",team:["esu", "ibeji", "ewa", "nana", "oxum"],rule:"enemyRevive",val:12},
   {name:"Guardião da Encruzilhada",story:"Chefão do capítulo: Èṣù Ònà fecha e abre os caminhos ao mesmo tempo. Vença para ganhar o título Filho do Caminho.",team:["esuona", "ibeji", "oxumare", "ewa", "osanyin"],rule:"enemyShield",val:8}
  ]},
 {name:"Capítulo 2 — Guerreiros",sub:"Forja, trovão e vento: o reino de quem abre estrada na luta.",color:"#3f7fbf",
  reward:{id:"forja",title:"Escudo da Forja",ring:"#7ec8ff"},
  stages:[
   {name:"Estrada de Ògún",story:"Ògún afia os guerreiros. Cada golpe recebido vira Axé para a forja.",team:["ogun", "xango", "oya", "oba", "ayra"],rule:"atkDown",val:10},
   {name:"Ferro Quente",story:"O ferro ainda quente corta a defesa de quem encosta.",team:["ogun", "oba", "xango", "esu", "oxumare"],rule:"defDown",val:6},
   {name:"Vento nas Lanças",story:"Ọya empurra as lanças com o vento e o dano se espalha.",team:["oya", "ogun", "ayra", "oba", "logun"],rule:"areaUp",val:12},
   {name:"Escudo da Estrada",story:"Ọ̀bàtálá segura a estrada: os guerreiros começam de escudo levantado.",team:["obatala", "ogun", "xango", "ayra", "oya"],rule:"enemyShield",val:12},
   {name:"Machado de Ṣàngó",story:"Mini-chefão: o trovão cai em área e a queimadura fica. Não junte o time no mesmo lugar.",team:["xango", "oya", "ogun", "oxumare", "esu"],rule:"areaUp",val:14},
   {name:"Forja Acesa",story:"A forja acesa deixa o machado de Ṣàngó ainda mais certeiro.",team:["ogun", "xango", "oba", "ayra", "esu"],rule:"enemyCrit",val:12},
   {name:"Branco na Poeira",story:"Oxoguian e Jagun aparecem na poeira da estrada, subindo ATQ e DEF.",team:["oxoguian", "jagun", "ogun", "oya", "xango"],rule:"atkDown",val:12},
   {name:"Rio que Corta",story:"Ọba corta a margem e a cura do seu time chega mais fraca.",team:["oba", "oya", "ogun", "ayra", "oxum"],rule:"healDown",val:25},
   {name:"Trovão Baixo",story:"O trovão baixo queima devagar, turno após turno.",team:["xango", "ogun", "oba", "esu", "oxumare"],rule:"poison",val:3},
   {name:"Vento de Ọya",story:"Elite: Ọya gira e espalha fogo em todos. Cure antes que a queimadura acumule.",team:["oya", "xango", "oba", "ayra", "ogun"],rule:"poison",val:3},
   {name:"Trio em Formação",story:"O trio branco completo em formação: debuff quase não pega neles.",team:["oxoguian", "jagun", "ogunja", "xango", "oya"],rule:"enemyResist",val:24},
   {name:"Machado e Espada",story:"Machado, espada e cura de Jagun: seu corpo fica aberto.",team:["xango", "oxoguian", "ogun", "oba", "jagun"],rule:"defDown",val:8},
   {name:"Guarda da Forja",story:"AYRÁ INTILÉ guarda a forja com os brancos de escudo levantado.",team:["ayra", "ogunja", "jagun", "oba", "xango"],rule:"enemyShield",val:14},
   {name:"Vendaval de Ferro",story:"Ọya e Ògúnjá levantam um vendaval de ferro que embaça sua mira.",team:["oya", "ogunja", "xango", "oba", "esu"],rule:"critDown",val:12},
   {name:"Guarda Branca",story:"Guardião: Oxoguian, Jagun e Ògúnjá — o trio branco sobe ATQ e DEF a cada um vivo.",team:["oxoguian", "jagun", "ogunja", "obatala", "xango"],rule:"defDown",val:8},
   {name:"Estrada Tomada",story:"Os guerreiros tomaram a estrada inteira e seu ATQ pesa.",team:["ogun", "ayra", "xango", "oya", "oba"],rule:"atkDown",val:14},
   {name:"Brancos sem Recuo",story:"Os brancos não recuam: recuperam vida a cada turno.",team:["oxoguian", "jagun", "ogunja", "ayra", "obatala"],rule:"enemyRegen",val:3},
   {name:"Céu de Oyó",story:"O céu de Oyó troveja em área sobre o seu time.",team:["xango", "oya", "ayra", "ogunja", "oba"],rule:"areaUp",val:16},
   {name:"Porta da Forja",story:"AYRÁ INTILÉ espera na porta da forja, com o trio branco ao lado.",team:["ayra", "oxoguian", "ogunja", "xango", "jagun"],rule:"enemyCrit",val:14},
   {name:"AYRÁ INTILÉ, o Guardião",story:"Chefão do capítulo: AYRÁ INTILÉ guarda a estrada com os guerreiros brancos. Vença para ganhar o título Escudo da Forja — e ele entra na sua coleção.",team:["ayra", "oxoguian", "jagun", "ogunja", "xango"],rule:"enemyCrit",val:14}
  ]},
 {name:"Capítulo 3 — Águas e Família Real",sub:"Rio, mar e caça: cura forte, marca e crítico que acumula.",color:"#f0b93e",
  reward:{id:"rio",title:"Espelho do Rio",ring:"#ffc93c"},
  stages:[
   {name:"Água Doce de Ọ̀ṣun",story:"Ọ̀ṣun cura e envenena na mesma água. Derrubar alguém exige foco.",team:["oxum", "yemoja", "oba", "logun", "apaoka"],rule:"healDown",val:25},
   {name:"Margem Dourada",story:"Na margem dourada, sua mira embaça no reflexo do rio.",team:["oxum", "logun", "oxossi", "yemoja", "ewa"],rule:"critDown",val:10},
   {name:"Maré Mansa",story:"A maré mansa de Yemoja recupera o time inimigo sem pressa.",team:["yemoja", "oxum", "nana", "ibeji", "obatala"],rule:"enemyRegen",val:3},
   {name:"Flecha no Rio",story:"A flecha de Ọ̀ṣọ́ọ̀sì abre seu corpo antes da caçada começar.",team:["oxossi", "logun", "apaoka", "osanyin", "oxum"],rule:"defDown",val:6},
   {name:"Mar de Yemoja",story:"Mini-chefão: o mar sustenta o time inteiro — escudo, cura e revive.",team:["yemoja", "oxum", "obatala", "nana", "ibeji"],rule:"enemyRegen",val:3},
   {name:"Caçadores da Margem",story:"Apáòká sustenta os caçadores e seu escudo racha na margem.",team:["apaoka", "oxossi", "logun", "ewa", "osanyin"],rule:"shieldDown",val:26},
