import * as T from '../vendor/three.module.min.js';
import { shoe } from './shoe.js';
import { DROPS } from './archive.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

/* Archive: plain page content, independent of the 3D */
{
  const wall = $('#wall'), fams = ['All', 'M1', 'Vault', 'Formula', 'Koyri', 'Foams', 'HKE', 'ARW'], fam = n => /HKE/.test(n) ? 'HKE' : n.split(' ')[0];
  wall.innerHTML = DROPS.map(([d, n], i) => `<li data-f="${fam(n)}"><img src="media/archive/${String(i).padStart(2, '0')}.webp" width="560" height="400" alt="" loading="lazy"><b>${n}</b><span>${d}</span></li>`).join('');
  $('#fams').innerHTML = fams.map((f, i) => `<button type="button" aria-pressed="${!i}">${f}</button>`).join('');
  $('#fams').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', e.currentTarget).forEach(x => x.setAttribute('aria-pressed', x === b)); let n = 0; $$('li', wall).forEach(l => { l.hidden = b.textContent !== 'All' && l.dataset.f !== b.textContent; n += !l.hidden; }); $('#count').textContent = `${n} ${n === 1 ? 'shoe' : 'shoes'}`; measure(); });
  $('#count').textContent = `${DROPS.length} shoes`;
}

/* The six pairs that exist in 3D. Names, prices and copy are from notwoways.com. */
const LOOKS = [
  { id: 'syzygy', name: 'M1 Syzygy', price: '£130', line: 'Yin meets yang. Some like white sneakers, others like black. This is both.', url: 'syzygy-2', bg: '--orange' },
  { id: 'blueprint', name: 'Vault Blueprint', price: '£120', line: 'Rich blue suede and layered panels, from the brand’s London roots.', url: 'vault-blueprint', bg: '--pink' },
  { id: 'mokka', name: 'M1 Mokka', price: '£130', line: 'From a spill to a drop. It began with a mocha in the footwell.', url: 'mokka', bg: '--mint' },
  { id: 'koyri', name: 'Koyri Exuberance', price: '£60', line: 'Koyri is Surinamese for going for a walk. Made to be worn.', url: 'koyri', bg: '--yellow' },
  { id: 'barely', name: 'SX Barely Blue', price: '£120', line: 'Thick-cut suede, spacer mesh and reflective 3M along the panels.', url: 'sx-barely-blue', bg: '--orange' },
  { id: 'stone', name: 'Vault TL Stone', price: '£140', line: 'Soft stone greys, with the pull tab taken off for a cleaner heel.', url: 'vault-stone', bg: '--mint' }];
const WALK = [0, 1, 2, 3, 4], SURF = ['--orange', '--pink', '--mint', '--yellow'];

/* Layout and scroll */
let W, H, S = {}, sy = 0, ty = 0, build = () => {};
function measure() { W = innerWidth; H = $('#gl').clientHeight || innerHeight; const vh = innerHeight; for (const e of $$('.stage')) { const r = e.getBoundingClientRect(); S[e.id] = { t: r.top + scrollY, h: r.height, vh, e }; } }
const P = id => clamp((sy - S[id].t) / (S[id].h - S[id].vh)), seen = id => sy + S[id].vh > S[id].t && sy < S[id].t + S[id].h;

const canvas = $('#gl'); let gl;
try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { document.documentElement.classList.add('nogl'); }
measure(); addEventListener('resize', () => { measure(); if (gl) build(); });
if (gl) start();

