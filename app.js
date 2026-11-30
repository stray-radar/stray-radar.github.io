/* 浪浪雷達 — 網頁版 App */
{

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>Date.now();
const H=3.6e6;
const ago=t=>{if(!t)return '—';const m=Math.round((now()-t)/6e4);if(m<1)return '剛剛';if(m<60)return m+' 分鐘前';const h=Math.round(m/60);if(h<48)return h+' 小時前';return Math.round(h/24)+' 天前'};
const hashNum=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))%100003;return h/100003*6.283};
const CENTER={lat:25.0330,lng:121.5355};
const S={code:null,group:null,dogs:[],sightings:[],upgrades:[],clears:[],members:[],tab:'map',sel:null,pick:false,draft:null,uid:'me',names:{},mode:'loading',aiImg:false,loaded:false,view:null,readonly:false,battle:null};
let F=null,AIM=null,unsubs=[];
const toast=(m,ms=2600)=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',ms)};
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
const ok=s=>s.valid&&!(s.flags||[]).some(f=>f!==s.uid);

/* ---------- store: shared db, or in-memory demo ---------- */
const mem={};let memCb=null;
const memEmit=c=>{if(memCb&&S.code===c)memCb()};
const G=c=>F.doc(F.db,'groups',c);
const store={
  async getGroup(c){if(F){const s=await F.getDoc(G(c));return s.exists()?s.data():null}return mem[c]?mem[c].info:null},
  async createGroup(c,info){if(F)return F.setDoc(G(c),info);mem[c]={info,dogs:{},sightings:{},upgrades:{},clears:{},members:{}};memEmit(c)},
  async put(c,col,id,data){if(F)return F.setDoc(F.doc(F.db,'groups',c,col,id),data);mem[c][col][id]=data;memEmit(c)},
  async patch(c,col,id,data){if(F)return F.updateDoc(F.doc(F.db,'groups',c,col,id),data);Object.assign(mem[c][col][id],data);memEmit(c)},
  async flag(c,id){if(F)return F.updateDoc(F.doc(F.db,'groups',c,'sightings',id),{flags:F.arrayUnion(S.uid)});const s=mem[c].sightings[id];s.flags=[...new Set([...(s.flags||[]),S.uid])];memEmit(c)}
};
const newId=()=>now().toString(36)+Math.random().toString(36).slice(2,7);
async function write(fn){try{await fn();return true}catch(e){console.error(e);const c=e&&e.code;if(c==='permission-denied')toast('資料庫拒絕存取（permission-denied）：請確認 Firestore「規則」已發布',5000);else if(c==='resource-exhausted')toast('今天的免費額度用完了，明天再試');else if(c==='unavailable')toast('目前離線，連上網路後再試');else toast('儲存失敗，請稍後再試');return false}}

function subscribe(c){
  unsubs.forEach(f=>f());unsubs=[];S.loaded=false;
  const timer=setTimeout(()=>{if(!S.loaded)toast('資料暫時連不上，連上後會自動更新',4000)},10000);
  const got=()=>{clearTimeout(timer);S.loaded=true};
  if(F){
    const err=e=>{got();console.error(e);toast('讀取中斷：'+(e.code||'錯誤'))};
    const mp=q=>q.docs.map(d=>({...d.data(),id:d.id}));
    unsubs.push(F.onSnapshot(G(c),s=>{if(!s.metadata.fromCache)got();S.group=s.exists()?s.data():null;render()},err));
    for(const col of ['dogs','members','upgrades','clears'])unsubs.push(F.onSnapshot(F.collection(F.db,'groups',c,col),q=>{S[col]=mp(q);render();fillDogSel()},err));
    unsubs.push(F.onSnapshot(F.query(F.collection(F.db,'groups',c,'sightings'),F.orderBy('t','desc'),F.limit(300)),q=>{S.sightings=mp(q);render();renderRecent()},err));
  }else{
    memCb=()=>{const g=mem[c];S.group=g.info;for(const col of ['dogs','members','upgrades','clears'])S[col]=Object.entries(g[col]).map(([id,v])=>({...v,id}));S.sightings=Object.entries(g.sightings).map(([id,v])=>({...v,id})).sort((a,b)=>b.t-a.t);render();fillDogSel();renderRecent()};
    got();memCb();
  }
}

/* ---------- groups ---------- */
const ALPH='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const mkCode=()=>Array.from({length:6},()=>ALPH[Math.random()*ALPH.length|0]).join('');
async function createGroup(){
  if(!needNick())return;
  const pet=($('#petName').value||'豆豆').trim().slice(0,12);
  let code=mkCode();
  for(let i=0;i<4;i++){if(!(await store.getGroup(code).catch(()=>null)))break;code=mkCode()}
  const t=now(),team=($('#teamName').value||'').trim().slice(0,14)||'我的隊伍';
  const btn=$('#createBtn');btn.disabled=true;btn.textContent='建立中…';
  const okc=await write(()=>store.createGroup(code,{teamName:team,petName:pet,createdAt:t,createdBy:S.uid}))&&await write(()=>store.put(code,'members',S.uid,{joinedAt:t,name:S.nick}));
  btn.disabled=false;btn.textContent='建立隊伍並取得代碼';
  if(!okc)return;
  const demo=[
    {name:'小黑',features:'黑色米克斯、中型、左耳缺角、紅色項圈',tracker:{id:'T-0231',lat:25.0328,lng:121.5352,offline:false},lat:25.0328,lng:121.5352},
    {name:'奶茶',features:'淺棕色、短尾巴、胸前白毛',tracker:{id:'T-0187',lat:25.0362,lng:121.5398,offline:true,lastPing:t-5*H},lat:25.0362,lng:121.5398},
    {name:'斑斑',features:'黑白花、腿長、很親人',tracker:null,lat:25.0301,lng:121.5410}
  ];
  for(const d of demo)await write(()=>store.put(code,'dogs',newId(),{...d,sample:true,createdAt:t,by:S.uid}));
  S.pendingCode=code;ls.set('lr_code',code);
  $('#doneCode').textContent=code;$('#doneName').textContent=team;stStep('stDone');
}
async function joinGroup(){
  if(!needNick())return;
  const code=($('#joinCode').value||'').trim().toUpperCase();
  if(!/^[A-Z0-9]{6}$/.test(code)){toast('隊伍代碼是 6 碼英數字');return}
  const g=await store.getGroup(code).catch(()=>null);
  if(!g){toast(S.mode==='demo'?'示範模式無法加入朋友的隊伍（尚未設定 Firebase）':'找不到這個隊伍，請確認代碼');return}
  enter(code);
}
const needNick=()=>{const n=($('#nick').value||'').trim().slice(0,12);if(!n){toast('請先輸入你的暱稱');$('#nick').focus();return false}S.nick=n;ls.set('lr_nick',n);return true};
const stStep=id=>{$('#stHero').hidden=id!=='stChoose';for(const k of ['stChoose','stCreate','stJoin','stDone'])$('#'+k).hidden=k!==id;window.scrollTo(0,0);if(id==='stJoin')$('#joinCode').focus()};
async function enter(code,isMember){
  if(!isMember&&!await write(()=>store.put(code,'members',S.uid,{joinedAt:now(),name:S.nick||'隊員'})))return;
  S.code=code;ls.set('lr_code',code);S.tab='map';S.view=null;
  subscribe(code);render();
}

