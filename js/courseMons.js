// Mons: one original 3D companion per course. Shown above the login course picker and, as the
// trainee's buddy, beside Nuto (js/buddyMon.js). Built from Three.js primitives like the 3D Nuto (toon shading, dark outlines, rendered at low
// resolution for a pixel look). Original designs for Nutes Kartel.
import { RM } from './utils.js';

// Course → mon. Courses not listed here get one by position.
const BY_COURSE = { 'btech-cse': 'zappit', 'btech-ai': 'wispo', bba: 'sproutling', llb: 'emberkit', bca: 'shellby', 'mass-comm': 'ribbit' };
const ORDER = ['zappit', 'wispo', 'sproutling', 'emberkit', 'shellby', 'ribbit'];
export const MONS = {
  zappit: { name: 'Zappit', type: 'Electric', no: 1, icon: "<svg viewBox='0 0 24 24'><polygon points='13,2 4,14 11,14 9,22 20,9 13,9'/></svg>", color: '#f2b705', dex: 'Stores static in its fluffy tail and sparks when it solves a problem.' },
  wispo: { name: 'Wispo', type: 'Ghost', no: 2, icon: "<svg viewBox='0 0 24 24'><path d='M12 3a7 7 0 0 0-7 7v10l2.3-1.8L9.7 20 12 18.2l2.3 1.8 2.4-1.8L19 20V10a7 7 0 0 0-7-7z'/><circle cx='9.5' cy='10' r='1.3' class='k'/><circle cx='14.5' cy='10' r='1.3' class='k'/></svg>", color: '#7b5cd6', dex: 'Drifts through libraries at night, reading over students’ shoulders.' },
  sproutling: { name: 'Sproutling', type: 'Plant', no: 3, icon: "<svg viewBox='0 0 24 24'><path d='M12 21V11' fill='none'/><path d='M12 13C12 8 8.5 5.5 4 5.5c0 4.5 3.5 7.5 8 7.5z'/><path d='M12 11c0-4.5 3-7 8-7 0 4.5-3 7-8 7z'/></svg>", color: '#2fa35f', dex: 'Its leaves grow a little every time it learns something new.' },
  emberkit: { name: 'Emberkit', type: 'Fire', no: 4, icon: "<svg viewBox='0 0 24 24'><path d='M12 2c1.2 4 5.5 6 5.5 11.5a5.5 5.5 0 0 1-11 0c0-3 2-4.5 2-7.5 2 1 3.2 3 3.2 5.2 1.3-2.2 1.3-5.2.3-9.2z'/></svg>", color: '#ef5a24', dex: 'Its ear tips glow brighter the longer its study streak runs.' },
  shellby: { name: 'Shellby', type: 'Water', no: 5, icon: "<svg viewBox='0 0 24 24'><path d='M12 3C9 8 6 11 6 15a6 6 0 0 0 12 0c0-4-3-7-6-12z'/></svg>", color: '#2483d6', dex: 'Slow but steady: it never forgets anything it has read twice.' },
  ribbit: { name: 'Ribbit', type: 'Swamp', no: 6, icon: "<svg viewBox='0 0 24 24'><ellipse cx='12' cy='15' rx='8.5' ry='5.5'/><circle cx='8' cy='8.5' r='3'/><circle cx='16' cy='8.5' r='3'/><circle cx='8' cy='8.5' r='1.2' class='k'/><circle cx='16' cy='8.5' r='1.2' class='k'/></svg>", color: '#5b8f2e', dex: 'Croaks the right answer just before the bell rings.' },
};
export const MON_KEYS = Object.keys(MONS);
export const monFor = (courseId, index = 0) => BY_COURSE[courseId] || ORDER[index % ORDER.length];

