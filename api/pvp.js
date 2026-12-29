const crypto=require('crypto');
const {PREFIX,sha,codeHashes,redis,redisPipeline,parseJson,adminOk,readBody}=require('./_redis');

/* Mitologia Afro-Brasileira — PvP + social no Upstash Redis (v41).
   Mesma interface e mesmas respostas da versao Blob; muda so onde
   o servidor guarda os dados. Modelo economico:
   - ativacoes/jogadores/pares em hashes (1 comando por leitura);
   - ranking em sorted sets; mensagens em listas por par;
   - fila em sorted set; ticket/partida/submissao/heartbeat/saida
     em chaves proprias com TTL, para nao acumular lixo;
   - presenca social no maximo a cada 5 min no cliente, entao
     "online" considera os ultimos 6 min. */
const K={
  activations:PREFIX+'activations',
  players:PREFIX+'players',
  rankTower:PREFIX+'rank:tower',
  rankCampaign:PREFIX+'rank:campaign',
  pairs:PREFIX+'pairs',
  queue:PREFIX+'pvp:queue',
  matchLock:PREFIX+'pvp:match-lock'
};
const ticketKey=t=>PREFIX+'pvp:ticket:'+t;
const matchKey=id=>PREFIX+'pvp:match:'+id;
const subKey=(id,idx,round)=>PREFIX+'pvp:sub:'+id+':'+idx+':'+round;
const hbKey=(id,idx)=>PREFIX+'pvp:hb:'+id+':'+idx;
const leftKey=(id,idx)=>PREFIX+'pvp:left:'+id+':'+idx;
const msgKey=pair=>PREFIX+'msgs:'+pair;
const unreadKey=id=>PREFIX+'unread:'+id;
const ONLINE_MS=6*60*1000;
const TICKET_TTL=45;          // fila: poll a cada 3s renova
const MATCHED_TICKET_TTL=600; // tempo de o outro lado achar a partida
const MATCH_TTL=4*60*60;
const HB_TTL=90;              // heartbeat a cada 10s; stale >45s = abandono

const BASE={esu:'esu',ogun:'ogun',oxossi:'oxossi',osanyin:'osanyin',obaluaye:'obaluaye',oxumare:'oxumare',xango:'xango',logun:'logun',oxum:'oxum',oya:'oya',yemoja:'yemoja',nana:'nana',obatala:'obatala',ibeji:'ibeji',ewa:'ewa',oba:'oba',ayra:'ayra',oxoguian:'oxoguian',jagun:'jagun',oxumiponda:'oxum',oxossiibualamo:'oxossi',logunprincipe:'logun',apaoka:'apaoka',nanaibiri:'nana',oxolufan:'obatala',esuona:'esu',ogunja:'ogun',xangoaganju:'xango',oyaraiofogo:'oya',esuina:'esu',trancarua:'trancarua',tiriri:'tiriri',marabo:'marabo',padilha:'padilha',mulambo:'mulambo',setesaias:'setesaias'};

function credentials(body){
  const code=String(body.code||'').trim().toUpperCase(),deviceId=String(body.deviceId||'');
  if(!code||deviceId.length<8)return null;
  const h=sha(code);
  if(!codeHashes().includes(h))return null;
  return {code,deviceId,codeHash:h,deviceHash:sha(deviceId),wm:sha('wm:'+code).slice(0,16)};
}
function activationOk(raw,deviceId){
  const act=parseJson(raw,null);
  return !!(act&&!act.revoked&&act.deviceId===deviceId);
}
async function auth(body){
  const who=credentials(body);
  if(!who)return null;
  const raw=await redis(['HGET',K.activations,who.codeHash]);
  return activationOk(raw,who.deviceId)?who:null;
}
const playerIdOf=who=>sha('player:'+who.codeHash).slice(0,24);
/* Autenticacao + jogador numa pipeline (2 comandos, 1 requisicao). */
async function authWithPlayer(body){
  const who=credentials(body);
  if(!who)return null;
  const id=playerIdOf(who);
  const [actRaw,playerRaw]=await redisPipeline([
    ['HGET',K.activations,who.codeHash],
    ['HGET',K.players,id]
  ]);
  if(!activationOk(actRaw,who.deviceId))return null;
  return {who,prev:parseJson(playerRaw,null)};
}

