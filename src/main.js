import * as THREE from 'three';
import gsap from 'gsap';
import './style.css';
import{makeFood,hasFood,burger}from './food3d.js';
import{GLTFLoader}from 'three/examples/jsm/loaders/GLTFLoader.js';
import{dishImg,R,ALL,CATM,TH,SIZES,SZ,SPICE,XT,ST}from './data.js';
import{M,mesh,CY,SP,BX,TR,at,rnd,B}from './models.js';
import{makeEnv as studioEnv,setEnv}from './pbr.js';

/* ================= DATA ================= */
// item: [name, emoji, price, 3D model, veg(1/0)]
const $=(s,r=document)=>r.querySelector(s),inr=n=>'₹'+n;
function load(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
let cart=load('cv_cart',[]),orders=load('cv_orders',[]),user=load('cv_user',null),recent=load('cv_recent',[]),cat='all',route={name:'home',p:[],qs:new URLSearchParams()},timer=null;
const accent=()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#F28C38';
if(load('cv_accent',null))document.documentElement.style.setProperty('--accent',load('cv_accent',null));
if(load('cv_theme',null))document.documentElement.dataset.theme=load('cv_theme',null);

/* ================= THREE.JS SCENE ================= */
let renderer,GL=true;
try{renderer=new THREE.WebGLRenderer({canvas:$('#gl'),alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2))}catch(e){GL=false}
if(GL){try{setEnv(studioEnv(renderer))}catch(e){console.warn('studio lighting failed',e)}}
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(35,1,.1,100);cam.position.set(0,0,9);
scene.add(new THREE.AmbientLight(0xffffff,.75));
const key=new THREE.DirectionalLight(0xffffff,1.1);key.position.set(4,6,6);scene.add(key);
const glow=new THREE.PointLight(new THREE.Color(accent()),1.8,30);glow.position.set(-4,-2,4);scene.add(glow);
function resize(){if(!GL)return;renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',()=>{resize();place(placeName)});resize();
/* scene graph: shift(scroll) > hero(route pos/scale, tilt) > pop(swap/size scale) > model + orbit */
const shift=new THREE.Group(),hero=new THREE.Group(),pop=new THREE.Group(),orbit=new THREE.Group();
scene.add(shift);shift.add(hero);hero.add(pop);pop.add(orbit);hero.scale.setScalar(.001);
let cur=null,curKey=null,sizeK=1,placeName='home';
const boost={v:0},drag={x:0,y:0};
/* real assets: /models/<type>.glb (3D) or a food photo; procedural model is only the instant fallback */
const glbCache={},texCache={};
function loadGLB(type){return new Promise(res=>{if(glbCache[type]!==undefined)return res(glbCache[type]&&glbCache[type].clone(true));
 new GLTFLoader().load('/models/'+type+'.glb',gl=>{const g=new THREE.Group(),m=gl.scene,b=new THREE.Box3().setFromObject(m),sz=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),k=3/Math.max(sz.x,sz.y,sz.z);
  m.scale.setScalar(k);m.position.sub(c.multiplyScalar(k));g.add(m);g.rotation.x=.3;glbCache[type]=g;res(g.clone(true))},undefined,()=>{glbCache[type]=null;res(null)})})}
function photoGroup(t){const g=new THREE.Group(),front=new THREE.Mesh(new THREE.CircleGeometry(1.7,64),new THREE.MeshBasicMaterial({map:t})),back=new THREE.Mesh(new THREE.CircleGeometry(1.7,64),M(0xf2f2f2,.5)),rim=new THREE.Mesh(new THREE.TorusGeometry(1.7,.07,16,80),M(0xffffff,.3));
 back.rotation.y=Math.PI;back.position.z=-.02;const halo=new THREE.Mesh(new THREE.CircleGeometry(2.4,64),new THREE.MeshBasicMaterial({color:new THREE.Color(accent()),transparent:true,opacity:.18,depthWrite:false}));halo.position.z=-.1;g.add(front,back,rim,halo);g.userData.photo=true;g.userData.halo=halo;return g}
function loadPhoto(url){return new Promise(res=>{if(texCache[url]!==undefined)return res(texCache[url]?photoGroup(texCache[url]):null);
 new THREE.TextureLoader().load(url,t=>{texCache[url]=t;res(photoGroup(t))},undefined,()=>{texCache[url]=null;res(null)})})}
/* dish cut-out: tries name.png then name.jpg, removes a plain background, shows it flat and unlit */
function loadCut(url){return new Promise(res=>{const done=t=>{if(!t)return res(null);const w=t.image.width,h=t.image.height,k=2.9/Math.max(w,h),g=new THREE.Group();
 g.add(new THREE.Mesh(new THREE.PlaneGeometry(w*k,h*k),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide})));g.userData.cut=true;res(g)};
 if(texCache['c'+url]!==undefined)return done(texCache['c'+url]);
 const tryLoad=(list)=>{if(!list.length){texCache['c'+url]=null;return res(null)}const im=new Image();
  im.onload=()=>{try{const t=new THREE.CanvasTexture(prepLayer(im).c);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;texCache['c'+url]=t;done(t)}catch(e){tryLoad(list.slice(1))}};
  im.onerror=()=>tryLoad(list.slice(1));im.src=list[0]};
 tryLoad([url,url.replace(/\.png$/,'.jpg')])})}
function upgrade(type,img,key){const swap=g=>{if(!g||curKey!==key)return;pop.remove(cur);cur=g;pop.add(g);gsap.from(g.scale,{x:.01,y:.01,z:.01,duration:.7,ease:'back.out(1.6)'})};
 loadGLB(type).then(g=>g?swap(g):loadCut(img).then(swap)).catch(()=>{})}
function setModel(type,anim,img){
 if(img===undefined)img='/images/hero/'+type+'.png';
 const slug=img&&img.includes('/dishes/')?img.split('/').pop().replace('.png',''):{burger:'smash-burger',pizza:'margherita'}[type];
 if(hasFood(slug)){const k='food|'+slug;if(k===curKey&&cur)return;const add=()=>{if(cur)pop.remove(cur);cur=makeFood(slug);pop.add(cur);curKey=k};
  if(!anim||!cur){add();return}
  gsap.timeline().to(pop.scale,{x:.01,y:.01,z:.01,duration:.45,ease:'power2.in'}).add(add).to(pop.scale,{x:sizeK,y:sizeK,z:sizeK,duration:.9,ease:'back.out(1.7)'});return}
 const real=type==='burger'&&burgerOK()&&!PREFER_GLB,key=real?'burger|stack':type+'|'+(img||'');
 if(key===curKey&&cur)return;
 const mk=()=>{if(cur)pop.remove(cur);cur=real?makeStack():B[type]();pop.add(cur);curKey=key;if(!real&&img!==null)upgrade(type,img,key);
  if(type==='burger'&&!real&&!PREFER_GLB)burgerPreload().then(()=>{if(curKey===key&&burgerOK()&&!PREFER_GLB){curKey=null;setModel(type,false,img);if(route.name==='dish')go()}})};
 if(!anim||!cur){mk();return}
 gsap.timeline().to(pop.scale,{x:.01,y:.01,z:.01,duration:.45,ease:'power2.in'}).to(boost,{v:'+=6.2832',duration:.9,ease:'power2.inOut'},0).add(mk).to(pop.scale,{x:sizeK,y:sizeK,z:sizeK,duration:.9,ease:'back.out(1.7)'});
}
/* every dish is a rig: extras are added as real 3D objects (sauce is poured from a bottle) */
function holdSpin(on){if(!cur||!cur.userData.food)return;const u=cur.userData;u.holds=Math.max(0,(u.holds||0)+(on?1:-1));u.hold=u.holds>0;
 if(on&&u.holds===1&&!u.sway){const now=u.spin+(u.a||0),to=Math.round(now/6.2832)*6.2832;gsap.to(u,{a:(u.a||0)+(to-now),duration:.8,ease:'power2.inOut'})}}
function landed(kind){if(route.name!=='dish')return;const c=typeof kind==='number'?['#ffd23f','#c1121f','#ffc400','#3aa655'][kind]:'#ff7a00';shock(c,3);sparks(c,14)}
function reburger(size,spice,ex){if(!cur||!cur.userData.rig)return;cur.userData.custom=true;cur.userData.rig.set({size,spice,ex:[...ex]},{hold:holdSpin,onLanded:landed})}
function sizeTo(k){sizeK=k;gsap.to(pop.scale,{x:k,y:k,z:k,duration:.9,ease:'elastic.out(1,.5)'})}
function place(name){placeName=name;const w=innerWidth>900;
 const P={home:w?[2.55,-.1,1.1]:[0,1.5,.8],search:w?[4.4,2.0,.5]:[2.4,3,.35],dish:w?[-2.7,0,1.15]:[0,1.7,.8],checkout:w?[4.6,2.3,.4]:[2.6,3.1,.3],done:[0,w?1.3:1.9,w?1:.75]}[name]||[2.9,0,1];
 gsap.to(hero.position,{x:P[0],y:P[1],duration:1.2,ease:'power3.inOut'});gsap.to(hero.scale,{x:P[2],y:P[2],z:P[2],duration:1.2,ease:'power3.inOut'})}
