/* =====================================================================
   NEURAX STUDIO — الواجهة والعارض والأدوات والتصدير
   ===================================================================== */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const E = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(2).filter(x => x != null && x !== false));
  return e;
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const fillWith = (el, ...kids) => el.replaceChildren(...kids.flat().filter(x => x != null && x !== false));
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tick = () => new Promise(r => setTimeout(r));
const iso = t => '\u2066' + t + '\u2069';   // يمنع قلب الأرقام داخل النص العربي
const hex2 = n => n.toString(16).padStart(2, '0');
const hex = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
const hexRgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);

/* ---------- أيقونات ---------- */
const I = {
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
  redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>',
  open:'<rect x="3" y="4" width="18" height="16"/><path d="m3 16 5-5 5 5 3-3 5 5"/><circle cx="15.5" cy="9" r="1.5"/>',
  split:'<rect x="3" y="4" width="18" height="16"/><path d="M12 2v20M8 10l-2 2 2 2M16 10l2 2-2 2"/>',
  eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.8"/>',
  grid:'<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>',
  pick:'<path d="M16 3.5a2.1 2.1 0 0 1 3 3L16 10l-3-3zM12 6l6 6M14 9l-9 9-1 3 3-1 9-9"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  fit:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  scale:'<path d="M3 21V11h10v10zM9 3h12v12M13 11l6-6M14 5h5v5"/>',
  detail:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5M10.5 7.5v6M7.5 10.5h6"/>',
  light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  color:'<path d="M12 3s7 7.3 7 11.6a7 7 0 0 1-14 0C5 10.3 12 3 12 3z"/>',
  mat:'<path d="M3 5h18v14H3zM3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19"/>',
  hsl:'<circle cx="12" cy="8.5" r="5"/><circle cx="8.5" cy="14.5" r="5"/><circle cx="15.5" cy="14.5" r="5"/>',
  grade:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3v5.5M4.5 17l4.6-3M19.5 17l-4.6-3"/>',
  curve:'<path d="M3 3v18h18M4 19c7 0 5-14 16-14"/>',
  fx:'<path d="m11 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4M19 17v4M17 19h4"/>',
  looks:'<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
  geom:'<path d="M6 2v16h16M2 6h16v16"/>',
  pixel:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM17 17h3v3h-3z"/>',
  rotl:'<path d="M4 4v6h6M5 10a8 8 0 1 1-1 5"/>',
  rotr:'<path d="M20 4v6h-6M19 10a8 8 0 1 0 1 5"/>',
  fliph:'<path d="M12 3v18M9 7l-6 5 6 5zM15 7l6 5-6 5z"/>',
  flipv:'<path d="M3 12h18M7 9l5-6 5 6zM7 15l5 6 5-6z"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
document.querySelectorAll('[data-i]').forEach(b => b.innerHTML = svg(b.dataset.i));

/* ---------- الإعدادات ---------- */
const HSL_NAMES = [['أحمر','#ff453a'],['برتقالي','#ff9f0a'],['أصفر','#ffd60a'],['أخضر','#32d74b'],['سماوي','#40e0d0'],['أزرق','#2f7bff'],['بنفسجي','#9d5cff'],['وردي','#ff4fa3']];
const ALGOS = [['edge','NEURAX Edge — يتبع اتجاه الحواف'],['lanczos','Lanczos 3 — أعلى تفاصيل'],['catmull','Bicubic حاد'],['mitchell','Mitchell ناعم'],['bilinear','Bilinear'],['nearest','Nearest — للبيكسل آرت']];
const line = () => [[0, 0], [1, 1]];
const DEF = () => ({
  scaleMode:'x', scale:1, long:3840, algo:'edge', antiRing:100, crisp:35, restore:0,
  sharpen:0, radius:1, thresh:0, halo:100, texture:0, clarity:0, nrL:0, nrC:0,
  exposure:0, contrast:0, highlights:0, shadows:0, whites:0, blacks:0, dehaze:0,
  temp:0, tint:0, vibrance:0, saturation:0, hue:0, bw:false, bwR:30, bwG:59, bwB:11,
  hsl: Array.from({ length:8 }, () => [0, 0, 0]),
  grade: { sh:[220,0,0], mid:[35,0,0], hi:[45,0,0], balance:0 },
  curves: { rgb:line(), r:line(), g:line(), b:line() },
  glow:0, vignette:0, vigMid:60, vigFeather:40, grain:0, grainSize:25, sepia:0, duo:0, duoA:'#1a0a52', duoB:'#8ff6ff', poster:0, negative:false,
  matOn:false, matAuto:true, matSkin:50, matRough:60, matSmooth:60, matLine:70, matSize:50,
  rot:0, flipH:false, flipV:false, angle:0, crop:null
});
const LOOK_KEYS = ['exposure','contrast','highlights','shadows','whites','blacks','dehaze','clarity','temp','tint','vibrance','saturation','hue','bw','bwR','bwG','bwB','hsl','grade','curves','glow','vignette','vigMid','vigFeather','grain','grainSize','sepia','duo','duoA','duoB','poster','negative'];
const EDIT_NAMES = { restore:'استعادة التفاصيل', sharpen:'الحدة', texture:'الملمس', clarity:'الوضوح', nrL:'إزالة التشويش', nrC:'تشويش الألوان', exposure:'التعريض', contrast:'التباين', highlights:'الإضاءات', shadows:'الظلال', whites:'الأبيض', blacks:'الأسود', dehaze:'إزالة الضباب', temp:'الحرارة', tint:'الصبغة', vibrance:'الحيوية', saturation:'التشبع', hue:'تدوير اللون', bw:'أبيض وأسود', hsl:'HSL', grade:'تدريج الألوان', curves:'المنحنيات', glow:'التوهج', vignette:'تعتيم الأطراف', grain:'الحبيبات', sepia:'سيبيا', duo:'لونين', poster:'بوستر', negative:'نيجاتيف', matOn:'الخامات' };

let S = DEF();

/* ---------- حالة الصورة ---------- */
let img = null;        // { name, orig, base, hasAlpha }
let geo = null;        // { c, w, h, m, sig }
let geoOrig = null;    // الأصل بنفس القص والتدوير (للمقارنة والممحاة)
let ai = null;         // طبقة الذكاء الاصطناعي: { c, k, geo, id, done, full, input, busy }
let prepped = null;    // الصورة بعد معالجة التفاصيل
let levels = [];       // levels[0] = المصدر الكامل، والباقي أنصاف للعرض البعيد
let maps = null, curveTex = null;
let built = {}, prepTimer = 0, prepWanted = null;
let undoStack = [], redoStack = [], committed = '';

/* ---------- حالة الواجهة ---------- */
let tab = 'upscale', tool = 'pan', compare = false, holding = false, gridOn = true, splitX = 0.5;
let crop = null, cursor = null, probe = null;
const brush = { size:6, strength:100, hard:true, color:'#00e5ff', stampFrom:null, stampOff:null };
let hslSel = 0, gradeZone = 'sh', curveCh = 'rgb';
let mat = null, matStroke = null, matTouched = false, matTimer = 0;
const matUI = { mode:'tap', kind:2, size:44, tol:22, all:null, smart:true, show:true };
const exp = { fmt:'png', q:94, dpi:300, name:'' };

const stage = $('#stage'), cv = $('#view'), vx = cv.getContext('2d');
const view = { zoom:1, cx:0, cy:0, fit:1, w:1, h:1 };
let dpr = 1;

/* ---------- رسائل ---------- */
let toastTimer = 0;
function toast(msg, ms = 2800) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, ms);
}
const busy = on => $('#busy').hidden = !on;

/* =====================================================================
   خط المعالجة: قص/تدوير ← (ذكاء اصطناعي) ← تفاصيل ← تكبير وألوان
   ===================================================================== */
const geoSig = () => JSON.stringify([S.rot, S.flipH, S.flipV, S.angle, S.crop]);
const curveOn = st => Object.values(st.curves).some(p => p.length !== 2 || p[0][0] || p[0][1] || p[1][0] !== 1 || p[1][1] !== 1);

function geoMatrix(bw, bh) {
  const q = ((S.rot % 360) + 360) % 360;
  let w = q % 180 ? bh : bw, h = q % 180 ? bw : bh;
  if (S.angle) {   // نقتطع أكبر مستطيل بلا زوايا فارغة
    const t = Math.abs(S.angle) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    const k = Math.min(w / (w * c + h * s), h / (w * s + h * c));
    w = Math.max(1, Math.floor(w * k)); h = Math.max(1, Math.floor(h * k));
  }
  let cx = 0, cy = 0, cw = w, ch = h;
  if (S.crop) {
    cx = clamp(Math.round(S.crop.x * w), 0, w - 1); cy = clamp(Math.round(S.crop.y * h), 0, h - 1);
    cw = clamp(Math.round(S.crop.w * w), 1, w - cx); ch = clamp(Math.round(S.crop.h * h), 1, h - cy);
  }
  const m = new DOMMatrix().translate(-cx, -cy).translate(w / 2, h / 2).rotate(q + S.angle).scale(S.flipH ? -1 : 1, S.flipV ? -1 : 1).translate(-bw / 2, -bh / 2);
  const identity = !q && !S.angle && !S.flipH && !S.flipV && cw === bw && ch === bh && !cx && !cy;
  return { w:cw, h:ch, m, identity };
}
function applyGeo(source) {
  const g = geoMatrix(source.width, source.height);
  if (g.identity) return Object.assign(g, { c:source });
  const c = mkCanvas(g.w, g.h), x = c.getContext('2d');
  x.imageSmoothingEnabled = !!S.angle; x.imageSmoothingQuality = 'high';
  x.setTransform(g.m); x.drawImage(source, 0, 0);
  return Object.assign(g, { c });
}

function setSource(c) {
  levels.forEach(l => l && l.dispose());
  levels = [new GL.Source(c)];
  prepped = c;
}
function levelFor(rs) {
  const src = levels[0];
  let L = 0;
  while ((src.w >> L) / geo.w > 2 * rs && Math.min(src.w, src.h) >> (L + 1) > 32) L++;
  for (let i = 1; i <= L; i++) if (!levels[i]) {
    const p = levels[i - 1].c, c = mkCanvas(Math.max(1, p.width >> 1), Math.max(1, p.height >> 1)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, c.width, c.height);
    levels[i] = new GL.Source(c);
  }
  return levels[L];
}

function prepParams() {
  if (!(S.nrL || S.nrC || S.restore || S.sharpen || S.texture)) return null;
  const k = []; let sum = 0;
  for (let i = -4; i <= 4; i++) { const v = Math.exp(-i * i / (2 * 0.85 * 0.85)); k.push(v); sum += v; }
  return { nrL:S.nrL / 100, nrC:S.nrC / 100, restore:S.restore / 100 * 1.4, kernel9:new Float32Array(k.map(v => v / sum)), sharpen:S.sharpen / 100 * 2.2, radius:S.radius, thresh:S.thresh / 255, halo:S.halo / 100, texture:S.texture / 100 * 1.6 };
}
const prepSig = () => JSON.stringify([S.nrL, S.nrC, S.restore, S.sharpen, S.sharpen ? [S.radius, S.thresh, S.halo] : 0, S.texture, ai ? ai.id + (ai.busy ? 'b' : '') : 0]);

function runPrep() {
  clearTimeout(prepTimer); prepWanted = null;
  const input = ai ? ai.c : geo.c, p = ai && ai.busy ? null : prepParams(), sig = prepSig();
  try {
    const out = p ? GL.prep(input, p) : input;
    if (out !== prepped) setSource(out);
  } catch (e) { console.error(e); toast('الصورة أكبر من ذاكرة الجهاز لمعالجة التفاصيل'); setSource(input); }
  built.prep = sig; busy(false);
}

/* خرائط منخفضة الدقة: الإضاءة المحلية، الضباب، التوهج */
function boxBlur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    let s = 0; const row = y * w;
    for (let i = -r; i <= r; i++) s += a[row + clamp(i, 0, w - 1)];
    for (let x = 0; x < w; x++) { t[row + x] = s / n; s += a[row + clamp(x + r + 1, 0, w - 1)] - a[row + clamp(x - r, 0, w - 1)]; }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += t[clamp(i, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[clamp(y + r + 1, 0, h - 1) * w + x] - t[clamp(y - r, 0, h - 1) * w + x]; }
  }
  return o;
}
const blur3 = (a, w, h, r) => boxBlur(boxBlur(boxBlur(a, w, h, r), w, h, r), w, h, r);
function makeMaps(c0) {
  const k = Math.min(1, 384 / Math.max(c0.width, c0.height));
  const w = Math.max(8, Math.round(c0.width * k)), h = Math.max(8, Math.round(c0.height * k));
  const x = mkCanvas(w, h).getContext('2d', { willReadFrequently:true });
  x.imageSmoothingQuality = 'high'; x.drawImage(c0, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, n = w * h;
  const L = new Float32Array(n), D = new Float32Array(n), B = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const r = d[i*4] / 255, g = d[i*4+1] / 255, b = d[i*4+2] / 255, y = 0.2126*r + 0.7152*g + 0.0722*b;
    L[i] = y; D[i] = Math.min(r, g, b);
    let m = clamp((y - 0.45) / 0.45, 0, 1); m = m * m * (3 - 2 * m);
    B[0][i] = r * m; B[1][i] = g * m; B[2][i] = b * m;
  }
  const rad = Math.max(2, Math.round(Math.max(w, h) / 40));
  const base = blur3(L, w, h, rad), dark = blur3(D, w, h, rad), glow = B.map(p => blur3(p, w, h, rad));
  /* guided filter: معاملات a و b علشان الوضوح والظلال مايعملوش هالة عند الحواف */
  const sq = blur3(L.map(v => v * v), w, h, rad), ga = new Float32Array(n), gb = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = Math.max(0, sq[i] - base[i] * base[i]), k = v / (v + 0.003); ga[i] = k; gb[i] = base[i] * (1 - k); }
  const am = blur3(ga, w, h, rad), bm = blur3(gb, w, h, rad);
  const m1 = new Uint8Array(n * 4), m2 = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    m1[i*4] = base[i] * 255; m1[i*4+1] = dark[i] * 255; m1[i*4+2] = am[i] * 255 + 0.5; m1[i*4+3] = bm[i] * 255 + 0.5;
    for (let j = 0; j < 3; j++) m2[i*4+j] = Math.min(255, glow[j][i] * 320);
    m2[i*4+3] = 255;
  }
  return { base:GL.dataTex(w, h, m1), glow:GL.dataTex(w, h, m2) };
}
const freeMaps = m => { if (m) { GL.del(m.base); GL.del(m.glow); } };

function spline(pts) {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (pts[i+1][1] - pts[i][1]) / Math.max(1e-6, pts[i+1][0] - pts[i][0]);
  m[0] = d[0]; m[n-1] = d[n-2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i-1] * d[i] <= 0 ? 0 : (d[i-1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!d[i]) { m[i] = m[i+1] = 0; continue; }
    const a = m[i] / d[i], b = m[i+1] / d[i], s = a*a + b*b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i+1] = t * b * d[i]; }
  }
  return x => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[n-1][0]) return pts[n-1][1];
    let i = 0; while (x > pts[i+1][0]) i++;
    const h = pts[i+1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t*t, t3 = t2*t;
    return (2*t3 - 3*t2 + 1) * pts[i][1] + (t3 - 2*t2 + t) * h * m[i] + (-2*t3 + 3*t2) * pts[i+1][1] + (t3 - t2) * h * m[i+1];
  };
}
function makeCurveTex(st) {
  const m = spline(st.curves.rgb), ch = [spline(st.curves.r), spline(st.curves.g), spline(st.curves.b)];
  const data = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) {
    const v = clamp(m(i / 255), 0, 1);
    for (let c = 0; c < 3; c++) data[i*4+c] = Math.round(clamp(ch[c](v), 0, 1) * 255);
    data[i*4+3] = 255;
  }
  return GL.dataTex(256, 1, data);
}

/* ---------- تحويل الإعدادات إلى متغيرات كارت الشاشة ---------- */
function hueRgb(h) { return [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }); }
function uniforms(st, mp, ct, rs, s) {
  const hsl = new Float32Array(24); let hslOn = 0;
  st.hsl.forEach((v, i) => v.forEach((n, k) => { hsl[i*3+k] = n / 100; if (n) hslOn = 1; }));
  const g = st.grade;
  const tintOf = ([h, sat]) => { const c = hueRgb(h), y = 0.2126*c[0] + 0.7152*c[1] + 0.0722*c[2]; return c.map(v => (v - y) * sat / 100 * 0.3); };
  const crisp = s > 1.01 && rs > 1.01 ? st.crisp / 100 : 0;
  const crispR = clamp(Math.round(rs / 4), 1, 4);
  return {
    margin: crisp ? crispR + 1 : 0,
    uni: {
      uBase:mp.base, uGlow:mp.glow, uCurve:ct, uCrisp:crisp, uCrispR:crispR,
      uExp:st.exposure / 50, uTemp:st.temp / 100, uTint:st.tint / 100, uHigh:st.highlights / 100, uShad:st.shadows / 100,
      uWhite:st.whites / 100, uBlack:st.blacks / 100, uContrast:st.contrast / 100, uClarity:st.clarity / 100, uDehaze:st.dehaze / 100,
      uVib:st.vibrance / 100, uSat:st.saturation / 100, uHue:st.hue, uHslOn:hslOn, uHsl:hsl,
      uGradeOn:[g.sh, g.mid, g.hi].some(z => z[1] || z[2]) ? 1 : 0,
      uGradeS:tintOf(g.sh), uGradeM:tintOf(g.mid), uGradeH:tintOf(g.hi), uGradeL:[g.sh[2]/400, g.mid[2]/400, g.hi[2]/400], uBalance:g.balance / 100,
      uBW:st.bw ? 1 : 0, uBWMix:[st.bwR, st.bwG, st.bwB].map(v => v / Math.max(1, st.bwR + st.bwG + st.bwB)),
      uCurveOn:curveOn(st) ? 1 : 0, uSepia:st.sepia / 100, uDuo:st.duo / 100, uDuoA:hexRgb(st.duoA), uDuoB:hexRgb(st.duoB),
      uPoster:st.poster >= 2 ? st.poster : 0, uNeg:st.negative ? 1 : 0, uGlowAmt:st.glow / 100,
      uVig:st.vignette / 100, uVigMid:st.vigMid / 100, uVigFeather:st.vigFeather / 100 * 0.6 + 0.02,
      uGrain:st.grain / 100, uGrainSize:1 + st.grainSize / 25
    }
  };
}
function renderArgs(x0, y0, w, h, outW, outH, rs, s, toCanvas) {
  const o = Object.assign({ x0, y0, w, h, outW, outH, kernel:S.algo, antiRing:S.antiRing / 100, toCanvas }, uniforms(S, maps, curveTex, rs, s));
  const m = matArgs(rs);
  if (m) { o.mat = m; o.margin += Math.ceil(2.5 * m.sigma + m.dmax) + 8; }
  return o;
}
function outSize() {
  let s = S.scaleMode === 'x' ? S.scale : S.long / Math.max(geo.w, geo.h);
  s = Math.min(s, 65535 / Math.max(geo.w, geo.h));
  return { W:Math.max(1, Math.round(geo.w * s)), H:Math.max(1, Math.round(geo.h * s)), s };
}

