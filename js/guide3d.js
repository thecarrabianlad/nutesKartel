// Nuto, the 3D guide: an original chibi trainee-guide built from Three.js primitives,
// rendered at low resolution for a retro pixel look. Falls back to a 2D sprite without WebGL.
import { $, RM } from './utils.js';
import { IMG } from './sprites.js';

export const Guide = (() => {
  let api = null, started = false;
  function start() {
    if (started) return; started = true;
    try { api = build3D($('guide3d')); } catch (e) { api = null; }
    if (!api) { $('guide3d').hidden = true; const im = $('guide2d'); im.src = IMG.nuto; im.hidden = false; }
  }
  return { start, talk: b => api && api.talk(b), wave: () => api && api.wave(), cheer: () => api && api.cheer(), nod: () => api && api.nod() };
})();

function build3D(canvas){const T=window.THREE;if(!T)return null;let R;try{R=new T.WebGLRenderer({canvas,antialias:false,alpha:true})}catch(e){return null}if(!R.getContext())return null;
 R.setPixelRatio(1);R.setClearColor(0x000000,0);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.1,50);cam.position.set(0,1.32,5.9);cam.lookAt(0,1.1,0);
 scene.add(new T.HemisphereLight(0xffffff,0x4a5a70,.9));const sun=new T.DirectionalLight(0xffffff,.7);sun.position.set(2.5,4,3.5);scene.add(sun);
 const grad=new T.DataTexture(new Uint8Array([105,105,105,255,190,190,190,255,255,255,255,255]),3,1,T.RGBAFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.generateMipmaps=false;grad.needsUpdate=true;
 const M=c=>new T.MeshToonMaterial({color:c,gradientMap:grad}),B=c=>new T.MeshBasicMaterial({color:c}),A=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false});
 const OL=new T.MeshBasicMaterial({color:0x231d2e,side:T.BackSide});
 const root=new T.Group();scene.add(root);
 const mesh=(geo,mat,p,parent,ol,s)=>{const m=new T.Mesh(geo,mat);m.position.set(p[0],p[1],p[2]);if(s)m.scale.set(s[0],s[1],s[2]);(parent||root).add(m);if(ol){const o=new T.Mesh(geo,OL);o.scale.setScalar(ol);m.add(o)}return m};
 const SPH=(r,w=18,h=14)=>new T.SphereGeometry(r,w,h);
 const C={skin:0xf6cfa2,hair:0x4a2f23,bean:0x5fd0b0,bean2:0x3aa58a,pom:0xfff1cf,hood:0x7a5cc9,hood2:0x5c43a6,pant:0x3b4252,shoe:0xf4f4f4,dark:0x231d2e};
 // legs + shoes
 [-1,1].forEach(sd=>{mesh(new T.CylinderGeometry(.13,.12,.44,10),M(C.pant),[sd*.16,.34,0],root,1.08);mesh(SPH(.15,12,10),M(C.shoe),[sd*.17,.1,.07],root,1.1,[1,.62,1.45]);mesh(new T.BoxGeometry(.24,.04,.38),M(C.bean2),[sd*.17,.03,.07])});
 // hoodie body
 mesh(new T.CylinderGeometry(.34,.47,.62,16),M(C.hood),[0,.83,0],root,1.05);
 mesh(new T.TorusGeometry(.45,.055,8,22),M(C.hood2),[0,.53,0]).rotation.x=Math.PI/2;
 mesh(SPH(.36,16,10),M(C.hood),[0,1.1,0],root,1.06,[1.05,.5,.85]);
 mesh(SPH(.3,14,10),M(C.hood2),[0,1.22,-.24],root,1.07,[1.15,.62,.7]);
 [-1,1].forEach(sd=>{mesh(new T.CylinderGeometry(.018,.018,.26,6),B(0xffffff),[sd*.08,1.0,.34]);mesh(SPH(.032,6,6),B(0xffffff),[sd*.08,.86,.35])});
 mesh(new T.BoxGeometry(.4,.15,.05),M(C.hood2),[0,.72,.41]);
 // arms
 const arm=sd=>{const g=new T.Group();g.position.set(sd*.42,1.08,0);root.add(g);mesh(new T.CylinderGeometry(.1,.09,.48,10),M(C.hood),[0,-.24,0],g,1.1);mesh(new T.TorusGeometry(.085,.03,6,14),M(C.hood2),[0,-.47,0],g).rotation.x=Math.PI/2;mesh(SPH(.1,10,8),M(C.skin),[0,-.56,0],g,1.1);return g};
 const armR=arm(-1),armL=arm(1);armR.rotation.z=-.12;armL.rotation.set(-1.0,0,-.5);
 // notebook in left hand
 const book=new T.Group();book.position.set(-.02,-.62,.08);armL.add(book);
 mesh(new T.BoxGeometry(.42,.52,.08),M(0xf39c3d),[0,0,0],book,1.06);mesh(new T.BoxGeometry(.38,.48,.06),M(0xfffbea),[.03,0,-.02],book);mesh(new T.BoxGeometry(.24,.07,.012),B(0xffffff),[0,.1,.046],book);
 book.rotation.set(1.0,-.35,.35);
 // head
 const head=new T.Group();head.position.set(0,1.62,0);root.add(head);
 mesh(SPH(.6,24,18),M(C.skin),[0,0,0],head,1.035,[1.05,.95,.98]);
 [-1,1].forEach(sd=>mesh(SPH(.11,10,8),M(C.skin),[sd*.62,-.04,0],head,1.12));
 mesh(new T.SphereGeometry(.64,22,14,0,Math.PI*2,0,Math.PI*.62),M(C.hair),[0,.02,-.05],head,1.03).rotation.x=-.55;
 [-1,1].forEach(sd=>mesh(SPH(.14,10,8),M(C.hair),[sd*.53,.04,.18],head,0,[.6,1.1,.8]));
 [-.22,0,.22].forEach(x=>mesh(SPH(.14,10,8),M(C.hair),[x,.2,.45],head,0,[1.1,.8,.6]));
 mesh(new T.SphereGeometry(.67,24,12,0,Math.PI*2,0,Math.PI/2),M(C.bean),[0,.13,-.02],head,1.035,[1.02,1.06,1]).rotation.x=-.1;
 mesh(new T.TorusGeometry(.63,.1,10,30),M(C.bean2),[0,.15,-.01],head,1.04).rotation.x=Math.PI/2-.1;
 mesh(SPH(.17,12,10),M(C.pom),[0,.86,-.1],head,1.08);
 const eyes=[-1,1].map(sd=>{const e=mesh(SPH(.075,12,10),B(0x1b1830),[sd*.21,-.05,.56],head,0,[.85,1.2,.5]);mesh(SPH(.028,6,6),B(0xffffff),[.025,.03,.065],e);return e});
 [-1,1].forEach(sd=>{mesh(new T.TorusGeometry(.15,.022,6,20),B(C.dark),[sd*.21,-.05,.61],head);mesh(new T.CircleGeometry(.14,16),A(0xcfefff,.22),[sd*.21,-.05,.612],head)});
 mesh(new T.BoxGeometry(.12,.025,.02),B(C.dark),[0,-.03,.62],head);
 [-1,1].forEach(sd=>{mesh(new T.CircleGeometry(.075,14),A(0xff8fa3,.6),[sd*.36,-.2,.47],head).rotation.y=sd*.6});
 const mouth=mesh(SPH(.05,10,8),B(0x7a2f3a),[0,-.26,.53],head,0,[1.5,.55,.5]);
 mesh(SPH(.035,8,6),M(0xe9b384),[0,-.14,.585],head);
 const sh=new T.Mesh(new T.CircleGeometry(.62,24),A(0x000000,.18));sh.rotation.x=-Math.PI/2;sh.position.y=.005;scene.add(sh);
 // animation state
 let talk=false,waveT=0,cheerT=0,nodT=0,blinkT=0,blinkAt=1.5,t=0,last=performance.now(),raf=0;const look={x:0,y:0};
 addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();if(!r.width)return;look.x=Math.max(-.8,Math.min(.8,(e.clientX-(r.left+r.width/2))/800));look.y=Math.max(-.8,Math.min(.8,(e.clientY-(r.top+r.height*.3))/800))},{passive:true});
 function step(dt){t+=dt;
  root.position.y=RM?0:Math.sin(t*2.4)*.03;root.rotation.y+=((RM?0:Math.sin(t*.7)*.1)+look.x*.25-root.rotation.y)*.08;
  if(cheerT>0){cheerT-=dt;const k=Math.max(0,1-cheerT/.9);root.position.y+=Math.sin(k*Math.PI)*.35;armL.rotation.z=.4}else armL.rotation.z+=(-.5-armL.rotation.z)*.15;
  head.rotation.y+=(look.x*.6-head.rotation.y)*.1;let hx=look.y*.25;if(nodT>0){nodT-=dt;hx+=Math.sin((1-nodT/.5)*Math.PI*2)*.18}head.rotation.x+=(hx-head.rotation.x)*.25;
  if(t>blinkAt){blinkT=.13;blinkAt=t+2.2+Math.random()*3}if(blinkT>0)blinkT-=dt;eyes.forEach(e=>e.scale.y=blinkT>0?.12:1.2);
  if(waveT>0){waveT-=dt;armR.rotation.z=-2.55+Math.sin(t*14)*.32}else armR.rotation.z+=(-.12-armR.rotation.z)*.15;
  mouth.scale.y=talk?.45+Math.abs(Math.sin(t*16))*1.1:.55;mouth.scale.x=talk?1.25:1.5}
 const draw=()=>R.render(scene,cam);
 function frame(now){raf=requestAnimationFrame(frame);if(document.hidden||$('dock').hidden)return;const dt=Math.min(.05,(now-last)/1000);last=now;step(dt);draw()}
 const ro=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;R.setSize(Math.max(48,Math.round(w/1.6)),Math.max(48,Math.round(h/1.6)),false);cam.aspect=w/h;cam.fov=w/h<.75?32:28;cam.updateProjectionMatrix();if(RM){step(0);draw()}});ro.observe(canvas);
 if(RM){step(0);draw()}else raf=requestAnimationFrame(frame);
 const once=()=>{if(RM){step(0);draw()}};
 return{talk(b){talk=b;once()},wave(){waveT=1.5},cheer(){cheerT=.9;waveT=.9},nod(){nodT=.5}}}