/* real burger: PNG layers in /images/burger. Backgrounds are auto-removed and trimmed; tune BW (width) and LT (layer spacing) if needed */
let LK=+load('cv_lk',1)||1;/* live spacing: press - or = on the burger */
const BW=2.6,LT={def:.3,'bun-bottom':.5,'bun-top':.55,patty:.4,lettuce:.3,tomato:.22,cheese:.22},BN=['bun-bottom','lettuce','tomato','patty','cheese','bun-top','egg','sauce','jalapeno'];
function prepLayer(img){const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
 const id=x.getImageData(0,0,w,h),d=id.data,cor=[0,w-1,(h-1)*w,h*w-1];
 if(!cor.every(i=>d[i*4+3]<20)){let r=0,g=0,b=0;cor.forEach(i=>{r+=d[i*4];g+=d[i*4+1];b+=d[i*4+2]});r/=4;g/=4;b/=4;
  const seen=new Uint8Array(w*h),st=[],near=i=>{const p=i*4;if(d[p+3]<20)return true;const R=d[p],G=d[p+1],B=d[p+2];return Math.hypot(R-r,G-g,B-b)<32&&Math.max(R,G,B)-Math.min(R,G,B)<20};
  const push=i=>{if(!seen[i]&&near(i)){seen[i]=1;st.push(i)}};
  for(let i=0;i<w;i++){push(i);push((h-1)*w+i)}for(let j=0;j<h;j++){push(j*w);push(j*w+w-1)}
  while(st.length){const i=st.pop(),px=i%w;if(px>0)push(i-1);if(px<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w)}
  const edge=[];for(let i=0;i<w*h;i++){if(seen[i]){d[i*4+3]=0;continue}const px=i%w;if((px>0&&seen[i-1])||(px<w-1&&seen[i+1])||(i>=w&&seen[i-w])||(i<w*(h-1)&&seen[i+w]))edge.push(i)}
  edge.forEach(i=>d[i*4+3]=150);x.putImageData(id,0,0)}
 let x0=w,y0=h,x1=0,y1=0;const dd=x.getImageData(0,0,w,h).data;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(dd[(j*w+i)*4+3]>14){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}
 if(x1<=x0||y1<=y0){x0=0;y0=0;x1=w-1;y1=h-1}
 const tw=x1-x0+1,th=y1-y0+1,t=document.createElement('canvas');t.width=tw;t.height=th;t.getContext('2d').drawImage(c,x0,y0,tw,th,0,0,tw,th);return{c:t,ow:w}}
function bTex(n){return new Promise(res=>{if(texCache['b'+n]!==undefined)return res(texCache['b'+n]);const im=new Image();
 im.onload=()=>{try{const p=prepLayer(im),t=new THREE.CanvasTexture(p.c);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.userData={ow:p.ow};texCache['b'+n]=t;res(t)}catch(e){texCache['b'+n]=null;res(null)}};
 im.onerror=()=>{texCache['b'+n]=null;res(null)};im.src='/images/burger/'+n+'.png'})}
const burgerPreload=()=>Promise.race([Promise.all([...BN.map(bTex),loadKit()]),new Promise(r=>setTimeout(r,6000))]);
const imgOf=k=>({patty2:'patty',cheese2:'cheese',salad:'lettuce',jalapeno2:'jalapeno'}[k]||k);
const burgerOK=()=>!!kit||['bun-bottom','patty','bun-top'].every(n=>texCache['b'+n]);
function layerList(size,sp,ex){if(kit){const K=['heel','patty','cheese'];if(ex.includes(0))K.push('cheese2');if(size===2)K.push('patty2');if(ex.includes(2))K.push('chicken');if(ex.includes(1))K.push('sauce');K.push('lettuce');if(ex.includes(3))K.push('lettuce2');K.push('tomato','crown');return K}
 const L=['bun-bottom','lettuce'];if(ex.includes(3))L.push('salad');L.push('tomato','patty');if(size===2)L.push('patty2');L.push('cheese');if(ex.includes(0))L.push('cheese2');if(ex.includes(2))L.push('egg');if(ex.includes(1))L.push('sauce');if(sp>0)L.push('jalapeno');if(sp>1)L.push('jalapeno2');L.push('bun-top');return L.filter(k=>texCache['b'+imgOf(k)])}
/* true 3D: each layer is a solid of revolution built from its photo silhouette, with the photo projected on it and lit in a shader */
let ZS=+load('cv_zs',1)||1,SHADE=+load('cv_sh2',1)||1;const PREFER_GLB=false;
const PHOTO_BURGER=true;/* true: your real burger photos as layers. false: public/models/burger-kit.glb *//* PREFER_GLB=true uses public/models/burger.glb instead */
function profile(tex){const u=tex.userData;if(u.pf)return u.pf;const im=tex.image,GW=96,GH=Math.max(16,Math.min(90,Math.round(GW*im.height/im.width))),c=document.createElement('canvas');c.width=GW;c.height=GH;
 const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,GW,GH);const d=x.getImageData(0,0,GW,GH).data,r=new Float32Array(GH);
 for(let j=0;j<GH;j++){let a=-1,b=-1;for(let i=0;i<GW;i++)if(d[(j*GW+i)*4+3]>110){if(a<0)a=i;b=i}r[j]=a<0?0:Math.min(1,Math.max(GW/2-a,b+1-GW/2)/(GW/2))}
 for(let p=0;p<2;p++){const o=r.slice();for(let j=1;j<GH-1;j++)o[j]=(r[j-1]+2*r[j]+r[j+1])/4;r.set(o)}
 return u.pf={GH,r}}
const VS='varying vec3 vN;varying vec2 vUv;void main(){vN=normalize(normalMatrix*normal);vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const FS='uniform sampler2D map;uniform float uA;uniform float uB;varying vec2 vUv;void main(){vec4 c=texture2D(map,vUv);gl_FragColor=vec4(c.rgb*uB,c.a*uA);}';
function layerObj(k,w,h){const L=new THREE.Group(),inner=new THREE.Group();
 const m=new THREE.ShaderMaterial({uniforms:{map:{value:texCache['b'+imgOf(k)]},uA:{value:1},uB:{value:SHADE}},vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:THREE.DoubleSide});
 inner.add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),m));L.add(inner);L.userData={inner,mats:[m]};return L}
function restack(){if(cur.userData.kit){kitShade();return}const S=cur.userData.sprites,ks=Object.keys(S).sort((a,b)=>S[a].userData.idx-S[b].userData.idx),g=new THREE.Group();g.userData.stack=true;g.userData.sprites={};stackSync(g,ks,false);pop.remove(cur);cur=g;pop.add(g)}
function stackSync(g,keys,drop){if(g.userData.kit)return kitSync(g,keys,drop);const S=g.userData.sprites,pos={},dim={};let cum=0;
 const refW=Math.max(...BN.map(n=>texCache['b'+n]?texCache['b'+n].userData.ow:1)),kk=BW/refW;
 keys.forEach(k=>{const im=texCache['b'+imgOf(k)].image,h=im.height*kk,th=h*(LT[k]||LT[imgOf(k)]||LT.def)*LK;dim[k]={w:im.width*kk,h};pos[k]=cum+th/2;cum+=th});
 const off=cum/2,fit=Math.min(1,2.6/cum),mid=(keys.length-1)/2;gsap.to(g.scale,{x:fit,y:fit,z:fit,duration:.5});
 Object.keys(S).forEach(k=>{if(!keys.includes(k)){const L=S[k];delete S[k];gsap.to(L.position,{x:rnd(-4,4),y:'+=4',duration:.6,ease:'power2.in'});L.userData.mats.forEach(m=>gsap.to(m.uniforms.uA,{value:0,duration:.6}));
  gsap.delayedCall(.7,()=>{g.remove(L);L.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()})})}});
 keys.forEach((k,i)=>{const y=pos[k]-off,z=(i-mid)*.06;let L=S[k];
  if(L){L.userData.idx=i;L.position.z=z;L.children[0].children[0].renderOrder=i;gsap.to(L.position,{y,duration:.7,ease:'elastic.out(1,.5)'});return}
  L=layerObj(k,dim[k].w,dim[k].h);L.userData.idx=i;L.children[0].children[0].renderOrder=i;S[k]=L;g.add(L);
  if(drop){L.position.set(0,y+7,z);gsap.to(L.position,{y,duration:.8,ease:'bounce.out'})}else L.position.set(0,y,z)})}