async function start() {
  gl.outputColorSpace = T.LinearSRGBColorSpace;
  let dpr = Math.min(devicePixelRatio, W < 700 ? 2 : 1.75);
  const C = n => { const c = new T.Color; c.setStyle(css(n), T.LinearSRGBColorSpace); return c; };
  const col = Object.fromEntries(['--orange', '--pink', '--mint', '--yellow', '--wall', '--paper'].map(k => [k, C(k)]));
  const scene = new T.Scene, cam = new T.PerspectiveCamera(28, 1, .1, 60), room = new T.Group; scene.add(room);
  const D0 = -1.9, D1 = 1.1; let ZS = 1, RW, RH, stations = [], first = [];

  /* Room: four painted surfaces and a back wall */
  const wallMat = (c, s) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { c: { value: c }, sz: { value: s }, t: { value: null }, k: { value: 0 }, sh: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec2 u;uniform vec3 c;uniform vec2 sz;uniform sampler2D t;uniform float k,sh;void main(){vec2 p=u*sz,q=min(p,sz-p);float a=mix(.80,1.,smoothstep(0.,.75,q.x))*mix(.80,1.,smoothstep(0.,.75,q.y));vec3 o=c*mix(1.,a,.75)*sh;if(k>0.){float m=texture2D(t,u).a*k;o=mix(o,vec3(.065),m);}gl_FragColor=vec4(o,1.);}` });
  const planes = SURF.map(k => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), wallMat(col[k], new T.Vector2)); room.add(m); return m; });
  const back = new T.Mesh(new T.PlaneGeometry(1, 1), wallMat(col['--wall'], new T.Vector2)); room.add(back);
  const poster = document.createElement('canvas'), ptex = new T.CanvasTexture(poster); ptex.colorSpace = T.NoColorSpace; ptex.anisotropy = 8; back.material.uniforms.t.value = ptex;
  function paint() { const w = poster.width = 1600, h = poster.height = Math.min(2400, Math.round(1600 * RH / RW)), g = poster.getContext('2d'), m = w * .035, L = ['NO', 'TWO', 'WAYS'], gap = h * .035, lh = (h * (RH > RW ? .74 : 1) - m * 2 - gap * 2) / 3; g.textBaseline = 'alphabetic';
    L.forEach((s, i) => { const fs = lh / .70, want = w - m * 2; let best = 'normal', bw = 0; for (const f of ['ultra-condensed', 'condensed', 'normal', 'expanded', 'ultra-expanded']) { g.fontStretch = f; g.font = `900 ${fs}px Anybody`; const x = g.measureText(s).width; if (!bw || Math.abs(x - want) < Math.abs(bw - want)) { bw = x; best = f; } }
      g.fontStretch = best; g.font = `900 ${fs}px Anybody`; const M = g.measureText(s), tw = M.actualBoundingBoxRight + M.actualBoundingBoxLeft; g.save(); g.translate(m + M.actualBoundingBoxLeft * want / tw, m + lh * (i + 1) + gap * i); g.scale(want / tw, lh / M.actualBoundingBoxAscent); g.fillText(s, 0, 0); g.restore(); }); ptex.dispose(); ptex.needsUpdate = true; }

  build = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; gl.setPixelRatio(dpr); gl.setSize(W, H, false); const a = W / H; cam.aspect = a; cam.updateProjectionMatrix();
    RH = Math.max(2.95, 1.95 / a); RW = RH * a; ZS = a < .8 ? 1 : 1.24; const len = D1 + 3 - D0, zc = (D1 + 3 + D0) / 2;
    [[0, -RH / 2, 0], [RW / 2, 0, 1], [0, RH / 2, 0], [-RW / 2, 0, 1]].forEach(([x, y, v], i) => { const m = planes[i], w = v ? RH : RW; m.position.set(x, y, zc); m.scale.set(w, len, 1); m.rotation.set(0, 0, 0); if (v) { m.rotation.order = 'ZYX'; m.rotation.set(Math.PI / 2, 0, Math.PI / 2); } else m.rotation.x = Math.PI / 2; m.material.uniforms.sz.value.set(w, len); });
    back.position.z = D0; back.scale.set(RW, RH, 1); back.material.uniforms.sz.value.set(RW, RH); paint();
    // where each footstep lands: across the floor, up the wall, along the ceiling, down the other wall, back to the floor
    stations = []; first = []; const e = .6 * ZS;
    WALK.forEach((look, s) => { const k = s % 4, L = k % 2 ? RH : RW, a0 = s === 0 ? Math.max(e, L * .28) : e, a1 = s === 4 ? Math.max(e + .5, L * .52) : L - e, n = Math.max(2, Math.round((a1 - a0) / .7) + 1); first[s] = stations.length;
      for (let i = 0; i < n; i++) { const d = mix(a0, a1, i / (n - 1)) - L / 2, x = [d, RW / 2, -d, -RW / 2][k], y = [-RH / 2, d, RH / 2, -d][k]; stations.push({ x, y, a: s * Math.PI / 2, look }); } }); first.push(stations.length);
  };
  const LV = [new T.Color(), new T.Color()];

  /* Shadows */
  const shMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;varying vec2 u;uniform float o;void main(){float d=length(u*vec2(1.,1.)),s=smoothstep(1.,.15,d),t=smoothstep(.72,.45,length(u*vec2(1.02,1.35)));gl_FragColor=vec4(vec3(.03),(s*.34+t*.36)*o);}' });
  const feet = [0, 1].map(() => { const g = new T.Group, sh = new T.Mesh(new T.PlaneGeometry(1.5, .82), shMat()), sg = new T.Group; sh.rotation.x = -Math.PI / 2; sh.position.y = .004; sh.renderOrder = 1; sg.add(sh); scene.add(g, sg); return { g, sg, sh, m: {} }; });
  const solo = new T.Group; scene.add(solo); const soloM = {}, soloSh = new T.Mesh(new T.PlaneGeometry(1.7, .95), shMat()); soloSh.rotation.x = -Math.PI / 2; scene.add(soloSh);
  const have = {};
  async function get(id) { const m = await shoe(id); have[id] = m; feet.forEach((f, i) => { const k = new T.Group, c = new T.Mesh(m.geometry, m.material); c.scale.z = i ? 1 : -1; k.add(c); k.visible = false; f.g.add(k); f.m[id] = k; }); const c = new T.Mesh(m.geometry, m.material), k = new T.Group; c.position.y = -m.userData.h / 2; k.add(c); k.visible = false; scene.add(k); soloM[id] = k; }

  /* Pointer: drag spins the shoe in the opening and in the line-up */
  let drag = 0, vel = 0, down = null, px = 0, py = 0, mx = 0, my = 0, pick = 1, at = 1; const vault = ['blueprint'];
  for (const e of $$('[data-drag]')) { e.addEventListener('pointerdown', v => { if (v.target.closest('a,button')) return; down = v.clientX; e.setPointerCapture(v.pointerId); e.classList.add('grab'); }); e.addEventListener('pointermove', v => { if (down === null) return; vel = (v.clientX - down) * .011; drag += vel; down = v.clientX; }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { down = null; e.classList.remove('grab'); }); }
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });

  /* Line-up controls */
  const tabs = $('#tabs'); tabs.innerHTML = LOOKS.map((l, i) => `<button type="button" data-i="${i}">${l.name}</button>`).join('');
  function choose(i) { pick = (i + LOOKS.length) % LOOKS.length; drag = 0; vel = 0; const l = LOOKS[pick]; $('#p-name').textContent = l.name; $('#p-line').textContent = l.line; $('#p-price').textContent = l.price; const a = $('#p-link'); a.href = 'https://www.notwoways.com/products/' + l.url; a.textContent = 'See it at notwoways'; a.setAttribute('aria-label', `See it at notwoways: ${l.name}`); $$('button', tabs).forEach((b, k) => { b.setAttribute('aria-pressed', k === pick); if (k === pick) tabs.scrollTo({ left: b.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' }); }); }
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.i); }); $('#prev').onclick = () => choose(pick - 1); $('#next').onclick = () => choose(pick + 1); choose(1);

  const caps = $$('.cap'), notes = $$('.note'), hero = $('.hero'); let last = performance.now(), slow = 0, t = 0;
  const show = (e, o) => { e.style.opacity = o.toFixed(3); e.classList.toggle('on', o > .5); e.inert = o < .5; };
  const from = (x, y, a, z = 0) => ({ x, y, a, z });
  const V = new T.Vector3, bg = new T.Color, up = new T.Vector3(0, 1, 0);

  function footPose(i, u) { // where foot i is at step u
    const n = stations.length, k = Math.floor(u), f = u - k; const own = j => stations[clamp(j, 0, n - 1)];
    // station j belongs to foot j%2; between steps k and k+1 the foot that stood on k-1 swings to k+1
    if (k % 2 === i) { const s = own(k); return { ...s, lift: 0, pitch: 0, roll: 0, look: s.look }; }
    const A = own(k - 1 < 0 ? k + 1 : k - 1), B = own(k + 1), e = ss(.04, .96, f), turn = B.a !== A.a, l = Math.sin(Math.PI * e), nx = -Math.sin(mix(A.a, B.a, .5)), ny = Math.cos(mix(A.a, B.a, .5)), up = turn ? .62 : .2;
    return { x: mix(A.x, B.x, e) + nx * l * up, y: mix(A.y, B.y, e) + ny * l * up, a: mix(A.a, B.a, e), lift: l, pitch: -.5 * Math.sin(2 * Math.PI * e) * (turn ? .5 : 1), roll: turn ? Math.PI * 2 * ss(.12, .88, f) : 0, look: f < .5 ? A.look : B.look, turn };
  }

  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; ty = scrollY; sy = still || Math.abs(ty - sy) > innerHeight * 1.1 ? ty : sy + (ty - sy) * (1 - Math.exp(-dt * 9)); if (!still) t += dt;
    if (down === null) { drag += vel; vel *= Math.exp(-dt * 4); }
    px += (mx - px) * .06; py += (my - py) * .06; if (still) px = py = 0;
    const inWalk = seen('walk') && sy < S.walk.t + S.walk.h - 2, inTurn = seen('turn'), inLine = seen('line'); canvas.style.visibility = inWalk || inTurn || inLine ? 'visible' : 'hidden';
    if (!inWalk && !inTurn && !inLine) return;
    const portrait = W / H < .8; for (const f of feet) { f.g.visible = false; f.sg.visible = false; } room.visible = false; soloSh.visible = false; for (const k in soloM) soloM[k].visible = false; cam.up.copy(up);

    if (inWalk && !(inTurn && sy > S.turn.t - S.turn.vh * .5)) { // ---- the walk
      const p = P('walk'), h = 1 - ss(.0, .085, p), w = clamp((p - .085) / .875); room.visible = true;
      const seg = Math.min(4, Math.floor(w * 4.6)), q = clamp((w * 4.6 - seg) / (seg === 4 ? .6 : 1)), u = Math.min(stations.length - 1.0001, mix(first[seg], first[seg + 1] - (seg === 4 ? 1 : 0), q));
      back.material.uniforms.k.value = 1 - ss(.045, .1, p);
      const hz = portrait ? 1.5 : 2.1, poses = [0, 1].map(i => footPose(i, u)); let fx = 0, fy = 0;
      poses.forEach((o, i) => { const f = feet[i], z = i ? .3 : -.3, g = f.g; fx += o.x / 2; fy += o.y / 2; const kz = i ? 1 : -1;
        const id = LOOKS[o.look].id, m = f.m[id] || f.m.syzygy; for (const k in f.m) f.m[k].visible = f.m[k] === m; g.visible = f.sg.visible = !!m; if (!m) return;
        // opening: the pair hangs in the middle of the room, then drops on to the floor
        const bob = Math.sin(t * .9 + i * 2) * .03 * h, H0 = (i ? from(portrait ? -.02 : -.2, portrait ? -.06 : -.42, .08, hz) : from(portrait ? .1 : 1.3, portrait ? .5 : .3, -.16, hz - .95));
        g.position.set(mix(o.x, H0.x, h), mix(o.y, H0.y - .2, h) + bob + Math.sin(Math.PI * h) * .25, mix(z, H0.z, h)); g.rotation.set(0, 0, 0); g.rotation.order = 'ZYX'; g.rotation.z = mix(o.a + o.pitch, H0.a, h); g.rotation.x = o.roll * kz + mix(0, i ? .2 : .16, h); g.rotation.y = mix(-.05 * kz, (i ? -.42 : 2.62) + drag + px * .5, h);
        m.position.y = o.roll ? 0 : 0; g.scale.setScalar(mix(ZS, portrait ? 1 : i ? 1.42 : 1.4, h)); f.sg.scale.setScalar(ZS);
        const c = Math.floor(u); f.sg.position.set(o.x - (-Math.sin(o.a)) * o.lift * (o.turn ? .62 : .2), o.y - Math.cos(o.a) * o.lift * (o.turn ? .62 : .2), z); f.sg.rotation.z = o.a; f.sh.material.uniforms.o.value = (1 - h) * (o.turn ? 1 - ss(0, .5, o.lift) : 1 - .65 * o.lift);
        const mt = have[id]?.material; if (mt) mt.uniforms.key.value.set(.35 * Math.cos(o.a) - Math.sin(o.a), Math.cos(o.a) + .35 * Math.sin(o.a), .75).lerp(V.set(.4, 1, .8), h); });
      const dist = RH / 2 / Math.tan(14 * Math.PI / 180) + D1 - .06, zi = Math.sin(Math.PI * clamp(w * 4.6 % 1)) * (1 - h) * (w < 1 ? 1 : 0);
      cam.position.set(px * .5 + fx * .10 * (1 - h), -py * .3 + fy * .10 * (1 - h), dist - .5 * zi * 0); cam.lookAt(cam.position.x * .35, cam.position.y * .35, D0);
      // captions
      show(hero, 1 - ss(.02, .06, p)); caps.forEach((c, i) => { const v = w * 4.6 - i; show(c, ss(i ? .12 : .06, i ? .26 : .2, v) * (i === 4 ? 1 : 1 - ss(.86, .98, v)) * (1 - h)); });
      gl.setClearColor(col['--wall'], 1);
    } else { // ---- one shoe on flat colour
      const line = sy > S.line.t - S.line.vh * .5; cam.position.set(0, .0, 5.2); cam.lookAt(0, 0, 0);
      if (!line) {
        const p = P('turn') * 4, i = Math.min(3, Math.floor(p)), f = p - i, m = soloM.blueprint, A = [[-.42, .30, 0, 0], [-1.25, .72, 0, .0], [-4.12, .2, 0, 0], [-5.9, -1.12, .16, .1]], B = A[Math.min(3, i + 1)], a = A[i], e = i === 3 ? 0 : ss(.6, 1, f);
        const enter = ss(-1, 0, (sy - S.turn.t) / S.turn.vh), pop = 1 - Math.abs(e * 2 - 1), sc = (portrait ? 1.08 : 2.15) * (1 - .1 * (e ? pop : 0)); at = 1;
        if (m) { m.visible = true; m.rotation.order = 'XYZ'; m.position.set(portrait ? 0 : -.62, (portrait ? .4 : -.02) - (1 - enter) * 1.2 + mix(a[3], B[3], e), 0); m.scale.setScalar(sc); m.rotation.set(mix(a[1], B[1], e) + py * .1, mix(a[0], B[0], e) + (1 - enter) * 1.2 + Math.sin(f * Math.PI) * -.14 + px * .25, mix(a[2], B[2], e)); have.blueprint.material.uniforms.key.value.set(-.3, 1, .9); }
        notes.forEach((n, k) => show(n, (k ? ss(-.16, .02, p - k) : 1) * (k === 3 ? 1 : 1 - ss(.72, .86, p - k)))); bg.copy(col['--pink']);
      } else {
        let d = ((pick - at) % 6 + 9) % 6 - 3; at += d * (still ? 1 : 1 - Math.exp(-dt * 6)); const y = portrait ? .3 : .16;
        LOOKS.forEach((l, i) => { const m = soloM[l.id]; if (!m) return; let k = ((i - at) % 6 + 9) % 6 - 3; const ak = Math.abs(k); if (ak > 2.4) return; m.visible = true; const s = mix(portrait ? 1.12 : 1.9, portrait ? .6 : .8, clamp(ak)), sp = portrait ? 1.0 : 1.95; m.rotation.order = 'XYZ'; m.position.set(k * sp, y + have[l.id].userData.h * s / 2 - (portrait ? .25 : .42), -ak * 1.1); m.scale.setScalar(s); m.rotation.set(.16, -.42 + k * -.5 + (ak < .5 ? drag + (still ? 0 : Math.sin(t * .5) * .1) : 0), 0); have[l.id].material.uniforms.key.value.set(.4, 1, .8); if (ak < .5) { soloSh.visible = true; soloSh.position.set(m.position.x, y - (portrait ? .25 : .42), 0); soloSh.scale.setScalar(s); soloSh.rotation.x = -Math.PI / 2 + .16; soloSh.rotation.z = m.rotation.y; soloSh.material.uniforms.o.value = 1 - ak * 2; } });
        bg.lerp(col[LOOKS[pick].bg], still ? 1 : 1 - Math.exp(-dt * 7));
      }
      gl.setClearColor(bg, 1);
    }
    gl.render(scene, cam);
    if (!window.__still && now > 4000) { slow = dt > .03 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40 && dpr > 1) { dpr = Math.max(1, dpr - .25); slow = 0; build(); } }
  }

  await document.fonts.load('900 100px Anybody', 'NOTWAYS').catch(() => {}); build();
  await get('syzygy'); document.documentElement.classList.add('ready'); requestAnimationFrame(frame);
  await Promise.all(LOOKS.slice(1).map(l => get(l.id))); window.app = { jump(id, p) { scrollTo(0, S[id].t + p * (S[id].h - S[id].vh)); }, S, choose, get stations() { return stations; } };
}