function validTeam(team){
  if(!Array.isArray(team)||team.length!==5)return false;
  const bases=new Set();
  for(const id of team){if(!BASE[id]||bases.has(BASE[id]))return false;bases.add(BASE[id]);}
  return true;
}
const cleanText=(v,max)=>String(v==null?'':v).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
const clampInt=(v,min,max,def)=>{const n=Math.floor(Number(v));return Number.isFinite(n)?Math.max(min,Math.min(max,n)):def};
function cleanProfile(p){
  p=(p&&typeof p==='object')?p:{};
  const photo=(typeof p.photo==='string'&&p.photo.length<90000&&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo))?p.photo:'';
  return {name:cleanText(p.name,40)||'Jogador',bio:cleanText(p.bio,160),
    age:(Number(p.age)>=5&&Number(p.age)<=120)?Math.floor(Number(p.age)):null,
    gender:['masculino','feminino','outro'].includes(p.gender)?p.gender:'',
    santo:cleanText(p.santo,40),orunko:cleanText(p.orunko,60),
    avatarCharId:BASE[p.avatarCharId]?p.avatarCharId:null,
    photo,title:cleanText(p.title,60)};
}
function cleanProgress(p){
  p=(p&&typeof p==='object')?p:{};
  return {towerBest:clampInt(p.towerBest,1,9999,1),towerFloor:clampInt(p.towerFloor,1,9999,1),
    campaignStage:clampInt(p.campaignStage,0,500,0),campaignDone:clampInt(p.campaignDone,0,500,0),
    campaignTotal:clampInt(p.campaignTotal,1,500,60),stars:clampInt(p.stars,0,1500,0),
    axe:clampInt(p.axe,0,100000000,0)};
}
const towerScore=pr=>pr.towerBest*100000+pr.campaignDone;
const campaignScore=pr=>pr.campaignDone*100000+pr.stars*100+pr.towerBest;

/* Cria/atualiza o jogador. Sem perfil/progresso novos e com registro
   existente, so renova a presenca se ela estiver velha (>5 min):
   acoes sociais nao gastam escrita a toa. A trava anti-reset da v40
   continua: progresso menor nunca sobrescreve o maior registrado. */