addEventListener('keydown',e=>{const tg=e.target.tagName;if(!cur||!cur.userData.stack||tg==='INPUT'||tg==='TEXTAREA')return;
 if(e.key==='-'||e.key==='='||e.key==='+'){LK=Math.max(.15,Math.min(2.5,LK+(e.key==='-'?-.04:.04)));save('cv_lk',LK);const S=cur.userData.sprites,ks=Object.keys(S).sort((a,b)=>S[a].userData.idx-S[b].userData.idx);stackSync(cur,ks,false);toast('Burger spacing '+LK.toFixed(2)+' (saved)')}
 if(e.key==='['||e.key===']'){ZS=Math.max(.3,Math.min(1.6,ZS+(e.key==='['?-.08:.08)));save('cv_zs',ZS);restack();toast('Burger depth '+ZS.toFixed(2)+' (saved)')}
 if(e.key===','||e.key==='.'){SHADE=Math.max(.3,Math.min(2,SHADE+(e.key===','?-.05:.05)));save('cv_sh2',SHADE);restack();toast('Burger brightness '+SHADE.toFixed(2)+' (saved)')}});
/* REAL 3D burger kit (public/models/burger-kit.glb): separate meshes for bun, patty, cheese, lettuce, tomato, chicken fillet, ketchup, mustard */
let kit=null,KBR=.43;const KS=23,NAT=['heel','patty','cheese','lettuce','tomato','crown'];
const KSPEC={heel:{n:['CB_Heel']},patty:{n:['CB_Patty']},cheese:{n:['CB_Cheese']},lettuce:{n:['CB_Lettuce']},tomato:{n:['CB_Tomato01','CB_Tomato02']},crown:{n:['CB_Crown']},chicken:{n:['CK_Fillet'],s:.78},sauce:{n:['HD_Ketchup','HD_Mustard'],s:.55}};
const kbase=k=>({cheese2:'cheese',patty2:'patty',lettuce2:'lettuce'}[k]||k);
function makeEnv(){if(!GL)return null;try{const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();es.background=new THREE.Color(0x70757f);
 const bx=(w,h,d,x,y,z,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);es.add(m)};
 bx(12,.5,12,0,9,0,new THREE.Color(6,6,5.6));bx(.5,7,7,-9,2,0,new THREE.Color(2.6,2.6,2.8));bx(.5,7,7,9,2,0,new THREE.Color(1.8,1.6,1.4));bx(7,7,.5,0,2,9,new THREE.Color(1.6,1.6,1.6));
 const t=pm.fromScene(es,.04).texture;pm.dispose();return t}catch(e){return null}}
let kitP=null;function loadKit(){if(PHOTO_BURGER)return Promise.resolve(null);return kitP||(kitP=new Promise(res=>{
 new GLTFLoader().load('/models/burger-kit.glb',gl=>{try{const by={};gl.scene.traverse(o=>{if(o.isMesh)by[o.name]=o});
  if(Object.values(KSPEC).some(sp=>sp.n.some(n=>!by[n])))return res(null);
  const env=makeEnv(),mats=new Set(),spec={};
  Object.entries(KSPEC).forEach(([k,sp])=>{const bb=new THREE.Box3();sp.n.forEach(n=>bb.expandByObject(by[n]));const c=bb.getCenter(new THREE.Vector3());
   spec[k]={n:sp.n,s:sp.s,y0:bb.min.y,y1:bb.max.y,cx:c.x,cz:c.z}});
  /* CB parts stay aligned to the cheeseburger centre */
  const hb=new THREE.Box3().expandByObject(by.CB_Heel),hc=hb.getCenter(new THREE.Vector3());['heel','patty','cheese','lettuce','tomato','crown'].forEach(k=>{spec[k].cx=hc.x;spec[k].cz=hc.z});
  Object.values(by).forEach(m=>{const mt=m.material;if(!mt||mats.has(mt))return;mats.add(mt);
   if(mt.map){mt.map.encoding=THREE.LinearEncoding;mt.map.needsUpdate=true}
   if(env){mt.envMap=env;mt.envMapIntensity=.45}mt.needsUpdate=true});
  kit={src:by,spec,mats:[...mats]};kitShade();res(kit)}catch(e){console.warn('kit failed',e);res(null)}},undefined,()=>res(null))}))}
function kitShade(){if(kit)kit.mats.forEach(m=>m.color.setScalar(KBR*SHADE))}
function kitLayer(k){const sp=kit.spec[kbase(k)],outer=new THREE.Group(),inner=new THREE.Group(),rec=new THREE.Group();
 sp.n.forEach(n=>rec.add(kit.src[n].clone()));rec.position.set(-sp.cx,0,-sp.cz);inner.add(rec);if(sp.s)inner.scale.set(sp.s,1,sp.s);outer.add(inner);
 if(k==='cheese2')outer.rotation.y=Math.PI/4;if(k==='patty2')outer.rotation.y=.7;if(k==='lettuce2')outer.rotation.y=1.1;
 outer.userData={inner,mats:[]};return outer}
function kitSync(g,keys,drop){const S=g.userData.sprites,off={};let shift=0;
 /* extras: [resting height, how much they raise the layers above] - tuned by thickness, not bounding box (drooping cheese/lettuce would leave gaps) */
 const EX={cheese2:[.0025,.0025],patty2:[.013,.013],chicken:[.0135,.015],sauce:[-.0075,.0025],lettuce2:[.003,.004]};
 keys.forEach(k=>{const e=EX[k];off[k]=shift+(e?e[0]:0);if(e)shift+=e[1]});
 const top=.0738+shift,fit=Math.min(1,.095/top),gy=-(top/2)*KS*fit;/* shrink tall builds so they stay on screen */
 gsap.to(g.scale,{x:KS*fit,y:KS*fit,z:KS*fit,duration:.5});
 Object.keys(S).forEach(k=>{if(!keys.includes(k)){const L=S[k];delete S[k];gsap.to(L.scale,{x:.01,y:.01,z:.01,duration:.4,ease:'power2.in'});gsap.to(L.position,{y:'+=.12',duration:.4,onComplete:()=>g.remove(L)})}});
 keys.forEach((k,i)=>{let L=S[k];const y=off[k];
  if(L){L.userData.idx=i;gsap.to(L.position,{y,duration:.7,ease:'elastic.out(1,.5)'});return}
  L=kitLayer(k);L.userData.idx=i;S[k]=L;g.add(L);
  if(drop){L.position.y=y+.3;L.scale.setScalar(.01);gsap.to(L.scale,{x:1,y:1,z:1,duration:.35,ease:'back.out(2)'});gsap.to(L.position,{y,duration:.8,ease:'bounce.out'})}else L.position.y=y});
 if(drop)gsap.to(g.position,{y:gy,duration:.7,ease:'power2.out'});else g.position.y=gy}
const XTB=[['Extra cheese',30],['Ketchup & mustard',20],['Chicken fillet',60],['Extra lettuce',25]];
function makeStack(){const g=new THREE.Group();g.userData.stack=true;g.userData.sprites={};if(kit){g.userData.kit=true;g.userData.unit=1/KS;g.scale.setScalar(KS);g.rotation.x=.2}stackSync(g,layerList(1,0,[]),false);return g}
/* real toppings: transparent PNGs in /images/toppings land on the dish; missing ones fall back to 3D shapes */
const TOP=['cheese','sauce','egg','salad'],TCNT=[5,6,3,7],TSZ=[.55,.5,.6,.55];
const deck=new THREE.Group();pop.add(deck);let deckSt={};
function topTex(n){return new Promise(res=>{if(texCache['t'+n]!==undefined)return res(texCache['t'+n]);new THREE.TextureLoader().load('/images/toppings/'+n+'.png',t=>{texCache['t'+n]=t;res(t)},undefined,()=>{texCache['t'+n]=null;res(null)})})}
['cheese','sauce','egg','salad','chilli'].forEach(topTex);
function flyOut(s){gsap.to(s.position,{y:'+=3',duration:.5,ease:'power2.in'});gsap.to(s.material,{opacity:0,rotation:'+=2',duration:.5,onComplete:()=>{deck.remove(s);s.material.dispose()}})}
function plateSync(ex,sp){const want={},cn=[0,3,6][sp];
 ex.forEach(i=>{const t=texCache['t'+TOP[i]];if(t)want['x'+i]={t,n:TCNT[i],z:TSZ[i]}});
 if(texCache.tchilli&&cn)want['c'+cn]={t:texCache.tchilli,n:cn,z:.5};
 Object.keys(deckSt).forEach(k=>{if(!want[k]){deckSt[k].forEach(flyOut);delete deckSt[k]}});
 Object.entries(want).forEach(([k,w])=>{if(deckSt[k])return;deckSt[k]=[];const asp=w.t.image?w.t.image.width/w.t.image.height:1;
  for(let j=0;j<w.n;j++){const a=rnd(0,6.28),r=rnd(.1,1.25),fx=Math.cos(a)*r,fy=Math.sin(a)*r,sy=w.z*rnd(.8,1.2),sx=sy*asp,s=new THREE.Sprite(new THREE.SpriteMaterial({map:w.t,transparent:true,opacity:0}));
   s.renderOrder=10+j;s.material.rotation=rnd(0,6.28);s.position.set(fx+rnd(-4,4),fy+rnd(4,7),1.5);s.scale.set(sx*3,sy*3,1);deck.add(s);deckSt[k].push(s);
   gsap.timeline({delay:j*.1}).to(s.material,{opacity:1,duration:.2},0).to(s.position,{x:fx,y:fy,z:.08+(j%10)*.003,duration:.6,ease:'power2.in'},0).to(s.scale,{x:sx,y:sy,duration:.6,ease:'power2.in'},0).to(s.material,{rotation:'+=2.4',duration:.6,ease:'power2.in'},0).fromTo(s.scale,{x:sx*1.3,y:sy*.75},{x:sx,y:sy,duration:.6,ease:'elastic.out(1,.35)',immediateRender:false},.6)}})}
