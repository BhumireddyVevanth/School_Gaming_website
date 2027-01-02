/* =========================================================
   MW — 3D MATHS WORLDS (one renderer, a themed set per chapter)
   ========================================================= */
const MW={ready:false,on:false,loop:false,fx:[],labels:[],t:0,theme:null};
const mV=(x,y,z)=>new THREE.Vector3(x,y,z);
function mwInit(){const R=new THREE.WebGLRenderer({canvas:$('#mw3d'),antialias:!S.lite,powerPreference:'high-performance'});R.setPixelRatio(Math.min(devicePixelRatio||1,S.lite?1:1.7));R.setSize(innerWidth,innerHeight,false);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
 const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,600);Object.assign(MW,{R,sc,cam,look:mV(0,2,0),dyn:new THREE.Group(),tmp:new THREE.Object3D()});sc.add(MW.dyn);
 MW.glow=canvasTex(128,128,(c,w,h)=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
 if(!S.lite&&THREE.EffectComposer&&THREE.UnrealBloomPass){try{const c=new THREE.EffectComposer(R);c.addPass(new THREE.RenderPass(sc,cam));c.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.75,.5,.78));MW.comp=c}catch(e){MW.comp=null}}
 mwFit();MW.ready=true}
function mwFit(){if(!MW.cam)return;const w=innerWidth,h=innerHeight,pr=w<h;MW.cam.aspect=w/h;MW.cam.fov=pr?60:46;MW.cam.setViewOffset(w,h,0,h*(pr?.09:.04),w,h);MW.cam.updateProjectionMatrix();MW.R.setSize(w,h,false);if(MW.comp)MW.comp.setSize(w,h)}
addEventListener('resize',()=>{if(MW.ready)mwFit()});
function mwStart(theme){if(typeof THREE==='undefined')return false;if(!MW.ready){try{mwInit()}catch(e){console.error(e);return false}}
 if(MW.theme!==theme){if(MW.env){MW.sc.remove(MW.env);mwDispose(MW.env)}MW.env=new THREE.Group();MW.sc.add(MW.env);MW.envFx=[];(MW_THEMES[theme]||MW_THEMES.forge)(MW.env);MW.theme=theme}
 document.body.classList.add('mw-on');MW.on=true;if(!MW.loop){MW.loop=true;MW.last=performance.now();requestAnimationFrame(mwLoop)}return true}
function mwStop(){MW.on=false;document.body.classList.remove('mw-on');const d=document.getElementById('mwLab');if(d)d.style.display='none';if(!(typeof LH!=='undefined'&&LH.on))document.body.classList.remove('in3d','cine')}
function mwDispose(o){o.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material){(Array.isArray(x.material)?x.material:[x.material]).forEach(m=>{if(m.map&&m.map!==MW.glow)m.map.dispose();m.dispose()})}})}
function mwClear(){MW.labels.forEach(l=>l.e.remove());MW.labels=[];MW.fx=[];MW.dyn.children.slice().forEach(o=>{MW.dyn.remove(o);mwDispose(o)});MW.orbit=false}
function mwCam(pos,look,dur=1.4){if(innerWidth<innerHeight){const k=Math.min(1.5,1+(1-innerWidth/innerHeight)*.8);pos=look.clone().add(pos.clone().sub(look).multiplyScalar(k))}MW.tw={p0:MW.cam.position.clone(),l0:MW.look.clone(),p1:pos,l1:look.clone(),t:0,d:dur};return sleep(dur*1000)}
function mwFitBox(minV,maxV,dur=1.1){const c=minV.clone().add(maxV).multiplyScalar(.5),sz=maxV.clone().sub(minV);const pr=innerWidth<innerHeight;const fov=(pr?60:46)*Math.PI/180;const asp=innerWidth/innerHeight;const hNeed=Math.max(sz.y+1.2,(sz.x+1.2)/asp)*(pr?1:1.4);const d=Math.max(7,hNeed/2/Math.tan(fov/2)*1.08);MW.tw={p0:MW.cam.position.clone(),l0:MW.look.clone(),p1:mV(c.x,c.y+d*.12,c.z+d),l1:c,t:0,d:dur};return sleep(dur*1000)}
function mwLoop(n){if(!MW.on){MW.loop=false;return}requestAnimationFrame(mwLoop);const dt=Math.min(.05,(n-MW.last)/1000);MW.last=n;MW.t+=dt;
 MW.envFx=MW.envFx.filter(f=>{try{return f(dt,MW.t)!==false}catch(e){return false}});MW.fx=MW.fx.filter(f=>{try{return f(dt,MW.t)}catch(e){console.error(e);return false}});
 if(MW.tw){const w=MW.tw;w.t=Math.min(1,w.t+dt/w.d);const e=w.t<.5?4*w.t*w.t*w.t:1-Math.pow(-2*w.t+2,3)/2;MW.cam.position.lerpVectors(w.p0,w.p1,e);MW.look.lerpVectors(w.l0,w.l1,e);if(w.t>=1)MW.tw=null}
 else if(MW.orbit){const a=MW.t*.15;MW.cam.position.set(Math.sin(a)*15,6+Math.sin(MW.t*.3),Math.cos(a)*15);MW.look.set(0,2.5,0)}
 MW.cam.lookAt(MW.look);MW.cam.updateMatrixWorld();mwLayout(dt);if(MW.comp)MW.comp.render();else MW.R.render(MW.sc,MW.cam)}