/* ---------- derived state ---------- */
function trackerNow(d){
  const tr=d.tracker;if(!tr)return null;
  const ph=hashNum(d.id),t=now();
  if(tr.offline)return {online:false,lastPing:tr.lastPing||d.createdAt};
  return {online:true,lat:tr.lat+0.0011*Math.sin(t/540000+ph),lng:tr.lng+0.0014*Math.cos(t/780000+ph*1.3),t:t-(Math.floor(t/1000)%15)*1000,bat:Math.round(45+(ph*61)%50),sig:3+Math.round(ph)%2};
}
function dogPos(d){
  const tr=trackerNow(d);
  if(tr&&tr.online)return {lat:tr.lat,lng:tr.lng,t:tr.t,src:'tracker',tr};
  const p=S.sightings.find(s=>ok(s)&&s.dogId===d.id&&s.lat!=null);
  if(p)return {lat:p.lat,lng:p.lng,t:p.t,src:'photo',tr};
  if(d.lat!=null)return {lat:d.lat,lng:d.lng,t:(tr&&tr.lastPing)||d.createdAt,src:'reg',tr};
  return null;
}
function cardOf(d){
  const shots=S.sightings.filter(s=>ok(s)&&s.dogId===d.id).length,ups=S.upgrades.filter(u=>u.dogId===d.id).length;
  const lv=1+shots+ups,tr=trackerNow(d),intel=!!(tr&&tr.online);
  const atk=Math.round((18+lv*7)*(intel?1.2:1)),rate=.9+(hashNum(d.id)%1)*.5,rng=150+Math.round(hashNum(d.id+'r')*12);
  return {d,lv,shots,ups,intel,atk,rate,rng,power:Math.round(atk*rate*10)};
}
function gameState(){
  const g=S.group||{},valid=S.sightings.filter(ok);
  const xp=valid.reduce((a,s)=>a+(+s.xp||0),0),earned=valid.reduce((a,s)=>a+(+s.bones||0),0);
  const cans=Math.max(0,earned-S.upgrades.length*3);
  const cards=S.dogs.map(cardOf).sort((a,b)=>b.power-a.power);
  const lv=Math.floor(xp/100)+1,cleared=Math.max(0,...S.clears.map(c=>+c.stage||0));
  return {xp,lv,into:xp%100,cans,cards,power:cards.slice(0,5).reduce((a,c)=>a+c.power,0),cleared,stage:lv<2?0:lv<4?1:2};
}
const stageInfo=n=>({n,count:5+2*n,hp:Math.round(55*1.28**(n-1)),speed:26+n*2.5,rec:Math.round(160*1.3**(n-1))});
/* ---------- pet drawing (original character) ---------- */
function petSVG(st,mood){
  if(st===0)return `<svg viewBox="0 0 240 220" aria-label="寵物蛋"><ellipse cx="120" cy="204" rx="64" ry="9" fill="var(--shadow)"/><g class="bob"><path d="M120 34c40 0 64 58 64 98s-27 66-64 66-64-26-64-66 24-98 64-98z" fill="var(--sun)"/><path d="M84 84c9-20 24-32 34-34" stroke="#fff" stroke-opacity=".7" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="98" cy="142" r="10" fill="var(--sund)"/><circle cx="148" cy="112" r="13" fill="var(--sund)"/><circle cx="142" cy="170" r="7" fill="var(--sund)"/></g></svg>`;
  const s=st===1?.82:1,mouth=mood===2?'M108 124q12 13 24 0':mood===1?'M110 127h20':'M108 131q12-10 24 0';
  const eye=mood===0?`<path d="M94 102h12M134 102h12" stroke="#2a1f10" stroke-width="4" stroke-linecap="round"/>`:`<circle cx="100" cy="102" r="6" fill="#2a1f10"/><circle cx="140" cy="102" r="6" fill="#2a1f10"/><circle cx="102" cy="100" r="2" fill="#fff"/><circle cx="142" cy="100" r="2" fill="#fff"/>`;
  return `<svg viewBox="0 0 240 220" aria-label="基地吉祥物"><ellipse cx="124" cy="205" rx="74" ry="9" fill="var(--shadow)"/><g transform="translate(120 205) scale(${s}) translate(-120 -205)"><g class="bob">
  <path class="wag" d="M176 152q30-6 34-34" stroke="var(--sund)" stroke-width="13" fill="none" stroke-linecap="round"/>
  <ellipse cx="128" cy="160" rx="58" ry="36" fill="var(--sun)"/>
  <rect x="88" y="176" width="20" height="28" rx="10" fill="var(--sund)"/><rect x="146" y="176" width="20" height="28" rx="10" fill="var(--sund)"/>
  <circle cx="120" cy="106" r="50" fill="var(--sun)"/>
  <path d="M74 80q-22 6-16 44q4 14 18 6q6-26-2-50z" fill="var(--sund)"/><path d="M166 80q22 6 16 44q-4 14-18 6q-6-26 2-50z" fill="var(--sund)"/>
  <path d="M92 70q10-14 26-16" stroke="#fff" stroke-opacity=".6" stroke-width="6" fill="none" stroke-linecap="round"/>
  ${eye}<ellipse cx="120" cy="114" rx="8" ry="6" fill="#2a1f10"/>
  <path d="${mouth}" stroke="#2a1f10" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <circle cx="88" cy="120" r="7" fill="var(--co)" opacity=".35"/><circle cx="152" cy="120" r="7" fill="var(--co)" opacity=".35"/>
  ${st===2?'<path d="M96 146h48" stroke="var(--co)" stroke-width="8" stroke-linecap="round"/><circle cx="120" cy="154" r="6" fill="var(--sky)"/>':''}
  </g></g></svg>`;
}