/* steam rising from a hot dish */
const steamTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const steam=[];for(let i=0;i<14;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:steamTex,transparent:true,depthWrite:false,opacity:0}));s.userData={ph:i/14,x:rnd(-.9,.9),sp:rnd(.16,.28)};pop.add(s);steam.push(s)}
/* orbiting toppings (extras) + chillies (spice) */
function topping(i){if(i===0)return BX(.5,.08,.5,0xffd23f,.4);if(i===1)return SP(.17,0xc1121f,.15);if(i===3){const t=TR(.2,.07,0x3aa655,.8);return t}
 const g=new THREE.Group();g.add(CY(.28,.05,0xffffff,.4));g.add(at(SP(.12,0xffc400,.3),0,.06,0));return g}
function orbitBuild(ex,sp){const sp0=sp;if(cur&&(cur.userData.stack||cur.userData.burger||cur.userData.rig)){ex=[];sp=0}
 while(orbit.children.length)orbit.remove(orbit.children[0]);
 const it=[];ex.forEach(i=>{if(!texCache['t'+TOP[i]])for(let k=0;k<4;k++)it.push(topping(i))});
 for(let k=0;k<(texCache.tchilli?0:[0,3,6][sp]);k++){const c=mesh(new THREE.ConeGeometry(.1,.5,12),0xe11d2e,.4);c.rotation.z=1.2;const g=new THREE.Group();g.add(c);it.push(g)}
 it.forEach((m,k)=>{const a=k/it.length*6.2832,r=2.4;m.position.set(Math.cos(a)*r,Math.sin(k*1.7)*.4,Math.sin(a)*r);orbit.add(m);gsap.from(m.scale,{x:0,y:0,z:0,duration:.8,delay:k*.05,ease:'back.out(2)'});gsap.from(m.position,{x:m.position.x*4,y:m.position.y+rnd(-4,4),z:m.position.z*4,duration:1.1,delay:k*.05,ease:'back.out(1.2)'});gsap.from(m.rotation,{y:rnd(-8,8),duration:1.1,delay:k*.05})});
 glow.color.set(sp0===2?'#ff2d2d':accent());plateSync(ex,sp);if(cur&&cur.userData.kit&&sp0===0)heat(0)}
/* ===== customisation animations ===== */
const dispose=m=>{scene.remove(m);m.geometry.dispose();m.material.dispose()};
function dishPos(){const v=new THREE.Vector3();hero.getWorldPosition(v);return v}
function shock(col,k=4){const r=new THREE.Mesh(new THREE.RingGeometry(.92,1,64),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.9,side:THREE.DoubleSide}));r.position.copy(dishPos());r.position.z+=.4;scene.add(r);
 const t=k*Math.max(hero.scale.x,.6);gsap.to(r.scale,{x:t,y:t,duration:.9,ease:'power2.out'});gsap.to(r.material,{opacity:0,duration:.9,onComplete:()=>dispose(r)})}
function sparks(col,n=24,up=0){const p=dishPos();for(let i=0;i<n;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(rnd(.04,.1),8,8),new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.copy(p);m.position.z+=.6;scene.add(m);
 const a=rnd(0,6.28),sp=rnd(1,3.2);gsap.to(m.position,{x:p.x+Math.cos(a)*sp,y:p.y+Math.sin(a)*sp+up,z:p.z+rnd(-.5,1.5),duration:rnd(.7,1.3),ease:'power2.out'});gsap.to(m.material,{opacity:0,duration:1.2,onComplete:()=>dispose(m)})}}
function blurSpin(){const c=$('#gl'),o={b:0};gsap.timeline().to(boost,{v:'+=6.2832',duration:1.2,ease:'power3.inOut'},0).to(o,{b:10,duration:.4,ease:'power2.in',onUpdate:()=>c.style.filter=`blur(${o.b}px)`},0).to(o,{b:0,duration:.7,ease:'power2.out',onUpdate:()=>c.style.filter=o.b>.2?`blur(${o.b}px)`:'none'},.4)}
function heat(sp){const col=sp===2?0xff2200:0xff7a00,k=[0,.07,.18][sp];if(cur)cur.traverse(o=>{if(o.material&&o.material.emissive){o.material.emissive.set(col);gsap.to(o.material,{emissiveIntensity:k,duration:.6})}})}
function punch(z0){gsap.fromTo(cam.position,{z:z0},{z:9,duration:1,ease:'elastic.out(1,.4)'})}
function callout(t){const d=$('#drag');if(!d)return;const e=document.createElement('div');e.textContent=t;e.style.cssText='position:absolute;left:50%;top:10%;transform:translateX(-50%);font-family:Galada,cursive;font-size:3.2rem;color:var(--accent);pointer-events:none;text-shadow:0 6px 24px #0008;white-space:nowrap';d.appendChild(e);
 gsap.fromTo(e,{scale:.3,opacity:0,y:20},{scale:1,opacity:1,y:0,duration:.5,ease:'back.out(2)'});gsap.to(e,{opacity:0,y:-30,delay:.9,duration:.5,onComplete:()=>e.remove()})}
function emojiPop(b,em){const r=b.getBoundingClientRect();gsap.fromTo(b,{scale:.8},{scale:1.06,duration:.6,ease:'elastic.out(1,.4)'});
 for(let i=0;i<7;i++){const s=document.createElement('div');s.textContent=em;Object.assign(s.style,{position:'fixed',left:r.left+r.width/2+'px',top:r.top+'px',fontSize:'1.3rem',zIndex:200,pointerEvents:'none'});document.body.appendChild(s);
  gsap.to(s,{x:rnd(-70,70),y:rnd(-120,-40),rotation:rnd(-90,90),opacity:0,duration:1,ease:'power2.out',onComplete:()=>s.remove()})}}
function fxSize(i){shock(accent());sparks(accent(),16);punch([8.4,8.2,7.6][i]);callout(['Small','Medium','LARGE!'][i]);gsap.fromTo(pop.scale,{y:SZ[i]*.6},{y:SZ[i],duration:.9,ease:'elastic.out(1,.35)'})}
function fxSpice(i){blurSpin();setTimeout(()=>heat(i),450);const c=['#9be564','#ff9a1f','#ff3b00'][i];setTimeout(()=>{shock(c);sparks(c,i?30:12,i*1.2)},450);
 callout(['Mild 🙂','Medium 🌶️','HOT! 🔥'][i]);if(i===2)gsap.fromTo(cam.position,{x:-.25},{x:0,duration:.8,ease:'elastic.out(1,.15)'})}
