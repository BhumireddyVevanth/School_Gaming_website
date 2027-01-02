/* ===== Online mode: the same app, with data kept in the school's Supabase database =====
   Each person downloads only what the database allows them to see, and every change is
   sent back as small records. Screens and features are unchanged. */
const CFG=window.CA_CFG||{};
const ONLINE={uid:null,snap:new Map(),dirty:false,busy:false,timer:0,closing:false,lastPull:0,errShown:0,bulkUntil:0,status:'idle',rev:0,editing:false,leaving:false};
const loginEmail=u=>String(u||'').trim().toLowerCase()+'@'+(CFG.domain||'pallavi.cipheracademy.app');

/* requests sent as plain values, so the app also works inside previews and embedded windows */
function plainFetch(input,init){const o=Object.assign({},init||{});let url=input;
 if(input&&typeof input==='object'&&'url'in input){url=input.url;if(!o.method)o.method=input.method;if(!o.headers&&input.headers)o.headers=input.headers}
 if(o.headers&&typeof o.headers==='object'&&typeof o.headers.forEach==='function'&&!Array.isArray(o.headers)){const h={};o.headers.forEach((v,k)=>{h[k]=v});o.headers=h}
 if(window.top!==window.self)delete o.signal;
 return window.fetch(String(url),o)}
/* ---------- thin wrapper around the Supabase client (a test double can replace it) ---------- */
let SBC=null;
/* each browser tab keeps its own sign-in. One shared sign-in made an admin tab send its changes as the
   student or parent who had signed in from another tab, and the database refused them */
const TAB={id:null,
 who(){if(this.id===null){let t='';try{t=sessionStorage.getItem('caTab')||localStorage.getItem('caLast')||''}catch(e){}this.id=t==='-'?'':t}return this.id},
 pick(id){if(id===this.id)return;this.id=id;try{sessionStorage.setItem('caTab',id);localStorage.setItem('caLast',id);
  /* forget sign-ins that no open tab has used for a day */
  Object.keys(localStorage).filter(k=>k.startsWith('caAuth:')&&k!=='caAuth:'+id).forEach(k=>{let x=0;try{x=JSON.parse(localStorage.getItem(k)).expires_at*1000}catch(e){}if(!(x>Date.now()-864e5))localStorage.removeItem(k)})}catch(e){}},
 getItem(k){try{const old=localStorage.getItem('caAuth');if(old){/* kept by an earlier version of the app */localStorage.removeItem('caAuth');const id=(JSON.parse(old).user||{}).id;if(id){localStorage.setItem('caAuth:'+id,old);if(!this.id){this.id=null;localStorage.setItem('caLast',id)}}}const id=this.who();return id?localStorage.getItem(k+':'+id):null}catch(e){return null}},
 setItem(k,v){try{if(k==='caAuth'){const id=(JSON.parse(v).user||{}).id;if(id)this.pick(id)}localStorage.setItem(k+':'+this.who(),v)}catch(e){}},
 removeItem(k){try{const id=this.who();if(!id)return;localStorage.removeItem(k+':'+id);if(k==='caAuth'){if(localStorage.getItem('caLast')===id)localStorage.removeItem('caLast');sessionStorage.setItem('caTab','-');this.id=''}}catch(e){}}};
const API=window.__API_MOCK__||{
 init(){if(!window.supabase)throw new Error('The online library did not load. Check the internet connection.');SBC=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'caAuth',storage:TAB},global:{fetch:plainFetch}})},
 async uid(){const{data}=await SBC.auth.getSession();return data&&data.session?data.session.user.id:null},
 /* who the database will see; null when signed out. A lost connection counts as an error, not as signed out */
 async who(){const{data,error}=await SBC.auth.getSession();if(error&&(isNetErr(error)||error.name==='AuthRetryableFetchError'))throw new Error('Failed to fetch');return data&&data.session?data.session.user.id:null},
 async signIn(u,p){const{data,error}=await SBC.auth.signInWithPassword({email:loginEmail(u),password:p});if(error)throw error;return data.user.id},
 async signOut(){try{await SBC.auth.signOut({scope:'local'})}catch(e){}},
 async setMyPassword(p){const{error}=await SBC.auth.updateUser({password:p});if(error)throw error},
 async rpc(n,a){const{data,error}=await SBC.rpc(n,a||{});if(error)throw error;return data},
 async all(table){const out=[];for(let from=0;;from+=1000){const{data,error}=await SBC.from(table).select('*').range(from,from+999);if(error)throw error;out.push(...data);if(data.length<1000)break}return out},
 async upsert(table,rows){for(let i=0;i<rows.length;i+=200){const{error}=await SBC.from(table).upsert(rows.slice(i,i+200));if(error)throw error}},
 async update(table,id,patch){const{data,error}=await SBC.from(table).update(patch).eq('id',id).select('id');if(error)throw error;if(!data||!data.length)throw new Error('Not allowed to change this record')},
 async del(table,col,ids){for(let i=0;i<ids.length;i+=200){const{error}=await SBC.from(table).delete().in(col,ids.slice(i,i+200));if(error)throw error}}
};

