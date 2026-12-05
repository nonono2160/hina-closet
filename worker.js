const enc=new TextEncoder();
const json=(v,status=200,headers={})=>new Response(JSON.stringify(v).replace(/[\u007f-\uffff]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0")),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});
async function sign(env,v){const k=await crypto.subtle.importKey("raw",enc.encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(v))),x=>x.toString(16).padStart(2,"0")).join("")}
function equal(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
async function valid(req,env){const v=(req.headers.get("Cookie")||"").match(/(?:^|;\s*)hina_session=([^;]+)/)?.[1];if(!v)return false;const [exp,sig]=v.split(".");return Number(exp)>Date.now()&&equal(sig,await sign(env,exp))}
async function publicApi(req,env,u){
 if(req.method!=="GET")return json({message:"Method not allowed"},405);
 const match=u.pathname.match(/^\/api\/(items|coordinates)(?:\/([^/]+))?$/);
 if(!match)return json({message:"Not found"},404);
 const origin="https://hina-closet.nonono2160.workers.dev";
 async function asset(path){const r=await env.ASSETS.fetch(new Request(new URL(path,u.origin)));if(!r.ok)throw Error("asset");return r.text()}
 function image(v){const a=new URL(v,origin);if(a.origin!==origin||!/^\/images\/[a-z0-9-]+\.png$/i.test(a.pathname))throw Error("image");return a.href}
 try{
 const raw=await asset("/items.js");
 const all=JSON.parse(raw.trim().replace(/^const\s+items\s*=\s*/,"").replace(/;\s*$/,""));
 const items=all.filter(x=>x.published!==false&&x.active!==false&&Number.isSafeInteger(x.id)).map(x=>({id:x.id,name:x.name,cat:x.cat,sub:x.sub||"",img:image(x.img),position:x.position||"",layer:x.layer??null,color:x.color||"",season:x.season||"",description:x.description||"",sizes:x.sizes||{},sizeType:x.sizeType||"推定・仮想サイズ",aiGenerated:true,updatedAt:x.updatedAt||null}));
 const ids=new Set(items.map(x=>x.id));
 const kind=match[1];let list=items;
 if(kind==="coordinates"){list=JSON.parse(await asset("/coordinates.json")).filter(x=>x.published!==false).map(x=>({id:String(x.id),name:x.name,season:x.season||"",description:x.description||"",img:image(x.img),itemIds:x.itemIds.filter(id=>ids.has(id)),unavailableItemIds:x.itemIds.filter(id=>!ids.has(id))}))}
 if(match[2]){const item=list.find(x=>String(x.id)===match[2]);return item?json({version:1,[kind==="items"?"item":"coordinate"]:item}):json({message:"Not found"},404)}
 return json({version:1,[kind]:list});
 }catch(e){return json({message:"Catalog unavailable"},503)}
}

export default {async fetch(req,env){const u=new URL(req.url),p=u.pathname;if(/^\/api\/(items|coordinates)(?:\/|$)/.test(p))return publicApi(req,env,u);if(!p.startsWith("/api/admin/"))return env.ASSETS.fetch(req);if(!env.ADMIN_PASSWORD||!env.SESSION_SECRET||!env.GITHUB_TOKEN)return json({message:"管理者設定が未完了です"},503);if(req.method!=="GET"&&req.headers.get("Origin")!==u.origin)return json({message:"Invalid origin"},403);
if(p==="/api/admin/login"&&req.method==="POST"){let b;try{b=await req.json()}catch{return json({message:"Invalid request"},400)}if(!equal(b.password,env.ADMIN_PASSWORD))return json({message:"パスワードが違います"},401);const exp=String(Date.now()+7*86400000);return json({ok:true},200,{"Set-Cookie":"hina_session="+exp+"."+await sign(env,exp)+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800"})}
if(p==="/api/admin/logout"&&req.method==="POST")return json({ok:true},200,{"Set-Cookie":"hina_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
if(!await valid(req,env))return json({message:"ログインしてください"},401);
if(p==="/api/admin/session"&&req.method==="GET")return json({ok:true});
const path=p.slice("/api/admin/contents/".length);if(!p.startsWith("/api/admin/contents/")||!(/^(items\.js|coordinates\.json|images\/(?:[0-9]+|coord-[a-z0-9-]+)\.png)$/.test(path))||!["GET","PUT"].includes(req.method))return json({message:"Not allowed"},403);
const opts={method:req.method,headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"HINA-CLOSET"}};
if(req.method==="PUT"){let b;try{b=await req.json()}catch{return json({message:"Invalid request"},400)}if(typeof b.content!=="string"||b.content.length>16*1024*1024)return json({message:"Invalid content"},400);opts.body=JSON.stringify({message:"HINA CLOSET admin update "+path,content:b.content,branch:"main",...(typeof b.sha==="string"?{sha:b.sha}:{})})}
const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/contents/"+path+(req.method==="GET"?"?ref=main":""),opts);return new Response(r.body,{status:r.status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})
}};