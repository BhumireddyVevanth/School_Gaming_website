/* =========================================================
   CIPHER ACADEMY 2.0 — STAGES, EXAM ENGINE, MISTAKE NOTEBOOK
   Every upgraded chapter has 6 stages:
   D Discover · P Practice · C Challenge · M Master · X Board Exam · F Final Boss
   A stage opens only when every level of the stage before it has ⭐⭐ or more.
   ========================================================= */
const STAGES=['D','P','C','M','X','F'];
const STAGE_INFO={D:['DISCOVER','#38f9d7','See the idea come alive'],P:['PRACTICE','#7b8cff','Use it in puzzles'],C:['CHALLENGE','#ffb13d','Think on your own'],M:['MASTER','#ff4fd8','Competency, A-R and case studies'],X:['BOARD EXAM','#ffd23f','Timed CBSE-style paper'],F:['FINAL BOSS','#ff4d6d','Score 80% to master the chapter']};
function isStaged(ex){return typeof ex==='string'&&/^\d+[DPCMXF]$/.test(ex)}
function exTitle(ex){if(ex==='B')return'Warm-ups';if(isStaged(ex)){const c=ex.slice(-1),n=STAGES.indexOf(c);return c==='F'?'🏆 FINAL BOSS':`STAGE ${n+1} · ${STAGE_INFO[c][0]}`}return'Exercise '+ex}
function exColor(ex){return isStaged(ex)?STAGE_INFO[ex.slice(-1)][1]:null}
function prevStageEx(lv){const n=STAGES.indexOf(lv.ex.slice(-1));return n>0?lv.ex.slice(0,-1)+STAGES[n-1]:null}
function unlocked(idx){if(idx<=0)return true;const lv=LEVELS[idx],prev=LEVELS[idx-1];if(!lv)return false;if((S.stars[lv.id]||0)>0)return true;/* never lock a level a student already finished */
 if(isStaged(lv.ex)){if(prev&&prev.w===lv.w&&prev.ex===lv.ex)return !!S.stars[prev.id];const pe=prevStageEx(lv);if(!pe)return true;return LEVELS.filter(l=>l.w===lv.w&&l.ex===pe).every(l=>(S.stars[l.id]||0)>=2)}
 if(!prev||prev.w!==lv.w||prev.ex!==lv.ex)return true;return !!S.stars[prev.id]}
function lockMsg(k){const lv=LEVELS[k],prev=LEVELS[k-1];if(isStaged(lv.ex)&&!(prev&&prev.w===lv.w&&prev.ex===lv.ex)){const pe=prevStageEx(lv);return `🔒 Earn <b>⭐⭐ or more</b> on every <b>${STAGE_INFO[pe.slice(-1)][0]}</b> level to open <b>${STAGE_INFO[lv.ex.slice(-1)][0]}</b>. Replay any level with fewer stars.`}return '🔒 Finish the level before this one first.'}
function chapterMastered(w){return !!(S.mastered&&S.mastered[w])}

/* ---------- mistake notebook (every wrong answer, with the right answer and solution) ---------- */
function nbAdd(w,q,a,sol){S.notebook=S.notebook||[];const plain=String(q).replace(/<[^>]+>/g,' ').slice(0,220);if(S.notebook.some(n=>n.w===w&&n.p===plain))return;S.notebook.unshift({w,q,a,sol,p:plain,t:Date.now()});if(S.notebook.length>300)S.notebook.length=300;save()}
function nbCount(w){return (S.notebook||[]).filter(n=>n.w===w).length}
function openNotebook(w){const md=$('#modal');md.classList.add('on');const box=md.querySelector('.mbox');const list=(S.notebook||[]).filter(n=>n.w===w);
 box.innerHTML=`<div class="mTitle">📒 My Mistakes · ${WORLDS[w].name}</div><div style="color:var(--muted);margin:-6px 0 10px;font-size:14px">Every question you got wrong is saved here with the right answer. Read it, then try the level again.</div>${list.length?list.map((n,i)=>`<div class="nbItem"><div class="nbQ"><b>Q${i+1}.</b> ${n.q}</div><div class="nbA">✅ ${n.a}</div>${n.sol?`<div class="nbS">${n.sol}</div>`:''}<button class="btn sm ghost nbDone" data-t="${n.t}">✓ I understand now</button></div>`).join(''):'<div class="nbEmpty">No mistakes saved yet — great work! 🎉</div>'}<button class="btn" id="nbClose" style="margin-top:10px">Close</button>`;
 box.querySelectorAll('.nbDone').forEach(b=>b.onclick=()=>{S.notebook=S.notebook.filter(n=>String(n.t)!==b.dataset.t);save();sfx.click();openNotebook(w);if(MAPW!=null)renderMap()});
 $('#nbClose').onclick=()=>{md.classList.remove('on')}}