/* ---------- app data  <->  database rows ---------- */
const KV_KEYS=['school','sections','settings','updates','portal','site'];
const PROFILE_COLS=['id','role','username','section','sections','children','disabled'];
const LOCAL_ONLY=['hash','salt','initPass','_stub','_pub','_pubIn'];
function pubOf(u){const s=statsRaw(u);const o={};for(const k in s)if(k!=='mStars'&&k!=='sStars')o[k]=s[k];return o}
function profileRow(u){const data={};for(const k in u)if(!PROFILE_COLS.includes(k)&&!LOCAL_ONLY.includes(k))data[k]=u[k];
 return{id:u.id,role:u.role,username:String(u.username||'').toLowerCase(),section:u.section||null,sections:u.sections||[],children:u.children||[],disabled:!!u.disabled,pub:u.role==='student'?pubOf(u):{},data}}
const monthOf=d=>String(d).slice(0,7);
function toRows(d){const m=new Map();const R=(id,o)=>m.set('r:'+id,Object.assign({t:'records',id,section:null,student_id:null,parent_id:null,teacher_id:null,to_roles:[],published:false},o));
 if(ME&&ME.role==='admin'){KV_KEYS.forEach(k=>{if(d[k]!==undefined)m.set('k:'+k,{t:'kv',key:k,data:d[k]})});m.set('k:meta',{t:'kv',key:'meta',data:{setupDone:!!d.setupDone,v:d.v||1,createdAt:d.createdAt||Date.now()}})}
 (d.users||[]).forEach(u=>{if(!u._stub)m.set('p:'+u.id,Object.assign({t:'profiles'},profileRow(u)))});
 (d.assignments||[]).forEach(a=>R(a.id,{kind:'asg',section:a.section,data:a}));
 (d.announcements||[]).forEach(a=>R(a.id,{kind:'ann',section:a.section,to_roles:a.to||['student','parent'],data:a}));
 (d.events||[]).forEach(a=>R(a.id,{kind:'evt',section:a.section,data:a}));
 (d.exams||[]).forEach(e=>{const{marks,...rest}=e;R(e.id,{kind:'exam',section:e.section,published:!!e.published,data:rest});Object.entries(marks||{}).forEach(([sid,mk])=>R('mk:'+e.id+':'+sid,{kind:'mark',section:e.section,student_id:sid,published:!!e.published,data:mk}))});
 Object.entries(d.attendance||{}).forEach(([sec,days])=>{const by={};Object.entries(days||{}).forEach(([day,map])=>Object.entries(map||{}).forEach(([sid,v])=>{const k=sid+'|'+monthOf(day);(by[k]=by[k]||{})[day]=v}));
  Object.entries(by).forEach(([k,data])=>{const[sid,mo]=k.split('|');R('att:'+sec+':'+sid+':'+mo,{kind:'att',section:sec,student_id:sid,data})})});
 (d.threads||[]).forEach(t=>R(t.id,{kind:'thr',section:(DB.user(t.studentId)||{}).section||null,student_id:t.studentId||null,parent_id:t.parentId||null,teacher_id:t.to==='teacher'?t.teacherId||null:null,data:t}));
 (d.doubts||[]).forEach(x=>R(x.id,{kind:'doubt',data:x}));
 return m}
/* ---------- never trust what comes back: anyone signed in can write their own rows directly,
   so ids, numbers and fixed choices are checked before any screen uses them ---------- */