/* ---------- مزامنة خط المعالجة مع الإعدادات ---------- */
function sync(now) {
  if (!img) return;
  const gs = geoSig();
  if (gs !== built.geo) {
    const oldW = geo && geo.w, oldH = geo && geo.h;
    if (ai && ai.geo !== gs) { stopAI(); ai = null; toast('القص/التدوير لغى تحسين الذكاء الاصطناعي، شغّله تاني لو محتاجه'); }
    if (mat && mat.geo === gs && built.geo === null) mat.stale = true;   // البكسلات اتغيرت
    geo = applyGeo(img.base); built.geo = gs; geoOrig = null; built.prep = null;
    setSource(ai ? ai.c : geo.c);
    freeMaps(maps); maps = makeMaps(geo.c);
    if (geo.w !== oldW || geo.h !== oldH) fitView();
  }
  const cs = JSON.stringify(S.curves);
  if (cs !== built.curve) { GL.del(curveTex); curveTex = makeCurveTex(S); built.curve = cs; }
  const ps = prepSig();
  if (ps !== built.prep) {
    if (now || !prepParams()) runPrep();
    else if (prepWanted !== ps) {
      clearTimeout(prepTimer); prepWanted = ps; busy(true);
      prepTimer = setTimeout(() => { runPrep(); requestRender(); }, geo.w * geo.h > 3e6 ? 280 : 70);
    }
  } else if (prepWanted) { clearTimeout(prepTimer); prepWanted = null; busy(false); }
}

let queued = false;
function requestRender() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (GL.lost) return;
    try { sync(false); draw(); updateChip(); }
    catch (e) { console.error(e); toast('حصل خطأ في المعالجة: ' + e.message, 6000); }
  });
}

/* =====================================================================
   العارض: زووم حر، رؤية البكسلات، مقارنة قبل/بعد
   ===================================================================== */
function resize() {
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  const wasFit = Math.abs(view.zoom - view.fit) < 1e-6;
  view.w = r.width; view.h = r.height;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  if (geo) { view.fit = Math.min((view.w - 20) / geo.w, (view.h - 20) / geo.h); if (wasFit) view.zoom = view.fit; }
  requestRender();
}
function fitView() {
  if (!geo) return;
  view.fit = Math.max(1e-4, Math.min((view.w - 20) / geo.w, (view.h - 20) / geo.h));
  view.zoom = view.fit; view.cx = geo.w / 2; view.cy = geo.h / 2;
}
function zoomAt(z, sx = view.w / 2, sy = view.h / 2) {
  if (!geo) return;
  const s = outSize().s, max = Math.max(64 * s / dpr, 48);
  z = clamp(z, Math.min(view.fit, 1) * 0.5, max);
  const gx = view.cx + (sx - view.w / 2) / view.zoom, gy = view.cy + (sy - view.h / 2) / view.zoom;
  view.zoom = z; view.cx = gx - (sx - view.w / 2) / z; view.cy = gy - (sy - view.h / 2) / z;
  clampView(); requestRender();
}
function clampView() { view.cx = clamp(view.cx, 0, geo.w); view.cy = clamp(view.cy, 0, geo.h); }
const toGeo = (sx, sy) => ({ x:view.cx + (sx - view.w / 2) / view.zoom, y:view.cy + (sy - view.h / 2) / view.zoom });
const toScreen = (gx, gy) => ({ x:view.w / 2 + (gx - view.cx) * view.zoom, y:view.h / 2 + (gy - view.cy) * view.zoom });

let checker = null;
function draw() {
  vx.setTransform(1, 0, 0, 1, 0, 0);
  vx.clearRect(0, 0, cv.width, cv.height);
  if (!geo) return;
  const z = view.zoom * dpr;
  const ox = cv.width / 2 - view.cx * z, oy = cv.height / 2 - view.cy * z;
  const gx0 = Math.max(0, -ox / z), gy0 = Math.max(0, -oy / z);
  const gx1 = Math.min(geo.w, (cv.width - ox) / z), gy1 = Math.min(geo.h, (cv.height - oy) / z);
  $('#zoomVal').textContent = Math.round(z / outSize().s * 100) + '%';
  if (gx1 <= gx0 || gy1 <= gy0) return;

  if (img.hasAlpha) {
    if (!checker) { const c = mkCanvas(20, 20), x = c.getContext('2d'); x.fillStyle = '#2a2a2e'; x.fillRect(0, 0, 20, 20); x.fillStyle = '#3a3a40'; x.fillRect(0, 0, 10, 10); x.fillRect(10, 10, 10, 10); checker = vx.createPattern(c, 'repeat'); }
    vx.fillStyle = checker; vx.fillRect(ox + gx0 * z, oy + gy0 * z, (gx1 - gx0) * z, (gy1 - gy0) * z);
  }
  const { s } = outSize();
  const rs = Math.min(s, z);
  const outW = Math.max(1, Math.round(geo.w * rs)), outH = Math.max(1, Math.round(geo.h * rs));
  const kx = outW / geo.w, ky = outH / geo.h;
  const x0 = Math.max(0, Math.floor(gx0 * kx) - 1), y0 = Math.max(0, Math.floor(gy0 * ky) - 1);
  const x1 = Math.min(outW, Math.ceil(gx1 * kx) + 1), y1 = Math.min(outH, Math.ceil(gy1 * ky) + 1);

  if (!holding) {
    const gc = GL.render(stroke ? levels[0] : levelFor(rs), renderArgs(x0, y0, x1 - x0, y1 - y0, outW, outH, rs, s, true));
    vx.imageSmoothingEnabled = z / kx < 1.01;
    vx.drawImage(gc, 0, 0, x1 - x0, y1 - y0, ox + x0 / kx * z, oy + y0 / ky * z, (x1 - x0) / kx * z, (y1 - y0) / ky * z);
  }
  if (holding || compare) {
    geoOrig = geoOrig || applyGeo(img.orig);
    const sx = holding ? cv.width : splitX * cv.width;
    vx.save(); vx.beginPath(); vx.rect(0, 0, sx, cv.height); vx.clip();
    vx.clearRect(ox + gx0 * z, oy + gy0 * z, (gx1 - gx0) * z, (gy1 - gy0) * z);
    vx.imageSmoothingEnabled = z < 3; vx.imageSmoothingQuality = 'high';
    vx.setTransform(z, 0, 0, z, ox, oy); vx.drawImage(geoOrig.c, 0, 0);
    vx.restore();
  }

  /* شبكة البكسلات */
  const px = z / kx;
  if (gridOn && px >= 8 && !holding) {
    vx.beginPath();
    for (let x = x0; x <= x1; x++) { const X = Math.round(ox + x / kx * z) + 0.5; vx.moveTo(X, oy + y0 / ky * z); vx.lineTo(X, oy + y1 / ky * z); }
    for (let y = y0; y <= y1; y++) { const Y = Math.round(oy + y / ky * z) + 0.5; vx.moveTo(ox + x0 / kx * z, Y); vx.lineTo(ox + x1 / kx * z, Y); }
    vx.lineWidth = 1; vx.strokeStyle = 'rgba(128,128,128,.38)'; vx.stroke();
  }
  if (tab === 'mat' && S.matOn && matUI.show && mat && mat.geo === built.geo && !holding && !compare && !crop) {
    const fx = mat.w / geo.w, fy = mat.h / geo.h;
    vx.imageSmoothingEnabled = true;
    vx.drawImage(mat.over, gx0 * fx, gy0 * fy, (gx1 - gx0) * fx, (gy1 - gy0) * fy, ox + gx0 * z, oy + gy0 * z, (gx1 - gx0) * z, (gy1 - gy0) * z);
  }
  vx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (compare && !holding) drawSplit();
  if (crop) drawCrop();
  if (probe && tool === 'pick') {
    const p = toScreen(probe.x, probe.y), d = Math.max(9, view.zoom / s);
    vx.strokeStyle = '#000'; vx.lineWidth = 3; vx.strokeRect(p.x - d / 2, p.y - d / 2, d, d);
    vx.strokeStyle = '#fff'; vx.lineWidth = 1; vx.strokeRect(p.x - d / 2, p.y - d / 2, d, d);
  }
  if (cursor && tab === 'mat' && S.matOn && matUI.mode === 'brush') {
    const p = toScreen(cursor.x, cursor.y), r = matUI.size / 2, t = MAT_TINT[matUI.kind];
    vx.lineWidth = 3; vx.strokeStyle = 'rgba(0,0,0,.6)'; vx.beginPath(); vx.arc(p.x, p.y, r, 0, 7); vx.stroke();
    vx.lineWidth = 1.5; vx.strokeStyle = `rgb(${t})`; vx.beginPath(); vx.arc(p.x, p.y, r, 0, 7); vx.stroke();
  }
  if (cursor && ['brush', 'erase', 'stamp'].includes(tool)) {
    const p = toScreen(cursor.x, cursor.y), r = Math.max(2, brush.size * view.zoom / 2);
    vx.lineWidth = 1; vx.strokeStyle = '#000'; vx.beginPath(); vx.arc(p.x, p.y, r + 1, 0, 7); vx.stroke();
    vx.strokeStyle = '#fff'; vx.beginPath(); vx.arc(p.x, p.y, r, 0, 7); vx.stroke();
    if (tool === 'stamp' && brush.stampFrom) {
      const q = toScreen(brush.stampOff ? cursor.x + brush.stampOff.x : brush.stampFrom.x, brush.stampOff ? cursor.y + brush.stampOff.y : brush.stampFrom.y);
      vx.strokeStyle = '#00e5ff'; vx.beginPath(); vx.arc(q.x, q.y, r, 0, 7); vx.moveTo(q.x - 6, q.y); vx.lineTo(q.x + 6, q.y); vx.moveTo(q.x, q.y - 6); vx.lineTo(q.x, q.y + 6); vx.stroke();
    }
  }
}
function drawSplit() {
  const x = splitX * view.w;
  vx.fillStyle = '#00e5ff'; vx.fillRect(x - 1, 0, 2, view.h);
  vx.beginPath(); vx.arc(x, view.h / 2, 15, 0, 7); vx.fillStyle = '#060913'; vx.fill(); vx.strokeStyle = '#00e5ff'; vx.lineWidth = 2; vx.stroke();
  vx.fillStyle = '#00e5ff'; vx.font = '700 13px sans-serif'; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.fillText('⇆', x, view.h / 2 + 1);
  vx.font = '700 11px Cairo, sans-serif';
  const tag = (t, cx) => { vx.fillStyle = 'rgba(8,11,20,.85)'; vx.fillRect(cx - 24, view.h - 76, 48, 20); vx.fillStyle = '#fff'; vx.fillText(t, cx, view.h - 65); };
  tag('قبل', clamp(x - 40, 30, view.w - 30)); tag('بعد', clamp(x + 40, 30, view.w - 30));
}
function drawCrop() {
  const r = crop.rect, a = toScreen(r.x, r.y), w = r.w * view.zoom, h = r.h * view.zoom;
  vx.fillStyle = 'rgba(0,0,0,.62)';
  vx.beginPath(); vx.rect(0, 0, view.w, view.h); vx.rect(a.x, a.y, w, h); vx.fill('evenodd');
  vx.strokeStyle = 'rgba(255,255,255,.45)'; vx.lineWidth = 1; vx.beginPath();
  for (let i = 1; i < 3; i++) { vx.moveTo(a.x + w * i / 3, a.y); vx.lineTo(a.x + w * i / 3, a.y + h); vx.moveTo(a.x, a.y + h * i / 3); vx.lineTo(a.x + w, a.y + h * i / 3); }
  vx.stroke();
  vx.strokeStyle = '#00e5ff'; vx.lineWidth = 2; vx.strokeRect(a.x, a.y, w, h);
  vx.fillStyle = '#fff';
  for (const [hx, hy] of [[0,0],[1,0],[0,1],[1,1]]) vx.fillRect(a.x + w * hx - 7, a.y + h * hy - 7, 14, 14);
}
function updateChip() {
  const chip = $('#outChip');
  if (!geo) { chip.hidden = true; return; }
  const { W, H } = outSize(), mp = W * H / 1e6, n = activeEdits().length;
  chip.hidden = false;
  chip.innerHTML = `<b>${W}×${H}</b> ${mp < 10 ? mp.toFixed(2) : Math.round(mp)}MP${n ? ` <b>✎${n}</b>` : ''}`;
  const info = $('#outInfo');
  if (info) {
    info.textContent = `الأصل ${iso(geo.w + '×' + geo.h)} ← الناتج ${iso(W + '×' + H)} (${mp.toFixed(1)} ميجابكسل)` + (mp > 120 ? '. ملف ضخم: JPG أصغر بكتير، وبعض تطبيقات المعرض ممكن ماتفتحوش.' : '');
    info.className = 'note' + (mp > 120 ? ' warn' : '');
  }
}
function activeEdits() {
  const d = DEF(), out = [];
  for (const k in EDIT_NAMES) {
    const changed = k === 'curves' ? curveOn(S) : JSON.stringify(S[k]) !== JSON.stringify(d[k]);
    if (changed) out.push(typeof S[k] === 'number' ? `${EDIT_NAMES[k]} ${iso((S[k] > 0 ? '+' : '') + S[k])}` : EDIT_NAMES[k]);
  }
  return out;
}

/* =====================================================================
   الخامات: كل خامة بمعاملتها (طوب وحجر، إزاز، جلد، شعر وحواف)
   خريطة RGBA بدقة أقصاها 1536: r = جلد، g = طوب وحجر، b = أملس، a = تحديد الحواف
   وفوقها تصحيح يدوي (دوسة أو فرشاة) متخزن لوحده
   ===================================================================== */
