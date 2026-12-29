/* 浪浪雷達 — 網頁版 App */
{

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const now=()=>Date.now();
const H=3.6e6;
const ago=t=>{if(!t)return '—';const m=Math.round((now()-t)/6e4);if(m<1)return '剛剛';if(m<60)return m+' 分鐘前';const h=Math.round(m/60);if(h<48)return h+' 小時前';return Math.round(h/24)+' 天前'};
const hashNum=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))%100003;return h/100003*6.283};
const APP_VER=75;
const TRAIL=window.APP_MODE==='trail'; // 足跡版：不分辨個別狗狗
const CENTER={lat:23.5622,lng:120.4698}; // 國立中正大學（嘉義縣民雄鄉）
const BOUNDS=[[23.49,120.36],[23.64,120.53]]; // 民雄鄉及周邊
const SAMPLE_POS={'小黑':[23.5630,120.4705],'奶茶':[23.5655,120.4742],'斑斑':[23.5598,120.4724]};
const S={code:null,group:null,dogs:[],sightings:[],upgrades:[],clears:[],walks:[],crafts:[],members:[],layout:{},isl:{scene:'island',edit:false,sel:null},drag:null,tab:'map',sel:null,pick:false,draft:null,uid:'me',names:{},mode:'loading',aiImg:false,loaded:false,view:null,readonly:false,battle:null,missions:[],signups:[],bonuses:[],contacts:null,isAdmin:false,admin:false,aTab:'reports',A:null,aSel:null};
let F=null,AIM=null,unsubs=[];
const toast=(m,ms=2600)=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',ms)};
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
const ok=s=>s.valid&&!(s.flags||[]).some(f=>f!==s.uid);