async function upsertPlayer(who,body,prev){
  const id=playerIdOf(who),now=Date.now();
  const hasProfile=!!body.profile,hasProgress=!!body.progress;
  if(body.presenceOnly&&!prev)return null; /* cliente reenvia completo */
  if(prev&&!hasProfile&&!hasProgress){
    if(now-(prev.lastSeen||0)>=5*60*1000){
      prev.lastSeen=now;
      await redis(['HSET',K.players,id,JSON.stringify(prev)]);
    }
    return prev;
  }
  const incoming=hasProgress?cleanProgress(body.progress):null;
  const previous=(prev&&prev.progress)?cleanProgress(prev.progress):null;
  const progress=incoming&&previous?{
    towerBest:Math.max(incoming.towerBest,previous.towerBest),
    towerFloor:incoming.towerFloor,
    campaignStage:Math.max(incoming.campaignStage,previous.campaignStage),
    campaignDone:Math.max(incoming.campaignDone,previous.campaignDone),
    campaignTotal:incoming.campaignTotal,
    stars:Math.max(incoming.stars,previous.stars),
    axe:Math.max(incoming.axe,previous.axe)}
    :(incoming||previous||cleanProgress(null));
  const entry={id,wm:who.wm||null,
    profile:hasProfile?cleanProfile(body.profile)
      :(prev&&prev.profile?prev.profile:cleanProfile(null)),
    progress,updatedAt:now,lastSeen:now};
  await redisPipeline([
    ['HSET',K.players,id,JSON.stringify(entry)],
    ['ZADD',K.rankTower,towerScore(progress),id],
    ['ZADD',K.rankCampaign,campaignScore(progress),id]
  ]);
  return entry;
}
function publicPlayer(e){
  const lastSeen=e.lastSeen||e.updatedAt||0;
  return {id:e.id,profile:e.profile,progress:e.progress,updatedAt:e.updatedAt,
    lastSeen,online:Date.now()-lastSeen<ONLINE_MS};
}
async function playersByIds(ids){
  const unique=[...new Set(ids.filter(Boolean))];
  if(!unique.length)return {};
  const raws=await redis(['HMGET',K.players,...unique]);
  const byId={};
  (Array.isArray(raws)?raws:[]).forEach((raw,i)=>{
    const e=parseJson(raw,null);
    if(e&&e.id)byId[unique[i]]=e;
  });
  return byId;
}
const pairId=(a,b)=>[a,b].sort().join('-');
function friendStateFromPairs(pairsRaw,meId){
  const friends=[],incoming=[],sent=[],blocked=[];
  const pairs=(pairsRaw&&typeof pairsRaw==='object')?pairsRaw:{};
  for(const raw of Object.values(pairs)){
    const f=parseJson(raw,null);
    if(!f||(f.from!==meId&&f.to!==meId))continue;
    const other=f.from===meId?f.to:f.from;
    if(f.status==='accepted')friends.push(other);
    else if(f.status==='pending'&&f.to===meId)incoming.push(other);
    else if(f.status==='pending'&&f.from===meId)sent.push(other);
    else if(f.status==='blocked'&&f.from===meId)blocked.push(other);
  }
  return {friends,incoming,sent,blocked};
}
/* Estado social completo (amigos/pedidos/nao lidas) em 2 comandos
   + 1 HMGET dos jogadores relacionados. */
async function socialState(me){
  const [pairsRaw,unreadRaw]=await redisPipeline([
    ['HGETALL',K.pairs],
    ['HGETALL',unreadKey(me.id)]
  ]);
  const st=friendStateFromPairs(pairsRaw,me.id);
  const byId=await playersByIds([...st.friends,...st.incoming,...st.sent]);
  const pick=ids=>ids.map(id=>byId[id]).filter(Boolean).map(publicPlayer);
  const unread={};
  if(unreadRaw&&typeof unreadRaw==='object')
    for(const [fid,count] of Object.entries(unreadRaw)){
      const n=Number(count)||0;
      if(n>0&&st.friends.includes(fid))unread[fid]=n;
    }
  return {friends:pick(st.friends),friendRequests:pick(st.incoming),
    sentRequests:pick(st.sent),unread};
}

function publicMatch(m,idx){
  return {matchId:m.matchId,seed:m.seed,playerIndex:idx,
    team:m.players[idx].team,opponentTeam:m.players[1-idx].team,
    front:[1,2,3].includes(m.players[idx].front)?m.players[idx].front:2,
    opponentFront:[1,2,3].includes(m.players[1-idx].front)?m.players[1-idx].front:2,
    created:m.created};
}
const RELEASE_LOCK_SCRIPT=[
  "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end",
  "return 0"
].join('\n');

/* Pareamento com trava curta: so um poll por vez monta partida.
   Quem nao pega a trava simplesmente continua esperando e tenta
   no proximo poll (3s). Tickets velhos/sem registro sao limpos. */