const MAT_SIDE = 1536;
const MAT_NAMES = ['رجّع التلقائي', 'جلد', 'طوب وحجر', 'إزاز وأملس', 'شعر وخطوط', 'من غير معالجة'];
const MAT_VAL = [null, [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [0, 0, 0, 255], [0, 0, 0, 0]];
const MAT_TINT = [[230, 230, 230], [255, 140, 40], [60, 255, 100], [50, 140, 255], [255, 50, 220], [190, 190, 190]];
const sstep = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* تخمين الخامة من اللون والملمس */
function matFeatures(c0) {
  const k = Math.min(1, MAT_SIDE / Math.max(c0.width, c0.height));
  const w = Math.max(8, Math.round(c0.width * k)), h = Math.max(8, Math.round(c0.height * k)), n = w * h;
  const cx = mkCanvas(w, h).getContext('2d', { willReadFrequently:true });
  cx.imageSmoothingQuality = 'high'; cx.drawImage(c0, 0, 0, w, h);
  const d = cx.getImageData(0, 0, w, h).data;
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), Y = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) { R[i] = d[j]; G[i] = d[j+1]; B[i] = d[j+2]; Y[i] = 0.299 * d[j] + 0.587 * d[j+1] + 0.114 * d[j+2]; }
  /* الملمس الدقيق بيتقاس بعيد عن الحدود القوية علشان الحد مايتحسبش خشونة */
  const Ys = boxBlur(boxBlur(Y, w, h, 1), w, h, 1), wg = new Float32Array(n);
  const gxx = new Float32Array(n), gyy = new Float32Array(n), gxy = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - 1) * w, m = y * w, b = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const l = x ? x - 1 : 0, r = x < w - 1 ? x + 1 : x;
      const gx = (Ys[a+r] + 2 * Ys[m+r] + Ys[b+r] - Ys[a+l] - 2 * Ys[m+l] - Ys[b+l]) / 8;
      const gy = (Ys[b+l] + 2 * Ys[b+x] + Ys[b+r] - Ys[a+l] - 2 * Ys[a+x] - Ys[a+r]) / 8;
      wg[m+x] = Math.exp(-(gx * gx + gy * gy) / 16) + 0.02;
      gxx[m+x] = gx * gx; gyy[m+x] = gy * gy; gxy[m+x] = gx * gy;
    }
  }
  const Yb = blur3(Y, w, h, 1), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { const hp = Y[i] - Yb[i]; e[i] = hp * hp * wg[i]; }
  const ea = blur3(e, w, h, 4), wb = blur3(wg, w, h, 4);
  const Rm = blur3(R, w, h, 2), Gm = blur3(G, w, h, 2), Bm = blur3(B, w, h, 2);
  const en = new Float32Array(n), skin0 = new Float32Array(n), mas = new Float32Array(n), rough0 = new Float32Array(n);
  const Cb = new Float32Array(n), Cr = new Float32Array(n);
  /* اتجاه الملمس: الشعر والخطوط ليهم اتجاه واحد (coh عالي)، والحصى والحجر حبيباتهم في كل اتجاه */
  const Jx = blur3(gxx, w, h, 6), Jy = blur3(gyy, w, h, 6), Jxy = blur3(gxy, w, h, 6), coh = new Float32Array(n);
  for (let i = 0; i < n; i++) coh[i] = Math.sqrt((Jx[i] - Jy[i]) ** 2 + 4 * Jxy[i] * Jxy[i]) / (Jx[i] + Jy[i] + 1);
  const grain = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = Rm[i], g = Gm[i], b = Bm[i], y = Y[i];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = (mx - mn) / (mx + 1), wr = (r - g) / (r + g + b + 30);
    const ym = 0.299 * r + 0.587 * g + 0.114 * b; Cb[i] = (b - ym) * 0.564; Cr[i] = (r - ym) * 0.713;
    const warm = sstep(wr, 0.015, 0.05) * (1 - sstep(wr, 0.18, 0.24));
    skin0[i] = warm * (1 - sstep(sat, 0.70, 0.84)) * sstep(y, 12, 32) * (1 - sstep(y, 238, 252));
    en[i] = Math.sqrt(Math.max(0, ea[i] / wb[i]));
    const gb = (g - b) / (r + g + b + 30);               // الطوب أحمر، مش برتقالي زاهي
    mas[i] = sstep(wr, 0.17, 0.23) * (1 - sstep(wr, 0.40, 0.46)) * (1 - sstep(sat, 0.78, 0.9)) * sstep(y, 25, 55) * (1 - sstep(y, 160, 210))
      * (1 - sstep(gb, 0.1, 0.15));
    grain[i] = sstep(en[i], 1.8, 4.5) * (1 - sstep(sat, 0.5, 0.75)) * sstep(y, 15, 40) * (1 - sstep(y, 200, 235)) * (1 - sstep(coh[i], 0.4, 0.7));
  }
  const gm = blur3(grain, w, h, 6);                        // الخشونة لازم تكون على مساحة، مش نقط متفرقة
  for (let i = 0; i < n; i++) rough0[i] = Math.max(grain[i] * sstep(gm[i], 0.25, 0.55), 0.85 * mas[i]);
  const skinc = blur3(skin0, w, h, 3), face = blur3(skin0, w, h, 14), mb = blur3(mas, w, h, 10), auto = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const mf = sstep(mb[i], 0.2, 0.45);                      // جوه حيطة طوب: المونة كمان خشنة
    const skin = skinc[i] * (1 - sstep(en[i], 9, 15)) * (1 - mf) * (1 - sstep(coh[i], 0.6, 0.85) * sstep(en[i], 3, 6));
    const inFace = sstep(face[i], 0.3, 0.55) * (1 - mf);   // العين والشفايف جوه الوش مش حجر
    const rough = Math.max(rough0[i] * (1 - inFace), 0.85 * mf) * (1 - skin);
    const soft = (1 - sstep(en[i], 1.2, 2.8)) * (1 - skin) * (1 - rough) * (1 - sstep(coh[i], 0.55, 0.8) * sstep(en[i], 0.8, 1.6));
    auto[i*4] = skin * 255 + 0.5; auto[i*4+1] = rough * 255 + 0.5; auto[i*4+2] = soft * 255 + 0.5; auto[i*4+3] = 255;
  }
  return { w, h, auto, Y:Yb, Cb, Cr };
}
function ensureMat() {
  if (mat && mat.geo === built.geo && !mat.stale) return mat;
  const f = matFeatures(geo.c), old = mat;
  const keep = old && old.geo === built.geo && old.w === f.w && old.h === f.h;
  mat = Object.assign(f, { geo:built.geo, stale:false, useAuto:S.matAuto,
    id:keep ? old.id : new Uint8Array(f.w * f.h), cov:keep ? old.cov : new Uint8Array(f.w * f.h),
    data:new Uint8Array(f.w * f.h * 4), over:mkCanvas(f.w, f.h) });
  mat.tex = GL.dataTex(f.w, f.h, mat.data);
  if (old) GL.del(old.tex);
  matCompose(0, 0, f.w, f.h);
  return mat;
}
function freeMat() { if (mat) { GL.del(mat.tex); mat = null; } matStroke = null; }
/* دمج التلقائي مع اليدوي في جزء من الخريطة، ورسم طبقة العرض */
function matCompose(x0, y0, x1, y1) {
  const M = mat, { w, auto, id, cov, data, useAuto } = M, rw = x1 - x0, rh = y1 - y0;
  if (rw <= 0 || rh <= 0) return;
  const patch = new Uint8Array(rw * rh * 4), ov = new ImageData(rw, rh), o = ov.data;
  for (let y = y0, j = 0; y < y1; y++) for (let x = x0; x < x1; x++, j += 4) {
    const i = y * w + x, p = i * 4, k = id[i], c = cov[i] / 255;
    let r = useAuto ? auto[p] : 0, g = useAuto ? auto[p+1] : 0, b = useAuto ? auto[p+2] : 0, a = 255;
    if (k && c) { const v = MAT_VAL[k]; r += (v[0] - r) * c; g += (v[1] - g) * c; b += (v[2] - b) * c; a += (v[3] - a) * c; }
    patch[j] = data[p] = r + 0.5; patch[j+1] = data[p+1] = g + 0.5; patch[j+2] = data[p+2] = b + 0.5; patch[j+3] = data[p+3] = a + 0.5;
    const s = r + g + b;
    if (k >= 4 && c > 0.02) { const t = MAT_TINT[k]; o[j] = t[0]; o[j+1] = t[1]; o[j+2] = t[2]; o[j+3] = c * 150; }
    else if (s > 24) {
      const A = MAT_TINT[1], Z = MAT_TINT[2], Q = MAT_TINT[3];
      o[j] = (A[0] * r + Z[0] * g + Q[0] * b) / s; o[j+1] = (A[1] * r + Z[1] * g + Q[1] * b) / s; o[j+2] = (A[2] * r + Z[2] * g + Q[2] * b) / s;
      o[j+3] = Math.min(1, Math.max(r, g, b) / 255) * 140;
    }
  }
  GL.dataPatch(M.tex, x0, y0, rw, rh, patch);
  M.over.getContext('2d').putImageData(ov, x0, y0);
}
/* اللي بيتبعت لكارت الشاشة مع كل رسمة */
function matArgs(rs) {
  if (!S.matOn || !geo || crop) return null;
  const near = sstep(rs, 0.7, 1.5);
  const line = S.matLine / 50 * near, skin = S.matSkin / 100, rough = S.matRough / 100, smooth = S.matSmooth / 100 * near;
  if (!(line || skin || rough || smooth)) return null;
  const M = ensureMat();
  if (M.useAuto !== S.matAuto) { M.useAuto = S.matAuto; matCompose(0, 0, M.w, M.h); }
  return { tex:M.tex, gw:geo.w, gh:geo.h, sigma:clamp(0.5 * rs, 1, 4), dmax:clamp(0.6 * rs, 1, 4.8), line, skin, rough, smooth, size:S.matSize / 100 };
}

/* ---------- تحديد الخامة باللمس ---------- */
const matPos = g => ({ x:g.x * mat.w / geo.w, y:g.y * mat.h / geo.h });
const matRadius = () => Math.max(0.75, matUI.size / 2 / view.zoom * mat.w / geo.w);
function matRef(px, py) {
  const { w, h, Y, Cb, Cr } = mat; let a = 0, b = 0, c = 0, n = 0;
  for (let y = Math.max(0, py - 2); y <= Math.min(h - 1, py + 2); y++)
    for (let x = Math.max(0, px - 2); x <= Math.min(w - 1, px + 2); x++) { const i = y * w + x; a += Y[i]; b += Cb[i]; c += Cr[i]; n++; }
  return [a / n, b / n, c / n];
}
function matDist(i, ref) { const a = (mat.Y[i] - ref[0]) * 0.5, b = mat.Cb[i] - ref[1], c = mat.Cr[i] - ref[2]; return Math.sqrt(a * a + b * b + c * c); }
function paintPx(i, k, c) {
  const { id, cov } = mat;
  if (!k) { if (id[i]) { cov[i] = Math.min(cov[i], 255 - c); if (!cov[i]) id[i] = 0; } }
  else if (c > 0) { if (id[i] === k) cov[i] = Math.max(cov[i], c); else if (c > 127 || c >= cov[i]) { id[i] = k; cov[i] = c; } }
}
function matCopy(x0, y0, x1, y1, id = mat.id, cov = mat.cov) {
  const w = x1 - x0, h = y1 - y0, a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { const s = (y0 + y) * mat.w + x0; a.set(id.subarray(s, s + w), y * w); b.set(cov.subarray(s, s + w), y * w); }
  return { id:a, cov:b };
}
function matPaste(x, y, w, h, p) {
  for (let r = 0; r < h; r++) { const s = (y + r) * mat.w + x; mat.id.set(p.id.subarray(r * w, r * w + w), s); mat.cov.set(p.cov.subarray(r * w, r * w + w), s); }
}
function matPush(before, x0, y0, x1, y1) {
  const after = matCopy(x0, y0, x1, y1);
  if (after.id.every((v, i) => v === before.id[i]) && after.cov.every((v, i) => v === before.cov[i])) return;
  undoStack.push({ type:'mat', geo:mat.geo, x:x0, y:y0, w:x1 - x0, h:y1 - y0, before, after });
  if (undoStack.length > 120) undoStack.shift();
  redoStack = []; matTouched = true; updateHistoryButtons();
}
/* دوسة: يحدد كل المكان اللي لونه وملمسه شبه النقطة */
function matSelect(g) {
  ensureMat();
  const { w, h } = mat, p = matPos(g), px = Math.floor(p.x), py = Math.floor(p.y);
  if (px < 0 || py < 0 || px >= w || py >= h) return;
  const ref = matRef(px, py), T = matUI.tol, sel = new Float32Array(w * h), all = matUI.all ?? matUI.kind === 2;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  const mark = i => { sel[i] = 1; const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; };
  if (all) { for (let i = 0; i < w * h; i++) if (matDist(i, ref) <= T) mark(i); }
  else {
    const st = new Int32Array(w * h); let n = 0;
    const visit = i => { if (!sel[i] && matDist(i, ref) <= T) { mark(i); st[n++] = i; } };
    mark(py * w + px); st[n++] = py * w + px;
    while (n) { const i = st[--n], x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); }
  }
  if (x1 <= x0) return;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w, x1 + 2); y1 = Math.min(h, y1 + 2);
  const soft = boxBlur(sel, w, h, 1), before = matCopy(x0, y0, x1, y1);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x, c = Math.round(Math.min(1, soft[i] * 1.5) * 255); if (c) paintPx(i, matUI.kind, c); }
  matPush(before, x0, y0, x1, y1);
  matCompose(x0, y0, x1, y1);
  requestRender();
}
function matDab(x, y) {
  const r = matRadius(), { w, h } = mat;
  const x0 = Math.max(0, Math.floor(x - r - 1)), x1 = Math.min(w, Math.ceil(x + r + 1)), y0 = Math.max(0, Math.floor(y - r - 1)), y1 = Math.min(h, Math.ceil(y + r + 1));
  const soft = Math.max(1, r * 0.35), T = matUI.tol;
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
    const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y); if (d > r + 0.5) continue;
    const i = yy * w + xx;
    let c = clamp((r + 0.5 - d) / soft, 0, 1);
    if (matUI.smart && matUI.kind) c *= 1 - sstep(matDist(i, matStroke.ref), T * 0.8, T * 1.3);
    if (c > 0) paintPx(i, matUI.kind, Math.round(c * 255));
  }
  const b = matStroke.box; b[0] = Math.min(b[0], x0); b[1] = Math.min(b[1], y0); b[2] = Math.max(b[2], x1); b[3] = Math.max(b[3], y1);
  return [x0, y0, x1, y1];
}
function startMatStroke(g) {
  ensureMat();
  const p = matPos(g), px = clamp(Math.floor(p.x), 0, mat.w - 1), py = clamp(Math.floor(p.y), 0, mat.h - 1);
  matStroke = { last:p, ref:matRef(px, py), id:mat.id.slice(), cov:mat.cov.slice(), box:[mat.w, mat.h, 0, 0] };
  cursor = g; matCompose(...matDab(p.x, p.y)); requestRender();
}
function moveMatStroke(g) {
  if (!matStroke) return;
  const p = matPos(g), a = matStroke.last, len = Math.hypot(p.x - a.x, p.y - a.y), step = Math.max(0.5, matRadius() / 3);
  cursor = g;
  if (len < step) return;
  const box = [mat.w, mat.h, 0, 0];
  for (let s = step; s <= len + 1e-6; s += step) {
    const q = matDab(a.x + (p.x - a.x) * s / len, a.y + (p.y - a.y) * s / len);
    box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[2]); box[3] = Math.max(box[3], q[3]);
  }
  const t = Math.floor(len / step) * step / len;
  matStroke.last = { x:a.x + (p.x - a.x) * t, y:a.y + (p.y - a.y) * t };
  matCompose(...box);
}
function endMatStroke() {
  const s = matStroke; matStroke = null; if (!s || !mat) return;
  const [x0, y0, x1, y1] = s.box; if (x1 <= x0) return;
  matPush(matCopy(x0, y0, x1, y1, s.id, s.cov), x0, y0, x1, y1);
  renderPanel(); requestRender();
}
function cancelMatStroke() {
  const s = matStroke; matStroke = null; if (!s || !mat) return;
  mat.id.set(s.id); mat.cov.set(s.cov);
  const [x0, y0, x1, y1] = s.box; matCompose(x0, y0, x1, y1);
}
function toggleMat() {
  if (!img) return toast('افتح صورة الأول');
  matTouched = true;
  if (S.matOn) { set('matOn', false); return requestRender(); }
  busy(true);
  setTimeout(() => {
    try { sync(true); S.matOn = true; ensureMat(); commit(); }
    catch (e) { console.error(e); S.matOn = false; toast('مقدرتش أحلّل الخامات: ' + e.message.slice(0, 60)); }
    busy(false); renderPanel(); requestRender();
  }, 40);
}
function clearMat() {
  if (!mat) return;
  const before = matCopy(0, 0, mat.w, mat.h);
  mat.id.fill(0); mat.cov.fill(0);
  matPush(before, 0, 0, mat.w, mat.h); matCompose(0, 0, mat.w, mat.h); renderPanel(); requestRender();
}

/* =====================================================================
   اللمس والماوس
   ===================================================================== */
const pts = new Map();
let gesture = null, lastTap = { t:0, x:0, y:0 }, stroke = null;
const pos = e => { const r = cv.getBoundingClientRect(); return { x:e.clientX - r.left, y:e.clientY - r.top }; };

cv.addEventListener('pointerdown', e => {
  if (!geo) return;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  const p = pos(e); pts.set(e.pointerId, p);
  if (pts.size === 2) {
    if (stroke) cancelStroke();
    if (matStroke) cancelMatStroke();
    const [a, b] = [...pts.values()], mid = { x:(a.x + b.x) / 2, y:(a.y + b.y) / 2 };
    gesture = { type:'pinch', d:Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom:view.zoom, anchor:toGeo(mid.x, mid.y) };
    return;
  }
  if (pts.size > 2) return;
  const g = toGeo(p.x, p.y), moved = { start:p, last:p, far:false };
  if (compare && Math.abs(p.x - splitX * view.w) < 24) gesture = { type:'split' };
  else if (crop) gesture = Object.assign({ type:'crop', hit:cropHit(p), rect:{ ...crop.rect }, g }, moved);
  else if (tab === 'mat' && S.matOn && !compare && matUI.mode !== 'pan') {
    if (matUI.mode === 'brush') { startMatStroke(g); gesture = { type:'matpaint' }; }
    else gesture = Object.assign({ type:'pan', matTap:true }, moved);
  } else if (['brush', 'erase', 'stamp'].includes(tool)) {
    if (tool === 'stamp' && !brush.stampFrom) { brush.stampFrom = g; brush.stampOff = null; toast('اتحدد مصدر الختم، ارسم دلوقتي'); cursor = g; requestRender(); gesture = null; return; }
    startStroke(g); gesture = { type:'paint' };
  } else if (tool === 'eyedrop') {
    const c = readSource(g); if (c) { brush.color = hex(c[0], c[1], c[2]); tool = 'brush'; toast('اللون: ' + iso(brush.color)); renderPanel(); } gesture = null;
  } else {
    gesture = Object.assign({ type:'pan' }, moved);
    if (tool === 'pick') inspect(g);
  }
});
cv.addEventListener('pointermove', e => {
  const p = pos(e);
  if (!pts.has(e.pointerId)) {   // مرور الماوس
    if (e.pointerType === 'mouse' && geo) {
      if (['brush', 'erase', 'stamp'].includes(tool) || (tab === 'mat' && matUI.mode === 'brush')) { cursor = toGeo(p.x, p.y); requestRender(); }
      else if (tool === 'pick') inspect(toGeo(p.x, p.y));
    }
    return;
  }
  pts.set(e.pointerId, p);
  if (!gesture) return;
  if (gesture.type === 'pinch' && pts.size >= 2) {
    const [a, b] = [...pts.values()], mid = { x:(a.x + b.x) / 2, y:(a.y + b.y) / 2 };
    const s = outSize().s;
    view.zoom = clamp(gesture.zoom * Math.hypot(a.x - b.x, a.y - b.y) / gesture.d, Math.min(view.fit, 1) * 0.5, Math.max(64 * s / dpr, 48));
    view.cx = gesture.anchor.x - (mid.x - view.w / 2) / view.zoom; view.cy = gesture.anchor.y - (mid.y - view.h / 2) / view.zoom;
    clampView();
  } else if (gesture.type === 'split') splitX = clamp(p.x / view.w, 0.02, 0.98);
  else if (gesture.type === 'paint') moveStroke(toGeo(p.x, p.y));
  else if (gesture.type === 'crop') dragCrop(toGeo(p.x, p.y));
  else if (gesture.type === 'matpaint') moveMatStroke(toGeo(p.x, p.y));
  else if (gesture.type === 'pan') {
    if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > (gesture.matTap ? 10 : 6)) gesture.far = true;
    if (!gesture.matTap || gesture.far) { view.cx -= (p.x - gesture.last.x) / view.zoom; view.cy -= (p.y - gesture.last.y) / view.zoom; }
    gesture.last = p; clampView();
  }
  requestRender();
});
function pointerEnd(e) {
  if (!pts.has(e.pointerId)) return;
  const p = pos(e); pts.delete(e.pointerId);
  if (!gesture) return;
  if (gesture.type === 'pinch') {
    if (pts.size === 1) { const [q] = [...pts.values()]; gesture = { type:'pan', start:q, last:q, far:true }; }
    else if (!pts.size) gesture = null;
    return;
  }
  if (gesture.type === 'paint') endStroke();
  if (gesture.type === 'matpaint') endMatStroke();
  if (gesture.type === 'pan' && gesture.matTap) {
    if (!gesture.far && e.type === 'pointerup') { matSelect(toGeo(p.x, p.y)); renderPanel(); }
  } else if (gesture.type === 'pan' && !gesture.far && tool === 'pan' && e.type === 'pointerup') {
    const now = performance.now();
    if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
      const s = outSize().s;
      if (view.zoom > view.fit * 1.05) { fitView(); requestRender(); } else zoomAt(Math.max(8 * s / dpr, view.fit * 4), p.x, p.y);
      lastTap.t = 0;
    } else lastTap = { t:now, x:p.x, y:p.y };
  }
  gesture = null; requestRender();
}
cv.addEventListener('pointerup', pointerEnd);
cv.addEventListener('pointercancel', pointerEnd);
cv.addEventListener('pointerleave', () => { if (!pts.size) { cursor = null; requestRender(); } });
cv.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(view.zoom * Math.exp(-e.deltaY * 0.0018), p.x, p.y); }, { passive:false });