/* ---------- question items ----------
   {t:'mcq'|'ar'|'num'|'order', q, o:[options], a:index|number|[order], why:{i:text}, sol:'worked solution', mk:marks, unit} */
const AR_OPTS=['Both A and R are true, and R is the correct explanation of A.','Both A and R are true, but R is <b>not</b> the correct explanation of A.','A is true, but R is false.','A is false, but R is true.'];
function itemQ(it){return it.t==='ar'?`<div class="arBox"><div><b>Assertion (A):</b> ${it.A}</div><div><b>Reason (R):</b> ${it.R}</div></div>`:it.q}
function itemOpts(it){return it.t==='ar'?AR_OPTS:it.o}
function itemAns(it){if(it.t==='num')return `${it.a}${it.unit?' '+it.unit:''}`;if(it.t==='order')return '<ol class="ordSol">'+it.o.map(s=>`<li>${s}</li>`).join('')+'</ol>';return itemOpts(it)[it.a]}
function caseHead(it){return it.case?`<div class="caseBox"><b>📄 Case study:</b> ${it.case}</div>`:''}

/* practice mode: one item per round, instant feedback, misconception explained */
function itemRound(bank,pickN){return(ctx,i,me)=>{if(i===0)L.seq=pickN?shuffle(bank.slice()).slice(0,pickN):bank.slice();const it=L.seq[i];renderItem(ctx,me,it)}}
function renderItem(ctx,me,it){const st=ctx.stage;const solHtml=`<div class="solBox"><b>Worked solution</b>${it.sol}</div>`;
 st.appendChild(el('div','q',`${caseHead(it)}<div class="qTag">${it.t==='ar'?'ASSERTION – REASON':it.case?'CASE STUDY':it.tag||'QUESTION'}${it.mk?` · ${it.mk} mark${it.mk>1?'s':''}`:''}</div>${itemQ(it)}`));
 ctx.hints(it.hints||[it.nudge?it.nudge:it.t==='ar'?'First decide: is A true? Then: is R true? Only then ask: does R explain A?':it.t==='order'?'Ask: what must be true just after the last step you placed?':'Read every number in the question again and write what is given.'],null,it.t==='num'?it.a:it.t==='mcq'?it.o[it.a]:null);
 const wrongNb=()=>nbAdd(L.lv.w,itemQ(it),itemAns(it),it.sol);
 if(it.t==='mcq'||it.t==='ar'){const opts=itemOpts(it).map((label,k)=>({label,k}));const w=mkOpts(st,it.t==='ar'?opts:shuffle(opts),(o,b,wr)=>{if(o.k===it.a){lockOpts(wr,b);ctx.right(`✓ ${it.t==='ar'?['A','B','C','D'][it.a]+'. ':''}${solHtml}`,b)}else{b.classList.add('no');b.disabled=true;wrongNb();ctx.wrong((it.why&&it.why[o.k])||'Not quite. Check each step again.',b)}});w.classList.add('one')}
 else if(it.t==='num')padInput(st,it.unit,(v,d)=>{if(Math.abs(v-it.a)<=(it.tol??0.001)){ctx.right(`✓ ${itemAns(it)}${solHtml}`,d);return true}wrongNb();ctx.wrong((it.whyNum&&it.whyNum(v))||`${v} is not right. ${it.nudge||'Work it out step by step.'}`,d);return false},me);
 else if(it.t==='order')orderInput(st,it,me,(ok,src,msg)=>{if(ok)ctx.right(`✓ That is the full proof.${solHtml}`,src);else{wrongNb();ctx.wrong(msg,src,{keep:1,noHint:1})}})}