const SAFE_ID=/^[\w:.-]{1,200}$/;
const num=v=>{const n=+v;return Number.isFinite(n)?n:0};
const arr=v=>Array.isArray(v)?v:[];
const objs=v=>arr(v).filter(x=>x&&typeof x==='object');
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const strs=(x,keys)=>keys.forEach(k=>{if(x[k]!=null&&typeof x[k]!=='string')x[k]=String(x[k])});
function cleanRecord(r){if(!SAFE_ID.test(r.id))return null;const x=plain(r.data);
 if(r.kind==='mark'){for(const k in x)x[k]=x[k]==null?null:num(x[k]);return x}
 if(r.kind==='att'){for(const k in x)if(!/^\d{4}-\d\d-\d\d$/.test(k)||!['P','A','L'].includes(x[k]))delete x[k];return x}
 x.id=r.id;strs(x,['title','body','alt','text','topic','subject','name','note','due','date','time','section','target','from','till']);
 if('img'in x&&!safeImg(x.img))delete x.img;
 if(r.kind==='asg'&&!['maths','science','code','project'].includes(x.kind))return null;
 if(r.kind==='evt'&&(!EVK[x.kind]||!x.date))return null;
 if(r.kind==='ann'&&x.to&&!Array.isArray(x.to))delete x.to;
 if(r.kind==='exam'){x.subjects=objs(x.subjects);x.subjects.forEach(s=>{s.n=String(s.n||'');s.max=num(s.max)||100})}
 if(r.kind==='thr'){x.msgs=objs(x.msgs);x.msgs.forEach(m=>strs(m,['text']));x.read=plain(x.read);x.subject=x.subject||'';if(!CAT[x.cat])x.cat='question';if(!['open','approved','declined','closed'].includes(x.status))x.status='open'}
 if(r.kind==='doubt'){x.answers=objs(x.answers);x.answers.forEach(a=>strs(a,['text']));x.reports=arr(x.reports);x.text=x.text||''}
 return x}
function cleanUserData(v){const d=Object.assign({},plain(v));d.name=String(d.name||'');strs(d,['cls','phone','subject']);if('rel'in d&&!['mother','father','other'].includes(d.rel))delete d.rel;
 ['minutes','stuck','last','created'].forEach(k=>{if(k in d)d[k]=num(d[k])});['saves','code','projects'].forEach(k=>{d[k]=plain(d[k])});
 Object.keys(d.code).forEach(k=>{const c=d.code[k]=plain(d.code[k]);if('stars'in c)c.stars=num(c.stars)});Object.keys(d.projects).forEach(k=>{d.projects[k]=plain(d.projects[k])});
 d.activity=objs(d.activity);if('seen'in d)d.seen=arr(d.seen);return d}
function cleanPub(v){const p=plain(v),o={};['mathsStars','mathsDone','sciStars','sciDone','codeStars','codeDone','proj','coins','xp','rp','mastered'].forEach(k=>{if(k in p)o[k]=num(p[k])});
 const m=plain(p.med);o.med={gold:num(m.gold),silver:num(m.silver),bronze:num(m.bronze)};o.rank=rankName(o.rp||0);return o}
function fromRows(kv,profiles,dir,records,secrets){const d=blankStore();kv.forEach(r=>{if(r.key==='meta')Object.assign(d,{setupDone:!!r.data.setupDone,v:r.data.v||1,createdAt:r.data.createdAt||d.createdAt});else d[r.key]=r.data});
 d.attendance={};d.exams=[];d.events=[];d.threads=[];d.doubts=[];d.assignments=[];d.announcements=[];
 const sec={};(secrets||[]).forEach(s=>sec[s.user_id]=s.init_pass);
 d.users=profiles.map(p=>{const u=Object.assign({saves:{},code:{},projects:{},activity:[],minutes:0,stuck:0},cleanUserData(p.data),{id:p.id,role:p.role,username:p.username,section:p.section,sections:p.sections||[],children:p.children||[],disabled:!!p.disabled,_pubIn:p.pub||{}});if(!u.section)delete u.section;if(sec[p.id])u.initPass=sec[p.id];return u});
 const have=new Set(d.users.map(u=>u.id));
 (dir||[]).forEach(x=>{if(have.has(x.id))return;d.users.push({id:x.id,role:x.role,name:x.name||'',section:x.section||undefined,sections:x.sections||[],children:[],subject:x.subject||undefined,username:x.username||'',disabled:!!x.disabled,_stub:true,_pub:cleanPub(x.pub),saves:{},code:{},projects:{},activity:[],minutes:0,created:0,last:0})});
 const exams={},marks=[];
 records.forEach(r=>{const x=cleanRecord(r);if(!x)return;r.data=x;switch(r.kind){case'asg':d.assignments.push(x);break;case'ann':d.announcements.push(x);break;case'evt':d.events.push(x);break;case'thr':d.threads.push(x);break;case'doubt':d.doubts.push(x);break;
  case'exam':exams[r.id]=Object.assign({},x,{marks:{}});break;case'mark':marks.push(r);break;
  case'att':{const A=d.attendance[r.section]=d.attendance[r.section]||{};Object.entries(x).forEach(([day,v])=>{(A[day]=A[day]||{})[r.student_id]=v});break}}});
 marks.forEach(r=>{const eid=r.id.split(':')[1];if(exams[eid])exams[eid].marks[r.student_id]=r.data});
 d.exams=Object.values(exams);const byAt=(a,b)=>(a.at||0)-(b.at||0);['assignments','announcements','events','threads','doubts','exams'].forEach(k=>d[k].sort(byAt));
 return d}
