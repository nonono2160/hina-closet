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
 const items=all.filter(x=>x.published!==false&&x.active!==false&&Number.isSafeInteger(x.id)).map(x=>({id:x.id,name:x.name,cat:x.cat,sub:x.sub||"",img:image(x.img),position:x.position||"",layer:x.layer??null,color:x.color||"",season:x.season||"",description:x.description||"",sizes:x.sizes||{},sizeType:x.sizeType||"推定・仮想サイズ",aiGenerated:true,updatedAt:x.updatedAt||null,...(x.variants?.open?.img?{variants:{open:{img:image(x.variants.open.img)}}}:{})}));
 const ids=new Set(items.map(x=>x.id));
 const kind=match[1];let list=items;
 if(kind==="coordinates"){list=JSON.parse(await asset("/coordinates.json")).filter(x=>x.published!==false).map(x=>({id:String(x.id),name:x.name,season:x.season||"",description:x.description||"",img:image(x.img),itemIds:x.itemIds.filter(id=>ids.has(id)),unavailableItemIds:x.itemIds.filter(id=>!ids.has(id))}))}
 if(match[2]){const item=list.find(x=>String(x.id)===match[2]);return item?json({version:1,[kind==="items"?"item":"coordinate"]:item}):json({message:"Not found"},404)}
 return json({version:1,[kind]:list});
 }catch(e){return json({message:"Catalog unavailable"},503)}
}