/* crisp HTML labels that follow objects and never overlap */
function mwRoot(){let d=document.getElementById('mwLab');if(!d){d=document.createElement('div');d.id='mwLab';document.body.appendChild(d)}return d}
function mwText(text,pos,col='#fff',size=.4,cls=''){const e=document.createElement('div');e.className='lbl '+cls;const lab={e,position:pos.clone(),x:null,y:null,w:0,hidden:false,obj:null};lab.set=(t,c)=>{e.innerHTML=t;if(c){e.style.color=c;e.style.borderColor=c}lab.w=0};e.style.fontSize=Math.round((innerWidth<innerHeight?11:12)+size*16)+'px';lab.set(text,col);mwRoot().appendChild(e);MW.labels.push(lab);return lab}
function mwLayout(dt){const root=mwRoot();const show=MW.on&&!MW.orbit&&!document.body.classList.contains('cine')&&!document.querySelector('#s-result.on');root.style.display=show?'block':'none';if(!show)return;
 const W=innerWidth,H=innerHeight;let top=64,bot=H-12;const hud=document.querySelector('#s-level.on .hud');if(hud){const r=hud.getBoundingClientRect();if(r.height)top=r.bottom+4}
 document.querySelectorAll('#s-level.on .q, #s-level.on .ctrl3d').forEach(q=>{if(q.style.visibility==='hidden')return;const r=q.getBoundingClientRect();if(r.height&&r.top>H*.3)bot=Math.min(bot,r.top-8)});
 const v=mV(0,0,0);const act=MW.labels.filter(l=>!l.hidden);
 act.forEach(l=>{if(!l.w){l.w=l.e.offsetWidth;l.h=l.e.offsetHeight}if(l.obj){l.obj.getWorldPosition(l.position);if(l.off)l.position.add(l.off)}v.copy(l.position).project(MW.cam);l.behind=v.z>1;l.tx=(v.x*.5+.5)*W-l.w/2;l.ty=(-v.y*.5+.5)*H-l.h/2});
 const cl=l=>{l.tx=Math.max(6,Math.min(W-6-l.w,l.tx));l.ty=Math.max(top,Math.min(bot-l.h,l.ty))};act.forEach(cl);
 for(let it=0;it<8;it++){let mv=false;for(let a=0;a<act.length;a++)for(let b=a+1;b<act.length;b++){const A=act[a],C=act[b];if(A.fixed&&C.fixed)continue;const ox=Math.min(A.tx+A.w,C.tx+C.w)-Math.max(A.tx,C.tx)+4,oy=Math.min(A.ty+A.h,C.ty+C.h)-Math.max(A.ty,C.ty)+3;if(ox>0&&oy>0){mv=true;if(oy<=ox){const sg=A.ty<=C.ty?-1:1;A.ty+=sg*oy/2;C.ty-=sg*oy/2}else{const sg=A.tx<=C.tx?-1:1;A.tx+=sg*ox/2;C.tx-=sg*ox/2}cl(A);cl(C)}}if(!mv)break}
 const k=Math.min(1,dt*12);act.forEach(l=>{if(l.x==null){l.x=l.tx;l.y=l.ty}l.x+=(l.tx-l.x)*k;l.y+=(l.ty-l.y)*k;l.e.style.transform=`translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`;l.e.style.opacity=l.behind?0:1});MW.labels.forEach(l=>{if(l.hidden)l.e.style.opacity=0})}
