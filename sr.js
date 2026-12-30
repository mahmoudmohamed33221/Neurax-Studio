/* =====================================================================
   NEURAX SR — تكبير بالشبكات العصبية على كارت الشاشة (WebGL2) بدون إنترنت
   سريع: realesr-general-x4v3 (SRVGGNet) © 2021 Xintao Wang — BSD-3-Clause
   أقصى جودة: 4x-HFA2k (ESRGAN / RRDBNet 64×23) تدريب Helaman — CC BY 4.0
     الأوزان مأخوذة من مشروع Upscayl (صيغة ncnn) ومضغوطة هنا إلى 10 بت
   ===================================================================== */
const SR = (() => {
  const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
`;
  const HEADM = `#version 300 es
precision mediump float; precision highp int; precision mediump sampler2D; precision mediump sampler2DArray;
`;

  /* ---------- أدوات كارت الشاشة ---------- */
  function device() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const gl = canvas.getContext('webgl2', { antialias:false, depth:false, stencil:false, preserveDrawingBuffer:false, powerPreference:'high-performance' });
    if (!gl) throw new Error('webgl');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('float');
    const DRAW = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.COLOR_ATTACHMENT3];
    const alive = () => { if (gl.isContextLost()) throw new Error('lost'); };
    const program = fs => {
      const sh = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
      const p = gl.createProgram();
      const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { alive(); throw new Error('shader: ' + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p))); }
      p.locs = {};
      return p;
    };
    const loc = (p, n) => n in p.locs ? p.locs[n] : (p.locs[n] = gl.getUniformLocation(p, n));
    const nearest = target => {
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    };
    const tex2d = (w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); nearest(gl.TEXTURE_2D);
      const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fbo };
    };
    const texArr = (w, h, layers, fmt = gl.RGBA16F) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, w, h, layers); nearest(gl.TEXTURE_2D_ARRAY);
      return t;
    };
    /* إطار يكتب في 4 طبقات متتالية مرة واحدة */
    const fbo4 = (t, first) => {
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let j = 0; j < 4; j++) gl.framebufferTextureLayer(gl.FRAMEBUFFER, DRAW[j], t, 0, first + j);
      gl.drawBuffers(DRAW);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { alive(); throw new Error('float'); }
      return f;
    };
    const stack = (w, h, layers) => { const t = texArr(w, h, layers); return { t, f:Array.from({ length:layers / 4 }, (_, s) => fbo4(t, 4 * s)) }; };
    const bind = (unit, t, target = gl.TEXTURE_2D_ARRAY) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); };
    const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* انتظار كارت الشاشة من غير ما الواجهة تقف (ومن غير ما يبطأ لو الصفحة في الخلفية) */
    const pause = () => new Promise(ok => {
      if (!document.hidden) return setTimeout(ok, 2);
      const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0);
    });
    const wait = async () => {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      for (;;) {
        await pause(); alive();
        const r = gl.clientWaitSync(sync, 0, 0);
        if (r === gl.WAIT_FAILED) throw new Error('gpu');
        if (r !== gl.TIMEOUT_EXPIRED) break;
      }
      gl.deleteSync(sync);
    };
    let pbo = null;
    const read = async (fbo, w, h) => {
      const px = new Uint8ClampedArray(w * h * 4);
      pbo = pbo || gl.createBuffer();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, px.length, gl.STREAM_READ);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      await wait();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return px;
    };
    const check = () => { alive(); if (gl.getError() === gl.OUT_OF_MEMORY) throw new Error('memory'); };
    const dispose = () => { const x = gl.getExtension('WEBGL_lose_context'); x && x.loseContext(); };   // تحرير الذاكرة فوراً
    return { gl, program, loc, tex2d, texArr, fbo4, stack, bind, draw, wait, read, alive, check, dispose };
  }

  /* ---------- أدوات البكسلات ---------- */
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width:w, height:h });
  function reader(w, h) {
    const c = canvasOf(w, h), x = c.getContext('2d', { willReadFrequently:true });
    if (!x) throw new Error('memory');
    return (src, sx, sy, sw, sh) => { x.clearRect(0, 0, sw, sh); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh); return x.getImageData(0, 0, sw, sh).data; };
  }
  /* تقسيم متساوي: ضلع صغير = جزء واحد من غير تداخل */
  function splitAxis(full, len, core, pad) {
    if (full <= core + 2 * pad) return { step:len, input:full };
    const step = Math.ceil(len / Math.ceil(len / core));
    return { step, input:Math.min(full, step + 2 * pad) };
  }
  function boxBlur(d, w, h) {
    const t = new Float32Array(d.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let i = -2; i <= 2; i++) s += d[(y * w + Math.min(w - 1, Math.max(0, x + i))) * 3 + c];
      t[(y * w + x) * 3 + c] = s / 5;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      let s = 0; for (let i = -2; i <= 2; i++) s += t[(Math.min(h - 1, Math.max(0, y + i)) * w + x) * 3 + c];
      d[(y * w + x) * 3 + c] = s / 5;
    }
  }
  /* نرجّع ألوان وإضاءة الأصل (الترددات الواطية فقط) ونسيب تفاصيل الموديل */
  function colorFix(hr, lr, w, h, k) {
    const W = w * k, H = h * k, d = new Float32Array(w * h * 3), n = 1 / (k * k);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < k; j++) for (let i = 0, o = ((y * k + j) * W + x * k) * 4; i < k; i++, o += 4) { r += hr[o]; g += hr[o + 1]; b += hr[o + 2]; }
      const p = (y * w + x) * 3, q = (y * w + x) * 4;
      d[p] = lr[q] - r * n; d[p + 1] = lr[q + 1] - g * n; d[p + 2] = lr[q + 2] - b * n;
    }
    boxBlur(d, w, h); boxBlur(d, w, h);
    const x0 = new Int32Array(W), x1 = new Int32Array(W), tx = new Float32Array(W);
    for (let X = 0; X < W; X++) {
      const f = Math.min(w - 1, Math.max(0, (X + 0.5) / k - 0.5));
      x0[X] = (f | 0) * 3; x1[X] = Math.min(w - 1, (f | 0) + 1) * 3; tx[X] = f - (f | 0);
    }
    for (let Y = 0; Y < H; Y++) {
      const f = Math.min(h - 1, Math.max(0, (Y + 0.5) / k - 0.5)), y0 = f | 0, ty = f - y0;
      const a = y0 * w * 3, b = Math.min(h - 1, y0 + 1) * w * 3;
      for (let X = 0, o = Y * W * 4; X < W; X++, o += 4) {
        const l = x0[X], r = x1[X], t = tx[X];
        for (let c = 0; c < 3; c++) {
          const u = d[a + l + c] + (d[a + r + c] - d[a + l + c]) * t, v = d[b + l + c] + (d[b + r + c] - d[b + l + c]) * t;
          hr[o + c] = hr[o + c] + u + (v - u) * ty;
        }
      }
    }
  }
  /* تصغير بمتوسط المساحة (لتكبير ×2 أو ×1) */
  function shrink(px, W, H, f) {
    const w = W / f, h = H / f, out = new Uint8ClampedArray(w * h * 4), n = 1 / (f * f);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < f; j++) for (let i = 0, o = ((y * f + j) * W + x * f) * 4; i < f; i++, o += 4) { r += px[o]; g += px[o + 1]; b += px[o + 2]; }
      const p = (y * w + x) * 4;
      out[p] = r * n; out[p + 1] = g * n; out[p + 2] = b * n; out[p + 3] = 255;
    }
    return out;
  }
  /* تدرج شفافية على حواف الجزء عشان مفيش خط بين الأجزاء */
  function feather(px, w, h, l, t, r, b) {
    for (let y = 0; y < h; y++) {
      let ay = 1;
      if (y < t) ay = (y + 0.5) / t;
      if (y >= h - b) ay = Math.min(ay, (h - y - 0.5) / b);
      for (let x = 0; x < w; x++) {
        let a = ay;
        if (x < l) a = Math.min(a, (x + 0.5) / l);
        if (x >= w - r) a = Math.min(a, (w - x - 0.5) / r);
        if (a < 1) px[(y * w + x) * 4 + 3] = 255 * a;
      }
    }
  }
  /* جزء سادة وغامق (خلفية ملساء) مش محتاج الموديل الكبير */
  function isFlat(d, w, h) {
    const L = new Float32Array(w * h);
    let sum = 0, busy = 0;
    for (let i = 0; i < w * h; i++) { L[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]; sum += L[i]; }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (Math.abs(4 * L[p] - L[p - 1] - L[p + 1] - L[p - w] - L[p + w]) > 10) busy++;
    }
    return busy < 0.005 * w * h && sum < 40 * w * h;
  }
  function makeOutput(W, H) {
    const out = canvasOf(W, H), x = out.getContext('2d');
    if (!x) throw new Error('memory');
    x.fillRect(W - 1, H - 1, 1, 1);          // نتأكد إن المتصفح قبل المقاس فعلاً
    if (x.getImageData(W - 1, H - 1, 1, 1).data[3] !== 255) throw new Error('memory');
    x.clearRect(W - 1, H - 1, 1, 1);
    return out;
  }
  function half2float(h) {
    const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
    return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
  }
  const b64bytes = b64 => { const s = atob(b64.trim()), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
  const toBytes = w => typeof w === 'string' ? b64bytes(w) : w;   // نص base64 (نسخة الملف الواحد) أو بايتات ملف .bin

  /* =====================================================================
     الموديل السريع: 34 طبقة 3×3 + PReLU ثم إعادة ترتيب البكسلات ×4
     ===================================================================== */
  function fastShader(nIn, act, loop) {
    const len = Math.max(16, 9 * nIn);
    let s = HEAD + 'uniform sampler2DArray uIn; uniform vec4 uB[4], uS[4];\n';
    for (let b = 0; b < 4; b++) s += `layout(std140) uniform W${b}{ mat4 w${b}[${len}]; };\nlayout(location=${b}) out vec4 o${b};\n`;
    s += 'void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 x, a=uB[0], b=uB[1], c=uB[2], d=uB[3];\n';
    if (loop) s += `for(int t=0;t<9;t++){ ivec2 q=p+ivec2(t%3-1,t/3-1); for(int i=0;i<${nIn};i++){ x=texelFetch(uIn,ivec3(q,i),0); int k=t*${nIn}+i; a+=w0[k]*x; b+=w1[k]*x; c+=w2[k]*x; d+=w3[k]*x; } }\n`;
    else for (let t = 0; t < 9; t++) for (let i = 0; i < nIn; i++) {
      const k = t * nIn + i;
      s += `x=texelFetch(uIn,ivec3(p+ivec2(${t % 3 - 1},${Math.floor(t / 3) - 1}),${i}),0); a+=w0[${k}]*x; b+=w1[${k}]*x; c+=w2[${k}]*x; d+=w3[${k}]*x;\n`;
    }
    ['a', 'b', 'c', 'd'].forEach((v, i) => { s += act ? `o${i}=max(${v},0.0)+uS[${i}]*min(${v},0.0);\n` : `o${i}=${v};\n`; });
    return s + '}';
  }
  /* 48 قناة إلى 3 قنوات بأربعة أضعاف + الأصل مكبر بأقرب بكسل */
  const FS_SHUFFLE = HEAD + `
uniform sampler2DArray uFeat, uImg; uniform ivec2 uOff; out vec4 o;
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy)+uOff, p=q/4+1, r=q-(q/4)*4;
  int s=r.y*4+r.x; vec3 c=texelFetch(uImg,ivec3(p,0),0).rgb;
  int i0=s, i1=16+s, i2=32+s;
  c.r+=texelFetch(uFeat,ivec3(p,i0>>2),0)[i0&3];
  c.g+=texelFetch(uFeat,ivec3(p,i1>>2),0)[i1&3];
  c.b+=texelFetch(uFeat,ivec3(p,i2>>2),0)[i2&3];
  o=vec4(clamp(c,0.0,1.0),1.0);
}`;
  let FAST = null;
  function unpackFast(weights) {
    if (FAST) return FAST;
    const bytes = toBytes(weights), u = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 1), all = new Float32Array(u.length);
    for (let i = 0; i < u.length; i++) all[i] = half2float(u[i]);
    let at = 0; const take = k => all.subarray(at, at += k);
    const layers = [];
    for (let l = 0; l < 34; l++) {
      const I = l === 0 ? 3 : 64, O = l === 33 ? 48 : 64;
      layers.push({ I, O, W:take(O * I * 9), B:take(O), S:l < 33 ? take(O) : null });
    }
    if (at !== u.length) throw new Error('weights');
    return FAST = layers;
  }
  function fastPass(L, g) {
    const nIn = Math.ceil(L.I / 4), len = Math.max(16, 9 * nIn), buf = new Float32Array(4 * len * 16);
    for (let b = 0; b < 4; b++) for (let t = 0; t < 9; t++) for (let i = 0; i < nIn; i++) {
      const base = (b * len + t * nIn + i) * 16;
      for (let col = 0; col < 4; col++) {
        const ic = 4 * i + col; if (ic >= L.I) continue;
        for (let row = 0; row < 4; row++) buf[base + col * 4 + row] = L.W[((4 * (4 * g + b) + row) * L.I + ic) * 9 + t];
      }
    }
    return { data:buf, size:len * 64, bias:L.B.subarray(16 * g, 16 * g + 16), slope:L.S ? L.S.subarray(16 * g, 16 * g + 16) : null };
  }

  async function runFast(src, opts) {
    const { weights, k = 4, region, into, onProgress, onTile, cancelled, core = 192, pad = 16 } = opts;
    const layers = unpackFast(weights);
    const W = src.width, H = src.height, E = 6;
    const out = into || makeOutput(W * k, H * k), octx = out.getContext('2d');
    const r = region || { x:0, y:0, w:W, h:H };
    const sx = splitAxis(W, r.w, core, pad), sy = splitAxis(H, r.h, core, pad);
    const tw = sx.input, th = sy.input, cw = sx.step, ch = sy.step;
    const grab = reader(tw, th);
    const dev = device(), gl = dev.gl;
    try {
      const conv = (n, act) => { try { return dev.program(fastShader(n, act)); } catch (e) { dev.alive(); console.warn(e.message); return dev.program(fastShader(n, act, true)); } };
      const progFirst = conv(1, true), progBody = conv(16, true), progLast = conv(16, false), progShuf = dev.program(FS_SHUFFLE);
      for (const p of [progFirst, progBody, progLast]) for (let b = 0; b < 4; b++) gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'W' + b), b);

      const passes = [];
      let total = 0;
      layers.forEach((L, l) => { for (let g = 0; g < L.O / 16; g++) { const p = fastPass(L, g); p.layer = l; p.group = g; p.offset = total; total += p.data.byteLength; passes.push(p); } });
      const ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, total, gl.STATIC_DRAW);
      passes.forEach(p => { gl.bufferSubData(gl.UNIFORM_BUFFER, p.offset, p.data); p.data = null; });

      const input = dev.texArr(tw + 2, th + 2, 1, gl.RGBA8);
      const feat = [dev.stack(tw + 2, th + 2, 16), dev.stack(tw + 2, th + 2, 16)];
      const full = dev.tex2d(Math.min(tw, cw + 2 * E) * 4, Math.min(th, ch + 2 * E) * 4);
      dev.check();

      const tiles = [];
      for (let y = r.y; y < r.y + r.h; y += ch) for (let x = r.x; x < r.x + r.w; x += cw) tiles.push([x, y, Math.min(cw, r.x + r.w - x), Math.min(ch, r.y + r.h - y)]);

      let done = 0;
      for (const [x, y, w, h] of tiles) {
        if (cancelled && cancelled()) throw new Error('cancel');
        dev.alive();
        const wx = Math.max(0, Math.min(x - pad, W - tw)), wy = Math.max(0, Math.min(y - pad, H - th));
        const data = grab(src, wx, wy, tw, th);
        dev.bind(0, input);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 1, 1, 0, tw, th, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer));

        gl.viewport(1, 1, tw, th);
        let from = input, to = 0, current = -1, prog = null;
        for (const p of passes) {
          if (p.layer !== current) {
            if (current >= 0) { from = feat[to].t; to ^= 1; }
            current = p.layer;
            prog = current === 0 ? progFirst : current === 33 ? progLast : progBody;
            gl.useProgram(prog);
            dev.bind(0, from); gl.uniform1i(dev.loc(prog, 'uIn'), 0);
            if (current % 4 === 3) gl.flush();
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER, feat[to].f[p.group]);
          for (let b = 0; b < 4; b++) gl.bindBufferRange(gl.UNIFORM_BUFFER, b, ubo, p.offset + b * p.size, p.size);
          gl.uniform4fv(dev.loc(prog, 'uB'), p.bias);
          if (p.slope) gl.uniform4fv(dev.loc(prog, 'uS'), p.slope);
          dev.draw();
        }

        /* ×4 على مساحة أوسع شوية عشان ضبط الألوان ميعملش خط بين الأجزاء */
        const ax = Math.max(0, x - E), ay = Math.max(0, y - E), aw = Math.min(W, x + w + E) - ax, ah = Math.min(H, y + h + E) - ay;
        gl.useProgram(progShuf);
        dev.bind(0, feat[to].t); dev.bind(1, input);
        gl.uniform1i(dev.loc(progShuf, 'uFeat'), 0); gl.uniform1i(dev.loc(progShuf, 'uImg'), 1);
        gl.uniform2i(dev.loc(progShuf, 'uOff'), (ax - wx) * 4, (ay - wy) * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, full.fbo); gl.viewport(0, 0, aw * 4, ah * 4); dev.draw();

        let px = await dev.read(full.fbo, aw * 4, ah * 4);
        colorFix(px, grab(src, ax, ay, aw, ah), aw, ah, 4);
        if (k < 4) px = shrink(px, aw * 4, ah * 4, 4 / k);
        dev.alive();
        octx.putImageData(new ImageData(px, aw * k, ah * k), ax * k, ay * k, (x - ax) * k, (y - ay) * k, w * k, h * k);
        onTile && onTile({ x:x * k, y:y * k, w:w * k, h:h * k });
        onProgress && onProgress(++done / tiles.length, done, tiles.length);
      }
      return { canvas:out };
    } finally { dev.dispose(); }
  }

  /* =====================================================================
     موديل أقصى جودة: RRDBNet (351 طبقة، 16.7 مليون وزن)
     ===================================================================== */
  const HQ = {};
  async function unpackHQ(weights, id) {
    if (HQ[id]) return HQ[id];
    if (typeof DecompressionStream === 'undefined') throw new Error('zip');
    const stream = new Blob([toBytes(weights)]).stream().pipeThrough(new DecompressionStream('deflate'));
    const raw = await new Response(stream).arrayBuffer();
    const N = 13571, u = new Uint16Array(raw, 0, 2 * N);
    const scale = new Float32Array(N), bias = new Float32Array(N);
    for (let i = 0; i < N; i++) { scale[i] = half2float(u[i]); bias[i] = half2float(u[N + i]); }
    const convs = [];
    let v0 = 0, s0 = 0;
    const add = (I, O, chunks) => { convs.push({ I, O, v0, s0, chunks }); v0 += I * O * 9; s0 += O; };
    add(3, 64, [1]);
    for (let r = 0; r < 69; r++) {       // 23 مجموعة × 3 كتل كثيفة
      for (let n = 0; n < 4; n++) add(64 + 32 * n, 32, new Array(2 + n).fill(8));
      add(192, 64, new Array(6).fill(8));
    }
    for (let i = 0; i < 4; i++) add(64, 64, [8, 8]);   // body, up1, up2, hr
    add(64, 3, [16]);
    const packed = new Uint8Array(raw, 4 * N);
    if (packed.length !== v0 / 4 * 5 || s0 !== N) throw new Error('weights');
    return HQ[id] = { convs, scale, bias, packed };
  }
  /* أوزان طبقة واحدة: 10 بت لكل وزن × مقياس القناة */
  function convWeights(net, c) {
    const n = c.I * c.O * 9, out = new Float32Array(n), P = net.packed;
    for (let i = 0, b = c.v0 / 4 * 5; i < n; i += 4, b += 5) {
      const lo = P[b] | P[b + 1] << 8 | P[b + 2] << 16 | P[b + 3] << 24;
      const q0 = lo & 1023, q1 = lo >>> 10 & 1023, q2 = lo >>> 20 & 1023, q3 = lo >>> 30 | P[b + 4] << 2;
      out[i] = q0 > 511 ? q0 - 1024 : q0; out[i + 1] = q1 > 511 ? q1 - 1024 : q1;
      out[i + 2] = q2 > 511 ? q2 - 1024 : q2; out[i + 3] = q3 > 511 ? q3 - 1024 : q3;
    }
    const per = c.I * 9;
    for (let o = 0; o < c.O; o++) { const s = net.scale[c.s0 + o]; for (let i = o * per; i < (o + 1) * per; i++) out[i] *= s; }
    return out;
  }
  /* مخزن أوزان لمجموعة طبقات: كتلة لكل (4 قنوات خرج × جزء دخل) */
  function packGroup(dev, net, convs) {
    const gl = dev.gl;
    let total = 0;
    const plan = convs.map(c => {
      const sizes = c.chunks.map(nl => nl * 9 * 64), off = [];
      for (let g = 0; g < Math.ceil(c.O / 4); g++) off.push(sizes.map(s => { const at = total; total += Math.ceil(s / 256) * 256; return at; }));
      const bias = new Float32Array(Math.ceil(c.O / 16) * 16); bias.set(net.bias.subarray(c.s0, c.s0 + c.O));
      return { O:c.O, c, off, sizes, bias };
    });
    const data = new Float32Array(total / 4);
    for (const p of plan) {
      const c = p.c, W = convWeights(net, c);
      for (let o = 0; o < c.O; o++) {
        const g = o >> 2, row = o & 3;
        for (let j = 0, first = 0; j < c.chunks.length; first += c.chunks[j++] * 4) {
          const nl = c.chunks[j], base = p.off[g][j] / 4;
          for (let i = 0; i < nl * 4 && first + i < c.I; i++) {
            let from = (o * c.I + first + i) * 9, to = base + (i >> 2) * 16 + (i & 3) * 4 + row;
            for (let t = 0; t < 9; t++, to += nl * 16) data[to] = W[from + t];
          }
        }
      }
    }
    const ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, data, gl.STATIC_DRAW);
    plan.forEach(p => { p.ubo = ubo; delete p.c; });
    return plan;
  }

  /* طبقة 3×3 لجزء من الدخل (nl تكسلات) تكتب 16 قناة؛ up = الدخل مكبر ×2 بأقرب بكسل */
  function hqShader(nl, up) {
    let s = HEADM + 'uniform sampler2DArray uIn, uBase; uniform int uLayer0, uBaseLayer; uniform float uLeak, uScale, uBaseOn; uniform highp vec4 uB[4];\n';
    if (up) s += 'uniform ivec2 uOutOrg, uInOrg;\n';
    for (let b = 0; b < 4; b++) s += `layout(std140) uniform W${b}{ highp mat4 w${b}[${9 * nl}]; };\nlayout(location=${b}) out vec4 o${b};\n`;
    s += 'void main(){ ivec2 p=ivec2(gl_FragCoord.xy), q; highp vec4 a=uB[0], b=uB[1], c=uB[2], d=uB[3]; vec4 x;\n';
    for (let t = 0; t < 9; t++) {
      const off = `ivec2(${t % 3 - 1},${(t / 3 | 0) - 1})`;
      s += up ? `q=((p-1+uOutOrg+${off})>>1)-uInOrg+1;\n` : `q=p+${off};\n`;
      for (let i = 0; i < nl; i++) {
        const k = t * nl + i;
        s += `x=texelFetch(uIn,ivec3(q,uLayer0+${i}),0); x=max(x,uLeak*x); a+=w0[${k}]*x; b+=w1[${k}]*x; c+=w2[${k}]*x; d+=w3[${k}]*x;\n`;
      }
    }
    ['a', 'b', 'c', 'd'].forEach((v, j) => { s += `o${j}=uScale*${v}+uBaseOn*texelFetch(uBase,ivec3(p,uBaseLayer+${j}),0);\n`; });
    return s + '}';
  }
  function lastShader() {
    let s = HEADM + 'uniform sampler2DArray uIn; uniform ivec2 uOff, uVp; uniform float uLeak; uniform highp vec4 uB; layout(std140) uniform W0{ highp mat4 w0[144]; }; out vec4 o;\n';
    s += 'void main(){ ivec2 p=ivec2(gl_FragCoord.xy)-uVp+uOff; highp vec4 a=uB; vec4 x;\n';
    for (let t = 0; t < 9; t++) for (let i = 0; i < 16; i++) s += `x=texelFetch(uIn,ivec3(p+ivec2(${t % 3 - 1},${(t / 3 | 0) - 1}),${i}),0); x=max(x,uLeak*x); a+=w0[${t * 16 + i}]*x;\n`;
    return s + 'o=vec4(clamp(a.rgb,0.0,1.0),1.0);}';
  }
  const FS_ADD = HEADM + `