let XTcur=XT;function fxExtra(i,on){const c=['#ffd23f','#c1121f','#ffc400','#3aa655'][i];if(cur&&cur.userData.rig){callout(on?XTcur[i][0]+' +':XTcur[i][0]+' −');return}shock(c,3);sparks(c,on?22:10);callout(on?XTcur[i][0]+' +':XTcur[i][0]+' −');gsap.fromTo(pop.rotation,{z:on?.3:-.3},{z:0,duration:1,ease:'elastic.out(1,.3)'});punch(8.6)}
function fxAdd(){sparks(accent(),26);shock(accent(),5);gsap.timeline().to(pop.scale,{x:.01,y:.01,z:.01,duration:.35,ease:'power2.in'}).to(pop.scale,{x:sizeK,y:sizeK,z:sizeK,duration:.9,delay:.25,ease:'back.out(1.8)'});callout('Added! ✓')}
/* floating ingredients w/ pointer repulsion */
const floaters=[];const FG=[()=>SP(.28,0xe63946,.3),()=>TR(.22,.08,0x4cbb5c,.8),()=>mesh(new THREE.ConeGeometry(.15,.6,12),0xff8c1a,.5),()=>BX(.4,.4,.4,0xffd23f,.5),()=>SP(.2,0x7b3fa0,.4)];
for(let i=0;i<8;i++){const m=FG[i%5]();scene.add(m);floaters.push({m,base:new THREE.Vector3(rnd(-7,7),rnd(-3.6,3.6),rnd(-4,-1.5)),o:{x:0,y:0},sc:rnd(.8,1.6),ph:Math.random()*6})}
floaters.forEach(f=>f.m.scale.setScalar(f.sc));
/* floating ingredients become small round food photos when photos exist */
const circ=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,128,128);x.fillStyle='#fff';x.beginPath();x.arc(64,64,62,0,6.2832);x.fill();return new THREE.CanvasTexture(c)})();
floaters.forEach((f,i)=>{new THREE.TextureLoader().load(ALL[(i*5)%ALL.length].img,t=>{const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,alphaMap:circ,transparent:true})),g=new THREE.Group();sp.scale.setScalar(.7);g.add(sp);g.userData.sp=sp;g.scale.copy(f.m.scale);scene.remove(f.m);scene.add(g);f.m=g},undefined,()=>{})});
function burst(){floaters.forEach(f=>{gsap.timeline().to(f.m.scale,{x:.01,y:.01,z:.01,duration:.45,ease:'power2.in'}).add(()=>f.base.set(rnd(-7,7),rnd(-3.6,3.6),rnd(-4,-1.5))).to(f.m.scale,{x:f.sc,y:f.sc,z:f.sc,duration:.9,delay:rnd(0,.25),ease:'back.out(1.7)'})})}
/* input */
const mouse={x:0,y:0,nx:9,ny:9},cm={x:0,y:0},pv=new THREE.Vector3();let dr=null;
addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5;mouse.nx=mouse.x*2;mouse.ny=-mouse.y*2;
 if(dr){drag.y+=(e.clientX-dr.x)*.01;drag.x=Math.max(-1,Math.min(1,drag.x+(e.clientY-dr.y)*.006));dr={x:e.clientX,y:e.clientY}}});
addEventListener('pointerdown',e=>{if(e.target.closest('#drag'))dr={x:e.clientX,y:e.clientY}});
addEventListener('pointerup',()=>dr=null);
const clock=new THREE.Clock();let lastT=0;
function loop(){const t=clock.getElapsedTime(),dt=Math.min(.1,t-lastT);lastT=t;
 cm.x+=(mouse.x-cm.x)*.05;cm.y+=(mouse.y-cm.y)*.05;
 shift.position.y=placeName==='home'?scrollY*(5.68/innerHeight)*.8:0;
 const food=cur&&cur.userData.food;if(food){const u=cur.userData;if(!u.hold)u.a=(u.a||0)+dt*.35;cur.rotation.y=u.spin+(u.sway?Math.sin(t*.5)*u.sway:(u.a||0))}
 const flat=cur&&(cur.userData.cut||PHOTO_BURGER&&cur.userData.stack);
 hero.rotation.y=flat?Math.sin(t*.6)*.18+Math.max(-.45,Math.min(.45,cm.x*.4+drag.y*.3))+boost.v:(cur&&cur.userData.photo?Math.sin(t*.6)*.5:food?0:t*.35)+cm.x*.9+drag.y+(placeName==='home'?scrollY*.006:0)+boost.v;
 hero.rotation.x=flat?cm.y*.12+drag.x*.15:cm.y*.45+drag.x;
 pop.position.y=Math.sin(t*1.2)*.12;
 const isPh=cur&&cur.userData.photo,isCut=cur&&cur.userData.cut;
 if(isPh){cur.rotation.z+=.003;deck.rotation.z=cur.rotation.z;const h=cur.userData.halo;if(h)h.material.opacity=.16+Math.sin(t*2)*.07}else deck.rotation.z=0;
 if(cur&&cur.userData.stack){const S=cur.userData.sprites,ks=Object.keys(S),c=ks.length,e=.012+.012*Math.sin(t*.9);ks.forEach(k=>{const L=S[k],n=L.userData.idx,inn=L.userData.inner;inn.position.set(Math.sin(t*1.2+n*.6)*.05*(cur.userData.unit||1),(n-(c-1)/2)*e*(cur.userData.unit||1),0);inn.rotation.z=Math.sin(t*1.4+n)*.02})}
 steam.forEach(s=>{const u=s.userData,p=(t*u.sp+u.ph)%1;s.position.set(u.x+Math.sin(t+u.ph*9)*.15,.5+p*2.6,.4);const k=.6+p*1.5;s.scale.set(k,k,1);s.material.opacity=(isPh||isCut||placeName==='dish')?Math.sin(p*Math.PI)*.3:0});
 orbit.rotation.y+=.012;orbit.children.forEach(m=>{m.rotation.x+=.02;m.rotation.z+=.015});
 floaters.forEach((f,i)=>{pv.copy(f.base).project(cam);
  const dx=(pv.x-mouse.nx)*cam.aspect,dy=pv.y-mouse.ny,d=Math.hypot(dx,dy)||1;let tx=0,ty=0,sp=1;
  if(d<.55){const k=(.55-d)/.55;tx=dx/d*k*2.4;ty=dy/d*k*2.4;sp=1+k*6}
  f.o.x+=(tx-f.o.x)*.1;f.o.y+=(ty-f.o.y)*.1;
  f.m.position.set(f.base.x+f.o.x+cm.x*(i%2?-.8:.8),f.base.y+f.o.y+Math.sin(t*.8+f.ph)*.3-cm.y*(i%2?-.8:.8),f.base.z);
  f.m.rotation.x+=.01*sp;f.m.rotation.y+=.014*sp;if(f.m.userData.sp)f.m.userData.sp.material.rotation+=.006*sp});
 if(GL)renderer.render(scene,cam);requestAnimationFrame(loop)}
loop();
setInterval(()=>{const s=document.createElement('div');s.className='spark';const z=rnd(4,14);s.style.cssText=`width:${z}px;height:${z}px;left:${rnd(0,100)}%;animation-duration:${rnd(4,10)}s`;$('#fx').appendChild(s);setTimeout(()=>s.remove(),10000)},500);

/* ================= UI HELPERS ================= */
function toast(m){const t=$('#toast');t.textContent=m;gsap.fromTo(t,{y:120},{y:0,duration:.5,ease:'back.out(1.7)'});gsap.to(t,{y:120,delay:2.2,duration:.4})}
function show(html){$('#modal').innerHTML=html;$('#ov').style.display='flex';gsap.fromTo('#modal',{y:60,scale:.9,opacity:0},{y:0,scale:1,opacity:1,duration:.5,ease:'back.out(1.5)'});gsap.fromTo('#ov',{opacity:0},{opacity:1,duration:.3});const x=$('#modal .x');if(x)x.onclick=hide}
function hide(){gsap.to('#modal',{y:40,opacity:0,duration:.25,onComplete:()=>$('#ov').style.display='none'})}
$('#ov').onclick=e=>{if(e.target.id==='ov')hide()};
function confetti(){for(let i=0;i<34;i++){const s=document.createElement('div');s.textContent=['🍕','🍔','🍟','🍩','✨'][i%5];Object.assign(s.style,{position:'fixed',left:'50%',top:'40%',zIndex:300,fontSize:'1.6rem',pointerEvents:'none'});document.body.appendChild(s);
 gsap.to(s,{x:(Math.random()-.5)*innerWidth,y:(Math.random()-.6)*innerHeight*.8,rotation:Math.random()*720,opacity:0,duration:1.8,ease:'power2.out',onComplete:()=>s.remove()})}}
function fly(e){const s=document.createElement('div');s.textContent=e;Object.assign(s.style,{position:'fixed',left:'50%',top:'50%',fontSize:'3rem',zIndex:200,pointerEvents:'none'});document.body.appendChild(s);
 const b=$('#cartBtn').getBoundingClientRect();gsap.to(s,{x:b.left-innerWidth/2,y:b.top-innerHeight/2,scale:.3,duration:.8,ease:'power2.in',onComplete:()=>{s.remove();gsap.fromTo('#cnt',{scale:2},{scale:1,duration:.5,ease:'elastic.out(1,.4)'})}})}
function tilt(root){root.querySelectorAll('.tilt').forEach(c=>{c.onmousemove=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform=`perspective(700px) rotateX(${-y*14}deg) rotateY(${x*14}deg) translateY(-6px)`};c.onmouseleave=()=>c.style.transform=''})}
function cards(sel,list){const el=$(sel);el.innerHTML=list.length?list.map(d=>`<a class="rc glass tilt" href="#/dish/${d.rid}/${d.k}"><div class="em"><img src="${d.img}" alt="${d.n}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${d.e}'))"></div><h3>${d.n}</h3><div class="meta">${d.r} · ★ ${d.rt}</div><div class="meta">${d.v?'🟢 Veg':'🔴 Non-veg'}</div><span class="tag">${inr(d.p)}</span></a>`).join(''):'<p class="meta">No dishes match. Try different filters.</p>';
 gsap.from(el.children,{y:60,opacity:0,scale:.9,stagger:.05,duration:.6,ease:'back.out(1.4)'});tilt(el)}