/* ---------- map ---------- */
let proj=null;
function points(){
  const pts=[];
  for(const d of S.dogs){const p=dogPos(d);if(p)pts.push({...p,dog:d})}
  const wk=now()-7*24*H;
  for(const s of S.sightings)if(ok(s)&&!s.dogId&&s.lat!=null&&s.t>wk)pts.push({lat:s.lat,lng:s.lng,t:s.t,src:'stray',s});
  return pts;
}
function drawMap(){
  const svg=$('#map'),W=svg.clientWidth,Ht=svg.clientHeight;if(!W||!Ht)return;
  const pts=points();
  let la=pts.map(p=>p.lat),ln=pts.map(p=>p.lng);if(!la.length){la=[CENTER.lat];ln=[CENTER.lng]}
  let cLat=(Math.min(...la)+Math.max(...la))/2,cLng=(Math.min(...ln)+Math.max(...ln))/2;
  const k=Math.cos(cLat*Math.PI/180);
  let sLat=Math.max(.006,(Math.max(...la)-Math.min(...la))*1.4),sLng=Math.max(.006,(Math.max(...ln)-Math.min(...ln))*1.4);
  if(sLng*k/W>sLat/Ht)sLat=sLng*k*Ht/W;else sLng=sLat*W/Ht/k;
  proj={cLat,cLng,sLat,sLng,W,H:Ht};
  const X=lng=>(lng-cLng)/sLng*W+W/2,Y=lat=>(cLat-lat)/sLat*Ht+Ht/2;
  let g='';
  const step=.0015;
  for(let v=Math.floor((cLng-sLng)/step)*step;v<cLng+sLng;v+=step){const x=X(v),main=Math.round(v/step)%4===0;g+=`<line x1="${x}" y1="0" x2="${x}" y2="${Ht}" stroke="var(--road)" stroke-width="${main?9:4}"/>`}
  for(let v=Math.floor((cLat-sLat)/step)*step;v<cLat+sLat;v+=step){const y=Y(v),main=Math.round(v/step)%4===0;g+=`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="var(--road)" stroke-width="${main?9:4}"/>`}
  const pk={x:X(121.5355),y:Y(25.0315)};
  g=`<rect width="${W}" height="${Ht}" fill="var(--map)"/><path d="M${-20} ${Ht*.82} C ${W*.3} ${Ht*.7}, ${W*.55} ${Ht*1.02}, ${W+20} ${Ht*.86}" stroke="var(--water)" stroke-width="26" fill="none"/>`+g+`<rect x="${pk.x-60}" y="${pk.y-34}" width="120" height="68" rx="22" fill="var(--park)"/>`;
  const col=p=>p.src==='tracker'?'var(--sky)':(now()-p.t>24*H?'var(--off)':'var(--co)');
  for(const p of pts.filter(p=>p.src==='stray'))g+=`<circle cx="${X(p.lng)}" cy="${Y(p.lat)}" r="6" fill="var(--co)" opacity=".55"/>`;
  for(const p of pts.filter(p=>p.dog)){
    const x=X(p.lng),y=Y(p.lat),sel=S.sel===p.dog.id;
    g+=`<g data-dog="${esc(p.dog.id)}" style="cursor:pointer">${p.src==='tracker'?`<circle cx="${x}" cy="${y}" r="22" fill="var(--sky)" opacity=".18"/>`:''}
    <path d="M${x} ${y}c-9-12-16-18-16-27a16 16 0 0 1 32 0c0 9-7 15-16 27z" fill="${col(p)}" stroke="${sel?'var(--ink)':'#fff'}" stroke-width="${sel?3:2}"/>
    <text x="${x}" y="${y-22}" text-anchor="middle" font-size="14" fill="#fff" font-family="Huninn,sans-serif">${esc((p.dog.name||'?').slice(0,1))}</text>
    <text x="${x}" y="${y+16}" text-anchor="middle" font-size="12" fill="var(--ink)" stroke="var(--map)" stroke-width="3" paint-order="stroke">${esc(p.dog.name)}</text></g>`;
  }
  if(S.draft&&S.draft.loc){const x=X(S.draft.loc.lng),y=Y(S.draft.loc.lat);g+=`<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="var(--ink)" stroke-width="3"/><circle cx="${x}" cy="${y}" r="3" fill="var(--ink)"/>`}
  svg.innerHTML=g;
}
const mapRO=new ResizeObserver(()=>{if(S.view==='map')drawMap()});mapRO.observe($('#mapfig'));
$('#map').addEventListener('click',e=>{
  const svg=$('#map'),r=svg.getBoundingClientRect();
  if(S.pick&&proj){
    const x=e.clientX-r.left,y=e.clientY-r.top;
    S.draft.loc={lat:proj.cLat-(y-proj.H/2)/proj.H*proj.sLat,lng:proj.cLng+(x-proj.W/2)/proj.W*proj.sLng,manual:true};
    S.pick=false;$('#mapfig').classList.remove('pick');S.tab='report';render();showDraft();return;
  }
  const g=e.target.closest('[data-dog]');if(g){S.sel=g.dataset.dog;renderMap()}
});