/* ---------- store: shared db, or in-memory demo ---------- */
const mem={};let memCb=null;
const memEmit=c=>{if(memCb&&S.code===c)memCb()};
const G=c=>F.doc(F.db,'groups',c);
mem.$g={missions:{},signups:{},bonuses:{},reports:{},catalog:{},incidents:{},sessions:{},config:{},surveyResponses:{}};let gCb=null,AU=null,AUTH=null;
const deepMerge=(a,b)=>{const o={...a};for(const k in b)o[k]=(o[k]&&typeof o[k]==='object'&&b[k]&&typeof b[k]==='object')?deepMerge(o[k],b[k]):b[k];return o};
const gstore={
  async put(col,id,data){if(F)return F.setDoc(F.doc(F.db,col,id),data);mem.$g[col][id]=data;gCb&&gCb()},
  async patch(col,id,data){if(F)return F.updateDoc(F.doc(F.db,col,id),data);mem.$g[col][id]={...mem.$g[col][id],...data};gCb&&gCb()},
  async attend(uid,mid){const t=now();if(F)return F.updateDoc(F.doc(F.db,'signups',uid),{['m.'+mid+'.attended']:true,['m.'+mid+'.checkedAt']:t});const o=mem.$g.signups[uid];o.m=deepMerge(o.m,{[mid]:{attended:true,checkedAt:t}});gCb&&gCb()}
};
const DEFAULT_CONTACTS=[
  {name:'校安協助',phone:'05-2721114',desc:'校內追咬、受傷與現場協助 · 24 小時'},
  {name:'大門警衛室',phone:'05-2721034',desc:'校內立即危險、警衛支援 · 24 小時'},
  {name:'動物救援與通報',phone:'1959',desc:'受傷受困犬貓、攻擊性犬隻 · 嘉義縣 24 小時受理'},
  {name:'人員緊急救護',phone:'119',desc:'嚴重傷勢、大量出血或無法自行就醫'}
];
const contacts=()=>(S.contacts&&S.contacts.length?S.contacts:DEFAULT_CONTACTS);
const telOf=p=>String(p||'').replace(/[^\d+#*]/g,'');
function renderSos(){
  $('#sosList').innerHTML=contacts().map(c=>`<a class="sos" href="tel:${esc(telOf(c.phone))}" aria-label="撥打 ${esc(c.name)} ${esc(c.phone)}"><b>${esc(c.name)}</b><span class="ph">📞 ${esc(c.phone)}</span>${c.desc?`<span class="small">${esc(c.desc)}</span>`:''}</a>`).join('');
}
const AID=`<details class="aid" open><summary>被抓傷、咬傷後怎麼做？</summary><ol>
  <li>先離開現場到安全處，不要追打或靠近那隻狗。</li>
  <li>立刻用肥皂和大量流動清水沖洗傷口至少 15 分鐘，再用優碘等消毒。</li>
  <li>盡快就醫，告訴醫師是被動物咬傷或抓傷，由醫師評估是否需要破傷風或狂犬病相關處置。</li>
  <li>記下時間、地點和狗的外觀，方便醫師與動保單位追蹤；可撥 1959 通報。</li>
  <li>大量出血、傷口很深或無法自行就醫，請直接撥 119。</li></ol></details>`;
function renderSosView(){
  $('#v-sos').innerHTML=`<div class="sospage"><h2 style="margin:4px 0 6px;color:#b23a2a">＋ 緊急求助</h2><p style="margin:0 0 12px">正在被追咬或有人受傷，請先到安全的地方，再直接打電話求助。</p>
  <div class="sosgrid">${contacts().map(c=>`<a class="sos" href="tel:${esc(telOf(c.phone))}" aria-label="撥打 ${esc(c.name)} ${esc(c.phone)}"><b>${esc(c.name)}</b><span class="ph">📞 ${esc(c.phone)}</span>${c.desc?`<span class="small">${esc(c.desc)}</span>`:''}</a>`).join('')}</div>${AID}</div>`;
}
function renderSosEdit(){
  const list=S.sosDraft||(S.sosDraft=contacts().map(c=>({...c})));
  $('#sosEdit').innerHTML=list.map((c,i)=>`<div class="sosrow"><input data-sos="${i}" data-k="name" value="${esc(c.name)}" placeholder="單位名稱" aria-label="單位名稱"><input data-sos="${i}" data-k="phone" value="${esc(c.phone)}" placeholder="電話" inputmode="tel" aria-label="電話"><button class="btn sm ghost bad" data-act="sosDel" data-i="${i}" aria-label="刪除">刪除</button><input class="d" data-sos="${i}" data-k="desc" value="${esc(c.desc||'')}" placeholder="說明（例：校內追咬 · 24 小時）" aria-label="說明"></div>`).join('')||'<p class="small">名單是空的，玩家會看到預設的 1959、119、110。</p>';
}
document.addEventListener('input',e=>{const t=e.target.closest('[data-sos]');if(t&&S.sosDraft){S.sosDraft[+t.dataset.sos][t.dataset.k]=t.value}});
function subGlobal(){
  const set=(k,v)=>{S[k]=v;if(S.view==='base')renderBase();if(S.view==='admin')renderAdmin()};
  if(F){
    const err=e=>console.warn(e),mp=q=>q.docs.map(d=>({...d.data(),id:d.id}));
    F.onSnapshot(F.collection(F.db,'missions'),q=>set('missions',mp(q)),err);
    F.onSnapshot(F.collection(F.db,'signups'),q=>set('signups',mp(q)),err);
    if(TRAIL)F.onSnapshot(F.collection(F.db,'catalog'),q=>{S.catalog=mp(q).sort((a,b)=>(a.order??999)-(b.order??999));if(S.view==='admin')renderAdmin()},err);
    if(TRAIL)F.onSnapshot(F.query(F.collection(F.db,'reports'),F.where('t','>=',now()-30*24*H),F.orderBy('t','desc'),F.limit(500)),q=>{S.reports=mp(q);if(S.view==='map')renderTrailMap()},err);
    F.onSnapshot(F.doc(F.db,'config','survey'),d=>{S.survey=d.exists()?d.data():null;surveyBanner();if(S.code&&!S.mySurvey)loadMySurvey();if(S.view==='admin'&&S.aTab==='survey')renderSurveyAdmin();if(location.hash==='#survey'&&S.code&&S.survey&&!surveyDone()&&!$('#surveySheet'))openSurvey()},err);
    F.onSnapshot(F.doc(F.db,'config','contacts'),d=>{S.contacts=d.exists()&&Array.isArray(d.data().items)?d.data().items:null;if(!$('#sos').hidden)renderSos();if(S.view==='sos')renderSosView()},err);
  }else{gCb=()=>{const g=mem.$g;S.missions=Object.entries(g.missions).map(([id,v])=>({...v,id}));S.signups=Object.entries(g.signups).map(([id,v])=>({...v,id}));S.bonuses=Object.values(g.bonuses).filter(b=>b.code===S.code);S.reports=Object.entries(g.reports).map(([id,v])=>({...v,id}));S.survey=g.config.survey||null;surveyBanner();S.catalog=Object.entries(g.catalog).map(([id,v])=>({...v,id})).sort((a,b)=>(a.order??999)-(b.order??999));set('missions',S.missions);if(TRAIL&&S.view==='map'&&S.code)renderTrailMap()};gCb()}
}
let bonusUnsub=null;
function subBonuses(c){
  bonusUnsub&&bonusUnsub();bonusUnsub=null;S.bonuses=[];
  if(F)bonusUnsub=F.onSnapshot(F.query(F.collection(F.db,'bonuses'),F.where('code','==',c)),q=>{S.bonuses=q.docs.map(d=>({...d.data(),id:d.id}));if(S.view==='base')renderBase()},e=>console.warn(e));
  else gCb&&gCb();
}
const store={
  async getGroup(c){if(F){const s=await F.getDoc(G(c));return s.exists()?s.data():null}return mem[c]?mem[c].info:null},
  async createGroup(c,info){if(F)return F.setDoc(G(c),info);mem[c]={info,dogs:{},sightings:{},photos:{},upgrades:{},clears:{},walks:{},crafts:{},island:{},members:{}};memEmit(c)},
  async put(c,col,id,data){if(F)return F.setDoc(F.doc(F.db,'groups',c,col,id),data);mem[c][col][id]=data;memEmit(c)},
  async patch(c,col,id,data){if(F)return F.updateDoc(F.doc(F.db,'groups',c,col,id),data);Object.assign(mem[c][col][id],data);memEmit(c)},
  async getDoc(c,col,id){if(F){const d=await F.getDoc(F.doc(F.db,'groups',c,col,id));return d.exists()?d.data():null}return mem[c]&&mem[c][col]&&mem[c][col][id]||null},
  async flag(c,id){if(F)return F.updateDoc(F.doc(F.db,'groups',c,'sightings',id),{flags:F.arrayUnion(S.uid)});const s=mem[c].sightings[id];s.flags=[...new Set([...(s.flags||[]),S.uid])];memEmit(c)}
};
const newId=()=>now().toString(36)+Math.random().toString(36).slice(2,7);
async function write(fn){try{await fn();return true}catch(e){console.error(e);const c=e&&e.code;if(c==='permission-denied')toast('資料庫拒絕存取（permission-denied）：請確認 Firestore「規則」已發布',5000);else if(c==='resource-exhausted')toast('今天的免費額度用完了，明天再試');else if(c==='unavailable')toast('目前離線，連上網路後再試');else toast('儲存失敗，請稍後再試');return false}}

const migrated={};
function migrateSamples(c){
  if(migrated[c])return;
  const old=S.dogs.filter(d=>d.sample&&SAMPLE_POS[d.name]&&(+d.lat>24||+d.lat<23));
  if(!old.length)return;migrated[c]=true;
  for(const d of old){const [la,ln]=SAMPLE_POS[d.name];write(()=>store.patch(c,'dogs',d.id,{lat:la,lng:ln,tracker:d.tracker?{...d.tracker,lat:la,lng:ln}:null}))}
}
function subscribe(c){
  unsubs.forEach(f=>f());unsubs=[];S.loaded=false;
  const timer=setTimeout(()=>{if(!S.loaded)toast('資料暫時連不上，連上後會自動更新',4000)},10000);
  const got=()=>{clearTimeout(timer);S.loaded=true};
  if(F){
    const err=e=>{got();console.error(e);toast('讀取中斷：'+(e.code||'錯誤'))};
    const mp=q=>q.docs.map(d=>({...d.data(),id:d.id}));
    unsubs.push(F.onSnapshot(G(c),s=>{if(!s.metadata.fromCache)got();S.group=s.exists()?s.data():null;render()},err));
    unsubs.push(F.onSnapshot(F.doc(F.db,'groups',c,'island','layout'),d=>{if(S.layoutDirty)return;S.layout=d.exists()?d.data():{};if(!S.drag&&S.view==='base')renderIsland()},err));
    for(const col of ['dogs','members','upgrades','clears','walks','crafts'])unsubs.push(F.onSnapshot(F.collection(F.db,'groups',c,col),q=>{S[col]=mp(q);if(col==='dogs')migrateSamples(c);render();fillDogSel()},err));
    unsubs.push(F.onSnapshot(F.query(F.collection(F.db,'groups',c,'sightings'),F.orderBy('t','desc'),F.limit(300)),q=>{S.sightings=mp(q);render();renderRecent()},err));
  }else{
    memCb=()=>{const g=mem[c];S.group=g.info;if(!S.layoutDirty)S.layout=(g.island&&g.island.layout)||{};for(const col of ['dogs','members','upgrades','clears','walks','crafts'])S[col]=Object.entries(g[col]).map(([id,v])=>({...v,id}));S.sightings=Object.entries(g.sightings).map(([id,v])=>({...v,id})).sort((a,b)=>b.t-a.t);render();fillDogSel();renderRecent()};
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
    {name:'小黑',features:'黑色米克斯、中型、左耳缺角、紅色項圈',tracker:{id:'T-0231',lat:23.5630,lng:120.4705,offline:false},lat:23.5630,lng:120.4705},
    {name:'奶茶',features:'淺棕色、短尾巴、胸前白毛',tracker:{id:'T-0187',lat:23.5655,lng:120.4742,offline:true,lastPing:t-5*H},lat:23.5655,lng:120.4742},
    {name:'斑斑',features:'黑白花、腿長、很親人',tracker:null,lat:23.5598,lng:120.4724}
  ];
  if(!TRAIL)for(const d of demo)await write(()=>store.put(code,'dogs',newId(),{...d,sample:true,createdAt:t,by:S.uid}));
  if(!F&&/mockmats/.test(location.search))await store.put(code,'walks','w0',{uid:S.uid,start:t,end:t,dist:2000,xp:0,cans:0,mats:{wood:20,stone:20,seed:20,yarn:20,bone:10,star:5}});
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
const saveMe=code=>{if(F)F.setDoc(F.doc(F.db,'users',S.uid),{code:code||null,nick:S.nick||ls.get('lr_nick')||'',t:now(),google:!!(AUTH&&AUTH.currentUser&&!AUTH.currentUser.isAnonymous)}).catch(e=>console.warn(e))};
async function enter(code,isMember){
  if(!isMember&&!await write(()=>store.put(code,'members',S.uid,{joinedAt:now(),name:S.nick||'隊員'})))return;
  S.code=code;ls.set('lr_code',code);S.tab='map';S.view=null;
  saveMe(code);
  subscribe(code);subBonuses(code);render();loadMyInc();setTimeout(trkStart,500);loadMySurvey();
  if(location.hash==='#survey')setTimeout(()=>{if(surveyCfg()&&!surveyDone())openSurvey()},1500);
  try{const w=JSON.parse(ls.get('lr_walk')||'null');if(w&&w.code===code&&!S.walk&&now()-w.start<6*H){S.walk=w;startWalk(true)}}catch(e){}
}

/* ---------- derived state ---------- */
function trackerNow(d){
  const tr=d.tracker;if(!tr)return null;
  const ph=hashNum(d.id),t=now();
  if(tr.offline)return {online:false,lastPing:tr.lastPing||d.createdAt};
  return {online:true,lat:tr.lat+0.0011*Math.sin(t/540000+ph),lng:tr.lng+0.0014*Math.cos(t/780000+ph*1.3),t:t-(Math.floor(t/1000)%15)*1000,bat:Math.round(45+(ph*61)%50),sig:3+Math.round(ph)%2};
}
function dogPos(d,sg=S.sightings){
  const tr=trackerNow(d);
  if(tr&&tr.online)return {lat:tr.lat,lng:tr.lng,t:tr.t,src:'tracker',tr};
  const p=sg.filter(s=>ok(s)&&s.dogId===d.id&&s.lat!=null).sort((a,b)=>(b.shotAt||b.t)-(a.shotAt||a.t))[0];
  if(p)return {lat:p.lat,lng:p.lng,t:p.shotAt||p.t,src:'photo',tr};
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
  const bx=S.bonuses.reduce((a,b)=>a+(+b.xp||0),0)+S.walks.reduce((a,w)=>a+(+w.xp||0),0)+S.crafts.reduce((a,c)=>a+(+c.xp||0),0),bc=S.bonuses.reduce((a,b)=>a+(+b.cans||0),0)+S.walks.reduce((a,w)=>a+(+w.cans||0),0);
  const xp=valid.reduce((a,s)=>a+(+s.xp||0),0)+bx,earned=valid.reduce((a,s)=>a+(+s.bones||0),0)+bc;
  const cans=Math.max(0,earned-S.upgrades.length*3);
  const cards=S.dogs.map(cardOf).sort((a,b)=>b.power-a.power);
  const lv=Math.floor(xp/100)+1,cleared=Math.max(0,...S.clears.map(c=>+c.stage||0));
  return {xp,lv,into:xp%100,cans,cards,power:cards.slice(0,5).reduce((a,c)=>a+c.power,0),cleared,stage:lv<2?0:lv<4?1:2};
}
const stageInfo=n=>({n,count:5+2*n,hp:Math.round(55*1.28**(n-1)),speed:26+n*2.5,rec:Math.round(160*1.3**(n-1))});
/* ---------- 散步模式 ---------- */
const WALK_MIN=100; // 走滿 100 公尺後回報才加倍
const IDLE_MS=15*6e4; // 停下不動 15 分鐘自動結束
const MATS={wood:['🪵','木頭'],stone:['🪨','石頭'],seed:['🌱','花種子'],yarn:['🧶','毛線球'],bone:['🦴','骨頭'],star:['⭐','星星碎片']};
const RECIPES=[
  {id:'cookie',icon:'🍪',name:'狗狗餅乾',cost:{seed:2,bone:1},xp:15},
  {id:'toy',icon:'🧸',name:'毛線玩具',cost:{yarn:2,wood:1},xp:20},
  {id:'bed',icon:'🛏️',name:'舒服小窩',cost:{wood:3,stone:2},xp:30},
  {id:'collar',icon:'💫',name:'星星項圈',cost:{star:1,yarn:1,stone:1},xp:50}
];
function rollMat(){const r=Math.random();return r<.03?'star':r<.13?'bone':['wood','stone','seed','yarn'][Math.floor(Math.random()*4)]}
function addMat(w,k,n=1){w.mats=w.mats||{};w.mats[k]=(w.mats[k]||0)+n}
function inventory(){
  const inv={};for(const k in MATS)inv[k]=0;
  for(const w of S.walks)for(const k in (w.mats||{}))if(k in inv)inv[k]+=+w.mats[k]||0;
  for(const c of S.crafts)for(const k in (c.cost||{}))if(k in inv)inv[k]-=+c.cost[k]||0;
  for(const k in inv)inv[k]=Math.max(0,inv[k]);
  return inv;
}
const matStr=o=>Object.entries(o||{}).filter(([k,n])=>n>0&&MATS[k]).map(([k,n])=>MATS[k][0]+'×'+n).join(' ');
const hav=(a,b)=>{const R=6371000,t=Math.PI/180,dl=(b.lat-a.lat)*t,dg=(b.lng-a.lng)*t,x=Math.sin(dl/2)**2+Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
let walkWatch=null,wakeLock=null,walkTick=null;
const walkBoost=()=>!!(S.walk&&S.walk.dist>=WALK_MIN);
function saveWalk(){ls.set('lr_walk',S.walk?JSON.stringify(S.walk):null)}
async function keepAwake(){try{if('wakeLock' in navigator&&document.visibilityState==='visible')wakeLock=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(S.walk&&document.visibilityState==='visible'){keepAwake();renderWalk()}});
function startWalk(resume){
  if(!resume)trkAct('walk');
  if(!navigator.geolocation){toast('這台裝置無法定位，不能散步');return}
  if(!resume)S.walk={id:newId(),start:now(),pts:[],dist:0,reports:0,code:S.code};
  saveWalk();keepAwake();
  walkWatch=navigator.geolocation.watchPosition(p=>{
    const w=S.walk;if(!w)return;
    const pt={lat:p.coords.latitude,lng:p.coords.longitude,t:now()},acc=p.coords.accuracy||999;
    if(acc>60)return; // 訊號太差的點不記
    const last=w.pts[w.pts.length-1];
    if(last){const d=hav(last,pt);if(d<8)return;if(d/Math.max(1,(pt.t-last.t)/1000)>8)return; /* 超過時速約 29 公里視為搭車，不算 */ w.dist+=d}
    w.pts.push(pt);if(w.pts.length>2000)w.pts.splice(1,1);w.lastMove=pt.t;
    // 每走 150 公尺撿到一個素材
    while(w.dist>=(w.nextMat||150)){const k=rollMat();addMat(w,k);w.nextMat=(w.nextMat||150)+150;toast('撿到 '+MATS[k][0]+' '+MATS[k][1]+'！',2500)}
    saveWalk();renderWalk();
  },e=>{if(e.code===1){stopWalk(true);locHelp(e)}},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  if(!S.walk.lastMove)S.walk.lastMove=now();
  clearInterval(walkTick);walkTick=setInterval(()=>{if(S.walk&&now()-(S.walk.lastMove||S.walk.start)>IDLE_MS){toast('停下超過 15 分鐘，已自動結束散步',6000);stopWalk();return}renderWalk()},1000);
  if(!resume)toast(TRAIL?'🚶 開始散步！路上看到狗狗就拍照回報':'🚶 開始散步！走滿 100 公尺後，回報獎勵 ×2',4000);
  renderWalk();
}
async function stopWalk(silent){
  const w=S.walk;
  if(walkWatch!=null)navigator.geolocation.clearWatch(walkWatch);walkWatch=null;clearInterval(walkTick);
  try{wakeLock&&wakeLock.release()}catch(e){}wakeLock=null;
  S.walk=null;saveWalk();renderWalk();
  if(!w||silent)return;
  const km=w.dist/1000,mins=Math.round((now()-w.start)/6e4);
  if(w.dist<WALK_MIN){toast('散步結束（距離太短，沒有獎勵）');return}
  const xp=Math.min(50,Math.floor(w.dist/100)*2),cans=Math.min(5,Math.floor(w.dist/500));
  const step=Math.max(1,Math.ceil(w.pts.length/300)),path=w.pts.filter((p,i)=>i%step===0||i===w.pts.length-1).map(p=>[+p.lat.toFixed(5),+p.lng.toFixed(5)]);
  const ok=w.code&&await write(()=>store.put(w.code,'walks',w.id,{uid:S.uid,start:w.start,end:now(),dist:Math.round(w.dist),reports:w.reports||0,xp,cans,mats:w.mats||{},path:path.map(([a,b])=>({a,b}))}));
  if(ok)toast(TRAIL?`🎉 散步完成：${km.toFixed(2)} 公里、${mins} 分鐘，回報 ${w.reports||0} 次`:`🎉 散步完成：${km.toFixed(2)} 公里、${mins} 分鐘，回報 ${w.reports||0} 次。基地 +${xp} 經驗 +${cans} 罐頭${w.mats?'，素材 '+matStr(w.mats):''}`,8000);
}
const fmtDur=ms=>{const s2=Math.floor(ms/1000),h=Math.floor(s2/3600),m=Math.floor(s2%3600/60),sec=s2%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(sec).padStart(2,'0')};
function renderWalk(){
  const w=S.walk,box=$('#walkCard'),chip=$('#walkChip');
  if(chip){chip.hidden=!w;if(w)chip.innerHTML=`🚶 ${(w.dist/1000).toFixed(2)} km${walkBoost()?' <b>×2</b>':''}`}
  if(box)box.innerHTML=!w?`<button class="btn walkbtn" data-act="walkStart">🚶 開始散步</button><span class="small">${TRAIL?'記錄散步路線，途中看到狗狗就拍照回報':'散步途中拍照回報獎勵 ×2，每走 150 公尺撿一個素材'}</span>`
    :`<div class="walkon"><div><b>散步中</b> · ${fmtDur(now()-w.start)} · ${(w.dist/1000).toFixed(2)} 公里 · 回報 ${w.reports||0} 次<div class="small">${TRAIL?'':walkBoost()?'✨ 現在回報獎勵 ×2':'再走 '+Math.max(0,Math.ceil(WALK_MIN-w.dist))+' 公尺，回報獎勵就會 ×2'}　請保持畫面開啟</div>${!TRAIL&&w.mats?`<div class="small">撿到：${matStr(w.mats)}</div>`:''}</div><button class="btn sm" data-act="walkStop">結束</button></div>`;
  const o=MAPS.map;
  if(o){
    if(o.walkLine){o.walkLine.remove();o.walkLine=null}
    if(w&&w.pts.length>1&&window.L)o.walkLine=L.polyline(w.pts.map(p=>[p.lat,p.lng]),{color:'#ff5a36',weight:5,opacity:.85}).addTo(o.m);
    if(o.meDot){o.meDot.remove();o.meDot=null}
    const last=w&&w.pts[w.pts.length-1];
    if(last&&window.L){o.meDot=L.circleMarker([last.lat,last.lng],{radius:8,color:'#fff',weight:3,fillColor:'#2f7bff',fillOpacity:1}).addTo(o.m);if(S.view==='map'&&!o.userMoved)o.m.panTo([last.lat,last.lng])}
  }
}
function myWalkStats(){
  const wk=now()-7*24*H,mine=S.walks.filter(w=>w.uid===S.uid&&w.end>wk);
  return {n:mine.length,km:mine.reduce((a,w)=>a+(+w.dist||0),0)/1000};
}

/* ---------- 隊伍小島（仿 Livly Island）---------- */
const DECOS=[
  {id:'tree',icon:'🌳',name:'大樹',scene:'island',size:58,cost:{wood:2,seed:1}},
  {id:'palm',icon:'🌴',name:'椰子樹',scene:'island',size:58,cost:{wood:2,seed:2}},
  {id:'flower',icon:'🌷',name:'花圃',scene:'island',cost:{seed:2}},
  {id:'sunflower',icon:'🌻',name:'向日葵',scene:'island',cost:{seed:3}},
  {id:'doghouse',icon:'🏠',name:'狗屋',scene:'island',size:54,cost:{wood:3,stone:1}},
  {id:'bench',icon:'🪑',name:'長椅',scene:'island',cost:{wood:2}},
  {id:'rock',icon:'🪨',name:'大石頭',scene:'island',cost:{stone:2}},
  {id:'mushroom',icon:'🍄',name:'香菇',scene:'island',cost:{seed:1,stone:1}},
  {id:'tent',icon:'⛺',name:'帳篷',scene:'island',size:54,cost:{yarn:2,wood:2}},
  {id:'bed2',icon:'🛏️',name:'小床',scene:'room',size:54,cost:{wood:3,yarn:1}},
  {id:'sofa',icon:'🛋️',name:'沙發',scene:'room',size:54,cost:{wood:2,yarn:2}},
  {id:'plant',icon:'🪴',name:'盆栽',scene:'room',cost:{seed:1,stone:1}},
  {id:'lamp',icon:'🪔',name:'小油燈',scene:'room',cost:{stone:1,star:1}},
  {id:'frame',icon:'🖼️',name:'掛畫',scene:'room',cost:{wood:1,yarn:1}},
  {id:'ballr',icon:'⚽',name:'玩具球',scene:'room',cost:{yarn:1}},
  {id:'bowl',icon:'🥣',name:'飯碗',scene:'room',cost:{stone:1,bone:1}},
  {id:'teddy',icon:'🧸',name:'布偶',scene:'room',cost:{yarn:2,seed:1}},
  {id:'cap',icon:'🧢',name:'棒球帽',scene:'wear',slot:'hat',cost:{yarn:2}},
  {id:'ribbon',icon:'🎀',name:'蝴蝶結',scene:'wear',slot:'hat',cost:{yarn:1,seed:1}},
  {id:'crown',icon:'👑',name:'小皇冠',scene:'wear',slot:'hat',cost:{star:1,stone:2}},
  {id:'scarf',icon:'🧣',name:'圍巾',scene:'wear',slot:'neck',cost:{yarn:3}},
  {id:'bell',icon:'🔔',name:'鈴鐺項圈',scene:'wear',slot:'neck',cost:{stone:1,bone:1}},
  {id:'shades',icon:'🕶️',name:'墨鏡',scene:'wear',slot:'face',cost:{stone:2,star:1}}
];
const SLOT={hat:'頭上',neck:'脖子',face:'臉上'};
const owned=id=>S.crafts.filter(c=>c.deco===id).length;
const placed=(id,scene)=>((S.layout||{})[scene]||[]).filter(it=>it.k===id).length;
const canMake=(cost,inv)=>Object.entries(cost).every(([k,v])=>inv[k]>=v);
let layoutTimer=null;
function saveLayout(){
  clearTimeout(layoutTimer);
  S.layoutDirty=true;
  layoutTimer=setTimeout(async()=>{const L=S.layout||{};await write(()=>store.put(S.code,'island','layout',{island:L.island||[],room:L.room||[],wear:L.wear||{},updatedAt:now(),by:S.uid}));S.layoutDirty=false},500);
}
function sceneBg(scene){
  if(scene==='island')return `<defs><linearGradient id="isky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#eaf7ff"/></linearGradient></defs>
  <rect width="400" height="300" fill="url(#isky)"/><circle cx="340" cy="52" r="22" fill="#ffd95a"/><ellipse cx="90" cy="60" rx="34" ry="12" fill="#fff" opacity=".9"/><ellipse cx="115" cy="52" rx="22" ry="12" fill="#fff" opacity=".9"/>
  <rect y="175" width="400" height="125" fill="#5ec4e8"/><path d="M0 182 Q25 176 50 182 T100 182 T150 182 T200 182 T250 182 T300 182 T350 182 T400 182 V190 H0Z" fill="#9adcf2"/>
  <ellipse cx="200" cy="228" rx="188" ry="66" fill="#f3d9a4"/><ellipse cx="200" cy="214" rx="168" ry="56" fill="#86cc63"/><ellipse cx="170" cy="200" rx="90" ry="22" fill="#9fda7c" opacity=".7"/>`;
  return `<rect width="400" height="300" fill="#fbeedd"/><rect width="400" height="150" fill="#f6dcc0"/><path d="M0 150h400" stroke="#d9b88f" stroke-width="6"/>
  <rect y="153" width="400" height="147" fill="#e2bf91"/>${[1,2,3,4,5,6,7].map(i=>`<path d="M${i*64} 153 L${i*64-40} 300" stroke="#cfa877" stroke-width="2"/>`).join('')}
  <rect x="36" y="30" width="86" height="72" rx="6" fill="#bfe6ff" stroke="#fff" stroke-width="7"/><path d="M79 30v72M36 66h86" stroke="#fff" stroke-width="4"/>
  <ellipse cx="200" cy="240" rx="130" ry="34" fill="#f3a7a0" opacity=".5"/>`;
}
function sceneSVG(scene){
  const L=S.layout||{},G=gameState(),items=(L[scene]||[]),sel=S.isl.sel,edit=S.isl.edit;
  const floorY=scene==='island'?205:240;
  const parts=items.map(it=>{const d=DECOS.find(x=>x.id===it.k);if(!d)return null;const z=d.size||42;
    return {y:+it.y,html:`<g class="deco${edit?' ed':''}" data-iid="${esc(it.id)}" transform="translate(${+it.x} ${+it.y})"><ellipse cx="0" cy="2" rx="${z*.38}" ry="5" fill="#0002"/><text y="0" text-anchor="middle" font-size="${z}">${d.icon}</text>${sel===it.id?`<rect x="${-z*.6}" y="${-z*1.05}" width="${z*1.2}" height="${z*1.15}" rx="8" fill="none" stroke="#ff5a36" stroke-width="3" stroke-dasharray="6 4"/>`:''}</g>`}}).filter(Boolean);
  const pet=petSVG(G.stage,2,L.wear).replace('<svg viewBox="0 0 240 220"','<svg x="-48" y="-86" width="96" height="88" viewBox="0 0 240 220"');
  parts.push({y:floorY,html:`<g class="petwalk" data-act="petTap"><g transform="translate(200 ${floorY})">${pet}</g></g>`});
  parts.sort((a,b)=>a.y-b.y);
  return `<svg id="isvg" viewBox="0 0 400 300" role="img" aria-label="${scene==='island'?'隊伍小島':'吉祥物房間'}">${sceneBg(scene)}${parts.map(p=>p.html).join('')}<g id="bubble"></g></svg>`;
}
function renderIsland(){
  const box=document.getElementById('islandPart');if(!box||S.drag||!S.code)return;
  const sc=S.isl.scene,L=S.layout||{},inv=inventory(),g=S.group||{};
  const tabs=`<div class="atabs">${[['island','🏝️ 小島'],['room','🏠 小房間'],['wear','👕 裝扮']].map(([k,l])=>`<button data-isc="${k}" class="${sc===k?'on':''}">${l}</button>`).join('')}</div>`;
  let body='';
  if(sc==='wear'){
    const w=L.wear||{};
    body=`<div class="iview" style="display:grid;place-items:center;background:linear-gradient(#fff4e0,#ffe6c7)"><div style="width:min(70vw,260px)">${petSVG(gameState().stage,2,w)}</div></div>
    <div class="small" style="margin:8px 0">做好的配件可以讓 ${esc(g.petName||'吉祥物')} 穿上，全隊都看得到。</div>
    ${DECOS.filter(d=>d.scene==='wear').map(d=>{const n=owned(d.id),on=w[d.slot]===d.id,can=canMake(d.cost,inv);
      return `<div class="feed"><span style="font-size:28px">${d.icon}</span><div style="flex:1"><b>${d.name}</b> <span class="small">· ${SLOT[d.slot]}</span><div class="small">${n?'已擁有':'需要 '+matStr(d.cost)}</div></div>${n?`<button class="btn sm ${on?'ghost':'co'}" data-act="wear" data-id="${d.id}">${on?'脫下':'穿上'}</button>`:`<button class="btn sm ${can?'co':'ghost'}" data-act="makeDeco" data-id="${d.id}" ${can?'':'disabled'}>製作</button>`}</div>`}).join('')}`;
  }else{
    body=`<div class="iview" id="iview">${sceneSVG(sc)}</div>
    <div class="row" style="margin:8px 0;gap:8px;flex-wrap:wrap"><span class="small">${S.isl.edit?'拖曳家具移動位置，點一下選取':'點吉祥物跟牠玩'}</span><span style="display:flex;gap:6px">${S.isl.edit&&S.isl.sel?'<button class="btn sm ghost bad" data-act="decoBack">收回</button>':''}<button class="btn sm ${S.isl.edit?'co':''}" data-act="islEdit">${S.isl.edit?'完成布置':'✏️ 布置'}</button></span></div>
    <h3 style="font-size:18px;margin:12px 0 4px">${sc==='island'?'小島家具':'房間家具'}</h3>
    ${DECOS.filter(d=>d.scene===sc).map(d=>{const n=owned(d.id),free=n-placed(d.id,sc),can=canMake(d.cost,inv);
      return `<div class="feed"><span style="font-size:28px">${d.icon}</span><div style="flex:1"><b>${d.name}</b><div class="small">擁有 ${n} · 需要 ${matStr(d.cost)}</div></div><span style="display:flex;gap:6px">${free>0?`<button class="btn sm co" data-act="placeDeco" data-id="${d.id}">擺放</button>`:''}<button class="btn sm ghost" data-act="makeDeco" data-id="${d.id}" ${can?'':'disabled'}>製作</button></span></div>`}).join('')}`;
  }
  box.innerHTML=`<div class="card island"><h2 style="margin:0;white-space:nowrap">${esc(g.petName||'豆豆')} 的家</h2><div class="small" style="margin-top:4px">素材：${matStr(inv)||'還沒有，去散步撿素材吧！'}</div>${tabs}${body}</div>`;
}
function islandPt(e){const svg=document.getElementById('isvg');const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return {x:Math.max(20,Math.min(380,q.x)),y:Math.max(60,Math.min(292,q.y))}}
document.addEventListener('pointerdown',e=>{
  const g=e.target.closest&&e.target.closest('#isvg .deco');if(!g||!S.isl.edit)return;
  e.preventDefault();const id=g.dataset.iid,sc=S.isl.scene,it=((S.layout||{})[sc]||[]).find(x=>x.id===id);if(!it)return;
  S.drag={id,g,it,sx:e.clientX,sy:e.clientY,moved:false};try{g.setPointerCapture(e.pointerId)}catch(_){}
});
document.addEventListener('pointermove',e=>{
  const d=S.drag;if(!d)return;
  if(Math.abs(e.clientX-d.sx)+Math.abs(e.clientY-d.sy)>4)d.moved=true;
  if(!d.moved)return;const p=islandPt(e);d.it.x=Math.round(p.x);d.it.y=Math.round(p.y);d.g.setAttribute('transform',`translate(${d.it.x} ${d.it.y})`);
});
document.addEventListener('pointerup',()=>{
  const d=S.drag;if(!d)return;S.drag=null;
  if(d.moved){S.isl.sel=d.id;saveLayout()}else S.isl.sel=S.isl.sel===d.id?null:d.id;
  renderIsland();
});
function petTap(){
  const b=document.getElementById('bubble');if(!b)return;
  const lines=['汪！','今天也去散步嗎？','摸摸頭好舒服～','謝謝你照顧街上的朋友！','我想要新玩具！','肚子有點餓…'];
  const y=S.isl.scene==='island'?110:145;
  b.innerHTML=`<g class="pop"><rect x="120" y="${y-30}" width="160" height="34" rx="12" fill="#fff" stroke="#15171a" stroke-width="2"/><text x="200" y="${y-8}" text-anchor="middle" font-size="14" font-family="Huninn,sans-serif">${lines[Math.floor(Math.random()*lines.length)]}</text><text x="268" y="${y-30}" font-size="20">💕</text></g>`;
  clearTimeout(petTap.t);petTap.t=setTimeout(()=>{b.innerHTML=''},2200);
}

/* ---------- missions ---------- */
const fmt=t=>t?new Date(t).toLocaleString('zh-TW',{month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'}):'—';
const misState=m=>m.closed?'closed':now()<m.startAt?'soon':now()>m.endAt?'ended':'live';
const MS={live:'進行中',soon:'即將開始',ended:'已結束',closed:'已關閉'};
const mySign=()=>(S.signups.find(x=>x.id===S.uid)||{}).m||{};
const signCount=mid=>S.signups.filter(x=>x.m&&x.m[mid]).length;
function activePhotoMission(dog){
  return S.missions.filter(m=>m.kind==='photo'&&misState(m)==='live').find(m=>!m.dogName||(dog&&dog.name===m.dogName));
}
function missionBoard(){
  const list=S.missions.filter(m=>['live','soon'].includes(misState(m))).sort((a,b)=>a.startAt-b.startAt);
  if(!list.length)return '';
  const my=mySign();
  return `<h2>任務公告</h2>`+list.map(m=>{const st=misState(m),ev=m.kind==='event',me=my[m.id],n=signCount(m.id),full=ev&&m.cap>0&&n>=m.cap&&!me;
    return `<div class="card mis ${ev?'ev':''}"><div class="row"><b style="font-size:17px">${esc(m.title)}</b><span class="tag">${ev?'志工活動':'拍照任務'} · ${MS[st]}</span></div>
    <div class="small">${esc(fmt(m.startAt))} – ${esc(fmt(m.endAt))}${m.place?' · '+esc(m.place):''}</div>
    ${m.desc?`<div style="margin:6px 0;white-space:pre-wrap">${esc(m.desc)}</div>`:''}
    <div class="small">獎勵：+${+m.xp||0} 經驗 · +${+m.cans||0} 罐頭${ev?` · 已報名 ${n}${m.cap>0?'/'+(+m.cap):''} 人`:m.dogName?` · 目標：${esc(m.dogName)}`:' · 期間內任何有效回報'}</div>
    ${ev?(me?(me.attended?'<div class="good" style="margin-top:8px">✅ 已簽到，獎勵已發放給你的隊伍</div>':`<div class="row" style="margin-top:8px"><span class="good">已報名，活動當天請找工作人員簽到</span><button class="btn sm ghost" data-act="unsign" data-id="${esc(m.id)}">取消報名</button></div>`):`<button class="btn sm ${full?'ghost':'co'}" style="margin-top:8px" data-act="sign" data-id="${esc(m.id)}" ${full||!S.code?'disabled':''}>${full?'名額已滿':'我要報名'}</button>`):''}</div>`}).join('');
}
async function setSign(mid,on){
  const my={...mySign()};if(on)my[mid]={at:now(),code:S.code};else delete my[mid];
  if(await write(()=>gstore.put('signups',S.uid,{m:my})))toast(on?'報名成功！':'已取消報名');
}

/* ---------- pet drawing (original character) ---------- */
function wearSVG(w,st){
  if(!w)return '';const D=id=>{const d=DECOS.find(x=>x.id===id);return d?d.icon:''};
  const egg=st===0,o=[];
  if(w.hat)o.push(`<text x="120" y="${egg?58:62}" font-size="54" text-anchor="middle">${D(w.hat)}</text>`);
  if(w.face&&!egg)o.push(`<text x="120" y="122" font-size="44" text-anchor="middle">${D(w.face)}</text>`);
  if(w.neck)o.push(`<text x="120" y="${egg?150:172}" font-size="38" text-anchor="middle">${D(w.neck)}</text>`);
  return o.join('');
}
function injectWear(out,w,st){const ws=wearSVG(w,st);if(!ws)return out;const end=st===0?'</g></svg>':'</g></g></svg>';const at=out.lastIndexOf(end);return at<0?out:out.slice(0,at)+ws+out.slice(at)}
function petSVG(st,mood,wear){return injectWear(petSVG0(st,mood),wear,st)}
function petSVG0(st,mood){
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
  for(const d of S.dogs){const p=dogPos(d);if(p)pts.push({...p,dog:d,key:d.id})}
  const wk=now()-7*24*H;
  for(const s of S.sightings)if(ok(s)&&!s.dogId&&s.lat!=null&&s.t>wk)pts.push({lat:s.lat,lng:s.lng,t:s.t,src:'stray',s});
  return pts;
}
const MAPS={};
const pinCol=p=>p.src==='tracker'?'#2f7bff':(now()-p.t>24*H?'#8a9099':'#ff5a36');
function getMap(el,main){
  if(!window.L){el.innerHTML='<div class="small" style="padding:16px">地圖載入失敗，請確認網路後重新整理。</div>';return null}
  const k=el.id;if(MAPS[k])return MAPS[k];
  const m=L.map(el,{zoomControl:true,attributionControl:true,maxBounds:BOUNDS,maxBoundsViscosity:1,minZoom:13}).setView([CENTER.lat,CENTER.lng],16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
  const o={m,layer:L.layerGroup().addTo(m),fitted:false,main};
  if(main)m.on('click',e=>{
    if(!S.pick||!S.draft)return;
    S.draft.loc={lat:e.latlng.lat,lng:e.latlng.lng,manual:true};
    S.pick=false;$('#mapfig').classList.remove('pick');S.tab='map';render();showDraft();$('#reportBox').scrollIntoView({behavior:'smooth',block:'start'});
  });
  if(main)m.on('dragstart',()=>{o.userMoved=true;clearTimeout(o.um);o.um=setTimeout(()=>o.userMoved=false,30000)});
  MAPS[k]=o;return o;
}
function drawMap(el=$('#map'),pts=points(),main=true){
  const o=getMap(el,main);if(!o)return;
  const {m,layer}=o;
  setTimeout(()=>m.invalidateSize(),0);
  layer.clearLayers();
  const selKey=main?S.sel:S.aSel,ll=[];
  for(const p of pts.filter(p=>p.src==='stray')){L.circleMarker([p.lat,p.lng],{radius:7,color:'#fff',weight:2,fillColor:'#ff5a36',fillOpacity:.6}).addTo(layer);ll.push([p.lat,p.lng])}
  for(const p of pts.filter(p=>p.dog)){
    const sel=selKey===p.key,c=pinCol(p),nm=String(p.dog.name||'?');
    if(p.src==='tracker')L.circle([p.lat,p.lng],{radius:25,stroke:false,fillColor:'#2f7bff',fillOpacity:.15}).addTo(layer);
    const icon=L.divIcon({className:'dpin'+(sel?' sel':''),iconSize:[40,44],iconAnchor:[20,42],html:`<div class="dpb" style="background:${c}"><span>${esc(nm.slice(0,1))}</span></div><div class="dpl">${esc(nm)}</div>`});
    L.marker([p.lat,p.lng],{icon,zIndexOffset:sel?1000:0,keyboard:true,title:nm}).on('click',()=>{if(main){if(S.pick)return;S.sel=p.key;renderMap()}else{S.aSel=p.key;renderAdminMap()}}).addTo(layer);
    ll.push([p.lat,p.lng]);
  }
  if(main&&S.draft&&S.draft.loc){L.circleMarker([S.draft.loc.lat,S.draft.loc.lng],{radius:9,color:'#15171a',weight:3,fillColor:'#fff',fillOpacity:.9}).addTo(layer);if(S.pick)m.setView([S.draft.loc.lat,S.draft.loc.lng],Math.max(m.getZoom(),17))}
  const sp=pts.find(p=>p.key===selKey);
  if(sp&&o.lastSel!==selKey){m.setView([sp.lat,sp.lng],Math.max(m.getZoom(),17))}
  o.lastSel=selKey;
  if(!o.fitted&&ll.length){o.fitted=true;if(ll.length===1)m.setView(ll[0],17);else m.fitBounds(ll,{padding:[40,40],maxZoom:17})}
}
function fitAll(el,pts){const o=MAPS[el.id];if(!o)return;const ll=pts.map(p=>[p.lat,p.lng]);if(ll.length)o.m.fitBounds(ll,{padding:[40,40],maxZoom:17})}
function locHelp(e){
  if(e&&e.code!==1){toast(e.code===3?'定位逾時，請到戶外或稍後再試，也可以在地圖上點選':'暫時無法取得定位，請稍後再試或在地圖上點選',5000);return}
  const ios=/iphone|ipad|ipod|macintosh/i.test(navigator.userAgent)&&'ontouchend' in document;
  const steps=ios?`<ol><li>iPhone／iPad「設定」→「隱私權與安全性」→「定位服務」：打開，並把「<b>Safari 網站</b>」設為「使用 App 期間」、開啟「精確位置」。</li><li>回 Safari，點網址列左邊的 <b>≡</b> 或「大小」圖示 →「網站設定」→「位置」→ 選「<b>允許</b>」。</li><li>重新整理這個頁面再試一次。</li></ol>`
    :`<ol><li>手機「設定」→「位置」：打開定位，並確認 <b>Chrome</b> 的位置權限是「使用時允許」。</li><li>回 Chrome，點網址列左邊的 <b>⚙／鎖頭</b> 圖示 →「權限」→「位置」→ 選「<b>允許</b>」。</li><li>重新整理這個頁面再試一次。</li></ol>`;
  const box=document.createElement('div');box.className='sheet';box.id='locHelp';
  box.innerHTML=`<div class="sheetbox"><button class="sheetx" data-act="locHelpClose" aria-label="關閉">✕</button><h2 style="margin:0 0 6px">需要開啟定位權限</h2><p style="margin:0 0 8px">瀏覽器已拒絕這個網站使用定位，被拒絕後不會再自動詢問，請手動打開：</p>${steps}<p class="small">不想開定位也沒關係，可以在地圖上手動點選位置。</p></div>`;
  const old=$('#locHelp');old&&old.remove();document.body.append(box);
}
function locateMe(){
  const o=MAPS.map;if(!o)return;
  if(!navigator.geolocation){toast('這台裝置無法定位');return}
  navigator.geolocation.getCurrentPosition(p=>{
    const ll=[p.coords.latitude,p.coords.longitude];S.me={lat:ll[0],lng:ll[1],t:now()};o.m.setView(ll,18);
    if(o.me)o.me.remove();o.me=L.circleMarker(ll,{radius:8,color:'#fff',weight:3,fillColor:'#2f7bff',fillOpacity:1}).addTo(o.m);
    if(S.pick)toast('已移到你的位置，點地圖確認拍照地點');
    if(TRAIL)renderTrailMap();
  },e=>locHelp(e),{enableHighAccuracy:true,timeout:10000,maximumAge:30000});
}
$('#mKind').addEventListener('change',()=>{$('#mEvOnly').hidden=$('#mKind').value!=='event';$('#mPhOnly').hidden=$('#mKind').value==='event'});

const gmap=(lat,lng)=>`https://www.google.com/maps?q=${(+lat).toFixed(6)},${(+lng).toFixed(6)}`;
function srcText(p){if(!p)return '尚無位置';if(p.src==='tracker')return '定位器即時 · '+ago(p.t);if(p.src==='photo')return '照片回報 · '+(now()-p.t>24*H?'拍攝於 '+fmtShot(p.t)+'（'+ago(p.t)+'）':ago(p.t));return '登記位置 · '+ago(p.t)}
/* ---------- 足跡版：只顯示出沒地點與熱區 ---------- */
const TRANGE={d1:['今天',24*H],d7:['7 天',7*24*H],d30:['30 天',30*24*H],all:['全部',Infinity]};
const DOGCOLS=['#ff1a1a','#1f6bff','#ffd000','#00c853','#b100ff','#ff2fa8','#00c4ff','#9be000','#ff00e6','#0044ff'];
const UNK_COL='#ff6a00'; // 還沒辨識：亮橘色
const dogCol=id=>{if(!id)return UNK_COL;let h=7;for(const c of String(id))h=(h*31+c.charCodeAt(0))%100003;return DOGCOLS[h%DOGCOLS.length]};
const pawSVG=c=>`<svg viewBox="0 0 26 26" width="26" height="26"><circle cx="13" cy="13" r="12" fill="#fff" opacity=".92"/><g fill="${c}"><ellipse cx="13" cy="16.5" rx="5" ry="4.2"/><circle cx="7.6" cy="11" r="2.1"/><circle cx="11" cy="7.6" r="2.1"/><circle cx="15" cy="7.6" r="2.1"/><circle cx="18.4" cy="11" r="2.1"/></g></svg>`;
// 足跡版玩家：所有人回報的位置與時間（不含照片、不含是哪隻狗）
function repPts(){const lim=TRANGE[S.trange||'d7'][1];return (S.reports||[]).filter(r=>r.valid!==false&&r.lat!=null&&now()-(r.when||r.t)<=lim).map(r=>({...r,when:r.when||r.t,gcode:r.code}))}
function trailPts(sg,all){const lim=TRANGE[S.trange||'d7'][1];return sg.filter(s=>ok(s)&&s.lat!=null&&now()-(s.shotAt||s.t)<=lim&&(all||!S.tdog||s.dogId===S.tdog)).map(s=>({...s,when:s.shotAt||s.t}))}
const ageCol=t=>{const a=now()-t;return a<24*H?'#ff5a36':a<7*24*H?'#ff9f43':'#8a9099'};
// 照片圖標：把附近的回報合成一個氣泡，顯示照片縮圖與數量
function drawPhotoPins(o){
  const {m}=o;if(!o.photoLayer)o.photoLayer=L.layerGroup().addTo(m);o.photoLayer.clearLayers();
  const pts=(o.tpts||[]).slice().sort((a,b)=>b.when-a.when),groups=[];
  for(const p of pts){const pt=m.latLngToLayerPoint([p.lat,p.lng]);const g=groups.find(g=>g.pt.distanceTo(pt)<48);if(g)g.items.push(p);else groups.push({pt,items:[p]})}
  for(const g of groups){
    const top=g.items[0],n=g.items.length,withPic=g.items.filter(x=>x.thumb),pics=withPic.slice(0,3),more=n-pics.length;
    const tiles=(pics.length?pics.map(x=>`<img src="${esc(x.thumb)}" alt="">`).join(''):'<span class="tdot">🐕</span>')+(more>0?`<span class="tmore2">+${more}</span>`:'');
    const html=`<div class="tpin">${tiles}</div><div class="ttail"></div>`;
    const cnt=Math.max(1,pics.length)+(more>0?1:0),w=cnt*58+(cnt-1)*6+22;
    const mk=L.marker([top.lat,top.lng],{icon:L.divIcon({className:'tpwrap',html,iconSize:[w,88],iconAnchor:[w/2,98]}),zIndexOffset:Math.round(top.when/1e6)}).addTo(o.photoLayer);
    mk.on('click',()=>{
      if(n>1&&m.getZoom()<18){m.fitBounds(g.items.map(x=>[x.lat,x.lng]),{padding:[60,60],maxZoom:19});return}
      L.popup({maxWidth:240}).setLatLng([top.lat,top.lng]).setContent(`<div class="tpop">${g.items.slice(0,8).map(x=>`<div class="tpi">${x.thumb?`<img src="${esc(x.thumb)}" alt="" data-photo="${esc(x.gcode||S.code)}|${esc(x.id)}">`:''}<div><b>${esc(fmtShot(x.when))}</b><br><span>${esc(ago(x.when))}</span>${x.looks?'<br><span>'+esc(x.looks)+'</span>':''}</div></div>`).join('')}${n>8?`<div>還有 ${n-8} 筆…</div>`:''}</div>`).openOn(m);
      const pe=m._popup&&m._popup.getElement();if(pe)pe.addEventListener('click',ev=>{const ph=ev.target.closest('[data-photo]');if(ph){const [c,id]=ph.dataset.photo.split('|');openPhoto(c,id,ph.getAttribute('src'))}});
    });
  }
}
function drawTrail(el,pts,dots){
  const o=getMap(el,el.id==='map');if(!o)return;const {m,layer}=o;
  setTimeout(()=>m.invalidateSize(),0);layer.clearLayers();
  if(dots){
    // 小圓點依時間變色：24 小時內紅、7 天內橘、更早灰
    // 足跡點：每隻狗一種顏色（不顯示名字），還沒辨識的是灰色；點開看照片
    for(const p of pts.slice().sort((a,b)=>a.when-b.when)){const mine=p.uid===S.uid,col=dogCol(p.dog);
      const mk=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'paw',html:pawSVG(col),iconSize:[26,26],iconAnchor:[13,13],popupAnchor:[0,-12]}),zIndexOffset:Math.round(p.when/6e4)%100000});
      mk.bindPopup(`<div class="pawpop">${p.thumb?`<img src="${esc(p.thumb)}" alt="" data-photo="${esc(p.gcode||S.code)}|${esc(p.id)}">`:''}<b>${esc(fmtShot(p.when))}</b><span class="small">（${esc(ago(p.when))}）${mine?' · 你的回報':''}</span>${p.thumb?'<span class="small">點照片看大圖</span>':''}</div>`,{maxWidth:240,minWidth:180});
      mk.on('popupopen',e=>{const el=e.popup.getElement();if(el&&!el.__ph){el.__ph=1;el.addEventListener('click',ev=>{const ph=ev.target.closest('[data-photo]');if(ph){const [c,id]=ph.dataset.photo.split('|');openPhoto(c,id,ph.getAttribute('src'))}})}});
      mk.addTo(layer)}
  }else{
  // 熱區：每筆出沒畫一個半透明大圈，重疊越多顏色越深
  const day0=new Date();day0.setHours(0,0,0,0);
  const near=p=>pts.filter(q=>q.when>=day0.getTime()&&hav(p,q)<=10).length;
  for(const p of pts){const k=near(p),col=p.when>=day0.getTime()?'#e0483c':'#e8897f';
    L.circle([p.lat,p.lng],{radius:10,color:col,weight:3,opacity:Math.min(1,.55+k*.15),fillColor:col,fillOpacity:Math.min(.45,k*.08),interactive:false}).addTo(layer)}
  }
  if(el.id==='map'&&S.me){
    L.circleMarker([S.me.lat,S.me.lng],{radius:8,color:'#fff',weight:3,fillColor:'#2f7bff',fillOpacity:1,interactive:false}).addTo(layer);
    const nb=nearestPt(pts);
    if(nb){L.polyline([[S.me.lat,S.me.lng],[nb.p.lat,nb.p.lng]],{color:'#2f7bff',weight:3,dashArray:'6 8',interactive:false}).addTo(layer);
      L.marker([(S.me.lat+nb.p.lat)/2,(S.me.lng+nb.p.lng)/2],{icon:L.divIcon({className:'tdist',html:`<span>${fmtDist(nb.d)}</span>`,iconSize:[90,26],iconAnchor:[45,13]}),interactive:false,zIndexOffset:-500}).addTo(layer)}
  }
  o.tpts=dots?[]:pts;drawPhotoPins(o);
  if(!o.photoHook){o.photoHook=true;m.on('zoomend',()=>drawPhotoPins(o))}
  if(el.id==='map'&&S.draft&&S.draft.loc&&!S.pick)L.circleMarker([S.draft.loc.lat,S.draft.loc.lng],{radius:9,color:'#15171a',weight:3,fillColor:'#fff',fillOpacity:.9}).addTo(layer);
  if(!o.fitted&&pts.length){o.fitted=true;if(pts.length===1)m.setView([pts[0].lat,pts[0].lng],17);else m.fitBounds(pts.map(p=>[p.lat,p.lng]),{padding:[40,40],maxZoom:17})}
}
const fmtDist=d=>d<1000?`${Math.round(d)} 公尺`:`${(d/1000).toFixed(1)} 公里`;
function nearestPt(pts){if(!S.me||!pts.length)return null;let b=null;for(const p of pts){const d=hav(S.me,p);if(!b||d<b.d)b={p,d}}return b}
function autoMe(){
  if(S.meTried||!navigator.geolocation)return;S.meTried=true;
  navigator.geolocation.getCurrentPosition(p=>{S.me={lat:p.coords.latitude,lng:p.coords.longitude,t:now()};renderTrailMap()},()=>{},{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
// 要先回報過第一隻狗狗，才看得到所有人的回報（管理員不受限）
function trailUnlocked(){
  if(S.isAdmin&&S.mode==='live')return true;
  if(ls.get('lr_unlocked'))return true;
  const ok=S.sightings.some(s=>s.uid===S.uid&&s.valid)||(S.reports||[]).some(r=>r.uid===S.uid&&r.valid!==false);
  if(ok)ls.set('lr_unlocked','1');return ok;
}
function renderTrailMap(){
  if(S.trange==='all')S.trange='d30';
  setTimeout(renderWalk,0);autoMe();
  const unlocked=trailUnlocked(),pts=unlocked?repPts().sort((a,b)=>b.when-a.when):[],tv=S.tview||'map';
  let lk=$('#mapLock');if(!lk){lk=document.createElement('div');lk.id='mapLock';lk.className='maplock';lk.innerHTML='<div><div style="font-size:34px">🔒</div><b>回報你的第一隻狗狗<br>就能解鎖所有人的回報</b><div class="small" style="margin-top:6px">用上面的相機拍下你看到的狗狗，送出後地圖就會打開</div><button class="btn co sm" style="margin-top:10px" data-act="goCam">📸 去拍照</button></div>';$('#mapfig').append(lk)}
  lk.hidden=unlocked;
  document.querySelectorAll('[data-tview]').forEach(b=>b.classList.toggle('on',b.dataset.tview===tv));
  $('#mapfig').hidden=tv!=='map';const lg=$('#v-map .legend');if(lg)lg.hidden=tv!=='map';
  $('#doglist').hidden=tv==='map';const lh=$('#trailListHd');if(lh)lh.hidden=true;
  if(tv==='map')drawTrail($('#map'),pts,true);
  const chips=Object.entries(TRANGE).filter(([k])=>k!=='all').map(([k,[l]])=>`<button class="mbtn ${(S.trange||'d7')===k?'on':''}" data-trange="${k}">${l}</button>`).join('');
  const nb=nearestPt(pts),people=new Set(pts.map(p=>p.uid)).size;
  const near=!unlocked?'':!pts.length?'':nb?`<div class="nearcard"><span class="nearic">📍</span><div><div class="small">離你最近的狗狗</div><b>約 ${fmtDist(nb.d)}</b> <span class="small">· ${esc(ago(nb.p.when))}目擊</span></div>${tv==='list'?`<button class="btn sm ghost" data-tview="map">看地圖</button>`:''}</div>`
    :`<div class="nearcard"><span class="nearic">📍</span><div style="flex:1"><div class="small">離你最近的狗狗</div><b>開啟定位就能算距離</b></div><button class="btn sm" data-act="locate">◎ 定位</button></div>`;
  const mine=S.sightings.filter(x=>x.uid===S.uid).sort((a,b)=>(b.shotAt||b.t)-(a.shotAt||a.t));
  $('#detail').innerHTML=`${near}<div class="trange">${chips}</div><div class="small">${tv==='map'?!unlocked?'🔒 還沒解鎖：回報你的第一隻狗狗，就能看到所有人的狗狗足跡。':`所有玩家共 ${pts.length} 筆目擊（${people} 人回報）。每個足跡是一次目擊，同一種顏色是同一隻狗（亮橘色是還沒辨識）；點足跡可看照片。`:(unlocked?`所有玩家共 ${pts.length} 筆回報，你上傳過 ${mine.length} 張；依拍攝時間排序，點照片看大圖。`:'🔒 回報第一隻狗狗後，就能看到所有人的回報。')}</div>`;
  const allHTML=!unlocked?'<div class="card small">🔒 回報你的第一隻狗狗，就能看到所有人的回報。</div>':pts.length?pts.slice(0,30).map(p=>`<div class="card feed" style="margin:8px 0">${p.thumb?`<img src="${esc(p.thumb)}" alt="" data-photo="${esc(p.gcode||S.code)}|${esc(p.id)}">`:'<span class="tdot">🐕</span>'}<div style="flex:1"><b>${esc(fmtShot(p.when))}</b> <span class="small">（${esc(ago(p.when))}）</span><div class="small"><span class="cdot" style="background:${dogCol(p.dog)}"></span>${S.me?'距你 '+fmtDist(hav(S.me,p))+' · ':''}${p.uid===S.uid?'你的回報':'其他玩家'}</div></div><a class="small" href="${gmap(p.lat,p.lng)}" target="_blank" rel="noopener">地圖</a></div>`).join(''):'<div class="card small">這段時間還沒有人回報。</div>';
  if(tv==='list')$('#doglist').innerHTML='<h2 class="lhd">所有人的回報</h2>'+allHTML+'<h2 class="lhd">我的回報</h2>'+(mine.length?mine.slice(0,60).map(p=>{const w=p.shotAt||p.t;return `<div class="card feed" style="margin:8px 0">${p.thumb?`<img src="${esc(p.thumb)}" alt="" data-photo="${esc(S.code)}|${esc(p.id)}">`:''}<div style="flex:1"><b>${esc(fmtShot(w))}</b> <span class="small">（${esc(ago(w))}）</span><div class="small">${S.me&&p.lat!=null?'距你 '+fmtDist(hav(S.me,p))+' · ':''}${p.valid?'已登記':'未通過'+(p.reason?'：'+esc(p.reason):'')}</div>${(i=>i?`<div class="small"><span class="tag" style="background:${INC_STATUS[i.status||'new'][1]};color:#fff">通報：${INC_STATUS[i.status||'new'][0]}</span>${i.forwardedTo?' ↪️ '+esc(i.forwardedTo):''}</div>`:`<button class="lnkbtn" data-act="incOpen" data-sid="${esc(p.id)}">🚨 通報這筆</button>`)(incFor(p.id))}</div>${p.lat!=null?`<a class="small" href="${gmap(p.lat,p.lng)}" target="_blank" rel="noopener">地圖</a>`:''}</div>`}).join(''):'<div class="card small">你還沒有回報過。看到狗狗就拍照回報吧！</div>');
}
function renderMap(){
  if(TRAIL)return renderTrailMap();
  setTimeout(renderWalk,0);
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
function parseTiff(v,t){
  const le=v.getUint16(t)===0x4949,u16=p=>v.getUint16(p,le),u32=p=>v.getUint32(p,le);
  const ifd=p=>{const r={},n=u16(p);for(let i=0;i<n;i++){const e=p+2+i*12;r[u16(e)]={cnt:u32(e+4),at:e+8}}return r};
  const rat=(p,i)=>{const a=t+u32(p)+i*8;const d=u32(a+4);return d?u32(a)/d:0};
  const asc=e=>{const a=e.cnt>4?t+u32(e.at):e.at;let s='';for(let i=0;i<e.cnt-1;i++)s+=String.fromCharCode(v.getUint8(a+i));return s};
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
// HEIC / HEIF（iPhone 預設格式）：在 meta 盒子裡找 Exif 項目的位置
function heicExifOffset(v){
  const str=p=>String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));
  const boxes=(start,end)=>{const r=[];let p=start;while(p+8<=end){let size=v.getUint32(p);const type=str(p+4);let hdr=8;if(size===1){size=Number(v.getBigUint64(p+8));hdr=16}else if(size===0)size=end-p;if(size<hdr)break;r.push({type,start:p,body:p+hdr,end:p+size});p+=size}return r};
  const top=boxes(0,v.byteLength),meta=top.find(b=>b.type==='meta');if(!meta)return -1;
  const inner=boxes(meta.body+4,meta.end);
  const iinf=inner.find(b=>b.type==='iinf'),iloc=inner.find(b=>b.type==='iloc');if(!iinf||!iloc)return -1;
  let p=iinf.body;const iv=v.getUint8(p);p+=4;const cnt=iv===0?v.getUint16(p):v.getUint32(p);p+=iv===0?2:4;
  let exifId=-1;
  for(const e of boxes(p,iinf.end).slice(0,cnt)){if(e.type!=='infe')continue;const ev=v.getUint8(e.body);let q=e.body+4;if(ev<2)continue;const id=ev===2?v.getUint16(q):v.getUint32(q);q+=ev===2?2:4;q+=2;if(str(q)==='Exif'){exifId=id;break}}
  if(exifId<0)return -1;
  p=iloc.body;const lv=v.getUint8(p);p+=4;
  const b1=v.getUint8(p),b2=v.getUint8(p+1);p+=2;
  const offS=b1>>4,lenS=b1&15,baseS=b2>>4,idxS=lv>0?b2&15:0;
  const rd=n=>{let x=0;for(let i=0;i<n;i++)x=x*256+v.getUint8(p+i);p+=n;return x};
  const items=lv<2?rd(2):rd(4);
  for(let i=0;i<items;i++){
    const id=lv<2?rd(2):rd(4);if(lv>0)rd(2);rd(2);const base=rd(baseS);const ext=rd(2);let first=-1;
    for(let j=0;j<ext;j++){if(lv>0&&idxS)rd(idxS);const off=rd(offS);rd(lenS);if(first<0)first=base+off}
    if(id===exifId)return first;
  }
  return -1;
}
function readExif(buf){
  try{
    const v=new DataView(buf);
    if(v.getUint16(0)===0xFFD8){
      let o=2;
      while(o<v.byteLength-10){
        const m=v.getUint16(o);if((m&0xFF00)!==0xFF00)return null;
        const len=v.getUint16(o+2);
        if(m===0xFFE1&&v.getUint32(o+4)===0x45786966)return parseTiff(v,o+10);
        o+=2+len;
      }
      return null;
    }
    if(v.getUint32(4)===0x66747970){ // 'ftyp' → HEIC/HEIF
      const at=heicExifOffset(v);if(at<0)return null;
      const t=at+4+v.getUint32(at);
      return parseTiff(v,t);
    }
  }catch(e){console.warn(e)}
  return null;
}
// 感知雜湊（dHash）：同一張照片就算被壓縮、縮放、重存，雜湊也幾乎一樣
function dHash(img){
  // 先縮到 90×80 再用 10×10 區塊平均成 9×8，避免直接縮小時的雜訊讓雜湊不穩定
  const c=document.createElement('canvas');c.width=90;c.height=80;const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(img,0,0,90,80);
  const d=x.getImageData(0,0,90,80).data,G=[];
  for(let by=0;by<8;by++)for(let bx=0;bx<9;bx++){let t=0;for(let yy=0;yy<10;yy++)for(let xx=0;xx<10;xx++){const i=((by*10+yy)*90+bx*10+xx)*4;t+=d[i]*.299+d[i+1]*.587+d[i+2]*.114}G.push(t/100)}
  let h='';for(let y=0;y<8;y++){let n=0;for(let k=0;k<8;k++)n=(n<<1)|(G[y*9+k]>G[y*9+k+1]+1?1:0);h+=n.toString(16).padStart(2,'0')}return h}
const hamming=(a,b)=>{if(!a||!b||a.length!==b.length)return 99;let n=0;for(let i=0;i<a.length;i+=2){let v=parseInt(a.substr(i,2),16)^parseInt(b.substr(i,2),16);while(v){n+=v&1;v>>=1}}return n};
// 無效回報判斷：同一張照片，或同一人在同一地點短時間內反覆回報同一隻狗
const REP_WIN=30*60*1000,REP_DIST=40;
function checkRepeat(d,ai){
  const when=d.time||now(),mine=S.sightings.filter(s=>s.uid===S.uid&&s.valid);
  if(S.sightings.some(s=>s.hash===d.hash&&s.valid))return '這張照片已經回報過了';
  const pool=[].concat(S.sightings.filter(s=>s.valid),(S.reports||[]).filter(r=>r.valid!==false));
  // 幾乎沒有明暗變化的照片（全黑、全白）雜湊不可靠，不拿來比
  const phOK=d.ph&&hamming(d.ph,'0000000000000000')>=6&&hamming(d.ph,'ffffffffffffffff')>=6;
  if(phOK&&pool.some(s=>s.ph&&hamming(s.ph,d.ph)<=6))return '這張照片（或幾乎一樣的照片）已經有人回報過了';
  if(!d.loc)return '';
  const near=mine.filter(s=>s.lat!=null&&Math.abs((s.shotAt||s.t)-when)<=REP_WIN&&hav(s,d.loc)<=REP_DIST);
  if(!near.length)return '';
  const dog=ai&&ai.isDog&&aiSure(ai)?ai.matchId:null;
  if(dog&&near.some(s=>s.dogId===dog))return '你 30 分鐘內已經在這附近回報過這隻狗了';
  if(phOK&&near.some(s=>s.ph&&hamming(s.ph,d.ph)<=14))return '你 30 分鐘內已經在這附近拍過很像的照片了';
  if(near.length>=3)return '同一個地點回報太多次了，換個地方或過一陣子再回報';
  return '';
}
const hashBuf=buf=>{const b=new Uint8Array(buf);let h=2166136261;const n=Math.min(b.length,262144);for(let i=0;i<n;i++){h^=b[i];h=Math.imul(h,16777619)}return (h>>>0).toString(36)+'-'+b.length};
const loadImg=f=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(f)});
// 原圖：JPEG 且不大就原檔保存（不壓縮）；太大時用最高畫質縮到放得進資料庫（單筆上限約 1MB）
const PHOTO_MAX=950000;
const b64=buf=>{let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
function fullPhoto(img,f,buf){
  if(/jpe?g/i.test(f.type||'')||/\.jpe?g$/i.test(f.name||'')){const u='data:image/jpeg;base64,'+b64(buf);if(u.length<=PHOTO_MAX)return {data:u,orig:true}}
  for(const [m,q] of [[4096,.95],[3200,.93],[2560,.92],[2048,.9],[1600,.88],[1280,.85]]){const u=shrink(img,m,q);if(u.length<=PHOTO_MAX)return {data:u,orig:false}}
  return {data:shrink(img,1024,.8),orig:false};
}
async function openPhoto(code,id,fallback){
  trkAct('photo');
  if(document.querySelector('.pview'))return;
  const b=document.createElement('div');b.className='sheet pview';
  b.innerHTML=`<div class="pvbox"><img src="${esc(fallback||'')}" alt=""><div class="small pvnote">載入原圖中…</div></div>`;
  b.addEventListener('click',()=>b.remove());document.body.append(b);
  try{const p=id&&await store.getDoc(code,'photos',id);const im=b.querySelector('img'),nt=b.querySelector('.pvnote');
    if(p&&p.data){im.src=p.data;nt.textContent=p.orig?'原始照片（未壓縮）':'高畫質照片'}else nt.textContent='這張是舊回報，只有縮圖'}catch(e){b.querySelector('.pvnote').textContent=e&&e.code==='permission-denied'?'其他隊伍的回報，原圖只有該隊和管理員看得到':'原圖載入失敗'}
}
const shrink=(img,max,q,blob)=>{const r=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*r);c.height=Math.round(img.naturalHeight*r);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return blob?new Promise(ok=>c.toBlob(ok,'image/jpeg',q)):c.toDataURL('image/jpeg',q)};

/* ---------- 位置紀錄：用拍攝時間對照走過的路線 ---------- */
// 瀏覽器拿到的照片常被系統拿掉 GPS，但「拍攝時間」通常還在。
// App 開著時（尤其散步中）把手機位置記在這台手機上，之後就能用拍攝時間反查當時在哪。
const LOGKEY='lr_loclog';
function logLoc(lat,lng,acc){
  if(lat==null||(acc&&acc>80))return;
  let a=[];try{a=JSON.parse(localStorage.getItem(LOGKEY)||'[]')}catch{}
  const t=now(),last=a[a.length-1];
  if(last&&t-last.t<20000&&hav(last,{lat,lng})<15)return;
  a.push({lat:+lat.toFixed(6),lng:+lng.toFixed(6),t});
  a=a.filter(p=>t-p.t<3*24*H).slice(-1500);
  try{localStorage.setItem(LOGKEY,JSON.stringify(a))}catch{}
}
function locAtTime(t){
  if(!t)return null;
  let a=[];try{a=JSON.parse(localStorage.getItem(LOGKEY)||'[]')}catch{}
  if(S.walk&&S.walk.pts)a=a.concat(S.walk.pts);
  if(!a.length)return null;a.sort((x,y)=>x.t-y.t);
  let before=null,after=null;for(const p of a){if(p.t<=t)before=p;else{after=p;break}}
  const W=5*60*1000;
  if(before&&after&&t-before.t<=W*2&&after.t-t<=W*2&&after.t-before.t>0){const k=(t-before.t)/(after.t-before.t);return {lat:before.lat+(after.lat-before.lat)*k,lng:before.lng+(after.lng-before.lng)*k,gap:Math.min(t-before.t,after.t-t)}}
  const n=[before,after].filter(Boolean).sort((x,y)=>Math.abs(x.t-t)-Math.abs(y.t-t))[0];
  return n&&Math.abs(n.t-t)<=W?{lat:n.lat,lng:n.lng,gap:Math.abs(n.t-t)}:null;
}
if(navigator.geolocation){const g=navigator.geolocation,gc=g.getCurrentPosition.bind(g),wp=g.watchPosition.bind(g);
  g.getCurrentPosition=(ok,no,o)=>gc(p=>{logLoc(p.coords.latitude,p.coords.longitude,p.coords.accuracy);ok&&ok(p)},no,o);
  g.watchPosition=(ok,no,o)=>wp(p=>{logLoc(p.coords.latitude,p.coords.longitude,p.coords.accuracy);ok&&ok(p)},no,o);}
function autoLocate(dr,btn){
  if(!navigator.geolocation){toast('這台裝置無法定位，請在地圖上選擇');return}
  if(btn)btn.disabled=true;$('#gpsBtn').textContent='定位中…';
  navigator.geolocation.getCurrentPosition(p=>{if(btn)btn.disabled=false;if(S.draft!==dr)return;dr.loc={lat:p.coords.latitude,lng:p.coords.longitude,manual:false,src:'device',acc:Math.round(p.coords.accuracy)};showDraft()},
    e=>{if(btn)btn.disabled=false;$('#gpsBtn').textContent='使用我現在的位置';locHelp(e)},{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
// 備援：自己的解析器讀不到時，再用 ExifReader（支援 JPEG/HEIC/PNG/WebP/AVIF，含 XMP 裡的 GPS）多讀一次
let ERP=null;
function loadExifReader(){
  if(window.ExifReader)return Promise.resolve(window.ExifReader);
  return ERP||(ERP=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/exifreader@4.57.0/dist/exif-reader.js';sc.async=true;sc.onload=()=>window.ExifReader?ok(window.ExifReader):no(new Error('no ExifReader'));sc.onerror=()=>{ERP=null;no(new Error('load fail'))};document.head.append(sc);setTimeout(()=>no(new Error('timeout')),6000)}));
}
async function exifFallback(buf,ex){
  try{
    const ER=await loadExifReader(),tg=ER.load(buf,{expanded:true});
    const g=tg.gps||{};let lat=+g.Latitude,lng=+g.Longitude;
    if(!(isFinite(lat)&&isFinite(lng))||(lat===0&&lng===0)){const x=tg.xmp||{};const p=v=>{const m=String(v&&(v.description||v.value)||'').match(/(\d+),([\d.]+)([NSEW])/);return m?(+m[1]+ +m[2]/60)*(/[SW]/.test(m[3])?-1:1):NaN};lat=p(x.GPSLatitude);lng=p(x.GPSLongitude)}
    const out={...ex};
    if(isFinite(lat)&&isFinite(lng)&&!(lat===0&&lng===0)&&ex.lat==null){out.lat=lat;out.lng=lng}
    if(!ex.time){const e=tg.exif||{},d=(e.DateTimeOriginal||e.DateTimeDigitized||e.DateTime||{}).description;const m=d&&String(d).match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);if(m)out.time=new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]).getTime()}
    return out;
  }catch(e){console.warn('ExifReader',e);return ex}
}
const onFile=async e=>{
  const f=e.target.files[0];if(!f)return;$('#result').innerHTML='';
  if(f.type&&!/^image\//.test(f.type)){toast('這不是照片檔，請選 JPG 照片');e.target.value='';return}
  try{
    const buf=await f.arrayBuffer(),img=await loadImg(f);let ex=readExif(buf)||{};
    if(ex.lat==null||!ex.time)ex=await exifFallback(buf,ex);
    // 沒有拍攝時間標籤時，退而用檔案的修改時間（很多手機選檔時會保留）
    let timeSrc=ex.time?'exif':null;
    if(!ex.time&&e.live){ex.time=e.live;timeSrc='camera'}
    if(!ex.time&&f.lastModified&&now()-f.lastModified>2*60*1000&&now()-f.lastModified<60*24*H){ex.time=f.lastModified;timeSrc='file'}
    S.draft={hash:hashBuf(buf),ph:dHash(img),thumb:shrink(img,360,.82),preview:shrink(img,1200,.9),full:fullPhoto(img,f,buf),small:await shrink(img,1024,.86,true),time:ex.time||null,timeSrc,loc:ex.lat!=null?{lat:ex.lat,lng:ex.lng,manual:false,src:'exif'}:null,exif:ex.lat!=null,from:e.target.id};
    showDraft();identify(S.draft);
    // 照片沒有定位標籤時：先用拍攝時間對照走過的路線，再不行才用手機目前定位
    const tm=!S.draft.loc&&e.target.id!=='cam'&&locAtTime(S.draft.time);
    if(tm){S.draft.loc={lat:tm.lat,lng:tm.lng,manual:false,src:'timematch'};showDraft();toast('🕒 照片沒有定位標籤，已用拍攝時間對照你走過的路線找到地點',6000)}
    else if(!S.draft.loc){
      toast(e.target.id==='cam'?'已使用手機目前位置（剛拍的照片，位置就是現場）':isIOS?'這張照片沒有定位標籤（可能被移除，或相機沒開定位），先改用手機目前位置':'這張照片沒有定位標籤（可能相機沒開「位置標籤」，或從相簿選時被移除），先改用手機目前位置',6000);
      autoLocate(S.draft);
    }else toast('✅ 已使用照片自帶的定位標籤');
  }catch(err){toast(isIOS?'讀不了這張照片，請再選一次':'讀不了這張照片（HEIC 格式在 Android 上無法顯示），請改選 JPG 照片',5000)}
  e.target.value='';
};
$('#file2').addEventListener('change',e=>{trkAct('upload');const u=$('#upMore');if(u)u.open=false;onFile(e)});
/* ---------- 打開就是相機：App 內即時取景，按快門就拍 ---------- */
let CAM=null,camBusy=false;
function camWanted(){return !!S.code&&!S.admin&&(S.view||'map')==='map'&&S.tab==='map'&&!S.draft&&!S.pick&&!document.hidden}
async function syncCam(){
  const box=$('#liveCam');if(!box)return;
  if(!camWanted()){stopCam();box.hidden=!!S.draft;return}
  box.hidden=false;if(CAM||camBusy)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){camFail('這個瀏覽器不能在 App 裡開相機');return}
  camBusy=true;$('#camHint').textContent='開啟相機中…';$('#camHint').hidden=false;
  try{
    const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440},zoom:true},audio:false});
    if(!camWanted()){st.getTracks().forEach(t=>t.stop());return}
    CAM=st;const v=$('#camVideo');v.srcObject=st;await v.play().catch(()=>{});
    zoomInit(st);
    $('#camHint').hidden=true;$('#camFallback').hidden=true;
    // 順便先抓好定位，按快門時就能馬上用
    if(navigator.geolocation)navigator.geolocation.getCurrentPosition(p=>{S.me={lat:p.coords.latitude,lng:p.coords.longitude,t:now(),acc:Math.round(p.coords.accuracy)}},()=>{},{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
  }catch(e){console.warn('camera',e);camFail(e&&e.name==='NotAllowedError'?'相機權限被拒絕了。請到手機設定允許相機，或用下面的按鈕拍照':'沒辦法開啟相機，請用下面的按鈕拍照')}
  finally{camBusy=false}
}
function camFail(msg){stopCam();const h=$('#camHint');h.textContent=msg;h.hidden=false;$('#liveCam').hidden=true;$('#camFallback').hidden=false;S.camFailed=msg}
function stopCam(){if(CAM){CAM.getTracks().forEach(t=>t.stop());CAM=null}const v=$('#camVideo');if(v){v.srcObject=null;v.style.transform=''}}
/* ---------- 相機縮放：兩指捏合或拉滑桿；手機支援就用相機本身的變焦，不支援就用數位放大 ---------- */
const ZM={hw:false,min:1,max:5,z:1,track:null};
function zoomInit(st){
  const t=st.getVideoTracks()[0];ZM.track=t;ZM.hw=false;ZM.min=1;ZM.max=5;
  try{const c=t.getCapabilities&&t.getCapabilities();if(c&&c.zoom&&c.zoom.max>c.zoom.min){ZM.hw=true;ZM.min=c.zoom.min;ZM.max=Math.min(c.zoom.max,10)}}catch{}
  const sl=$('#zoomSl');if(sl){sl.min=ZM.min;sl.max=ZM.max;sl.step=.1}
  setZoom(ZM.hw?Math.max(ZM.min,(t.getSettings&&t.getSettings().zoom)||ZM.min):1);
}
function setZoom(z){
  z=Math.max(ZM.min,Math.min(ZM.max,+z||1));ZM.z=z;
  const v=$('#camVideo'),lab=$('#zoomLab'),sl=$('#zoomSl');
  if(ZM.hw&&ZM.track){ZM.track.applyConstraints({advanced:[{zoom:z}]}).catch(()=>{});if(v)v.style.transform=''}
  else if(v)v.style.transform=z>1?`scale(${z})`:'';
  if(lab)lab.textContent=(Math.round(z*10)/10)+'×';if(sl&&+sl.value!==z)sl.value=z;
}
(function(){
  let d0=0,z0=1;const dist=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  document.addEventListener('touchstart',e=>{if(e.touches.length===2&&e.target.closest('#liveCam')){d0=dist(e);z0=ZM.z}},{passive:true});
  document.addEventListener('touchmove',e=>{if(d0&&e.touches.length===2&&e.target.closest('#liveCam')){e.preventDefault();setZoom(z0*dist(e)/d0)}},{passive:false});
  document.addEventListener('touchend',e=>{if(e.touches.length<2)d0=0},{passive:true});
  document.addEventListener('input',e=>{if(e.target.id==='zoomSl')setZoom(e.target.value)});
})();
async function shoot(){
  trkAct('shot');
  const v=$('#camVideo');if(!CAM||!v.videoWidth){toast('相機還沒準備好');return}
  const c=document.createElement('canvas'),dz=ZM.hw?1:ZM.z,sw=v.videoWidth/dz,sh=v.videoHeight/dz;c.width=Math.round(sw);c.height=Math.round(sh);
  c.getContext('2d').drawImage(v,(v.videoWidth-sw)/2,(v.videoHeight-sh)/2,sw,sh,0,0,c.width,c.height);
  $('#liveCam').classList.add('flash');setTimeout(()=>$('#liveCam').classList.remove('flash'),300);
  const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92));if(!blob){toast('拍照失敗，請再試一次');return}
  const f=new File([blob],'camera-'+now()+'.jpg',{type:'image/jpeg',lastModified:now()});
  stopCam();
  await onFile({live:now(),target:{id:'cam',files:[f],value:''}});
}
document.addEventListener('visibilitychange',syncCam);
$('#cam').addEventListener('change',onFile);
function fillDogSel(){
  if(TRAIL){const lb=document.querySelector('label[for=dogSel]');if(lb)lb.hidden=true;$('#dogSel').hidden=true;$('#dogSel').innerHTML='<option value="__none">（足跡版不分辨個別狗狗）</option>';$('#dogSel').value='__none';$('#newName').hidden=true;$('#confirmRow').hidden=!!(S.draft&&S.draft.aiState==='done'&&S.draft.ai);return}
  const sel=$('#dogSel'),cur=sel.value;
  const opts=[].concat(S.dogs.map(d=>[d.id,d.name]),[['__new','新狗狗（第一次見到）'],['__none','不確定']]);
  sel.innerHTML=opts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
  if(opts.some(o=>o[0]===cur))sel.value=cur;
  $('#newName').hidden=sel.value!=='__new';
  $('#confirmRow').hidden=!!(S.draft&&S.draft.aiState==='done'&&S.draft.ai);
}
$('#dogSel').addEventListener('change',()=>{$('#newName').hidden=$('#dogSel').value!=='__new';if(S.draft)S.draft.userPicked=true});
function showDraft(){
  const d=S.draft;$('#draft').hidden=!d;if(!d)return;
  $('#pImg').src=d.preview||d.thumb;
  const old=d.time&&now()-d.time>48*H;
  $('#pMeta').innerHTML=`<div class="${d.loc?'good':'bad'}">${d.loc?(d.loc.manual?'📍 已手動選擇地點':d.loc.src==='device'?'📍 手機定位'+(d.loc.acc?'（誤差約 '+d.loc.acc+' 公尺）':'')+(d.time&&now()-d.time>15*60*1000?'<br><span class="small" style="color:#b0663f">⚠️ 這張是 '+ago(d.time)+'拍的，現在位置可能不是拍照地點，不對的話請在地圖上點選</span>':''):d.loc.src==='timematch'?'🕒 用拍攝時間對照路線推算':'📍 照片 GPS 標籤')+`<br><span class="small">${d.loc.lat.toFixed(5)}, ${d.loc.lng.toFixed(5)}</span>`:'照片沒有地點資訊，請按「使用我現在的位置」或在地圖上選擇'}</div>
  <div class="${old?'bad':''}">拍攝時間：${d.time?esc(new Date(d.time).toLocaleString('zh-TW',{weekday:'short',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})):'未知（會用上傳時間）'} <span class="small">${{exif:'📷 照片標籤',camera:'📸 剛剛現場拍攝',file:'🗂 檔案時間',manual:'✏️ 手動填寫'}[d.timeSrc]||''}</span>${old?'<br><span class="small">較舊的照片，會依拍攝時間登記</span>':''}</div>
  <div class="small">${AIM?'AI 會自動辨識特徵並幫你選是哪一隻':'請勾選確認照片中有狗狗；不實回報會被隊友檢舉'}</div>`;
  $('#pickBtn').textContent=d.loc?'改在地圖上選擇地點':'在地圖上選擇地點';$('#gpsBtn').hidden=!!(d.loc&&!d.loc.manual);$('#gpsBtn').textContent='使用我現在的位置';
  fillDogSel();renderAi();
  syncCam();
}
// AI 智慧辨識：選完照片就開始，辨識特徵並比對是哪一隻
// AI 有時會在 JSON 後面多寫字：從第一個 { 開始，找出能成功解析的最短物件
function parseJSON(t){t=String(t||'');const i=t.indexOf('{');if(i<0)return null;
  for(let j=t.indexOf('}',i);j>0;j=t.indexOf('}',j+1)){try{const v=JSON.parse(t.slice(i,j+1));if(v&&typeof v==='object')return v}catch{}}return null}
async function aiCall(prompt,blob,extra){
  const b64=await new Promise((ok2,no)=>{const fr=new FileReader();fr.onload=()=>ok2(String(fr.result).split(',')[1]);fr.onerror=no;fr.readAsDataURL(blob)});
  let last;AIM.dead=AIM.dead||new Set();
  // 每次都從最強的模型開始；Gemini 忙碌時等一下再試，模型不存在就記下來以後跳過
  for(let k=0;k<AIM.names.length;k++){
    if(AIM.dead.has(k))continue;
    for(let tryN=0;tryN<3;tryN++){
      try{const res=await AIM.get(k).generateContent([prompt,{inlineData:{data:b64,mimeType:'image/jpeg'}}].concat(extra||[]));AIM.i=k;return res.response.text()}
      catch(e){last=e;const m=String(e&&e.message||'');
        if(/not found|404|unsupported|is not supported|deprecated|no longer available/i.test(m)){AIM.dead.add(k);break}
        if(/overloaded|429|503|RESOURCE_EXHAUSTED|unavailable|timed? ?out/i.test(m)){if(tryN<2){await new Promise(z=>setTimeout(z,(tryN+1)*3000));continue}break}
        throw e}
    }
  }
  throw last;
}
// 足跡版：用《狗狗圖鑑》的特徵描述＋參考照片比對是哪一隻
// 輕量模型（lite）測試時常把不同狗認錯還給高分，所以只有一般模型、信心 80% 以上才自動歸類，其他交給管理員確認
const aiSure=v=>!!v&&!/lite/i.test(v.model||'')&&(+v.matchConfidence||0)>=.8;
const catDogs=()=>(S.catalog||[]).filter(d=>d.active!==false);
const catFind=id=>(S.catalog||[]).find(d=>d.id===id);
async function aiMatchCatalog(blob){
  const dogs=catDogs().slice(0,60);
  // 第一階段：只送新照片＋圖鑑文字，請 AI 描述外觀並挑出最多 6 隻候選（省流量、不容易被 Gemini 擋）
  const list=dogs.map(d=>`【${d.id}】${d.name}：${d.looks||''}`).join('\n');
  const p1=`你是中正大學校園流浪狗的辨識助手。看這張剛回報的照片：
1. 判斷是否實際拍到至少一隻狗（不是螢幕翻拍、玩偶或插畫）。
2. 用 25 字內描述照片中狗的外觀（毛色、花紋分布、白毛位置、耳朵、尾巴、體型、項圈顏色）。
3. 從下面的《狗狗圖鑑》文字描述中，挑出外觀可能相符的候選，最多 6 隻，最像的排前面。毛色明顯不同的不要選。
《狗狗圖鑑》
${list}
只回覆 JSON：{"isDog":true或false,"confidence":0到1,"features":"外觀","candidates":["圖鑑id"],"suggestName":"2-3字暱稱","reason":"一句話"}`;
  const v1=parseJSON(await aiCall(p1,blob));
  if(!v1)return null;
  const v={...v1,top:[],matchId:null,matchConfidence:0,model:AIM.names[AIM.i]||''};
  if(!v1.isDog)return v;
  let cand=(Array.isArray(v1.candidates)?v1.candidates:[]).map(catFind).filter(Boolean).slice(0,6);
  if(!cand.length)return v;
  // 第二階段：只拿候選狗的參考照細比
  const parts=[];
  for(const d of cand){parts.push(`【${d.id}】${d.name}（${d.sex||''}）外觀：${d.looks||''}`);
    for(const u of (d.refs||[]).slice(0,2))if(/^data:image\/\w+;base64,/.test(u))parts.push({inlineData:{data:u.split(',')[1],mimeType:'image/jpeg'}})}
  const p2=`你是中正大學校園流浪狗的辨識助手。第一張照片是剛回報的「新照片」，照片中的狗外觀是：${v1.features||''}。
之後是幾隻候選狗，每隻先有一行文字【id】名字與特徵，接著是牠的參考照片。
請判斷新照片中的狗最可能是哪一隻。重點看毛色與花紋分布（例如黑背棕腳、胸前白毛、黑嘴套）、臉型、耳朵、體型、項圈。姿勢、背景、光線不同不代表是不同隻；黑狗要特別看白毛位置、耳朵、體型和項圈。如果都不像，回空陣列（可能是圖鑑以外的新狗）。
只回覆 JSON：{"top":[{"id":"候選id","conf":0到1}],"reason":"一句話說明判斷依據"}`;
  const v2=parseJSON(await aiCall(p2,blob,parts))||{};
  v.top=(Array.isArray(v2.top)?v2.top:[]).filter(x=>x&&cand.some(d=>d.id===x.id)).map(x=>({id:x.id,conf:Math.max(0,Math.min(1,+x.conf||0))})).sort((a,b)=>b.conf-a.conf).slice(0,3);
  v.matchId=v.top[0]?v.top[0].id:null;v.matchConfidence=v.top[0]?v.top[0].conf:0;
  v.model=AIM.names[AIM.i]||'';if(v2.reason)v.reason=v2.reason;
  return v;
}
function identify(dr){
  if(!AIM)return;
  const list=S.dogs.slice(0,40).map(x=>({id:x.id,name:x.name,features:x.features||''}));
  const prompt=`你是流浪狗辨識助手。請看照片：
1. 判斷是否為實際拍攝、清楚拍到至少一隻狗（不是螢幕翻拍、玩偶或插畫）。
2. 用 25 字內描述這隻狗的外觀特徵（毛色、花紋、體型、耳朵尾巴、項圈或明顯記號）。
3. 和已登記的狗狗清單比對外觀，選出最可能是同一隻的 id；沒有夠像的就填 null。
4. 如果是新狗狗，給一個 2-3 字、好記的暱稱建議（例如 小黃、黑糖）。
已登記狗狗：${JSON.stringify(list)}
只回覆 JSON：{"isDog":true或false,"confidence":0到1,"features":"外觀特徵","matchId":"id或null","matchConfidence":0到1,"suggestName":"暱稱","reason":"一句話"}`;
  dr.aiState='busy';renderAi();
  dr.aiP=(TRAIL&&catDogs().length?aiMatchCatalog(dr.small):aiCall(prompt,dr.small).then(t=>{const m=t.match(/\{[\s\S]*\}/);const v=m?JSON.parse(m[0]):null;return v&&typeof v==='object'?v:null})).then(v=>v).catch(e=>{console.warn('AI',e);return null});
  dr.aiP.then(v=>{
    if(S.draft!==dr)return;
    dr.ai=v;dr.aiState=v?'done':'fail';
    if(v&&v.isDog&&!TRAIL){
      const hit=S.dogs.find(x=>x.id===v.matchId);
      const sel=$('#dogSel');
      if(!dr.userPicked){
        if(hit&&(+v.matchConfidence||0)>=.55)sel.value=hit.id;
        else{sel.value='__new';$('#newName').value=$('#newName').value||String(v.suggestName||'').slice(0,12)}
        $('#newName').hidden=sel.value!=='__new';
      }
    }
    renderAi();
  });
}
function renderAi(){
  const d=S.draft,box=$('#aiBox');if(!box)return;
  if(!d||!AIM){box.innerHTML='';return}
  const v=d.ai;
  box.innerHTML=d.aiState==='busy'?'<div class="aibox">🤖 AI 正在辨識狗狗特徵…</div>'
    :d.aiState==='fail'?'<div class="aibox small">AI 辨識暫時無法使用，請手動選擇是哪一隻，並勾選確認照片中有狗狗。</div>'
    :!v?'':!v.isDog?`<div class="aibox bad">🤖 AI 沒有在照片中看到狗狗${v.reason?'：'+esc(v.reason):''}</div>`
    :(()=>{const hit=S.dogs.find(x=>x.id===v.matchId),mc=Math.round((+v.matchConfidence||0)*100);
      if(TRAIL)return `<div class="aibox">🤖 <b>AI 辨識</b>：照片中有狗狗。${esc(v.features||'')}</div>`;
      return `<div class="aibox">🤖 <b>AI 辨識</b>：${esc(v.features||'')}<br>${hit&&mc>=55?`最像已登記的「<b>${esc(hit.name)}</b>」（相似度 ${mc}%），已幫你選好`:`看起來是<b>新狗狗</b>${v.suggestName?'，建議暱稱「'+esc(v.suggestName)+'」':''}`}<div class="small">不對的話，直接在下方改選就好。</div></div>`})();
  $('#confirmRow').hidden=d.aiState==='done'&&!!v;
}
async function submit(){
  const d=S.draft;if(!d)return;
  if(!d.loc){toast('需要地點：請在地圖上選擇');return}
  const btn=$('#subBtn');btn.disabled=true;btn.textContent='審核中…';
  let ai=null;
  if(d.aiP){btn.textContent='等待 AI 辨識…';ai=await d.aiP;if(ai&&!ai.looks)ai.looks=ai.features}
  let valid=true,reason='',dogId=TRAIL?'__none':$('#dogSel').value,newDog=false,bonus=false;
  const dup=S.sightings.some(s=>s.hash===d.hash&&s.valid);
  const rep=checkRepeat(d,ai);
  if(rep){valid=false;reason=rep}
  else if(ai){if(!ai.isDog||(+ai.confidence||0)<.6){valid=false;reason=String(ai.reason||'AI 沒有在照片中看到狗狗')}}
  else if(!$('#confirm').checked){valid=false;reason='請勾選「我確認照片中有狗狗」';$('#confirmRow').hidden=false}
  if(!valid&&!dup&&!ai&&!$('#confirm').checked){btn.disabled=false;btn.textContent='送出回報';toast(reason);return}
  if(dogId==='__auto')dogId=ai&&S.dogs.some(x=>x.id===ai.matchId)?ai.matchId:null;
  if(dogId==='__none')dogId=null;
  if(TRAIL&&ai&&ai.isDog&&catFind(ai.matchId)&&aiSure(ai))dogId=ai.matchId; // 足跡版：AI 在背後自動歸類，玩家看不到
  if(valid&&dogId==='__new'){
    const nm=($('#newName').value||'').trim().slice(0,12)||'新朋友';
    dogId=newId();newDog=true;
    if(!await write(()=>store.put(S.code,'dogs',dogId,{name:nm,features:ai&&ai.looks?String(ai.looks).slice(0,60):'',tracker:null,lat:d.loc.lat,lng:d.loc.lng,createdAt:now(),by:S.uid}))){btn.disabled=false;btn.textContent='送出回報';return}
  }else if(dogId==='__new')dogId=null;
  let dog=S.dogs.find(x=>x.id===dogId);
  if(valid&&dog&&dog.tracker&&dog.tracker.offline)bonus=true;
  const day=new Date();day.setHours(0,0,0,0);const capped=S.sightings.filter(s=>ok(s)&&s.uid===S.uid&&s.t>=day.getTime()).length>=10;
  let xp=valid?10+(d.loc.manual?0:5)+(bonus?10:0)+(newDog?5:0):0,bones=valid?2+(bonus?2:0):0;if(capped){xp=Math.round(xp/2);bones=0}
  const mis=valid&&!capped?activePhotoMission(dog||(newDog?{name:($('#newName').value||'').trim()}:null)):null;
  if(mis&&!S.sightings.some(s=>s.missionId===mis.id&&s.uid===S.uid)){xp+=+mis.xp||0;bones+=+mis.cans||0}else if(mis)mis.__dup=1;
  const walkX=valid&&walkBoost()&&(!d.time||now()-d.time<2*H);if(walkX){xp*=2;bones*=2}
  if(!dup){
    const sid=newId();
    if(d.full&&!await write(()=>store.put(S.code,'photos',sid,{data:d.full.data,orig:d.full.orig,uid:S.uid,t:now()}))){btn.disabled=false;btn.textContent='送出回報';return}
    const ok=await write(()=>store.put(S.code,'sightings',sid,{t:now(),shotAt:d.time,timeSrc:d.timeSrc||null,lat:d.loc.lat,lng:d.loc.lng,manual:!!d.loc.manual,locSrc:d.loc.manual?'manual':(d.loc.src||'exif'),dogId:dogId||null,uid:S.uid,thumb:d.thumb,hash:d.hash,ph:d.ph||null,hasFull:!!d.full,valid,reason,xp,bones,walkId:walkX?S.walk.id:null,missionId:mis&&!mis.__dup?mis.id:null,verified:!!ai,looks:ai&&ai.looks?String(ai.looks).slice(0,40):'',aiSuggest:ai&&ai.isDog?{matchId:ai.matchId||null,conf:+ai.matchConfidence||0,top:ai.top||null,model:ai.model||null,features:String(ai.features||'').slice(0,60),name:String(ai.suggestName||'').slice(0,12)}:null,classifiedBy:dogId&&TRAIL&&ai?'ai':null}));
    if(!ok){btn.disabled=false;btn.textContent='送出回報';return}
    trkAct('submit');if(valid)trkAct('valid');
    S.lastRep={sid,code:S.code,thumb:d.thumb,lat:d.loc.lat,lng:d.loc.lng,when:d.time||now()};
    if(TRAIL)write(()=>gstore.put('reports',sid,{lat:d.loc.lat,lng:d.loc.lng,when:d.time||now(),t:now(),uid:S.uid,code:S.code,valid,thumb:d.thumb,ph:d.ph||null,dog:dogId||null,locSrc:d.loc.manual?'manual':(d.loc.src||'exif')}));
  }
  btn.disabled=false;btn.textContent='送出回報';
  const shot=(d.preview||d.thumb)?`<img class="rimg" src="${esc(d.preview||d.thumb)}" alt="這次回報的照片">`:'';
  if(TRAIL)dog=null;
  if(TRAIL&&valid&&!ls.get('lr_unlocked')){ls.set('lr_unlocked','1');setTimeout(()=>{toast('🎉 解鎖成功！現在看得到所有人的狗狗足跡了',6000);renderTrailMap()},800)}
  const repBtn=S.lastRep&&!dup?`<button class="btn sm incbtn" data-act="incOpen" data-sid="${esc(S.lastRep.sid)}">🚨 這隻狗需要通報嗎？（受傷、追人、咬人…）</button>`:'';
  $('#result').innerHTML=valid?`<div class="result y">${shot}<div class="reward">任務完成 +${xp} 經驗 · +${bones} 罐頭${walkX?' <span class="x2">散步 ×2</span>':''}</div><div>${mis&&!mis.__dup?'<b>任務「'+esc(mis.title)+'」完成！</b> ':''}${dog?'守護犬「'+esc(dog.name)+'」卡片升級！':''}${capped?'今日已達 10 次滿額獎勵，之後獎勵減半。':''}回報成功${dog?'，已更新「'+esc(dog.name)+'」的位置':newDog?'，已登記新狗狗':''}。${bonus?'<b>定位器斷線中，你的照片幫牠補上了位置！</b>':''}${ai&&ai.looks?'<br><span class="small" style="color:#444">AI：'+esc(ai.looks)+'</span>':''}${!ai?'<br><span class="small" style="color:#444">未經 AI 審核</span>':''}</div></div>${repBtn}`:`<div class="result n">${shot}<div class="reward">沒有通過</div><div>${esc(reason)}</div></div>${repBtn}`;
  if(walkX){S.walk.reports=(S.walk.reports||0)+1;addMat(S.walk,'bone');toast('散步回報獎勵：撿到 🦴 骨頭！',3000);saveWalk();renderWalk()}
  S.draft=null;$('#draft').hidden=true;$('#confirm').checked=false;$('#newName').value='';setTimeout(syncCam,1500);
}
const fmtShot=t=>new Date(t).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function renderRecent(){
  if(!document.getElementById('recent'))return;
  const list=S.sightings.slice(0,12);
  if(!list.length){$('#recent').innerHTML='<div class="small">還沒有人回報。第一張照片就能完成第一個外勤任務。</div>';return}
  resolveNames(list.map(s=>s.uid));
  $('#recent').innerHTML=list.map(s=>{const d=S.dogs.find(x=>x.id===s.dogId);return `<div class="feed">${s.thumb?`<img src="${esc(s.thumb)}" alt="">`:''}<div style="flex:1"><div><b>${esc(who(s.uid))}</b> 回報了${d?'「'+esc(d.name)+'」':'一隻狗狗'}</div><div class="small">${s.shotAt?'拍攝 '+esc(fmtShot(s.shotAt))+' · ':''}上傳 ${esc(ago(s.t))} · ${ok(s)?'<span class="good">+'+(+s.xp||0)+' 經驗</span>':s.valid?'<span class="bad">被隊友檢舉，不計分</span>':'<span class="bad">未通過'+(s.reason?'：'+esc(s.reason):'')+'</span>'}${s.manual?' · 手動選點':''}${s.verified?' · AI 已審核':''}</div></div>${ok(s)&&s.uid!==S.uid&&!(s.flags||[]).includes(S.uid)?`<button class="btn sm ghost" data-act="flag" data-id="${esc(s.id)}">檢舉</button>`:''}</div>`}).join('');
}

/* ---------- names ---------- */
const who=id=>{if(id===S.uid)return '你';const m=S.members.find(x=>x.id===id);return (m&&m.name)?String(m.name):'隊友'};
const resolveNames=()=>{};

/* ---------- pet & team views ---------- */
function cardsHTML(G){
  return `<h2>守護犬卡片</h2>
  ${G.cards.length?G.cards.map((c,i)=>`<div class="card dog" style="cursor:default"><span class="av" style="background:var(--co)">${esc((c.d.name||'?').slice(0,1))}</span><span class="t"><span class="n">${esc(c.d.name)}</span><span class="tag">Lv ${c.lv}</span><br><span class="small">被拍到 ${c.shots} 次 · 強化 ${c.ups} 次</span></span><button class="btn sm ghost" data-act="up" data-id="${esc(c.d.id)}" ${G.cans>=3?'':'disabled'}>強化 3罐</button></div>`).join(''):'<div class="card small">還沒有守護犬。去拍照回報第一隻狗狗吧！</div>'}
  <p class="small">每拍到一次，那隻狗狗的守護犬卡片就升一級；也可以用 3 個罐頭強化。每次有效回報 +2 罐頭；幫斷線定位器的狗狗補位再 +2。每人每日前 10 次滿額獎勵。</p>`;
}
function renderBase(){
  if(S.battle||S.bDone)return;
  if(TRAIL){
    // 足跡版：拿掉遊戲（小島、吉祥物、素材、守護犬），只留散步、任務／志工活動和隊伍
    const ip=$('#islandPart');if(ip){ip.innerHTML='';ip.hidden=true}
    renderWalk();
    const mine=S.sightings.filter(x=>x.uid===S.uid&&x.valid),ws=myWalkStats(),c=surveyCfg();
    $('#baseMain').innerHTML=`<div class="stats"><div class="stat"><b>${mine.length}</b><span class="small">我的有效回報</span></div><div class="stat"><b>${S.sightings.filter(x=>x.valid).length}</b><span class="small">全隊回報</span></div><div class="stat"><b>${ws.km.toFixed(1)}</b><span class="small">本週散步公里</span></div></div>
    ${c&&c.active?`<div class="card svbanner"><div><b>📝 ${esc(c.title)}</b><div class="small">${surveyDone()?'已填寫，謝謝你！':'大約 2～3 分鐘'}</div></div>${surveyDone()?'':'<button class="btn sm co" data-act="surveyOpen">填寫</button>'}</div>`:''}
    ${missionBoard()}
    <div id="teamPart"></div>`;
    renderTeam();return;
  }
  const G=gameState(),g=S.group||{},next=stageInfo(G.cleared+1);
  renderIsland();renderWalk();
  $('#baseMain').innerHTML=`<div class="pet" style="grid-template-columns:120px minmax(0,1fr);display:grid;align-items:center;padding:12px 14px;gap:10px;text-align:start"><div>${petSVG(G.stage,2,(S.layout||{}).wear)}</div>
   <div><div class="small">基地吉祥物</div><h2 style="margin:2px 0;font-size:28px">${esc(g.petName||'豆豆')}</h2><span class="chip">基地 Lv ${G.lv}</span>
   <div class="bar"><i style="width:${G.into}%;background:var(--sun)"></i></div><div class="small">經驗 ${G.into}/100</div></div></div>
  <div class="stats"><div class="stat"><b>${G.cards.length}</b><span class="small">守護犬</span></div><div class="stat"><b>${G.cans}</b><span class="small">罐頭</span></div><div class="stat"><b>${S.sightings.filter(ok).length}</b><span class="small">有效回報</span></div></div>
  ${(()=>{const ws=myWalkStats();return `<div class="card small">🚶 你這週散步 ${ws.n} 次、共 ${ws.km.toFixed(2)} 公里。按上方「開始散步」，途中回報獎勵 ×2。</div>`})()}
  ${(()=>{const inv=inventory();return `<h2>素材背包 <span class="small">（全隊共用）</span></h2><div class="card"><div class="mats">${Object.entries(MATS).map(([k,[ic,nm]])=>`<span class="mat"><b>${ic} ${inv[k]}</b><span class="small">${nm}</span></span>`).join('')}</div>
    <div class="small" style="margin:8px 0">散步每 150 公尺撿一個素材；散步中回報再送 🦴。做成點心和玩具送給吉祥物，基地就會成長。</div>
    ${RECIPES.map(rc=>{const can=Object.entries(rc.cost).every(([k,n])=>inv[k]>=n);return `<div class="feed"><span style="font-size:26px">${rc.icon}</span><div style="flex:1"><b>${rc.name}</b><div class="small">${matStr(rc.cost)} → 吉祥物 +${rc.xp} 經驗</div></div><button class="btn sm ${can?'co':'ghost'}" data-act="craft" data-id="${rc.id}" ${can?'':'disabled'}>製作</button></div>`}).join('')}</div>`})()}
  ${missionBoard()}
  ${TRAIL?'':cardsHTML(G)}
  <div id="teamPart"></div>`;
  renderTeam();
}
function stopBattle(){if(S.battle){cancelAnimationFrame(S.battle.raf);S.battle=null}const ip=document.getElementById('islandPart');if(ip)ip.hidden=false}
function startBattle(){
  const G=gameState(),st=stageInfo(G.cleared+1),team=G.cards.slice(0,5);if(!team.length)return;
  window.scrollTo(0,0);
  $('#islandPart').hidden=true;
  $('#baseMain').innerHTML=`<div class="row"><h2 style="margin:4px 0">第 ${st.n} 關 防衛戰</h2><button class="btn sm ghost" data-act="retreat">撤退</button></div>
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
function acctCard(){
  if(!AUTH||!AUTH.currentUser)return '';
  const u=AUTH.currentUser;
  return u.isAnonymous?`<div class="card"><b>保存你的進度</b><p class="small">目前進度只存在這支手機的這個瀏覽器。綁定 Google 帳號後，換手機、換瀏覽器或清除資料都能找回隊伍。</p><button class="btn co" data-act="bind">綁定 Google 帳號</button></div>`
    :`<div class="card small">已綁定 Google 帳號：${esc(u.email||'')}，在其他裝置用「用 Google 找回進度」登入即可。</div>`;
}
async function bindGoogle(){
  if(!AU||!AUTH)return;
  try{const u=await googleSignIn('bind');if(u)await afterGoogle('bind')}catch(e){console.error(e);authErrBox(e,'bind')}
}
async function restoreGoogle(){
  if(!AU||!AUTH){toast('示範模式無法登入');return}
  try{const u=await googleSignIn('restore');if(u){ls.set('lr_code',null);await afterGoogle('restore')}}catch(e){console.error(e);authErrBox(e,'restore')}
}
function renderTeam(){
  resolveNames(S.members.map(m=>m.id));
  const u=AUTH&&AUTH.currentUser;
  ($('#teamPart')||{}).innerHTML=`<div class="card teamcard">
    <div class="row"><div><div class="small">我的隊伍</div><b style="font-size:17px">${esc((S.group||{}).teamName||'我的隊伍')}</b></div><span class="chip">代碼 <b>${esc(S.code)}</b></span></div>
    <div class="mchips">${S.members.map(m=>`<span class="mchip">${esc(who(m.id))}</span>`).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" data-act="copy">分享邀請</button>${IN_APP||STANDALONE?'':'<button class="btn sm ghost" data-act="linkMake">📱 把進度帶到手機 App</button>'}${u&&u.isAnonymous?'<button class="btn sm ghost" data-act="bind">綁定 Google 保存進度</button>':''}</div>
    ${S.mode==='demo'?'<div class="banner" style="margin-top:8px">示範模式：資料只存在這個畫面。</div>':''}
    <details class="tmore"><summary class="small">更多</summary>
      ${u&&!u.isAnonymous?`<div class="small" style="margin:6px 0">已綁定 Google：${esc(u.email||'')}</div>`:''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn sm ghost" data-act="leave">離開隊伍</button>${S.isAdmin?'':'<button class="btn sm ghost" data-act="adminLogin">管理員登入</button>'}</div>
    </details></div>`;
}

/* ---------- admin ---------- */
async function loadAdmin(){
  $('#aStamp').textContent='載入中…';
  const timer=setTimeout(()=>{if(!S.A)$('#aStamp').textContent='資料暫時連不上，請稍後按「重新整理」'},10000);
  try{
    let groups=[];
    if(F){
      const mp=q=>q.docs.map(d=>({...d.data(),id:d.id}));
      const gs=await F.getDocs(F.collection(F.db,'groups'));
      groups=await Promise.all(gs.docs.map(async g=>{
        const c=g.id,col=n=>F.collection(F.db,'groups',c,n);
        const [dogs,members,sightings,clears]=await Promise.all([F.getDocs(col('dogs')),F.getDocs(col('members')),F.getDocs(F.query(col('sightings'),F.orderBy('t','desc'),F.limit(300))),F.getDocs(col('clears'))]);
        return {code:c,info:g.data()||{},dogs:mp(dogs),members:mp(members),sightings:mp(sightings),clears:mp(clears)};
      }));
      if(TRAIL&&!S.repFilled){S.repFilled=true;backfillReports(groups).catch(e=>console.warn('backfill',e))}
      if(TRAIL)setTimeout(()=>seedCatalog(),2500);
    }else{
      groups=Object.entries(mem).filter(([k])=>k!=='$g').map(([c,g])=>({code:c,info:g.info,...Object.fromEntries(['dogs','members','sightings','clears'].map(n=>[n,Object.entries(g[n]).map(([id,v])=>({...v,id}))]))})).map(g=>({...g,sightings:g.sightings.sort((a,b)=>b.t-a.t)}));
    }
    let users=[];
    if(F){try{users=(await F.getDocs(F.collection(F.db,'users'))).docs.map(d=>({...d.data(),id:d.id}))}catch(e){console.warn(e)}}
    for(const u of users)if(u.nick)S.names[u.id]=String(u.nick);
    S.A={groups,users,at:now()};clearTimeout(timer);
    for(const g of groups)for(const m of g.members)if(m.name)S.names[m.id]=String(m.name);
    renderAdmin();
  }catch(e){clearTimeout(timer);console.warn(e);$('#aStamp').textContent='載入失敗：'+(e&&e.code||'錯誤')+'（需要管理員權限）'}
}
const name=id=>id===S.uid?'你':(S.names[id]||'使用者 '+String(id).slice(-4));
function adminPoints(){
  const pts=[];
  if(TRAIL){
    // 足跡版：列出狗狗圖鑑裡的狗，位置用「最後一次被辨識到的有效回報」；示範狗不列
    const all=S.A.groups.flatMap(g=>g.sightings.map(x=>({...x,g})));
    for(const d of (S.catalog||[])){
      const ss=all.filter(x=>x.dogId===d.id&&x.valid&&x.lat!=null).sort((a,b)=>b.t-a.t),x=ss[0];
      if(x)pts.push({lat:+x.lat,lng:+x.lng,t:x.t,src:'photo',dog:{...d,features:d.looks},key:'cat:'+d.id,g:x.g,n:ss.length,thumbs:ss.filter(y=>y.thumb).slice(0,8).map(y=>y.thumb)});
    }
    return pts;
  }
  for(const g of S.A.groups)for(const d of g.dogs){const p=dogPos(d,g.sightings);if(p)pts.push({...p,dog:d,key:g.code+':'+d.id,g})}
  return pts;
}
function renderAdmin(){
  document.querySelectorAll('#atabs button').forEach(b=>b.classList.toggle('on',b.dataset.at===S.aTab));
  for(const k of ['reports','incidents','survey','map','usage','missions','sos','classify','catalog'])$('#a-'+k).hidden=k!==S.aTab;
  if(S.aTab==='classify'&&S.A)renderClassify();
  if(S.aTab==='sos'&&!document.activeElement.closest('#sosEdit'))renderSosEdit();
  $('#mEvOnly').hidden=$('#mKind').value!=='event';$('#mPhOnly').hidden=$('#mKind').value==='event';
  if(S.aTab==='missions')renderAdminMissions();
  if(!S.A)return;
  $('#aStamp').textContent=`資料時間 ${new Date(S.A.at).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'})} · ${S.A.groups.length} 支隊伍`;
  if(S.aTab==='map')renderAdminMap();
  if(S.aTab==='usage')renderUsage();
  if(S.aTab==='reports')renderReports();
  if(S.aTab==='catalog')renderCatalog();
  if(S.aTab==='survey')renderSurveyAdmin();
  if(S.aTab==='incidents'){renderIncidents();if(!S.incAll)loadIncidents()}
}
function renderAdminMap(){
  const selDog=TRAIL&&S.aSel&&S.aSel.startsWith('cat:')?S.aSel.slice(4):null;
  let heat=TRAIL?trailPts(S.A.groups.flatMap(g=>g.sightings.map(x=>({...x,gcode:g.code}))),true):null;
  if(heat&&selDog)heat=heat.filter(x=>x.dogId===selDog&&x.valid);
  const pts=adminPoints().sort((a,b)=>a.t-b.t);
  if(heat)drawTrail($('#amap'),heat);else drawMap($('#amap'),pts,false);
  $('#aDogsH').textContent=TRAIL?`圖鑑狗狗最後出沒（${pts.length} 隻）`:'全部動物';
  $('#aDogs').innerHTML=pts.length?pts.map(p=>{const old=p.src!=='tracker'&&now()-p.t>24*H,c=p.src==='tracker'?'var(--sky)':old?'var(--off)':'var(--co)';
    return `<button class="card dog ${S.aSel===p.key?'sel':''}" data-asel="${esc(p.key)}"><span class="av" style="background:${c}">${esc((p.dog.name||'?').slice(0,1))}</span><span class="t"><span class="n">${esc(p.dog.name)}</span><span class="tag">${esc(p.g.info.teamName||p.g.code)}</span>${old?'<span class="tag bad">需要有人去看看</span>':''}<br><span class="small">${esc(srcText(p))}</span></span></button>`}).join(''):'<div class="card small">目前沒有任何狗狗資料。</div>';
  const p=pts.find(x=>x.key===S.aSel);
  const rangeChips=heat?`<div class="trange">${Object.entries(TRANGE).map(([k,[l]])=>`<button class="mbtn ${(S.trange||'d7')===k?'on':''}" data-trange="${k}">${l}</button>`).join('')}</div>${selDog?`<div class="small" style="margin:4px 0"><b>只顯示「${esc((pts.find(x=>x.key===S.aSel)||{dog:{name:''}}).dog.name)}」的足跡（${heat.length} 筆）</b> <button class="btn sm ghost" data-act="aSelClear">顯示所有狗狗</button></div>`:''}<div class="small">${selDog?'這隻狗被回報過的地點':'所有隊伍的回報照片（'+heat.length+' 筆）'}。紅色小圈是回報地點，今天回報越多顏色越深。</div>`:'';
  $('#aDetail').innerHTML=rangeChips+(p?`<div class="card"><div class="row"><h3 style="font-size:22px">${esc(p.dog.name)}</h3><a class="small" href="${gmap(p.lat,p.lng)}" target="_blank" rel="noopener">在 Google 地圖開啟</a></div>
    <div>${esc(srcText(p))} · 隊伍：${esc(p.g.info.teamName||'')}（${esc(p.g.code)}）</div>${p.dog.features?`<div class="small">特徵：${esc(p.dog.features)}</div>`:''}
    <div class="small">座標 ${(+p.lat).toFixed(5)}, ${(+p.lng).toFixed(5)}${p.dog.tracker?' · 定位器 '+esc(p.dog.tracker.id)+(p.tr&&p.tr.online?' 在線':' 斷線'):''}</div>
    <div class="thumbs">${(p.thumbs?p.thumbs.map(t=>({thumb:t})):p.g.sightings.filter(s=>s.valid&&s.dogId===p.dog.id&&s.thumb).slice(0,8)).map(s=>`<img src="${esc(s.thumb)}" alt="">`).join('')}</div></div>`:'');
}
function renderUsage(){
  const wk=now()-7*24*H,G=S.A.groups,users={};
  for(const g of G){
    for(const m of g.members)users[m.id]={id:m.id,code:g.code,team:g.info.teamName||g.code,joined:m.joinedAt,rep:0,rep7:0,val:0,last:m.joinedAt||0};
    for(const s of g.sightings){const u=users[s.uid]||(users[s.uid]={id:s.uid,code:g.code,team:g.info.teamName||g.code,rep:0,rep7:0,val:0,last:0});u.rep++;if(s.t>wk)u.rep7++;if(s.valid)u.val++;u.last=Math.max(u.last||0,s.t)}
  }
  for(const a of (S.A.users||[])){const g=G.find(x=>x.code===a.code);const u=users[a.id]||(users[a.id]={id:a.id,code:g?g.code:null,team:g?(g.info.teamName||g.code):'（未加入隊伍）',rep:0,rep7:0,val:0,last:0});u.last=Math.max(u.last||0,+a.t||0);u.google=!!a.google}
  for(const sg of S.signups){const u=users[sg.id];if(!u)continue;const v=Object.values(sg.m||{});u.sign=v.length;u.att=v.filter(x=>x.attended).length}
  const U2=Object.values(users),allS=G.flatMap(g=>g.sightings),s7=allS.filter(s=>s.t>wk);
  const act7=new Set(s7.map(s=>s.uid)).size,vr=allS.length?Math.round(allS.filter(s=>s.valid).length/allS.length*100):0;
  const teams=G.map(g=>{const s7g=g.sightings.filter(s=>s.t>wk);return {g,mem:g.members.length,r7:s7g.length,rt:g.sightings.length,a7:new Set(s7g.map(s=>s.uid)).size,last:Math.max(g.info.createdAt||0,...g.sightings.map(s=>s.t)),cl:Math.max(0,...g.clears.map(c=>+c.stage||0)),xp:g.sightings.filter(s=>s.valid).reduce((a,s)=>a+(+s.xp||0),0)}}).sort((a,b)=>b.r7-a.r7||b.rt-a.rt);
  $('#a-usage').innerHTML=usageAnalytics()+`<h2>隊伍與回報</h2><div class="kpis">
    <div class="stat"><b>${G.length}</b><span class="small">隊伍</span></div><div class="stat"><b>${U2.length}</b><span class="small">使用者</span></div>
    <div class="stat"><b>${act7}</b><span class="small">7 日活躍</span></div><div class="stat"><b>${s7.length}</b><span class="small">7 日回報</span></div>
    <div class="stat"><b>${vr}%</b><span class="small">回報有效率</span></div><div class="stat"><b>${G.reduce((a,g)=>a+g.dogs.length,0)}</b><span class="small">登記動物</span></div></div>
  <h2>隊伍</h2><div class="card" style="padding:6px 10px"><table class="stack"><thead><tr><th>隊伍</th><th>代碼</th><th class="n">隊員</th><th class="n">7日活躍</th><th class="n">7日回報</th><th class="n">總回報</th><th class="n">基地等級</th><th>最後回報</th><th></th></tr></thead><tbody>
  ${teams.map(t=>`<tr><td data-l="隊伍"><b>${esc(t.g.info.teamName||'（未命名）')}</b></td><td data-l="代碼">${esc(t.g.code)}</td><td class="n" data-l="隊員">${t.mem}</td><td class="n" data-l="7日活躍">${t.a7}</td><td class="n" data-l="7日回報">${t.r7}</td><td class="n" data-l="總回報">${t.rt}</td><td class="n" data-l="基地等級">${Math.floor(t.xp/100)+1}</td><td data-l="最後回報">${esc(ago(t.last))}</td><td data-l=""><button class="btn sm ghost bad" data-act="delTeam" data-code="${esc(t.g.code)}">刪除隊伍</button></td></tr>`).join('')||'<tr><td colspan="9" class="small">還沒有隊伍</td></tr>'}</tbody></table></div>
  <h2>使用者</h2><div class="card" style="padding:6px 10px"><table class="stack"><thead><tr><th>使用者</th><th>隊伍</th><th class="n">總回報</th><th class="n">7日回報</th><th class="n">有效率</th><th class="n">活動報名/出席</th><th>最後回報</th><th></th></tr></thead><tbody>
  ${U2.sort((a,b)=>(b.last||0)-(a.last||0)).map(u=>`<tr><td data-l="使用者"><b>${esc(name(u.id))}</b></td><td data-l="隊伍">${esc(u.team)}</td><td class="n" data-l="總回報">${u.rep}</td><td class="n" data-l="7日回報">${u.rep7}</td><td class="n" data-l="有效率">${u.rep?Math.round(u.val/u.rep*100)+'%':'—'}</td><td class="n" data-l="報名/出席">${u.sign||0}/${u.att||0}</td><td data-l="最後回報">${esc(ago(u.last))}</td><td data-l="">${u.id===S.uid?'<span class="small">（你）</span>':`<button class="btn sm ghost bad" data-act="delUser" data-uid="${esc(u.id)}" data-code="${esc(u.code||'')}">刪除使用者</button>`}</td></tr>`).join('')||'<tr><td colspan="8" class="small">還沒有使用者</td></tr>'}</tbody></table></div>
  <p class="small">回報數以每隊最近 300 筆計算。刪除隊伍會一併刪除該隊的狗狗、回報照片與遊戲進度；刪除使用者會把他移出隊伍並清除報名紀錄（他過去的回報照片會保留，狗狗位置不受影響）。</p>`;
}
async function delDocs(refs){
  let fail=null;
  for(let i=0;i<refs.length;i+=10){
    await Promise.all(refs.slice(i,i+10).map(r=>F.deleteDoc(r).catch(e=>{console.warn('delete',r.path,e);fail=fail||e})));
  }
  if(fail)throw fail;
}
// 舊回報補進共享位置（只含位置和時間）
async function backfillReports(groups){
  const have=new Map((await F.getDocs(F.collection(F.db,'reports'))).docs.map(d=>[d.id,d.data()]));let n=0;
  for(const g of groups)for(const x of g.sightings){const h=have.get(x.id);if(x.lat==null||(h&&(h.thumb||!x.thumb)&&(h.dog||null)===(x.dogId||null)))continue;
    if(h)await F.updateDoc(F.doc(F.db,'reports',x.id),{thumb:x.thumb||h.thumb||null,dog:x.dogId||null});
    else await F.setDoc(F.doc(F.db,'reports',x.id),{lat:x.lat,lng:x.lng,when:x.shotAt||x.t,t:x.t,uid:x.uid,code:g.code,valid:ok(x),thumb:x.thumb||null,dog:x.dogId||null,locSrc:x.locSrc||null});n++}
  if(n)toast('已把 '+n+' 筆舊回報加入共享地圖');
}
async function delTeam(code,step=()=>{}){
  if(F){
    step('讀取資料…');const refs=[];
    for(const col of ['dogs','sightings','photos','upgrades','clears','walks','crafts']){
      try{(await F.getDocs(F.collection(F.db,'groups',code,col))).docs.forEach(d=>refs.push(d.ref))}catch(e){console.warn(col,e)}
    }
    for(const gc of ['bonuses','reports'])try{(await F.getDocs(F.query(F.collection(F.db,gc),F.where('code','==',code)))).docs.forEach(d=>refs.push(d.ref))}catch(e){console.warn(gc,e)}
    step('刪除 '+refs.length+' 筆資料…');await delDocs(refs);
    step('更新隊員…');for(const u of (S.A.users||[]).filter(u=>u.code===code))await F.updateDoc(F.doc(F.db,'users',u.id),{code:null}).catch(()=>{});
    const mem=[];try{(await F.getDocs(F.collection(F.db,'groups',code,'members'))).docs.forEach(d=>mem.push(d.ref))}catch(e){console.warn('members',e)}
    await delDocs(mem);
    step('刪除隊伍…');await F.deleteDoc(F.doc(F.db,'groups',code));
  }else delete mem[code];
}
async function delUser(uid,code){
  if(F){
    if(code)await F.deleteDoc(F.doc(F.db,'groups',code,'members',uid));
    await F.deleteDoc(F.doc(F.db,'users',uid));
    await F.deleteDoc(F.doc(F.db,'signups',uid));
  }else{if(code&&mem[code])delete mem[code].members[uid];delete mem.$g.signups[uid];gCb&&gCb()}
}
async function confirmDel(btn,label,fn){
  if(!window.confirm('確定要刪除'+label+'嗎？\n刪除後無法復原。'))return;
  btn.disabled=true;btn.textContent='刪除中…';toast('正在刪除'+label+'…',20000);
  const timer=setTimeout(()=>toast('刪除花比較久，請確認網路連線…',20000),15000);
  try{await fn(m=>{btn.textContent=m});clearTimeout(timer);toast('✅ 已刪除'+label);loadAdmin()}
  catch(e){clearTimeout(timer);console.error(e);btn.disabled=false;btn.textContent='刪除失敗，再試一次';toast('刪除失敗：'+((e&&(e.code||e.message))||'未知錯誤'),10000)}
}
/* ---------- 後測問卷：管理員在後台開啟，所有玩家打開 App 時會看到；結果可匯出 CSV ---------- */
const SURVEY_DEFAULT={id:'post2',active:false,title:'浪浪雷達使用後問卷',intro:'謝謝你這段時間幫忙記錄校園狗狗！花 2～3 分鐘告訴我們你的使用感受，資料只用於改善 App 與研究。',
  questions:[
    {id:'q1',type:'single',text:'你有成功因為這個應用程式避開狗狗嗎？',opts:['有，好幾次','有，一兩次','沒有','沒遇過需要避開的情況'],req:true},
    {id:'q2',type:'scale',text:'你在規劃路線前打開應用程式的意願多高？',lo:'非常低',hi:'非常高',req:true},
    {id:'q3',type:'single',text:'你的回報頻率',opts:['幾乎每天','一週幾次','一週一次','很少','沒有回報過'],req:true},
    {id:'q4',type:'single',text:'你對這個應用程式的使用頻率',opts:['幾乎每天','一週幾次','一週一次','很少打開'],req:true},
    {id:'q5',type:'multi',text:'你比較常使用哪些功能？（可複選）',opts:['拍照回報','看狗狗足跡地圖','所有人的回報列表','離最近的狗狗','散步','狗狗通報','緊急電話']},
    {id:'q6',type:'text',text:'使用時最麻煩、最卡的地方是什麼？'},
    {id:'q7',type:'text',text:'你希望浪浪雷達增加或改變什麼？'},
    {id:'q9',type:'single',text:'願意接受 20～30 分鐘的訪談，分享更多使用經驗嗎？',opts:['願意','不願意'],req:true},
    {id:'q10',type:'text',text:'願意訪談的話，請留下聯絡方式（LINE ID、電話或 Email）',showIf:{q:'q9',v:'願意'}}
  ]};
function surveyCfg(){
  const c=S.survey&&S.survey.questions?S.survey:null;
  // 舊版預設題目（post1）還沒改過的話，自動換成新題目
  if(c&&c.id==='post1'&&c.questions[0]&&c.questions[0].text==='整體來說，你對浪浪雷達滿意嗎？'){const n={...c,id:'post2',questions:SURVEY_DEFAULT.questions};S.survey=n;if(S.isAdmin&&F)write(()=>gstore.put('config','survey',{...n,t:now()}));return n}
  return c}
function surveyDone(){const c=surveyCfg();return !!(c&&(ls.get('lr_survey_'+c.id)||(S.mySurvey&&S.mySurvey.sid===c.id)))}
function surveyBanner(){
  const c=surveyCfg(),box=$('#surveyBanner');if(!box)return;
  const show=!!(c&&c.active&&S.code&&!S.admin&&!surveyDone()&&ls.get('lr_survey_skip')!==c.id);
  box.hidden=!show;if(show)box.innerHTML=`<div><b>📝 ${esc(c.title)}</b><div class="small">大約 2～3 分鐘，幫我們把浪浪雷達做得更好</div></div><div style="display:flex;gap:6px"><button class="btn sm co" data-act="surveyOpen">填寫</button><button class="btn sm ghost" data-act="surveySkip">稍後</button></div>`;
}
async function loadMySurvey(){
  const c=surveyCfg();if(!c||!F||!S.uid)return;
  try{const d=await F.getDoc(F.doc(F.db,'surveyResponses',c.id+'_'+S.uid));if(d.exists()){S.mySurvey={sid:c.id,...d.data()};ls.set('lr_survey_'+c.id,'1')}}catch(e){}
  surveyBanner();
}
function surveyQHTML(q,ans){
  const v=ans[q.id],req=q.req?' <span style="color:#d33">*</span>':'';
  let body='';
  if(q.type==='scale')body=`<div class="sv-scale">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="${q.id}" value="${n}" ${String(v)===String(n)?'checked':''}><span>${n}</span></label>`).join('')}</div><div class="sv-ends small"><span>${esc(q.lo||'')}</span><span>${esc(q.hi||'')}</span></div>`;
  else if(q.type==='single')body=`<div class="incchips">${(q.opts||[]).map(o=>`<label class="chip"><input type="radio" name="${q.id}" value="${esc(o)}" ${v===o?'checked':''}>${esc(o)}</label>`).join('')}</div>`;
  else if(q.type==='multi')body=`<div class="incchips">${(q.opts||[]).map(o=>`<label class="chip"><input type="checkbox" name="${q.id}" value="${esc(o)}" ${(v||[]).includes(o)?'checked':''}>${esc(o)}</label>`).join('')}</div>`;
  else body=`<textarea name="${q.id}" rows="3" maxlength="600">${esc(v||'')}</textarea>`;
  return `<div class="sv-q" data-q="${q.id}" ${q.showIf?`data-showif="${esc(q.showIf.q)}|${esc(q.showIf.v)}"`:''}><div class="sv-t">${esc(q.text)}${req}</div>${body}</div>`;
}
function surveyCollect(b,c){
  const ans={};for(const q of c.questions){
    if(q.type==='multi')ans[q.id]=[...b.querySelectorAll(`[name="${q.id}"]:checked`)].map(x=>x.value);
    else if(q.type==='text'){const t=b.querySelector(`[name="${q.id}"]`);ans[q.id]=t?t.value.trim().slice(0,600):''}
    else{const x=b.querySelector(`[name="${q.id}"]:checked`);ans[q.id]=x?(q.type==='scale'?+x.value:x.value):null}}
  return ans;
}
function surveyVisible(q,ans){return !q.showIf||ans[q.showIf.q]===q.showIf.v}
function surveyLink(c,uid){return String(c.formUrl||'').replace(/UID(?=&|$)/,encodeURIComponent(uid||''))}
function openSurvey(){
  const c=surveyCfg();if(!c){toast('目前沒有問卷');return}
  if(c.formUrl){const u=surveyLink(c,S.uid);ls.set('lr_survey_'+c.id,'1');trkAct('survey');surveyBanner();const w=window.open(u,'_blank','noopener');if(!w)location.href=u;return}
  if(surveyDone()){toast('你已經填過這份問卷了，謝謝你！ 🙏');return}
  const b=document.createElement('div');b.className='sheet';b.id='surveySheet';
  b.innerHTML=`<div class="sheetbox svform"><button class="sheetx" data-act="surveyClose" aria-label="關閉">✕</button><h3 style="font-size:20px;margin:0 0 4px">📝 ${esc(c.title)}</h3><div class="small">${esc(c.intro||'')}</div>
  ${c.questions.map(q=>surveyQHTML(q,{})).join('')}<div class="small" style="margin-top:8px">你的回答只有管理員看得到。</div>
  <button class="btn co" style="width:100%;margin-top:12px" data-act="surveySend">送出問卷</button></div>`;
  const upd=()=>{const a=surveyCollect(b,c);b.querySelectorAll('[data-showif]').forEach(el=>{const [qq,vv]=el.dataset.showif.split('|');el.hidden=a[qq]!==vv})};
  b.addEventListener('change',upd);b.addEventListener('click',e=>{if(e.target===b)b.remove()});document.body.append(b);upd();
}
async function sendSurvey(btn){
  const c=surveyCfg(),b=$('#surveySheet');if(!c||!b)return;
  const ans=surveyCollect(b,c);
  const miss=c.questions.find(q=>q.req&&surveyVisible(q,ans)&&(ans[q.id]==null||ans[q.id]===''||(Array.isArray(ans[q.id])&&!ans[q.id].length)));
  if(miss){toast('還有必填題沒回答：'+miss.text.slice(0,20));const el=b.querySelector(`[data-q="${miss.id}"]`);if(el)el.scrollIntoView({behavior:'smooth',block:'center'});return}
  for(const q of c.questions)if(!surveyVisible(q,ans))delete ans[q.id];
  btn.disabled=true;btn.textContent='送出中…';
  const doc={sid:c.id,uid:S.uid,code:S.code||null,nick:S.nick||'',answers:ans,t:now(),plat:IN_APP?'app':(STANDALONE?'pwa':'web'),trail:TRAIL};
  if(await write(()=>gstore.put('surveyResponses',c.id+'_'+S.uid,doc))){S.mySurvey=doc;ls.set('lr_survey_'+c.id,'1');b.remove();surveyBanner();trkAct('survey');toast('謝謝你填問卷！ 🐾',5000)}
  else{btn.disabled=false;btn.textContent='送出問卷'}
}
// 後台：問卷設定與結果
async function loadSurveyResults(){
  const c=surveyCfg()||SURVEY_DEFAULT;
  if(F)try{const d=await F.getDoc(F.doc(F.db,'config','surveyMail'));S.svMail=d.exists()?d.data():null}catch(e){}
  try{S.svRes=F?(await F.getDocs(F.query(F.collection(F.db,'surveyResponses'),F.where('sid','==',c.id)))).docs.map(d=>d.data()):Object.values(mem.$g.surveyResponses||{}).filter(x=>x.sid===c.id)}catch(e){console.warn('survey',e);S.svRes=[]}
  if(S.aTab==='survey')renderSurveyAdmin();
}
function renderSurveyAdmin(){
  const c=surveyCfg()||SURVEY_DEFAULT,R=S.svRes;
  if(!R){$('#a-survey').innerHTML='<div class="card small">讀取中…</div>';setTimeout(loadSurveyResults,0);return}
  $('#a-survey').innerHTML=`<div class="card"><div class="row"><h3 style="font-size:20px;margin:0">後測問卷（Google 表單）</h3><span class="tag" style="background:${c.active?'#22a06b':'#9aa1a8'};color:#fff">${c.active?'開放填寫中':'未開放'}</span></div>
   <label class="f">Google 表單「預先填入」連結</label>
   <input id="svUrl" value="${esc(c.formUrl||'')}" placeholder="https://docs.google.com/forms/d/e/…/viewform?usp=pp_url&entry.123=UID" style="width:100%;box-sizing:border-box">
   <div class="small" style="margin:4px 0">連結最後的 <b>UID</b> 會自動換成每個人的使用者代號，這樣 Google 表單的回答就能對回後台的使用紀錄。沒有 UID 也可以，只是對不回去。</div>
   <button class="btn sm ghost" data-act="svUrlSave">儲存連結</button>
   ${c.formUrl?`<a class="btn sm ghost" href="${esc(surveyLink(c,'test'))}" target="_blank" rel="noopener">試開一次</a>`:''}
   <hr style="border:0;border-top:1px solid var(--line);margin:12px 0">
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm ${c.active?'ghost':'co'}" data-act="svToggle" ${c.formUrl?'':'disabled'}>${c.active?'暫停問卷':'開放問卷給所有人'}</button></div>
   <div class="small" style="margin:6px 0">開放後，所有人打開 App 會在相機上方看到「📝 填寫」，點了就開 Google 表單。也可以把這個網址傳到 LINE 群組：<b>stray-radar.github.io/trail/#survey</b></div>
   <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-act="svMail" ${c.mail===false?'':'checked'}> 開放時自動寄 Gmail 通知給用 Google 登入過的人（每人一次）</label>
   ${S.svMail&&S.svMail.sid===c.id?`<div class="small">📧 已寄出 ${S.svMail.ok||0} 封${S.svMail.fail?`、失敗 ${S.svMail.fail} 封`:''} · 最後一次 ${esc(fmtShot(S.svMail.last))}</div>`:(c.active&&c.mail!==false?'<div class="small">📧 等待寄信（開放後 15 分鐘內）</div>':'')}
   <div style="margin-top:10px"><button class="btn sm ghost" data-act="svCsvUse">⬇️ 下載使用紀錄 CSV（用使用者代號對 Google 表單）</button></div></div>`;
}
function surveyCSVUse(){
  const U={};for(const x of (S.sess||[]).filter(x=>!x.admin)){const u=U[x.uid]||(U[x.uid]={opens:0,dur:0,map:0,rep:0,last:0});u.opens++;u.dur+=x.dur||0;u.map+=((x.secs||{}).map||0)+((x.secs||{}).list||0);u.rep+=(x.secs||{}).report||0;u.last=Math.max(u.last,x.last||x.start||0)}
  const ids=new Set([...Object.keys(U),...(S.A?S.A.groups.flatMap(g=>g.members.map(m=>m.id)):[])]);
  const team=uid=>{const g=S.A&&S.A.groups.find(g=>g.members.some(m=>m.id===uid));return g?(g.info.teamName||g.code):''};
  const repN=uid=>S.A?S.A.groups.reduce((a,g)=>a+g.sightings.filter(s=>s.uid===uid).length,0):0;
  const cell=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const rows=[...ids].map(id=>{const u=U[id]||{};return [id,name(id),team(id),u.opens||0,u.dur||0,u.map||0,u.rep||0,repN(id),u.last?new Date(u.last).toLocaleString('zh-TW'):''].map(cell).join(',')});
  const blob=new Blob(['\ufeff'+['使用者代號,暱稱,隊伍,打開次數(30天),總停留秒數(30天),看地圖秒數,回報畫面秒數,回報總數,最後打開',...rows].join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`浪浪雷達使用紀錄_${new Date().toISOString().slice(0,10)}.csv`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function surveyCSV(){
  const c=surveyCfg()||SURVEY_DEFAULT,R=S.svRes||[],U={};
  for(const x of (S.sess||[]).filter(x=>!x.admin)){const u=U[x.uid]||(U[x.uid]={opens:0,dur:0,sub:0,map:0,rep:0});u.opens++;u.dur+=x.dur||0;u.sub+=(x.acts||{}).submit||0;u.map+=((x.secs||{}).map||0)+((x.secs||{}).list||0);u.rep+=(x.secs||{}).report||0}
  const repN=uid=>S.A?S.A.groups.reduce((a,g)=>a+g.sightings.filter(s=>s.uid===uid).length,0):'';
  const head=['使用者代號','暱稱','隊伍','填答時間','裝置',...c.questions.map(q=>q.text),'打開次數(30天)','總停留秒數(30天)','看地圖秒數','回報畫面秒數','回報總數'];
  const cell=v=>{v=Array.isArray(v)?v.join('、'):(v==null?'':String(v));return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const rows=R.map(r=>{const u=U[r.uid]||{};return [r.uid,r.nick||'',r.code||'',new Date(r.t).toLocaleString('zh-TW'),r.plat||'',...c.questions.map(q=>(r.answers||{})[q.id]),u.opens||0,u.dur||0,u.map||0,u.rep||0,repN(r.uid)].map(cell).join(',')});
  const blob=new Blob(['\ufeff'+[head.map(cell).join(','),...rows].join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`浪浪雷達問卷_${new Date().toISOString().slice(0,10)}.csv`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
function surveyEdit(){
  const c=JSON.parse(JSON.stringify(surveyCfg()||SURVEY_DEFAULT));
  const b=document.createElement('div');b.className='sheet';b.id='svEditSheet';
  const TY={scale:'1～5 分量表',single:'單選',multi:'複選',text:'簡答'};
  const qrow=(q,i)=>`<div class="card sv-ed" data-i="${i}"><div style="display:flex;gap:6px"><select data-k="type">${Object.entries(TY).map(([k,l])=>`<option value="${k}" ${q.type===k?'selected':''}>${l}</option>`).join('')}</select><label class="small"><input type="checkbox" data-k="req" ${q.req?'checked':''}> 必填</label><button class="btn sm ghost" data-act="svDelQ" style="margin-left:auto">刪除</button></div>
    <input data-k="text" value="${esc(q.text)}" placeholder="題目" style="width:100%;margin-top:6px">
    <textarea data-k="opts" rows="3" placeholder="選項（一行一個，單選／複選才需要）" style="width:100%;margin-top:6px">${esc((q.opts||[]).join('\n'))}</textarea></div>`;
  const draw=()=>{b.innerHTML=`<div class="sheetbox svform"><button class="sheetx" aria-label="關閉" data-act="svEditClose">✕</button><h3 style="margin:0 0 6px">編輯問卷</h3>
    <label class="f">標題</label><input id="svTitle" value="${esc(c.title)}" style="width:100%"><label class="f">說明</label><textarea id="svIntro" rows="2" style="width:100%">${esc(c.intro)}</textarea>
    <div class="small" style="margin:6px 0">⚠️ 已經有人填答後改題目，舊答案仍會保留；要做全新的一輪問卷，請按「另開新的一輪」。</div>
    ${c.questions.map(qrow).join('')}<button class="btn sm ghost" data-act="svAddQ">＋ 新增題目</button>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn co" style="flex:1" data-act="svSave">儲存</button><button class="btn ghost" data-act="svNewRound">另開新的一輪</button></div></div>`};
  const pull=()=>{c.title=$('#svTitle').value.trim()||c.title;c.intro=$('#svIntro').value.trim();b.querySelectorAll('.sv-ed').forEach(el=>{const q=c.questions[+el.dataset.i];q.type=el.querySelector('[data-k=type]').value;q.req=el.querySelector('[data-k=req]').checked;q.text=el.querySelector('[data-k=text]').value.trim();q.opts=el.querySelector('[data-k=opts]').value.split('\n').map(x=>x.trim()).filter(Boolean)})};
  b.addEventListener('click',async e=>{const t=e.target.closest('[data-act]');if(!t)return;const a=t.dataset.act;e.stopPropagation();
    if(a==='svEditClose'){b.remove();return}
    pull();
    if(a==='svDelQ'){c.questions.splice(+t.closest('.sv-ed').dataset.i,1);draw()}
    if(a==='svAddQ'){c.questions.push({id:'q'+Date.now().toString(36),type:'text',text:'新題目'});draw()}
    if(a==='svNewRound'){if(!confirm('另開新的一輪後，所有人都可以再填一次（舊的回覆會保留在舊的一輪）。確定嗎？'))return;c.id='r'+Date.now().toString(36);a2()}
    if(a==='svSave')a2();
    async function a2(){c.questions=c.questions.filter(q=>q.text);if(await write(()=>gstore.put('config','survey',{...c,t:now()}))){S.survey=c;S.svRes=null;b.remove();toast('問卷已儲存');renderSurveyAdmin()}}
  });
  draw();document.body.append(b);
}
/* ---------- 使用紀錄：打開多久、在看地圖還是在回報（不記位置） ---------- */
const TRK={id:null,start:0,last:0,secs:{},acts:{},dirty:false,hiddenAt:0,timer:null};
function trkBucket(){
  if(document.hidden||!S.code)return null;
  if(S.admin)return 'admin';
  if(S.view==='base')return 'base';if(S.view==='sos')return 'sos';
  if(S.draft)return 'report';
  if(TRAIL&&S.tview==='list')return 'list';
  const vis=el=>{if(!el||el.hidden)return 0;const r=el.getBoundingClientRect(),h=innerHeight;return Math.max(0,Math.min(r.bottom,h)-Math.max(r.top,0))/Math.max(1,Math.min(r.height,h))};
  const cam=vis($('#liveCam')),map=vis($('#mapfig'));
  return map>=.4&&map>=cam?'map':cam>=.3?'report':'other';
}
function trkNew(){TRK.id=newId();TRK.start=now();TRK.last=TRK.start;TRK.secs={};TRK.acts={};TRK.dirty=true;trkFlush()}
function trkStart(){
  if(TRK.timer||!S.uid)return;
  trkNew();
  TRK.timer=setInterval(()=>{const b=trkBucket();if(!b)return;TRK.secs[b]=(TRK.secs[b]||0)+5;TRK.last=now();TRK.dirty=true},5000);
  setInterval(()=>{if(!document.hidden)trkFlush()},60000);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){TRK.hiddenAt=now();trkFlush()}
    else if(TRK.hiddenAt&&now()-TRK.hiddenAt>30*60*1000)trkNew(); // 離開超過 30 分鐘再回來，算新的一次
  });
  addEventListener('pagehide',()=>trkFlush());
}
function trkAct(k){if(!TRK.id)return;TRK.acts[k]=(TRK.acts[k]||0)+1;TRK.last=now();TRK.dirty=true;if(k==='submit'||k==='incident')trkFlush()}
function trkFlush(){
  if(!TRK.id||!TRK.dirty||!S.uid)return;TRK.dirty=false;
  const dur=Object.values(TRK.secs).reduce((a,b)=>a+b,0);
  let plat='web';try{plat=IN_APP?'app':(matchMedia('(display-mode: standalone)').matches?'pwa':'web')}catch{}
  Promise.resolve(gstore.put('sessions',TRK.id,{uid:S.uid,code:S.code||null,nick:S.nick||'',start:TRK.start,last:TRK.last,dur,secs:TRK.secs,acts:TRK.acts,plat,admin:!!S.isAdmin,trail:TRAIL,v:APP_VER})).catch(e=>console.warn('session',e));
}
// 一次使用的類型：有回報／只看看／打開就走
function sessKind(x){const a=x.acts||{},sc=x.secs||{};
  if(a.submit||a.shot||a.upload||a.incident||a.walk)return 'use';
  if(a.join||(x.dur||0)>=15&&((sc.map||0)+(sc.list||0)+(sc.base||0)>=10||a.photo||a.list))return 'look';
  return 'bounce';}