function chips(){const el=$('#chips');if(!el)return;el.innerHTML=['all','burger','pizza'].map(x=>`<button class="chip ${x===cat?'on':''}" data-c="${x}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('');el.querySelectorAll('.chip').forEach(b=>b.onclick=()=>setCat(b.dataset.c))}
function setCat(c){cat=c;chips();
 if(document.documentElement.dataset.theme!=='light'){const t=TH[c];gsap.to(document.body,{'--bi':t[0],'--bm':t[1],'--bo':t[2],duration:1.2,ease:'power2.inOut'})}
 setModel(CATM[c],true);burst();refresh()}
const refresh=()=>route.name==='search'?runSearch():route.name==='home'?cards('#grid',ALL.filter(d=>cat==='all'||d.c===cat).slice(0,8)):0;

/* ================= CART / AUTH / THEME ================= */
const thumb=c=>c.img?`<img class="th" src="${c.img}" alt="" onerror="this.replaceWith(document.createTextNode('${c.e}'))">`:`<span style="font-size:2rem">${c.e}</span>`;
const syncCart=()=>$('#cnt').textContent=cart.reduce((a,i)=>a+i.q,0);
function openCart(){const tot=cart.reduce((a,i)=>a+i.u*i.q,0);
 $('#drawer').innerHTML=`<button class="x" id="dx">✕</button><h3>Your cart</h3>`+(cart.length?cart.map((c,i)=>`<div class="ci glass">${thumb(c)}<div><b>${c.q}× ${c.n}</b><small>${c.r} · ${c.opt}</small></div><b style="margin-left:auto">${inr(c.u*c.q)}</b><button class="rm" data-i="${i}">✕</button></div>`).join('')+`<div class="act"><b>Total ${inr(tot)}</b><button class="go" id="co">Checkout</button></div>`:'<p class="meta">Your cart is empty. Pick something tasty!</p>');
 gsap.to('#drawer',{x:0,duration:.6,ease:'power3.out'});gsap.from('#drawer .ci',{x:50,opacity:0,stagger:.08,delay:.25});
 const close=()=>gsap.to('#drawer',{x:'105%',duration:.4});$('#dx').onclick=close;
 document.querySelectorAll('#drawer .rm').forEach(b=>b.onclick=()=>{cart.splice(+b.dataset.i,1);save('cv_cart',cart);syncCart();openCart();if(route.name==='checkout')go()});
 const co=$('#co');if(co)co.onclick=()=>{close();location.hash='#/checkout'}}
$('#cartBtn').onclick=openCart;
function signin(after){show(`<button class="x">✕</button><h3>Welcome to Cravora</h3><input class="f" id="nm" placeholder="Your name"><input class="f" id="em" placeholder="Email"><button class="go" id="si" style="width:100%">Continue</button><p class="meta" style="margin-top:.6rem">Demo sign-in, stored only in this browser.</p>`);
 $('#si').onclick=()=>{const n=$('#nm').value.trim();if(!n)return;user={n};save('cv_user',user);userUI();hide();toast('Hi '+n+' 👋');if(after)after()}}
const userUI=()=>$('#userBtn').textContent=user?'Hi, '+user.n.split(' ')[0]:'Sign in';
$('#userBtn').onclick=()=>{if(!user)return signin();user=null;save('cv_user',null);userUI();toast('Signed out')};
$('#themeBtn').onclick=()=>{const cols=['#F28C38','#ef4444','#22c55e','#3b82f6','#a855f7','#ec4899'];
 show(`<button class="x">✕</button><h3>Customise Cravora</h3><div class="opt">Accent colour</div><div class="sw">${cols.map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join('')}</div><div class="opt">Mode</div><div class="row"><button data-m="dark">Dark</button><button data-m="light">Light</button></div>`);
 document.querySelectorAll('.sw i').forEach(i=>i.onclick=()=>{gsap.to(document.documentElement,{'--accent':i.dataset.c,duration:.6});glow.color.set(i.dataset.c);save('cv_accent',i.dataset.c)});
 document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{document.documentElement.dataset.theme=b.dataset.m;save('cv_theme',b.dataset.m);if(b.dataset.m==='light'){document.body.style.removeProperty('--bi');document.body.style.removeProperty('--bm');document.body.style.removeProperty('--bo')}else setCat(cat)})};

/* ================= PAGES ================= */
const P={};
P.home=()=>{place('home');setModel(CATM[cat],true);orbitBuild([],0);
 $('#view').innerHTML=`<section class="hero"><div class="hl"><h1 class="title">Craving?<br><span>Order it.</span></h1><p>Your favourite restaurants, delivered hot. Customise every bite and watch it come to life in 3D.</p><a class="cta" href="#/search">Order now<i>+</i></a><div class="row" id="chips" style="margin-top:1.6rem"></div></div></section>
 <section class="wrap"><h2>Popular right now</h2><div class="grid" id="grid"></div></section>
 <section class="wrap"><h2>How Cravora works</h2><div class="how"><div class="glass"><b>🔎</b>Search<br><span>Filter by diet, price and rating.</span></div><div class="glass"><b>🎛️</b>Customise<br><span>Watch size, spice and extras change your 3D dish.</span></div><div class="glass"><b>🛒</b>Checkout<br><span>Promo codes, tip, time slot and payment.</span></div><div class="glass"><b>🛵</b>Track<br><span>Live order tracking.</span></div></div></section><footer>© 2026 Cravora · Frontend demo. Data is stored in your browser only.</footer>`;
 chips();refresh();gsap.from('.title',{y:80,opacity:0,duration:1,ease:'power3.out'})};
let F={q:'',veg:false,sort:'rel',max:400};
function runSearch(){const q=F.q.trim().toLowerCase();
 let l=ALL.filter(d=>(cat==='all'||d.c===cat)&&(!F.veg||d.v)&&d.p<=F.max&&(!q||d.n.toLowerCase().includes(q)||d.r.toLowerCase().includes(q)||d.c.includes(q)));
 if(F.sort==='lo')l.sort((a,b)=>a.p-b.p);if(F.sort==='hi')l.sort((a,b)=>b.p-a.p);if(F.sort==='rt')l.sort((a,b)=>b.rt-a.rt);
 $('#found').textContent=l.length+' dish'+(l.length===1?'':'es')+' found';cards('#grid',l)}
P.search=()=>{place('search');setModel(CATM[cat],true);orbitBuild([],0);F.q=route.qs.get('q')||F.q;
 $('#view').innerHTML=`<div class="page"><h2>Find your craving</h2><input id="q" class="search glass" placeholder="Search dishes, restaurants, cuisines…" value="${F.q.replace(/"/g,'')}">
 <div class="row" id="rec" style="margin-top:.8rem"></div>
 <div class="tools"><div class="row" id="chips"></div><button class="chip ${F.veg?'on':''}" id="veg">🟢 Veg only</button>
 <select class="chip" id="sort"><option value="rel">Sort: Relevance</option><option value="lo">Price: Low to high</option><option value="hi">Price: High to low</option><option value="rt">Top rated</option></select>
 <label class="chip">Max ₹<span id="mx">${F.max}</span> <input type="range" id="rng" min="100" max="400" step="10" value="${F.max}"></label></div>
 <p class="meta" id="found"></p><div class="grid" id="grid"></div></div>`;
 $('#sort').value=F.sort;chips();runSearch();
 const rec=()=>{$('#rec').innerHTML=recent.map(r=>`<button class="chip" data-r="${r}">🕘 ${r}</button>`).join('');document.querySelectorAll('#rec .chip').forEach(b=>b.onclick=()=>{F.q=b.dataset.r;$('#q').value=F.q;runSearch()})};rec();
 $('#q').oninput=e=>{F.q=e.target.value;runSearch()};
 $('#q').onkeydown=e=>{if(e.key==='Enter'&&F.q.trim()){recent=[F.q.trim(),...recent.filter(x=>x!==F.q.trim())].slice(0,5);save('cv_recent',recent);rec()}};
 $('#veg').onclick=e=>{F.veg=!F.veg;e.target.classList.toggle('on');runSearch()};
 $('#sort').onchange=e=>{F.sort=e.target.value;runSearch()};
 $('#rng').oninput=e=>{F.max=+e.target.value;$('#mx').textContent=F.max;runSearch()}};
P.dish=()=>{const r=R.find(x=>x.id==route.p[1]),k=+route.p[2],d=r&&r.it[k];if(!d){location.hash='#/';return}
 const XTd=(d[3]==='burger'&&kit)?XTB:XT;XTcur=XTd;
 let s=1,sp=0,ex=[],q=1;place('dish');setModel(d[3],true,dishImg(d[0]));orbitBuild([],0);sizeTo(1);gsap.to(drag,{x:0,duration:.6});
 const opt=(t,id,arr,sel)=>`<div class="opt">${t}</div><div class="row" id="${id}">${arr.map((z,i)=>`<button data-i="${i}" class="${i===sel?'sel':''}">${z}</button>`).join('')}</div>`;
 $('#view').innerHTML=`<div class="page dish"><div id="drag"><div class="hint">↔ Drag to rotate your dish</div></div><div class="panel glass">
 <a class="meta" href="#/search">← Back to search</a><h2 style="margin:.3rem 0 0">${d[1]} ${d[0]}</h2><p class="meta">${r.n} · ★ ${r.rt} · ${d[4]?'🟢 Veg':'🔴 Non-veg'}</p>
 ${opt('Size','o1',SIZES.map(z=>z[0]+(z[1]?' +'+inr(z[1]):'')),s)}${opt('Spice level','o2',SPICE,sp)}${opt('Extras (added live in 3D)','o3',XTd.map(z=>z[0]+' +'+inr(z[1])),-1)}
 <div class="opt">Special note</div><textarea class="f" id="nt" rows="2" placeholder="No onions, extra crispy…"></textarea>
 <div class="act"><div class="qty"><button id="mi">−</button><b id="qv">1</b><button id="pl">+</button></div><b id="tot" style="font-size:1.4rem"></b></div>
 <div class="act"><button class="go alt" id="buy">Buy now</button><button class="go" id="add">Add to cart</button></div></div></div>`;
 const unit=()=>d[2]+SIZES[s][1]+ex.reduce((a,i)=>a+XTd[i][1],0);
 const price=()=>{const o={v:+($('#tot').dataset.v||0)};$('#tot').dataset.v=unit()*q;gsap.to(o,{v:unit()*q,duration:.4,onUpdate:()=>$('#tot').textContent=inr(Math.round(o.v))})};
 const pick=(id,fn)=>document.querySelectorAll(id+' button').forEach(b=>b.onclick=()=>fn(+b.dataset.i,b));
 const single=(id,i)=>document.querySelectorAll(id+' button').forEach((b,j)=>b.classList.toggle('sel',j===i));
 pick('#o1',(i,b)=>{s=i;single('#o1',i);sizeTo(SZ[i]);reburger(s,sp,ex);if(cur&&cur.userData.stack)stackSync(cur,layerList(s,sp,ex),true);fxSize(i);emojiPop(b,['🤏','👌','🙌'][i]);price()});
 pick('#o2',(i,b)=>{sp=i;single('#o2',i);orbitBuild(ex,sp);reburger(s,sp,ex);if(cur&&cur.userData.stack)stackSync(cur,layerList(s,sp,ex),true);fxSpice(i);emojiPop(b,['🙂','🌶️','🔥'][i])});
 pick('#o3',(i,b)=>{ex=ex.includes(i)?ex.filter(x=>x!==i):[...ex,i];b.classList.toggle('sel');orbitBuild(ex,sp);reburger(s,sp,ex);if(cur&&cur.userData.stack)stackSync(cur,layerList(s,sp,ex),true);fxExtra(i,ex.includes(i));emojiPop(b,['🧀','🥫','🥚','🥗'][i]);price()});
 $('#mi').onclick=()=>{q=Math.max(1,q-1);$('#qv').textContent=q;price()};$('#pl').onclick=()=>{q++;$('#qv').textContent=q;price()};
 const addIt=()=>{const nt=$('#nt').value.trim();cart.push({n:d[0],e:d[1],img:dishImg(d[0]),r:r.n,m:d[3],q,u:unit(),opt:`${SIZES[s][0]} · ${SPICE[sp]}${ex.length?' · '+ex.map(i=>XTd[i][0]).join(', '):''}${nt?' · “'+nt+'”':''}`});save('cv_cart',cart);syncCart();fly(d[1])};
 $('#add').onclick=()=>{addIt();toast(d[1]+' added to cart');fxAdd()};
 $('#buy').onclick=()=>{addIt();location.hash='#/checkout'};price()};
/* checkout */
let CO={step:1,promo:'',tip:0,slot:'ASAP',pay:'UPI'};
const calc=()=>{const sub=cart.reduce((a,i)=>a+i.u*i.q,0),disc=CO.promo==='CRAVE10'?Math.round(sub*.1):0,ship=(CO.promo==='FREESHIP'||sub>=500||!sub)?0:30,tax=Math.round((sub-disc)*.05);return{sub,disc,ship,tax,tip:CO.tip,tot:sub-disc+ship+tax+CO.tip}};
function sum(){const c=calc();$('#sum').innerHTML=`<h3>Order summary</h3>`+cart.map(i=>`<div class="sr"><span>${i.q}× ${i.n}</span><span>${inr(i.u*i.q)}</span></div>`).join('')+`<div class="sr"><span>Subtotal</span><span>${inr(c.sub)}</span></div>${c.disc?`<div class="sr"><span>Promo (${CO.promo})</span><span>−${inr(c.disc)}</span></div>`:''}<div class="sr"><span>Delivery</span><span>${c.ship?inr(c.ship):'Free'}</span></div><div class="sr"><span>Taxes (5%)</span><span>${inr(c.tax)}</span></div>${c.tip?`<div class="sr"><span>Tip</span><span>${inr(c.tip)}</span></div>`:''}<div class="sr t"><span>Total</span><span>${inr(c.tot)}</span></div>`}
P.checkout=()=>{place('checkout');setModel(cart[0]?cart[0].m:CATM[cat],true);orbitBuild([],0);
 if(!cart.length){$('#view').innerHTML=`<div class="page"><h2>Your cart is empty</h2><a class="cta" href="#/search">Find food<i>+</i></a></div>`;return}
 $('#view').innerHTML=`<div class="page"><h2>Checkout</h2><div class="steps" id="steps"></div><div class="co"><div class="panel glass" id="body"></div><div class="panel glass" id="sum"></div></div></div>`;draw()};
function draw(){const a=load('cv_addr',{});
 $('#steps').innerHTML=['Cart','Delivery','Payment'].map((s,i)=>`<div class="st ${CO.step>i?'on':''}"><i>${i+1}</i>${s}</div>`).join('');sum();const b=$('#body');
 if(CO.step===1){b.innerHTML=`<h3>Review your cart</h3>`+cart.map((c,i)=>`<div class="ci glass">${thumb(c)}<div><b>${c.n}</b><small>${c.opt}</small></div><div class="qty" style="margin-left:auto"><button data-i="${i}" data-d="-1">−</button><b>${c.q}</b><button data-i="${i}" data-d="1">+</button></div></div>`).join('')+
  `<div class="opt">Promo code (try CRAVE10 or FREESHIP)</div><div class="row"><input class="f" id="pc" style="width:200px;margin:0" value="${CO.promo}" placeholder="Code"><button class="chip" id="ap">Apply</button></div>
  <div class="opt">Tip your rider</div><div class="row" id="tp">${[0,10,20,30].map(t=>`<button class="chip ${CO.tip===t?'on':''}" data-t="${t}">${t?inr(t):'No tip'}</button>`).join('')}</div>
  <div class="act"><span></span><button class="go" id="nx">Continue</button></div>`;
  b.querySelectorAll('.qty button').forEach(x=>x.onclick=()=>{const c=cart[+x.dataset.i];c.q=Math.max(1,c.q+ +x.dataset.d);save('cv_cart',cart);syncCart();draw()});
  $('#ap').onclick=()=>{const v=$('#pc').value.trim().toUpperCase();if(['CRAVE10','FREESHIP'].includes(v)){CO.promo=v;toast('Promo applied 🎉')}else{CO.promo='';toast('Invalid code')}draw()};
  b.querySelectorAll('#tp .chip').forEach(x=>x.onclick=()=>{CO.tip=+x.dataset.t;draw()})}
 if(CO.step===2){b.innerHTML=`<h3>Delivery details</h3><input class="f" id="dn" placeholder="Full name" value="${a.n||(user?user.n:'')}"><input class="f" id="dp" placeholder="Phone (10 digits)" value="${a.p||''}"><textarea class="f" id="da" rows="3" placeholder="House, street, city, pincode">${a.a||''}</textarea>
  <div class="opt">Delivery time</div><div class="row" id="sl">${['ASAP','In 30 min','In 1 hour','This evening'].map(t=>`<button class="chip ${CO.slot===t?'on':''}" data-s="${t}">${t}</button>`).join('')}</div>
  <div class="act"><button class="go alt" id="bk">Back</button><button class="go" id="nx">Continue</button></div>`;
  b.querySelectorAll('#sl .chip').forEach(x=>x.onclick=()=>{CO.slot=x.dataset.s;b.querySelectorAll('#sl .chip').forEach(y=>y.classList.toggle('on',y===x))});
  $('#bk').onclick=()=>{CO.step=1;draw()};
  $('#nx').onclick=()=>{const v={n:$('#dn').value.trim(),p:$('#dp').value.trim(),a:$('#da').value.trim()};if(!v.n||!/^\d{10}$/.test(v.p)||v.a.length<8){toast('Enter name, 10-digit phone and full address');return}save('cv_addr',v);CO.step=3;draw()}}
 if(CO.step===3){b.innerHTML=`<h3>Payment</h3><div class="row" id="pm">${['UPI','Cash on delivery','Card on delivery'].map(t=>`<button class="chip ${CO.pay===t?'on':''}" data-p="${t}">${t}</button>`).join('')}</div>
  <p class="meta" style="margin-top:1rem">Demo only: no real payment is taken and no card details are collected.</p>
  <div class="act"><button class="go alt" id="bk">Back</button><button class="go" id="nx">Place order · ${inr(calc().tot)}</button></div>`;
  b.querySelectorAll('#pm .chip').forEach(x=>x.onclick=()=>{CO.pay=x.dataset.p;b.querySelectorAll('#pm .chip').forEach(y=>y.classList.toggle('on',y===x))});
  $('#bk').onclick=()=>{CO.step=2;draw()};
  $('#nx').onclick=()=>{if(!user)return signin(placeOrder);placeOrder()}}
 gsap.from('#body>*',{y:24,opacity:0,stagger:.05,duration:.45})}
function placeOrder(){const c=calc(),id=1000+orders.length+1,a=load('cv_addr',{});
 orders.push({id,items:cart.map(i=>({...i})),tot:c.tot,d:new Date().toLocaleString(),s:0,slot:CO.slot,pay:CO.pay,addr:a.a||'',m:cart[0].m,fresh:1});
 save('cv_orders',orders);cart=[];save('cv_cart',cart);syncCart();CO={step:1,promo:'',tip:0,slot:'ASAP',pay:'UPI'};location.hash='#/track/'+id}
P.track=()=>{const o=orders.find(x=>x.id==route.p[1]);if(!o){location.hash='#/orders';return}
 place('done');setModel(o.m||'burger',true);orbitBuild([],0);if(o.fresh){confetti();gsap.to(boost,{v:'+=12.566',duration:1.6,ease:'power3.out'});delete o.fresh;save('cv_orders',orders)}
 $('#view').innerHTML=`<div class="page" style="text-align:center;padding-top:${innerWidth>900?'52vh':'44vh'}"><h2>Order #${o.id}</h2><p class="meta">${o.items.map(i=>i.q+'× '+i.n).join(', ')} · ${inr(o.tot)} · ${o.slot} · ${o.pay}</p>
 <div class="track"><div class="bar"><div class="fill" id="fill"></div><span class="rider" id="rider">🛵</span></div><div class="tl">${ST.map((s,i)=>`<span id="t${i}">${s}</span>`).join('')}</div><h3 id="msg" style="margin-top:1.6rem"></h3></div><br><a class="cta" href="#/orders" style="margin:auto">All orders<i>→</i></a></div>`;
 const upd=()=>{const p=o.s/3*100;gsap.to('#fill',{width:p+'%',duration:1});gsap.to('#rider',{left:p+'%',duration:1});ST.forEach((s,i)=>$('#t'+i).classList.toggle('on',i<=o.s));$('#msg').textContent=['We got your order! 🧾','The kitchen is cooking 🔥','Your rider is on the way 🛵','Delivered. Enjoy! 😋'][o.s];if(o.s===3){confetti();gsap.to(boost,{v:'+=6.2832',duration:1.2})}};
 upd();if(o.s<3)timer=setInterval(()=>{if(o.s<3){o.s++;save('cv_orders',orders);upd()}else clearInterval(timer)},3500)};
P.orders=()=>{place('checkout');setModel(CATM[cat],true);orbitBuild([],0);
 $('#view').innerHTML=`<div class="page"><h2>Your orders</h2>`+(orders.length?orders.slice().reverse().map(o=>`<div class="ci glass"><span style="font-size:2rem">📦</span><div><b>#${o.id} · ${inr(o.tot)}</b><small>${o.d} · ${o.items.map(i=>i.q+'× '+i.n).join(', ')}</small></div><span class="tag" style="margin:0 0 0 auto">${ST[o.s]}</span><a class="chip" href="#/track/${o.id}">Track</a><button class="chip" data-id="${o.id}">Reorder</button></div>`).join(''):'<p class="meta">No orders yet. <a href="#/search" style="color:var(--accent)">Find something tasty</a></p>')+`</div>`;
 document.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const o=orders.find(x=>x.id==b.dataset.id);o.items.forEach(i=>cart.push({...i}));save('cv_cart',cart);syncCart();location.hash='#/checkout'});
 gsap.from('.ci',{x:-40,opacity:0,stagger:.07,duration:.5})};