/* ---------- القص ---------- */
function startCrop(ratio) {
  if (!img) return toast('افتح صورة الأول');
  if (aiLock()) return;
  if (!crop) {
    const prev = S.crop; S.crop = null; sync(true);
    crop = { prev, rect:prev ? { x:prev.x * geo.w, y:prev.y * geo.h, w:prev.w * geo.w, h:prev.h * geo.h } : { x:0, y:0, w:geo.w, h:geo.h } };
    compare = false; fitView(); view.zoom = view.fit *= 0.9;
  }
  crop.ratio = ratio;
  if (ratio) {
    const w = Math.min(geo.w, geo.h * ratio), h = w / ratio;
    crop.rect = { x:(geo.w - w) / 2, y:(geo.h - h) / 2, w, h };
  }
  showModebar(); renderPanel(); requestRender();
}
function endCrop(apply) {
  if (!crop) return;
  const r = crop.rect, full = r.x < 1 && r.y < 1 && r.w > geo.w - 1 && r.h > geo.h - 1;
  S.crop = apply ? (full ? null : { x:r.x / geo.w, y:r.y / geo.h, w:r.w / geo.w, h:r.h / geo.h }) : crop.prev;
  crop = null; $('#modebar').hidden = true;
  if (apply) commit();
  sync(true); fitView(); renderPanel(); requestRender();
}
function showModebar() {
  const m = $('#modebar'); m.hidden = false;
  m.replaceChildren(E('button', { class:'key primary', onclick:() => endCrop(true) }, 'طبّق القص'), E('button', { class:'key', onclick:() => endCrop(false) }, 'إلغاء'));
}
function cropHit(p) {
  const r = crop.rect, a = toScreen(r.x, r.y), b = toScreen(r.x + r.w, r.y + r.h);
  const near = (x, y) => Math.abs(p.x - x) < 28 && Math.abs(p.y - y) < 28;
  if (near(a.x, a.y)) return 'tl'; if (near(b.x, a.y)) return 'tr'; if (near(a.x, b.y)) return 'bl'; if (near(b.x, b.y)) return 'br';
  if (Math.abs(p.x - a.x) < 18) return 'l'; if (Math.abs(p.x - b.x) < 18) return 'r';
  if (Math.abs(p.y - a.y) < 18) return 't'; if (Math.abs(p.y - b.y) < 18) return 'b';
  return p.x > a.x && p.x < b.x && p.y > a.y && p.y < b.y ? 'move' : null;
}
function dragCrop(g) {
  const { hit, rect:o, g:g0 } = gesture, dx = g.x - g0.x, dy = g.y - g0.y, min = Math.min(16, geo.w, geo.h);
  if (!hit) return;
  if (hit === 'move') { crop.rect = { x:clamp(o.x + dx, 0, geo.w - o.w), y:clamp(o.y + dy, 0, geo.h - o.h), w:o.w, h:o.h }; return; }
  let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
  if (hit.includes('l')) x0 = clamp(x0 + dx, 0, x1 - min);
  if (hit.includes('r')) x1 = clamp(x1 + dx, x0 + min, geo.w);
  if (hit.includes('t')) y0 = clamp(y0 + dy, 0, y1 - min);
  if (hit.includes('b')) y1 = clamp(y1 + dy, y0 + min, geo.h);
  if (crop.ratio) {
    let w = x1 - x0, h = y1 - y0;
    if (hit === 't' || hit === 'b') w = h * crop.ratio; else h = w / crop.ratio;
    const ax = hit.includes('l') ? o.x + o.w : o.x, ay = hit.includes('t') ? o.y + o.h : o.y;
    const maxW = hit.includes('l') ? ax : geo.w - ax, maxH = hit.includes('t') ? ay : geo.h - ay;
    const k = Math.min(1, maxW / w, maxH / h); w *= k; h *= k;
    x0 = hit.includes('l') ? ax - w : ax; y0 = hit.includes('t') ? ay - h : ay; x1 = x0 + w; y1 = y0 + h;
  }
  crop.rect = { x:x0, y:y0, w:x1 - x0, h:y1 - y0 };
}

/* ---------- فاحص البكسل ---------- */
const probeCtx = mkCanvas(1, 1).getContext('2d', { willReadFrequently:true });
function readSource(g, source = geo.c) {
  const x = Math.floor(g.x), y = Math.floor(g.y);
  if (x < 0 || y < 0 || x >= geo.w || y >= geo.h) return null;
  probeCtx.clearRect(0, 0, 1, 1); probeCtx.drawImage(source, x, y, 1, 1, 0, 0, 1, 1);
  return probeCtx.getImageData(0, 0, 1, 1).data;
}
function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0), Math.round(l * 100)];
}
function inspect(g) {
  const src = readSource(g), box = $('#inspector');
  if (!src) return;
  sync(true);
  const { W, H, s } = outSize();
  const ox = clamp(Math.floor(g.x * W / geo.w), 0, W - 1), oy = clamp(Math.floor(g.y * H / geo.h), 0, H - 1);
  const out = GL.render(levels[0], renderArgs(ox, oy, 1, 1, W, H, s, s, false));
  probe = { x:(ox + 0.5) * geo.w / W, y:(oy + 0.5) * geo.h / H };
  const row = c => `<i style="background:${hex(c[0], c[1], c[2])}"></i>${hex(c[0], c[1], c[2]).toUpperCase()}<br>R ${c[0]} G ${c[1]} B ${c[2]}<br>`;
  const [h, sa, l] = toHsl(out[0], out[1], out[2]);
  box.hidden = false;
  box.innerHTML = `SRC ${Math.floor(g.x)},${Math.floor(g.y)}<br>${row(src)}OUT ${ox},${oy}<br>${row(out)}H ${h}° S ${sa}% L ${l}%`;
  requestRender();
}

/* ---------- الرسم على البكسلات ---------- */
function ensureCanvasBase() {
  if (img.base !== img.orig) return;
  const c = mkCanvas(img.orig.width, img.orig.height);
  c.getContext('2d').drawImage(img.orig, 0, 0);
  img.base = c; built.geo = null; sync(true);
}
const copyCanvas = (c, x = 0, y = 0, w = c.width, h = c.height) => { const o = mkCanvas(w, h); o.getContext('2d').drawImage(c, x, y, w, h, 0, 0, w, h); return o; };
const dabCanvas = mkCanvas(1, 1);

function startStroke(g) {
  if (aiJob) return toast('استنى التحسين يخلص أو دوس «وقّف» قبل الرسم');
  ensureCanvasBase();
  if (prepWanted) runPrep();
  const k = ai ? ai.k : 1, list = [];
  const add = (c, t) => { if (!list.some(l => l.c === c)) list.push({ c, t }); };
  add(img.base, geo.m.inverse()); add(geo.c, new DOMMatrix());
  if (ai) add(ai.c, new DOMMatrix().scale(k));
  add(prepped, new DOMMatrix().scale(k));
  stroke = { list, k, last:g, snap:copyCanvas(img.base), box:[Infinity, Infinity, -Infinity, -Infinity], ai:ai ? { id:ai.id, c:ai.c, k, blocks:new Map() } : null };
  if (tool === 'erase') { geoOrig = geoOrig || applyGeo(img.orig); stroke.from = geoOrig.c; stroke.off = { x:0, y:0 }; }
  if (tool === 'stamp') {
    if (!brush.stampOff) brush.stampOff = { x:Math.round(brush.stampFrom.x - g.x), y:Math.round(brush.stampFrom.y - g.y) };
    stroke.from = copyCanvas(geo.c); stroke.off = brush.stampOff;
  }
  cursor = g; dab(g.x, g.y); flushStroke(g, g);
}
function dab(x, y) {
  const d = Math.max(1, Math.round(brush.size)), small = brush.hard && d <= 8;
  let px = x - d / 2, py = y - d / 2;
  if (small) { px = Math.floor(x - (d - 1) / 2); py = Math.floor(y - (d - 1) / 2); }
  let patch = null;
  if (tool !== 'brush' || !brush.hard) {
    dabCanvas.width = dabCanvas.height = d;
    const c = dabCanvas.getContext('2d');
    if (tool === 'brush') { c.fillStyle = brush.color; c.fillRect(0, 0, d, d); }
    else c.drawImage(stroke.from, px + stroke.off.x, py + stroke.off.y, d, d, 0, 0, d, d);
    if (!small) {
      c.globalCompositeOperation = 'destination-in';
      const gr = c.createRadialGradient(d / 2, d / 2, brush.hard ? d / 2 - 0.5 : 0, d / 2, d / 2, d / 2);
      gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(0, 0, d, d);
      c.globalCompositeOperation = 'source-over';
    }
    patch = dabCanvas;
  }
  if (stroke.ai) saveBlocks(stroke.ai, px * stroke.k - 2, py * stroke.k - 2, d * stroke.k + 4, d * stroke.k + 4);
  for (const { c, t } of stroke.list) {
    const x2 = c.getContext('2d');
    x2.save(); x2.setTransform(t); x2.globalAlpha = brush.strength / 100;
    if (patch) x2.drawImage(patch, px, py);
    else { x2.fillStyle = brush.color; if (small) x2.fillRect(px, py, d, d); else { x2.beginPath(); x2.arc(x, y, d / 2, 0, 7); x2.fill(); } }
    x2.restore();
  }
  const b = stroke.box;
  b[0] = Math.min(b[0], px - 1); b[1] = Math.min(b[1], py - 1); b[2] = Math.max(b[2], px + d + 1); b[3] = Math.max(b[3], py + d + 1);
}
/* نسخ احتياطي لأجزاء طبقة الذكاء قبل الرسم عليها (للتراجع) */
function saveBlocks(a, x, y, w, h) {
  const B = 256;
  for (let by = Math.max(0, Math.floor(y / B)); by * B < Math.min(a.c.height, y + h); by++)
    for (let bx = Math.max(0, Math.floor(x / B)); bx * B < Math.min(a.c.width, x + w); bx++) {
      const id = bx + ',' + by;
      if (!a.blocks.has(id)) a.blocks.set(id, { x:bx * B, y:by * B, before:copyCanvas(a.c, bx * B, by * B, Math.min(B, a.c.width - bx * B), Math.min(B, a.c.height - by * B)) });
    }
}
function flushStroke(a, b) {
  const k = stroke.k, m = brush.size + 2, src = levels[0];
  const x = clamp(Math.floor((Math.min(a.x, b.x) - m) * k), 0, src.w), y = clamp(Math.floor((Math.min(a.y, b.y) - m) * k), 0, src.h);
  const w = clamp(Math.ceil((Math.max(a.x, b.x) + m) * k), 0, src.w) - x, h = clamp(Math.ceil((Math.max(a.y, b.y) + m) * k), 0, src.h) - y;
  if (w > 0 && h > 0) src.patch(x, y, w, h);
}
function moveStroke(g) {
  if (!stroke) return;
  const a = stroke.last, len = Math.hypot(g.x - a.x, g.y - a.y), step = Math.max(0.5, brush.size / 6);
  if (len < step) { cursor = g; return; }
  for (let d = step; d <= len; d += step) dab(a.x + (g.x - a.x) * d / len, a.y + (g.y - a.y) * d / len);
  flushStroke(a, g); stroke.last = g; cursor = g;
}
function endStroke() {
  if (!stroke) return;
  const [x0, y0, x1, y1] = stroke.box, inv = geo.m.inverse(), base = img.base;
  const cs = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => inv.transformPoint({ x, y }));
  const bx = clamp(Math.floor(Math.min(...cs.map(p => p.x))) - 2, 0, base.width), by = clamp(Math.floor(Math.min(...cs.map(p => p.y))) - 2, 0, base.height);
  const bw = clamp(Math.ceil(Math.max(...cs.map(p => p.x))) + 2, 0, base.width) - bx, bh = clamp(Math.ceil(Math.max(...cs.map(p => p.y))) + 2, 0, base.height) - by;
  if (bw > 0 && bh > 0) {
    const op = { type:'paint', x:bx, y:by, before:copyCanvas(stroke.snap, bx, by, bw, bh), after:copyCanvas(base, bx, by, bw, bh) };
    if (stroke.ai) op.ai = { id:stroke.ai.id, blocks:[...stroke.ai.blocks.values()].map(o => Object.assign(o, { after:copyCanvas(stroke.ai.c, o.x, o.y, o.before.width, o.before.height) })) };
    undoStack.push(op);
    if (undoStack.length > 120) undoStack.shift();
    undoStack.slice(0, -20).forEach(o => delete o.ai);   // ذاكرة: نسخ طبقة الذكاء لآخر ٢٠ خطوة بس
    if (ai) ai.input = null;
    redoStack = [];
  }
  stroke = null; afterPixels(); updateHistoryButtons();
}
function cancelStroke() {
  const x = img.base.getContext('2d');
  x.clearRect(0, 0, img.base.width, img.base.height); x.drawImage(stroke.snap, 0, 0);
  if (stroke.ai) putBlocks(stroke.ai.c, stroke.ai.blocks.values(), 'before');
  stroke = null; built.geo = null; requestRender();
}
function putBlocks(c, blocks, side) {
  const g = c.getContext('2d');
  for (const b of blocks) { g.clearRect(b.x, b.y, b[side].width, b[side].height); g.drawImage(b[side], b.x, b.y); }
}
function afterPixels() {
  levels.splice(1).forEach(l => l && l.dispose());
  geoOrig = tool === 'erase' ? geoOrig : null;
  freeMaps(maps); maps = makeMaps(geo.c);
  if (prepParams()) built.prep = null;
  if (mat) { clearTimeout(matTimer); matTimer = setTimeout(() => { if (mat) { mat.stale = true; requestRender(); } }, 900); }
  requestRender();
}

/* =====================================================================
   التراجع والإعادة
   ===================================================================== */
const snapshot = () => JSON.stringify(crop ? Object.assign({}, S, { crop:crop.prev }) : S);
function commit() {
  const now = snapshot();
  if (now === committed) return;
  undoStack.push({ type:'set', before:committed, after:now }); committed = now; redoStack = [];
  if (undoStack.length > 120) undoStack.shift();
  updateHistoryButtons(); requestRender();
}
function applyOp(op, side) {
  if (op.type === 'set') { S = JSON.parse(op[side]); committed = op[side]; }
  else if (op.type === 'mat') {
    if (mat && mat.geo === op.geo) { matPaste(op.x, op.y, op.w, op.h, op[side]); matCompose(op.x, op.y, op.x + op.w, op.y + op.h); }
  } else {
    ensureCanvasBase();
    const x = img.base.getContext('2d'), p = op[side];
    x.clearRect(op.x, op.y, p.width, p.height); x.drawImage(p, op.x, op.y);
    built.geo = null;
    if (ai) {
      ai.input = null;
      if (op.ai && op.ai.id === ai.id) putBlocks(ai.c, op.ai.blocks, side);
      else redoRegion(op);
    }
  }
  renderPanel(); updateHistoryButtons(); requestRender();
}
function undo() { if (aiLock()) return; if (crop) return endCrop(false); const op = undoStack.pop(); if (op) { redoStack.push(op); applyOp(op, 'before'); } }
function redo() { if (crop || aiLock()) return; const op = redoStack.pop(); if (op) { undoStack.push(op); applyOp(op, 'after'); } }
function updateHistoryButtons() { $('#undoBtn').disabled = !undoStack.length; $('#redoBtn').disabled = !redoStack.length; }

/* =====================================================================
   عناصر اللوحة
   ===================================================================== */
function dial(o) {
  const { label, min, max, step = 1, hue = false } = o;
  const def = o.def !== undefined ? o.def : o.key ? DEF()[o.key] : 0;
  const get = o.get || (() => S[o.key]), set = o.set || (v => { S[o.key] = v; });
  const fmt = o.fmt || (v => (min < 0 && v > 0 ? '+' : '') + v.toFixed(step < 1 ? 1 : 0) + (o.unit || ''));
  const val = E('button', { class:'dial-val', type:'button', title:'اكتب الرقم' });
  const fill = E('span', { class:'fill' }), thumb = E('span', { class:'thumb' });
  const track = E('div', { class:'dial-track', tabindex:'0', role:'slider', 'aria-label':label, 'aria-valuemin':min, 'aria-valuemax':max },
    E('span', { class:'ticks' }), E('span', { class:'rail' }), fill, thumb);
  const root = E('div', { class:'dial' + (hue ? ' huebar' : ''), 'data-key':o.key }, E('div', { class:'dial-head' }, E('span', { class:'dial-name' }, label), val), track);
  const paint = () => {
    const v = get(), p = (v - min) / (max - min) * 100, d = (clamp(def, min, max) - min) / (max - min) * 100;
    thumb.style.left = p + '%'; fill.style.left = Math.min(p, d) + '%'; fill.style.width = Math.abs(p - d) + '%';
    val.textContent = fmt(v); track.setAttribute('aria-valuenow', v); root.classList.toggle('changed', v !== def);
  };
  const put = v => { v = +clamp(Math.round(v / step) * step, min, max).toFixed(3); if (v !== get()) { set(v); paint(); requestRender(); } };
  let st = null;
  track.addEventListener('pointerdown', e => { st = { x:e.clientX, v:get(), on:false, id:e.pointerId }; });
  track.addEventListener('pointermove', e => {
    if (!st || e.pointerId !== st.id) return;
    if (!st.on) {   // لا تتغير القيمة إلا بسحب أفقي واضح
      if (Math.abs(e.clientX - st.x) < 7) return;
      st.on = true; st.x = e.clientX; try { track.setPointerCapture(e.pointerId); } catch {} return;
    }
    put(st.v + (e.clientX - st.x) / track.clientWidth * (max - min));
  });
  const end = () => { if (st && st.on) commit(); st = null; };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  track.addEventListener('dblclick', () => { put(def); commit(); });
  track.addEventListener('keydown', e => {
    const d = { ArrowRight:step, ArrowUp:step, ArrowLeft:-step, ArrowDown:-step }[e.key];
    if (d) { e.preventDefault(); put(get() + d); commit(); } else if (e.key === 'Home') { e.preventDefault(); put(def); commit(); }
  });
  val.addEventListener('click', () => {
    const inp = E('input', { class:'dial-input', type:'number', inputmode:'decimal', min, max, step, value:get() });
    let done = false;
    const finish = () => { if (done) return; done = true; const v = parseFloat(inp.value); if (!isNaN(v)) { put(v); commit(); } inp.replaceWith(val); paint(); };
    inp.addEventListener('blur', finish); inp.addEventListener('keydown', e => { if (e.key === 'Enter') finish(); });
    val.replaceWith(inp); inp.focus(); inp.select();
  });
  paint();
  return root;
}
const key = (text, onclick, on, extra = '') => E('button', { class:'key ' + extra + (on ? ' on' : ''), onclick, type:'button' }, text);
const iconKey = (icon, text, onclick) => E('button', { class:'key', onclick, type:'button', html:svg(icon) + '<span>' + text + '</span>' });
const sub = t => E('div', { class:'sub' }, t);
const note = t => E('p', { class:'note' }, t);
const set = (k, v) => { S[k] = v; commit(); renderPanel(); };

