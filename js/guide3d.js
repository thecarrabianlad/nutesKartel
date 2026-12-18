// Nuto, the 3D guide: an original chibi trainee-guide built from Three.js primitives,
// rendered at low resolution for a retro pixel look. Falls back to a 2D sprite without WebGL.
import { $, RM } from './utils.js';
import { IMG } from './sprites.js';

export const Guide = (() => {
  let api = null, started = false, look = null;
  function start() {
    if (started) return; started = true;
    try { api = build3D($('guide3d')); } catch (e) { api = null; }
    if (!api) { $('guide3d').hidden = true; const im = $('guide2d'); im.src = IMG.nuto; im.hidden = false; }
    else if (look) api.setLook(look);
  }
  // look = { colors: { bean, bean2, hood, hood2, gold, skin, nose, hair, pant, shoe, frame }, glasses, style: { hat, extra, hold } } (see js/nutoLook.js)
  function setLook(l) { look = l; if (api) api.setLook(l); else if (started) $('guide2d').src = IMG.nuto; }
  return { start, setLook, talk: b => api && api.talk(b), wave: () => api && api.wave(), cheer: () => api && api.cheer(), nod: () => api && api.nod() };
})();

function build3D(canvas){const T=window.THREE;if(!T)return null;let R;try{R=new T.WebGLRenderer({canvas,antialias:false,alpha:true})}catch(e){return null}if(!R.getContext())return null;
 R.setPixelRatio(1);R.setClearColor(0x000000,0);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.1,50);cam.position.set(0,1.32,5.9);cam.lookAt(0,1.1,0);
 scene.add(new T.HemisphereLight(0xfff4ee,0x5a3440,.95));const rim=new T.DirectionalLight(0xff9a8a,.55);rim.position.set(-3,2.5,-3);scene.add(rim);const sun=new T.DirectionalLight(0xffffff,.7);sun.position.set(2.5,4,3.5);scene.add(sun);
 const grad=new T.DataTexture(new Uint8Array([128,128,128,255,178,178,178,255,222,222,222,255,255,255,255,255]),4,1,T.RGBAFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.generateMipmaps=false;grad.needsUpdate=true;
 const M=c=>new T.MeshToonMaterial({color:c,gradientMap:grad}),B=c=>new T.MeshBasicMaterial({color:c}),A=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false});
 const OL=new T.MeshBasicMaterial({color:0x231d2e,side:T.BackSide});
 const MAT={},BAS={},MC=k=>MAT[k]||(MAT[k]=M(C[k])),BC=k=>BAS[k]||(BAS[k]=B(C[k])),glasses=[];
 const root=new T.Group();scene.add(root);
 const mesh=(geo,mat,p,parent,ol,s)=>{const m=new T.Mesh(geo,mat);m.position.set(p[0],p[1],p[2]);if(s)m.scale.set(s[0],s[1],s[2]);(parent||root).add(m);if(ol){const o=new T.Mesh(geo,OL);o.scale.setScalar(ol);m.add(o)}return m};
 const SPH=(r,w=18,h=14)=>new T.SphereGeometry(r,w,h);
 const C={frame:0x231d2e,gold:0xf2b544,cream:0xfff5e6,nose:0xe9b384,skin:0xf7d2ad,hair:0x3b2420,bean:0xe23b3b,bean2:0xa81f2c,pom:0xfff5e6,hood:0xd0343c,hood2:0x8e1c27,pant:0x2c2f3d,shoe:0xfaf7f2,dark:0x231d2e};
 // legs + shoes
 [-1,1].forEach(sd=>{mesh(new T.CylinderGeometry(.13,.12,.44,10),MC('pant'),[sd*.16,.34,0],root,1.08);mesh(SPH(.15,12,10),MC('shoe'),[sd*.17,.1,.07],root,1.1,[1,.62,1.45]);mesh(new T.BoxGeometry(.24,.04,.38),MC('bean2'),[sd*.17,.03,.07])});
 // hoodie body
 mesh(new T.CylinderGeometry(.34,.47,.62,16),MC('hood'),[0,.83,0],root,1.05);
 mesh(new T.TorusGeometry(.45,.055,8,22),MC('hood2'),[0,.53,0]).rotation.x=Math.PI/2;
 mesh(SPH(.36,16,10),MC('hood'),[0,1.1,0],root,1.06,[1.05,.5,.85]);
 mesh(SPH(.3,14,10),MC('hood2'),[0,1.22,-.24],root,1.07,[1.15,.62,.7]);
 [-1,1].forEach(sd=>{mesh(new T.CylinderGeometry(.02,.02,.26,8),MC('gold'),[sd*.08,1.0,.34]);mesh(SPH(.036,8,8),MC('gold'),[sd*.08,.86,.355],root,1.12)});
 mesh(new T.BoxGeometry(.4,.15,.05),MC('hood2'),[0,.72,.41]);mesh(new T.BoxGeometry(.42,.025,.06),MC('gold'),[0,.8,.41]);
 const badge=new T.Group();badge.position.set(-.17,1.02,.36);badge.rotation.set(-.2,-.42,0);root.add(badge);
 mesh(new T.CylinderGeometry(.095,.095,.02,20),MC('gold'),[0,0,0],badge,1.18).rotation.x=Math.PI/2;
 mesh(new T.BoxGeometry(.066,.084,.012),B(C.cream),[0,0,.014],badge);mesh(new T.BoxGeometry(.016,.084,.014),BC('bean2'),[-.025,0,.016],badge);
 // arms
 const arm=sd=>{const g=new T.Group();g.position.set(sd*.42,1.08,0);root.add(g);mesh(new T.CylinderGeometry(.1,.09,.48,10),MC('hood'),[0,-.24,0],g,1.1);mesh(new T.TorusGeometry(.085,.03,6,14),MC('hood2'),[0,-.47,0],g).rotation.x=Math.PI/2;mesh(SPH(.1,10,8),MC('skin'),[0,-.56,0],g,1.1);return g};
 const armR=arm(-1),armL=arm(1);armR.rotation.z=-.12;armL.rotation.set(-1.0,0,-.5);
 // notebook in left hand
 const book=new T.Group();book.position.set(-.02,-.62,.08);armL.add(book);
 mesh(new T.BoxGeometry(.42,.52,.08),MC('gold'),[0,0,0],book,1.06);mesh(new T.BoxGeometry(.38,.48,.06),M(0xfffbea),[.03,0,-.02],book);mesh(new T.BoxGeometry(.24,.07,.012),B(0xffffff),[0,.1,.046],book);
 book.rotation.set(1.0,-.35,.35);
 // head
 const head=new T.Group();head.position.set(0,1.62,0);root.add(head);
 mesh(SPH(.6,32,24),MC('skin'),[0,0,0],head,1.035,[1.05,.95,.98]);
 [-1,1].forEach(sd=>mesh(SPH(.11,10,8),MC('skin'),[sd*.62,-.04,0],head,1.12));
 mesh(new T.SphereGeometry(.64,22,14,0,Math.PI*2,0,Math.PI*.62),MC('hair'),[0,.02,-.05],head,1.03).rotation.x=-.55;
 [-1,1].forEach(sd=>mesh(SPH(.14,10,8),MC('hair'),[sd*.53,.04,.18],head,0,[.6,1.1,.8]));
 [-.22,0,.22].forEach(x=>mesh(SPH(.14,10,8),MC('hair'),[x,.2,.45],head,0,[1.1,.8,.6]));
 // hats (one shown at a time): beanie, cap, or none (a tuft of hair on top)
 const hatB=new T.Group(),hatC=new T.Group(),hatN=new T.Group();head.add(hatB,hatC,hatN);
 mesh(new T.SphereGeometry(.67,32,16,0,Math.PI*2,0,Math.PI/2),MC('bean'),[0,.13,-.02],hatB,1.035,[1.02,1.06,1]).rotation.x=-.1;
 mesh(new T.TorusGeometry(.63,.1,12,40),MC('bean2'),[0,.15,-.01],hatB,1.04).rotation.x=Math.PI/2-.1;
 mesh(new T.TorusGeometry(.632,.038,8,40),MC('cream'),[0,.38,-.045],hatB).rotation.x=Math.PI/2-.1;
 mesh(SPH(.17,12,10),MC('pom'),[0,.86,-.1],hatB,1.08);
 mesh(new T.SphereGeometry(.65,32,16,0,Math.PI*2,0,Math.PI/2),MC('bean'),[0,.12,-.03],hatC,1.035,[1.02,.92,1]).rotation.x=-.12;
 const brim=mesh(new T.CylinderGeometry(.46,.46,.07,24,1,false,-Math.PI/2,Math.PI),MC('bean2'),[0,.16,.34],hatC,1.06,[1,1,1.35]);brim.rotation.x=-.22;
 mesh(new T.TorusGeometry(.645,.03,8,40),MC('gold'),[0,.15,-.02],hatC).rotation.x=Math.PI/2-.12;
 mesh(SPH(.06,10,8),MC('bean2'),[0,.72,-.12],hatC,1.1);
 [[0,.5,0,.32],[-.26,.42,.12,.22],[.26,.42,.12,.22],[0,.42,-.3,.26],[-.12,.56,.2,.18],[.14,.58,.18,.16]].forEach(([x,y,z,r])=>mesh(SPH(r,12,10),MC('hair'),[x,y,z],hatN,1.06,[1.1,.75,1]));
 const tuft=mesh(new T.ConeGeometry(.08,.26,8),MC('hair'),[.05,.78,.12],hatN,1.08);tuft.rotation.z=-.5;
 const eyes=[-1,1].map(sd=>{const e=mesh(SPH(.075,12,10),B(0x1b1830),[sd*.21,-.05,.56],head,0,[.85,1.2,.5]);mesh(SPH(.028,6,6),B(0xffffff),[.025,.03,.065],e);return e});
 [-1,1].forEach(sd=>{glasses.push(mesh(new T.TorusGeometry(.15,.022,6,20),BC('frame'),[sd*.21,-.05,.61],head),mesh(new T.CircleGeometry(.14,16),A(0xcfefff,.22),[sd*.21,-.05,.612],head))});
 glasses.push(mesh(new T.BoxGeometry(.12,.025,.02),BC('frame'),[0,-.03,.62],head));
 [-1,1].forEach(sd=>{mesh(new T.CircleGeometry(.075,14),A(0xff7a8a,.5),[sd*.36,-.2,.47],head).rotation.y=sd*.6});
 const mouth=mesh(SPH(.05,10,8),B(0x8a2632),[0,-.26,.53],head,0,[1.5,.55,.5]);
 mesh(SPH(.035,8,6),MC('nose'),[0,-.14,.585],head);
 // extras: headphones or a scarf
 const phones=new T.Group(),scarf=new T.Group();head.add(phones);root.add(scarf);
 [-1,1].forEach(sd=>{const cup=mesh(new T.CylinderGeometry(.17,.17,.12,18),MC('hood2'),[sd*.66,-.02,0],phones,1.08);cup.rotation.z=Math.PI/2;mesh(new T.CylinderGeometry(.11,.11,.02,16),MC('gold'),[sd*.73,-.02,0],phones).rotation.z=Math.PI/2});
 mesh(new T.TorusGeometry(.7,.045,8,30,Math.PI),MC('dark'),[0,-.02,-.02],phones,0,[1,1.3,1]);
 mesh(new T.TorusGeometry(.32,.11,10,24),MC('gold'),[0,1.15,.03],scarf,1.08,[1.05,1,.9]).rotation.x=Math.PI/2;
 const tail=mesh(new T.BoxGeometry(.15,.36,.07),MC('gold'),[.2,.95,.4],scarf,1.08);tail.rotation.set(-.25,0,.15);
 // a coffee mug, held instead of the notebook
 const mug=new T.Group();mug.position.set(0,-.66,.06);mug.rotation.set(1.0,0,.5);armL.add(mug);
 mesh(new T.CylinderGeometry(.12,.11,.24,16),M(0xfffbea),[0,0,0],mug,1.08);mesh(new T.CylinderGeometry(.123,.123,.06,16),MC('hood'),[0,-.02,0],mug);mesh(new T.CircleGeometry(.1,14),B(0x5a3422),[0,.121,0],mug).rotation.x=-Math.PI/2;mesh(new T.TorusGeometry(.065,.02,6,12),M(0xfffbea),[.13,0,0],mug,1.1);
 hatC.visible=hatN.visible=phones.visible=scarf.visible=mug.visible=false;   // the classic look until setLook says otherwise
 const sh=new T.Mesh(new T.CircleGeometry(.62,24),A(0x3a0d14,.16));sh.rotation.x=-Math.PI/2;sh.position.y=.005;scene.add(sh);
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
 return{talk(b){talk=b;once()},wave(){waveT=1.5},cheer(){cheerT=.9;waveT=.9},nod(){nodT=.5},
  setLook(l){for(const[k,v]of Object.entries(l.colors||{})){if(MAT[k])MAT[k].color.setHex(v);if(BAS[k])BAS[k].color.setHex(v)}glasses.forEach(m=>{m.visible=l.glasses!==false});const st=l.style||{},hat=st.hat||'beanie';hatB.visible=hat==='beanie';hatC.visible=hat==='cap';hatN.visible=hat==='none';phones.visible=st.extra==='headphones';scarf.visible=st.extra==='scarf';book.visible=(st.hold||'book')==='book';mug.visible=st.hold==='mug';once()}}}