const rowKey=r=>JSON.stringify(r);
function takeSnapshot(){ONLINE.snap=new Map();toRows(DB.d).forEach((r,k)=>ONLINE.snap.set(k,rowKey(r)))}

/* stubs: classmates known only by name and rank summary */
const _statsRaw=statsRaw;
statsRaw=function(u){if(u&&u._stub){const p=u._pub||{};return Object.assign({mathsStars:0,mathsDone:0,sciStars:0,sciDone:0,codeStars:0,codeDone:0,proj:0,coins:0,med:{gold:0,silver:0,bronze:0},xp:0,rp:0,rank:rankName(0),mastered:0},p,{mStars:{},sStars:{}})}return _statsRaw(u)};

/* ---------- loading everything this person may see ---------- */
async function pullAll(stale){const[kv,profiles,dir,records,secrets,exStats]=await Promise.all([API.all('kv'),API.all('profiles'),API.rpc('school_directory'),API.all('records'),API.all('secrets').catch(()=>[]),API.rpc('exam_stats').catch(()=>[])]);
 if(stale&&stale())return false;
 DB.d=fromRows(kv,profiles,dir,records,secrets);DB.d._for=ONLINE.uid;
 if(['student','parent'].includes((DB.user(ONLINE.uid)||{}).role)){DB.d.examStats={};objs(exStats).forEach(x=>{DB.d.examStats[x.exam_id]={avg:num(x.average),hi:num(x.highest)}})}
 takeSnapshot();ONLINE.lastPull=Date.now();return true}
async function pullPublic(){const kv=await API.all('kv');DB.d=fromRows(kv,[],[],[],[]);DB.d._for=null;ONLINE.snap=new Map()}

