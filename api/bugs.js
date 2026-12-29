const crypto=require('crypto');
const {PREFIX,sha,codeHashes,redis,redisPipeline,parseJson,adminOk,readBody}=require('./_redis');

const ACTIVATIONS=PREFIX+'activations';
const BUGS=PREFIX+'bugs';
const TYPES=['bug','travamento','visual','som','dificuldade','sugestao','outro'];

function clean(v,depth){
  if(depth>3)return null;
  if(typeof v==='string')return v.slice(0,500);
  if(typeof v==='number'||typeof v==='boolean'||v===null)return v;
  if(Array.isArray(v))return v.slice(0,12).map(x=>clean(x,depth+1));
  if(v&&typeof v==='object'){
    const o={};
    for(const k of Object.keys(v).slice(0,24)){
      if(/code|codigo|device|senha|token/i.test(k))continue;
      o[k.slice(0,40)]=clean(v[k],depth+1);
    }
    return o;
  }
  return null;
}

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 try{
  if(req.method==='GET'){ // leitura dos relatos (admin), mais recentes primeiro
   if(!adminOk(req))return res.status(403).json({error:'forbidden'});
   const [total,rawReports]=await redisPipeline([
     ['LLEN',BUGS],
     ['LRANGE',BUGS,0,99]
   ]);
   const reports=(Array.isArray(rawReports)?rawReports:[])
     .map(raw=>parseJson(raw,null)).filter(Boolean)
     .map(report=>({path:'bugs/'+report.id+'.json',...report}));
   return res.json({total:Number(total)||0,reports});
  }
  if(req.method!=='POST')return res.status(405).json({error:'method'});
  const body=readBody(req);
  const type=TYPES.includes(body.type)?body.type:'bug';
  const text=String(body.text||'').trim().slice(0,2000);
  if(!text)return res.status(400).json({error:'descricao vazia'});

  // Confirma jogador do beta se mandou codigo; NAO grava codigo/aparelho.
  let activated=false,wm=null;
  const code=String(body.code||'').trim().toUpperCase(),deviceId=String(body.deviceId||'');
  if(code&&deviceId.length>=8&&codeHashes().includes(sha(code))){
    const act=parseJson(await redis(['HGET',ACTIVATIONS,sha(code)]),null);
    activated=!!(act&&!act.revoked&&act.deviceId===deviceId);
    if(activated)wm=sha('wm:'+code).slice(0,16); /* marca d'agua: hash, nunca o codigo */
  }

  const now=new Date();
  const id=now.toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomBytes(3).toString('hex');
  const shot=typeof body.screenshot==='string'&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(body.screenshot)&&body.screenshot.length<=450000?body.screenshot:null;
  const report={id,at:now.toISOString(),clientAt:String(body.at||'').slice(0,40),type,text,screenshot:shot,
    activated,wm,context:clean(body.context||{},0),
    ua:String((req.headers&&req.headers['user-agent'])||'').slice(0,220)};
  /* Lista limitada aos 500 relatos mais recentes: protege o plano
     gratuito sem apagar relatos novos. */
  await redisPipeline([
    ['LPUSH',BUGS,JSON.stringify(report)],
    ['LTRIM',BUGS,0,499]
  ]);
  return res.json({ok:true,id});
 }catch(e){return res.status(500).json({error:'Erro no servidor. Tente de novo.'});}
};
