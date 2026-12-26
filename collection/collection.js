'use strict';
// Preserve the HINA OSHI WebView mode when returning to the closet.
if (new URLSearchParams(location.search).get('mode') === 'hinaoshi' && /HinaOshiApp\//.test(navigator.userAgent)) {
  const back = document.querySelector('.back');
  if (back) back.setAttribute('href', '../?mode=hinaoshi');
}
const $ = id => document.getElementById(id);
const book = $('book'), cover = $('cover'), img = $('modelImg'), flip = $('flip');
const dots = $('dots'), stage = $('stage');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function shuffle(rows, random = Math.random) {
  const a = [...rows];
  for(let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
let looks = [], catalogReady = false;
let page = 0;
let opened = false, busy = false, settleTimer = null;
const wait = ms => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : ms));
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
function current() { return looks[page]; }
function status(message = '') { $('status').textContent = message; }
function setBusy(value) { busy = value; controls(); }
function controls() {
  const count = looks.length, pos = page;
  $('prev').disabled = busy || !opened || count < 2 || pos <= 0;
  $('next').disabled = busy || !opened || count < 2 || pos >= count - 1;
  $('openBtn').disabled = busy || !catalogReady;
  $('counter').textContent = count ? (pos + 1) + ' / ' + count : '0 / 0';
  dots.replaceChildren();
  if(count <= 10) for(let i = 0; i < count; i++) {
    const d = document.createElement('i');
    d.className = i === pos ? 'on' : '';
    d.setAttribute('aria-hidden', 'true'); dots.appendChild(d);
  }
}
function loadElement(el, src) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = ok => {
      if(done) return; done = true;
      clearTimeout(timeout); el.removeEventListener('load', loaded); el.removeEventListener('error', failed);
      if(ok && el.naturalWidth) resolve(); else reject(new Error('image_unavailable'));
    };
    const loaded = () => {
      if(el.decode) el.decode().then(() => finish(true), () => finish(el.complete && el.naturalWidth > 0));
      else finish(true);
    };
    const failed = () => finish(false);
    const timeout = setTimeout(failed, 10000);
    el.addEventListener('load', loaded); el.addEventListener('error', failed);
    if(el.getAttribute('src') !== src) el.src = src;
    if(el.complete && el.naturalWidth) loaded();
  });
}
function resetRise() {
  clearTimeout(settleTimer);
  book.classList.remove('risen', 'settled');
}
async function rise() {
  resetRise();
  void book.offsetWidth;
  await frame(); await frame();
  book.classList.add('risen');
  settleTimer = setTimeout(() => book.classList.add('settled'), reducedMotion.matches ? 0 : 2750);
}
async function render() {
  const p = current(); controls();
  $('pageNo').textContent = p ? p.no : '';
  $('coordName').textContent = p ? p.name : '';
  $('coordDesc').textContent = p ? p.desc : '';
  img.style.display = 'none';
  if(!p) { status('コーデを準備中です。'); return; }
  book.classList.toggle('photo-page', !p.cutout);
  img.alt = p.name;
  status('読み込み中…');
  try {
    await loadElement(img, p.model);
    img.style.display = 'block';
    status('');
  } catch {
    status('画像を読み込めませんでした。別のページへ移動してください。');
  }
}
async function openBook() {
  if(opened || busy || !catalogReady || !looks.length) return;
  setBusy(true); opened = true;
  cover.classList.add('open');
  const rendered = render();
  await wait(650);
  await rendered; await rise(); await wait(950);
  cover.style.display = 'none'; setBusy(false);
}
async function turn(dir) {
  if(!opened || busy) return;
  const next = page + dir;
  if(next < 0 || next >= looks.length) return;
  setBusy(true); resetRise();
  flip.className = 'flip ' + (dir > 0 ? 'go-next' : 'go-prev');
  await wait(420);
  page = next;
  await Promise.all([render(), wait(480)]);
  flip.className = 'flip';
  await rise(); setBusy(false);
}
cover.addEventListener('click', openBook);
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
let start = null;
stage.addEventListener('pointerdown', e => { if(e.isPrimary && !busy) start = {x:e.clientX, y:e.clientY}; });
stage.addEventListener('pointerup', e => {
  if(!start || !e.isPrimary) return;
  const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
  if(Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)*1.2) turn(dx < 0 ? 1 : -1);
});
stage.addEventListener('pointercancel', () => start = null);
stage.addEventListener('pointermove', e => {
  if(!opened || busy || e.pointerType === 'touch') return;
  const r = stage.getBoundingClientRect(), x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5;
  $('tilt').style.transform = 'rotateY('+x*16+'deg) rotateX('+(-y*7)+'deg)';
});
stage.addEventListener('pointerleave', () => { $('tilt').style.transform = ''; start = null; });
addEventListener('keydown', e => {
  if(e.defaultPrevented || /^(INPUT|BUTTON|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if(e.key === 'ArrowRight') turn(1);
  else if(e.key === 'ArrowLeft') turn(-1);
  else if(e.key === ' ' || e.key === 'Enter') { e.preventDefault(); openBook(); }
});
function restore() {
  if(opened && !busy) { cover.style.display = 'none'; flip.className = 'flip'; book.classList.add('risen','settled'); }
}
document.addEventListener('visibilitychange', () => { if(!document.hidden) restore(); });
addEventListener('pageshow', restore);
async function initializeCollection() {
  controls();
  cover.classList.add('loading');
  $('openBtn').textContent = '読み込み中…';
  let rows = [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch('../coordinates.json', {signal:controller.signal, cache:'no-cache'});
    if (!response.ok) throw new Error('catalog_unavailable');
    rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('catalog_invalid');
  } catch {
    rows = [];
    $('catalogStatus').textContent = 'コーデ一覧を取得できませんでした。再読み込みすると再試行できます。';
  } finally {
    clearTimeout(timeout);
  }
  looks = shuffle(mergeLooks(rows));
  catalogReady = true;
  controls();
  const first = current();
  cover.classList.toggle('photo-cover', !first.cutout);
  $('coverImg').alt = first.name;
  $('openBtn').textContent = 'タップで開く ▶';
  try {
    await loadElement($('coverImg'), first.model);
  } catch {
    if (!opened) status('表紙画像を読み込めませんでした。');
  } finally {
    cover.classList.remove('loading');
  }
}
initializeCollection();