/* ---------- sending changes ---------- */
/* the top bar stays empty while saving works; a problem is shown, and stays until the work is really saved */
function setStatus(s){ONLINE.status=s;if(s!=='saving')ONLINE.warn=s==='offline'||s==='error'?s:'';const w=ONLINE.warn||'',el=document.getElementById('syncPill');if(el){el.dataset.s=w;el.textContent={error:'Not saved',offline:'Offline'}[w]||'';el.title={error:'The last change could not be saved.',offline:'Your work will be saved when the internet is back.'}[w]||''}}
function queueSync(){if(!ONLINE.uid||ONLINE.closing||DB.d._for!==ONLINE.uid)return;ONLINE.dirty=true;ONLINE.rev++;setStatus('saving');clearTimeout(ONLINE.timer);ONLINE.timer=setTimeout(flush,350)}
async function flush(){if(ONLINE.busy){ONLINE.dirty=true;return}if(!ONLINE.dirty||!ONLINE.uid||DB.d._for!==ONLINE.uid)return;ONLINE.busy=true;ONLINE.dirty=false;let retry=false;
 try{const now=toRows(DB.d);const snap=ONLINE.snap;const changed=[],added=[],removed=[];
  now.forEach((r,k)=>{const s=snap.get(k);if(s===undefined)added.push([k,r]);else if(s!==rowKey(r)||(k[0]==='p'&&pendingPw(DB.user(r.id))))changed.push([k,r])});
  snap.forEach((s,k)=>{if(!now.has(k))removed.push([k,JSON.parse(s)])});
  ONLINE.errs=new Map();
  /* the sign-in of this tab may have ended elsewhere: ask for the password instead of sending changes that will be refused */
  if((changed.length||added.length||removed.length)&&API.who){ONLINE.out=await API.who()!==ONLINE.uid;if(ONLINE.out){ONLINE.busy=false;setStatus('error');askSignIn();return}}
  /* safety: never wipe a lot of records without asking */
  if(removed.length>25&&Date.now()>ONLINE.bulkUntil&&!confirm(`This will delete ${removed.length} records from the school's online database. Continue?`)){await pullAll();ONLINE.busy=false;render();setStatus('saved');return}
  const fails=[],no=(k,e)=>{fails.push(e);if(!ONLINE.errs.has(k))ONLINE.errs.set(k,e)};
  /* 1. new accounts */
  for(const[k,r]of added.filter(([k])=>k[0]==='p')){const u=DB.user(r.id);const pw=pendingPw(u)||u.initPass;
   try{if(!pw)throw new Error('No password for '+r.username);await API.rpc('create_member',{p_id:r.id,p_username:r.username,p_password:pw,p_role:r.role,p_section:r.section,p_sections:r.sections,p_children:r.children,p_data:r.data});
    if(r.role==='student')await API.update('profiles',r.id,{pub:r.pub}).catch(()=>{});u.initPass=pw;clearPw(u);snap.set(k,rowKey(profileRowT(u)))}catch(e){no(k,e);if(!isNetErr(e))removeLocalUser(u)}}
  /* 2. changed accounts: username, password, columns, then data key by key */
  for(const[k,r]of changed.filter(([k])=>k[0]==='p')){const u=DB.user(r.id);const old=JSON.parse(snap.get(k));/* each part that is stored is remembered, so a later refusal can be undone correctly */const did=x=>{Object.assign(old,x);snap.set(k,rowKey(old))};
   try{if(old.username!==r.username){await API.rpc('rename_member',{p_id:r.id,p_username:r.username});did({username:r.username})}
    const pw=pendingPw(u);if(pw){if(u.id===ONLINE.uid){await API.setMyPassword(pw);await API.rpc('clear_my_init_pass')}else{await API.rpc('set_member_password',{p_id:u.id,p_password:pw});u.initPass=pw}clearPw(u)}
    const cols={};['section','sections','children','disabled','pub'].forEach(c=>{if(JSON.stringify(old[c])!==JSON.stringify(r[c]))cols[c]=r[c]});
    if(Object.keys(cols).length){await API.update('profiles',r.id,cols);did(cols)}
    const set={},del=[];for(const key in r.data)if(JSON.stringify(r.data[key])!==JSON.stringify(old.data[key]))set[key]=r.data[key];for(const key in old.data)if(!(key in r.data))del.push(key);
    if(Object.keys(set).length||del.length)await API.rpc('patch_profile_data',{p_id:r.id,p_set:set,p_del:del});
    snap.set(k,rowKey(r))}catch(e){no(k,e)}}
  /* 3. records and school settings */
  const recUp=[...added,...changed].filter(([k])=>k[0]==='r'),kvUp=[...added,...changed].filter(([k])=>k[0]==='k');
  let recOk=true;
  if(recUp.length)try{await API.upsert('records',recUp.map(([,r])=>strip(r)));recUp.forEach(([k,r])=>snap.set(k,rowKey(r)))}catch(e){recOk=false;no('r',e)}
  if(kvUp.length)try{await API.upsert('kv',kvUp.map(([,r])=>({key:r.key,data:r.data})));kvUp.forEach(([k,r])=>snap.set(k,rowKey(r)))}catch(e){no('k',e)}
  /* 4. removals (only once the new and changed records are safely stored) */
  const recDel=removed.filter(([k])=>k[0]==='r');if(recDel.length&&recOk)try{await API.del('records','id',recDel.map(([,r])=>r.id));recDel.forEach(([k])=>snap.delete(k))}catch(e){fails.push(e)}
  for(const[k,r]of removed.filter(([k])=>k[0]==='p'))try{await API.rpc('delete_member',{p_id:r.id});snap.delete(k)}catch(e){fails.push(e)}
  if(fails.some(isNetErr)){console.warn('Offline, will retry',fails);retry=true;if(ONLINE.status!=='offline'&&!ONLINE.toldOffline){ONLINE.toldOffline=true;toast(niceErr(fails.find(isNetErr)),'err')}setStatus('offline')}
  else if(fails.length){console.warn('Online save problems',fails);setStatus('error');if(Date.now()-ONLINE.errShown>8000){ONLINE.errShown=Date.now();toast(niceErr(fails[0]),'err')}}else{ONLINE.toldOffline=false;setStatus('saved')}
 }catch(e){console.warn(e);setStatus(isNetErr(e)?'offline':'error');retry=true}
 ONLINE.busy=false;if(retry){ONLINE.dirty=true;clearTimeout(ONLINE.timer);ONLINE.timer=setTimeout(flush,5000)}else if(ONLINE.dirty)flush()}
function isNetErr(e){return navigator.onLine===false||/Failed to fetch|NetworkError|Load failed|network/i.test(String(e&&(e.message||e)||''))}
window.addEventListener('online',()=>{if(ONLINE.dirty&&!ONLINE.busy){clearTimeout(ONLINE.timer);flush()}});
/* is there work that has not reached the database? After a refused save, compare with what was last stored */
function unsent(){if(ONLINE.dirty||ONLINE.busy)return true;if(ONLINE.warn!=='error'||!ONLINE.uid||DB.d._for!==ONLINE.uid)return false;
 const now=toRows(DB.d);for(const[k,r]of now)if(ONLINE.snap.get(k)!==rowKey(r)||(k[0]==='p'&&pendingPw(DB.user(r.id))))return true;
 for(const k of ONLINE.snap.keys())if(k[0]!=='k'&&!now.has(k))return true;return false}