function mwSparks(pos,col=0xffb13d,n=40,speed=4,life=.9){if(S.lite)n=Math.ceil(n/3);const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){p.set([pos.x,pos.y,pos.z],i*3);const a=Math.random()*6.28,b=Math.random()*3.14;v.push(mV(Math.cos(a)*Math.sin(b),Math.cos(b)+.4,Math.sin(a)*Math.sin(b)).multiplyScalar(speed*(.4+Math.random()*.8)))}
 g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.PointsMaterial({color:col,size:.14,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,map:MW.glow});const pts=new THREE.Points(g,m);MW.dyn.add(pts);let t=0;
 MW.fx.push(dt=>{t+=dt;const a=g.attributes.position;for(let i=0;i<n;i++){v[i].y-=dt*6;a.setXYZ(i,a.getX(i)+v[i].x*dt,a.getY(i)+v[i].y*dt,a.getZ(i)+v[i].z*dt)}a.needsUpdate=true;m.opacity=Math.max(0,1-t/life);if(t>life){MW.dyn.remove(pts);g.dispose();m.dispose();return false}return true})}
function mwTween(obj,to,dur=.8,ease=t=>1-Math.pow(1-t,3)){const p0=obj.position.clone();let t=0;return new Promise(r=>MW.fx.push(dt=>{t=Math.min(1,t+dt/dur);obj.position.lerpVectors(p0,to,ease(t));if(t>=1){r();return false}return true}))}
function mwScale(obj,to,dur=.5){const s0=obj.scale.x;let t=0;return new Promise(r=>MW.fx.push(dt=>{t=Math.min(1,t+dt/dur);const e=1-Math.pow(1-t,3);obj.scale.setScalar(s0+(to-s0)*e);if(t>=1){r();return false}return true}))}
function mwBriefing(lv,me){document.body.classList.add('in3d','cine');mwClear();MW.orbit=true;MW.tw=null;const W=WORLDS[lv.w];
 const st=ctx.stage;st.innerHTML='';const card=el('div','cineCard',`<div class="cineCh">CHAPTER ${lv.w} · ${W.sub.replace(/^Ch \d+ · /,'').toUpperCase()}</div><div class="cineWorld">${W.name.toUpperCase()}</div><div class="cineMis" style="color:${exColor(lv.ex)||'#fff'}">${exTitle(lv.ex)} · ${lv.title}</div><div class="cineTxt">${lv.brief.join('<br>')}</div><button class="btn big gold" id="goBtn">▶ Start</button>`);st.appendChild(card);
 Bot.say(lv.brief[0],'talk',{voice:true});$('#goBtn').onclick=()=>{if(L!==me)return;ac();sfx.whoosh();MW.orbit=false;document.body.classList.remove('cine');runRound()}}

