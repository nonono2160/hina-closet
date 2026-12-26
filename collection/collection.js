'use strict';
// Preserve HINA OSHI WebView mode when returning to HINA CLOSET.
if (new URLSearchParams(location.search).get('mode') === 'hinaoshi' && /HinaOshiApp\//.test(navigator.userAgent)) {
  const back = document.querySelector('.back');
  if (back) back.setAttribute('href', '../?mode=hinaoshi');
}
const $ = id => document.getElementById(id);
const cover = $('cover'), stage = $('stage');
const sheets = ['A','B'].map(letter => ({
  node:$('page'+letter), image:$('model'+letter), name:$('name'+letter), error:$('error'+letter)
}));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function shuffle(rows, random = Math.random) {
  const a = [...rows];
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
let looks=[], page=0, activeSheet=0, catalogReady=false, opened=false, busy=false;
const wait = ms => new Promise(resolve => setTimeout(resolve,reducedMotion.matches?0:ms));
function status(message='') { $('status').textContent=message; }
function controls() {
  const count=looks.length;
  $('prev').disabled=busy||!opened||page===0;
  $('next').disabled=busy||!opened||page>=count-1;
  $('openBtn').disabled=busy||!catalogReady;
  $('counter').textContent=count?(page+1)+' / '+count:'—';
  $('progress').style.width=count?((page+1)/count*100)+'%':'0%';
}
function setBusy(value){busy=value;controls();}
function loadElement(el,src) {
  return new Promise((resolve,reject)=>{
    let done=false;
    const finish=ok=>{
      if(done)return;done=true;
      clearTimeout(timer);
      el.removeEventListener('load',loaded);
      el.removeEventListener('error',failed);
      if(ok&&el.naturalWidth)resolve();else reject(new Error('image_unavailable'));
    };
    const loaded=()=>{
      if(el.decode)el.decode().then(()=>finish(true),()=>finish(el.complete&&el.naturalWidth>0));
      else finish(true);
    };
    const failed=()=>finish(false);
    const timer=setTimeout(failed,10000);
    el.addEventListener('load',loaded);
    el.addEventListener('error',failed);
    if(el.getAttribute('src')!==src)el.setAttribute('src',src);
    if(el.complete&&el.naturalWidth)loaded();
  });
}
// Decode the next portrait before the cover or old page turns. Only two page
// elements exist, so even a very large catalog never loads all images at once.
async function prepareSheet(sheet,look) {
  sheet.node.hidden=true;
  sheet.node.className='sheet'+(look.cutout?' cutout':'');
  sheet.node.setAttribute('aria-hidden','true');
  sheet.name.textContent=look.name;
  sheet.image.alt=look.name;
  sheet.image.hidden=false;
  sheet.error.hidden=true;
  try {
    await loadElement(sheet.image,look.model);
    return true;
  } catch {
    sheet.image.hidden=true;
    sheet.error.hidden=false;
    return false;
  }
}
function revealSheet(sheet) {
  sheet.node.classList.add('active','reveal');
  sheet.node.hidden=false;
  sheet.node.setAttribute('aria-hidden','false');
}
function retireSheet(sheet) {
  sheet.node.className='sheet';
  sheet.node.hidden=true;
  sheet.node.setAttribute('aria-hidden','true');
  sheet.image.removeAttribute('src');
}
async function openBook() {
  if(opened||busy||!catalogReady||!looks.length)return;
  setBusy(true);
  status('読み込み中…');
  try {
    const ready=await prepareSheet(sheets[activeSheet],looks[page]);
    revealSheet(sheets[activeSheet]);
    opened=true;
    controls();
    cover.classList.add('open');
    cover.setAttribute('aria-hidden','true');
    status(ready?'':'画像を読み込めませんでした。次のページへ移動できます。');
    await wait(940);
    cover.hidden=true;
    $('coverImg').removeAttribute('src');
    sheets[activeSheet].node.classList.remove('reveal');
  } finally {
    setBusy(false);
  }
}
async function turn(dir) {
  if(!opened||busy)return;
  const next=page+dir;
  if(next<0||next>=looks.length)return;
  setBusy(true);
  const outgoing=sheets[activeSheet], incoming=sheets[1-activeSheet];
  status('読み込み中…');
  try {
    const ready=await prepareSheet(incoming,looks[next]);
    incoming.node.classList.add('active','reveal');
    // The outgoing portrait remains visible above the new page until it flips away.
    outgoing.node.classList.remove('active','reveal');
    outgoing.node.classList.add('turning',dir>0?'turn-next':'turn-prev');
    incoming.node.hidden=false;
    incoming.node.setAttribute('aria-hidden','false');
    outgoing.node.setAttribute('aria-hidden','true');
    page=next;activeSheet=1-activeSheet;
    controls();
    status(ready?'':'画像を読み込めませんでした。別のページへ移動できます。');
    await wait(720);
    retireSheet(outgoing);
    incoming.node.classList.remove('reveal');
  } finally {
    setBusy(false);
  }
}
cover.addEventListener('click',openBook);
$('prev').onclick=()=>turn(-1);
$('next').onclick=()=>turn(1);
let start=null;
stage.addEventListener('pointerdown',e=>{if(e.isPrimary&&opened&&!busy)start={x:e.clientX,y:e.clientY};});
stage.addEventListener('pointerup',e=>{
  if(!start||!e.isPrimary)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
  if(Math.abs(dx)>=42&&Math.abs(dx)>Math.abs(dy)*1.2)turn(dx<0?1:-1);
});
stage.addEventListener('pointercancel',()=>start=null);
stage.addEventListener('pointerleave',()=>start=null);
addEventListener('keydown',e=>{
  if(e.defaultPrevented||/^(INPUT|BUTTON|TEXTAREA|SELECT|A)$/.test(e.target.tagName))return;
  if(e.key==='ArrowRight')turn(1);
  else if(e.key==='ArrowLeft')turn(-1);
  else if(e.key===' '||e.key==='Enter'){e.preventDefault();openBook();}
});
function restore(){
  if(!opened||busy)return;
  cover.hidden=true;
  sheets[activeSheet].node.hidden=false;
  sheets[activeSheet].node.classList.add('active');
  sheets[activeSheet].node.classList.remove('reveal','turning','turn-next','turn-prev');
  retireSheet(sheets[1-activeSheet]);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)restore();});
addEventListener('pageshow',restore);
async function initializeCollection(){
  controls();
  $('openBtn').textContent='読み込み中…';
  let rows=[];
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch('../coordinates.json',{signal:controller.signal,cache:'no-cache'});
    if(!response.ok)throw Error('catalog_unavailable');
    rows=await response.json();
    if(!Array.isArray(rows))throw Error('catalog_invalid');
  }catch{
    rows=[];
    $('catalogStatus').textContent='コーデ一覧を取得できませんでした。再読み込みで再試行できます。';
  }finally{clearTimeout(timeout);}
  looks=shuffle(mergeLooks(rows));
  const first=looks[0];
  if(first){
    $('coverImg').alt=first.name;
    try{await loadElement($('coverImg'),first.model);}
    catch{status('表紙画像を読み込めませんでした。');}
  }
  catalogReady=looks.length>0;
  cover.classList.add('ready');
  $('openBtn').textContent='本を開く →';
  controls();
}
initializeCollection();