export function initCourseMons(canvas, { face = .25 } = {}) {   // face: resting turn (radians), + looks to its left
  const T = window.THREE; if (!T || !canvas) return null;
  let R; try { R = new T.WebGLRenderer({ canvas, antialias: false, alpha: true }); } catch (e) { return null; }
  if (!R.getContext()) return null;
  R.setPixelRatio(1); R.setClearColor(0x000000, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 50);
  cam.position.set(0, 1.15, 4.5); cam.lookAt(0, .74, 0);
  scene.add(new T.HemisphereLight(0xfff4ee, 0x45405a, .95));
  const sun = new T.DirectionalLight(0xffffff, .75); sun.position.set(2.5, 4, 3.5); scene.add(sun);
  const rim = new T.DirectionalLight(0xbfe4ff, .4); rim.position.set(-3, 2, -3); scene.add(rim);
  const grad = new T.DataTexture(new Uint8Array([128, 128, 128, 255, 178, 178, 178, 255, 222, 222, 222, 255, 255, 255, 255, 255]), 4, 1, T.RGBAFormat);
  grad.minFilter = grad.magFilter = T.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
  const M = (c, o) => new T.MeshToonMaterial(o ? { color: c, gradientMap: grad, transparent: true, opacity: o } : { color: c, gradientMap: grad });
  const B = c => new T.MeshBasicMaterial({ color: c });
  const GLOW = (c, o = .9) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const OL = new T.MeshBasicMaterial({ color: 0x231d2e, side: T.BackSide });
  const SPH = (r, w = 18, h = 14) => new T.SphereGeometry(r, w, h);
  // mesh(parent, geometry, material, position, scale?, outline?)
  const mesh = (parent, geo, mat, p, s, ol = 1.08) => {
    const m = new T.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); if (s) m.scale.set(s[0], s[1], s[2]); parent.add(m);
    if (ol) { const o = new T.Mesh(geo, OL); o.scale.setScalar(ol); m.add(o); }
    return m;
  };
  // big glossy eyes: dark ball with a white glint; returns the eyes for blinking
  const eyes = (g, x, y, z, r = .085, sy = 1.25) => [-1, 1].map(sd => {
    const e = mesh(g, SPH(r, 12, 10), B(0x1b1830), [sd * x, y, z], [.9, sy, .55], 0);
    mesh(e, SPH(r * .35, 8, 6), B(0xffffff), [.3 * r * 3, .35 * r * 3, .6 * r * 3], null, 0);
    return e;
  });
  const smile = (g, y, z, w = .09) => { const m = mesh(g, new T.TorusGeometry(w, .016, 6, 14, Math.PI), B(0x2b1a22), [0, y, z], null, 0); m.rotation.z = Math.PI; return m; };

  // ---------- the six mons (each returns { g, tick(t), blinkers }) ----------
  const build = {
    // Electric hamster: round and fluffy, cream belly, two crackling antenna whiskers.
    zappit() {
      const g = new T.Group(), Y = 0xffd23f, D = 0xd3a21c, C = 0xfff1c2, S = 0x6fe3ff;
      mesh(g, SPH(.56), M(Y), [0, .58, 0], [1, .95, .92]);
      mesh(g, SPH(.4), M(C), [0, .5, .26], [1, 1, .5], 0);
      [-1, 1].forEach(sd => { const e = mesh(g, SPH(.15), M(Y), [sd * .33, 1.04, -.04], [1, 1, .6]); mesh(e, SPH(.09), M(C), [0, 0, .06], [1, 1, .5], 0); });
      const ey = eyes(g, .19, .72, .46); smile(g, .58, .5, .06);
      mesh(g, SPH(.03, 8, 6), B(0x3a2a20), [0, .64, .52], null, 0);
      const tips = [-1, 1].map(sd => {
        const st = mesh(g, new T.CylinderGeometry(.014, .014, .42, 6), B(0x3a2a20), [sd * .12, 1.28, .14], null, 0); st.rotation.z = -sd * .35; st.rotation.x = .25;
        return mesh(g, SPH(.065, 10, 8), GLOW(S), [sd * .2, 1.49, .2], null, 0);
      });
      [-1, 1].forEach(sd => { mesh(g, SPH(.13), M(D), [sd * .23, .08, .2], [1, .55, 1.3]); mesh(g, SPH(.085), M(Y), [sd * .32, .48, .38]); });
      mesh(g, SPH(.15), M(C), [0, .38, -.55]);
      return { g, blinkers: ey, tick(t) { tips.forEach((m, i) => { const k = .75 + .5 * Math.abs(Math.sin(t * 9 + i * 2)); m.scale.setScalar(k); m.material.opacity = .55 + .45 * k / 1.25; }); } };
    },
    // Lantern ghost: a translucent purple wisp with a lantern loop on top and a flame inside.
    wispo() {
      const g = new T.Group(), P = 0x8a5ad6, L = 0xc9a8ff;
      const flame = mesh(g, new T.ConeGeometry(.12, .34, 10), GLOW(0xffb347, .95), [0, .86, 0], null, 0);
      const core = mesh(g, SPH(.1, 10, 8), GLOW(0xfff1a8, .95), [0, .76, 0], null, 0);
      mesh(g, SPH(.56), M(P, .78), [0, .92, 0], [1, 1.04, .98]);
      const tail = mesh(g, new T.ConeGeometry(.36, .75, 14), M(P, .78), [0, .38, -.08], null); tail.rotation.x = Math.PI + .25;
      mesh(g, SPH(.12), M(L, .9), [.1, .06, -.24], null);
      mesh(g, new T.TorusGeometry(.14, .035, 8, 18), M(0xb8862b), [0, 1.55, 0]);
      const ey = eyes(g, .19, 1.0, .48, .09, 1.45); smile(g, .8, .53, .07);
      [-1, 1].forEach(sd => { const a = mesh(g, SPH(.13), M(P, .85), [sd * .55, .82, .1], [.55, 1, .55]); a.rotation.z = sd * .6; });
      return { g, blinkers: ey, float: true, tick(t) { const k = 1 + .18 * Math.sin(t * 13) + .1 * Math.sin(t * 7); flame.scale.set(1, k, 1); core.scale.setScalar(.9 + .15 * Math.sin(t * 11)); } };
    },
    // Seed-pod sprout: striped round pod, two leaf ears and a flower bud that opens when picked.
    sproutling() {
      const g = new T.Group(), G = 0x5cbf6b, D = 0x2f8a46, LF = 0x8fdc7a;
      const body = mesh(g, SPH(.58), M(G), [0, .58, 0], [1, .92, 1]);
      [0, Math.PI / 4, 3 * Math.PI / 4].forEach(a => { const r = mesh(body, new T.TorusGeometry(.585, .022, 6, 28), B(D), [0, 0, 0], null, 0); r.rotation.y = a; });   // stripes curve round the sides, clear of the face
      [-1, 1].forEach(sd => { const l = mesh(g, SPH(.22), M(LF), [sd * .32, 1.1, 0], [.45, 1.1, .2]); l.rotation.z = -sd * .55; });
      mesh(g, new T.CylinderGeometry(.025, .025, .22, 6), B(D), [0, 1.15, 0], null, 0);
      const bud = new T.Group(); bud.position.set(0, 1.28, 0); g.add(bud);
      const petals = [0, 1, 2, 3, 4].map(k => { const p = new T.Group(); p.rotation.y = k * Math.PI * 2 / 5; bud.add(p); mesh(p, SPH(.09, 10, 8), M(0xff8fb1), [0, .07, .05], [.7, 1.2, .35], 1.08); return p; });
      mesh(bud, SPH(.06, 10, 8), B(0xffd23f), [0, .04, 0], null, 0);
      const ey = eyes(g, .2, .64, .57); smile(g, .5, .58, .07);
      [-1, 1].forEach(sd => mesh(g, SPH(.13), M(D), [sd * .24, .08, .16], [1, .55, 1.25]));
      let open = 0;
      return { g, blinkers: ey, onPick() { open = 1.6; }, tick(t, dt) { open = Math.max(0, open - dt * .6); const a = .15 + Math.min(1, open) * 1.05 + .05 * Math.sin(t * 2); petals.forEach(p => { p.children[0].rotation.x = a; }); } };
    },
    // Fire sprite: stands on two legs, with two short horns, flame tufts on its wrists,
    // flames down its back and a curling tail that burns along its whole length.
    emberkit() {
      const g = new T.Group(), R = 0xe8562a, D = 0xa8321a, C = 0xffd7a0;
      [-1, 1].forEach(sd => { mesh(g, new T.CylinderGeometry(.11, .1, .42, 10), M(D), [sd * .17, .22, 0]); mesh(g, SPH(.13), M(D), [sd * .18, .04, .07], [1, .5, 1.35]); });
      mesh(g, SPH(.42), M(R), [0, .72, 0], [1, 1.05, .85]);
      mesh(g, SPH(.3), M(C), [0, .68, .2], [1, 1.1, .55], 0);
      mesh(g, SPH(.38), M(R), [0, 1.27, .04]);
      mesh(g, SPH(.17), M(C), [0, 1.18, .32], [1.1, .78, .9]);
      const ey = eyes(g, .15, 1.34, .36, .08); smile(g, 1.13, .46, .06);
      const arms = [-1, 1].map(sd => {
        const a = new T.Group(); a.position.set(sd * .4, .92, .04); g.add(a);
        mesh(a, new T.CylinderGeometry(.08, .07, .36, 8), M(R), [0, -.16, 0]);
        mesh(a, SPH(.085), M(C), [0, -.35, 0]);
        a.userData.flame = mesh(a, new T.ConeGeometry(.075, .26, 8), GLOW(0xffb347), [0, -.22, .07], null, 0);   // flame rising from the fist
        a.rotation.z = sd * .35; return a;
      });
      // two short horns instead of head flames
      [-1, 1].forEach(sd => { const h = mesh(g, new T.ConeGeometry(.06, .2, 8), M(C), [sd * .2, 1.6, -.04]); h.rotation.z = -sd * .35; });
      // tail: four tapering segments curling up behind, burning along its whole length
      const tailG = new T.Group(); tailG.position.set(.2, .46, -.26); g.add(tailG);
      const fire = [];
      [[0, 0, 0, .14], [.17, .04, -.1, .12], [.32, .16, -.13, .1], [.44, .34, -.12, .085]].forEach(([x, y, z, r], i) => {
        mesh(tailG, SPH(r), M(i % 2 ? D : R), [x, y, z]);
        const k = .7 + i * .25;
        fire.push(mesh(tailG, new T.ConeGeometry(.08 * k, .3 * k, 8), GLOW(0xff7a1a), [x, y + r + .1 * k, z], null, 0));
        fire.push(mesh(tailG, new T.ConeGeometry(.04 * k, .18 * k, 8), GLOW(0xffe066), [x, y + r + .07 * k, z + .02], null, 0));
      });
      const back = [[0, 1.02, -.36, 1.2], [0, .8, -.4, 1]].map(([x, y, z, k]) => { const f = mesh(g, new T.ConeGeometry(.09 * k, .3 * k, 8), GLOW(0xff7a1a), [x, y, z], null, 0); f.rotation.x = -.5; return f; });
      const spots = [[0, .62, -.42], [.24, .82, -.18], [-.24, .82, -.18]].map(p => mesh(g, SPH(.045, 8, 6), GLOW(0xffd23f), p, null, 0));
      const all = [...fire, ...back, ...arms.map(a => a.userData.flame)];
      return { g, blinkers: ey, tick(t) {
        all.forEach((f, i) => { f.scale.set(1, 1 + .28 * Math.sin(t * 11 + i * 1.7), 1); });
        spots.forEach((s, i) => { s.material.opacity = .55 + .45 * Math.abs(Math.sin(t * 3 + i)); });
        arms.forEach((a, i) => { a.rotation.x = .25 * Math.sin(t * 2.6 + i * Math.PI); });
        tailG.rotation.y = .2 * Math.sin(t * 2.2);
      } };
    },
    // Sea turtle: four flippers, a domed shell with pale plates and a rim, and a head that peeks out.
    shellby() {
      const g = new T.Group(), SH = 0x2a9d8f, PL = 0x7fd6c2, SK = 0x8ee0d0, BE = 0xf4e3a1;
      mesh(g, SPH(.58), M(BE), [0, .28, 0], [.98, .26, 1.12], 0);
      const shell = mesh(g, new T.SphereGeometry(.6, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(SH), [0, .3, 0], [1, .9, 1.15]);
      const rim = mesh(g, new T.TorusGeometry(.6, .055, 8, 30), M(PL), [0, .31, 0], [1, 1.15, 1], 0); rim.rotation.x = Math.PI / 2;
      [[0, .82, 0, .2], [.3, .7, .26, .14], [-.3, .7, .26, .14], [.3, .7, -.3, .14], [-.3, .7, -.3, .14], [0, .72, .44, .13], [0, .72, -.47, .13]].forEach(([x, y, z, r]) => mesh(shell, SPH(r, 6, 4), M(PL), [x, (y - .3) / .9, z / 1.15], [1, .32, 1], 0));
      const head = new T.Group(); head.position.set(0, .42, .72); g.add(head);
      mesh(head, SPH(.25), M(SK), [0, .06, .06], [1, .95, 1.1]);
      const ey = [-1, 1].map(sd => { const e = mesh(head, SPH(.065, 10, 8), B(0x1b1830), [sd * .11, .12, .28], [.9, 1.25, .55], 0); mesh(e, SPH(.022, 6, 6), B(0xffffff), [.02, .025, .035], null, 0); return e; });
      const sm = mesh(head, new T.TorusGeometry(.06, .014, 6, 12, Math.PI), B(0x1d5a52), [0, .01, .32], null, 0); sm.rotation.z = Math.PI;
      const flips = [[.5, .45, -.5], [-.5, .45, .5], [.45, -.45, -.3], [-.45, -.45, .3]].map(([x, z, r]) => { const f = mesh(g, SPH(.2), M(SK), [x, .14, z], [1.25, .3, .65]); f.rotation.y = r; return f; });
      const tail = mesh(g, new T.ConeGeometry(.07, .2, 8), M(SK), [0, .2, -.78]); tail.rotation.x = -Math.PI / 2;
      return { g, blinkers: ey, tick(t) {
        head.position.z = .72 + .05 * Math.sin(t * 1.6);
        flips.forEach((f, i) => { f.rotation.z = .25 * Math.sin(t * 3 + i * 1.6); });
        tail.rotation.y = .4 * Math.sin(t * 4);
      } };
    },
    // Tree frog: wide teal frog with big eyes on top, round toe pads, a leaf hat and a puffing throat.
    ribbit() {
      const g = new T.Group(), Tl = 0x2ec4b6, Bel = 0xd6fff4, Pad = 0x7ee8d6;
      mesh(g, SPH(.55), M(Tl), [0, .46, 0], [1.18, .74, 1]);
      const throat = mesh(g, SPH(.25), M(Bel), [0, .36, .42], [1, .7, .6], 0);
      const ey = [-1, 1].map(sd => { const b = mesh(g, SPH(.19), M(Tl), [sd * .3, .9, .2]); const e = mesh(b, SPH(.12, 12, 10), B(0x1b1830), [0, .02, .12], [.9, 1.1, .6], 0); mesh(e, SPH(.04, 8, 6), B(0xffffff), [.04, .04, .07], null, 0); return e; });
      const m = mesh(g, new T.TorusGeometry(.3, .018, 6, 20, Math.PI), B(0x1d5a52), [0, .58, .49], null, 0); m.rotation.z = Math.PI;
      [-1, 1].forEach(sd => { mesh(g, SPH(.22), M(Tl), [sd * .48, .22, -.12], [.6, .5, 1]); mesh(g, SPH(.07, 10, 8), M(Pad), [sd * .55, .04, .32]); mesh(g, SPH(.07, 10, 8), M(Pad), [sd * .25, .04, .46]); });
      const hat = mesh(g, SPH(.32), M(0x5cbf6b), [0, 1.08, -.02], [1.15, .14, 1]); hat.rotation.x = -.2; hat.rotation.z = .12;
      mesh(g, new T.CylinderGeometry(.02, .02, .16, 6), B(0x2f8a46), [0, 1.18, -.02], null, 0);
      return { g, blinkers: ey, tick(t) { const k = 1 + .22 * Math.max(0, Math.sin(t * 3.2)); throat.scale.set(k, .7 * k, .6 * k); } };
    },
  };

  const made = {};
  let cur = null, curKey = '', hopT = 0, t = 0, last = performance.now(), blinkAt = 2, blinkT = 0, raf = 0;
  const shadow = new T.Mesh(new T.CircleGeometry(.62, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .18 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .005; scene.add(shadow);

  function step(dt) {
    t += dt; if (!cur) return;
    const g = cur.g;
    let y = RM ? 0 : (cur.float ? .18 + .1 * Math.sin(t * 2.2) : Math.abs(Math.sin(t * 2.4)) * .04);
    if (hopT > 0) { hopT = Math.max(0, hopT - dt); const k = 1 - hopT / .75; y += Math.sin(k * Math.PI) * .45; g.rotation.y = face + k * Math.PI * 2; if (!hopT) g.rotation.y = face; }   // one full spin, ending facing front
    else g.rotation.y += ((RM ? face : face + Math.sin(t * .8) * .15) - g.rotation.y) * .08;
    g.position.y = y;
    shadow.scale.setScalar(1 - Math.min(.4, y * .6));
    if (t > blinkAt) { blinkT = .13; blinkAt = t + 2 + Math.random() * 3; }
    if (blinkT > 0) blinkT -= dt;
    (cur.blinkers || []).forEach(e => { e.scale.y = blinkT > 0 ? .15 : (e.userData.sy ??= e.scale.y); });
    cur.tick && cur.tick(t, dt);
  }
  const draw = () => R.render(scene, cam);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (document.hidden || canvas.closest('[hidden]') || !canvas.offsetParent) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); draw();
  }
  const ro = new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; R.setSize(Math.max(48, Math.round(w / 1.7)), Math.max(48, Math.round(h / 1.7)), false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); });
  ro.observe(canvas);
  if (!RM) raf = requestAnimationFrame(frame);

  return {
    // Show a mon (by key). pick = true makes it hop in.
    show(key, pick = false) {
      if (!build[key]) return;
      if (key !== curKey) {
        if (cur) scene.remove(cur.g);
        cur = made[key] ||= build[key](); curKey = key; scene.add(cur.g); cur.g.rotation.y = face;
      }
      if (pick && !RM) { hopT = .75; cur.onPick && cur.onPick(); }
      if (RM) { step(0); draw(); }
    },
  };
}