/* ---------- THEME: the Prime Forge (Chapter 1) ---------- */
const MW_THEMES={forge(g){const sc=MW.sc;sc.background=new THREE.Color(0x0b0608);sc.fog=new THREE.FogExp2(0x120709,.028);
 g.add(new THREE.HemisphereLight(0xffb27a,0x1a0a14,.55));const key=new THREE.DirectionalLight(0xfff0e0,.7);key.position.set(5,12,8);g.add(key);
 const fire=new THREE.PointLight(0xff6a1a,2.4,40,1.6);fire.position.set(0,3,-9);g.add(fire);
 /* floor with glowing lava seams */
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.ShaderMaterial({uniforms:{uT:{value:0}},vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vP;uniform float uT;void main(){vec2 g=abs(fract(vP/2.4)-.5);float l=smoothstep(.47,.5,max(g.x,g.y));float d=length(vP)/40.;float p=.6+.4*sin(uT*1.5+vP.x*.4+vP.y*.3);vec3 c=vec3(.05,.035,.04)+vec3(1.,.35,.06)*l*p*(1.-d)*.9;gl_FragColor=vec4(c*(1.-d*.8),1.);}'}));
 floor.rotation.x=-Math.PI/2;g.add(floor);MW.envFx.push((dt,t)=>{floor.material.uniforms.uT.value=t});
 /* furnace mouth at the back */
 const fm=new THREE.Mesh(new THREE.CircleGeometry(4.2,48),new THREE.ShaderMaterial({uniforms:{uT:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vU;uniform float uT;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=vU*6.;float f=n(p+vec2(0.,-uT*2.))*.6+n(p*2.-vec2(0.,uT*3.))*.4;float r=length(vU-.5)*2.;vec3 c=mix(vec3(1.,.25,.02),vec3(1.,.8,.35),f)*(1.15-r)*.55;gl_FragColor=vec4(c,1.);}'}));
 fm.position.set(0,4.4,-12);fm.scale.setScalar(.85);g.add(fm);MW.envFx.push((dt,t)=>{fm.material.uniforms.uT.value=t;fire.intensity=2.2+Math.sin(t*7)*.25+Math.sin(t*13)*.15});
 const arch=new THREE.Mesh(new THREE.TorusGeometry(4.5,.45,12,64,Math.PI),new THREE.MeshStandardMaterial({color:0x2a2228,metalness:.8,roughness:.4}));arch.position.set(0,4.4,-11.9);g.add(arch);
 const wall=new THREE.Mesh(new THREE.PlaneGeometry(70,30),new THREE.MeshStandardMaterial({color:0x140c10,roughness:.9}));wall.position.set(0,12,-12.2);g.add(wall);
 /* giant rotating gears */
 [[-9,7,-10.5,3.2,1],[9.5,6,-10.5,2.6,-1],[-12,2.6,-8,1.8,-1]].forEach(([x,y,z,r,d])=>{const gr=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.32,10,48),new THREE.MeshStandardMaterial({color:0x3a2b2f,metalness:.9,roughness:.35,emissive:0x2a0c00}));gr.add(ring);
  const teeth=Math.round(r*7);for(let i=0;i<teeth;i++){const a=i/teeth*6.283;const tt=new THREE.Mesh(new THREE.BoxGeometry(.5,.55,.5),ring.material);tt.position.set(Math.cos(a)*(r+.4),Math.sin(a)*(r+.4),0);tt.rotation.z=a;gr.add(tt)}
  for(let i=0;i<3;i++){const sp=new THREE.Mesh(new THREE.BoxGeometry(r*2,.22,.22),ring.material);sp.rotation.z=i*1.047;gr.add(sp)}const hub=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.5,20),new THREE.MeshStandardMaterial({color:0xff8a3d,emissive:0xff5a10,emissiveIntensity:.8}));hub.rotation.x=Math.PI/2;gr.add(hub);
  gr.position.set(x,y,z);g.add(gr);MW.envFx.push(dt=>{gr.rotation.z+=dt*.18*d/r*2})});
 /* the anvil platform where crystals are split */
 const plat=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.8,.6,48),new THREE.MeshStandardMaterial({color:0x221a1f,metalness:.7,roughness:.35}));plat.position.y=.3;g.add(plat);
 const pr=new THREE.Mesh(new THREE.TorusGeometry(3.45,.06,8,80),new THREE.MeshBasicMaterial({color:0xff8a3d}));pr.rotation.x=Math.PI/2;pr.position.y=.62;g.add(pr);MW.envFx.push((dt,t)=>{pr.material.color.setHSL(.07,1,.5+.1*Math.sin(t*3))});
 /* rising embers */
 const N=S.lite?120:420,ep=new Float32Array(N*3);for(let i=0;i<N;i++){ep.set([(Math.random()-.5)*30,Math.random()*14,-12+Math.random()*16],i*3)}const eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.BufferAttribute(ep,3));
 const em=new THREE.Points(eg,new THREE.PointsMaterial({color:0xff9a40,size:.12,map:MW.glow,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));g.add(em);
 MW.envFx.push((dt,t)=>{const a=eg.attributes.position;for(let i=0;i<N;i++){let y=a.getY(i)+dt*(.6+(i%5)*.15);if(y>14)y=0;a.setY(i,y);a.setX(i,a.getX(i)+Math.sin(t+i)*dt*.2)}a.needsUpdate=true})}};

/* ---------- number crystals ---------- */
const PCOL={2:0x29d3ff,3:0xff4fd8,5:0xffd23f,7:0x3dff8a,11:0xff8a3d,13:0xb06bff,17:0x5effd8,19:0xff5e7a};
const isP=n=>{if(n<2)return false;for(let d=2;d*d<=n;d++)if(n%d===0)return false;return true};
function crystal(n,pos,prime){const col=prime?(PCOL[n]||0x9fd8ff):0xffe9c4;const g=new THREE.Group();g.position.copy(pos);
 const s=prime?.5:.62;const m=new THREE.Mesh(new THREE.OctahedronGeometry(s,0),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:prime?.7:.25,metalness:.2,roughness:.15,transparent:true,opacity:.92,flatShading:true}));m.scale.y=1.35;g.add(m);
 const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:MW.glow,color:col,transparent:true,opacity:prime?.55:.3,blending:THREE.AdditiveBlending,depthWrite:false}));halo.scale.setScalar(prime?2:2.4);g.add(halo);
 if(prime){const ring=new THREE.Mesh(new THREE.TorusGeometry(.75,.03,6,40),new THREE.MeshBasicMaterial({color:col}));ring.rotation.x=Math.PI/2;g.add(ring)}
 MW.dyn.add(g);const lab=mwText(String(n),pos,prime?'#'+col.toString(16).padStart(6,'0'):'#fff6dc',prime?.42:.55,prime?'gemL':'numL');lab.obj=g;lab.off=prime?mV(0,-.95,0):mV(0,1.25,0);const c={g,m,n,prime,lab,halo,ph:Math.random()*6};
 MW.fx.push((dt,t)=>{if(!g.parent)return false;m.rotation.y+=dt*(prime?1.2:.6);m.position.y=Math.sin(t*2+c.ph)*.08;return true});g.scale.setScalar(.01);mwScale(g,1,.45);return c}