const BUILD = {
  upscale() {
    const sizes = [['4K', 3840], ['8K', 7680], ['16K', 15360], ['20K', 20000]];
    const isLong = v => S.scaleMode === 'long' && S.long === v;
    const custom = E('input', { class:'field', type:'number', inputmode:'numeric', min:16, max:65535, placeholder:'أو اكتب أطول ضلع بالبكسل، مثلاً 12000',
      value:S.scaleMode === 'long' && !sizes.some(x => x[1] === S.long) ? S.long : null,
      onchange:e => { const v = Math.round(+e.target.value); if (v >= 16) { S.scaleMode = 'long'; S.long = Math.min(v, 65535); commit(); renderPanel(); } } });
    return [
      E('div', { class:'grid g6' }, [1, 2, 4, 8, 16, 20].map(n => key('×' + n, () => { S.scaleMode = 'x'; set('scale', n); }, S.scaleMode === 'x' && S.scale === n, 'num'))),
      E('div', { class:'grid g4' }, sizes.map(([t, v]) => key(t, () => { S.scaleMode = 'long'; set('long', v); }, isLong(v), 'num'))),
      custom,
      E('div', { class:'note', id:'outInfo' }),
      sub('طريقة التكبير'),
      E('select', { class:'field', onchange:e => set('algo', e.target.value) }, ALGOS.map(([v, t]) => E('option', { value:v, selected:S.algo === v }, t))),
      dial({ key:'restore', label:'استعادة التفاصيل (فك الضبابية)', min:0, max:100, unit:'%' }),
      dial({ key:'crisp', label:'حدة التكبير', min:0, max:100, unit:'%' }),
      dial({ key:'antiRing', label:'منع الهالات حول الحواف', min:0, max:100, unit:'%' }),
      sub(EMBED.length ? 'الذكاء الاصطناعي (على جهازك ومن غير إنترنت)' : 'الذكاء الاصطناعي (على جهازك والصورة مابتترفعش)'),
      E('div', { class:'row' }, E('span', { class:'note' }, 'مقاس الذكاء'), [2, 4].map(n => key('×' + n, () => { aiOpt.k = n; renderPanel(); }, aiScale() === n, 'num'))),
      E('div', { class:'grid g2' },
        key('سريع', () => runAI(false), ai && !ai.done.size, 'ai'),
        key(!hqDone() ? 'أقصى جودة' : ai.full ? 'أعد أقصى جودة' : 'كمّل أقصى جودة', () => runAI(true), hqDone() && ai.full, 'primary')),
      HAS_HFA && E('div', { class:'row' }, E('span', { class:'note' }, 'نوع أقصى جودة'),
        key('ماكرو', () => { aiOpt.hq = 'siax'; if (ai) ai.input = null; renderPanel(); }, aiOpt.hq === 'siax'),
        key('ناعم ونضيف', () => { aiOpt.hq = 'hfa'; if (ai) ai.input = null; renderPanel(); }, aiOpt.hq === 'hfa')),
      note(HAS_HFA ? '«ماكرو» بيطلّع مسام وحبيبات على الجلد والأسطح (موديل NMKD-Siax). لو الصورة مضغوطة قوي، زي صور الواتساب، «ناعم ونضيف» أحسن عشان مش بيكبّر التشويش.'
        : '«أقصى جودة» بموديل NMKD-Siax: بيطلّع مسام وحبيبات على الجلد والأسطح. لو الصورة مضغوطة قوي، زي صور الواتساب، ارفع «تنظيف مربعات الضغط» عشان التشويش مايتكبّرش.'),
      dial({ label:'تنظيف مربعات الضغط قبل أقصى جودة', min:0, max:100, unit:'%', def:HQ_MODELS[aiOpt.hq].clean, get:aiClean, set:v => { aiOpt.clean = v; if (ai) ai.input = null; } }),
      ai ? key('إلغاء تحسين AI', () => { if (aiLock()) return; dropAI(); setSource(geo.c); renderPanel(); requestRender(); }, false, 'danger') : null,
      note('«أقصى جودة» موديل أكبر بكتير: بيطلّع تفاصيل أنضف وأدق، وبيبدأ من المكان اللي انت بتبص عليه. على الموبايل ممكن ياخد من دقايق لنص ساعة حسب حجم الصورة، فسيب الشاشة مفتوحة. تقدر توقّفه في أي وقت واللي خلص بيفضل.' + (EMBED.length ? '' : ' أول مرة بس بيتحمّل الموديل (حوالي ٢٠ ميجا) ويتخزن على جهازك.')),
      note('الموديلات: Real-ESRGAN © Xintao Wang (رخصة BSD-3)، ' + (HAS_HFA ? 'و 4x-HFA2k تدريب Helaman (رخصة CC BY 4.0)، ' : '') + 'و 4x NMKD-Siax تدريب Nmkd (رخصة WTFPL). الأوزان هنا مضغوطة.'),
      sub('بروز وعمق'),
      key('طبّق البروز على الصورة', applyPop, false, 'block'),
      key('الخامات: طوب وإزاز وجلد وشعر', () => { openTab('mat'); if (!S.matOn) toggleMat(); }, S.matOn, 'block')
    ];
  },
  mat() {
    const on = S.matOn;
    const main = key(on ? 'معالجة الخامات: شغالة' : 'فعّل معالجة الخامات', toggleMat, on, 'block' + (on ? '' : ' primary'));
    if (!on) return [main, note('كل خامة بتتعامل لوحدها: الطوب والحجر بيترمّلوا، الإزاز بيبقى أملس، الجلد وسط بين الاتنين، والشعر والحروف والحواف بتتحدد من غير هالة.')];
    const dot = k => E('i', { class:'dot', style:`background:rgb(${MAT_TINT[k]})` });
    const painted = mat && mat.cov.some(v => v);
    return [
      main,
      key(matUI.show ? 'خريطة الألوان: ظاهرة' : 'خريطة الألوان: مخفية', () => { matUI.show = !matUI.show; renderPanel(); requestRender(); }, matUI.show, 'block'),
      sub('صلّح الخامة بإيدك'),
      E('div', { class:'grid g3' }, [2, 3, 1, 4, 5, 0].map(k => key([dot(k), MAT_NAMES[k]], () => { matUI.kind = k; if (matUI.mode === 'pan') matUI.mode = 'tap'; renderPanel(); requestRender(); }, matUI.kind === k))),
      E('div', { class:'grid g3' }, [['tap', 'دوسة'], ['brush', 'فرشاة'], ['pan', 'تحريك بس']].map(([m, t]) => key(t, () => { matUI.mode = m; cursor = null; renderPanel(); requestRender(); }, matUI.mode === m))),
      matUI.mode === 'tap' ? [
        dial({ label:'مدى التحديد', min:4, max:80, def:22, get:() => matUI.tol, set:v => { matUI.tol = v; } }),
        key((matUI.all ?? matUI.kind === 2) ? 'بيحدد: كل اللي شبهه في الصورة' : 'بيحدد: المكان المتصل بس', () => { matUI.all = !(matUI.all ?? matUI.kind === 2); renderPanel(); }, false, 'block'),
        note('دوس على أي حتة في الصورة وهتتحدد كلها بالخامة اللي مختارها.')
      ] : matUI.mode === 'brush' ? [
        dial({ label:'حجم الفرشاة', min:10, max:200, def:44, get:() => matUI.size, set:v => { matUI.size = v; } }),
        dial({ label:'مدى التحديد', min:4, max:80, def:22, get:() => matUI.tol, set:v => { matUI.tol = v; } }),
        key(matUI.smart ? 'فرشاة ذكية: ماتعدّيش على لون تاني' : 'فرشاة عادية', () => { matUI.smart = !matUI.smart; renderPanel(); }, matUI.smart, 'block')
      ] : null,
      painted ? key('امسح كل تحديداتي', clearMat, false, 'danger') : null,
      sub('القوة'),
      dial({ key:'matLine', label:'حدة الشعر والحواف', min:0, max:100, unit:'%' }),
      dial({ key:'matRough', label:'ترميلة الطوب والحجر', min:0, max:100, unit:'%' }),
      dial({ key:'matSmooth', label:'نعومة الإزاز والأسطح الملسا', min:0, max:100, unit:'%' }),
      dial({ key:'matSkin', label:'ملمس الجلد', min:0, max:100, unit:'%' }),
      dial({ key:'matSize', label:'حجم الحبيبات', min:0, max:100, unit:'%' }),
      key(S.matAuto ? 'التعرّف التلقائي: شغال' : 'التعرّف التلقائي: مقفول', () => set('matAuto', !S.matAuto), S.matAuto, 'block'),
      note('التعرّف التلقائي تخمين من اللون والملمس، فلو غلط صلّحه بالدوسة أو الفرشاة. الترميلة وملمس الجلد ملمس مضاف علشان الخامة تبان طبيعية، مش تفاصيل مسترجعة من الصورة.')
    ];
  },
  detail() {
    return [
      dial({ key:'sharpen', label:'الحدة', min:0, max:100, unit:'%' }),
      dial({ key:'radius', label:'نصف قطر الحدة', min:0.5, max:3, step:0.1, unit:' px' }),
      dial({ key:'thresh', label:'عتبة الحدة (تجاهل التشويش)', min:0, max:30 }),
      dial({ key:'halo', label:'كبح هالات الحدة', min:0, max:100, unit:'%' }),
      dial({ key:'texture', label:'الملمس', min:-100, max:100 }),
      dial({ key:'clarity', label:'الوضوح', min:-100, max:100 }),
      dial({ key:'nrL', label:'إزالة التشويش', min:0, max:100, unit:'%' }),
      dial({ key:'nrC', label:'إزالة تشويش الألوان', min:0, max:100, unit:'%' }),
      note('قرّب على الصورة لحد 100% أو أكتر علشان تحكم على الحدة صح.')
    ];
  },
  light() {
    return [
      dial({ key:'exposure', label:'التعريض', min:-100, max:100, fmt:v => (v > 0 ? '+' : '') + (v / 50).toFixed(2) + ' EV' }),
      ...[['contrast','التباين'], ['highlights','الإضاءات'], ['shadows','الظلال'], ['whites','الأبيض'], ['blacks','الأسود'], ['dehaze','إزالة الضباب']].map(([k, t]) => dial({ key:k, label:t, min:-100, max:100 }))
    ];
  },
  color() {
    return [
      dial({ key:'temp', label:'الحرارة (أزرق ↔ دافي)', min:-100, max:100 }),
      dial({ key:'tint', label:'الصبغة (أخضر ↔ بنفسجي)', min:-100, max:100 }),
      dial({ key:'vibrance', label:'الحيوية', min:-100, max:100 }),
      dial({ key:'saturation', label:'التشبع', min:-100, max:100 }),
      dial({ key:'hue', label:'تدوير الألوان', min:-180, max:180, unit:'°', hue:true }),
      key(S.bw ? 'أبيض وأسود: شغال' : 'أبيض وأسود', () => set('bw', !S.bw), S.bw, 'block'),
      ...(S.bw ? [dial({ key:'bwR', label:'نصيب الأحمر', min:0, max:100 }), dial({ key:'bwG', label:'نصيب الأخضر', min:0, max:100 }), dial({ key:'bwB', label:'نصيب الأزرق', min:0, max:100 })] : [])
    ];
  },
  hsl() {
    const mk = (i, label) => dial({ label, min:-100, max:100, def:0, get:() => S.hsl[hslSel][i], set:v => { S.hsl[hslSel][i] = v; } });
    return [
      E('div', { class:'swatches' }, HSL_NAMES.map(([n, c], i) => E('button', { type:'button', title:n, 'aria-label':n, style:'background:' + c, class:(i === hslSel ? 'on' : '') + (S.hsl[i].some(v => v) ? ' dot' : ''), onclick:() => { hslSel = i; renderPanel(); } }))),
      sub(HSL_NAMES[hslSel][0]),
      mk(0, 'درجة اللون'), mk(1, 'التشبع'), mk(2, 'الإضاءة')
    ];
  },
  grade() {
    const z = () => S.grade[gradeZone];
    const mk = (i, label, min, max, extra) => dial(Object.assign({ label, min, max, def:DEF().grade[gradeZone][i], get:() => z()[i], set:v => { z()[i] = v; } }, extra));
    return [
      E('div', { class:'grid g3' }, [['sh','الظلال'], ['mid','المتوسطة'], ['hi','الإضاءات']].map(([k, t]) => key(t, () => { gradeZone = k; renderPanel(); }, gradeZone === k))),
      mk(0, 'اللون', 0, 360, { hue:true, unit:'°' }), mk(1, 'قوة اللون', 0, 100), mk(2, 'السطوع', -100, 100),
      dial({ label:'الميزان بين الظلال والإضاءات', min:-100, max:100, def:0, get:() => S.grade.balance, set:v => { S.grade.balance = v; } })
    ];
  },
  curves() {
    return [
      E('div', { class:'grid g4' }, [['rgb','RGB'], ['r','أحمر'], ['g','أخضر'], ['b','أزرق']].map(([k, t]) => key(t, () => { curveCh = k; renderPanel(); }, curveCh === k))),
      E('div', { class:'curve-box' }, curveEditor()),
      key('صفّر المنحنى ده', () => { S.curves[curveCh] = line(); commit(); renderPanel(); }),
      note('دوس على الخط تضيف نقطة واسحبها. دوستين على النقطة تمسحها.')
    ];
  },
  fx() {
    const color = k => E('input', { type:'color', value:S[k], 'aria-label':k, oninput:e => { S[k] = e.target.value; requestRender(); }, onchange:commit });
    return [
      dial({ key:'glow', label:'التوهج (Bloom)', min:0, max:100 }),
      dial({ key:'vignette', label:'تعتيم الأطراف', min:-100, max:100 }),
      dial({ key:'vigMid', label:'مساحة المنتصف', min:0, max:100 }),
      dial({ key:'vigFeather', label:'نعومة التعتيم', min:0, max:100 }),
      dial({ key:'grain', label:'حبيبات فيلم', min:0, max:100 }),
      dial({ key:'grainSize', label:'حجم الحبيبات', min:0, max:100 }),
      dial({ key:'sepia', label:'سيبيا', min:0, max:100, unit:'%' }),
      dial({ key:'duo', label:'تأثير اللونين', min:0, max:100, unit:'%' }),
      E('div', { class:'row' }, E('span', { class:'note' }, 'لون الظلال'), color('duoA'), E('span', { class:'note' }, 'لون الإضاءة'), color('duoB')),
      dial({ key:'poster', label:'بوستر (عدد الدرجات، 0 = مقفول)', min:0, max:16 }),
      key('نيجاتيف', () => set('negative', !S.negative), S.negative, 'block')
    ];
  },
  looks() {
    const grid = E('div', { class:'presets' });
    const d = DEF(), current = JSON.stringify(LOOK_KEYS.map(k => S[k]));
    const thumbs = [];
    for (const [name, patch] of PRESETS) {
      const st = lookState(patch), c = mkCanvas(144, 144);
      thumbs.push([c, st]);
      grid.append(E('button', { type:'button', class:'preset' + (JSON.stringify(LOOK_KEYS.map(k => st[k])) === current ? ' on' : ''), onclick:() => { for (const k of LOOK_KEYS) S[k] = st[k]; commit(); renderPanel(); } }, c, E('span', null, name)));
    }
    if (img) requestAnimationFrame(() => renderThumbs(thumbs));
    return [grid, note(img ? 'الفلاتر بتغير الألوان والإضاءة بس، وحجم الصورة والتفاصيل زي ما هم.' : 'افتح صورة علشان تشوف شكل كل فلتر عليها.')];
  },
  geom() {
    if (aiJob) return [note('القص والتدوير مقفولين لحد ما تحسين الذكاء الاصطناعي يخلص، أو دوس «وقّف» الأول.')];
    const turn = d => { if (crop) endCrop(false); if (S.crop) { const c = S.crop; S.crop = d > 0 ? { x:1 - c.y - c.h, y:c.x, w:c.h, h:c.w } : { x:c.y, y:1 - c.x - c.w, w:c.h, h:c.w }; } S.rot = (S.rot + d + 360) % 360; commit(); renderPanel(); };
    const flip = axis => {
      if (crop) endCrop(false);
      if (S.crop) S.crop = axis === 'h' ? Object.assign({}, S.crop, { x:1 - S.crop.x - S.crop.w }) : Object.assign({}, S.crop, { y:1 - S.crop.y - S.crop.h });
      S.rot = (360 - S.rot) % 360; S.angle = -S.angle;
      if (axis === 'h') S.flipH = !S.flipH; else S.flipV = !S.flipV;
      commit(); renderPanel();
    };
    return [
      E('div', { class:'grid g2' }, iconKey('rotl', 'تدوير شمال', () => turn(-90)), iconKey('rotr', 'تدوير يمين', () => turn(90)), iconKey('fliph', 'قلب أفقي', () => flip('h')), iconKey('flipv', 'قلب رأسي', () => flip('v'))),
      dial({ key:'angle', label:'ضبط الميل', min:-45, max:45, step:0.1, unit:'°' }),
      sub('القص'),
      E('div', { class:'grid g3' }, [['حر', 0], ['1:1', 1], ['4:5', 0.8], ['3:4', 0.75], ['9:16', 9 / 16], ['16:9', 16 / 9]].map(([t, r]) => key(t, () => startCrop(r), crop && crop.ratio === r))),
      S.crop && !crop ? key('شيل القص', () => set('crop', null), false, 'danger') : null
    ];
  },
  pixel() {
    const tools = [['pan','تحريك'], ['pick','فاحص'], ['brush','قلم'], ['erase','ممحاة'], ['stamp','ختم']];
    const pick = t => { tool = t; if (t !== 'pick') { $('#inspector').hidden = true; probe = null; } if (t === 'stamp') { brush.stampFrom = null; brush.stampOff = null; toast('دوس على المكان اللي هتنسخ منه'); } $('#pickBtn').classList.toggle('on', t === 'pick'); renderPanel(); requestRender(); };
    return [
      E('div', { class:'grid g3' }, tools.map(([t, n]) => key(n, () => pick(t), tool === t))),
      dial({ label:'حجم الفرشة (بكسل)', min:1, max:200, def:6, get:() => brush.size, set:v => { brush.size = v; } }),
      dial({ label:'قوة الفرشة', min:1, max:100, def:100, get:() => brush.strength, set:v => { brush.strength = v; }, unit:'%' }),
      E('div', { class:'row' }, E('input', { type:'color', value:brush.color, 'aria-label':'لون القلم', oninput:e => brush.color = e.target.value }),
        key('لقط لون من الصورة', () => { tool = 'eyedrop'; toast('دوس على البكسل اللي عايز لونه'); }),
        key(brush.hard ? 'حواف حادة' : 'حواف ناعمة', () => { brush.hard = !brush.hard; renderPanel(); })),
      tool === 'stamp' ? key('غيّر مصدر الختم', () => { brush.stampFrom = null; brush.stampOff = null; toast('دوس على المصدر الجديد'); }) : null,
      key(gridOn ? 'شبكة البكسلات: شغالة' : 'شبكة البكسلات: مقفولة', toggleGrid, gridOn, 'block'),
      note('وانت بترسم: صباع واحد يرسم، وصباعين للتحريك والزووم. الرسم بيتم على بكسلات الأصل قبل التكبير والألوان.')
    ];
  }
};
const TABS = [
  ['upscale', 'رفع الدقة', 'دقة', 'scale', ['scaleMode','scale','long','algo','antiRing','crisp','restore']],
  ['detail', 'التفاصيل', 'تفاصيل', 'detail', ['sharpen','radius','thresh','halo','texture','clarity','nrL','nrC']],
  ['mat', 'الخامات', 'خامات', 'mat', ['matAuto','matSkin','matRough','matSmooth','matLine','matSize']],
  ['light', 'الإضاءة', 'إضاءة', 'light', ['exposure','contrast','highlights','shadows','whites','blacks','dehaze']],
  ['color', 'الألوان', 'ألوان', 'color', ['temp','tint','vibrance','saturation','hue','bw','bwR','bwG','bwB']],
  ['hsl', 'تحكم HSL لكل لون', 'HSL', 'hsl', ['hsl']],
  ['grade', 'تدريج الألوان', 'تدريج', 'grade', ['grade']],
  ['curves', 'المنحنيات', 'منحنى', 'curve', ['curves']],
  ['fx', 'المؤثرات', 'مؤثرات', 'fx', ['glow','vignette','vigMid','vigFeather','grain','grainSize','sepia','duo','duoA','duoB','poster','negative']],
  ['looks', 'الفلاتر الجاهزة', 'فلاتر', 'looks', LOOK_KEYS],
  ['geom', 'القص والتدوير', 'هندسة', 'geom', ['rot','flipH','flipV','angle','crop']],
  ['pixel', 'أدوات البكسل', 'بكسل', 'pixel', []]
];
function renderPanel() {
  const t = TABS.find(x => x[0] === tab), body = $('#panelBody');
  const keep = body.dataset.tab === tab ? body.scrollTop : 0;
  $('#panelTitle').textContent = t[1];
  body.dataset.tab = tab;
  body.replaceChildren(E('div', { class:'tab' }, BUILD[tab]()));
  body.scrollTop = keep;
  $('#resetTabBtn').hidden = !t[4].length;
  document.querySelectorAll('#dock button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  updateChip();
}
function openTab(id) {
  if (id !== tab) {
    if (crop) endCrop(false);
    if (tab === 'pixel' && tool !== 'pick') { tool = 'pan'; cursor = null; }
    if (tab === 'mat') { if (matStroke) endMatStroke(); cursor = null; }
  }
  tab = id; $('#panel').classList.remove('closed'); renderPanel(); requestRender();
}
TABS.forEach(([id, , short, icon]) => $('#dock').append(E('button', { type:'button', 'data-tab':id, html:svg(icon) + short, onclick:() => openTab(id) })));

/* ---------- محرر المنحنيات ---------- */
let histogram = null, histKey = '';
function getHistogram() {
  if (!geo) return null;
  const k = built.geo + undoStack.length + curveCh;
  if (k !== histKey) {
    const c = mkCanvas(200, 200).getContext('2d', { willReadFrequently:true }); c.drawImage(geo.c, 0, 0, 200, 200);
    const d = c.getImageData(0, 0, 200, 200).data, h = new Float32Array(64), ch = { r:0, g:1, b:2 }[curveCh];
    for (let i = 0; i < d.length; i += 4) h[(ch === undefined ? (d[i] * 54 + d[i+1] * 183 + d[i+2] * 19) >> 8 : d[i+ch]) >> 2]++;
    const mx = Math.sqrt(Math.max(...h)); histogram = Array.from(h, v => Math.sqrt(v) / mx); histKey = k;
  }
  return histogram;
}
function curveEditor() {
  const N = 500, c = E('canvas', { id:'curveCanvas', width:N, height:N }), x = c.getContext('2d');
  const color = { rgb:'#ffffff', r:'#ff5a5a', g:'#4ade80', b:'#5a9bff' }[curveCh];
  const pts_ = () => S.curves[curveCh];
  const paint = () => {
    x.clearRect(0, 0, N, N);
    const h = getHistogram();
    if (h) { x.fillStyle = 'rgba(120,160,255,.18)'; h.forEach((v, i) => x.fillRect(i * N / 64, N - v * N * 0.9, N / 64 - 1, v * N * 0.9)); }
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5; x.beginPath();
    for (let i = 1; i < 4; i++) { x.moveTo(i * N / 4, 0); x.lineTo(i * N / 4, N); x.moveTo(0, i * N / 4); x.lineTo(N, i * N / 4); }
    x.moveTo(0, N); x.lineTo(N, 0); x.stroke();
    const f = spline(pts_()); x.strokeStyle = color; x.lineWidth = 4; x.beginPath();
    for (let i = 0; i <= N; i += 4) { const y = N - clamp(f(i / N), 0, 1) * N; i ? x.lineTo(i, y) : x.moveTo(i, y); }
    x.stroke();
    for (const [px, py] of pts_()) { x.beginPath(); x.arc(px * N, N - py * N, 11, 0, 7); x.fillStyle = '#000'; x.fill(); x.lineWidth = 3.5; x.strokeStyle = color; x.stroke(); }
  };
  const at = e => { const r = c.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp(1 - (e.clientY - r.top) / r.height, 0, 1)]; };
  const nearest = p => pts_().findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.08);
  let drag = -1;
  c.addEventListener('pointerdown', e => {
    const p = at(e); try { c.setPointerCapture(e.pointerId); } catch {}
    drag = nearest(p);
    if (drag < 0 && pts_().length < 12) { const list = pts_(); let i = list.findIndex(q => q[0] > p[0]); if (i < 0) i = list.length; list.splice(i, 0, p); drag = i; }
    paint(); requestRender();
  });
  c.addEventListener('pointermove', e => {
    if (drag < 0) return;
    const p = at(e), list = pts_(), lo = drag > 0 ? list[drag-1][0] + 0.02 : 0, hi = drag < list.length - 1 ? list[drag+1][0] - 0.02 : 1;
    list[drag] = [clamp(p[0], lo, Math.max(lo, hi)), p[1]]; paint(); requestRender();
  });
  const end = () => { if (drag >= 0) { drag = -1; commit(); } };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  c.addEventListener('dblclick', e => { const i = nearest(at(e)); if (i > 0 && i < pts_().length - 1) { pts_().splice(i, 1); commit(); paint(); requestRender(); } });
  paint();
  return c;
}