async function waitingTickets(){
  const ids=await redis(['ZRANGE',K.queue,0,19]);
  const queueIds=Array.isArray(ids)?ids:[];
  if(!queueIds.length)return [];
  const raws=await redis(['MGET',...queueIds.map(ticketKey)]);
  const now=Date.now(),waiting=[],stale=[];
  queueIds.forEach((ticket,i)=>{
    const t=parseJson(Array.isArray(raws)?raws[i]:null,null);
    if(t&&!t.matchId&&now-t.seen<15000)waiting.push(t);
    else stale.push(ticket);
  });
  if(stale.length)await redis(['ZREM',K.queue,...stale]);
  return waiting.sort((a,b)=>a.created-b.created||
    String(a.ticket).localeCompare(String(b.ticket)));
}
async function tryMatch(meTicket){
  if(meTicket.matchId){
    const match=parseJson(await redis(['GET',matchKey(meTicket.matchId)]),null);
    if(match)return {match,playerIndex:match.players.findIndex(p=>p.ticket===meTicket.ticket)};
    return {waiting:true,queue:1};
  }
  /* Sem par candidato nao pega trava: poll de espera fica barato. */
  let waiting=await waitingTickets();
  if(waiting.length<2||!waiting.slice(0,2).some(t=>t.ticket===meTicket.ticket))
    return {waiting:true,queue:waiting.length};
  const lockToken=crypto.randomBytes(8).toString('hex');
  const locked=await redis(['SET',K.matchLock,lockToken,'NX','EX',5]);
  if(locked!=='OK')return {waiting:true,queue:waiting.length};
  try{
    waiting=await waitingTickets();
    if(waiting.length<2||!waiting.slice(0,2).some(t=>t.ticket===meTicket.ticket))
      return {waiting:true,queue:waiting.length};
    const pair=waiting.slice(0,2);
    const matchId=sha(pair.map(t=>t.ticket).sort().join(':')).slice(0,32);
    let match=parseJson(await redis(['GET',matchKey(matchId)]),null);
    if(!match){
      const now=Date.now();
      match={matchId,created:now,seed:parseInt(sha(matchId+':seed').slice(0,8),16),
        players:pair.map(t=>({ticket:t.ticket,deviceHash:t.deviceHash,team:t.team,front:[1,2,3].includes(t.front)?t.front:2,wm:t.wm||null}))};
      const created=await redis(['SET',matchKey(matchId),JSON.stringify(match),'NX','EX',MATCH_TTL]);
      if(created!=='OK')
        match=parseJson(await redis(['GET',matchKey(matchId)]),null);
    }
    if(!match)return {waiting:true,queue:waiting.length};
    const now=Date.now(),updates=[];
    for(const p of match.players){
      const t=pair.find(x=>x.ticket===p.ticket);
      if(t)updates.push(['SET',ticketKey(p.ticket),
        JSON.stringify({...t,matchId,seen:now}),'EX',MATCHED_TICKET_TTL]);
    }
    updates.push(['ZREM',K.queue,...match.players.map(p=>p.ticket)]);
    await redisPipeline(updates);
    return {match,playerIndex:match.players.findIndex(p=>p.ticket===meTicket.ticket)};
  }finally{
    await redis(['EVAL',RELEASE_LOCK_SCRIPT,1,K.matchLock,lockToken]).catch(()=>{});
  }
}

const SOCIAL_ACTIONS=['leaderboard','friendRequest','friendRespond','friends','sync','players','friendRemove','block','msgSend','msgList'];

