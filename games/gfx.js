/*GFX-START*/
/* =====================================================================
   CIPHER GFX — shared graphics toolkit for every 3D world
   · procedural instancing (buildings, rocks, trees, glassware…)
   · procedural normal maps and alpha (cut-out) maps
   · shadow mapping helpers
   · GPU particles (all motion runs in the vertex shader)
   · emissive window / crack / rune maps
   Everything scales down automatically in Lite mode.
   ===================================================================== */
const GFX=(()=>{
 const LITE=()=>typeof S!=='undefined'&&S.lite;
 const cache={};
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
 /* deterministic random so scenes look the same every visit */
 let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646};const reseed=s=>{seed=s||1};
 /* tileable value noise */
 function noise2(N,cells,s){const g=[];reseed(s);for(let i=0;i<cells*cells;i++)g.push(rnd());const at=(x,y)=>g[((y%cells+cells)%cells)*cells+((x%cells+cells)%cells)];
  return(x,y)=>{const fx=x/N*cells,fy=y/N*cells,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
   const a=at(ix,iy),b=at(ix+1,iy),c=at(ix,iy+1),d=at(ix+1,iy+1);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}}
 function fbm(N,oct,s){const L=[];for(let o=0;o<oct;o++)L.push(noise2(N,4<<o,s+o*31));return(x,y)=>{let v=0,a=.5,t=0;for(let o=0;o<oct;o++){v+=L[o](x,y)*a;t+=a;a*=.5}return v/t}}
 /* height field generators */
 const H={
  crater(N){const f=fbm(N,5,7),cr=[];reseed(11);for(let k=0;k<26;k++)cr.push([rnd()*N,rnd()*N,4+rnd()*rnd()*N*.12]);
   return(x,y)=>{let h=f(x,y)*.8;for(const[cx,cy,r]of cr){let dx=Math.abs(x-cx),dy=Math.abs(y-cy);dx=Math.min(dx,N-dx);dy=Math.min(dy,N-dy);const d=Math.sqrt(dx*dx+dy*dy)/r;if(d<1.3)h+=d<1?(d*d-1)*.35:Math.sin((d-1)/.3*Math.PI)*.12}return h}},
  rock(N){const f=fbm(N,6,3);return(x,y)=>{const v=f(x,y);return v+Math.abs(v-.5)*.6}},
  brick(N){const f=fbm(N,4,5),rows=8,bw=N/4,bh=N/rows;return(x,y)=>{const r=Math.floor(y/bh),ox=(r%2)*bw/2,u=((x+ox)%bw)/bw,v=(y%bh)/bh;const m=Math.min(u,1-u)*bw,n=Math.min(v,1-v)*bh;const groove=Math.min(1,Math.min(m,n)/3);return groove*.8+f(x,y)*.2}},
  panel(N){const f=fbm(N,3,9),c=N/2;return(x,y)=>{const u=x%c,v=y%c;const e=Math.min(u,c-u,v,c-v);let h=Math.min(1,e/2.5)*.7+f(x,y)*.08;for(const[px,py]of[[8,8],[c-8,8],[8,c-8],[c-8,c-8]]){const d=Math.hypot(u-px,v-py);if(d<3.2)h+=(1-d/3.2)*.5}return h}},
  tiles(N){const f=fbm(N,4,13),c=N/4;return(x,y)=>{const u=x%c,v=y%c,e=Math.min(u,c-u,v,c-v);return Math.min(1,e/2)*.85+f(x,y)*.15}},
  plaster(N){const f=fbm(N,6,17);return f},
  windows(N){const cols=8,rows=8,cw=N/cols,ch=N/rows;return(x,y)=>{const u=(x%cw)/cw,v=(y%ch)/ch;const inW=u>.22&&u<.78&&v>.2&&v<.72;return inW?.15:1}}
 };
 /* height -> tangent-space normal map */
 function normal(kind,size,strength){size=size||(LITE()?128:256);strength=strength||2.2;const key='n'+kind+size+strength;if(cache[key])return cache[key];
  const N=size,h=H[kind](N),hm=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++)hm[y*N+x]=h(x,y);
  const c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d'),img=ctx.createImageData(N,N),d=img.data;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const l=hm[y*N+(x+N-1)%N],r=hm[y*N+(x+1)%N],u=hm[((y+N-1)%N)*N+x],b=hm[((y+1)%N)*N+x];
   let nx=(l-r)*strength,ny=(u-b)*strength,nz=1;const len=Math.hypot(nx,ny,nz);nx/=len;ny/=len;nz/=len;const i=(y*N+x)*4;d[i]=(nx*.5+.5)*255;d[i+1]=(ny*.5+.5)*255;d[i+2]=(nz*.5+.5)*255;d[i+3]=255}
  ctx.putImageData(img,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;cache[key]=t;return t}
 /* canvas texture helper */
 function tex(key,w,h,draw,repeat){if(cache[key])return cache[key];const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping}cache[key]=t;return t}
 /* alpha (cut-out) maps — white = solid, black = see-through */
 const alpha={
  grille:()=>tex('aGrille',128,128,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);c.fillStyle='#fff';for(let x=0;x<w;x+=16)c.fillRect(x,0,3,h);c.fillRect(0,0,w,6);c.fillRect(0,h-6,w,6);c.fillRect(0,h/2-2,w,4)},true),
  mesh:()=>tex('aMesh',128,128,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=3;for(let k=-h;k<w;k+=16){c.beginPath();c.moveTo(k,0);c.lineTo(k+h,h);c.stroke();c.beginPath();c.moveTo(k+h,0);c.lineTo(k,h);c.stroke()}},true),
  frame:()=>tex('aFrame',128,128,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(0,0,w,8);c.fillRect(0,h-8,w,8);for(let x=0;x<=w;x+=w/4)c.fillRect(x-3,0,6,h);c.fillRect(0,h/2-3,w,6)},true),
  rings:()=>tex('aRings',512,8,(c,w,h)=>{reseed(5);for(let x=0;x<w;x++){const v=Math.max(0,Math.min(1,.15+.85*Math.abs(Math.sin(x*.045+rnd()*.6))*(rnd()*.5+.6)*(x<w*.06||x>w*.94?.3:1)));c.fillStyle=`rgb(${v*255|0},${v*255|0},${v*255|0})`;c.fillRect(x,0,1,h)}}),
  vent:()=>tex('aVent',128,128,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#000';for(let y=10;y<h-8;y+=12)c.fillRect(8,y,w-16,6)},true),
  frost:()=>tex('aFrost',256,256,(c,w,h)=>{const f=fbm(256,5,23);const img=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=(.35+.4*f(x,y)+((y%32)<3?.4:0))*255;const i=(y*w+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255}c.putImageData(img,0,0)},true)
 };
 /* emissive maps */
 const emissive={
  windows:()=>tex('eWin',256,256,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);reseed(41);const cw=w/8,ch=h/8;for(let r=0;r<8;r++)for(let q=0;q<8;q++){if(rnd()<.42)continue;const warm=rnd();c.fillStyle=warm<.7?`hsl(${38+rnd()*10},95%,${55+rnd()*20}%)`:warm<.9?`hsl(200,70%,${60+rnd()*15}%)`:'#fff3c4';c.fillRect(q*cw+cw*.22,r*ch+ch*.2,cw*.56,ch*.52)}},true),
  cracks:()=>{if(cache.eCr)return cache.eCr;const N=LITE()?128:256,f=fbm(N,5,29),g=fbm(N,3,37);return tex('eCr',N,N,(c,w,h)=>{const img=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.abs(f(x,y)-.5),k=Math.max(0,1-v*22)*(g(x,y)>.45?1:.25);const i=(y*w+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=Math.min(255,k*255);img.data[i+3]=255}c.putImageData(img,0,0)},true)},
  runes:()=>tex('eRune',64,256,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(w/2-2,0,4,h);reseed(53);for(let y=12;y<h;y+=28){c.fillRect(w/2-10,y,20,3);if(rnd()<.6)c.fillRect(w/2-10+rnd()*14,y-8,3,16)}},true),
  stripes:()=>tex('eStripe',16,64,(c,w,h)=>{c.fillStyle='#000';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.fillRect(0,h*.42,w,h*.16)},true)
 };
 /* instanced material: scales UVs by each instance's size so windows/bricks keep real proportions,
    and keeps emissive windows on the walls only (not on roofs) */
 function instMat(opts,uvScale){const m=new THREE.MeshStandardMaterial(opts);m.onBeforeCompile=sh=>{sh.uniforms.uWin={value:uvScale||.25};
   sh.vertexShader='varying float vSide;\nuniform float uWin;\n'+sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#if defined(USE_INSTANCING)&&defined(USE_UV)
 vec3 gsc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 float gw=abs(normal.x)>.5?gsc.z:gsc.x;
 vUv=vUv*vec2(gw,gsc.y)*uWin+floor(fract(instanceMatrix[3].xz*.173)*8.)/8.;
#endif
 vSide=step(abs(normal.y),.5);`);
   sh.fragmentShader='varying float vSide;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=vSide;')};return m}
 function tintGlow(m){const prev=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n#if defined(USE_INSTANCING_COLOR)||defined(USE_COLOR)\n totalEmissiveRadiance*=vColor;\n#endif')};return m}
 /* procedural instancing: place `count` copies with a placement function (i,dummy,color) => bool */
 function scatter(geo,mat,count,place,opts={}){const im=new THREE.InstancedMesh(geo,mat,count),d=new THREE.Object3D(),col=new THREE.Color();let n=0;
  for(let i=0;i<count;i++){d.position.set(0,0,0);d.rotation.set(0,0,0);d.scale.set(1,1,1);col.set(0xffffff);if(place(i,d,col)===false)continue;d.updateMatrix();im.setMatrixAt(n,d.matrix);if(im.setColorAt)im.setColorAt(n,col);n++}
  im.count=n;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.castShadow=!!opts.cast;im.receiveShadow=!!opts.receive;im.frustumCulled=false;return im}
 /* procedural buildings: a town / skyline in one draw call per style */
 function buildings(o){const N=LITE()?Math.ceil(o.count*.45):o.count;const box=new THREE.BoxGeometry(1,1,1);box.translate(0,.5,0);
  const mat=instMat({color:0xffffff,roughness:.85,metalness:.05,normalMap:normal('windows',LITE()?128:256,3),normalScale:new THREE.Vector2(.6,.6),emissive:0xffffff,emissiveMap:emissive.windows(),emissiveIntensity:o.glow==null?1.3:o.glow},o.uv||.22);
  reseed(o.seed||7);const pal=o.colors||[0x8d8f9a,0x6f7380,0xa49a8a,0x5a6070,0x7e6f66];
  return scatter(box,mat,N,(i,d,c)=>{const p=o.place(i,rnd);if(!p)return false;const w=o.w[0]+rnd()*(o.w[1]-o.w[0]),dd=o.w[0]+rnd()*(o.w[1]-o.w[0]),hh=o.h[0]+Math.pow(rnd(),o.hPow||1.6)*(o.h[1]-o.h[0]);
   d.position.set(p[0],p[1]||0,p[2]);d.rotation.y=p[3]!=null?p[3]:rnd()*Math.PI;d.scale.set(w,hh,dd);c.set(pal[Math.floor(rnd()*pal.length)]).multiplyScalar(.8+rnd()*.4)},{cast:o.cast,receive:o.receive})}
 /* rocks: noisy icosahedra, instanced, with a rock normal map */
 function rockGeo(r,detail,amp,s){const g=new THREE.IcosahedronGeometry(r,detail);const p=g.attributes.position;reseed(s||3);const f=[rnd()*9,rnd()*9,rnd()*9];
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+amp*(Math.sin(x*2.3+f[0])*Math.cos(y*1.9+f[1])+Math.sin(z*2.7+f[2])*.6);p.setXYZ(i,x*k,y*k*.8,z*k)}g.computeVertexNormals();return g}
 function rockMat(color){return new THREE.MeshStandardMaterial({color:color||0x555a66,roughness:.95,normalMap:normal('rock'),normalScale:new THREE.Vector2(1.4,1.4)})}
 /* shadow mapping */
 function shadows(R,light,o={}){if(LITE())return false;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;light.castShadow=true;const s=o.size||40,cam=light.shadow.camera;
  if(cam.isOrthographicCamera){cam.left=-s;cam.right=s;cam.top=s;cam.bottom=-s}cam.near=o.near||.5;cam.far=o.far||400;cam.updateProjectionMatrix();light.shadow.mapSize.set(o.map||1024,o.map||1024);light.shadow.bias=o.bias==null?-.0006:o.bias;if('normalBias'in light.shadow)light.shadow.normalBias=o.nbias||.02;return true}
 function castAll(obj,cast=true,receive=false){obj.traverse(x=>{if(x.isMesh&&!x.isSprite&&!(x.material&&(x.material.blending===THREE.AdditiveBlending||x.material.isShaderMaterial))){x.castShadow=cast;x.receiveShadow=receive}})}
 /* GPU particles: positions are computed on the graphics card from time + a random seed per particle */
 const PVS=`uniform float uT,uLife,uSize,uPR,uGrav,uSwirl,uSwirlR,uStart;uniform vec3 uCenter,uBox,uVel,uSpread;attribute vec4 aSeed;varying float vA,vK;
 void main(){float life=uLife*(.55+.45*aSeed.w);
 #ifdef ONESHOT
  float age=uT-uStart-aSeed.w*.08;float k=clamp(age/life,0.,1.);
 #else
  float age=mod(uT+aSeed.w*97.31,life);float k=age/life;
 #endif
 #ifdef ORBIT
  float r=uBox.x*(.35+.65*aSeed.x);float ang=aSeed.y*6.2832+uT*uSwirl*(3./(r+1.));vec3 p=uCenter+vec3(cos(ang)*r,(aSeed.z-.5)*uBox.y*(1.-aSeed.x*.5),sin(ang)*r);vA=.55+.45*sin(uT*2.+aSeed.w*30.);vK=aSeed.z;
 #else
  vec3 p=uCenter+(aSeed.xyz*2.-1.)*uBox;vec3 v=uVel+(fract(aSeed.zxy*13.71+aSeed.w)*2.-1.)*uSpread;p+=v*age+vec3(0.,.5*uGrav*age*age,0.);
  float a=aSeed.x*6.2832+age*uSwirl;p.x+=sin(a)*uSwirlR*k;p.z+=cos(a)*uSwirlR*k;
  vA=smoothstep(0.,.12,k)*(1.-smoothstep(.65,1.,k));vK=k;
  #ifdef ONESHOT
   if(age<0.||age>life)vA=0.;
  #endif
 #endif
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=uSize*(.55+.9*aSeed.y)*uPR*(300./max(.1,-mv.z));gl_Position=projectionMatrix*mv;}`;
 const PFS=`uniform vec3 uC0,uC1;uniform float uOp;varying float vA,vK;void main(){vec2 c=gl_PointCoord-.5;
 #ifdef STREAK
  float m=smoothstep(.09,0.,abs(c.x))*smoothstep(.5,.1,abs(c.y));
 #else
  float m=smoothstep(.5,0.,length(c));m*=m;
 #endif
 vec3 col=mix(uC0,uC1,vK);float a=m*vA*uOp;if(a<.003)discard;gl_FragColor=vec4(col*a,a);}`;
 function particles(o){const n=Math.max(8,Math.round((LITE()?(o.lite||.35):1)*o.n));const g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),sd=new Float32Array(n*4);reseed(o.seed||19);for(let i=0;i<n*4;i++)sd[i]=rnd();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('aSeed',new THREE.BufferAttribute(sd,4));
  const defines={};if(o.orbit)defines.ORBIT=1;if(o.streak)defines.STREAK=1;if(o.oneshot)defines.ONESHOT=1;
  const U={uT:{value:0},uStart:{value:0},uLife:{value:o.life||3},uSize:{value:o.size||1},uPR:{value:Math.min(devicePixelRatio||1,1.6)},uGrav:{value:o.grav||0},uSwirl:{value:o.swirl||0},uSwirlR:{value:o.swirlR||0},
   uCenter:{value:o.center?o.center.clone():V(0,0,0)},uBox:{value:o.box?V(...o.box):V(1,1,1)},uVel:{value:o.vel?V(...o.vel):V(0,1,0)},uSpread:{value:o.spread?V(...o.spread):V(.3,.3,.3)},
   uC0:{value:new THREE.Color(o.c0||0xffffff)},uC1:{value:new THREE.Color(o.c1==null?(o.c0||0xffffff):o.c1)},uOp:{value:o.opacity==null?1:o.opacity}};
  const m=new THREE.ShaderMaterial({uniforms:U,defines,vertexShader:PVS,fragmentShader:PFS,transparent:true,depthWrite:false,blending:o.normalBlend?THREE.NormalBlending:THREE.AdditiveBlending});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;pts.userData.gpu=true;pts.tick=t=>{U.uT.value=t};pts.U=U;pts.fire=t=>{U.uStart.value=t};return pts}
 /* one-shot GPU burst that removes itself */
 function burst(scene,list,pos,o={}){const p=particles(Object.assign({n:120,life:1,size:.25,box:[.05,.05,.05],vel:[0,2,0],spread:[3,3,3],grav:-6,oneshot:true,center:pos},o));let t=0;p.fire(0);scene.add(p);
  list.push(dt=>{t+=dt;p.tick(t);if(t>(o.life||1)*1.2+.2){scene.remove(p);p.geometry.dispose();p.material.dispose();return false}return true})}
 return{LITE,V,rnd,reseed,tintGlow,normal,alpha,emissive,tex,instMat,scatter,buildings,rockGeo,rockMat,shadows,castAll,particles,burst}})();

/* =====================================================================
   Scene upgrades. Each wraps the scene's own set-up and adds to it.
   ===================================================================== */
/* ---------- Chapter Galaxy (maths + science home) ---------- */
function gfxGalaxy(){if(typeof HM==='undefined'||!HM.sc||HM.gfx)return;HM.gfx={tick:[]};const sc=HM.sc,lite=GFX.LITE();
 const sun=sc.children.find(x=>x.isDirectionalLight&&Math.abs(x.intensity-1.25)<.01);
 const crater=GFX.normal('crater',lite?128:256,3.2),cracks=GFX.emissive.cracks(),ringA=GFX.alpha.rings();
 HM.pl.forEach((p,i)=>{const m=p.mesh.material;m.normalMap=crater;m.normalScale=new THREE.Vector2(1.6,1.6);m.emissiveMap=cracks;m.emissiveIntensity=.9;m.needsUpdate=true;p.mesh.castShadow=true;p.mesh.receiveShadow=true;
  if(p.ring){const old=p.ring.material;p.ring.material=new THREE.MeshStandardMaterial({color:old.color,alphaMap:ringA,transparent:true,opacity:.9,side:THREE.DoubleSide,roughness:.8,metalness:0,emissive:old.color,emissiveIntensity:.25,depthWrite:false});
   /* RingGeometry UVs are planar; remap u to radius so the band texture runs outwards */
   const g=p.ring.geometry,pa=g.attributes.position,uv=g.attributes.uv,r0=p.r*1.35,r1=p.r*2.1;for(let k=0;k<pa.count;k++){const r=Math.hypot(pa.getX(k),pa.getY(k));uv.setXY(k,(r-r0)/(r1-r0),.5)}uv.needsUpdate=true;p.ring.receiveShadow=true;old.dispose()}
  if(p.moon){p.moon.material.normalMap=crater;p.moon.material.normalScale=new THREE.Vector2(2,2);p.moon.material.needsUpdate=true;p.moon.castShadow=p.moon.receiveShadow=true}
  /* instanced asteroid belt around every third world */
  if(i%3===2){const rg=GFX.rockGeo(1,1,.35,i+3),rm=GFX.rockMat(0x8a8494);const belt=GFX.scatter(rg,rm,lite?60:180,(k,d)=>{const a=GFX.rnd()*6.283,R=p.r*(1.9+GFX.rnd()*.9);d.position.set(Math.cos(a)*R,(GFX.rnd()-.5)*p.r*.25,Math.sin(a)*R);d.rotation.set(GFX.rnd()*3,GFX.rnd()*3,GFX.rnd()*3);d.scale.setScalar(.08+GFX.rnd()*GFX.rnd()*.32)},{cast:true});
   belt.rotation.x=.35;p.g.add(belt);HM.gfx.tick.push((dt,t)=>{belt.rotation.y+=dt*.05})}});
 /* sun shadow follows the selected world */
 if(sun&&GFX.shadows(HM.R,sun,{size:16,far:200,map:1024,bias:-.0008})){sc.add(sun.target);HM.gfx.tick.push(()=>{const P=HM.pl[HM.sel];if(!P)return;sun.target.position.copy(P.g.position);sun.position.copy(P.g.position).add(GFX.V(40,30,50).multiplyScalar(1.4))})}
 /* GPU stardust disc around the selected world + drifting sparkles */
 const dust=GFX.particles({n:900,orbit:true,box:[14,1.6,0],swirl:.35,size:.32,c0:0x9fb0ff,c1:0xffd6ff,opacity:.85,seed:5});sc.add(dust);
 const spark=GFX.particles({n:500,box:[40,22,40],vel:[0,.4,0],spread:[.6,.6,.6],life:7,size:.5,c0:0xffffff,c1:0x7b8cff,opacity:.7,seed:9});sc.add(spark);
 HM.gfx.tick.push((dt,t)=>{const P=HM.pl[HM.sel];if(!P)return;dust.U.uCenter.value.copy(P.g.position);dust.U.uBox.value.x=P.r*2.4;dust.rotation.set(0,0,0);spark.U.uCenter.value.copy(P.g.position);dust.tick(t);spark.tick(t)})}

/* ---------- Lighthouse Rescue (maths Chapter 9) ---------- */
function gfxLighthouse(){if(typeof LH==='undefined'||!LH.sc||LH.gfx)return;LH.gfx={tick:[]};const sc=LH.sc,lite=GFX.LITE();
 /* normal-mapped rock and brick tower */
 const rockN=GFX.normal('rock'),brickN=GFX.normal('brick',lite?128:256,2.4);
 sc.traverse(o=>{if(o.isMesh&&o.material&&o.material.isMeshStandardMaterial&&o.material.flatShading){o.material.normalMap=rockN;o.material.normalScale=new THREE.Vector2(1.5,1.5);o.material.needsUpdate=true}});
 LH.lh.children.forEach(o=>{if(o.isMesh&&o.material.map&&o.geometry.type==='CylinderGeometry'){o.material.normalMap=brickN;o.material.normalScale=new THREE.Vector2(.7,.7);if(o.material.map){o.material.map.wrapS=THREE.RepeatWrapping}o.material.needsUpdate=true}});
 /* alpha-mapped railing fence and lantern window frames */
 const fence=new THREE.Mesh(new THREE.CylinderGeometry(3.32,3.32,1.1,48,1,true),new THREE.MeshStandardMaterial({color:0x1e2128,metalness:.7,roughness:.4,alphaMap:GFX.alpha.grille(),alphaTest:.5,side:THREE.DoubleSide}));
 fence.material.alphaMap.repeat.set(10,1);fence.position.y=36.5;LH.lh.add(fence);
 const frames=new THREE.Mesh(new THREE.CylinderGeometry(1.84,1.84,2.62,16,1,true),new THREE.MeshStandardMaterial({color:0x2a2a30,metalness:.8,roughness:.35,alphaMap:GFX.alpha.frame(),alphaTest:.5,side:THREE.DoubleSide}));
 frames.material.alphaMap.repeat.set(2,1);frames.position.y=LH.lan.position.y;LH.lh.add(frames);
 /* procedural harbour town along the far shore: instanced houses + lit windows (emissive) */
 const town=GFX.buildings({count:170,seed:21,w:[5,11],h:[5,26],hPow:2.2,glow:1.5,uv:.2,colors:[0x262833,0x2e2b2c,0x22283a,0x302f3a,0x35302c],
  place:(i,r)=>{const a=-.95+r()*1.9,R=330+r()*70;const x=Math.sin(a)*R,z=-Math.cos(a)*R;return[x,1,z,-a+(r()-.5)*.3]}});
 sc.add(town);
 const tower=GFX.buildings({count:14,seed:33,w:[7,10],h:[34,60],hPow:1,glow:1.7,uv:.18,colors:[0x1f2533,0x262636],place:(i,r)=>{const a=-.5+r()*1,R=380+r()*30;return[Math.sin(a)*R,1,-Math.cos(a)*R,-a]}});sc.add(tower);
 /* a red aircraft light on each tall tower (GPU particles, blinking) */
 /* quay wall under the town */
 const quay=new THREE.Mesh(new THREE.CylinderGeometry(322,322,4,64,1,true,-1.0+Math.PI,2.0),new THREE.MeshStandardMaterial({color:0x3a3d48,roughness:.9,normalMap:GFX.normal('brick'),side:THREE.DoubleSide}));quay.material.normalMap=GFX.normal('brick').clone();quay.material.normalMap.needsUpdate=true;quay.material.normalMap.repeat.set(60,1);quay.position.y=0;sc.add(quay);
 /* instanced pine forest on the cliffs and shore rocks round the island */
 const cone=new THREE.ConeGeometry(1,1,7);cone.translate(0,.5,0);
 const trees=GFX.scatter(cone,new THREE.MeshStandardMaterial({color:0x14241f,roughness:1}),lite?220:700,(i,d,c)=>{const a=(GFX.rnd()-.5)*2.6,R=430+GFX.rnd()*160;d.position.set(Math.sin(a)*R,GFX.rnd()*6,-Math.cos(a)*R);const s=6+GFX.rnd()*10;d.scale.set(s*.45,s,s*.45);c.setHSL(.42,.3,.12+GFX.rnd()*.08)});sc.add(trees);
 const rocks=GFX.scatter(GFX.rockGeo(1,1,.3,7),GFX.rockMat(0x1a1d26),lite?40:110,(i,d)=>{const a=GFX.rnd()*Math.PI*2,R=16+GFX.rnd()*14;d.position.set(Math.cos(a)*R,-.6+GFX.rnd()*.5,Math.sin(a)*R);d.rotation.set(GFX.rnd()*3,GFX.rnd()*3,GFX.rnd()*3);const s=.4+GFX.rnd()*GFX.rnd()*2.2;d.scale.set(s,s*.8,s)},{cast:true,receive:true});sc.add(rocks);
 /* moonlight shadow mapping on the island, tower, rocks and boats */
 const moon=sc.children.find(x=>x.isDirectionalLight);if(moon&&GFX.shadows(LH.R,moon,{size:45,far:600,map:lite?512:1024,bias:-.0008})){moon.position.set(-80,120,-200);moon.target.position.set(0,0,0);sc.add(moon.target);moon.intensity=Math.max(moon.intensity,.65);
  GFX.castAll(LH.lh,true,false);sc.children.forEach(o=>{if(o.isMesh&&o.material&&o.material.flatShading){o.castShadow=true;o.receiveShadow=true}});(LH.boats||[]).forEach(b=>GFX.castAll(b,true,false))}
 /* GPU rain (replaces the old CPU rain), sea spray at the rocks, moths around the lamp */
 if(LH.rain){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3),3));LH.rain.geometry.dispose();LH.rain.geometry=g;LH.rain.visible=false}
 const rain=GFX.particles({n:2600,streak:true,box:[150,60,100],vel:[-6,-70,0],spread:[1,6,1],life:1.7,size:1.6,c0:0x9fb4ff,c1:0x9fb4ff,opacity:.5,normalBlend:false,seed:3});rain.U.uCenter.value.set(0,60,0);sc.add(rain);
 const spray=GFX.particles({n:700,box:[13,.5,13],vel:[0,5,0],spread:[3,3,3],grav:-9,life:1.4,size:2.4,c0:0xe6f1ff,c1:0x7a8fb8,opacity:.55,seed:13});spray.U.uCenter.value.set(0,.2,0);sc.add(spray);
 const moths=GFX.particles({n:160,box:[3,2,3],vel:[0,0,0],spread:[.6,.4,.6],swirl:2.2,swirlR:2.2,life:4,size:2.2,c0:0xffe7a8,c1:0xffb35a,seed:17});sc.add(moths);
 LH.gfx.tick.push((dt,t)=>{rain.U.uCenter.value.set(LH.look.x,60,LH.look.z);rain.tick(t);spray.tick(t);moths.U.uCenter.value.copy(LH.lampPos);moths.U.uCenter.value.y+=1;moths.tick(t)})}

/* ---------- Prime Forge (maths Chapter 1) ---------- */
function gfxForge(g){if(!g||typeof MW==='undefined')return;const lite=GFX.LITE(),sc=MW.sc;
 /* normal maps on stone wall and metal */
 g.traverse(o=>{if(!o.isMesh||!o.material||!o.material.isMeshStandardMaterial)return;const m=o.material;
  if(o.geometry.type==='PlaneGeometry'){m.normalMap=GFX.normal('brick',lite?128:256,2.6);m.normalMap.repeat.set(14,6);m.normalScale=new THREE.Vector2(1.2,1.2);m.needsUpdate=true}
  else if(m.metalness>.6){m.normalMap=GFX.normal('panel');m.normalScale=new THREE.Vector2(.6,.6);m.needsUpdate=true;o.receiveShadow=true}});
 /* instanced pillars with glowing rune channels (emissive), in a ring behind the anvil */
 const pil=new THREE.CylinderGeometry(.7,.85,1,10);pil.translate(0,.5,0);
 const pm=GFX.instMat({color:0x2b2226,metalness:.6,roughness:.45,normalMap:GFX.normal('panel'),emissive:0xff6a1a,emissiveMap:GFX.emissive.runes(),emissiveIntensity:.9},.5);
 const pillars=GFX.scatter(pil,pm,lite?4:8,(i,d)=>{const n=lite?4:8,side=i<n/2?-1:1,k=i%(n/2);d.position.set(side*(15+k*3.2),0,-9+k*3.5);d.scale.set(.9,10+GFX.rnd()*4,.9)},{cast:true,receive:true});g.add(pillars);
 /* instanced pipes overhead */
 const pipe=new THREE.CylinderGeometry(.25,.25,1,10);pipe.rotateZ(Math.PI/2);
 const pipes=GFX.scatter(pipe,new THREE.MeshStandardMaterial({color:0x3b2f2c,metalness:.85,roughness:.35,normalMap:GFX.normal('panel')}),lite?10:24,(i,d)=>{d.position.set((GFX.rnd()-.5)*8,10+GFX.rnd()*4,-11+GFX.rnd()*3);d.scale.set(30,1+GFX.rnd()*.8,1+GFX.rnd()*.8)});g.add(pipes);
 /* instanced glowing crystal clusters on the floor edges (emissive) */
 const cg=new THREE.OctahedronGeometry(1,0);cg.scale(.5,1.4,.5);
 const crystals=GFX.scatter(cg,GFX.tintGlow(new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.7,roughness:.2,metalness:.1,transparent:true,opacity:.92})),lite?30:80,(i,d,c)=>{const a=GFX.rnd()*Math.PI*2,R=7+GFX.rnd()*9;if(Math.sin(a)>.2||Math.abs(Math.cos(a))<.35)return false;d.position.set(Math.cos(a)*R,.3,Math.sin(a)*R*.8-2);d.rotation.set((GFX.rnd()-.5)*.6,GFX.rnd()*3,(GFX.rnd()-.5)*.6);d.scale.setScalar(.25+GFX.rnd()*.5);c.setHSL(GFX.rnd()<.5?.07:.55+GFX.rnd()*.15,.9,.55)},{cast:true});g.add(crystals);
 /* overhead catwalk with an alpha-mapped mesh grate */
 const grate=new THREE.Mesh(new THREE.PlaneGeometry(24,3),new THREE.MeshStandardMaterial({color:0x2a2326,metalness:.8,roughness:.4,alphaMap:GFX.alpha.mesh(),alphaTest:.5,side:THREE.DoubleSide}));grate.material.alphaMap.repeat.set(24,3);grate.rotation.x=-Math.PI/2;grate.position.set(0,9,-9);grate.castShadow=true;g.add(grate);
 const rail=GFX.scatter(new THREE.BoxGeometry(.08,1,.08),new THREE.MeshStandardMaterial({color:0x3a3034,metalness:.8,roughness:.4}),26,(i,d)=>{d.position.set(-12+i*.96,9.5,-7.5)});g.add(rail);
 /* shadows from the key light onto the anvil platform */
 const key=g.children.find(x=>x.isDirectionalLight);if(key&&GFX.shadows(MW.R,key,{size:9,far:40,map:1024,bias:-.0005})){key.position.set(5,12,8);g.add(key.target);g.traverse(o=>{if(o.isMesh&&o.geometry.type==='CylinderGeometry'&&o.material.isMeshStandardMaterial)o.receiveShadow=true});
  let acc=0;MW.envFx.push(dt=>{acc+=dt;if(acc>.3){acc=0;MW.dyn.traverse(o=>{if(o.isMesh&&o.material&&!o.material.isShaderMaterial&&o.material.blending!==THREE.AdditiveBlending&&!o.material.transparent)o.castShadow=true})}})}
 /* GPU embers rising from the furnace + spark fountain from the anvil seams (replace the CPU embers) */
 g.children.filter(x=>x.isPoints&&!x.userData.gpu).forEach(p=>{p.visible=false});
 const embers=GFX.particles({n:900,box:[14,.5,6],vel:[0,1.4,.2],spread:[.5,.5,.4],swirl:1.2,swirlR:.8,life:7,size:.22,c0:0xffd27a,c1:0xff3d0a,seed:23});embers.U.uCenter.value.set(0,.5,-6);g.add(embers);
 const furnace=GFX.particles({n:500,box:[2.2,1.4,.3],vel:[0,2.5,1.6],spread:[1.2,1.2,.8],grav:-1.5,life:2.2,size:.3,c0:0xfff1b0,c1:0xff5a10,seed:29});furnace.U.uCenter.value.set(0,3.2,-11.4);g.add(furnace);
 MW.envFx.push((dt,t)=>{embers.tick(t);furnace.tick(t)})}

/* ---------- Reaction Lab (science) ---------- */
function gfxLab(){if(typeof LB==='undefined'||!LB.sc||LB.gfx)return;LB.gfx={tick:[]};const sc=LB.sc,lite=GFX.LITE();
 /* normal maps: tiled floor, panelled walls, bench body */
 sc.children.forEach(o=>{if(!o.isMesh||!o.material||!o.material.isMeshStandardMaterial)return;const m=o.material;
  if(o.geometry.type==='PlaneGeometry'&&Math.abs(o.rotation.x+Math.PI/2)<.01){m.normalMap=GFX.normal('tiles');m.normalMap.repeat.set(26,26);m.normalScale=new THREE.Vector2(.8,.8);m.roughnessMap=null;m.needsUpdate=true}
  else if(o.geometry.type==='PlaneGeometry'){m.normalMap=GFX.normal('panel');m.normalMap.repeat.set(10,4);m.normalScale=new THREE.Vector2(.5,.5);m.needsUpdate=true}
  else if(o.geometry.type==='BoxGeometry'&&o.geometry.parameters.width>11&&o.geometry.parameters.height>1){m.normalMap=GFX.normal('panel');m.normalMap.repeat.set(6,2);m.normalScale=new THREE.Vector2(.5,.5);m.needsUpdate=true}});
 /* instanced test-tube racks along the back counter, each liquid glows (emissive) */
 const counter=new THREE.Mesh(new THREE.BoxGeometry(22,.15,1.1),new THREE.MeshStandardMaterial({color:0x232842,roughness:.4,metalness:.5,normalMap:GFX.normal('panel')}));counter.position.set(0,3.05,-4.35);counter.receiveShadow=true;sc.add(counter);
 const tg=new THREE.CylinderGeometry(.07,.07,1,10);tg.translate(0,.5,0);const cols=[0x38f9d7,0xff4fd8,0xffd23f,0x3dff8a,0x7b8cff,0xff8a3d];
 const liq=GFX.scatter(tg,GFX.tintGlow(new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.45,roughness:.1,transparent:true,opacity:.9})),lite?40:120,(i,d,c)=>{const x=-10.4+(i%60)*.35,z=-4.55+Math.floor(i/60)*.3;if(Math.abs(x)<3.4)return false;d.position.set(x,3.13,z);d.scale.set(1,.2+GFX.rnd()*.35,1);c.set(cols[Math.floor(GFX.rnd()*cols.length)])});sc.add(liq);
 const glass=GFX.scatter(new THREE.CylinderGeometry(.085,.085,1,10,1,true).translate(0,.5,0),new THREE.MeshStandardMaterial({color:0xcfe8ff,roughness:.05,metalness:0,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}),lite?40:120,(i,d)=>{const x=-10.4+(i%60)*.35,z=-4.55+Math.floor(i/60)*.3;if(Math.abs(x)<3.4)return false;d.position.set(x,3.13,z);d.scale.set(1,.62,1)});sc.add(glass);
 /* instanced ceiling light panels (emissive) */
 const panels=GFX.scatter(new THREE.BoxGeometry(2.4,.06,.6),new THREE.MeshStandardMaterial({color:0x111111,emissive:0xdff3ff,emissiveIntensity:1.4}),8,(i,d)=>{d.position.set(-6+(i%4)*4,10.6,-2+Math.floor(i/4)*5)});sc.add(panels);
 /* alpha-mapped ceiling vent grilles and a frosted glass partition */
 [-9,9].forEach(x=>{const v=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.4),new THREE.MeshStandardMaterial({color:0x3a4060,metalness:.6,roughness:.4,alphaMap:GFX.alpha.vent(),alphaTest:.5,side:THREE.DoubleSide}));v.position.set(x,9.2,-4.9);sc.add(v)});
 [-1,1].forEach(s=>{const fr=new THREE.Mesh(new THREE.PlaneGeometry(3.2,5),new THREE.MeshStandardMaterial({color:0xbfd8ff,roughness:.25,metalness:0,transparent:true,opacity:.35,alphaMap:GFX.alpha.frost(),side:THREE.DoubleSide,depthWrite:false,emissive:0x2a3b66,emissiveIntensity:.3}));fr.position.set(s*10.5,2.5,1);fr.rotation.y=s*Math.PI/2.4;sc.add(fr)});
 /* two tall glowing reactor tubes with GPU bubbles */
 [[-9.6,0x38f9d7],[9.6,0xff4fd8]].forEach(([x,c],k)=>{const tube=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,6.4,24,1,true),new THREE.MeshStandardMaterial({color:0xcfe8ff,transparent:true,opacity:.18,roughness:.05,side:THREE.DoubleSide,depthWrite:false}));tube.position.set(x,3.6,-3.0);sc.add(tube);
  const fluid=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,5.6,24),new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.8,transparent:true,opacity:.45}));fluid.position.set(x,3.2,-3.0);sc.add(fluid);
  const capM=new THREE.MeshStandardMaterial({color:0x2a2f45,metalness:.8,roughness:.3,normalMap:GFX.normal('panel')});[.35,6.85].forEach(y=>{const cap=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,.35,24),capM);cap.position.set(x,y,-3.0);cap.castShadow=true;sc.add(cap)});
  const b=GFX.particles({n:220,box:[.38,.2,.38],vel:[0,1.1,0],spread:[.06,.3,.06],swirl:3,swirlR:.12,life:5,size:.12,c0:0xffffff,c1:c,seed:31+k});b.U.uCenter.value.set(x,.6,-3.0);sc.add(b);LB.gfx.tick.push((dt,t)=>b.tick(t))});
 /* GPU dust in the spotlight (replaces the CPU dust) */
 if(LB.dust){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3),3));LB.dust.geometry.dispose();LB.dust.geometry=g;LB.dust.visible=false}
 const dust=GFX.particles({n:900,box:[5,4,3.5],vel:[0,.05,0],spread:[.08,.06,.08],swirl:.4,swirlR:.4,life:12,size:.05,c0:0xfff4e0,c1:0x9fc8ff,opacity:.55,seed:37});dust.U.uCenter.value.set(0,4,0);sc.add(dust);LB.gfx.tick.push((dt,t)=>dust.tick(t))}

/* ---------- hook the upgrades into each scene's own start-up ---------- */
if(typeof THREE!=='undefined')(()=>{
 if(typeof hmInit==='function'){const o=hmInit;hmInit=function(){o();try{gfxGalaxy()}catch(e){console.warn('gfx galaxy',e)}}}
 if(typeof lhInit==='function'){const o=lhInit;lhInit=function(){o();try{gfxLighthouse()}catch(e){console.warn('gfx lighthouse',e)}}}
 if(typeof lbInit==='function'){const o=lbInit;lbInit=function(){o();try{gfxLab()}catch(e){console.warn('gfx lab',e)}}}
 if(typeof MW_THEMES!=='undefined'&&MW_THEMES.forge){const o=MW_THEMES.forge;MW_THEMES.forge=function(g){o(g);try{gfxForge(g)}catch(e){console.warn('gfx forge',e)}}}
 /* scenes that were already built before this code loaded */
 try{if(typeof HM!=='undefined'&&HM.ready)gfxGalaxy();if(typeof LH!=='undefined'&&LH.ready)gfxLighthouse();if(typeof LB!=='undefined'&&LB.ready)gfxLab()}catch(e){console.warn('gfx late',e)}
 /* per-frame updates for the GPU particles, run just before each scene is drawn */
 const ticker=getO=>{let last=performance.now();return()=>{const O=getO();if(!O||!O.gfx)return;const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;const t=O.t!=null?O.t:now/1000;O.gfx.tick.forEach(f=>f(dt,t))}};
 const hmT=ticker(()=>typeof HM!=='undefined'?HM:null),lhT=ticker(()=>typeof LH!=='undefined'?LH:null),lbT=ticker(()=>typeof LB!=='undefined'?LB:null);
 const proto=THREE.WebGLRenderer.prototype,orig=proto.render;
 proto.render=function(scene,cam){if(typeof HM!=='undefined'&&scene===HM.sc)hmT();else if(typeof LH!=='undefined'&&scene===LH.sc)lhT();else if(typeof LB!=='undefined'&&scene===LB.sc)lbT();return orig.call(this,scene,cam)};
})();
/*GFX-END*/