async function bulkBlob(req,env){try{const b=await req.json();if(typeof b.content!=="string"||b.content.length>12*1024*1024||! /^[A-Za-z0-9+/]+={0,2}$/.test(b.content))return json({message:"Invalid blob"},400);const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/git/blobs",{method:"POST",headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"HINA-CLOSET"},body:JSON.stringify({content:b.content,encoding:"base64"})});if(!r.ok)return json({message:"GitHub blob "+r.status},502);return json({sha:(await r.json()).sha})}catch(e){return json({message:String(e.message)},502)}}
async function bulkCommit(req,env,cos=false){
 const headers={Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"HINA-CLOSET"};
 async function gh(path,method="GET",body){const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/"+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error("GitHub "+r.status);return r.json()}
 try{
 const b=await req.json();if(!Array.isArray(b.files)||b.files.length<2||b.files.length>48||typeof b.base!=="string")return json({message:"Invalid package"},400);
 const seen=new Set();let total=0;
 for(const f of b.files){if(!/^(items\.js|coordinates\.json|images\/(?:[0-9]+(?:-open)?|coord-bulk-[a-z0-9-]+)\.png|images\/catalog-[a-z0-9-]+\.jpg)$/.test(f.path)||seen.has(f.path)||((f.path.startsWith("images/")||f.path.startsWith("cos/images/"))&&typeof f.sha==="string"&&/^[a-f0-9]{40}$/.test(f.sha)?false:typeof f.content!=="string"||f.content.length>12*1024*1024||(total+=f.content.length)>64*1024*1024))return json({message:"Invalid file"},400);seen.add(f.path)}
 if(!seen.has("items.js")||!seen.has("coordinates.json"))return json({message:"Missing catalog"},400);
 if(cos){for(const f of b.files)f.path="cos/"+f.path;} const ref=await gh("git/ref/heads/main");if(ref.object.sha!==b.base)return json({message:"Catalog changed; retry"},409);
 const parent=await gh("git/commits/"+b.base),tree=[];
 for(const f of b.files){if((f.path.startsWith("images/")||f.path.startsWith("cos/images/"))){const old=await fetch("https://api.github.com/repos/nonono2160/hina-closet/contents/"+f.path+"?ref="+b.base,{headers});if(old.ok){const v=await old.json();if(f.sha?v.sha!==f.sha:v.content?.replace(/\s/g,"")!==f.content)return json({message:"Image collision"},409);continue}if(old.status!==404)throw Error("Image check failed")}
 const blob=(f.path.startsWith("images/")||f.path.startsWith("cos/images/"))&&f.sha?{sha:f.sha}:await gh("git/blobs","POST",{content:f.content,encoding:"base64"});tree.push({path:f.path,mode:"100644",type:"blob",sha:blob.sha})}
 const t=await gh("git/trees","POST",{base_tree:parent.tree.sha,tree});const c=await gh("git/commits","POST",{message:cos?"HINA COS bulk registration":"HINA CLOSET bulk registration",tree:t.sha,parents:[b.base]});await gh("git/refs/heads/main","PATCH",{sha:c.sha,force:false});return json({ok:true,commit:c.sha});
 }catch(e){return json({message:String(e.message)},502)}
}

export default {async fetch(req,env){const u=new URL(req.url),p=u.pathname;if(/^\/api\/(items|coordinates)(?:\/|$)/.test(p))return publicApi(req,env,u);if(!p.startsWith("/api/admin/"))return env.ASSETS.fetch(req);if(!env.ADMIN_PASSWORD||!env.SESSION_SECRET||!env.GITHUB_TOKEN)return json({message:"管理者設定が未完了です"},503);if(req.method==="PUT"&&u.hostname!=="hina-closet.nonono2160.workers.dev")return json({message:"Preview: writing disabled"},403);if(req.method!=="GET"&&req.headers.get("Origin")!==u.origin)return json({message:"Invalid origin"},403);
if(p==="/api/admin/login"&&req.method==="POST"){let b;try{b=await req.json()}catch{return json({message:"Invalid request"},400)}if(!equal(b.password,env.ADMIN_PASSWORD))return json({message:"パスワードが違います"},401);const exp=String(Date.now()+7*86400000);return json({ok:true},200,{"Set-Cookie":"hina_session="+exp+"."+await sign(env,exp)+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800"})}
if(p==="/api/admin/logout"&&req.method==="POST")return json({ok:true},200,{"Set-Cookie":"hina_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});
if(!await valid(req,env))return json({message:"ログインしてください"},401);
if(u.searchParams.has("service")&&!["closet","cos"].includes(u.searchParams.get("service")))return json({message:"Invalid service"},400);
if(p==="/api/admin/session"&&req.method==="GET")return json({ok:true});
if(p==="/api/admin/bulk-blob"&&req.method==="POST"){if(u.hostname!=="hina-closet.nonono2160.workers.dev")return json({message:"Preview: publishing disabled"},403);return bulkBlob(req,env)}
if(p==="/api/admin/bulk-commit"&&req.method==="POST"){if(u.hostname!=="hina-closet.nonono2160.workers.dev")return json({message:"Preview: publishing disabled"},403);return bulkCommit(req,env,u.searchParams.get("service")==="cos")}
if(p==="/api/admin/bulk-base"&&req.method==="GET"){const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/git/ref/heads/main",{headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,"User-Agent":"HINA-CLOSET",Accept:"application/vnd.github+json"}});return new Response(r.body,{status:r.status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}
if(p==="/api/admin/catalog-replace"&&req.method==="PUT"){
try{const b=await req.json(),cos=u.searchParams.get("service")==="cos";
if(typeof b.path!=="string"||!/^images\/catalog-bulk-[a-z0-9-]+\.jpg$/.test(b.path)||typeof b.content!=="string"||b.content.length>8*1024*1024||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(b.content)||! /^[a-f0-9]{40}$/.test(b.sha||""))return json({message:"Invalid catalog"},400);
const headers={Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"HINA-CLOSET"};
const base="https://api.github.com/repos/nonono2160/hina-closet/contents/"+(cos?"cos/":"");
const old=await fetch(base+b.path+"?ref=main",{headers});if(!old.ok)return json({message:"Existing catalog not found"},404);if((await old.json()).sha!==b.sha)return json({message:"Catalog changed; reload"},409);
const r=await fetch(base+b.path,{method:"PUT",headers,body:JSON.stringify({message:"Replace HINA catalog "+b.path,content:b.content,sha:b.sha,branch:"main"})});return json({message:r.ok?"OK":"GitHub HTTP "+r.status},r.ok?200:502)
}catch(e){return json({message:String(e.message)},400)}}
if(p==="/api/admin/catalog-meta"&&req.method==="GET"){const path=u.searchParams.get("path")||"";if(!/^images\/catalog-bulk-[a-z0-9-]+\.jpg$/.test(path))return json({message:"Invalid catalog"},400);const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/contents/"+(u.searchParams.get("service")==="cos"?"cos/":"")+path+"?ref=main",{headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","User-Agent":"HINA-CLOSET"}});if(!r.ok)return json({message:"Catalog not found"},r.status);return json({sha:(await r.json()).sha})}
const rawPath=p.slice("/api/admin/contents/".length);const cos=u.searchParams.get("service")==="cos";const path=rawPath;if(cos&&req.method==="PUT")return json({message:"COS requires bulk registration"},403);if(!p.startsWith("/api/admin/contents/")||!(/^(items\.js|coordinates\.json|images\/(?:[0-9]+(?:-open)?|coord-[a-z0-9-]+)\.png)$/.test(path))||!["GET","PUT"].includes(req.method))return json({message:"Not allowed"},403);
const opts={method:req.method,headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"HINA-CLOSET"}};
if(req.method==="PUT"){let b;try{b=await req.json()}catch{return json({message:"Invalid request"},400)}if(typeof b.content!=="string"||b.content.length>16*1024*1024)return json({message:"Invalid content"},400);opts.body=JSON.stringify({message:"HINA CLOSET admin update "+path,content:b.content,branch:"main",...(typeof b.sha==="string"?{sha:b.sha}:{})})}
const r=await fetch("https://api.github.com/repos/nonono2160/hina-closet/contents/"+(cos?"cos/":"")+path+(req.method==="GET"?"?ref=main":""),opts);if(req.method==="GET"&&r.ok&&(path==="items.js"||path==="coordinates.json")){
try{const meta=await r.json();if(meta.encoding==="none"||!meta.content){const blob=await fetch("https://api.github.com/repos/nonono2160/hina-closet/git/blobs/"+meta.sha,{headers:opts.headers});if(!blob.ok)return json({message:"Catalog blob HTTP "+blob.status},502);const data=await blob.json();if(data.encoding!=="base64"||!data.content)return json({message:"Catalog blob content missing"},502);meta.content=data.content;meta.encoding="base64"}return json(meta)}catch(e){return json({message:"Catalog read: "+String(e.message)},502)}
}
return new Response(r.body,{status:r.status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})
}};