/* send everything that is waiting (a refused save is tried once more); false if some of it could not be sent */
async function drain(){clearTimeout(ONLINE.timer);if(unsent())ONLINE.dirty=true;for(let i=0;i<300&&(ONLINE.busy||ONLINE.dirty);i++){if(ONLINE.busy)await new Promise(r=>setTimeout(r,100));else{await flush();if(!ONLINE.busy&&(ONLINE.status==='offline'||ONLINE.status==='error'))break}}return !unsent()}
const profileRowT=u=>Object.assign({t:'profiles'},profileRow(u));
const strip=r=>{const{t,...o}=r;return o};
function pendingPw(u){return u&&typeof u.hash==='string'&&u.hash.startsWith('PW:')?u.hash.slice(3):null}
function clearPw(u){delete u.hash;delete u.salt}
function removeLocalUser(u){if(!u)return;DB.d.users=DB.d.users.filter(x=>x!==u);STATS_CACHE.clear()}
function niceErr(e){const m=String(e&&(e.message||e.msg||e)||'');if(/already taken|duplicate key/i.test(m))return'That username is already taken. Choose another.';if(/Could not find the function|schema cache|function .* does not exist/i.test(m))return'The school database is missing an update. Run supabase_setup.sql again in Supabase, then try once more.';if(/row-level security|Not allowed|permission/i.test(m))return'You are not allowed to change that. Nothing was saved.';if(/Failed to fetch|NetworkError|network/i.test(m))return'No internet connection. Changes will be sent when you are back online.';return'Could not save online: '+m.slice(0,140)}

/* forms wait here until the change is stored, and get the reason if it is not */
isStored=id=>ONLINE.snap.has('p:'+id);
saveNow=async function(what){DB.save();ONLINE.toldOffline=true;ONLINE.errShown=Date.now();await drain();while(ONLINE.busy)await new Promise(r=>setTimeout(r,100));
 if(ONLINE.status==='offline')return'No internet connection. Check it, then try again.';if(ONLINE.out)return'You were signed out, so this was not saved. Sign in again, then press the button once more.';
 const e=[].concat(what).map(k=>ONLINE.errs.get(k)).find(Boolean);return e?niceErr(e):''};
function askSignIn(){const me=DB.user(ONLINE.uid);if(!me||$('#reLogin'))return;const el=document.createElement('div');el.id='reLogin';el.innerHTML=`<form class="modal" role="dialog" aria-modal="true" aria-label="Sign in again"><h3>Sign in again</h3><p class="muted">You were signed out, perhaps in another tab. Enter your password to carry on. Anything not saved yet will then be saved.</p><label>Username<input name="username" autocomplete="username" value="${esc(me.username)}" readonly></label><label>Password<input name="p" type="password" autocomplete="current-password"></label><div class="err" role="alert"></div><div class="mActs"><button type="button" class="btn ghost" data-x>Later</button><button class="btn primary">Sign in</button></div></form>`;
 document.body.append(el);const f=el.firstChild,b=f.querySelector('.btn.primary');f.querySelector('[name=p]').focus();f.querySelector('[data-x]').onclick=()=>el.remove();
 f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await API.signIn(me.username,f.querySelector('[name=p]').value);ONLINE.out=false;el.remove();ONLINE.dirty=true;await flush();if(!unsent())toast('Signed in again.','ok')}catch(err){b.disabled=false;f.querySelector('.err').textContent=isNetErr(err)?'No internet connection. Check it, then try again.':'That password is not correct.'}}}

/* ---------- hook the app's storage, login, setup and logout ---------- */
DB.load=function(){return this.d};
DB.save=function(){STATS_CACHE.clear();queueSync()};
hashPass=async function(pw){return'PW:'+pw};          /* the real hashing happens inside Supabase */
const _setSession=setSession;
setSession=function(u){if(u)return _setSession(u);
 if(!ONLINE.uid){_setSession(null);return}if(ONLINE.leaving)return;ONLINE.leaving=true;
 (async()=>{const sent=await drain();ONLINE.leaving=false;if(!sent&&!confirm('Some changes have not been sent to the school yet. Sign out anyway and lose them?')){toast(ONLINE.status==='error'?'Still signed in. Your last change is not saved yet. Try again, or tell the school office.':'Still signed in. Your changes will be sent when the internet is back.');return}
  clearTimeout(ONLINE.timer);ONLINE.closing=true;ONLINE.dirty=false;_setSession(null);await API.signOut();ONLINE.uid=null;setStatus('idle');try{await pullPublic()}catch(e){}ONLINE.closing=false;boot()})()};