uniform sampler2DArray uA, uC; uniform int uLayer;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy);
  o0=texelFetch(uA,ivec3(p,uLayer),0)+0.2*texelFetch(uC,ivec3(p,uLayer),0);
  o1=texelFetch(uA,ivec3(p,uLayer+1),0)+0.2*texelFetch(uC,ivec3(p,uLayer+1),0);
  o2=texelFetch(uA,ivec3(p,uLayer+2),0)+0.2*texelFetch(uC,ivec3(p,uLayer+2),0);
  o3=texelFetch(uA,ivec3(p,uLayer+3),0)+0.2*texelFetch(uC,ivec3(p,uLayer+3),0);
}`;

  /* opts: into (ناتج الموديل السريع)، done (أجزاء خلصت قبل كده)، focus (مكان النظر)، skipFlat، composite */
  async function runHQ(src, opts) {
    const { weights, k = 4, into, focus, region, skipFlat = true, done = new Set(), composite = 'source-over', onStage, onProgress, onTile, cancelled, core = 192, pad = 16 } = opts;
    onStage && onStage('unpack');
    const net = await unpackHQ(weights, opts.net || 'hfa');
    const W = src.width, H = src.height, M = 4, BLK = 64;
    let out = into;
    if (!out) { out = makeOutput(W * k, H * k); const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W * k, H * k); }
    const octx = out.getContext('2d');
    if (!octx) throw new Error('memory');
    const r = region || { x:0, y:0, w:W, h:H };
    const sx = splitAxis(W, r.w, core, pad), sy = splitAxis(H, r.h, core, pad);
    const tw = sx.input, th = sy.input, cw = sx.step, ch = sy.step;
    const grab = reader(tw, th);

    const fx = focus ? focus.x : r.x + r.w / 2, fy = focus ? focus.y : r.y + r.h / 2;
    const work = [];
    let flat = 0;
    for (let j = 0, y = r.y; y < r.y + r.h; y += ch, j++) for (let i = 0, x = r.x; x < r.x + r.w; x += cw, i++) {
      const t = { i, j, x, y, w:Math.min(cw, r.x + r.w - x), h:Math.min(ch, r.y + r.h - y), key:i + ',' + j };
      if (done.has(t.key)) continue;
      if (skipFlat && isFlat(grab(src, t.x, t.y, t.w, t.h), t.w, t.h)) { flat++; continue; }
      t.d = Math.hypot(x + t.w / 2 - fx, y + t.h / 2 - fy);
      work.push(t);
    }
    work.sort((a, b) => a.d - b.d);
    if (!work.length) return { canvas:out, done, count:0, flat };

    const tempC = canvasOf(1, 1);
    onStage && onStage('gpu');
    const dev = device(), gl = dev.gl;
    try {
      const P = { first:dev.program(hqShader(1)), conv:dev.program(hqShader(8)), up:dev.program(hqShader(8, true)), last:dev.program(lastShader()), add:dev.program(FS_ADD) };
      for (const p of [P.first, P.conv, P.up]) {
        for (let b = 0; b < 4; b++) gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'W' + b), b);
        gl.useProgram(p); gl.uniform1i(dev.loc(p, 'uIn'), 0); gl.uniform1i(dev.loc(p, 'uBase'), 1);
      }
      gl.uniformBlockBinding(P.last, gl.getUniformBlockIndex(P.last, 'W0'), 0);
      gl.useProgram(P.last); gl.uniform1i(dev.loc(P.last, 'uIn'), 0);
      gl.useProgram(P.add); gl.uniform1i(dev.loc(P.add, 'uA'), 0); gl.uniform1i(dev.loc(P.add, 'uC'), 1);

      const first = packGroup(dev, net, net.convs.slice(0, 1))[0];
      const blocks = [];
      for (let b = 0; b < 23; b++) {
        blocks.push(packGroup(dev, net, net.convs.slice(1 + 15 * b, 16 + 15 * b)));
        if (b % 4 === 3) { await dev.wait(); if (cancelled && cancelled()) throw new Error('cancel'); }
      }
      const [body, up1, up2, hr, last] = packGroup(dev, net, net.convs.slice(346));

      const S = tw + 2, T = th + 2;
      const input = dev.texArr(S, T, 1, gl.RGBA8), dummy = dev.texArr(1, 1, 16, gl.RGBA8);
      const fea = dev.stack(S, T, 16), pool = [dev.stack(S, T, 16), dev.stack(S, T, 16), dev.stack(S, T, 16)];
      const dense = [dev.stack(S, T, 8), dev.stack(S, T, 8), dev.stack(S, T, 8), dev.stack(S, T, 8)];
      const s2 = 2 * (BLK + 2) + 2, s4 = 4 * (BLK + 2) + 2;
      const U1 = dev.stack(s2, s2, 16), U2 = dev.stack(s4, s4, 16), U3 = dev.stack(s4, s4, 16);
      const outT = dev.tex2d((cw + 2 * M) * 4, (ch + 2 * M) * 4);
      dev.check();
      gl.clearColor(0, 0, 0, 0);
      const zero = new Float32Array(16);

      /* ins = [النسيج، أول طبقة، معامل LeakyReLU] لكل جزء من الدخل */
      const conv = (prog, w, ins, to, base, scale) => {
        gl.useProgram(prog);
        dev.bind(1, base ? base.t : dummy);
        gl.uniform1f(dev.loc(prog, 'uScale'), scale);
        for (let j = 0; j < ins.length; j++) {
          dev.bind(0, ins[j][0]);
          gl.uniform1i(dev.loc(prog, 'uLayer0'), ins[j][1]);
          gl.uniform1f(dev.loc(prog, 'uLeak'), ins[j][2]);
          gl.uniform1f(dev.loc(prog, 'uBaseOn'), base && j === 0 ? 1 : 0);
          if (j === 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
          for (let s = 0; s < w.O / 16; s++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, to.f[s]);
            for (let b = 0; b < 4; b++) gl.bindBufferRange(gl.UNIFORM_BUFFER, b, w.ubo, w.off[4 * s + b][j], w.sizes[j]);
            gl.uniform4fv(dev.loc(prog, 'uB'), j === 0 ? w.bias.subarray(16 * s, 16 * s + 16) : zero);
            gl.uniform1i(dev.loc(prog, 'uBaseLayer'), 4 * s);
            dev.draw();
          }
        }
        gl.disable(gl.BLEND);
      };
      const both = (tex, leak) => [[tex.t, 0, leak], [tex.t, 8, leak]];
      const rrdb = (w, xin, a, b) => {
        let x = xin;
        [a, b, a].forEach((to, d) => {
          const ins = both(x, 1);
          for (let n = 0; n < 4; n++) { conv(P.conv, w[5 * d + n], ins, dense[n], null, 1); ins.push([dense[n].t, 0, 0.2]); }
          conv(P.conv, w[5 * d + 4], ins, to, x, 0.2);
          x = to; gl.flush();
        });
        gl.useProgram(P.add); dev.bind(0, xin.t); dev.bind(1, x.t);
        for (let s = 0; s < 4; s++) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f[s]); gl.uniform1i(dev.loc(P.add, 'uLayer'), 4 * s); dev.draw(); }
        return b;
      };

      let count = 0;
      for (const t of work) {
        if (cancelled && cancelled()) throw new Error('cancel');
        dev.alive();
        const wx = Math.max(0, Math.min(t.x - pad, W - tw)), wy = Math.max(0, Math.min(t.y - pad, H - th));
        const data = grab(src, wx, wy, tw, th);
        dev.bind(0, input);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 1, 1, 0, tw, th, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer));

        gl.viewport(1, 1, tw, th);
        conv(P.first, first, [[input, 0, 1]], fea, null, 1);
        let cur = fea;
        for (let b = 0; b < 23; b++) {
          const [a, c] = pool.filter(q => q !== cur);
          cur = rrdb(blocks[b], cur, a, c);
          await dev.wait();
          if (cancelled && cancelled()) throw new Error('cancel');
          onProgress && onProgress((count + (b + 1) / 25) / work.length, count, work.length);
          gl.viewport(1, 1, tw, th);
        }
        const trunk = pool.find(q => q !== cur);
        conv(P.conv, body, both(cur, 1), trunk, fea, 1);

        /* التكبير ×4 على بلوكات صغيرة */
        const ax = Math.max(0, t.x - M), ay = Math.max(0, t.y - M), aw = Math.min(W, t.x + t.w + M) - ax, ah = Math.min(H, t.y + t.h + M) - ay;
        const rx0 = ax - wx, ry0 = ay - wy;
        for (let by = ry0; by < ry0 + ah; by += BLK) {
          for (let bx = rx0; bx < rx0 + aw; bx += BLK) {
            const bw = Math.min(BLK, rx0 + aw - bx), bh = Math.min(BLK, ry0 + ah - by), m = bx - 1, n = by - 1;
            const lx0 = Math.max(0, m), ly0 = Math.max(0, n), lx1 = Math.min(tw, bx + bw + 1), ly1 = Math.min(th, by + bh + 1);
            for (const u of [U1, U2, U3]) for (const f of u.f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clear(gl.COLOR_BUFFER_BIT); }
            const area = z => gl.viewport(z * (lx0 - m) + 1, z * (ly0 - n) + 1, z * (lx1 - lx0), z * (ly1 - ly0));
            gl.useProgram(P.up);
            gl.uniform2i(dev.loc(P.up, 'uInOrg'), 0, 0); gl.uniform2i(dev.loc(P.up, 'uOutOrg'), 2 * m, 2 * n);
            area(2); conv(P.up, up1, both(trunk, 1), U1, null, 1);
            gl.uniform2i(dev.loc(P.up, 'uInOrg'), 2 * m, 2 * n); gl.uniform2i(dev.loc(P.up, 'uOutOrg'), 4 * m, 4 * n);
            area(4); conv(P.up, up2, both(U1, 0.2), U2, null, 1);
            conv(P.conv, hr, both(U2, 0.2), U3, null, 1);
            const vx = (bx - rx0) * 4, vy = (by - ry0) * 4;
            gl.useProgram(P.last);
            dev.bind(0, U3.t);
            gl.uniform1f(dev.loc(P.last, 'uLeak'), 0.2);
            gl.uniform2i(dev.loc(P.last, 'uOff'), 5, 5); gl.uniform2i(dev.loc(P.last, 'uVp'), vx, vy);
            gl.uniform4f(dev.loc(P.last, 'uB'), last.bias[0], last.bias[1], last.bias[2], 0);
            gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, last.ubo, last.off[0][0], last.sizes[0]);
            gl.bindFramebuffer(gl.FRAMEBUFFER, outT.fbo); gl.viewport(vx, vy, bw * 4, bh * 4); dev.draw();
          }
          await dev.wait();
          if (cancelled && cancelled()) throw new Error('cancel');
        }

        let px = await dev.read(outT.fbo, aw * 4, ah * 4);
        colorFix(px, grab(src, ax, ay, aw, ah), aw, ah, 4);
        if (k < 4) px = shrink(px, aw * 4, ah * 4, 4 / k);
        dev.alive();
        const ramp = (grown, key) => grown ? (done.has(key) ? 2 * M * k : M * k) : 0;
        feather(px, aw * k, ah * k,
          ramp(ax < t.x, (t.i - 1) + ',' + t.j), ramp(ay < t.y, t.i + ',' + (t.j - 1)),
          ramp(ax + aw > t.x + t.w, (t.i + 1) + ',' + t.j), ramp(ay + ah > t.y + t.h, t.i + ',' + (t.j + 1)));
        tempC.width = aw * k; tempC.height = ah * k;
        tempC.getContext('2d').putImageData(new ImageData(px, aw * k, ah * k), 0, 0);
        octx.save(); octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.globalCompositeOperation = composite;
        octx.drawImage(tempC, ax * k, ay * k);
        octx.restore();
        done.add(t.key);
        count++;
        onTile && onTile({ x:ax * k, y:ay * k, w:aw * k, h:ah * k });
        onProgress && onProgress(count / work.length, count, work.length);
      }
      return { canvas:out, done, count, flat };
    } finally { dev.dispose(); }
  }

  return {
    run:(src, opts) => opts.model === 'hq' ? runHQ(src, opts) : runFast(src, opts),
    loaded:(model, net) => model === 'hq' ? !!HQ[net] : !!FAST     // الأوزان اتفكت قبل كده، فمش محتاجين نجيبها تاني
  };
})();

/*
BSD 3-Clause License (أوزان الموديل realesr-general-x4v3)

Copyright (c) 2021, Xintao Wang
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