function beam(a,b,col=0xffb13d){const d=b.clone().sub(a);const len=d.length();const m=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1,8),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85}));m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(mV(0,1,0),d.normalize());m.scale.y=.01;MW.dyn.add(m);let t=0;MW.fx.push(dt=>{t=Math.min(1,t+dt*3);m.scale.y=len*t;return t<1});return m}
function pfactors(n){const f=[];let d=2;while(n>1){while(n%d===0){f.push(d);n/=d}d++}return f}
function powStr(f){const c={};f.forEach(p=>c[p]=(c[p]||0)+1);return Object.keys(c).map(Number).sort((a,b)=>a-b).map(p=>c[p]>1?`${p}<sup>${c[p]}</sup>`:`${p}`).join(' × ')}

/* ---------- D1: Crystal Split — a factor tree you build with a prime hammer ---------- */
async function cs1Round(ctx,i,me){const N=[60,360,756][i];mwClear();document.body.classList.add('in3d');const st=ctx.stage;
 const root=mV(0,6.2,3.6);let cur=crystal(N,root,false);const gems=[],ghosts=[],beams=[];
 const frame=(extra=[])=>{const ps=[root,mV(0,root.y-4.6,3.6),...gems.map(g=>g.g.position),...extra];const xs=ps.map(p=>p.x),ys=ps.map(p=>p.y);return mwFitBox(mV(Math.min(...xs)-.9,Math.min(...ys)-1.3,3.6),mV(Math.max(...xs)+.9,root.y+1.6,3.6),.8)};
 await frame([mV(-.6,1.6,3.6),mV(.6,1.6,3.6)]);if(L!==me)return;
 const q=el('div','q',`🔨 Split <b>${N}</b> with a <b>prime hammer</b>. Keep going until only prime gems are left.`);st.appendChild(q);st.appendChild(el('div','spacer'));const c=el('div','ctrl3d');st.appendChild(c);
 const info=el('div','csInfo',`Now splitting: <b id="csNow">${N}</b>`);c.appendChild(info);const row=el('div','hamRow');c.appendChild(row);
 ctx.hints([`Try the smallest prime first: is ${N} even? Then 2 divides it.`,'A number divides exactly if there is no remainder. Check 2, then 3 (digit sum), then 5 (ends in 0 or 5).'],null);
 const done=async()=>{row.remove();info.innerHTML=`All prime! <b>${N} = ${powStr(gems.map(g=>g.n))}</b>`;
  /* gems glide into one line: the prime factorisation */
  ghosts.forEach(c=>{mwScale(c.g,.001,.5);c.lab.hidden=true});beams.forEach(b=>{let t=0;MW.fx.push(dt=>{t+=dt*2;b.material.opacity=Math.max(0,.85-t);return t<1})});const k=gems.length;const sp=Math.min(1.15,5.2/k);gems.forEach((g,j)=>{mwTween(g.g,mV((j-(k-1)/2)*sp,4.4,3.6),1)});await mwFitBox(mV(-k*sp/2-.6,2.2,3.6),mV(k*sp/2+.6,6.4,3.6),1);if(L!==me)return;
  const eq=mwText(`${N} = ${powStr(gems.map(g=>g.n))}`,mV(0,5.9,3.6),'#ffd23f',.6,'eqL');eq.fixed=true;mwSparks(mV(0,4.4,3.6),0xffd23f,80,5);sfx.level();
  const opts=[powStr(gems.map(g=>g.n)),powStr(pfactors(N/2).concat([4]).sort((a,b)=>a-b)).replace('4','4'),powStr(pfactors(N).slice(1)),powStr(pfactors(N).concat([2]))];
  const qq=el('div','csAsk','Which is the <b>prime factorisation</b> of '+N+'?');c.appendChild(qq);
  mkOpts(c,shuffle(uniq(opts).map((o,j)=>({label:o,ok:o===opts[0]}))),(o,b,w)=>{if(o.ok){lockOpts(w,b);ctx.right(`✓ ${N} = ${opts[0]}. Every composite number has exactly <b>one</b> prime factorisation — the <b>Fundamental Theorem of Arithmetic</b>.`,b)}else{b.classList.add('no');b.disabled=true;ctx.wrong(o.label.includes('4')?'4 is not prime (4 = 2 × 2), so this is not a <b>prime</b> factorisation.':'Multiply it out — it does not give '+N+'. Count each gem on the screen.',b,{keep:1,noHint:1})}})};
 [2,3,5,7,11,13].forEach(p=>{const b=el('button','ham',`<span>🔨</span>${p}`);b.style.setProperty('--hc','#'+(PCOL[p]||0xffffff).toString(16).padStart(6,'0'));b.onclick=async()=>{if(L!==me||L.lock||MW.busy)return;ac();
  if(cur.n%p!==0){sfx.wrong();shake(b);const g0=cur.g.position.clone();MW.fx.push((()=>{let t=0;return dt=>{t+=dt;cur.g.position.x=g0.x+Math.sin(t*60)*.08*(1-t/.4);if(t>.4){cur.g.position.copy(g0);return false}return true}})());ctx.wrong(`${p} does not divide ${cur.n} exactly: ${cur.n} ÷ ${p} = ${Math.floor(cur.n/p)} remainder <b>${cur.n%p}</b>. Try another prime.`,b,{keep:1,noHint:1});return}
  MW.busy=true;sfx.click();tone(180,.12,'square',.1);mwSparks(cur.g.position,PCOL[p]||0xffb13d,60,4.5);
  const q2=cur.n/p,base=cur.g.position.clone();const pPos=base.clone().add(mV(-1.05,-1.05,0)),qPos=base.clone().add(mV(.4,-1.05,0));
  beams.push(beam(base,pPos,PCOL[p]),beam(base,qPos,0xffe9c4));ghosts.push(cur);cur.lab.set(String(cur.n),'#8a7a6a');cur.m.material.opacity=.25;cur.m.material.emissiveIntensity=.05;cur.halo.material.opacity=.05;
  const g=crystal(p,pPos,true);gems.push(g);ctx.good(b,`÷${p}`);
  if(isP(q2)){const g2=crystal(q2,qPos,true);gems.push(g2);$('#csNow')&&($('#csNow').textContent='—');await sleep(700);MW.busy=false;if(L!==me)return;done()}
  else{cur=crystal(q2,qPos,false);$('#csNow').textContent=q2;await frame([qPos]);MW.busy=false}};row.appendChild(b)})}

