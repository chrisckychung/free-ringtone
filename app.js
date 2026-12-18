(() => {
  'use strict';
  const LANG = document.documentElement.dataset.app === 'ja' ? 'ja' : 'ko';
  const BASE = document.documentElement.dataset.base || '';
  const T = window.RT_I18N[LANG];
  const MAXLEN = 29, MINLEN = 5, RATE = 44100, KBPS = 192;
  const S = { buf: null, mono: null, peaks: null, dur: 0, start: 0, len: MAXLEN, fin: 2, fout: 1, zoom: 1, v0: 0, name: '', playing: null, raf: 0 };
  let ctx = null;
  const $ = s => document.querySelector(s);
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const maxLen = () => Math.min(MAXLEN, Math.floor(S.dur * 10) / 10);
  const minLen = () => Math.min(MINLEN, maxLen());

  /* ---------- layout ---------- */
  const chips = (key, vals, lab) => vals.map(v => `<button type="button" class="chip" data-chip="${key}" data-v="${v}" aria-pressed="false">${lab(v)}</button>`).join('');
  $('#app').innerHTML = `
<header><div class="hin">
  <p class="blog">${T.blog}</p>
  <h1>${T.title}<span class="disc">${T.disc}</span></h1>
  <p class="lead">${T.lead}</p>
</div></header>
<main class="wrap">
 <div class="mainc">
  <div class="warn hidden" id="inapp">${T.inapp}</div>
  <section class="card" id="pick">
   <h2>${T.pickTitle}</h2>
   <img class="hero" src="${BASE}img/hero.png" alt="" width="638" height="498">
   <div class="drop" id="drop">
    <label class="btn big" style="margin:0"><input type="file" id="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg" hidden>♪ ${T.pickBtn}</label>
    <p class="ios hidden" id="iospick">${T.iosPick}</p>
    <p>${T.pickDrop}</p>
   </div>
   <p class="hint">${T.pickHint}</p>
   <div id="loadmsg" class="hint hidden"></div>
   <div id="loaderr" class="err hidden">${T.loadFail}</div>
  </section>
  <section class="card hidden" id="edit">
   <div class="file"><b id="fname0"></b><span>${T.total} <span id="tdur"></span></span></div>
   <h2 style="margin-top:12px">${T.cutTitle}</h2>
   <p class="hint">${T.waveHint}</p>
   <div class="zbar"><button type="button" class="btn line sm" id="zout" aria-label="${T.zoomOut}">－</button><span class="zv" id="zv">×1</span><button type="button" class="btn line sm" id="zin" aria-label="${T.zoomIn}">＋</button><button type="button" class="btn line sm" id="zall">${T.zoomAll}</button></div>
   <div class="wv"><canvas id="wave" aria-label="waveform"></canvas></div>
   <div class="pan hidden" id="panbox"><span>◀ ${T.pan} ▶</span><input type="range" id="rpan" min="0" max="1" step="0.01" value="0" aria-label="${T.pan}"></div>
   <div class="times"><span>${T.start} <b id="tst"></b></span><span>${T.end} <b id="ten"></b></span></div>

   <div class="lbl"><span>${T.start}</span></div>
   <div class="nudge"><button type="button" class="btn line sm" data-nudge="-0.1" aria-label="${T.back01}">◀ 0.1</button><span class="st" id="stbig"></span><button type="button" class="btn line sm" data-nudge="0.1" aria-label="${T.fwd01}">0.1 ▶</button></div>
   <input type="range" id="rstart" min="0" max="1" step="0.1" value="0" aria-label="${T.start}">
   <div class="row"><button type="button" class="btn line" id="rec">★ ${T.rec}</button></div>
   <p class="hint" id="rechint">${T.recHint}</p>

   <div class="lbl"><span>${T.len}</span><output id="olen"></output></div>
   <div class="chips" id="lenchips">${chips('len', [10, 15, 20, 29], v => v === 29 ? `29${T.sec}(${T.max})` : v + T.sec)}</div>
   <input type="range" id="rlen" min="5" max="29" step="1" value="29" aria-label="${T.len}">
   <p class="note">${T.lenHint}</p>

   <div class="lbl"><span>${T.fadeIn}</span></div>
   <div class="chips">${chips('fin', [0, 1, 2, 3], v => v ? v + T.sec : T.none)}</div>
   <div class="lbl"><span>${T.fadeOut}</span></div>
   <div class="chips">${chips('fout', [0, 1, 2, 3], v => v ? v + T.sec : T.none)}</div>
   <p class="note">${T.fadeHint}</p>

   <div class="playrow"><button type="button" class="btn big" id="play">${T.play}</button></div>
   <p class="note">${T.muteHint}</p>
   <div class="row"><button type="button" class="btn line sm" id="other">${T.other}</button></div>
  </section>
 </div>
 <aside class="side">
  <section class="card hidden" id="save">
   <h2>${T.saveTitle}</h2>
   <label class="lbl" for="fname" style="margin-top:6px">${T.fname}</label>
   <input type="text" id="fname" maxlength="80">
   <div class="row"><button type="button" class="btn big" id="savebtn">⬇ ${T.save}</button></div>
   <p class="note">${T.saveInfo}</p>
   <div class="prog hidden" id="prog"><i></i></div>
   <div class="ok hidden" id="okmsg"><img src="${BASE}img/done.png" alt="" width="331" height="542"><span>${T.saved}</span></div>
   <div class="err hidden" id="saveerr">${T.saveFail}</div>
  </section>
  <section class="card" id="guide">
   <h2>${T.guideTitle}</h2>
   <div class="tabs"><button type="button" class="chip" data-tab="i" aria-pressed="true">${T.iphone}</button><button type="button" class="chip" data-tab="g" aria-pressed="false">${T.galaxy}</button></div>
   <div data-pane="i"><ol class="steps">${T.iSteps.map(s => `<li>${s}</li>`).join('')}</ol><p class="note">${T.iNote}</p></div>
   <div data-pane="g" class="hidden"><ol class="steps">${T.gSteps.map(s => `<li>${s}</li>`).join('')}</ol><p class="note">${T.gNote}</p></div>
  </section>
 </aside>
</main>
<footer>${T.lame}</footer>`;

  if (/NAVER|KAKAOTALK|Line\/|Instagram|FBAN|FBAV|DaumApps|everytimeApp|BAND\//i.test(navigator.userAgent)) $('#inapp').classList.remove('hidden');
  if (/Android/i.test(navigator.userAgent)) setTab('g');
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $('#iospick').classList.remove('hidden');

  /* ---------- loading ---------- */
  function getCtx() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function decode(ab) {
    const c = getCtx();
    return new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  }
  async function loadFile(f) {
    if (!f) return;
    stop();
    $('#loaderr').classList.add('hidden');
    const lm = $('#loadmsg'); lm.textContent = T.loading; lm.classList.remove('hidden');
    try {
      getCtx();
      const ab = await f.arrayBuffer();
      const buf = await decode(ab);
      if (!buf || buf.duration < 1) throw new Error('short');
      S.buf = buf; S.dur = buf.duration;
      S.name = f.name.replace(/\.[^.]+$/, '').replace(/^TalkAudio_/i, '');
      buildMono(); S.len = maxLen(); S.start = 0; S.zoom = 1; S.v0 = 0;
      recommend(true);
      $('#fname0').textContent = f.name; $('#tdur').textContent = fmt(S.dur);
      $('#fname').value = (S.name + T.fnameSuffix).slice(0, 80);
      $('#edit').classList.remove('hidden'); $('#save').classList.remove('hidden');
      $('#pick').classList.add('hidden'); $('#okmsg').classList.add('hidden');
      lm.classList.add('hidden');
      syncUI();
      $('#edit').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      console.warn(e); lm.classList.add('hidden'); $('#loaderr').classList.remove('hidden');
    }
  }
  function buildMono() {
    const b = S.buf, n = b.length, ch = b.numberOfChannels, m = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / ch; }
    S.mono = m;
    const N = 2400, step = n / N, pk = new Float32Array(N);
    for (let i = 0; i < N; i++) { let mx = 0; const a = Math.floor(i * step), z = Math.min(n, Math.floor((i + 1) * step)); for (let j = a; j < z; j += 4) { const v = Math.abs(m[j]); if (v > mx) mx = v; } pk[i] = mx; }
    let top = 0; for (const v of pk) if (v > top) top = v;
    S.peaks = pk; S.ptop = top || 1;
  }

  /* ---------- recommend ---------- */
  function recommend(silent) {
    const m = S.mono, sr = S.buf.sampleRate, hop = Math.round(sr * 0.1), F = Math.floor(m.length / hop);
    const E = new Float32Array(F);
    for (let f = 0; f < F; f++) { let s = 0; const a = f * hop; for (let j = 0; j < hop; j += 2) { const v = m[a + j]; s += v * v; } E[f] = Math.sqrt(s / (hop / 2)); }
    const W = Math.max(1, Math.round(S.len * 10)), last = F - W;
    if (last <= 0) { S.start = 0; return; }
    let sum = 0; for (let i = 0; i < W; i++) sum += E[i];
    const sc = new Float32Array(last + 1); sc[0] = sum;
    for (let i = 1; i <= last; i++) { sum += E[i + W - 1] - E[i - 1]; sc[i] = sum; }
    let bv = -1; for (let i = 0; i <= last; i++) if (sc[i] > bv) bv = sc[i];
    // 꽉 찬 구간 후보 중, 시작점에서 소리가 가장 크게 커지는 곳(구간이 시작되는 박자)을 고른다
    const avg = (a, b) => { a = Math.max(0, a); b = Math.min(F, b); let t = 0; for (let i = a; i < b; i++) t += E[i]; return b > a ? t / (b - a) : 0; };
    let best = 0, bs = -1;
    for (let i = 0; i <= last; i++) {
      if (sc[i] < bv * 0.85) continue;
      const rise = avg(i, i + 5) - avg(i - 8, i);
      const s2 = sc[i] / bv + rise / (bv / W + 1e-9) * 0.6;
      if (s2 > bs + 1e-6) { bs = s2; best = i; }
    }
    S.start = clamp(best / 10 - 0.05, 0, S.dur - S.len);
    S.start = Math.round(S.start * 10) / 10;
    if (!silent) toast(T.recDone);
  }
  function toast(msg) { const h = $('#rechint'); h.textContent = msg; h.style.color = 'var(--ac2)'; clearTimeout(toast.t); toast.t = setTimeout(() => { h.textContent = T.recHint; h.style.color = ''; }, 2200); }

  /* ---------- drawing ---------- */
  function fitCanvas(cv) { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return [w, h, d]; }
  function fades() { let a = S.fin, b = S.fout; if (a + b > S.len) { const k = S.len / (a + b); a *= k; b *= k; } return [a, b]; }
  const vlen = () => S.dur / S.zoom;
  function clampView() { S.v0 = clamp(S.v0, 0, Math.max(0, S.dur - vlen())); }
  function centerSel() { const vl = vlen(); S.v0 = S.len >= vl ? S.start - vl * 0.05 : S.start + S.len / 2 - vl / 2; clampView(); }
  function setZoom(z) { const maxZ = Math.max(1, Math.pow(2, Math.floor(Math.log2(S.dur / 2)))); S.zoom = clamp(z, 1, maxZ); centerSel(); syncUI(); }
  function drawWave(ph) {
    const cv = $('#wave'); if (!S.mono || cv.offsetParent === null) return;
    const [w, h] = fitCanvas(cv), g = cv.getContext('2d'), m = S.mono, sr = S.buf.sampleRate;
    const a = S.v0, span = vlen(), tx = t => (t - a) / span * w;
    g.clearRect(0, 0, w, h);
    const x0 = tx(S.start), x1 = tx(S.start + S.len);
    g.fillStyle = 'rgba(109,63,192,.13)'; g.fillRect(x0, 0, x1 - x0, h);
    const mid = h / 2, n0 = Math.floor(a * sr), spp = span * sr / w;
    for (let x = 0; x < w; x++) {
      const s0 = n0 + Math.floor(x * spp), s1 = Math.min(m.length, n0 + Math.floor((x + 1) * spp));
      let v = 0; const st = Math.max(1, Math.floor((s1 - s0) / 48)); for (let j = s0; j < s1; j += st) { const q = Math.abs(m[j]); if (q > v) v = q; }
      const amp = Math.max(1, v / S.ptop * (h / 2 - 4));
      g.fillStyle = x >= x0 && x <= x1 ? '#6d3fc0' : '#c3b9d6';
      g.fillRect(x, mid - amp, 1, amp * 2);
    }
    const [fi, fo] = fades(), d = window.devicePixelRatio || 1;
    g.strokeStyle = '#e0457b'; g.lineWidth = Math.max(1.5, d * 1.3); g.beginPath();
    g.moveTo(x0, fi ? h - 3 : 3); g.lineTo(tx(S.start + fi), 3); g.lineTo(tx(S.start + S.len - fo), 3); g.lineTo(x1, fo ? h - 3 : 3); g.stroke();
    g.fillStyle = '#56309c'; g.fillRect(Math.round(x0) - 1, 0, 2, h); g.fillRect(Math.round(x1) - 1, 0, 2, h);
    if (ph != null) { g.fillStyle = '#e0457b'; g.fillRect(Math.round(tx(ph)) - 1, 0, 2, h); }
  }
  function draw(ph) { drawWave(ph); }

  /* ---------- UI sync ---------- */
  function keepVisible() { if (S.zoom > 1 && (S.start < S.v0 || S.start > S.v0 + vlen() * 0.9)) centerSel(); }
  function syncUI() {
    const ml = maxLen(), mn = minLen();
    S.len = clamp(S.len, mn, ml); S.start = clamp(S.start, 0, Math.max(0, S.dur - S.len));
    const rs = $('#rstart'); rs.max = Math.max(0, Math.floor((S.dur - S.len) * 10) / 10); rs.value = S.start; rs.disabled = S.dur - S.len < 0.1;
    const rl = $('#rlen'); rl.min = Math.floor(mn); rl.max = Math.floor(ml); rl.value = Math.round(S.len); rl.disabled = ml <= mn;
    $('#olen').textContent = (Math.round(S.len * 10) / 10) + T.sec;
    $('#tst').textContent = fmt(S.start); $('#ten').textContent = fmt(S.start + S.len); $('#stbig').textContent = fmt(S.start);
    document.querySelectorAll('[data-chip=len]').forEach(b => { const v = +b.dataset.v; b.disabled = v > ml + 0.05 && v !== 29; b.setAttribute('aria-pressed', String(v === 29 ? Math.abs(S.len - ml) < 0.01 : Math.abs(S.len - v) < 0.01)); });
    document.querySelectorAll('[data-chip=fin]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === S.fin)));
    document.querySelectorAll('[data-chip=fout]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === S.fout)));
    keepVisible(); clampView();
    $('#zv').textContent = '×' + S.zoom; $('#zout').disabled = S.zoom <= 1; $('#zall').disabled = S.zoom <= 1;
    const maxZ = Math.max(1, Math.pow(2, Math.floor(Math.log2(S.dur / 2)))); $('#zin').disabled = S.zoom >= maxZ;
    const rp = $('#rpan'); $('#panbox').classList.toggle('hidden', S.zoom <= 1); rp.max = Math.max(0, Math.round((S.dur - vlen()) * 100) / 100); rp.value = S.v0;
    draw(S.playing ? S.playing.pos() : null);
  }

  /* ---------- playback ---------- */
  function envelope(gain, t0) {
    const [fi, fo] = fades(), p = gain.gain;
    p.setValueAtTime(fi ? 0 : 1, t0);
    if (fi) p.linearRampToValueAtTime(1, t0 + fi);
    if (fo) { p.setValueAtTime(1, t0 + S.len - fo); p.linearRampToValueAtTime(0, t0 + S.len); }
  }
  function play() {
    if (!S.buf) return;
    stop();
    const c = getCtx(), src = c.createBufferSource(), g = c.createGain();
    src.buffer = S.buf; src.connect(g); g.connect(c.destination);
    const t0 = c.currentTime + 0.05; envelope(g, t0);
    src.start(t0, S.start, S.len);
    const st = S.start;
    S.playing = { src, pos: () => clamp(st + (c.currentTime - t0), st, st + S.len) };
    src.onended = () => { if (S.playing && S.playing.src === src) stop(); };
    $('#play').textContent = T.stop;
    const tick = () => { if (!S.playing) return; draw(S.playing.pos()); S.raf = requestAnimationFrame(tick); };
    tick();
  }
  function stop() {
    if (S.playing) { try { S.playing.src.onended = null; S.playing.src.stop(); } catch (e) { } S.playing = null; }
    cancelAnimationFrame(S.raf); $('#play') && ($('#play').textContent = T.play); draw(null);
  }

  /* ---------- export ---------- */
  async function render() {
    const nch = Math.min(2, S.buf.numberOfChannels), frames = Math.round(S.len * RATE);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OAC(nch, frames, RATE);
    const src = oc.createBufferSource(), g = oc.createGain();
    src.buffer = S.buf; src.connect(g); g.connect(oc.destination);
    envelope(g, 0); src.start(0, S.start, S.len);
    return await new Promise((res, rej) => { oc.oncomplete = e => res(e.renderedBuffer); const p = oc.startRendering(); if (p && p.then) p.then(res, rej); });
  }
  const toI16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7fff; } return o; };
  async function encode(rb, onp) {
    const nch = rb.numberOfChannels, L = toI16(rb.getChannelData(0)), R = nch > 1 ? toI16(rb.getChannelData(1)) : null;
    const enc = new lamejs.Mp3Encoder(nch, RATE, KBPS), out = [], blk = 1152, n = L.length;
    for (let i = 0; i < n; i += blk) {
      const a = L.subarray(i, i + blk), b = R ? R.subarray(i, i + blk) : null;
      const d = b ? enc.encodeBuffer(a, b) : enc.encodeBuffer(a);
      if (d.length) out.push(new Uint8Array(d));
      if ((i / blk) % 120 === 0) { onp(i / n); await new Promise(r => setTimeout(r, 0)); }
    }
    const e = enc.flush(); if (e.length) out.push(new Uint8Array(e));
    onp(1);
    return new Blob(out, { type: 'audio/mpeg' });
  }
  function safeName(s) { s = (s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, ''); return (s || 'ringtone').slice(0, 80) + '.mp3'; }
  async function save() {
    if (!S.buf) return;
    stop();
    const btn = $('#savebtn'), pr = $('#prog'), bar = pr.querySelector('i');
    btn.disabled = true; $('#okmsg').classList.add('hidden'); $('#saveerr').classList.add('hidden');
    pr.classList.remove('hidden'); bar.style.width = '3%'; btn.textContent = T.saving + '0%';
    try {
      const rb = await render();
      const blob = await encode(rb, p => { bar.style.width = Math.round(5 + p * 95) + '%'; btn.textContent = T.saving + Math.round(p * 100) + '%'; });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = safeName($('#fname').value); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      $('#okmsg').classList.remove('hidden');
      $('#guide').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) { console.warn(e); $('#saveerr').classList.remove('hidden'); }
    btn.disabled = false; btn.textContent = '⬇ ' + T.save; setTimeout(() => pr.classList.add('hidden'), 800);
  }

  /* ---------- events ---------- */
  function setTab(k) { document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === k))); document.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== k)); }
  $('#file').addEventListener('change', e => { loadFile(e.target.files[0]); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));
  const atX = (cv, e) => { const r = cv.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  $('#wave').addEventListener('click', e => { if (!S.buf) return; S.start = Math.round(clamp(S.v0 + atX(e.currentTarget, e) * vlen(), 0, S.dur - S.len) * 10) / 10; syncUI(); play(); });
  $('#rpan').addEventListener('input', e => { S.v0 = +e.target.value; clampView(); draw(S.playing ? S.playing.pos() : null); });
  $('#rstart').addEventListener('input', e => { S.start = +e.target.value; if (S.playing) stop(); syncUI(); });
  $('#rlen').addEventListener('input', e => { S.len = +e.target.value; if (S.playing) stop(); syncUI(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.nudge) { S.start = Math.round(clamp(S.start + +b.dataset.nudge, 0, S.dur - S.len) * 10) / 10; if (S.playing) stop(); syncUI(); }
    else if (b.dataset.chip === 'len') { S.len = +b.dataset.v === 29 ? maxLen() : +b.dataset.v; if (S.playing) stop(); syncUI(); }
    else if (b.dataset.chip === 'fin') { S.fin = +b.dataset.v; syncUI(); }
    else if (b.dataset.chip === 'fout') { S.fout = +b.dataset.v; syncUI(); }
    else if (b.dataset.tab) setTab(b.dataset.tab);
    else if (b.id === 'zin') setZoom(S.zoom * 2);
    else if (b.id === 'zout') setZoom(S.zoom / 2);
    else if (b.id === 'zall') setZoom(1);
    else if (b.id === 'rec') { recommend(false); syncUI(); play(); }
    else if (b.id === 'play') { S.playing ? stop() : play(); }
    else if (b.id === 'savebtn') save();
    else if (b.id === 'other') { stop(); $('#pick').classList.remove('hidden'); $('#loaderr').classList.add('hidden'); $('#pick').scrollIntoView({ behavior: 'smooth' }); }
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => draw(S.playing ? S.playing.pos() : null), 120); });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(BASE + 'sw.js').catch(() => { });
  window.__rt = S;
})();
