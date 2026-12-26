/* 步道文字都在 data/trails.csv 和 data/products.csv，改那兩份表格就會更新網頁。
   之後若改用 Google 試算表，把下面兩個網址換成「發布到網路」的 CSV 網址即可。 */
const TRAILS = 'data/trails.csv';
const PRODUCTS = 'data/products.csv';
const IMG = 'assets/site/img/';
const PNG = ['r1','r2','r3','r5','r5-1','r6'];

function parseCSV(text){
  const rows=[[]]; let cell='', q=false;
  text=text.replace(/^\ufeff/,'');
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cell+='"';i++} else q=false } else cell+=ch }
    else if(ch==='"') q=true;
    else if(ch===','){ rows.at(-1).push(cell); cell='' }
    else if(ch==='\n'){ rows.at(-1).push(cell); cell=''; rows.push([]) }
    else if(ch!=='\r') cell+=ch;
  }
  rows.at(-1).push(cell);
  const head=rows.shift().map(s=>s.trim());
  return rows.filter(r=>r.some(c=>c.trim())).map(r=>Object.fromEntries(head.map((h,i)=>[h,(r[i]||'').trim()])));
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=async u=>{const r=await fetch(u,{cache:'no-cache'}); if(!r.ok) throw new Error(u); return parseCSV(decode(await r.arrayBuffer()))};
/* Excel 有時會存成 Big5，兩種都讀得懂 */
const decode=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('big5').decode(b)}};
const isCity=t=>t.類別==='城內';
/* 試算表可能把 01 存成 1，這裡一律補回兩位數 */
const key=t=>isCity(t)?'c'+t.編號.padStart(2,'0'):'r'+t.編號.replace('之','-');
const pic=k=>IMG+k+(PNG.includes(k)?'.png':'.jpg');
const color=t=>/^#[0-9a-f]{3,8}$/i.test(t.顏色)?t.顏色:'#000';
const area=t=>({'1':'七股','2':'後壁','3':'白河','4':'東山','5':'楠西','5之1':'南化','6':'左鎮','7':'龍崎'}[t.編號]||t.地區);
const label=t=>isCity(t)?'城內步道 '+t.編號.padStart(2,'0'):'城鄉步道 '+t.編號+' '+area(t);
const split=s=>s.split('→').map(x=>x.trim()).filter(Boolean);
const safe=u=>/^(https:\/\/|page[\w-]+\.html$|maker\.html\?id=\w+$)/.test(u)?u:'';

function home(trails){
  document.getElementById('city-list').innerHTML=trails.filter(isCity).map(t=>`<li><a href="trail.html?id=${key(t)}">
    <img src="${pic(key(t))}" alt="" width="1100" height="756" loading="lazy">
    <h3>${esc(t.名稱)}</h3><p>${esc(t.一句話)}</p>
    <p class="meta">${esc([t.時間,t.距離].filter(Boolean).join('，'))}</p></a></li>`).join('');
  document.getElementById('country-list').innerHTML=trails.filter(t=>!isCity(t)).map(t=>`<li style="--c:${color(t)}"><a href="trail.html?id=${key(t)}">
    <img src="${pic(key(t))}" alt="" loading="lazy"><span class="where">${esc(area(t))}</span><h3>${esc(t.名稱)}</h3>
    ${t.狀態==='整理中'?'<span class="tag">內容整理中</span>':`<p class="meta">${esc(t.道路)}</p>`}</a></li>`).join('');
}

function stops(list){
  const n=5;
  return `<ol class="track">${list.map((s,i)=>{
    const y=Math.floor(i/n), x=y%2?n-(i%n):i%n+1;
    const m=s.match(/^(.+?)（(.+)）$/);
    const end=i===0?'<span class="end">起點</span>':i===list.length-1?'<span class="end">終點</span>':'';
    return `<li class="k${(i*2+y)%5}" style="--x:${x};--y:${y+1}">${end}<b>${i+1}</b><span>${esc(m?m[1]:s)}</span>${m?`<small>${esc(m[2])}</small>`:''}</li>`;
  }).join('')}</ol>`;
}

