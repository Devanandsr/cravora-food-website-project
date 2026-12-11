import * as THREE from 'three';
/* Procedural 3D food models + mesh helpers */
const rnd=(a,b)=>a+Math.random()*(b-a);
const M=(c,r=.55,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const mesh=(g,c,r)=>new THREE.Mesh(g,M(c,r));
const CY=(a,h,c,r)=>mesh(new THREE.CylinderGeometry(a,a,h,48),c,r);
const SP=(r,c,ro)=>mesh(new THREE.SphereGeometry(r,32,24),c,ro);
const BX=(x,y,z,c,r)=>mesh(new THREE.BoxGeometry(x,y,z),c,r);
const TR=(r,t,c,ro)=>mesh(new THREE.TorusGeometry(r,t,16,64),c,ro);
const at=(m,x,y,z)=>{m.position.set(x,y,z);return m};
/* procedural food models */
const B={
burger(){const g=new THREE.Group(),bun=0xd9993f;
 const bb=mesh(new THREE.SphereGeometry(1.35,48,24,0,6.2832,1.5708,1.5708),bun,.7);bb.scale.y=.45;g.add(at(bb,0,-.5,0));
 const lt=TR(1.3,.13,0x5cb85c,.8);lt.rotation.x=1.5708;g.add(at(lt,0,-.42,0));
 g.add(at(CY(1.15,.12,0xe63946,.4),0,-.3,0));
 g.add(at(CY(1.3,.45,0x5b3a29,.9),0,0,0));
 const ch=BX(2.6,.06,2.6,0xffcf33,.4);ch.rotation.y=.78;g.add(at(ch,0,.26,0));
 const tb=mesh(new THREE.SphereGeometry(1.35,48,24,0,6.2832,0,1.5708),bun,.6);tb.scale.y=.8;g.add(at(tb,0,.29,0));
 for(let i=0;i<16;i++){const f=rnd(.2,1.1),t=rnd(0,6.28),s=SP(.07,0xfff3c4,.6);s.scale.set(1.4,.6,.8);g.add(at(s,1.35*Math.sin(f)*Math.cos(t),.29+1.08*Math.cos(f)+.02,1.35*Math.sin(f)*Math.sin(t)))}
 g.rotation.x=.25;return g},
pizza(){const g=new THREE.Group();
 g.add(CY(1.7,.16,0xe3b673,.8));g.add(at(CY(1.5,.05,0xc8341f,.5),0,.1,0));g.add(at(CY(1.45,.06,0xffd45e,.4),0,.14,0));
 const rim=TR(1.7,.1,0xd9a45a,.8);rim.rotation.x=1.5708;g.add(at(rim,0,.05,0));
 for(let i=0;i<9;i++){const a=rnd(0,6.28),r=rnd(.2,1.15);g.add(at(CY(.22,.06,0xa8201a,.5),Math.cos(a)*r,.2,Math.sin(a)*r))}
 for(let i=0;i<5;i++){const a=rnd(0,6.28),r=rnd(.3,1.1),b=SP(.16,0x2f9e44,.7);b.scale.set(1,.25,.7);g.add(at(b,Math.cos(a)*r,.22,Math.sin(a)*r))}
 g.rotation.x=1;return g},
donut(){const g=new THREE.Group();
 g.add(mesh(new THREE.TorusGeometry(1.1,.5,24,64),0xd9a066,.7));
 const ic=mesh(new THREE.TorusGeometry(1.1,.51,24,64),0xff5fa2,.3);ic.scale.z=.6;g.add(at(ic,0,0,.22));
 const cs=[0xffffff,0xffe14d,0x4dd2ff,0x7cff6b];
 for(let i=0;i<30;i++){const a=rnd(0,6.28),o=rnd(-.35,.35),z=Math.sqrt(.51*.51-o*o)*.6+.23,s=BX(.16,.04,.04,cs[i%4],.5);s.rotation.z=rnd(0,3);g.add(at(s,Math.cos(a)*(1.1+o),Math.sin(a)*(1.1+o),z))}
 g.rotation.x=-.5;return g},
sushi(){const g=new THREE.Group();
 [[-.9,.5],[.9,.5],[0,-.9]].forEach(([x,z])=>{g.add(at(CY(.55,.9,0x1b1f1b,.9),x,0,z));g.add(at(CY(.46,.92,0xfdfdf8,.6),x,0,z));g.add(at(CY(.2,.94,0xff7a50,.4),x,0,z))});
 g.rotation.x=.7;return g},
curry(){const g=new THREE.Group();
 const bowl=mesh(new THREE.SphereGeometry(1.5,48,24,0,6.2832,1.5708,1.5708),0xf4efe6,.35);bowl.material.side=THREE.DoubleSide;bowl.scale.y=.8;g.add(bowl);
 g.add(at(CY(1.42,.05,0xd2691e,.4),0,-.06,0));
 const rim=TR(1.5,.06,0xffffff,.3);rim.rotation.x=1.5708;g.add(rim);
 for(let i=0;i<6;i++){const a=rnd(0,6.28),r=rnd(0,.9);g.add(at(BX(.4,.3,.4,0x8a4b22,.8),Math.cos(a)*r,.02,Math.sin(a)*r))}
 for(let i=0;i<7;i++){const a=rnd(0,6.28),r=rnd(.1,1.1);g.add(at(SP(.1,0x3aa655,.8),Math.cos(a)*r,.08,Math.sin(a)*r))}
 g.rotation.x=.6;return g},
fries(){const g=new THREE.Group();
 g.add(at(BX(1.6,1.1,.7,0xd62828,.6),0,-.5,0));
 for(let i=0;i<16;i++){const l=rnd(1,1.7),f=BX(.18,l,.18,0xf4c430,.6);f.rotation.z=rnd(-.15,.15);f.rotation.x=rnd(-.1,.1);g.add(at(f,rnd(-.6,.6),-.3+l/2,rnd(-.2,.2)))}
 g.rotation.x=.2;return g},
cake(){const g=new THREE.Group();
 g.add(at(CY(1.2,.55,0x4a2c1a,.8),0,-.5,0));g.add(at(CY(1.22,.14,0xfff1dc,.6),0,-.15,0));g.add(at(CY(1.2,.5,0x5a3420,.8),0,.17,0));g.add(at(CY(1.24,.14,0xfff1dc,.6),0,.5,0));
 const dr=TR(.9,.06,0x3a1f12,.4);dr.rotation.x=1.5708;g.add(at(dr,0,.58,0));
 g.add(at(SP(.25,0xd0021b,.2),0,.78,0));g.add(at(CY(.025,.4,0x2f6b2f,.6),.05,1.0,0));
 g.rotation.x=.4;return g}};
export{THREE,M,mesh,CY,SP,BX,TR,at,rnd,B};