/* ---------- D2: HCF & LCM rings ---------- */
async function rings2Round(ctx,i,me){const P=[[12,18],[60,84],[96,404]][i];const [A,B]=P;mwClear();document.body.classList.add('in3d');const st=ctx.stage;
 const fa=pfactors(A),fb=pfactors(B);const common=[];const fb2=fb.slice();const onlyA=[];fa.forEach(p=>{const k=fb2.indexOf(p);if(k>=0){common.push(p);fb2.splice(k,1)}else onlyA.push(p)});const onlyB=fb2;
 const hcf=common.reduce((a,b)=>a*b,1),lcm=A*B/hcf;
 /* two glowing rings that overlap */
 const mk=(x,col)=>{const r=new THREE.Mesh(new THREE.TorusGeometry(2.6,.07,10,96),new THREE.MeshBasicMaterial({color:col}));r.position.set(x,3.4,3.6);MW.dyn.add(r);const d=new THREE.Mesh(new THREE.CircleGeometry(2.55,64),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.08,depthWrite:false}));d.position.set(x,3.4,3.55);MW.dyn.add(d);return{r,d}};
 const RA=mk(-1.5,0x29d3ff),RB=mk(1.5,0xff4fd8);RA.r.scale.setScalar(.01);RB.r.scale.setScalar(.01);mwScale(RA.r,1,.7);mwScale(RB.r,1,.7);
 const la=mwText(`${A} = ${powStr(fa)}`,mV(-2.6,6.5,3.6),'#29d3ff',.45),lb=mwText(`${B} = ${powStr(fb)}`,mV(2.6,6.5,3.6),'#ff4fd8',.45);
 await mwFitBox(mV(-4.2,.6,3.6),mV(4.2,6.6,3.6),1.2);if(L!==me)return;
 const place=(arr,cx,spread)=>arr.map((p,j)=>{const n=arr.length,row=Math.floor(j/2),col=j%2;return mV(cx+(n===1?0:(col-.5)*spread),4.4-row*1.25,3.6)});
 const pos={A:place(onlyA,-2.75,1.05),C:place(common,0,.95),B:place(onlyB,2.75,1.05)};const gems=[];
 const drop=async(arr,ps,from)=>{for(let j=0;j<arr.length;j++){const g=crystal(arr[j],mV(from,7.4,3.6),true);gems.push(g);mwTween(g.g,ps[j],.7);await sleep(220)}};
 await drop(onlyA,pos.A,-3.2);await drop(common,pos.C,0);await drop(onlyB,pos.B,3.2);await sleep(700);if(L!==me)return;
 mwText('only in '+A,mV(-2.9,.9,3.6),'#9fdcff',.3);mwText('in BOTH',mV(0,.9,3.6),'#ffffff',.3);mwText('only in '+B,mV(2.9,.9,3.6),'#ffb3ee',.3);
 const q=el('div','q',`The gems in the <b>middle</b> are shared by ${A} and ${B}. What is <b>HCF(${A}, ${B})</b>?`);st.appendChild(q);st.appendChild(el('div','spacer'));const c=el('div','ctrl3d');st.appendChild(c);
 ctx.hints(['HCF = multiply only the gems in the middle (the common primes).'],null);
 const step2=()=>{ctx.hints(['LCM = multiply every gem you can see, counting the middle ones once.'],null);L.hintIdx=0;q.innerHTML=`Now the <b>LCM(${A}, ${B})</b>: multiply <b>every</b> gem on screen (middle ones once).`;c.innerHTML='';
  mkOpts(c,shuffle(uniq([lcm,A*B,lcm*2,Math.max(A,B)].filter(v=>v>0)).map(v=>({label:String(v),ok:v===lcm}))),(o,b,w)=>{if(o.ok){lockOpts(w,b);gems.forEach(g=>mwSparks(g.g.position,0xffd23f,14,2.2));mwText(`HCF × LCM = ${hcf} × ${lcm} = ${hcf*lcm} = ${A} × ${B} ✓`,mV(0,.3,3.6),'#3dff8a',.4,'eqL').fixed=true;
   ctx.right(`✓ LCM = ${powStr(onlyA.concat(common,onlyB).sort((a,b)=>a-b))} = <b>${lcm}</b>.<br>Check: HCF × LCM = ${hcf} × ${lcm} = ${A*B} = ${A} × ${B}. This is always true for <b>two</b> numbers.`,b)}
   else{b.classList.add('no');b.disabled=true;ctx.wrong(+o.label===A*B?`${A} × ${B} counts the shared gems twice. Count the middle gems only once.`:'Multiply all the gems: left ring, middle and right ring.',b,{keep:1,noHint:1})}})};
 mkOpts(c,shuffle(uniq([hcf,lcm,hcf*2,Math.min(A,B),1,hcf*3]).slice(0,4).map(v=>({label:String(v),ok:v===hcf}))),(o,b,w)=>{if(o.ok){lockOpts(w,b);sfx.right();ctx.good(b,'HCF ✓',2);pos.C.length&&gems.filter(g=>common.includes(g.n)).forEach(g=>mwSparks(g.g.position,0xffffff,20,2));mwText(`HCF = ${powStr(common)||'1'} = ${hcf}`,mV(0,7,3.6),'#ffffff',.45);setTimeout(()=>{if(L===me)step2()},900)}
  else{b.classList.add('no');b.disabled=true;ctx.wrong(+o.label===lcm?'That is the LCM. HCF uses <b>only</b> the shared (middle) gems.':'Multiply only the gems in the middle. If the middle is empty, the HCF is 1.',b,{keep:1,noHint:1})}})}