window.addEventListener('beforeunload',e=>{if(unsent()){e.preventDefault();e.returnValue=''}});

const _renderLogin=renderLogin;
renderLogin=function(portal){_renderLogin(portal);const f=$('#loginF');if(!f)return;
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f);const er=$('#loginErr');const btn=f.querySelector('button[type=submit]');btn.disabled=true;er.textContent='';
  try{const id=await API.signIn(d.get('u'),d.get('p'));ONLINE.uid=id;await pullAll();const u=DB.user(id);
   if(!u||u.disabled){await API.signOut();ONLINE.uid=null;await pullPublic();er.textContent='This account is switched off. Contact the school office.';btn.disabled=false;return}
   if(portal&&PORTALS[portal]&&u.role!==portal){await API.signOut();ONLINE.uid=null;await pullPublic();er.innerHTML=`This is a ${PORTALS[u.role][0].toLowerCase()} account. <a href="#/login/${u.role}" class="link">Open the ${PORTALS[u.role][0]} portal</a>`;btn.disabled=false;return}
   u.last=Date.now();logAct(u,'Signed in');_setSession(u);DB.save();location.hash='#/dashboard';boot()}
  catch(err){btn.disabled=false;const m=String(err&&err.message||err);er.textContent=/invalid login|invalid_credentials|Invalid/i.test(m)?'Username or password is incorrect.':/fetch|network/i.test(m)?'Cannot reach the school server. Check your internet connection.':'Sign-in failed: '+m.slice(0,120);f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),500)}}};

const _renderSetup=renderSetup;
renderSetup=function(){_renderSetup();const f=$('#setupF');if(!f)return;
 f.querySelector('.eyebrow').textContent='First-time setup · online';
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f);const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Creating the school…';
  try{const s=DB.d.school;s.name=d.get('name').trim();s.short=d.get('short').trim();s.crest=d.get('crest').trim().toUpperCase();
   const id=uid(),un=d.get('auser').trim().toLowerCase(),pw=d.get('apass');const admin=newUser({id,role:'admin',name:d.get('aname').trim(),username:un});
   await API.rpc('bootstrap_admin',{p_id:id,p_username:un,p_password:pw,p_data:profileRow(admin).data});
   ONLINE.uid=await API.signIn(un,pw);DB.d.users=[admin];DB.d._for=ONLINE.uid;_setSession(admin);ONLINE.snap=new Map();ONLINE.snap.set('p:'+id,rowKey(profileRowT(admin)));
   brandUpgrade();ensureUpdates();ensureSchool();ensureSite();ensurePortal();
   if(d.get('demo')){btn.textContent='Adding demo accounts… (about a minute)';await seedDemo()}
   DB.d.setupDone=true;ONLINE.bulkUntil=Date.now()+600000;ONLINE.dirty=true;await flush();toast('School created online. Welcome!','ok');location.hash='#/dashboard';boot()}
  catch(err){btn.disabled=false;btn.textContent='Create school';toast(/already set up/i.test(String(err.message))?'This school is already set up. Sign in instead.':'Setup failed: '+String(err.message||err).slice(0,140),'err')}}};

/* own password change: check the current password with the server */
['student','parent','teacher','admin'].forEach(r=>{const o=PAGES[r]&&PAGES[r].profile;if(!o)return;PAGES[r].profile=(pg,a)=>{o(pg,a);const f=$('#pwF');if(!f)return;
 f.onsubmit=async e=>{e.preventDefault();const d=new FormData(f);const er=$('#pwErr');if(d.get('n')!==d.get('c')){er.textContent='The new passwords do not match.';return}if(String(d.get('n')).length<6){er.textContent='Use at least 6 characters.';return}
  try{await API.signIn(ME.username,d.get('o'))}catch(err){er.textContent='Current password is wrong.';return}
  try{await API.setMyPassword(d.get('n'));await API.rpc('clear_my_init_pass').catch(()=>{});delete ME.initPass;f.reset();er.textContent='';toast('Password updated.','ok')}catch(err){er.textContent=niceErr(err)}}}});