const KIND={use:['有使用（拍照回報）','#ff5a36'],look:['只看看（瀏覽地圖）','#1f6bff'],bounce:['打開就走（不到 15 秒）','#9aa1a8']};
const fmtSec=sec=>{sec=Math.round(sec||0);if(sec<60)return sec+' 秒';const m=Math.round(sec/60);return m<60?m+' 分':Math.floor(m/60)+' 時 '+(m%60)+' 分'};
// 折線圖（SVG，不用額外套件）
function lineChart(labels,series,unit){
  const W=640,H=220,P={l:34,r:10,t:12,b:28},n=labels.length,max=Math.max(1,...series.flatMap(s=>s.values));
  const nice=max<=4?4:max<=8?8:Math.ceil(max/4)*4,x=i=>P.l+(n<=1?0:i*(W-P.l-P.r)/(n-1)),y=v=>H-P.b-(v/nice)*(H-P.t-P.b);
  const grid=[0,.25,.5,.75,1].map(f=>`<line x1="${P.l}" x2="${W-P.r}" y1="${y(nice*f)}" y2="${y(nice*f)}" stroke="#e6e9e6"/><text x="${P.l-6}" y="${y(nice*f)+4}" text-anchor="end" font-size="11" fill="#6b7770">${Math.round(nice*f*10)/10}</text>`).join('');
  const step=Math.ceil(n/7),xl=labels.map((l,i)=>i%step===0||i===n-1?`<text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="#6b7770">${esc(l)}</text>`:'').join('');
  const lines=series.map(s=>`<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" points="${s.values.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`+s.values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${v?3.2:2}" fill="${s.color}"><title>${esc(labels[i])} ${esc(s.name)}：${v}${unit||''}</title></circle>`).join('')).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="lchart" role="img">${grid}${xl}${lines}</svg><div class="lleg">${series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}
async function loadSessions(){
  const since=now()-31*24*H;
  try{S.sess=F?(await F.getDocs(F.query(F.collection(F.db,'sessions'),F.where('start','>=',since),F.orderBy('start','desc'),F.limit(5000)))).docs.map(d=>({...d.data(),id:d.id})):Object.entries(mem.$g.sessions||{}).map(([id,v])=>({...v,id}))}
  catch(e){console.warn('sessions',e);S.sess=[]}
  if(S.aTab==='usage')renderUsage();
}
// 開始記錄使用紀錄以前（12/12 起）的推估：用回報時間和加入隊伍時間反推「哪天有打開、有沒有回報」
// 只推得出「有使用」那幾次；當時只看看或停留多久沒有留下資料
const EST_FROM=new Date(2026,11,12).getTime();
function estSessions(){
  if(!S.A)return [];
  const real=(S.sess||[]).filter(x=>!x.est),until=real.length?Math.min(...real.map(x=>x.start)):now();
  const out=[],byU={};
  for(const g of S.A.groups){
    for(const s of g.sightings){const t=s.t||0;if(t<EST_FROM||t>=until)continue;(byU[s.uid]=byU[s.uid]||[]).push(t)}
    for(const m of g.members){const t=m.joinedAt||0;if(t>=EST_FROM&&t<until)out.push({uid:m.id,start:t,last:t,dur:0,secs:{},acts:{join:1},est:true})}
  }
  for(const [uid,ts] of Object.entries(byU)){ts.sort((a,b)=>a-b);let cur=null;
    for(const t of ts){if(cur&&t-cur.last<=30*60*1000){cur.last=t;cur.acts.submit++}else{cur={uid,start:t,last:t,dur:0,secs:{},acts:{submit:1},est:true};out.push(cur)}}}
  // 加入隊伍那次如果同時有回報，就不重複算
  return out.filter((x,i)=>!(x.acts.join&&out.some((y,j)=>j!==i&&y.uid===x.uid&&y.acts.submit&&Math.abs(y.start-x.start)<30*60*1000)));
}
function usageAnalytics(){
  if(!S.sess){if(!S.sessLoading){S.sessLoading=true;setTimeout(()=>loadSessions().finally(()=>S.sessLoading=false),0)}return '<div class="card small">讀取使用紀錄中…</div>'}
  const day0=new Date();day0.setHours(0,0,0,0);
  const days=S.uDays==='est'?Math.max(1,Math.round((day0.getTime()-EST_FROM)/(24*H))+1):(S.uDays||14);
  const ALL=S.sess.filter(x=>!x.admin).concat(estSessions());
  const D0=day0.getTime()-(days-1)*24*H,ss=ALL.filter(x=>x.start>=D0),realSS=ss.filter(x=>!x.est);
  const dayIdx=t=>Math.floor((t-D0)/(24*H));
  const labels=[...Array(days)].map((_,i)=>{const d=new Date(D0+i*24*H);return (d.getMonth()+1)+'/'+d.getDate()});
  const sel=S.uSel&&ALL.some(x=>x.uid===S.uSel)?S.uSel:null;
  let chart;
  if(sel){
    const mine=ss.filter(x=>x.uid===sel),mapM=Array(days).fill(0),repM=Array(days).fill(0),opens=Array(days).fill(0);
    for(const x of mine){const i=dayIdx(x.start);if(i<0||i>=days)continue;opens[i]++;mapM[i]+=((x.secs||{}).map||0)+((x.secs||{}).list||0);repM[i]+=(x.secs||{}).report||0}
    chart=`<div class="row"><b>${esc(name(sel))} 每天的使用情形</b><button class="btn sm ghost" data-usel="">看全部人</button></div>`+lineChart(labels,[{name:'看地圖／列表（分鐘）',color:'#1f6bff',values:mapM.map(v=>Math.round(v/6)/10)},{name:'拍照回報（分鐘）',color:'#ff5a36',values:repM.map(v=>Math.round(v/6)/10)},{name:'打開次數',color:'#9aa1a8',values:opens}],'');
  }else{
    const per={use:Array(days).fill(0),look:Array(days).fill(0),bounce:Array(days).fill(0)};
    for(let i=0;i<days;i++){const byU={};for(const x of ss){if(dayIdx(x.start)!==i)continue;const k=sessKind(x),o=byU[x.uid];if(!o||k==='use'||(k==='look'&&o==='bounce'))byU[x.uid]=k}for(const k of Object.values(byU))per[k][i]++}
    chart=`<b>每天有多少人打開（依當天最積極的一次分類）</b>`+lineChart(labels,Object.entries(KIND).map(([k,[n,c]])=>({name:n,color:c,values:per[k]})),' 人');
  }
  const U={};for(const x of ALL.filter(x=>x.start>=Math.min(D0,now()-30*24*H))){const u=U[x.uid]||(U[x.uid]={uid:x.uid,opens:0,useN:0,lookN:0,bounceN:0,lastOpen:0,lastUse:0,dur:0,lastDur:0,map:0,rep:0,sub:0});
    const k=sessKind(x);u.opens++;u[k+'N']++;if(x.start>u.lastOpen){u.lastOpen=x.start;u.lastDur=x.dur||0}if(k==='use')u.lastUse=Math.max(u.lastUse,x.last||x.start);
    u.dur+=x.dur||0;u.map+=((x.secs||{}).map||0)+((x.secs||{}).list||0);u.rep+=(x.secs||{}).report||0;u.sub+=(x.acts||{}).submit||0}
  const UL=Object.values(U).sort((a,b)=>b.lastOpen-a.lastOpen);
  const tot=ss.length,cnt=k=>ss.filter(x=>sessKind(x)===k).length,pc=k=>tot?Math.round(cnt(k)/tot*100):0;
  const type=u=>u.useN?'use':u.lookN?'look':'bounce';
  return `<div class="card"><div class="row"><h3 style="font-size:20px;margin:0">使用分析</h3><div class="trange" style="margin:0">${[7,14,30].map(d=>`<button class="mbtn ${S.uDays===d||(!S.uDays&&d===14)?'on':''}" data-udays="${d}">${d} 天</button>`).join('')}<button class="mbtn ${S.uDays==='est'?'on':''}" data-udays="est">12/12 起</button><button class="mbtn" data-act="uReload">重新整理</button></div></div>
  <div class="kpis" style="margin-top:8px"><div class="stat"><b>${tot}</b><span class="small">${days} 天打開次數</span></div><div class="stat"><b>${new Set(ss.map(x=>x.uid)).size}</b><span class="small">打開過的人</span></div>
  <div class="stat"><b style="color:${KIND.use[1]}">${pc('use')}%</b><span class="small">有使用</span></div><div class="stat"><b style="color:${KIND.look[1]}">${pc('look')}%</b><span class="small">只看看</span></div><div class="stat"><b style="color:${KIND.bounce[1]}">${pc('bounce')}%</b><span class="small">打開就走</span></div>
  <div class="stat"><b>${realSS.length?fmtSec(realSS.reduce((a,x)=>a+(x.dur||0),0)/realSS.length):'—'}</b><span class="small">平均每次停留</span></div></div>
  <div style="margin-top:10px">${chart}</div>
  <div class="small">「有使用」＝有拍照、上傳、送出回報、通報或散步；「只看看」＝停留 15 秒以上並瀏覽地圖或列表；「打開就走」＝其餘。點下面的使用者可以看他個人的折線圖。${ss.some(x=>x.est)?'<br>⚠️ 12/22 下午以前的資料是用「回報時間」和「加入隊伍時間」推估的：只知道那天有打開並回報，當時只看看、停留多久沒有紀錄，所以那段期間「只看看」和停留時間會偏低。':''}</div></div>
  <h2>每位使用者（近 30 天）</h2><div class="card" style="padding:6px 10px"><table class="stack"><thead><tr><th>使用者</th><th>類型</th><th>上次點開</th><th>上次使用</th><th class="n">上次停留</th><th class="n">總停留</th><th>看地圖 vs 回報</th><th class="n">回報數</th></tr></thead><tbody>
  ${UL.map(u=>{const t=type(u),all=(u.map+u.rep)||1;return `<tr data-usel="${esc(u.uid)}" class="${sel===u.uid?'sel':''}" style="cursor:pointer"><td data-l="使用者"><b>${esc(name(u.uid))}</b></td><td data-l="類型"><span class="tag" style="background:${KIND[t][1]};color:#fff">${KIND[t][0].replace(/（.*/,'')}</span><span class="small"> 打開 ${u.opens} 次</span></td>
   <td data-l="上次點開">${esc(fmtShot(u.lastOpen))}</td><td data-l="上次使用">${u.lastUse?esc(fmtShot(u.lastUse)):'<span class="small">還沒有</span>'}</td><td class="n" data-l="上次停留">${fmtSec(u.lastDur)}</td><td class="n" data-l="總停留">${fmtSec(u.dur)}</td>
   <td data-l="看地圖 vs 回報"><div class="ubar"><i style="width:${Math.round(u.map/all*100)}%;background:#1f6bff"></i><i style="width:${Math.round(u.rep/all*100)}%;background:#ff5a36"></i></div><span class="small">地圖 ${fmtSec(u.map)} · 回報 ${fmtSec(u.rep)}</span></td><td class="n" data-l="回報數">${u.sub}</td></tr>`}).join('')||'<tr><td colspan="8" class="small">還沒有使用紀錄。這個功能剛上線，玩家打開新版之後才開始記錄。</td></tr>'}
  </tbody></table></div>`;
}
/* ---------- 狗狗通報：把自己的回報送給我們，由我們協助通報相關單位 ---------- */
const INC_TYPES=[['hurt','🩹 受傷或生病'],['chase','🏃 追人、追車'],['bark','📢 吠叫威嚇'],['bite','⚠️ 咬人或攻擊'],['pack','🐕‍🦺 成群聚集'],['new','🆕 新出現的狗'],['puppy','🍼 幼犬'],['other','其他']];
const INC_STATUS={new:['已收到','#ff7a00'],doing:['處理中','#1f6bff'],sent:['已轉交相關單位','#b100ff'],done:['已結案','#22a06b']};
function incFor(sid){return (S.myInc||[]).find(x=>x.sid===sid)}
function openIncident(sid){
  const s0=S.sightings.find(x=>x.id===sid)||{},lr=S.lastRep&&S.lastRep.sid===sid?S.lastRep:{};
  const rep={sid,code:S.code,thumb:s0.thumb||lr.thumb||'',lat:s0.lat??lr.lat,lng:s0.lng??lr.lng,when:s0.shotAt||s0.t||lr.when||now()};
  const old=incFor(sid);if(old){toast('這筆回報已經通報過了：'+(INC_STATUS[old.status]||INC_STATUS.new)[0]);return}
  const b=document.createElement('div');b.className='sheet';b.id='incSheet';
  const dt=new Date(rep.when),loc=v=>String(v).padStart(2,'0');
  b.innerHTML=`<div class="sheetbox incform"><button class="sheetx" data-act="incClose" aria-label="關閉">✕</button>
  <h3 style="font-size:20px;margin:0 0 4px">🚨 狗狗通報</h3>
  <div class="small">填好送出後，<b>我們會幫忙通報相關單位</b>，處理進度會顯示在「我的回報」。</div>
  <div class="small incurgent">有人被咬傷、狗受重傷或正在攻擊人？請先按「緊急」直接打電話，不要等我們轉交。</div>
  <div class="increp">${rep.thumb?`<img src="${esc(rep.thumb)}" alt="">`:''}<div class="small">${esc(fmtShot(rep.when))}<br>${rep.lat!=null?`📍 ${(+rep.lat).toFixed(5)}, ${(+rep.lng).toFixed(5)} · <a href="${gmap(rep.lat,rep.lng)}" target="_blank" rel="noopener">看位置</a>`:'沒有位置'}</div></div>
  <label class="f">狀況（可複選）*</label><div class="incchips">${INC_TYPES.map(([k,l])=>`<label class="chip"><input type="checkbox" name="incType" value="${k}">${l}</label>`).join('')}</div>
  <label class="f">有人受傷嗎？*</label><div class="incchips"><label class="chip"><input type="radio" name="incInj" value="no" checked>沒有</label><label class="chip"><input type="radio" name="incInj" value="yes">有人受傷</label><label class="chip"><input type="radio" name="incInj" value="unk">不確定</label></div>
  <label class="f" for="incCount">狗的數量</label><input id="incCount" type="number" min="1" max="30" value="1" style="width:90px">
  <label class="f" for="incPlace">地點補充（大樓、路口、地標）</label><input id="incPlace" maxlength="60" placeholder="例如：活動中心後面停車場">
  <label class="f" for="incWhen">發生時間</label><input id="incWhen" type="datetime-local" value="${dt.getFullYear()}-${loc(dt.getMonth()+1)}-${loc(dt.getDate())}T${loc(dt.getHours())}:${loc(dt.getMinutes())}">
  <label class="f" for="incDesc">發生了什麼事？*</label><textarea id="incDesc" rows="3" maxlength="400" placeholder="例如：黑狗右後腳一拐一拐的，一直舔傷口；或：三隻狗追著騎車的人吠"></textarea>
  <details class="upmore"><summary>留下聯絡方式（選填，方便相關單位回覆你）</summary>
    <label class="f" for="incName">稱呼</label><input id="incName" maxlength="20" value="${esc(S.nick||'')}">
    <label class="f" for="incContact">電話或 Email</label><input id="incContact" maxlength="60" placeholder="只有管理員看得到">
    <label class="check"><input type="checkbox" id="incReply"> 處理結果請聯絡我</label>
  </details>
  <div class="small" style="margin-top:8px">通報內容只有你和管理員看得到；我們轉交相關單位時，會附上照片、時間和位置。</div>
  <button class="btn co" style="width:100%;margin-top:12px" data-act="incSend" data-sid="${esc(sid)}">送出通報</button></div>`;
  b.addEventListener('click',e=>{if(e.target===b)b.remove()});
  document.body.append(b);b.__rep=rep;
}
async function sendIncident(btn){
  const b=$('#incSheet');if(!b)return;const rep=b.__rep;
  const types=[...b.querySelectorAll('[name=incType]:checked')].map(x=>x.value),desc=$('#incDesc').value.trim();
  if(!types.length){toast('請至少選一個狀況');return}
  if(desc.length<4){toast('請簡單描述發生了什麼事');$('#incDesc').focus();return}
  const w=new Date($('#incWhen').value).getTime();
  const doc={sid:rep.sid,code:rep.code,uid:S.uid,nick:S.nick||'',types,injured:(b.querySelector('[name=incInj]:checked')||{}).value||'no',
    count:Math.max(1,Math.min(30,+$('#incCount').value||1)),place:$('#incPlace').value.trim().slice(0,60),when:isFinite(w)?w:rep.when,
    desc:desc.slice(0,400),lat:rep.lat??null,lng:rep.lng??null,thumb:rep.thumb||null,
    contactName:$('#incName').value.trim().slice(0,20),contact:$('#incContact').value.trim().slice(0,60),wantReply:$('#incReply').checked,
    status:'new',t:now(),trail:TRAIL};
  btn.disabled=true;btn.textContent='送出中…';
  const id=newId();
  if(await write(()=>gstore.put('incidents',id,doc))){
    S.myInc=(S.myInc||[]).concat([{...doc,id}]);b.remove();trkAct('incident');
    toast('已收到通報，我們會幫忙通報相關單位 🙏',5000);
    const rb=document.querySelector(`[data-act=incOpen][data-sid="${rep.sid}"]`);if(rb){rb.outerHTML='<div class="small incdone">✅ 已通報，我們會幫忙通報相關單位</div>'}
    if(TRAIL&&S.view==='map')renderTrailMap();
  }else{btn.disabled=false;btn.textContent='送出通報'}
}
// 後台：通報清單
function renderIncidents(){
  const L0=(S.incAll||[]).slice().sort((a,b)=>b.t-a.t),f=S.incFilt||'open';
  const L1=L0.filter(x=>f==='all'||(f==='open'?x.status!=='done':x.status===f));
  const lab=k=>(INC_TYPES.find(t=>t[0]===k)||[k,k])[1];
  $('#a-incidents').innerHTML=`<div class="card"><h3 style="font-size:20px">狗狗通報</h3><div class="small">玩家從自己的回報送出的通報。要轉交給哪個單位還沒決定前，可以先在這裡追蹤、改狀態和寫備註，玩家會在「我的回報」看到進度。</div>
  <div class="trange" style="margin-top:8px">${[['open','未結案'],['new','已收到'],['doing','處理中'],['sent','已轉交'],['done','已結案'],['all','全部']].map(([k,l])=>`<button class="mbtn ${f===k?'on':''}" data-incf="${k}">${l}（${k==='all'?L0.length:L0.filter(x=>k==='open'?x.status!=='done':x.status===k).length}）</button>`).join('')}</div></div>
  ${L1.map(x=>`<div class="card incitem"><div style="display:flex;gap:10px">${x.thumb?`<img src="${esc(x.thumb)}" alt="" data-photo="${esc(x.code)}|${esc(x.sid)}">`:''}<div style="flex:1;min-width:0">
   <div><span class="tag" style="background:${INC_STATUS[x.status||'new'][1]};color:#fff">${INC_STATUS[x.status||'new'][0]}</span> ${x.injured==='yes'?'<span class="tag bad">有人受傷</span>':''} <b>${x.types.map(lab).join('、')}</b></div>
   <div class="small">${esc(fmtShot(x.when))} · ${x.count} 隻 · ${esc(x.nick||'玩家')}（隊伍 ${esc(x.code)}）</div>
   <div style="margin:4px 0">${esc(x.desc)}</div>
   <div class="small">📍 ${esc(x.place||'')} ${x.lat!=null?`<a href="${gmap(x.lat,x.lng)}" target="_blank" rel="noopener">看位置</a>`:''}</div>
   ${x.contact||x.contactName?`<div class="small">☎️ ${esc(x.contactName||'')} ${esc(x.contact||'')}${x.wantReply?' · 希望收到回覆':''}</div>`:''}
   ${x.forwardedTo?`<div class="small">↪️ 已轉交：${esc(x.forwardedTo)}</div>`:''}${x.adminNote?`<div class="small">📝 ${esc(x.adminNote)}</div>`:''}
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${Object.entries(INC_STATUS).map(([k,[l]])=>`<button class="btn sm ${x.status===k?'':'ghost'}" data-act="incStatus" data-id="${esc(x.id)}" data-st="${k}">${l}</button>`).join('')}<button class="btn sm ghost" data-act="incNote" data-id="${esc(x.id)}">寫備註／轉交單位</button></div>
  </div></div></div>`).join('')||'<div class="card small">目前沒有通報。</div>'}`;
}
async function loadIncidents(){
  try{S.incAll=F?(await F.getDocs(F.query(F.collection(F.db,'incidents'),F.orderBy('t','desc'),F.limit(300)))).docs.map(d=>({...d.data(),id:d.id})):Object.entries(mem.$g.incidents||{}).map(([id,v])=>({...v,id}))}catch(e){console.warn('incidents',e);S.incAll=[]}
  if(S.aTab==='incidents')renderIncidents();
}
async function loadMyInc(){
  try{S.myInc=F?(await F.getDocs(F.query(F.collection(F.db,'incidents'),F.where('uid','==',S.uid)))).docs.map(d=>({...d.data(),id:d.id})):Object.entries(mem.$g.incidents||{}).map(([id,v])=>({...v,id})).filter(x=>x.uid===S.uid)}catch(e){console.warn('myInc',e)}
}
/* ---------- 後台：所有回報 ---------- */
const RFILT={all:'全部',today:'今天',d7:'7 天',uncls:'未分類',bad:'未通過'};
function renderReports(){
  const f=S.rFilt||'all',day0=new Date().setHours(0,0,0,0),wk=now()-7*24*H;
  const all=S.A.groups.flatMap(g=>g.sightings.map(s=>({s,g}))).sort((a,b)=>b.s.t-a.s.t);
  const L2=all.filter(({s})=>f==='all'||(f==='today'&&s.t>=day0)||(f==='d7'&&s.t>=wk)||(f==='uncls'&&s.valid&&!s.dogId)||(f==='bad'&&!s.valid));
  const cnt=k=>all.filter(({s})=>k==='all'||(k==='today'&&s.t>=day0)||(k==='d7'&&s.t>=wk)||(k==='uncls'&&s.valid&&!s.dogId)||(k==='bad'&&!s.valid)).length;
  const reporters=new Set(all.filter(({s})=>s.t>=day0).map(({s})=>s.uid)).size;
  const st=(s,g)=>{const flagged=(s.flags||[]).some(x=>x!==s.uid);const d=s.dogId&&(g.dogs.find(x=>x.id===s.dogId)||catFind(s.dogId));
    if(!s.valid)return `<span class="tag bad">未通過${s.reason?'：'+esc(s.reason):''}</span>`;
    if(flagged)return '<span class="tag bad">被檢舉</span>';
    return d?`<span class="tag ok">已分類：${esc(d.name)}${s.classifiedBy==='ai'?' 🤖':''}</span>`:'<span class="tag">未分類</span>'};
  $('#a-reports').innerHTML=`<div class="kpis"><div class="stat"><b>${cnt('today')}</b><span class="small">今日回報</span></div><div class="stat"><b>${reporters}</b><span class="small">今日回報人數</span></div><div class="stat"><b>${cnt('d7')}</b><span class="small">7 日回報</span></div><div class="stat"><b>${cnt('uncls')}</b><span class="small">待分類</span></div></div>
  <div class="trange">${Object.entries(RFILT).map(([k,l])=>`<button class="mbtn ${f===k?'on':''}" data-rfilt="${k}">${l}（${cnt(k)}）</button>`).join('')}</div>
  ${L2.slice(0,100).map(({s,g})=>`<div class="card feed rfeed">${s.thumb?`<img src="${esc(s.thumb)}" alt="" data-photo="${esc(g.code)}|${esc(s.id)}">`:'<span class="tdot">🐕</span>'}<div style="flex:1;min-width:0"><b>${esc(name(s.uid))}</b> <span class="small">· ${esc(g.info.teamName||g.code)}</span><div class="small">回報 ${esc(ago(s.t))}${s.shotAt&&Math.abs(s.shotAt-s.t)>10*60*1000?' · 拍攝於 '+esc(fmtShot(s.shotAt)):''}${s.timeSrc==='manual'?' <span class="tag">✏️ 時間手動填寫</span>':s.timeSrc==='file'?' · 🗂 檔案時間':''}</div><div class="small">${{exif:'📷 照片定位',timematch:'🕒 拍攝時間對照路線',device:'📱 手機定位',manual:'👆 手動點選'}[s.locSrc]||'📍 定位'}${s.walkId?' · 🚶 散步中':''}${s.lat!=null?` · <a href="${gmap(s.lat,s.lng)}" target="_blank" rel="noopener">看位置</a>`:''}</div><div style="margin-top:4px">${st(s,g)}${s.looks?` <span class="small">🤖 ${esc(s.looks)}</span>`:''}</div></div></div>`).join('')||'<div class="card small">這個篩選沒有回報。</div>'}
  ${L2.length>100?`<p class="small">只顯示最新 100 筆（共 ${L2.length} 筆）。</p>`:''}<p class="small">每隊讀取最近 300 筆回報；按右上「重新整理」可更新。點照片可放大。</p>`;
}
/* ---------- 後台：辨識分類 ---------- */
function unclassified(){return S.A.groups.flatMap(g=>g.sightings.filter(s=>s.valid&&!s.dogId&&s.thumb).map(s=>({s,g}))).sort((a,b)=>(b.s.shotAt||b.s.t)-(a.s.shotAt||a.s.t))}
// ---------- 足跡版：狗狗圖鑑 ----------
async function seedCatalog(force){
  if(!TRAIL||S.seeding||(!force&&(S.catalog||[]).length))return;S.seeding=true;
  try{const j=await (await fetch((TRAIL?'../':'')+'dogs/seed.json',{cache:'no-cache'})).json();
    for(const d of j.dogs){const {id,...v}=d;await gstore.put('catalog',id,{...v,createdAt:now(),source:j.source})}
    toast(`已匯入《狗狗圖鑑》${j.dogs.length} 隻狗狗，AI 會用牠們的照片和特徵來辨識`,6000);
  }catch(e){console.warn('seed',e);toast('匯入狗狗圖鑑失敗：'+(e.code||e.message||e))}
  S.seeding=false;
}
function renderCatalog(){
  if(!(S.catalog||[]).length)seedCatalog();
  const cat=S.catalog||[],all=S.A?S.A.groups.flatMap(g=>g.sightings):[];
  const cnt=id=>all.filter(x=>x.dogId===id&&x.valid).length;
  const card=d=>`<div class="card catcard ${d.active===false?'gone':''}"><div class="catimgs">${(d.refs||[]).slice(0,4).map((u,i)=>`<img src="${esc(u)}" alt="" ${i?'class="sm"':''}>`).join('')}</div>
    <div style="flex:1;min-width:0"><div class="row" style="gap:6px"><b style="font-size:17px"><span class="cdot" style="background:${dogCol(d.id)}"></span>${esc(d.name)}</b><span class="small">${esc(d.sex||'')} · ${cnt(d.id)} 次目擊 · ${(d.refs||[]).length} 張參考照</span></div>
    <div class="small">👀 ${esc(d.looks||'')}</div><div class="small">💬 ${esc(d.notes||'')}</div>
    <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm ghost" data-act="catEdit" data-id="${esc(d.id)}">改外觀描述</button><button class="btn sm ghost" data-act="catActive" data-id="${esc(d.id)}">${d.active===false?'改回「還在校園」':'標記「已不在」'}</button></div></div></div>`;
  const act=cat.filter(d=>d.active!==false),gone=cat.filter(d=>d.active===false);
  $('#a-catalog').innerHTML=`<div class="card"><h3 style="font-size:20px">狗狗圖鑑</h3><div class="small">AI 辨識時會拿新照片和「還在校園」的狗狗比對外觀描述與參考照片。你在「辨識分類」確認過的照片，會自動加進那隻狗的參考照（最多 4 張），越用越準。外觀描述寫得越具體（毛色分布、白毛位置、耳朵、體型、項圈），AI 越準。</div>
    ${cat.length?'':`<button class="btn co" style="margin-top:10px" data-act="catSeed">匯入《113 狗狗圖鑑》</button>`}
    <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><input id="catNewName" placeholder="新狗狗名字" maxlength="12" style="flex:1;min-width:120px"><button class="btn sm" data-act="catAdd">＋ 新增狗狗</button></div></div>
    <h3 style="margin:14px 0 6px">還在校園（${act.length}）</h3>${act.map(card).join('')||'<div class="card small">還沒有狗狗</div>'}
    ${gone.length?`<h3 style="margin:14px 0 6px">歿／不在中正了（${gone.length}）</h3>${gone.map(card).join('')}`:''}`;
}
async function catAddRef(id,thumb){
  const d=catFind(id);if(!d||!thumb||(d.refs||[]).includes(thumb))return;
  const refs=(d.refs||[]).slice(0,1).concat([thumb],(d.refs||[]).slice(1)).slice(0,4);
  try{await gstore.patch('catalog',id,{refs})}catch(e){console.warn('ref',e)}
}
function renderClassify(){
  const list=unclassified(),total=S.A.groups.reduce((n,g)=>n+g.sightings.filter(s=>s.valid).length,0);
  $('#a-classify').innerHTML=`<div class="card"><h3 style="font-size:20px">辨識分類</h3><div class="small">把回報照片歸到對應的狗狗，地圖和名冊才會知道是哪一隻。目前 ${list.length} 張未分類（共 ${total} 筆有效回報）。</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm ${AIM?'co':'ghost'}" data-act="aiClassifyAll" ${AIM&&list.length?'':'disabled'}>🤖 用 Gemini 自動分類全部</button><button class="btn sm ghost" data-act="scanInvalid">🔍 掃描無效回報（重複照片、同地點洗回報）</button></div>${AIM?'':'<div class="small" style="margin-top:6px">開啟 Firebase AI Logic（Gemini）後就能使用自動分類。</div>'}</div>
  ${list.slice(0,40).map(({s,g})=>{const sg=s.aiSuggest||{},dl=TRAIL?(S.catalog||[]).slice().sort((a,b)=>(a.active===false)-(b.active===false)):g.dogs,hit=dl.find(d=>d.id===sg.matchId);
    const quick=TRAIL&&sg.top&&sg.top.length?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${sg.top.map(t=>{const d=catFind(t.id);return d?`<button class="btn sm ghost qpick" data-act="classifyQuick" data-key="${esc(g.code)}|${esc(s.id)}" data-dog="${esc(d.id)}">${d.refs&&d.refs[0]?`<img src="${esc(d.refs[0])}" alt="">`:''}${esc(d.name)} ${Math.round(t.conf*100)}%</button>`:''}).join('')}</div>`:'';
    return `<div class="card"><div style="display:flex;gap:12px"><img src="${esc(s.thumb)}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:12px;flex:none"><div style="flex:1;min-width:0"><b>${esc(fmtShot(s.shotAt||s.t))}</b><div class="small">${esc(g.info.teamName||g.code)} · ${esc(name(s.uid))} 回報 · <a href="${gmap(s.lat,s.lng)}" target="_blank" rel="noopener">位置</a></div>${sg.features||s.looks?`<div class="small">🤖 ${esc(sg.features||s.looks)}${hit?`<br>AI 猜是「${esc(hit.name)}」（${Math.round((+sg.conf||0)*100)}%）`:''}</div>`:''}${quick}</div></div>
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><select data-csel="${esc(g.code)}|${esc(s.id)}" style="flex:1;min-width:140px">${dl.map(d=>`<option value="${esc(d.id)}" ${hit&&hit.id===d.id?'selected':''}>${esc(d.name)}${d.active===false?'（已不在）':''}</option>`).join('')}<option value="__new" ${hit?'':'selected'}>＋ 新狗狗</option></select>
    <input data-cname="${esc(g.code)}|${esc(s.id)}" placeholder="新狗狗名字" value="${esc(sg.name||'')}" style="flex:1;min-width:120px"><button class="btn sm co" data-act="classify" data-key="${esc(g.code)}|${esc(s.id)}">歸類</button><button class="btn sm ghost" data-act="markInvalid" data-key="${esc(g.code)}|${esc(s.id)}">✕ 無效</button></div></div>`}).join('')||'<div class="card small">全部都分類好了 🎉</div>'}`;
  if(TRAIL&&AIM&&!S.autoAI)setTimeout(autoIdentify,800);
}
async function classifyOne(code,sid,dogId,newName,by){
  const g=S.A.groups.find(x=>x.code===code),s=g&&g.sightings.find(x=>x.id===sid);if(!s)return false;
  if(TRAIL&&dogId==='__new'){
    const nm=String(newName||'').trim().slice(0,12)||'新朋友';dogId=newId();const sg=s.aiSuggest||{};
    if(!await write(()=>gstore.put('catalog',dogId,{name:nm,sex:'',notes:'',looks:String(sg.features||s.looks||'').slice(0,60),active:true,order:900+(S.catalog||[]).length,refs:s.thumb?[s.thumb]:[],createdAt:now()})))return false;
  }else if(dogId==='__new'){
    const nm=String(newName||'').trim().slice(0,12)||'新朋友';dogId=newId();
    const sg=s.aiSuggest||{};const dog={name:nm,features:String(sg.features||s.looks||'').slice(0,60),tracker:null,lat:s.lat,lng:s.lng,createdAt:now(),by:S.uid};
    if(!await write(()=>store.put(code,'dogs',dogId,dog)))return false;g.dogs.push({...dog,id:dogId});
  }
  if(!await write(()=>store.patch(code,'sightings',sid,{dogId,classifiedBy:by||S.uid,classifiedAt:now()})))return false;
  s.dogId=dogId;
  if(TRAIL){try{await gstore.patch('reports',sid,{dog:dogId})}catch(e){console.warn('report dog',e)}
    if(by!=='ai')catAddRef(dogId,s.thumb)}
  return true;
}
// 打開「辨識分類」時，在背景幫還沒辨識過的照片補跑 AI（一次最多 10 張，Gemini 忙就下次再補）
async function autoIdentify(){
  if(S.autoAI)return;S.autoAI=true;let n=0;
  try{for(const {s,g} of unclassified()){
    if(n>=10||S.aTab!=='classify'||!S.admin)break;
    if(s.aiSuggest&&(s.aiSuggest.top||s.aiSuggest.tried))continue;
    if(!s.thumb)continue;n++;
    try{const v=await aiMatchCatalog(await (await fetch(s.thumb)).blob());
      s.aiSuggest=v&&v.isDog?{matchId:v.matchId,conf:v.matchConfidence,top:v.top,model:v.model||null,features:String(v.features||'').slice(0,60),name:String(v.suggestName||'').slice(0,12),tried:true}:{tried:true,notDog:!!(v&&!v.isDog)};
      try{await store.patch(g.code,'sightings',s.id,{aiSuggest:s.aiSuggest})}catch(e){}
      if(v&&v.isDog&&v.matchId&&aiSure(v))await classifyOne(g.code,s.id,v.matchId,'','ai');
      if(S.aTab==='classify')renderClassify();
    }catch(e){console.warn('autoIdentify',e);break}
  }}finally{S.autoAI=false}
}
// 從縮圖算照片指紋（舊回報沒有存指紋）
async function phFromThumb(u){try{const im=await loadImg(await (await fetch(u)).blob());return dHash(im)}catch{return null}}
async function setInvalid(g,s,reason){
  if(!await write(()=>store.patch(g.code,'sightings',s.id,{valid:false,reason,reviewedBy:'admin',reviewedAt:now()})))return false;
  s.valid=false;s.reason=reason;
  if(TRAIL)try{await gstore.patch('reports',s.id,{valid:false})}catch(e){}
  return true;
}
// 掃描所有舊回報，找出重複照片、同一人同地點短時間洗回報
async function scanInvalid(btn){
  const all=S.A.groups.flatMap(g=>g.sightings.filter(s=>s.valid&&s.thumb).map(s=>({s,g}))).sort((a,b)=>(a.s.t||0)-(b.s.t||0));
  btn.disabled=true;let k=0;
  for(const x of all){if(!x.s.ph){x.ph=await phFromThumb(x.s.thumb)}else x.ph=x.s.ph;if(++k%10===0)btn.textContent=`🔍 計算照片指紋 ${k}/${all.length}`}
  const ok=h=>h&&hamming(h,'0000000000000000')>=6&&hamming(h,'ffffffffffffffff')>=6;
  const found=[],kept=[];
  for(const x of all){const s=x.s,w=s.shotAt||s.t;let why='';
    if(kept.some(y=>y.s.hash&&y.s.hash===s.hash))why='這張照片已經回報過了';
    else if(ok(x.ph)&&kept.some(y=>y.ph&&hamming(y.ph,x.ph)<=6))why='這張照片（或幾乎一樣的照片）已經有人回報過了';
    else{const near=kept.filter(y=>y.s.uid===s.uid&&y.s.lat!=null&&s.lat!=null&&Math.abs((y.s.shotAt||y.s.t)-w)<=REP_WIN&&hav(y.s,s)<=REP_DIST);
      if(near.length&&s.dogId&&near.some(y=>y.s.dogId===s.dogId))why='同一人 30 分鐘內在附近重複回報同一隻狗';
      else if(near.length&&ok(x.ph)&&near.some(y=>y.ph&&hamming(y.ph,x.ph)<=14))why='同一人 30 分鐘內在附近拍了很像的照片';
      else if(near.length>=3)why='同一人同一地點 30 分鐘內回報太多次'}
    if(why)found.push({...x,why});else kept.push(x)}
  btn.disabled=false;btn.textContent='🔍 掃描無效回報（重複照片、同地點洗回報）';
  if(!found.length){toast(`掃描了 ${all.length} 筆有效回報，沒有發現無效回報 👍`,6000);return}
  if(!confirm(`掃描 ${all.length} 筆，找到 ${found.length} 筆疑似無效回報：\n\n`+found.slice(0,12).map(f=>`・${fmtShot(f.s.shotAt||f.s.t)} ${name(f.s.uid)}：${f.why}`).join('\n')+(found.length>12?`\n…還有 ${found.length-12} 筆`:'')+`\n\n要把它們標記為「未通過」嗎？（不會刪除，之後在「所有回報 › 未通過」看得到）`))return;
  let n=0;for(const f of found)if(await setInvalid(f.g,f.s,f.why))n++;
  toast(`已標記 ${n} 筆無效回報`,6000);renderClassify();
}
async function aiClassifyAll(btn){
  const list=unclassified().filter(({s})=>!(s.aiSuggest&&s.aiSuggest.notDog));let done=0,made=0,fail=0;
  for(const {s,g} of list){
    if(fail>=3){toast('Gemini 目前很忙，先停在這裡，等一下再按一次會從沒做完的繼續',7000);break}
    btn.textContent=`🤖 分類中… ${done+1}/${list.length}`;
    try{
      const blob=await (await fetch(s.thumb)).blob();
      if(TRAIL){const v=await aiMatchCatalog(blob);
        if(v&&v.isDog){s.aiSuggest={matchId:v.matchId,conf:v.matchConfidence,top:v.top,features:String(v.features||'').slice(0,60),name:String(v.suggestName||'').slice(0,12)};
          try{await store.patch(g.code,'sightings',s.id,{aiSuggest:s.aiSuggest})}catch(e){}
          if(v.matchId&&aiSure(v)&&await classifyOne(g.code,s.id,v.matchId,'','ai'))made++}
        else if(v&&!v.isDog){s.aiSuggest={tried:true,notDog:true,features:String(v.features||v.reason||'').slice(0,60)};try{await store.patch(g.code,'sightings',s.id,{aiSuggest:s.aiSuggest})}catch(e){}}
        fail=0;done++;continue}
      const dogs=g.dogs.slice(0,40).map(d=>({id:d.id,name:d.name,features:d.features||''}));
      const t=await aiCall(`你是流浪狗辨識助手。照片中的狗是否和下列已登記狗狗中的某一隻是同一隻？比對毛色、花紋、體型、耳朵、尾巴與項圈。已登記：${JSON.stringify(dogs)}\n只回覆 JSON：{"isDog":true或false,"matchId":"id或null","matchConfidence":0到1,"features":"25字內外觀","suggestName":"新狗狗的2-3字暱稱"}`,blob);
      const m=t.match(/\{[\s\S]*\}/),v=m?JSON.parse(m[0]):null;
      if(v&&v.isDog){
        s.aiSuggest={matchId:v.matchId||null,conf:+v.matchConfidence||0,features:String(v.features||'').slice(0,60),name:String(v.suggestName||'').slice(0,12)};
        if(g.dogs.some(d=>d.id===v.matchId)&&(+v.matchConfidence||0)>=.7){if(await classifyOne(g.code,s.id,v.matchId,'','ai'))made++}
      }
    }catch(e){console.warn(e);fail++}
    done++;
  }
  toast(`AI 自動分類完成：${made} 張已歸類，其餘請手動確認（已附上 AI 建議）`,7000);renderClassify();
}
function renderAdminMissions(){
  const teamName=c=>{const g=S.A&&S.A.groups.find(x=>x.code===c);return g?(g.info.teamName||c):c};
  const list=S.missions.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  $('#aMis').innerHTML=list.length?list.map(m=>{const st=misState(m),ev=m.kind==='event',su=S.signups.filter(x=>x.m&&x.m[m.id]).map(x=>({uid:x.id,...x.m[m.id]}));
    return `<div class="card mis ${ev?'ev':''} ${st==='ended'||st==='closed'?'done':''}"><div class="row"><b style="font-size:17px">${esc(m.title)}</b><span class="tag">${ev?'志工活動':'拍照任務'} · ${MS[st]}</span></div>
    <div class="small">${esc(fmt(m.startAt))} – ${esc(fmt(m.endAt))}${m.place?' · '+esc(m.place):''} · 獎勵 +${+m.xp||0} 經驗 / +${+m.cans||0} 罐頭${m.dogName?' · 目標：'+esc(m.dogName):''}</div>
    ${ev?`<div style="margin-top:8px"><b>報名 ${su.length}${m.cap>0?'/'+(+m.cap):''} 人</b> · 已簽到 ${su.filter(x=>x.attended).length} 人</div>
      ${su.map(x=>`<div class="feed"><div style="flex:1">${esc(name(x.uid))}<br><span class="small">${esc(teamName(x.code))} · ${esc(ago(x.at))}報名</span></div>${x.attended?'<span class="good">已簽到</span>':`<button class="btn sm" data-act="checkin" data-id="${esc(m.id)}" data-uid="${esc(x.uid)}">簽到＋發獎勵</button>`}</div>`).join('')}`
     :`<div class="small" style="margin-top:6px">已完成 ${S.A?S.A.groups.reduce((a,g)=>a+g.sightings.filter(s=>s.missionId===m.id).length,0):'—'} 次</div>`}
    <button class="btn sm ghost" style="margin-top:8px" data-act="mToggle" data-id="${esc(m.id)}">${m.closed?'重新開放':'關閉'}</button></div>`}).join(''):'<div class="card small">還沒有發布任何任務或活動。</div>';
}
async function publishMission(){
  const v=id=>$('#'+id).value.trim(),kind=v('mKind'),title=v('mTitle').slice(0,30);
  const st=new Date(v('mStart')).getTime(),en=new Date(v('mEnd')).getTime();
  if(!title){toast('請輸入標題');return}if(!st||!en||en<=st){toast('請設定正確的開始與結束時間');return}
  const m={kind,title,desc:v('mDesc').slice(0,300),place:v('mPlace').slice(0,40),startAt:st,endAt:en,xp:Math.max(0,Math.min(500,+v('mXp')||0)),cans:Math.max(0,Math.min(50,+v('mCans')||0)),cap:kind==='event'?Math.max(0,+v('mCap')||0):0,dogName:kind==='photo'?v('mDog').slice(0,12):'',closed:false,createdAt:now(),by:S.uid};
  if(await write(()=>gstore.put('missions',newId(),m))){toast('已發布：'+title);['mTitle','mDesc','mPlace','mDog'].forEach(i=>$('#'+i).value='')}
}
async function checkin(mid,uid){
  const m=S.missions.find(x=>x.id===mid),sg=S.signups.find(x=>x.id===uid);if(!m||!sg||!sg.m||!sg.m[mid])return;
  const code=sg.m[mid].code;
  if(!await write(()=>gstore.put('bonuses',mid+'_'+uid,{code,uid,xp:+m.xp||0,cans:+m.cans||0,reason:m.title,missionId:mid,t:now(),by:S.uid})))return;
  if(await write(()=>gstore.attend(uid,mid)))toast('已簽到，獎勵已發給 '+name(uid)+' 的隊伍');
}

/* ---------- admin login (Google) ---------- */
const POPUP_FAIL=['auth/popup-blocked','auth/internal-error','auth/web-storage-unsupported','auth/operation-not-supported-in-this-environment'];
function authErrBox(e,act){
  const c=(e&&e.code)||'unknown',hint={'auth/unauthorized-domain':'請到 Firebase › Authentication › 設定 › 已授權網域，新增 stray-radar.github.io','auth/operation-not-allowed':'請到 Firebase › Authentication › 登入方式，啟用 Google','auth/popup-closed-by-user':'登入視窗被關掉了，可以改用下方「跳轉方式登入」','auth/network-request-failed':'網路連線失敗，請確認網路後再試'}[c]||'';
  const box=document.createElement('div');box.className='card';box.id='authErr';
  box.innerHTML=`<b class="bad">Google 登入失敗</b><div class="small" style="margin:6px 0">錯誤代碼：<code>${esc(c)}</code><br>${esc(hint||(e&&e.message)||'')}</div><button class="btn sm" data-act="redirLogin" data-next="${esc(act)}">改用跳轉方式登入</button>`;
  const old=$('#authErr');old&&old.remove();
  (S.view==='start'?$('#v-start'):S.view==='base'?$('#v-base'):$('#app')).append(box);box.scrollIntoView({behavior:'smooth'});
}
// 在 Android App 裡（WebView）Google 不允許登入，跳去瀏覽器會出現「The requested action is invalid」
const IN_APP=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||/; wv\)/.test(navigator.userAgent);
// Android App 和 iPhone「加入主畫面」的 App 都和瀏覽器分開存資料，要顯示「輸入連結碼」
let STANDALONE=false;try{STANDALONE=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch{}
if(IN_APP||STANDALONE)document.documentElement.classList.add('inapp');
function inAppLoginNotice(next){
  const b=document.createElement('div');b.className='sheet';
  b.innerHTML=`<div class="sheetbox"><button class="sheetx" aria-label="關閉">✕</button><h3 style="font-size:20px;margin:0 0 8px">App 裡不能用 Google 登入</h3>
  <p class="small">你的 App 是舊版，還不能用 Google 登入。到 stray-radar.github.io/get/ 下載新版 App 就可以直接登入；或用下面的方法。</p>
  ${next==='admin'?`<p><b>管理員：</b>後台請用 Chrome 打開<br><code>stray-radar.github.io/trail/#admin</code> 登入。</p>`:`<p><b>想把瀏覽器裡的進度帶進 App：</b>用 Chrome 打開 stray-radar.github.io/trail/ → 基地 → 隊伍卡片按「📱 把進度帶到手機 App」，會出現 6 位數連結碼，再回到 App 按「輸入連結碼」填進去。</p><button class="btn ghost" style="width:100%;margin-bottom:8px" data-act="linkUse">輸入連結碼</button>`}
  <button class="btn co" style="width:100%">知道了</button><div class="small" style="margin-top:8px;opacity:.6">診斷：${esc(appDiag())}</div></div>`;
  b.addEventListener('click',e=>{if(e.target===b||e.target.closest('button'))b.remove()});document.body.append(b);
}
/* ---------- 連結碼：把瀏覽器裡的隊伍（和管理員身分）帶進 Android App ---------- */
async function linkMake(){
  if(!F){toast('示範模式不能用');return}
  const code=String(Math.floor(100000+Math.random()*900000));
  const doc={uid:S.uid,code:S.code||null,nick:S.nick||'',exp:now()+10*60*1000,appUid:null,claimedAt:null,t:now()};
  if(!await write(()=>F.setDoc(F.doc(F.db,'links',code),doc)))return;
  const b=document.createElement('div');b.className='sheet';b.id='linkSheet';
  b.innerHTML=`<div class="sheetbox" style="text-align:center"><button class="sheetx" aria-label="關閉">✕</button><h3 style="font-size:20px;margin:0 0 6px">把進度帶到手機 App</h3>
  <div class="small">在 App 裡按「輸入連結碼」，填入下面這組數字（10 分鐘內有效）</div><div class="linkcode">${code.slice(0,3)} ${code.slice(3)}</div>
  <div class="small" id="linkSt">等待 App 輸入中…</div></div>`;
  b.addEventListener('click',e=>{if(e.target===b||e.target.closest('.sheetx')){b.remove();un&&un()}});document.body.append(b);
  const un=F.onSnapshot(F.doc(F.db,'links',code),async d=>{const x=d.data();if(!x||!x.appUid)return;
    const st=$('#linkSt');if(st)st.innerHTML='✅ 已連結！App 那邊已經進入你的隊伍';un();
    try{await F.deleteDoc(F.doc(F.db,'links',code))}catch{}});
}
function linkUse(){
  const v=(prompt('輸入瀏覽器上顯示的 6 位數連結碼')||'').replace(/\D/g,'');if(!v)return;
  if(v.length!==6){toast('連結碼是 6 位數字');return}
  (async()=>{try{const d=await F.getDoc(F.doc(F.db,'links',v));const x=d.exists()?d.data():null;
    if(!x||x.exp<now()||x.appUid){toast('連結碼不對或已過期，請在瀏覽器重新產生',6000);return}
    await F.updateDoc(F.doc(F.db,'links',v),{appUid:S.uid,claimedAt:now()});
    if(x.nick){ls.set('lr_nick',x.nick);S.nick=x.nick;const n=$('#nick');if(n)n.value=x.nick}
    document.querySelectorAll('.sheet').forEach(b=>b.remove());
    if(x.code){await joinTeam(x.code)}
    toast('✅ 已連結，進入你的隊伍了',5000);
  }catch(e){console.warn(e);toast('連結失敗：'+(e.code||e.message))}})();
}
// App 裡改用手機內建的 Google 登入（新版 APK 才有），拿到憑證後交給 Firebase
const NATIVE_GOOGLE=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.FirebaseAuthentication;
async function nativeGoogle(){
  const FA=NATIVE_GOOGLE(),r=await FA.signInWithGoogle();
  const tok=r&&r.credential&&r.credential.idToken;if(!tok)throw new Error('沒有拿到 Google 登入憑證');
  const cred=AU.GoogleAuthProvider.credential(tok),cu=AUTH.currentUser;
  if(cu&&cu.providerData.some(p=>p.providerId==='google.com'))return cu;
  try{return cu&&cu.isAnonymous?(await AU.linkWithCredential(cu,cred)).user:(await AU.signInWithCredential(AUTH,cred)).user}
  catch(e){if(e&&(e.code==='auth/credential-already-in-use'||e.code==='auth/email-already-in-use')){ls.set('lr_code',null);return (await AU.signInWithCredential(AUTH,cred)).user}throw e}
}
function appDiag(){try{const C=window.Capacitor;return C?('App 外殼 '+(C.getPlatform?C.getPlatform():'?')+' · 外掛：'+Object.keys(C.Plugins||{}).join(',')):'不是 App 外殼'}catch(e){return String(e)}}
async function googleSignIn(next){
  if(IN_APP){
    if(NATIVE_GOOGLE()){try{return await nativeGoogle()}catch(e){console.warn('native google',e);if(/cancel/i.test(String(e&&e.message)))return null;toast('Google 登入失敗：'+(e.code||e.message||e),6000);return null}}
    inAppLoginNotice(next);return null}
  const cu=AUTH.currentUser;
  if(cu&&cu.providerData.some(p=>p.providerId==='google.com'))return cu;
  const prov=new AU.GoogleAuthProvider();
  try{return (await AU.linkWithPopup(cu,prov)).user}
  catch(e){
    if(e&&e.code==='auth/credential-already-in-use'){const cred=AU.GoogleAuthProvider.credentialFromError(e);if(cred){ls.set('lr_code',null);return (await AU.signInWithCredential(AUTH,cred)).user}}
    if(e&&POPUP_FAIL.includes(e.code)){await redirectLogin(next);return null}
    throw e;
  }
}
async function redirectLogin(next){
  if(IN_APP){if(NATIVE_GOOGLE()){const u=await googleSignIn(next);if(u)afterGoogle(next)}else inAppLoginNotice(next);return}
  try{sessionStorage.setItem('lr_after',next||'')}catch{}
  const prov=new AU.GoogleAuthProvider(),cu=AUTH.currentUser;
  if(cu&&cu.isAnonymous)await AU.linkWithRedirect(cu,prov);else await AU.signInWithRedirect(AUTH,prov);
}
async function afterGoogle(next){
  S.uid=AUTH.currentUser.uid;
  if(next==='admin'){await checkAdmin();if(S.isAdmin){toast('管理員登入成功');S.admin=true;render();loadAdmin()}else{render();showAdminId()}}
  else if(next==='restore'){location.reload()}
  else{toast('綁定成功！之後換裝置也能找回進度');render()}
}
async function adminLogin(){
  if(!F||!AU){toast(S.fbErr?'Firebase 沒有連上（'+S.fbErr+'），請關掉其他分頁後重新整理':'示範模式不需要登入，後台已可使用',8000);if(!S.fbErr){S.isAdmin=true;render()}return}
  try{const u=await googleSignIn('admin');if(u)await afterGoogle('admin')}catch(e){console.error(e);authErrBox(e,'admin')}
}
async function checkAdmin(){
  if(!F){S.isAdmin=true;return}
  try{S.isAdmin=(await F.getDoc(F.doc(F.db,'admins',S.uid))).exists()}catch{S.isAdmin=false}
}
function showAdminId(){
  const box=document.createElement('div');box.className='card';box.id='adminIdBox';
  box.innerHTML=`<b>還不是管理員</b><p class="small">請專案擁有者到 Firebase › Firestore › 新增集合 <code>admins</code>，文件 ID 填下面這串，再按重新整理：</p><div style="font:600 15px monospace;word-break:break-all;background:var(--bg);padding:10px;border-radius:10px">${esc(S.uid)}</div><button class="btn sm ghost" style="margin-top:8px" data-act="copyUid">複製 ID</button>`;
  const old=$('#adminIdBox');old&&old.remove();
  (S.view==='start'?$('#v-start'):$('#v-base')).append(box);box.scrollIntoView({behavior:'smooth'});
}

/* ---------- shell ---------- */
function render(){
  const v=S.admin?'admin':!S.code?'start':S.tab;
  if(S.view!==v){document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));S.view=v;window.scrollTo(0,0)}
  $('#tabs').hidden=!S.code||S.admin;$('#adminBtn').hidden=!S.isAdmin||S.admin;
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  const hc=$('#hdrCode');hc.hidden=!S.code;if(S.code)hc.querySelector('b').textContent=S.code;
  if(v==='start'){$('#startPet').innerHTML=petSVG(0,2);$('#modeNote').textContent=S.mode==='loading'?'連線中…':S.mode==='live'?'已連線：隊伍資料會在所有隊員之間即時同步':(S.fbErr?'⚠️ Firebase 連線失敗（'+S.fbErr+'），目前是示範模式。請關掉其他浪浪雷達分頁後重新整理。':'示範模式：尚未設定 Firebase，資料只存在這個畫面');$('#modeNote').hidden=S.mode==='live'}
  if(v==='map')renderMap();
  if(v==='base')renderBase();
  if(v==='sos')renderSosView();
  document.querySelector('.sosbtn').hidden=!!S.code&&!S.admin;
  if(TRAIL&&!document.getElementById('trailTag'))document.querySelector('header h1').insertAdjacentHTML('beforeend','<small id="trailTag" class="ttag">足跡版</small>')
  if(v==='admin')renderAdmin();
  if(v==='map')renderRecent();
  setTimeout(syncCam,0);
  setTimeout(surveyBanner,0);
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-tab]');if(t){if(S.battle)stopBattle();S.bDone=false;S.tab=t.dataset.tab;if(S.pick){S.pick=false;$('#mapfig').classList.remove('pick')}render();return}
  if(e.target.id==='sos'){$('#sos').hidden=true;return}
  if(e.target.id==='locHelp'){e.target.remove();return}
  const tdb=e.target.closest('[data-tdog]');if(tdb){S.tdog=tdb.dataset.tdog||null;renderTrailMap();return}
  const tvb=e.target.closest('[data-tview]');if(tvb){S.tview=tvb.dataset.tview;if(S.tview==='list')trkAct('list');renderTrailMap();if(S.tview==='map')$('#mapfig').scrollIntoView({behavior:'smooth',block:'center'});return}
  const tr=e.target.closest('[data-trange]');if(tr){S.trange=tr.dataset.trange;const mo=MAPS[S.view==='admin'?'amap':'map'];if(mo)mo.fitted=false;S.view==='admin'?renderAdminMap():renderMap();return}
  const isc=e.target.closest('[data-isc]');if(isc){S.isl={scene:isc.dataset.isc,edit:false,sel:null};renderIsland();return}
  const ca=e.target.closest('[data-act^="cat"],[data-act=classifyQuick]');
  if(ca&&S.isAdmin){const a=ca.dataset.act,id=ca.dataset.id;
    if(a==='catSeed'){seedCatalog(true);return}
    if(a==='catAdd'){const n=$('#catNewName').value.trim();if(!n){toast('請輸入名字');return}const nid=newId();gstore.put('catalog',nid,{name:n.slice(0,12),sex:'',notes:'',looks:'',active:true,order:900+(S.catalog||[]).length,refs:[],createdAt:now()}).then(()=>toast('已新增「'+n+'」，分類照片時就能選牠'));return}
    if(a==='catActive'){const d=catFind(id);if(d)gstore.patch('catalog',id,{active:d.active===false});return}
    if(a==='catEdit'){const d=catFind(id);if(!d)return;const v=prompt('「'+d.name+'」的外觀描述（毛色分布、白毛位置、耳朵、體型、項圈）',d.looks||'');if(v!=null)gstore.patch('catalog',id,{looks:v.slice(0,120)});return}
    if(a==='classifyQuick'){const [c,sid]=ca.dataset.key.split('|');ca.disabled=true;classifyOne(c,sid,ca.dataset.dog,'').then(ok=>{if(ok){toast('已歸類');renderClassify()}});return}
  }
  const inf=e.target.closest('[data-incf]');if(inf){S.incFilt=inf.dataset.incf;renderIncidents();return}
  const ud=e.target.closest('[data-udays]');if(ud){S.uDays=ud.dataset.udays==='est'?'est':+ud.dataset.udays;renderUsage();return}
  const us=e.target.closest('[data-usel]');if(us&&S.admin){S.uSel=us.dataset.usel||null;renderUsage();$('#a-usage').scrollIntoView({behavior:'smooth',block:'start'});return}
  const rf=e.target.closest('[data-rfilt]');if(rf){S.rFilt=rf.dataset.rfilt;renderReports();return}
  const ph=e.target.closest('[data-photo]');if(ph){const [c,id]=ph.dataset.photo.split('|');openPhoto(c,id,ph.getAttribute('src'));return}
  const zm=e.target.closest('[data-zoom]');if(zm){const b=document.createElement('div');b.className='sheet';b.innerHTML=`<div class="sheetbox" style="padding:8px" data-act="zoomClose"><img src="${zm.dataset.zoom}" style="width:100%;border-radius:12px;display:block" alt=""></div>`;b.addEventListener('click',()=>b.remove());document.body.append(b);return}
  const at=e.target.closest('[data-at]');if(at){S.aTab=at.dataset.at;if(at.dataset.at==='sos')S.sosDraft=null;renderAdmin();if(!S.A&&!['missions','sos'].includes(S.aTab))loadAdmin();return}
  const as=e.target.closest('[data-asel]');if(as){S.aSel=S.aSel===as.dataset.asel?null:as.dataset.asel;if(MAPS.amap)MAPS.amap.fitted=false;renderAdminMap();$('#amapfig').scrollIntoView({behavior:'smooth',block:'start'});return}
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
  if(act==='aSelClear'){S.aSel=null;if(MAPS.amap)MAPS.amap.fitted=false;renderAdminMap();return}
  if(act==='shoot'){shoot();return}
  if(act==='surveyOpen'){openSurvey();return}
  if(act==='surveySkip'){const c=surveyCfg();if(c)ls.set('lr_survey_skip',c.id);surveyBanner();toast('之後可以在基地找到問卷');return}
  if(act==='surveyClose'){const b=$('#surveySheet');if(b)b.remove();return}
  if(act==='surveySend'){sendSurvey(a);return}
  if(S.isAdmin&&act==='svToggle'){const c={...(surveyCfg()||SURVEY_DEFAULT)};if(!c.formUrl){toast('請先貼上 Google 表單連結');return}c.active=!c.active;write(()=>gstore.put('config','survey',{...c,t:now()})).then(ok=>{if(ok){S.survey=c;renderSurveyAdmin();toast(c.active?(c.mail===false?'問卷已開放，所有人打開 App 都會看到':'問卷已開放，15 分鐘內會寄 Gmail 通知'):'問卷已暫停',5000)}});return}
  if(S.isAdmin&&act==='svMail'){const c={...(surveyCfg()||SURVEY_DEFAULT),mail:a.checked};write(()=>gstore.put('config','survey',{...c,t:now()})).then(ok=>{if(ok){S.survey=c;renderSurveyAdmin()}});return}
  if(S.isAdmin&&act==='svEdit'){surveyEdit();return}
  if(S.isAdmin&&act==='svUrlSave'){const u=$('#svUrl').value.trim();if(u&&!/^https:\/\/(docs\.google\.com\/forms|forms\.gle)\//.test(u)){toast('請貼 Google 表單的連結');return}
    const c={...(surveyCfg()||SURVEY_DEFAULT),formUrl:u,id:(surveyCfg()&&surveyCfg().formUrl===u)?surveyCfg().id:'g'+Date.now().toString(36)};
    write(()=>gstore.put('config','survey',{...c,t:now()})).then(ok=>{if(ok){S.survey=c;renderSurveyAdmin();toast('已儲存')}});return}
  if(S.isAdmin&&act==='svCsvUse'){(async()=>{if(!S.sess)await loadSessions();if(!S.A)await loadAdmin();S.svRes=[];surveyCSVUse()})();return}
  if(S.isAdmin&&act==='svReload'){S.svRes=null;renderSurveyAdmin();return}
  if(S.isAdmin&&act==='svCsv'){(async()=>{if(!S.sess)await loadSessions();if(!S.A)await loadAdmin();surveyCSV()})();return}
  if(act==='zoomTog'){setZoom(ZM.z<1.9?2:ZM.z<4.9&&ZM.max>=5?5:1);return}
  if(act==='linkMake'){linkMake();return}
  if(act==='linkUse'){linkUse();return}
  if(act==='uReload'&&S.isAdmin){S.sess=null;renderUsage();return}
  if(act==='scanInvalid'&&S.isAdmin){scanInvalid(a);return}
  if(act==='markInvalid'&&S.isAdmin){const [c,sid]=a.dataset.key.split('|');const g=S.A.groups.find(x=>x.code===c),s=g&&g.sightings.find(x=>x.id===sid);if(!s)return;
    const why=prompt('標記為無效的原因：\n1 沒有拍到狗\n2 重複回報\n3 翻拍螢幕或網路圖片\n4 其他（直接輸入文字）','1');if(why==null)return;
    const reason={'1':'照片中沒有拍到狗','2':'重複回報','3':'翻拍螢幕或網路圖片'}[why.trim()]||why.trim().slice(0,40)||'管理員標記無效';
    setInvalid(g,s,reason).then(ok=>{if(ok){toast('已標記無效');renderClassify()}});return}
  if(act==='goCam'){$('#reportBox').scrollIntoView({behavior:'smooth',block:'start'});return}
  if(act==='incOpen'){openIncident(a.dataset.sid);return}
  if(act==='incClose'){const b=$('#incSheet');if(b)b.remove();return}
  if(act==='incSend'){sendIncident(a);return}
  if((act==='incStatus'||act==='incNote')&&S.isAdmin){const x=(S.incAll||[]).find(y=>y.id===a.dataset.id);if(!x)return;let patch;
    if(act==='incStatus')patch={status:a.dataset.st,updatedAt:now()};
    else{const fw=prompt('轉交給哪個單位？（沒有就留空）',x.forwardedTo||'');if(fw==null)return;const nt=prompt('備註（玩家看不到）',x.adminNote||'');if(nt==null)return;patch={forwardedTo:fw.trim().slice(0,60),adminNote:nt.trim().slice(0,200),updatedAt:now()};if(patch.forwardedTo&&x.status!=='done')patch.status='sent'}
    write(()=>gstore.patch('incidents',x.id,patch)).then(ok=>{if(ok){Object.assign(x,patch);renderIncidents();toast('已更新')}});return}
  if(act==='pick'){S.pick=true;S.tab='map';render();$('#mapfig').classList.add('pick');$('#mapfig').scrollIntoView({behavior:'smooth',block:'center'});if(!S.draft.loc)locateMe()}
  if(act==='cancelPick'){S.pick=false;$('#mapfig').classList.remove('pick');render();$('#reportBox').scrollIntoView({behavior:'smooth',block:'start'})}
  if(act==='toggleAdd'){const f=$('#addDog');f.hidden=!f.hidden}
  if(act==='addDog'){
    const nm=$('#dName').value.trim().slice(0,12);if(!nm){toast('請輸入名字');return}
    const tid=$('#dTrk').value.trim().slice(0,16),c=MAPS.map?(()=>{const z=MAPS.map.m.getCenter();return {lat:z.lat,lng:z.lng}})():CENTER;
    if(await write(()=>store.put(S.code,'dogs',newId(),{name:nm,features:$('#dFeat').value.trim().slice(0,60),tracker:tid?{id:tid,lat:c.lat,lng:c.lng,offline:false}:null,lat:c.lat,lng:c.lng,createdAt:now(),by:S.uid}))){['#dName','#dFeat','#dTrk'].forEach(s=>$(s).value='');$('#addDog').hidden=true;toast('已登記 '+nm)}
  }
  if(act==='toggleTrk'){const d=S.dogs.find(x=>x.id===a.dataset.id);if(d&&d.tracker)write(()=>store.patch(S.code,'dogs',d.id,{tracker:{...d.tracker,offline:!d.tracker.offline,lastPing:now()}}))}
  if(act==='up'){if(gameState().cans<3)return;a.disabled=true;if(await write(()=>store.put(S.code,'upgrades',newId(),{t:now(),uid:S.uid,dogId:a.dataset.id})))toast('強化成功！');}
  if(act==='battle')startBattle();
  if(act==='admin'){if(S.battle)stopBattle();S.admin=true;render();if(!S.A)loadAdmin()}
  if(act==='adminLogin')adminLogin();
  if(act==='bind')bindGoogle();
  if(act==='restore')restoreGoogle();
  if(act==='redirLogin'){try{await redirectLogin(a.dataset.next)}catch(e){console.error(e);toast('登入失敗：'+(e.code||''),6000)}}
  if(act==='copyUid'){try{await navigator.clipboard.writeText(S.uid);toast('已複製')}catch{toast(S.uid)}}
  if(act==='adminExit'){S.admin=false;S.view=null;render()}
  if(act==='aReload')loadAdmin();
  if(act==='classify'){const [code,sid]=a.dataset.key.split('|');const sel=document.querySelector(`[data-csel="${CSS.escape(a.dataset.key)}"]`),nm=document.querySelector(`[data-cname="${CSS.escape(a.dataset.key)}"]`);a.disabled=true;if(await classifyOne(code,sid,sel.value,nm.value)){toast('已歸類');renderClassify()}else a.disabled=false}
  if(act==='aiClassifyAll'){a.disabled=true;await aiClassifyAll(a)}
  if(act==='locate')locateMe();
  if(act==='walkStart')startWalk();
  if(act==='petTap')petTap();
  if(act==='islEdit'){S.isl.edit=!S.isl.edit;S.isl.sel=null;renderIsland()}
  if(act==='decoBack'){const sc=S.isl.scene;S.layout[sc]=(S.layout[sc]||[]).filter(x=>x.id!==S.isl.sel);S.isl.sel=null;saveLayout();renderIsland()}
  if(act==='placeDeco'){const sc=S.isl.scene;S.layout=S.layout||{};S.layout[sc]=(S.layout[sc]||[]).concat([{id:newId(),k:a.dataset.id,x:120+Math.round(Math.random()*160),y:sc==='island'?190+Math.round(Math.random()*40):200+Math.round(Math.random()*70)}]);S.isl.edit=true;saveLayout();renderIsland();toast('已擺放，拖曳可以移動位置')}
  if(act==='makeDeco'){const d=DECOS.find(x=>x.id===a.dataset.id),inv=inventory();if(d&&canMake(d.cost,inv)){a.disabled=true;if(await write(()=>store.put(S.code,'crafts',newId(),{uid:S.uid,t:now(),deco:d.id,cost:d.cost,xp:5})))toast(d.icon+' 做好了'+d.name+'！')}}
  if(act==='wear'){const d=DECOS.find(x=>x.id===a.dataset.id);if(d){S.layout=S.layout||{};const w={...(S.layout.wear||{})};w[d.slot]=w[d.slot]===d.id?'':d.id;S.layout.wear=w;saveLayout();renderIsland();render()}}

  if(act==='craft'){const rc=RECIPES.find(x=>x.id===a.dataset.id),inv=inventory();if(rc&&Object.entries(rc.cost).every(([k,n])=>inv[k]>=n)){a.disabled=true;if(await write(()=>store.put(S.code,'crafts',newId(),{uid:S.uid,t:now(),recipe:rc.id,cost:rc.cost,xp:rc.xp})))toast(rc.icon+' 做好了'+rc.name+'！吉祥物很開心，+'+rc.xp+' 經驗')}}
  if(act==='walkStop')stopWalk();
  if(act==='locHelpClose'){const m=$('#locHelp');m&&m.remove()}
  if(act==='fitAll')fitAll($('#map'),TRAIL?trailPts(S.sightings):points());
  if(act==='afitAll'&&S.A)fitAll($('#amap'),adminPoints());
  if(act==='sos'){renderSos();$('#sos').hidden=false;$('.sheetx').focus()}
  if(act==='sosClose')$('#sos').hidden=true;
  if(act==='sosAdd'){S.sosDraft.push({name:'',phone:'',desc:''});renderSosEdit()}
  if(act==='sosDel'){S.sosDraft.splice(+a.dataset.i,1);renderSosEdit()}
  if(act==='sosSave'){
    const items=S.sosDraft.map(c=>({name:String(c.name||'').trim().slice(0,30),phone:String(c.phone||'').trim().slice(0,20),desc:String(c.desc||'').trim().slice(0,60)})).filter(c=>c.name&&telOf(c.phone));
    const ok2=F?await write(()=>F.setDoc(F.doc(F.db,'config','contacts'),{items,updatedAt:now(),by:S.uid})):(S.contacts=items,true);
    if(ok2){S.sosDraft=null;toast('已儲存緊急電話名單');renderSosEdit()}
  }
  if(act==='delTeam'){const g=S.A&&S.A.groups.find(x=>x.code===a.dataset.code);confirmDel(a,'隊伍「'+((g&&g.info.teamName)||a.dataset.code)+'」',st=>delTeam(a.dataset.code,st))}
  if(act==='delUser')confirmDel(a,'使用者「'+name(a.dataset.uid)+'」',()=>delUser(a.dataset.uid,a.dataset.code||null));
  if(act==='mPublish')publishMission();
  if(act==='mToggle'){const m=S.missions.find(x=>x.id===a.dataset.id);if(m)write(()=>gstore.patch('missions',m.id,{closed:!m.closed}))}
  if(act==='checkin'){a.disabled=true;await checkin(a.dataset.id,a.dataset.uid)}
  if(act==='sign')setSign(a.dataset.id,true);
  if(act==='unsign')setSign(a.dataset.id,false);
  if(act==='flag'){if(await write(()=>store.flag(S.code,a.dataset.id)))toast('已檢舉，這筆回報不再計分')}
  if(act==='gps'&&S.draft)autoLocate(S.draft,a);
  if(act==='install'){if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null;$('#installBtn').hidden=true}}
  if(act==='retreat'||act==='backBase'){stopBattle();S.bDone=false;renderBase()}
  if(act==='copy'){const c=S.code||S.pendingCode,url=location.origin+location.pathname,msg=`一起來守護街上的毛孩！打開浪浪雷達 ${url} ，選「加入朋友的隊伍」，輸入隊伍代碼：${c}`;if(navigator.share){try{await navigator.share({title:'浪浪雷達',text:msg});return}catch(e){if(e&&e.name==='AbortError')return}}try{await navigator.clipboard.writeText(msg);toast('已複製邀請訊息')}catch{toast('隊伍代碼：'+c)}}
  if(act==='leave'){saveMe(null);unsubs.forEach(f=>f());unsubs=[];S.code=null;ls.set('lr_code',null);S.group=null;S.dogs=[];S.sightings=[];S.upgrades=[];S.clears=[];S.members=[];S.sel=null;stopBattle();stStep('stChoose');render()}
});
setInterval(()=>{if(S.view==='map'&&!S.pick)renderMap();if(S.view==='admin'&&S.aTab==='map'&&S.A)renderAdminMap()},15000);
setInterval(()=>{if(S.admin&&S.A&&S.aTab==='reports'&&!document.hidden)loadAdmin()},60000);

let deferredPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').hidden=false});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(isIOS&&!standalone)$('#iosTip').hidden=false;
if('serviceWorker' in navigator&&location.protocol==='https:'){
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!sessionStorage.swReload){sessionStorage.swReload=1;location.reload()}});
  navigator.serviceWorker.register(TRAIL?'../sw.js':'sw.js').then(r=>r.update()).catch(()=>{});
}
// 舊版頁面殼配到新版程式時，自動抓最新版重新整理一次
if(window.HTML_VER!==APP_VER&&!sessionStorage.verFix){sessionStorage.verFix=1;(window.caches?caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))):Promise.resolve()).finally(()=>location.reload())}else if(window.HTML_VER===APP_VER){delete sessionStorage.verFix}
$('#nick').value=ls.get('lr_nick')||'';
render();
(async()=>{
  const cfg=window.FIREBASE_CONFIG||{};
  if(cfg.apiKey&&!/貼上/.test(cfg.apiKey)){
    try{
      const V='13.3.0',B=`https://www.gstatic.com/firebasejs/${V}/`;
      const [A,Au,Fs]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
      const app=A.initializeApp(cfg),auth=Au.getAuth(app);
      let db;try{db=Fs.initializeFirestore(app,{localCache:Fs.persistentLocalCache({tabManager:Fs.persistentMultipleTabManager()})})}catch(e){console.warn(e);db=Fs.getFirestore(app)}
      await auth.authStateReady();
      // 只有剛從 Google 登入頁跳回來時才需要讀登入結果（省一次網路等待）
      let hadRedirect=false;try{hadRedirect=!!sessionStorage.getItem('lr_after')}catch{}
      if(hadRedirect)try{await Au.getRedirectResult(auth)}catch(e){
        if(e&&e.code==='auth/credential-already-in-use'){const cred=Au.GoogleAuthProvider.credentialFromError(e);if(cred){ls.set('lr_code',null);await Au.signInWithCredential(auth,cred)}}
        else{console.error(e);S.redirErr=e}
      }
      const user=auth.currentUser||(await Au.signInAnonymously(auth)).user;
      AU=Au;AUTH=auth;
      S.uid=user.uid;F={...Fs,db};
      // AI 模組在背景載入，不擋 App 開啟
      if(window.AI_REVIEW&&window.AI_REVIEW.enabled)(async()=>{try{const Ai=await import(B+'firebase-ai.js');const ai=Ai.getAI(app,{backend:new Ai.GoogleAIBackend()});const names=[].concat(window.AI_REVIEW.models||window.AI_REVIEW.model||[]);AIM={names,i:0,get:k=>Ai.getGenerativeModel(ai,{model:names[k]})}}catch(e){console.error(e);AIM=null}})();
    }catch(e){console.error(e);F=null;S.fbErr=(e&&(e.code||e.message))||'unknown';toast('Firebase 連線失敗：'+S.fbErr,8000)}
  }
  S.mode=F?'live':'demo';
  if(!F&&/[?&]mockai/.test(location.search))AIM={names:['mock'],i:0,get:()=>({generateContent:async()=>{await new Promise(r=>setTimeout(r,400));return {response:{text:()=>window.__aiReply||'{}'}}}})};
  const adminP=checkAdmin().then(()=>{if(S.isAdmin)render()});
  subGlobal();
  // 網址加 #admin 直接進後台
  if(location.hash==='#admin')adminP.then(()=>{if(S.isAdmin){S.admin=true;render();if(!S.A)loadAdmin()}else adminLogin()});
  let after='';try{after=sessionStorage.getItem('lr_after')||'';sessionStorage.removeItem('lr_after')}catch{}
  if(after&&F){setTimeout(()=>{if(S.redirErr)authErrBox(S.redirErr,after);else if(AUTH.currentUser&&!AUTH.currentUser.isAnonymous)afterGoogle(after==='restore'?'bind':after)},300)}
  let saved=ls.get('lr_code');
  if(F){
    // 這支手機記得隊伍：直接進去，隊伍是否還在改成背景確認（少等兩次網路）
    if(saved){
      S.nick=ls.get('lr_nick')||'隊員';enter(saved,true);
      store.getGroup(saved).then(g=>{if(g===null&&S.code===saved){ls.set('lr_code',null);S.code=null;toast('這個隊伍已經不在了，請重新加入或建立隊伍');render()}}).catch(e=>console.warn(e));
      return;
    }
    try{const me=await F.getDoc(F.doc(F.db,'users',S.uid));if(me.exists()){const d=me.data();if(d.code)saved=d.code;if(d.nick&&!ls.get('lr_nick')){ls.set('lr_nick',d.nick);$('#nick').value=d.nick}}}catch(e){console.warn(e)}
    if(saved){
      let g,failed=false;try{g=await store.getGroup(saved)}catch(e){failed=true;console.warn(e)}
      if(g||failed){S.nick=ls.get('lr_nick')||'隊員';enter(saved,true);return}
      ls.set('lr_code',null);
    }
  }
  render();fillDogSel();
})();

}

document.addEventListener('keydown',e=>{if(e.key==='Escape'){const m=document.getElementById('sos');if(m&&!m.hidden)m.hidden=true}});