/* router */
function go(){clearInterval(timer);glow.color.set(accent());
 const h=location.hash.slice(1)||'/',[path,qs]=h.split('?'),p=path.split('/').filter(Boolean),name=p[0]||'home';
 route={name:P[name]?name:'home',p,qs:new URLSearchParams(qs||'')};
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===route.name));
 scrollTo(0,0);dr=null;
 if(route.name!=='dish'&&cur&&cur.userData.custom){curKey=null;sizeTo(1)}
 if(route.name!=='dish'&&cur&&cur.userData.stack){stackSync(cur,layerList(1,0,[]),false);sizeTo(1)}
 gsap.to('#view',{opacity:0,y:20,duration:.18,onComplete:()=>{P[route.name]();gsap.fromTo('#view',{opacity:0,y:30},{opacity:1,y:0,duration:.6,ease:'power3.out'})}})}
addEventListener('hashchange',go);
/* ================= CINEMATIC INTRO ================= */
async function intro(){
 let seen=false;try{seen=sessionStorage.getItem('cv_intro')}catch(e){}
 const kill=()=>{['#intro','#introT','#skip'].forEach(q=>{const e=$(q);if(e)e.remove()})};
 if(seen||!GL||matchMedia('(prefers-reduced-motion:reduce)').matches){kill();go();return}
 
 document.body.classList.add('intro');
 floaters.forEach(f=>f.m.visible=false);
 $('#iw').innerHTML='Cravora'.split('').map(l=>`<span>${l}</span>`).join('');
 setModel('burger',false,null);hero.position.set(0,.9,0);hero.scale.setScalar(1.15);
 const ch=cur.children,isS=cur.userData.stack||cur.userData.burger,layers=isS?ch.slice():ch.slice(0,6),ses=isS?[]:ch.slice(6),tl=gsap.timeline();let done=false;
 const drop=(c,t,fx)=>{const y0=c.position.y;c.position.y=y0+10*(cur.userData.unit||1);c.visible=false;
  tl.set(c,{visible:true},t).to(c.position,{y:y0,duration:.55,ease:'power3.in',onComplete:()=>{if(fx){sparks(accent(),10);shock(accent(),3);gsap.fromTo(pop.scale,{y:.92},{y:1,duration:.6,ease:'elastic.out(1,.3)'})}}},t)};
 layers.forEach((c,i)=>drop(c,.4+i*Math.min(.42,2.6/layers.length),true));
 ses.forEach((c,i)=>drop(c,.4+5*.42+.45+i*.02,false));
 tl.fromTo(cam.position,{z:14},{z:9,duration:3.2,ease:'power2.out'},0)
  .fromTo('#iglow',{scale:0,opacity:0},{scale:1,opacity:.35,duration:1.4,ease:'power3.out'},0)
  .to('#ibar i',{width:'100%',duration:4.6,ease:'none'},0)
  .from('.iw span',{yPercent:130,rotation:10,stagger:.07,duration:.8,ease:'back.out(2)'},3.2)
  .fromTo('#itag',{opacity:0,y:20},{opacity:1,y:0,duration:.8},3.8)
  .to(boost,{v:'+=6.2832',duration:1.4,ease:'power2.inOut'},3.4)
  .add(finish,5);
 function finish(){if(done)return;done=true;tl.kill();try{sessionStorage.setItem('cv_intro','1')}catch(e){}
  cur.children.forEach(c=>c.visible=true);go();
  const c=$('#gl'),o={b:0};
  gsap.timeline().to(cam.position,{z:9,duration:.6},0)
   .to(boost,{v:'+=6.2832',duration:1,ease:'power3.inOut'},0)
   .to(o,{b:8,duration:.35,onUpdate:()=>c.style.filter=`blur(${o.b}px)`},0).to(o,{b:0,duration:.5,onUpdate:()=>c.style.filter=o.b>.2?`blur(${o.b}px)`:'none'},.35)
   .to('#introT,#skip',{opacity:0,duration:.4},0)
   .to('#intro',{clipPath:'circle(0% at 72% 48%)',duration:1.1,ease:'power3.inOut'},.45)
   .add(()=>{document.body.classList.remove('intro');kill();floaters.forEach(f=>f.m.visible=true);burst()},1.6)}
 $('#skip').onclick=finish}
syncCart();userUI();intro();
