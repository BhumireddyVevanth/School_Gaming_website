/* ---------- Robo Runner: a tiny interpreter for robot code in Python, JavaScript or C++ ---------- */
function roboParse(code,lang){const names=lang==='py'?{move:'move',left:'turn_left',right:'turn_right'}:{move:'move',left:'turnLeft',right:'turnRight'};
 const other=lang==='py'?{turnLeft:'turn_left',turnRight:'turn_right'}:{turn_left:'turnLeft',turn_right:'turnRight'};
 const raw=code.replace(/\t/g,'    ').split('\n');const L=[];raw.forEach((t,i)=>{const s=t.replace(lang==='py'?/#.*$/:/\/\/.*$/,'');if(s.trim())L.push({i,ind:s.match(/^ */)[0].length,s:s.trim()})});
 const err=(ln,msg)=>({ok:false,err:{line:ln,msg}});let p=0;
 function stmt(x){const s=x.s;const m=s.match(/^(\w+)\s*\(\s*\)\s*(;?)$/);
  if(m){const nm=m[1];if(other[nm])return err(x.i,`<code>${nm}()</code> is not ${LANGS[lang].name}. Use <code>${other[nm]}()</code>.`);const k=Object.keys(names).find(k=>names[k]===nm);if(!k)return err(x.i,`The robot does not know <code>${nm}()</code>. Use ${Object.values(names).map(n=>'<code>'+n+'()</code>').join(', ')}.`);
   if(lang!=='py'&&!m[2])return err(x.i,`Missing semicolon. In ${LANGS[lang].name}, end each command with <code>;</code>`);return{ok:true,node:{k,i:x.i}}}
  return null}
 function block(ind){const out=[];while(p<L.length){const x=L[p];
  if(lang==='py'){if(x.ind<ind)break;if(x.ind>ind)return err(x.i,'This line is indented too much. Only lines inside a loop are pushed in.')}
  else if(x.s==='}'){break}
  const lp=lang==='py'?x.s.match(/^for\s+(\w+)\s+in\s+range\(\s*(\d+)\s*\)\s*(:?)$/):x.s.match(new RegExp(`^for\\s*\\(\\s*${lang==='js'?'(?:let|var)':'int'}\\s+(\\w+)\\s*=\\s*0\\s*;\\s*(\\w+)\\s*<\\s*(\\d+)\\s*;\\s*(\\w+)\\s*(?:\\+\\+|\\+=\\s*1)\\s*\\)\\s*(\\{?)$`));
  if(/^for\b/.test(x.s)&&!lp)return err(x.i,lang==='py'?'Write the loop like <code>for i in range(3):</code>':`Write the loop like <code>${ROBO[lang].loop(3)}</code>`);
  if(lp){let n,ok=true;if(lang==='py'){n=+lp[2];if(!lp[3])return err(x.i,'A Python loop line must end with a colon <code>:</code>')}else{n=+lp[3];if(lp[1]!==lp[2]||lp[1]!==lp[4])return err(x.i,'Use the same variable name everywhere in the loop header.');if(!lp[5])return err(x.i,'Put an opening bracket <code>{</code> at the end of the loop line.')}
   if(n>50)return err(x.i,'That loop is too long — the robot would get tired! Use 50 or fewer.');p++;
   if(lang==='py'){const nx=L[p];if(!nx||nx.ind<=x.ind)return err(x.i,'The lines inside the loop must be indented (pushed in by 4 spaces).');const b=block(nx.ind);if(b.ok===false)return b;out.push({k:'loop',n,body:b,i:x.i})}
   else{const b=block(0);if(b.ok===false)return b;if(!L[p]||L[p].s!=='}')return err(x.i,'This loop is missing its closing bracket <code>}</code>');p++;out.push({k:'loop',n,body:b,i:x.i})}continue}
  const r=stmt(x);if(!r)return err(x.i,`I don't understand this line. Use the robot commands or a loop.`);if(!r.ok)return r;out.push(r.node);p++}return out}
 const prog=block(0);if(prog.ok===false)return prog;if(p<L.length)return err(L[p].i,lang==='py'?'Check the indentation of this line.':'This closing bracket <code>}</code> has no matching loop.');
 const acts=[];const run=b=>{for(const s of b){if(acts.length>300)return;if(s.k==='loop'){for(let j=0;j<s.n;j++)run(s.body)}else acts.push(s)}};run(prog);
 const lines=L.filter(x=>x.s!=='}').length;return{ok:true,acts,lines}}
function roboSim(grid,dir,acts){let y=grid.findIndex(r=>r.includes('S')),x=grid[y].indexOf('S');const D='NESW',dv={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};let d=D.indexOf(dir);const path=[{x,y,d}];
 for(const a of acts){if(a.k==='left')d=(d+3)%4;else if(a.k==='right')d=(d+1)%4;else{const[dx,dy]=dv[D[d]];const nx=x+dx,ny=y+dy;const c=(grid[ny]||'')[nx];if(!c||c==='#'){path.push({x,y,d,crash:true,i:a.i});return{path,result:'crash',line:a.i}}x=nx;y=ny}path.push({x,y,d,i:a.i});if(grid[y][x]==='G')return{path,result:'win'}}
 return{path,result:'short'}}