/* ---------- الفلاتر الجاهزة ---------- */
const PRESETS = [
  ['أصلي', {}],
  ['ألوان حية', { vibrance:35, saturation:8, contrast:18, clarity:12 }],
  ['سايبر نيون', { contrast:25, blacks:-12, vibrance:30, glow:30, grade:{ sh:[230,45,0], mid:[285,14,0], hi:[185,38,4], balance:0 } }],
  ['سينمائي', { contrast:20, highlights:-20, shadows:10, saturation:-8, vignette:28, grade:{ sh:[195,35,0], mid:[30,8,0], hi:[38,32,0], balance:0 } }],
  ['أبيض وأسود', { bw:true, contrast:28, clarity:22, blacks:-10 }],
  ['كلاسيكي دافئ', { temp:25, contrast:-6, saturation:-18, sepia:30, grain:18, vignette:20, blacks:22 }],
  ['HDR واضح', { shadows:45, highlights:-45, clarity:40, vibrance:22, dehaze:18 }],
  ['بورتريه ناعم', { clarity:-22, glow:16, temp:8, shadows:15, vibrance:10 }],
  ['ليل أزرق', { exposure:-10, temp:-35, contrast:22, saturation:8, vignette:30, glow:20 }],
  ['ساعة ذهبية', { temp:35, tint:6, highlights:-10, shadows:20, vibrance:18, glow:14 }],
  ['دراما', { contrast:45, clarity:45, saturation:-22, blacks:-18, vignette:35 }],
  ['تيل وبرتقالي', { contrast:15, vibrance:15, grade:{ sh:[190,55,0], mid:[25,8,0], hi:[28,45,0], balance:-10 } }]
];
function lookState(patch) { const st = DEF(); Object.assign(st, JSON.parse(JSON.stringify(patch))); return st; }
function renderThumbs(list) {
  sync(true);
  const side = Math.min(geo.w, geo.h), tc = mkCanvas(144, 144), x = tc.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(geo.c, (geo.w - side) / 2, (geo.h - side) / 2, side, side, 0, 0, 144, 144);
  const src = new GL.Source(tc), mp = makeMaps(tc), ct = makeCurveTex(DEF());
  for (const [c, st] of list) {
    const u = uniforms(st, mp, ct, 1, 1);
    const gc = GL.render(src, Object.assign({ x0:0, y0:0, w:144, h:144, outW:144, outH:144, kernel:'nearest', antiRing:0, toCanvas:true }, u));
    c.getContext('2d').drawImage(gc, 0, 0);
  }
  src.dispose(); freeMaps(mp); GL.del(ct);
}

/* ---------- تحسين تلقائي ---------- */
function autoEnhance() {
  if (!img) return toast('افتح صورة الأول');
  sync(true);
  const x = mkCanvas(256, 256).getContext('2d', { willReadFrequently:true }); x.drawImage(geo.c, 0, 0, 256, 256);
  const d = x.getImageData(0, 0, 256, 256).data, h = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) { const y = (d[i] * 54 + d[i+1] * 183 + d[i+2] * 19) >> 8; h[y]++; sum += y; }
  const pct = p => { let n = 0, t = p * 65536; for (let i = 0; i < 256; i++) { n += h[i]; if (n >= t) return i / 255; } return 1; };
  const lo = pct(0.005), hi = pct(0.995), mean = sum / 65536 / 255;
  S.whites = hi < 0.93 ? Math.round(Math.min(55, (0.95 - hi) * 260)) : 0;
  S.blacks = lo > 0.05 ? -Math.round(Math.min(55, (lo - 0.02) * 320)) : 0;
  S.shadows = mean < 0.32 ? Math.round(Math.min(35, (0.32 - mean) * 130)) : 0;
  S.highlights = mean > 0.6 ? -18 : 0;
  S.contrast = hi - lo < 0.75 ? 14 : 6; S.vibrance = 14; S.clarity = 10;
  commit(); renderPanel(); toast('اتعمل تحسين تلقائي. لو مش عاجبك دوس تراجع.');
}

/* =====================================================================
   الذكاء الاصطناعي: موديل سريع للصورة كلها، وبعده (اختياري) موديل أقصى جودة جزء جزء.
   الأوزان إما ملفات في models/ بتتحمّل أول مرة تحتاجها، أو جوه الصفحة في نسخة الملف الواحد.
   ===================================================================== */
const AI_MAX = 90e6;                       // أقصى مساحة لطبقة الذكاء (بكسل)
const EMBED = (document.body.dataset.embed || '').split(' ').filter(Boolean);   // نسخة الملف الواحد: أسماء الأوزان اللي جواها
const HAS_HFA = !EMBED.length || EMBED.includes('w-hq');   // الموديل «الناعم» ممكن مايكونش في نسخة الملف الواحد
const MODELS = {                           // المقاس بالبايت: لو الملف ناقص أو اتغير بنحمّله من جديد
  'w-fast':{ url:'general-x4v3.bin', size:2426592 },
  'w-siax':{ url:'nmkd-siax-x4.bin', size:19889719 },
  'w-hq':  { url:'hfa2k-x4.bin', size:19747712 }
};
const MODEL_CACHE = 'nx-models-v1';        // غيّر الرقم لو غيّرت أي ملف موديل
const aiOpt = { k:0, clean:null, hq:'siax' };   // clean = null: حسب الموديل           // k = 0: تلقائي
let aiJob = null;
const aiLock = () => aiJob ? (toast('استنى تحسين الذكاء الاصطناعي يخلص أو دوس «وقّف» الأول'), true) : false;
const HQ_MODELS = { siax:{ node:'w-siax', name:'ماكرو', grain:16 / 255, clean:0 }, hfa:{ node:'w-hq', name:'ناعم', grain:0, clean:10 } };
const aiClean = () => aiOpt.clean ?? HQ_MODELS[aiOpt.hq].clean;
const hqDone = () => ai && ai.done.size && ai.hq === aiOpt.hq;     // أجزاء خلصت بنفس الموديل المختار
const aiScale = () => aiOpt.k || (geo && geo.w * geo.h * 16 > 66e6 ? 2 : 4);
const dropWeights = id => { const n = $('#' + id); n && n.remove(); };   // بعد فك الأوزان بنشيلها من الصفحة
/* بيرجّع أوزان الموديل: من الصفحة، أو من ذاكرة المتصفح، أو بيحمّلها ويخزنها */
async function getWeights(id, bar, cancelled) {
  const node = $('#' + id);
  if (node) return node.textContent;
  if (location.protocol === 'file:') throw new Error('file');
  const m = MODELS[id];
  let cache = null;
  try { cache = await caches.open(MODEL_CACHE); } catch {}
  const hit = cache && await cache.match(m.url).catch(() => null);
  if (hit) {
    const buf = await hit.arrayBuffer();
    if (buf.byteLength === m.size) return new Uint8Array(buf);
  }
  bar && bar.phase(`بنحمّل الموديل (${Math.max(1, Math.round(m.size / 1048576))} ميجا) أول مرة بس`);
  const ctl = new AbortController(), watch = setInterval(() => cancelled && cancelled() && ctl.abort(), 200);
  try {
    const res = await fetch(m.url, { signal:ctl.signal });
    if (!res.ok) throw new Error('download');
    const data = new Uint8Array(m.size), reader = res.body.getReader();
    let at = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (at + value.length > m.size) throw new Error('download');
      data.set(value, at); at += value.length;
      bar && bar.set(at / m.size, 0, 1);
    }
    if (at !== m.size) throw new Error('download');
    cache && await cache.put(m.url, new Response(data, { headers:{ 'content-type':'application/octet-stream' } })).catch(() => {});
    return data;
  } catch {
    throw new Error(cancelled && cancelled() ? 'cancel' : 'download');
  } finally { clearInterval(watch); }
}
const AI_ERRORS = {
  webgl:'المتصفح ده مش بيدعم WebGL2، فالذكاء الاصطناعي مش هيشتغل عليه.',
  float:'كارت الشاشة في الجهاز ده مش بيدعم الحسابات المطلوبة للذكاء الاصطناعي.',
  memory:'ذاكرة الجهاز مش مكفية. جرّب مقاس ×2 أو قصّ الصورة.',
  lost:'كارت الشاشة وقف في النص (غالباً ضغط على الذاكرة). اقفل التطبيقات التانية وجرّب تاني.',
  gpu:'كارت الشاشة رجّع خطأ. جرّب تاني.',
  zip:'المتصفح قديم ومش بيعرف يفك الموديل. حدّث المتصفح.',
  download:'الموديل ماتحمّلش. اتأكد إن النت شغال وجرّب تاني. بعد أول مرة بيشتغل من غير نت.',
  file:'المتصفح مش بيسمح بتحميل الموديلات من ملف على الجهاز. افتح البرنامج من رابطه، أو استخدم نسخة الملف الواحد.',
  weights:'ملف الموديل فيه مشكلة. امسح بيانات الموقع وجرّب تاني.'
};

