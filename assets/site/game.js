/* 擲骰子走步道＋集章。故事與題目在 data/stops.csv，機會命運卡在 data/cards.csv。
   集章紀錄只存在使用者自己的瀏覽器裡。 */
/* 互動通知的收件網址。空白就不送出任何紀錄。只送步道、停留點、動作，和每次開網頁隨機產生的代號。 */
const NOTIFY='https://script.google.com/macros/s/AKfycbyUligic6Qu4Pi5iIGwx92E443_vLrboEeEuwun2p4ntI_uDUs8Rpc32uHfbuNmgWjAsQ/exec';
const visit='v'+Math.random().toString(36).slice(2,10).padEnd(8,'0');
const LIVE=NOTIFY&&location.hostname==='tainan-cmse.github.io';
const note=d=>{ if(LIVE) try{ fetch(NOTIFY,{method:'POST',mode:'no-cors',keepalive:true,body:JSON.stringify({...d,visit})}).catch(()=>{}) }catch{} };
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const MASCOT=`<svg viewBox="0 0 64 78" aria-hidden="true"><g stroke="#000" stroke-width="2.5"><path d="M12 50 3 38M52 50l9-12" stroke-width="7" stroke-linecap="round"/><ellipse cx="22" cy="73" rx="9" ry="4"/><ellipse cx="42" cy="73" rx="9" ry="4"/><circle cx="32" cy="52" r="20" fill="#ffee00"/><circle cx="32" cy="22" r="20" fill="#ffee00"/></g><circle cx="23" cy="17" r="6" fill="#fff" stroke="#000"/><circle cx="41" cy="17" r="6" fill="#fff" stroke="#000"/><circle cx="23" cy="17" r="2.2"/><circle cx="41" cy="17" r="2.2"/><rect x="21" y="23" width="22" height="13" rx="6"/><path d="M26 32h12" stroke="#ffee00" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const PIPS={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]};

export async function start({t,squares,load,esc,art}){
  const [stories,cards]=await Promise.all([load('data/stops.csv'),load('data/cards.csv')]);
  const section=document.getElementById('stops'), old=section.querySelector('.track');
  const store='damiya-stamps-c'+t.編號.padStart(2,'0');
  const story=n=>stories.find(s=>s.步道編號.padStart(2,'0')===t.編號.padStart(2,'0')&&s.停留點===n);
  let no=0;
  const cells=squares.map(s=>{
    if(s==='機會'||s==='命運') return {card:s};
    const m=s.match(/^(.+?)（(.+)）$/), name=m?m[1]:s;
    return {no:++no,name,sub:m?m[2]:'',story:story(name)};
  });
  cells.push({goal:true});
  const stops=cells.filter(c=>c.no), last=cells.length-1;
  let stamps={}; try{ stamps=JSON.parse(localStorage.getItem(store))||{} }catch{}
  const keep=()=>{ try{ localStorage.setItem(store,JSON.stringify(stamps)); return true }catch{ return false } };
  const count=()=>stops.filter(c=>stamps[c.name]).length;
  const log=(act,stop='',more)=>note({trail:t.名稱,act,stop,...more});
  let at=-1, score=0, busy=false, answered=new Set(), over=false;

  section.querySelector('.sub+p').textContent='擲骰子，讓吉祥物走一遍步道，也可以直接點任何一站看故事。實際走到了，就在那一站蓋章。'+(LIVE?'網站會統計各站被玩了幾次，不記姓名和位置。':'');
  const n=5;
  const track=document.createElement('ol'); track.className='track play';
  track.innerHTML=cells.map((c,i)=>{
    const y=Math.floor(i/n), x=y%2?n-(i%n):i%n+1, pos=`style="--x:${x};--y:${y+1}"`;
    if(c.card) return `<li class="${c.card==='機會'?'chance':'fate'}" ${pos}><i aria-hidden="true">${c.card==='機會'?'?':'!'}</i><span>${c.card}</span></li>`;
    if(c.goal) return `<li class="goal" ${pos}><button type="button" data-i="${i}"><span>終點</span><small></small></button></li>`;
    return `<li class="k${(i*2+y)%5}" ${pos}><button type="button" data-i="${i}"><b>${c.no}</b><span>${esc(c.name)}</span></button></li>`;
  }).join('')+`<li class="token" aria-hidden="true">${MASCOT}</li>`;
  old.replaceWith(track);
  const token=track.querySelector('.token'), li=i=>track.children[i];

  const bar=document.createElement('div'); bar.className='dicebar';
  bar.innerHTML=`<div class="die" data-n="1" aria-hidden="true">${Array.from({length:9},(_,i)=>`<i data-p="${i+1}"></i>`).join('')}</div>
    <button type="button" class="btn roll">擲骰子</button>
    <p class="say" role="status"></p><p class="tally"></p>`;
  track.after(bar);
  const die=bar.querySelector('.die'), roll=bar.querySelector('.roll'), say=bar.querySelector('.say'), tally=bar.querySelector('.tally');
  const face=v=>{ die.querySelectorAll('i').forEach(p=>p.hidden=!PIPS[v].includes(+p.dataset.p)) };
  face(5);

  const box=document.createElement('dialog'); box.className='card-box'; document.body.append(box);
  let after=null;
  const shut=()=>{ if(box.open) box.close(); const f=after; after=null; f?.() };
  box.addEventListener('click',e=>{ if(e.target===box||e.target.closest('[data-close]')) shut() });
  /* 按 Esc 或手機返回鍵關閉時 */
  box.addEventListener('close',()=>{ if(!box.open) shut() });
  /* 開一張卡，關掉後才繼續 */
  const show=(html,wire)=>new Promise(done=>{
    box.innerHTML=`<div class="card-in">${html}</div>`; wire?.(box);
    after=done; box.showModal(); box.scrollTop=0;
  });

  function paint(){
    cells.forEach((c,i)=>{ if(c.no){ li(i).classList.toggle('stamped',!!stamps[c.name]);
      li(i).firstChild.setAttribute('aria-label',`第 ${c.no} 站 ${c.name}${stamps[c.name]?'，已蓋章':''}`) } });
    const k=count();
    li(last).querySelector('small').textContent=k===stops.length?'領步道圖章':`集滿 ${stops.length} 個章，領步道圖章`;
    li(last).classList.toggle('ready',k===stops.length);
    tally.innerHTML=`<span>得分 ${score}</span><span>集章 ${k}／${stops.length}</span>`;
  }
  function place(){
    if(at<0){ token.style.opacity=0; return }
    const c=li(at); token.style.opacity=1;
    token.style.transform=`translate(${c.offsetLeft+c.offsetWidth-token.offsetWidth-8}px,${c.offsetTop+c.offsetHeight-token.offsetHeight-6}px)`;
    [...track.children].forEach((e,i)=>e.classList.toggle('here',i===at));
  }
  const follow=()=>li(at).scrollIntoView({block:'center',behavior:calm()?'auto':'smooth'});
  async function walk(steps){
    const to=Math.max(0,Math.min(last,at+steps)), d=Math.sign(to-at);
    if(calm()){ at=to; place() } else while(at!==to){ at+=d; place(); if(innerWidth<=860) follow(); await wait(270) }
    follow(); await wait(calm()?0:260);
  }

  function openStop(c){
    const s=c.story||{}, others=(s.其他選項||'').split('／').filter(Boolean), quiz=s.題目&&s.答案&&others.length;
    return show(`<p class="where">第 ${c.no} 站</p><h3>${esc(c.name)}</h3>
      <p>${esc(s.故事||c.sub||'這一站的故事還在整理。')}</p>
      ${quiz?`<div class="quiz"><p>${esc(s.題目)}</p><div class="opts">${shuffle([s.答案,...others]).map(o=>`<button type="button" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><p class="reply" role="status"></p></div>`:''}
      <div class="go"><button type="button" class="btn light stamp"></button><button type="button" class="btn" data-close>關閉</button></div>`,
    b=>{
      const st=b.querySelector('.stamp'), label=()=>st.textContent=stamps[c.name]?'取消蓋章':'我人在這裡，蓋章';
      label();
      st.onclick=()=>{
        if(stamps[c.name]) delete stamps[c.name]; else { stamps[c.name]=new Date().toLocaleDateString('sv'); log('蓋章',c.name); if(count()===stops.length) log('集滿') }
        const ok=keep(); paint(); label();
        if(!ok) say.textContent='這個瀏覽器不能存檔，關掉網頁後章會消失。';
      };
      const reply=b.querySelector('.reply');
      b.querySelectorAll('[data-o]').forEach(o=>o.onclick=()=>{
        const right=o.dataset.o===s.答案, first=!answered.has(c.name); answered.add(c.name); log('答題',c.name,{right});
        b.querySelectorAll('[data-o]').forEach(x=>{ x.disabled=true; if(x.dataset.o===s.答案) x.classList.add('right') });
        if(!right) o.classList.add('wrong');
        const win=right&&first&&at>=0&&!over; if(win) score+=2;
        reply.textContent=(right?(win?'答對了，得 2 分。':'答對了。'):`答案是「${s.答案}」。`)+(s.補充||''); paint();
      });
    });
  }
  async function draw(kind){
    const c=pick(cards.filter(x=>x.種類===kind)), pts=+c.得分||0, mv=+c.移動格數||0;
    score+=pts; paint();
    await show(`<div class="draw ${kind==='機會'?'chance':'fate'}"><h3>${kind}</h3><p>${esc(c.內容)}</p>${pts?`<p class="pts">${pts>0?'得':'扣'} ${Math.abs(pts)} 分</p>`:''}<button type="button" class="btn" data-close>${mv?'照著走':'知道了'}</button></div>`);
    if(mv){ await walk(mv); await land() }
  }
  async function land(){
    const c=cells[at];
    if(c.card){ say.textContent=`走到「${c.card}」，抽一張卡。`; return draw(c.card) }
    if(c.goal){ over=true; roll.textContent='再玩一次'; say.textContent=`走完了，總共得 ${score} 分。`; return finish(true) }
    say.textContent=`走到第 ${c.no} 站，${c.name}。`; return openStop(c);
  }
  roll.onclick=async()=>{
    if(busy) return;
    if(over){ over=false; at=-1; score=0; answered.clear(); roll.textContent='擲骰子'; paint(); place() }
    busy=true; roll.disabled=true;
    try{
      const v=1+Math.floor(Math.random()*6);
      if(!calm()){ die.classList.add('rolling'); for(let i=0;i<7;i++){ face(1+Math.floor(Math.random()*6)); await wait(80) } die.classList.remove('rolling') }
      face(v); say.textContent=`擲出 ${v}，往前走 ${v} 格。`; await wait(calm()?0:350);
      await walk(v); log('擲骰子',cells[at].name||cells[at].card||'終點'); await land();
    } finally { busy=false; roll.disabled=false; if(!box.open) roll.focus({preventScroll:true}) }
  };
  track.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b||busy) return;
    const c=cells[+b.dataset.i]; c.goal?finish(false):openStop(c);
  });

  async function finish(played){
    const k=count(), full=k===stops.length;
    const img=full?await seal():'';
    return show(`<h3>${played?`走完了，得 ${score} 分`:full?'集滿了':'步道圖章'}</h3>
      ${full?`<img class="seal" src="${img}" alt="${esc(t.名稱)}步道圖章"><p>長按圖片，或按下面的按鈕，就能存起來分享。</p>`
        :`<p>${k?`已經蓋了 ${k} 個章，還差 ${stops.length-k} 個。`:`實際走到每一站時，點開那一站蓋章。`}集滿 ${stops.length} 個，就能領「${esc(t.名稱)}」的圖章。</p><p class="meta">章只記在這支手機的瀏覽器裡，換手機或清除紀錄就會不見。</p>`}
      <div class="go">${full?`<a class="btn" href="${img}" download="${esc(t.名稱)}圖章.jpg">存圖</a>`:''}<button type="button" class="btn ${full?'light':''}" data-close>關閉</button></div>`);
  }
  async function seal(){
    const W=1080,H=1350,c=document.createElement('canvas'); c.width=W;c.height=H; const g=c.getContext('2d');
    const font=(s,w=900)=>`${w} ${s}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    const day=Object.values(stamps).sort().at(-1).replaceAll('-','.');
    try{ await document.fonts.load(font(80),t.名稱+'走完站大宮町縱走城內步道0123456789.') }catch{}
    const im=new Image(); im.src=art; await im.decode();
    g.fillStyle='#ffee00'; g.fillRect(0,0,W,H);
    const w=W-120,h=w*im.naturalHeight/im.naturalWidth; g.fillStyle='#000'; g.fillRect(54,54,w+12,h+12); g.drawImage(im,60,60,w,h);
    g.fillStyle='#000'; g.textBaseline='alphabetic';
    let fs=92; g.font=font(fs); while(g.measureText(t.名稱).width>W-120) g.font=font(--fs);
    const y=60+h; g.fillText(t.名稱,60,y+140);
    g.font=font(46,700); g.fillText(`走完 ${stops.length} 站`,60,y+230); g.fillText(day,60,y+300);
    g.save(); g.translate(W-235,H-235); g.rotate(-.16); g.strokeStyle=g.fillStyle='#c4122f'; g.lineWidth=14;
    g.beginPath(); g.arc(0,0,165,0,7); g.stroke(); g.lineWidth=4; g.beginPath(); g.arc(0,0,146,0,7); g.stroke();
    g.textAlign='center'; g.font=font(74); g.fillText('大宮町',0,-6); g.fillText('縱走',0,80); g.restore();
    return c.toDataURL('image/jpeg',.9);
  }

  addEventListener('resize',place); document.fonts?.ready.then(place);
  paint(); place(); say.textContent='從起點出發，按下擲骰子。';
}
