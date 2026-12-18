import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {openConnectedStore} from './connected-store.mjs';

const sha=x=>createHash('sha256').update(x).digest('base64');
const assets=new URL('../',import.meta.url);
export function buildConnectedPage(text){
 const parts=[...text.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(parts.length!==2)throw Error('V3 构建格式已变；不给测试页面连正式线上');
 const main=parts[1][1];
 const remote='V3Demo=(()=>{const API="https://pswtuqtasfkthpahyudq.supabase.co/rest/v1/rpc/"';
 if(!main.includes(remote))throw Error('未找到共享体验传输入口');
 const local=main.replace(remote,'V3Demo=(()=>{const API="/qa/rpc/"')
  .replace('免注册共享体验</button>','进入隔离分表测试</button>')
  .replace('体验区数据所有访客均可看到。只填虚构资料，不要上传真实客户、手机号、地址或单据。','此页仅连接本机临时分表数据库。不要输入真实数据。');
 return text.replace(main,()=>local).replace(sha(main),sha(local))
  .replace(/connect-src [^;]+;/,"connect-src 'self';")
  .replace('</head>',"<style>#loginForm,.auth-panel h1,#authMsg{display:none}</style></head>")
  .replace('<body>','<body><div role="status" style="padding:8px;text-align:center;background:#ffedb5;color:#472a0b">隔离分表测试 · 只用虚构资料 · 非正式版</div>');
}

export async function serveConnected(directory){
 const store=await openConnectedStore(directory);
 let failNext=false;
 const page=buildConnectedPage(await readFile(new URL('index.html',assets),'utf8'));
 const server=createServer(async(req,res)=>{
   const route=new URL(req.url,'http://127.0.0.1').pathname;
   const json=(status,body)=>res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}).end(JSON.stringify(body));
   try {
    if(req.method==='POST'&&route.startsWith('/qa/rpc/')){
      if(req.headers.origin&&req.headers.origin!==('http://'+req.headers.host))return json(403,{message:'仅接受同源页面'});
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>3_000_000)return json(413,{message:'隔离测试数据过大'});chunks.push(chunk);}
      const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if(route.endsWith('/inventory_v3_demo_read'))return json(200,await store.read(body.p_revision));
      if(route.endsWith('/inventory_v3_demo_write')){
        if(!Number.isSafeInteger(body.p_expected)||typeof body.p_write_id!=='string')return json(400,{message:'版本无效'});
        if(failNext){failNext=false;return json(503,{message:'隔离测试模拟服务器拒绝'});}
        return json(200,await store.save(body.p_expected,body.p_payload,body.p_write_id));
      }
      return json(404,{});
    }
    if(req.method!=='GET')return json(405,{});
    if(route==='/v3/'||route==='/v3/index.html')return res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}).end(page);
    const asset=route.match(/^\/v3\/([a-zA-Z0-9_.-]+\.(?:wav|png|webmanifest))$/)?.[1];
    if(asset){
      const types={wav:'audio/wav',png:'image/png',webmanifest:'application/manifest+json'};
      return res.writeHead(200,{'content-type':types[asset.split('.').pop()]}).end(await readFile(new URL(asset,assets)));
    }
    json(404,{});
   } catch(e) {if(!res.headersSent)json(422,{message:e.message});else res.end();}
 });
 server.listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 return {url:'http://127.0.0.1:'+server.address().port,store,failNextWrite(){failNext=true;},async close(){await new Promise(r=>server.close(r));await store.close();}};
}