function maskAlpha(c) {
  if (!img.hasAlpha) return;
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high';
  x.drawImage(geo.c, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
}
/* مدخل موديل أقصى جودة: الأصل + نسبة من ناتج السريع (مصغر) عشان يقلل مربعات الضغط */
function cleanInput(src, up, amount) {
  if (!amount) return copyCanvas(src);
  let small = up;
  for (let f = up.width / src.width; f >= 1.99; f /= 2) {
    const c = mkCanvas(small.width / 2, small.height / 2), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, c.width, c.height); small = c;
  }
  const out = copyCanvas(src), x = out.getContext('2d');
  x.globalAlpha = amount; x.drawImage(small, 0, 0, out.width, out.height); x.globalAlpha = 1;
  return out;
}
/* تحديث جزء من المعاينة (والنسخ المصغرة منه) أول ما يخلص */
function refreshRegion(r) {
  if (!ai || !levels[0] || levels[0].c !== ai.c) return;
  let { x, y, w, h } = r;
  levels[0].patch(x, y, w, h);
  for (let i = 1; i < levels.length && levels[i]; i++) {
    const p = levels[i - 1].c, c = levels[i].c, fx = p.width / c.width, fy = p.height / c.height;
    const X = Math.max(0, Math.floor(x / fx)), Y = Math.max(0, Math.floor(y / fy));
    const W = Math.min(c.width, Math.ceil((x + w) / fx)) - X, H = Math.min(c.height, Math.ceil((y + h) / fy)) - Y;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.clearRect(X, Y, W, H); g.drawImage(p, X * fx, Y * fy, W * fx, H * fy, X, Y, W, H);
    levels[i].patch(X, Y, W, H);
    x = X; y = Y; w = W; h = H;
  }
  requestRender();
}
function aiBar(onStop) {
  const el = $('#aiBar'), title = E('b'), info = E('span'), fill = E('i'), stop = key('وقّف', () => { stop.disabled = true; title.textContent = 'بنوقّف…'; onStop(); }, false, 'danger');
  el.replaceChildren(E('div', { class:'aibar-row' }, E('div', { class:'aibar-text' }, title, info), stop), E('div', { class:'bar' }, fill));
  el.hidden = false;
  let t0 = performance.now();
  return {
    phase:text => { title.textContent = text; info.textContent = 'بنجهّز…'; fill.style.width = '0%'; t0 = performance.now(); },
    set:(p, n, total) => {
      fill.style.width = p * 100 + '%';
      const left = (performance.now() - t0) / 1000 / Math.max(p, 0.001) * (1 - p);
      const eta = p > 0.015 && left > 3 ? (left > 90 ? ` — فاضل حوالي ${Math.ceil(left / 60)} دقيقة` : ` — فاضل حوالي ${Math.ceil(left)} ثانية`) : '';
      info.textContent = `${Math.floor(p * 100)}%` + (total > 1 ? ` (${n} من ${total} جزء)` : '') + eta;
    },
    close:() => { el.hidden = true; el.replaceChildren(); }
  };
}
function stopAI() { if (aiJob) aiJob.stop = true; }
function dropAI() { stopAI(); ai = null; built.prep = null; }

async function runAI(best) {
  if (!img) return toast('افتح صورة الأول');
  if (aiJob) return toast('التحسين شغال دلوقتي. استنى يخلص أو دوس «وقّف».');
  if (crop) endCrop(false);
  if (stroke) return;
  sync(true);
  let k = best && ai ? ai.k : aiScale();
  const hq = HQ_MODELS[aiOpt.hq], hqId = aiOpt.hq;
  if (geo.w * geo.h * k * k > AI_MAX) {
    if (geo.w * geo.h * 4 > AI_MAX) return toast('الصورة كبيرة على الذكاء الاصطناعي. قصّ الجزء المهم الأول.', 5000);
    k = 2; toast('الصورة كبيرة، هنشتغل بمقاس ×2');
  }
  const sig = built.geo, photo = img, job = aiJob = { stop:false };
  let autoMat = false;
  const stale = () => job.stop || photo !== img || sig !== geoSig();
  const bar = aiBar(() => { job.stop = true; });
  let wake = null, target = null;
  try { wake = navigator.wakeLock && await navigator.wakeLock.request('screen'); } catch {}
  renderPanel();
  try {
    if (!ai || ai.k !== k || (best && (ai.full || (ai.done.size && ai.hq !== hqId)))) {
      const weights = SR.loaded('fast') ? '' : await getWeights('w-fast', bar, stale);
      if (stale()) return;
      bar.phase(best ? 'المرحلة ١: تكبير سريع' : 'تكبير سريع بالذكاء الاصطناعي');
      await tick();
      const r = await SR.run(geo.c, { model:'fast', weights, k, onProgress:bar.set, cancelled:stale });
      dropWeights('w-fast');
      if (stale()) return;
      bar.phase('بنشيل الهالات حوالين الخطوط');
      await dehaloAll(r.canvas, k, bar.set);
      if (stale()) return;
      maskAlpha(r.canvas);
      ai = { c:r.canvas, k, geo:sig, id:Date.now(), done:new Set(), full:false, input:null };
      built.prep = null;
      if (!matTouched && !S.matOn) { S.matOn = true; autoMat = true; }
      if (S.scaleMode === 'x' && S.scale < k) S.scale = k;
      commit();
      renderPanel(); requestRender();
    }
    if (best) {
      target = ai;
      target.hq = hqId;
      const skin = hqId === 'siax' ? 0 : DEF.matSkin;       // في «ماكرو» حبيبات الجلد جاية من الموديل نفسه
      if (!matTouched && S.matOn && S.matSkin !== skin) { S.matSkin = skin; commit(); }
      target.busy = true; built.prep = null; sync(true); requestRender();
      const weights = SR.loaded('hq', hqId) ? '' : await getWeights(hq.node, bar, () => stale() || ai !== target);
      bar.phase('بنفك موديل أقصى جودة…');
      await tick();
      if (!target.input) target.input = cleanInput(geo.c, target.c, aiClean() / 100);
      await SR.run(target.input, {
        model:'hq', net:hqId, weights, k, into:target.c, done:target.done,
        focus:{ x:view.cx, y:view.cy }, composite:img.hasAlpha ? 'source-atop' : 'source-over',
        onStage:s => { if (s === 'gpu') { dropWeights(hq.node); bar.phase('المرحلة ٢: ' + hq.name + ' — بيبدأ من المكان اللي بتبص عليه'); } },
        onProgress:bar.set, onTile:r => { GL.dehalo(target.c, geo.c, k, r, hq.grain); if (ai === target) refreshRegion(r); }, cancelled:() => stale() || ai !== target
      });
      target.full = true;
      toast('خلص تحسين أقصى جودة ✓ قرّب وقارن بزر «قبل وبعد»', 5000);
    } else toast('اتحسنت بالذكاء الاصطناعي ' + iso('×' + k) + (autoMat ? ' واتفعّلت معالجة الخامات' : ''));
  } catch (e) {
    console.error(e);
    if (e.message === 'cancel') toast(best && ai && ai.done.size ? 'وقّفنا. الأجزاء اللي اتحسنت فضلت، وتقدر تكمل.' : 'اتلغى التحسين');
    else toast(AI_ERRORS[e.message] || 'الذكاء الاصطناعي ماشتغلش على الجهاز ده: ' + e.message.slice(0, 80), 7000);
  } finally {
    aiJob = null;
    if (target) target.busy = false;
    built.prep = null; bar.close();
    wake && wake.release().catch(() => {});
    renderPanel(); requestRender();
  }
}
/* يشيل هالة الموديل من الصورة كلها على أجزاء، ومن غير ما الواجهة تقف */
async function dehaloAll(c, k, onProgress) {
  const T = 1024, total = Math.ceil(c.width / T) * Math.ceil(c.height / T);
  let n = 0;
  for (let y = 0; y < c.height; y += T) for (let x = 0; x < c.width; x += T) {
    GL.dehalo(c, geo.c, k, { x, y, w:T, h:T });
    onProgress && onProgress(++n / total, n, total);
    await tick();
  }
}
/* بعد التراجع عن رسم اتعمل قبل التحسين: نعيد حساب المنطقة دي بالموديل السريع */
async function redoRegion(op) {
  if (!ai || aiJob) return;
  sync(true);
  const pts = [[op.x, op.y], [op.x + op.before.width, op.y], [op.x, op.y + op.before.height], [op.x + op.before.width, op.y + op.before.height]].map(([x, y]) => geo.m.transformPoint({ x, y }));
  const x0 = clamp(Math.floor(Math.min(...pts.map(p => p.x))) - 2, 0, geo.w), y0 = clamp(Math.floor(Math.min(...pts.map(p => p.y))) - 2, 0, geo.h);
  const w = clamp(Math.ceil(Math.max(...pts.map(p => p.x))) + 2, 0, geo.w) - x0, h = clamp(Math.ceil(Math.max(...pts.map(p => p.y))) + 2, 0, geo.h) - y0;
  if (w <= 0 || h <= 0) return;
  const target = ai, job = aiJob = { stop:false };
  busy(true);
  try {
    const weights = SR.loaded('fast') ? '' : await getWeights('w-fast', null, () => job.stop || ai !== target);
    await SR.run(geo.c, { model:'fast', weights, k:target.k, into:target.c, region:{ x:x0, y:y0, w, h }, cancelled:() => job.stop || ai !== target });
    dropWeights('w-fast');
    if (ai === target) { GL.dehalo(target.c, geo.c, target.k, { x:x0 * target.k, y:y0 * target.k, w:w * target.k, h:h * target.k }); if (img.hasAlpha) maskAlpha(target.c); built.prep = null; setSource(target.c); }
  } catch (e) { console.error(e); }
  finally { aiJob = null; busy(false); requestRender(); }
}
/* إحساس البروز والعمق: تباين موضعي وملمس وحدة محسوبة، وتعتيم خفيف للأطراف */
function applyPop() {
  if (!img) return toast('افتح صورة الأول');
  matTouched = true;
  Object.assign(S, { matOn:true, clarity:22, texture:16, sharpen:ai ? 30 : 24, radius:ai && ai.k === 4 ? 1.6 : 1, thresh:2, halo:100, contrast:6, blacks:-6, vibrance:10, vignette:14, vigMid:55, vigFeather:70 });
  commit(); renderPanel(); toast('اتطبق البروز. قوّيه أو هدّيه من «التفاصيل»، وتراجع من زر التراجع.', 4000);
}

