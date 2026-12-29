const {PREFIX,sha,codeHashes,redis,parseJson,adminOk,readBody}=require('./_redis');

const ACTIVATIONS=PREFIX+'activations';
/* Vinculo atomico: se ja existe registro, devolve o existente;
   se nao existe, grava este aparelho. Dois aparelhos tentando ao
   mesmo tempo nao conseguem ocupar o mesmo codigo. */
const BIND_SCRIPT=[
  "local cur=redis.call('HGET',KEYS[1],ARGV[1])",
  "if cur then return cur end",
  "redis.call('HSET',KEYS[1],ARGV[1],ARGV[2])",
  "return false"
].join('\n');

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method==='GET'){ // status admin: contagens e hashes, nunca codigos
   if(!adminOk(req))return res.status(401).json({error:'unauthorized'});
   const fields=await redis(['HKEYS',ACTIVATIONS]);
   const devices=Array.isArray(fields)?fields:[];
   return res.json({activated:devices.length,total:codeHashes().length,devices});
  }
  if(req.method!=='POST')return res.status(405).json({error:'method'});
  const body=readBody(req);
  if(body.action==='revoke'||body.action==='reset'){
   if(!adminOk(req))return res.status(401).json({error:'unauthorized'});
   const h=sha(String(body.code||'').trim().toUpperCase());
   if(body.action==='reset'){
    await redis(['HDEL',ACTIVATIONS,h]);
    return res.json({ok:true,reset:true});
   }
   await redis(['HSET',ACTIVATIONS,h,JSON.stringify({revoked:true,at:Date.now()})]);
   return res.json({ok:true,revoked:true});
  }
  const code=String(body.code||'').trim().toUpperCase(),deviceId=String(body.deviceId||'');
  if(!code||deviceId.length<8)return res.status(400).json({error:'dados inválidos'});
  const h=sha(code);
  if(!codeHashes().includes(h))return res.status(403).json({error:'Código inválido.'});
  const candidate=JSON.stringify({deviceId,at:Date.now(),
    ua:String((req.headers&&req.headers['user-agent'])||'').slice(0,120)});
  const existingRaw=await redis(['EVAL',BIND_SCRIPT,1,ACTIVATIONS,h,candidate]);
  const existing=parseJson(existingRaw,null);
  if(existing&&existing.revoked)return res.status(403).json({error:'Código revogado.'});
  if(existing&&existing.deviceId&&existing.deviceId!==deviceId)
    return res.status(403).json({error:'Este código já está ativo em outro aparelho.'});
  return res.json({ok:true,wm:sha('wm:'+code).slice(0,16)});
 }catch(e){return res.status(500).json({error:'Erro no servidor. Tente de novo.'});}
};