module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Admin');
  res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method==='GET'){ /* diagnostico admin: SO contagem e datas (dia), sem ids/nomes/codigos/perfis */
    if(!adminOk(req))return res.status(403).json({error:'forbidden'});
    try{
      const [playersRaw,activationFields]=await redisPipeline([
        ['HGETALL',K.players],
        ['HKEYS',K.activations]
      ]);
      const players=Object.values(playersRaw||{}).map(raw=>parseJson(raw,null)).filter(Boolean);
      const day=ts=>new Date(ts).toISOString().slice(0,10);
      const lastSeenDays={};
      for(const e of players){const d=day(e.lastSeen||e.updatedAt||0);lastSeenDays[d]=(lastSeenDays[d]||0)+1;}
      return res.json({ok:true,socialPlayers:players.length,
        activations:Array.isArray(activationFields)?activationFields.length:0,
        codesTotal:codeHashes().length,
        onlineNow:players.filter(e=>Date.now()-(e.lastSeen||e.updatedAt||0)<ONLINE_MS).length,
        lastSeenDays});
    }catch(e){return res.status(500).json({error:'Erro no servidor PvP. Tente de novo.'});}
  }
  if(req.method!=='POST')return res.status(405).json({error:'method'});
  try{
    const body=readBody(req);
    const action=body.action;

    /* ===== social: ranking + amizades + chat ===== */
    if(SOCIAL_ACTIONS.includes(action)){
      const session=await authWithPlayer(body);
      if(!session)return res.status(403).json({error:'Acesso não autorizado para PvP.'});
      const me=await upsertPlayer(session.who,body,session.prev);
      if(!me)return res.json({ok:true,needFull:true});
      const targetId=cleanText(body.targetId,24);
      const validTarget=/^[a-f0-9]{24}$/.test(targetId)&&targetId!==me.id;
      const pair=validTarget?pairId(me.id,targetId):null;
      const readPair=async()=>pair?parseJson(await redis(['HGET',K.pairs,pair]),null):null;

      if(action==='sync'||action==='friends'){
        const st=await socialState(me);
        return res.json({ok:true,meId:me.id,...st});
      }
      if(action==='leaderboard'){
        const board=body.board==='campaign'?'campaign':'tower';
        const rankKey=board==='campaign'?K.rankCampaign:K.rankTower;
        const [topIds,st]=await Promise.all([
          redis(['ZREVRANGE',rankKey,0,59]),
          socialState(me)
        ]);
        const byId=await playersByIds(Array.isArray(topIds)?topIds:[]);
        const key=board==='tower'
          ?e=>(e.progress.towerBest*100000+e.progress.campaignDone)
          :e=>(e.progress.campaignDone*100000+e.progress.stars*100+e.progress.towerBest);
        const top=Object.values(byId)
          .sort((a,b)=>key(b)-key(a)||a.updatedAt-b.updatedAt)
          .slice(0,30).map(publicPlayer);
        return res.json({ok:true,meId:me.id,board,players:top,...st});
      }
      if(action==='players'){
        const q=cleanText(body.q,40).toLowerCase();
        const allRaw=await redis(['HGETALL',K.players]);
        const found=Object.values(allRaw||{}).map(raw=>parseJson(raw,null))
          .filter(e=>e&&e.id&&e.id!==me.id&&
            (!q||String((e.profile&&e.profile.name)||'').toLowerCase().includes(q)))
          .sort((a,b)=>(b.lastSeen||0)-(a.lastSeen||0)).slice(0,30).map(publicPlayer);
        return res.json({ok:true,meId:me.id,players:found});
      }
      if(action==='friendRemove'||action==='block'){
        if(!validTarget)return res.status(400).json({error:'Jogador inválido.'});
        if(action==='friendRemove'){
          await redis(['HDEL',K.pairs,pair]);
          return res.json({ok:true});
        }
        await redis(['HSET',K.pairs,pair,
          JSON.stringify({from:me.id,to:targetId,status:'blocked',at:Date.now()})]);
        return res.json({ok:true,status:'blocked'});
      }
      if(action==='friendRequest'){
        if(!validTarget)return res.status(400).json({error:'Jogador inválido.'});
        const [targetRaw,existingRaw]=await redisPipeline([
          ['HGET',K.players,targetId],
          ['HGET',K.pairs,pair]
        ]);
        if(!parseJson(targetRaw,null))
          return res.status(404).json({error:'Jogador não encontrado no ranking.'});
        const existing=parseJson(existingRaw,null);
        if(!existing){
          const created=await redis(['HSETNX',K.pairs,pair,
            JSON.stringify({from:me.id,to:targetId,status:'pending',at:Date.now()})]);
          return res.json({ok:true,status:created?'pending':(await readPair()||{}).status||'pending'});
        }
        if(existing.status==='blocked')
          return res.status(403).json({error:'Não foi possível enviar a solicitação.'});
        if(existing.status==='declined'&&existing.from!==me.id){
          await redis(['HSET',K.pairs,pair,
            JSON.stringify({from:me.id,to:targetId,status:'pending',at:Date.now()})]);
          return res.json({ok:true,status:'pending'});
        }
        return res.json({ok:true,status:existing.status});
      }
      if(action==='friendRespond'){
        if(!validTarget)return res.status(400).json({error:'Jogador inválido.'});
        const existing=await readPair();
        if(!existing||existing.to!==me.id||existing.status!=='pending')
          return res.status(404).json({error:'Solicitação não encontrada.'});
        existing.status=body.accept?'accepted':'declined';
        existing.answeredAt=Date.now();
        await redis(['HSET',K.pairs,pair,JSON.stringify(existing)]);
        return res.json({ok:true,status:existing.status});
      }
      if(action==='msgSend'||action==='msgList'){
        if(!validTarget)return res.status(400).json({error:'Jogador inválido.'});
        const relation=await readPair();
        if(!relation||relation.status!=='accepted')
          return res.status(403).json({error:'Mensagens só entre amigos aceitos.'});
        if(action==='msgSend'){
          const text=cleanText(body.text,500);
          if(!text)return res.status(400).json({error:'Mensagem vazia.'});
          const msg={from:me.id,text,at:Date.now(),readBy:[me.id]};
          await redisPipeline([
            ['RPUSH',msgKey(pair),JSON.stringify(msg)],
            ['LTRIM',msgKey(pair),-200,-1],
            ['HINCRBY',unreadKey(targetId),me.id,1]
          ]);
          return res.json({ok:true});
        }
        const [rawMsgs]=await redisPipeline([
          ['LRANGE',msgKey(pair),-100,-1],
          ['HDEL',unreadKey(me.id),targetId]
        ]);
        const msgs=(Array.isArray(rawMsgs)?rawMsgs:[])
          .map(raw=>parseJson(raw,null)).filter(Boolean)
          .map(m=>m.from!==me.id&&!(m.readBy||[]).includes(me.id)
            ?{...m,readBy:[...(m.readBy||[]),me.id]}:m);
        return res.json({ok:true,meId:me.id,msgs});
      }
    }

    /* ===== PvP: fila e partida ===== */
    const who=await auth(body);
    if(!who)return res.status(403).json({error:'Acesso não autorizado para PvP.'});

    if(action==='queue'){
      if(!validTeam(body.team))return res.status(400).json({error:'Time inválido.'});
      const ticket=sha(who.deviceHash+':'+Date.now()+':'+crypto.randomBytes(6).toString('hex')).slice(0,32);
      const t={ticket,deviceHash:who.deviceHash,team:body.team,front:[1,2,3].includes(body.front)?body.front:2,
        created:Date.now(),seen:Date.now(),matchId:null,wm:who.wm||null};
      await redisPipeline([
        ['SET',ticketKey(ticket),JSON.stringify(t),'EX',TICKET_TTL],
        ['ZADD',K.queue,t.created,ticket]
      ]);
      const r=await tryMatch(t);
      if(r.match)return res.json({ticket,...publicMatch(r.match,r.playerIndex)});
      return res.json({ticket,waiting:true,queue:r.queue||1});
    }
    if(action==='poll'){
      const ticket=String(body.ticket||'');
      const t=parseJson(await redis(['GET',ticketKey(ticket)]),null);
      if(!t||t.deviceHash!==who.deviceHash)return res.status(404).json({error:'Fila expirada.'});
      t.seen=Date.now();
      await redis(['SET',ticketKey(ticket),JSON.stringify(t),'EX',
        t.matchId?MATCHED_TICKET_TTL:TICKET_TTL]);
      const r=await tryMatch(t);
      if(r.match)return res.json({ticket,...publicMatch(r.match,r.playerIndex)});
      return res.json({ticket,waiting:true,queue:r.queue||1});
    }
    if(action==='cancel'){
      const ticket=String(body.ticket||'');
      const t=parseJson(await redis(['GET',ticketKey(ticket)]),null);
      if(t&&t.deviceHash===who.deviceHash&&!t.matchId)
        await redisPipeline([
          ['DEL',ticketKey(ticket)],
          ['ZREM',K.queue,ticket]
        ]);
      return res.json({ok:true});
    }

    const matchId=String(body.matchId||'');
    if(!/^[a-f0-9]{32}$/.test(matchId))
      return res.status(404).json({error:'Partida não encontrada.'});
    const match=parseJson(await redis(['GET',matchKey(matchId)]),null);
    if(!match)return res.status(404).json({error:'Partida não encontrada.'});
    const idx=match.players.findIndex(p=>p.deviceHash===who.deviceHash);
    if(idx<0)return res.status(403).json({error:'Você não está nesta partida.'});
    const opponentLeft=(leftRaw,hbRaw)=>{
      if(leftRaw)return true;
      const seen=Number(hbRaw)||0;
      return seen>0&&Date.now()-seen>45000;
    };

    if(action==='heartbeat'){
      const [,oppHb,left]=await redisPipeline([
        ['SET',hbKey(matchId,idx),String(Date.now()),'EX',HB_TTL],
        ['GET',hbKey(matchId,1-idx)],
        ['GET',leftKey(matchId,1-idx)]
      ]);
      return res.json({ok:true,opponentSeen:Number(oppHb)||null,
        opponentLeft:opponentLeft(left,oppHb),now:Date.now()});
    }
    if(action==='leave'){
      await redis(['SET',leftKey(matchId,idx),JSON.stringify({at:Date.now()}),'EX',MATCH_TTL]);
      return res.json({ok:true});
    }
    const round=Math.floor(Number(body.round));
    if(!(round>=1&&round<=60))return res.status(400).json({error:'Rodada inválida.'});
    if(action==='submit'){
      const team=match.players[idx].team;
      const queue=Array.isArray(body.queue)?body.queue:[];
      if(queue.length>4)return res.status(400).json({error:'Máximo de 4 cartas.'});
      for(const e of queue){
        if(!e||!team.includes(e.cid))return res.status(400).json({error:'Carta fora do time.'});
        if(e.ult){if(e.rank!==0)return res.status(400).json({error:'EX inválida.'});}
        else if(![1,2,3].includes(e.rank))return res.status(400).json({error:'Rank inválido.'});
      }
      const cleanDelta=d=>{
        const out={};
        if(d&&typeof d==='object')for(const [cid,v] of Object.entries(d).slice(0,10)){
          if(!BASE[cid]||!v||typeof v!=='object')continue;
          out[cid]={orbs:Math.max(-5,Math.min(5,Math.floor(Number(v.orbs)||0))),
                    xango:Math.max(0,Math.min(5,Math.floor(Number(v.xango)||0)))};
        }
        return out;
      };
      const sub={playerIndex:idx,round,queue:queue.map(e=>({cid:e.cid,rank:e.rank,ult:!!e.ult})),
        teamDelta:cleanDelta(body.teamDelta),oppDelta:cleanDelta(body.oppDelta),
        stateHash:String(body.stateHash||'').slice(0,64),at:Date.now()};
      /* SET NX: a primeira submissao da rodada e a que vale. */
      await redisPipeline([
        ['SET',subKey(matchId,idx,round),JSON.stringify(sub),'NX','EX',MATCH_TTL],
        ['SET',hbKey(matchId,idx),String(Date.now()),'EX',HB_TTL]
      ]);
      return res.json({ok:true});
    }
    if(action==='pollMatch'){
      const [oppRaw,hb,left]=await redisPipeline([
        ['GET',subKey(matchId,1-idx,round)],
        ['GET',hbKey(matchId,1-idx)],
        ['GET',leftKey(matchId,1-idx)]
      ]);
      return res.json({opponent:parseJson(oppRaw,null),
        opponentSeen:Number(hb)||null,
        opponentLeft:opponentLeft(left,hb),now:Date.now()});
    }
    return res.status(400).json({error:'Ação inválida.'});
  }catch(e){return res.status(500).json({error:'Erro no servidor PvP. Tente de novo.'});}
};