/* =====================================================================
   التصدير: رسم على أجزاء + ترميز متدفق، بدون سقف للمقاس
   ===================================================================== */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4+i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xFFFFFFFF;
  for (let i = 4, n = 8 + data.length; i < n; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  dv.setUint32(8 + data.length, (c ^ 0xFFFFFFFF) >>> 0);
  return out;
}
function makeSink(file) {
  let parts = [], size = 0; const blobs = [];
  const flush = async () => { if (!parts.length) return; const b = new Blob(parts); parts = []; size = 0; if (file) await file.write(b); else blobs.push(b); };
  return {
    async push(u8) { parts.push(u8); size += u8.length; if (size > 4e6) await flush(); },
    async close(type) { await flush(); if (file) { await file.close(); return null; } return new Blob(blobs, { type }); },
    async abort() { if (file) await file.abort().catch(() => {}); }
  };
}
async function pngEncoder(W, H, alpha, dpi, sink) {
  const bpp = alpha ? 4 : 3, len = W * bpp;
  const ihdr = new Uint8Array(13), d = new DataView(ihdr.buffer);
  d.setUint32(0, W); d.setUint32(4, H); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  const phys = new Uint8Array(9), p = new DataView(phys.buffer);
  p.setUint32(0, Math.round(dpi / 0.0254)); p.setUint32(4, Math.round(dpi / 0.0254)); phys[8] = 1;
  await sink.push(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
  await sink.push(pngChunk('IHDR', ihdr)); await sink.push(pngChunk('sRGB', new Uint8Array(1))); await sink.push(pngChunk('pHYs', phys));
  const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(), r = cs.readable.getReader();
  const pump = (async () => { for (;;) { const { done, value } = await r.read(); if (done) break; await sink.push(pngChunk('IDAT', value)); } })();
  let prev = new Uint8Array(len), row = new Uint8Array(len);
  return {
    async write(rgba, rows) {
      const out = new Uint8Array((len + 1) * rows);
      for (let y = 0; y < rows; y++) {
        let s = y * W * 4;
        if (alpha) row.set(rgba.subarray(s, s + len));
        else for (let i = 0; i < len; i += 3, s += 4) { row[i] = rgba[s]; row[i+1] = rgba[s+1]; row[i+2] = rgba[s+2]; }
        let o = y * (len + 1); out[o++] = 4;   // مرشح Paeth
        for (let i = 0; i < len; i++) {
          const a = i >= bpp ? row[i-bpp] : 0, b = prev[i], c = i >= bpp ? prev[i-bpp] : 0;
          const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
          out[o+i] = row[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        }
        const t = prev; prev = row; row = t;
      }
      await w.write(out);
    },
    async finish() { await w.close(); await pump; await sink.push(pngChunk('IEND', new Uint8Array(0))); return sink.close('image/png'); }
  };
}

/* مُرمِّز JPEG تدفقي (4:4:4) لأن canvas لا يتحمل المقاسات الضخمة */
const ZZ = [0,1,8,16,9,2,3,10,17,24,32,25,18,11,4,5,12,19,26,33,40,48,41,34,27,20,13,6,7,14,21,28,35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63];
const QL = [16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99];
const QC = [17,18,24,47,99,99,99,99,18,21,26,66,99,99,99,99,24,26,56,99,99,99,99,99,47,66,99,99,99,99,99,99,...Array(32).fill(99)];
const unhex = s => s.match(/../g).map(h => parseInt(h, 16));
const HUFF = [
  { id:0x00, bits:[0,1,5,1,1,1,1,1,1,0,0,0,0,0,0,0], vals:[0,1,2,3,4,5,6,7,8,9,10,11] },
  { id:0x10, bits:[0,2,1,3,3,2,4,3,5,5,4,4,0,0,1,125], vals:unhex('01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa') },
  { id:0x01, bits:[0,3,1,1,1,1,1,1,1,1,1,0,0,0,0,0], vals:[0,1,2,3,4,5,6,7,8,9,10,11] },
  { id:0x11, bits:[0,2,1,2,4,4,3,4,7,5,4,4,0,1,2,119], vals:unhex('000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa') }
];
function huffTable({ bits, vals }) {
  const code = new Int32Array(256), len = new Int32Array(256);
  let c = 0, k = 0;
  for (let l = 1; l <= 16; l++) { for (let i = 0; i < bits[l-1]; i++, k++, c++) { code[vals[k]] = c; len[vals[k]] = l; } c <<= 1; }
  return { code, len };
}
function fdct(d) {
  for (let pass = 0; pass < 2; pass++) {
    const st = pass ? 8 : 1, nx = pass ? 1 : 8;
    for (let i = 0, o = 0; i < 8; i++, o += nx) {
      const a = d[o], b = d[o+st], c = d[o+2*st], e = d[o+3*st], f = d[o+4*st], g = d[o+5*st], h = d[o+6*st], k = d[o+7*st];
      const t0 = a + k, t7 = a - k, t1 = b + h, t6 = b - h, t2 = c + g, t5 = c - g, t3 = e + f, t4 = e - f;
      let p10 = t0 + t3; const p13 = t0 - t3; let p11 = t1 + t2, p12 = t1 - t2;
      d[o] = p10 + p11; d[o+4*st] = p10 - p11;
      const z1 = (p12 + p13) * 0.707106781;
      d[o+2*st] = p13 + z1; d[o+6*st] = p13 - z1;
      p10 = t4 + t5; p11 = t5 + t6; p12 = t6 + t7;
      const z5 = (p10 - p12) * 0.382683433, z2 = 0.5411961 * p10 + z5, z4 = 1.306562965 * p12 + z5, z3 = p11 * 0.707106781;
      const z11 = t7 + z3, z13 = t7 - z3;
      d[o+5*st] = z13 + z2; d[o+3*st] = z13 - z2; d[o+st] = z11 + z4; d[o+7*st] = z11 - z4;
    }
  }
}
async function jpegEncoder(W, H, quality, dpi, sink) {
  const q = clamp(Math.round(quality), 1, 100), sc = q < 50 ? 5000 / q : 200 - q * 2;
  const tables = [QL, QC].map(t => t.map(v => clamp(Math.floor((v * sc + 50) / 100), 1, 255)));
  const aan = [1, 1.387039845, 1.306562965, 1.175875602, 1, 0.785694958, 0.5411961, 0.275899379];
  const div = tables.map(t => Float32Array.from(t, (v, i) => 1 / (v * aan[i >> 3] * aan[i & 7] * 8)));
  const huff = HUFF.map(huffTable);
  const head = [0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0, 0xFF, 0xDB, 0, 132];
  tables.forEach((t, i) => { head.push(i); for (let k = 0; k < 64; k++) head.push(t[ZZ[k]]); });
  head.push(0xFF, 0xC0, 0, 17, 8, H >> 8, H & 255, W >> 8, W & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1);
  const dhtLen = 2 + HUFF.reduce((n, h) => n + 17 + h.vals.length, 0);
  head.push(0xFF, 0xC4, dhtLen >> 8, dhtLen & 255);
  HUFF.forEach(h => head.push(h.id, ...h.bits, ...h.vals));
  head.push(0xFF, 0xDA, 0, 12, 3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0);
  await sink.push(new Uint8Array(head));

  let out = new Uint8Array(1 << 16), n = 0, buf = 0, cnt = 0;
  const full = [];
  const byte = b => { out[n++] = b; if (n === out.length) { full.push(out); out = new Uint8Array(1 << 16); n = 0; } };
  const put = (code, len) => {
    buf = (buf << len) | code; cnt += len;
    while (cnt >= 8) { const b = (buf >>> (cnt - 8)) & 255; byte(b); if (b === 255) byte(0); cnt -= 8; }
    buf &= (1 << cnt) - 1;
  };
  const block = [new Float32Array(64), new Float32Array(64), new Float32Array(64)], zz = new Int32Array(64), dc = [0, 0, 0];
  const encode = (c) => {
    const d = block[c], t = c ? 1 : 0, f = div[t], HD = huff[t*2], HA = huff[t*2+1];
    fdct(d);
    for (let i = 0; i < 64; i++) { const j = ZZ[i], v = d[j] * f[j]; zz[i] = v < 0 ? -((0.5 - v) | 0) : (v + 0.5) | 0; }
    const diff = zz[0] - dc[c]; dc[c] = zz[0];
    let s = 32 - Math.clz32(Math.abs(diff));
    put(HD.code[s], HD.len[s]); if (s) put((diff < 0 ? diff - 1 : diff) & ((1 << s) - 1), s);
    let last = 63; while (last && !zz[last]) last--;
    let run = 0;
    for (let i = 1; i <= last; i++) {
      const v = zz[i];
      if (!v) { run++; continue; }
      while (run > 15) { put(HA.code[0xF0], HA.len[0xF0]); run -= 16; }
      s = 32 - Math.clz32(Math.abs(v));
      const sym = (run << 4) | s; put(HA.code[sym], HA.len[sym]); put((v < 0 ? v - 1 : v) & ((1 << s) - 1), s); run = 0;
    }
    if (last < 63) put(HA.code[0], HA.len[0]);
  };
  return {
    async write(rgba, rows) {
      for (let by = 0; by < rows; by += 8) {
        for (let bx = 0; bx < W; bx += 8) {
          for (let y = 0; y < 8; y++) {
            const py = Math.min(by + y, rows - 1) * W;
            for (let x = 0; x < 8; x++) {
              const s = (py + Math.min(bx + x, W - 1)) * 4, a = rgba[s+3];
              let r = rgba[s], g = rgba[s+1], b = rgba[s+2];
              if (a < 255) { const k = a / 255, bg = 255 * (1 - k); r = r * k + bg; g = g * k + bg; b = b * k + bg; }
              const i = y * 8 + x;
              block[0][i] = 0.299*r + 0.587*g + 0.114*b - 128;
              block[1][i] = -0.168736*r - 0.331264*g + 0.5*b;
              block[2][i] = 0.5*r - 0.418688*g - 0.081312*b;
            }
          }
          encode(0); encode(1); encode(2);
        }
        while (full.length) await sink.push(full.shift());
      }
    },
    async finish() {
      if (cnt) put((1 << (8 - cnt)) - 1, 8 - cnt);
      while (full.length) await sink.push(full.shift());
      await sink.push(out.slice(0, n)); await sink.push(new Uint8Array([0xFF, 0xD9]));
      return sink.close('image/jpeg');
    }
  };
}
function webpEncoder(W, H, q) {
  const c = mkCanvas(W, H), x = c.getContext('2d');
  let y = 0;
  return {
    async write(rgba, rows) { x.putImageData(new ImageData(new Uint8ClampedArray(rgba.slice().buffer), W, rows), 0, y); y += rows; },
    finish:() => new Promise((res, rej) => c.toBlob(b => b && b.type === 'image/webp' ? res(b) : rej(new Error('webp')), 'image/webp', q / 100))
  };
}

/* يولّد الصورة النهائية ويعيد Blob (أو null لو اتكتبت مباشرة في ملف) */
async function encodeImage({ fmt, q, dpi, file, onProgress, cancelled, tile, strips }) {
  sync(true);
  const { W, H, s } = outSize();
  const rows = strips || clamp(Math.floor(8e6 / (W * 4) / 8) * 8, 8, 512);
  const tw = tile || Math.min(2048, GL.maxTex - 64);
  const sink = makeSink(file);
  const enc = fmt === 'png' ? await pngEncoder(W, H, img.hasAlpha, dpi, sink) : fmt === 'jpg' ? await jpegEncoder(W, H, q, dpi, sink) : webpEncoder(W, H, q);
  const strip = new Uint8Array(W * rows * 4);
  const args = renderArgs(0, 0, 0, 0, W, H, s, s, false);
  try {
    for (let y0 = 0; y0 < H; y0 += rows) {
      const h = Math.min(rows, H - y0);
      for (let x0 = 0; x0 < W; x0 += tw) {
        const w = Math.min(tw, W - x0);
        const px = GL.render(levels[0], Object.assign(args, { x0, y0, w, h }));
        for (let r = 0; r < h; r++) strip.set(px.subarray(r * w * 4, (r + 1) * w * 4), (r * W + x0) * 4);
      }
      if (GL.lost) throw new Error('gpu');
      await enc.write(strip.subarray(0, W * h * 4), h);
      onProgress && onProgress((y0 + h) / H);
      await tick();
      if (cancelled && cancelled()) throw new Error('cancel');
    }
    return await enc.finish();
  } catch (e) { await sink.abort(); throw e; }
}

function progress(text, onCancel) {
  const veil = $('#progVeil'), t = E('p', { style:'font-weight:700' }, text), pct = E('div', { class:'pct' }, '0%'), bar = E('i'), eta = E('p', { class:'note' });
  const box = E('div', { class:'pbox' }, pct, E('div', { class:'bar' }, bar), t, eta, key('إلغاء', () => { onCancel(); veil.hidden = true; }, false, 'danger'));
  veil.replaceChildren(box); veil.hidden = false;
  const start = performance.now();
  return {
    text:v => t.textContent = v,
    set:p => {
      pct.textContent = Math.floor(p * 100) + '%'; bar.style.width = p * 100 + '%';
      const left = (performance.now() - start) / 1000 / Math.max(p, 0.001) * (1 - p);
      eta.textContent = p > 0.04 && left > 3 ? (left > 90 ? `فاضل حوالي ${Math.ceil(left / 60)} دقيقة` : `فاضل حوالي ${Math.ceil(left)} ثانية`) : '';
    },
    close:() => veil.hidden = true,
    box
  };
}
function download(blob, name) {
  const url = URL.createObjectURL(blob), a = E('a', { href:url, download:name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
function openExport() {
  if (!img) return toast('افتح صورة الأول');
  if (aiLock()) return;
  if (crop) endCrop(true);
  const veil = $('#exportVeil'), { W, H } = outSize(), mp = W * H / 1e6;
  const webpOk = W <= 16383 && H <= 16383 && mp <= 80;
  if (exp.fmt === 'webp' && !webpOk) exp.fmt = 'jpg';
  const name = E('input', { class:'field', value:exp.name || `NEURAX_${img.name}_${W}x${H}`, dir:'ltr', 'aria-label':'اسم الملف' });
  const edits = activeEdits();
  const paint = () => {
    const fmtKey = (f, t, ok = true) => { const b = key(t, () => { exp.fmt = f; paint(); }, exp.fmt === f, 'num'); b.disabled = !ok; return b; };
    fillWith(sheet,
      E('h3', null, 'تصدير الصورة', E('button', { class:'link', onclick:() => veil.hidden = true }, 'إغلاق')),
      E('div', { class:'grid g3' }, fmtKey('png', 'PNG'), fmtKey('jpg', 'JPG'), fmtKey('webp', 'WEBP', webpOk)),
      note(exp.fmt === 'png' ? 'PNG: كل بكسل زي ما هو بالظبط، والملف كبير.' : exp.fmt === 'jpg' ? 'JPG: ملف أصغر بكتير وبيشتغل لحد 65535 بكسل.' : 'WEBP: أصغر ملف، لحد 16383 بكسل للضلع.'),
      ...(exp.fmt === 'png' ? [] : [dial({ label:'الجودة', min:40, max:100, def:94, get:() => exp.q, set:v => { exp.q = v; }, unit:'%' })]),
      ...(exp.fmt === 'webp' ? [] : [E('div', { class:'row' }, E('span', { class:'note' }, 'دقة الطباعة DPI'), [72, 150, 300, 600].map(v => key(String(v), () => { exp.dpi = v; paint(); }, exp.dpi === v, 'num')))]),
      name,
      E('div', { class:'spec' }, `${W} × ${H}`, E('br'), `${mp.toFixed(1)} MP`),
      E('p', { class:'note' + (edits.length ? ' warn' : '') }, edits.length ? 'التعديلات اللي هتتطبق: ' + edits.join('، ') : 'من غير أي تعديل على الألوان أو الإضاءة.'),
      mp > 150 ? E('p', { class:'note warn' }, 'المقاس ده ضخم: التصدير هياخد وقت، وخلي الشاشة مفتوحة. لو المتصفح قفل الصفحة جرّب JPG أو مقاس أصغر.') : null,
      key('صدّر الصورة', () => { exp.name = ''; doExport(name.value.trim() || 'NEURAX'); }, false, 'primary block')
    );
  };
  const sheet = E('div', { class:'sheet' });
  veil.replaceChildren(sheet); paint(); veil.hidden = false;
}
async function doExport(name) {
  const fmt = exp.fmt, ext = fmt, { W, H } = outSize();
  const fileName = name.replace(/[\\/:*?"<>|]+/g, '_') + '.' + ext;
  let file = null;
  if (W * H > 200e6 && fmt === 'png' && window.showSaveFilePicker && matchMedia('(pointer: fine)').matches) {   // الكتابة على القرص مباشرة للملفات العملاقة على الكمبيوتر
    try { file = await (await window.showSaveFilePicker({ suggestedName:fileName })).createWritable(); }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  $('#exportVeil').hidden = true;
  if (fmt === 'png' && !window.CompressionStream) return toast('المتصفح ده قديم على تصدير PNG، اختار JPG');
  let stop = false, wake = null;
  const job = progress(`بنجهّز ${iso(W + '×' + H)}…`, () => { stop = true; });
  try { wake = navigator.wakeLock && await navigator.wakeLock.request('screen'); } catch {}
  try {
    const blob = await encodeImage({ fmt, q:exp.q, dpi:exp.dpi, file, onProgress:job.set, cancelled:() => stop });
    if (blob) download(blob, fileName);
    const size = blob ? (blob.size > 1048576 ? (blob.size / 1048576).toFixed(1) + ' MB' : Math.ceil(blob.size / 1024) + ' KB') : '';
    fillWith(job.box, E('div', { class:'pct' }, '✓'), E('p', { style:'font-weight:800' }, 'الصورة اتحفظت'), E('p', { class:'note', dir:'ltr' }, `${fileName}  ${size}`),
      blob ? key('نزّلها تاني', () => download(blob, fileName), false, 'block') : null, key('تمام', job.close, false, 'primary block'));
  } catch (e) {
    job.close();
    if (e.message !== 'cancel') { console.error(e); toast('التصدير وقف: الجهاز مش مستحمل المقاس ده. جرّب JPG أو مقاس أصغر.', 6000); }
    else toast('اتلغى التصدير');
  } finally { wake && wake.release().catch(() => {}); requestRender(); }
}

/* =====================================================================
   فتح الصور وربط الأزرار
   ===================================================================== */
async function openFile(file) {
  if (!file) return;
  busy(true);
  try {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation:'from-image', premultiplyAlpha:'none' }); }
    catch {
      const url = URL.createObjectURL(file), im = new Image(); im.src = url; await im.decode();
      bmp = mkCanvas(im.naturalWidth, im.naturalHeight); bmp.getContext('2d').drawImage(im, 0, 0); URL.revokeObjectURL(url);
    }
    loadBitmap(bmp, (file.name || 'image').replace(/\.[^.]+$/, '').slice(0, 40), /png|webp|gif|avif|svg/i.test(file.type));
  } catch (e) { console.error(e); toast('الملف ده مش صورة نقدر نفتحها'); }
  finally { busy(false); }
}
function loadBitmap(bmp, name, mayAlpha) {
  let hasAlpha = false;
  if (mayAlpha) {
    const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), c = mkCanvas(Math.ceil(bmp.width * k), Math.ceil(bmp.height * k)), x = c.getContext('2d', { willReadFrequently:true });
    x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { hasAlpha = true; break; }
  }
  img = { name, orig:bmp, base:bmp, hasAlpha };
  S = DEF(); committed = JSON.stringify(S); undoStack = []; redoStack = [];
  stopAI(); geo = null; geoOrig = null; ai = null; built = {}; crop = null; probe = null; cursor = null; tool = 'pan'; exp.name = ''; histKey = '';
  brush.stampFrom = brush.stampOff = null;
  clearTimeout(matTimer); freeMat(); matTouched = false; matUI.all = null;
  $('#empty').hidden = true; $('#modebar').hidden = true; $('#inspector').hidden = true; $('#pickBtn').classList.remove('on');
  resize(); sync(true); fitView(); renderPanel(); updateHistoryButtons(); requestRender();
}

const fileInput = $('#fileInput');
const pickFile = () => { fileInput.value = ''; fileInput.click(); };
fileInput.addEventListener('change', () => openFile(fileInput.files[0]));
$('#openBtn').addEventListener('click', pickFile);
$('#emptyOpen').addEventListener('click', pickFile);
$('#exportBtn').addEventListener('click', openExport);
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#autoBtn').addEventListener('click', autoEnhance);
$('#resetAllBtn').addEventListener('click', () => {
  if (!img || aiLock()) return;
  if (crop) endCrop(false);
  S = DEF(); ai = null; built.prep = null; freeMat(); matTouched = false; if (geo) setSource(geo.c); commit(); renderPanel(); fitView(); requestRender();
  toast('اتصفّرت كل الإعدادات. تقدر ترجعها بزر التراجع.');
});
$('#resetTabBtn').addEventListener('click', () => {
  if (crop) endCrop(false);
  const d = DEF(); for (const k of TABS.find(x => x[0] === tab)[4]) S[k] = d[k];
  commit(); renderPanel(); requestRender();
});
$('#panelToggle').addEventListener('click', () => { const p = $('#panel'); p.classList.toggle('closed'); $('#panelToggle').style.transform = p.classList.contains('closed') ? 'rotate(180deg)' : ''; });
$('#splitBtn').addEventListener('click', e => { compare = !compare; e.currentTarget.classList.toggle('on', compare); if (compare) splitX = 0.5; requestRender(); });
const holdBtn = $('#holdBtn');
const hold = v => { holding = v && !!img; holdBtn.classList.toggle('on', holding); requestRender(); };
holdBtn.addEventListener('pointerdown', e => { try { holdBtn.setPointerCapture(e.pointerId); } catch {} hold(true); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => holdBtn.addEventListener(n, () => hold(false)));
holdBtn.addEventListener('contextmenu', e => e.preventDefault());
function toggleGrid() { gridOn = !gridOn; $('#gridBtn').classList.toggle('on', gridOn); if (tab === 'pixel') renderPanel(); requestRender(); }
$('#gridBtn').addEventListener('click', toggleGrid);
$('#pickBtn').addEventListener('click', e => {
  tool = tool === 'pick' ? 'pan' : 'pick'; e.currentTarget.classList.toggle('on', tool === 'pick');
  if (tool !== 'pick') { $('#inspector').hidden = true; probe = null; }
  else if (geo) inspect({ x:clamp(view.cx, 0, geo.w - 1), y:clamp(view.cy, 0, geo.h - 1) });
  if (tab === 'pixel') renderPanel(); requestRender();
});
$('#zoomIn').addEventListener('click', () => zoomAt(view.zoom * 1.6));
$('#zoomOut').addEventListener('click', () => zoomAt(view.zoom / 1.6));
$('#zoomFit').addEventListener('click', () => { fitView(); requestRender(); });
$('#zoomOne').addEventListener('click', () => geo && zoomAt(outSize().s / dpr));

const empty = $('#empty');
['dragenter', 'dragover'].forEach(n => stage.addEventListener(n, e => { e.preventDefault(); empty.classList.add('drag'); }));
['dragleave', 'drop'].forEach(n => stage.addEventListener(n, e => { e.preventDefault(); empty.classList.remove('drag'); }));
stage.addEventListener('drop', e => openFile(e.dataTransfer.files[0]));
window.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (f) openFile(f); });
window.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && k === 'y') { e.preventDefault(); redo(); }
  else if (mod && k === 'o') { e.preventDefault(); pickFile(); }
  else if (mod && k === 's') { e.preventDefault(); openExport(); }
  else if (k === ' ' && e.target === document.body) { e.preventDefault(); hold(true); }
  else if (k === '+' || k === '=') zoomAt(view.zoom * 1.4);
  else if (k === '-') zoomAt(view.zoom / 1.4);
  else if (k === '0') { fitView(); requestRender(); }
  else if (k === '1' && geo) zoomAt(outSize().s / dpr);
});
window.addEventListener('keyup', e => { if (e.key === ' ') hold(false); });

if (!GL.init()) {
  $('#empty').replaceChildren(E('h1', null, 'المتصفح ده مش بيدعم WebGL2'), E('p', null, 'افتح البرنامج في Chrome محدّث.'));
  return;
}
GL.onRestore = () => { levels = []; maps = null; curveTex = null; built = {}; geo = null; requestRender(); };
new ResizeObserver(resize).observe(stage);
$('#gridBtn').classList.add('on');
renderPanel(); updateHistoryButtons(); resize();

/* واجهة صغيرة للفحص الآلي */
window.NEURAX = {
  get state() { return S; }, get view() { return view; }, get geo() { return geo; }, get levels() { return levels; },
  set(patch) { Object.assign(S, patch); commit(); renderPanel(); requestRender(); },
  encode:o => encodeImage(Object.assign({ q:94, dpi:300 }, o)), outSize, sync, loadBitmap, undo, redo,
  viewAt(x, y, z) { view.cx = x; view.cy = y; view.zoom = z; requestRender(); }, get mat() { return mat; }, matUI, get ai() { return ai; }, get busy() { return !!aiJob; }
};

/* سلوك تطبيق التليفون: من غير قايمة ضغطة مطولة ولا سحب ولا اختصارات أدوات المطورين */
const typing = e => e.target instanceof Element && !!e.target.closest('input[type=text],input[type=number],textarea');
['contextmenu', 'selectstart', 'dragstart'].forEach(n => document.addEventListener(n, e => { if (!typing(e)) e.preventDefault(); }, true));
window.addEventListener('keydown', e => {
  const c = e.code, mod = e.ctrlKey || e.metaKey;
  const own = mod && !e.altKey && (typing(e) ? /^Key[ACVXZY]$/.test(c) && !e.shiftKey : /^Key[ZYOS]$/.test(c) && (!e.shiftKey || c === 'KeyZ'));
  if (/^F\d+$/.test(c) || c === 'ContextMenu' || ((mod || e.altKey) && !own && !e.getModifierState('AltGraph'))) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
['copy', 'cut'].forEach(n => document.addEventListener(n, e => { if (!typing(e)) e.preventDefault(); }, true));
['auxclick', 'mousedown'].forEach(n => document.addEventListener(n, e => { if (e.button > 0) e.preventDefault(); }, true));   // الزرار الأوسط واليمين
window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive:false, capture:true });
['gesturestart', 'dragover', 'drop'].forEach(n => window.addEventListener(n, e => e.preventDefault()));   // ملف يتسحب بره مساحة الصورة مايفتحش صفحة
/* زرار الرجوع ما يعملش حاجة: خطوة زيادة في السجل، ولو المستخدم رجع منها بنقدّمه تاني.
   المتصفح بيعتمد الخطوة بس لو اتعملت بعد لمسة من المستخدم */
const holdBack = () => {
  if (history.state && history.state.nx === 'top') return;
  history.replaceState({ nx:'base' }, '');
  history.pushState({ nx:'top' }, '');
};
['pointerup', 'touchend', 'click', 'keydown'].forEach(n => window.addEventListener(n, holdBack, true));
window.addEventListener('popstate', e => { if (e.state && e.state.nx === 'base') history.forward(); });
})();