/* tap the steps of a proof in the right order */
function orderInput(parent,it,me,done){const box=el('div','ordBox');const got=el('ol','ordGot');const pool=el('div','ordPool');box.append(got,pool);parent.appendChild(box);let k=0;
 shuffle(it.o.map((s,i)=>({s,i}))).forEach(x=>{const b=el('button','opt ordOpt',x.s);b.onclick=()=>{if(L!==me||L.lock||b.disabled)return;sfx.click();if(x.i===k){b.disabled=true;b.classList.add('ok');const li=el('li','',x.s);got.appendChild(li);b.remove();k++;if(k===it.o.length)done(true,li)}else{shake(b);done(false,b,`Not yet — that step comes later. ${k===0?'A proof by contradiction always starts by <b>assuming the opposite</b>.':'Ask: what must be true <b>just after</b> the last step you placed?'}`)}};pool.appendChild(b)})}

/* ---------- exam mode: a timed paper, feedback only after you submit ---------- */
function examRound(cfg){return(ctx,i,me)=>runExam(ctx,me,cfg)}
function runExam(ctx,me,cfg){const qs=cfg.build();const n=qs.length,total=qs.reduce((a,q)=>a+(q.mk||1),0);const ans=new Array(n).fill(null);window.__exam={qs,ans};let cur=0,left=cfg.mins*60;const st=ctx.stage;
 document.body.classList.add('examOn');
 const wrap=el('div','exam');st.appendChild(wrap);
 const tick=()=>{left--;const t=$('#exT');if(t){t.textContent=`⏱ ${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;t.classList.toggle('low',left<=60)}if(left<=0){clearInterval(L.timer);submit(true)}};
 L.timer=setInterval(()=>{if(L!==me){clearInterval(me.timer);return}tick()},1000);
 function draw(){const q=qs[cur];wrap.innerHTML=`<div class="exHead2"><div><b>${cfg.title}</b><span>${total} marks · ${n} questions</span></div><div id="exT">⏱ ${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}</div></div>
  <div class="exPal">${qs.map((x,k)=>`<button class="pal ${k===cur?'cur':''} ${ans[k]!=null?'done':''}" data-k="${k}">${k+1}</button>`).join('')}</div>
  <div class="exQ">${caseHead(q)}<div class="qTag">Q${cur+1} · ${q.t==='ar'?'ASSERTION – REASON · ':q.case?'CASE STUDY · ':''}${q.mk||1} mark${(q.mk||1)>1?'s':''}</div>${itemQ(q)}</div><div id="exA"></div>
  <div class="exNav"><button class="btn ghost sm" id="exPrev" ${cur===0?'disabled':''}>◀ Prev</button><button class="btn sm" id="exNext">${cur===n-1?'Review':'Next ▶'}</button><button class="btn gold sm" id="exSub">Submit paper</button></div>`;
  const A=$('#exA');
  if(q.t==='mcq'||q.t==='ar'){itemOpts(q).forEach((o,k)=>{const b=el('button','opt exOpt'+(ans[cur]===k?' sel':''),`<span class="ol">${'ABCD'[k]}</span> ${o}`);b.onclick=()=>{sfx.click();ans[cur]=k;draw()};A.appendChild(b)})}
  else if(q.t==='num'){const row=el('div','exNum');const inp=document.createElement('input');inp.type='text';inp.inputMode='decimal';inp.placeholder='Type your answer';inp.value=ans[cur]??'';inp.oninput=()=>{ans[cur]=inp.value.trim()===''?null:inp.value.trim();A.parentNode&&wrap.querySelectorAll('.pal')[cur].classList.toggle('done',ans[cur]!=null)};row.appendChild(inp);if(q.unit)row.appendChild(el('span','unit',q.unit));A.appendChild(row);
   const keys=el('div','exKeys');['7','8','9','4','5','6','1','2','3','0','.','⌫'].forEach(k=>{const b=el('button','key',k);b.onclick=()=>{sfx.click();inp.value=k==='⌫'?inp.value.slice(0,-1):inp.value+k;inp.oninput()};keys.appendChild(b)});A.appendChild(keys)}
  else if(q.t==='order'){const cur0=ans[cur]||[];const got=el('ol','ordGot');cur0.forEach(i=>got.appendChild(el('li','',q.o[i])));const pool=el('div','ordPool');q.ordShuf=q.ordShuf||shuffle(q.o.map((_,i)=>i));q.ordShuf.filter(i=>!cur0.includes(i)).forEach(i=>{const b=el('button','opt ordOpt',q.o[i]);b.onclick=()=>{sfx.click();ans[cur]=[...cur0,i];draw()};pool.appendChild(b)});A.append(el('div','tiny','Tap the steps in the order they should be written.'),got,pool);if(cur0.length){const r=el('button','btn ghost sm','↺ Reset steps');r.onclick=()=>{ans[cur]=null;draw()};A.appendChild(r)}}
  wrap.querySelectorAll('.pal').forEach(b=>b.onclick=()=>{cur=+b.dataset.k;draw()});
  $('#exPrev').onclick=()=>{if(cur>0){cur--;draw()}};$('#exNext').onclick=()=>{if(cur<n-1){cur++;draw()}else{const un=ans.filter(a=>a==null).length;toast(un?`${un} question${un>1?'s':''} not answered yet`:'All answered — tap Submit paper')}};
  $('#exSub').onclick=()=>{const un=ans.filter(a=>a==null).length;if(un&&!confirm(`${un} question${un>1?'s are':' is'} still unanswered. Submit anyway?`))return;submit(false)}}
 function correct(q,a){if(a==null)return false;if(q.t==='num'){const v=parseFloat(String(a).replace(/,/g,''));return isFinite(v)&&Math.abs(v-q.a)<=(q.tol??0.001)}if(q.t==='order')return a.length===q.o.length&&a.every((v,i)=>v===i);return a===q.a}
 function yours(q,a){if(a==null)return'<i>Not answered</i>';if(q.t==='num')return a+(q.unit?' '+q.unit:'');if(q.t==='order')return '<ol class="ordSol">'+a.map(i=>`<li>${q.o[i]}</li>`).join('')+'</ol>';return itemOpts(q)[a]}
 function submit(timeUp){clearInterval(L.timer);L.timer=null;document.body.classList.remove('examOn');let got=0;const res=qs.map((q,k)=>{const ok=correct(q,ans[k]);if(ok)got+=q.mk||1;else nbAdd(L.lv.w,itemQ(q),itemAns(q),q.sol);return ok});
  const pct=Math.round(got/total*100);const pass=pct>=cfg.pass;const wrongN=res.filter(r=>!r).length;L.wrongs=wrongN;L.total=n;
  const stars=!pass?0:pct>=90?3:pct>=75?2:1;sfx[pass?'level':'wrong']();
  wrap.innerHTML=`<div class="exRes ${pass?'pass':'fail'}"><div class="exScore">${got}<small>/${total}</small></div><div class="exPct">${pct}%</div><div class="exVerdict">${timeUp?'⏰ Time is up! ':''}${pass?(cfg.boss?'🏆 CHAPTER MASTERED!':'✅ Passed'):'Not yet — '+cfg.pass+'% needed to pass'}</div><div class="exTip">${pass?(pct>=90?'Outstanding! You are board-ready on this chapter.':'Good! Read the solutions below for the ones you missed.'):'Every wrong answer is now in your 📒 Mistakes notebook. Read the solutions, revise, and try again — you will get there.'}</div></div>
   <div class="exRev">${qs.map((q,k)=>`<div class="rvItem ${res[k]?'ok':'no'}"><div class="rvH">${res[k]?'✅':'❌'} Q${k+1} · ${q.mk||1} mark${(q.mk||1)>1?'s':''}</div><div class="rvQ">${caseHead(q)}${itemQ(q)}</div>${res[k]?'':`<div class="rvY"><b>Your answer:</b> ${yours(q,ans[k])}</div>`}<div class="rvA"><b>Correct answer:</b> ${itemAns(q)}</div><div class="solBox"><b>Solution</b>${q.sol}</div></div>`).join('')}</div>
   <div class="exNav">${pass?'<button class="btn gold big" id="exDone">Continue ▶</button>':'<button class="btn gold" id="exRetry">↻ Try again</button><button class="btn ghost" id="exBack">📚 Back to chapter</button>'}</div>`;
  $('#s-level').scrollTop=0;
  if(pass){if(cfg.boss){S.mastered=S.mastered||{};S.mastered[L.lv.w]=true;earnBadge('master'+L.lv.w)}Bot.say(cfg.boss?`🏆 You MASTERED ${WORLDS[L.lv.w].name}! Scroll down to see every solution.`:`✅ ${pct}%! Scroll down to check every solution.`,'happy');$('#exDone').onclick=()=>{L.custom={stars};finishLevel()}}
  else{Bot.say(`${pct}% this time. The solutions are below — read them, then try again. 💪`,'think');$('#exRetry').onclick=()=>startLevel(L.lv);$('#exBack').onclick=()=>{L=null;Bot.hide();goHome()}}}
 draw()}
