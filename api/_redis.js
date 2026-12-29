const crypto=require('crypto');

/* Upstash Redis via REST (v41, local/nao publicado).
   Aceita os nomes que a integracao da Vercel injeta
   (KV_REST_API_URL/TOKEN) e os nomes diretos do Upstash
   (UPSTASH_REDIS_REST_URL/TOKEN). Nenhum segredo fica no cliente
   nem neste codigo: tudo vem de variavel de ambiente do servidor. */
const PREFIX='mab:v1:';
const sha=s=>crypto.createHash('sha256').update(String(s)).digest('hex');
const codeHashes=()=>(process.env.CODE_HASHES||'').split(',').map(s=>s.trim()).filter(Boolean);

function redisConfig(){
  const url=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL||'';
  const token=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN||'';
  if(!url||!token)throw new Error('redis nao configurado');
  return {url:String(url).replace(/\/+$/,''),token:String(token)};
}

async function redisRequest(path,body){
  const cfg=redisConfig();
  const res=await fetch(cfg.url+path,{
    method:'POST',
    headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  let data=null;
  try{data=await res.json();}catch(e){}
  if(!res.ok||!data||data.error)throw new Error('redis indisponivel');
  return data;
}

/* O REST cru devolve HGETALL como array alternado
   [campo,valor,campo,valor]; normaliza para objeto. */
function normalizeResult(command,result){
  if(String(command[0]).toUpperCase()==='HGETALL'&&Array.isArray(result)){
    const out={};
    for(let i=0;i+1<result.length;i+=2)out[String(result[i])]=result[i+1];
    return out;
  }
  return result;
}

/* Um comando Redis. Ex.: redis(['HGET',key,field]) */
async function redis(command){
  const data=await redisRequest('',command);
  return normalizeResult(command,data.result);
}

/* Varios comandos numa requisicao HTTP. Cada comando continua
   contando no limite do Upstash; pipeline economiza latencia,
   nao comandos. */
async function redisPipeline(commands){
  if(!commands.length)return [];
  const data=await redisRequest('/pipeline',commands);
  if(!Array.isArray(data))throw new Error('redis indisponivel');
  return data.map((item,i)=>{
    if(!item||item.error)throw new Error('redis indisponivel');
    return normalizeResult(commands[i],item.result);
  });
}

function parseJson(value,fallback=null){
  if(value==null)return fallback;
  if(typeof value==='object')return value;
  try{return JSON.parse(String(value));}catch(e){return fallback;}
}

function adminOk(req){
  const expected=process.env.ADMIN_SECRET||'';
  const given=String((req.headers&&req.headers['x-admin'])||'');
  if(!expected||given.length!==expected.length)return false;
  try{return crypto.timingSafeEqual(Buffer.from(given),Buffer.from(expected));}
  catch(e){return false;}
}

function readBody(req){
  if(typeof req.body==='string')return JSON.parse(req.body||'{}');
  return req.body||{};
}

module.exports={PREFIX,sha,codeHashes,redis,redisPipeline,parseJson,adminOk,readBody};