const gmap=(lat,lng)=>`https://www.google.com/maps?q=${(+lat).toFixed(6)},${(+lng).toFixed(6)}`;
function srcText(p){if(!p)return '尚無位置';if(p.src==='tracker')return '定位器即時 · '+ago(p.t);if(p.src==='photo')return '照片回報 · '+ago(p.t);return '登記位置 · '+ago(p.t)}
function renderMap(){
  const dogs=S.dogs.slice().sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  $('#doglist').innerHTML=dogs.length?dogs.map(d=>{const p=dogPos(d),c=p?(p.src==='tracker'?'var(--sky)':now()-p.t>24*H?'var(--off)':'var(--co)'):'var(--off)';
    return `<button class="card dog ${S.sel===d.id?'sel':''}" data-sel="${esc(d.id)}"><span class="av" style="background:${c}">${esc((d.name||'?').slice(0,1))}</span><span class="t"><span class="n">${esc(d.name)}</span>${d.sample?'<span class="tag">示範</span>':''}${d.tracker?`<span class="tag">${trackerNow(d).online?'定位器在線':'定位器斷線'}</span>`:''}<br><span class="small">${esc(srcText(p))}</span></span></button>`}).join(''):'<div class="card small">還沒有登記狗狗。按「登記狗狗」或直接拍照回報新狗狗。</div>';
  const d=S.dogs.find(x=>x.id===S.sel);
  if(!d){$('#detail').innerHTML='';drawMap();return}
  const p=dogPos(d),tr=p&&p.tr,photos=S.sightings.filter(s=>ok(s)&&s.dogId===d.id&&s.thumb).slice(0,8);
  let trk='';
  if(d.tracker){trk=tr.online?`<div class="small">定位器 ${esc(d.tracker.id)} · 電量 ${tr.bat}% · 訊號 ${'▮'.repeat(tr.sig)}${'▯'.repeat(4-tr.sig)} · 每 15 秒更新</div>`:`<div class="small bad">定位器 ${esc(d.tracker.id)} 已斷線 ${esc(ago(tr.lastPing))}，改用照片回報追蹤</div>`;
    trk+=`<button class="btn sm ghost" style="margin-top:8px" data-act="toggleTrk" data-id="${esc(d.id)}">${tr.online?'模擬訊號中斷':'模擬恢復連線'}</button>`}
  else trk='<div class="small">沒有定位器，只靠照片回報追蹤</div>';
  $('#detail').innerHTML=`<div class="card"><div class="row"><h3 style="font-size:22px">${esc(d.name)}</h3>${p?`<a class="small" href="${gmap(p.lat,p.lng)}" target="_blank" rel="noopener">在 Google 地圖開啟</a>`:''}</div>
  <div style="margin:4px 0">${esc(srcText(p))}</div>${d.features?`<div class="small">特徵：${esc(d.features)}</div>`:''}${trk}
  ${photos.length?`<div class="thumbs">${photos.map(s=>`<img src="${esc(s.thumb)}" alt="${esc(d.name)} 的回報照片">`).join('')}</div>`:''}</div>`;
  drawMap();
}

/* ---------- report ---------- */
function readExif(buf){
  try{
    const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return null;
    let o=2;
    while(o<v.byteLength-10){
      const m=v.getUint16(o);if((m&0xFF00)!==0xFF00)return null;
      const len=v.getUint16(o+2);
      if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){
        const t=o+10,le=v.getUint16(t)===0x4949,u16=p=>v.getUint16(p,le),u32=p=>v.getUint32(p,le);
        const ifd=p=>{const r={},n=u16(p);for(let i=0;i<n;i++){const e=p+2+i*12;r[u16(e)]={cnt:u32(e+4),at:e+8}}return r};
        const rat=(p,i)=>{const a=t+u32(p)+i*8;const d=u32(a+4);return d?u32(a)/d:0};
        const asc=(e)=>{const a=e.cnt>4?t+u32(e.at):e.at;let s='';for(let i=0;i<e.cnt-1;i++)s+=String.fromCharCode(v.getUint8(a+i));return s};
        const d0=ifd(t+u32(t+4)),out={};
        if(d0[0x8769]){const ex=ifd(t+u32(d0[0x8769].at));const dt=ex[0x9003]||ex[0x9004];if(dt){const m2=asc(dt).match(/(\d+):(\d+):(\d+) (\d+):(\d+):(\d+)/);if(m2)out.time=new Date(+m2[1],m2[2]-1,+m2[3],+m2[4],+m2[5],+m2[6]).getTime()}}
        if(d0[0x8825]){const gp=ifd(t+u32(d0[0x8825].at));
          if(gp[2]&&gp[4]){const dms=e=>rat(e.at,0)+rat(e.at,1)/60+rat(e.at,2)/3600;
            let lat=dms(gp[2]),lng=dms(gp[4]);
            if(gp[1]&&String.fromCharCode(v.getUint8(gp[1].at))==='S')lat=-lat;
            if(gp[3]&&String.fromCharCode(v.getUint8(gp[3].at))==='W')lng=-lng;
            if(lat||lng){out.lat=lat;out.lng=lng}}}
        return out;
      }
      o+=2+len;
    }
  }catch(e){}
  return null;
}
const hashBuf=buf=>{const b=new Uint8Array(buf);let h=2166136261;const n=Math.min(b.length,262144);for(let i=0;i<n;i++){h^=b[i];h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'-'+b.length};
const loadImg=f=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(f)});
const shrink=(img,max,q,blob)=>{const r=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*r);c.height=Math.round(img.naturalHeight*r);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return blob?new Promise(ok=>c.toBlob(ok,'image/jpeg',q)):c.toDataURL('image/jpeg',q)};