/* backup page: export stays, restore and wipe are turned off online */
(()=>{const o=PAGES.admin.data;PAGES.admin.data=pg=>{o(pg);const imp=$('#imp');if(imp){const l=imp.closest('label')||imp;l.style.display='none'}const w=$('#wipe');if(w)w.remove();const wc=$('.warnCard',pg);if(wc)wc.remove(); /* it says the data is only in this browser */
 const rd=$('#rmDemo');if(rd)rd.addEventListener('click',()=>{ONLINE.bulkUntil=Date.now()+120000},true);
 pg.insertAdjacentHTML('beforeend',`<div class="card"><h3>Online database</h3><p class="muted">This school’s data is stored in its own Supabase database, so every phone and computer sees the same records. Download a backup above regularly. Restoring from a file is switched off online to protect live data; ask your platform manager if you need it.</p></div>`)}})();

/* remember when a page has unsaved entries (attendance taps, marks, forms) so a refresh does not wipe them */
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.pal3,#allP'))ONLINE.editing=true});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('#page'))ONLINE.editing=true});
const _render=render;render=function(){ONLINE.editing=false;return _render()};

/* refresh when someone comes back to the tab */
window.addEventListener('focus',async()=>{if(!ONLINE.uid||previewFrom()||ONLINE.leaving||ONLINE.editing||ONLINE.busy||ONLINE.dirty||Date.now()-ONLINE.lastPull<60000)return;if($('#modalWrap')||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))return;
 const rev=ONLINE.rev,off=()=>{ONLINE.dirty=false;setStatus('idle');setSession(null);toast('This account is switched off. Contact the school office.','err')};
 try{if(API.who&&await API.who()!==ONLINE.uid){if(ONLINE.uid&&!ONLINE.leaving)askSignIn();return}
  /* a refused change is tried again and kept, never replaced by the stored copy */
  if(unsent()){ONLINE.lastPull=Date.now();ONLINE.dirty=true;await flush();if(unsent()){const id=ONLINE.uid,mine=(await API.all('profiles')).find(p=>p.id===id);if(ONLINE.uid===id&&!ONLINE.leaving&&(!mine||mine.disabled))off();return}}
  if(!await pullAll(()=>!ONLINE.uid||ONLINE.rev!==rev||ONLINE.editing||ONLINE.leaving||previewFrom()||$('#modalWrap')))return;const me=DB.user(ONLINE.uid);if(!me||me.disabled){off();return}_setSession(me);brandUpgrade();ensureUpdates();ensureSchool();ensureSite();ensurePortal();render()}catch(e){}});

/* after a game: say "saved" only when the progress has really reached the school's database */
tellSaved=async function(){const id=ONLINE.uid;if(!id)return;ONLINE.toldOffline=true;ONLINE.errShown=Date.now(); /* this message replaces the general ones */
 const sent=await drain();if(ONLINE.uid!==id||ONLINE.leaving)return;
 if(sent&&ONLINE.status==='saved')toast('Progress saved to your account.','ok');
 else if(ONLINE.status==='error')toast('Your progress could not be saved. Keep this page open and tell your teacher.','err');
 else toast('You are offline. Keep this page open until the internet is back.','err')};

/* "Offline" / "Not saved" warning in the top bar */
(()=>{const o=shell;shell=function(){o();const tb=$('.topRight');if(tb&&!$('#syncPill'))tb.insertAdjacentHTML('afterbegin',`<span id="syncPill" class="syncPill" role="status"></span>`);setStatus(ONLINE.status)}})();

/* ---------- start ---------- */
const _boot=boot;
let ONLINE_READY=false;
boot=function(){if(ONLINE_READY)return _boot();onlineStart()};
async function onlineStart(){document.body.className='auth';$('#app').innerHTML=`<div class="bootLoad"><div class="crest big">${crestIn((window.CA_CFG&&CFG.crest)||BRAND.crest)}</div><p>Connecting to the school…</p></div>`;
 try{API.init();const ready=await API.rpc('school_ready');
  if(!ready){DB.d=blankStore();DB.d._for=null;ONLINE_READY=true;try{sessionStorage.removeItem('caSession')}catch(e){}return renderSetup()}
  const id=await API.uid();
  if(id){ONLINE.uid=id;await pullAll();const u=DB.user(id);if(u&&!u.disabled){try{sessionStorage.setItem('caSession',id)}catch(e){}}else{await API.signOut();ONLINE.uid=null;await pullPublic()}}
  else await pullPublic();
  DB.d.setupDone=true;ONLINE_READY=true;_boot()}
 catch(e){console.error(e);$('#app').innerHTML=`<div class="bootLoad"><h2>Can’t reach the school server</h2><p class="muted">${esc(String(e.message||e).slice(0,160))}</p><button class="btn primary" onclick="location.reload()">Try again</button></div>`}}