/* ---------- D3: the irrational spiral (spiral of Theodorus) ---------- */
async function spiral3Round(ctx,i,me){mwClear();document.body.classList.add('in3d');const st=ctx.stage;const O=mV(0,3.4,3.6);const S1=1.05;const pts=[];let ang=0;
 const tri=(k)=>{const r=Math.sqrt(k)*S1;const p1=O.clone().add(mV(Math.cos(ang)*r,Math.sin(ang)*r,0));const da=Math.atan(1/Math.sqrt(k));const r2=Math.sqrt(k+1)*S1;const p2=O.clone().add(mV(Math.cos(ang+da)*r2,Math.sin(ang+da)*r2,0));ang+=da;
  const sh=new THREE.Shape([new THREE.Vector2(O.x,O.y),new THREE.Vector2(p1.x,p1.y),new THREE.Vector2(p2.x,p2.y)]);const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshBasicMaterial({color:new THREE.Color().setHSL(.08+k*.06,.9,.55),transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}));MW.dyn.add(m);
  beam(p1,p2,0xffffff);const hy=beam(O,p2,new THREE.Color().setHSL(.08+k*.06,1,.6).getHex());const lab=Math.sqrt(k+1)%1===0?String(Math.sqrt(k+1)):`√${k+1}`;mwText(lab,O.clone().lerp(p2,1.08),Math.sqrt(k+1)%1===0?'#3dff8a':'#ffd23f',.38);return p2};
 const upto=[1,4,8,8][i];beam(O,O.clone().add(mV(S1,0,0)),0xffffff);mwText('1',O.clone().add(mV(S1/2,-.35,0)),'#fff',.3);
 {const r=Math.sqrt(upto+1)*S1+.45;await mwFitBox(mV(O.x-r,O.y-r,3.6),mV(O.x+r,O.y+r,3.6),1.1)}if(L!==me)return;for(let k=1;k<=upto;k++){tri(k);await sleep(380)}if(L!==me)return;
 const Q=[{q:'A right triangle has legs <b>1</b> and <b>1</b>. How long is its hypotenuse?',o:[['√2',1],['2',0,'1 + 1 = 2 adds the sides. Pythagoras squares them: 1² + 1² = 2, so the hypotenuse is √2.'],['1.5',0,'1² + 1² = 2, so the hypotenuse is √2 (about 1.414), not 1.5.'],['√3',0,'√3 comes from the <b>next</b> triangle (√2² + 1² = 3).']],r:'1² + 1² = 2 → hypotenuse = <b>√2</b>. It can be drawn exactly, but it can <b>never</b> be written as p/q — √2 is <b>irrational</b>.'},
  {q:'The spiral makes √2, √3, √4, √5 … √9. Which of these is <b>rational</b>?',o:[['√9',1],['√5',0,'5 is not a perfect square, so √5 is irrational.'],['√7',0,'7 is not a perfect square, so √7 is irrational.'],['√3',0,'3 is not a perfect square, so √3 is irrational.']],r:'√9 = 3 = 3/1 — rational. √4 = 2 is rational too. The square root of a whole number is rational <b>only</b> when the number is a perfect square.'},
  {q:'Is <b>3 + √2</b> rational or irrational?',o:[['Irrational — rational + irrational is irrational',1],['Rational — 3 is rational',0,'3 is rational, but adding the irrational √2 makes the sum irrational.'],['Rational — the sum of two numbers is always rational',0,'Not always. If 3 + √2 = p/q, then √2 = p/q − 3 would be rational — impossible.'],['It cannot be decided',0,'It can: assume it is rational and you get √2 rational — a contradiction.']],r:'If 3 + √2 were rational, then √2 = (3 + √2) − 3 would be rational. But √2 is irrational — contradiction. So 3 + √2 is <b>irrational</b>.'},
  {q:'What is <b>√12 × √3</b>?',o:[['6 — rational',1],['√36 — irrational',0,'√36 = 6 exactly, so it is rational.'],['√15 — irrational',0,'Multiply under the root: √12 × √3 = √36, not √15 (that would be adding).'],['6√2 — irrational',0,'√12 × √3 = √(12 × 3) = √36 = 6.']],r:'√12 × √3 = √36 = <b>6</b>. Two irrational numbers can multiply to give a rational one!'}][i];
 const q=el('div','q',Q.q);st.appendChild(q);st.appendChild(el('div','spacer'));const c=el('div','ctrl3d');st.appendChild(c);
 ctx.hints([['Use Pythagoras: square both legs, add them, then take the square root.'],['A square root is rational only if the number under it is a perfect square (1, 4, 9, 16, …).'],['Suppose the sum is a fraction p/q. Subtract 3 from both sides. What does that say about √2?'],['Put both numbers under one root: √a × √b = √(a × b). Then check for a perfect square.']][i],null,Q.o.filter(o=>o[1]).map(o=>o[0]));
 const w=mkOpts(c,shuffle(Q.o.map(o=>({label:o[0],ok:!!o[1],why:o[2]}))),(o,b,wr)=>{if(o.ok){lockOpts(wr,b);mwSparks(O,0xffd23f,50,3);ctx.right('✓ '+Q.r,b)}else{b.classList.add('no');b.disabled=true;ctx.wrong(o.why,b)}});w.classList.add('one')}