function autoLocate(dr,btn){
  if(!navigator.geolocation){toast('這台裝置無法定位，請在地圖上選擇');return}
  if(btn)btn.disabled=true;$('#gpsBtn').textContent='定位中…';
  navigator.geolocation.getCurrentPosition(p=>{if(btn)btn.disabled=false;if(S.draft!==dr)return;dr.loc={lat:p.coords.latitude,lng:p.coords.longitude,manual:false,src:'device',acc:Math.round(p.coords.accuracy)};showDraft()},
    ()=>{if(btn)btn.disabled=false;$('#gpsBtn').textContent='使用我現在的位置';toast('無法取得定位：請允許「位置」權限，或在地圖上選擇',4000)},{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
const onFile=async e=>{
  const f=e.target.files[0];if(!f)return;$('#result').innerHTML='';
  try{
    const buf=await f.arrayBuffer(),ex=readExif(buf)||{},img=await loadImg(f);
    S.draft={hash:hashBuf(buf),thumb:shrink(img,180,.58),small:await shrink(img,640,.78,true),time:ex.time||null,loc:ex.lat!=null?{lat:ex.lat,lng:ex.lng,manual:false}:null,exif:ex.lat!=null};
    showDraft();
    // 照片沒有地點時：自動改用手機目前定位
    if(!S.draft.loc)autoLocate(S.draft);
  }catch(err){toast('讀不了這張照片，請改用 JPEG（iPhone：設定 › 相機 › 格式 › 最相容）',4500)}
  e.target.value='';
};
$('#file').addEventListener('change',onFile);$('#cam').addEventListener('change',onFile);
function fillDogSel(){
  const sel=$('#dogSel'),cur=sel.value;
  const opts=(AIM?[['__auto','讓 AI 判斷是哪一隻']]:[]).concat(S.dogs.map(d=>[d.id,d.name]),[['__new','新狗狗（第一次見到）'],['__none','不確定']]);
  sel.innerHTML=opts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
  if(opts.some(o=>o[0]===cur))sel.value=cur;
  $('#newName').hidden=sel.value!=='__new';
  $('#confirmRow').hidden=!!AIM;
}
$('#dogSel').addEventListener('change',()=>{$('#newName').hidden=$('#dogSel').value!=='__new'});
function showDraft(){
  const d=S.draft;$('#draft').hidden=!d;if(!d)return;
  $('#pImg').src=d.thumb;
  const old=d.time&&now()-d.time>48*H;
  $('#pMeta').innerHTML=`<div class="${d.loc?'good':'bad'}">${d.loc?(d.loc.manual?'📍 已手動選擇地點':d.loc.src==='device'?'📍 手機定位'+(d.loc.acc?'（誤差約 '+d.loc.acc+' 公尺）':''):'📍 照片 GPS 標籤')+`<br><span class="small">${d.loc.lat.toFixed(5)}, ${d.loc.lng.toFixed(5)}</span>`:'照片沒有地點資訊，請按「使用我現在的位置」或在地圖上選擇'}</div>
  <div class="${old?'bad':''}">拍攝時間：${d.time?esc(new Date(d.time).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}))+(old?'（超過 48 小時）':''):'未知'}</div>
  <div class="small">${AIM?'送出後由 AI 確認照片中有狗狗並比對是哪一隻':'請勾選確認照片中有狗狗；不實回報會被隊友檢舉'}</div>`;
  $('#pickBtn').textContent=d.loc?'改在地圖上選擇地點':'在地圖上選擇地點';$('#gpsBtn').hidden=!!(d.loc&&!d.loc.manual);$('#gpsBtn').textContent='使用我現在的位置';
  fillDogSel();
}
async function submit(){
  const d=S.draft;if(!d)return;
  if(!d.loc){toast('需要地點：請在地圖上選擇');return}
  const btn=$('#subBtn');btn.disabled=true;btn.textContent='審核中…';
  let ai=null;
  if(AIM){
    const list=S.dogs.slice(0,30).map(x=>({id:x.id,name:x.name,features:x.features||''}));
    const prompt=`你是流浪狗回報 App 的照片審核員。請看附上的照片，判斷它是否為實際拍攝、而且清楚拍到至少一隻狗（不是螢幕翻拍、不是玩偶或插畫）。再和已登記的狗狗清單比對外觀，找出最可能是哪一隻；沒有把握就填 null。\n已登記狗狗：${JSON.stringify(list)}\n只回覆 JSON：{"isDog":true或false,"confidence":0到1,"looks":"20字內描述照片中狗的外觀","matchId":"清單中的id或null","reason":"一句話理由"}`;
    try{const b64=await new Promise((ok2,no)=>{const fr=new FileReader();fr.onload=()=>ok2(String(fr.result).split(',')[1]);fr.onerror=no;fr.readAsDataURL(d.small)});
      const res=await AIM.generateContent([prompt,{inlineData:{data:b64,mimeType:'image/jpeg'}}]);
      const txt=res.response.text(),m=txt.match(/\{[\s\S]*\}/);ai=m?JSON.parse(m[0]):null}
    catch(e){console.error(e);ai=null;toast('AI 審核暫時不可用，改用手動確認')}
    if(ai&&typeof ai!=='object')ai=null;
  }
  let valid=true,reason='',dogId=$('#dogSel').value,newDog=false,bonus=false;
  const dup=S.sightings.some(s=>s.hash===d.hash);
  if(dup){valid=false;reason='這張照片已經回報過了'}
  else if(d.time&&now()-d.time>48*H){valid=false;reason='照片拍攝超過 48 小時，請回報現場新拍的照片'}
  else if(ai){if(!ai.isDog||(+ai.confidence||0)<.6){valid=false;reason=String(ai.reason||'AI 沒有在照片中看到狗狗')}}
  else if(!$('#confirm').checked){valid=false;reason='請勾選「我確認照片中有狗狗」';$('#confirmRow').hidden=false}
  if(!valid&&!dup&&!ai&&!$('#confirm').checked){btn.disabled=false;btn.textContent='送出回報';toast(reason);return}
  if(dogId==='__auto')dogId=ai&&S.dogs.some(x=>x.id===ai.matchId)?ai.matchId:null;
  if(dogId==='__none')dogId=null;
  if(valid&&dogId==='__new'){
    const nm=($('#newName').value||'').trim().slice(0,12)||'新朋友';
    dogId=newId();newDog=true;
    if(!await write(()=>store.put(S.code,'dogs',dogId,{name:nm,features:ai&&ai.looks?String(ai.looks).slice(0,60):'',tracker:null,lat:d.loc.lat,lng:d.loc.lng,createdAt:now(),by:S.uid}))){btn.disabled=false;btn.textContent='送出回報';return}
  }else if(dogId==='__new')dogId=null;
  const dog=S.dogs.find(x=>x.id===dogId);
  if(valid&&dog&&dog.tracker&&dog.tracker.offline)bonus=true;
  const day=new Date();day.setHours(0,0,0,0);const capped=S.sightings.filter(s=>ok(s)&&s.uid===S.uid&&s.t>=day.getTime()).length>=10;
  let xp=valid?10+(d.loc.manual?0:5)+(bonus?10:0)+(newDog?5:0):0,bones=valid?2+(bonus?2:0):0;if(capped){xp=Math.round(xp/2);bones=0}
  if(!dup){
    const ok=await write(()=>store.put(S.code,'sightings',newId(),{t:now(),shotAt:d.time,lat:d.loc.lat,lng:d.loc.lng,manual:!!d.loc.manual,dogId:dogId||null,uid:S.uid,thumb:d.thumb,hash:d.hash,valid,reason,xp,bones,verified:!!ai,looks:ai&&ai.looks?String(ai.looks).slice(0,40):''}));
    if(!ok){btn.disabled=false;btn.textContent='送出回報';return}
  }
  btn.disabled=false;btn.textContent='送出回報';
  $('#result').innerHTML=valid?`<div class="result y"><div class="reward">任務完成 +${xp} 經驗 · +${bones} 罐頭</div><div>${dog?'守護犬「'+esc(dog.name)+'」卡片升級！':''}${capped?'今日已達 10 次滿額獎勵，之後獎勵減半。':''}回報成功${dog?'，已更新「'+esc(dog.name)+'」的位置':newDog?'，已登記新狗狗':''}。${bonus?'<b>定位器斷線中，你的照片幫牠補上了位置！</b>':''}${ai&&ai.looks?'<br><span class="small" style="color:#444">AI：'+esc(ai.looks)+'</span>':''}${!ai?'<br><span class="small" style="color:#444">未經 AI 審核</span>':''}</div></div>`:`<div class="result n"><div class="reward">沒有通過</div><div>${esc(reason)}</div></div>`;
  S.draft=null;$('#draft').hidden=true;$('#confirm').checked=false;$('#newName').value='';
}
function renderRecent(){
  const list=S.sightings.slice(0,12);
  if(!list.length){$('#recent').innerHTML='<div class="small">還沒有人回報。第一張照片就能完成第一個外勤任務。</div>';return}
  resolveNames(list.map(s=>s.uid));
  $('#recent').innerHTML=list.map(s=>{const d=S.dogs.find(x=>x.id===s.dogId);return `<div class="feed">${s.thumb?`<img src="${esc(s.thumb)}" alt="">`:''}<div style="flex:1"><div><b>${esc(who(s.uid))}</b> 回報了${d?'「'+esc(d.name)+'」':'一隻狗狗'}</div><div class="small">${esc(ago(s.t))} · ${ok(s)?'<span class="good">+'+(+s.xp||0)+' 經驗</span>':s.valid?'<span class="bad">被隊友檢舉，不計分</span>':'<span class="bad">未通過</span>'}${s.manual?' · 手動選點':''}${s.verified?' · AI 已審核':''}</div></div>${ok(s)&&s.uid!==S.uid&&!(s.flags||[]).includes(S.uid)?`<button class="btn sm ghost" data-act="flag" data-id="${esc(s.id)}">檢舉</button>`:''}</div>`}).join('');
}

/* ---------- names ---------- */
const who=id=>{if(id===S.uid)return '你';const m=S.members.find(x=>x.id===id);return (m&&m.name)?String(m.name):'隊友'};
const resolveNames=()=>{};

/* ---------- pet & team views ---------- */
function renderBase(){
  if(S.battle||S.bDone)return;
  const G=gameState(),g=S.group||{},next=stageInfo(G.cleared+1);
  const by={};for(const s of S.sightings)if(ok(s))by[s.uid]=(by[s.uid]||0)+(+s.xp||0);
  const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,5);resolveNames(top.map(t=>t[0]));
  $('#v-base').innerHTML=`<div class="pet" style="grid-template-columns:120px minmax(0,1fr);display:grid;align-items:center;padding:12px 14px;gap:10px;text-align:start"><div>${petSVG(G.stage,2)}</div>
   <div><div class="small">基地吉祥物</div><h2 style="margin:2px 0;font-size:28px">${esc(g.petName||'豆豆')}</h2><span class="chip">基地 Lv ${G.lv}</span>
   <div class="bar"><i style="width:${G.into}%;background:var(--sun)"></i></div><div class="small">經驗 ${G.into}/100</div></div></div>
  <div class="stats"><div class="stat"><b>${G.power}</b><span class="small">出戰戰力</span></div><div class="stat"><b>${G.cans}</b><span class="small">罐頭</span></div><div class="stat"><b>${G.cleared}</b><span class="small">已守住關卡</span></div></div>
  <div class="card"><div class="row"><div><h3 style="font-size:21px">防衛戰 第 ${next.n} 關</h3><div class="small">寒夜怪 ${next.count} 隻 · 建議戰力 ${next.rec}</div></div>
   <button class="btn co" data-act="battle" ${G.cards.length?'':'disabled'}>出擊</button></div>
   <div class="small" style="margin-top:6px">戰力最高的 5 張守護犬自動上場。想變強？出門拍照回報（外勤任務）。</div></div>
  <div id="arena"></div>
  <h2>守護犬卡片</h2>
  ${G.cards.length?G.cards.map((c,i)=>`<div class="card dog" style="cursor:default"><span class="av" style="background:${i<5?'var(--co)':'var(--off)'}">${esc((c.d.name||'?').slice(0,1))}</span><span class="t"><span class="n">${esc(c.d.name)}</span><span class="tag">Lv ${c.lv}</span>${c.intel?'<span class="tag">情報加成 +20%</span>':''}${i<5?'<span class="tag">出戰中</span>':''}<br><span class="small">攻擊 ${c.atk} · 戰力 ${c.power} · 被拍到 ${c.shots} 次</span></span><button class="btn sm ghost" data-act="up" data-id="${esc(c.d.id)}" ${G.cans>=3?'':'disabled'}>強化 3罐</button></div>`).join(''):'<div class="card small">還沒有守護犬。去拍照回報第一隻狗狗吧！</div>'}
  <p class="small">每次有效回報：+2 罐頭；幫斷線定位器的狗狗補位再 +2。定位器在線的狗狗有情報加成。每人每日前 10 次滿額獎勵。</p>
  <h2>本週功臣</h2><div class="card">${top.length?top.map(([u,x],i)=>`<div class="feed"><span class="av" style="width:34px;height:34px;font-size:16px;background:${['var(--sun)','var(--sky)','var(--co)'][i]||'var(--off)'}">${i+1}</span><div style="flex:1">${esc(who(u))}</div><b>${x} 經驗</b></div>`).join(''):'<div class="small">還沒有人貢獻，去拍第一張吧！</div>'}</div>`;
}
function stopBattle(){if(S.battle){cancelAnimationFrame(S.battle.raf);S.battle=null}}
function startBattle(){
  const G=gameState(),st=stageInfo(G.cleared+1),team=G.cards.slice(0,5);if(!team.length)return;
  window.scrollTo(0,0);
  $('#v-base').innerHTML=`<div class="row"><h2 style="margin:4px 0">第 ${st.n} 關 防衛戰</h2><button class="btn sm ghost" data-act="retreat">撤退</button></div>
   <div class="fig" style="height:min(60vh,380px)"><canvas id="cv"></canvas></div><div class="small" id="bInfo" style="margin-top:8px"></div><div id="bEnd"></div>`;
  const cv=$('#cv'),W=cv.clientWidth,Hh=cv.clientHeight,dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=Hh*dpr;const x=cv.getContext('2d');x.scale(dpr,dpr);
  const lanes=3,lh=Hh/lanes,cc={},C=k=>cc[k]||(cc[k]=(()=>{const e=document.createElement('i');e.style.color=`var(${k})`;document.body.append(e);const v=getComputedStyle(e).color;e.remove();return v})());
  const defs=team.map((c,i)=>({c,lane:i%lanes,x:70+Math.floor(i/lanes)*52,cd:0,hit:0}));
  const foes=Array.from({length:st.count},(_,i)=>({lane:(i*7)%lanes,x:W+30+i*58,hp:st.hp,max:st.hp,sp:st.speed*(.85+((i*37)%10)/30)}));
  const shots=[];let baseHp=3,last=performance.now();
  const B=S.battle={raf:0};
  const end=win=>{stopBattle();S.bDone=true;$('#bEnd').innerHTML=win?`<div class="result y"><div class="reward">守住了！</div><div>第 ${st.n} 關通過，下一關敵人更強。</div><button class="btn" style="margin-top:10px" data-act="backBase">回基地</button></div>`:`<div class="result n"><div class="reward">基地失守</div><div>戰力不足。出門拍照回報，讓守護犬升級後再挑戰！</div><button class="btn" style="margin-top:10px" data-act="backBase">回基地</button></div>`;
    if(win)write(()=>store.put(S.code,'clears','s'+st.n,{stage:st.n,t:now(),uid:S.uid,power:G.power}))};
  const loop=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;
    for(const f of foes)if(f.hp>0){f.x-=f.sp*dt;if(f.x<36){f.hp=0;baseHp--}}
    for(const d of defs){d.cd-=dt;d.hit=Math.max(0,d.hit-dt);if(d.cd<=0){const tg=foes.filter(f=>f.hp>0&&f.lane===d.lane&&f.x>d.x&&f.x-d.x<d.c.rng+W*.35).sort((a,b)=>a.x-b.x)[0];if(tg){shots.push({x:d.x,y:d.lane*lh+lh/2,tg,dmg:d.c.atk});d.cd=1/d.c.rate;d.hit=.15}}}
    for(const s of shots){const dx=s.tg.x-s.x;s.x+=Math.sign(dx)*420*dt;if(Math.abs(dx)<10){s.tg.hp-=s.dmg;s.done=1}if(s.tg.hp<=0)s.done=1}
    for(let i=shots.length-1;i>=0;i--)if(shots[i].done)shots.splice(i,1);
    x.fillStyle=C('--map');x.fillRect(0,0,W,Hh);
    for(let l=0;l<lanes;l++){x.fillStyle=C('--road');x.fillRect(0,l*lh+lh/2-14,W,28)}
    x.fillStyle=C('--sun');x.fillRect(0,0,30,Hh);x.fillStyle='#15171a';x.font='13px sans-serif';x.fillText('基地',2,16);
    for(const d of defs){const y=d.lane*lh+lh/2;x.fillStyle=d.c.intel?C('--sky'):C('--co');x.beginPath();x.arc(d.x,y,16+d.hit*20,0,7);x.fill();x.fillStyle='#fff';x.font='15px Huninn,sans-serif';x.textAlign='center';x.fillText((d.c.d.name||'?').slice(0,1),d.x,y+5);x.textAlign='start'}
    for(const f of foes)if(f.hp>0&&f.x<W+20){const y=f.lane*lh+lh/2;x.fillStyle='#3a3f4a';x.beginPath();x.arc(f.x,y,14,0,7);x.fill();x.fillStyle='#9fd1ff';x.fillRect(f.x-6,y-4,3,3);x.fillRect(f.x+3,y-4,3,3);x.fillStyle=C('--co');x.fillRect(f.x-14,y-22,28*f.hp/f.max,4)}
    x.fillStyle=C('--sun');for(const s of shots){x.beginPath();x.arc(s.x,s.y,4,0,7);x.fill()}
    const left=foes.filter(f=>f.hp>0).length;$('#bInfo').textContent=`基地耐久 ${'■'.repeat(Math.max(0,baseHp))}${'□'.repeat(3-Math.max(0,baseHp))} · 剩餘寒夜怪 ${left} · 我方戰力 ${G.power}`;
    if(baseHp<=0)return end(false);if(!left)return end(true);
    B.raf=requestAnimationFrame(loop)};
  B.raf=requestAnimationFrame(loop);
}
function renderTeam(){
  resolveNames(S.members.map(m=>m.id));
  $('#v-team').innerHTML=`<div class="card" style="text-align:center"><h3 style="font-size:22px">${esc((S.group||{}).teamName||'我的隊伍')}</h3><div class="small" style="margin-top:6px">隊伍代碼</div><div class="code">${esc(S.code)}</div>
  <button class="btn" data-act="copy">分享邀請給朋友</button>
  <p class="small" style="text-align:start">1. 把這個 App 的網址傳給朋友（按「分享邀請」最快）。<br>2. 朋友打開後選「加入朋友的隊伍」並輸入代碼，就會和你同一隊、一起守護基地。</p></div>
  ${S.mode==='demo'?'<div class="banner">目前是示範模式：資料只存在這個畫面，重新整理就會消失。照 README 設定 Firebase 後即可多人同步。</div>':''}
  <h2>隊員 ${S.members.length}</h2><div class="card">${S.members.map(m=>`<div class="feed"><span class="av" style="width:34px;height:34px;font-size:16px;background:var(--sky)">${esc(who(m.id).slice(0,1))}</span><div style="flex:1">${esc(who(m.id))}</div><span class="small">${esc(ago(m.joinedAt))}加入</span></div>`).join('')||'<div class="small">—</div>'}</div>
  <button class="btn ghost" style="width:100%;margin-top:10px" data-act="leave">離開這個隊伍</button>`;
}

/* ---------- shell ---------- */
function render(){
  const v=!S.code?'start':S.tab;
  if(S.view!==v){document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));S.view=v;window.scrollTo(0,0)}
  $('#tabs').hidden=!S.code;
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  const hc=$('#hdrCode');hc.hidden=!S.code;if(S.code)hc.querySelector('b').textContent=S.code;
  if(v==='start'){$('#startPet').innerHTML=petSVG(0,2);$('#modeNote').textContent=S.mode==='loading'?'連線中…':S.mode==='live'?'已連線：隊伍資料會在所有隊員之間即時同步':'示範模式：尚未設定 Firebase，資料只存在這個畫面';$('#modeNote').hidden=S.mode==='live'}
  if(v==='map')renderMap();
  if(v==='base')renderBase();
  if(v==='team')renderTeam();
  if(v==='report')renderRecent();
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-tab]');if(t){if(S.battle)stopBattle();S.bDone=false;S.tab=t.dataset.tab;if(S.pick){S.pick=false;$('#mapfig').classList.remove('pick')}render();return}
  const sel=e.target.closest('[data-sel]');if(sel){S.sel=sel.dataset.sel;renderMap();$('#mapfig').scrollIntoView({behavior:'smooth',block:'start'});return}
  const a=e.target.closest('[data-act]');if(!a)return;
  const act=a.dataset.act;
  if(act==='stCreate')stStep('stCreate');
  if(act==='stJoin')stStep('stJoin');
  if(act==='stBack')stStep('stChoose');
  if(act==='goIn'&&S.pendingCode){const c=S.pendingCode;S.pendingCode=null;stStep('stChoose');enter(c,true)}
  if(act==='create')createGroup();
  if(act==='join')joinGroup();
  if(act==='submit')submit();
  if(act==='pick'){S.pick=true;S.tab='map';render();$('#mapfig').classList.add('pick')}
  if(act==='cancelPick'){S.pick=false;$('#mapfig').classList.remove('pick');S.tab='report';render()}
  if(act==='toggleAdd'){const f=$('#addDog');f.hidden=!f.hidden}
  if(act==='addDog'){
    const nm=$('#dName').value.trim().slice(0,12);if(!nm){toast('請輸入名字');return}
    const tid=$('#dTrk').value.trim().slice(0,16),c=proj?{lat:proj.cLat,lng:proj.cLng}:CENTER;
    if(await write(()=>store.put(S.code,'dogs',newId(),{name:nm,features:$('#dFeat').value.trim().slice(0,60),tracker:tid?{id:tid,lat:c.lat,lng:c.lng,offline:false}:null,lat:c.lat,lng:c.lng,createdAt:now(),by:S.uid}))){['#dName','#dFeat','#dTrk'].forEach(s=>$(s).value='');$('#addDog').hidden=true;toast('已登記 '+nm)}
  }
  if(act==='toggleTrk'){const d=S.dogs.find(x=>x.id===a.dataset.id);if(d&&d.tracker)write(()=>store.patch(S.code,'dogs',d.id,{tracker:{...d.tracker,offline:!d.tracker.offline,lastPing:now()}}))}
  if(act==='up'){if(gameState().cans<3)return;a.disabled=true;if(await write(()=>store.put(S.code,'upgrades',newId(),{t:now(),uid:S.uid,dogId:a.dataset.id})))toast('強化成功！');}
  if(act==='battle')startBattle();
  if(act==='flag'){if(await write(()=>store.flag(S.code,a.dataset.id)))toast('已檢舉，這筆回報不再計分')}
  if(act==='gps'&&S.draft)autoLocate(S.draft,a);
  if(act==='install'){if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null;$('#installBtn').hidden=true}}
  if(act==='retreat'||act==='backBase'){stopBattle();S.bDone=false;renderBase()}
  if(act==='copy'){const c=S.code||S.pendingCode,url=location.origin+location.pathname,msg=`一起來守護街上的毛孩！打開浪浪雷達 ${url} ，選「加入朋友的隊伍」，輸入隊伍代碼：${c}`;if(navigator.share){try{await navigator.share({title:'浪浪雷達',text:msg});return}catch(e){if(e&&e.name==='AbortError')return}}try{await navigator.clipboard.writeText(msg);toast('已複製邀請訊息')}catch{toast('隊伍代碼：'+c)}}
  if(act==='leave'){unsubs.forEach(f=>f());unsubs=[];S.code=null;ls.set('lr_code',null);S.group=null;S.dogs=[];S.sightings=[];S.upgrades=[];S.clears=[];S.members=[];S.sel=null;stopBattle();stStep('stChoose');render()}
});
setInterval(()=>{if(S.view==='map'&&!S.pick)renderMap()},15000);

let deferredPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').hidden=false});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(isIOS&&!standalone)$('#iosTip').hidden=false;
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
$('#nick').value=ls.get('lr_nick')||'';
render();
(async()=>{
  const cfg=window.FIREBASE_CONFIG||{};
  if(cfg.apiKey&&!/貼上/.test(cfg.apiKey)){
    try{
      const V='13.3.0',B=`https://www.gstatic.com/firebasejs/${V}/`;
      const [A,Au,Fs]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
      const app=A.initializeApp(cfg),auth=Au.getAuth(app);
      const db=Fs.initializeFirestore(app,{localCache:Fs.persistentLocalCache()});
      const user=await new Promise((res,rej)=>{const off=Au.onAuthStateChanged(auth,u=>{if(u){off();res(u)}},rej);Au.signInAnonymously(auth).catch(rej)});
      S.uid=user.uid;F={...Fs,db};
      if(window.AI_REVIEW&&window.AI_REVIEW.enabled){try{const Ai=await import(B+'firebase-ai.js');AIM=Ai.getGenerativeModel(Ai.getAI(app,{backend:new Ai.GoogleAIBackend()}),{model:window.AI_REVIEW.model})}catch(e){console.error(e);AIM=null}}
    }catch(e){console.error(e);F=null;toast('Firebase 連線失敗，先以示範模式執行',4500)}
  }
  S.mode=F?'live':'demo';
  const saved=ls.get('lr_code');
  if(saved&&F){const g=await store.getGroup(saved).catch(()=>null);if(g){S.nick=ls.get('lr_nick')||'隊員';enter(saved,true);return}ls.set('lr_code',null)}
  render();fillDogSel();
})();

}