function trail(trails,products){
  const id=new URLSearchParams(location.search).get('id')||'c01';
  const i=trails.findIndex(t=>key(t)===id), main=document.getElementById('main');
  if(i<0){ main.innerHTML='<div class="wrap msg"><p>找不到這條步道。<a href="index.html">回首頁選一條步道</a></p></div>'; return }
  const t=trails[i], city=isCity(t), k=key(t), draft=t.狀態==='整理中';
  document.title=`${t.名稱}｜大宮町縱走`;
  document.querySelector('meta[name=description]').content=`${label(t)}：${t.一句話}`;
  const facts=[['起點',t.起點],['經過',t.地區],['道路',t.道路],['距離',t.距離],['時間',t.時間],['難易度',t.難易度],['適合',t.適合對象],[city?'領路人':'特派員',t.特派員]].filter(f=>f[1]);
  const squares=split(t.停留點), list=squares.filter(x=>x!=='機會'&&x!=='命運'), near=split(t.順遊), goods=products.filter(p=>!city&&p.步道編號===t.編號);
  const photos=t.照片.split('、').filter(Boolean);
  const map=safe(t.地圖連結), old=safe(t.舊頁);
  const hasBoard=city&&!['c08','c10'].includes(k);
  const prev=trails[(i-1+trails.length)%trails.length], next=trails[(i+1)%trails.length];
  main.innerHTML=`
  <section class="trail ${city?'c':'r'}" style="--c:${color(t)}"><div class="wrap">
    <div><p class="where">${esc(label(t))}</p><h1>${esc(t.名稱)}</h1><p class="line">${esc(t.一句話)}</p></div>
    <img src="${pic(k)}" alt="${esc(t.名稱)}插畫">
  </div></section>
  <section class="block"><div class="wrap info">
    <dl class="facts">${facts.map(f=>`<div><dt>${f[0]}</dt><dd>${esc(f[1])}</dd></div>`).join('')}</dl>
    <div><p class="intro">${esc(t.介紹)}</p>
      ${draft?'<p class="note">這條步道的路線、停留點和物產還在整理，完成後會放在這裡。</p>':t.提醒?`<p class="note">${esc(t.提醒)}</p>`:''}
      <div class="go">${map?`<a class="btn" href="${esc(map)}" target="_blank" rel="noopener">開啟 Google 地圖</a>`:''}
      ${old?`<a class="btn light" href="${esc(old)}">看 2024 年完整紀錄</a>`:''}</div></div>
  </div></section>
  ${list.length?`<section class="block grey" id="stops"><div class="wrap"><h2 class="sub">沿途停留點</h2><p>${city?'照號碼順序走。':'照號碼順序走，也可以只挑其中幾站。'}</p>${stops(list)}
    ${near.length?`<div class="side"><h3>${city?'還可以繼續走':'順路還能去'}</h3><ul class="near">${near.map(n=>`<li>${esc(n)}</li>`).join('')}</ul></div>`:''}</div></section>`:''}
  ${goods.length?`<section class="block" style="--c:${color(t)}"><div class="wrap"><h2 class="sub">沿路的物產</h2><p>認識種它、養它、做它的人。</p><ul class="goods">${goods.map(g=>{
    const a=safe(g.介紹頁), b=`${g.圖片?`<img src="${IMG+esc(g.圖片)}.jpg" alt="${esc(g.名稱)}" loading="lazy">`:''}<p class="meta">${esc(g.地區)}</p><h3>${esc(g.名稱)}</h3><p>${esc(g.說明)}</p>`;
    return `<li>${a?`<a href="${esc(a)}">${b}</a>`:b}</li>`}).join('')}</ul></div></section>`:''}
  ${hasBoard?`<section class="block"><div class="wrap"><h2 class="sub">步道大富翁</h2><p>2024 年走完步道後，大家一起玩的地圖。點圖可以放大。</p><a class="board" href="${IMG+k}-map.jpg"><img src="${IMG+k}-map.jpg" alt="${esc(t.名稱)}大富翁地圖" loading="lazy"></a></div></section>`:''}
  ${photos.length?`<section class="block grey"><div class="wrap"><h2 class="sub">2024 年的步行照片</h2><p></p><div class="photos">${photos.map(p=>`<img src="${IMG+esc(p)}.jpg" alt="${esc(t.名稱)}步行照片" loading="lazy">`).join('')}</div></div></section>`:''}
  <nav class="next" aria-label="其他步道"><a href="trail.html?id=${key(prev)}"><small>上一條</small>${esc(prev.名稱)}</a><a href="trail.html?id=${key(next)}"><small>下一條</small>${esc(next.名稱)}</a></nav>`;
  /* 「遊戲」欄填「開」的步道，停留點會變成可以擲骰子和集章的棋盤 */
  if(t.遊戲==='開'&&list.length) import('./game.js').then(m=>m.start({t,squares,load,esc,art:pic(k)})).catch(()=>{});
}

/* 物產家介紹頁 maker.html?id=代號，文字在 data/makers.csv */
function maker(trails,products,lines){
  const id=new URLSearchParams(location.search).get('id')||'', main=document.getElementById('main');
  const g=products.find(p=>p.介紹頁==='maker.html?id='+id), mine=lines.filter(l=>l.代號===id), t=g&&trails.find(x=>!isCity(x)&&x.編號===g.步道編號);
  if(!g||!t||!mine.length){ main.innerHTML='<div class="wrap msg"><p>找不到這位物產家。<a href="index.html#country">回城鄉步道</a></p></div>'; return }
  const one=k=>mine.find(l=>l.類型===k)?.文字||'', back='trail.html?id='+key(t);
  document.title=`${g.名稱}｜大宮町縱走`;
  document.querySelector('meta[name=description]').content=`${g.地區}，${g.名稱}：${g.說明}`;
  const tag={內文:'p',小標:'h2',問:'h3',答:'p'};
  main.innerHTML=`<article class="maker" style="--c:${color(t)}"><div class="wrap">
    <p class="where">${esc(g.地區)}</p><h1>${esc(g.名稱)}</h1><p class="line">${esc(one('標題')||g.說明)}</p>
    ${g.圖片?`<img src="${IMG+esc(g.圖片)}.jpg" alt="${esc(g.名稱)}">`:''}
    ${mine.filter(l=>tag[l.類型]).map(l=>`<${tag[l.類型]}>${esc(l.文字)}</${tag[l.類型]}>`).join('')}
    <dl class="facts">${['地點','聯絡','提醒'].filter(one).map(k=>`<div><dt>${k}</dt><dd>${esc(one(k))}</dd></div>`).join('')}</dl>
    <p class="go"><a class="btn" href="${back}">回${esc(label(t))}</a></p></div></article>`;
}

(async()=>{
  try{
    const isHome=document.getElementById('city-list'), isMaker=document.body.dataset.page==='maker';
    const [trails,products]=await Promise.all([load(TRAILS),isHome?[]:load(PRODUCTS)]);
    const open=trails.filter(t=>t.狀態!=='隱藏');
    if(isHome){
      home(open);
      if(location.hash) document.querySelector(location.hash.replace(/[^#\w-]/g,''))?.scrollIntoView();
    } else if(isMaker) maker(open,products,await load('data/makers.csv'));
    else trail(open,products);
  }catch(e){
    (document.getElementById('city-list')||document.getElementById('main')).innerHTML='<p class="msg wrap">步道資料沒有載入成功，請重新整理頁面。也可以先看<a href="2024.html">2024 活動紀錄</a>。</p>';
  }
})();
