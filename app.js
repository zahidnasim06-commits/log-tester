/* ==== 00-share.js ==== */
/* mod-sharecards.js: Log. share cards (new PB, weekly review, year in review).
   window.ShareCards.{pb, week, year}(data) -> Promise<Blob> (image/png, 1080×1350, 4:5).
   Pure Canvas 2D: procedural glows and film grain, Saira "race numbers". No network, no images.
   Any field may be missing: the element is skipped, so nothing prints "undefined" or "NaN". */
(function () {
  'use strict';
  const W = 1080, H = 1350, M = 80, CW = W - 2 * M;
  const C = { bg: '#0D0D0E', tx: '#F4F4F2', tx2: '#B4B4AE', tx3: '#7E7E79', pap: '#F4F4F2', papHi: '#FFFFFF',
    pb: '#A45CFF', pbHi: '#D9AEFF', warm: '#FFC48A', green: '#2FB457', red: '#E0384B', line: 'rgba(255,255,255,0.1)' };
  const RGB = { pap: '244,244,242', violet: '139,155,180', blue: '60,130,232', pb: '164,92,255' };
  const SZ = { label: 34, body: 44, title: 72 };      // shared type scale; each card adds one hero size
  const STACK = "Saira, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  // Font presets [weight, italic, stretch]. Canvas only takes stretch keywords: expanded = 125%, semi-expanded = 112.5%.
  const F = { race: [800, 0, 'normal'], title: [800, 0, 'semi-expanded'], strong: [700, 0, 'normal'], body: [500, 0, 'normal'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ICON = {   // 24-unit paths, same drawing style as the app's icon set
    star: 'M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z',
    flame: 'M12 21c3.9 0 6.8-2.6 6.8-6.6 0-3.4-2.3-5.8-4-8.1-.6 1.9-1.5 3-2.6 3.6.1-2.9-1.4-5.4-3.4-6.5.2 2.6-1 4.4-2.2 6.1C5.6 11 5.2 12.6 5.2 14.4 5.2 18.4 8.1 21 12 21z',
    barbell: 'M2.5 12h19M5.5 8v8M8 6.5v11M16 6.5v11M18.5 8v8',
    plates: 'M2.5 12h19M9.6 9v6M14.4 9v6M6 6.5h1.2a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM16.8 6.5H18a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-1.2a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z',
    up: 'M4 17l6-6 4 4 6-7M15 8h5v5',
    target: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'
  };

  // ---------- data guards and UK formatting (invalid -> null) ----------
  const num = v => { if (typeof v === 'string' && v.trim()) v = Number(v.replace(/[,\s]/g, '')); return typeof v === 'number' && isFinite(v) ? v : null; };
  const str = v => typeof v === 'string' ? (v.trim() || null) : (typeof v === 'number' && isFinite(v) ? String(v) : null);
  const nf = (n, dp) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: dp || 0 }).format(n);
  const kg = n => nf(n, Math.abs(n) >= 1000 ? 0 : 2);             // 102.5, 24,310
  const plural = (n, w) => nf(n, 1) + ' ' + w + (n === 1 ? '' : 's');
  function ukDate(v) {                                              // '2030-01-05' -> '5 Jan 2030'
    if (v instanceof Date) return isNaN(v) ? null : v.getDate() + ' ' + MON[v.getMonth()] + ' ' + v.getFullYear();
    const s = str(v), m = s && /^(\d{4})-(\d\d?)-(\d\d?)/.exec(s);
    return m ? (MON[m[2] - 1] ? +m[3] + ' ' + MON[m[2] - 1] + ' ' + m[1] : null) : s;
  }

  // ---------- fonts and text ----------
  function fontsReady() {                                           // load Saira faces, never hang without them
    const fs = document.fonts;
    if (!fs || !fs.load) return Promise.resolve();
    const specs = ['italic 900 expanded 80px Saira', '800 semi-expanded 80px Saira', '700 80px Saira', '500 80px Saira'];
    const all = Promise.all(specs.map(s => { try { return fs.load(s, 'Log.0123456789kg').catch(() => null); } catch (e) { return null; } }));
    return Promise.race([all, new Promise(r => setTimeout(r, 3000))]);
  }
  function font(ctx, size, p) {
    const pre = (p[1] ? 'italic ' : '') + p[0] + ' ';
    ctx.font = pre + size + 'px ' + STACK;                                   // always parses
    if (p[2] !== 'normal') ctx.font = pre + p[2] + ' ' + size + 'px ' + STACK; // width axis where supported
    if ('fontStretch' in ctx) ctx.fontStretch = p[2];
  }
  const measure = (ctx, s, size, p) => (font(ctx, size, p), ctx.textAlign = 'left', ctx.measureText(s));
  const tw = (ctx, s, size, p) => measure(ctx, s, size, p).width;
  const cap = (ctx, size, p) => measure(ctx, 'H', size, p).actualBoundingBoxAscent || size * 0.7;
  function text(ctx, s, x, y, size, p, color, align) {               // returns advance width
    font(ctx, size, p); ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  function fitSize(ctx, s, maxW, max, min, p) {                      // largest size <= max that fits one line
    const w = tw(ctx, s, max, p);
    if (w <= maxW) return max;
    let size = Math.max(min, Math.floor(max * maxW / w));
    while (size > min && tw(ctx, s, size, p) > maxW) size--;            // don't trust linear scaling blindly
    return size;
  }
  function ellipsis(ctx, s, maxW) {                                  // uses the current font
    if (ctx.measureText(s).width <= maxW) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }
  function wrap(ctx, s, maxW) {                                      // greedy word wrap, current font
    const out = []; let line = '';
    s.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (!line || ctx.measureText(t).width <= maxW) line = t; else { out.push(line); line = w; } });
    if (line) out.push(line);
    return out;
  }
  // Wrap into <= maxLines at the largest size that fits, then balance line lengths (like text-wrap: balance).
  function fitLines(ctx, s, maxW, maxLines, max, min, p) {
    const fits = w => { const ls = wrap(ctx, s, w); return ls.length <= maxLines && ls.every(l => ctx.measureText(l).width <= w) ? ls : null; };
    for (let size = max; size >= min; size -= 4) {
      font(ctx, size, p);
      const lines = fits(maxW);
      if (!lines) continue;
      let lo = maxW * 0.4, hi = maxW;
      for (let i = 0; i < 10 && lines.length > 1; i++) { const mid = (lo + hi) / 2, t = fits(mid); if (t && t.length === lines.length) hi = mid; else lo = mid; }
      return { size, lines: lines.length > 1 ? fits(hi) : lines };
    }
    font(ctx, min, p);                                               // last resort: truncate with an ellipsis
    let ls = wrap(ctx, s, maxW);
    if (ls.length > maxLines) ls = ls.slice(0, maxLines - 1).concat(ls.slice(maxLines - 1).join(' '));
    return { size: min, lines: ls.map(l => ellipsis(ctx, l, maxW)) };
  }

  // ---------- drawing primitives ----------
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function icon(ctx, name, x, y, s, color, fill) {
    if (typeof Path2D !== 'function') return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24);
    const p = new Path2D(ICON[name]);
    if (fill) { ctx.fillStyle = color; ctx.fill(p); } else { ctx.strokeStyle = color; ctx.lineWidth = 1.9; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(p); }
    ctx.restore();
  }
  function glow(ctx, x, y, r, rgb, a, sy) {                          // soft radial light, optionally squashed
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sy || 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    [[0, 1], [0.25, 0.8], [0.5, 0.45], [0.75, 0.15], [1, 0]].forEach(([o, k]) => g.addColorStop(o, 'rgba(' + rgb + ',' + (a * k).toFixed(3) + ')'));
    ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
  }
  let grainTile = null;
  function grain(ctx, alpha) {                                       // procedural film grain (seeded, so stable)
    if (!grainTile) {
      grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 256;
      const g = grainTile.getContext('2d'), img = g.createImageData(256, 256), d = img.data;
      let s = 0x2545F491;
      for (let i = 0; i < d.length; i += 4) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = d[i + 1] = d[i + 2] = (s >>> 8) & 255; d[i + 3] = 255; }
      g.putImageData(img, 0, 0);
    }
    ctx.save(); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  function backdrop(ctx, glows) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; glows.forEach(g => glow(ctx, ...g)); ctx.restore();
    const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.48, H * 0.85);   // vignette
    v.addColorStop(0, 'rgba(4,6,10,0)'); v.addColorStop(1, 'rgba(4,6,10,0.35)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    grain(ctx, 0.12);
  }
  function raceM(ctx, s, size) {                                     // metrics in race-number style
    ctx.save(); font(ctx, size, F.race); ctx.textAlign = 'left';
    if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(-0.02 * size) + 'px';
    const m = ctx.measureText(s); ctx.restore(); return m;
  }
  // Race number: Saira 900 italic expanded, vertical white -> tint gradient, soft coloured glow.
  function race(ctx, s, x, base, size, tint, rgb) {
    ctx.save(); font(ctx, size, F.race);
    if ('letterSpacing' in ctx) ctx.letterSpacing = Math.round(-0.02 * size) + 'px';
    const m = ctx.measureText(s), g = ctx.createLinearGradient(0, base - m.actualBoundingBoxAscent, 0, base);
    g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, tint);
    ctx.textAlign = 'left'; ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(' + rgb + ',0.45)'; ctx.shadowBlur = Math.round(size * 0.2);
    ctx.fillText(s, x, base); ctx.restore();
  }

  // ---------- layout: rows {h, gap, draw(y)} stacked between top and bottom ----------
  // Free space: `spread` of it widens the gaps (max 90px each), the rest splits above/below by `bias`.
  function stack(rows, top, bottom, bias, spread) {
    rows = rows.filter(Boolean);
    const total = rows.reduce((t, r, i) => t + r.h + (i ? r.gap : 0), 0), free = Math.max(0, bottom - top - total);
    const extra = rows.length > 1 ? Math.min(90, free * (spread || 0) / (rows.length - 1)) : 0;
    let y = top + (free - extra * (rows.length - 1)) * bias;
    rows.forEach((r, i) => { if (i) y += r.gap + extra; r.draw(y); y += r.h; });
  }
  function textRow(ctx, s, maxLines, max, min, p, color, gap) {
    const f = fitLines(ctx, s, CW, maxLines, max, min, p), c = cap(ctx, f.size, p), lh = Math.round(f.size * 1.08);
    return { h: c + (f.lines.length - 1) * lh, gap, draw: y => f.lines.forEach((l, i) => text(ctx, l, M, y + c + i * lh, f.size, p, color)) };
  }
  function richRow(ctx, segs, size, gap) {                           // one line of [text, colour, preset] segments
    const width = s => segs.reduce((t, sg) => t + tw(ctx, sg[0], s, sg[2]), 0), w0 = width(size);
    if (w0 > CW) size = Math.floor(size * CW / w0);
    const c = cap(ctx, size, segs[0][2]);
    return { h: c, gap, draw: y => { let x = M; segs.forEach(sg => { x += text(ctx, sg[0], x, y + c, size, sg[2], sg[1]); }); } };
  }
  // Hero race number (+ unit on its baseline), sized to the content width and to maxH.
  function heroRow(ctx, s, unit, maxH, tint, rgb, gap) {
    const uw = unit ? tw(ctx, unit, SZ.title, F.strong) + 14 : 0, m0 = raceM(ctx, s, 100);
    const L = m0.actualBoundingBoxLeft / 100, A = m0.width / 100, R = m0.actualBoundingBoxRight / 100, k = m0.actualBoundingBoxAscent / 100;
    const size = Math.max(40, Math.floor(Math.min((CW - uw) / (L + A), CW / (L + R), Math.min(300, maxH) / k)));
    const m = raceM(ctx, s, size), asc = m.actualBoundingBoxAscent;
    return { h: asc, gap, draw: y => {
      const x = M + m.actualBoundingBoxLeft;                          // align the ink, not the origin, to the margin
      race(ctx, s, x, y + asc, size, tint, rgb);
      if (unit) text(ctx, unit, x + m.width + 14 - size * 0.05, y + asc, SZ.title, F.strong, C.tx2);
    } };
  }

  // ---------- shared pieces ----------
  function header(ctx, right) {                                      // "Log." wordmark + quiet context label
    const size = 56, base = M + cap(ctx, size, F.race), w = text(ctx, 'Log', M, base, size, F.race, C.tx);
    ctx.save(); ctx.shadowColor = 'rgba(244,244,242,0.7)'; ctx.shadowBlur = 22; text(ctx, '.', M + w, base, size, F.race, C.pap); ctx.restore();
    if (right) { font(ctx, SZ.label, F.body); text(ctx, ellipsis(ctx, right, CW * 0.6), W - M, base, SZ.label, F.body, C.tx2, 'right'); }
    return base;
  }
  function footer(ctx, items) {                                      // quiet stat row on the bottom margin; returns its top
    if (!items.length) return H - M;
    const cl = cap(ctx, SZ.label, F.body), cv = cap(ctx, SZ.body, F.title), base = H - M, lb = base - cv - 22, top = lb - cl - 40;
    // equal columns when everything fits, otherwise columns sized to their content (shrink only as a last resort)
    const G = 48, room = CW - G * (items.length - 1), eq = room / items.length;
    const nat = items.map(it => Math.max(tw(ctx, it.label, SZ.label, F.body), tw(ctx, it.value, SZ.body, F.title)));
    const sum = nat.reduce((a, b) => a + b, 0);
    const cols = nat.every(n => n <= eq) ? nat.map(() => eq) : nat.map(n => (sum <= room ? n + (room - sum) / nat.length : n * room / sum));
    ctx.fillStyle = C.line; ctx.fillRect(M, top, CW, 2);
    let x = M;
    items.forEach((it, i) => {
      const size = fitSize(ctx, it.value, cols[i], SZ.body, 28, F.title);
      text(ctx, it.label, x, lb, SZ.label, F.body, C.tx3);
      font(ctx, size, F.title); text(ctx, ellipsis(ctx, it.value, cols[i]), x, base, size, F.title, C.tx);
      x += cols[i] + G;
    });
    return top;
  }
  function valueLine(ctx, x, base, maxW, value, unit, color) {       // big value with a smaller unit
    const uw = unit ? tw(ctx, unit, SZ.body, F.strong) + 6 : 0, size = fitSize(ctx, value, maxW - uw, SZ.title, 36, F.title);
    font(ctx, size, F.title);
    const vw = text(ctx, ellipsis(ctx, value, maxW - uw), x, base, size, F.title, color || C.tx);
    if (unit) text(ctx, unit, x + vw + 6, base, SZ.body, F.strong, C.tx2);
  }
  function change(ctx, x, base, pct) {                               // drawn triangle + "12% vs last week"
    const a = Math.abs(pct), r = a < 10 ? Math.round(a * 10) / 10 : Math.round(a);
    if (!r) return text(ctx, 'Same as last week', x, base, SZ.label, F.body, C.tx3);
    const col = pct > 0 ? C.green : C.red, t = 22;
    ctx.beginPath();
    if (pct > 0) { ctx.moveTo(x, base - 1); ctx.lineTo(x + t, base - 1); ctx.lineTo(x + t / 2, base - 21); }
    else { ctx.moveTo(x, base - 21); ctx.lineTo(x + t, base - 21); ctx.lineTo(x + t / 2, base - 1); }
    ctx.fillStyle = col; ctx.fill();
    const w = text(ctx, nf(r, 1) + '%', x + t + 10, base, SZ.label, F.strong, col);
    text(ctx, ' vs last week', x + t + 10 + w, base, SZ.label, F.body, C.tx3);
  }

  // ---------- personal best ----------
  function barRow(ctx, b) {                                         // the whole loaded bar, drawn live like in the app
    const bh = 230, h = bh + 60;
    return { h, gap: 30, draw: y => {
      if (typeof drawBarbell === 'function') drawBarbell(ctx, M, y, CW, bh, b.kg);
      if (b.label) { const c = cap(ctx, SZ.label, F.strong); text(ctx, b.label, M + CW / 2 - tw(ctx, b.label, SZ.label, F.strong) / 2, y + bh + c + 22, SZ.label, F.strong, C.tx2); }
    } };
  }
  function tagRow(ctx, label) {                                      // purple "New PB" pill with a filled star
    const h = 64, c = cap(ctx, SZ.label, F.strong), w = 22 + 30 + 12 + tw(ctx, label, SZ.label, F.strong) + 28;
    return { h, gap: 0, draw: y => {
      ctx.save(); ctx.shadowColor = 'rgba(164,92,255,0.6)'; ctx.shadowBlur = 40; rr(ctx, M, y, w, h, h / 2); ctx.fillStyle = C.pb; ctx.fill(); ctx.restore();
      icon(ctx, 'star', M + 22, y + (h - 30) / 2, 30, '#FFFFFF', true);
      text(ctx, label, M + 64, y + h / 2 + c / 2, SZ.label, F.strong, '#FFFFFF');
    } };
  }
  function drawPB(ctx, d) {
    backdrop(ctx, [[0, 0, 860, RGB.pap, 0.72, 0.8], [1080, 200, 800, RGB.pb, 0.55], [460, 1450, 980, RGB.blue, 0.45, 0.5]]);
    const hb = header(ctx, ukDate(d.date)), name = str(d.exercise), w = num(d.weight), reps = num(d.reps), prev = num(d.prevBest),
      e1 = num(d.e1rm), ses = num(d.sessions), since = str(d.sinceText), foot = [];
    if (e1 != null) foot.push({ label: 'Est. 1RM', value: nf(e1, 1) + 'kg' });
    if (ses != null) foot.push({ label: 'Sessions', value: nf(ses) });
    const top = hb + 96, bottom = footer(ctx, foot) - 72, rows = [tagRow(ctx, 'New PB')];
    if (name) rows.push(textRow(ctx, name, 3, SZ.title, 48, F.title, C.tx, 44));
    const heroAt = rows.length;
    if (reps != null) rows.push(richRow(ctx, [['× ', C.pbHi, F.title], [plural(reps, 'rep'), C.tx, F.title]], SZ.title, 52));
    if (d.bar && d.bar.kg) rows.push(barRow(ctx, d.bar));
    if (prev != null && prev > 0) {
      const gain = w != null ? Math.round((w - prev) * 100) / 100 : 0;
      rows.push(richRow(ctx, gain > 0 ? [['+' + kg(gain) + 'kg', C.green, F.strong], [' on your old best (' + kg(prev) + 'kg)', C.tx2, F.body]]
        : [['Previous best ' + kg(prev) + 'kg', C.tx2, F.body]], SZ.body, 44));
    }
    if (since) {                                                     // colour a leading "+40kg" / "−5kg"
      const m = /^([+\-−]\s?[\d.,]+\s?kg)(.*)$/i.exec(since);
      rows.push(richRow(ctx, m ? [[m[1], m[1][0] === '+' ? C.green : C.red, F.strong], [m[2], C.tx2, F.body]] : [[since, C.tx2, F.body]], SZ.body, 20));
    }
    if (w != null) {                                                 // hero takes whatever height is left
      const used = rows.reduce((t, r, i) => t + r.h + (i ? r.gap : 0), 0) + 64;
      rows.splice(heroAt, 0, heroRow(ctx, kg(w), 'kg', bottom - top - used, C.pbHi, RGB.pb, 64));
    }
    stack(rows, top, bottom, 0.45);
  }

  // ---------- week ----------
  function ring(ctx, cx, cy, D, ses, tgt) {                          // segmented sessions ring, papaya arcs
    const lw = Math.round(D * 0.09), R = D / 2 - lw / 2, rin = R - lw / 2, top = -Math.PI / 2;
    const n = tgt >= 1 && tgt <= 14 ? Math.round(tgt) : 1, seg = 2 * Math.PI / n;
    const pap = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); pap.addColorStop(0, C.papHi); pap.addColorStop(1, C.pap);
    const arc = (a0, a1, on) => {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.strokeStyle = on ? pap : 'rgba(255,255,255,0.11)';
      if (on) { ctx.shadowColor = 'rgba(244,244,242,0.55)'; ctx.shadowBlur = 30; }
      ctx.stroke(); ctx.restore();
    };
    if (n > 1) { const g = (18 + lw) / R; for (let i = 0; i < n; i++) arc(top + i * seg + g / 2, top + (i + 1) * seg - g / 2, i < Math.floor(ses)); }
    else { arc(0, 2 * Math.PI, false); const f = tgt > 0 ? Math.min(1, ses / tgt) : ses > 0 ? 1 : 0; if (f > 0) arc(top, top + 2 * Math.PI * f, true); }
    // centre: race number over "of 4 sessions" ("of 4" when the chord is too narrow)
    const s = nf(ses), cl = cap(ctx, SZ.label, F.body), m0 = raceM(ctx, s, 100);
    const size = Math.min(Math.round(D * 0.44), Math.floor(rin * 1.4 / ((m0.actualBoundingBoxLeft + m0.actualBoundingBoxRight) / 100)));
    const m = raceM(ctx, s, size), asc = m.actualBoundingBoxAscent, base = cy - (asc + 24 + cl) / 2 + asc, lb = base + 24 + cl;
    race(ctx, s, cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, base, size, C.warm, RGB.pap);
    const chord = 2 * Math.sqrt(Math.max(0, rin * rin - (lb - cy) ** 2)) - 32;
    let sub = tgt > 0 ? 'of ' + nf(tgt) + ' sessions' : (ses === 1 ? 'session' : 'sessions');
    if (tgt > 0 && tw(ctx, sub, SZ.label, F.body) > chord) sub = 'of ' + nf(tgt);
    text(ctx, sub, cx, lb, SZ.label, F.body, C.tx2, 'center');
  }
  function statsH(ctx, stats) {                                      // height of the stat column
    const cl = cap(ctx, SZ.label, F.body), cv = cap(ctx, SZ.title, F.title);
    return stats.reduce((t, s, i) => t + cl + 26 + cv + (s.change != null ? 34 + cl : 0) + (i ? 60 : 0), 0);
  }
  function ringRow(ctx, ses, tgt, stats, D, gap) {                   // ring left, stat blocks right
    const x0 = ses != null ? M + D + 64 : M, colW = W - M - x0, cl = cap(ctx, SZ.label, F.body), cv = cap(ctx, SZ.title, F.title);
    const sh = statsH(ctx, stats), h = Math.max(ses != null ? D : 0, sh);
    return { h, gap, draw: y => {
      if (ses != null) ring(ctx, M + D / 2, y + h / 2, D, ses, tgt);
      let sy = y + (h - sh) / 2;
      stats.forEach(s => {
        const base = sy + cl + 26 + cv;
        text(ctx, s.label, x0, sy + cl, SZ.label, F.body, C.tx3);
        valueLine(ctx, x0, base, colW, s.value, s.unit);
        if (s.change != null) change(ctx, x0, base + 34 + cl, s.change);
        sy = base + (s.change != null ? 34 + cl : 0) + 60;
      });
    } };
  }
  // Up to 3 PBs as timing-tower rows with purple markers; long names wrap to 2 lines; rows that don't fit maxH roll into "+N more".
  function pbList(ctx, pbs, maxH, gap) {
    const cl = cap(ctx, SZ.label, F.body), head = cl + 22, rows = [];
    let h = head + 2;
    for (const p of pbs.slice(0, 3)) {
      const w = num(p.weight), r = num(p.reps), right = [w != null ? kg(w) + 'kg' : '', r != null ? '× ' + nf(r) : ''].filter(Boolean).join(' ');
      const rw = right ? tw(ctx, right, SZ.body, F.strong) + 32 : 0, f = fitLines(ctx, str(p.exercise), CW - 34 - rw, 2, SZ.body, 36, F.strong);
      const c = cap(ctx, f.size, F.strong), lh = Math.round(f.size * 1.12), bh = c + (f.lines.length - 1) * lh, rowH = Math.max(92, bh + 50);
      if (rows.length && h + rowH > maxH) break;
      rows.push({ right, f, c, lh, bh, rowH }); h += rowH;
    }
    const more = pbs.length - rows.length;
    return { h, gap, draw: y => {
      text(ctx, pbs.length === 1 ? 'New PB' : 'New PBs', M, y + cl, SZ.label, F.body, C.tx3);
      if (more > 0) text(ctx, '+' + more + ' more', W - M, y + cl, SZ.label, F.body, C.tx3, 'right');
      let ry = y + head;
      rows.forEach(r => {
        const by = ry + (r.rowH - r.bh) / 2;                         // top of the text block, centred in the row
        ctx.fillStyle = C.line; ctx.fillRect(M, ry, CW, 2);
        ctx.save(); ctx.shadowColor = 'rgba(164,92,255,0.8)'; ctx.shadowBlur = 18;
        rr(ctx, M, by - 9, 10, r.bh + 18, 5); ctx.fillStyle = C.pb; ctx.fill(); ctx.restore();
        r.f.lines.forEach((l, i) => text(ctx, l, M + 34, by + r.c + i * r.lh, r.f.size, F.strong, C.tx));
        if (r.right) text(ctx, r.right, W - M, by + r.c, r.f.size, F.strong, C.pbHi, 'right');
        ry += r.rowH;
      });
      ctx.fillStyle = C.line; ctx.fillRect(M, ry, CW, 2);
    } };
  }
  function drawWeek(ctx, d) {
    backdrop(ctx, [[0, 0, 900, RGB.pap, 0.8, 0.8], [1080, 240, 720, RGB.violet, 0.45], [620, 1450, 980, RGB.blue, 0.45, 0.5]]);
    const hb = header(ctx, 'Weekly review'), ses = num(d.sessions), tgt = num(d.target), sets = num(d.sets), vol = num(d.volumeKg),
      chg = num(d.volumeChangePct), tm = d.topMuscle || {}, tmSets = num(tm.sets), streak = num(d.streakWeeks), label = str(d.weekLabel),
      pbs = (Array.isArray(d.pbs) ? d.pbs : []).filter(p => p && str(p.exercise)), foot = [], stats = [];
    if (str(tm.name)) foot.push({ label: 'Top muscle', value: str(tm.name) + (tmSets != null ? ' · ' + plural(tmSets, 'set') : '') });
    if (streak > 0) foot.push({ label: 'Week streak', value: plural(streak, 'week') });
    if (sets != null) stats.push({ label: 'Sets', value: nf(sets) });
    if (vol != null) stats.push({ label: 'Volume', value: kg(vol), unit: 'kg', change: chg });
    // fit: title, then the PB list (with the ring at its smallest), then grow the ring into what's left
    const top = hb + 88, bottom = footer(ctx, foot) - 64, hasRing = ses != null || stats.length > 0;
    const title = label ? textRow(ctx, label, 2, SZ.title, 48, F.title, C.tx, 0) : null;
    const fixed = (title ? title.h + 64 : 0) + (hasRing ? 64 : 0), minRing = Math.max(ses != null ? 300 : 0, statsH(ctx, stats));
    const list = pbs.length ? pbList(ctx, pbs, bottom - top - fixed - (hasRing ? minRing : 0), 64) : null;
    const D = Math.max(300, Math.min(380, bottom - top - fixed - (list ? list.h : 0)));
    stack([title, hasRing && ringRow(ctx, ses, tgt, stats, D, 64), list], top, bottom, 0.4, 0.6);
  }

  // ---------- year ----------
  function tile(ctx, x, y, w, h, t) {                                // glass stat block: label, icon, value, optional sub
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(38,38,40,0.72)'); g.addColorStop(1, 'rgba(29,29,31,0.5)');
    rr(ctx, x, y, w, h, 28); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 2; ctx.stroke();
    const p = 36, iw = w - 2 * p, cl = cap(ctx, SZ.label, F.body);
    text(ctx, t.label, x + p, y + p + cl, SZ.label, F.body, C.tx3);
    if (t.icon) {                                                    // tinted badge, centred on the label
      const bx = x + w - p - 30, by = y + p + cl / 2;
      ctx.beginPath(); ctx.arc(bx, by, 30, 0, 2 * Math.PI); ctx.fillStyle = 'rgba(' + (t.pb ? RGB.pb : RGB.pap) + ',0.16)'; ctx.fill();
      icon(ctx, t.icon, bx - 17, by - 17, 34, t.pb ? C.pbHi : C.papHi);
    }
    let base = y + h - p;
    if (t.sub) {
      const f = fitLines(ctx, t.sub, iw, 2, SZ.label, 26, F.body), lh = Math.round(f.size * 1.18), n = f.lines.length;
      f.lines.forEach((l, i) => text(ctx, l, x + p, base - (n - 1 - i) * lh, f.size, F.body, C.tx2));
      base -= (n - 1) * lh + cap(ctx, f.size, F.body) + 24;
    }
    valueLine(ctx, x + p, base, iw, t.value, t.unit, t.pb ? C.pbHi : C.tx);
  }
  function drawYear(ctx, d) {
    backdrop(ctx, [[0, 0, 860, RGB.pap, 0.8, 0.8], [1080, 160, 780, RGB.violet, 0.5], [540, 1450, 1000, RGB.blue, 0.45, 0.5]]);
    const hb = header(ctx, 'Year in review'), tiles = [], tl = d.topLift || {}, mt = d.mostTrainedMuscle || {};
    const ses = num(d.sessions), vol = num(d.volumeKg), prs = num(d.prCount), streak = num(d.longestStreak),
      tlw = num(tl.weight), tlr = num(tl.reps), mts = num(mt.sets);
    if (ses != null) tiles.push({ label: 'Sessions', value: nf(ses), icon: 'barbell' });
    if (vol != null) tiles.push({ label: 'Total lifted', value: kg(vol), unit: 'kg', icon: 'plates' });
    if (prs != null) tiles.push({ label: 'PBs set', value: nf(prs), icon: 'star', pb: 1 });
    if (streak != null) tiles.push({ label: 'Longest streak', value: nf(streak), unit: streak === 1 ? ' day' : ' days', icon: 'flame' });
    if (tlw != null) tiles.push({ label: 'Top lift', value: kg(tlw) + 'kg', unit: tlr != null ? ' × ' + nf(tlr) : '', sub: str(tl.exercise), icon: 'up' });
    if (str(mt.name)) tiles.push({ label: 'Most trained', value: str(mt.name), sub: mts != null ? plural(mts, 'set') : null, icon: 'target' });
    const pairs = [], GAP = 24, top = hb + 90, bottom = H - M, year = str(d.year);
    for (let i = 0; i < tiles.length; i += 2) pairs.push(tiles.slice(i, i + 2));    // a lone last tile spans the width
    const rowH = pairs.map(p => p.some(t => t.sub) ? 250 : 196);
    let gridH = rowH.reduce((a, b) => a + b, 0) + GAP * Math.max(0, pairs.length - 1);
    const hero = year ? heroRow(ctx, year, '', bottom - top - gridH - 72, C.warm, RGB.pap, 0) : null;
    const free = bottom - top - gridH - (hero ? hero.h + 72 : 0);
    if (pairs.length && free > 0) { const add = Math.min(56, free / pairs.length); rowH.forEach((h, i) => { rowH[i] = h + add; }); gridH += add * pairs.length; }
    stack([hero, pairs.length && { h: gridH, gap: 72, draw: y => pairs.forEach((p, r) => {
      const tw2 = p.length > 1 ? (CW - GAP) / 2 : CW;
      p.forEach((t, c) => tile(ctx, M + c * (tw2 + GAP), y, tw2, rowH[r], t));
      y += rowH[r] + GAP;
    }) }], top, bottom, 0.5);
  }

  // ---------- month ----------
  function drawMonth(ctx, d) {
    backdrop(ctx, [[0, 0, 860, RGB.pap, 0.8, 0.8], [1080, 160, 780, RGB.blue, 0.5], [540, 1450, 1000, RGB.violet, 0.45, 0.5]]);
    const hb = header(ctx, 'Monthly recap' + (str(d.year) ? ' · ' + str(d.year) : '')), tiles = [], tl = d.topLift || {};
    const ses = num(d.sessions), vol = num(d.volumeKg), prs = num(d.prCount), study = num(d.studyHours), jd = num(d.journalDays), tlw = num(tl.weight), tlr = num(tl.reps);
    if (ses != null) tiles.push({ label: 'Sessions', value: nf(ses), icon: 'barbell' });
    if (vol != null && vol > 0) tiles.push({ label: 'Total lifted', value: kg(vol), unit: 'kg', icon: 'plates' });
    if (prs != null) tiles.push({ label: 'PBs set', value: nf(prs), icon: 'star', pb: 1 });
    if (study != null && study > 0) tiles.push({ label: 'Study', value: nf(study, 1), unit: study === 1 ? ' hour' : ' hours', icon: 'target' });
    if (jd != null && jd > 0) tiles.push({ label: 'Journal', value: nf(jd), unit: jd === 1 ? ' page' : ' pages', icon: 'flame' });
    if (tlw != null) tiles.push({ label: 'Best PB', value: kg(tlw) + 'kg', unit: tlr != null ? ' × ' + nf(tlr) : '', sub: str(tl.exercise), icon: 'up' });
    const pairs = [], GAP = 24, top = hb + 90, bottom = H - M, hero = str(d.short) ? heroRow(ctx, str(d.short).toUpperCase(), '', 300, C.warm, RGB.pap, 0) : null;
    for (let i = 0; i < tiles.length; i += 2) pairs.push(tiles.slice(i, i + 2));
    const rowH = pairs.map(p => p.some(t => t.sub) ? 250 : 196);
    let gridH = rowH.reduce((a, b) => a + b, 0) + GAP * Math.max(0, pairs.length - 1);
    const free = bottom - top - gridH - (hero ? hero.h + 72 : 0);
    if (pairs.length && free > 0) { const add = Math.min(56, free / pairs.length); rowH.forEach((h, i) => { rowH[i] = h + add; }); gridH += add * pairs.length; }
    stack([hero, pairs.length && { h: gridH, gap: 72, draw: y => pairs.forEach((p, r) => {
      const tw2 = p.length > 1 ? (CW - GAP) / 2 : CW;
      p.forEach((t, c) => tile(ctx, M + c * (tw2 + GAP), y, tw2, rowH[r], t));
      y += rowH[r] + GAP;
    }) }], top, bottom, 0.5);
  }

  // ---------- strength ranks ----------
  function shield(ctx, x, y, s, i, col) {                            // the same badge the app shows
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = s * 0.25; ctx.fillStyle = col; ctx.fill(new Path2D('M20 2l15 7v11c0 9-6.5 15.5-15 18C11.5 35.5 5 29 5 20V9z')); ctx.restore();
    ctx.strokeStyle = '#0D0D0E'; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
    for (let k = 0; k <= i; k++) ctx.stroke(new Path2D('M14 ' + (31 - k * 5) + 'l6-4 6 4'));
    ctx.restore();
  }
  function drawRank(ctx, d) {
    const L = d.lifts, t = L[0], pal = d.colors;
    backdrop(ctx, [[0, 0, 860, RGB.pap, 0.6, 0.8], [1080, 200, 800, RGB.blue, 0.5], [460, 1450, 980, RGB.pb, 0.35, 0.5]]);
    const top = header(ctx, ukDate(d.date)) + 90, S = 230, c1 = cap(ctx, SZ.label, F.body), c2 = cap(ctx, 104, F.title), c3 = cap(ctx, SZ.body, F.strong);
    shield(ctx, M - S * 0.125, top, S, t.i, pal[t.i]);
    const x = M + S, by = top + (S - (c1 + 30 + c2 + 30 + c3)) / 2;
    text(ctx, 'My top rank', x, by + c1, SZ.label, F.body, C.tx2);
    text(ctx, t.rank, x, by + c1 + 30 + c2, fitSize(ctx, t.rank, W - M - x, 104, 56, F.title), F.title, pal[t.i]);
    const tn = t.name + ' · ' + t.est, ts = fitSize(ctx, tn, W - M - x, SZ.body, 28, F.strong); font(ctx, ts, F.strong);
    text(ctx, ellipsis(ctx, tn, W - M - x), x, by + c1 + 30 + c2 + 30 + c3, ts, F.strong, C.tx);
    const y0 = top + S + 80, n = L.length, cf = cap(ctx, SZ.label, F.body), bottom = H - M - cf - 50, rh = Math.min(190, (bottom - y0) / n);
    L.forEach((r, k) => {
      const y = y0 + k * rh, cb = cap(ctx, SZ.body, F.strong), h = cb + 28 + 16, b = y + (rh - h) / 2 + cb;
      ctx.fillStyle = C.line; ctx.fillRect(M, y, CW, 2);
      const rw = tw(ctx, r.est, SZ.body, F.strong), kw = tw(ctx, r.rank, SZ.label, F.strong);
      font(ctx, SZ.body, F.strong); text(ctx, ellipsis(ctx, r.name, CW - rw - kw - 70), M, b, SZ.body, F.strong, C.tx);
      text(ctx, r.est, W - M, b, SZ.body, F.strong, C.tx, 'right');
      text(ctx, r.rank, W - M - rw - 28, b, SZ.label, F.strong, pal[r.i], 'right');
      const g = 10, sw = (CW - g * (pal.length - 1)) / pal.length;
      pal.forEach((c, i) => {                                        // five steps, filled up to where the lift is
        const f = Math.max(0, Math.min(1, r.pos - i)), sx = M + i * (sw + g);
        rr(ctx, sx, b + 28, sw, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.11)'; ctx.fill();
        if (f > 0) { rr(ctx, sx, b + 28, Math.max(16, sw * f), 16, 8); ctx.fillStyle = c; ctx.fill(); }
      });
    });
    text(ctx, 'Estimated 1-rep max, ranked against lifters the same size', M, H - M, fitSize(ctx, 'Estimated 1-rep max, ranked against lifters the same size', CW, SZ.label, 24, F.body), F.body, C.tx3);
  }

  // ---------- render to PNG ----------
  function toBlob(cv) {
    return new Promise((res, rej) => {
      if (cv.toBlob) return cv.toBlob(b => (b ? res(b) : rej(new Error('ShareCards: PNG encoding failed'))), 'image/png');
      try {
        const bin = atob(cv.toDataURL('image/png').split(',')[1]), u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        res(new Blob([u], { type: 'image/png' }));
      } catch (e) { rej(e); }
    });
  }
  const card = draw => async data => {
    await fontsReady();
    if (typeof barReady === 'function') { try { await barReady(); } catch (e) {} }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    draw(cv.getContext('2d'), data && typeof data === 'object' ? data : {});
    return toBlob(cv);
  };
  window.ShareCards = { pb: card(drawPB), week: card(drawWeek), year: card(drawYear), month: card(drawMonth), rank: card(drawRank) };
})();

/* mod-wrapped.js: full-screen "year in training" story, one stat per screen.
   API: window.Wrapped.open(stats, {onShare, onClose}) -> {close}; window.Wrapped.close() closes the open story.
   Share closes the story first, then calls onShare(stats). Self-contained: injects one <style> (all classes wr-),
   draws everything itself, makes no network requests. Body weight is never shown. */
(function () {
  'use strict';

  const K = { deep: '#0D0D0E', pa: '#F4F4F2', vi: '#8B9BB4', bl: '#3C82E8', pk: '#E0384B', pb: '#A45CFF', tx: '#F4F4F2', tx2: '#B4B4AE' };
  const FONT = "'Saira','Saira Variable',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  const DUR = 6000;  // auto-advance per slide (ms)
  const HOLD = 220;  // a press longer than this is a hold (pause), not a tap
  /* Comparison: Formula 1 cars. FIA 2026 Technical Regulations: minimum mass = 724 kg + nominal tyre mass
     (driver included, no fuel), reported as the "FIA-mandated minimum of 770 kilograms" by grandprix.com,
     28 Jan 2026: https://www.grandprix.com/news/alpine-hits-2026-weight-limit-as-rivals-struggle.html
     (formula1.com quotes the earlier 768 kg target). Dividing by 770 and rounding down keeps
     "the weight of N cars" true for either figure. */
  const F1_KG = 770;

  // ---------- helpers ----------
  const nf = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  const fmt = v => nf.format(v);
  const num = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(v) ? +v : 0;
  const pos = v => Math.max(0, num(v));
  const str = v => (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : '';
  const obj = v => (v && typeof v === 'object') ? v : {};
  const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const pdate = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(typeof v === 'string' ? v : ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const dfmt = (d, o) => d.toLocaleDateString('en-GB', o);
  const pl = (n, word) => n === 1 ? word : word + 's';
  const ng = (mid, end) => `linear-gradient(100deg,#FFFFFF 6%,${mid} 42%,${end} 100%)`;
  const A = (i, cls, inner) => `<div class="wr-a ${cls}" style="--i:${i}">${inner}</div>`;   // block with entrance motion
  const N = (v, cls) => `<span class="${cls || 'wr-num'}" data-n="${v}">${fmt(v)}</span>`;   // number that counts up
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WD = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  const I = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.5v13M15.5 5.5v13" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2A.8.8 0 0 0 8 5.8z" fill="currentColor"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
  };
  // top-down F1 car, nose to the right
  const CAR = '<svg viewBox="0 0 64 24" aria-hidden="true"><g fill="#B4B4AE"><rect x="8" y=".5" width="10" height="6" rx="2"/><rect x="8" y="17.5" width="10" height="6" rx="2"/>' +
    '<rect x="42" y="1.5" width="9" height="5" rx="2"/><rect x="42" y="17.5" width="9" height="5" rx="2"/></g><g fill="#F4F4F2"><rect x="1" y="2" width="5" height="20" rx="1.2"/>' +
    '<path d="M5 9.2L20 7.2 30 6.6 36 8.6 52 10.6 60 11v2l-8 .4-16 2-6 2-10-.6-15-2z"/><rect x="57" y="3" width="4" height="18" rx="1.2"/></g><ellipse cx="27" cy="12" rx="4.2" ry="2.3" fill="#0D0D0E"/></svg>';

  const CSS = `
.wr-root{position:fixed;inset:0;z-index:200;background:#05070B;color:${K.tx};font-family:${FONT};font-size:16px;line-height:1.4;-webkit-font-smoothing:antialiased;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:contain;outline:none;animation:wr-fade .25s ease-out}
.wr-root *,.wr-root *::before,.wr-root *::after{box-sizing:border-box}
.wr-root.wr-out{opacity:0;transition:opacity .2s}
.wr-sheet{position:absolute;inset:0;margin:auto;overflow:hidden;background:${K.deep};transition:transform .3s cubic-bezier(.2,.8,.2,1)}
.wr-sheet.wr-drag{transition:none}
@media (min-width:600px) and (min-height:560px){.wr-sheet{width:min(460px,calc((100vh - 48px) * .5625));height:min(calc(100vh - 48px),820px);border-radius:28px;box-shadow:0 30px 90px rgba(0,0,0,.55)}}
.wr-top{position:absolute;z-index:3;top:0;left:0;right:0;padding:calc(env(safe-area-inset-top,0px) + 8px) calc(env(safe-area-inset-right,0px) + 6px) 10px calc(env(safe-area-inset-left,0px) + 6px);background:linear-gradient(rgba(13,13,14,.55),rgba(13,13,14,0));pointer-events:none;transition:opacity .2s}
.wr-held .wr-top{opacity:0}
.wr-prog{display:flex;gap:4px;padding:0 6px}
.wr-prog i{flex:1;height:3px;border-radius:2px;background:rgba(246,248,251,.3);overflow:hidden}
.wr-prog b{display:block;height:100%;background:${K.tx};transform:scaleX(0);transform-origin:0 50%}
.wr-row{display:flex;align-items:center;margin-top:4px}
.wr-brand{margin-right:auto;padding-left:12px;font-weight:900;font-style:italic;font-stretch:125%;font-size:22px;letter-spacing:-.01em}
.wr-brand i{font-style:inherit;color:${K.pa}}
.wr-btn{pointer-events:auto;width:48px;height:48px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:none;color:${K.tx};cursor:pointer}
.wr-btn svg{width:24px;height:24px;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))}
.wr-root button:focus-visible{outline:3px solid #FFFFFF;outline-offset:2px}
.wr-stage{position:absolute;inset:0;touch-action:none;cursor:pointer}
.wr-slide{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;padding:calc(env(safe-area-inset-top,0px) + 78px) calc(env(safe-area-inset-right,0px) + 24px) calc(env(safe-area-inset-bottom,0px) + 22px) calc(env(safe-area-inset-left,0px) + 24px);background:var(--bg);visibility:hidden;opacity:0;transition:opacity .3s,visibility 0s .3s}
.wr-slide.wr-on{visibility:visible;opacity:1;transition:opacity .3s}
.wr-slide[hidden]{display:none}
.wr-slide::before{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(118deg,transparent 0 63%,var(--a) 63% 69%,transparent 69% 71%,var(--b) 71% 73.5%,transparent 73.5%);opacity:.45;-webkit-mask-image:linear-gradient(transparent,#000 8%,#000 34%,transparent 62%);mask-image:linear-gradient(transparent,#000 8%,#000 34%,transparent 62%)}
.wr-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.wr-in{margin:auto 0;padding-bottom:3vh}
.wr-k{margin-bottom:4px;font-size:19px;font-weight:600;font-stretch:106%;line-height:1.25}
.wr-hero{white-space:nowrap;line-height:.9;font-size:184px;margin-left:-.02em}
.wr-num{display:inline-block;font-weight:900;font-style:italic;font-stretch:125%;letter-spacing:-.03em;font-variant-numeric:tabular-nums;background-image:var(--n);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;padding:.06em .16em .05em .02em;margin:-.06em -.16em -.05em -.02em;filter:drop-shadow(.025em .03em 0 rgba(5,7,11,.35))}
.wr-num.wr-word{display:block;white-space:normal;line-height:.95;font-size:92px;letter-spacing:-.02em}
.wr-x{font-weight:800;font-style:italic;font-stretch:115%;font-size:.3em;letter-spacing:0;margin-left:.14em}
.wr-u{margin-top:4px;font-size:30px;font-weight:800;font-style:italic;font-stretch:115%;line-height:1.05}
.wr-h{margin-top:14px;font-size:30px;font-weight:800;font-stretch:108%;line-height:1.08;text-wrap:balance;overflow-wrap:anywhere;hyphens:auto}
.wr-clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.wr-p{margin-top:12px;max-width:34em;font-size:17px;font-weight:500;line-height:1.45;color:${K.tx2};text-wrap:pretty}
.wr-stat{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:10px;margin-top:22px}
.wr-n2{font-weight:900;font-style:italic;font-stretch:125%;font-size:56px;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.wr-stat em{font-style:normal;font-size:19px;font-weight:600;color:${K.tx2}}
.wr-fav b{font-size:28px;font-weight:800;font-style:italic;font-stretch:115%}
.wr-cmp{display:flex;align-items:center;gap:14px;margin-top:24px;font-size:19px;font-weight:700;line-height:1.25}
.wr-cmp svg{flex:0 0 auto;width:68px;height:26px}
.wr-foot{position:relative;margin:10px 0 0;max-width:34em;font-size:13px;line-height:1.4;color:${K.tx2}}
.wr-chart{margin-top:26px}
.wr-cols{display:grid;grid-template-columns:repeat(var(--c),1fr);gap:6px;height:84px}
.wr-cols span{display:flex;flex-direction:column;justify-content:flex-end;gap:7px;min-width:0}
.wr-cols i{display:block;height:calc(var(--h) * 56px + 4px);border-radius:5px 5px 2px 2px;background:rgba(246,248,251,.24);transform-origin:50% 100%}
.wr-cols em{font-style:normal;font-size:12px;font-weight:600;line-height:1;text-align:center;color:${K.tx2}}
.wr-cols .wr-hi i{background:var(--e);box-shadow:0 0 18px -3px var(--e)}
.wr-cols .wr-hi em{color:${K.tx}}
.wr-pbc i{background:${K.pb}}
.wr-pbc .wr-z i{background:rgba(246,248,251,.16)}
.wr-cap{margin-top:10px;font-size:13px;color:${K.tx2}}
.wr-meter{margin-top:20px;height:12px;border-radius:99px;background:rgba(246,248,251,.16);overflow:hidden}
.wr-meter i{display:block;height:100%;width:calc(var(--p) * 100%);border-radius:inherit;background:linear-gradient(90deg,${K.vi},${K.bl});transform-origin:0 50%}
.wr-lights{display:flex;gap:10px;width:max-content;margin-bottom:30px;padding:8px;border-radius:99px;background:#05070B}
.wr-lights i{width:28px;height:28px;border-radius:50%;background:#212123;box-shadow:inset 0 0 0 2px rgba(246,248,251,.07)}
.wr-s-end .wr-body{overflow:visible}
.wr-s-end .wr-in{margin:0;padding:0;flex:1;min-height:0;display:flex;flex-direction:column}
.wr-h1{margin-top:0;font-size:32px}
.wr-city{position:relative;flex:1;min-height:180px;margin:4px -24px 0}
.wr-city canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.wr-legend{display:flex;justify-content:center;gap:20px;font-size:13px;font-weight:600;color:${K.tx2}}
.wr-legend span{display:inline-flex;align-items:center;gap:8px}
.wr-legend i{width:11px;height:11px;border-radius:3px;background:linear-gradient(135deg,#FFC482,${K.pa} 55%,#B24C0C)}
.wr-legend .wr-lpb{background:${K.pb};box-shadow:0 0 10px rgba(164,92,255,.8)}
.wr-recap{display:flex;flex-direction:column;gap:6px;margin-top:26px}
.wr-recap span{font-size:19px;font-weight:600;color:${K.tx2}}
.wr-recap b{margin-right:10px;font-size:40px;font-weight:900;font-style:italic;font-stretch:125%;color:${K.tx}}
.wr-acts{position:relative;display:flex;gap:12px;margin-top:16px}
.wr-cta{flex:1;min-height:54px;display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:0 20px;border-radius:999px;border:1px solid rgba(246,248,251,.24);background:rgba(246,248,251,.08);color:${K.tx};font:700 17px/1 ${FONT};font-stretch:110%;cursor:pointer}
.wr-cta.wr-pri{background:${K.pa};border-color:${K.pa};color:#0D0D0E}
.wr-cta svg{width:20px;height:20px}
.wr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.wr-on .wr-a{animation:wr-drive .6s cubic-bezier(.16,.9,.24,1) both;animation-delay:calc(.06s + var(--i) * .08s)}
.wr-s-intro.wr-on .wr-a{animation-delay:calc(1.7s + var(--i) * .08s)}
.wr-slide.wr-on::before{animation:wr-sweep 1s cubic-bezier(.16,.9,.24,1) both}
.wr-on .wr-lights i{animation:wr-lon .01s calc(.15s + var(--j) * .28s) both,wr-loff .2s 1.6s forwards}
.wr-on .wr-cols i{animation:wr-grow .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(.4s + var(--j) * .04s)}
.wr-on .wr-meter i{animation:wr-fill 1s .45s cubic-bezier(.2,.8,.2,1) both}
@keyframes wr-fade{from{opacity:0}}
@keyframes wr-drive{from{opacity:0;transform:translateX(-36px) skewX(-12deg)}}
@keyframes wr-sweep{from{opacity:0;transform:translateX(-30%)}}
@keyframes wr-lon{to{background:#FF3B4E;box-shadow:0 0 24px 3px rgba(255,59,78,.65),inset 0 0 0 2px rgba(255,255,255,.25)}}
@keyframes wr-loff{from{background:#FF3B4E;box-shadow:0 0 24px 3px rgba(255,59,78,.65)}to{background:#212123;box-shadow:inset 0 0 0 2px rgba(246,248,251,.07)}}
@keyframes wr-grow{from{transform:scaleY(0)}}
@keyframes wr-fill{from{transform:scaleX(0)}}
@media (prefers-reduced-motion:reduce){.wr-root,.wr-root *,.wr-root *::before{animation:none!important;transition:none!important}}`;

  // ---------- slides (each one is skipped when its data is missing) ----------
  function count12(days, pick, keep) { const c = Array(pick === 'w' ? 7 : 12).fill(0); days.forEach(d => { if (keep(d)) { const t = pdate(d.d); c[pick === 'w' ? (t.getDay() + 6) % 7 : t.getMonth()]++; } }); return c; }
  function cols(c, hi, labels, cap, i, extra) {
    const mx = Math.max(0, ...c);
    if (!mx || (hi >= 0 && c[hi] < mx)) return '';
    return A(i, 'wr-chart' + (extra || ''), `<div class="wr-cols" style="--c:${c.length}">${c.map((v, j) =>
      `<span class="${j === hi ? 'wr-hi' : ''}${v ? '' : ' wr-z'}"><i style="--h:${(v / mx).toFixed(3)};--j:${j}"></i><em>${labels[j]}</em></span>`).join('')}</div><div class="wr-cap">${cap}</div>`);
  }

  function build(s, reduced) {
    const y = str(s.year), L = [];
    const days = (Array.isArray(s.days) ? s.days : []).filter(d => d && pdate(d.d) && (!y || d.d.slice(0, 4) === y));
    const ses = Math.round(pos(s.sessions)), dtr = Math.round(pos(s.daysTrained)), vol = Math.round(pos(s.volumeKg));
    const prs = Math.round(pos(s.prCount)), sk = Math.round(pos(s.longestStreak)), first = pdate(s.firstDate);
    const named = (v, list) => list.includes(str(v).slice(0, 3).toLowerCase()) ? str(v) : '', fd = named(s.favDay, WD);
    const tl = obj(s.topLift), mm = obj(s.mostTrainedMuscle), bm = obj(s.bestMonth);
    L.title = y ? `Your ${y} in training` : 'Your year in training';
    L.year = +y || (days.length ? +days[0].d.slice(0, 4) : 0);
    L.days = days;

    // 1 intro, behind a five-light F1 start
    L.push({ k: 'intro', a: K.pa, b: K.pk, m: '#FFD3A8', e: K.pa,
      html: `<div class="wr-lights">${[0, 1, 2, 3, 4].map(j => `<i style="--j:${j}"></i>`).join('')}</div>` +
        A(0, 'wr-k', 'Lights out and away we go') + (y ? A(1, 'wr-hero', `<span class="wr-num">${esc(y)}</span>`) : '') +
        A(2, 'wr-h', esc(L.title)) +
        A(3, 'wr-p', (first ? `It all started on ${dfmt(first, { day: 'numeric', month: 'long' })}. ` : '') + 'Here’s how the year went.'),
      foot: reduced ? 'Tap the sides or use the arrow keys to move through.' : 'Tap the sides to move through. Hold to pause.' });

    // 2 sessions + days trained
    if (ses || dtr) L.push({ k: 'ses', a: K.vi, b: K.bl, m: '#DCD3FF', e: K.vi,
      html: A(0, 'wr-k', 'You kept turning up') + A(1, 'wr-hero', N(ses || dtr)) +
        A(2, 'wr-u', ses ? pl(ses, 'session') : pl(dtr, 'day') + ' trained') +
        (ses && dtr ? A(3, 'wr-stat', N(dtr, 'wr-n2') + `<em>${pl(dtr, 'day')} trained</em>`) : '') });

    // 3 total kg moved, in Formula 1 cars
    if (vol) {
      const cars = Math.floor(vol / F1_KG), pct = Math.floor(vol / F1_KG * 100);
      const cmp = cars ? `That’s the weight of ${fmt(cars)} Formula 1 ${pl(cars, 'car')}.` : pct ? `That’s ${pct}% of a Formula 1 car.` : '';
      L.push({ k: 'vol', a: K.pa, b: K.vi, m: '#FFD3A8', e: K.pa,
        html: A(0, 'wr-k', 'In total, you moved') + A(1, 'wr-hero', N(vol)) + A(2, 'wr-u', 'kg') + (cmp ? A(3, 'wr-cmp', CAR + `<span>${cmp}</span>`) : ''),
        foot: cmp ? 'Based on the 2026 F1 minimum car weight of about 770&nbsp;kg, driver included.' : '' });
    }

    // 4 top lift as a giant race number
    const tw = pos(tl.weight), ex = str(tl.exercise);
    if (tw && ex) {
      const r = Math.round(pos(tl.reps)), dt = pdate(tl.date), when = dt ? dfmt(dt, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
      const line = r ? `For ${fmt(r)} ${pl(r, 'rep')}${when ? ' on ' + when : ''}.` : when ? `On ${when}.` : '';
      L.push({ k: 'lift', a: K.pk, b: K.pa, m: '#FFE2C6', e: K.pa,
        html: A(0, 'wr-k', 'Your top lift') + A(1, 'wr-hero wr-big', N(tw) + '<span class="wr-x">kg</span>') +
          A(2, 'wr-h wr-clamp', esc(ex)) + (line ? A(3, 'wr-p', line) : '') });
    }

    // 5 PBs: purple, like the fastest sector on a timing screen
    if (prs) L.push({ k: 'pb', a: K.pb, b: K.pk, m: '#EBD2FF', e: '#C27BFF',
      html: A(0, 'wr-k', 'You went purple') + A(1, 'wr-hero', N(prs)) + A(2, 'wr-u', pl(prs, 'personal best')) +
        A(3, 'wr-p', 'On an F1 timing screen, purple means fastest. Here it means you beat your own best.') +
        cols(count12(days, 'm', d => d.pb), -1, 'JFMAMJJASOND', 'PB days by month', 4, ' wr-pbc') });

    // 6 most trained muscle + its share of all sets
    const mn = str(mm.name);
    if (mn) {
      const st = Math.round(pos(mm.sets)), tot = Math.round(pos(s.totalSets)), p = st && tot >= st ? st / tot : 0;
      L.push({ k: 'mus', a: K.bl, b: K.vi, m: '#C4EEFF', e: K.bl,
        html: A(0, 'wr-k', 'Your most trained muscle') + A(1, 'wr-hero wr-num wr-word', esc(mn)) +
          (st ? A(2, 'wr-stat', N(st, 'wr-n2') + `<em>${pl(st, 'set')}</em>`) : '') +
          (p ? A(3, 'wr-meter', `<i style="--p:${p.toFixed(3)}"></i>`) +
            A(4, 'wr-p', `That’s ${p < .005 ? 'under 1' : Math.round(p * 100)}% of the ${fmt(tot)} sets you did this year.`) : '') });
    }

    // 7 longest streak + favourite day
    if (sk > 1 || fd) {
      L.push({ k: 'stk', a: K.pk, b: K.pa, m: '#FFCADB', e: K.pk,
        html: (sk > 1 ? A(0, 'wr-k', 'Your longest streak') + A(1, 'wr-hero', N(sk)) + A(2, 'wr-u', 'days in a row') +
            (fd ? A(3, 'wr-stat wr-fav', `<em>Favourite day</em><b>${esc(fd)}</b>`) : '')
          : A(0, 'wr-k', 'Your favourite day to train') + A(1, 'wr-hero wr-num wr-word', esc(fd))) +
          cols(count12(days, 'w', () => true), WD.indexOf(fd.slice(0, 3).toLowerCase()), 'MTWTFSS', 'Training days by weekday', 4) });
    }

    // 8 best month
    const bmn = named(bm.name, MON);
    if (bmn) {
      const ns = Math.round(pos(bm.sessions));
      L.push({ k: 'mon', a: K.bl, b: K.pa, m: '#FFD3A8', e: K.pa,
        html: A(0, 'wr-k', 'Your busiest month') + A(1, 'wr-hero wr-num wr-word', esc(bmn)) +
          (ns ? A(2, 'wr-stat', N(ns, 'wr-n2') + `<em>${pl(ns, 'session')}</em>`) : '') +
          cols(count12(days, 'm', () => true), MON.indexOf(bmn.slice(0, 3).toLowerCase()), 'JFMAMJJASOND', 'Training days by month', 3) });
    }

    // 9 finale: the city (or a recap when there are no days to build it from)
    const rec = [[ses, pl(ses, 'session')], [vol, 'kg moved'], [prs, pl(prs, 'PB')]].filter(r => r[0]);
    const hasCity = !!(days.length && L.year);
    L.push({ k: hasCity ? 'end' : 'wrap', a: K.vi, b: K.pa, m: '#FFD3A8', e: K.pa, end: true,
      html: hasCity
        ? A(0, 'wr-h wr-h1', `The city you built in ${L.year}`) +
          A(1, 'wr-p', 'One tower for every day you trained. The more you lifted, the taller it stands.') +
          '<div class="wr-city"><canvas></canvas></div>' +
          A(3, 'wr-legend', '<span><i></i>Training day</span><span><i class="wr-lpb"></i>PB day</span>')
        : A(0, 'wr-k', 'That’s a wrap') + A(1, 'wr-hero wr-num wr-word', L.year ? `Here’s to ${L.year + 1}` : 'Here’s to next year') +
          (rec.length ? A(2, 'wr-recap', rec.map(r => `<span><b>${fmt(r[0])}</b>${r[1]}</span>`).join('')) : '') });
    return L;
  }

  const bgOf = sl => sl.end
    ? `radial-gradient(90% 45% at 50% 100%,${K.pa}38 0%,${K.pa}00 70%),radial-gradient(110% 60% at 100% 0%,${K.vi}66 0%,${K.vi}00 65%),${K.deep}`
    : `radial-gradient(130% 82% at 100% 0%,${sl.a}f2 0%,${sl.a}66 38%,${sl.a}00 70%),radial-gradient(120% 66% at 0% 100%,${sl.b}d9 0%,${sl.b}00 66%),${K.deep}`;

  const slideHTML = (sl, i, n, share) =>
    `<section class="wr-slide wr-s-${sl.k}" hidden aria-roledescription="slide" aria-label="${i + 1} of ${n}" style="--bg:${bgOf(sl)};--a:${sl.a};--b:${sl.b};--e:${sl.e};--n:${ng(sl.m, sl.e)}">` +
    `<div class="wr-body" aria-hidden="true"><div class="wr-in">${sl.html}</div></div>` +
    (sl.foot ? `<p class="wr-foot wr-a" style="--i:6" aria-hidden="true">${sl.foot}</p>` : '') +
    (sl.end ? `<div class="wr-acts">${share ? `<button type="button" class="wr-cta wr-pri wr-shr">${I.share}Share</button>` : ''}` +
      `<button type="button" class="wr-cta wr-done${share ? '' : ' wr-pri'}">Done</button></div>` : '') + '</section>';

  // ---------- finale: isometric city, one tower per training day on a week x weekday grid ----------
  const LO = [200, 72, 0], MID = [255, 138, 31], HI = [255, 178, 84], PBC = [182, 94, 255], WH = [255, 255, 255];
  const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  const rgb = (c, m) => `rgb(${c.map(v => Math.min(255, Math.round(v * m))).join()})`;
  const ease = p => p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.pow(1 - p, 3);

  function City(cv, days, Y, reduced) {
    const ctx = cv.getContext('2d'), j1 = new Date(Y, 0, 1), off = (j1.getDay() + 6) % 7;  // Monday-first weeks
    const nd = Math.round((new Date(Y + 1, 0, 1) - j1) / 864e5), wk = Math.ceil((nd + off) / 7);
    const at = i => [Math.floor((i + off) / 7), (i + off) % 7];
    const ground = Array.from({ length: nd }, (_, i) => at(i).concat(new Date(Y, 0, 1 + i).getMonth() % 2));
    const vols = days.map(d => Math.max(0, +d.vol || 0)), vmin = Math.min(...vols), span = Math.max(...vols) - vmin;
    const tw = days.map((d, k) => {  // height and shade follow volume, lightest day to heaviest
      const i = Math.round((pdate(d.d) - j1) / 864e5), v = span > 0 ? (vols[k] - vmin) / span : .6;
      return { i, xy: at(i), pb: !!d.pb, h: .16 + .84 * v, c: d.pb ? PBC : v < .5 ? mix(LO, MID, v * 2) : mix(MID, HI, v * 2 - 1) };
    }).filter(t => t.i >= 0 && t.i < nd);
    const T = .5, YAW = 1.12, TURN = .35, END = 3400;  // camera tilt, resting yaw, opening turn (radians), animation length (ms)
    let W = 0, H = 0, s = 1, Z = 1, ox = 0, oy = 0, raf = 0, t0 = 0;
    const glow = document.createElement('canvas');  // PB halo, pre-rendered once (much cheaper than shadowBlur)
    glow.width = glow.height = 64;
    const gx = glow.getContext('2d'), gg = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gg.addColorStop(0, 'rgba(164,92,255,.75)'); gg.addColorStop(1, 'rgba(164,92,255,0)');
    gx.fillStyle = gg; gx.fillRect(0, 0, 64, 64);

    function size() {
      const r = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * r); cv.height = Math.round(H * r); ctx.setTransform(r, 0, 0, r, 0, 0);
      Z = H * .2; s = Infinity;
      for (const a of [YAW, YAW + TURN / 2, YAW + TURN]) {  // biggest scale that fits at every angle of the turn
        const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a));
        s = Math.min(s, (W - 48) / (wk * c + 7 * n), (H - 28 - Z) / ((wk * n + 7 * c) * T));
      }
      ox = W / 2; oy = (H + Z) / 2;
    }
    // el = ms since the finale opened: towers rise Jan to Dec while the camera turns gently to rest
    function draw(el) {
      if (!W) return;
      const a = YAW + TURN * (1 - ease(el / END));
      const C = Math.cos(a), S = Math.sin(a), cx = wk / 2, cy = 3.5;
      const P = (x, y, z) => [ox + ((x - cx) * C - (y - cy) * S) * s, oy + ((x - cx) * S + (y - cy) * C) * s * T - z * Z];
      const quad = (...p) => { ctx.moveTo(p[0][0], p[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(p[k][0], p[k][1]); ctx.closePath(); };
      const fade = Math.min(1, el / 500);
      ctx.clearRect(0, 0, W, H);
      [0, 1].forEach(m => {  // ground plot: alternate months get a slightly brighter tile
        ctx.beginPath();
        ground.forEach(g => { if (g[2] === m) quad(P(g[0] + .1, g[1] + .1, 0), P(g[0] + .9, g[1] + .1, 0), P(g[0] + .9, g[1] + .9, 0), P(g[0] + .1, g[1] + .9, 0)); });
        ctx.fillStyle = `rgba(246,248,251,${(m ? .09 : .05) * fade})`; ctx.fill();
      });
      const depth = t => (t.xy[0] - cx) * S + (t.xy[1] - cy) * C;
      tw.sort((p, q) => depth(p) - depth(q)).forEach(t => {  // far to near
        const k = ease((el - 250 - t.i / nd * 1700) / 650);
        if (k <= 0) return;
        const x0 = t.xy[0] + .14, x1 = t.xy[0] + .86, y0 = t.xy[1] + .14, y1 = t.xy[1] + .86, z = t.h * k;
        if (t.pb) { const g = P(t.xy[0] + .5, t.xy[1] + .5, z), r = s * 1.5; ctx.drawImage(glow, g[0] - r, g[1] - r, r * 2, r * 2); }
        // side faces facing the camera: [depth sign, edge, screen-x of the normal (negative = lit side)]
        [[C, x0, y1, x1, y1, -S], [-C, x1, y0, x0, y0, S], [S, x1, y1, x1, y0, C], [-S, x0, y0, x0, y1, -C]].forEach(f => {
          if (f[0] <= 0) return;
          ctx.beginPath(); quad(P(f[1], f[2], 0), P(f[3], f[4], 0), P(f[3], f[4], z), P(f[1], f[2], z));
          ctx.fillStyle = rgb(t.c, f[5] < 0 ? .86 : .6); ctx.fill();
          ctx.beginPath();  // floor lines every 5px make each tower read as a building
          for (let fl = 5 / Z; fl < z - 3 / Z; fl += 5 / Z) { const p = P(f[1], f[2], fl), q = P(f[3], f[4], fl); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
          ctx.strokeStyle = 'rgba(13,13,14,.22)'; ctx.lineWidth = 1; ctx.stroke();
        });
        ctx.beginPath(); quad(P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z));
        ctx.fillStyle = rgb(mix(t.c, WH, .28), 1); ctx.fill();
      });
      // Jan / Dec on the ground at each end, with a dark halo so they read even over a tower
      ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = 4; ctx.strokeStyle = `rgba(13,13,14,${.85 * fade})`; ctx.fillStyle = `rgba(174,183,198,${fade})`;
      [['Jan', -1.6], ['Dec', wk + 1.6]].forEach(([l, x]) => {
        const p = P(x, 3.5, 0), lx = Math.max(18, Math.min(W - 18, p[0]));
        ctx.strokeText(l, lx, p[1]); ctx.fillText(l, lx, p[1]);
      });
    }
    const frame = now => {  // runs only while building, then the city stays still
      if (!t0) t0 = now;
      const el = reduced ? END : now - t0;
      draw(el);
      raf = el < END ? requestAnimationFrame(frame) : 0;
    };
    return {
      start() { size(); cancelAnimationFrame(raf); t0 = 0; raf = requestAnimationFrame(frame); },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      resize() { size(); if (!raf) draw(END); }
    };
  }

  // ---------- the story player ----------
  let live = null;  // the story that is open, if any

  function open(stats, opts) {
    if (live) live.close(true);
    if (!document.getElementById('wr-style')) {
      const st = document.createElement('style'); st.id = 'wr-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    const o = opts || {}, reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const S = build(obj(stats), reduced), n = S.length, canShare = typeof o.onShare === 'function';
    const root = document.createElement('div');
    root.className = 'wr-root'; root.tabIndex = -1; root.lang = 'en-GB';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', S.title);
    root.innerHTML = `<div class="wr-sheet"><div class="wr-top"><div class="wr-prog" aria-hidden="true">${'<i><b></b></i>'.repeat(n)}</div>` +
      `<div class="wr-row"><span class="wr-brand" aria-hidden="true">Log<i>.</i></span>` +
      (reduced ? '' : `<button type="button" class="wr-btn wr-pause" aria-label="Pause">${I.pause}</button>`) +
      `<button type="button" class="wr-btn wr-close" aria-label="Close">${I.x}</button></div></div>` +
      `<div class="wr-stage">${S.map((sl, i) => slideHTML(sl, i, n, canShare)).join('')}</div></div><div class="wr-sr" aria-live="polite"></div>`;
    const q = c => root.querySelector(c), sheet = q('.wr-sheet'), stage = q('.wr-stage'), sr = q('.wr-sr'), btnP = q('.wr-pause');
    const els = [...root.querySelectorAll('.wr-slide')], bars = [...root.querySelectorAll('.wr-prog b')];
    const prevFocus = document.activeElement, prevOverflow = document.documentElement.style.overflow;
    const inerted = [...document.body.children].filter(c => !c.inert && !/^(SCRIPT|STYLE|LINK)$/.test(c.tagName));
    const paused = new Set();
    let idx = -1, elapsed = 0, tok = 0, raf = 0, last = 0, closed = false, city = null, pt = null, holdT = 0;

    // size a hero to the slide width, measured with the final number text
    function fit(h) {
      h.querySelectorAll('[data-n]').forEach(x => { x.textContent = fmt(+x.dataset.n); });
      const word = h.classList.contains('wr-word');
      let fs = word ? 92 : h.classList.contains('wr-big') ? 260 : 240;
      h.style.fontSize = fs + 'px';
      for (let k = 0; k < 6; k++) {
        const f = Math.max(h.scrollWidth / h.clientWidth, word ? h.offsetHeight / (fs * 3.1) : 0);  // words: at most 3 lines
        if (f <= 1.01) break;
        fs = Math.max(28, fs / f * .97); h.style.fontSize = fs + 'px';
      }
    }
    // then shrink it further if the slide content is taller than the space available
    function refit(el) {
      const hs = el.querySelectorAll('.wr-hero'), b = el.querySelector('.wr-body');
      hs.forEach(fit);
      if (!hs[0] || el.classList.contains('wr-s-end')) return;
      for (let k = 0; k < 4; k++) {
        const over = b.scrollHeight - b.clientHeight, h = hs[0];
        if (over <= 1) break;
        h.style.fontSize = Math.max(28, parseFloat(h.style.fontSize) * (1 - (over + 2) / h.offsetHeight)) + 'px';
      }
    }
    function count(x, to, t) {
      const end = fmt(to);
      if (reduced) { x.textContent = end; return; }
      const t0 = performance.now();
      const step = now => {
        if (t !== tok || closed) { x.textContent = end; return; }
        const p = Math.min(1, (now - t0) / 1100);
        x.textContent = p < 1 ? fmt(Math.floor(to * (1 - Math.pow(1 - p, 4)))) : end;
        if (p < 1) requestAnimationFrame(step);
      };
      x.textContent = fmt(0); requestAnimationFrame(step);
    }
    function go(i) {
      if (closed || i >= n) return;
      i = Math.max(0, i);
      const old = els[idx], t = ++tok, el = els[i];
      if (old) {  // fade out, then drop it from rendering entirely
        old.classList.remove('wr-on');
        setTimeout(() => { if (!old.classList.contains('wr-on')) old.hidden = true; }, 320);
      }
      idx = i; elapsed = 0;
      el.hidden = false;
      void el.offsetWidth;  // flush styles so the fade and entrance animations (re)start
      el.classList.add('wr-on');
      bars.forEach((b, j) => { b.style.transform = `scaleX(${j < i || (reduced && j === i) ? 1 : 0})`; });
      refit(el);
      sr.textContent = [...el.querySelectorAll('.wr-body,.wr-foot')].map(x => x.innerText).join(' ').replace(/\s+/g, ' ').trim();
      el.querySelectorAll('[data-n]').forEach(x => count(x, +x.dataset.n, t));
      if (city) city.stop();
      const cv = el.querySelector('canvas');
      if (cv) { city = city || City(cv, S.days, S.year, reduced); city.start(); }
    }
    function tick(now) {  // progress bar + auto-advance
      raf = requestAnimationFrame(tick);
      const dt = Math.min(64, now - (last || now)); last = now;
      if (paused.size || elapsed >= DUR) return;
      elapsed += dt;
      bars[idx].style.transform = `scaleX(${Math.min(1, elapsed / DUR)})`;
      if (elapsed >= DUR && idx < n - 1) go(idx + 1);
    }
    function pause(why, on) {
      if (on) paused.add(why); else paused.delete(why);
      if (btnP) { const p = paused.has('btn'); btnP.innerHTML = p ? I.play : I.pause; btnP.setAttribute('aria-label', p ? 'Play' : 'Pause'); }
    }

    // tap left third = back, elsewhere = next; hold = pause; swipe down = close; swipe sideways = next/back
    stage.addEventListener('pointerdown', e => {
      if (pt || e.button > 0 || e.target.closest('button')) return;
      pt = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 };
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* not capturable */ }
      pause('hold', true);
      holdT = setTimeout(() => root.classList.add('wr-held'), HOLD);
    });
    stage.addEventListener('pointermove', e => {
      if (!pt || e.pointerId !== pt.id) return;
      pt.dx = e.clientX - pt.x; pt.dy = e.clientY - pt.y;
      if (pt.dy > 10 && pt.dy > Math.abs(pt.dx)) {
        clearTimeout(holdT); sheet.classList.add('wr-drag');
        sheet.style.transform = `translateY(${pt.dy}px) scale(${1 - Math.min(pt.dy, 400) / 2000})`;
      }
    });
    const release = e => {
      if (!pt || e.pointerId !== pt.id) return;
      const { dx, dy, t } = pt, quick = performance.now() - t < HOLD;
      pt = null; clearTimeout(holdT); root.classList.remove('wr-held'); pause('hold', false); sheet.classList.remove('wr-drag');
      if (e.type === 'pointerup' && dy > 90 && dy > Math.abs(dx)) { sheet.style.transform = `translateY(${innerHeight}px)`; close(); return; }
      sheet.style.transform = '';
      if (e.type !== 'pointerup') return;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { go(idx + (dx < 0 ? 1 : -1)); return; }
      if (!quick || Math.abs(dx) > 10 || Math.abs(dy) > 10) return;
      const r = stage.getBoundingClientRect();
      go(idx + (e.clientX - r.left < r.width / 3 ? -1 : 1));
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('contextmenu', e => e.preventDefault());
    q('.wr-close').addEventListener('click', () => close());
    if (btnP) btnP.addEventListener('click', () => pause('btn', !paused.has('btn')));
    root.querySelectorAll('.wr-done').forEach(b => b.addEventListener('click', () => close()));
    // close first: the host's share sheet must not sit behind this overlay (it inerts the page)
    root.querySelectorAll('.wr-shr').forEach(b => b.addEventListener('click', () => { close(true); o.onShare(stats); }));

    function onKey(e) {
      const k = e.key;
      if (k === 'Tab') {  // focus trap: cycle through the visible buttons
        const f = [...root.querySelectorAll('button')].filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
        const i = f.indexOf(document.activeElement);
        if (f.length) f[i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      } else if (k === 'Escape') close();
      else if (k === 'ArrowRight') go(idx + 1);
      else if (k === 'ArrowLeft') go(idx - 1);
      else if (k === ' ' && document.activeElement === root && btnP) pause('btn', !paused.has('btn'));
      else return;
      e.preventDefault(); e.stopPropagation();
    }
    const onVis = () => pause('vis', document.hidden);
    const onResize = () => { if (els[idx]) refit(els[idx]); if (city) city.resize(); };

    function close(now) {
      if (closed) return;
      closed = true; tok++;
      cancelAnimationFrame(raf); clearTimeout(holdT); if (city) city.stop();
      document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onVis); removeEventListener('resize', onResize);
      inerted.forEach(c => { c.inert = false; });
      document.documentElement.style.overflow = prevOverflow;
      if (live === api) live = null;
      const done = () => {
        root.remove();
        if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
        if (typeof o.onClose === 'function') o.onClose();
      };
      if (now === true || reduced) done(); else { root.classList.add('wr-out'); setTimeout(done, 220); }
    }
    const api = { close };
    live = api;

    document.body.appendChild(root);
    inerted.forEach(c => { c.inert = true; });
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onVis);
    addEventListener('resize', onResize);
    root.focus({ preventScroll: true });
    go(0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!closed && els[idx]) refit(els[idx]); });
    if (!reduced) raf = requestAnimationFrame(tick);
    return api;
  }

  // close() shuts the open story, if there is one
  window.Wrapped = { open, close() { if (live) live.close(); } };
})();

/* ==== 01-data-standards.js ==== */
const STANDARDS={"source":"strengthlevel.com","units":"kg, estimated one-rep max (1RM); bw = lifter bodyweight in kg","levels":[{"key":"beginner","label":"Beginner","percentile":5,"description":"Stronger than 5% of lifters. A beginner lifter can perform the movement correctly and has practiced it for at least a month."},{"key":"novice","label":"Novice","percentile":20,"description":"Stronger than 20% of lifters. A novice lifter has trained regularly in the technique for at least six months."},{"key":"intermediate","label":"Intermediate","percentile":50,"description":"Stronger than 50% of lifters. An intermediate lifter has trained regularly in the technique for at least two years."},{"key":"advanced","label":"Advanced","percentile":80,"description":"Stronger than 80% of lifters. An advanced lifter has progressed for over five years."},{"key":"elite","label":"Elite","percentile":95,"description":"Stronger than 95% of lifters. An elite lifter has dedicated over five years to become competitive at strength sports."}],"notes":["Level wording is quoted verbatim from the site's 'What do the strength standards mean?' section.","Male by-bodyweight tables cover 50-140 kg bodyweight in 5 kg steps (19 rows). The site prints no rows above 140 kg; it points to its calculator for other bodyweights. No values here are interpolated or extrapolated.","Dumbbell lifts (perDumbbell: true): site says 'Dumbbell weights are for one dumbbell and include the weight of the bar, normally 2 kg / 4.4 lb'.","Barbell lifts: site says 'Barbell weights include the weight of the bar, normally 20 kg / 44 lb'.","requestedAs = the slug originally asked for, where the site uses a different slug for the same lift. 'skull-crusher' -> 'lying-tricep-extension' and 'leg-press' -> 'sled-leg-press' are our mappings; the site does not state these aliases.","Every table was extracted twice (row-wise and column-wise) and both extractions matched exactly; every row is strictly increasing Beginner to Elite and no column decreases with bodyweight (light dumbbell lifts have some flat steps from whole-kg rounding).","Female by-bodyweight tables cover 40-120 kg bodyweight in 5 kg steps (17 rows), from the same pages, added Dec 2026."],"lifts":{"bench-press":{"name":"Bench Press","url":"https://strengthlevel.com/strength-standards/bench-press/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[27,32,37,42,47,51,56,60,65,69,73,77,81,85,89,93,97,100,104],"novice":[41,47,53,59,64,70,75,80,85,90,95,99,104,108,113,117,121,125,129],"intermediate":[58,65,72,79,85,92,98,104,109,115,120,125,131,135,140,145,150,154,158],"advanced":[78,87,95,102,110,117,124,130,137,143,149,155,160,166,171,176,181,186,191],"elite":[101,110,119,128,136,144,151,158,165,172,179,185,191,197,203,209,214,220,225]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[10,12,14,17,19,21,22,24,26,28,30,31,33,35,36,38,39],"novice":[19,22,25,28,31,33,36,38,40,43,45,47,49,51,53,54,56],"intermediate":[33,36,40,44,47,50,53,56,59,61,64,66,69,71,73,75,77],"advanced":[49,54,58,62,66,70,74,77,80,83,86,89,92,94,97,99,102],"elite":[68,74,79,84,88,92,96,100,104,107,111,114,117,120,123,126,128]}},"squat":{"name":"Squat","url":"https://strengthlevel.com/strength-standards/squat/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[36,43,49,56,62,69,75,81,87,93,98,104,109,115,120,125,130,135,140],"novice":[55,63,71,79,86,94,101,108,115,121,128,134,140,147,152,158,164,169,175],"intermediate":[78,88,98,107,116,124,132,140,148,156,163,170,177,184,191,197,203,209,215],"advanced":[106,118,129,139,149,159,168,177,186,194,203,211,218,226,233,240,247,254,261],"elite":[137,150,162,174,185,196,206,216,226,235,244,253,261,270,278,285,293,300,307]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[19,23,26,29,32,35,37,40,42,45,47,49,52,54,56,58,60],"novice":[34,38,42,46,49,53,56,59,62,65,68,71,74,76,79,81,83],"intermediate":[53,58,63,68,72,76,80,84,88,91,94,98,101,104,107,109,112],"advanced":[76,82,88,94,99,104,109,113,117,121,125,129,132,136,139,142,145],"elite":[102,110,116,123,129,134,140,145,149,154,158,162,166,170,174,177,181]}},"deadlift":{"name":"Deadlift","url":"https://strengthlevel.com/strength-standards/deadlift/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[46,54,61,68,75,82,89,96,102,108,114,120,126,132,137,143,148,153,159],"novice":[68,77,86,95,103,111,119,127,134,141,148,155,161,168,174,180,186,192,198],"intermediate":[96,107,117,127,137,146,155,164,172,180,188,195,203,210,217,224,231,237,243],"advanced":[129,141,153,164,175,186,196,205,215,224,232,241,249,257,265,272,280,287,294],"elite":[164,178,191,204,216,228,239,250,260,270,279,289,298,306,315,323,331,339,346]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[26,30,34,37,40,43,46,49,52,54,57,59,61,64,66,68,70],"novice":[43,48,52,56,60,64,68,71,74,77,80,83,86,89,91,94,96],"intermediate":[65,71,76,81,86,90,95,99,102,106,109,113,116,119,122,125,128],"advanced":[92,99,105,111,116,121,126,131,135,139,143,147,151,154,158,161,164],"elite":[121,129,136,143,149,155,160,166,170,175,180,184,188,192,196,200,203]}},"romanian-deadlift":{"name":"Romanian Deadlift","url":"https://strengthlevel.com/strength-standards/romanian-deadlift/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[32,37,43,49,54,60,65,70,75,80,85,90,95,99,104,108,112,116,121],"novice":[51,58,65,72,79,85,92,98,104,110,115,121,126,132,137,142,147,151,156],"intermediate":[76,85,93,102,110,117,125,132,139,145,152,158,164,170,176,182,188,193,198],"advanced":[106,117,127,136,145,154,163,171,179,186,194,201,208,214,221,227,233,240,245],"elite":[140,152,163,174,184,194,203,213,221,230,238,246,254,261,268,275,282,289,295]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[23,25,27,29,31,32,34,36,37,38,40,41,42,43,44,45,46],"novice":[37,40,42,44,47,49,51,52,54,56,57,59,60,62,63,64,65],"intermediate":[55,58,61,64,67,69,71,73,75,77,79,81,83,84,86,87,89],"advanced":[77,81,84,87,90,93,96,98,100,103,105,107,109,111,112,114,116],"elite":[101,105,109,113,116,119,122,125,128,130,132,135,137,139,141,143,145]}},"stiff-leg-deadlift":{"name":"Stiff Leg Deadlift","url":"https://strengthlevel.com/strength-standards/stiff-leg-deadlift/kg","perDumbbell":false,"requestedAs":"stiff-legged-deadlift","male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[33,39,45,50,55,61,66,71,76,80,85,90,94,98,103,107,111,115,119],"novice":[54,61,68,75,82,88,94,100,106,112,117,122,128,133,138,142,147,152,156],"intermediate":[82,90,99,107,115,122,130,136,143,150,156,162,168,174,180,185,190,196,201],"advanced":[115,125,135,144,153,162,170,178,186,193,201,208,214,221,227,233,239,245,251],"elite":[151,163,175,185,196,205,215,224,232,240,248,256,264,271,278,285,291,298,304]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[18,21,24,26,29,31,33,35,37,39,41,43,45,47,48,50,51],"novice":[32,36,39,42,45,48,51,54,56,58,61,63,65,67,69,71,73],"intermediate":[51,55,59,63,67,70,74,77,80,83,85,88,91,93,95,98,100],"advanced":[73,79,84,88,93,97,100,104,108,111,114,117,120,123,126,128,131],"elite":[99,105,111,116,121,126,130,134,138,142,145,149,152,155,158,161,164]}},"incline-dumbbell-bench-press":{"name":"Incline Dumbbell Bench Press","url":"https://strengthlevel.com/strength-standards/incline-dumbbell-bench-press/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[10,12,14,16,18,20,22,23,25,27,28,30,31,33,34,36,37,39,40],"novice":[16,19,21,23,25,27,29,32,33,35,37,39,41,42,44,46,47,49,51],"intermediate":[24,26,29,32,34,37,39,42,44,46,48,50,52,54,56,58,60,61,63],"advanced":[32,36,39,42,45,48,50,53,55,58,60,63,65,67,69,71,73,75,77],"elite":[42,46,49,53,56,59,62,65,68,71,73,76,78,81,83,85,87,89,91]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[4,5,6,7,7,8,9,10,10,11,12,12,13,13,14,15,15],"novice":[8,9,10,11,12,13,14,15,16,17,18,18,19,20,20,21,22],"intermediate":[13,15,16,17,19,20,21,22,23,24,25,26,27,28,28,29,30],"advanced":[20,21,23,25,26,28,29,30,31,33,34,35,36,37,38,39,40],"elite":[27,29,31,33,35,36,38,39,41,42,43,44,46,47,48,49,50]}},"dumbbell-shoulder-press":{"name":"Dumbbell Shoulder Press","url":"https://strengthlevel.com/strength-standards/dumbbell-shoulder-press/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[7,8,10,11,12,14,15,16,18,19,20,21,23,24,25,26,27,28,29],"novice":[12,14,15,17,19,21,22,24,25,27,28,30,31,33,34,35,37,38,39],"intermediate":[19,21,23,25,27,29,31,33,35,37,39,40,42,44,45,47,48,50,51],"advanced":[27,30,32,35,37,40,42,44,46,48,50,52,54,56,58,59,61,63,64],"elite":[36,40,43,46,48,51,54,56,59,61,63,65,67,69,71,73,75,77,79]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[4,4,5,5,6,6,7,7,8,8,9,9,9,10,10,11,11],"novice":[7,8,8,9,10,10,11,12,12,13,13,14,14,15,15,15,16],"intermediate":[11,12,13,14,15,15,16,17,17,18,19,19,20,20,21,21,22],"advanced":[16,17,18,19,20,21,22,23,24,25,25,26,27,27,28,28,29],"elite":[22,23,25,26,27,28,29,30,31,32,32,33,34,35,35,36,37]}},"lat-pulldown":{"name":"Lat Pulldown","url":"https://strengthlevel.com/strength-standards/lat-pulldown/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[29,32,35,39,42,44,47,50,52,55,57,60,62,64,66,68,70,72,74],"novice":[43,47,50,54,57,61,64,67,70,73,76,79,81,84,86,89,91,93,95],"intermediate":[60,64,69,73,77,81,85,88,92,95,98,101,104,107,110,112,115,118,120],"advanced":[79,85,90,95,99,104,108,112,116,120,123,127,130,133,136,139,142,145,148],"elite":[101,107,113,118,123,128,133,137,142,146,150,154,157,161,164,167,171,174,177]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[17,19,20,22,23,24,25,26,27,28,29,30,31,32,33,34,34],"novice":[26,28,30,32,33,35,36,37,38,40,41,42,43,44,45,46,47],"intermediate":[38,40,42,44,46,47,49,51,52,53,55,56,57,58,59,61,62],"advanced":[51,54,56,58,60,62,64,66,68,69,71,72,74,75,76,77,79],"elite":[66,69,72,74,76,79,81,83,85,86,88,90,91,93,94,95,97]}},"bent-over-row":{"name":"Bent Over Row","url":"https://strengthlevel.com/strength-standards/bent-over-row/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[23,27,31,36,40,44,48,52,56,59,63,67,70,74,77,80,84,87,90],"novice":[36,41,46,51,56,61,66,71,75,79,84,88,92,96,100,103,107,111,114],"intermediate":[52,59,65,71,77,83,88,93,99,104,108,113,118,122,127,131,135,139,143],"advanced":[72,80,87,94,101,107,114,120,125,131,136,142,147,152,157,161,166,170,175],"elite":[94,103,111,119,127,134,141,147,154,160,166,172,178,183,188,194,199,203,208]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[12,14,15,17,18,19,20,22,23,24,25,26,27,28,29,29,30],"novice":[21,23,25,27,29,30,32,33,35,36,37,38,40,41,42,43,44],"intermediate":[33,36,38,41,43,44,46,48,50,51,53,54,56,57,58,60,61],"advanced":[48,51,54,57,59,62,64,66,68,69,71,73,74,76,78,79,80],"elite":[65,69,72,75,78,80,83,85,87,89,91,93,95,97,99,100,102]}},"sled-leg-press":{"name":"Sled Leg Press","url":"https://strengthlevel.com/strength-standards/sled-leg-press/kg","perDumbbell":false,"requestedAs":"leg-press","male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[51,61,71,81,90,100,109,118,127,135,144,152,160,168,176,184,191,199,206],"novice":[89,102,115,127,139,151,162,173,184,194,205,214,224,234,243,252,261,269,278],"intermediate":[141,157,173,188,202,216,230,243,255,268,280,291,302,313,324,334,344,354,364],"advanced":[204,223,242,260,277,293,309,324,338,353,366,379,392,405,417,429,440,451,462],"elite":[275,298,319,339,359,377,395,412,429,444,460,475,489,503,516,529,542,554,567]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[28,33,39,44,49,54,58,63,67,71,76,80,83,87,91,95,98],"novice":[58,66,73,81,87,94,100,106,111,117,122,127,132,137,142,146,150],"intermediate":[102,112,122,131,140,148,155,163,170,176,183,189,195,201,206,212,217],"advanced":[158,171,183,194,204,214,223,232,240,248,256,263,270,277,284,290,296],"elite":[223,238,252,265,277,288,299,309,319,328,337,345,353,361,369,376,383]}},"hack-squat":{"name":"Hack Squat","url":"https://strengthlevel.com/strength-standards/hack-squat/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[30,36,41,47,52,58,63,69,74,79,84,88,93,98,102,107,111,115,119],"novice":[58,66,73,81,88,95,102,109,115,121,127,133,139,145,150,156,161,166,171],"intermediate":[97,107,117,126,135,144,152,161,168,176,183,190,197,204,210,217,223,229,235],"advanced":[146,159,171,182,193,203,213,223,232,241,249,257,265,273,281,288,295,302,309],"elite":[203,218,231,245,257,269,280,291,302,312,321,331,340,349,357,365,373,381,389]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[15,17,19,22,24,26,28,30,32,34,36,38,40,41,43,45,46],"novice":[36,40,43,47,50,53,56,59,62,64,67,69,72,74,76,78,80],"intermediate":[68,73,78,83,87,91,95,99,102,106,109,112,115,118,121,123,126],"advanced":[111,117,124,129,135,140,145,149,154,158,162,165,169,172,176,179,182],"elite":[161,169,176,183,190,196,202,207,212,217,221,226,230,234,238,241,245]}},"dumbbell-curl":{"name":"Dumbbell Curl","url":"https://strengthlevel.com/strength-standards/dumbbell-curl/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[4,5,6,6,7,8,8,9,9,10,11,11,12,12,13,13,14,14,15],"novice":[9,10,11,11,12,13,14,15,16,16,17,18,19,19,20,21,21,22,22],"intermediate":[15,16,18,19,20,21,22,23,24,25,26,27,28,28,29,30,31,31,32],"advanced":[23,25,26,28,29,30,32,33,34,35,36,37,38,39,40,41,42,43,44],"elite":[32,34,36,38,39,41,42,44,45,47,48,49,50,51,52,53,54,55,56]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[2,3,3,3,4,4,4,5,5,5,6,6,6,7,7,7,7],"novice":[5,6,6,7,7,8,8,9,9,9,10,10,10,11,11,11,12],"intermediate":[9,10,11,11,12,12,13,14,14,15,15,16,16,16,17,17,18],"advanced":[14,15,16,17,18,18,19,20,20,21,22,22,23,23,24,24,25],"elite":[20,21,22,23,24,25,26,27,27,28,29,29,30,31,31,32,32]}},"hammer-curl":{"name":"Hammer Curl","url":"https://strengthlevel.com/strength-standards/hammer-curl/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[5,6,7,8,9,10,11,12,12,13,14,15,16,17,17,18,19,20,20],"novice":[9,10,12,13,14,15,16,18,19,20,21,22,23,24,25,26,27,27,28],"intermediate":[15,16,18,20,21,23,24,25,27,28,29,30,31,33,34,35,36,37,38],"advanced":[22,24,26,28,29,31,33,34,36,37,39,40,41,43,44,45,46,48,49],"elite":[30,32,34,37,39,41,42,44,46,48,49,51,52,54,55,57,58,59,61]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[3,4,4,4,5,5,6,6,6,7,7,7,7,8,8,8,9],"novice":[6,6,7,7,8,8,9,9,10,10,10,11,11,12,12,12,12],"intermediate":[9,10,11,11,12,13,13,14,14,15,15,15,16,16,17,17,17],"advanced":[13,14,15,16,17,18,18,19,19,20,20,21,22,22,22,23,23],"elite":[18,19,20,21,22,23,24,25,25,26,26,27,28,28,29,29,30]}},"tricep-pushdown":{"name":"Tricep Pushdown","url":"https://strengthlevel.com/strength-standards/tricep-pushdown/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[10,12,14,16,18,20,22,23,25,27,29,30,32,34,35,37,38,40,41],"novice":[21,23,26,29,31,34,36,39,41,43,46,48,50,52,54,56,58,59,61],"intermediate":[36,40,43,47,50,53,56,59,62,65,67,70,72,75,77,79,82,84,86],"advanced":[55,60,64,69,73,76,80,83,87,90,93,96,99,102,105,107,110,113,115],"elite":[78,83,89,93,98,102,107,111,115,118,122,125,129,132,135,138,141,144,147]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[5,6,7,8,9,10,11,12,12,13,14,15,16,16,17,18,19],"novice":[11,13,14,15,17,18,19,21,22,23,24,25,26,27,28,29,30],"intermediate":[20,23,24,26,28,30,31,33,34,36,37,38,40,41,42,43,44],"advanced":[33,35,38,40,42,44,46,48,50,52,53,55,56,58,59,60,62],"elite":[47,50,53,56,59,61,63,65,67,69,71,73,75,76,78,80,81]}},"leg-extension":{"name":"Leg Extension","url":"https://strengthlevel.com/strength-standards/leg-extension/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[29,32,36,39,42,45,48,51,53,56,58,61,63,65,68,70,72,74,76],"novice":[49,53,57,61,65,69,72,76,79,82,85,88,91,94,97,99,102,104,107],"intermediate":[75,80,85,90,95,99,103,108,111,115,119,122,126,129,132,135,138,141,144],"advanced":[106,113,119,125,130,135,140,145,149,154,158,162,166,170,173,177,180,183,187],"elite":[142,149,156,163,169,175,180,186,191,196,201,205,209,214,218,222,225,229,233]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[16,18,19,21,22,23,24,26,27,28,29,30,31,32,33,34,34],"novice":[30,32,34,36,38,40,41,43,44,46,47,48,49,51,52,53,54],"intermediate":[49,52,55,57,59,62,64,65,67,69,71,72,74,75,76,78,79],"advanced":[73,77,80,83,86,88,91,93,95,97,99,101,103,104,106,107,109],"elite":[101,105,109,112,115,118,121,124,126,128,131,133,135,137,138,140,142]}},"lying-leg-curl":{"name":"Lying Leg Curl","url":"https://strengthlevel.com/strength-standards/lying-leg-curl/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[15,18,21,23,25,28,30,32,35,37,39,41,43,45,47,49,51,52,54],"novice":[27,31,34,37,40,43,46,49,51,54,57,59,62,64,66,68,71,73,75],"intermediate":[43,47,52,55,59,63,66,70,73,76,79,82,85,87,90,93,95,98,100],"advanced":[63,68,73,77,82,86,90,94,98,101,105,108,111,114,117,120,123,126,129],"elite":[85,91,96,102,107,112,116,121,125,129,133,137,140,144,147,150,154,157,160]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[10,11,13,14,15,16,17,18,19,20,21,22,23,24,24,25,26],"novice":[18,19,21,23,24,26,27,28,29,31,32,33,34,35,36,37,38],"intermediate":[28,30,32,34,36,38,40,41,43,44,45,47,48,49,50,52,53],"advanced":[41,44,46,49,51,53,55,57,58,60,62,63,65,66,67,69,70],"elite":[56,59,62,64,67,69,71,74,75,77,79,81,83,84,86,87,89]}},"seated-leg-curl":{"name":"Seated Leg Curl","url":"https://strengthlevel.com/strength-standards/seated-leg-curl/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[23,26,29,31,34,36,39,41,44,46,48,50,52,54,56,58,60,62,63],"novice":[38,42,45,49,52,55,58,61,64,67,69,72,74,77,79,81,84,86,88],"intermediate":[58,63,67,72,76,79,83,86,90,93,96,99,102,105,107,110,113,115,118],"advanced":[83,89,94,99,103,108,112,116,120,123,127,130,134,137,140,143,146,149,152],"elite":[111,117,123,128,134,139,144,148,152,157,161,164,168,172,175,179,182,185,188]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[14,15,17,18,19,20,21,22,23,24,25,26,26,27,28,29,29],"novice":[25,26,28,30,31,33,34,35,36,37,39,40,41,41,42,43,44],"intermediate":[39,41,43,45,47,49,51,52,53,55,56,57,59,60,61,62,63],"advanced":[57,60,62,64,67,69,70,72,74,76,77,79,80,81,83,84,85],"elite":[77,80,83,86,88,90,93,95,97,98,100,102,103,105,106,108,109]}},"dumbbell-lateral-raise":{"name":"Dumbbell Lateral Raise","url":"https://strengthlevel.com/strength-standards/dumbbell-lateral-raise/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[2,3,3,4,4,5,5,6,6,6,7,7,8,8,8,9,9,10,10],"novice":[6,6,7,8,9,9,10,10,11,12,12,13,13,14,14,15,15,16,16],"intermediate":[11,12,13,14,15,16,16,17,18,19,19,20,21,22,22,23,23,24,25],"advanced":[18,19,20,22,23,24,25,26,27,28,28,29,30,31,32,32,33,34,34],"elite":[26,28,29,31,32,33,34,35,37,38,39,40,40,41,42,43,44,45,46]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[2,2,3,3,3,3,3,4,4,4,4,4,4,5,5,5,5],"novice":[4,5,5,5,6,6,6,6,6,7,7,7,7,7,8,8,8],"intermediate":[7,8,8,8,9,9,9,10,10,10,10,11,11,11,11,11,12],"advanced":[11,12,12,12,13,13,14,14,14,14,15,15,15,16,16,16,16],"elite":[15,16,16,17,17,18,18,19,19,19,20,20,20,20,21,21,21]}},"chest-supported-dumbbell-row":{"name":"Chest Supported Dumbbell Row","url":"https://strengthlevel.com/strength-standards/chest-supported-dumbbell-row/kg","perDumbbell":true,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[6,7,9,10,12,13,14,16,17,19,20,21,23,24,25,26,28,29,30],"novice":[12,14,16,18,20,22,24,26,28,30,31,33,35,36,38,39,41,42,44],"intermediate":[22,25,27,30,32,35,37,39,42,44,46,48,50,52,54,55,57,59,61],"advanced":[34,38,41,44,47,50,53,56,58,61,63,66,68,70,72,74,76,78,80],"elite":[49,53,57,60,64,67,71,74,77,80,82,85,88,90,93,95,97,99,102]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[5,5,6,7,7,8,8,9,9,10,10,11,11,12,12,12,13],"novice":[9,10,11,12,13,13,14,15,16,16,17,17,18,18,19,19,20],"intermediate":[16,17,18,19,20,21,22,23,24,25,25,26,27,27,28,29,29],"advanced":[24,26,27,29,30,31,32,33,34,35,36,37,37,38,39,40,40],"elite":[34,36,37,39,40,42,43,44,45,46,47,48,49,50,51,52,53]}},"ez-bar-curl":{"name":"EZ Bar Curl","url":"https://strengthlevel.com/strength-standards/ez-bar-curl/kg","perDumbbell":false,"male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[14,16,18,20,21,23,25,26,28,30,31,33,34,35,37,38,39,41,42],"novice":[21,24,26,28,31,33,35,36,38,40,42,44,45,47,48,50,51,53,54],"intermediate":[31,34,37,39,42,44,46,49,51,53,55,57,59,61,62,64,66,67,69],"advanced":[42,46,49,52,55,58,60,63,65,67,70,72,74,76,78,80,82,84,85],"elite":[55,59,62,66,69,72,75,78,80,83,85,88,90,92,95,97,99,101,103]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[7,8,9,10,11,12,13,14,15,16,17,18,19,19,20,21,22],"novice":[11,13,14,16,17,19,20,21,22,23,24,25,26,27,28,29,30],"intermediate":[18,20,22,24,25,27,28,30,31,32,33,35,36,37,38,39,40],"advanced":[26,28,31,33,35,36,38,40,41,43,44,46,47,48,49,51,52],"elite":[35,38,40,43,45,47,49,51,53,54,56,57,59,60,62,63,64]}},"lying-tricep-extension":{"name":"Lying Tricep Extension","url":"https://strengthlevel.com/strength-standards/lying-tricep-extension/kg","perDumbbell":false,"requestedAs":"skull-crusher","male":{"bw":[50,55,60,65,70,75,80,85,90,95,100,105,110,115,120,125,130,135,140],"beginner":[8,10,12,14,16,18,20,22,24,26,27,29,31,33,35,36,38,40,41],"novice":[15,18,20,23,25,28,30,33,35,37,39,42,44,46,48,50,52,54,56],"intermediate":[25,28,31,34,38,41,43,46,49,52,54,57,59,62,64,66,69,71,73],"advanced":[37,41,45,48,52,56,59,62,65,68,71,74,77,80,83,85,88,90,93],"elite":[50,55,60,64,68,72,76,80,83,87,90,93,96,100,103,105,108,111,114]},"female":{"bw":[40,45,50,55,60,65,70,75,80,85,90,95,100,105,110,115,120],"beginner":[4,5,6,6,7,7,8,9,9,10,10,11,11,12,12,12,13],"novice":[9,10,11,12,12,13,14,15,15,16,17,17,18,19,19,20,20],"intermediate":[15,16,18,19,20,21,22,23,24,25,25,26,27,28,28,29,30],"advanced":[23,25,27,28,29,31,32,33,34,35,36,37,38,39,39,40,41],"elite":[33,35,37,38,40,41,43,44,45,46,48,49,50,51,52,52,53]}}},"missing":["leg-press: site has no plain 'leg-press' page (only sled-, horizontal-, vertical- and single-leg-press); the 45-degree sled version is included as 'sled-leg-press'","skull-crusher: no page by that name; the site's equivalent, 'lying-tricep-extension', is included instead"]};

/* ==== 02a-store.js ==== */
/* =====================================================================
   Storage.
   The log lives in this browser's IndexedDB (database KEY, one store "kv"):
     d:YYYY-MM-DD  one day, as JSON      k_*   one setting each, as JSON
     schema        layout version        hist  undo history       moved  when it was set up
   It is far bigger than localStorage and one save touches only what changed.

   Two safety nets:
   1. Every save first writes the changed bits to localStorage (KEY:wal) in the same instant, and
      clears them once IndexedDB has them. Closing the app mid-save loses nothing: load() puts them back.
   2. People who used Log. before this kept everything in localStorage. That is copied over once, read back
      and compared; the old copy stays untouched for 30 days. Its version is set to MOVED so an old copy of
      the app refuses to write to it.
   If IndexedDB can't be used at all, everything keeps working in localStorage as it always did.
   ===================================================================== */
const SCHEMA=3,MOVED=4,OLD_KEEP=30*864e5;
const DATED=['workouts','weight','habits','study','books','hygiene','dailyScore','gymScore','journal','measurements','soreness','nutrition','steps','sleepLog','ticks','sleepTimes','jprompts','marks'];
const DATE_RE=/^\d{4}-\d\d-\d\d$/;
const SAVED_DAYS=new Map(),SAVED_META=new Map();
let BACK='ls';            /* where the log is kept in this session: 'idb' or 'ls' */
let IDB=null,HIST_RAW=null;
function dayField(d){return 'd'+d.replace(/-/g,'');}
function fieldDay(f){return /^d\d{8}$/.test(f)?f.slice(1,5)+'-'+f.slice(5,7)+'-'+f.slice(7,9):null;}
/* the whole log as {days:{date:json}, meta:{key:json}}; key order is fixed so equal data gives equal strings */
function _snapshot(){
  const days={},meta={};
  DATED.forEach(k=>{const m=D[k];if(!m||typeof m!=='object')return;
    Object.keys(m).forEach(d=>{const v=m[d];if(v===undefined||v===null||!DATE_RE.test(d))return;(days[d]=days[d]||{})[k]=v;});});
  const dj={};Object.keys(days).forEach(d=>{const o={};DATED.forEach(k=>{if(k in days[d])o[k]=days[d][k];});dj[d]=JSON.stringify(o);});
  Object.keys(D).forEach(k=>{if(DATED.includes(k)||D[k]===undefined)return;meta['k_'+(META_ALIAS[k]||k)]=JSON.stringify(D[k]);});
  return {days:dj,meta};
}
function _applyDay(d,json){let o={};try{o=json?JSON.parse(json):{};}catch(e){return;}
  DATED.forEach(k=>{if(!D[k]||typeof D[k]!=='object')D[k]={};if(k in o)D[k][d]=o[k];else delete D[k][d];});}
function _applyMeta(f,json){let v;try{v=JSON.parse(json);}catch(e){return;}
  if(f.startsWith('k_'))D[META_UNALIAS[f.slice(2)]||f.slice(2)]=v;}

/* ---------- messages ---------- */
const STORE_MSG={off:['Nothing can be saved here','This browser is blocking storage, so anything you log is lost when you close the page. Leave private browsing, or allow site data for this page, then reload.'],
  full:['Storage is full','Your last change was not saved. Use Save my data in Settings, then free some space on this device.'],
  newer:['Saved by a newer version','This data was written by a newer copy of Log. Reload to get the latest version before you log anything.']};
let STORE_STATE='';
function storeWarn(k){STORE_STATE=k||'';const el=document.getElementById('storeWarn');if(!el)return;
  if(!k){el.hidden=true;return;}const m=STORE_MSG[k];el.hidden=false;el.innerHTML=`<b>${m[0]}</b><span>${m[1]}</span>`;}
function storeLost(){const el=document.getElementById('noapp');if(!el)return;el.firstChild.nodeValue="Log. can't reach your data right now. Nothing is lost. Close the app fully and open it again.";el.style.display='block';}

/* ---------- localStorage: small notes, and the old home of the log ---------- */
function _lsOK(){try{const k=KEY+':probe';localStorage.setItem(k,'1');localStorage.removeItem(k);return true;}catch(e){return false;}}
function _lsRead(k){try{const v=JSON.parse(localStorage.getItem(k)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function _lsMonths(){const ks=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(KEY+':m:'))ks.push(k);}}catch(e){}return ks;}
function _lsAll(){const o={days:{},meta:{},schema:0,hist:null};
  try{o.schema=+localStorage.getItem(KEY+':schema')||0;o.hist=localStorage.getItem(KEY+':hist');}catch(e){}
  const meta=_lsRead(KEY+':meta');Object.keys(meta).forEach(f=>{if(typeof meta[f]==='string'&&f.startsWith('k_'))o.meta[f]=meta[f];});
  _lsMonths().forEach(k=>{const doc=_lsRead(k);Object.keys(doc).forEach(f=>{const d=fieldDay(f);if(d&&typeof doc[f]==='string'&&doc[f])o.days[d]=doc[f];});});
  return o;}
function _lsWrite(p){let ok=true;const byM={};
  Object.keys(p.d).forEach(d=>{(byM[d.slice(0,7)]=byM[d.slice(0,7)]||{})[d]=p.d[d];});
  Object.keys(byM).forEach(m=>{const doc=_lsRead(KEY+':m:'+m);
    Object.keys(byM[m]).forEach(d=>{if(byM[m][d]==null)delete doc[dayField(d)];else doc[dayField(d)]=byM[m][d];});
    try{if(Object.keys(doc).length)localStorage.setItem(KEY+':m:'+m,JSON.stringify(doc));else localStorage.removeItem(KEY+':m:'+m);}catch(e){ok=false;}});
  if(Object.keys(p.m).length){const meta=_lsRead(KEY+':meta');Object.keys(p.m).forEach(k=>{if(p.m[k]==null)delete meta[k];else meta[k]=p.m[k];});
    try{localStorage.setItem(KEY+':meta',JSON.stringify(meta));}catch(e){ok=false;}}
  try{localStorage.setItem(KEY+':schema',String(SCHEMA));}catch(e){ok=false;}
  return ok;}

/* ---------- IndexedDB ---------- */
function _idbOpen(ms){return new Promise((res,rej)=>{let done=false;const T=setTimeout(()=>{done=true;rej(new Error('timeout'));},ms||4000);
  let r;try{r=indexedDB.open(KEY,1);}catch(e){clearTimeout(T);rej(e);return;}
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv');};
  r.onerror=e=>{if(e&&e.preventDefault)e.preventDefault();clearTimeout(T);if(!done)rej(r.error||new Error('open'));};
  r.onsuccess=()=>{clearTimeout(T);const db=r.result;if(done){db.close();return;}
    db.onclose=()=>{if(IDB===db)IDB=null;};db.onversionchange=()=>{db.close();if(IDB===db)IDB=null;};res(db);};});}
function _idbAll(db){return new Promise((res,rej)=>{const t=db.transaction('kv','readonly'),s=t.objectStore('kv'),a=s.getAllKeys(),b=s.getAll();
  t.oncomplete=()=>{const o={days:{},meta:{},schema:0,hist:null,moved:0};a.result.forEach((k,i)=>{const v=b.result[i];k=String(k);
      if(k.startsWith('d:'))o.days[k.slice(2)]=v;else if(k.startsWith('k_'))o.meta[k]=v;else if(k in o)o[k]=v;});res(o);};
  t.onerror=t.onabort=()=>rej(t.error||new Error('read'));});}
function _idbTx(db,fn){return new Promise((res,rej)=>{let t;try{t=db.transaction('kv','readwrite',{durability:'strict'});}catch(e){rej(e);return;}
  t.oncomplete=()=>res();t.onabort=()=>rej(t.error||new Error('abort'));t.onerror=e=>{if(e&&e.preventDefault&&!t.error)e.preventDefault();};
  try{fn(t.objectStore('kv'));if(t.commit)t.commit();}catch(e){try{t.abort();}catch(x){}rej(e);}});}
/* phones drop the connection when the app sits in the background: open it again and retry once */
async function _idbDo(fn){for(let i=0;;i++){try{if(!IDB)IDB=await _idbOpen();await _idbTx(IDB,fn);return;}
  catch(e){if(i||(e&&e.name==='QuotaExceededError'))throw e;try{if(IDB)IDB.close();}catch(x){}IDB=null;}}}
function _putAll(s,p){Object.keys(p.d).forEach(d=>{if(p.d[d]==null)s.delete('d:'+d);else s.put(p.d[d],'d:'+d);});
  Object.keys(p.m).forEach(k=>{if(p.m[k]==null)s.delete(k);else s.put(p.m[k],k);});s.put(SCHEMA,'schema');}

/* ---------- saving ---------- */
let PEND={d:{},m:{}},PEND_N=0,PUMP=null,RETRY_T=null,WAL_OK=true;
function _walWrite(){const n=Object.keys(PEND.d).length+Object.keys(PEND.m).length;
  try{if(!n){localStorage.removeItem(KEY+':wal');WAL_OK=true;return;}const s=JSON.stringify(PEND);if(s.length>1500000)throw 0;localStorage.setItem(KEY+':wal',s);WAL_OK=true;}
  catch(e){WAL_OK=false;try{localStorage.removeItem(KEY+':wal');}catch(x){}}}
/* work out what changed since the last save and store it. Resolves to true once it is safely kept. */
function _flush(){
  clearTimeout(_flushT);_flushT=null;if(!LOADED)return Promise.resolve(false);
  if(STORE_STATE==='off'||STORE_STATE==='newer')return Promise.resolve(false);
  const snap=_snapshot(),p={d:{},m:{}};let n=0;
  const diff=(now,was,out)=>{Object.keys(now).forEach(k=>{if(was.get(k)!==now[k]){out[k]=now[k];was.set(k,now[k]);n++;}});
    [...was.keys()].forEach(k=>{if(!(k in now)){out[k]=null;was.delete(k);n++;}});};
  diff(snap.days,SAVED_DAYS,p.d);diff(snap.meta,SAVED_META,p.m);
  Object.assign(PEND.d,p.d);Object.assign(PEND.m,p.m);
  if(BACK==='ls'){const ok=_lsWrite(PEND);if(ok)PEND={d:{},m:{}};storeWarn(ok?'':'full');return Promise.resolve(ok);}
  if(n){PEND_N++;_walWrite();}
  if(!Object.keys(PEND.d).length&&!Object.keys(PEND.m).length)return Promise.resolve(true);
  if(!PUMP)PUMP=_pump().finally(()=>{PUMP=null;});
  return PUMP;
}
async function _pump(){clearTimeout(RETRY_T);
  for(;;){const at=PEND_N,p={d:Object.assign({},PEND.d),m:Object.assign({},PEND.m)};
    try{await _idbDo(s=>_putAll(s,p));}
    catch(e){if(!WAL_OK||(e&&e.name==='QuotaExceededError'))storeWarn('full');RETRY_T=setTimeout(()=>{if(!PUMP)_flush();},5000);return false;}
    if(PEND_N===at){PEND={d:{},m:{}};_walWrite();if(STORE_STATE==='full')storeWarn('');return true;}}}
window.addEventListener('pagehide',()=>{if(_flushT)_flush();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&_flushT)_flush();});
/* undo history: kept next to the log, but losing it never matters */
function histPut(s){if(BACK==='idb'){_idbDo(st=>{if(s)st.put(s,'hist');else st.delete('hist');}).catch(()=>{});return true;}
  try{if(s)localStorage.setItem(KEY+':hist',s);else localStorage.removeItem(KEY+':hist');return true;}catch(e){return false;}}

/* ---------- opening ---------- */
/* find the log, moving it into IndexedDB the first time. Returns {days,meta,schema,hist} or null when it can't be reached. */
async function _storeOpen(ok){
  let moved=false;try{moved=(+localStorage.getItem(KEY+':schema')||0)===MOVED;}catch(e){}
  let all=null;
  for(let i=0;i<(moved?3:1)&&!all;i++){try{IDB=await _idbOpen(moved?5000:4000);all=await _idbAll(IDB);}catch(e){IDB=null;all=null;}}
  if(!all){if(moved)return null;BACK='ls';return ok?_lsAll():{days:{},meta:{},schema:0,hist:null};}
  if(all.moved){BACK='idb';
    if(!moved)try{localStorage.setItem(KEY+':schema',String(MOVED));}catch(e){}
    if(Date.now()-all.moved>OLD_KEEP)try{_lsMonths().concat(KEY+':meta',KEY+':hist').forEach(k=>localStorage.removeItem(k));}catch(e){}
    return all;}
  /* first time here */
  const old=ok?_lsAll():{days:{},meta:{},schema:0,hist:null};if(old.schema===MOVED)old.schema=SCHEMA;
  if(old.schema>MOVED){BACK='ls';return old;}
  try{
    await _idbTx(IDB,s=>{s.clear();Object.keys(old.days).forEach(d=>s.put(old.days[d],'d:'+d));Object.keys(old.meta).forEach(k=>s.put(old.meta[k],k));
      if(old.hist)s.put(old.hist,'hist');s.put(old.schema,'schema');});
    const back=await _idbAll(IDB),same=(a,b)=>{const x=Object.keys(a);return x.length===Object.keys(b).length&&x.every(k=>a[k]===b[k]);};
    if(!same(old.days,back.days)||!same(old.meta,back.meta))throw new Error('copy differs');
    await _idbTx(IDB,s=>s.put(Date.now(),'moved'));
    BACK='idb';try{localStorage.setItem(KEY+':schema',String(MOVED));}catch(e){try{localStorage.removeItem(KEY+':hist');localStorage.setItem(KEY+':schema',String(MOVED));}catch(x){}}
  }catch(e){BACK='ls';}
  return old;}

/* ==== 02b-core.js ==== */
const KEY='log-tester-v1',APP_V='T2.26 (build 53)';
/* training days come from the user's own plan (D.plan). A session stores the id of its day and the name it had. */
/* T2.5 Plates: plan days take Olympic plate colours in order; a day can pick its own */
const PLATE_COLS=[['red','Red','#E0384B'],['blue','Blue','#3C82E8'],['yellow','Yellow','#F2C230'],['green','Green','#2FB457'],['white','White','#F4F4F2']];
const PLAN_COLS=PLATE_COLS.map(x=>x[2]);
function plateCol(k){const x=PLATE_COLS.find(c=>c[0]===k);return x?x[2]:null;}
function planDays(){return (D&&D.plan&&Array.isArray(D.plan.days))?D.plan.days:[];}
function planDay(id){const d=planDays().find(d=>d.id===id);if(d)return d;const a=id?anyDay(id):null;return a?a.d:null;}
function prettyType(t){if(t==='free')return 'Session';return String(t||'').replace(/^rt_/,'').split(/[-_]+/).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)).join(' & ');}
function typeNames(){return memo('typeNames',()=>{const m={};Object.keys(D.workouts).sort().forEach(d=>{const w=D.workouts[d];if(w&&w.type&&w.label)m[w.type]=w.label;});planDays().forEach(p=>{m[p.id]=p.name;});return m;});}
function tLabel(t,w){if(t==='rest')return 'Rest';if(t==='missed')return 'Missed';if(w&&w.label)return w.label;if(!t)return '';return typeNames()[t]||prettyType(t)||'Session';}
let D=null,cur=fmt(new Date()),tab='today',calM=new Date().getMonth(),calY=new Date().getFullYear();
let trMonth=fmt(new Date()).slice(0,7);
function fmt(d){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function shift(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return fmt(d);}
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONF=['January','February','March','April','May','June','July','August','September','October','November','December'];
function nice(s){const d=new Date(s+'T00:00:00');return{a:d.getDate()+' '+MON[d.getMonth()],b:DAYS[d.getDay()]+' '+d.getFullYear()};}
function tier(v){return v<40?'bad':v<70?'ok':'good';}
function tc(t){return t==='bad'?'var(--bad)':t==='ok'?'var(--ok)':'var(--good)';}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
let _flushT=null;
let DATA_V=0;const _MEMO=new Map();
/* cache pure whole-log scans until the next edit (save) or reload (draw) */
function memo(k,fn){const m=_MEMO.get(k);if(m&&m.v===DATA_V&&m.d===D)return m.val;const val=fn();_MEMO.set(k,{v:DATA_V,d:D,val});return val;}
function save(){EXB.clear();DATA_V++;clearTimeout(_flushT);_flushT=setTimeout(_flush,250);histTouch();}
let LOADED=false;

function _fixShape(){
  if(!D.habits)D.habits={};
  if(!D.goals)D.goals={mode:null,start:null,target:null};
  if(!D.goals2)D.goals2={lift:null,target:null,note:''};
  if(!D.macroGoals)D.macroGoals={cal:null,protein:null,carb:null,fat:null,steps:null};
  else if(D.macroGoals.steps===undefined)D.macroGoals.steps=null;
  ['workouts','weight','study','books','hygiene','dailyScore','gymScore','journal','measurements','soreness','nutrition','steps','templates','sleepLog','prefs','ticks','sleepTimes','jprompts','restPrefs','marks'].forEach(k=>{if(!D[k]||typeof D[k]!=='object')D[k]={};});
  ['favorites','pausedWeeks','deadlines','meals','deload','deloadNo','shelf','plans'].forEach(k=>{if(!Array.isArray(D[k]))D[k]=[];});
  if(!Array.isArray(D.modules))D.modules=MOD_PRESETS.map(m=>Object.assign({target:240},m));
  if(D.warmupPct===undefined)D.warmupPct=null;
  if(!D.plan||typeof D.plan!=='object'||!Array.isArray(D.plan.days))D.plan={days:[],lo:10,hi:20};
  ['wu','exMuscle','body'].forEach(k=>{if(!D[k]||typeof D[k]!=='object'||Array.isArray(D[k]))D[k]={};});
}
async function load(){
  D={};_fixShape();
  const ok=_lsOK(),all=await _storeOpen(ok);if(!all){storeLost();return;}
  const usable=ok||BACK==='idb',newer=all.schema>SCHEMA&&!(BACK==='ls'&&all.schema===MOVED);
  Object.keys(all.meta).forEach(f=>{SAVED_META.set(f,all.meta[f]);_applyMeta(f,all.meta[f]);});
  Object.keys(all.days).forEach(d=>{SAVED_DAYS.set(d,all.days[d]);_applyDay(d,all.days[d]);});HIST_RAW=all.hist;
  /* changes the last visit didn't get to finish saving */
  const wal=_lsRead(KEY+':wal');let left=0;
  if(BACK==='idb'&&!newer&&wal.d&&wal.m){Object.keys(wal.d).forEach(d=>{if(!DATE_RE.test(d))return;PEND.d[d]=wal.d[d];_applyDay(d,wal.d[d]);if(wal.d[d]==null)SAVED_DAYS.delete(d);else SAVED_DAYS.set(d,wal.d[d]);left++;});
    Object.keys(wal.m).forEach(f=>{if(!f.startsWith('k_'))return;PEND.m[f]=wal.m[f];if(wal.m[f]==null){delete D[META_UNALIAS[f.slice(2)]||f.slice(2)];SAVED_META.delete(f);}else{_applyMeta(f,wal.m[f]);SAVED_META.set(f,wal.m[f]);}left++;});}
  LOADED=true;_fixShape();if(!D.since)D.since=todayStr();
  trMonth=defaultTrMonth();if(left){PEND_N++;_flush();}
  if(usable&&!newer&&all.schema<SCHEMA&&migrate(all.schema)){DATA_V++;_flush();}
  if(usable&&!newer&&t21Migrate()){DATA_V++;_flush();}
  histLoad();HIST_BASE=_snapshot();
  draw();lookApply();restRestore();swRegister();try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persisted().then(p=>{if(!p)navigator.storage.persist();}).catch(()=>{});}catch(e){}
  storeWarn(!usable?'off':newer?'newer':'');
  obMaybe();chFromHash();
}
function hasAny(d){return !!(D.weight[d]!==undefined||D.workouts[d]||(D.study[d]&&D.study[d].length)||(D.books[d]&&D.books[d].length)||(D.hygiene[d]&&(D.hygiene[d].shampoo||D.hygiene[d].conditioner))||D.gymScore[d]||D.journal[d]||(D.habits[d]&&(D.habits[d].gym==='y'||D.habits[d].gym==='n'))||(D.marks&&D.marks[d]));}
let ANIM=false;
const REDUCED=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function _key(n){return n.nodeType===1?(n.id||(n.dataset&&n.dataset.k)||''):'';}
function _same(a,b){return a.nodeType===b.nodeType&&(a.nodeType!==1||(a.tagName===b.tagName&&_key(a)===_key(b)));}
function morphNode(f,t){
  if(f.nodeType!==1){if(f.nodeValue!==t.nodeValue)f.nodeValue=t.nodeValue;return;}
  const fa=f.attributes,ta=t.attributes;
  for(let k=fa.length-1;k>=0;k--){const nm=fa[k].name;if(!t.hasAttribute(nm))f.removeAttribute(nm);}
  for(let k=0;k<ta.length;k++){const a=ta[k];if(f.getAttribute(a.name)!==a.value)f.setAttribute(a.name,a.value);}
  if(t.hasAttribute('data-keep')&&f.firstChild)return;
  const tag=f.tagName;
  if(tag==='INPUT'){if(document.activeElement!==f){if(f.type==='checkbox'||f.type==='radio')f.checked=t.hasAttribute('checked');else if(f.type!=='file'&&f.value!==t.value)f.value=t.value;}return;}
  if(tag==='TEXTAREA'){if(document.activeElement!==f&&f.value!==t.value)f.value=t.value;return;}
  morphChildren(f,t);
  if(tag==='SELECT'&&document.activeElement!==f){const sel=t.querySelector('option[selected]');f.value=sel?sel.value:(f.options[0]?f.options[0].value:'');}
}
function morphChildren(f,t){
  let a=f.firstChild,b=t.firstChild;
  while(b){
    const bn=b.nextSibling;
    if(!a){f.appendChild(b);b=bn;continue;}
    if(_same(a,b)){morphNode(a,b);a=a.nextSibling;b=bn;continue;}
    const kb=_key(b);
    if(kb){let s=a.nextSibling;while(s&&!_same(s,b))s=s.nextSibling;
      if(s){while(a!==s){const an=a.nextSibling;f.removeChild(a);a=an;}morphNode(a,b);a=a.nextSibling;b=bn;continue;}}
    if(_key(a)&&!kb){f.insertBefore(b,a);b=bn;continue;}
    const an=a.nextSibling;f.replaceChild(b,a);a=an;b=bn;
  }
  while(a){const an=a.nextSibling;f.removeChild(a);a=an;}
}
function setGoalMode(m){(D.goals=D.goals||{}).mode=m;save();refresh();}
function setGoalNum(k,v){(D.goals=D.goals||{})[k]=v===''?null:fromU(parseFloat(v));save();refresh();}
function setGoalNote(v){(D.goals=D.goals||{}).note=v;save();}
function setLiftGoalLift(n){(D.goals2=D.goals2||{}).lift=n;save();refresh();}
function setLiftGoalNum(v){(D.goals2=D.goals2||{}).target=v===''?null:fromU(parseFloat(v));save();refresh();}
function setLiftGoalNote(v){(D.goals2=D.goals2||{}).note=v;save();}
function daysBetween(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);}
function allNutrition(){
  const H={};
  const manual={};
  Object.entries(D.nutrition||{}).forEach(([d,v])=>{if(v&&(v.cal||v.protein||v.carb||v.fat))manual[d]=[v.cal||0,v.protein||0,v.carb||0,v.fat||0];});
  return {...H,...manual};
}
function allSteps(){
  const H={};
  const manual={};
  Object.entries(D.steps||{}).forEach(([d,v])=>{if(v)manual[d]=v;});
  return {...H,...manual};
}

/* ==== 03-stats.js ==== */
const MEAS_FIELDS=[['arms','Arms (cm)'],['chest','Chest (cm)'],['waist','Waist (cm)'],['thighs','Thighs (cm)']];
function sMeas(k,v){const m=D.measurements[cur]=D.measurements[cur]||{};m[k]=v===''?null:parseFloat(v);save();refresh();}
const SORE_PARTS=['Chest','Back','Shoulders','Arms','Legs','Core'];
const SORE_LVL=['None','Mild','Moderate','Bad'];
function sSore(p,lv){const s=D.soreness[cur]=D.soreness[cur]||{};s[p]=s[p]===lv?null:lv;save();refresh();}
function sNutri(k,v){const n=D.nutrition[cur]=D.nutrition[cur]||{};n[k]=v===''?null:parseFloat(v);save();refresh();}
function sSteps(v){D.steps[cur]=v===''?null:parseInt(v);save();refresh();}
function setW(v){if(v==='')delete D.weight[cur];else D.weight[cur]=parseFloat(v);save();refresh();}
function lastRealWorkoutDate(){
  const ds=Object.keys(D.workouts).filter(d=>d<cur).sort();
  for(let i=ds.length-1;i>=0;i--){
    const w=D.workouts[ds[i]];
    if(w&&w.type&&w.type!=='rest'&&w.type!=='missed'&&w.exercises&&w.exercises.length)return ds[i];
  }
  return null;
}
function duplicateWorkout(fromDate){
  const src=D.workouts[fromDate];if(!src)return;
  let w=D.workouts[cur];if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
  w.type=src.type;
  w.exercises=src.exercises.map(e=>({name:e.name,warmup:null,sets:(e.sets||[]).map(()=>({reps:'',weight:''})),skipped:false,reason:''}));
  save();refresh();
}
function quickAddEx(name){D.workouts[cur].exercises.push({name,warmup:null,sets:[{reps:'',weight:''},{reps:'',weight:''}],skipped:false,reason:''});save();refresh();}
function setWT(t){let w=D.workouts[cur];if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
 if(w.type===t)return;w.type=t;
 if(t==='rest'||t==='missed')w.exercises=[];
 save();refresh();}
function setWN(v){D.workouts[cur].note=v;save();}
function prevExerciseSetsFor(name,onDate){
  const ds=Object.keys(D.workouts).filter(d=>d<onDate).sort();
  for(let i=ds.length-1;i>=0;i--){
    const w=D.workouts[ds[i]];
    if(w&&w.exercises){const ex=w.exercises.find(x=>x.name===name&&!x.skipped&&x.sets&&x.sets.length);
      if(ex)return ex.sets;}
  }
  return null;
}
function prevExerciseSets(name){return prevExerciseSetsFor(name,cur);
}
function cmpColor(a,b){
  if(a===''||a===null||a===undefined||b===''||b===null||b===undefined||isNaN(a)||isNaN(b))return '';
  const x=+a,y=+b;
  return x>y?'var(--good)':x<y?'var(--bad)':'var(--ok)';
}
function fmtDelta(a,b){const d=+a-+b;if(isNaN(d)||d===0)return'→';return(d>0?'+':'')+(Math.round(d*100)/100);}
const BAR_WEIGHT=20,PLATES=[25,20,15,10,5,2.5,1.25];
function platesFor(total){
  const lb=isLb();let perSide=((lb?toU(total):total)-(lb?45:BAR_WEIGHT))/2;
  if(perSide<=0)return null;
  const out=[];
  for(const p of (lb?[45,35,25,10,5,2.5]:PLATES)){
    let n=Math.floor(perSide/p+1e-6);
    if(n>0){out.push(`${n}×${p}`);perSide=Math.round((perSide-n*p)*100)/100;}
  }
  return {breakdown:out,leftover:perSide};
}
function sameAsLastEx(i){
  const e=D.workouts[cur].exercises[i];
  const prev=prevExerciseSets(e.name);if(!prev)return;
  e.sets=prev.map(s=>({reps:s.reps,weight:s.weight}));
  save();refresh();
}
function exSummary(e){return `${e.warmup&&(e.warmup.reps!==''||e.warmup.weight!=='')?`wu ${e.warmup.reps}×${e.warmup.weight!==''?kg(e.warmup.weight):'—'}${U()} · `:''}${e.sets.filter(s=>s.reps!==''||s.weight!=='').map(s=>`${s.reps}×${s.weight===''?'stack':kg(s.weight)+U()}`).join('  ·  ')}${e.reason?' — '+esc(e.reason):''}`;}
const SKIP_TAGS=['Machine taken','Injury','No time','No equipment','Lazy','Other'];
function sk(i,v){D.workouts[cur].exercises[i].skipped=v;save();refresh();}
function sR(i,v){D.workouts[cur].exercises[i].reason=v;save();}
function sTag(i,t){D.workouts[cur].exercises[i].skipTag=t;save();refresh();}
function toggleFav(name){
  D.favorites=D.favorites||[];
  const idx=D.favorites.indexOf(name);
  if(idx>-1)D.favorites.splice(idx,1);else D.favorites.push(name);
  save();refresh();
}
function toggleFail(i,j){const s=D.workouts[cur].exercises[i].sets[j];s.failed=!s.failed;save();refresh();}
function rmEx(i){snapUndo('Exercise');const e=D.workouts[cur].exercises[i];sessEdit(()=>{D.workouts[cur].exercises.splice(i,1);save();},{name:e&&e.name,pain:!!(e&&e.pain)});refresh();}
function sWu(i,f,v){const e=D.workouts[cur].exercises[i];if(!e.warmup)e.warmup={reps:'',weight:''};e.warmup[f]=v===''?'':parseFloat(v);save();refresh();}
let JUST_DONE=null;const PB_DELAY=1600;const CELEBRATED=new Set();const EXB=new Map();
function bestBefore(name,date){
  const key=date+'|'+name;if(EXB.has(key))return EXB.get(key);
  let b=0;
  Object.keys(D.workouts).forEach(d=>{if(d>=date)return;(D.workouts[d].exercises||[]).forEach(e=>{if(e.name!==name||e.skipped)return;(e.sets||[]).forEach(s=>{const w=+s.weight;if(s.weight!==''&&!isNaN(w)&&!s.unsure&&w>b)b=w;});});});
  EXB.set(key,b);return b;
}
function celebratePB(name,w,reps,prior,type,b){type=type||'heavy';
  const body=type==='heavy'?`${kg(w)} ${U()} × ${reps}, up ${kg(w-prior)} ${U()} on your heaviest`:type==='reps'?`${reps} reps at ${kg(w)} ${U()}, ${reps-((b&&b.repsAt[+w])||0)} more than ever`:`${kg(w)} ${U()} × ${reps} ≈ ${kg(Math.round(e1rm(+w,+reps)))} ${U()} estimated max, up from ${kg(Math.round(b?b.e1:prior))}`;
  toast(`${PR_LAB[type]} · ${name}`,body,'pb');
  burst();
  try{if(navigator.vibrate)navigator.vibrate([40,60,90]);}catch(e){}
}
function aSet(i){D.workouts[cur].exercises[i].sets.push({reps:'',weight:''});save();refresh();}
function rmSet(i,j){snapUndo('Set');D.workouts[cur].exercises[i].sets.splice(j,1);save();refresh();}
function aSt(){(D.study[cur]=D.study[cur]||[]).push({subject:'',minutes:'',notes:''});save();refresh();}
function sSt(i,f,v){D.study[cur][i][f]=f==='minutes'?(v===''?'':parseFloat(v)):v;save();refresh();}
function rSt(i){D.study[cur].splice(i,1);save();refresh();}
function aBk(){(D.books[cur]=D.books[cur]||[]).push({title:'',minutes:'',pages:''});save();refresh();}
function sBk(i,f,v){D.books[cur][i][f]=(f==='title')?v:(v===''?'':parseFloat(v));save();refresh();}
function rBk(i){D.books[cur].splice(i,1);save();refresh();}
function sH(f,v){const h=(D.hygiene[cur]=D.hygiene[cur]||{shampoo:false,conditioner:false,neither:false});if(v)h.neither=false;h[f]=v;save();refresh();}
function sHNeither(){const h=(D.hygiene[cur]=D.hygiene[cur]||{shampoo:false,conditioner:false,neither:false});h.neither=!h.neither;if(h.neither){h.shampoo=false;h.conditioner=false;}save();refresh();}
function sSc(k,v){(D[k][cur]=D[k][cur]||{score:null,notes:''}).score=parseInt(v);save();refresh();}
function sSn(k,v){(D[k][cur]=D[k][cur]||{score:null,notes:''}).notes=v;save();}
function sJ(v){if(v==='')delete D.journal[cur];else D.journal[cur]=v;save();refresh();}
const TERM_PERIODS=[];
const TERM_COLOR={exam:'var(--bad)',study:'var(--ok)',break:'var(--dimmer)',term:null};
function termFor(d){return TERM_PERIODS.find(p=>d>=p.from&&d<=p.to)||null;}
function monthTermNote(y,m){
  const first=y+'-'+String(m+1).padStart(2,'0')+'-01';
  const lastD=new Date(y,m+1,0).getDate();
  const last=y+'-'+String(m+1).padStart(2,'0')+'-'+String(lastD).padStart(2,'0');
  const hits=TERM_PERIODS.filter(p=>!(p.to<first||p.from>last)&&p.kind!=='term');
  if(!hits.length)return null;
  const uniq=[...new Set(hits.map(p=>p.label))];
  return uniq.join(' · ');
}

function dlBlob(name,blob){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}

function setMacroGoal(k,v){(D.macroGoals=D.macroGoals||{})[k]=v===''?null:parseFloat(v);save();refresh();}
let SEARCH_Q='';
function searchResults(){
  if(!SEARCH_Q)return null;
  const q=SEARCH_Q,out=[];
  Object.entries(D.journal).forEach(([d,t])=>{if(t&&t.toLowerCase().includes(q))out.push({d,line:t});});
  Object.entries(D.workouts).forEach(([d,w])=>{
    (w.exercises||[]).forEach(e=>{
      if(e.name.toLowerCase().includes(q)||(e.reason&&e.reason.toLowerCase().includes(q)))
        out.push({d,line:`${e.name}${e.reason?' — '+e.reason:''}`});
    });
  });
  return out.sort((a,b)=>b.d.localeCompare(a.d));
}
function allSleep(){const H={};const m={};Object.entries(D.sleepLog||{}).forEach(([d,v])=>{if(v!=null&&v!==''&&!isNaN(+v))m[d]=+v;});return {...H,...m};}
function sSleep(v){D.sleepLog=D.sleepLog||{};if(v==='')delete D.sleepLog[cur];else D.sleepLog[cur]=parseFloat(v);save();refresh();}
function termStatus(){
  const t=fmt(new Date()),p=termFor(t);
  const nextExam=TERM_PERIODS.filter(x=>x.kind==='exam'&&x.from>t).sort((a,b)=>a.from.localeCompare(b.from))[0];
  let s='';
  if(p&&p.kind==='term')s=`${p.label} · week ${Math.floor(daysBetween(p.from,t)/7)+1}`;
  else if(p)s=p.label;
  if(nextExam&&(!p||p.kind!=='exam')){const dd=daysBetween(t,nextExam.from);if(dd<=120)s+=(s?' · ':'')+`exams in ${dd} days`;}
  return s;
}
function defaultTrMonth(){
  const now=fmt(new Date()).slice(0,7),months=new Set();
  Object.keys(D.weight).forEach(d=>months.add(d.slice(0,7)));
  Object.keys(D.workouts).forEach(d=>months.add(d.slice(0,7)));
  Object.keys(allNutrition()).forEach(d=>months.add(d.slice(0,7)));
  if(months.has(now))return now;
  const arr=[...months].filter(m=>m<=now).sort();
  return arr.length?arr[arr.length-1]:now;
}

function streakLen(){return dayStreak(hasAny);}
function goalDir(){const g=D.goals;if(!g||g.target==null||g.start==null)return null;return g.target<g.start?'down':g.target>g.start?'up':'flat';}
const BIG3=[{label:'Bench',dflt:'Bench press',re:/^(flat |barbell |bb )*bench( press)?$/,plates:[40,60,80,100,120,140,180,220],platesLb:[95,135,185,225,275,315,405]},{label:'Squat',dflt:'Squat',re:/^(back |barbell |bb |high bar |low bar )*squats?$/,plates:[60,80,100,120,140,160,180,200],platesLb:[135,185,225,275,315,405,495]},{label:'Deadlift',dflt:'Deadlift',re:/deadlift/,plates:[60,100,120,140,160,180,200],platesLb:[135,225,315,405,495]}];
function bigOf(name){const n=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();return BIG3.find(c=>c.re.test(n))||null;}
function milestoneData(){
  const out=[];
  const cnt=exerciseCounts();
  BIG3.forEach(cfg=>{
    const name=Object.keys(cnt).filter(n=>bigOf(n)===cfg).sort((a,b)=>cnt[b]-cnt[a])[0]||cfg.dflt;
    let best=0,bestD=null;const hits=[],pl=isLb()?cfg.platesLb:cfg.plates,thr=p=>isLb()?p/LB_PER_KG-0.02:p;
    Object.keys(D.workouts).sort().forEach(d=>{
      const w=D.workouts[d];const e=(w.exercises||[]).find(x=>x.name===name);
      if(!e||e.skipped)return;
      (e.sets||[]).forEach(s=>{
        const wt=+s.weight;if(isNaN(wt)||wt<=0)return;
        if(wt>best){best=wt;bestD=d;}
        pl.forEach(p=>{if(wt>=thr(p)&&!hits.find(h=>h.p===p))hits.push({p,d});});
      });
    });
    const next=pl.find(p=>thr(p)>best);
    out.push({name,label:cfg.label,best,bestD,hits:hits.sort((a,b)=>a.p-b.p),next});
  });
  return out;
}
function computeWorkoutScoreFor(w,onDate){
  if(!w||!w.exercises||!w.exercises.length)return null;
  let score=70,touched=false,items=[];
  w.exercises.forEach(e=>{
    if(e.skipped){score-=4;touched=true;items.push({name:e.name,d:-4,why:'skipped'});return;}
    const prev=prevExerciseSetsFor(e.name,onDate);if(!prev)return;
    let exD=0,why=[];
    (e.sets||[]).forEach((s,j)=>{
      const pv=prev[j];if(!pv)return;
      if(s.weight!==''&&pv.weight!==''&&!isNaN(s.weight)&&!isNaN(pv.weight)){
        const d=(+s.weight)-(+pv.weight);
        const c=d>0?Math.min(6,d/2):d<0?Math.max(-6,d/2):0;
        exD+=c;touched=true;if(d!==0)why.push(`${d>0?'+':''}${kg(Math.round(d*10)/10)}${U()}`);
      }else if(s.reps!==''&&pv.reps!==''&&!isNaN(s.reps)&&!isNaN(pv.reps)){
        const d=(+s.reps)-(+pv.reps);
        const c=Math.max(-3,Math.min(3,d));
        exD+=c;touched=true;if(d!==0)why.push(`${d>0?'+':''}${d} reps`);
      }
    });
    if(exD!==0)items.push({name:e.name,d:Math.round(exD*10)/10,why:why.join(', ')});
    score+=exD;
  });
  if(!touched)return null;
  return {score:Math.max(0,Math.min(100,Math.round(score))),items};
}
function computeWorkoutScore(w){return computeWorkoutScoreFor(w,cur);}
function skipsThisWeek(){
  let n=0;for(let i=0;i<7;i++){const d=shift(cur,-i);const w=D.workouts[d];if(w&&w.exercises)n+=w.exercises.filter(e=>e.skipped).length;}
  return n;
}
function consistencyScore(){
  const today=fmt(new Date());
  let loggedDays=0;const WINDOW=30;
  for(let i=0;i<WINDOW;i++){if(hasAny(shift(today,-i)))loggedDays++;}
  const freqPct=Math.round(loggedDays/WINDOW*100);
  let totalEx=0,skippedEx=0;
  for(let i=0;i<WINDOW;i++){const w=D.workouts[shift(today,-i)];if(!w||!w.exercises)continue;
    totalEx+=w.exercises.length;skippedEx+=w.exercises.filter(e=>e.skipped).length;}
  const skipPct=totalEx?Math.round(skippedEx/totalEx*100):0;
  const streak=streakLen();
  const streakPct=Math.min(100,Math.round(streak/30*100));
  const score=Math.round(freqPct*0.4+(totalEx?(100-skipPct):0)*0.3+streakPct*0.3);
  return {score:Math.max(0,Math.min(100,score)),freqPct,skipPct,streak};
}
function dayContext(d){
  const w=D.workouts[d];
  const sleep=allSleep();
  const steps=allSteps();
  const parts=[];
  if(w&&w.type&&w.type!=='rest'&&w.type!=='missed')parts.push(tLabel(w.type)+(w.exercises&&w.exercises.some(e=>e.skipped)?' (partial)':''));
  else if(w&&w.type==='missed')parts.push('Missed workout');
  else if(w&&w.type==='rest')parts.push('Rest day');
  if(sleep[d]!=null)parts.push(sleep[d]+'h sleep');
  if(steps[d]!=null)parts.push(steps[d].toLocaleString()+' steps');
  if(D.weight[d]!=null)parts.push(kg(D.weight[d])+U());
  return parts;
}
function bestWorstDay(){return null;
  const entries=Object.entries(D.dailyScore).filter(([d,v])=>v&&v.score!=null&&(!trMonth||d.startsWith(trMonth)));
  if(entries.length<2)return null;
  entries.sort((a,b)=>a[1].score-b[1].score);
  const worst=entries[0],best=entries[entries.length-1];
  return {
    best:{d:best[0],score:best[1].score,notes:best[1].notes,ctx:dayContext(best[0])},
    worst:{d:worst[0],score:worst[1].score,notes:worst[1].notes,ctx:dayContext(worst[0])}
  };
}
function skipStats(){
  const tags={},reasons={};
  Object.entries(D.workouts).forEach(([d,w])=>{if(trMonth&&!d.startsWith(trMonth))return;(w.exercises||[]).forEach(e=>{
    if(!e.skipped)return;
    const t=e.skipTag||'Untagged';tags[t]=(tags[t]||0)+1;
    if(e.reason){const r=e.reason.trim().toLowerCase();if(r)reasons[r]=(reasons[r]||0)+1;}
  });});
  return {tags,reasons};
}
function dowStats(){
  const scoreSum=[0,0,0,0,0,0,0],scoreCnt=[0,0,0,0,0,0,0],missSum=[0,0,0,0,0,0,0],workoutCnt=[0,0,0,0,0,0,0];
  Object.keys(D.workouts).forEach(d=>{if(trMonth&&!d.startsWith(trMonth))return;const w=D.workouts[d],dow=new Date(d+'T00:00:00').getDay();workoutCnt[dow]++;if(w.type==='missed')missSum[dow]++;});
  return DAYS.map((name,i)=>({name,avgScore:scoreCnt[i]?Math.round(scoreSum[i]/scoreCnt[i]):null,missPct:workoutCnt[i]?Math.round(missSum[i]/workoutCnt[i]*100):null}));
}
function normExName(n){
  return n.toLowerCase().replace(/\b(barbell|dumbbell|db|machine|cable|smith|bodyweight|bw|band|plate|kettlebell|kb)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function levenshtein(a,b){
  const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
  const dp=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);
  for(let j=0;j<=n;j++)dp[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)
    dp[i][j]=a[i-1]===b[j-1]?dp[i-1][j-1]:1+Math.min(dp[i-1][j-1],dp[i-1][j],dp[i][j-1]);
  return dp[m][n];
}
function possibleDupExercises(){
  const names={};
  Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>{names[e.name]=(names[e.name]||0)+1;}));
  const list=Object.keys(names);
  const pairs=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];
    if(a===b)continue;
    const na=normExName(a),nb=normExName(b);
    let flag=false;
    if(na&&nb&&na===nb)flag=true;
    else{
      const ta=na.split(' ').filter(Boolean),tb=nb.split(' ').filter(Boolean);
      const [small,big]=ta.length<=tb.length?[ta,tb]:[tb,ta];
      if(small.length&&small.every(t=>big.includes(t))&&big.length-small.length<=1)flag=true;
    }
    if(!flag&&levenshtein(a.toLowerCase(),b.toLowerCase())<=2&&Math.min(a.length,b.length)>4)flag=true;
    if(flag)pairs.push({a,b,ca:names[a],cb:names[b]});
  }
  return pairs;
}
function stalledExercises(){
  const byName={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{
    if(e.skipped)return;const ws=(e.sets||[]).map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
    if(!ws.length)return;(byName[e.name]=byName[e.name]||[]).push({d,top:Math.max(...ws)});
  });});
  const out=[];
  Object.keys(byName).forEach(name=>{const arr=byName[name];if(arr.length<3)return;
    const l3=arr.slice(-3);
    if(l3[0].top===l3[1].top&&l3[1].top===l3[2].top)out.push({name,weight:l3[0].top});
  });
  return out;
}
function deloadFlag(){
  const ds=Object.keys(D.workouts).sort();if(!ds.length)return null;
  const lastD=ds[ds.length-1],lastType=D.workouts[lastD].type;
  if(!lastType||lastType==='rest'||lastType==='missed')return null;
  const sameType=ds.filter(d=>D.workouts[d].type===lastType);
  const l3=sameType.slice(-3);if(l3.length<3)return null;
  const scores=l3.map(d=>computeWorkoutScoreFor(D.workouts[d],d));
  if(scores.some(s=>!s||s.score==null))return null;
  const vals=scores.map(s=>s.score);
  if(vals[0]>vals[1]&&vals[1]>vals[2])return {type:lastType,scores:vals};
  return null;
}
function scoreCorrelation(){return {haveSteps:false};
  const H=D.health||{},stepsGoal=(D.macroGoals||{}).steps;
  let aS=0,aC=0,bS=0,bC=0,lS=0,lC=0,uS=0,uC=0;
  Object.keys(D.dailyScore).forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const sc=D.dailyScore[d];if(!sc||sc.score==null)return;
    if(stepsGoal){const st=allSteps()[d];if(st!=null){if(st>=stepsGoal){aS+=sc.score;aC++;}else{bS+=sc.score;bC++;}}}
    const nu=allNutrition()[d];
    if(nu){lS+=sc.score;lC++;}else{uS+=sc.score;uC++;}
  });
  return {stepsGoal,aboveAvg:aC?Math.round(aS/aC):null,belowAvg:bC?Math.round(bS/bC):null,loggedAvg:lC?Math.round(lS/lC):null,unloggedAvg:uC?Math.round(uS/uC):null,haveSteps:!!stepsGoal};
}
function sleepCorrelation(){
  const sleep=allSleep();
  const rows=[];
  Object.keys(sleep).forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const gs=D.gymScore[d],ds=null;
    const g=gs&&gs.score!=null?gs.score:null,dd=ds&&ds.score!=null?ds.score:null;
    if(g==null&&dd==null)return;
    rows.push({h:sleep[d],g,dd});
  });
  if(rows.length<6)return null;
  const med=rows.map(r=>r.h).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
  const hi=rows.filter(r=>r.h>=med),lo=rows.filter(r=>r.h<med);
  const avg=(arr,k)=>{const v=arr.map(r=>r[k]).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null;};
  return {med,hiN:hi.length,loN:lo.length,hiGym:avg(hi,'g'),loGym:avg(lo,'g'),hiDaily:avg(hi,'dd'),loDaily:avg(lo,'dd')};
}
function liftProgressCorrelation(){
  const proteinGoal=(D.macroGoals||{}).protein;if(!proteinGoal)return null;
  const nu=allNutrition();
  const monthly={};
  Object.entries(nu).forEach(([d,v])=>{
    const mk=d.slice(0,7);(monthly[mk]=monthly[mk]||{hit:0,tot:0}).tot++;
    if(v[1]>=proteinGoal)monthly[mk].hit++;
  });
  const liftByMonth={};
  Object.keys(D.workouts).sort().forEach(d=>{
    const mk=d.slice(0,7);
    (D.workouts[d].exercises||[]).forEach(e=>{
      if(!bigOf(e.name)||e.skipped)return;
      const ws=(e.sets||[]).map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
      if(!ws.length)return;
      const top=Math.max(...ws);
      liftByMonth[mk]=liftByMonth[mk]||{};
      liftByMonth[mk][e.name]=Math.max(liftByMonth[mk][e.name]||0,top);
    });
  });
  const months=Object.keys(monthly).filter(mk=>monthly[mk].tot>=5&&liftByMonth[mk]).sort();
  if(months.length<3)return null;
  const rows=months.map(mk=>({mk,consistency:monthly[mk].hit/monthly[mk].tot,total:Object.values(liftByMonth[mk]).reduce((a,b)=>a+b,0)}));
  const deltas=[];
  for(let i=1;i<rows.length;i++)deltas.push({consistency:rows[i].consistency,delta:rows[i].total-rows[i-1].total});
  if(deltas.length<2)return null;
  const med=deltas.map(d=>d.consistency).sort((a,b)=>a-b)[Math.floor(deltas.length/2)];
  const hi=deltas.filter(d=>d.consistency>=med),lo=deltas.filter(d=>d.consistency<med);
  const avg=arr=>arr.length?Math.round(arr.reduce((a,b)=>a+b.delta,0)/arr.length*10)/10:null;
  return {hiAvg:avg(hi),loAvg:avg(lo),hiN:hi.length,loN:lo.length,proteinGoal};
}
function weeklyAvgWeight(){
  const entries=Object.entries(D.weight).filter(([d])=>!trMonth||d.startsWith(trMonth)).sort((a,b)=>a[0].localeCompare(b[0]));
  const weeks={};
  entries.forEach(([d,v])=>{
    const dt=new Date(d+'T00:00:00'),onejan=new Date(dt.getFullYear(),0,1);
    const wk=Math.ceil((((dt-onejan)/86400000)+onejan.getDay()+1)/7);
    const key=dt.getFullYear()+'-W'+String(wk).padStart(2,'0');
    (weeks[key]=weeks[key]||[]).push(v);
  });
  return Object.keys(weeks).sort().map(k=>({d:k,v:Math.round(weeks[k].reduce((a,b)=>a+b,0)/weeks[k].length*10)/10}));
}
function autoPhases(){
  const entries=Object.entries(D.weight).sort((a,b)=>a[0].localeCompare(b[0])).map(([d,v])=>({d,v}));
  if(entries.length<4)return [];
  const monthly={};
  entries.forEach(x=>{const mk=x.d.slice(0,7);(monthly[mk]=monthly[mk]||[]).push(x.v);});
  const months=Object.keys(monthly).sort().map(mk=>({m:mk,avg:monthly[mk].reduce((a,b)=>a+b,0)/monthly[mk].length}));
  if(months.length<2)return [];
  const phases=[];let seg=null;
  months.forEach((mo,i)=>{
    if(i===0){seg={start:mo.m,end:mo.m,startAvg:mo.avg,endAvg:mo.avg,dir:null};return;}
    const dir=mo.avg>seg.endAvg+0.3?'bulk':mo.avg<seg.endAvg-0.3?'cut':seg.dir;
    if(seg.dir===null||dir===seg.dir||dir===null){seg.dir=seg.dir||dir;seg.end=mo.m;seg.endAvg=mo.avg;}
    else{phases.push(seg);seg={start:mo.m,end:mo.m,startAvg:months[i-1].avg,endAvg:mo.avg,dir};}
  });
  if(seg)phases.push(seg);
  return phases.filter(p=>p.dir).map(p=>{
    const ds=Object.keys(D.workouts).filter(d=>d.slice(0,7)>=p.start&&d.slice(0,7)<=p.end);
    let sum=0,cnt=0;
    ds.forEach(d=>{const sc=computeWorkoutScoreFor(D.workouts[d],d);if(sc&&sc.score!=null){sum+=sc.score;cnt++;}});
    return {...p,delta:Math.round((p.endAvg-p.startAvg)*10)/10,avgScore:cnt?Math.round(sum/cnt):null};
  });
}
function volumeByType(t){
  const p=[];
  Object.keys(D.workouts).sort().forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const w=D.workouts[d];if(w.type!==t||!w.exercises)return;
    let vol=0;w.exercises.forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{if(s.reps!==''&&s.weight!==''&&!isNaN(s.reps)&&!isNaN(s.weight))vol+=(+s.reps)*(+s.weight);});});
    if(vol>0)p.push({d,v:Math.round(vol)});
  });
  return p;
}
function availableYears(){
  const set=new Set();
  Object.keys(D.workouts).forEach(d=>set.add(d.slice(0,4)));
  Object.keys(D.weight).forEach(d=>set.add(d.slice(0,4)));
  return Array.from(set).sort();
}
let YIR_YEAR=null;
function yirSet(y){YIR_YEAR=y;refresh();}
function yearInReview(year){
  const inYear=d=>d.startsWith(year);
  let vol=0;const sessions=trainedDays().filter(inYear).length;
  const prByName={};
  Object.keys(D.workouts).sort().forEach(d=>{
    const w=D.workouts[d];
    (w.exercises||[]).forEach(e=>{
      if(e.skipped)return;
      (e.sets||[]).forEach(s=>{
        const r=+s.reps,wt=+s.weight;
        if(!isNaN(r)&&!isNaN(wt)&&r>0&&wt>0){
          if(inYear(d))vol+=r*wt;
          if(!prByName[e.name]||wt>prByName[e.name].weight)prByName[e.name]={weight:wt,d};
        }
      });
    });
  });
  const prCount=Object.values(prByName).filter(p=>inYear(p.d)).length;
  const weighIns=Object.keys(D.weight).filter(inYear).sort();
  const weightChange=weighIns.length>=2?Math.round((D.weight[weighIns[weighIns.length-1]]-D.weight[weighIns[0]])*10)/10:null;
  const start=year+'-01-01',end=year+'-12-31';
  const active=[];let dd=start;
  while(dd<=end){if(hasAny(dd))active.push(dd);dd=shift(dd,1);}
  let maxStreak=0,run=0,prevD=null;
  active.forEach(d=>{if(prevD&&daysBetween(prevD,d)===1)run++;else run=1;prevD=d;if(run>maxStreak)maxStreak=run;});
  return {year,vol:Math.round(vol),sessions,prCount,weightChange,maxStreak,loggedDays:active.length};
}
function prTracker(){
  const best={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{
    if(e.skipped)return;
    (e.sets||[]).forEach(s=>{
      const w=+s.weight;if(isNaN(w)||w<=0)return;
      if(!best[e.name]||w>best[e.name].weight)best[e.name]={weight:w,reps:s.reps,d};
    });
  });});
  return Object.entries(best).map(([name,x])=>({name,...x})).sort((a,b)=>b.weight-a.weight);
}
function achievements(){
  const out=[];
  const pr=prTracker();
  const bench=pr.find(p=>(bigOf(p.name)||{}).label==='Bench');
  if(bench&&bench.weight>=100)out.push({icon:'barbell',t:`${Math.floor(toU(bench.weight)/10)*10}${U()}+ bench`,d:`${kg(bench.weight)}${U()} on ${nice(bench.d).a}`});
  const ws=Object.keys(D.weight).sort();
  if(ws.length){
    const lo=Math.min(...Object.values(D.weight)),hi=Math.max(...Object.values(D.weight));
    if(hi-lo>=20)out.push({icon:'scale',t:`${kgn(hi-lo)}${U()} range`,d:`${kg(hi)}${U()} peak → ${kg(lo)}${U()} lowest logged`});
  }
  const total=trainedDays().length;
  [25,50,100,150,200].forEach(n=>{if(total>=n)out.push({icon:'calendar',t:`${n} training days`,d:'all-time'});});
  let maxStreak=0,cur=0,prevD=null;
  trainedDays().forEach(d=>{
    if(prevD&&daysBetween(prevD,d)===1)cur++;else cur=1;
    prevD=d;if(cur>maxStreak)maxStreak=cur;
  });
  if(maxStreak>=3)out.push({icon:'calendar',t:`${maxStreak} days in a row`,d:'longest run of training days'});
  return out.slice(-6).reverse();
}
function weekVsWeek(){
  const now=new Date();
  const thisWkStart=fmt(new Date(now.getTime()-6*86400000));
  const lastWkStart=fmt(new Date(now.getTime()-13*86400000));
  const lastWkEnd=fmt(new Date(now.getTime()-7*86400000));
  const todayS=fmt(now);
  const calc=(from,to)=>{
    let sessions=0,vol=0,scoreSum=0,scoreCnt=0;
    Object.keys(D.workouts).forEach(d=>{
      if(d<from||d>to)return;const w=D.workouts[d];
      if(w.type&&w.type!=='rest'&&w.type!=='missed'){
        (w.exercises||[]).forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{if(s.reps!==''&&s.weight!==''&&!isNaN(s.reps)&&!isNaN(s.weight))vol+=(+s.reps)*(+s.weight);});});}
    });
    Object.keys(D.dailyScore).forEach(d=>{if(d<from||d>to)return;const sc=D.dailyScore[d];if(sc&&sc.score!=null){scoreSum+=sc.score;scoreCnt++;}});
    sessions=trainedIn(from,to);
    return {sessions,vol:Math.round(vol),avgScore:scoreCnt?Math.round(scoreSum/scoreCnt):null};
  };
  return {thisWk:calc(thisWkStart,todayS),lastWk:calc(lastWkStart,lastWkEnd)};
}
function mealTiming(){
  const lm=(D.health||{}).lastMeal||{};
  const entries=Object.entries(lm);
  if(!entries.length)return null;
  const late=entries.filter(([,h])=>h>=20).length;
  const avg=entries.reduce((a,[,h])=>a+h,0)/entries.length;
  const hh=Math.floor(avg),mm=Math.round((avg-hh)*60);
  return {pctLate:Math.round(late/entries.length*100),avgLabel:`${hh}:${String(mm).padStart(2,'0')}`,n:entries.length};
}
function onThisDay(){
  const out=[];
  [{lbl:'1 year ago',days:365},{lbl:'6 months ago',days:182}].forEach(({lbl,days})=>{
    const d=shift(cur,-days);
    const w=D.weight[d],wk=D.workouts[d];
    if(w===undefined&&!wk)return;
    let line=[];
    if(w!==undefined)line.push(`${kg(w)}${U()}`);
    if(wk&&wk.type&&wk.type!=='rest'&&wk.type!=='missed')line.push(tLabel(wk.type));
    if(line.length)out.push({lbl,d,line:line.join(' · ')});
  });
  return out;
}
function dayVolume(d){const w=D.workouts[d];if(!w||!w.exercises)return 0;let v=0;w.exercises.forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{const r=+s.reps,wt=+s.weight;if(s.reps!==''&&s.weight!==''&&!isNaN(r)&&!isNaN(wt))v+=r*wt;});});return v;}
function pbDays(){return memo('pbDaysAll',()=>{const pb=new Set(),names=new Set();Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>names.add(e.name)));
  names.forEach(n=>Object.keys(prTimeline(n)).forEach(d=>pb.add(d)));return pb;});}
const MUSCLES=[{k:'chest',n:'Chest'},{k:'shoulders',n:'Shoulders'},{k:'back',n:'Upper back'},{k:'lats',n:'Lats'},{k:'biceps',n:'Biceps'},{k:'triceps',n:'Triceps'},{k:'forearms',n:'Forearms'},{k:'core',n:'Core'},{k:'glutes',n:'Glutes'},{k:'quads',n:'Quads'},{k:'hamstrings',n:'Hamstrings'},{k:'calves',n:'Calves'}];
const MUSCLE_RULES=[
 [/forearm|wrist/,{forearms:1}],
 [/leg extension/,{quads:1}],
 [/(hamstring|leg|ham) curl|nordic/,{hamstrings:1}],
 [/calf|calves/,{calves:1}],
 [/reverse (ez |ez bar |cable |db |dumbbell )?curl/,{forearms:.8,biceps:.5}],
 [/hammer/,{biceps:.8,forearms:.6}],
 [/curl/,{biceps:1,forearms:.25}],
 [/tricep|push ?down|skull|jm press|kickback|overhead (rope |straight bar |bar |db |dumbbell )?extension|french press/,{triceps:1}],
 [/shrug/,{back:1}],
 [/reverse fl|rear delt|face pull/,{shoulders:1,back:.5}],
 [/lateral|lat raise|side raise|shoulder raise|upright row/,{shoulders:1}],
 [/shoulder press|military|overhead press|ohp|arnold/,{shoulders:1,triceps:.4}],
 [/pull ?down|pull-down|pull ?up|chin ?up/,{lats:1,biceps:.5,back:.3}],
 [/row/,{back:1,lats:.7,biceps:.4,shoulders:.25}],
 [/fly|flye|pec|crossover/,{chest:1,shoulders:.25}],
 [/incline.*(press|bench)/,{chest:1,shoulders:.6,triceps:.4}],
 [/bench|chest press|push ?up|dip/,{chest:1,triceps:.5,shoulders:.4}],
 [/squat|leg press|lunge|hack/,{quads:1,glutes:.6,hamstrings:.2}],
 [/rdl|romanian|stiff|deadlift|good morning/,{hamstrings:1,glutes:.8,back:.4}],
 [/hip thrust|glute|abduct/,{glutes:1}],
 [/crunch|\babs?\b|plank|leg raise|sit ?up|oblique|core|russian/,{core:1}]
];
function muscleOf(name){const n=String(name).toLowerCase(),tg=D&&D.exMuscle&&D.exMuscle[normExName(n)];if(tg)return {[tg]:1};const c=exCat(name);if(c)return c.m;for(const [re,m] of MUSCLE_RULES)if(re.test(n))return m;return null;}
let MH_DAYS=7;
function setMH(n){MH_DAYS=n;refresh();}
function muscleSetsAt(end,days){
  const start=shift(end,-(days-1)),out={};MUSCLES.forEach(m=>out[m.k]=0);
  Object.keys(D.workouts).forEach(d=>{if(d<start||d>end)return;const w=D.workouts[d];if(!w.type||w.type==='rest'||w.type==='missed')return;
    (w.exercises||[]).forEach(e=>{if(e.skipped)return;const m=muscleOf(e.name);if(!m)return;
      const n=(e.sets||[]).filter(s=>s.reps!==''&&!isNaN(+s.reps)&&+s.reps>0).length;if(!n)return;
      Object.entries(m).forEach(([k,f])=>{out[k]+=n*f;});});});
  const sc=7/days;Object.keys(out).forEach(k=>out[k]*=sc);
  return out;
}
function lastTrainedDate(){
  const t=fmt(new Date()),ds=Object.keys(D.workouts).filter(d=>d<=t).sort();
  for(let i=ds.length-1;i>=0;i--){const w=D.workouts[ds[i]];
    if(w&&w.type&&w.type!=='rest'&&w.type!=='missed'&&(w.exercises||[]).some(e=>!e.skipped&&(e.sets||[]).some(x=>x.reps!==''&&+x.reps>0)))return ds[i];}
  return null;
}
function muscleWindow(days){
  const t=fmt(new Date()),s=muscleSetsAt(t,days);
  if(MUSCLES.some(m=>s[m.k]>0))return {end:t,s,live:true};
  const lt=lastTrainedDate();
  if(!lt)return {end:t,s,live:true};
  return {end:lt,s:muscleSetsAt(lt,days),live:false};
}
function muscleSets(days){return muscleWindow(days).s;}
function windowLabel(w){return w&&!w.live?`in the ${MH_DAYS} days to ${nice(w.end).a}`:(MH_DAYS===7?'in the last 7 days':'a week (30-day average)');}
function fmtSets(s){const r=Math.round(s*2)/2;return Number.isInteger(r)?String(r):r.toFixed(1);}
function zoneLabel(s){return s<=0?'not trained':s<10?'under the 10–20 target':s<=20?'in the 10–20 target':'above 20, a lot of volume';}
function muscleTipDefault(){
  const w=muscleWindow(MH_DAYS),ms=w.s,arr=MUSCLES.map(m=>({...m,s:ms[m.k]})).sort((a,b)=>b.s-a.s);
  if(arr[0].s<=0)return `No sets logged yet, so nothing is lit up. Log a session and the muscles you trained light up here.`;
  const pre=w.live?'':`Nothing logged in the last ${MH_DAYS} days, so this shows the ${MH_DAYS} days up to your last session on ${nice(w.end).a}. `;
  const zero=arr.filter(a=>a.s<=0).map(a=>a.n);
  return `${pre}Most work: <b>${arr[0].n}</b>, ${fmtSets(arr[0].s)} sets${MH_DAYS===7?'':' a week'}.${zero.length?` Not trained: ${zero.slice(0,3).join(', ')}${zero.length>3?` and ${zero.length-3} more`:''}.`:''}`;
}
function muscleListHTML(){
  const ms=muscleSets(MH_DAYS);
  return MUSCLES.map(m=>({...m,s:ms[m.k]})).sort((a,b)=>b.s-a.s).map(m=>{const pct=Math.min(100,m.s/20*100);
    return `<div class="mrow ${m.s<=0?'zero':m.s>20?'hi':''}"><span class="mn">${m.n}</span><span class="mb"><i style="width:${pct.toFixed(0)}%"></i><u></u></span><span class="mv">${fmtSets(m.s)}</span></div>`;}).join('');
}

let scoreMode={dailyScore:'bar',gymScore:'bar'};
function chartBox(id){return `<div class="chartwrap" id="${id}w"><div id="${id}" class="scroll"></div></div><div id="${id}-tap" class="taplabel"></div>`;}
function tapShow(id,text){const el=document.getElementById(id);if(el){el.textContent=text;el.classList.add('on');}}
function filterM(pts){return trMonth?pts.filter(x=>x.d&&x.d.startsWith(trMonth)):pts;}
function setTrMonth(y,m){trMonth=`${y}-${String(m).padStart(2,'0')}`;refresh();}
function trAll(){trMonth=null;refresh();}
function overallTrendGood(){
  const ws=Object.keys(D.weight).sort();if(ws.length<2)return'down';
  const first=D.weight[ws[0]],last=D.weight[ws[ws.length-1]];
  return last<first?'down':last>first?'up':'down';
}
function weightSegColor(v0,v1,dir){
  if(dir==='down')return v1<v0?'var(--good)':v1>v0?'var(--bad)':'var(--ok)';
  if(dir==='up')return v1>v0?'var(--good)':v1<v0?'var(--bad)':'var(--ok)';
  return v1<v0?'var(--good)':v1>v0?'var(--bad)':'var(--ok)';
}
function upGood(v0,v1){return v1>v0?'var(--good)':v1<v0?'var(--bad)':'var(--ok)';}
function weeklyAgg(pts){
  const weeks={};
  pts.forEach(({d,v})=>{
    const dt=new Date(d+'T00:00:00'),onejan=new Date(dt.getFullYear(),0,1);
    const wk=Math.ceil((((dt-onejan)/86400000)+onejan.getDay()+1)/7);
    const key=dt.getFullYear()+'-W'+String(wk).padStart(2,'0');
    (weeks[key]=weeks[key]||[]).push(v);
  });
  return Object.keys(weeks).sort().map(k=>({d:k,v:Math.round(weeks[k].reduce((a,b)=>a+b,0)/weeks[k].length)}));
}
let chartGran='daily';
function toggleGran(){chartGran=chartGran==='daily'?'weekly':'daily';const b=document.getElementById('gran-mb');if(b)b.textContent=chartGran==='daily'?'weekly':'daily';charts();}
function charts(){
  if(ANIM)setTimeout(()=>document.querySelectorAll('#v .chartwrap').forEach(el=>el.classList.add('reveal')),0);
  const H=D.health||{};
  const mg=D.macroGoals||{};
  const agg=p=>chartGran==='weekly'?weeklyAgg(p):p;
  const gb=document.getElementById('gran-mb');if(gb)gb.textContent=chartGran==='daily'?'weekly':'daily';
  const sd=agg(filterM(Object.entries(allSteps()).map(([d,v])=>({d,v}))));
  barsVal('cs',sd,mg.steps?(v=>v>=mg.steps?'var(--good)':'var(--bad)'):null,'');
  const sm=Object.entries(H.stepsMonthly||{}).map(([d,v])=>({d:d+'-01',v}));
  barsVal('csm',sm,mg.steps?(v=>v>=mg.steps?'var(--good)':'var(--bad)'):null,'');
  const nu=filterM(Object.entries(allNutrition()).map(([d,v])=>({d,v})));
  const under=(v,goal)=>v<=goal?'var(--good)':'var(--bad)';
  const atLeast=(v,goal)=>v>=goal*0.9?'var(--good)':'var(--bad)';
  barsVal('cn',agg(nu.map(x=>({d:x.d,v:x.v[0]}))),mg.cal?(v=>under(v,mg.cal)):null,'kcal');
  barsVal('cp',agg(nu.map(x=>({d:x.d,v:x.v[1]}))),mg.protein?(v=>atLeast(v,mg.protein)):null,'g');
  barsVal('ccarb',agg(nu.map(x=>({d:x.d,v:x.v[2]||0}))),mg.carb?(v=>atLeast(v,mg.carb)):null,'g');
  barsVal('cfat',agg(nu.map(x=>({d:x.d,v:x.v[3]||0}))),mg.fat?(v=>atLeast(v,mg.fat)):null,'g');
  const wdir=goalDir();
  const WW=brWin('weight'),wp=Object.entries(D.weight).map(([d,v])=>({d,v})).filter(x=>!isNaN(x.v)&&x.d>=WW.from&&x.d<=WW.to).sort((a,b)=>a.d.localeCompare(b.d));
  const cwEl=document.getElementById('cw');if(cwEl)cwEl.innerHTML=wp.length?(wdir?svgLineSeg(wp,'kg',(a,b)=>weightSegColor(a,b,wdir),'cw'):svgLine(wp,'kg','var(--acc)')):emptyState('chart','No weigh-ins in this range','Log one from Today. It stays private.','Log a weigh-in',"openLog('weight')",'#C3CBD8')+'<div hidden>No weight logged this month</div>';
  renderScore('dailyScore');renderScore('gymScore');
  if(LAST_EX)exChart(LAST_EX);
  const hk=Object.keys(D.hygiene).sort().slice(-62);
  const h1El=document.getElementById('h1'),h2El=document.getElementById('h2');
  if(h1El)h1El.innerHTML=hk.map(d=>`<div class="hd2 ${D.hygiene[d].shampoo?'on':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';
  if(h2El)h2El.innerHTML=hk.map(d=>`<div class="hd2 ${D.hygiene[d].conditioner?'on':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';
  const gk=Object.keys(D.habits).sort();
  const hgEl=document.getElementById('hg');
  if(hgEl)hgEl.innerHTML=gk.map(d=>`<div class="hd2 ${D.habits[d].gym==='y'?'on':D.habits[d].gym==='p'?'p':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';}
function renderScore(k){
  const id=k==='dailyScore'?'cd':'cg',btn=document.getElementById(k+'-mb'),el=document.getElementById(id);
  if(!el)return;
  if(btn)btn.textContent=scoreMode[k]==='bar'?'line':'bar';
  if(scoreMode[k]==='bar'){const fo={};Object.keys(D[k]).filter(d=>!trMonth||d.startsWith(trMonth)).forEach(d=>fo[d]=D[k][d]);bars(id,fo);}
  else{const p=filterM(Object.entries(D[k]).map(([d,v])=>({d,v:v.score})).filter(x=>x.v!=null).sort((a,b)=>a.d.localeCompare(b.d)));
   el.innerHTML=p.length?svgLineSeg(p,'',(a,b)=>tc(tier(b)),id):'<div class="hint">No scores logged yet</div>';}
}
function toggleScoreMode(k){scoreMode[k]=scoreMode[k]==='bar'?'line':'bar';renderScore(k);}
function exChart(n){const el=document.getElementById('ce'),tp=document.getElementById('ce-tap');if(!el)return;if(!n){el.innerHTML='';if(tp)tp.textContent='';return;}
 let p=[];Object.keys(D.workouts).sort().forEach(d=>{const e=(D.workouts[d].exercises||[]).find(x=>x.name===n);
  if(!e||e.skipped)return;const ws=e.sets.map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
  if(ws.length)p.push({d,v:Math.max(...ws)});});
 p=filterM(p);
 el.innerHTML=p.length?svgLineSeg(p,'kg',upGood,'ce'):'<div class="hint">No weighted sets logged for this one</div>';
 LAST_EX=n;}
let LAST_EX='';
function line(id,p,u,c){const el=document.getElementById(id);if(!el)return;
 p=p.filter(x=>x.v!=null&&!isNaN(x.v)).sort((a,b)=>a.d.localeCompare(b.d));
 el.innerHTML=p.length?svgLine(p,u,c):'<div class="hint">No data yet</div>';}
let _gid=0;
function svgFit(W,H){return W>380?`width:${W}px;height:${H}px;display:block`:`width:100%;max-width:${W}px;height:auto;display:block`;}
function svgLine(p,u,c){
  if(u==='kg'||u===' kg'){p=p.map(x=>Object.assign({},x,{v:Math.round(toU(x.v)*10)/10}));u=u.replace('kg',U());}
 const gid="g"+(++_gid);
 const W=Math.max(360,p.length*24),H=190,L=54,R=30,T=26,B=38;
 const vs=p.map(x=>x.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=(mx-mn)||1;
 const X=i=>L+(i/Math.max(p.length-1,1))*(W-L-R),Y=v=>T+(1-(v-mn)/rg)*(H-T-B);
 const d=p.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(x.v).toFixed(1)).join(' ');
 const ar=d+` L${X(p.length-1).toFixed(1)},${H-B} L${X(0).toFixed(1)},${H-B} Z`;
 const ev=Math.max(1,Math.ceil(p.length/10));
 const dot=p.length>120?0:2.8;
 return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
  <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c}" stop-opacity=".25"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
  <text x="3" y="${T+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mx}</text>
  <text x="3" y="${H-B+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mn}</text>
  <line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="var(--line2)"/>
  <path d="${ar}" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
  ${p.map((x,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${dot}" fill="${c}"><title>${x.d}: ${x.v}${u}</title></circle>`).join('')}
  ${p.map((x,i)=>(i%ev===0||i===p.length-1)?`<text x="${X(i).toFixed(1)}" y="${H-14}" font-size="10.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${xLab(x.d)}</text>`:'').join('')}</svg>`;}
function svgLineSeg(p,u,colorFn,tapId){
  if(u==='kg'||u===' kg'){p=p.map(x=>Object.assign({},x,{v:Math.round(toU(x.v)*10)/10}));u=u.replace('kg',U());}
 const W=Math.max(360,p.length*24),H=190,L=54,R=30,T=26,B=38;
 const vs=p.map(x=>x.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=(mx-mn)||1;
 const X=i=>L+(i/Math.max(p.length-1,1))*(W-L-R),Y=v=>T+(1-(v-mn)/rg)*(H-T-B);
 const dotR=p.length>120?0:3.2;
 const segs=p.slice(1).map((x,i)=>{const p0=p[i],col=colorFn(p0.v,x.v);
   return `<line x1="${X(i).toFixed(1)}" y1="${Y(p0.v).toFixed(1)}" x2="${X(i+1).toFixed(1)}" y2="${Y(x.v).toFixed(1)}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>`;}).join('');
 const dots=p.map((x,i)=>{const col=i>0?colorFn(p[i-1].v,x.v):'var(--acc)';
   const safeD=String(x.d).replace(/'/g,'');
   const label=`${safeD}: ${x.v}${u}`;
   const onclk=tapId?` onclick="tapShow('${tapId}-tap','${label}')" style="cursor:pointer;"`:'';
   return `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="9" fill="transparent"${onclk}></circle>
    ${dotR?`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${dotR}" fill="${col}" style="pointer-events:none;"></circle>`:''}`;
 }).join('');
 const ev=Math.max(1,Math.ceil(p.length/10));
 return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
  <text x="3" y="${T+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mx}</text>
  <text x="3" y="${H-B+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mn}</text>
  <line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="var(--line2)"/>
  ${segs}${dots}
  ${p.map((x,i)=>(i%ev===0||i===p.length-1)?`<text x="${X(i).toFixed(1)}" y="${H-14}" font-size="10.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${xLab(x.d)}</text>`:'').join('')}
  <g transform="translate(${W-118},4)"><rect width="9" height="9" y="0" rx="2" fill="var(--good)"/><text x="13" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">up</text>
  <rect width="9" height="9" x="30" y="0" rx="2" fill="var(--ok)"/><text x="43" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">same</text>
  <rect width="9" height="9" x="72" y="0" rx="2" fill="var(--bad)"/><text x="85" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">down</text></g></svg>`;}
function barsVal(id,pts,colorFn,unit){
  const el=document.getElementById(id);
  if(!el)return;
  pts=pts.filter(x=>x.v!=null&&!isNaN(x.v)&&x.v>0).sort((a,b)=>a.d.localeCompare(b.d));
  if(!pts.length){el.innerHTML='<div class="hint">No data yet</div>';return;}
  let bw=pts.length>60?5:pts.length>25?11:20,gp=pts.length>60?2:pts.length>25?4:7,W=pts.length*(bw+gp)+16;const H=170,B=36,T=22;
  /* few points: spread them over the full width instead of a short chart in the corner */
  if(W<360){const st=(360-16)/pts.length;bw=Math.min(30,st*.68);gp=st-bw;W=360;}
  const mx=Math.max(...pts.map(x=>x.v))*1.08;
  const tapId=id+'-tap';
  /* short labels: day number inside one month, "Jan 26" for monthly series; thin them so they never touch */
  const oneMonth=pts.every(x=>x.d.slice(0,7)===pts[0].d.slice(0,7)),monthly=pts.length>1&&pts.every(x=>/^\d{4}-\d{2}-01$/.test(x.d));
  const labs=pts.map(x=>/^\d{4}-W\d+$/.test(x.d)?x.d.slice(5):monthly?MON[+x.d.slice(5,7)-1]+' '+x.d.slice(2,4):oneMonth?String(+x.d.slice(8)):(+x.d.slice(8))+' '+MON[+x.d.slice(5,7)-1]);
  const lw=Math.max(...labs.map(l=>l.length))*5.6+8,ev=Math.max(1,Math.ceil(lw/(bw+gp)));
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
   <text x="4" y="${T-6}" font-size="13" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${Math.round(mx).toLocaleString()}</text>`+pts.map((x,i)=>{
    const h=(x.v/mx)*(H-B-T),xx=8+i*(bw+gp),col=colorFn?colorFn(x.v):'var(--acc)';
    const last=i===pts.length-1,show=i%ev===0||(last&&i%ev>=Math.ceil(ev/2));
    return `<rect x="${xx}" y="${H-B-Math.max(h,4)}" width="${bw}" height="${Math.max(h,4)}" rx="3" fill="${col}" style="cursor:pointer;" onclick="tapShow('${tapId}','${x.d}: ${Math.round(x.v).toLocaleString()}${unit||''}')"></rect>
     ${show?`<text x="${xx+bw/2}" y="${H-14}" font-size="9.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${labs[i]}</text>`:''}`;
  }).join('')+'</svg>';
}
function bars(id,o){const el=document.getElementById(id);if(!el)return;const ks=Object.keys(o).sort();
 if(!ks.length){el.innerHTML='<div class="hint">No scores logged yet</div>';return;}
 const bw=18,gp=6,H=160,B=34,T=10,W=ks.length*(bw+gp)+12;
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">`+ks.map((d,i)=>{
  const s=o[d].score||0,h=(s/100)*(H-B-T-8),x=6+i*(bw+gp);
  return `<rect x="${x}" y="${H-B-h}" width="${bw}" height="${h}" rx="4" fill="${tc(tier(s))}" style="cursor:pointer;" onclick="tapShow('${id}-tap','${d}: ${s}/100${o[d].notes?' — '+o[d].notes.replace(/'/g,'').slice(0,40):''}')"><title>${d}: ${s}${o[d].notes?' — '+o[d].notes:''}</title></rect>
   <text x="${x+bw/2}" y="${H-16}" font-size="9.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${+d.slice(8)}</text>
   ${(+d.slice(8)===1||i===0)?`<text x="${x+bw/2}" y="${H-4}" font-size="9" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${MON[+d.slice(5,7)-1]}</text>`:''}`;}).join('')+'</svg>';}
function volChart(t){const el=document.getElementById('cv'),tp=document.getElementById('cv-tap');
  if(!el)return;
  LAST_VOL=t;
  if(!t){el.innerHTML='';if(tp)tp.textContent='';return;}
  const p=volumeByType(t);
  el.innerHTML=p.length?svgLineSeg(p,'kg',upGood,'cv'):'<div class="hint">No volume data for this type yet</div>';
  if(tp)tp.textContent='';
}
let LAST_VOL='';
function xLab(d){return trMonth&&/^\d{4}-\d{2}-\d{2}$/.test(d)?(+d.slice(8))+' '+MON[+d.slice(5,7)-1]:d.slice(2,7);}

function pbCards(){
  const hist={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;let top=0,reps='';
    (e.sets||[]).forEach(s=>{const w=+s.weight;if(s.weight!==''&&!isNaN(w)&&!s.unsure&&w>top){top=w;reps=s.reps;}});
    if(top>0)(hist[e.name]=hist[e.name]||[]).push({d,top,reps});});});
  const out=[],today=fmt(new Date());
  Object.entries(hist).forEach(([name,arr])=>{if(arr.length<2)return;let best=arr[0];arr.forEach(x=>{if(x.top>best.top)best=x;});
    out.push({name,best,first:arr[0],n:arr.length,arr,recent:daysBetween(best.d,today)<=30,big3:bigOf(name)?1:0});});
  out.sort((a,b)=>(b.big3-a.big3)||b.best.d.localeCompare(a.best.d));
  return out.slice(0,10);
}
function wireHolo(){
  const row=document.getElementById('pbrow');if(!row)return;
  const upd=()=>{const rb=row.getBoundingClientRect();if(!rb.width)return;const cx=rb.left+rb.width/2;
    row.querySelectorAll('.holo').forEach(h=>{if(h._hover)return;const b=h.getBoundingClientRect();
      const o=Math.max(-1,Math.min(1,((b.left+b.width/2)-cx)/(rb.width*0.55))),s=h.style;
      s.setProperty('--ry',(-o*26).toFixed(2)+'deg');s.setProperty('--rx','0deg');s.setProperty('--fx',(50+o*45).toFixed(1)+'%');
      s.setProperty('--gx',(50-o*50).toFixed(1)+'%');s.setProperty('--gy','18%');s.setProperty('--sc',(1-Math.abs(o)*0.07).toFixed(3));});};
  if(!row._wired){row._wired=true;
    row.addEventListener('scroll',()=>{if(!row._raf)row._raf=requestAnimationFrame(()=>{row._raf=0;upd();});},{passive:true});
    row.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const h=e.target.closest('.holo');if(!h)return;h._hover=true;
      const b=h.getBoundingClientRect(),px=(e.clientX-b.left)/b.width,py=(e.clientY-b.top)/b.height,s=h.style;
      s.setProperty('--rx',((0.5-py)*18).toFixed(2)+'deg');s.setProperty('--ry',((px-0.5)*24).toFixed(2)+'deg');
      s.setProperty('--gx',(px*100).toFixed(1)+'%');s.setProperty('--gy',(py*100).toFixed(1)+'%');s.setProperty('--fx',(px*100).toFixed(1)+'%');s.setProperty('--sc','1.02');});
    row.addEventListener('pointerout',e=>{const h=e.target.closest('.holo');if(h&&!h.contains(e.relatedTarget)){h._hover=false;upd();}});
  }
  upd();
}

const IC={
 left:'<path d="M15 5l-7 7 7 7"/>',
 right:'<path d="M9 5l7 7-7 7"/>',
 chev:'<path d="M6 9l6 6 6-6"/>',
 day:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.6M9.5 2.8h5M12 2.8V6M18.6 6.6l1.4-1.4"/>',
 goal:'<path d="M5 21V3.5"/><path d="M5 4h12.5l-2.5 4.25 2.5 4.25H5"/>',
 calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 trends:'<path d="M4 19.5h16"/><path d="M5 15.5l4.5-4.5 3.5 3.5 6-7"/><path d="M15.5 7.5H19V11"/>',
 journal:'<path d="M6.5 3.5H18a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 18V6a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M8.5 8h6.5M8.5 11.5h4.5"/>',
 cube:'<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z"/><path d="M12 12l8-4.6M12 12v9.2M12 12L4 7.4"/>',
 trash:'<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.9 12.2a1 1 0 0 0 1 .8h7.2a1 1 0 0 0 1-.8L17.5 7M9.5 7V4.5h5V7"/>',
 edit:'<path d="M4 20h4.2L19.4 8.8a1.6 1.6 0 0 0 0-2.3l-1.9-1.9a1.6 1.6 0 0 0-2.3 0L4 15.8z"/><path d="M13.5 6.5l4 4"/>',
 star:'<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',starfill:'<path fill="currentColor" d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 plates:'<path d="M2.5 12h19"/><rect x="5" y="6.5" width="3.2" height="11" rx="1"/><rect x="15.8" y="6.5" width="3.2" height="11" rx="1"/><path d="M9.6 9v6M14.4 9v6"/>',
 x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 flame:'<path d="M12 21c3.9 0 6.8-2.6 6.8-6.6 0-3.4-2.3-5.8-4-8.1-.6 1.9-1.5 3-2.6 3.6.1-2.9-1.4-5.4-3.4-6.5.2 2.6-1 4.4-2.2 6.1C5.6 11 5.2 12.6 5.2 14.4 5.2 18.4 8.1 21 12 21z"/>',
 cap:'<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6v4.1c0 1.4 2.5 2.6 5.5 2.6s5.5-1.2 5.5-2.6v-4.1"/>',
 up:'<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
 down:'<path d="M4 7l6 6 4-4 6 7"/><path d="M15 16h5v-5"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
 barbell:'<path d="M2.5 12h19"/><path d="M5.5 8v8M8 6.5v11M16 6.5v11M18.5 8v8"/>',
 scale:'<path d="M5 20h14l-1.6-11H6.6z"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0"/>'
};
function ic(n,cls){const f=n==='starf';return `<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" fill="${f?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[f?'star':n]||''}</svg>`;}
let TOAST_T=null;
function toast(title,sub,kind){
  const el=document.getElementById('toast');if(!el)return;
  el.className='toast'+(kind?' '+kind:'');
  el.innerHTML=`<b>${esc(title)}</b>${sub?`<span>${esc(sub)}</span>`:''}`;
  el.hidden=false;void el.offsetWidth;el.classList.add('in');
  clearTimeout(TOAST_T);TOAST_T=setTimeout(()=>{el.classList.remove('in');setTimeout(()=>{el.hidden=true;},350);},3400);
}
function burst(){
  if(REDUCED)return;
  const c=document.createElement('canvas');c.className='fx';document.body.appendChild(c);
  const dpr=Math.min(2,window.devicePixelRatio||1),W=window.innerWidth,H=window.innerHeight;
  c.width=W*dpr;c.height=H*dpr;const g=c.getContext('2d');if(!g){c.remove();return;}g.scale(dpr,dpr);
  const cols=['#FF8000','#FFAE5E','#A45CFF','#FFFFFF','#5BC8FF'],ps=[],ox=W/2,oy=H*0.4;
  for(let k=0;k<96;k++){const a=Math.random()*Math.PI*2,sp=4+Math.random()*9;ps.push({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-4,r:2+Math.random()*3.5,c:cols[k%cols.length],rot:Math.random()*6,vr:(Math.random()-.5)*.4,life:1,sh:k%3});}
  const t0=performance.now();let lt=t0;
  const f=t=>{const dt=Math.min(32,t-lt)/16.7;lt=t;g.clearRect(0,0,W,H);let alive=false;
    ps.forEach(p=>{p.vy+=0.28*dt;p.vx*=0.985;p.vy*=0.985;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.life-=0.011*dt;
      if(p.life>0&&p.y<H+20){alive=true;g.save();g.globalAlpha=Math.max(0,p.life);g.translate(p.x,p.y);g.rotate(p.rot);g.fillStyle=p.c;
        if(p.sh===0)g.fillRect(-p.r,-p.r*.45,p.r*2,p.r*.9);else{g.beginPath();g.arc(0,0,p.r*.7,0,Math.PI*2);g.fill();}g.restore();}});
    if(alive&&t-t0<2600)requestAnimationFrame(f);else c.remove();};
  requestAnimationFrame(f);
}
function animateCounts(root){
  root.querySelectorAll('.sb .n,.holo-num,.ring .rv b,.rnum').forEach(el=>{
    const tn=[...el.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.nodeValue));if(!tn)return;
    const m=tn.nodeValue.match(/^(\s*[+\-]?)([\d,]*\.?\d+)([\s\S]*)$/);if(!m)return;
    const raw=m[2].replace(/,/g,''),target=parseFloat(raw);if(!isFinite(target)||target===0)return;
    const dec=(raw.split('.')[1]||'').length,comma=m[2].indexOf(',')>-1,final=tn.nodeValue;
    const out=v=>m[1]+(comma?v.toLocaleString('en-GB',{minimumFractionDigits:dec,maximumFractionDigits:dec}):v.toFixed(dec))+m[3];
    const t0=performance.now(),dur=800;
    tn.nodeValue=out(0);
    const step=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);if(p>=1){tn.nodeValue=final;return;}tn.nodeValue=out(target*e);requestAnimationFrame(step);};
    requestAnimationFrame(step);
  });
}

/* ==== 04-engine.js ==== */
/* =====================================================================
   Logic engine: preferences, weeks, readiness, set targets, smart rest,
   pain flags, swaps, split rotation, forecasts, strength rank, reviews.
   Pure functions over D unless named set... or toggle...
   ===================================================================== */

/* ---------- preferences ---------- */
const PREF_DEFAULTS={name:'',weeklyTarget:4,examMode:'auto',hideWeight:true,restSound:true,keepAwake:true,weightHome:false,macroAsked:false};
function P(){return Object.assign({},PREF_DEFAULTS,D.prefs||{});}
function setPref(k,v){D.prefs=Object.assign({},D.prefs||{},{[k]:v});save();refresh();}

/* ---------- dates & weeks (weeks run Monday to Sunday) ---------- */
function todayStr(){return fmt(new Date());}
function weekStart(d){const dt=new Date(d+'T00:00:00');dt.setDate(dt.getDate()-((dt.getDay()+6)%7));return fmt(dt);}
function weekDays(ws){return [0,1,2,3,4,5,6].map(i=>shift(ws,i));}
function weekLabel(ws){const we=shift(ws,6);return ws.slice(5,7)===we.slice(5,7)?`${+ws.slice(8)}–${nice(we).a}`:`${nice(ws).a} – ${nice(we).a}`;}
function longDate(d){const dt=new Date(d+'T00:00:00');return dt.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});}
function partOfMonth(d){const n=+d.slice(8);const m=MONF[+d.slice(5,7)-1];return (n<=10?'early ':n<=20?'mid-':'late ')+m;}

/* ---------- sessions ---------- */
function isTrainingType(t){return !!t&&t!=='rest'&&t!=='missed';}
function isDone(s){return !!(s&&!s.skip&&s.reps!==''&&s.reps!=null&&!isNaN(+s.reps)&&+s.reps>0);}
function setClosed(s){return !!(s&&(s.skip||isDone(s)));}
function doneSets(e){return (e&&e.sets||[]).filter(isDone);}
function sessionHasWork(d){const w=D.workouts[d];return !!(w&&isTrainingType(w.type)&&(w.exercises||[]).some(e=>!e.skipped&&doneSets(e).length));}
function lastSessionBefore(d){const ds=Object.keys(D.workouts).filter(x=>x<d&&sessionHasWork(x)).sort();return ds.length?ds[ds.length-1]:null;}
function sessionStats(d){
  const w=D.workouts[d];let sets=0,total=0,vol=0;
  if(w&&w.exercises)w.exercises.forEach(e=>{if(e.skipped)return;total+=(e.sets||[]).length;doneSets(e).forEach(s=>{sets++;const wt=+s.weight;if(s.weight!==''&&!isNaN(wt))vol+=wt*(+s.reps);});});
  return {sets,total,vol:Math.round(vol)};
}
/* T2.4: three kinds of PR, each named where it shows. Total weight moved is never a PR.
   heavy = heaviest weight at any reps; reps = more reps at a weight done before; e1 = best estimated max (Epley). */
const PR_LAB={heavy:'Heaviest weight',reps:'Rep PR',e1:'Best estimated max'},PR_SHORT={heavy:'Heaviest',reps:'Rep PR',e1:'Best max'};
function prSets(e){return doneSets(e).filter(s=>!s.unsure&&s.weight!==''&&s.weight!=null&&!isNaN(+s.weight)&&+s.weight>0);}
function prTimeline(name){return memo('prt:'+name,()=>{const out={},repsAt={};let heavy=0,e1b=0,seen=false;
  Object.keys(D.workouts).filter(d=>DATE_RE.test(d)).sort().forEach(d=>{const sets=[];(D.workouts[d].exercises||[]).forEach(e=>{if(!e.skipped&&e.name===name)sets.push(...prSets(e));});if(!sets.length)return;
    let best=null;
    if(seen)sets.forEach(x=>{const wt=+x.weight,r=+x.reps,em=e1rm(wt,r),t=[];if(wt>heavy)t.push('heavy');if(em>e1b+0.05)t.push('e1');if(repsAt[wt]!=null&&r>repsAt[wt])t.push('reps');
      if(t.length){const rank=t.includes('heavy')?3:t.includes('e1')?2:1;if(!best||rank>best.rank||(rank===best.rank&&em>best.e1))best={exercise:name,weight:wt,reps:r,e1:em,types:t,rank,prev:heavy,prevE1:e1b,prevReps:repsAt[wt]||0,d};}});
    sets.forEach(x=>{const wt=+x.weight,r=+x.reps;heavy=Math.max(heavy,wt);e1b=Math.max(e1b,e1rm(wt,r));repsAt[wt]=Math.max(repsAt[wt]||0,r);});seen=true;
    if(best){best.type=best.rank===3?'heavy':best.rank===2?'e1':'reps';best.label=PR_LAB[best.type];out[d]=best;}});
  return out;});}
function bestsBefore(name,d){return memo('bb:'+name+':'+d,()=>{const r={heavy:0,e1:0,repsAt:{},any:false};Object.keys(D.workouts).forEach(x=>{if(x>=d||!DATE_RE.test(x))return;
  (D.workouts[x].exercises||[]).forEach(e=>{if(e.skipped||e.name!==name)return;prSets(e).forEach(s=>{const wt=+s.weight,rp=+s.reps;r.any=true;r.heavy=Math.max(r.heavy,wt);r.e1=Math.max(r.e1,e1rm(wt,rp));r.repsAt[wt]=Math.max(r.repsAt[wt]||0,rp);});});});return r;});}
/* which PR types one set is, against days before this one */
function setPRTypes(name,s,d){if(!isDone(s)||s.unsure||s.weight===''||isNaN(+s.weight)||!(+s.weight>0))return [];const b=bestsBefore(name,d||cur);if(!b.any)return [];
  const wt=+s.weight,r=+s.reps,t=[];if(wt>b.heavy)t.push('heavy');if(e1rm(wt,r)>b.e1+0.05)t.push('e1');if(b.repsAt[wt]!=null&&r>b.repsAt[wt])t.push('reps');return t;}
function sessionPBs(d){const w=D.workouts[d],out=[];if(!w||!w.exercises)return out;const names=[...new Set(w.exercises.filter(e=>!e.skipped).map(e=>e.name))];
  names.forEach(n=>{const p=prTimeline(n)[d];if(p)out.push(p);});return out;}

/* ---------- exam-aware mode (exam deadlines) ---------- */
/* an exam in your own deadlines list within the next 7 days counts as an exam week too */
function examDeadlineNear(d){return (D.deadlines||[]).filter(x=>x.kind==='exam'&&x.date>=d&&daysBetween(d,x.date)<=7).sort((a,b)=>a.date.localeCompare(b.date))[0]||null;}
function examPeriodFor(d){const p=termFor(d);if(p&&(p.kind==='exam'||p.kind==='study'))return p;const x=examDeadlineNear(d);
  return x?{kind:'exam',label:`${x.title||'Exam'} ${x.date===d?'today':'in '+plural(daysBetween(d,x.date),'day')}`,from:shift(x.date,-7),to:x.date,deadline:true}:null;}
function inExamMode(d){return P().examMode!=='off'&&!!examPeriodFor(d);}
function nextExamPeriod(d){return TERM_PERIODS.filter(p=>p.kind==='exam'&&p.from>d).sort((a,b)=>a.from.localeCompare(b.from))[0]||null;}

/* ---------- weekly target and forgiving streak ---------- */
/* sick days shrink the week's target in proportion; rest days only cap it at the days left to train.
   Sessions count on the date they happened, including quick-logged ones and ones filled in later. */
function weekTarget(ws){let t=P().weeklyTarget||4;if(weekDays(ws).some(inExamMode))t=Math.min(t,2);
  let sick=0,rest=0;weekDays(ws).forEach(d=>{if(dayTrained(d))return;const o=dayOff(d);if(o==='sick')sick++;else if(o==='rest')rest++;});
  if(sick)t=Math.min(t,Math.round(t*(7-sick)/7));return Math.max(0,Math.min(t,7-sick-rest));}
function weekSessions(ws){const t=todayStr();return weekDays(ws).filter(d=>d<=t&&dayTrained(d)).length;}
function weekOff(ws){return weekPaused(ws)||weekTarget(ws)===0;}
function weekPaused(ws){return (D.pausedWeeks||[]).includes(ws);}
function togglePauseWeek(ws){D.pausedWeeks=D.pausedWeeks||[];const i=D.pausedWeeks.indexOf(ws);if(i>-1)D.pausedWeeks.splice(i,1);else D.pausedWeeks.push(ws);save();refresh();}
function weekStreak(){
  const t=todayStr();let ws=weekStart(t),n=0;
  if(!weekOff(ws)&&weekSessions(ws)>=weekTarget(ws))n++;
  ws=shift(ws,-7);
  /* grace: on Monday, last week can still be filled in, so a short week does not end the run yet */
  if(t===weekStart(t)&&!weekOff(ws)&&weekSessions(ws)<weekTarget(ws))ws=shift(ws,-7);
  for(let i=0;i<300;i++){
    if(weekOff(ws)){ws=shift(ws,-7);continue;}
    if(weekSessions(ws)>=weekTarget(ws)){n++;ws=shift(ws,-7);}else break;
  }
  return n;
}
function bestWeekStreak(){
  const ds=Object.keys(D.workouts).filter(sessionHasWork).sort();if(!ds.length)return 0;
  let ws=weekStart(ds[0]),end=weekStart(todayStr()),run=0,best=0;
  while(ws<=end){if(weekOff(ws)){ws=shift(ws,7);continue;}
    if(weekSessions(ws)>=weekTarget(ws)){run++;best=Math.max(best,run);}else if(ws<end)run=0;ws=shift(ws,7);}
  return best;
}

/* ---------- daily ticks (creatine) ---------- */
function tickOn(k,d){return !!(((D.ticks||{})[d||cur])||{})[k];}
function toggleTick(k){D.ticks=D.ticks||{};const t=D.ticks[cur]=D.ticks[cur]||{};if(t[k])delete t[k];else t[k]=true;if(!Object.keys(t).length)delete D.ticks[cur];save();refresh();}
function tickStreak(k){return dayStreak(d=>tickOn(k,d));}

/* ---------- readiness ---------- */
/* how steady your bed time has been over the last week (needs bed times from the sleep sheet on 3+ nights) */
function sleepConsistency(d){d=d||todayStr();const ts=[];for(let i=0;i<7;i++){const t=(D.sleepTimes||{})[shift(d,-i)];if(t&&/^\d\d:\d\d$/.test(t.bed||'')){ts.push((+t.bed.slice(0,2)*60+ +t.bed.slice(3)+720)%1440);}}
  if(ts.length<3)return null;const m=ts.reduce((a,b)=>a+b,0)/ts.length,sd=Math.sqrt(ts.reduce((a,b)=>a+(b-m)*(b-m),0)/ts.length);
  const avg=Math.round(m+720)%1440;return {n:ts.length,sd:Math.round(sd),score:Math.round(Math.max(40,Math.min(100,100-(sd-30)/90*60))),avg:`${String(Math.floor(avg/60)).padStart(2,'0')}:${String(avg%60).padStart(2,'0')}`};}
function fmtH(h){const t=Math.round(h*60),H=Math.floor(t/60),M=t%60;return M?`${H}h ${M}m`:`${H}h`;}
/* readiness was removed in T2.0: targets now come from last performance only */

/* ---------- exercise knowledge ---------- */
function exKind(name){const n=String(name).toLowerCase();
  if(/jm press|tricep|press ?down|extension|curl|raise|fly|flye|pec deck|lateral|kickback|shrug|crunch/.test(n))return 'iso';
  if(/bench|press|row|pull ?down|pull-?up|chin|squat|leg press|rdl|stiff|deadlift|hack|dip|military|lunge|thrust/.test(n))return 'compound';
  return 'iso';}
function incFor(name,w){if(isLb())return (w>=80?10:5)/LB_PER_KG;const n=String(name).toLowerCase();
  if(/dumbbell|\bdb\b|hammer|lateral|shrug|seated lateral/.test(n))return 2;
  if(/barbell|bench|squat|rdl|stiff|deadlift|bent over|ez bar|military|skull|jm press|preacher|reverse curl/.test(n))return 2.5;
  return w>=80?5:2.5;}
function roundTo(v,step){return Math.round(v/step)*step;}
function exHistory(name,beforeDate,n){
  const out=[],ds=Object.keys(D.workouts).filter(d=>d<beforeDate).sort().reverse();
  for(const d of ds){const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped&&doneSets(x).length);
    if(e){out.push({d,e});if(out.length>=n)break;}}
  return out;
}
/* the rep range you chose in your plan: today's day first, then any other day that has the lift */
const REP_RANGES=[[3,5],[4,6],[6,8],[8,12],[10,15],[15,20]];
function repsOf(e){return e&&+e.lo>0&&+e.hi>=+e.lo?[+e.lo,+e.hi]:null;}
function repsTxt(e){const r=repsOf(e);return r?(r[0]===r[1]?String(r[0]):r[0]+'–'+r[1]):'';}
function setsTxt(e){const r=repsTxt(e);return r?`${+e.sets||1} × ${r}`:plural(+e.sets||1,'set');}
function planRange(name){const w=D.workouts[cur],own=w&&planDay(w.type),L=(own?[own]:[]).concat(planDays().filter(p=>p!==own));
  for(const p of L){const r=repsOf((p.ex||[]).find(e=>e&&e.name===name));if(r)return r;}return null;}
function personalRange(name){const pr=planRange(name);if(pr)return pr;
  const reps=[];exHistory(name,cur,6).forEach(h=>doneSets(h.e).forEach(s=>reps.push(+s.reps)));
  if(!reps.length)return exKind(name)==='compound'?[5,8]:[6,10];
  reps.sort((a,b)=>a-b);const med=reps[Math.floor(reps.length/2)];
  return [Math.max(3,Math.round(med)-1),Math.max(4,Math.round(med)+2)];
}

/* ---------- set targets (double progression, mode-aware) ---------- */
const MODE_COPY={push:'Ready to push',normal:'Normal day',easy:'Steady day: holding weights',maintain:'Exam mode: holding strength',ret:'Easing back in',deload:'Deload week: lighter on purpose'};
/* ---------- deload: a planned lighter week ---------- */
function isDeload(ws){return (D.deload||[]).includes(ws);}
function setDeload(ws,on){D.deload=(D.deload||[]).filter(x=>x!==ws);if(on)D.deload.push(ws);else{D.deloadNo=(D.deloadNo||[]).filter(x=>x!==ws);D.deloadNo.push(ws);}save();refresh();if(on)toast('Lighter week set','Targets drop to about 90% until Sunday.');}
function hardWeeksRun(){let ws=shift(weekStart(todayStr()),-7),n=0;while(n<12&&!isDeload(ws)&&weekSessions(ws)>=Math.max(3,(P().weeklyTarget||4)-1)){n++;ws=shift(ws,-7);}return n;}
function deloadSuggest(){const t=todayStr(),ws=weekStart(t);if(isDeload(ws)||(D.deloadNo||[]).includes(ws)||inExamMode(t))return null;
  const last=lastSessionBefore(shift(t,1));if(!last||daysBetween(last,t)>10)return null;
  const run=hardWeeksRun(),st=stalledExercises();
  if(run>=5)return {why:`${run} hard weeks in a row`,sub:'A planned lighter week lets the work sink in. Most people come back stronger.'};
  if(st.length>=3)return {why:`${st.length} lifts stuck at the same weight`,sub:`${st.slice(0,3).map(x=>x.name).join(', ')}. A lighter week often breaks a plateau.`};
  return null;}
function sessionMode(d){const last=lastSessionBefore(d);if(last&&daysBetween(last,d)>21)return 'ret';if(isDeload(weekStart(d)))return 'deload';if(inExamMode(d))return 'maintain';return 'normal';}
function targetsFor(name,nSets,mode,onDate){
  const date=onDate||cur,hist=exHistory(name,date,3);if(!hist.length)return null;
  const last=hist[0],gap=daysBetween(last.d,date),ws=doneSets(last.e);
  const withW=ws.filter(s=>s.weight!==''&&!isNaN(+s.weight));
  const [lo,hi]=personalRange(name),chosen=!!planRange(name);
  const anyFail=ws.some(s=>s.failed),allTop=ws.length>0&&ws.every(s=>+s.reps>=hi&&!s.failed);
  let m=mode;if(gap>21)m='ret';
  let why='';
  const out=[];
  for(let j=0;j<nSets;j++){
    const ref=ws[Math.min(j,ws.length-1)];let w=ref.weight===''?'':+ref.weight,r=+ref.reps;
    const inc=w===''?0:incFor(name,w);
    if(m==='ret'){if(w!=='')w=Math.max(inc,roundTo(w*0.9,inc));r=Math.max(lo,Math.min(r,hi));why=`Back after ${Math.round(gap/7)} weeks off: 90% to ease in`;}
    else if(m==='deload'){if(w!=='')w=Math.max(inc,roundTo(w*0.9,inc));r=Math.max(lo,Math.min(r,hi)-1);why='Deload week: about 90%, stop with reps in the tank';}
    else if(m==='maintain'||m==='easy'){r=Math.min(r,hi);why=m==='maintain'?'Exam mode: same weights, keep it crisp':'Steady day: same weights as last time';}
    else if(chosen&&w!==''&&(r>hi+2||r<lo-2)){const t=Math.max(inc,roundTo(w*(1+r/30)/(1+lo/30),inc));w=t;r=lo;why=`New rep range, ${lo}–${hi}: weight set to suit`;}
    else if(anyFail){why='Missed a rep last time: same target again';}
    else if(allTop&&w!==''){w=w+inc;r=lo;why=`Hit ${hi} reps last time: +${kg(inc)}${U()}`;}
    else{r=Math.min(hi,r+1);why=withW.length?'Aim for one more rep than last time':'One more rep than last time';}
    out.push({weight:w,reps:r});
  }
  return {sets:out,why,last:last.d,lastSets:ws,mode:m};
}
function wuPref(name){return (D.wu||{})[normExName(String(name))]||'auto';}
function setWuPref(name,v){D.wu=D.wu||{};const k=normExName(String(name));if(v==='auto')delete D.wu[k];else D.wu[k]=v;}
function warmupRow(name,tw){const p=wuPref(name);if(p==='off')return null;const has=tw!==''&&tw!=null&&+tw>0;
  if(p==='on'){if(!has)return {reps:'',weight:'',tr:8};const inc=incFor(name,+tw);return {reps:'',weight:'',tw:Math.max(inc,roundTo(+tw*0.6,inc)),tr:5};}
  const wu=has?warmupFor(name,+tw):null;return wu?{reps:'',weight:'',tw:wu.weight,tr:wu.reps}:null;}
function warmupFor(name,tw){if(exKind(name)!=='compound'||tw===''||tw==null||tw<40)return null;const inc=incFor(name,tw);return {weight:Math.max(inc,roundTo(tw*0.6,inc)),reps:5};}

/* ---------- smart rest ---------- */
function restFor(name){
  const fixed=(D.restPrefs||{})[name];if(fixed)return {secs:fixed,learned:true,fixed:true};
  const iv=[];
  const collect=e=>{const ts=(e.sets||[]).map(s=>s.t).filter(Boolean).sort((a,b)=>a-b);for(let k=1;k<ts.length;k++){const g=(ts[k]-ts[k-1])/1000;if(g>=30&&g<=420)iv.push(g);}};
  const w=D.workouts[cur];if(w&&w.exercises){const e=w.exercises.find(x=>x.name===name);if(e)collect(e);}
  exHistory(name,cur,4).forEach(h=>collect(h.e));
  if(iv.length>=3){iv.sort((a,b)=>a-b);const med=iv[Math.floor(iv.length/2)];return {secs:Math.round(Math.min(300,Math.max(45,med))/15)*15,learned:true};}
  return {secs:exKind(name)==='compound'?150:90,learned:false};
}

/* ---------- pain flags ---------- */
const PAIN_RE=/pain|hurt|injur|strain|tweak|twinge|niggle/i;
function painInfo(name,beforeDate){
  const lim=shift(beforeDate,-60),ds=Object.keys(D.workouts).filter(d=>d<beforeDate&&d>=lim).sort().reverse();
  for(const d of ds){if((D.workouts[d].hurt||[]).includes(name))return {d,note:'Swapped out because it hurt'};const e=(D.workouts[d].exercises||[]).find(x=>x.name===name);if(!e)continue;
    if(e.pain)return {d,note:e.pain.note||'Pain flagged'};
    if(e.reason&&PAIN_RE.test(e.reason))return {d,note:e.reason};
    if((e.sets||[]).some(s=>s.pain))return {d,note:'Pain on a set'};}
  return null;
}
function togglePain(i,note){const e=D.workouts[cur].exercises[i];if(e.pain)delete e.pain;else e.pain={note:note||'Felt pain',date:cur};save();refresh();}

/* ---------- swap suggestions ---------- */
const ALT_LIBRARY={chest:['Dumbbell bench press','Machine chest press','Cable chest fly','Push-ups'],back:['Seated cable row','Single-arm dumbbell row','Machine row'],
  lats:['Lat pulldown','Pull-ups','Straight-arm pulldown'],shoulders:['Machine shoulder press','Cable lateral raise','Dumbbell shoulder press'],
  biceps:['Cable curl','EZ bar curl','Dumbbell curl'],triceps:['Overhead cable extension','Dips','Close-grip bench press'],forearms:['Wrist curl','Reverse curl'],
  quads:['Leg press','Hack squat','Goblet squat'],hamstrings:['Seated leg curl','Romanian deadlift'],glutes:['Hip thrust','Cable kickback'],
  calves:['Seated calf raise','Leg press calf raises'],core:['Cable crunch','Hanging leg raise']};
function primaryMuscle(name){const m=muscleOf(name);if(!m)return null;return Object.entries(m).sort((a,b)=>b[1]-a[1])[0][0];}
function exerciseCounts(){const c={};Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>{if(!e.skipped&&doneSets(e).length)c[e.name]=(c[e.name]||0)+1;}));return c;}
function swapOptions(name){
  const ex=((D.workouts[cur]||{}).exercises||[]).map(e=>e.name),c=exCat(name),l=pkSwapList(name,ex).slice(0,8);
  return {muscle:c?catPrimary(c):primaryMuscle(name),options:l.map(x=>({name:x.name,count:x.mine,mine:!!x.mine}))};
}
function muscleName(k){const m=MUSCLES.find(x=>x.k===k);return m?m.n:k;}

/* ---------- split rotation: what you usually train next ---------- */
function suggestedType(d){const days=planDays();if(!days.length)return null;
  const ds=Object.keys(D.workouts).filter(x=>x<d&&sessionHasWork(x)).sort();
  for(let i=ds.length-1;i>=0;i--){const k=days.findIndex(p=>p.id===D.workouts[ds[i]].type);if(k>-1)return days[(k+1)%days.length].id;}
  return days[0].id;}
function lastOfType(type,before){return Object.keys(D.workouts).filter(d=>d<before&&D.workouts[d].type===type&&sessionHasWork(d)).sort().pop()||null;}

/* ---------- building a session ---------- */
function shortPick(list){
  const pri=n=>bigOf(n)?0:exKind(n)==='compound'?1:2;
  return list.slice().sort((a,b)=>pri(a.name)-pri(b.name)).slice(0,4);
}
function buildExercises(type,opts){
  const pd=planDay(type),src=pd?null:lastOfType(type,cur);
  let list=pd?pd.ex.filter(e=>e&&e.name).map(e=>({name:e.name,n:Math.max(1,Math.min(8,+e.sets||2))})):src?D.workouts[src].exercises.map(e=>({name:e.name,n:Math.max(2,Math.min(3,(e.sets||[]).length||2))})):[];
  if(opts.routine){list=(D.templates[opts.routine]||[]).map(n=>({name:n,n:2}));}
  if(opts.short)list=shortPick(list).map(x=>({name:x.name,n:2}));
  return list.map(({name,n})=>{
    const nS=opts.mode==='maintain'?Math.min(2,n):n,tg=targetsFor(name,nS,opts.mode);
    const sets=Array.from({length:nS},(_,j)=>{const s={reps:'',weight:''};if(tg){s.tw=tg.sets[j].weight;s.tr=tg.sets[j].reps;}else{const pr=planRange(name);if(pr)s.tr=pr[0];}return s;});
    return {name,warmup:warmupRow(name,tg&&tg.sets[0]?tg.sets[0].weight:null),sets,skipped:false,reason:''};
  });
}
function startSession(type,opts){
  opts=opts||{};let w=D.workouts[cur];
  if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
  w.type=type;
  if(!isTrainingType(type)){w.exercises=[];delete w.start;delete w.label;save();refresh();return;}
  w.label=opts.label||tLabel(type);
  const mode=sessionMode(cur);
  if(!w.exercises.length||opts.replace)w.exercises=buildExercises(type,{mode,short:!!opts.short,routine:opts.routine});
  w.mode=mode;if(opts.short)w.short=true;else delete w.short;
  w.start=w.start||Date.now();delete w.end;
  save();T('train');
}
function rtType(n){return 'rt_'+String(n).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');}
function startRoutine(i,replace){const n=Object.keys(D.templates||{})[i];if(!n)return;startSession(rtType(n),{replace:!!replace,routine:n,label:n});}
function backfillRoutine(i){const n=Object.keys(D.templates||{})[i];if(n)backfillSession(rtType(n),n);}
function addSetTo(i){const e=D.workouts[cur].exercises[i],l=e.sets[e.sets.length-1]||{};
  e.sets.push({reps:'',weight:'',tw:l.weight!==''&&l.weight!=null?l.weight:l.tw,tr:l.reps!==''&&l.reps!=null?l.reps:l.tr});save();refresh();}
function addExercise(name){const w=D.workouts[cur];const tg=targetsFor(name,2,w.mode||'normal');
  w.exercises.push({name,warmup:warmupRow(name,tg&&tg.sets[0]?tg.sets[0].weight:null),sets:[0,1].map(j=>{const s={reps:'',weight:''};if(tg){s.tw=tg.sets[j].weight;s.tr=tg.sets[j].reps;}return s;}),skipped:false,reason:''});save();refresh();}
function swapExercise(i,newName){const w=D.workouts[cur],e=w.exercises[i],tg=targetsFor(newName,e.sets.length,w.mode||'normal');
  e.swappedFrom=e.swappedFrom||e.name;e.name=newName;
  e.sets=e.sets.map((s,j)=>isDone(s)?s:Object.assign({reps:'',weight:''},tg?{tw:tg.sets[j].weight,tr:tg.sets[j].reps}:{}));
  e.warmup=null;delete e.pain;save();refresh();}
function toggleSuperset(i){const ex=D.workouts[cur].exercises,a=ex[i],b=ex[i+1];if(!a)return;
  if(a.ss&&b&&b.ss===a.ss){const g=a.ss;ex.forEach(e=>{if(e.ss===g)delete e.ss;});}
  else if(b){const used=new Set(ex.map(e=>e.ss).filter(Boolean));const g=a.ss||b.ss||'ABCDEFGH'.split('').find(c=>!used.has(c));a.ss=g;b.ss=g;}
  save();refresh();}
function moveExercise(i,dir){const ex=D.workouts[cur].exercises,j=i+dir;if(j<0||j>=ex.length)return;[ex[i],ex[j]]=[ex[j],ex[i]];save();refresh();}

/* ---------- PB forecaster (est. 1-rep max trend) ---------- */
function e1rm(w,r){return r<=1?w:w*(1+r/30);}
function liftSeries(name,days){
  const since=days?shift(todayStr(),-days):'0000',pts=[];
  Object.keys(D.workouts).sort().forEach(d=>{if(d<since)return;const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped);if(!e)return;
    let best=0;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(r>0)best=Math.max(best,e1rm(w,r));});
    if(best>0)pts.push({d,v:Math.round(best*10)/10});});
  return pts;
}
function forecast(name,target){
  const all=liftSeries(name,0);if(all.length<4)return null;
  const lastD=all[all.length-1].d,idle=daysBetween(lastD,todayStr());
  const pts=all.filter(p=>daysBetween(p.d,lastD)<=120);if(pts.length<4)return null;
  const x0=pts[0].d,xs=pts.map(p=>daysBetween(x0,p.d)),ys=pts.map(p=>p.v);
  const n=xs.length,mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;
  let num=0,den=0;xs.forEach((x,k)=>{num+=(x-mx)*(ys[k]-my);den+=(x-mx)*(x-mx);});
  if(den===0||xs[n-1]-xs[0]<21)return null;
  const slope=num/den,icpt=my-slope*mx,now=icpt+slope*xs[n-1],best=Math.max(...ys);
  const next=target||(isLb()?fromU(Math.ceil((toU(best)+1)/10)*10):Math.ceil((best+0.5)/10)*10);
  const res={name,current:Math.round(now),best:Math.round(best),next,slopeWeek:Math.round(slope*7*10)/10,points:pts.length,since:pts[0].d,idle};
  if(idle>21)return Object.assign(res,{paused:true});
  if(slope<=0.01)return Object.assign(res,{stalled:true});
  const days=Math.ceil((next-now)/slope);
  if(days>365)return Object.assign(res,{slow:true});
  return Object.assign(res,{date:shift(lastD,Math.max(1,days))});
}
function mainLifts(){
  const c=exerciseCounts();
  const big=milestoneData().map(m=>m.name).filter(n=>c[n]>=4);
  const rest=Object.keys(c).filter(n=>!big.includes(n)&&exKind(n)==='compound'&&c[n]>=6).sort((a,b)=>c[b]-c[a]).slice(0,4);
  return [...big,...rest].slice(0,6);
}

/* ---------- strength rank (Strength Level standards) ---------- */
const LIFT_STANDARD=[[/^(flat |barbell |bb )*bench( press)?$/,'bench-press'],[/^(back |barbell |bb |high bar |low bar )*squats?$/,'squat'],[/stiff/,'stiff-leg-deadlift'],[/romanian|\brdl\b/,'romanian-deadlift'],[/deadlift/,'deadlift'],
  [/incline (dumbbell|db) (bench )?press/,'incline-dumbbell-bench-press'],[/(dumbbell|db) shoulder press/,'dumbbell-shoulder-press'],[/lat pull ?down/,'lat-pulldown'],[/bent over (barbell )?row|^barbell row$/,'bent-over-row'],
  [/hack squat/,'hack-squat'],[/leg press/,'sled-leg-press'],[/^(dumbbell |db )?hammer curls?$/,'hammer-curl'],[/tricep(s)? push ?down/,'tricep-pushdown'],[/leg extension/,'leg-extension'],[/seated (leg|hamstring) curl/,'seated-leg-curl'],[/(lying |^)(leg|hamstring) curl/,'lying-leg-curl'],
  [/^(dumbbell |db )?(side |lateral |side lateral )raises?$/,'dumbbell-lateral-raise'],[/ez bar curl/,'ez-bar-curl'],[/skull ?crusher|lying tricep(s)? extension/,'lying-tricep-extension'],[/^(dumbbell|db) curls?$/,'dumbbell-curl'],[/chest supported (dumbbell|db) rows?/,'chest-supported-dumbbell-row']];
function currentBodyweight(){const ks=Object.keys(D.weight).filter(d=>daysBetween(d,todayStr())<=180).sort();return ks.length?D.weight[ks[ks.length-1]]:null;}

function interpRow(S,bw){
  const m=(bhFemale()&&S.female)?S.female:S.male,b=m.bw;let k=b.findIndex(x=>x>=bw);
  const lv=['beginner','novice','intermediate','advanced','elite'];
  if(k===-1)return {vals:lv.map(l=>m[l][b.length-1]),capped:true};
  if(k===0)return {vals:lv.map(l=>m[l][0]),capped:bw<b[0]};
  const t=(bw-b[k-1])/(b[k]-b[k-1]);
  return {vals:lv.map(l=>m[l][k-1]+t*(m[l][k]-m[l][k-1])),capped:false};
}


/* ---------- weekly review ---------- */
function weekReview(ws){
  const days=weekDays(ws),prev=shift(ws,-7),tdy=todayStr();
  const vis=days.filter(d=>d<=tdy);
  let sets=0,vol=0,pvol=0;const pbs=[];
  vis.forEach(d=>{const st=sessionStats(d);sets+=st.sets;vol+=st.vol;pbs.push(...sessionPBs(d));});
  weekDays(prev).slice(0,vis.length).forEach(d=>{pvol+=sessionStats(d).vol;});
  const sessions=weekSessions(ws),target=weekTarget(ws);
  const end=days[6]<tdy?days[6]:tdy,ms=muscleSetsAt(end,7);
  const musc=MUSCLES.map(m=>({k:m.k,n:m.n,s:ms[m.k]})).sort((a,b)=>b.s-a.s);
  const sl=allSleep(),slv=vis.map(d=>sl[d]).filter(v=>v!=null);
  const goal=(D.macroGoals||{}).protein,nu=allNutrition();
  const pd=vis.filter(d=>nu[d]&&nu[d][1]>0);const hit=goal?pd.filter(d=>nu[d][1]>=goal*0.95).length:null;
  const exam=days.some(inExamMode);
  let verdict;
  if(!sessions)verdict=exam?'Exam week: rest is fine, one short session keeps things ticking.':'No training days logged this week yet.';
  else if(sessions>=target&&pbs.length)verdict=`Great week: target hit and ${pbs.length} new PB${pbs.length>1?'s':''}.`;
  else if(sessions>=target)verdict='Target hit. Solid, consistent week.';
  else verdict=`${sessions} of ${target} training days${ws===weekStart(tdy)?' so far':''}.${target-sessions===1?' One more hits your target.':''}`;
  return {ws,label:weekLabel(ws),sessions,target,sets,vol,pvol,volChange:pvol?Math.round((vol-pvol)/pvol*100):null,pbs,
    top:musc[0]&&musc[0].s>0?musc[0]:null,under:musc.filter(m=>m.s>0&&m.s<10).map(m=>m.n),untrained:musc.filter(m=>m.s<=0).map(m=>m.n),musc,
    sleepAvg:slv.length?Math.round(slv.reduce((a,b)=>a+b,0)/slv.length*10)/10:null,proteinHit:hit,proteinDays:pd.length,proteinGoal:goal||null,exam,verdict,streak:weekStreak()};
}

/* ---------- year stats for Wrapped ---------- */
function wrappedStats(year){
  const y=String(year),ds=Object.keys(D.workouts).filter(d=>d.startsWith(y)&&sessionHasWork(d)).sort();
  if(!ds.length)return null;
  const yir=yearInReview(y);let sets=0;const dow=[0,0,0,0,0,0,0],mon={};const pb=pbDays();
  ds.forEach(d=>{sets+=sessionStats(d).sets;dow[new Date(d+'T00:00:00').getDay()]++;const m=+d.slice(5,7)-1;mon[m]=(mon[m]||0)+1;});
  const favDay=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][dow.indexOf(Math.max(...dow))];
  const bm=Object.entries(mon).sort((a,b)=>b[1]-a[1])[0];
  const prs=prTracker().filter(p=>p.d.startsWith(y));
  const topLift=prs.find(p=>bigOf(p.name))||prs[0];
  const msum={};ds.forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;const m=muscleOf(e.name);if(!m)return;const n=doneSets(e).length;Object.entries(m).forEach(([k,f])=>{msum[k]=(msum[k]||0)+n*f;});});});
  const tm=Object.entries(msum).sort((a,b)=>b[1]-a[1])[0];
  return {year:y,sessions:trainedDays().filter(d=>d.startsWith(y)).length,volumeKg:yir.vol,totalSets:sets,prCount:yir.prCount,
    topLift:topLift?{exercise:topLift.name,weight:topLift.weight,reps:+topLift.reps||1,date:topLift.d}:null,
    mostTrainedMuscle:tm?{name:muscleName(tm[0]),sets:Math.round(tm[1])}:null,longestStreak:yir.maxStreak,favDay,
    bestMonth:bm?{name:MONF[+bm[0]],sessions:bm[1]}:null,firstDate:ds[0],days:ds.map(d=>({d,vol:dayVolume(d),pb:pb.has(d)}))};
}

/* ==== 05-ui.js ==== */
/* =====================================================================
   UI kit + app shell: icons, tabs/router, bottom sheets, number pad,
   rest bar, wake lock, sound, privacy for body weight.
   ===================================================================== */
Object.assign(IC,{
  grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4.5h13l-2.5 4 2.5 4H5"/><path d="M9.300 4.500v8M13.600 4.500v8M5 8.500h10.500" stroke-width="1.2"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  bowl:'<path d="M3.500 11.500h17a8.500 8.500 0 0 1-17 0z"/><path d="M8 20.500h8M9 8c0-1.500 1.500-1.500 1.500-3M13.500 8c0-1.500 1.500-1.500 1.500-3"/>',
  today:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  dumbbell:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  progress:'<path d="M3.5 3.5v17h17"/><path d="M7.5 14.5l4-4 3 3 5.5-6.5"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  food:'<path d="M7 2.5v19M4 2.5v6a3 3 0 0 0 6 0v-6M17.5 2.5c-2 2-3 5-3 8.5h3v10.5"/>',
  steps:'<path d="M8 15.5c-1.6 0-3-1.2-3-4.2S6.2 5 8 5s3 3.3 3 6.3-1.4 4.2-3 4.2zM5.8 19h4.4M16 12c1.6 0 3-1.2 3-4.2S17.8 1.5 16 1.5s-3 3.3-3 6.3S14.4 12 16 12zM13.8 15.5h4.4"/>',
  pill:'<path d="M10.2 20.3a5 5 0 0 1-7-7l9.6-9.6a5 5 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.5h.01M15 9.5h.01"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  spark:'<path d="M12 3l1.8 4.6 4.7 1.9-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>',bolt:'<path d="M13 2.5L4.5 14h7l-1 7.5L19 10h-7z"/>',
  swap:'<path d="M7 7.5h12l-3.5-3.5M17 16.5H5l3.5 3.5"/>',alert:'<path d="M12 3.5l9 16h-18z"/><path d="M12 10v4M12 17h.01"/>',
  share:'<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
  more:'<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  ruler:'<rect x="2.5" y="7.5" width="19" height="9" rx="2"/><path d="M6.5 7.5v3M10 7.5v4M13.5 7.5v3M17 7.5v4"/>',
  book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5zM4 19.5v-15"/>',
  drop:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  body:'<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M8 22l4-8 4 8M5 10l7-2 7 2"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
  link:'<path d="M9 15l6-6M11 6.5l1.3-1.3a4 4 0 0 1 5.6 5.6L16.6 12M13 17.5l-1.3 1.3a4 4 0 0 1-5.6-5.6L7.4 12"/>',
  skip:'<path d="M5 5l9 7-9 7zM18 5v14"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  send:'<path d="M21.5 2.5L11 13M21.5 2.5L15 21l-4-8-8-4z"/>',download:'<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M5 21h14"/>',
  upload:'<path d="M12 21V9M7.5 13.5L12 9l4.5 4.5M5 3h14"/>',history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4M12 7.5V12l3 2"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',pause:'<path d="M8 5v14M16 5v14"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
  bed:'<path d="M3 18V7M3 13h18v5M21 18v-3a3 3 0 0 0-3-3h-7v1M7 11.5a1.5 1.5 0 1 0 0-.01"/>',
  cross:'<path d="M6 6l12 12M18 6L6 18"/>'
});

/* ---------- routing ---------- */
const TABS=[['today','today','Today'],['train','dumbbell','Train'],['progress','progress','Progress'],['history','history','History']];
const OLD_TAB={goals:'progress',trends:'progress',insights:'progress',cal:'history',journal:'history'};
let PTAB='overview';
function T(t){t=OLD_TAB[t]||t;EX_OPEN=null;if(t!=='progress')BK_DAY=null;if(HDAY&&!KEEP_CUR&&t!=='history'&&t!==tab){HDAY=null;cur=todayStr();}if(t==='history'&&HDAY)cur=HDAY;const changed=tab!==t;tab=t;if(changed)window.scrollTo(0,0);renderTabs();renderView(changed);syncWake();}
function go(n){cur=shift(cur,n);refresh();}
function goToday(){cur=todayStr();HDAY=null;refresh();}
function editDay(d){openDay(d);}
function draw(){
  DATA_V++;tab=OLD_TAB[tab]||tab;
  document.getElementById('app').innerHTML=`<main id="v"></main>
  <div id="restbar" hidden></div>
  <nav class="tabs" aria-label="Sections"><div class="tin" id="tin"></div></nav>
  <div id="toast" class="toast" hidden role="status" aria-live="polite"></div>
  <div id="undoToast" hidden><span></span><button class="btn" onclick="doUndo()">Undo</button></div>
  <div id="drawerRoot"></div>
  <div id="sheetRoot"></div>`;
  storeWarn(STORE_STATE);
  renderTabs();renderView(true);buildRestBar();syncWake();
}
function renderTabs(){const el=document.getElementById('tin');if(!el)return;
  const live=sessionActive();
  el.innerHTML=TABS.map(([k,i,l])=>`<button class="${tab===k?'on':''}" onclick="T('${k}')"${tab===k?' aria-current="page"':''}>${ic(i)}<span>${l}${k==='train'&&live&&tab!=='train'?' •':''}</span></button>`).join('');}
function viewHTML(){return tab==='train'?vTrain():tab==='progress'?vProgress():tab==='history'?vHistory():vToday();}
function renderView(anim){const v=document.getElementById('v');if(!v)return;document.body.dataset.tab=tab;ANIM=!!anim&&!REDUCED;v.innerHTML=viewHTML();
  if(anim&&!REDUCED){v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');}
  postRender(v);ANIM=false;}
function postRender(v){
  if(tab==='progress'){progressPost();}
  if(ANIM)animateCounts(v);
}
/* refresh after a data edit: patch the view and any open sheet in place so focus, scroll and the 3D views survive */
function refresh(){
  const v=document.getElementById('v');if(!v)return;
  const t=document.createElement('main');t.innerHTML=viewHTML();
  morphChildren(v,t);postRender(v);renderSheet();renderTabs();renderDrawer();
}

/* ---------- past-day banner ---------- */
function pastPill(){if(cur===todayStr())return '';
  return `<div class="pastpill"><span>Editing <b>${DAYS[new Date(cur+'T00:00:00').getDay()]} ${nice(cur).a}${cur.slice(0,4)!==todayStr().slice(0,4)?' '+cur.slice(0,4):''}</b></span><span style="display:flex;gap:6px;flex:0 0 auto"><button class="btn" style="min-height:44px" onclick="openDay(cur)">Day page</button><button class="btn" style="min-height:44px" onclick="goToday()">Today</button></span></div>`;}

/* ---------- bottom sheets (one at a time; content can be swapped for nested steps) ---------- */
let SH=null;
function openSheet(render,opts){const first=!SH;hideUndo();SH=Object.assign({render},opts||{});renderSheet(first);}
function swapSheet(render,opts){if(!SH)return openSheet(render,opts);const keep=SH.onClose;SH=Object.assign({render,onClose:keep},opts||{});renderSheet(false,true);}
function renderSheet(first,reset){
  const root=document.getElementById('sheetRoot');if(!root)return;
  if(!SH){root.innerHTML='';return;}
  const c=SH.render();if(!c){closeSheet(true);return;}
  const head=`<div class="grab" aria-hidden="true"></div><div class="sh-h">${c.back?`<button class="iconbtn" onclick="${c.back}" aria-label="Back">${ic('left')}</button>`:''}<h2>${c.title}</h2><button class="iconbtn" onclick="closeSheet()" aria-label="Close">${ic('x')}</button></div>`;
  const body=`<div class="sh-b" id="shb">${c.body}</div>${c.foot?`<div class="sh-f">${c.foot}</div>`:''}`;
  if(first||!root.querySelector('.sheet')){
    root.innerHTML=`<div class="sheet-wrap"><div class="sheet-bg" onclick="closeSheet()"></div><div class="sheet ${c.cls||''}" role="dialog" aria-modal="true" aria-label="${esc(String(c.title).replace(/<[^>]+>/g,''))}">${head}${body}</div></div>`;
    wireSheetDrag();const f=root.querySelector('.sh-b button,.sh-b input,.sh-b textarea,.sh-f button');if(f&&!c.noFocus)setTimeout(()=>{try{f.focus({preventScroll:true});}catch(e){}},60);
    if(SH.after)SH.after();return;
  }
  const sh=root.querySelector('.sheet');sh.className='sheet '+(c.cls||'');
  const t=document.createElement('div');t.innerHTML=head+body;
  if(reset){sh.innerHTML=head+body;wireSheetDrag();}
  else morphChildren(sh,t);
  if(SH.after)SH.after();
}
function closeSheet(now){
  const root=document.getElementById('sheetRoot');if(!SH){if(root)root.innerHTML='';return;}
  const cb=SH.onClose;SH=null;if(cb)try{cb();}catch(e){}
  const w=root&&root.querySelector('.sheet-wrap');
  if(!w||now||REDUCED){if(root)root.innerHTML='';refresh();return;}
  w.classList.add('closing');w.querySelector('.sheet').classList.add('closing');
  setTimeout(()=>{if(!SH)root.innerHTML='';refresh();},210);
}
function wireSheetDrag(){
  const sh=document.querySelector('#sheetRoot .sheet');if(!sh)return;const h=sh.querySelector('.grab'),hd=sh.querySelector('.sh-h');
  let y0=null,dy=0;
  const down=e=>{if(e.target.closest('button'))return;y0=e.clientY;dy=0;sh.style.transition='none';};
  const move=e=>{if(y0==null)return;const raw=e.clientY-y0;dy=Math.max(0,raw);const t=raw<0?-24*(1-Math.exp(raw/80)):raw;sh.style.transform=`translateY(${t.toFixed(1)}px)`;};
  const up=()=>{if(y0==null)return;y0=null;sh.style.transition='transform .42s cubic-bezier(.2,1.4,.4,1)';sh.style.transform='';setTimeout(()=>{sh.style.transition='';},450);if(dy>90)closeSheet();};
  [h,hd].forEach(el=>{if(!el)return;el.addEventListener('pointerdown',down);});
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up,{once:false});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&SH){e.preventDefault();closeSheet();}});

/* ---------- privacy: body weight stays blurred until tapped ---------- */
let REVEAL=false,REVEAL_T=null;
function hideW(){return P().hideWeight&&!REVEAL;}
function wv(txt){return hideW()?`<button class="private" onclick="revealWeight(event)" aria-label="Hidden for privacy. Tap to show for 30 seconds.">${ic('eyeoff')}Hidden</button>`:txt;}
function revealWeight(e){if(e)e.stopPropagation();REVEAL=true;refresh();clearTimeout(REVEAL_T);REVEAL_T=setTimeout(()=>{REVEAL=false;refresh();},30000);}

/* ---------- sound, vibration, wake lock ---------- */
let AC=null;
function unlockAudio(){try{if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(C)AC=new C();}if(AC&&AC.state==='suspended')AC.resume();}catch(e){}}
function beep(){
  if(P().restSound&&AC){try{const t=AC.currentTime;[0,.24].forEach(off=>{const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=off?1175:880;
    g.gain.setValueAtTime(.0001,t+off);g.gain.exponentialRampToValueAtTime(.35,t+off+.02);g.gain.exponentialRampToValueAtTime(.0001,t+off+.2);o.connect(g);g.connect(AC.destination);o.start(t+off);o.stop(t+off+.22);});}catch(e){}}
  try{if(navigator.vibrate)navigator.vibrate([160,90,160]);}catch(e){}
}
let WAKE=null;
async function syncWake(){
  const want=P().keepAwake&&((tab==='train'&&sessionActive())||focusRunning())&&document.visibilityState==='visible';
  try{
    if(want&&!WAKE&&navigator.wakeLock){WAKE=await navigator.wakeLock.request('screen');WAKE.addEventListener('release',()=>{WAKE=null;});}
    else if(!want&&WAKE){const w=WAKE;WAKE=null;await w.release();}
  }catch(e){WAKE=null;}
}
document.addEventListener('visibilitychange',()=>{syncWake();if(document.visibilityState==='visible'&&REST.total)restTick();});

/* ---------- rest timer, docked above the tabs ---------- */
let REST={end:0,total:0,h:0,label:'',done:false,goT:0,ex:''};
function startRest(secs,label,ex){clearInterval(REST.h);REST={end:Date.now()+secs*1000,total:secs,h:setInterval(restTick,250),label:label||'',done:false,goT:0,ex:ex||''};restSaveState();buildRestBar();if(tab==='train')refresh();restTick();}
function restTick(){if(!REST.total)return;const left=Math.ceil((REST.end-Date.now())/1000);
  if(left<=0&&!REST.done){REST.done=true;REST.goT=Date.now()+9000;beep();}
  if(REST.done&&Date.now()>REST.goT){stopRest();return;}
  updateRestBar();}
function restAdj(d){if(!REST.total)return;REST.end+=d*1000;REST.total=Math.max(15,REST.total+d);if(REST.end>Date.now()){REST.done=false;REST.goT=0;}restSaveState();updateRestBar();}
function stopRest(){const was=!!REST.total;clearInterval(REST.h);REST={end:0,total:0,h:0,label:'',done:false,goT:0,ex:''};restSaveState();updateRestBar();if(was&&tab==='train')refresh();}
function buildRestBar(){const el=document.getElementById('restbar');if(!el)return;
  el.innerHTML=`<div class="rb" role="timer" aria-live="off"><i class="fill"></i><button class="rt" onclick="openRestSet()" aria-label="Set the rest time exactly">0:00</button><span class="rl"></span>
    <button onclick="restAdj(-15)" aria-label="15 seconds less">−15</button><button onclick="restAdj(15)" aria-label="15 seconds more">+15</button><button onclick="stopRest()" aria-label="Skip rest">${ic('x')}</button></div>`;
  updateRestBar();}
function updateRestBar(){const el=document.getElementById('restbar');if(!el)return;
  restRingTick();
  const ring=tab==='train'?document.getElementById('rring'):null,ringVis=!!(ring&&ring.getBoundingClientRect().bottom>70);
  if(!REST.total||ringVis){el.hidden=true;return;}el.hidden=false;
  const rb=el.querySelector('.rb');if(!rb){buildRestBar();return;}
  const left=Math.max(0,Math.ceil((REST.end-Date.now())/1000)),pct=Math.min(100,(1-left/REST.total)*100);
  rb.classList.toggle('go',REST.done);
  rb.querySelector('.fill').style.width=(REST.done?100:pct)+'%';
  rb.querySelector('.rt').textContent=REST.done?'Go':`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  rb.querySelector('.rl').textContent=REST.done?'Rest done. Next set.':(REST.label||'Resting');
  rb.style.setProperty('--c',exColour());
}

/* ---------- small helpers ---------- */
function ringSVG(pct,color,size){const r=40,c=2*Math.PI*r,p=Math.max(0,Math.min(1,pct));
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="11"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1-p)).toFixed(1)}" style="transition:stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)"/></svg>`;}
const LB_PER_KG=2.2046226218;
function isLb(){return ((typeof OB!=='undefined'&&OB&&OB.unit)||(D&&D.prefs&&D.prefs.unit))==='lb';}
function U(){return isLb()?'lb':'kg';}
function toU(v){return isLb()?v*LB_PER_KG:+v;}
function fromU(v){return isLb()?Math.round(v/LB_PER_KG*1000)/1000:+v;}
function inU(v){if(v===''||v==null||isNaN(+v))return '';const n=toU(+v);return String(isLb()?Math.round(n*10)/10:Math.round(n*100)/100);}
function kg(v){if(v===''||v==null||isNaN(+v))return '';const n=toU(+v);return (isLb()?Math.round(n*10)/10:Math.round(n*100)/100).toLocaleString('en-GB');}
function kgn(v){return Math.round(toU(+v||0)).toLocaleString('en-GB');}
function plural(n,w,p){return `${n} ${n===1?w:(p||w+'s')}`;}
function greeting(){const h=(typeof nowHour==='function')?nowHour():new Date().getHours();return h<5?'Hey':h<12?'Morning':h<18?'Afternoon':'Evening';}
/* live = started in this app, not finished, and touched in the last 4 hours. Sessions logged before
   v19 have no start time, so they count as done rather than showing as "in progress" forever. */
function sessionLive(d){const w=D&&D.workouts&&D.workouts[d||cur];if(!w||!isTrainingType(w.type)||w.end||w.back||!(w.exercises||[]).length)return false;
  if(!w.start)return !sessionHasWork(d||cur);const lastT=Math.max(w.start,...w.exercises.flatMap(e=>(e.sets||[]).map(s=>s.t||0)));return Date.now()-lastT<4*3600e3;}
function sessionActive(){return sessionLive(cur);}

/* ==== 06-today.js ==== */
/* =====================================================================
   Today: a glance, not a form. Readiness, what to train, this week,
   and one-tap logs. Body weight never shows here (privacy).
   ===================================================================== */
const MOODS=[{v:20,l:'Rough',c:'var(--red)'},{v:40,l:'Meh',c:'var(--amber)'},{v:60,l:'Okay',c:'var(--yellow)'},{v:80,l:'Good',c:'var(--green)'},{v:95,l:'Great',c:'var(--teal)'}];
function moodLabel(s){return s>=88?'Great':s>=70?'Good':s>=50?'Okay':s>=30?'Meh':'Rough';}
function faceSVG(v){const m=v>=88?'M7.5 13.5c1.2 2 2.7 3 4.5 3s3.3-1 4.5-3':v>=70?'M8 14c1 1.3 2.3 2 4 2s3-.7 4-2':v>=50?'M8.5 15h7':v>=30?'M8.5 15.5c1-.8 2.2-1.2 3.5-1.2s2.5.4 3.5 1.2':'M8 16c1-1.4 2.4-2.1 4-2.1s3 .7 4 2.1';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.5h.01M15 9.5h.01"/><path d="${m}"/></svg>`;}

const QUICK=[
  {k:'sleep',l:'Sleep',c:'var(--violet)',i:'moon',val:()=>{const v=allSleep()[cur];return v!=null?fmtH(v):null;},pct:()=>{const v=allSleep()[cur];return v!=null?v/8:null;}},
  {k:'food',l:'Food',c:'var(--pink)',i:'food',val:()=>{const n=allNutrition()[cur];return n&&(n[0]||n[1])?(n[1]?Math.round(n[1])+'g':Math.round(n[0])+''):null;},pct:()=>{const n=allNutrition()[cur],g=(D.macroGoals||{}).protein;return n&&g?(n[1]||0)/g:null;}},
  {k:'steps',l:'Steps',c:'var(--blue)',i:'steps',val:()=>{const s=allSteps()[cur];return s!=null?(s>=1000?(Math.round(s/100)/10)+'k':String(s)):null;},pct:()=>{const s=allSteps()[cur];return s!=null?s/((D.macroGoals||{}).steps||10000):null;}},
  {k:'creatine',l:'Creatine',c:'var(--green)',i:'pill',val:()=>tickOn('creatine')?'Taken':null},
  {k:'weight',l:'Weigh-in',c:'#C3CBD8',i:'scale',val:()=>D.weight[cur]!==undefined?(P().hideWeight?'Logged':kg(D.weight[cur])+' '+U()):null},
  {k:'study',l:'Study',c:'var(--teal)',i:'cap',val:()=>{const m=studyDayMin(cur);return m?hm(m):null;},pct:()=>{const m=studyDayMin(cur),t=studyWeekTarget()/5;return m&&t?m/t:null;}},
  {k:'reading',l:'Books',c:'var(--amber)',i:'book',val:()=>{const b=D.books[cur];if(!Array.isArray(b)||!b.length)return null;const p=b.reduce((a,x)=>a+(+(x&&x.pages)||0),0);return p?p+' pages':'Read';}}
];
const MORE=[
  {k:'soreness',l:'Soreness',s:'How sore, and where',c:'var(--red)',i:'body'},
  {k:'measure',l:'Measurements',s:'Arms, chest, waist, thighs',c:'var(--teal)',i:'ruler'},
  {k:'reading',l:'Reading',s:'Your books and pages',c:'var(--amber)',i:'book'}
];
/* two rings on the food tile: calories outside, protein inside, each against its goal */
function foodRings(){const n=allNutrition()[cur]||[],g=D.macroGoals||{},arc=(r,p,c)=>{const C=2*Math.PI*r,f=Math.max(0,Math.min(1,p||0));
    return `<circle cx="20" cy="20" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="4.5"/><circle cx="20" cy="20" r="${r}" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/>`;};
  return `<svg class="frings" viewBox="0 0 40 40" aria-hidden="true">${arc(16,g.cal?(n[0]||0)/g.cal:0,'var(--papaya)')}${arc(9.5,g.protein?(n[1]||0)/g.protein:0,'var(--pink)')}</svg>`;}
function nowHour(){return typeof window.FORCE_HOUR==='number'?window.FORCE_HOUR:new Date().getHours();}
/* evening layout: what you did first, then journal and mood. Also used when looking back at an older day. */
function isEvening(){return cur!==todayStr()||nowHour()>=17||(sessionHasWork(cur)&&!sessionLive(cur));}
function quickList(){const h=homeCfg(),ks=h.t.filter(homeOn);if(P().weightHome)ks.push('weight');return ks.map(k=>QUICK.find(q=>q.k===k)).filter(Boolean);}
function vToday(){
  const term=termStatus(),eve=isEvening(),done=sessionHasWork(cur)&&!sessionLive(cur);
  const top=`<header class="hdr greet"><button class="iconbtn gearbtn" onclick="openSettings()" aria-label="Settings">${ic('gear')}</button><div class="grow"><h1>${cur===todayStr()?greeting():longDate(cur)}${cur===todayStr()&&P().name?', '+esc(P().name):''}</h1>
      <div class="sub">${cur===todayStr()?longDate(cur):cur.slice(0,4)}${term?' · '+esc(term):''}</div></div></header>
  ${pastPill()}${PV?'':tipHTML('today')}@@STUDY@@`;
  const study=homeOn('study');
  const parts={left:()=>leftToday(),ready:()=>heroCard(),
    train:()=>(eve&&done?dayDoneCard():todayTrain())+weightHomeCard()+todayNudges(),
    tiles:()=>quickList().length?`<div class="st">Log ${cur===todayStr()?'today':'this day'}</div>${quickGrid()}`:'',
    journal:()=>eve?journalCard():journalRow(),year:()=>yearDotsToday(),focus:()=>focusCard()};
  const order=homeCfg().c.filter(homeOn),body=order.map(k=>{const h=parts[k]?parts[k]():'';return PV?`<div data-sec="${k}">${h}</div>`:h;}).join('');
  return `${top.replace('@@STUDY@@',study?focusBar()+deadlineStrip()+examBanner():'')}${body}${order.includes('train')?'':weightHomeCard()+todayNudges()}${homeEmpty(order)}${recapPrompt()}${reviewPrompt()}`;
}
function loggedCount(){return quickList().filter(q=>q.val()).length;}
/* evening: the day so far in one card */
function dayDoneCard(){const w=D.workouts[cur],tr=sessionHasWork(cur),bits=[];
  const sl=allSleep()[cur],st=allSteps()[cur],n=allNutrition()[cur],sm=studyDayMin(cur);
  if(sl!=null&&homeOn('sleep'))bits.push(`${ic('moon')}${fmtH(sl)}`);if(n&&n[1]&&homeOn('food'))bits.push(`${ic('food')}${Math.round(n[1])}g protein`);if(st!=null&&homeOn('steps'))bits.push(`${ic('steps')}${(+st).toLocaleString('en-GB')}`);if(sm&&homeOn('study'))bits.push(`${ic('cap')}${hm(sm)} study`);if(tickOn('creatine',cur)&&homeOn('creatine'))bits.push(`${ic('pill')}Creatine`);
  let head;
  if(tr){const s=sessionStats(cur),pbs=sessionPBs(cur);head=`<div class="k">${ic('check')} ${cur===todayStr()?'Trained today':'Trained'}</div><div class="t">${esc(tLabel(w.type)||'Gym')}</div>
      <div class="s">${plural(s.sets,'set')} · ${kgn(s.vol)} ${U()} moved${pbs.length?` · <b style="color:#DDB8FF">${plural(pbs.length,'PB')}</b>`:''}</div>`;}
  else if(w&&w.type==='rest')head=`<div class="k">${ic('bed')} Rest day</div><div class="t">Recovery counts too</div>`;
  else if(!bits.length)return '';
  else head=`<div class="k">${ic('today')} ${cur===todayStr()?'Today so far':'That day'}</div>`;
  return `<section class="card daydone${tr?' tr':''}">${head}${bits.length?`<div class="jchips" style="margin:12px 0 0">${bits.map(b=>`<span class="jchip">${b}</span>`).join('')}</div>`:''}
    ${tr?`<div class="row" style="margin-top:14px;gap:10px"><button class="btn grow" onclick="T('train')">View session</button><button class="btn" onclick="openShareSession()" aria-label="Share">${ic('share')}</button></div>`:''}</section>`;}
function moodRow(){const s=(D.dailyScore[cur]||{}).score;
  return `<div class="st">How was ${cur===todayStr()?'today':'it'}?${s!=null?`<button class="lnk" onclick="openLog('mood')">Add a note</button>`:''}</div>
  <div class="faces inline">${MOODS.map(m=>{const on=s!=null&&moodLabel(s)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${on}">${faceSVG(m.v)}${m.l}</button>`;}).join('')}</div>`;}
function examBanner(){const p=examPeriodFor(cur);if(!p||P().examMode==='off')return '';
  return `<div class="card tight row" style="border-color:rgba(242,194,48,.4);background:rgba(242,194,48,.08)">${ic('cap')}<div class="grow"><b>${esc(p.label)}</b><div class="muted small">Lighter plan is on: ${weekTarget(weekStart(cur))} sessions a week and steady weights keep your strength while you revise.</div></div></div>`;}
function deloadCard(){const ws=weekStart(cur);if(cur!==todayStr())return '';
  if(isDeload(ws))return `<div class="nudge" style="--c:var(--blue)">${ic('pause')}<span><b>Deload week</b>Targets are about 90% until Sunday.</span><button class="btn sm" onclick="setDeload('${ws}',false)">Undo</button></div>`;
  const d=deloadSuggest();if(!d)return '';
  return `<div class="nudge one" style="--c:var(--blue)">${ic('pause')}<span>Lighter week? <em>${esc(d.why)}</em></span><button class="btn sm" onclick="setDeload('${ws}',true)">Yes</button><button class="iconbtn" onclick="setDeload('${ws}',false)" aria-label="Not now">${ic('x')}</button></div>`;}

/* ---------- muscle freshness and the week ---------- */
/* days a muscle needs before it counts as fresh again: bigger muscles take longer */
const RECOVER={chest:3,back:3,lats:3,quads:3,hamstrings:3,glutes:3,shoulders:2,biceps:2,triceps:2,forearms:2,core:2,calves:2};
function muscleLastOn(k,d){return memo('mlo:'+k+':'+d,()=>{const ds=Object.keys(D.workouts).filter(x=>x<=d&&sessionHasWork(x)).sort().reverse();
  for(const x of ds){if((D.workouts[x].exercises||[]).some(e=>!e.skipped&&doneSets(e).length&&((muscleOf(e.name)||{})[k]||0)>=.5))return x;}return null;});}
function freshness(d){d=d||cur;const type=suggestedType(d),pd=type?planDay(type):null,ks=new Set();
  if(pd)pd.ex.forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{if(f>=.9)ks.add(k);}));
  if(!ks.size)MUSCLES.forEach(m=>{const l=muscleLastOn(m.k,d);if(l&&daysBetween(l,d)<=28)ks.add(m.k);});
  const fresh=[],tired=[];ks.forEach(k=>{const l=muscleLastOn(k,d),g=l?daysBetween(l,d):null;if(g==null||g>=(RECOVER[k]||2))fresh.push(k);else tired.push({k,g});});
  tired.sort((a,b)=>a.g-b.g);return {fresh,tired,any:ks.size>0};}
function mList(ks){const n=ks.map(k=>muscleName(k).toLowerCase());if(n.length>3)return n.slice(0,3).join(', ')+` and ${n.length-3} more`;return n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0]||'';}
function freshLine(d){const f=freshness(d),bits=[];if(!f.any)return 'Log a session and this shows which muscles are fresh.';
  if(f.fresh.length)bits.push(mList(f.fresh)+' fresh');
  f.tired.slice(0,2).forEach(t=>bits.push(`${muscleName(t.k).toLowerCase()} trained ${t.g===0?'today':t.g===1?'yesterday':t.g+' days ago'}`));
  const l=bits.join(' · ');return l.charAt(0).toUpperCase()+l.slice(1);}
function startCard(){
  const w=D.workouts[cur];
  if(w&&isTrainingType(w.type)&&((w.exercises||[]).length||w.start)){
    const st=sessionStats(cur),pbs=sessionPBs(cur);
    if(w.end||(sessionHasWork(cur)&&!sessionLive(cur)))return `<section class="card start"><div class="k">${ic('check')} Session done</div><div class="t">${esc(tLabel(w.type,w))}</div>
      <div class="s">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved${pbs.length?` · <b style="color:#DDB8FF">${plural(pbs.length,'PB')}</b>`:''}</div>
      <div class="acts"><button class="btn" onclick="T('train')">View session</button><button class="btn" onclick="openShareSession()" aria-label="Share">${ic('share')}</button></div></section>`;
    const pct=st.total?st.sets/st.total:0;
    return `<section class="card start"><div class="k">${ic('timer')} In progress</div><div class="t">${esc(tLabel(w.type,w))}</div>
      <div class="s">${st.total?`${st.sets} of ${st.total} sets done`:'No exercises yet'}${w.short?' · short session':''}</div><div class="prog"><i style="width:${Math.round(pct*100)}%"></i></div>
      <div class="acts" style="grid-template-columns:1fr"><button class="btn pri big" onclick="T('train')">${ic('play')} Continue</button></div></section>`;
  }
  if(w&&(w.type==='rest'||w.type==='missed'))return `<section class="card start"><div class="k">${ic(w.type==='rest'?'bed':'alert')} ${w.type==='rest'?'Rest day':'Missed session'}</div>
    <div class="t">${w.type==='rest'?'Recovery counts too':'Logged as missed'}</div><div class="s">${w.type==='rest'?'Rest days never break your weekly streak.':'No stress. Your weekly target is what matters.'}</div>
    <div class="acts" style="grid-template-columns:1fr"><button class="btn" onclick="openSessionPicker()">Change</button></div></section>`;
  const type=suggestedType(cur);
  if(!type)return `<section class="card start"><div class="k">${ic('dumbbell')} Training</div><div class="t">Build your plan</div><div class="s">Choose your days and exercises once. After that, starting a session is one tap.</div>
    <div class="acts" style="grid-template-columns:1fr auto"><button class="btn pri big" onclick="openPlan()">${ic('plus')} Build your plan</button><button class="btn big" onclick="openSessionPicker()" aria-label="Log a session without a plan">${ic('grid')}</button></div></section>`;
  const last=lastSessionBefore(cur),gap=last?daysBetween(last,cur):null,mode=sessionMode(cur);
  const why=mode==='deload'?'Deload week: about 90%, on purpose.':mode==='maintain'?'Exam mode: steady weights, two working sets.':gap!=null&&gap>21?`It's been ${Math.round(gap/7)} weeks. Targets start at 90% to ease you back in.`:gap!=null?`Last trained ${gap===0?'today':gap===1?'yesterday':gap+' days ago'}.`:'Your first session in the app.';
  return `<section class="card start"><div class="k">Next in your plan</div><div class="t">${esc(tLabel(type))}</div><div class="s">${why}</div>
    <div class="acts three"><button class="btn pri big" onclick="startSession('${type}')">${ic('play')} Start</button><button class="btn big" onclick="startSession('${type}',{short:true})" aria-label="Short on time: 25 minute version">${ic('timer')} 25m</button><button class="btn big" onclick="openSessionPicker()" aria-label="Choose a different session">${ic('grid')}</button></div></section>`;
}
function sessBtn(c,icn,t,sub,fn,chev){return `<button class="li" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${sub?`<span>${sub}</span>`:''}</span>${chev===false?'':ic('right','chev')}</button>`;}
/* the user's days, saved routines and an empty session. kind: 'pick' (sheet, replaces), 'train' (Train tab), 'back' (filling in a past day) */
function sessList(kind,skip){
  const pre=kind==='pick'?'closeSheet(true);':'',rp=kind==='pick'?',{replace:true}':'';
  const go=id=>kind==='back'?`backfillSession('${id}')`:`${pre}startSession('${id}'${rp})`;
  const days=planDays().filter(p=>p.id!==skip).map(p=>{const l=lastOfType(p.id,cur);return sessBtn(typeCol(p.id),'dumbbell',esc(p.name),l?'Last done '+nice(l).a:plural(p.ex.length,'exercise'),go(p.id));}).join('');
  const rts=Object.keys(D.templates||{}).map((n,i)=>sessBtn('var(--blue)','copy',esc(n),'Saved routine',kind==='back'?`backfillRoutine(${i})`:`${pre}startRoutine(${i}${kind==='pick'?',true':''})`)).join('');
  return days+rts+sessBtn('var(--tx2)','plus','Empty session','Add exercises as you go',go('free'));}
function openWeekSettings(){const ws=weekStart(cur);openSheet(()=>({title:'Weekly target',body:`<p class="muted">Training days you aim for each week. A training day is any day with a logged session or marked as trained. Exam weeks drop to 2 automatically. Days you mark as sick lower that week's target, and rest days never count against you.</p>
  <div class="chiprow" style="margin:6px 0 16px">${[2,3,4,5,6].map(n=>`<button class="chip${P().weeklyTarget===n?' on':''}" style="min-width:56px;justify-content:center" onclick="setPref('weeklyTarget',${n})">${n}</button>`).join('')}</div>
  <div class="li" style="--c:var(--violet)"><span class="qi">${ic('pause')}</span><span class="lt"><b>Pause this week</b><span>Ill, away or a heavy deadline week? Your streak carries on.</span></span>
    <button class="tgl${weekPaused(ws)?' on':''}" onclick="togglePauseWeek('${ws}')" role="switch" aria-checked="${weekPaused(ws)}" aria-label="Pause this week"></button></div>`,foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`}));}

function reviewPrompt(){const dow=new Date().getDay();if(cur!==todayStr()||(dow!==0&&dow!==1))return '';
  const ws=dow===0?weekStart(todayStr()):shift(weekStart(todayStr()),-7),r=weekReview(ws);
  return `<div class="st">Your week</div><button class="card review" style="text-align:left;width:100%;display:block" onclick="openReview('${ws}')">
    <div class="muted small">${r.label}</div><div class="vd">${esc(r.verdict)}</div>
    <div class="row muted small">${ic('right')} See your weekly review</div></button>`;}

/* ---------- quick logs ---------- */
function quickTick(){toggleTick('creatine');const on=tickOn('creatine');if(on){const n=tickStreak('creatine');toast('Creatine logged',n>1?`${n}-day streak`:'Nice. Same time tomorrow.');}}
function openLog(k){if(k==='food'&&needMacroAsk()){openMacroAsk();return;}if(k==='sleep')sleepTipSeen();if(k==='reading'){openBooks();return;}if(k==='journal'){openJournal(cur);return;}if(k==='study'){openStudy();return;}const f={sleep:sheetSleep,food:sheetFood,steps:sheetSteps,weight:sheetWeight,mood:sheetMood,soreness:sheetSoreness,measure:sheetMeasure,reading:sheetReading}[k];if(f)openSheet(f);}
function openLogMore(){openSheet(()=>({title:'Log something else',body:`<div class="list">${P().weightHome?'':`<button class="li" style="--c:#C3CBD8" onclick="swapSheet(sheetWeight)"><span class="qi">${ic('scale')}</span><span class="lt"><b>Weigh-in</b><span>Private. Stays hidden unless you choose to show it.</span></span>${D.weight[cur]!==undefined?`<span class="tag good">${ic('check')} Done</span>`:ic('right','chev')}</button>`}${MORE.filter(m=>m.k!=='reading'||homeOn('reading')||(D.shelf||[]).length).map(m=>`<button class="li" style="--c:${m.c}" onclick="${m.k==='reading'?'openBooks()':`swapSheet(${{soreness:'sheetSoreness',measure:'sheetMeasure'}[m.k]})`}"><span class="qi">${ic(m.i)}</span><span class="lt"><b>${m.l}</b><span>${m.s}</span></span>${moreDone(m.k)?`<span class="tag good">${ic('check')} Done</span>`:ic('right','chev')}</button>`).join('')}</div>`}));}
function moreDone(k){return k==='soreness'?Object.keys((D.soreness||{})[cur]||{}).length>0:k==='measure'?Object.values((D.measurements||{})[cur]||{}).some(v=>v!=null):
  k==='study'?((D.study[cur]||[]).length>0):k==='reading'?((D.books[cur]||[]).length>0):false;}
const DONE_FOOT=`<button class="btn pri" onclick="closeSheet()">Done</button>`;
function sheetWeight(){const v=D.weight[cur];
  return {title:'Weigh-in',body:`<div class="row" style="align-items:flex-start;margin-bottom:14px">${ic('eyeoff')}<p class="muted small" style="margin:0">Private by default: your weight stays off Today unless you turn on the weight chart in Your goals, and everywhere else it stays hidden until you tap Show.</p></div>
    <div class="field"><label for="w-in">Body weight (${U()})</label><div class="row"><input id="w-in" class="inp num${P().hideWeight?' masked':''}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${v!==undefined?inU(v):''}" placeholder="${U()}" onchange="logWeight(this.value)">
      <button class="iconbtn" onclick="toggleMask(this)" aria-label="Show the number while typing" aria-pressed="${!P().hideWeight}">${ic(P().hideWeight?'eye':'eyeoff')}</button></div></div>
    ${v!==undefined?`<button class="btn danger block hold" style="margin-top:12px" data-hold="setW('');toast('Weigh-in removed')" aria-label="Hold to remove this weigh-in">${ic('trash')} Hold to remove weigh-in</button>`:''}`,foot:DONE_FOOT};}
function logWeight(raw){const v=String(raw||'').replace(',','.').trim();if(v===''){setW('');return;}const n=fromU(parseFloat(v));
  if(isNaN(n)||n<25||n>350){toast("That doesn't look right",`Enter your weight in ${U()}, e.g. ${isLb()?'181.5':'82.4'}`,'bad');return;}setW(String(Math.round(n*100)/100));toast('Weigh-in saved',P().hideWeight?'Kept private':'');}
function toggleMask(b){const i=document.getElementById('w-in');if(!i)return;const m=i.classList.toggle('masked');b.innerHTML=ic(m?'eye':'eyeoff');b.setAttribute('aria-pressed',String(!m));}
function sheetMood(){const e=D.dailyScore[cur]||{score:null,notes:''},s=e.score;
  return {title:'How was today?',body:`<div class="faces">${MOODS.map(m=>`<button class="face${s!=null&&moodLabel(s)===m.l?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${s!=null&&moodLabel(s)===m.l}">${faceSVG(m.v)}${m.l}</button>`).join('')}</div>
    <div class="field" style="margin-top:14px"><label for="mood-n">What made it that kind of day? <span class="muted">(optional)</span></label><textarea id="mood-n" class="inp" style="min-height:90px" oninput="sSn('dailyScore',this.value)">${esc(e.notes||'')}</textarea></div>`,foot:DONE_FOOT};}
function sheetSoreness(){const s=(D.soreness||{})[cur]||{};
  return {title:'Soreness',back:'openLogMore()',body:`<p class="muted small" style="margin-top:0">Tap how each area feels.</p>${SORE_PARTS.map(p=>`<div class="field" style="margin-bottom:12px"><span class="lab">${p}</span><div class="chiprow">${SORE_LVL.map((l,i)=>`<button class="chip${s[p]===i?' on':''}" onclick="sSore('${p}',${i})">${l}</button>`).join('')}</div></div>`).join('')}`,foot:DONE_FOOT};}
function sheetMeasure(){const m=(D.measurements||{})[cur]||{};
  return {title:'Measurements',back:'openLogMore()',body:`<div class="stack">${MEAS_FIELDS.map(([k,l])=>`<div class="field"><label for="ms-${k}">${l}</label><input id="ms-${k}" class="inp num" type="number" inputmode="decimal" step="0.1" value="${m[k]!=null?m[k]:''}" onchange="sMeas('${k}',this.value)"></div>`).join('')}</div>`,foot:DONE_FOOT};}

/* ==== 07-train.js ==== */
/* =====================================================================
   Train: thumb-first logging. Every set shows today's target; one tap on
   the big check logs it. Values open a large number pad. Rest starts on
   its own, beeps when done. Swaps, pain flags, supersets live in a menu.
   ===================================================================== */
let JUST=null,ELAPSED_H=null;

function vTrain(){
  const w=D.workouts[cur];
  if(!w||!w.type)return trainPicker();
  if(!isTrainingType(w.type))return `<header class="hdr"><div><h1>Train</h1><div class="sub">${longDate(cur)}</div></div></header>${pastPill()}
    <section class="card start"><div class="k">${ic(w.type==='rest'?'bed':'alert')} ${w.type==='rest'?'Rest day':'Missed session'}</div><div class="t">${w.type==='rest'?'Enjoy the recovery':'Logged as missed'}</div>
    <div class="s">${w.type==='rest'?'Rest days never break your weekly streak.':'Your weekly target is what counts.'}</div>
    <div class="acts" style="grid-template-columns:1fr"><button class="btn" onclick="openSessionPicker()">Train after all</button></div></section>`;
  const st=sessionStats(cur),mins=w.start?Math.max(1,Math.round(((w.end||Date.now())-w.start)/60000)):null;
  const tg=w.exercises.map((e,i)=>({e,i}));
  const next=nextSetPos(),oi=openIdx(),oss=oi!=null&&w.exercises[oi]?w.exercises[oi].ss:null,isOpen=i=>i===oi||(oss&&w.exercises[i].ss===oss);
  return `<header class="sess-h"><div><div class="tt">${esc(tLabel(w.type,w))}${w.short?' <span class="tag" style="vertical-align:middle">Short</span>':''}</div>
      <div class="ss"><span id="elapsed">${w.end?'Finished · ':''}${mins?mins+' min · ':''}</span>${st.sets} of ${st.total} sets</div>${etaHTML()}</div>
    <button class="iconbtn" onclick="openSessionMenu()" aria-label="Session options">${ic('more')}</button></header>
  ${pastPill()}${tipHTML('session')}
  <div class="prog" style="margin:-4px 0 14px;--xc:${exColour()}"><i style="width:${st.total?Math.round(st.sets/st.total*100):0}%"></i></div>${sgHTML()||lateHTML()}
  ${w.mode&&!['normal','easy','push'].includes(w.mode)?`<button class="modebar" style="width:100%;text-align:left" onclick="openModeInfo()">${ic(w.mode==='maintain'?'cap':w.mode==='easy'?'moon':w.mode==='ret'?'history':w.mode==='deload'?'pause':'bolt')}<span class="grow"><b>${MODE_COPY[w.mode]||'Normal day'}</b>${w.mode==='push'?' · targets go up where you earned it':''}</span>${ic('info')}</button>`:''}
  ${restHead()}
  <div class="exs" style="--xc:${exColour()}">${tg.length?tg.map(({e,i})=>isOpen(i)?exCard(e,i,next):exLine(e,i)).join(''):`<div class="card">${emptyState('lift','No exercises yet','Add the first one and log your sets as you go.')}</div>`}</div>
  <button class="addex" onclick="openAddExercise()">${ic('plus')} Add exercise</button>
  ${w.end?`<div class="card" style="margin-top:12px"><b>Session finished</b><div class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved</div>
     <div class="row" style="margin-top:12px"><button class="btn grow" onclick="resumeSession()">${ic('play')} Resume</button><button class="btn grow" onclick="openFinish(true)">Summary</button></div></div>`
   :`<button class="btn pri big block finish" style="margin-top:12px;--xc:${exColour()}" onclick="openFinish()">${ic('check')} ${w.back||cur!==todayStr()?'Done':'Finish workout'}</button>`}`;
}
function openModeInfo(){const w=D.workouts[cur];openSheet(()=>({title:MODE_COPY[w.mode]||'Today\'s plan',body:`<p class="muted">${w.mode==='maintain'?'It\'s exam season, so the plan holds your weights steady with two working sets per exercise. That keeps your strength while you revise.':
  w.mode==='deload'?'This is a planned lighter week. Targets are about 90% of your last weights with a rep in hand. Next week your normal targets are back.':
  w.mode==='ret'?'You\'ve had a few weeks off, so today\'s targets start at about 90% of your last weights. They build back up from your next session.':
  w.mode==='easy'?'Targets kept last session\'s weights.':
  'Targets use double progression: add a rep each session until you reach the top of your usual range, then add weight and start again from the bottom.'}</p>
  <p class="muted">Every target is a suggestion. Type over it whenever you like.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">Got it</button>`}));}

/* the first set not yet logged gets a highlighted check, so you always know what to tap */
function nextSetPos(){const w=D.workouts[cur];if(!w||w.end)return null;
  for(let i=0;i<w.exercises.length;i++){const e=w.exercises[i];if(e.skipped)continue;if(e.warmup&&!setClosed(e.warmup))return i+':w';for(let j=0;j<e.sets.length;j++)if(!setClosed(e.sets[j]))return i+':'+j;}
  return null;}
function musclesLine(name){const m=muscleOf(name);if(!m)return '';const ks=Object.entries(m).sort((a,b)=>b[1]-a[1]).filter(([,v])=>v>=.5).slice(0,2).map(([k])=>muscleName(k));return ks.join(', ');}
function exCard(e,i,next){
  const w=D.workouts[cur],pain=painInfo(e.name,cur),prior=bestBefore(e.name,cur);
  const hist=exHistory(e.name,cur,1)[0];
  const tg=e.skipped?null:targetsFor(e.name,e.sets.length,w.mode||'normal');
  const ssc=e.ss?' ss'+e.ss:'';
  if(e.skipped)return `<div class="ex skipped${ssc}" id="ex-${i}"><div class="exh"><div class="exn"><b style="text-decoration:line-through">${esc(e.name)}</b><span>Skipped${e.skipTag?' · '+esc(e.skipTag):''}${e.reason?' · '+esc(e.reason):''}</span></div>
    <button class="btn" style="min-height:48px" onclick="sk(${i},false)">Undo</button></div></div>`;
  const rows=[],prev=hist?doneSets(hist.e):[];
  if(e.warmup)rows.push(setRow(e,i,'w',e.warmup,0,next,null));
  e.sets.forEach((s,j)=>rows.push(setRow(e,i,j,s,prior,next,prev[j]||null)));
  const vs=prev.length?sessionVs(e,prev):null;
  const ml=musclesLine(e.name);
  return `<div class="ex${ssc}" id="ex-${i}">${e.ss?`<div class="ssl">${ic('link')} Superset ${e.ss}</div>`:''}
    <div class="exh"><button class="exn" onclick="openExercise(${i})"><b>${esc(e.name)}</b><span>${ml?esc(ml)+' · ':''}${planRange(e.name)?repsTxt({lo:planRange(e.name)[0],hi:planRange(e.name)[1]})+' reps · ':''}${hist?'last '+nice(hist.d).a:'new exercise'}${e.swappedFrom?' · swapped in':''}</span></button>
      ${vs?`<span class="vs ${vs.cls}" aria-label="${vs.label}">${vs.glyph} ${vs.txt}</span>`:''}
      <button class="iconbtn" onclick="openExMenu(${i})" aria-label="Options for ${esc(e.name)}">${ic('more')}</button></div>${esHTML(e,i)}
    ${pain&&!e.painAck?`<div class="warnb">${ic('alert')}<span class="grow">Pain noted ${nice(pain.d).a}${pain.note&&pain.note!=='Pain flagged'?': '+esc(pain.note):''}</span><button class="btn" onclick="openSwap(${i})">Swap</button></div>`:''}
    ${tg&&tg.why&&!['ret','deload','maintain'].includes(tg.mode)?`<div class="why">${ic('target')}<span>${esc(tg.why)}</span></div>`:''}
    ${(()=>{if(!isBarbell(e.name))return '';const nx=e.sets.find(x=>!isDone(x))||e.sets[e.sets.length-1],pw=nx?num0(num0(nx.weight)!=null?nx.weight:nx.tw):null,nm=JSON.stringify(e.name).replace(/"/g,'&quot;');return pw?`<button class="plates3" onclick="openBarView({name:${nm},w:${pw}})" aria-label="See the plates for ${kg(pw)} ${U()}"><b>${kg(pw)} ${U()}</b><span>${esc(sideLabel(pw))}</span><span class="pdots">${plateDots(pw)}</span></button>`:'';})()}
    <div class="sets">${rows.join('')}</div>
    <div class="exf"><button class="btn" onclick="addSetTo(${i})">${ic('plus')} Set</button><button class="btn" onclick="startRest(restFor(${JSON.stringify(e.name).replace(/"/g,'&quot;')}).secs,${JSON.stringify(e.name).replace(/"/g,'&quot;')},${JSON.stringify(e.name).replace(/"/g,'&quot;')})">${ic('timer')} Rest ${fmtRest(restFor(e.name).secs)}</button></div></div>`;
}
/* ---------- T2.2: one open exercise, the rest as single lines ---------- */
let EX_OPEN=null;
function exColour(){const w=D&&D.workouts[cur];return w&&planDay(w.type)?typeCol(w.type):'var(--papaya)';}
function openIdx(){const w=D.workouts[cur];if(!w)return null;if(EX_OPEN!=null&&w.exercises[EX_OPEN]&&!w.exercises[EX_OPEN].skipped)return EX_OPEN;const n=nextSetPos();return n?+n.split(':')[0]:null;}
function exLine(e,i){const ds=doneSets(e),all=e.sets.length,done=all>0&&ds.length===all;
  const w0=ds.length?Math.max(...ds.map(x=>+x.weight||0)):(()=>{const x=e.sets[0]||{};const v=num0(x.weight);return v!=null?v:num0(x.tw);})();
  return `<button class="exl${done?' done':''}${e.skipped?' skipped':''}" id="ex-${i}" data-k="exl-${i}" onclick="exOpen(${i})" aria-label="Open ${esc(e.name)}"><span class="exl-c">${done?ic('check'):ds.length?`<i style="--p:${Math.round(ds.length/all*100)}%"></i>`:''}</span>
    <span class="exl-t"><b>${esc(e.name)}</b><span>${e.skipped?'Skipped':`${ds.length&&!done?ds.length+' of ':''}${plural(all,'set')}${w0?' · '+kg(w0)+' '+U():''}`}</span></span>${ic('right','chev')}</button>`;}
function exOpen(i){EX_OPEN=i;refresh();setTimeout(()=>{const el=document.getElementById('ex-'+i);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});},60);}
/* ---------- T2.2: the rest timer takes over the session header ---------- */
const RR=58,RRC=2*Math.PI*RR;
function restHead(){if(!REST.total)return '';const nx=nextSetPos(),w=D.workouts[cur],e=nx&&w?w.exercises[+nx.split(':')[0]]:null;
  return `<section class="rring" id="rring" data-k="rring" style="--c:${exColour()}" role="timer" aria-label="Rest timer">
    <div class="rr-dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="${RR}" fill="none" stroke="color-mix(in srgb,var(--c) 22%,transparent)" stroke-width="9"/><circle class="rr-arc" cx="66" cy="66" r="${RR}" fill="none" stroke="var(--c)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${RRC.toFixed(1)}" transform="rotate(-90 66 66)"/></svg>
      <button class="rr-t" onclick="openRestSet()" aria-label="Set the rest time exactly">0:00</button></div>
    <div class="rr-side"><span class="rr-k">Rest</span><b class="rr-l">${esc(REST.label||'')}</b><span class="rr-n">${e?'Next: '+esc(e.name):'Last set done'}</span>
      <div class="rr-b"><button onclick="restAdj(-15)" aria-label="15 seconds less">−15</button><button onclick="restAdj(15)" aria-label="15 seconds more">+15</button><button class="sk" onclick="stopRest()">Skip</button></div></div></section>`;}
function restRingTick(){const r=document.getElementById('rring');if(!r||!REST.total)return;const left=Math.max(0,Math.ceil((REST.end-Date.now())/1000)),f=REST.done?0:Math.max(0,Math.min(1,left/REST.total));
  const a=r.querySelector('.rr-arc');if(a)a.style.strokeDashoffset=(RRC*(1-f)).toFixed(1);const t=r.querySelector('.rr-t');if(t)t.textContent=REST.done?'Go':`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  r.classList.toggle('go',REST.done);}
function restSaveState(){try{if(REST.total)localStorage.setItem(KEY+':rest',JSON.stringify({end:REST.end,total:REST.total,label:REST.label,ex:REST.ex,d:cur}));else localStorage.removeItem(KEY+':rest');}catch(e){}}
/* works offline: the page and icon are kept for no-signal opens; data stays in browser storage */
function swRegister(){try{if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').then(r=>r.update()).catch(()=>{});}catch(e){}}
function restRestore(){try{const r=JSON.parse(localStorage.getItem(KEY+':rest')||'null');if(!r||!r.end||r.d!==todayStr()||Date.now()>r.end+9000){localStorage.removeItem(KEY+':rest');return;}
  clearInterval(REST.h);REST={end:r.end,total:r.total,h:setInterval(restTick,250),label:r.label||'',done:false,goT:0,ex:r.ex||''};buildRestBar();restTick();}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&REST.total)restTick();});
window.addEventListener('scroll',()=>{if(REST.total)updateRestBar();},{passive:true});
function fmtRest(s){return s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:s+'s';}
/* green / yellow / red against the same set last session. Arrow and sign carry it too, never colour alone. */
function num0(v){return v===''||v==null||isNaN(+v)?null:+v;}
function cmpSet(s,pv){
  if(!pv)return null;const w=num0(s.weight),pw=num0(pv.weight),r=num0(s.reps),pr=num0(pv.reps),o={};
  if(w!=null&&pw!=null){const d=Math.round((w-pw)*100)/100;o.w=d>0?{c:'up',t:'▲ +'+kg(d)}:d<0?{c:'down',t:'▼ −'+kg(-d)}:{c:'same',t:'= same'};}
  if(r!=null&&pr!=null){const d=r-pr,heavier=w!=null&&pw!=null&&w>pw;o.r=d>0?{c:'up',t:'▲ +'+d}:d<0?{c:heavier?'trade':'down',t:'▼ −'+(-d)}:{c:'same',t:'= same'};}
  return o;}
/* whole-exercise verdict so far: total reps x weight on the sets done, against the same sets last time */
function sessionVs(e,prev){let up=0,down=0,same=0;
  e.sets.forEach((s,j)=>{if(!isDone(s)||!prev[j])return;const c=cmpSet(s,prev[j]);if(!c)return;const sc=(c.w?(c.w.c==='up'?2:c.w.c==='down'?-2:0):0)+(c.r?(c.r.c==='up'?1:c.r.c==='down'?-1:0):0);if(sc>0)up++;else if(sc<0)down++;else same++;});
  const n=up+down+same;if(!n)return null;
  return up>down?{cls:'up',glyph:'▲',txt:'Ahead',label:`Ahead of last time on ${up} of ${n} sets`}:down>up?{cls:'down',glyph:'▼',txt:'Behind',label:`Behind last time on ${down} of ${n} sets`}:{cls:'same',glyph:'=',txt:'Level',label:'Level with last time'};}
function setActs(i,j){return `<span class="set-acts" aria-hidden="true"><button tabindex="-1" onclick="setSkip(${i},'${j}')">${ic('skip')}<span>Skip</span></button><button tabindex="-1" class="del" onclick="setDel(${i},'${j}')">${ic('trash')}<span>Delete</span></button></span>`;}
function setSkip(i,j){const st=getSet(i,j==='w'?'w':+j);if(!st)return;histCommit();HIST_LABEL='Set skipped';st.skip=true;SET_OPEN=null;save();histCommit();showUndo('Set skipped',HIST.length?HIST[HIST.length-1].t:Date.now());refresh();
  const w=D.workouts[cur],ex=w&&w.exercises[i];if(ex&&ex.sets.every(setClosed)&&(!ex.warmup||setClosed(ex.warmup))&&EX_OPEN===i){EX_OPEN=null;refresh();}}
function setUnskip(i,j){const st=getSet(i,j==='w'?'w':+j);if(!st)return;histCommit();HIST_LABEL='Set brought back';delete st.skip;save();refresh();}
function setDel(i,j){const w=D.workouts[cur],e=w&&w.exercises[i];if(!e)return;SET_OPEN=null;snapUndo('Set');if(j==='w')e.warmup=null;else{e.sets.splice(+j,1);if(!e.sets.length)e.sets.push({reps:'',weight:''});}save();refresh();}
let SET_OPEN=null;
function setRow(e,i,j,s,prior,next,pv){
  const done=isDone(s),isW=j==='w',cmp=done&&!isW?cmpSet(s,pv):null;
  const lastW=!done&&pv&&num0(pv.weight)!=null?`<span class="cmp last">last ${kg(pv.weight)}</span>`:'',lastR=!done&&pv&&num0(pv.reps)!=null?`<span class="cmp last">last ${pv.reps}</span>`:'';
  const cw=cmp&&cmp.w?`<span class="cmp ${cmp.w.c}">${cmp.w.t}</span>`:lastW,cr=cmp&&cmp.r?`<span class="cmp ${cmp.r.c}">${cmp.r.t}</span>`:lastR;
  const prT=done&&!isW?setPRTypes(e.name,s,cur):[],pb=prT.length>0,prL=pb?PR_SHORT[prT.includes('heavy')?'heavy':prT.includes('e1')?'e1':'reps']:'';
  const bwL=isBW(e.name),showW=s.weight!==''&&s.weight!=null?kg(s.weight):(!done&&s.tw!=null&&s.tw!==''?kg(s.tw):bwL?'BW':'—');
  const tW=!(s.weight!==''&&s.weight!=null)&&!done&&s.tw!=null&&s.tw!=='';
  const showR=done?String(s.reps):(s.reps!==''&&s.reps!=null?String(s.reps):(s.tr!=null&&s.tr!==''?String(s.tr):'—'));
  const tR=!done&&!(s.reps!==''&&s.reps!=null)&&s.tr!=null&&s.tr!=='';
  const key=i+':'+j,isNext=next===key,just=JUST===key;
  /* one marker per set: pain matters most, then failure, then drop. The pad lists all of them. */
  const tags=!done||isW?'':pb?`<span class="tg pr">${prL}</span>`:s.unsure?`<span class="tg f">${s.xpr?'Not a PR':'Check'}</span>`:s.pain?'<span class="tg p">Pain</span>':s.failed?'<span class="tg f">Fail</span>':s.drop?'<span class="tg d">Drop</span>':'';
  if(s.skip)return `<div class="set skipped" data-k="set-${i}-${j}"><button class="sl${isW?' w':''}" onclick="setUnskip(${i},'${j}')" aria-label="Skipped. Tap to bring back">${isW?'W':(j+1)}</button>
    <button class="skipline" onclick="setUnskip(${i},'${j}')">Skipped <span>Tap to bring back</span></button>${setActs(i,j)}</div>`;
  return `<div class="set${done?' done':''}${pb?' pb':''}${just?' just':''}" data-k="set-${i}-${j}">${setActs(i,j)}
    <button class="sl${isW?' w':''}" onclick="openPad(${i},'${j}')" aria-label="${isW?'Warm-up':'Set '+(j+1)} details">${isW?'W<small>warm</small>':(j+1)}${tags}</button>
    <button class="val${tW?' tgt':''}${cmp&&cmp.w?' c-'+cmp.w.c:''}" onclick="openPad(${i},'${j}','weight')" aria-label="${bwL?'Added weight. Leave empty for bodyweight only':'Weight'}"><span class="vn">${showW}<small>${showW==='BW'?'':(bwL?'+':'')+U()}</small></span>${cw}</button>
    <button class="val${tR?' tgt':''}${cmp&&cmp.r?' c-'+cmp.r.c:''}" onclick="openPad(${i},'${j}','reps')" aria-label="Reps"><span class="vn">${showR}<small>reps</small></span>${cr}</button>
    <button class="chk" style="${isNext?'border-color:var(--xc,var(--papaya));color:var(--xc,var(--papaya-hi));box-shadow:0 0 0 3px color-mix(in srgb,var(--xc,var(--papaya)) 22%,transparent)':''}" onclick="tapCheck(${i},'${j}')" aria-label="${done?'Edit this set':'Log this set'}">${pb?ic('trophy'):ic('check')}</button></div>`;
}
function getSet(i,j){const e=D.workouts[cur].exercises[i];return j==='w'?e.warmup:e.sets[+j];}
function tapCheck(i,j){
  unlockAudio();const s=getSet(i,j);if(!s)return;
  if(isDone(s)){openPad(i,j);return;}
  if((s.weight===''||s.weight==null)&&s.tw!=null&&s.tw!=='')s.weight=s.tw;
  if((s.reps===''||s.reps==null)&&s.tr!=null&&s.tr!=='')s.reps=s.tr;
  if(!isDone(s)){openPad(i,j,'reps');return;}
  completeSet(i,j);
}
function prCelebrate(e,s,j,b){const t=setPRTypes(e.name,s,cur);if(!t.length)return;
  const others=e.sets.filter((x,k)=>k!==+j&&isDone(x)&&!x.unsure),type=t.includes('heavy')?'heavy':t.includes('e1')?'e1':'reps';
  const beatsToday=type==='heavy'?others.every(x=>+x.weight<+s.weight):type==='e1'?others.every(x=>e1rm(+x.weight,+x.reps)<e1rm(+s.weight,+s.reps)):others.every(x=>+x.weight!==+s.weight||+x.reps<+s.reps);
  const key=cur+'|'+e.name+'|'+type+'|'+s.weight+'x'+s.reps;if(!beatsToday||CELEBRATED.has(key))return;CELEBRATED.add(key);celebratePB(e.name,+s.weight,+s.reps,b.heavy,type,b);}
let PRCHK=null;
function openPrCheck(i,j){PRCHK={i,j};openSheet(sheetPrCheck,{noFocus:true,onClose:()=>{PRCHK=null;}});}
function sheetPrCheck(){if(!PRCHK)return null;const w=D.workouts[cur],e=w&&w.exercises[PRCHK.i],s=getSet(PRCHK.i,PRCHK.j);if(!e||!s)return null;const b=bestsBefore(e.name,cur);
  return {title:'Check this set?',body:`<p class="muted" style="margin-top:0">${esc(e.name)}: <b style="color:var(--tx)">${kg(s.weight)} ${U()} × ${s.reps}</b> would put your estimated max at ${kg(Math.round(e1rm(+s.weight,+s.reps)))} ${U()}, up from ${kg(Math.round(b.e1))}. That's a jump of over 20%.</p><p class="muted small">If it's right, it counts as a PR. If it's a typo, fix it first.</p>`,
    foot:`<button class="btn" onclick="const c=PRCHK;closeSheet(true);openPad(c.i,c.j==='w'?'w':c.j)">Fix it</button><button class="btn pri" onclick="prConfirm()">It's right</button>`};}
function prConfirm(){const c=PRCHK;if(!c)return;const w=D.workouts[cur],e=w.exercises[c.i],s=getSet(c.i,c.j);delete s.unsure;s.checked=true;save();closeSheet(true);refresh();prCelebrate(e,s,c.j,bestsBefore(e.name,cur));}
function completeSet(i,j){
  const w=D.workouts[cur],e=w.exercises[i],s=getSet(i,j);
  if(!w.back){s.t=Date.now();w.start=w.start||Date.now();}delete w.end;
  JUST=i+':'+j;save();refresh();setTimeout(()=>{JUST=null;},900);
  if(j!=='w'&&s.weight!==''&&!isNaN(+s.weight)){
    const b=bestsBefore(e.name,cur);
    /* typo guard: a jump of more than 20% in estimated max is checked before it counts */
    if(b.e1>0&&+s.reps>0&&e1rm(+s.weight,+s.reps)>b.e1*1.2&&!s.checked){s.unsure=true;save();refresh();openPrCheck(i,j);return;}
    prCelebrate(e,s,j,b);
    if(+s.reps>0)setTimeout(()=>{try{checkLevelUp(e.name,s.weight,s.reps);}catch(_){}},PB_DELAY);
  }
  {const ex=w.exercises[i];if(ex.sets.every(setClosed)&&(!ex.warmup||setClosed(ex.warmup))){if(EX_OPEN===i)EX_OPEN=null;refresh();const n=openIdx();if(n!=null&&n!==i)setTimeout(()=>{const el=document.getElementById('ex-'+n);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});},280);}}
  if(w.back)return; /* filled in after the fact: no rest timer */
  /* smart skip: no timer on past days, or when sets are ticked seconds apart (logging after the workout) */
  if(cur!==todayStr())return;
  {const now=Date.now(),others=w.exercises.flatMap(x=>[x.warmup,...x.sets]).filter(x=>x&&x!==s&&x.t).map(x=>+x.t),prevT=others.length?Math.max(...others):0;
   if(prevT&&now-prevT<8000){if(REST.total)stopRest();return;}}
  /* supersets: go straight to the partner exercise, rest after the round */
  if(e.ss&&j!=='w'){const k=w.exercises.findIndex((x,ix)=>ix>i&&x.ss===e.ss&&!x.skipped&&x.sets[+j]&&!isDone(x.sets[+j]));
    if(k>-1){toast(`Now: ${w.exercises[k].name}`,'Superset, no rest in between');const el=document.getElementById('ex-'+k);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'center'});return;}}
  if(P().restMode==='off')return;
  const r=j==='w'?{secs:60,learned:false}:restFor(e.name);
  startRest(r.secs,e.name,e.name);
  if(!nextSetPos())setTimeout(()=>toast('All sets logged','Tap Finish workout when you are done.'),400);
}

/* ---------- number pad ---------- */
let PAD=null;
function openPad(i,j,field){
  const s=getSet(i,j);if(!s)return;
  PAD={i,j:String(j),field:field||'weight',w:s.weight===''||s.weight==null?'':inU(s.weight),r:s.reps===''||s.reps==null?'':String(s.reps),
    fresh:{weight:true,reps:true},rpe:s.rpe||null,drop:!!s.drop,failed:!!s.failed,pain:!!s.pain,wasDone:isDone(s)};
  openSheet(sheetPad,{onClose:()=>{if(PAD&&!PAD.committed)commitPad(false);PAD=null;}});
}
/* T2.4: one simple panel. Two steppers, two quick buttons, Done. The keypad only appears when you tap a number. */
function padVal(f){const s=getSet(PAD.i,PAD.j),v=f==='weight'?PAD.w:PAD.r;if(v!==''&&v!=='.')return +v;const t=f==='weight'?s.tw:s.tr;return t!=null&&t!==''?(f==='weight'?+inU(t):+t):null;}
function padLast(){const w=D.workouts[cur],e=w&&w.exercises[PAD.i];if(!e||PAD.j==='w')return null;const h=exHistory(e.name,cur,1)[0];if(!h)return null;const ds=doneSets(h.e);return ds.length?ds[Math.min(+PAD.j,ds.length-1)]:null;}
/* quick buttons above Done: last time's set (or the set before this one today), and +2.5 kg on what's showing */
function padPrev(){const w=D.workouts[cur],e=w&&w.exercises[PAD.i];if(!e)return null;if(PAD.j==='w')return null;const j=+PAD.j;for(let k=j-1;k>=0;k--){const s=e.sets[k];if(s&&isDone(s))return s;}return null;}
function padQuick(last){const src=last||padPrev(),inc=isLb()?5:2.5;
  return `<div class="ps-q ps-qf">${src?`<button onclick="padSet(${+src.weight||0},${+src.reps||0})">${last?'Same as last time':'Same as last set'}</button>`:`<button disabled aria-disabled="true">Same as last time</button>`}<button onclick="padBump('weight',${inc})">+${isLb()?'5 lb':'2.5 kg'}</button></div>`;}
function padSet(w,r){if(w!=null){PAD.w=String(Math.round(inU(w)*100)/100);PAD.fresh.weight=true;}if(r!=null){PAD.r=String(r);PAD.fresh.reps=true;}PAD.kp=null;renderSheet();}
function padInc(){const w=D.workouts[cur],e=w.exercises[PAD.i];return isLb()?5:(/dumbbell|\bdb\b/i.test(e.name)?2:2.5);}
function padBump(f,d){const key=f==='weight'?'w':'r',v=padVal(f)||0;PAD[key]=String(Math.max(0,Math.round((v+d)*100)/100));PAD.fresh[f]=true;PAD.kp=null;renderSheet();}
function padKp(f){PAD.kp=PAD.kp===f?null:f;PAD.field=f;PAD.fresh[f]=true;renderSheet();}
function sheetPad(){
  if(!PAD)return null;const w=D.workouts[cur];if(!w)return null;const e=w.exercises[PAD.i];const s=getSet(PAD.i,PAD.j);if(!e||!s)return null;
  const isW=PAD.j==='w',last=padLast(),inc=padInc(),wv=padVal('weight'),rv=padVal('reps'),kgv=wv!=null?fromU(wv):0;
  const step=(f,label,v,unit,d)=>`<div class="ps"><span class="ps-l">${label}</span><div class="ps-row"><button class="ps-b" onclick="padBump('${f}',-${d})" aria-label="${label} down ${d}">−</button>
      <button class="ps-v${PAD.kp===f?' on':''}${(f==='weight'?PAD.w:PAD.r)===''?' tgt':''}" onclick="padKp('${f}')" aria-label="Type the ${label.toLowerCase()}">${v!=null?esc(f==='weight'?kg(fromU(v)):String(v)):'—'}<small>${unit}</small></button>
      <button class="ps-b" onclick="padBump('${f}',${d})" aria-label="${label} up ${d}">+</button></div></div>`;
  const lastTxt=last?`${last.weight!==''&&last.weight!=null?kg(last.weight)+' '+U()+' × ':''}${last.reps}`:'';
  return {title:esc(e.name),noFocus:true,body:`<div class="ps-sub">${isW?'Warm-up':'Set '+(+PAD.j+1)+' of '+e.sets.length}${lastTxt?` · last time ${lastTxt}`:''}</div>
    ${step('weight','Weight',wv,U(),inc)}${step('reps','Reps',rv,'',1)}
    ${PAD.kp?`<div class="np-keys">${['1','2','3','4','5','6','7','8','9',PAD.kp==='weight'?'.':'','0','del'].map(k=>k===''?'<span></span>':`<button onclick="padKey('${k}')" aria-label="${k==='del'?'Delete':k}">${k==='del'?ic('left'):k}</button>`).join('')}</div>`:''}
    ${isW||PAD.kp?'':`<button class="ps-more" onclick="PAD.more=!PAD.more;renderSheet()" aria-expanded="${!!PAD.more}">${PAD.more?'Fewer options':'Mark this set…'}</button>
    ${PAD.more?`<div class="np-opts"><div class="chiprow">${[['drop','Drop set'],['failed','Went to failure'],['pain','Felt pain']].map(([k,l])=>`<button class="chip${PAD[k]?' on':''}" aria-pressed="${!!PAD[k]}" onclick="PAD.${k}=!PAD.${k};renderSheet()">${PAD[k]?ic('check'):''}${l}</button>`).join('')}</div>
      <div class="lab" style="margin:6px 0 4px">How hard? <span class="muted">(10 = nothing left)</span></div><div class="chiprow">${[6,7,8,9,10].map(n=>`<button class="chip${PAD.rpe===n?' on':''}" onclick="PAD.rpe=PAD.rpe===${n}?null:${n};renderSheet()">${n}</button>`).join('')}</div></div>`:''}`}`,
    foot:padQuick(last)+(PAD.wasDone?`<button class="btn danger" onclick="padClear()">${ic('trash')} Clear</button><button class="btn pri" onclick="commitPad(false,true)">Done</button>`
      :`<button class="btn pri big block" onclick="commitPad(true,true)">${ic('check')} Done</button>`)};
}
function padField(f){PAD.field=f;PAD.fresh[f]=true;renderSheet();}
function padKey(k){const f=PAD.field,key=f==='weight'?'w':'r';let v=PAD[key];
  if(k==='del'){v=PAD.fresh[f]?'':v.slice(0,-1);}
  else if(k==='.'){if(PAD.fresh[f])v='0.';else if(!v.includes('.'))v=(v||'0')+'.';}
  else{v=PAD.fresh[f]?k:(v==='0'?k:v+k);if(v.replace('.','').length>5)return;}
  PAD.fresh[f]=false;PAD[key]=v;if(PAD.kp)PAD.field=PAD.kp;
  renderSheet();}
function padStep(d){const f=PAD.field,key=f==='weight'?'w':'r',s=getSet(PAD.i,PAD.j);
  let base=PAD[key]!==''?+PAD[key]:(f==='weight'?+(inU(s.tw||0)||0):+(s.tr||0));base=Math.max(0,Math.round((base+d)*100)/100);PAD[key]=String(base);PAD.fresh[f]=true;renderSheet();}
function padClear(){const s=getSet(PAD.i,PAD.j);s.reps='';s.weight='';delete s.t;delete s.rpe;delete s.drop;delete s.failed;delete s.pain;PAD.committed=true;save();closeSheet();}
function commitPad(complete,close){
  if(!PAD)return;const s=getSet(PAD.i,PAD.j);if(!s)return;
  const num=v=>v===''||v==='.'?'':Math.round(parseFloat(v)*100)/100;
  if(PAD.w!==''||!PAD.fresh.weight)s.weight=num(PAD.w)===''?'':(isLb()?fromU(num(PAD.w)):num(PAD.w));
  if(PAD.r!==''||!PAD.fresh.reps)s.reps=num(PAD.r);
  if(PAD.j!=='w'){['drop','failed','pain'].forEach(k=>{if(PAD[k])s[k]=true;else delete s[k];});if(PAD.rpe)s.rpe=PAD.rpe;else delete s.rpe;}
  const i=PAD.i,j=PAD.j;PAD.committed=true;
  if(complete){if((s.weight===''||s.weight==null)&&s.tw!=null&&s.tw!=='')s.weight=s.tw;if((s.reps===''||s.reps==null)&&s.tr!=null&&s.tr!=='')s.reps=s.tr;}
  save();
  if(close){closeSheet(true);}
  if(complete&&isDone(s))completeSet(i,j);else refresh();
}

/* ---------- exercise menu, swap, add, rename ---------- */
let EXM_MORE=false;
function openExMenu(i){EXM_MORE=false;openSheet(()=>sheetExMenu(i));}
function sheetExMenu(i){const w=D.workouts[cur],e=w&&w.exercises[i];if(!e)return null;const pf=!!e.pain,ssOn=e.ss&&w.exercises[i+1]&&w.exercises[i+1].ss===e.ss,wp=wuPref(e.name);
  const it=(icn,c,t,s,fn,cls)=>`<button class="li${cls?' '+cls:''}" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${s?`<span>${s}</span>`:''}</span></button>`;
  return {title:esc(e.name),body:`<div class="list"><button class="li" style="--c:var(--tx2)" onclick="openExSet(${i})"><span class="qi">${ic('gear')}</span><span class="lt"><b>${esGet(e.name)?'Settings':'Add settings'}</b><span>${esc(esLine(esGet(e.name))||'Seat, pin, incline, handles')}</span></span></button>
    ${it('swap','var(--blue)','Swap exercise','Machine taken? Same muscles, different move',`openSwap(${i})`)}
    ${it('skip','var(--yellow)','Skip it today','',`openSkip(${i})`)}
    ${it('trash','var(--red)','Remove from session','',`closeSheet(true);rmEx(${i})`,'danger')}
    <button class="li" style="--c:var(--tx2)" onclick="EXM_MORE=!EXM_MORE;renderSheet()" aria-expanded="${EXM_MORE}"><span class="qi">${ic('more')}</span><span class="lt"><b>More</b><span>Warm-up, pain flag, superset, reorder, rename</span></span>${ic('chev','chev')}</button>
    ${EXM_MORE?`${it('flame','var(--papaya)','Warm-up set: '+({auto:'Auto',on:'Always',off:'Never'})[wp],wp==='auto'?'Auto adds one on heavy compound lifts. Tap to change.':'Tap to change',`exWuCycle(${i})`)}
    ${it('alert','var(--red)',pf?'Clear pain flag':'Flag pain','Warns you and suggests a swap next time',`togglePain(${i});closeSheet()`)}
    ${i<w.exercises.length-1?it('link','var(--pink)',ssOn?'Remove superset':'Superset with next','Alternate sets with '+esc(w.exercises[i+1].name),`toggleSuperset(${i});closeSheet()`):''}
    ${i>0?it('up','var(--tx2)','Move up','',`moveExercise(${i},-1);closeSheet()`):''}
    ${i<w.exercises.length-1?it('down','var(--tx2)','Move down','',`moveExercise(${i},1);closeSheet()`):''}
    ${it('edit','var(--tx2)','Rename','',`openRename(${i})`)}
    ${it('body','var(--teal)','Muscle: '+(primaryMuscle(e.name)?muscleName(primaryMuscle(e.name)):'not set'),'Used for your weekly sets per muscle',`openMuscleTag(${JSON.stringify(e.name).replace(/"/g,'&quot;')},'')`)}
    ${it('info','var(--violet)','Muscles and history','See it on the 3D body',`openExercise(${i})`)}`:''}</div>`};}
function exWuCycle(i){const e=D.workouts[cur].exercises[i];if(!e)return;const nx={auto:'on',on:'off',off:'auto'}[wuPref(e.name)];setWuPref(e.name,nx);
  if(!(e.warmup&&isDone(e.warmup))){const f=e.sets.find(x=>!isDone(x))||e.sets[0]||{},tw=num0(f.weight)!=null?f.weight:f.tw;e.warmup=warmupRow(e.name,tw);}
  save();refresh();}
function openSwap(i){const e=D.workouts[cur].exercises[i];if(!e)return;pkInit('swap',{i,from:e.name});if(SH)swapSheet(sheetPick,{noFocus:true});else openSheet(sheetPick,{noFocus:true});}
function openAddExercise(){pkInit('add');openSheet(sheetPick,{noFocus:true});}
function sheetAdd(){pkInit('add');return sheetPick();}
function openRename(i){const e=D.workouts[cur].exercises[i];swapSheet(()=>({title:'Rename',body:`<div class="field"><label for="rn-in">Exercise name</label><input id="rn-in" class="inp" value="${esc(e.name)}"></div>
  <p class="muted small">Renaming here only changes today's session. To merge history, use the same name each time.</p>`,foot:`<button class="btn pri" onclick="const v=document.getElementById('rn-in').value.trim();if(v){D.workouts[cur].exercises[${i}].name=v;save();}closeSheet()">Save</button>`}));}
function openSkip(i){swapSheet(()=>sheetSkip(i));}
/* the reason decides what comes next: a taken machine gets a swap, an injury is left alone */
function sheetSkip(i){const e=D.workouts[cur]&&D.workouts[cur].exercises[i];if(!e)return null;const t=e.skipTag,hurt=t==='Injury',ex=D.workouts[cur].exercises.map(x=>x.name),o=exCat(e.name);
  const alt=hurt||t==='No time'?[]:pkSwapList(e.name,ex).filter(x=>!['Machine taken','No equipment'].includes(t)||!o||!x.e||x.e.eq!==o.eq).slice(0,3),cost=hurt?'':sessCost(i);
  return {title:`Skip ${esc(e.name)}?`,noFocus:true,body:`<p class="muted" style="margin-top:0">Why? It shows up in your skip patterns.</p>
    <div class="chiprow">${SKIP_TAGS.map(x=>`<button class="chip${t===x?' on':''}" onclick="D.workouts[cur].exercises[${i}].skipTag='${x}';save();renderSheet()">${x}</button>`).join('')}</div>
    ${hurt?'<p class="muted" style="margin-top:14px">Good call. Leave it today. If it keeps hurting, see a physio or your GP.</p>':cost?`<div style="margin-top:16px">${cost}</div>`:''}
    ${alt.length?`<div class="lab" style="margin-top:14px">Do one of these instead</div><div class="list">${alt.map(x=>`<button class="li" onclick="skipSwap(${i},${esc(JSON.stringify(x.name))})"><span class="lt"><b>${esc(x.name)}</b><span>${[x.why,x.e?EQ_NAME[x.e.eq]:''].filter(Boolean).join(' · ')}</span></span>${ic('swap','chev')}</button>`).join('')}</div>`:''}
    <div class="field" style="margin-top:12px"><label for="sk-r">Any detail? <span class="muted">(optional)</span></label><input id="sk-r" class="inp" value="${esc(e.reason||'')}" onchange="sR(${i},this.value)"></div>
    ${skipNudge()}`,foot:`<button class="btn" onclick="closeSheet()">Keep it</button><button class="btn pri" onclick="skipGo(${i})">Skip it</button>`};}
function skipGo(i){const e=D.workouts[cur].exercises[i],t=e.skipTag;sessEdit(()=>{e.skipped=true;save();},{pain:t==='Injury'||t==='No time',name:e.name});closeSheet();refresh();}
function skipSwap(i,n){const e=D.workouts[cur].exercises[i],fr=e.name;delete e.skipTag;sessEdit(()=>swapExercise(i,n),{name:fr});closeSheet();toast('Swapped in',n,'good');}
function skipNudge(){const n=skipsThisWeek();if(n<2)return '';
  return `<div class="card tight" style="margin-top:14px;border-color:rgba(224,56,75,.4);background:rgba(224,56,75,.07)"><b>That's ${n} skips this week.</b><div class="muted small">Stop negotiating with yourself. Do one set, then decide.</div></div>`;}

/* ---------- session menu, routines, finishing ---------- */
function openSessionMenu(){const w=D.workouts[cur];
  const it=(icn,c,t,s,fn,cls)=>`<button class="li${cls?' '+cls:''}" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${s?`<span>${s}</span>`:''}</span></button>`;
  openSheet(()=>({title:'Session',body:`<div class="list">
    ${it('plus','var(--papaya)','Add exercise','',`swapSheet(sheetAdd)`)}
    ${it('copy','var(--blue)','Save as routine','Start it again with one tap',`swapSheet(sheetRoutine)`)}
    ${it('timer','var(--yellow)',w.short?'Switch to full session':'Switch to short version','Rebuilds unlogged exercises',`rebuildSession(${!w.short})`)}
    ${it('grid','var(--violet)','Change session type','',`swapSheet(()=>({title:'Change session',body:pickTypes()}))`)}
    ${it('trash','var(--red)','Discard this session','Deletes today\'s sets',`swapSheet(sheetDiscard)`,'danger')}</div>`}));}
function pickTypes(){return `<div class="list">${sessList('pick')}
  ${sessBtn('var(--violet)','bed','Rest day','',"closeSheet(true);startSession('rest')",false)}
  ${sessBtn('var(--red)','alert','Missed','',"closeSheet(true);startSession('missed')",false)}</div>`;}
function rebuildSession(short){const w=D.workouts[cur];const done=w.exercises.filter(e=>doneSets(e).length);
  const fresh=buildExercises(w.type,{mode:w.mode||'normal',short});const names=new Set(done.map(e=>e.name));
  w.exercises=[...done,...fresh.filter(e=>!names.has(e.name))];if(short)w.short=true;else delete w.short;save();closeSheet();toast(short?'Short version':'Full session',short?'Top lifts, two sets each':'All your usual exercises');}
function sheetRoutine(){return {title:'Save as routine',body:`<div class="field"><label for="rt-in">Routine name</label><input id="rt-in" class="inp" placeholder="e.g. Push day A"></div>
  <p class="muted small">Saves this list of exercises. Targets still come from your history each time.</p>`,foot:`<button class="btn pri" onclick="const v=document.getElementById('rt-in').value.trim();if(v){D.templates=D.templates||{};D.templates[v]=D.workouts[cur].exercises.map(e=>e.name);save();toast('Routine saved',v);}closeSheet()">Save</button>`};}
function sheetDiscard(){return {title:'Discard this session?',body:`<p class="muted">This removes today's ${esc(tLabel(D.workouts[cur].type,D.workouts[cur]))} session and every set in it. You can undo straight after.</p>`,
  foot:`<button class="btn" onclick="closeSheet()">Keep it</button><button class="btn danger hold" data-hold="snapUndo('Session');delete D.workouts[cur];stopRest();save();closeSheet();syncWake()" aria-label="Hold to discard this session">Hold to discard</button>`};}
function resumeSession(){const w=D.workouts[cur];delete w.end;save();refresh();syncWake();}
function openFinish(view){const w=D.workouts[cur];if(!w)return;
  if(!view&&sessionStats(cur).sets){finishSession();return;}
  if(!view&&!sessionStats(cur).sets){openSheet(()=>({title:'Nothing logged yet',body:`<p class="muted">Log at least one set, or discard the session from the menu.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">OK</button>`}));return;}
  openSheet(()=>{const st=sessionStats(cur),pbs=sessionPBs(cur),mins=w.start?Math.max(1,Math.round(((w.end||Date.now())-w.start)/60000)):null;
    const ms=muscleSetsAt(cur,1),top=MUSCLES.map(m=>({n:m.n,s:ms[m.k]*1/7})).filter(m=>m.s>0).sort((a,b)=>b.s-a.s).slice(0,3);
    const gs=(D.gymScore[cur]||{}).score;
    return {title:view?'Session summary':'Nice work',body:`<div class="stat-grid">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${st.sets}</div><div class="l">sets</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(st.vol)}</div><div class="l">${U()} moved</div></div>
      ${mins?`<div class="sb c" style="--c:var(--violet)"><div class="n">${mins}</div><div class="l">${mins===1?'minute':'minutes'}</div></div>`:''}
      <div class="sb c" style="--c:var(--pb)"><div class="n">${pbs.length}</div><div class="l">${pbs.length===1?'new PB':'new PBs'}</div></div></div>
      ${pbs.length?`<div class="pblist">${pbs.map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
      ${top.length?`<p class="muted small" style="margin-top:12px">Most work: ${top.map(t=>t.n).join(', ')}.</p>`:''}
      <div class="lab" style="margin:14px 0 8px">How did it feel?</div>
      <div class="faces">${MOODS.map(m=>`<button class="face${gs!=null&&moodLabel(gs)===m.l?' on':''}" style="--c:${m.c}" onclick="sSc('gymScore',${m.v})">${faceSVG(m.v)}${m.l}</button>`).join('')}</div>
      ${pbs.length&&!view?`<button class="btn pb block" style="margin-top:14px" onclick="finishAndShare()">${ic('share')} Finish and share your PB</button>`:pbs.length?`<button class="btn pb block" style="margin-top:14px" onclick="sharePB(${JSON.stringify(Object.assign({date:cur},pbs[0])).replace(/"/g,'&quot;')})">${ic('share')} Share your PB card</button>`:''}`,
      foot:view?`<button class="btn pri" onclick="closeSheet()">Close</button>`:`<button class="btn pri" onclick="finishSession()">${ic('check')} Save and finish</button>`};});}
function finishAndShare(){const pbs=sessionPBs(cur).slice().sort((x,y)=>e1rm(y.weight,y.reps)-e1rm(x.weight,x.reps)),d=cur;finishSession();if(pbs.length)setTimeout(()=>sharePB(Object.assign({date:d},pbs[0])),260);}
function finishSession(){const w=D.workouts[cur];
  if(w.back||cur!==todayStr()){const d=cur;if(w.start&&!w.end)w.end=Math.max(w.start,...(w.exercises||[]).flatMap(e=>(e.sets||[]).map(s=>s.t||0)));stopRest();save();closeSheet(true);syncWake();openDay(d);toast('Workout saved',dayShort(d));return;}
  w.end=Date.now();w.start=w.start||w.end;stopRest();save();closeSheet(true);syncWake();T('today');showFinish();}

/* ---------- exercise detail: 3D muscles + history ---------- */
function openExercise(i){const e=D.workouts[cur].exercises[i];if(!e)return;const name=e.name;
  const open=()=>({title:esc(name),body:exerciseDetail(name)});
  if(SH)swapSheet(open);else openSheet(open);}
/* the same front + back figures as the Train cards and Progress: main muscle bright, helpers dimmer */
function exBody(m){const f=k=>{const v=m[k]||0;return v>=.75?{c:'#FFFFFF',w:v,o:1}:v>0?{c:'#FFFFFF',w:v,o:.42}:null;};
  return `<div class="exbody">${bhFigure('front',f,{cls:'exf',sw:.8,glow:true,label:'Front of the body'})}${bhFigure('back',f,{cls:'exf',sw:.8,glow:true,label:'Back of the body'})}</div>`;}
function exerciseDetail(name){
  const m=muscleOf(name)||{},hist=exHistory(name,todayStr()+'~',5),pr=prTracker().find(p=>p.name===name),fc=forecast(name),pain=painInfo(name,todayStr()+'~'),rk=strengthRank(name);
  const tags=Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="tag" style="${v>=.75?'background:var(--papaya-soft);color:var(--papaya-hi)':''}">${muscleName(k)}${v>=.75?'':' (helper)'}</span>`).join('');
  return `${exBody(m)}
    <div class="factors" style="margin:10px 0 4px">${tags||'<span class="muted small">No muscle map for this one yet.</span>'}</div>
    ${pain?`<div class="card tight" style="margin-top:10px;border-color:rgba(224,56,75,.4)"><b>${ic('alert')} Pain noted ${nice(pain.d).a}</b><div class="muted small">${esc(pain.note)}</div></div>`:''}
    <div class="stat-grid" style="margin-top:12px">${pr?`<div class="sb"><div class="n">${kg(pr.weight)}</div><div class="l">best (${U()}) · ${nice(pr.d).a}</div></div>`:''}
      ${fc&&fc.date?`<div class="sb"><div class="n">${partOfMonth(fc.date).replace(/^(early |mid-|late )/,m=>m)}</div><div class="l">~${kg(fc.next)} ${U()} 1-rep max</div></div>`:''}
      ${rk?`<div class="sb"><div class="n" style="font-size:20px">${rk.level}</div><div class="l">strength level for your size</div></div>`:''}</div>
    ${esBtn(name)}${repBestsHTML(name)}${workingHTML(name)}<div class="lab" style="margin:16px 0 4px">Recent sessions</div>
    <div class="list">${hist.map(h=>`<div class="li" style="min-height:52px"><span class="lt"><b>${nice(h.d).a}</b><span>${doneSets(h.e).map(s=>`${s.weight===''?'—':kg(s.weight)}×${s.reps}`).join('  ·  ')}</span></span></div>`).join('')||'<div class="hint">No history yet.</div>'}</div>`;
}

/* ==== 08-progress.js ==== */
/* =====================================================================
   Progress: Overview (your week, muscles, insights), Lifts (PB cards,
   strength rank, forecasts, charts), Body (privacy-first weight, food,
   steps, sleep), Year (Wrapped, stats).
   ===================================================================== */
let REVIEW_WS=null,LIFT_SEL='',FC_ALL=false;
const PTABS=[['overview','Overview'],['lifts','Lifts'],['body','Body'],['year','Year']];
function setPTab(t){if(t==='life')t='year';if(t!=='books')BK_DAY=null;PTAB=t;window.scrollTo(0,0);renderView(true);}
function vProgress(){
  if(PTAB==='books')return `<header class="hdr"><div><button class="bk-back" onclick="PTAB='overview';BK_DAY=null;T('today')">${ic('left')} Today</button><h1>Books</h1><div class="sub">Your shelf</div></div></header>${vBooks()}`;
  return `<header class="hdr"><div><h1>Progress</h1><div class="sub">${PTAB==='body'?'Food, steps, sleep and body':PTAB==='lifts'?'Your strength, levels and forecast':PTAB==='year'||PTAB==='life'?'Your year, and everything since day one':PTAB==='books'?'Your shelf':'How your training is going'}</div></div></header>
  <nav class="seg sticky six" aria-label="Progress sections">${PTABS.map(([k,l])=>`<button class="${PTAB===k?'on':''}" onclick="setPTab('${k}')" aria-pressed="${PTAB===k}">${l}</button>`).join('')}</nav>
  ${tipHTML('progress')}${PTAB==='lifts'?vLifts():PTAB==='body'?vBody():PTAB==='year'?vYear():PTAB==='life'?vYear():PTAB==='books'?vBooks():vOverview()}`;
}
function progressPost(){
  {const sg=document.querySelector('.seg.six'),on=sg&&sg.querySelector('button.on');if(on&&sg.scrollWidth>sg.clientWidth)sg.scrollLeft=on.offsetLeft-(sg.clientWidth-on.offsetWidth)/2;}
  if(PTAB==='lifts'){wireHolo();liftChart();}
  if(PTAB==='body')charts();
}
/* ---------- overview ---------- */
function reviewCard(ws,full){
  const r=weekReview(ws);
  const part=r.ws===weekStart(todayStr())&&weekDays(r.ws).filter(d=>d<=todayStr()).length<7,nd=weekDays(r.ws).filter(d=>d<=todayStr()).length;
  const span=part?(nd===1?'Monday':'Mon–'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][nd-1])+' last week':'last week';
  const delta=r.volChange==null?'':r.volChange===0?`<span class="tag">Same as ${span}</span>`:`<span class="tag ${r.volChange>0?'good':''}">${r.volChange>0?'+':'−'}${Math.abs(r.volChange)}% vs ${span}</span>`;
  return `<section class="card review"><div class="muted small">${r.label}${r.exam?' · exam week':''}</div><div class="vd">${esc(r.verdict)}</div>
    <div class="stat-grid">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${r.sessions}<span style="font-size:16px;color:var(--tx2)"> / ${r.target}</span></div><div class="l">training days</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(r.vol)}</div><div class="l">${U()} moved</div></div>
      <div class="sb c" style="--c:var(--green)"><div class="n">${r.sets}</div><div class="l">hard sets</div></div>
      <div class="sb c" style="--c:var(--violet)"><div class="n">${r.sleepAvg!=null?fmtH(r.sleepAvg):'—'}</div><div class="l">average sleep</div></div></div>
    <div class="factors" style="margin-top:12px">${delta}${r.streak?`<span class="tag">${r.streak}-week streak</span>`:''}${r.proteinGoal&&r.proteinDays?`<span class="tag ${r.proteinHit/r.proteinDays>=.7?'good':''}">Protein goal ${r.proteinHit} of ${r.proteinDays} days</span>`:''}</div>
    ${r.pbs.length?`<div class="pblist">${r.pbs.slice(0,4).map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
    ${full&&r.sessions?`<p class="muted small" style="margin:12px 0 0">${r.top?`Most work: <b style="color:var(--tx)">${r.top.n}</b> (${fmtSets(r.top.s)} sets).`:''}${r.untrained.length&&r.untrained.length<8?` Not trained: ${r.untrained.slice(0,4).join(', ')}${r.untrained.length>4?'…':''}.`:''}</p>`:''}
    ${full?`<div class="row" style="margin-top:14px"><button class="btn grow" onclick="shareWeek('${ws}')">${ic('share')} Share</button></div>`:''}</section>`;
}
function openReview(ws){REVIEW_WS=ws;PTAB='overview';T('progress');}
function topInsights(){const keep=trMonth;trMonth=null;try{return _topInsights();}finally{trMonth=keep;}}
function openAllInsights(){openSheet(()=>{const keep=trMonth;trMonth=null;try{return _allInsights();}finally{trMonth=keep;}});}
function _allInsights(){{const c=consistencyScore(),wvw=weekVsWeek(),dow=dowStats(),bw=bestWorstDay(),ach=achievements().filter(a=>!(hideW()&&/range/.test(a.t)));
  return {title:'All stats and patterns',body:`
   <div class="lab">Consistency, last 30 days</div><div class="stat-grid" style="margin:8px 0 16px"><div class="sb"><div class="n">${c.score}</div><div class="l">score out of 100</div></div><div class="sb"><div class="n">${c.freqPct}%</div><div class="l">days logged</div></div></div>
   <div class="lab">This week against last week</div><div class="stat-grid" style="margin:8px 0 16px"><div class="sb"><div class="n">${wvw.thisWk.sessions} / ${wvw.lastWk.sessions}</div><div class="l">training days</div></div><div class="sb"><div class="n">${kgn(wvw.thisWk.vol)}</div><div class="l">${U()} (last week ${kgn(wvw.lastWk.vol)})</div></div></div>
   ${bw?`<div class="lab">Best and worst day</div><div class="list" style="margin-bottom:16px"><div class="li"><span class="lt"><b>Best: ${bw.best.score} on ${nice(bw.best.d).a}</b><span>${esc(bw.best.ctx.join(' · ')||'')}</span></span></div><div class="li"><span class="lt"><b>Worst: ${bw.worst.score} on ${nice(bw.worst.d).a}</b><span>${esc(bw.worst.ctx.join(' · ')||'')}</span></span></div></div>`:''}
   ${dow.some(d=>d.missPct)?`<div class="lab">Missed sessions by day</div><div class="list" style="margin-bottom:16px">${dow.filter(d=>d.missPct).map(d=>`<div class="li" style="min-height:48px"><span class="lt"><b>${d.name}</b></span><span class="muted small">missed ${d.missPct}%</span></div>`).join('')}</div>`:''}
   ${ach.length?`<div class="lab">Milestones</div><div class="list">${ach.map(a=>`<div class="li"><span class="qi" style="--c:var(--papaya)">${ic(a.icon)}</span><span class="lt"><b>${esc(a.t)}</b><span>${esc(a.d)}</span></span></div>`).join('')}</div>`:''}`};}}

/* ---------- lifts ---------- */
function f1Slots(p){return Array.from({length:20},(_,k)=>{const col=Math.floor(k/2),lane=k%2;return `<i class="${k+1===p?'me':''}" style="right:calc(14px + ${(col*9.1+(lane?4.55:0)).toFixed(2)}%);top:${lane?17:3}px"></i>`;}).join('');}
function liftLine(pts,tgt,kind){const W=Math.max(330,pts.length*22+50),H=170,L=34,R=10,T=18,B=26,vs=pts.map(x=>x.v),mn=Math.min(...vs,tgt||Infinity)*.96,mx=Math.max(...vs,tgt||0)*1.03;
  const X=i=>L+(pts.length>1?i/(pts.length-1):.5)*(W-L-R),Y=v=>T+(1-(v-mn)/((mx-mn)||1))*(H-T-B),d=pts.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(x.v).toFixed(1)}`).join('');
  const best=Math.max(...vs),bi=vs.lastIndexOf(best);
  return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}" role="img" aria-label="Heaviest set per session">
    ${tgt?`<line x1="${L}" x2="${W-R}" y1="${Y(tgt).toFixed(1)}" y2="${Y(tgt).toFixed(1)}" stroke="#ECECE7" stroke-dasharray="3 4" opacity=".6"/><text x="${W-R}" y="${(Y(tgt)-5).toFixed(1)}" text-anchor="end" font-size="11" fill="#B4B4AE" font-family="Saira, system-ui">${kind==='goal'?'Goal':'Next'} ${kg(tgt)} ${U()}</text>`:''}
    <path d="${d}" fill="none" stroke="var(--papaya)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((x,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${i===bi?5:3}" fill="${i===bi?'var(--pb)':'var(--papaya)'}" onclick="tapShow('ce-tap','${x.d}: ${kg(x.v)} ${U()}')"/>`).join('')}
    <text x="0" y="${(Y(best)+4).toFixed(1)}" font-size="11" fill="#B4B4AE" font-family="Saira, system-ui">${kg(best)}</text>
    <text x="${L}" y="${H-6}" font-size="11" fill="#7E7E79" font-family="Saira, system-ui">${nice(pts[0].d).a}</text><text x="${W-R}" y="${H-6}" text-anchor="end" font-size="11" fill="#7E7E79" font-family="Saira, system-ui">${nice(pts[pts.length-1].d).a}</text></svg>`;}
function liftChart(){const el=document.getElementById('ce');if(!el)return;const n=LIFT_SEL;
  const p=[];Object.keys(D.workouts).sort().forEach(d=>{const e=(D.workouts[d].exercises||[]).find(x=>x.name===n);if(!e||e.skipped)return;const ws=prSets(e).map(s=>+s.weight);if(ws.length)p.push({d,v:Math.max(...ws)});});
  const pts=p.slice(-40),lg=D.goals2||{},fc0=forecast(n),tgt=lg.lift===n&&lg.target?+lg.target:(fc0&&fc0.next?+fc0.next:null);
  el.innerHTML=pts.length?liftLine(pts,tgt,lg.lift===n&&lg.target?'goal':'next'):emptyState('chart','Nothing to plot yet','No weighted sets logged for this exercise.');el.scrollLeft=el.scrollWidth;
  const note=document.getElementById('liftNote');const f=forecast(n);if(note)note.textContent=pts.length?`Heaviest set per session, last ${pts.length} sessions.${f&&f.date?` Trend: ~${kg(f.next)} ${U()} 1-rep max around ${partOfMonth(f.date)}.`:''}`:'';}
function openRankInfo(){openSheet(()=>({title:'How strength level works',body:`<p class="muted" style="margin-top:0">Each lift's estimated one-rep best is placed on Strength Level's scale for ${bhFemale()?'women':'men'} of your bodyweight${bhFemale()?'':', or for women if you pick Female in Your goals'}. You see the level you have reached and how far the next one is. The bar fills as you get stronger.</p>
  <div class="list">${['Beginner','Novice','Intermediate','Advanced','Elite'].map((l,k)=>`<div class="li"><span class="lt"><b>${l}</b><span>${['Where everyone starts. You can do the movement well.','A few months of regular training.','A year or two of steady work. A level most people are happy to hold.','Several years of consistent training.','Competitive level. Very few people train for this.'][k]}</span></span></div>`).join('')}</div>
  <p class="muted small">Levels move slowly, and that is normal. The gap to the next one matters more than the label. Your bodyweight is used for the match but never shown. The tables are built from male lifters and stop at ${kg(140)} ${U()} bodyweight, so treat the level as a rough guide. Source: strengthlevel.com.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">Got it</button>`}));}
function liftGoalCard(){const lg=D.goals2||{},ms=milestoneData();const cur2=lg.lift?(ms.find(m=>m.name===lg.lift)||{best:0}):null;
  const pct=lg.lift&&lg.target&&cur2?Math.min(100,Math.round(cur2.best/lg.target*100)):null;const f=lg.lift&&lg.target?forecast(lg.lift,lg.target):null;
  return `<div class="st">Lift goal</div><div class="card"><div class="chiprow">${ms.map((m,k)=>`<button class="chip${lg.lift===m.name?' on':''}" onclick="setLiftGoalLift(milestoneData()[${k}].name)">${m.label}</button>`).join('')}</div>
    ${lg.lift?`<div class="field" style="margin-top:12px"><label for="lg-t">Target (${U()})</label><input id="lg-t" class="inp num" type="number" inputmode="decimal" step="any" value="${lg.target!=null?inU(lg.target):''}" placeholder="e.g. 160" onchange="setLiftGoalNum(this.value)"></div>
      ${pct!=null?`<div class="prog" style="height:12px;margin-top:14px"><i style="width:${pct}%"></i></div><div class="muted small" style="margin-top:6px">${kg(cur2.best)} of ${kg(lg.target)} ${U()} (${pct}%)${f&&f.date?` · on track for ${partOfMonth(f.date)}`:''}</div>`:''}`:'<div class="muted small" style="margin-top:10px">Pick a lift to set a target.</div>'}</div>`;}

/* ---------- body (weight is private by default) ---------- */
function vBody(){
  const ws=Object.keys(D.weight).sort(),curW=ws.length?D.weight[ws[ws.length-1]]:null,g=D.goals||{};
  const lastM=Object.keys(D.measurements||{}).filter(d=>Object.values(D.measurements[d]||{}).some(v=>v!=null)).sort().pop();
  trMonth=null;
  return `
   <div class="st">Body weight<button class="lnk" onclick="${hideW()?'revealWeight()':'REVEAL=false;refresh()'}">${ic(hideW()?'eye':'eyeoff')} ${hideW()?'Show':'Hide'}</button></div>
   <div class="card">${!ws.length?emptyState('chart','No weigh-ins yet','Weigh-ins are private. Log one and your chart starts here.','Log a weigh-in',"openLog('weight')"):hideW()?`<button class="reveal" style="width:100%;min-height:140px;flex-direction:column" onclick="revealWeight()">${ic('eyeoff')}<span>Hidden for privacy. Tap to show for 30 seconds.</span></button>`
     :`${brCtl('weight')}<div data-br="weight">${chartBox('cw')}</div><div class="stat-grid" style="margin-top:12px"><div class="sb"><div class="n">${curW!=null?kg(curW):'—'}</div><div class="l">latest (${U()})</div></div><div class="sb"><div class="n">${ws.length}</div><div class="l">weigh-ins</div></div></div>
       ${weightGoalBlock(curW)}`}</div>
   ${foodBlock()}
   ${stepsBlock()}
   <div class="st">Sleep</div>${brCtl('sleep')}${sleepChart()}
   <div class="st">Measurements</div><div class="card">${lastM?MEAS_FIELDS.map(([k,l])=>{const v=D.measurements[lastM][k];return v!=null?`<div class="grid-row"><div class="gn">${l}</div><div style="font-weight:700">${v}</div></div>`:'';}).join('')+`<div class="muted small" style="margin-top:8px">Last measured ${nice(lastM).a}</div>`:'<div class="hint">No measurements yet. Add them from Today → Log something else.</div>'}</div>`;
}
function weightGoalBlock(curW){const g=D.goals||{};
  const pct=g.start!=null&&g.target!=null&&curW!=null&&g.target!==g.start?Math.max(0,Math.min(100,Math.round((curW-g.start)/(g.target-g.start)*100))):null;
  return `<div class="lab" style="margin-top:16px">Goal</div><div class="chiprow" style="margin-top:6px">${['cut','maintenance','bulk'].map(m=>`<button class="chip${g.mode===m?' on':''}" onclick="setGoalMode('${m}')">${m[0].toUpperCase()+m.slice(1)}</button>`).join('')}</div>
   ${g.mode?`<div class="row" style="margin-top:10px"><div class="field grow"><label for="g-s">Start (${U()})</label><input id="g-s" class="inp num" type="number" inputmode="decimal" step="0.1" value="${g.start!=null?inU(g.start):''}" onchange="setGoalNum('start',this.value)"></div>
     <div class="field grow"><label for="g-t">Goal (${U()})</label><input id="g-t" class="inp num" type="number" inputmode="decimal" step="0.1" value="${g.target!=null?inU(g.target):''}" onchange="setGoalNum('target',this.value)"></div></div>
     ${pct!=null?`<div class="prog" style="height:12px;margin-top:12px"><i style="width:${pct}%"></i></div><div class="muted small" style="margin-top:6px">${pct}% of the way</div>`:''}`:''}`;}
function monthPicker(){const m=trMonth,lab=m?MON[+m.slice(5,7)-1]+' '+m.slice(0,4):'All time';
  const step=d=>{if(!m)return '';const dt=new Date(+m.slice(0,4),+m.slice(5,7)-1+d,1);return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');};
  return `<div class="card tight row" style="margin-top:14px"><button class="iconbtn" ${m?'':'disabled style="opacity:.4"'} onclick="trMonth='${step(-1)}';refresh()" aria-label="Previous month">${ic('left')}</button>
    <div class="grow" style="text-align:center;font-weight:700;font-size:17px">${lab}</div>
    <button class="iconbtn" ${!m||m>=todayStr().slice(0,7)?'disabled style="opacity:.4"':''} onclick="trMonth='${step(1)}';refresh()" aria-label="Next month">${ic('right')}</button>
    <button class="chip sm${m?'':' on'}" onclick="${m?'trMonth=null':'trMonth=todayStr().slice(0,7)'};refresh()">${m?'All time':'This month'}</button></div>`;}
let SLEEP_N=7,STEP_N=7;
/* ---------- year ---------- */
function playWrapped(){const s=wrappedStats(YIR_YEAR);if(!s)return;
  if(window.Wrapped&&Wrapped.open){const from=tapRect();Wrapped.open(s,{onShare:()=>shareYear()});growFrom(from,[...document.body.children].pop());}else toast('Year story unavailable','Try again after reloading.');}

/* ==== 09-history.js ==== */
/* =====================================================================
   History: the month at a glance, any day in full, journal, search.
   ===================================================================== */
let HSEL=null,J_N=12;
function typeCol(t){const ds=planDays(),i=ds.findIndex(p=>p.id===t);if(i>-1)return plateCol(ds[i].col)||PLAN_COLS[i%PLAN_COLS.length];const o=t?anyDay(t):null;if(o)return plateCol(o.d.col)||PLAN_COLS[o.i%PLAN_COLS.length];let h=0;String(t||'').split('').forEach(c=>{h=(h*31+c.charCodeAt(0))>>>0;});return PLAN_COLS[h%PLAN_COLS.length];}
/* a short code per plan day that never repeats: first letter, else first two letters, else letter + number */
function planLetters(){return memo('planLet',()=>{const out={},used=new Set();planDays().forEach((p,i)=>{const n=String(p.name||'').replace(/[^A-Za-z0-9]/g,'')||'D';
  const f=n[0].toUpperCase(),two=n[1]?f+n[1].toLowerCase():'';let c=!used.has(f)?f:two&&!used.has(two)?two:f+(i+1);used.add(c);out[p.id]=c;});return out;});}
function typeLet(t){const pl=planLetters();if(pl[t])return pl[t];const l=tLabel(t);return l?l[0].toUpperCase():'';}
/* ONE meaning everywhere: a training day = a day with a logged session (at least one set) or marked as trained. */
function trainedDays(){return memo('trDays',()=>{const o=new Set();Object.keys(D.workouts).forEach(d=>{if(DATE_RE.test(d)&&sessionHasWork(d))o.add(d);});Object.keys(D.habits||{}).forEach(d=>{if(DATE_RE.test(d)&&D.habits[d]&&D.habits[d].gym==='y')o.add(d);});return [...o].sort();});}
function trainedIn(a,b){return trainedDays().filter(d=>d>=a&&d<=b).length;}
function dayTrained(d){return sessionHasWork(d)||!!(D.habits[d]&&D.habits[d].gym==='y');}
function dayLogged(d){return hasAny(d)||allSleep()[d]!=null||!!allNutrition()[d]||allSteps()[d]!=null||!!(D.ticks||{})[d]
  ||!!(D.soreness[d]&&Object.values(D.soreness[d]).some(v=>v))||!!(D.measurements[d]&&Object.values(D.measurements[d]).some(v=>v!=null));}
function monthKey(){return calY+'-'+String(calM+1).padStart(2,'0');}
function defaultSel(){const t=todayStr(),mk=monthKey();if(t.startsWith(mk))return t;
  const len=new Date(calY,calM+1,0).getDate();for(let d=len;d>=1;d--){const ds=mk+'-'+String(d).padStart(2,'0');if(dayLogged(ds))return ds;}return mk+'-01';}
function calStep(n){calM+=n;if(calM<0){calM=11;calY--;}if(calM>11){calM=0;calY++;}HSEL=null;refresh();}
function calToday(){const t=todayStr();calY=+t.slice(0,4);calM=+t.slice(5,7)-1;HSEL=t;refresh();}
function hSel(d){openDay(d);}
function hJump(d){openDay(d);}

function vHistory(){
  if(HDAY)return dayPage(HDAY);
  if(!HSEL||!HSEL.startsWith(monthKey()))HSEL=defaultSel();
  return `<header class="hdr"><div><h1>History</h1><div class="sub">${HTAB==='journal'?'Your pages, newest first':"Every day you've logged"}</div></div>
    <div class="acts"><button class="iconbtn" onclick="openChanges()" aria-label="Recent changes, restore">${ic('history')}</button><button class="iconbtn" onclick="openSearch()" aria-label="Search workouts and journal">${ic('search')}</button></div></header>
  <nav class="seg sticky" aria-label="History sections"><button class="${HTAB==='cal'?'on':''}" onclick="HTAB='cal';window.scrollTo(0,0);renderView(true)" aria-pressed="${HTAB==='cal'}">Calendar</button><button class="${HTAB==='journal'?'on':''}" onclick="HTAB='journal';window.scrollTo(0,0);renderView(true)" aria-pressed="${HTAB==='journal'}">Journal</button></nav>
  ${tipHTML('history')}${HTAB==='journal'?vJournal():calCard()+monthExtras()}`;
}
function setsLine(e){const ds=doneSets(e);if(!ds.length)return 'No sets logged';const g=[];
  ds.forEach(s=>{const w=s.weight===''||s.weight==null||isNaN(+s.weight)?null:kg(+s.weight);const last=g[g.length-1];if(last&&last.w===w)last.r.push(s.reps);else g.push({w,r:[s.reps]});});
  return g.map(x=>x.w!=null?`${x.w} ${U()} × ${x.r.join(', ')}`:`${x.r.join(', ')} reps`).join(' · ');}
function dayLine(icn,c,html){return `<div class="dl" style="--c:${c}"><span class="qi">${ic(icn)}</span><div style="flex:1;min-width:0">${html}</div></div>`;}
function dayCard(d){
  const w=D.workouts[d],tr=sessionHasWork(d),lines=[];let sess='';
  if(tr){const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):null,gs=(D.gymScore[d]||{}).score;
    sess=`<div class="dsess" style="--c:${typeCol(w.type)}"><div class="row" style="flex-wrap:wrap;gap:8px"><span class="tag" style="background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c)">${esc(tLabel(w.type)||w.type)}</span>
      <span class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${mins&&mins<300?' · '+mins+' min':''}${gs!=null?' · rated '+gs+'/100':''}</span></div>
      ${pbs.length?`<div class="factors">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${esc(p.exercise)} ${kg(p.weight)} ${U()}</span>`).join('')}</div>`:''}
      <div class="dex-list">${(w.exercises||[]).filter(e=>e.skipped||doneSets(e).length).map(e=>`<div class="dex"><b>${esc(e.name)}</b><span>${e.skipped?'Skipped'+(e.skipTag?' · '+esc(e.skipTag):'')+(e.reason?' · '+esc(e.reason):''):setsLine(e)}</span></div>`).join('')}
      ${(()=>{const n=(w.exercises||[]).filter(e=>!e.skipped&&!doneSets(e).length).length;return n?`<div class="dex"><span>${plural(n,'more exercise')} planned but not done</span></div>`:'';})()}</div></div>`;}
  else if(w&&isTrainingType(w.type))sess=dayLine('dumbbell',typeCol(w.type),`<b>${esc(tLabel(w.type)||w.type)}</b><div class="muted small">Started, but no sets were logged</div>`);
  else if(w&&w.type==='missed')sess=dayLine('cross','var(--red)',`<b>Missed session</b>${w.reason?`<div class="muted small">${esc(w.reason)}</div>`:''}`);
  else if(w&&w.type==='rest')sess=dayLine('bed','var(--tx2)','<b>Rest day</b>');
  else if(D.habits[d]&&D.habits[d].gym==='y')sess=dayLine('dumbbell','var(--violet)','<b>Gym</b><div class="muted small">Ticked off, no sets recorded</div>');
  const sl=allSleep()[d],n=allNutrition()[d],stp=allSteps()[d],mood=D.dailyScore[d],sore=D.soreness[d],ms=D.measurements[d],st=D.study[d],bk=D.books[d],hy=D.hygiene[d],jr=D.journal[d];
  if(sl!=null)lines.push(dayLine('moon','var(--violet)',`<b>${fmtH(sl)}</b> sleep`));
  if(n&&(n[0]||n[1]))lines.push(dayLine('food','var(--pink)',[n[0]?`<b>${Math.round(n[0]).toLocaleString('en-GB')}</b> kcal`:'',n[1]?`<b>${Math.round(n[1])} g</b> protein`:'',n[2]?`${Math.round(n[2])} g carbs`:'',n[3]?`${Math.round(n[3])} g fat`:''].filter(Boolean).join(' · ')));
  if(stp!=null)lines.push(dayLine('steps','var(--blue)',`<b>${(+stp).toLocaleString('en-GB')}</b> steps`));
  if(tickOn('creatine',d))lines.push(dayLine('pill','var(--green)','Creatine taken'));
  if(D.weight[d]!==undefined)lines.push(dayLine('scale','#C3CBD8',hideW()?`Weighed in <button class="private" onclick="revealWeight(event)" aria-label="Weight hidden. Tap to show for 30 seconds.">${ic('eyeoff')} Hidden</button>`:`Weighed in at <b>${kg(D.weight[d])} ${U()}</b>`));
  if(sore&&Object.values(sore).some(v=>v))lines.push(dayLine('body','var(--red)','Sore: '+Object.entries(sore).filter(([,v])=>v).map(([k,v])=>`${esc(k)} (${SORE_LVL[v]?SORE_LVL[v].toLowerCase():v})`).join(', ')));
  if(ms&&Object.values(ms).some(v=>v!=null))lines.push(dayLine('ruler','var(--teal)',MEAS_FIELDS.filter(([k])=>ms[k]!=null).map(([k,l])=>`${l.replace(' (cm)','')} <b>${ms[k]}</b>`).join(' · ')+' cm'));
  if(st&&st.some(x=>x.subject||x.minutes))lines.push(dayLine('cap','var(--blue)',st.filter(x=>x.subject||x.minutes).map(x=>`<b>${esc(x.subject||'Study')}</b>${x.minutes?' '+x.minutes+' min':''}`).join(' · ')));
  if(bk&&bk.some(x=>x.title||x.pages))lines.push(dayLine('book','var(--amber)',bk.filter(x=>x.title||x.pages).map(bkDayLine).join('<br>')));
  if(jr)lines.push(`<button class="jcard has" style="--c:${jAccent(d)};margin-top:12px" onclick="openJournal('${d}')"><div class="jk">${ic('journal')} Journal</div>${jHead(d)}<div class="jt">${esc(jr)}</div></button>`);
  const term=termFor(d),isT=d===todayStr(),empty=!sess&&!lines.length;
  return `<section class="card dayd" id="dayd"><div class="row" style="align-items:flex-start;margin-bottom:6px"><div class="grow"><div style="font-family:var(--f-display);font-weight:800;font-size:21px">${isT?'Today':longDate(d)}</div>
      <div class="muted small">${isT?longDate(d):d.slice(0,4)}${term?' · '+esc(term.label):''}</div></div>
      <button class="btn sm" onclick="editDay('${d}')">${ic('edit')} ${empty?'Add':'Edit'}</button></div>
    ${sess}${lines.join('')}
    ${empty?emptyState('cal',d>todayStr()?'Not here yet':'A blank day',d===todayStr()?'Nothing logged yet today.':'Nothing was logged on this day.','Add something',`editDay('${d}')`):''}</section>`;
}

/* ==== 10-settings.js ==== */
/* =====================================================================
   Settings: one sheet, plain words, big switches.
   ===================================================================== */
function optRow(title,sub,ctl){return `<div class="li" style="min-height:64px"><span class="lt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ctl}</div>`;}
function tglBtn(on,fn,label){return `<button class="tgl${on?' on':''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" onclick="${fn}"></button>`;}
/* =====================================================================
   Settings drawer: slides in from the left like iPhone Settings.
   Opens at half width (icon + short name per group); drag further or tap a
   group for full screen, where each group opens as a page from the right.
   Snap points: closed, half, full. Flick to change, swipe left or tap the
   dim area to close.
   ===================================================================== */
const DR_GROUPS=[
  {k:'goals',m:'Goals',n:'Your goals',s:'Calories, protein, steps and phase',c:'#2FB457',i:'target'},
  {k:'plan',m:'Plan',n:'Training plan',s:'Days, exercises and weekly target',c:'#F4F4F2',i:'dumbbell'},
  {k:'units',m:'Units',n:'Units',s:'Kilograms or pounds',c:'#3C82E8',i:'scale'},
  {k:'home',m:'Today',n:'Customise Today',s:'What shows on your main screen',c:'#8B9BB4',i:'grid'},
  {k:'look',m:'Look',n:'Look',s:'Colour and background',c:'#A45CFF',i:'eye'},
  {k:'rest',m:'Rest timer',n:'Rest timer',s:'Timer, sound and screen',c:'#E0384B',i:'timer'},
  {k:'data',m:'Data',n:'Your data',s:'Save, restore and export',c:'#2FB457',i:'download'},
  {k:'about',m:'About',n:'About',s:'Version, tour and feedback',c:'#7E7E79',i:'info'}];
let DR=null;
function openSettings(section){const map={goals:'goals',data:'data',week:'plan'};if(section&&map[section]){drOpen(1,map[section]);return;}drOpen(.5,null);}
function drOpen(w,page){if(SH)closeSheet(true);DR={w:0,page:page||null,anim:true};renderDrawer();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(DR){DR.w=w;drApply(true);}}));}
function drClose(){if(!DR)return;DR.w=0;drApply(true);const root=document.getElementById('drawerRoot');setTimeout(()=>{if(DR&&DR.w===0){DR=null;if(root)root.innerHTML='';}},REDUCED?0:260);}
function drFull(page){if(!DR)return;DR.page=page||null;DR.w=1;renderDrawer();drApply(true);}
function drPage(page){if(!DR)return;DR.page=page;renderDrawer();const pg=document.querySelector('#drawerRoot .dr-sub');if(pg){pg.scrollTop=0;}}
function drBack(){if(!DR)return;DR.page=null;renderDrawer();}
function drApply(anim){const root=document.getElementById('drawerRoot'),wrap=root&&root.querySelector('.dr-wrap');if(!wrap||!DR)return;
  wrap.classList.toggle('anim',!!anim&&!REDUCED);wrap.style.setProperty('--w',DR.w);
  wrap.classList.toggle('full',DR.w>.72);wrap.classList.toggle('open',DR.w>0);}
function drRow(g){return `<button class="dr-row" onclick="drPage('${g.k}')"><span class="dr-ic" style="background:${g.c}">${ic(g.i)}</span><span class="dr-rt"><b>${g.n}</b><span>${g.s}</span></span>${ic('right','chev')}</button>`;}
function drCell(title,sub,ctl,tag){return `<div class="dr-cell"><span class="dr-rt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ctl||''}</div>`;}
function drLink(title,sub,fn,icn){return `<button class="dr-cell lnkc" onclick="${fn}"><span class="dr-rt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ic(icn||'right','chev')}</button>`;}
function drGroup(head,body,foot){return `${head?`<div class="dr-gh">${head}</div>`:''}<div class="dr-grp">${body}</div>${foot?`<p class="dr-gf">${foot}</p>`:''}`;}
function drBody(k){const p=P();
  if(k==='look')return lookPage();
  if(k==='goals')return targetsPage();
  if(k==='plan'){const rts=Object.keys(D.templates||{});
    return drGroup('',(planDays().length?drLink('My plans',`${esc(planName(D.plan))} in use${savedPlans().length?' · '+savedPlans().length+' more':''}`,"openPlans()"):'')+drLink(planDays().length?'Edit this plan':'Build a plan',planDays().length?esc(planDays().map(x=>x.name).join(' · ')):'Not built yet',"drClose();openPlan()"))+
    drGroup('Training days a week',`<div class="dr-pad"><div class="chiprow">${[2,3,4,5,6].map(n=>`<button class="chip${p.weeklyTarget===n?' on':''}" style="min-width:48px;justify-content:center" onclick="setPref('weeklyTarget',${n})" aria-pressed="${p.weeklyTarget===n}">${n}</button>`).join('')}</div></div>`+
      drCell('Lighter weeks during exams','Target drops to 2 in the week before an exam deadline.',tglBtn(p.examMode!=='off',`setPref('examMode','${p.examMode!=='off'?'off':'auto'}')`,'Lighter weeks during exams')))+
    drGroup('Saved routines',rts.length?rts.map(n=>`<div class="dr-cell"><span class="dr-rt"><b>${esc(n)}</b><span>${plural((D.templates[n]||[]).length,'exercise')}</span></span><button class="iconbtn flat" onclick="delRoutine('${esc(n).replace(/'/g,"\\'")}')" aria-label="Delete routine ${esc(n)}">${ic('trash')}</button></div>`).join(''):drCell('None yet','During a session, open the menu and choose Save as routine.'));}
  if(k==='units')return drGroup('Weight unit',[['kg','Kilograms (kg)'],['lb','Pounds (lb)']].map(([u,l])=>`<button class="dr-cell lnkc" onclick="setPref('unit','${u}')" aria-pressed="${(p.unit||'kg')===u}"><span class="dr-rt"><b>${l}</b></span>${(p.unit||'kg')===u?`<span class="dr-tick">${ic('check')}</span>`:''}</button>`).join(''),'For lifts and body weight. Changes what you see, not what is saved.')+
    drGroup('Barbell',`<div class="dr-pad"><div class="lab" style="margin:0">Bar weight</div><div class="chiprow">${[20,15].map(b=>`<button class="chip${barKgSetting()===b?' on':''}" aria-pressed="${barKgSetting()===b}" onclick="setPref('barKg',${b})">${isLb()?(b===20?'45 lb':'35 lb'):b+' kg'}</button>`).join('')}</div></div>`+
      drCell('My gym has 25 kg plates','Off: loads use 20 kg plates first, the way most gyms are set up.',tglBtn(!!p.plates25,`setPref('plates25',${!p.plates25})`,'My gym has 25 kg plates')),'Used for the barbell pictures and plate counts.')+
    `<p class="dr-gf">Food is in grams and kcal, height in cm.</p>`;
  if(k==='home'){const h=homeCfg(),min=!!p.homeMin,cards=h.c.map(x=>HOME_CARDS.find(y=>y[0]===x)).filter(Boolean),tiles=h.t.map(x=>HOME_TILES.find(y=>y[0]===x)).filter(Boolean);
    return homePv()+
    drGroup('',drCell('Minimal','Only training, sleep and food.',tglBtn(min,`homeMinSet(${!min})`,'Minimal')))+
    `<div class="${min?'hdim':''}">${drGroup('Sections',cards.map(d=>homeRow('c',d)).join(''),'Drag the dots to change the order.')}${drGroup('Tiles',tiles.map(d=>homeRow('t',d)).join(''))}</div>`+
    drGroup('Greeting',`<div class="dr-pad"><label class="sr-only" for="s-name">Your name, for the greeting</label><input id="s-name" class="inp" placeholder="Your name (optional)" value="${esc(p.name||'')}" maxlength="24" autocomplete="given-name" enterkeyhint="done" onchange="setPref('name',this.value.trim())"></div>`)+
    drGroup('Body weight',drCell('Hide body weight','Hidden until you tap it. Never on share cards or exports unless you tick the box.',tglBtn(p.hideWeight,`setPref('hideWeight',${!p.hideWeight});REVEAL=false`,'Hide body weight'))+
      drCell('Weight chart on Today','Shows how far you have moved, not the number.',tglBtn(p.weightHome,`homeWeight(${!p.weightHome})`,'Weight chart on Today')));}
  if(k==='rest'){const m=p.restMode||'auto';
    return drGroup('Rest timer',[['auto','Auto','Starts after you tick a set'],['off','Off','Never starts on its own']].map(([v,l,sub])=>`<button class="dr-cell lnkc" onclick="setPref('restMode','${v}')" aria-pressed="${m===v}"><span class="dr-rt"><b>${l}</b><span>${sub}</span></span>${m===v?`<span class="dr-tick">${ic('check')}</span>`:''}</button>`).join(''))+
    drGroup('',drCell('Sound at zero','A beep and a buzz when rest is up.',tglBtn(p.restSound,`setPref('restSound',${!p.restSound})`,'Rest timer sound'))+
      drCell('Keep screen on while training','Stops your phone locking mid-session.',tglBtn(p.keepAwake,`setPref('keepAwake',${!p.keepAwake});syncWake()`,'Keep screen on while training')));}
  if(k==='data')return drGroup('',`<div class="dr-pad"><button class="btn pri big block" onclick="saveData()">${ic('download')} Save my data</button>
      <label class="btn big block" style="margin-top:10px;cursor:pointer">${ic('upload')} Restore my data<input type="file" accept=".json,application/json,text/plain" class="sr-only" onchange="restorePick(this)"></label>
      <div id="exportOut" style="display:none;margin-top:10px"></div><div id="restoreOut" style="display:none;margin-top:10px"></div></div>`,
      `Everything is saved on this device only. ${backupLine()} The home screen app and Safari keep separate data, so this file is how you move between them.`)+
    drGroup('',drLink('Bring in your history','From Strong, Hevy or a spreadsheet',"openImport()")+drLink('Restore last change','Undo any of your last 20 edits or deletes',"openChanges()")+drLink('Export to spreadsheet','CSV files for sets, workouts and days',"openExport()"))+impList();
  if(k==='about'){
    return drGroup('',drCell('Version',`<span class="num">${APP_V}</span>`)+drCell('Training days saved',`${trainedDays().length} on this device`))+
    drGroup('',drLink('How to use Log.','Replay the short tour',"drClose();tourStart()")+drLink('Send feedback','Copies a short note to paste into a message',"sendFeedback()",'copy'))+
    drGroup('Credits',`<p class="dr-pad dr-credit">Body diagram: react-native-body-highlighter (MIT)</p>`);}
  return '';}
function drHTML(){const g=DR.page?DR_GROUPS.find(x=>x.k===DR.page):null;
  return `<div class="dr-wrap" style="--w:${DR.w}"><div class="dr-dim" onclick="drClose()"></div>
  <aside class="dr" role="dialog" aria-modal="true" aria-label="Settings">
    <div class="dr-c" aria-hidden="${DR.w>.72}">
      <div class="dr-ch"><span class="dr-ttl">Settings</span></div>
      ${DR_GROUPS.map(x=>`<button class="dr-mini" onclick="drFull('${x.k}')"><span class="dr-ic" style="background:${x.c}">${ic(x.i)}</span><span>${x.m}</span></button>`).join('')}
    </div>
    <div class="dr-f${g?' sub':''}" aria-hidden="${DR.w<=.72}">
      <div class="dr-root"><div class="dr-fh"><h2>Settings</h2><button class="iconbtn flat" onclick="drClose()" aria-label="Close settings">${ic('x')}</button></div>
        <div class="dr-grp">${DR_GROUPS.slice(0,5).map(drRow).join('')}</div><div class="dr-grp">${DR_GROUPS.slice(5).map(drRow).join('')}</div></div>
      <div class="dr-sub">${g?`<div class="dr-fh"><button class="dr-back" onclick="drBack()" aria-label="Back to Settings">${ic('left')}<span>Settings</span></button><button class="iconbtn flat" onclick="drClose()" aria-label="Close settings">${ic('x')}</button></div>
        <h2 class="dr-st">${g.n}</h2>${drBody(g.k)}`:''}</div>
    </div>
  </aside></div>`;}
function renderDrawer(){const root=document.getElementById('drawerRoot');if(!root)return;if(!DR){root.innerHTML='';return;}
  const old=root.querySelector('.dr-wrap');
  if(!old){root.innerHTML=drHTML();wireDrawer();drApply(false);return;}
  const t=document.createElement('div');t.innerHTML=drHTML();morphChildren(old,t.firstElementChild);drApply(false);if(DR&&DR.page==='home')homePvShow();}
function wireDrawer(){const root=document.getElementById('drawerRoot'),dr=root.querySelector('.dr'),dim=root.querySelector('.dr-dim');
  let x0=null,y0=0,w0=0,lock=null,lx=0,lt=0,vx=0;const VW=()=>window.innerWidth||390;
  const down=e=>{if(e.target.closest('input,textarea,select,.ns-box,.tgl,.hgrip'))return;x0=e.clientX;y0=e.clientY;w0=DR.w;lock=null;lx=x0;lt=performance.now();vx=0;};
  const move=e=>{if(x0==null||!DR)return;const dx=e.clientX-x0,dy=e.clientY-y0;
    if(!lock){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;lock=Math.abs(dx)>Math.abs(dy)?'x':'y';}
    if(lock!=='x')return;e.preventDefault();const now=performance.now();vx=(e.clientX-lx)/Math.max(1,now-lt);lx=e.clientX;lt=now;
    DR.w=Math.max(0,Math.min(1,w0+dx/VW()));drApply(false);};
  const up=()=>{if(x0==null||!DR)return;const was=lock;x0=null;lock=null;if(was!=='x')return;lockedClick=true;setTimeout(()=>{lockedClick=false;},60);
    let t;if(vx<-.45)t=w0>.75?.5:0;else if(vx>.45)t=1;else t=DR.w<.25?0:DR.w<.75?.5:1;
    if(t===0){drClose();return;}DR.w=t;if(t<1&&DR.page){DR.page=null;renderDrawer();}drApply(true);};
  [dr,dim].forEach(el=>{el.addEventListener('pointerdown',down);});
  window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  root.addEventListener('click',e=>{if(lockedClick){e.stopPropagation();e.preventDefault();}},true);}
let lockedClick=false;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&DR&&!SH){e.preventDefault();if(DR.page)drBack();else drClose();}});

function delRoutine(n){if(!D.templates||!D.templates[n])return;snapUndo('Routine');delete D.templates[n];save();refresh();}

/* ==== 10b-targets.js ==== */
/* =====================================================================
   Daily targets: one ring for the day's calories, split by protein, carbs
   and fat. Set all three and they decide the calories; change the calories
   and carbs and fat move to fit. Any of them can stay unset.
   ===================================================================== */
const TG=[['protein','Protein','var(--pink)',300,4],['carb','Carbs','var(--blue)',600,4],['fat','Fat','var(--yellow)',200,9]];
function tgFull(g){return TG.every(t=>+g[t[0]]>0);}
function tgKcal(g){return TG.reduce((a,t)=>a+(+g[t[0]]||0)*t[4],0);}
/* the targets after changing one of them */
function tgNext(g,k,v){const o=Object.assign({},g);v=v===''||v==null||isNaN(+v)?null:Math.max(0,Math.round(+v));
  if(k==='steps'){o.steps=v||null;return o;}
  if(k==='cal'){v=v?Math.max(800,Math.min(8000,v)):null;if(v&&tgFull(g)){const rest=Math.max(0,v-g.protein*4),was=g.carb*4+g.fat*9||1;o.fat=Math.max(1,Math.round(rest*(g.fat*9/was)/9));o.carb=Math.max(1,Math.round((rest-o.fat*9)/4));}o.cal=v;return o;}
  o[k]=v||null;if(tgFull(o))o.cal=Math.round(tgKcal(o)/10)*10;return o;}
function tgSet(k,v){D.macroGoals=tgNext(D.macroGoals||{},k,v);save();refresh();}
function tgSplit(){const g=D.macroGoals||{},cal=+g.cal||0,p=+g.protein||Math.round(cal*.25/4/5)*5;if(!cal)return;const fat=Math.max(1,Math.round(cal*.28/9)),carb=Math.max(1,Math.round((cal-p*4-fat*9)/4));D.macroGoals=Object.assign({},g,{protein:p,fat,carb});D.macroGoals.cal=Math.round(tgKcal(D.macroGoals)/10)*10;save();refresh();}
function tgClear(){histCommit();HIST_LABEL='Food targets cleared';const s=(D.macroGoals||{}).steps;D.macroGoals={cal:null,protein:null,carb:null,fat:null,steps:s==null?null:s};save();histCommit();refresh();toast('Food targets cleared','','');}
function tgRing(g){const R=92,C=2*Math.PI*R,tot=Math.max(+g.cal||0,tgKcal(g)),gap=tot&&TG.filter(t=>+g[t[0]]>0).length>1?7:0;let at=0;
  const arcs=TG.map(t=>{const f=tot?(+g[t[0]]||0)*t[4]/tot:0,len=Math.max(0,C*f-gap),h=`<circle data-tg="${t[0]}" cx="110" cy="110" r="${R}" fill="none" stroke="${t[2]}" stroke-width="18" stroke-linecap="butt" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-C*at-gap/2).toFixed(1)}"/>`;at+=f;return h;}).join('');
  return `<svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="${R}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="18"/><g transform="rotate(-90 110 110)">${arcs}</g></svg>`;}
function tgSub(g,t){const v=+g[t[0]]||0,tot=Math.max(+g.cal||0,tgKcal(g));return v?`${Math.round(v*t[4]).toLocaleString('en-GB')} kcal${tot?` · ${Math.round(v*t[4]/tot*100)}%`:''}`:'Not set';}
function tgNote(g){const cal=+g.cal||0,rest=cal-tgKcal(g);if(cal&&cal<1200)return 'That is very low. Check with a doctor or dietitian before eating this little.';
  if(!cal)return 'Set your calories, or just the parts you care about.';if(tgFull(g))return rest<-15?'Protein alone goes over these calories.':rest>15?`${Math.round(rest).toLocaleString('en-GB')} kcal not covered by these three yet.`:'All three add up to your calories.';
  return rest<0?'These add up to more than your calories.':`${Math.round(rest).toLocaleString('en-GB')} kcal left for whatever you like.`;}
/* while a slider moves: redraw the ring and numbers only, save when you let go */
function tgLive(k,v){const g=tgNext(D.macroGoals||{},k,v),el=document.getElementById('tgring');if(!el)return;
  const t=document.createElement('div');t.innerHTML=tgRing(g);morphChildren(el,t);
  TG.concat([['cal'],['steps']]).forEach(x=>{const i=document.getElementById('g-'+x[0]),s=document.getElementById('gs-'+x[0]),b=document.getElementById('gt-'+x[0]),val=g[x[0]];if(i&&document.activeElement!==i)i.value=val==null?'':val;if(s&&(x[0]!==k)){s.value=val||s.min;}if(s)s.style.setProperty('--p',((s.value-s.min)/(s.max-s.min)*100)+'%');if(b&&x[4])b.textContent=tgSub(g,x);});
  const n=document.getElementById('tgnote');if(n)n.textContent=tgNote(g);}
function tgSlide(id,val,min,max,step,k,l){const v=Math.max(min,Math.min(max,+val||min));return `<input id="gs-${id}" class="slider plain" type="range" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${((v-min)/(max-min)*100).toFixed(1)}%" aria-label="${l}, drag to set" oninput="tgLive('${k}',this.value)" onchange="tgSet('${k}',this.value)">`;}
function targetsPage(){const g=D.macroGoals||{},gl=D.goals||{},any=TG.some(t=>+g[t[0]]>0)||+g.cal>0,ph={cut:'Cutting',bulk:'Bulking',maintenance:'Maintaining'}[gl.mode];
  return `<section class="tg"><div class="tg-r"><div id="tgring">${tgRing(g)}</div><div class="tg-c"><label class="sr-only" for="g-cal">Calories a day</label><input id="g-cal" class="tg-n" type="number" inputmode="numeric" min="0" step="any" value="${g.cal||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('cal',this.value)"><span>kcal a day</span></div></div>
      <div style="--c:var(--papaya)">${tgSlide('cal',g.cal||2200,1200,5000,50,'cal','Calories')}</div><p class="tg-note" id="tgnote" role="status">${tgNote(g)}</p>
      ${+g.cal>0&&!tgFull(g)?`<button class="btn block" onclick="tgSplit()">${ic('spark')} Split the rest for me</button>`:''}</section>
    <section class="tg-l">${TG.map(t=>`<div class="tg-i" style="--c:${t[2]}"><div class="tg-h"><i></i><span class="grow"><label for="g-${t[0]}">${t[1]}</label><em id="gt-${t[0]}">${tgSub(g,t)}</em></span><input id="g-${t[0]}" class="tg-v" type="number" inputmode="numeric" min="0" step="any" value="${g[t[0]]||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('${t[0]}',this.value)"><span class="tg-u">g</span></div>${tgSlide(t[0],g[t[0]],0,t[3],t[0]==='fat'?1:5,t[0],t[1])}</div>`).join('')}</section>
    <section class="tg-l tg-s"><div class="tg-i" style="--c:var(--green)"><div class="tg-h"><i></i><span class="grow"><label for="g-steps">Steps</label><em>${g.steps?'A day':'Not set'}</em></span><input id="g-steps" class="tg-v" type="number" inputmode="numeric" min="0" step="any" value="${g.steps||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('steps',this.value)"></div>${tgSlide('steps',g.steps,0,25000,500,'steps','Steps')}</div></section>
    ${drGroup('',drLink('Your goal',`${ph?ph+(gl.rate&&gl.mode!=='maintenance'?`, ${kg(gl.rate)} ${U()} a week`:''):'Cutting, bulking or maintaining'}. Get a calorie estimate.`,"drClose();obStart('settings')",'right')+(any?drLink('Clear food targets','Track without a target','tgClear()','x'):''))}`;}

/* ==== 11-share-ui.js ==== */
/* =====================================================================
   Share cards: PNGs drawn by ShareCards (canvas), previewed in a sheet,
   then saved as a normal browser download. Never shows body weight.
   ===================================================================== */
let SHARE=null;
function exerciseSessions(name){return Object.keys(D.workouts).filter(d=>(D.workouts[d].exercises||[]).some(e=>e.name===name&&!e.skipped&&doneSets(e).length)).length;}
function firstTop(name){const ds=Object.keys(D.workouts).sort();for(const d of ds){const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped);if(!e)continue;const ws=doneSets(e).map(s=>+s.weight).filter(w=>!isNaN(w)&&w>0);if(ws.length)return {d,w:Math.max(...ws)};}return null;}
function pbCardData(pb){const d=pb.date||cur,w=+pb.weight,r=+pb.reps||1,prev=bestBefore(pb.exercise,d),f=firstTop(pb.exercise);
  const since=f&&f.d<d&&w>f.w?`+${kg(Math.round((w-f.w)*100)/100)} ${U()} since ${MON[+f.d.slice(5,7)-1]} ${f.d.slice(0,4)}`:null;
  return {date:d,exercise:pb.exercise,weight:w,reps:r,prevBest:prev||null,e1rm:Math.round(e1rm(w,r)*10)/10,sessions:exerciseSessions(pb.exercise),sinceText:since,bar:barForCard(pb.exercise,w)};}
function sharePB(pb){if(!pb)return;makeCard('pb',pbCardData(pb),`pb-${slug(pb.exercise)}-${pb.date||cur}.png`,`${pb.exercise} PB`);}
function openShareSession(){const pbs=sessionPBs(cur);if(pbs.length){const top=pbs.slice().sort((a,b)=>e1rm(b.weight,b.reps)-e1rm(a.weight,a.reps))[0];sharePB(Object.assign({date:cur},top));}else shareWeek(weekStart(cur));}
function shareWeek(ws){const r=weekReview(ws);
  makeCard('week',{weekLabel:r.label,sessions:r.sessions,target:r.target,sets:r.sets,volumeKg:r.vol,volumeChangePct:r.volChange,
    topMuscle:r.top?{name:r.top.n,sets:Math.round(r.top.s)}:null,streakWeeks:r.streak,pbs:r.pbs.map(p=>({exercise:p.exercise,weight:p.weight,reps:p.reps}))},`week-${ws}.png`,'Weekly review');}
function shareYear(){const y=YIR_YEAR||todayStr().slice(0,4),s=wrappedStats(y);if(!s){toast('Nothing to share yet',`No sessions logged in ${y}.`);return;}
  makeCard('year',{year:s.year,sessions:s.sessions,volumeKg:s.volumeKg,prCount:s.prCount,longestStreak:s.longestStreak,topLift:s.topLift,mostTrainedMuscle:s.mostTrainedMuscle},`year-${y}.png`,`${y} in review`);}
function shareRanks(){const rs=rankedLifts().map(strengthRank).filter(r=>r&&r.started);if(!rs.length)return;
  const L=rs.map(r=>{const i=rankIdx(r.level);return {name:r.name,rank:RANKS[i].l,i,pos:Math.max(.06,Math.min(5,i+(r.next?r.prog:1))),est:`${kg(r.e1rm)} ${U()}${r.perDumbbell?' each':''}`};}).sort((a,b)=>b.pos-a.pos).slice(0,5);
  makeCard('rank',{date:todayStr(),lifts:L,colors:RANKS.map(x=>x.c)},`ranks-${todayStr()}.png`,'Strength ranks');}
function slug(s){return String(s||'card').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'card';}
async function makeCard(kind,data,filename,title){
  if(!window.ShareCards||!ShareCards[kind]){toast('Sharing unavailable','Reload the page and try again.');return;}
  if(SHARE&&SHARE.url)URL.revokeObjectURL(SHARE.url);
  SHARE={busy:true,title,filename};
  if(SH)swapSheet(sheetShare,{noFocus:true});else openSheet(sheetShare,{noFocus:true,onClose:()=>{if(SHARE&&SHARE.url)URL.revokeObjectURL(SHARE.url);SHARE=null;}});
  try{const blob=await ShareCards[kind](data);if(!SHARE)return;SHARE.blob=blob;SHARE.url=URL.createObjectURL(blob);SHARE.busy=false;}
  catch(e){if(!SHARE)return;SHARE.busy=false;SHARE.err="Couldn't draw the card on this device.";}
  if(SH&&SH.render===sheetShare)renderSheet();
}
function canNativeShare(){try{return !!(SHARE&&SHARE.blob&&navigator.canShare&&navigator.share&&navigator.canShare({files:[new File([SHARE.blob],SHARE.filename,{type:'image/png'})]}));}catch(e){return false;}}
function sheetShare(){if(!SHARE)return null;
  return {title:`${ic('share')} ${esc(SHARE.title)}`,noFocus:true,body:SHARE.busy?`<div class="sharewait"><div class="spin" aria-hidden="true"></div><div class="muted">Making your card…</div></div>`
    :SHARE.err?`<div class="hint">${esc(SHARE.err)}</div>`
    :`<img class="sharepic" src="${SHARE.url}" alt="${esc(SHARE.title)} card"><p class="muted small" style="text-align:center;margin:10px 0 0">1080 × 1350 image, ready for Instagram or WhatsApp. Body weight is never on it.</p>`,
    foot:SHARE.busy||SHARE.err?`<button class="btn block" onclick="closeSheet()">Close</button>`
      :`${canNativeShare()?`<button class="btn" onclick="nativeShare()">${ic('share')} Share</button>`:''}<button class="btn pri" onclick="saveCard()">${ic('download')} Save image</button>`};}
async function saveCard(){if(!SHARE||!SHARE.blob)return;
  try{const a=document.createElement('a');a.href=SHARE.url;a.download=SHARE.filename;document.body.appendChild(a);a.click();a.remove();toast('Image saved','Check your downloads.','good');}
  catch(e){toast("Couldn't save here",'Press and hold the picture to save it instead.');}
}
async function nativeShare(){if(!SHARE||!SHARE.blob)return;try{await navigator.share({files:[new File([SHARE.blob],SHARE.filename,{type:'image/png'})],title:SHARE.title});}
  catch(e){if(e&&e.name==='AbortError')return;saveCard();}}

/* ==== 12-inputs.js ==== */
/* =====================================================================
   Inputs you can set exactly: every number has a slider to drag AND a
   box to type the precise value. Sleep also works from bed/wake times.
   ===================================================================== */
/* code is a JS expression where $v is the new value, e.g. "sNutri('protein',$v)" */
function numSlide(id,label,val,min,max,step,code,unit,c,ph){
  const has=val!=null&&val!==''&&!isNaN(+val),v=has?+val:min,run=code.replace(/\$v/g,'this.value'),plain=esc(String(label).replace(/<[^>]+>/g,''));
  return `<div class="ns" style="--c:${c||'var(--papaya)'}"><div class="ns-top"><label for="${id}">${label}</label>
      <span class="ns-box"><input id="${id}" class="inp num" type="number" inputmode="decimal" min="${min}" step="any" value="${has?val:''}" placeholder="${ph!=null?ph:'—'}" onchange="${run}" onfocus="this.select()"><span class="u">${unit||''}</span></span></div>
    <input class="slider plain" type="range" min="${min}" max="${Math.max(max,v)}" step="${step}" value="${v}" style="--p:${Math.round((v-min)/(Math.max(max,v)-min)*100)}%" aria-label="${plain}, drag to set"
      oninput="document.getElementById('${id}').value=this.value;this.style.setProperty('--p',((this.value-this.min)/(this.max-this.min)*100)+'%')" onchange="${run}"></div>`;
}

/* ---------- sleep: drag, type, or bed and wake times ---------- */
let SL_TYPE=false;
function hm(mins){mins=Math.round(mins);const h=Math.floor(mins/60),m=mins%60;return m?`${h}h ${m}m`:`${h}h`;}
function sleepMin(){const v=allSleep()[cur];return v!=null?Math.round(v*60):null;}
function sSleepMin(m){m=Math.max(0,Math.min(960,Math.round(+m)));if(isNaN(m))return;sSleep(String(Math.round(m/60*10000)/10000));}
function sleepNudge(d){const m=sleepMin();sSleepMin((m!=null?m:450)+d);}
function sleepTyped(){const h=parseInt((document.getElementById('sl-h')||{}).value)||0,m=parseInt((document.getElementById('sl-m')||{}).value)||0;sSleepMin(h*60+Math.min(59,Math.max(0,m)));}
function sleepFromTimes(){const b=(document.getElementById('sl-bed')||{}).value,w=(document.getElementById('sl-wake')||{}).value;
  D.sleepTimes=D.sleepTimes||{};D.sleepTimes[cur]={bed:b||'',wake:w||''};
  if(b&&w){const t=x=>+x.slice(0,2)*60+ +x.slice(3,5);sSleepMin((t(w)-t(b)+1440)%1440);}else{save();}}
function sheetSleep(){
  const own=(D.sleepLog||{})[cur],auto=((D.health||{}).sleep||{})[cur],m=sleepMin(),cv=m!=null?m:450,tm=(D.sleepTimes||{})[cur]||{};
  return {title:'Sleep last night',noFocus:true,body:`${sleepTip()}
    <div class="bigread" style="--c:var(--violet)"><button class="race" id="sl-read" onclick="SL_TYPE=!SL_TYPE;renderSheet()" aria-label="${m!=null?hm(cv):'Not set'}. Tap to type an exact time.">${m!=null?hm(cv):'—'}</button>
      <div class="muted small">${m!=null?'slept':'drag, type or use the clock below'} · <button class="lnk" style="min-height:44px" onclick="SL_TYPE=!SL_TYPE;renderSheet()">${SL_TYPE?'hide typing':'type it exactly'}</button></div></div>
    ${SL_TYPE?`<div class="row" style="justify-content:center;gap:10px;margin:0 0 12px">
      <div class="field" style="width:110px"><label for="sl-h">Hours</label><input id="sl-h" class="inp num" type="number" inputmode="numeric" min="0" max="16" value="${Math.floor(cv/60)}" onchange="sleepTyped()" onfocus="this.select()"></div>
      <div class="field" style="width:110px"><label for="sl-m">Minutes</label><input id="sl-m" class="inp num" type="number" inputmode="numeric" min="0" max="59" value="${cv%60}" onchange="sleepTyped()" onfocus="this.select()"></div></div>`:''}
    <div class="row" style="gap:10px;--c:var(--violet)"><button class="iconbtn" onclick="sleepNudge(-5)" aria-label="5 minutes less">${ic('minus')}</button>
      <input class="slider plain grow" type="range" min="0" max="840" step="5" value="${Math.min(840,cv)}" style="--p:${Math.min(100,cv/840*100)}%" aria-label="Hours slept, drag to set"
        oninput="document.getElementById('sl-read').textContent=hm(+this.value);this.style.setProperty('--p',(this.value/840*100)+'%')" onchange="sSleepMin(this.value)">
      <button class="iconbtn" onclick="sleepNudge(5)" aria-label="5 minutes more">${ic('plus')}</button></div>
    <div class="ticks" aria-hidden="true"><span>0</span><span>2h</span><span>4h</span><span>6h</span><span>8h</span><span>10h</span><span>12h</span><span>14h</span></div>
    <div class="orline">or use the clock</div>
    <div class="row" style="gap:10px"><div class="field grow"><label for="sl-bed">${ic('moon')} Fell asleep</label><input id="sl-bed" class="inp num" type="time" value="${esc(tm.bed||'')}" onchange="sleepFromTimes()"></div>
      <div class="field grow"><label for="sl-wake">${ic('today')} Woke up</label><input id="sl-wake" class="inp num" type="time" value="${esc(tm.wake||'')}" onchange="sleepFromTimes()"></div></div>
    
    ${own!=null?`<button class="btn ghost block" style="margin-top:10px" onclick="sSleep('')">${ic('trash')} Clear</button>`:''}`,foot:DONE_FOOT};
}

/* ---------- food, steps, study, reading ---------- */
function sheetFood(){const n=D.nutrition[cur]||{},auto=((D.health||{}).nutrition||{})[cur],g=D.macroGoals||{},meals=D.meals||[],eaten=n.meals||[];
  const f=(k,l,max,step,unit,c,ai)=>numSlide('nu-'+k,l+(g[k]?` <span class="muted">· goal ${g[k]}</span>`:''),n[k],0,Math.max(max,(g[k]||0)*1.5),step,`sNutri('${k}',$v)`,unit,c,auto?Math.round(auto[ai]):'—');
  return {title:'Food',noFocus:true,body:`
    <div class="lab" style="display:flex;justify-content:space-between;align-items:center"><span>Your meals · one tap to add</span><button class="lnk" style="min-height:44px" onclick="openMeal()">${ic('plus')} New</button></div>
    ${meals.length?`<div class="meals">${meals.map(m=>`<div class="meal"><button class="m-add" onclick="eatMeal('${m.id}')" aria-label="Add ${esc(m.name)}">${ic('bowl')}<span><b>${esc(m.name)}</b><em>${[m.cal?m.cal+' kcal':'',m.protein?m.protein+' g protein':''].filter(Boolean).join(' · ')||'no numbers yet'}</em></span>${ic('plus')}</button>
        <button class="iconbtn" style="width:44px;height:auto;border-radius:0 16px 16px 0" onclick="openMeal('${m.id}')" aria-label="Edit ${esc(m.name)}">${ic('edit')}</button></div>`).join('')}</div>`
      :`<p class="muted small" style="margin:2px 2px 12px">Save the meals you eat most (say "chicken rice bowl, 650 kcal, 55 g protein") and log them with one tap.</p>`}
    ${eaten.length?`<div class="lab" style="margin-top:12px">Added ${cur===todayStr()?'today':'this day'}</div><div class="chiprow" style="margin:6px 0 4px">${eaten.map((m,i)=>`<button class="chip" onclick="uneatMeal(${i})" aria-label="Remove ${esc(m.n)}">${esc(m.n)} ${ic('x')}</button>`).join('')}</div>`:''}
    <div class="orline">totals for the day</div>
    ${f('protein','Protein',300,5,'g','var(--pink)',1)}${f('cal','Calories',5000,25,'kcal','var(--papaya)',0)}${f('carb','Carbs',600,5,'g','var(--blue)',2)}${f('fat','Fat',200,1,'g','var(--yellow)',3)}`,foot:DONE_FOOT};}
/* meal presets */
const MEAL_KEYS=['cal','protein','carb','fat'];
function eatMeal(id){const m=(D.meals||[]).find(x=>x.id===id);if(!m)return;const n=D.nutrition[cur]=D.nutrition[cur]||{};
  MEAL_KEYS.forEach(k=>{if(+m[k])n[k]=Math.round(((+n[k]||0)+ +m[k])*10)/10;});(n.meals=n.meals||[]).push({n:m.name,cal:+m.cal||0,protein:+m.protein||0,carb:+m.carb||0,fat:+m.fat||0});save();refresh();toast(`${m.name} added`,[m.cal?m.cal+' kcal':'',m.protein?m.protein+' g protein':''].filter(Boolean).join(' · '));}
function uneatMeal(i){const n=D.nutrition[cur];if(!n||!n.meals||!n.meals[i])return;const m=n.meals.splice(i,1)[0];MEAL_KEYS.forEach(k=>{if(+m[k])n[k]=Math.max(0,Math.round(((+n[k]||0)- +m[k])*10)/10);});save();refresh();}
let MEAL=null;
function openMeal(id){const m=id?(D.meals||[]).find(x=>x.id===id):null;MEAL=m?Object.assign({},m):{id:null,name:'',cal:null,protein:null,carb:null,fat:null};swapSheet(sheetMeal,{noFocus:true});}
function sheetMeal(){const m=MEAL;return {title:m.id?'Edit meal':'New meal',back:'swapSheet(foodSheet())',noFocus:true,body:`
  <div class="field" style="margin-bottom:14px"><label for="ml-n">Name</label><input id="ml-n" class="inp" value="${esc(m.name)}" maxlength="40" placeholder="e.g. Chicken rice bowl" oninput="MEAL.name=this.value"></div>
  ${numSlide('ml-cal','Calories',m.cal,0,2000,10,"MEAL.cal=+$v",'kcal','var(--papaya)')}${numSlide('ml-protein','Protein',m.protein,0,150,1,"MEAL.protein=+$v",'g','var(--pink)')}${numSlide('ml-carb','Carbs',m.carb,0,250,1,"MEAL.carb=+$v",'g','var(--blue)')}${numSlide('ml-fat','Fat',m.fat,0,100,1,"MEAL.fat=+$v",'g','var(--yellow)')}
  ${m.id?`<button class="btn ghost block hold" style="color:#FF9AA8" data-hold="delMeal('${m.id}')" aria-label="Hold to delete meal">${ic('trash')} Hold to delete meal</button>`:''}`,foot:`<button class="btn pri" onclick="saveMeal()">Save meal</button>`};}
function saveMeal(){const m=MEAL;if(!m)return;m.name=String(m.name||'').trim();if(!m.name){toast('Give it a name','','bad');return;}D.meals=D.meals||[];
  if(m.id){const i=D.meals.findIndex(x=>x.id===m.id);if(i>-1)D.meals[i]=m;}else{m.id=uid();D.meals.push(m);}save();swapSheet(foodSheet(),{noFocus:true});refresh();}
function delMeal(id){snapUndo('Meal');D.meals=(D.meals||[]).filter(x=>x.id!==id);save();swapSheet(foodSheet(),{noFocus:true});refresh();}
function sheetSteps(){const s=D.steps[cur],auto=((D.health||{}).stepsDaily||{})[cur],g=(D.macroGoals||{}).steps;
  return {title:'Steps',noFocus:true,body:`${numSlide('st-in','Steps today'+(g?` <span class="muted">· goal ${g.toLocaleString('en-GB')}</span>`:''),s,0,25000,100,'sSteps($v)','steps','var(--blue)',auto!=null?auto:'—')}
    <div class="chiprow" style="margin-top:4px">${[5000,8000,10000,12000,15000].map(v=>`<button class="chip${s===v?' on':''}" onclick="sSteps(${v})">${v.toLocaleString('en-GB')}</button>`).join('')}</div>`,foot:DONE_FOOT};}
function sheetReading(){const l=D.books[cur]||[];
  return {title:'Reading',back:'openLogMore()',noFocus:true,body:`${l.map((b,i)=>`<div class="card tight"><div class="field"><label for="bk-t${i}">Book</label><input id="bk-t${i}" class="inp" value="${esc(b.title)}" onchange="sBk(${i},'title',this.value)"></div>
    <div style="margin-top:12px">${numSlide('bk-p'+i,'Pages',b.pages,0,150,1,`sBk(${i},'pages',$v)`,'pages','var(--amber)')}${numSlide('bk-m'+i,'Time',b.minutes,0,180,5,`sBk(${i},'minutes',$v)`,'min','var(--amber)')}</div>
    <button class="btn ghost block" onclick="rBk(${i})">${ic('trash')} Remove</button></div>`).join('')}
    <button class="btn block" onclick="aBk()">${ic('plus')} Add a reading session</button>
    <button class="btn ghost block" style="margin-top:10px" onclick="openBooks()">${ic('book')} Open Books</button>`,foot:DONE_FOOT};}

/* ---------- rest timer: tap the time to set it exactly ---------- */
function fmtClock(s){s=Math.max(0,Math.round(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
function restSetTo(secs){secs=Math.max(10,Math.min(900,Math.round(+secs)));if(isNaN(secs))return;
  if(REST.total){REST.total=secs;REST.end=Date.now()+secs*1000;REST.done=false;updateRestBar();}else startRest(secs,REST_EX||'',REST_EX);
  if(REST_KEEP&&REST_EX){(D.restPrefs=D.restPrefs||{})[REST_EX]=secs;save();}renderSheet();}
let REST_EX='',REST_KEEP=false;
function restKeep(){REST_KEEP=!REST_KEEP;if(!REST_EX)return;D.restPrefs=D.restPrefs||{};if(REST_KEEP)D.restPrefs[REST_EX]=REST.total||restFor(REST_EX).secs;else delete D.restPrefs[REST_EX];save();renderSheet();}
function openRestSet(){REST_EX=REST.ex||'';REST_KEEP=!!(REST_EX&&(D.restPrefs||{})[REST_EX]);openSheet(sheetRest,{noFocus:true});}
function sheetRest(){const t=REST.total||(REST_EX?restFor(REST_EX).secs:120);
  return {title:'Rest time',noFocus:true,body:`<div class="bigread" style="--c:var(--papaya)"><div class="race" id="rs-read">${fmtClock(t)}</div><div class="muted small">${REST_EX?esc(REST_EX):'rest between sets'} · restarts the countdown</div></div>
    <div class="row" style="gap:10px"><button class="iconbtn" onclick="restSetTo(${t-5})" aria-label="5 seconds less">${ic('minus')}</button>
      <input class="slider plain grow" type="range" min="15" max="${Math.max(480,t)}" step="5" value="${t}" style="--p:${(t-15)/(Math.max(480,t)-15)*100}%" aria-label="Rest time, drag to set"
        oninput="document.getElementById('rs-read').textContent=fmtClock(+this.value);this.style.setProperty('--p',((this.value-15)/(this.max-15)*100)+'%')" onchange="restSetTo(this.value)">
      <button class="iconbtn" onclick="restSetTo(${t+5})" aria-label="5 seconds more">${ic('plus')}</button></div>
    <div class="chiprow" style="justify-content:center;margin-top:12px">${[45,60,90,120,150,180,240].map(s=>`<button class="chip${t===s?' on':''}" onclick="restSetTo(${s})">${fmtClock(s)}</button>`).join('')}</div>
    ${REST_EX?`<div class="li" style="margin-top:14px"><span class="lt"><b>Always use this for ${esc(REST_EX)}</b><span>Otherwise the app learns your usual rest.</span></span>
      <button class="tgl${REST_KEEP?' on':''}" role="switch" aria-checked="${REST_KEEP}" aria-label="Always use this rest time" onclick="restKeep()"></button></div>`:''}`,foot:DONE_FOOT};}

/* ==== 13-journal-old.js ==== */
/* =====================================================================
   Journal: a place you want to open. A prompt each night, what the day
   held shown alongside, and your entries as pages you can flick back
   through. Body weight never appears here.
   ===================================================================== */
const J_PROMPTS=['What is one thing you are proud of today?','What gave you energy today, and what drained it?','What would make tomorrow a win?','What did you learn today, in the gym or outside it?',
  'Who made today better?','What are you putting off, and what is the first small step?','Describe today in three words. Then explain one of them.','What would you tell yourself this morning?',
  'What went better than you expected?','Where did you surprise yourself?','What is on your mind that you have not said out loud?','What are you grateful for right now?',
  'What is one thing you would do differently?','What moved you closer to where you want to be in a year?'];
let J_D=null,J_OFF=0,J_OPEN=new Set(),_jT=null,HTAB='cal';
const J_ACC=['var(--violet)','var(--papaya)','var(--blue)','var(--pink)','var(--teal)'];
function jPrompt(d){const t=new Date(d+'T12:00:00'),n=Math.floor((t-new Date(t.getFullYear(),0,0))/864e5);return J_PROMPTS[(n+J_OFF)%J_PROMPTS.length];}
function jEntries(){return memo('jEntries',()=>Object.entries(D.journal||{}).filter(([,t])=>t&&String(t).trim()).sort((a,b)=>b[0].localeCompare(a[0])));}
function jWords(t){return (String(t||'').trim().match(/\S+/g)||[]).length;}
function jStreak(){return dayStreak(x=>!!(D.journal[x]&&String(D.journal[x]).trim()));}
function jAccent(d){return J_ACC[(+d.slice(8)+ +d.slice(5,7))%J_ACC.length];}
/* what the day held, as small chips (never weight) */
function jContext(d){const out=[],w=D.workouts[d];
  if(sessionHasWork(d)){out.push(`${ic('dumbbell')}${esc(tLabel(w.type)||'Gym')}`);const pb=sessionPBs(d).length;if(pb)out.push(`${ic('trophy')}${plural(pb,'PB')}`);}
  else if(w&&w.type==='rest')out.push(`${ic('bed')}Rest day`);
  const sl=allSleep()[d];if(sl!=null)out.push(`${ic('moon')}${fmtH(sl)}`);
  const st=(D.study[d]||[]).reduce((a,x)=>a+(+x.minutes||0),0);if(st)out.push(`${ic('cap')}${st} min study`);
  return out.slice(0,4).map(x=>`<span class="jchip">${x}</span>`).join('');}

function jHead(d){const p=(D.jprompts||{})[d];return p?`<div class="jh">${esc(p)}</div>`:'';}
function jSetPrompt(d,p){D.jprompts=D.jprompts||{};if(p)D.jprompts[d]=p;else delete D.jprompts[d];save();}
/* morning: one quiet row instead of the full card */
function journalRow(){const t=D.journal[cur],has=!!(t&&String(t).trim()),n=jStreak();
  return `<button class="jrow" onclick="openJournal('${cur}'${has?'':',true'})"><span class="qi">${ic('journal')}</span><span class="lt"><b>${has?"Today's page · "+plural(jWords(t),'word'):jPageName()}</b><span>${has?esc(String(t).slice(0,60)):esc(jPrompt(cur))}</span></span>${n>1?`<span class="tag">${n} days</span>`:''}${ic('right','chev')}</button>`;}
/* ---------- Today card ---------- */
function journalCard(){const t=D.journal[cur],has=!!(t&&String(t).trim()),n=jStreak(),isT=cur===todayStr();
  if(has)return `<div class="st">Journal<em>${plural(jWords(t),'word')}</em></div>
    <button class="jcard has" style="--c:${jAccent(cur)}" onclick="openJournal('${cur}')" aria-label="Edit ${isT?"today's":'this'} journal page">
      <div class="jk">${ic('journal')} ${isT?"Today's page":'This page'}${n>1?` · ${n} days running`:''}</div>${jHead(cur)}<div class="jt jclamp">${esc(t)}</div><div class="jgo">${ic('edit')} Keep writing</div></button>`;
  return `<div class="st">Journal${n?`<em>${n}-day streak</em>`:''}</div>
    <section class="jcard" style="--c:var(--violet)"><div class="jk">${ic('journal')} ${isT?jPageName():'This page'} is empty</div>
      <div class="jq">${esc(jPrompt(cur))}</div>
      <div class="row" style="margin-top:16px;gap:10px"><button class="btn pri grow" onclick="openJournal('${cur}',true)">${ic('edit')} Write about it</button>
        <button class="btn" onclick="J_OFF++;refresh()" aria-label="Show a different prompt">${ic('history')}</button><button class="btn" onclick="openJournal('${cur}')">Blank</button></div></section>`;}

/* ---------- writer ---------- */
function jCount(){const t=document.getElementById('jr-in'),c=document.getElementById('jr-count');if(t&&c)c.textContent=plural(jWords(t.value),'word');}
/* the prompt is kept beside the entry as its heading; it never goes into your text */
function jUsePrompt(){jKeep();jSetPrompt(J_D,jPrompt(J_D));renderSheet();const t=document.getElementById('jr-in');if(t){try{t.focus();}catch(e){}}}
function jKeep(){const t=document.getElementById('jr-in');if(t){const d=J_D||cur;if(t.value.trim()==='')delete D.journal[d];else D.journal[d]=t.value;}}
function jDelete(){const d=J_D||cur;snapUndo('Journal entry');delete D.journal[d];if(D.jprompts)delete D.jprompts[d];const t=document.getElementById('jr-in');if(t)t.value='';save();closeSheet(true);refresh();}
/* ---------- the journal itself (History > Journal) ---------- */
function jMemory(){const t=todayStr(),has=d=>D.journal[d]&&String(D.journal[d]).trim();
  for(let y=1;y<=4;y++){const d=(+t.slice(0,4)-y)+t.slice(4);if(has(d))return {d,l:y===1?'A year ago today':`${y} years ago today`};}
  for(const [n,l] of [[182,'Six months ago'],[91,'Three months ago'],[30,'A month ago']]){const d=shift(t,-n);if(has(d))return {d,l};}
  return null;}
function jPage(d,t){const open=J_OPEN.has(d),long=t.length>260||t.split('\n').length>5,dt=new Date(d+'T12:00:00'),ctx=jContext(d);
  return `<article class="jpage" style="--c:${jAccent(d)}"><div class="jd"><b>${+d.slice(8)}</b><span>${DAYS[dt.getDay()]}</span></div>
    <div class="jb">${ctx?`<div class="jchips">${ctx}</div>`:''}${jHead(d)}<div class="jt${long&&!open?' jclamp':''}">${esc(t)}</div>
      <div class="jacts">${long?`<button class="lnk" onclick="J_OPEN.${open?'delete':'add'}('${d}');refresh()">${open?'Show less':'Read it all'}</button>`:''}
        <button class="lnk" onclick="openJournal('${d}')">${ic('edit')} Edit</button><button class="lnk" onclick="HTAB='cal';hJump('${d}')">See the day</button></div></div></article>`;}

/* ==== 14-body-old.js ==== */
/* =====================================================================
   Flat body map: front and back, coloured by hard sets per week. Loads
   instantly (no 3D), tap a muscle for the detail.
   ===================================================================== */
let MAP_SEL=null;
function muscleLast(k){return memo('mlast:'+k,()=>{const ds=Object.keys(D.workouts).filter(sessionHasWork).sort().reverse();
  for(const d of ds){if((D.workouts[d].exercises||[]).some(e=>!e.skipped&&doneSets(e).length&&((muscleOf(e.name)||{})[k]||0)>=.5))return d;}return null;});}
function muscleTop(k,end,days){const start=shift(end,-(days-1)),by={};
  Object.keys(D.workouts).forEach(d=>{if(d<start||d>end)return;(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;const f=(muscleOf(e.name)||{})[k]||0,n=doneSets(e).length;if(f&&n)by[e.name]=(by[e.name]||0)+f*n;});});
  return Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);}
function mapTip(win){const k=MAP_SEL;if(!k)return muscleTipDefault().replace('nothing is lit up','the map is grey');
  const s=win.s[k]||0,last=muscleLast(k),top=muscleTop(k,win.end,MH_DAYS);
  return `<b>${muscleName(k)}</b>: ${fmtSets(s)} hard sets ${windowLabel(win)}, ${zoneLabel(s)}.${top.length?` Mostly from ${top.map(esc).join(', ')}.`:''}${last?` Last trained ${nice(last).a}.`:' Not trained yet.'}`;}

/* ==== 15-study.js ==== */
/* =====================================================================
   Study: your modules, a focus timer that logs to them, hours against a
   weekly target, and coursework/exam deadlines that count down on Today
   (and switch training to exam mode in the last week before an exam).
   ===================================================================== */
const MOD_PRESETS=[{id:'m1',name:'Module 1',code:'',c:'#F4F4F2'},{id:'m2',name:'Module 2',code:'',c:'#3C82E8'},{id:'m3',name:'Module 3',code:'',c:'#E0384B'}];
const MOD_COLS=['#F4F4F2','#3C82E8','#E0384B','#8B9BB4','#2FB457','#F2C230','#2FB457'];
function mods(){if(!Array.isArray(D.modules))D.modules=MOD_PRESETS.map(m=>Object.assign({target:240},m));return D.modules;}
function modBy(id){return mods().find(m=>m.id===id)||null;}
function modOf(entry){if(entry.mod&&modBy(entry.mod))return modBy(entry.mod);const s=String(entry.subject||'').trim().toLowerCase();if(!s)return null;
  return mods().find(m=>m.name.toLowerCase()===s||(m.code&&m.code.toLowerCase()===s)||m.name.toLowerCase().split(' ')[0]===s.split(' ')[0])||null;}
function studyDayMin(d,modId){return ((D.study||{})[d]||[]).reduce((a,x)=>{if(modId){const m=modOf(x);if(!m||m.id!==modId)return a;}return a+(+x.minutes||0);},0);}
function studyRangeMin(from,to,modId){let n=0;Object.keys(D.study||{}).forEach(d=>{if(d>=from&&d<=to)n+=studyDayMin(d,modId);});return n;}
function studyWeekMin(ws,modId){return studyRangeMin(ws,shift(ws,6),modId);}
function studyWeekTarget(){return mods().reduce((a,m)=>a+(+m.target||0),0);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}

/* ---------- focus timer ---------- */
function focusRunning(){return !!(D&&D.focus&&D.focus.run);}
function focusSecs(){const f=D.focus;if(!f)return 0;return Math.max(0,Math.round((f.acc||0)+(f.run?(Date.now()-f.start)/1000:0)));}
function focusStart(modId){unlockAudio();if(D.focus&&(D.focus.run||D.focus.acc)){if(D.focus.mod===modId){focusResume();return;}focusStop(true);}
  D.focus={mod:modId,start:Date.now(),acc:0,run:true,day:todayStr()};save();refresh();syncWake();focusTick();}
function focusPause(){const f=D.focus;if(!f||!f.run)return;f.acc=focusSecs();f.run=false;save();refresh();syncWake();}
function focusResume(){const f=D.focus;if(!f||f.run)return;f.start=Date.now();f.run=true;save();refresh();syncWake();}
function focusStop(quiet){const f=D.focus;if(!f)return;const secs=focusSecs(),mins=Math.round(secs/60),m=modBy(f.mod),d=todayStr();
  if(mins>=1){const l=D.study[d]=D.study[d]||[];const e=l.find(x=>x.mod===f.mod&&x.timer);if(e)e.minutes=(+e.minutes||0)+mins;else l.push({subject:m?m.name:'Study',mod:f.mod,minutes:mins,notes:'',timer:true});}
  D.focus=null;save();refresh();syncWake();if(!quiet)toast(mins>=1?`${hm(mins)} logged`:'Timer stopped',mins>=1?(m?m.name:'Study'):'Under a minute, nothing logged');}
function focusClock(){const s=focusSecs(),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');}
function focusTick(){if(!D||!D.focus)return;const t=focusClock();document.querySelectorAll('.fclock').forEach(el=>{if(el.textContent!==t)el.textContent=t;});}
setInterval(focusTick,1000);
function focusBar(){const f=D.focus;if(!f||cur!==todayStr())return '';const m=modBy(f.mod);
  return `<section class="focusbar" style="--c:${m?m.c:'var(--teal)'}"><button class="fb-main" onclick="openStudy()" aria-label="Open study"><span class="fclock race">${focusClock()}</span><span class="fb-t"><em>${f.run?'Focusing':'Paused'}</em><b>${esc(m?m.name:'Study')}</b></span></button>
    <button class="iconbtn" onclick="${f.run?'focusPause()':'focusResume()'}" aria-label="${f.run?'Pause':'Resume'} timer">${ic(f.run?'pause':'play')}</button><button class="iconbtn" onclick="focusStop()" aria-label="Stop and log">${ic('stop')}</button></section>`;}

/* ---------- deadlines ---------- */
function deadlinesUp(){const t=todayStr();return (D.deadlines||[]).filter(x=>x.date>=t).sort((a,b)=>a.date.localeCompare(b.date));}
function dlWhen(x){const n=daysBetween(todayStr(),x.date);return n===0?'Today':n===1?'Tomorrow':n+' days';}
function deadlineStrip(){if(cur!==todayStr())return '';const l=deadlinesUp().filter(x=>daysBetween(todayStr(),x.date)<=14).slice(0,2);if(!l.length)return '';
  return l.map(x=>{const m=modBy(x.mod),n=daysBetween(todayStr(),x.date);return `<button class="dlrow${n<=3?' hot':''}" style="--c:${m?m.c:'var(--yellow)'}" onclick="openStudy()"><span class="dn race">${n}</span><span class="dt"><em>${n===1?'day':'days'} to go · ${x.kind==='exam'?'exam':'coursework'}</em><b>${esc(x.title||(m?m.name:'Deadline'))}</b></span>${ic('right','chev')}</button>`;}).join('');}
let DL_NEW=null;
function openDeadline(id){const x=id?(D.deadlines||[]).find(d=>d.id===id):null;DL_NEW=x?Object.assign({},x):{id:null,title:'',mod:mods()[0]?mods()[0].id:'',kind:'coursework',date:shift(todayStr(),14)};swapOrOpen(sheetDeadline);}
function swapOrOpen(f,o){if(SH)swapSheet(f,o);else openSheet(f,o||{noFocus:true});}
function sheetDeadline(){const x=DL_NEW;return {title:x.id?'Edit deadline':'New deadline',back:'swapSheet(sheetStudy2)',noFocus:true,body:`
  <div class="field"><label for="dl-t">What is it?</label><input id="dl-t" class="inp" value="${esc(x.title)}" placeholder="e.g. Lab report 2" oninput="DL_NEW.title=this.value"></div>
  <div class="lab" style="margin-top:14px">Module</div><div class="chiprow" style="margin-top:6px">${mods().map(m=>`<button class="chip${x.mod===m.id?' on':''}" onclick="DL_NEW.mod='${m.id}';renderSheet()" aria-pressed="${x.mod===m.id}">${esc(m.code||m.name)}</button>`).join('')}</div>
  <div class="lab" style="margin-top:14px">Type</div><div class="chiprow" style="margin-top:6px">${[['coursework','Coursework'],['exam','Exam']].map(([k,l])=>`<button class="chip${x.kind===k?' on':''}" onclick="DL_NEW.kind='${k}';renderSheet()" aria-pressed="${x.kind===k}">${l}</button>`).join('')}</div>
  ${x.kind==='exam'?'<p class="muted small" style="margin:8px 2px 0">In the week before an exam, training switches to the lighter exam plan automatically.</p>':''}
  <div class="field" style="margin-top:14px"><label for="dl-d">Date</label><input id="dl-d" class="inp num" type="date" value="${esc(x.date)}" onchange="DL_NEW.date=this.value"></div>
  ${x.id?`<button class="btn ghost block hold" style="margin-top:14px;color:#FF9AA8" data-hold="delDeadline('${x.id}')" aria-label="Hold to delete deadline">${ic('trash')} Hold to delete</button>`:''}`,
  foot:`<button class="btn pri" onclick="saveDeadline()">Save</button>`};}
function saveDeadline(){const x=DL_NEW;if(!x||!DATE_RE.test(x.date||'')){toast('Pick a date','','bad');return;}D.deadlines=D.deadlines||[];
  if(!x.title.trim())x.title=(modBy(x.mod)||{name:'Deadline'}).name+(x.kind==='exam'?' exam':' coursework');
  if(x.id){const i=D.deadlines.findIndex(d=>d.id===x.id);if(i>-1)D.deadlines[i]=x;}else{x.id=uid();D.deadlines.push(x);}save();swapSheet(sheetStudy2);refresh();}
function delDeadline(id){snapUndo('Deadline');D.deadlines=(D.deadlines||[]).filter(d=>d.id!==id);save();swapSheet(sheetStudy2);refresh();}

/* ---------- study sheet ---------- */
function openStudy(){openSheet(sheetStudy2,{noFocus:true});}
function sheetStudy2(){
  const ws=weekStart(todayStr()),f=D.focus,tot=studyWeekMin(ws),tt=studyWeekTarget(),dl=deadlinesUp(),today=D.study[cur]||[];
  return {title:'Study',noFocus:true,body:`
    ${f?`<section class="focusbig" style="--c:${(modBy(f.mod)||{c:'var(--teal)'}).c}"><div class="muted small">${f.run?'Focusing on':'Paused'} · ${esc((modBy(f.mod)||{name:'Study'}).name)}</div><div class="fclock race">${focusClock()}</div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:10px"><button class="btn" onclick="${f.run?'focusPause()':'focusResume()'}">${ic(f.run?'pause':'play')} ${f.run?'Pause':'Resume'}</button><button class="btn pri" onclick="focusStop()">${ic('stop')} Stop and log</button></div>
      <div class="muted small" style="margin-top:8px">${P().keepAwake?'Screen stays on while this runs.':''}</div></section>`:''}
    <div class="lab" style="display:flex;justify-content:space-between"><span>This week</span><span>${hm(tot)}${tt?' of '+hm(tt):''}</span></div>
    <div class="modlist">${mods().map(m=>{const wm=studyWeekMin(ws,m.id),pct=m.target?Math.min(100,wm/m.target*100):0;
      return `<div class="modrow" style="--c:${m.c}"><button class="mr-main" onclick="openModule('${m.id}')" aria-label="${esc(m.name)}: ${hm(wm)}${m.target?' of '+hm(m.target):''} this week. Edit"><b>${esc(m.name)}</b><em>${m.code?esc(m.code)+' · ':''}${hm(wm)}${m.target?' of '+hm(m.target):''}</em><span class="mbar"><i style="width:${pct.toFixed(0)}%"></i></span></button>
        <button class="iconbtn go" onclick="focusStart('${m.id}')" aria-label="Start focus timer for ${esc(m.name)}">${ic(f&&f.mod===m.id&&f.run?'clock':'play')}</button></div>`;}).join('')}</div>
    <button class="btn ghost block" onclick="addModule()">${ic('plus')} Add a module</button>
    <div class="lab" style="display:flex;justify-content:space-between;align-items:center;margin-top:18px"><span>Deadlines</span><button class="lnk" style="min-height:44px" onclick="openDeadline()">${ic('plus')} Add</button></div>
    ${dl.length?`<div class="list">${dl.slice(0,6).map(x=>{const m=modBy(x.mod);return `<button class="li" style="--c:${m?m.c:'var(--yellow)'}" onclick="openDeadline('${x.id}')"><span class="qi">${ic(x.kind==='exam'?'cap':'edit')}</span><span class="lt"><b>${esc(x.title)}</b><span>${m?esc(m.code||m.name)+' · ':''}${nice(x.date).a}</span></span><span class="tag ${daysBetween(todayStr(),x.date)<=3?'bad':daysBetween(todayStr(),x.date)<=14?'warn':''}">${dlWhen(x)}</span></button>`;}).join('')}</div>`
      :emptyState('cal','No deadlines yet','Add coursework and exams to get a countdown on Today.')}
    <div class="lab" style="margin-top:18px">${cur===todayStr()?'Logged today':'Logged on '+nice(cur).a}</div>
    ${today.length?`<div class="list">${today.map((s,i)=>{const m=modOf(s);return `<div class="li" style="--c:${m?m.c:'var(--teal)'}"><span class="qi">${ic(s.timer?'clock':'cap')}</span><span class="lt"><b>${esc(s.subject||'Study')}</b><span>${hm(+s.minutes||0)}${s.notes?' · '+esc(s.notes):''}</span></span><button class="iconbtn" style="width:44px;height:44px" onclick="rSt(${i})" aria-label="Remove">${ic('trash')}</button></div>`;}).join('')}</div>`:'<div class="muted small" style="margin:6px 2px">Nothing yet. Start a timer above, or add time by hand inside a module.</div>'}`,
    foot:DONE_FOOT};}
function addModule(){const m={id:uid(),name:'New module',code:'',c:MOD_COLS[mods().length%MOD_COLS.length],target:240};mods().push(m);save();openModule(m.id);}
let MOD_ID=null,MOD_ADD=30;
function openModule(id){MOD_ID=id;MOD_ADD=30;swapOrOpen(sheetModule);}
function setMod(k,v){const m=modBy(MOD_ID);if(!m)return;m[k]=k==='target'?Math.max(0,Math.round(+v)||0):String(v);save();refresh();}
function modAddTime(){const m=modBy(MOD_ID);if(!m||!(MOD_ADD>0))return;(D.study[cur]=D.study[cur]||[]).push({subject:m.name,mod:m.id,minutes:Math.round(MOD_ADD),notes:''});save();refresh();toast(`${hm(MOD_ADD)} added`,m.name);}
function delModule(){const m=modBy(MOD_ID);if(!m)return;snapUndo('Module');D.modules=mods().filter(x=>x.id!==MOD_ID);if(D.focus&&D.focus.mod===MOD_ID)D.focus=null;save();swapSheet(sheetStudy2);refresh();}
function sheetModule(){const m=modBy(MOD_ID);if(!m)return sheetStudy2();const ws=weekStart(todayStr()),wm=studyWeekMin(ws,m.id),all=studyRangeMin('0000','9999',m.id);
  return {title:esc(m.name),back:'swapSheet(sheetStudy2)',noFocus:true,body:`<div style="--c:${m.c}">
    <div class="stat-grid" style="margin-bottom:14px"><div class="sb c" style="--c:${m.c}"><div class="n">${hm(wm)}</div><div class="l">this week${m.target?' of '+hm(m.target):''}</div></div><div class="sb c" style="--c:${m.c}"><div class="n">${hm(all)}</div><div class="l">all time</div></div></div>
    <button class="btn pri block" onclick="focusStart('${m.id}');swapSheet(sheetStudy2)">${ic('play')} Start focus timer</button>
    <div class="orline">or add time by hand</div>
    ${numSlide('mod-add','Time studied',MOD_ADD,5,240,5,'MOD_ADD=+$v','min',m.c)}
    <button class="btn block" onclick="modAddTime()">${ic('plus')} Add to ${cur===todayStr()?'today':nice(cur).a}</button>
    <div class="orline">module settings</div>
    <div class="field"><label for="mod-n">Name</label><input id="mod-n" class="inp" value="${esc(m.name)}" maxlength="48" onchange="setMod('name',this.value.trim()||'Module')"></div>
    <div class="field" style="margin-top:10px"><label for="mod-c">Module code <span class="muted">(optional)</span></label><input id="mod-c" class="inp" value="${esc(m.code||'')}" maxlength="12" autocapitalize="characters" onchange="setMod('code',this.value.trim())"></div>
    <div style="margin-top:14px">${numSlide('mod-t','Weekly target',m.target,0,900,15,"setMod('target',$v)",'min',m.c)}</div>
    <div class="chiprow">${MOD_COLS.map(c=>`<button class="swatch${m.c===c?' on':''}" style="background:${c}" onclick="setMod('c','${c}')" aria-label="Colour" aria-pressed="${m.c===c}"></button>`).join('')}</div>
    <button class="btn ghost block hold" style="margin-top:14px;color:#FF9AA8" data-hold="delModule()" aria-label="Hold to delete module">${ic('trash')} Hold to delete module</button></div>`,foot:DONE_FOOT};}
/* Progress: this week's hours per module */
/* ---------- small illustrated empty states ---------- */
const EMPTY_ART={
  lift:'<path d="M14 40h52" stroke-width="5"/><rect x="10" y="24" width="9" height="32" rx="3"/><rect x="61" y="24" width="9" height="32" rx="3"/><rect x="2" y="31" width="6" height="18" rx="2.500"/><rect x="72" y="31" width="6" height="18" rx="2.500"/><path d="M30 14l4 6M40 10v8M50 14l-4 6" stroke-width="3" opacity=".7"/>',
  moon:'<path d="M52 12a26 26 0 1 0 14 40A22 22 0 0 1 52 12z"/><path d="M18 14v8M14 18h8M66 22v6M63 25h6M24 62v6M21 65h6" stroke-width="3" opacity=".7" fill="none"/>',
  page:'<rect x="18" y="8" width="38" height="56" rx="6"/><path d="M27 24h20M27 34h20M27 44h12" stroke="#0D0D0E" stroke-width="3.500" fill="none"/><path d="M58 60l12-26 6 3-12 26-7 4z" opacity=".75"/>',
  chart:'<rect x="10" y="42" width="11" height="24" rx="3" opacity=".55"/><rect x="26" y="32" width="11" height="34" rx="3" opacity=".7"/><rect x="42" y="22" width="11" height="44" rx="3" opacity=".85"/><rect x="58" y="10" width="11" height="56" rx="3"/><path d="M8 30l18-10 16-6 26-10" stroke-width="3" fill="none" opacity=".6"/>',
  cal:'<rect x="10" y="14" width="60" height="54" rx="9"/><path d="M10 30h60" stroke="#0D0D0E" stroke-width="3.500"/><path d="M26 8v12M54 8v12" stroke-width="5"/><path d="M40 38l3.400 6.800 7.600 1.100-5.500 5.300 1.300 7.500-6.800-3.600-6.800 3.600 1.300-7.500-5.500-5.300 7.600-1.100z" fill="#0D0D0E"/>',
  search:'<circle cx="34" cy="34" r="20" fill="none" stroke-width="6"/><path d="M50 50l18 18" stroke-width="7"/>'};
function emptyState(art,title,sub,btn,onclick,c){return `<div class="empty" style="--c:${c||'var(--tabc,var(--papaya))'}"><svg viewBox="0 0 80 76" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="0">${EMPTY_ART[art]||EMPTY_ART.chart}</svg>
  <b>${title}</b>${sub?`<span>${sub}</span>`:''}${btn?`<button class="btn pri" onclick="${onclick}">${btn}</button>`:''}</div>`;}

/* ==== 16-finish.js ==== */
/* =====================================================================
   The finish moment (full screen), swipe-to-log on set rows, plate maths.
   Motion is only used where it means something: the week ring closing, the
   numbers counting up, confetti for a PB.
   ===================================================================== */
let FIN=null;
function showFinish(){
  const d=cur,w=D.workouts[d];if(!w)return;closeFinish(true);
  const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end?Math.max(1,Math.round((w.end-w.start)/60000)):null,ws=weekStart(d),n=weekSessions(ws),t=weekTarget(ws),hit=n>=t;
  const R=74,C=2*Math.PI*R,from=Math.max(0,Math.min(1,(n-1)/t)),to=Math.max(0,Math.min(1,n/t));
  const el=document.createElement('div');el.className='fin';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Session complete');el.tabIndex=-1;
  el.innerHTML=`<div class="fin-in">
    <div class="fin-k">${ic('check')} Session complete</div><h2 class="fin-t">${esc(tLabel(w.type)||'Session')}</h2>
    <div class="fin-ring"><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="${R}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="14"/>
        <circle class="fr-arc" cx="90" cy="90" r="${R}" fill="none" stroke="url(#fing)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-(REDUCED?to:from))).toFixed(1)}" transform="rotate(-90 90 90)"/>
        <defs><linearGradient id="fing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${hit?'#2FB457':'#F4F4F2'}"/></linearGradient></defs></svg>
      <div class="fr-c"><em>This week</em><b class="race">${n}<small>/${t}</small></b></div></div>
    <div class="fin-sub">${hit?`Weekly target hit${weekStreak()?` · ${weekStreak()}-week streak`:''}`:`${plural(t-n,'training day')} to go this week`}</div>
    <div class="stat-grid fin-stats">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${st.sets}</div><div class="l">sets</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(st.vol)}</div><div class="l">${U()} moved</div></div>
      ${mins&&mins<300?`<div class="sb c" style="--c:var(--violet)"><div class="n">${mins}</div><div class="l">${mins===1?'minute':'minutes'}</div></div>`:''}
      <div class="sb c" style="--c:var(--pb)"><div class="n">${pbs.length}</div><div class="l">${pbs.length===1?'new PB':'new PBs'}</div></div></div>
    ${pbs.length?`<div class="pblist">${pbs.map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
    <div class="lab" style="margin:20px 0 8px;text-align:center">How did it feel?</div><div class="faces" id="fin-faces"></div>
    <label class="sr-only" for="fin-j">One line for your journal</label><input id="fin-j" class="inp" style="margin-top:14px" maxlength="200" placeholder="One line for your journal (optional)" enterkeyhint="done">
    <div class="fin-acts"><button class="btn big" onclick="finShare()">${ic('share')} Share</button><button class="btn pri big" id="fin-done" onclick="closeFinish()">Done</button></div>
    <button class="lnk fin-back" onclick="finResume()">Not finished? Go back to the session</button></div>`;
  document.body.appendChild(el);FIN={el,d,key:e=>{if(e.key==='Escape'){e.preventDefault();closeFinish();}}};
  document.addEventListener('keydown',FIN.key);document.documentElement.style.overflow='hidden';
  finFaces();
  requestAnimationFrame(()=>{el.classList.add('in');const arc=el.querySelector('.fr-arc');if(arc&&!REDUCED)setTimeout(()=>{arc.style.strokeDashoffset=(C*(1-to)).toFixed(1);},260);
    if(!REDUCED)setTimeout(()=>{try{animateCounts(el);}catch(e){}},200);
    if(pbs.length)setTimeout(burst,700);
    try{el.querySelector('#fin-done').focus({preventScroll:true});}catch(e){}});
}
function finFaces(){if(!FIN)return;const gs=(D.gymScore[FIN.d]||{}).score,h=FIN.el.querySelector('#fin-faces');if(!h)return;
  h.innerHTML=MOODS.map(m=>{const on=gs!=null&&moodLabel(gs)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="finFeel(${m.v})" aria-pressed="${on}">${faceSVG(m.v)}${m.l}</button>`;}).join('');}
function finFeel(v){if(!FIN)return;(D.gymScore[FIN.d]=D.gymScore[FIN.d]||{score:null,notes:''}).score=v;save();finFaces();}
function finKeepLine(){if(!FIN)return;const i=FIN.el.querySelector('#fin-j'),v=i?i.value.trim():'';if(!v)return;const d=FIN.d,old=String(D.journal[d]||'').replace(/\s+$/,'');D.journal[d]=old?old+'\n'+v:v;i.value='';save();}
function closeFinish(silent){if(!FIN)return;if(!silent)finKeepLine();const f=FIN;FIN=null;document.removeEventListener('keydown',f.key);document.documentElement.style.overflow='';f.el.remove();if(!silent){refresh();}}
function finShare(){if(!FIN)return;const d=FIN.d;closeFinish();cur=d;openShareSession();}
function finResume(){if(!FIN)return;const d=FIN.d;closeFinish(true);cur=d;resumeSession();T('train');}

/* ---------- plate maths ---------- */
function isBarbell(name){const n=String(name).toLowerCase();if(/dumbbell|\bdb\b|cable|machine|smith|hack|leg press|ez|kettlebell/.test(n))return false;return /barbell|bench press|\bsquat|stiff|deadlift|\brdl\b|military|overhead press|hip thrust/.test(n);}
function plateText(w){w=+w;if(!(w>(isLb()?45/LB_PER_KG:BAR_WEIGHT)+0.01))return '';const p=platesFor(w);if(!p||!p.breakdown.length)return '';
  return p.breakdown.map(x=>x.replace(/^1×/,'')).join(' + ')+' a side'+(p.leftover>(isLb()?0.3:0.01)?` (${Math.round(p.leftover*10)/10} ${U()} short)`:'');}

(function(){let u=null;
  document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('#undoToast');if(!t||e.target.closest('button'))return;u={t,x:e.clientX,y:e.clientY};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!u)return;const dx=e.clientX-u.x,dy=e.clientY-u.y;if(Math.abs(dx)>Math.abs(dy)){u.dx=dx;u.t.style.transform=`translateX(${dx}px)`;u.t.style.opacity=String(Math.max(0,1-Math.abs(dx)/200));}else if(dy>0){u.dy=dy;u.t.style.transform=`translateY(${dy}px)`;}},{passive:true});
  const end=()=>{if(!u)return;const {t,dx,dy}=u;u=null;if(Math.abs(dx||0)>70||(dy||0)>30)hideUndo();else{t.style.transform='';t.style.opacity='';}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);})();
/* ---------- swipe a set: right to log it, left for Skip / Delete ---------- */
(function(){let s=null,block=0;
  const row=t=>t&&t.closest?t.closest('.set[data-k]'):null;
  document.addEventListener('pointerdown',e=>{if(tab!=='train'||e.button>0||SH)return;if(e.target.closest&&e.target.closest('.set-acts'))return;const r=row(e.target);
    document.querySelectorAll('.set.acts-open').forEach(x=>{if(x!==r){x.classList.remove('acts-open');x.style.transform='';}});if(!r)return;s={r,x:e.clientX,y:e.clientY,dx:0,on:false,id:e.pointerId,open:r.classList.contains('acts-open')};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s||e.pointerId!==s.id)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
    if(!s.on){if(Math.abs(dx)<14||Math.abs(dx)<Math.abs(dy)*1.6)return;s.on=true;s.r.classList.add('swiping');}
    const base=s.open?-152:0;s.dx=Math.max(-170,Math.min(96,dx+base));s.r.style.transform=`translateX(${s.dx}px)`;s.r.classList.toggle('sw-log',s.dx>64);},{passive:true});
  const end=e=>{if(!s||e.pointerId!==s.id)return;const {r,dx,on,open}=s;s=null;r.classList.remove('swiping','sw-log');if(!on){if(open){r.classList.remove('acts-open');r.style.transform='';block=Date.now()+350;}return;}block=Date.now()+350;
    const m=/^set-(\d+)-(w|\d+)$/.exec(r.dataset.k||'');
    if(e.type==='pointerup'&&dx<-70){r.classList.add('acts-open');r.style.transform='translateX(-152px)';return;}
    r.classList.remove('acts-open');r.style.transform='';if(e.type!=='pointerup'||!m)return;const i=+m[1],j=m[2]==='w'?'w':+m[2];
    if(dx>64){const st=getSet(i,j);if(st&&!isDone(st)&&!st.skip)tapCheck(i,j);else toast('Already logged','Swipe left to skip or delete it.');}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('click',e=>{if(Date.now()<block&&row(e.target)){e.stopPropagation();e.preventDefault();}},true);
})();

/* ==== 17-search-export.js ==== */
/* =====================================================================
   Search with filters, CSV export, and the monthly recap.
   Body weight only leaves the app when you tick the box for it.
   ===================================================================== */
/* ---------- search ---------- */
let S_F='all';
const S_STOP=new Set(['every','time','times','i','all','the','when','my','at','for','kg','lb','lbs','x','a','an','did','do','show','me','of','on','with','and','reps','rep','sets','set','day','days','session','sessions','lifted','hit']);
const S_FILTERS=[['all','Everything'],['lift','Lifts'],['journal','Journal'],['pb','PB days'],['pain','Pain'],['skip','Skipped']];
function sStem(w){return w.replace(/(ing|ed|es|s)$/,'')||w;}
function sParse(q){const raw=String(q||'').toLowerCase().trim(),toks=raw.split(/[^a-z0-9.]+/).filter(Boolean);let num=null;const words=[];
  toks.forEach(t=>{if(/^\d+(\.\d+)?$/.test(t)){if(num==null)num=+t;}else if(!S_STOP.has(t)&&t.length>1)words.push(sStem(t));});
  return {raw,words,num,byReps:/\d\s*reps?\b/.test(raw)};}
function sHas(text,words){const t=String(text||'').toLowerCase();return words.every(w=>t.includes(w));}
function searchRun(){
  const p=sParse(SEARCH_Q),mood=S_F.startsWith('m:')?S_F.slice(2):null,want=k=>S_F==='all'||S_F===k;
  if(!p.raw&&S_F==='all')return null;
  const out=[],pbs=(S_F==='pb')?pbDays():null;
  if(mood){Object.entries(D.dailyScore||{}).forEach(([d,m])=>{if(m&&m.score!=null&&moodLabel(m.score)===mood&&(!p.words.length||sHas((m.notes||'')+' '+(D.journal[d]||''),p.words)))out.push({d,k:'mood',line:`${mood} day${m.notes?': '+m.notes:''}`});});
    return out.sort((a,b)=>b.d.localeCompare(a.d));}
  if(want('journal')&&p.raw)Object.entries(D.journal||{}).forEach(([d,t])=>{if(t&&(String(t).toLowerCase().includes(p.raw)||(p.words.length&&p.num==null&&sHas(t,p.words))))out.push({d,k:'journal',line:String(t)});});
  if(S_F!=='journal')Object.entries(D.workouts||{}).forEach(([d,w])=>{
    if(S_F==='pb'&&!pbs.has(d))return;
    (w.exercises||[]).forEach(e=>{const name=e.name||'',ds=doneSets(e);
      if(S_F==='skip'){if(e.skipped&&(!p.words.length||sHas(name+' '+(e.skipTag||'')+' '+(e.reason||''),p.words)))out.push({d,k:'skip',line:`${name}: skipped${e.skipTag?' · '+e.skipTag:''}${e.reason?' · '+e.reason:''}`});return;}
      if(S_F==='pain'){if((e.pain||ds.some(s=>s.pain))&&(!p.words.length||sHas(name,p.words)))out.push({d,k:'pain',line:`${name}: pain${e.pain&&e.pain.note?' · '+e.pain.note:''}`});return;}
      if(e.skipped){if(p.words.length&&S_F==='all'&&sHas((e.reason||'')+' '+(e.skipTag||''),p.words))out.push({d,k:'skip',line:`${name}: skipped · ${e.skipTag||''} ${e.reason||''}`});return;}
      if(!p.words.length&&p.num==null&&S_F!=='pb')return;
      if(p.words.length&&!sHas(name,p.words)){if(p.num==null&&e.reason&&sHas(e.reason,p.words))out.push({d,k:'lift',line:`${name} · ${e.reason}`});return;}
      let hit=ds;if(p.num!=null){hit=ds.filter(s=>p.byReps?+s.reps===p.num:Math.abs(toU(+s.weight)-p.num)<0.06);if(!hit.length)return;}
      if(!ds.length)return;
      out.push({d,k:'lift',line:`${name}: ${setsLine(p.num!=null?{sets:hit}:e)}`});});});
  return out.sort((a,b)=>b.d.localeCompare(a.d));
}
function openSearch(){openSheet(()=>({title:'Search',noFocus:true,body:`<div class="search">${ic('search')}<label class="sr-only" for="q-in">Search</label><input id="q-in" class="inp" type="search" enterkeyhint="search" autocomplete="off" placeholder='Try "bench 140" or "exam"' value="${esc(SEARCH_Q)}" oninput="SEARCH_Q=this.value.trim().toLowerCase();searchPaint()"></div>
    <div class="chiprow sfil" id="q-fil">${searchFilters()}</div><div id="q-res" style="margin-top:12px">${searchHTML()}</div>`}),
  {noFocus:true,after:()=>{const i=document.getElementById('q-in');if(i&&!SEARCH_Q)i.focus();}});}
function searchFilters(){return S_FILTERS.map(([k,l])=>`<button class="chip sm${S_F===k?' on':''}" onclick="sFilter('${k}')" aria-pressed="${S_F===k}">${l}</button>`).join('');}
function sFilter(k){S_F=S_F===k?'all':k;const f=document.getElementById('q-fil');if(f)f.innerHTML=searchFilters();searchPaint();}
function hl(text,q){const t=esc(text);const ws=sParse(q);const parts=[...ws.words,ws.num!=null?String(ws.num):null].filter(Boolean);if(!parts.length)return t;
  return t.replace(new RegExp('('+parts.map(x=>esc(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi'),m=>`<mark>${m}</mark>`);}
function searchHTML(){const r=searchRun();
  if(!r)return emptyState('search','Search your whole log','Workouts, sets and journal. Try "bench 140" for every time you benched 140 kg, or tap a filter.',null,null,'var(--violet)');
  if(!r.length)return emptyState('search','Nothing found','Try fewer words, or a different filter.',null,null,'var(--violet)');
  const K={lift:'dumbbell',journal:'journal',mood:'smile',skip:'skip',pain:'alert'};
  return `<div class="muted small" style="margin-bottom:4px">${plural(r.length,'result')}${r.length>80?', showing the latest 80':''}</div>`+r.slice(0,80).map(x=>`<button class="je sr" onclick="closeSheet(true);hJump('${x.d}')"><div class="d">${ic(K[x.k]||'search')} ${longDate(x.d)} ${x.d.slice(0,4)}</div><div class="t">${hl(x.line.length>200?x.line.slice(0,200)+'…':x.line,SEARCH_Q)}</div></button>`).join('');}
function searchPaint(){const el=document.getElementById('q-res');if(el)el.innerHTML=searchHTML();}

/* ---------- CSV export ---------- */
let CSV_W=false;
function csvCell(v){if(v==null)return '';const s=String(v);return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function csvText(head,rows){return '\ufeff'+[head].concat(rows).map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';}
function csvBuild(kind){
  const days=Object.keys(D.workouts).filter(sessionHasWork).sort();
  if(kind==='sets'){const rows=[];days.forEach(d=>{const w=D.workouts[d];(w.exercises||[]).forEach(e=>{if(e.skipped)return;const push=(s,no,wu)=>{if(!isDone(s))return;rows.push([d,tLabel(w.type)||w.type,e.name,no,s.weight,s.reps,s.rpe||'',s.failed?'yes':'',s.drop?'yes':'',wu?'yes':'',s.pain?'yes':'']);};
      if(e.warmup)push(e.warmup,0,true);(e.sets||[]).forEach((s,j)=>push(s,j+1,false));});});
    return csvText(['date','session','exercise','set','weight_kg','reps','rpe','to_failure','drop_set','warm_up','pain'],rows);}
  if(kind==='workouts'){return csvText(['date','session','sets','volume_kg','minutes','pbs','felt','exercises'],days.map(d=>{const w=D.workouts[d],st=sessionStats(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):'';
      return [d,tLabel(w.type)||w.type,st.sets,st.vol,mins,sessionPBs(d).length,(D.gymScore[d]||{}).score!=null?moodLabel(D.gymScore[d].score):'',(w.exercises||[]).filter(e=>!e.skipped&&doneSets(e).length).map(e=>e.name).join('; ')];}));}
  if(kind==='study'){const rows=[];Object.keys(D.study||{}).sort().forEach(d=>(D.study[d]||[]).forEach(s=>{const m=modOf(s);rows.push([d,s.subject||'',m?m.code:'',s.minutes||0,s.timer?'timer':'manual',s.notes||'']);}));
    return csvText(['date','module','code','minutes','source','notes'],rows);}
  const sl=allSleep(),nu=allNutrition(),stp=allSteps(),all=new Set([...Object.keys(sl),...Object.keys(nu),...Object.keys(stp),...Object.keys(D.ticks||{}),...Object.keys(D.journal||{}),...(CSV_W?Object.keys(D.weight||{}):[])]);
  const head=['date','sleep_hours','fell_asleep','woke_up','calories','protein_g','carbs_g','fat_g','steps','creatine','study_minutes','journal_words','trained'];if(CSV_W)head.push('body_weight_kg');
  return csvText(head,[...all].filter(d=>DATE_RE.test(d)).sort().map(d=>{const n=nu[d]||[],t=(D.sleepTimes||{})[d]||{};
    const r=[d,sl[d]!=null?Math.round(sl[d]*100)/100:'',t.bed||'',t.wake||'',n[0]||'',n[1]||'',n[2]||'',n[3]||'',stp[d]!=null?stp[d]:'',tickOn('creatine',d)?'yes':'',studyDayMin(d)||'',D.journal[d]?jWords(D.journal[d]):'',sessionHasWork(d)?'yes':''];
    if(CSV_W)r.push(D.weight[d]!==undefined?D.weight[d]:'');return r;}));
}
async function csvSave(kind){const text=csvBuild(kind),name=`log-${kind}-${todayStr()}.csv`,blob=new Blob([text],{type:'text/csv'});
  try{dlBlob(name,blob);toast('CSV saved',name,'good');}catch(e){toast("Couldn't save here",'Try another browser, such as Safari or Chrome.','bad');}}
function openExport(){swapOrOpen(sheetExport,{noFocus:true});}
function sheetExport(){const n=Object.keys(D.workouts).filter(sessionHasWork).length;
  return {title:'Export to spreadsheet',back:'closeSheet()',noFocus:true,body:`<p class="muted" style="margin-top:0">CSV files open in Excel, Numbers or Google Sheets. One file per table.</p>
  <div class="list">${[['sets','Every set','One row per set: exercise, weight, reps','dumbbell','var(--papaya)'],['workouts','Workouts',`${n} sessions: sets, volume, PBs`,'history','var(--blue)'],['daily','Daily log','Sleep, food, steps, mood, study','today','var(--violet)'],['study','Study','Each study session by module','cap','var(--teal)']]
    .map(([k,t,s,i,c])=>`<button class="li" style="--c:${c}" onclick="csvSave('${k}')"><span class="qi">${ic(i)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${ic('download','chev')}</button>`).join('')}</div>
  <div class="li" style="margin-top:8px"><span class="lt"><b>Include body weight</b><span>Off by default. Adds a weight column to the daily log only.</span></span><button class="tgl${CSV_W?' on':''}" role="switch" aria-checked="${CSV_W}" aria-label="Include body weight in the daily log export" onclick="CSV_W=!CSV_W;renderSheet()"></button></div>`,foot:DONE_FOOT};}

/* ---------- monthly recap ---------- */
function monthStats(mk){const days=Object.keys(D.workouts).filter(d=>d.startsWith(mk)&&sessionHasWork(d)).sort();if(!days.length&&!studyRangeMin(mk+'-01',mk+'-31'))return null;
  let vol=0,pb=0,top=null;days.forEach(d=>{vol+=dayVolume(d);sessionPBs(d).forEach(p=>{pb++;if(!top||e1rm(p.weight,p.reps)>e1rm(top.weight,top.reps))top=p;});});
  const jd=Object.keys(D.journal||{}).filter(d=>d.startsWith(mk)&&String(D.journal[d]).trim()).length,sm=studyRangeMin(mk+'-01',mk+'-31');
  return {mk,label:MONF[+mk.slice(5)-1]+' '+mk.slice(0,4),short:MON[+mk.slice(5)-1],year:mk.slice(0,4),sessions:trainedIn(mk+'-01',mk+'-31'),volumeKg:Math.round(vol),prCount:pb,topLift:top?{exercise:top.exercise,weight:top.weight,reps:top.reps}:null,studyHours:Math.round(sm/6)/10,journalDays:jd};}
function prevMonthKey(){const t=new Date();t.setDate(1);t.setMonth(t.getMonth()-1);return fmt(t).slice(0,7);}
function shareMonth(mk){mk=mk||prevMonthKey();const s=monthStats(mk);if(!s){toast('Nothing to recap','No sessions or study logged that month.');return;}
  D.recapSeen=mk;save();makeCard('month',s,`recap-${mk}.png`,`${s.label} recap`);}
function recapPrompt(){const t=todayStr();if(cur!==t||+t.slice(8)>5)return '';const mk=prevMonthKey();if(D.recapSeen===mk)return '';const s=monthStats(mk);if(!s||!s.sessions)return '';
  return `<div class="st">Last month</div><section class="card recap"><div class="k">${ic('spark')} Your ${MONF[+mk.slice(5)-1]} recap is ready</div>
    <div class="rc-n"><span><b class="race">${s.sessions}</b>training days</span><span><b class="race">${s.prCount}</b>PBs</span>${s.studyHours?`<span><b class="race">${s.studyHours}</b>study hours</span>`:''}</div>
    <div class="row" style="gap:10px;margin-top:14px"><button class="btn pri grow" onclick="shareMonth('${mk}')">${ic('share')} See the card</button><button class="btn" onclick="D.recapSeen='${mk}';save();refresh()" aria-label="Dismiss">${ic('x')}</button></div></section>`;}

/* ==== 18-days.js ==== */
/* =====================================================================
   v20: day page, catch-up logging, rest and sick days, undo history,
   one-tap quick log, lifetime views. Everything here edits the day in
   `cur`, so the existing sheets and per-day saves are reused as they are.
   ===================================================================== */

/* ---------- day marks: planned rest, sick, and a one-line note ---------- */
function markOf(d){return (D.marks||{})[d]||null;}
/* 'sick' | 'rest' | null. A rest logged the old way (session type "rest") counts too. */
function dayOff(d){const m=markOf(d);if(m&&(m.k==='sick'||m.k==='rest'))return m.k;const w=D.workouts[d];return w&&w.type==='rest'&&!sessionHasWork(d)?'rest':null;}
function setMark(k){D.marks=D.marks||{};const m=D.marks[cur]=D.marks[cur]||{},w=D.workouts[cur],was=dayOff(cur)===k;
  if(was){delete m.k;if(k==='rest'&&w&&w.type==='rest'&&!sessionHasWork(cur))delete D.workouts[cur];}else m.k=k;
  if(!m.k&&!m.note)delete D.marks[cur];save();refresh();}
function setDayNote(v){v=String(v||'').trim().slice(0,60);D.marks=D.marks||{};const m=D.marks[cur]=D.marks[cur]||{};if(v)m.note=v;else delete m.note;if(!m.k&&!m.note)delete D.marks[cur];save();}
function openDayNote(){openSheet(()=>{const m=markOf(cur)||{};return {title:'Day note',body:`${editingLine()}<div class="field"><label for="dn-in">One line about ${cur===todayStr()?'today':'this day'}</label>
    <input id="dn-in" class="inp" maxlength="60" autocomplete="off" value="${esc(m.note||'')}" placeholder="exam day, travelling" oninput="setDayNote(this.value)"></div>
    <div class="chiprow" style="margin-top:12px">${['Exam day','Travelling','Deadline day','Family'].map(x=>`<button class="chip sm" onclick="setDayNote('${x}');renderSheet()">${x}</button>`).join('')}</div>
    ${m.note?`<button class="btn ghost block" style="margin-top:12px" onclick="setDayNote('');renderSheet()">${ic('trash')} Clear note</button>`:''}`,foot:DONE_FOOT};});}
function editingLine(){return cur===todayStr()?'':`<div class="editing inl" role="status">${ic('edit')}<span>Editing <b>${dayShort(cur)}</b></span></div>`;}
function dayShort(d){return `${DAYS[new Date(d+'T00:00:00').getDay()]} ${nice(d).a}${d.slice(0,4)!==todayStr().slice(0,4)?' '+d.slice(0,4):''}`;}

/* ---------- streaks: counted from the dates things happened, with a day of grace ---------- */
/* today and yesterday may still be empty (yesterday can be filled in); rest and sick days are skipped */
function dayStreak(has){const t=todayStr(),y=shift(t,-1);let d=t,n=0;
  for(let i=0;i<4000;i++){if(has(d))n++;else if(d>=y||dayOff(d)){if(i>400&&!n)break;}else break;d=shift(d,-1);}
  return n;}

/* ---------- undo history: per-day "before" copies, so a restore rewrites only those days ---------- */
let HIST=[],HIST_BASE=null,HIST_T=null,HIST_LABEL=null,HIST_MUTE=false,UNDO_ARM=0,UNDO_T=null;
const HIST_MAX=20;
const HIST_NAMES={workouts:'workout',weight:'weigh-in',habits:'quick log',study:'study',books:'reading',hygiene:'hygiene',dailyScore:'mood',gymScore:'session rating',journal:'journal',measurements:'measurements',soreness:'soreness',nutrition:'food',steps:'steps',sleepLog:'sleep',ticks:'creatine',sleepTimes:'sleep',jprompts:'journal',marks:'day mark'};
const HIST_META={k_plan:'Training plan',k_plans:'My plans',k_meals:'Meals',k_deadlines:'Deadlines',k_modules:'Study modules',k_macroGoals:'Food goals',k_templates:'Routines',k_pausedWeeks:'Paused weeks',k_goals:'Goals',k_goals2:'Goals',k_favorites:'Favourites',k_books:'Books'};
const HIST_SKIP=/^k_(focus|lastRestSecs|recapSeen|since)$/;
function histLoad(){try{const v=JSON.parse(HIST_RAW||'[]');if(Array.isArray(v))HIST=v.filter(e=>e&&e.days&&e.meta);}catch(e){HIST=[];}HIST_RAW=null;}
function histStore(){let h=HIST.slice(-HIST_MAX);while(h.length){const s=JSON.stringify(h);if(s.length>700000&&h.length>1){h=h.slice(1);continue;}if(histPut(s))return;h=h.slice(1);}
  histPut(null);}
function histTouch(){if(!LOADED||HIST_MUTE||!HIST_BASE)return;clearTimeout(HIST_T);HIST_T=setTimeout(()=>histCommit(true),1200);}
function histLabel(e,prev,now){const ds=Object.keys(e.days).sort();
  if(ds.length){const d=ds[ds.length-1];let a={},b={};try{a=JSON.parse(prev.days[d]||'{}');b=JSON.parse(now.days[d]||'{}');}catch(x){}
    const ks=[...new Set(DATED.filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>HIST_NAMES[k]||k))];
    return `${dayShort(d)}: ${ks.slice(0,3).join(', ')||'edit'}${ds.length>1?` + ${plural(ds.length-1,'more day')}`:''}`;}
  return [...new Set(Object.keys(e.meta).map(k=>HIST_META[k]||'Settings'))].join(', ');}
/* fold everything edited since the last commit into one history entry */
function histCommit(fromTimer){clearTimeout(HIST_T);HIST_T=null;if(!HIST_BASE||!D)return null;
  const now=_snapshot(),prev=HIST_BASE,e={t:Date.now(),days:{},meta:{}};let n=0;
  Object.keys(now.days).forEach(d=>{if(prev.days[d]!==now.days[d]){e.days[d]=prev.days[d]||'';n++;}});
  Object.keys(prev.days).forEach(d=>{if(!(d in now.days)){e.days[d]=prev.days[d];n++;}});
  Object.keys(now.meta).forEach(k=>{if(!HIST_SKIP.test(k)&&prev.meta[k]!==now.meta[k]){e.meta[k]=k in prev.meta?prev.meta[k]:null;n++;}});
  Object.keys(prev.meta).forEach(k=>{if(!HIST_SKIP.test(k)&&!(k in now.meta)){e.meta[k]=prev.meta[k];n++;}});
  HIST_BASE=now;if(!n){return null;}
  e.label=HIST_LABEL||histLabel(e,prev,now);HIST_LABEL=null;HIST.push(e);if(HIST.length>HIST_MAX)HIST.shift();histStore();
  if(fromTimer&&(Object.keys(e.days).some(d=>d<todayStr())||(Object.keys(e.days).length&&!SH&&tab!=='train')))showUndo(e.label,e.t);
  return e;}
function histUndo(i){histCommit();if(i==null)i=HIST.length-1;const e=HIST[i];if(!e)return;
  Object.keys(e.days).forEach(d=>_applyDay(d,e.days[d]));
  Object.keys(e.meta).forEach(k=>{if(e.meta[k]==null)delete D[META_UNALIAS[k.slice(2)]||k.slice(2)];else _applyMeta(k,e.meta[k]);});
  HIST.splice(i,1);histStore();_fixShape();HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();
  hideUndo();refresh();toast('Restored',e.label);}
/* the undo bar: small, just above the tab bar, gone after 4 s, never over an open sheet.
   Back-to-back edits to past days share one bar, and Undo reverts the whole batch. */
let UNDO_N=0;
function showUndo(text,arm){const el=document.getElementById('undoToast');if(!el)return;
  const batch=!el.hidden&&UNDO_PAST&&arm&&HIST.length&&HIST[HIST.length-1].t===arm&&Object.keys(HIST[HIST.length-1].days).some(d=>d<todayStr());
  if(batch){UNDO_N++;text=`${UNDO_N} changes to past days`;}else{UNDO_ARM=arm||Date.now();UNDO_N=1;}
  UNDO_PAST=!!(arm&&HIST.length&&HIST[HIST.length-1].t===arm&&Object.keys(HIST[HIST.length-1].days).some(d=>d<todayStr()));
  el.querySelector('span').textContent=text;el.style.transform='';el.style.opacity='';undoPlace();el.hidden=!!SH;
  clearTimeout(UNDO_T);UNDO_T=setTimeout(hideUndo,4000);}
let UNDO_PAST=false;
function undoPlace(){const el=document.getElementById('undoToast');if(!el)return;const tb=document.querySelector('.tabs'),rb=document.getElementById('restbar');
  let b=(tb&&!tb.hidden?tb.getBoundingClientRect().height:0)+8;if(rb&&!rb.hidden)b+=rb.getBoundingClientRect().height+6;el.style.bottom=b+'px';}
function hideUndo(){clearTimeout(UNDO_T);const el=document.getElementById('undoToast');if(el)el.hidden=true;}
/* called just before a delete: the toast shows at once, the entry is cut when Undo is tapped or the edit settles */
function snapUndo(label){histCommit();HIST_LABEL=label+' removed';showUndo(label+' removed',Date.now());}
function doUndo(){histCommit();hideUndo();let n=0;while(HIST.length&&HIST[HIST.length-1].t>=UNDO_ARM&&n<50){histUndoQuiet(HIST.length-1);n++;}
  if(n){HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();refresh();toast('Restored',n>1?plural(n,'change'):'Last change');}}
function histUndoQuiet(i){const e=HIST[i];if(!e)return;Object.keys(e.days).forEach(d=>_applyDay(d,e.days[d]));
  Object.keys(e.meta).forEach(k=>{if(e.meta[k]==null)delete D[META_UNALIAS[k.slice(2)]||k.slice(2)];else _applyMeta(k,e.meta[k]);});HIST.splice(i,1);histStore();_fixShape();}
function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':plural(Math.round(m/1440),'day')+' ago';}
function openChanges(){histCommit();if(SH)swapSheet(sheetChanges);else openSheet(sheetChanges);}
function sheetChanges(){const l=HIST.map((e,i)=>({e,i})).reverse();
  return {title:'Recent changes',body:l.length?`<p class="muted small" style="margin-top:0">Restore puts those days back to how they were before that change. Last ${HIST_MAX} changes made on this device.</p>
    <div class="list">${l.map(({e,i})=>`<div class="li" style="--c:var(--blue)"><span class="lt"><b>${esc(e.label)}</b><span>${ago(e.t)}</span></span><button class="btn sm" onclick="histUndo(${i})">Restore</button></div>`).join('')}</div>`
    :`<p class="hint">Nothing to restore yet. Edits and deletes you make on this device show up here.</p>`,foot:DONE_FOOT};}

/* ---------- one-tap quick log ---------- */
function quickTrain(v){const work=sessionHasWork(cur);
  if(work){toast(v==='y'?'Already counted':'A session is logged','Your sets for this day are saved.');return;}
  const h=D.habits[cur]=D.habits[cur]||{};if(h.gym===v)delete h.gym;else h.gym=v;if(!Object.keys(h).length)delete D.habits[cur];save();refresh();}
function trainChips(){const tr=dayTrained(cur),no=!tr&&(D.habits[cur]||{}).gym==='n';
  return `<button class="chip${tr?' on':''}" onclick="quickTrain('y')" aria-pressed="${tr}">${ic('check')} Trained</button><button class="chip${no?' on no':''}" onclick="quickTrain('n')" aria-pressed="${no}">Didn't</button>`;}
function feelFaces(){const s=(D.dailyScore[cur]||{}).score;
  return `<div class="faces inline">${MOODS.map(m=>{const on=s!=null&&moodLabel(s)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${on}" aria-label="${m.l} day">${faceSVG(m.v)}${m.l}</button>`;}).join('')}</div>`;}
function quickLogCard(){const tr=homeOn('train'),mo=homeOn('mood');if(!tr&&!mo)return '';return `<section class="card tight qlog" aria-label="Quick log"><div class="qlrow"><span class="lab">Quick log</span>${tr?trainChips():''}</div>${mo?feelFaces():''}</section>`;}

/* ---------- catch-up: one small card for the most recent empty day, never older than 3 days ---------- */
function coreEmpty(d){return allSleep()[d]==null&&!allNutrition()[d]&&!studyDayMin(d)&&!(D.journal[d]&&String(D.journal[d]).trim());}
function catchSkip(){try{return JSON.parse(localStorage.getItem(KEY+':catchskip')||'{}')||{};}catch(e){return {};}}
function catchDismiss(d){const s=catchSkip(),o={_on:todayStr()};Object.keys(s).filter(k=>k>shift(todayStr(),-10)).forEach(k=>o[k]=1);o[d]=1;try{localStorage.setItem(KEY+':catchskip',JSON.stringify(o));}catch(e){}refresh();}
function catchUpDay(){const t=todayStr(),s=catchSkip();if(s._on===t)return null;for(let i=1;i<=3;i++){const d=shift(t,-i);if(D.since&&d<D.since)return null;if(coreEmpty(d))return s[d]?null:d;}return null;}
function catchUpCard(){if(cur!==todayStr())return '';const d=catchUpDay();if(!d)return '';const n=daysBetween(d,cur),nm=n===1?'Yesterday':new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long'});
  return `<div class="catchup"><span><b>${nm} is empty.</b> Fill it in?</span><button class="btn pri" onclick="openDay('${d}');openQuickFill()">Fill in</button><button class="iconbtn" onclick="catchDismiss('${d}')" aria-label="Dismiss">${ic('x')}</button></div>`;}

/* ---------- quick fill: sleep, food, study, how it felt, a journal line ---------- */
let QF=0,QF_ON=false;
function foodSheet(){return QF_ON?sheetQF:sheetFood;}
function qfStudy(){const l=D.study[cur]||[];return {body:`<p class="muted small" style="margin-top:0">Tap to add time to a module.</p>${mods().map(m=>{const v=studyDayMin(cur,m.id);
    return `<div class="qfmod"><span class="mdot" style="--c:${m.c}"></span><span class="nm"><b>${esc(m.name)}</b><em>${v?hm(v):'nothing yet'}</em></span>${[15,30,60].map(n=>`<button class="chip sm" onclick="qfAddStudy('${m.id}',${n})" aria-label="Add ${n} minutes to ${esc(m.name)}">+${n}</button>`).join('')}${v?`<button class="iconbtn" style="width:44px;height:44px" onclick="qfAddStudy('${m.id}',-1)" aria-label="Clear ${esc(m.name)}">${ic('x')}</button>`:''}</div>`;}).join('')}
    ${l.length?`<p class="muted small" style="margin-top:10px">Total ${hm(studyDayMin(cur))}.</p>`:''}`};}
function qfAddStudy(id,n){const m=modBy(id);if(!m)return;const l=D.study[cur]=D.study[cur]||[];
  if(n<0){D.study[cur]=l.filter(x=>{const mm=modOf(x);return !(mm&&mm.id===id);});if(!D.study[cur].length)delete D.study[cur];}
  else{const e=l.find(x=>x.mod===id&&!x.timer);if(e)e.minutes=(+e.minutes||0)+n;else l.push({subject:m.name,mod:id,minutes:n,notes:''});}
  save();refresh();}
function qfJournal(){const t=D.journal[cur]||'';return {body:`<div class="field"><label for="qf-j">One line about the day <span class="muted">(or more)</span></label>
    <textarea id="qf-j" class="inp" style="min-height:120px" placeholder="${esc(jPrompt(cur))}" oninput="qfJ(this.value)">${esc(t)}</textarea></div>`};}
function qfJ(v){if(String(v).trim()==='')delete D.journal[cur];else D.journal[cur]=v;save();}
const QF_STEPS=[['Sleep',()=>sheetSleep(),()=>allSleep()[cur]!=null],['Food',()=>sheetFood(),()=>!!allNutrition()[cur]],['Study',()=>qfStudy(),()=>studyDayMin(cur)>0],
  ['Journal',()=>qfJournal(),()=>!!(D.journal[cur]&&String(D.journal[cur]).trim())]];
function openQuickFill(){QF=0;QF_ON=true;openSheet(sheetQF,{noFocus:true,onClose:()=>{QF_ON=false;}});}
function sheetQF(){const s=QF_STEPS[QF],c=s[1](),last=QF===QF_STEPS.length-1,has=s[2]();
  return {title:`${s[0]} <span class="muted" style="font-size:14px;font-weight:600">${QF+1} of ${QF_STEPS.length}</span>`,noFocus:true,
    body:`<div class="qfbar" aria-hidden="true">${QF_STEPS.map((x,i)=>`<i class="${i<=QF?'on':''}"></i>`).join('')}</div>${editingLine()}${c.body}`,
    foot:`${QF?`<button class="btn" onclick="qfGo(-1)">Back</button>`:''}<button class="btn pri" onclick="qfGo(1)">${last?(has?'Done':'Skip and finish'):(has?'Next':'Skip')}</button>`};}
function qfGo(n){if(QF+n>=QF_STEPS.length){const d=cur;closeSheet();toast('Day filled in',dayShort(d));return;}QF=Math.max(0,QF+n);SL_TYPE=false;renderSheet(false,true);const b=document.getElementById('shb');if(b)b.scrollTop=0;}

/* ---------- add a workout after the fact: no timer, no rest bar ---------- */
function dayAddWorkout(){if(cur===todayStr()){KEEP_CUR=true;T('train');KEEP_CUR=false;return;}
  openSheet(()=>({title:'Add a workout',body:`${editingLine()}<div class="list">${sessList('back')}</div>
    <p class="muted small" style="margin-top:12px">No timer and no rest bar. Tick the sets you did, change any numbers, then tap Done.</p>`}));}
function backfillSession(type,routine){const old=D.workouts[cur]||{};
  D.workouts[cur]={type,label:routine||tLabel(type),note:old.note||'',exercises:buildExercises(type,{mode:'normal',short:false,routine}),back:true};
  if(D.habits[cur]&&D.habits[cur].gym==='n'){delete D.habits[cur].gym;if(!Object.keys(D.habits[cur]).length)delete D.habits[cur];}
  save();closeSheet(true);KEEP_CUR=true;T('train');KEEP_CUR=false;}

/* ---------- the day page ---------- */
let HDAY=null,KEEP_CUR=false,DP_W=false;
function openDay(d,quiet){if(!d||d>todayStr())return;const was=HDAY;HDAY=d;cur=d;HTAB='cal';calY=+d.slice(0,4);calM=+d.slice(5,7)-1;HSEL=d;DP_W=false;
  if(SH&&!quiet)closeSheet(true);
  const from=quiet||was?null:tapRect();
  if(tab!=='history'){KEEP_CUR=true;T('history');KEEP_CUR=false;}else{window.scrollTo(0,0);renderView(!was);}
  growFrom(from);}
function closeDay(){HDAY=null;cur=todayStr();window.scrollTo(0,0);renderView(true);}
function dayStep(n){if(!HDAY)return;const d=shift(HDAY,n);if(d>todayStr())return;openDay(d,true);}
function dayTrain(){KEEP_CUR=true;T('train');KEEP_CUR=false;}
function dayStatus(d){const w=D.workouts[d],o=dayOff(d),h=D.habits[d];
  if(sessionHasWork(d))return {t:tLabel(w.type)||'Trained',c:typeCol(w.type)};
  if(h&&h.gym==='y')return {t:'Trained',c:'var(--papaya)'};
  if(o==='sick')return {t:'Sick day',c:'var(--teal)'};
  if(o==='rest')return {t:'Rest day',c:'var(--violet)'};
  if((w&&w.type==='missed')||(h&&h.gym==='n'))return {t:'Skipped',c:'var(--red)'};
  return null;}
function daySummary(d){const b=[];if(sessionHasWork(d)){const s=sessionStats(d);b.push(plural(s.sets,'set'),kgn(s.vol)+' '+U()+'');}
  const sl=allSleep()[d];if(sl!=null)b.push(fmtH(sl)+' sleep');const n=allNutrition()[d];if(n&&n[1])b.push(Math.round(n[1])+' g protein');else if(n&&n[0])b.push(Math.round(n[0])+' kcal');
  const sm=studyDayMin(d);if(sm)b.push(hm(sm)+' study');
  if(D.journal[d]&&String(D.journal[d]).trim())b.push('journal page');const st=allSteps()[d];if(st&&!b.length)b.push((+st).toLocaleString('en-GB')+' steps');
  const x=b.join(' · ')||'Nothing logged yet.';return x[0].toUpperCase()+x.slice(1);}
function milestones(){return memo('milestones',()=>{const out=[];let n=0;
  trainedDays().forEach(d=>{n++;if(n===1||n%50===0)out.push({d,t:n===1?'First training day':n+'th training day'});});
  milestoneData().forEach(m=>m.hits.forEach(h=>out.push({d:h.d,t:`First ${h.p} ${U()} ${m.label.split(' ')[0].toLowerCase()}`})));
  let j=0;jEntries().slice().reverse().forEach(([d])=>{j++;if(j%50===0)out.push({d,t:j+'th journal page'});});
  return out.sort((a,b)=>a.d.localeCompare(b.d));});}
function dpLine(icn,c,html,fn){return `<button class="dpl" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><div style="flex:1;min-width:0">${html}</div>${ic('right','chev')}</button>`;}
function dpWorkout(d){const w=D.workouts[d];
  if(w&&isTrainingType(w.type)&&(w.exercises||[]).length){
    const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):null,gs=(D.gymScore[d]||{}).score;let left=0;
    const rows=w.exercises.map((e,i)=>{
      if(e.skipped)return `<button class="dpex" onclick="openExercise(${i})"><span class="dpex-h"><b>${esc(e.name)}</b><em>Skipped</em></span>${e.skipTag||e.reason?`<span class="muted small">${esc([e.skipTag,e.reason].filter(Boolean).join(' · '))}</span>`:''}</button>`;
      const ds=(e.sets||[]).map((s,j)=>({s,j})).filter(x=>isDone(x.s));if(!ds.length){left++;return '';}
      const prev=prevExerciseSetsFor(e.name,d)||[];let vol=0;
      const chips=ds.map(({s,j})=>{const wt=num0(s.weight);if(wt!=null)vol+=wt*(+s.reps);const c=prev[j]&&isDone(prev[j])?cmpSet(s,prev[j]):null;let cls='';
        if(c){const sc=(c.w?(c.w.c==='up'?2:c.w.c==='down'?-2:0):0)+(c.r?(c.r.c==='up'?1:c.r.c==='down'?-1:0):0);cls=sc>0?' up':sc<0?' down':' same';}
        return `<span class="dset${cls}${s.failed?' fail':''}">${wt!=null?kg(wt)+' '+U()+' × ':''}${+s.reps}</span>`;}).join('');
      const wu=e.warmup&&isDone(e.warmup)?`<span class="dset wu">Warm-up ${num0(e.warmup.weight)!=null?kg(e.warmup.weight)+' '+U()+' × ':''}${+e.warmup.reps}</span>`:'';
      const pain=e.pain||(e.sets||[]).some(s=>s.pain)?`<span><span class="tag bad">${ic('alert')} ${esc((e.pain&&e.pain.note)||'Pain on a set')}</span></span>`:'';
      return `<button class="dpex" onclick="openExercise(${i})" aria-label="${esc(e.name)}, open details"><span class="dpex-h"><b>${esc(e.name)}</b><em>${vol?kgn(vol)+' '+U():''}</em></span><span class="dsets">${wu}${chips}</span>${pain}${e.reason?`<span class="muted small">${esc(e.reason)}</span>`:''}</button>`;}).join('');
    return `<div class="st">Workout<button class="lnk" onclick="dayTrain()">${ic('edit')} Edit sets</button></div>
    <section class="card" style="--c:${typeCol(w.type)}"><div class="row" style="flex-wrap:wrap;gap:8px"><span class="tag" style="background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c)">${esc(tLabel(w.type)||w.type)}</span>
      <span class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${mins&&mins<300?' · '+mins+' min':''}</span>${gs!=null?`<span class="tag">Felt ${moodLabel(gs).toLowerCase()}</span>`:''}</div>
      ${pbs.length?`<div class="factors" style="margin-top:10px">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${p.label?PR_SHORT[p.type]+': ':''}${esc(p.exercise)} ${kg(p.weight)} ${U()} × ${p.reps}</span>`).join('')}</div>`:''}
      ${st.sets?`<div class="cmpkey" style="margin:10px 0 0" aria-label="Colour key, compared with the session before"><span>vs the time before</span><span><b class="up">▲</b> beat it</span><span><b class="same">=</b> matched</span><span><b class="down">▼</b> below</span></div>`:''}
      <div style="margin-top:8px">${rows||'<p class="muted small" style="margin:8px 0 0">Started, but no sets were logged.</p>'}</div>
      ${left&&st.sets?`<p class="muted small" style="margin:8px 0 0">${plural(left,'more exercise')} planned but not done.</p>`:''}
      <div class="row" style="margin-top:12px;gap:10px">${st.sets?`<button class="btn grow" onclick="openFinish(true)">Summary</button><button class="btn" onclick="openShareSession()" aria-label="Share this session">${ic('share')}</button>`:`<button class="btn grow" onclick="dayTrain()">${ic('edit')} Edit sets</button>`}</div></section>`;}
  const miss=w&&w.type==='missed';
  return `<div class="st">Workout</div>${miss?`<div class="dpcard"><b>Skipped session</b>${w.reason?`<div class="muted small">${esc(w.reason)}</div>`:''}</div>`:''}
    <button class="addrow" style="--c:var(--papaya)" onclick="dayAddWorkout()">${ic('dumbbell')}<span><b>Add a workout for this day</b><em>${d===todayStr()?'Start a session':'Pick the session, enter the sets after the fact'}</em></span>${ic('plus')}</button>`;}
function dpFood(d){const n=allNutrition()[d],g=D.macroGoals||{},own=D.nutrition[d]||{},meals=own.meals||[];
  if(!n||!(n[0]||n[1]))return `<button class="addrow" style="--c:var(--pink)" onclick="openLog('food')">${ic('food')}<span><b>Add food</b><em>Calories, protein, or a saved meal</em></span>${ic('plus')}</button>`;
  const cell=(v,goal,unit,c)=>`<div style="--c:${c}"><div class="big">${Math.round(v||0).toLocaleString('en-GB')} <small>${unit}${goal?' of '+goal.toLocaleString('en-GB'):''}</small></div>${goal?`<div class="gbar"><i style="width:${Math.min(100,Math.round((v||0)/goal*100))}%"></i></div>`:''}</div>`;
  return `<button class="dpcard" onclick="openLog('food')" aria-label="Food, edit"><span class="ed">${ic('edit')}</span><div class="two">${cell(n[0],g.cal,'kcal','var(--papaya)')}${cell(n[1],g.protein,'g protein','var(--pink)')}</div>
    ${n[2]||n[3]?`<div class="muted small" style="margin-top:10px">${[n[2]?Math.round(n[2])+' g carbs':'',n[3]?Math.round(n[3])+' g fat':''].filter(Boolean).join(' · ')}</div>`:''}
    ${meals.length?`<div class="factors" style="margin-top:10px">${meals.map(m=>`<span class="tag">${esc(m.n)}</span>`).join('')}</div>`:''}</button>`;}
function dpSleep(d){const sl=allSleep()[d],tm=(D.sleepTimes||{})[d]||{},c=sleepConsistency(d);
  if(sl==null)return `<button class="addrow" style="--c:var(--violet)" onclick="openLog('sleep')">${ic('moon')}<span><b>Add sleep</b><em>Hours, or bed and wake times</em></span>${ic('plus')}</button>`;
  return `<button class="dpcard" onclick="openLog('sleep')" aria-label="Sleep, edit"><span class="ed">${ic('edit')}</span><div class="big">${fmtH(sl)} <small>slept</small></div>
    ${tm.bed||tm.wake?`<div class="muted small" style="margin-top:8px">${[tm.bed?'Asleep '+esc(tm.bed):'',tm.wake?'Up '+esc(tm.wake):''].filter(Boolean).join(' · ')}</div>`:''}</button>`;}
function dpJournal(d){const jr=D.journal[d];
  if(jr&&String(jr).trim())return `<button class="jcard has" style="--c:${jAccent(d)};width:100%;text-align:left;margin-bottom:10px" onclick="openJournal('${d}')" aria-label="Journal, edit">${jHead(d)}<div class="jt">${esc(jr)}</div><div class="jgo">${ic('edit')} Edit · ${plural(jWords(jr),'word')}</div></button>`;
  return `<button class="addrow" style="--c:var(--violet)" onclick="openJournal('${d}',true)">${ic('journal')}<span><b>Write this page</b><em>${esc(jPrompt(d))}</em></span>${ic('plus')}</button>`;}
function dpStudy(d){const l=(D.study[d]||[]).filter(x=>+x.minutes||x.subject),by={};l.forEach(x=>{const m=modOf(x),k=m?m.id:'~'+(x.subject||'Study');(by[k]=by[k]||{n:m?m.name:(x.subject||'Study'),c:m?m.c:'var(--teal)',v:0}).v+=(+x.minutes||0);});
  const dls=(D.deadlines||[]).filter(x=>Math.abs(daysBetween(d,x.date))<=3).sort((a,b)=>a.date.localeCompare(b.date));
  if(!l.length&&!dls.length)return '';
  return `<div class="st">Study${l.length?`<em>${hm(studyDayMin(d))}</em>`:''}</div><button class="dpcard" onclick="openStudy()" aria-label="Study, edit"><span class="ed">${ic('edit')}</span>
    ${Object.values(by).map(x=>`<div class="row" style="margin-bottom:6px"><span class="mdot" style="--c:${x.c}"></span><span class="grow" style="min-width:0">${esc(x.n)}</span><b style="font-variant-numeric:tabular-nums">${hm(x.v)}</b></div>`).join('')||'<div class="muted small" style="margin-bottom:6px">No study logged.</div>'}
    ${dls.map(x=>{const n=daysBetween(d,x.date);return `<div class="muted small">${x.kind==='exam'?'Exam':'Deadline'}: <b style="color:var(--tx)">${esc(x.title||'Untitled')}</b> · ${n===0?'this day':n>0?plural(n,'day')+' later':plural(-n,'day')+' earlier'}</div>`;}).join('')}</button>`;}
function dpOther(d){const out=[],stp=allSteps()[d],sore=D.soreness[d],ms=D.measurements[d],bk=D.books[d],mood=D.dailyScore[d];
  if(stp!=null)out.push(dpLine('steps','var(--blue)',`<b>${(+stp).toLocaleString('en-GB')}</b> steps`,"openLog('steps')"));
  if(tickOn('creatine',d))out.push(dpLine('pill','var(--green)','Creatine taken',"toggleTick('creatine')"));
  if(sore&&Object.values(sore).some(v=>v))out.push(dpLine('body','var(--red)','Sore: '+Object.entries(sore).filter(([,v])=>v).map(([k,v])=>`${esc(k)} (${SORE_LVL[v]?SORE_LVL[v].toLowerCase():v})`).join(', '),"openLog('soreness')"));
  if(ms&&Object.values(ms).some(v=>v!=null))out.push(dpLine('ruler','var(--teal)',MEAS_FIELDS.filter(([k])=>ms[k]!=null).map(([k,l])=>`${l.replace(' (cm)','')} <b>${ms[k]}</b>`).join(' · ')+' cm',"openLog('measure')"));
  if(bk&&bk.some(x=>x.title||x.pages))out.push(dpLine('book','var(--amber)',bk.filter(x=>x.title||x.pages).map(bkDayLine).join('<br>'),"openSheet(sheetReading)"));
  if(D.weight[d]!==undefined)out.push(`<div class="dpl" style="--c:#C3CBD8"><span class="qi">${ic('scale')}</span><div style="flex:1;min-width:0">Weigh-in ${DP_W?`<b>${kg(D.weight[d])} ${U()}</b>`:''}</div>${DP_W?`<button class="btn sm" onclick="openLog('weight')">${ic('edit')} Edit</button>`:`<button class="private" onclick="DP_W=true;refresh()" aria-label="Weight hidden. Tap to show.">${ic('eyeoff')} Show</button>`}</div>`);
  const add=[];if(stp==null)add.push(['steps','Steps',"openLog('steps')"]);if(!tickOn('creatine',d))add.push(['pill','Creatine',"toggleTick('creatine')"]);
  if(!(sore&&Object.values(sore).some(v=>v)))add.push(['body','Soreness',"openLog('soreness')"]);if(!(D.study[d]||[]).length)add.push(['cap','Study','openStudy()']);
  if(D.weight[d]===undefined)add.push(['scale','Weigh-in',"openLog('weight')"]);if(!(bk&&bk.length))add.push(['book','Reading',"openLog('reading')"]);
  return `${out.length?`<div class="st">Also logged</div><section class="card tight" style="padding-top:4px;padding-bottom:4px">${out.join('')}</section>`:''}
    ${add.length?`<div class="st">Add</div><div class="dp-marks">${add.map(([i,l,fn])=>`<button class="chip sm" onclick="${fn}">${ic(i)} ${l}</button>`).join('')}</div>`:''}`;}
function dpOnThisDay(d){const dt=new Date(d+'T00:00:00'),at=(y,m)=>{const x=new Date(dt.getFullYear()+y,dt.getMonth()+m,1),len=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(dt.getDate(),len));return fmt(x);};
  const it=[['A month before',at(0,-1)],['A year before',at(-1,0)]].map(([lbl,x])=>{const tr=sessionHasWork(x),jr=D.journal[x]&&String(D.journal[x]).trim();if(!tr&&!jr)return '';const s=tr?sessionStats(x):null;
    return `<button class="otd" onclick="openDay('${x}')"><em>${lbl} · ${nice(x).a} ${x.slice(0,4)}</em>${tr?`<b>${esc(tLabel(D.workouts[x].type)||'Gym')} · ${plural(s.sets,'set')} · ${kgn(s.vol)} ${U()}</b>`:''}${jr?`<span>${esc(String(jr).slice(0,220))}</span>`:''}</button>`;}).join('');
  return it?`<div class="st">On this day</div><section class="card tight">${it}</section>`:'';}
function dayPage(d){
  const t=todayStr(),isT=d===t,stt=dayStatus(d),m=markOf(d)||{},term=termFor(d),ms=milestones().filter(x=>x.d===d),off=dayOff(d),catchup=d<t&&coreEmpty(d),mood=(D.dailyScore[d]||{}).score;
  return `<header class="dp-h"><button class="iconbtn" onclick="closeDay()" aria-label="Back to the calendar">${ic('calendar')}</button>
      <div class="dp-t"><h1>${isT?'Today':dayShort(d)}</h1><div class="sub">${isT?longDate(d):new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long'})+' · '+d.slice(0,4)}${term?' · '+esc(term.label):''}</div></div>
      <button class="iconbtn" onclick="dayStep(-1)" aria-label="Previous day">${ic('left')}</button><button class="iconbtn" onclick="dayStep(1)" aria-label="Next day" ${isT?'disabled style="opacity:.35"':''}>${ic('right')}</button></header>
    ${isT?'':`<div class="editing" role="status">${ic('edit')}<span>Editing <b>${dayShort(d)}</b></span><button class="btn sm" onclick="openDay('${t}')">Today</button></div>`}
    <div class="dp-sum">${stt?`<span class="tag" style="background:color-mix(in srgb,${stt.c} 22%,transparent);color:${stt.c}">${esc(stt.t)}</span>`:''}${m.note?`<span class="tag warn">${esc(m.note)}</span>`:''}${ms.map(x=>`<span class="tag pbt">${ic('flag')} ${esc(x.t)}</span>`).join('')}<p>${daySummary(d)}</p></div>
    <div class="dp-marks" aria-label="Mark this day">${trainChips()}<button class="chip${off==='rest'?' on rest':''}" onclick="setMark('rest')" aria-pressed="${off==='rest'}">${ic('bed')} Rest</button><button class="chip${off==='sick'?' on sick':''}" onclick="setMark('sick')" aria-pressed="${off==='sick'}">Sick</button><button class="chip${m.note?' on no':''}" onclick="openDayNote()">${ic('edit')} ${m.note?'Note':'Add note'}</button></div>
    ${catchup?`<button class="btn pri big block" style="margin-bottom:4px" onclick="openQuickFill()">${ic('bolt')} Quick fill this day</button>`:''}
    ${dpWorkout(d)}

    <div class="st">Journal</div>${dpJournal(d)}
    ${catchup?`<div class="st">Log this day<em>${loggedCount()} of ${quickList().length}</em></div>${quickGrid()}`
      :`<div class="st">Food</div>${dpFood(d)}<div class="st">Sleep</div>${dpSleep(d)}${dpStudy(d)}${dpOther(d)}`}
    ${dpOnThisDay(d)}
    <div class="row" style="margin-top:18px;gap:10px">${catchup?'':`<button class="btn grow" onclick="openQuickFill()">${ic('bolt')} Quick fill</button>`}<button class="btn grow" onclick="openChanges()">${ic('history')} Changes</button></div>`;}
/* what sits under the calendar: milestones and day notes for the month */
function monthExtras(){const mk=monthKey(),nt=Object.keys(D.marks||{}).filter(d=>d.startsWith(mk)&&D.marks[d]&&(D.marks[d].note||D.marks[d].k)).sort(),ms=milestones().filter(x=>x.d.startsWith(mk));
  const rows=ms.map(x=>({d:x.d,i:'flag',t:esc(x.t)})).concat(nt.map(d=>{const m=D.marks[d];return {d,i:m.k==='sick'?'alert':m.k==='rest'?'bed':'edit',t:esc([m.k==='sick'?'Sick day':m.k==='rest'?'Rest day':'',m.note].filter(Boolean).join(' · '))};})).sort((a,b)=>a.d.localeCompare(b.d));
  return rows.length?`<section class="mextra">${rows.map(r=>`<button class="mrow" onclick="openDay('${r.d}')">${ic(r.i)}<b>${nice(r.d).a}</b><span>${r.t}</span></button>`).join('')}</section>`
    :'';}
/* swipe left and right between days */
(function(){let x0=null,y0=0,ok=false;
  document.addEventListener('touchstart',e=>{const t=e.touches[0];ok=tab==='history'&&!!HDAY&&!SH&&e.touches.length===1&&!(e.target.closest&&e.target.closest('input,textarea,select,.dp-marks,.ltchart,.ltab'));x0=t.clientX;y0=t.clientY;},{passive:true});
  document.addEventListener('touchend',e=>{if(!ok||x0==null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>70&&Math.abs(dx)>2.2*Math.abs(dy))dayStep(dx<0?1:-1);},{passive:true});})();

/* ==== 19-lifetime.js ==== */
/* =====================================================================
   Lifetime: totals that only grow, year and month tables, long trends,
   and a quarterly review. No body weight anywhere on this page.
   ===================================================================== */
let LT_Z=90,LT_LIFT=null,QTR=null;
function lifeStats(){return memo('life',()=>{const ys={},ms={},g=(o,k)=>o[k]=o[k]||{ses:0,vol:0,pb:0,st:0,jr:0};
  trainedDays().forEach(d=>{const v=sessionHasWork(d)?dayVolume(d):0,p=sessionHasWork(d)?sessionPBs(d).length:0;[g(ys,d.slice(0,4)),g(ms,d.slice(0,7))].forEach(o=>{o.ses++;o.vol+=v;o.pb+=p;});});
  const mod={};Object.keys(D.study||{}).forEach(d=>{if(!DATE_RE.test(d))return;const m=studyDayMin(d);if(!m)return;g(ys,d.slice(0,4)).st+=m;g(ms,d.slice(0,7)).st+=m;
    (D.study[d]||[]).forEach(x=>{const mm=modOf(x),k=mm?mm.id:'other';mod[k]=(mod[k]||0)+(+x.minutes||0);});});
  jEntries().forEach(([d])=>{g(ys,d.slice(0,4)).jr++;g(ms,d.slice(0,7)).jr++;});
  const tot={ses:0,vol:0,pb:0,st:0,jr:0};Object.values(ys).forEach(o=>Object.keys(tot).forEach(k=>tot[k]+=o[k]));
  return {ys,ms,tot,mod};});}
function ltBucket(d){return LT_Z<=90?weekStart(d):d.slice(0,7)+'-01';}
function ltSeries(vals,mode){const since=shift(todayStr(),-LT_Z),b={};
  Object.keys(vals).forEach(d=>{if(!DATE_RE.test(d)||d<since||d>todayStr())return;const v=vals[d];if(v==null||isNaN(v))return;const k=ltBucket(d),o=b[k]=b[k]||{s:0,n:0,mx:0};o.s+=v;o.n++;o.mx=Math.max(o.mx,v);});
  return Object.keys(b).sort().map(k=>({d:k,v:Math.round((mode==='avg'?b[k].s/b[k].n:mode==='max'?b[k].mx:b[k].s)*10)/10}));}
function ltChart(title,note,pts,unit,c){return `<div class="ltk"><span>${title}</span><em>${note}</em></div>${pts.length>1?`<div class="ltchart">${svgLine(pts,unit,c)}</div>`:`<p class="muted small" style="margin:6px 0 0">${pts.length?'One point so far. A line needs two.':'Nothing logged in this window.'}</p>`}`;}
function qKey(d){return d.slice(0,4)+'-Q'+(Math.floor((+d.slice(5,7)-1)/3)+1);}
function qRange(k){const y=+k.slice(0,4),q=+k.slice(6),m=(q-1)*3,p=n=>String(n).padStart(2,'0');return [`${y}-${p(m+1)}-01`,`${y}-${p(m+3)}-${p(new Date(y,m+3,0).getDate())}`];}
function qShift(k,n){let y=+k.slice(0,4),q=+k.slice(6)+n;while(q<1){q+=4;y--;}while(q>4){q-=4;y++;}return y+'-Q'+q;}
function qStats(k){const [a,b]=qRange(k),o={ses:0,pb:0,st:0,jr:0,sl:null,gain:null};let s=0,n=0;const SL=allSleep();
  o.ses=trainedIn(a,b);Object.keys(D.workouts).forEach(d=>{if(d>=a&&d<=b&&sessionHasWork(d))o.pb+=sessionPBs(d).length;});
  o.st=studyRangeMin(a,b);jEntries().forEach(([d])=>{if(d>=a&&d<=b)o.jr++;});
  Object.keys(SL).forEach(d=>{if(d>=a&&d<=b){s+=SL[d];n++;}});if(n>=5)o.sl=Math.round(s/n*10)/10;
  mainLifts().forEach(name=>{const p=liftSeries(name),inq=p.filter(x=>x.d>=a&&x.d<=b),pre=p.filter(x=>x.d<a);if(!inq.length||!pre.length)return;
    const g=Math.round((Math.max(...inq.map(x=>x.v))-Math.max(...pre.map(x=>x.v)))*10)/10;if(!o.gain||g>o.gain.g)o.gain={name,g};});
  return o;}
function qCard(){const now=qKey(todayStr());if(!QTR)QTR=now;const c=qStats(QTR),p=qStats(qShift(QTR,-1)),[a,b]=qRange(QTR),live=QTR===now;
  const dl=(x,y,u)=>{if(y==null||x==null)return '';const d=Math.round((x-y)*10)/10;return d?`<em class="${d>0?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}${u||''}</em>`:'<em>level</em>';};
  const sd=c.ses-p.ses,verdict=!c.ses&&!c.st&&!c.jr?'Nothing logged this quarter.':`${plural(c.ses,'session')}${p.ses?`, ${sd===0?'level with':sd>0?sd+' up on':-sd+' down on'} the quarter before`:''}.${c.pb?` ${plural(c.pb,'PB')}.`:''}${c.gain&&c.gain.g>0?` ${c.gain.name} up ${kg(c.gain.g)} ${U()} on estimated 1RM.`:''}`;
  return `<section class="card"><div class="row"><button class="iconbtn" onclick="QTR=qShift(QTR,-1);refresh()" aria-label="Previous quarter">${ic('left')}</button>
      <div class="grow" style="text-align:center"><b style="font-family:var(--f-display);font-size:20px">${QTR.replace('-',' ')}</b><div class="muted small">${nice(a).a} – ${nice(b).a}${live?' · so far':''}</div></div>
      <button class="iconbtn" onclick="QTR=qShift(QTR,1);refresh()" aria-label="Next quarter" ${live?'disabled style="opacity:.35"':''}>${ic('right')}</button></div>
    <p style="margin:12px 0 6px;font-weight:600">${esc(verdict)}</p>
    <div class="qrow"><span>Sessions</span><b>${c.ses}${dl(c.ses,p.ses)}</b></div><div class="qrow"><span>PBs</span><b>${c.pb}${dl(c.pb,p.pb)}</b></div>
    <div class="qrow"><span>Study</span><b>${Math.round(c.st/6)/10} h${dl(Math.round(c.st/6)/10,Math.round(p.st/6)/10,' h')}</b></div>
    <div class="qrow"><span>Journal pages</span><b>${c.jr}${dl(c.jr,p.jr)}</b></div>
    ${c.sl!=null?`<div class="qrow"><span>Sleep average</span><b>${c.sl} h${dl(c.sl,p.sl,' h')}</b></div>`:''}</section>`;}
function vLife(){const L=lifeStats(),T2=L.tot,h=m=>Math.round(m/6)/10,z=v=>v?v.toLocaleString('en-GB'):'<span class="z">0</span>';
  const yrs=Object.keys(L.ys).sort().reverse(),mons=Object.keys(L.ms).sort().reverse(),lifts=mainLifts();if(!LT_LIFT||!lifts.includes(LT_LIFT))LT_LIFT=lifts[0]||null;
  const row=(k,o)=>`<tr><td>${k}</td><td>${z(o.ses)}</td><td>${z(o.pb)}</td><td>${z(h(o.st))}</td><td>${z(o.jr)}</td><td>${z(Math.round(o.vol/100)/10)}</td></tr>`;
  const head='<tr><th></th><th>Gym</th><th>PBs</th><th>Study h</th><th>Pages</th><th>t</th></tr>';
  const vol={},st={};Object.keys(D.workouts).forEach(d=>{const v=dayVolume(d);if(v)vol[d]=v;});Object.keys(D.study||{}).forEach(d=>{const m=studyDayMin(d);if(m)st[d]=m/60;});
  const lp=LT_LIFT?(()=>{const o={};liftSeries(LT_LIFT,LT_Z).forEach(x=>o[x.d]=x.v);return ltSeries(o,'max');})():[],per=LT_Z<=90?'per week':'per month';
  const modRows=mods().map(m=>({n:m.name,c:m.c,v:L.mod[m.id]||0})).concat(L.mod.other?[{n:'Other',c:'var(--tx3)',v:L.mod.other}]:[]).filter(x=>x.v);
  return `<div class="stat-grid" style="margin-top:14px">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${T2.ses.toLocaleString('en-GB')}</div><div class="l">training days</div></div>
      <div class="sb c" style="--c:var(--pb)"><div class="n">${T2.pb.toLocaleString('en-GB')}</div><div class="l">PBs</div></div>
      <div class="sb c" style="--c:var(--teal)"><div class="n">${h(T2.st).toLocaleString('en-GB')}</div><div class="l">study hours</div></div>
      <div class="sb c" style="--c:var(--violet)"><div class="n">${T2.jr.toLocaleString('en-GB')}</div><div class="l">journal pages</div></div></div>
    ${modRows.length?`<section class="card tight" style="margin-top:10px">${modRows.map(x=>`<div class="row" style="padding:5px 0"><span class="mdot" style="--c:${x.c}"></span><span class="grow" style="min-width:0">${esc(x.n)}</span><b style="font-variant-numeric:tabular-nums">${h(x.v)} h</b></div>`).join('')}</section>`:''}
    <div class="st">This quarter</div>${qCard()}
    <div class="st">Trends</div><section class="card"><div class="chiprow"><button class="chip sm${LT_Z===90?' on':''}" onclick="LT_Z=90;refresh()" aria-pressed="${LT_Z===90}">3 months</button><button class="chip sm${LT_Z===365?' on':''}" onclick="LT_Z=365;refresh()" aria-pressed="${LT_Z===365}">1 year</button></div>
      ${lifts.length?`<div class="dp-marks" style="margin:12px 0 0">${lifts.map(n=>`<button class="chip sm${n===LT_LIFT?' on no':''}" onclick="LT_LIFT=this.dataset.n;refresh()" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>${ltChart('Estimated 1RM','best '+per+', '+U(),lp,' kg','var(--papaya)')}`:''}
      ${ltChart('Volume',U()+' '+per,ltSeries(vol,'sum').map(x=>({d:x.d,v:Math.round(x.v)})),' kg','var(--blue)')}
      ${ltChart('Sleep','average hours '+per,ltSeries(allSleep(),'avg'),' h','var(--violet)')}
      ${ltChart('Study','hours '+per,ltSeries(st,'sum'),' h','var(--teal)')}</section>
    <div class="st">Year by year</div><div class="ltab"><table>${head}${yrs.map(y=>row(y,L.ys[y])).join('')}</table></div>
    <div class="st">Month by month</div><div class="ltab"><table>${head}${mons.map(m=>row(MON[+m.slice(5)-1]+' '+m.slice(2,4),L.ms[m])).join('')}</table></div>`;}

/* ---------- books: the shelf is one setting (log/meta, k_books); reading sessions stay in each day ---------- */
/* D.books is the per-day reading log, so the shelf lives in D.shelf and is saved under the name k_books. */
const META_ALIAS={shelf:'books'},META_UNALIAS={books:'shelf'};
let BK_Q='',BK_DAY=null,BK=null,BKE=null;
function bkNorm(t){return String(t==null?'':t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim().replace(/^(the|a|an) /,'');}
function bkGet(id){return (D.shelf||[]).find(b=>b.id===id)||null;}
/* every dated reading entry, grouped by the shelf book it belongs to; entries with no shelf book are kept as "orph" */
function bkIndex(){return memo('bkIndex',()=>{const by={},orph={},ids={},nm={};
  (D.shelf||[]).forEach(b=>{ids[b.id]=b;[b.title].concat(b.aka||[]).forEach(t=>{const n=bkNorm(t);if(n&&!(n in nm))nm[n]=b;});});
  Object.keys(D.books||{}).filter(d=>DATE_RE.test(d)).sort().forEach(d=>{(Array.isArray(D.books[d])?D.books[d]:[]).forEach(x=>{if(!x||!(x.title||x.pages||x.fin))return;
    const b=(x.bid&&ids[x.bid])||nm[bkNorm(x.title)];
    if(b)(by[b.id]=by[b.id]||[]).push({d,x});
    else{const n=bkNorm(x.title)||'~';(orph[n]=orph[n]||{title:String(x.title||'').trim()||'Untitled',l:[]}).l.push({d,x});}});});
  return {by,orph,ids,nm};});}
function bkBookOf(x){const i=bkIndex();return (x&&x.bid&&i.ids[x.bid])||i.nm[bkNorm(x&&x.title)]||null;}
/* one reading entry as shown on a day: the shelf title, never the typed variant */
function bkDayLine(x){const b=bkBookOf(x);
  return `<b>${esc(b?b.title:(String(x.title||'').trim()||'Reading'))}</b>${+x.pages?' · '+plural(+x.pages,'page'):''}${x.to!=null&&x.to!==''?' · to p. '+x.to:''}${x.pct!=null&&x.pct!==''?' · '+x.pct+'%':''}${x.minutes?' · '+x.minutes+' min':''}${x.fin?' · finished':''}`;}
function bkDate(s,yr){s=String(s||'');if(/^\d{4}-\d\d$/.test(s))return MON[+s.slice(5,7)-1]+' '+s.slice(0,4);if(!DATE_RE.test(s))return '';
  return nice(s).a+(yr||s.slice(0,4)!==todayStr().slice(0,4)?' '+s.slice(0,4):'');}
function bkFrac(b){if(b.status==='finished')return 1;return Math.max(0,Math.min(1,b.pages?(+b.page||0)/b.pages:(+b.pct||0)/100));}
function bkLeft(b){return b.pages?Math.max(0,b.pages-(+b.page||0)):null;}
function bkLast(b){const l=bkIndex().by[b.id]||[];return l.length?l[l.length-1].d:null;}
/* pages a day over the last two weeks; needs two reading days before it says anything */
function bkPace(b){if(!b.pages||b.status!=='reading')return null;const t=todayStr(),from=shift(t,-13),l=(bkIndex().by[b.id]||[]).filter(s=>s.d>=from&&s.d<=t&&+s.x.pages>0);
  const days=[...new Set(l.map(s=>s.d))];if(days.length<2)return null;return l.reduce((a,s)=>a+ +s.x.pages,0)/(daysBetween(days[0],t)+1);}
function bkRange(b){const a=bkDate(b.start,true),z=bkDate(b.finish,true);return a&&z&&a!==z?`${a} – ${z}`:(z||a);}
function bkMeta(b){const ab=b.approx||b.pa?'about ':'';
  if(b.status==='finished')return [bkRange(b)?(b.start&&b.finish&&b.start!==b.finish?bkRange(b):'Finished '+bkRange(b)):'Finished',b.pages?`${ab}${b.pages} pages`:''].filter(Boolean).join(' · ');
  if(b.status==='unread')return b.pages?`${b.approx?'about ':''}${b.pages} pages`:'No page count';
  const left=bkLeft(b),last=bkLast(b),pace=bkPace(b),out=[];
  out.push(left!=null?`${ab}${plural(left,'page')} left`:`${Math.round(bkFrac(b)*100)}% read`);
  if(last)out.push('last read '+bkDate(last));else if(b.start)out.push(`started ${b.sa?'about ':''}${bkDate(b.start)}`);
  if(pace&&left)out.push(`about ${plural(Math.max(1,Math.ceil(left/pace)),'day')} left at your pace`);
  return out.join(' · ');}
function bkCard(b){const f=bkFrac(b),fin=b.status==='finished';
  return `<button class="bk${fin?' bkdone':''}" data-k="bk-${b.id}" onclick="bkOpen('${b.id}')" aria-label="${esc(b.title)}, ${fin?'finished':b.status==='unread'?'unread':Math.round(f*100)+' percent read'}. Open">
    <b>${esc(b.title)}</b>${b.author?`<span class="au">${esc(b.author)}</span>`:''}
    ${b.status!=='unread'||f>0?`<span class="bar"><i style="width:${Math.round(f*100)}%"></i></span>`:''}
    <span class="mt"><span>${esc(bkMeta(b))}</span>${fin?'':b.status==='reading'||f>0?`<span>${Math.round(f*100)}%</span>`:''}</span></button>`;}
function openBooks(){const keep=cur!==todayStr()?cur:null;if(SH)closeSheet(true);PTAB='books';BK_DAY=keep;const from=tapRect();T('progress');growFrom(from);}
function vBooks(){const S=D.shelf||[],q=bkNorm(BK_Q),hit=b=>!q||bkNorm(b.title+' '+(b.author||'')).includes(q);
  const rd=S.filter(b=>b.status==='reading'&&hit(b)),un=S.filter(b=>b.status==='unread'&&hit(b)),
    fi=S.filter(b=>b.status==='finished'&&hit(b)).sort((a,b)=>String(b.finish||'').localeCompare(String(a.finish||'')));
  const yrs={};S.filter(b=>b.status==='finished').forEach(b=>{const y=String(b.finish||'').slice(0,4)||'No date';yrs[y]=(yrs[y]||0)+1;});
  const orph=Object.values(bkIndex().orph).filter(o=>!q||bkNorm(o.title).includes(q));
  const sec=(t,l)=>l.length?`<div class="st">${t}<em>${l.length}</em></div>${l.map(bkCard).join('')}`:'';
  return `${BK_DAY?`<div class="editing inl" role="status" style="margin-top:12px">${ic('edit')}<span>Logging for <b>${dayShort(BK_DAY)}</b></span><button class="btn" onclick="BK_DAY=null;refresh()">Today</button></div>`:''}
  <div class="row" style="margin-top:12px"><input id="bk-q" class="inp grow" type="search" autocomplete="off" aria-label="Search books" placeholder="Search title or author" value="${esc(BK_Q)}" oninput="BK_Q=this.value;refresh()"><button class="iconbtn" style="height:52px;width:52px;flex:0 0 auto" onclick="bkNew()" aria-label="Add a book">${ic('plus')}</button></div>
  <div class="jchips" id="bk-yrs" style="margin:12px 0 0"><span class="jchip">Finished</span>${Object.keys(yrs).sort().reverse().map(y=>`<span class="jchip">${y} · <b style="color:var(--tx)">${yrs[y]}</b></span>`).join('')||'<span class="jchip">none yet</span>'}</div>
  ${sec('Reading',rd)}${sec('Unread',un)}${sec('Finished',fi)}
  ${orph.length?`<div class="st">In your log, not on the shelf<em>${orph.length}</em></div>${orph.map(o=>`<button class="bk" onclick="bkNew(decodeURIComponent('${encodeURIComponent(o.title)}'))" aria-label="${esc(o.title)}, add to shelf"><b>${esc(o.title)}</b><span class="mt"><span>${plural(o.l.length,'day')} logged · tap to add to the shelf</span></span></button>`).join('')}`:''}
  ${q&&!rd.length&&!un.length&&!fi.length&&!orph.length?`<p class="hint">No book matches.</p>`:''}
  <button class="btn block" style="margin-top:14px" onclick="bkNew()">${ic('plus')} Add a book</button>`;}

/* tap a book: number pad for the page you are on, then Save, Start or Mark finished */
function bkOpen(id){if(!bkGet(id))return;BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};BKE=null;const o={noFocus:true,onClose:()=>{BK=null;BKE=null;}};if(SH)swapSheet(sheetBook,o);else openSheet(sheetBook,o);}
function sheetBook(){if(!BK)return null;const b=bkGet(BK.id);if(!b)return null;
  const pm=!!b.pages,cur0=pm?(+b.page||0):(+b.pct||0),has=BK.v!=='',fin=b.status==='finished',all=bkIndex().by[b.id]||[],ss=all.slice(-4).reverse();
  return {title:esc(b.title),noFocus:true,body:`<div class="muted small" style="margin:-4px 0 12px">${esc([b.author,b.status==='unread'?'Unread':bkMeta(b)].filter(Boolean).join(' · '))}</div>
    ${fin?'':`<div class="np-vals" style="grid-template-columns:1fr"><div class="np-val on"><span>${pm?'Current page':'Percent read'}</span><b class="${has?'':'ph'}">${has?esc(BK.v):cur0}<small style="font-size:15px;font-weight:600;color:var(--tx2);margin-left:6px">${pm?`of ${b.approx?'about ':''}${b.pages}`:'%'}</small></b></div></div>
    <div class="np-step three">${(pm?[10,20,50]:[5,10,25]).map(n=>`<button class="btn" onclick="bkStep(${n})">+${n}</button>`).join('')}</div>
    <div class="np-keys">${['1','2','3','4','5','6','7','8','9','','0','del'].map(k=>k===''?'<span></span>':`<button onclick="bkKey('${k}')" aria-label="${k==='del'?'Delete':k}">${k==='del'?ic('left'):k}</button>`).join('')}</div>`}
    <div class="field" style="margin-top:14px"><label for="bk-d">${fin?'Finished on':'Date'}</label><input id="bk-d" class="inp" type="date" max="${todayStr()}" value="${esc(fin?(DATE_RE.test(b.finish)?b.finish:''):BK.date)}" onchange="${fin?'bkFinDate(this.value)':'bkSetDate(this.value)'}">
      ${fin&&b.finish&&!DATE_RE.test(b.finish)?`<span class="muted small">Now: ${bkDate(b.finish)}, month only.</span>`:''}</div>
    ${ss.length?`<div class="lab" style="margin-top:16px">Logged</div>${ss.map(s=>`<div class="qrow"><span>${bkDate(s.d,true)}</span><b>${[+s.x.pages?plural(+s.x.pages,'page'):'',s.x.pct!=null&&s.x.pct!==''?s.x.pct+'%':'',s.x.minutes?s.x.minutes+' min':'',s.x.fin?'finished':''].filter(Boolean).join(' · ')||'read'}</b></div>`).join('')}${all.length>ss.length?`<p class="muted small" style="margin:8px 0 0">+ ${plural(all.length-ss.length,'earlier day')}.</p>`:''}`:''}
    <button class="btn ghost block" style="margin-top:12px" onclick="bkEdit()">${ic('edit')} Edit details</button>`,
    foot:fin?DONE_FOOT:b.status==='unread'?`<button class="btn" onclick="bkCommit('finish')">Mark finished</button><button class="btn pri" onclick="bkCommit('start')">Start</button>`
      :`<button class="btn" onclick="bkCommit('finish')">Mark finished</button><button class="btn pri" onclick="bkCommit('save')">Save</button>`};}
function bkKey(k){if(!BK)return;let v=BK.v;if(k==='del')v=BK.fresh?'':v.slice(0,-1);else{v=BK.fresh?k:(v==='0'?k:v+k);if(v.length>5)return;}BK.fresh=false;BK.v=v;renderSheet();}
function bkStep(n){if(!BK)return;const b=bkGet(BK.id);if(!b)return;const pm=!!b.pages,base=BK.v!==''?+BK.v:(pm?(+b.page||0):(+b.pct||0));
  BK.v=String(Math.max(0,Math.min(pm?b.pages:100,base+n)));BK.fresh=true;renderSheet();}
function bkSetDate(v){if(!BK)return;BK.date=DATE_RE.test(v)&&v<=todayStr()?v:todayStr();renderSheet();}
/* every book change: its own entry in Recent changes and an Undo toast straight away */
function bkSnap(label){histCommit();HIST_LABEL=label;showUndo(label,Date.now());}
function bkFinDate(v){const b=bkGet(BK&&BK.id);if(!b||!DATE_RE.test(v)||v>todayStr()||v===b.finish)return;bkSnap(`${b.title}: finish date`);b.finish=v;save();refresh();}
/* the pages read go under the day they were read; a correction downwards only trims that day's own entry */
function bkLog(b,d,delta,v,fin){if(!delta&&!fin)return;const pm=!!b.pages,l=D.books[d]=Array.isArray(D.books[d])?D.books[d]:[];
  let e=l.find(x=>x&&(x.bid===b.id||(!x.bid&&bkNorm(x.title)===bkNorm(b.title))));
  if(!e){if(delta<0&&!fin){if(!l.length)delete D.books[d];return;}e={title:b.title,minutes:'',pages:''};l.push(e);}
  e.bid=b.id;
  if(pm){const p=(+e.pages||0)+delta;e.pages=p>0?p:'';e.to=v;}else e.pct=v;
  if(fin)e.fin=true;
  if(!e.fin&&!(+e.pages>0)&&(e.pct==null||e.pct==='')&&!e.minutes){l.splice(l.indexOf(e),1);if(!l.length)delete D.books[d];}}
function bkCommit(kind){const b=bkGet(BK&&BK.id);if(!b)return;const d=BK.date||todayStr(),pm=!!b.pages,cur0=pm?(+b.page||0):(+b.pct||0),max=pm?b.pages:100;
  let v=BK.v===''?cur0:Math.max(0,Math.min(max,Math.round(+BK.v)||0));if(kind==='finish')v=max;
  if(kind==='save'&&v===cur0){closeSheet();return;}
  bkSnap(`${b.title}: ${kind==='finish'?'finished':kind==='start'&&v===cur0?'started':pm?'page '+v:v+'%'}`);
  if(pm)b.page=v;else b.pct=v;delete b.pa;
  if(b.status==='unread'){b.status='reading';if(!b.start){b.start=d;delete b.sa;}}
  if(kind==='finish'){b.status='finished';b.finish=d;if(!b.start)b.start=d;}
  bkLog(b,d,v-cur0,v,kind==='finish');
  save();closeSheet(true);}

/* details: title, author, pages, status, dates. Also how a book is added by hand. */
function bkEdit(){const b=bkGet(BK&&BK.id);if(!b)return;BKE=JSON.parse(JSON.stringify(b));swapSheet(sheetBookEdit,{noFocus:true});}
function bkNew(t){BK=null;BKE={id:null,title:t||'',author:'',pages:null,approx:false,page:0,status:'unread',start:'',finish:''};const o={noFocus:true,onClose:()=>{BK=null;BKE=null;}};if(SH)swapSheet(sheetBookEdit,o);else openSheet(sheetBookEdit,o);}
function bkBack(){const id=BKE&&BKE.id;BKE=null;if(id&&bkGet(id)){BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};swapSheet(sheetBook,{noFocus:true});}else closeSheet();}
function sheetBookEdit(){const e=BKE;if(!e)return null;const pm=+e.pages>0;
  const dt=(k,l)=>`<div class="field" style="margin-top:14px"><label for="bke-${k}">${l}</label><input id="bke-${k}" class="inp" type="date" max="${todayStr()}" value="${DATE_RE.test(e[k])?e[k]:''}" onchange="BKE.${k}=this.value;delete BKE.sa">${e[k]&&!DATE_RE.test(e[k])?`<span class="muted small">Now: ${bkDate(e[k])}, month only. Pick a day to be exact.</span>`:''}</div>`;
  return {title:e.id?'Book details':'Add a book',back:e.id?'bkBack()':'',noFocus:true,body:`
    <div class="field"><label for="bke-t">Title</label><input id="bke-t" class="inp" maxlength="120" autocomplete="off" value="${esc(e.title)}" oninput="BKE.title=this.value"></div>
    <div class="field" style="margin-top:14px"><label for="bke-a">Author</label><input id="bke-a" class="inp" maxlength="80" autocomplete="off" value="${esc(e.author||'')}" oninput="BKE.author=this.value"></div>
    <div class="field" style="margin-top:14px"><label for="bke-p">Total pages</label><input id="bke-p" class="inp num" type="number" inputmode="numeric" min="1" step="1" value="${pm?e.pages:''}" placeholder="Empty = track by percent" onchange="bkePages(this.value)">
      <span class="muted small">${e.approx&&pm?'Typical edition, so approximate. Put in the count from your copy.':'Leave empty to track by percent instead.'}</span></div>
    <div class="lab" style="margin-top:14px">Status</div><div class="chiprow" style="margin-top:6px">${[['unread','Unread'],['reading','Reading'],['finished','Finished']].map(([k,l])=>`<button class="chip${e.status===k?' on':''}" onclick="BKE.status='${k}';renderSheet()" aria-pressed="${e.status===k}">${l}</button>`).join('')}</div>
    ${e.status==='finished'?'':`<div class="field" style="margin-top:14px"><label for="bke-c">${pm?'Current page':'Percent read'}</label><input id="bke-c" class="inp num" type="number" inputmode="numeric" min="0" step="1" value="${pm?(+e.page||0):(+e.pct||0)}" onchange="BKE.${pm?'page':'pct'}=this.value;delete BKE.pa"></div>`}
    ${e.status==='unread'?'':dt('start','Started')}${e.status==='finished'?dt('finish','Finished'):''}
    ${e.id?`<button class="btn ghost block hold" style="margin-top:16px;color:#FF9AA8" data-hold="bkRemove()" aria-label="Hold to remove from shelf">${ic('trash')} Hold to remove from shelf</button><p class="muted small" style="margin:6px 0 0;text-align:center">Days you logged for it stay in your log.</p>`:''}`,
    foot:`<button class="btn pri" onclick="bkeSave()">${e.id?'Save':'Add book'}</button>`};}
function bkePages(v){const n=Math.round(+v),was=+BKE.pages>0?+BKE.pages:null;
  if(n>0){if(!was&&+BKE.pct>0)BKE.page=Math.round(+BKE.pct/100*n);BKE.pages=n;}
  else{if(was)BKE.pct=Math.round((+BKE.page||0)/was*100);BKE.pages=null;}
  BKE.approx=false;renderSheet();}
function bkeSave(){const e=BKE;if(!e)return;e.title=String(e.title||'').trim();if(!e.title){toast('Give it a title','','bad');return;}
  e.author=String(e.author||'').trim();e.pages=+e.pages>0?Math.round(+e.pages):null;D.shelf=Array.isArray(D.shelf)?D.shelf:[];
  const old=e.id?bkGet(e.id):null,t=todayStr();
  if(D.shelf.some(b=>b.id!==e.id&&bkNorm(b.title)===bkNorm(e.title))){toast('Already on your shelf','','bad');return;}
  if(e.pages){e.page=Math.max(0,Math.min(e.pages,Math.round(+e.page||0)));delete e.pct;}else{e.pct=Math.max(0,Math.min(100,Math.round(+e.pct||0)));e.page=0;}
  ['start','finish'].forEach(k=>{if(e[k]&&!/^\d{4}-\d\d(-\d\d)?$/.test(e[k]))e[k]='';if(DATE_RE.test(e[k])&&e[k]>t)e[k]=t;});
  if(e.status==='finished'){if(e.pages)e.page=e.pages;else e.pct=100;if(!e.finish)e.finish=t;if(!e.start)e.start=e.finish;}
  else{e.finish='';if(e.status==='reading'){if(!e.start)e.start=t;}else{e.start='';delete e.sa;}}
  /* a renamed book keeps its old name as an alias, so days logged under it still belong to it */
  if(old&&bkNorm(old.title)!==bkNorm(e.title)){e.aka=(e.aka||[]).filter(x=>bkNorm(x)!==bkNorm(e.title));if(!e.aka.some(x=>bkNorm(x)===bkNorm(old.title)))e.aka.push(old.title);}
  if(old&&JSON.stringify(old)===JSON.stringify(e)){bkBack();return;}
  bkSnap(old?`${e.title}: details`:`${e.title} added`);
  if(old)D.shelf[D.shelf.indexOf(old)]=e;else{e.id=uid();D.shelf.push(e);}
  save();const id=e.id;BKE=null;if(old){BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};swapSheet(sheetBook,{noFocus:true});refresh();}else closeSheet(true);}
function bkRemove(){const b=bkGet(BKE&&BKE.id);if(!b)return;bkSnap(`${b.title} removed`);D.shelf=D.shelf.filter(x=>x!==b);save();BKE=null;BK=null;closeSheet(true);}

/* ---------- "Left today": what is still open, as chips. Today only. No sleep, no weight. ---------- */
/* extras (mood, steps, creatine) only show once they are a habit: logged on 3 of the last 14 days */
function ltHabit(has){const t=todayStr();let n=0;for(let i=1;i<=14;i++)if(has(shift(t,-i)))n++;return n>=3;}
function ltItems(){const t=todayStr(),ws=weekStart(t),w=D.workouts[t],h=D.habits[t]||{},out=[];
  const trainDay=!dayOff(t)&&!(w&&(w.type==='rest'||w.type==='missed'))&&h.gym!=='n'&&!weekOff(ws)&&weekSessions(ws)<weekTarget(ws);
  if(trainDay&&!dayTrained(t))out.push(['dumbbell','var(--papaya)','Workout',w&&isTrainingType(w.type)&&(w.exercises||[]).length?"T('train')":'openSessionPicker()']);
  if(!allNutrition()[t])out.push(['food','var(--pink)','Food',"openLog('food')"]);
  if(!studyDayMin(t))out.push(['cap','var(--teal)','Study','openStudy()']);
  if(!(D.journal[t]&&String(D.journal[t]).trim()))out.push(['journal','var(--violet)','Journal',`openJournal('${t}')`]);
  const rd=(D.shelf||[]).filter(b=>b.status==='reading');
  if(rd.length&&!(Array.isArray(D.books[t])&&D.books[t].some(x=>x&&(x.title||x.pages)))){const b=rd.slice().sort((a,z)=>String(bkLast(z)||z.start||'').localeCompare(String(bkLast(a)||a.start||'')))[0];out.push(['book','var(--amber)','Reading',`bkOpen('${b.id}')`]);}
  if(allSteps()[t]==null&&ltHabit(d=>D.steps[d]!=null&&D.steps[d]!==''))out.push(['steps','var(--blue)','Steps',"openLog('steps')"]);
  if(!tickOn('creatine',t)&&ltHabit(d=>tickOn('creatine',d)))out.push(['pill','var(--green)','Creatine','quickTick()']);
  return out;}

/* ==== 20-today-deck.js ==== */
/* =====================================================================
   T2.1 Today and Train: the session deck, "What's left", round log tiles
   and the habit-style week.
   ===================================================================== */
const DECK_SHORT={};
/* plan days, starting with the one that is next, so the first card is always the right one */
function deckDays(){const days=planDays(),s=suggestedType(cur),i=Math.max(0,days.findIndex(d=>d.id===s));return {days:days.slice(i).concat(days.slice(0,i)),s};}
function dayMuscles(pd){const m={};(pd.ex||[]).forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{m[k]=Math.max(m[k]||0,f);}));return m;}
function dayMins(pd,short){
  if(short){const n=shortPick(pd.ex.map(e=>({name:e.name}))).length;return Math.max(10,Math.round((n*2*2.6+5)/5)*5);}
  const ds=Object.keys(D.workouts).filter(d=>d<cur&&D.workouts[d].type===pd.id&&sessionHasWork(d)).sort().slice(-5);
  const m=ds.map(d=>{const w=D.workouts[d];return w.start&&w.end?(w.end-w.start)/60000:null;}).filter(x=>x&&x>8&&x<240);
  if(m.length>=2)return Math.round(m.reduce((a,b)=>a+b,0)/m.length/5)*5;
  const sets=pd.ex.reduce((a,e)=>a+(+e.sets||0),0);return Math.max(10,Math.round((sets*2.6+5)/5)*5);}
function deckCard(pd,big,next){const c=typeCol(pd.id),l=lastOfType(pd.id,cur),sh=!!DECK_SHORT[pd.id];
  return `<article class="dk${big?' big':''}" style="--c:${c}" data-k="dk-${pd.id}" aria-label="${esc(pd.name)}">
    <div class="dk-top"><div class="dk-tx">${next?'<span class="dk-k">Next up</span>':'<span class="dk-k">&nbsp;</span>'}<h2>${esc(pd.name)}</h2>
      <p>${l?'Last done '+nice(l).a:'Not done yet'} · ${plural(pd.ex.length,'exercise')} · about ${dayMins(pd,sh)} min</p></div>${miniBody(dayMuscles(pd),c)}</div>
    <div class="dk-acts"><button class="dk-go" onclick="deckStart('${pd.id}')" ${pd.ex.length?'':'disabled'}>${ic('play')} Start${sh?' short':''}</button>
      <button class="dk-sw${sh?' on':''}" role="switch" aria-checked="${sh}" onclick="deckShort('${pd.id}')"><i></i><span>Short version</span></button></div></article>`;}
function deckRare(){return `<div class="dk-rare"><button onclick="startSession('free')">Empty session</button><button onclick="startSession('rest')">Rest day</button><button onclick="startSession('missed')">Missed it</button><button onclick="openPlan()">Edit plan</button></div>`;}
function deckHTML(where){const {days,s}=deckDays(),big=where==='train';
  if(!days.length)return `<section class="dk noplan"><div class="dk-tx"><span class="dk-k">Training</span><h2>Build your plan</h2><p>Choose your days and exercises once. After that, starting a session is one tap.</p></div>
    <button class="dk-go" onclick="openPlan()">${ic('plus')} Build your plan</button></section><div class="dk-rare"><button onclick="startSession('free')">Empty session</button><button onclick="startSession('rest')">Rest day</button><button onclick="startSession('missed')">Missed it</button></div>`;
  const i=Math.min(DECK_I[where]||0,days.length-1);
  return `<div class="deck${big?' big':''}" data-k="deck-${where}"><div class="dk-row" id="dkrow-${where}" onscroll="deckScroll(this,'${where}')">${days.map(p=>deckCard(p,big,p.id===s)).join('')}</div>
    ${days.length>1?`<div class="dk-dots" id="dkdots-${where}" aria-hidden="true">${days.map((p,j)=>`<i class="${j===i?'on':''}"></i>`).join('')}</div>`:''}</div>
    ${big?`<div id="dk-list">${deckList(days[i])}</div>`:''}${deckRare()}`;}
const DECK_I={today:0,train:0};
function deckScroll(el,where){const card=el.querySelector('.dk');if(!card)return;const w=card.getBoundingClientRect().width+12,i=Math.round(el.scrollLeft/w);
  if(i===DECK_I[where])return;DECK_I[where]=i;const dots=document.getElementById('dkdots-'+where);if(dots)[...dots.children].forEach((d,j)=>d.classList.toggle('on',j===i));
  if(where==='train'){const l=document.getElementById('dk-list'),{days}=deckDays();if(l&&days[i])l.innerHTML=deckList(days[i]);}}
function deckStart(id){const sh=!!DECK_SHORT[id];DECK_I.today=0;DECK_I.train=0;startSession(id,sh?{short:true}:{});}
function deckShort(id){DECK_SHORT[id]=!DECK_SHORT[id];refresh();}
/* the chosen day's exercises under the full deck: tap one to swap it or change its sets */
function deckList(pd){if(!pd)return '';
  return `<div class="st">${esc(pd.name)}<em>${plural(pd.ex.reduce((a,e)=>a+(+e.sets||0),0),'set')}</em></div><div class="dkl">${pd.ex.map((e,j)=>{const h=exHistory(e.name,cur,1)[0],top=h?Math.max(...doneSets(h.e).map(s=>+s.weight||0)):0;
    return `<button class="dkx" onclick="openDeckEx('${pd.id}',${j})"><span class="dkn">${j+1}</span><span class="dkt"><b>${esc(e.name)}</b><span>${setsTxt(e)}${top?` · last ${kg(top)} ${U()}`:''}</span></span>${ic('right','chev')}</button>`;}).join('')||`<p class="muted small">No exercises on this day yet. Tap Edit plan to add some.</p>`}</div>`;}
let DEX=null;
function openDeckEx(id,j){DEX={id,j,base:planVol(planDays(),P().weeklyTarget||4)};openSheet(sheetDeckEx,{noFocus:true,onClose:()=>{DEX=null;}});}
function sheetDeckEx(){if(!DEX)return null;const pd=planDay(DEX.id),e=pd&&pd.ex[DEX.j];if(!e)return null;const o=swapOptions(e.name);
  return {title:esc(e.name),body:`<div class="lab">Sets on ${esc(pd.name)} day</div>
    <div class="dex-sets"><button class="iconbtn" onclick="deckExSets(-1)" aria-label="One set fewer">${ic('minus')}</button><b>${e.sets}</b><button class="iconbtn" onclick="deckExSets(1)" aria-label="One set more">${ic('plus')}</button></div>
    ${deckVol(e)}
    <div class="lab" style="margin-top:18px">Reps</div>${repChips(e,'deckExReps(')}
    <div class="lab" style="margin-top:18px">Swap for</div><div class="list">${o.options.length?o.options.map(x=>`<button class="li" onclick="deckExSwap(${JSON.stringify(x.name).replace(/"/g,'&quot;')})"><span class="lt"><b>${esc(x.name)}</b><span>${x.mine?plural(x.count,'session')+' logged':'Works '+muscleName(o.muscle).toLowerCase()+' too'}</span></span>${ic('swap','chev')}</button>`).join(''):'<p class="muted small">No swaps known for this one yet.</p>'}</div>
    <button class="btn ghost block hold" style="margin-top:14px;color:var(--red)" data-hold="deckExRemove()" aria-label="Hold to remove from ${esc(pd.name)}">${ic('trash')} Hold to remove from ${esc(pd.name)}</button>`,foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`};}
function deckVol(e){const now=planVol(planDays(),P().weeklyTarget||4),ms=Object.entries(muscleOf(e.name)||{}).filter(x=>setShare(x[1])).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,2);return ms.length?`<div style="margin-top:14px">${ms.map(m=>volBar(m,now[m],DEX.base[m],volLo(),+D.plan.hi||20,'sets a week')).join('')}</div>`:'';}
function deckExSets(n){const e=planDay(DEX.id).ex[DEX.j];e.sets=Math.max(1,Math.min(8,(+e.sets||1)+n));save();refresh();}
function deckExReps(lo,hi){setReps(planDay(DEX.id).ex[DEX.j],lo,hi);save();refresh();}
function deckExSwap(name){const pd=planDay(DEX.id),e=pd.ex[DEX.j],old=e.name;if(pd.ex.some(x=>x.name===name))return;e.name=name;save();closeSheet();toast('Swapped',`${old} → ${name} on ${pd.name}`);}
function deckExRemove(){const pd=planDay(DEX.id);if(!pd)return;snapUndo('Exercise');pd.ex.splice(DEX.j,1);save();closeSheet();}
/* the old "What are you training?" sheet is gone: the deck on Train does that job */
function openSessionPicker(){const w=D.workouts[cur];if(w&&!isTrainingType(w.type)){delete D.workouts[cur];save();}DECK_I.train=0;T('train');}

/* ---------- Today: deck, or the session in progress / done ---------- */
function todayNudges(){return deloadCard()+backupNudge()+catchUpCard();}
/* ---------- the week, habit style ---------- */
function heroCard(){
  const ws=weekStart(cur),n=weekSessions(ws),t=weekTarget(ws),tdy=todayStr(),streak=weekStreak();
  const days=weekDays(ws).map((d,i)=>{const w=D.workouts[d],tr=dayTrained(d),off=!tr&&(dayOff(d)||(w&&w.type==='rest'));
    const c=tr?(w&&isTrainingType(w.type)&&planDay(w.type)?typeCol(w.type):'var(--papaya)'):'';
    return `<span class="wd${tr?' tr':''}${off?' rs':''}${d===tdy?' td':''}${d>tdy?' fut':''}" style="${c?'--c:'+c:''}" aria-label="${DAYS[new Date(d+'T00:00:00').getDay()]}${tr?', trained':off?', rest':''}">${'MTWTFSS'[i]}</span>`;}).join('');
  const R=19,C=2*Math.PI*R,p=t?Math.min(1,n/t):0;
  return `<section class="wkt" aria-label="This week">
    <div class="wk-row"><div class="wk-days">${days}</div>
      <button class="wk-ring" onclick="openWeekSettings()" aria-label="${n} of ${t} training days this week. Change target"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="${R}" fill="none" stroke="var(--card3)" stroke-width="5"/><circle cx="23" cy="23" r="${R}" fill="none" stroke="${n>=t&&t?'var(--green)':'var(--papaya)'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C*p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 23 23)"/></svg>
        <span><b>${t===0?'Week off':`${n} of ${t}`}</b>${t===0?'':'this week'}</span></button></div>
    <div class="wk-sub">${ic('body')}<span>${esc(freshLine(cur))}</span></div>${streak>1?`<div class="wk-streak">${streak}-week streak</div>`:''}</section>`;}

/* ---------- What's left: a checklist, not a scrolling row of chips ---------- */
let LEFT_SEEN=new Map();
function leftToday(){if(cur!==todayStr()||!LOADED)return '';
  const LK={Workout:'train',Food:'food',Study:'study',Journal:'journal',Reading:'reading',Steps:'steps',Creatine:'creatine'},l=ltItems().filter(x=>x[2]!=='Workout'&&homeOn(LK[x[2]]||x[2]));
  const now=new Map(l.map(x=>[x[2],x])),gone=[...LEFT_SEEN.keys()].filter(k=>!now.has(k)).map(k=>LEFT_SEEN.get(k));LEFT_SEEN=now;
  if(!l.length&&!gone.length)return `<div class="lt-all" id="lefttoday" role="status">${ic('check')} All done</div>`;
  const row=([i,c,t,fn],g)=>`<div class="lt-row${g?' gone':''}" data-k="lt-${t}${g?'-g':''}" style="--c:${c}"><button class="lt-chk" onclick="leftTick(this,'${t}')" aria-label="${g?t+' done':'Log '+t}">${ic('check')}</button>
    <button class="lt-main" onclick="${fn}"><span>${t}</span>${ic('right','chev')}</button></div>`;
  return `<section class="lt" id="lefttoday" aria-label="What's left today"><div class="st">What's left<em>${l.length?l.length+' left':'All done'}</em></div>${l.map(x=>row(x,false)).join('')}${gone.map(x=>row(x,true)).join('')}</section>`;}
function leftTick(btn,t){const it=LEFT_SEEN.get(t);if(!it)return;const r=btn.closest('.lt-row');
  if(t==='Creatine'){if(r)r.classList.add('ticking');setTimeout(()=>quickTick(),REDUCED?0:380);return;}
  new Function(it[3])();}

/* ---------- round log tiles: tap for details, press and hold to log your usual ---------- */
function median(a){if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];}
function recentVals(get,n){const out=[];for(let i=1;i<=60&&out.length<n;i++){const v=get(shift(todayStr(),-i));if(v!=null&&!isNaN(v)&&v>0)out.push(+v);}return out;}
function usualFor(k){
  if(k==='sleep'){const m=median(recentVals(d=>allSleep()[d],14));return m!=null?Math.round(m*4)/4:null;}
  if(k==='steps'){const m=median(recentVals(d=>allSteps()[d],14));return m!=null?Math.round(m/100)*100:null;}
  if(k==='food'){const ds=[];for(let i=1;i<=30&&ds.length<7;i++){const n=(D.nutrition||{})[shift(todayStr(),-i)];if(n&&(n.cal||n.protein))ds.push(n);}
    if(!ds.length)return null;const a=key=>Math.round(ds.reduce((s,n)=>s+(+n[key]||0),0)/ds.length);return {cal:a('cal'),protein:a('protein'),carb:a('carb'),fat:a('fat')};}
  if(k==='study'){for(let i=1;i<=30;i++){const l=(D.study||{})[shift(todayStr(),-i)]||[];const x=l.slice().reverse().find(y=>modOf(y));if(x)return modOf(x);}return null;}
  if(k==='creatine')return true;
  return null;}
function quickLog(k){const u=usualFor(k);if(u==null)return false;
  if(k==='creatine'){quickTick();return true;}
  bkSnap(({sleep:'Sleep',food:'Food',steps:'Steps',study:'Study'})[k]+' logged');
  if(k==='sleep'){D.sleepLog=D.sleepLog||{};D.sleepLog[cur]=u;}
  else if(k==='steps')D.steps[cur]=u;
  else if(k==='food'){const n=D.nutrition[cur]=D.nutrition[cur]||{};['cal','protein','carb','fat'].forEach(x=>{if(u[x])n[x]=u[x];});}
  else if(k==='study'){(D.study[cur]=D.study[cur]||[]).push({subject:u.name,mod:u.id,minutes:30,notes:''});}
  if(!P().holdSeen)D.prefs=Object.assign({},D.prefs||{},{holdSeen:1});
  save();refresh();
  const what={sleep:fmtH(u)+', your usual',steps:(+u).toLocaleString('en-GB')+' steps, your usual',food:'Your usual day: '+u.cal+' kcal, '+u.protein+' g protein',study:'30 min of '+(u.name||'study')}[k];
  toast('Logged',what+'. Tap the circle to change it.');return true;}
let HOLD=null;
function tileDown(e,k){if(e.button>0)return;const b=e.currentTarget,q=QUICK.find(x=>x.k===k);if(!q||q.val()||!['sleep','steps','food','study','creatine'].includes(k)||usualFor(k)==null)return;
  clearTimeout(HOLD&&HOLD.t);b.classList.add('holding');
  const end=()=>{b.classList.remove('holding');if(HOLD&&!HOLD.fired)clearTimeout(HOLD.t);['pointerup','pointerleave','pointercancel'].forEach(x=>b.removeEventListener(x,end));};
  HOLD={k,fired:false,t:setTimeout(()=>{HOLD.fired=true;b.classList.remove('holding');b.classList.add('flood');try{navigator.vibrate&&navigator.vibrate(20);}catch(_){}setTimeout(()=>quickLog(k),REDUCED?0:180);},560)};
  ['pointerup','pointerleave','pointercancel'].forEach(x=>b.addEventListener(x,end));}
function tileTap(k){if(HOLD&&HOLD.fired&&HOLD.k===k){HOLD=null;return;}HOLD=null;if(k==='creatine'){quickTick();return;}openLog(k);}
function tileRing(p,done){const R=33,C=2*Math.PI*R,f=done?1:Math.max(0,Math.min(1,p||0));
  return `<svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" fill="none" class="tr-track" stroke-width="3"/>${f>0?`<circle cx="38" cy="38" r="${R}" fill="none" class="tr-arc" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/>`:''}</svg>`;}
function quickGrid(){const ql=quickList();
  return `<div class="rt">${ql.map(q=>{const v=q.val(),p=q.pct?q.pct():null;
    return `<button class="rtile${v?' done':''}" style="--c:${q.c}" data-k="rt-${q.k}" onpointerdown="tileDown(event,'${q.k}')" onclick="tileTap('${q.k}')" oncontextmenu="return false" aria-label="${q.l}${v?': '+esc(v):', not logged. Hold to log your usual'}">
      <span class="rc">${tileRing(p,!!v)}<span class="ri">${ic(v?q.i:q.i)}</span>${v?`<span class="rx">${ic('check')}</span>`:''}</span><span class="rl">${q.l}</span><span class="rv">${v?esc(v):'&nbsp;'}</span></button>`;}).join('')}
    <button class="rtile more" style="--c:var(--tx2)" onclick="openLogMore()" aria-label="Log something else"><span class="rc"><span class="ri">${ic('plus')}</span></span><span class="rl">More</span><span class="rv">&nbsp;</span></button></div>
    ${P().holdSeen?'':`<p class="rt-hint">Hold a circle to log your usual. Tap it for the details.</p>`}`;}

/* one-off layout move for T2.1: the deck goes first on Today, and the Books tile is on for people with books */
function t21Migrate(){if(!D||(D.prefs||{}).t21)return false;const h=(D.prefs||{}).home;
  if(h&&typeof h==='object'){const c=(Array.isArray(h.c)?h.c:[]).filter(k=>k!=='train'&&k!=='ready');c.unshift('train','ready');const off=Object.assign({},h.off||{});if((D.shelf||[]).length)delete off.reading;
    D.prefs=Object.assign({},D.prefs,{home:{c,t:h.t,off}});}
  D.prefs=Object.assign({},D.prefs||{},{t21:1});return true;}

/* ==== 21-progress-tabs.js ==== */
/* =====================================================================
   T2.3 Progress: four tabs, a drawn muscle map, study, tips.
   ===================================================================== */
const HEAT=[[0,[60,130,232]],[.35,[47,180,87]],[.65,[242,194,48]],[1,[224,56,75]]];
function heatAt(t){t=Math.max(0,Math.min(1,t));for(let i=1;i<HEAT.length;i++){if(t<=HEAT[i][0]){const [a,ca]=HEAT[i-1],[b,cb]=HEAT[i],f=(t-a)/((b-a)||1);return 'rgb('+ca.map((v,k)=>Math.round(v+(cb[k]-v)*f)).join(',')+')';}}return 'rgb(255,61,110)';}
let MMODE='week',MSIDE='front',M_ALL=false;
const BIG_M=new Set(['chest','back','lats','quads','hamstrings','glutes']);
/* recovery: how far each muscle is back to fresh, 0 = just trained, 1 = fresh. Bigger muscles take longer. */
function muscleFresh(k){const l=muscleLastOn(k,todayStr());if(!l)return 1;const days=daysBetween(l,todayStr()),need=BIG_M.has(k)?3:2;return Math.max(0,Math.min(1,days/need));}
function mapVals(){if(MMODE==='rec'){const o={};MUSCLES.forEach(m=>o[m.k]=muscleFresh(m.k));return o;}return muscleSetsAt(todayStr(),7);}
function mapColour(k,v){if(MMODE==='rec')return heatAt(1-v);return v>0?heatAt(Math.min(1,v/20)):null;}
function mapPick(k){MAP_SEL=MAP_SEL===k?null:k;refresh();}
function mapSide(s){MSIDE=s||(MSIDE==='front'?'back':'front');const f=document.getElementById('mflip');if(f){f.classList.toggle('back',MSIDE==='back');document.querySelectorAll('.mside button').forEach(b=>b.classList.toggle('on',b.dataset.s===MSIDE));}}
function bodyMapCard(){
  const vals=mapVals(),wk=muscleSetsAt(todayStr(),7),tot=MUSCLES.reduce((a,m)=>a+(wk[m.k]||0),0),anim=ANIM;
  const sel=MAP_SEL?(()=>{const k=MAP_SEL,l=muscleLastOn(k,todayStr()),top=muscleTop(k,todayStr(),7)[0],f=muscleFresh(k);
    return `<div class="minfo"><b>${muscleName(k)}</b><span>${fmtSets(wk[k]||0)} sets this week</span><span>${l?'Last trained '+(daysBetween(l,todayStr())===0?'today':daysBetween(l,todayStr())===1?'yesterday':nice(l).a):'Not trained yet'}</span>${top?`<span>Top exercise: ${esc(top)}</span>`:''}${MMODE==='rec'?`<span>${f>=1?'Fresh':'About '+Math.round(f*100)+'% recovered'}</span>`:''}</div>`;})():'';
  const trained=MUSCLES.map(m=>({...m,s:wk[m.k]||0})).filter(m=>m.s>0).sort((a,b)=>b.s-a.s),un=MUSCLES.filter(m=>!(wk[m.k]>0));
  const list=MMODE==='rec'
    ?MUSCLES.map(m=>({...m,f:muscleFresh(m.k)})).filter(m=>m.f<1).sort((a,b)=>a.f-b.f).map(m=>`<button class="mrow2" onclick="mapPick('${m.k}')"><span class="mn">${m.n}</span><span class="mb2"><i style="width:${Math.round(m.f*100)}%;background:${heatAt(1-m.f)}"></i></span><span class="mv">${Math.round(m.f*100)}%</span></button>`).join('')||'<p class="mquiet">Every muscle is fresh.</p>'
    :tot<3?`<p class="mquiet">${tot?`Only ${fmtSets(tot)} sets in the last 7 days.`:'Nothing trained in the last 7 days.'} The map fills in as you log.</p>`
    :trained.map(m=>`<button class="mrow2${MAP_SEL===m.k?' sel':''}" onclick="mapPick('${m.k}')"><span class="mn">${m.n}</span><span class="mb2"><i style="width:${Math.min(100,m.s/20*100).toFixed(0)}%;background:${heatAt(Math.min(1,m.s/20))}"></i></span><span class="mv">${fmtSets(m.s)}</span></button>`).join('')
      +(un.length?`<button class="mun" onclick="M_ALL=!M_ALL;refresh()">${M_ALL?un.map(m=>`<span>${m.n} · 0</span>`).join(''):`Not trained: ${un.map(m=>m.n.toLowerCase()).join(', ')}`}</button>`:'');
  return `<div class="mtop"><div class="seg2" role="tablist"><button class="${MMODE==='week'?'on':''}" onclick="MMODE='week';refresh()">This week</button><button class="${MMODE==='rec'?'on':''}" onclick="MMODE='rec';refresh()">Recovery</button></div>
      <div class="mside"><button data-s="front" class="${MSIDE==='front'?'on':''}" onclick="mapSide('front')">Front</button><button data-s="back" class="${MSIDE==='back'?'on':''}" onclick="mapSide('back')">Back</button></div></div>
    <div class="mstage" id="mstage"><div class="mflip${MSIDE==='back'?' back':''}" id="mflip"><div class="mface">${bodySvg('front',vals,anim)}</div><div class="mface mb">${bodySvg('back',vals,anim)}</div></div></div>
    <div class="mkey"><span>${MMODE==='rec'?'Just trained':'0'}</span><i style="background:linear-gradient(90deg,${MMODE==='rec'?[1,.75,.5,.25,0].map(heatAt).join(','):[0,.25,.5,.75,1].map(heatAt).join(',')})"></i><span>${MMODE==='rec'?'Fresh':'20+ sets'}</span></div>
    ${sel}<div class="mlist2">${list}</div>`;}
/* swipe the body to turn it round */
(function(){let s=null;document.addEventListener('pointerdown',e=>{const st=e.target.closest&&e.target.closest('#mstage');if(!st)return;s={x:e.clientX,y:e.clientY,t:Date.now()};},{passive:true});
  document.addEventListener('pointerup',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;s=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.4){mapSide();MAP_SWIPED=Date.now();}},{passive:true});
  document.addEventListener('click',e=>{if(Date.now()-MAP_SWIPED<350&&e.target.closest&&e.target.closest('#mstage')){e.stopPropagation();e.preventDefault();}},true);})();
let MAP_SWIPED=0;

/* ---------- study: tap a module to start its timer ---------- */
function modDeadline(m){const up=deadlinesUp();return up.find(x=>x.mod===m.id)||up.find(x=>!x.mod&&bkNorm(x.title).includes(bkNorm(m.name)))||null;}
function dlIn(x){const n=daysBetween(todayStr(),x.date);return n===0?'today':n===1?'tomorrow':'in '+n+' days';}
function studyCard(){const ws=weekStart(todayStr()),tot=studyWeekMin(ws),tt=studyWeekTarget(),ms=mods();
  const head=`<div class="st">Study this week<button class="lnk" onclick="openStudy()">All modules</button></div>`;
  if(!tot){const near=ms.map(m=>({m,d:modDeadline(m)})).filter(x=>x.d).sort((a,b)=>a.d.date.localeCompare(b.d.date))[0],m=near?near.m:ms[0];
    return `${head}<div class="sline" style="--c:${m?m.c:'var(--teal)'}"><span>${near?`Nothing studied yet this week. <b>${esc(m.name)}</b> is due ${dlIn(near.d)}.`:'Nothing studied yet this week.'}</span>${m?`<button class="btn sm" onclick="focusStart('${m.id}')">${ic('play')} ${esc(m.name)}</button>`:''}</div>`;}
  return `${head}<div class="sweek"><b>${hm(tot)}</b>${tt?`<span>of ${hm(tt)}</span>`:''}</div>
    <div class="smods">${ms.map(m=>{const wm=studyWeekMin(ws,m.id),pct=m.target?Math.min(100,wm/m.target*100):0,d=modDeadline(m),run=D.focus&&D.focus.mod===m.id&&D.focus.run;
      return `<button class="smod${run?' run':''}" style="--c:${m.c}" onclick="focusStart('${m.id}')" aria-label="Start the ${esc(m.name)} timer"><span class="smt"><b>${esc(m.name)}</b>${d?`<em>${esc(dlIn(d))}</em>`:''}<span>${run?'Timing…':hm(wm)+(m.target?' of '+hm(m.target):'')}</span></span><span class="smb"><i style="width:${pct.toFixed(0)}%"></i></span></button>`;}).join('')}</div>`;}

/* ---------- Worth knowing: each tip has one action; swipe one away for a week ---------- */
let TIPS_MORE=false;
function tipHidden(k){const h=((D.prefs||{}).tipHide||{})[k];return !!(h&&daysBetween(h,todayStr())<7);}
function hideTip(k){const h=Object.assign({},(D.prefs||{}).tipHide||{});h[k]=todayStr();D.prefs=Object.assign({},D.prefs||{},{tipHide:h});quietSave();refresh();toast('Hidden for a week','It comes back if it still applies.');}
function planSpot(name){for(const p of planDays()){const j=p.ex.findIndex(e=>e.name===name);if(j>-1)return [p.id,j];}return null;}
function _topInsights(){
  const out=[],st=stalledExercises(),dl=deloadFlag(),sc=skipStats(),fc=mainLifts().map(n=>forecast(n)).filter(Boolean);
  const up=fc.filter(f=>f.date).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(up)out.push({k:'up:'+up.name,i:'progress',c:'var(--green)',t:`<b>${esc(up.name)}</b> is trending up ${kg(up.slopeWeek)} ${U()} a week (est. 1-rep max). On this pace you reach <b>${kg(up.next)} ${U()}</b> around ${partOfMonth(up.date)}.`,a:['See the lift',`LIFT_SEL=${JSON.stringify(up.name).replace(/"/g,'&quot;')};setPTab('lifts')`]});
  const last=lastSessionBefore(shift(todayStr(),1)),idle=last?daysBetween(last,todayStr()):null;
  if(idle!=null&&idle>=14)out.push({k:'idle',i:'timer',c:'var(--yellow)',t:`No sessions for ${Math.round(idle/7)} weeks. Targets start at 90% when you're back, so the first week feels good.`,a:['Start a session',"T('train')"]});
  if(dl)out.push({k:'dl:'+dl.type,i:'alert',c:'var(--yellow)',t:`Your ${esc(tLabel(dl.type))} sessions have dropped three times running. A lighter week could help.`,a:['Lighter week',`setDeload('${weekStart(todayStr())}',true)`]});
  if(st.length){const sp=planSpot(st[0].name);out.push({k:'st:'+st[0].name,i:'pause',c:'var(--blue)',t:`Stuck at the same weight for 3 sessions: <b>${st.slice(0,3).map(x=>esc(x.name)).join(', ')}</b>. Try adding a rep before more weight, or swap the exercise for a few weeks.`,a:['Swap exercise',sp?`openDeckEx('${sp[0]}',${sp[1]})`:"T('train')"]});}
  const tags=Object.entries(sc.tags).filter(([k])=>k!=='Untagged').sort((a,b)=>b[1]-a[1]);if(tags.length&&tags[0][1]>=3)out.push({k:'skip',i:'skip',c:'var(--red)',t:`Most common reason for skipping: <b>${esc(tags[0][0])}</b> (${tags[0][1]} times).`,a:['See skips',"S_F='skip';openSearch()"]});
  const ml=mealTiming();if(ml&&ml.pctLate>=40)out.push({k:'meal',i:'food',c:'var(--pink)',t:`${ml.pctLate}% of logged days had a meal after 8pm.`,a:['Open food',"openLog('food')"]});
  const dups=possibleDupExercises();if(dups.length)out.push({k:'dup',i:'info',c:'var(--tx2)',t:`Some exercise names look alike (e.g. "${esc(dups[0].a)}" and "${esc(dups[0].b)}"), which splits their history. Use one name for both.`,a:['Find them',`SEARCH_Q=${JSON.stringify(dups[0].a).replace(/"/g,'&quot;')};openSearch()`]});
  return out.filter(x=>!tipHidden(x.k));}
function tipsHTML(){const all=topInsights(),list=TIPS_MORE?all:all.slice(0,3);
  if(!all.length)return `<p class="mquiet">Nothing to flag right now. Tips show up as patterns appear.</p>`;
  return `<div class="tips">${list.map(x=>`<div class="tip" data-k="tip-${esc(x.k)}" data-tip="${esc(x.k)}" style="--c:${x.c}"><span class="tip-ic">${ic(x.i)}</span><div class="tip-b"><p>${x.t}</p>${x.a?`<button class="tip-a" onclick="${x.a[1]}">${x.a[0]} ${ic('right')}</button>`:''}</div></div>`).join('')}</div>
    ${all.length>3?`<button class="tip-more" onclick="TIPS_MORE=!TIPS_MORE;refresh()">${TIPS_MORE?'Show fewer':'More ('+(all.length-3)+')'}</button>`:''}`;}
(function(){let s=null;
  document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('.tip');if(!t||e.target.closest('button'))return;s={t,x:e.clientX,y:e.clientY,on:false};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(!s.on){if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;s.on=true;}
    s.dx=Math.min(0,dx);s.t.style.transform=`translateX(${s.dx}px)`;s.t.style.opacity=String(Math.max(.2,1+s.dx/220));},{passive:true});
  const end=()=>{if(!s)return;const {t,dx,on}=s;s=null;if(on&&dx<-90){t.style.transform='translateX(-110%)';t.style.opacity='0';setTimeout(()=>hideTip(t.dataset.tip),180);}else{t.style.transform='';t.style.opacity='';}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);})();
function vOverview(){
  const ws=REVIEW_WS||weekStart(todayStr());
  return `<div class="st">Your week<span class="row" style="gap:0"><button class="iconbtn flat" onclick="REVIEW_WS=shift('${ws}',-7);refresh()" aria-label="Previous week">${ic('left')}</button>
      <button class="iconbtn flat" ${ws>=weekStart(todayStr())?'disabled style="opacity:.35"':''} onclick="REVIEW_WS=shift('${ws}',7);refresh()" aria-label="Next week">${ic('right')}</button></span></div>
    ${reviewCard(ws,true)}
    <div class="st">Muscles</div>${bodyMapCard()}
    ${studyCard()}
    <div class="st">Worth knowing</div>${tipsHTML()}
    <button class="btn block ghost" style="margin-top:8px" onclick="openAllInsights()">${ic('progress')} All stats and patterns</button>`;}

/* ---------- Lifts: PB cards, ranks ---------- */
const RANKS=[{l:'Beginner',c:'#9A9A94'},{l:'Novice',c:'#2FB457'},{l:'Intermediate',c:'#3C82E8'},{l:'Advanced',c:'#F2C230'},{l:'Elite',c:'#E0384B'}];
function rankIdx(label){return Math.max(0,RANKS.findIndex(r=>r.l===label));}
function rankBadge(i,size,grey){const r=RANKS[i]||RANKS[0],s=size||40,c=grey?'#38383C':r.c;
  const chev=Array.from({length:i+1},(_,k)=>`<path d="M14 ${31-k*5}l6-4 6 4" fill="none" stroke="${grey?'#7E7E79':'#0D0D0E'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg class="rbadge" width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l15 7v11c0 9-6.5 15.5-15 18C11.5 35.5 5 29 5 20V9z" fill="${c}"/>${chev}</svg>`;}
let RANK_ALL=false;


/* full-screen badge when a set in a session moves you up a rank */


function showLevelUp(name,i,w){const r=RANKS[i],el=document.createElement('div');el.className='lvup';el.setAttribute('role','dialog');el.setAttribute('aria-label','New rank');
  el.innerHTML=`<div class="lvup-in" style="--c:${r.c}">${rankBadge(i,132)}<div class="lvup-k">New rank</div><h2>${r.l}</h2><p>${esc(name)}</p>${w?`<div class="lvup-bar">${loadVisual(name,w,{w:300,h:100,anim:true})}</div>`:''}<button class="btn pri big" onclick="this.closest('.lvup').remove()">Nice</button></div>`;
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('in'));try{burst();}catch(e){}}
/* PB cards: same look, with a small history line, honest rep wording and a useful back */
function flipPB(el){el.classList.toggle('flipped');if(!P().flipSeen){D.prefs=Object.assign({},D.prefs||{},{flipSeen:1});quietSave();}}
function openLiftHistory(name){LIFT_SEL=name;PTAB='lifts';T('progress');setTimeout(()=>{const el=document.getElementById('liftSel');if(el)el.scrollIntoView({behavior:'smooth',block:'center'});},120);}
function holoCard(c,i){
  const r=+c.best.reps||0,e1=r>1?Math.round(c.best.top*(1+r/30)*2)/2:null,isNew=daysBetween(c.best.d,todayStr())<=14;
  const gain=Math.round((c.best.top-c.first.top)*10)/10,last=c.arr.slice(-12),mx=Math.max(...last.map(x=>x.top)),mn=Math.min(...last.map(x=>x.top));
  const pts=last.map((x,k)=>`${(k/(Math.max(1,last.length-1))*100).toFixed(1)},${(34-((x.top-mn)/((mx-mn)||1))*30).toFixed(1)}`).join(' ');
  const rk=strengthRank(c.name),ri=rk&&rk.started?rankIdx(rk.level):-1,mon=d=>MON[+d.slice(5,7)-1]+' '+d.slice(0,4),nm=JSON.stringify(c.name).replace(/"/g,'&quot;');
  const five=c.arr.slice(-5).reverse();
  return `<div class="holo${isNew?' is-new':''}" data-i="${i}" role="button" tabindex="0" aria-label="${esc(c.name)} personal best ${kg(c.best.top)} ${U()}. Tap for details." onclick="openPBView(${i})" onkeydown="if(event.key==='Enter'){openPBView(${i});}"><div class="holo-tilt"><div class="holo-in">
    <div class="holo-face holo-front"><div class="holo-foil"></div><div class="holo-glare"></div>
      <div class="hf-top"><span><span class="holo-tag">${isNew?'New PB':'PB'}</span><span class="hf-type">Heaviest weight</span></span>${ri>=0?`<span class="hf-rank" title="${RANKS[ri].l}">${rankBadge(ri,24)}</span>`:''}<span class="hf-date">${nice(c.best.d).a} ${c.best.d.slice(0,4)}</span></div>
      <div class="holo-ex">${esc(c.name)}</div>
      <div class="holo-num">${kg(c.best.top)}<small>${U()}</small></div>
      <div class="holo-meta">${r===1?'1 rep':r>1?`${r} reps · est. max ${kg(e1)}${U()}`:'Reps not logged'}</div>
      ${rvTag(c.name)}<div class="hf-foot"><span>${c.n} sessions</span><span>${gain>0?'+'+kg(gain)+U():'Holding'} since ${mon(c.first.d)}</span></div>
    </div>
    </div></div></div>`;}
function vLifts(){
  const cards=pbCards(),exc=exerciseCounts(),allNames=Object.keys(exc).sort((a,b)=>exc[b]-exc[a]);
  if(!LIFT_SEL||!allNames.includes(LIFT_SEL))LIFT_SEL=allNames[0]||'';
  return `${cards.length?`<div class="st">Personal bests${prwBtn()}</div><div class="pbrow" id="pbrow">${cards.map((c,i)=>holoCard(c,i)).join('')}</div>`:''}
    ${focusLifts().length?`<div class="st">Focus lifts<button class="lnk" onclick="openRankInfo()">How ranks work</button></div>${focusLifts().map(n=>focusRow(n,false)).join('')}<p class="mquiet small">Star up to 3 lifts. Tap a star to remove one.</p>`
      :`<div class="st">Closest to levelling up<button class="lnk" onclick="openRankInfo()">How ranks work</button></div><p class="mquiet small">Tap ☆ on a lift to make it a focus lift.</p>`}${ranksHTML(focusLifts().length>0)}<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px"><button class="btn" onclick="openChallenge()">${ic('share')} Challenge a mate</button><button class="btn" onclick="openCalc()">${ic('target')} 1RM calculator</button></div>
    <div class="st">Lift chart</div>
    <div><div class="lsel"><label class="sr-only" for="liftSel">Exercise</label><select id="liftSel" class="inp" onchange="LIFT_SEL=this.value;refresh()">${allNames.map(n=>`<option ${n===LIFT_SEL?'selected':''}>${esc(n)}</option>`).join('')}</select>${LIFT_SEL?starBtn(LIFT_SEL):''}</div>
      <div style="margin-top:12px">${chartBox('ce')}</div><div class="muted small" id="liftNote"></div></div>
    ${liftGoalCard()}`;}

/* ---------- Body: food as one stacked chart ---------- */
let NUT_N=7,NUT_ISO=null,NUT_SEL=null;
const MAC=[['protein','Protein','var(--pink)',4],['carb','Carbs','var(--blue)',4],['fat','Fat','var(--yellow)',9]];
function nutDays(n){const t=todayStr(),out=[];for(let i=n-1;i>=0;i--){const d=shift(t,-i),v=(D.nutrition||{})[d];out.push({d,v:v&&(v.cal||v.protein||v.carb||v.fat)?v:null});}return out;}
function macroRing(p,c){const R=26,C=2*Math.PI*R,f=Math.max(0,Math.min(1,p||0));return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" fill="none" stroke="color-mix(in srgb,${c} 22%,transparent)" stroke-width="6"/><circle cx="32" cy="32" r="${R}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`;}
function nutCal(v){return v?(+v.cal||Math.round((+v.protein||0)*4+(+v.carb||0)*4+(+v.fat||0)*9)):0;}
function foodBuckets(){const nu=D.nutrition||{},ok=v=>v&&(v.cal||v.protein||v.carb||v.fat);const {w,b}=brBuckets('food',d=>ok(nu[d])?nu[d]:null);
  return {w,days:b.map(x=>{if(!x.vals.length)return {d:x.start,v:null,b:x};const a=k=>x.vals.reduce((s0,v)=>s0+(+v[k]||0),0)/x.vals.length;return {d:x.start,v:{cal:Math.round(x.vals.reduce((s0,v)=>s0+nutCal(v),0)/x.vals.length),protein:a('protein'),carb:a('carb'),fat:a('fat')},b:x};}),
    logged:b.flatMap(x=>x.vals)};}
function foodBlock(){const g=D.macroGoals||{},FB=foodBuckets(),days=FB.days,wk=FB.logged.map(v=>({v})),avg=k=>wk.length?Math.round(wk.reduce((a,x)=>a+(k==='cal'?nutCal(x.v):(+x.v[k]||0)),0)/wk.length):null;
  const tops=[['cal','Calories','var(--papaya)','kcal'],['protein','Protein','var(--pink)','g'],['carb','Carbs','var(--blue)','g'],['fat','Fat','var(--yellow)','g']].map(([k,l,c,u])=>{const a=avg(k);
    return `<div class="nt"><div class="nt-r">${macroRing(a!=null&&g[k]?a/g[k]:0,c)}<b>${a!=null?a.toLocaleString('en-GB'):'—'}</b></div><span>${l}${g[k]?` <em>/ ${(+g[k]).toLocaleString('en-GB')}${u==='g'?'g':''}</em>`:''}</span></div>`;}).join('');
  if(!days.some(x=>x.v)&&!wk.length)return `<div class="st">Food</div>${brCtl('food')}<p class="mquiet">No food logged in this range. <button class="lnk" onclick="openLog('food')">Log today</button></p>`;
  /* chart: kcal per macro stacked, or grams of one macro */
  const W=340,H=170,B=22,T=10,n=days.length,step=W/n,bw=Math.max(3,Math.min(26,step*.66));
  const iso=NUT_ISO?MAC.find(m=>m[0]===NUT_ISO):null,val=x=>iso?(+x.v[iso[0]]||0):nutCal(x.v),tgt=iso?(+g[iso[0]]||0):(+g.cal||0);
  const mx=Math.max(tgt*1.1,...days.filter(x=>x.v).map(val),1),y=v=>H-B-(v/mx)*(H-B-T);
  const bars=days.map((x,i)=>{const cx=i*step+step/2,X=(cx-bw/2).toFixed(1),sel=NUT_SEL===x.d;
    if(!x.v)return `<rect x="${X}" y="${T}" width="${bw.toFixed(1)}" height="${H-B-T}" rx="${Math.min(6,bw/2)}" class="nslot" onclick="NUT_SEL=null;refresh()"/>`;
    let segs='';if(iso){segs=`<rect x="${X}" y="${y(val(x)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-y(val(x))).toFixed(1)}" rx="3" fill="${iso[2]}"/>`;}
    else{/* the bar's height is the day's calories; the macros split it in proportion to their own calories */
      const mk=MAC.reduce((a,[k,,,kc])=>a+(+x.v[k]||0)*kc,0),tot=nutCal(x.v),sc=mk?tot/mk:0;let acc=0;
      if(!mk)segs=`<rect x="${X}" y="${y(tot).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-y(tot)).toFixed(1)}" rx="3" fill="#7E7E79"/>`;
      else MAC.forEach(([k,,c,kc])=>{const v=(+x.v[k]||0)*kc*sc;if(!v)return;const y0=y(acc+v),y1=y(acc);segs+=`<rect x="${X}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,y1-y0).toFixed(1)}" fill="${c}"/>`;acc+=v;});}
    return `<g class="nbar${sel?' sel':''}" onclick="NUT_SEL=NUT_SEL==='${x.d}'?null:'${x.d}';refresh()">${segs}<rect x="${(cx-step/2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent"/></g>`;}).join('');
  const labs=days.map((x,i)=>{const every=n>16?Math.ceil(n/8):1;return i%every===0||i===n-1?`<text x="${(i*step+step/2).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="#7E7E79">${brLab(FB.w,x.b)}</text>`:'';}).join('');
  const line=tgt?`<line x1="0" x2="${W}" y1="${y(tgt).toFixed(1)}" y2="${y(tgt).toFixed(1)}" stroke="#ECECE7" stroke-width="1.3" stroke-dasharray="3 4" opacity=".7"/><text x="${W-2}" y="${(y(tgt)-4).toFixed(1)}" text-anchor="end" font-size="10" fill="#B4B4AE">${iso?tgt+' g target':tgt.toLocaleString('en-GB')+' kcal target'}</text>`:'';
  const sd=NUT_SEL&&days.find(x=>x.d===NUT_SEL&&x.v);
  return `<div class="st">Food</div>${brCtl('food')}
    <div class="ntop">${tops}</div><p class="ncap">Daily averages over the ${plural(wk.length,'day')} you logged in this range.</p>
    <div class="nleg">${MAC.map(([k,l,c])=>`<button class="${NUT_ISO===k?'on':''}" style="--c:${c}" onclick="NUT_ISO=NUT_ISO==='${k}'?null:'${k}';refresh()" aria-pressed="${NUT_ISO===k}"><i></i>${l}</button>`).join('')}${NUT_ISO?`<button onclick="NUT_ISO=null;refresh()">All</button>`:''}</div>
    <div data-br="food"><svg class="nchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${iso?iso[1]+' in grams':'Calories split by protein, carbs and fat'}">${line}${bars}${labs}</svg></div>
    <div class="nday">${sd?`<b>${FB.w.gran==='day'?dayShort(sd.d):(FB.w.gran==='week'?'Week of '+nice(sd.d).a:MONF[+sd.d.slice(5,7)-1])+' (average)'}</b> ${nutCal(sd.v).toLocaleString('en-GB')} kcal · ${MAC.map(([k,l])=>`${l.toLowerCase()} ${Math.round(+sd.v[k]||0)} g`).join(' · ')}`:`<span>Tap a day for its numbers. Tap a macro to see it alone.</span>`}</div>`;}

/* ---------- Year: one switcher drives everything; Life folded in ---------- */
function trainYears(){return memo('trYears',()=>{const s=new Set(trainedDays().map(d=>+d.slice(0,4)));return [...s].sort((a,b)=>a-b);});}
function yearSet(y){YIR_YEAR=String(y);refresh();}
function yearStep(n){const ys=trainYears(),i=ys.indexOf(+YIR_YEAR);const j=i+n;if(j>=0&&j<ys.length)yearSet(ys[j]);}
function yearNums(y){y=String(y);const td=trainedDays().filter(d=>d.startsWith(y)),pb=[...pbDays()].filter(d=>d.startsWith(y));let vol=0;Object.keys(D.workouts).forEach(d=>{if(d.startsWith(y))vol+=dayVolume(d);});
  const mon=Array.from({length:12},(_,m)=>{const mk=y+'-'+String(m+1).padStart(2,'0');return {td:td.filter(d=>d.startsWith(mk)).length,pb:pb.filter(d=>d.startsWith(mk)).length,vol:Object.keys(D.workouts).filter(d=>d.startsWith(mk)).reduce((a,d)=>a+dayVolume(d),0)};});
  return {td:td.length,pb:pb.length,vol:Math.round(vol),mon};}
function ghostRow(label,cur0,prev,unit,c,left){const mx=Math.max(cur0,prev,1),to=Math.max(0,prev-cur0),beat=prev>0&&cur0>=prev;
  const f=v=>unit==='kg'?kgn(v)+' '+U():v.toLocaleString('en-GB');
  return `<div class="gh" style="--c:${c}"><div class="gh-t"><b>${label}</b><span>${f(cur0)} of ${f(prev)}${beat?' · beaten':` · ${f(to)} to go`}${left&&!beat?` · ${left}`:''}</span></div>
    <div class="gh-bar"><i class="ghost" style="width:${(prev/mx*100).toFixed(1)}%"></i><i class="now" style="width:${(cur0/mx*100).toFixed(1)}%"></i></div></div>`;}
function beatBlock(Y){const y=+Y,ys=trainYears(),now=+todayStr().slice(0,4),cur0=yearNums(y),live=y===now;
  const left=live?(()=>{const n=daysBetween(todayStr(),y+'-12-31');return n===0?'last day':plural(n,'day')+' left';})():'';
  if(ys.includes(y-1)){const p=yearNums(y-1);return `<div class="st">Beat last year<em>${y-1}: ${p.td} days</em></div>${ghostRow('Training days',cur0.td,p.td,'',"var(--papaya)",left)}${ghostRow('PR days',cur0.pb,p.pb,'','var(--pb)',left)}${ghostRow(U()+' moved',cur0.vol,p.vol,'kg','var(--blue)',left)}`;}
  /* first year: beat your best month */
  const mi=live?+todayStr().slice(5,7)-1:11,best=cur0.mon.map((m,i)=>({...m,i})).filter(m=>m.i!==mi).sort((a,b)=>b.td-a.td)[0];
  if(!best||!best.td)return '';const ml=live?(()=>{const e=new Date(y,mi+1,0).getDate()-+todayStr().slice(8);return e?plural(e,'day')+' left':'last day';})():'';
  return `<div class="st">Beat your best month<em>${MONF[best.i]}: ${best.td} days</em></div>${ghostRow('Training days in '+MONF[mi],cur0.mon[mi].td,best.td,'','var(--papaya)',ml)}${ghostRow('PR days',cur0.mon[mi].pb,best.pb,'','var(--pb)',ml)}${ghostRow(U()+' moved',cur0.mon[mi].vol,best.vol,'kg','var(--blue)',ml)}`;}
const CLUBS=[['vol',U=>'kg moved',[100000,250000,500000,1000000],'var(--blue)'],['td',()=>'training days',[50,100,250,500],'var(--papaya)'],['pb',()=>'PR days',[10,25,50,100],'var(--pb)']];
function clubLab(k,v){return k==='vol'?(v>=1e6?(toU(v)/1e6).toLocaleString('en-GB')+'M':Math.round(toU(v)/1000)+'k'):String(v);}
function clubsHTML(nums,since){return `<div class="clubs">${CLUBS.map(([k,lab,tiers,c])=>{const v=nums[k],got=tiers.filter(t=>v>=t),next=tiers.find(t=>v<t);
  return `<div class="club" style="--c:${c}"><div class="club-h"><b>${lab()}</b><span>${k==='vol'?kgn(v)+' '+U():v.toLocaleString('en-GB')}${since?' since you started':''}</span></div>
    <div class="club-b">${tiers.map(t=>`<span class="cb${v>=t?' on':''}${t===next?' nx':''}"><i>${clubLab(k,t)}</i></span>`).join('')}</div>
    ${next?`<div class="club-n">${k==='vol'?kgn(next-v)+' '+U():(next-v).toLocaleString('en-GB')} to the ${clubLab(k,next)} club</div>`:'<div class="club-n">Every tier done</div>'}</div>`;}).join('')}</div>`;}
function proudHTML(Y){const y=String(Y),ds=Object.keys(D.workouts).filter(d=>d.startsWith(y)&&sessionHasWork(d));if(!ds.length)return '';
  /* biggest gain: est. 1RM, first vs best this year */
  let gain=null;mainLifts().concat(Object.keys(exerciseCounts())).filter((v,i,a)=>a.indexOf(v)===i).slice(0,20).forEach(n=>{const p=liftSeries(n,0).filter(x=>x.d.startsWith(y));if(p.length<3)return;const g=Math.max(...p.map(x=>x.v))-p[0].v;if(!gain||g>gain.g)gain={n,g,from:p[0].v};});
  const nm=yearNums(y),bm=nm.mon.reduce((b,m,i)=>m.td>nm.mon[b].td?i:b,0),mxm=Math.max(...nm.mon.map(m=>m.td),1);
  const heavy=ds.map(d=>({d,v:dayVolume(d)})).sort((a,b)=>b.v-a.v)[0];
  let run=0,best=0,ws=weekStart(y+'-01-01');const end=y===todayStr().slice(0,4)?weekStart(todayStr()):weekStart(y+'-12-31');
  while(ws<=end){if(weekOff(ws)){ws=shift(ws,7);continue;}if(weekSessions(ws)>=weekTarget(ws)){run++;best=Math.max(best,run);}else if(ws<weekStart(todayStr()))run=0;ws=shift(ws,7);}
  return `<div class="st">Proud moments</div><div class="proud">
    ${gain&&gain.g>0?`<div class="pm"><span class="pm-k">Biggest gain</span><b>+${kg(Math.round(gain.g))} ${U()}</b><span>${esc(gain.n)}, est. 1-rep max</span></div>`:''}
    <div class="pm"><span class="pm-k">Best month</span><b>${MONF[bm]}</b><span>${plural(nm.mon[bm].td,'training day')}</span><svg class="pm-ch" viewBox="0 0 120 30" aria-hidden="true">${nm.mon.map((m,i)=>`<rect x="${i*10+1}" y="${(30-m.td/mxm*28).toFixed(1)}" width="7" height="${(m.td/mxm*28).toFixed(1)}" rx="1.5" fill="${i===bm?'var(--papaya)':'#38383C'}"/>`).join('')}</svg></div>
    ${heavy?`<button class="pm" onclick="openDay('${heavy.d}')"><span class="pm-k">Heaviest session</span><b>${kgn(heavy.v)} ${U()}</b><span>${esc(tLabel(D.workouts[heavy.d].type,D.workouts[heavy.d]))}, ${nice(heavy.d).a} ${ic('right')}</span></button>`:''}
    ${best?`<div class="pm"><span class="pm-k">Longest run on target</span><b>${plural(best,'week')}</b><span>in a row</span></div>`:''}</div>`;}
/* press and slide across the dots: a bubble follows, release opens the day */
function ydInfo(d){const w=D.workouts[d],s=ydState(d);return s==='pr'?'PR day · '+esc(tLabel(w&&w.type,w)||'Trained'):s==='tr'?esc(w&&isTrainingType(w.type)?tLabel(w.type,w):'Trained'):s==='rest'?(dayOff(d)==='sick'?'Sick':'Rest'):'Nothing logged';}
function ydDayAt(Y,el,x,y){const r=el.getBoundingClientRect(),c=Math.max(0,Math.min(Y.cols-1,Math.floor((x-r.left)/r.width*Y.cols))),row=Math.max(0,Math.min(6,Math.floor((y-r.top)/r.height*7)));let i=c*7+row-Y.lead;i=Math.max(0,Math.min(Y.len-1,i));return {d:Y.days[i].ds,cx:(c+.5)/Y.cols*r.width,cy:(row+.5)/7*r.height};}
(function(){let s=null;
  document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('.ydhit');if(!h)return;s={h,y:+h.dataset.y,x0:e.clientX,y0:e.clientY,t0:Date.now(),scrub:false,d:null};
    s.timer=setTimeout(()=>{if(s){s.scrub=true;ydScrub(e.clientX,e.clientY);}},180);},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x0,dy=e.clientY-s.y0;
    if(!s.scrub&&Date.now()-s.t0<180){if(Math.abs(dx)>14||Math.abs(dy)>14){clearTimeout(s.timer);if(Math.abs(dx)>Math.abs(dy))s.swipe=dx;else s=null;}return;}
    if(s.scrub){ydScrub(e.clientX,e.clientY);}},{passive:true});
  function ydScrub(x,y){const Y=ydYear(s.y),r=ydDayAt(Y,s.h,x,y);if(r.d>todayStr())return;s.d=r.d;let b=document.getElementById('ydbub');if(!b){b=document.createElement('div');b.id='ydbub';b.className='ydbub';s.h.parentNode.appendChild(b);}
    const hr=s.h.getBoundingClientRect(),pr=s.h.parentNode.getBoundingClientRect();b.innerHTML=`<b>${dayShort(r.d)}</b><span>${ydInfo(r.d)}</span>`;b.style.left=Math.max(60,Math.min(pr.width-60,hr.left-pr.left+r.cx))+'px';b.style.top=(hr.top-pr.top+r.cy-12)+'px';try{navigator.vibrate&&navigator.vibrate(4);}catch(_){}}
  document.addEventListener('pointerup',e=>{if(!s)return;clearTimeout(s.timer);const st=s;s=null;const b=document.getElementById('ydbub');if(b)b.remove();
    if(st.scrub&&st.d){YD_BLOCK=Date.now();openDay(st.d);return;}
    if(st.swipe&&Math.abs(e.clientX-st.x0)>50){YD_BLOCK=Date.now();yearStep(e.clientX<st.x0?1:-1);}});
  document.addEventListener('pointercancel',()=>{if(s){clearTimeout(s.timer);s=null;const b=document.getElementById('ydbub');if(b)b.remove();}});
  document.addEventListener('click',e=>{if(Date.now()-YD_BLOCK<400&&e.target.closest&&e.target.closest('.ydhit')){e.stopPropagation();e.preventDefault();}},true);})();
let YD_BLOCK=0;
function ydGrid(Y){const t=todayStr(),P=10;
  const dots=Y.days.map(x=>{const cx=x.c*P+P/2,cy=x.r*P+P/2;
    if(x.s==='rest')return `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${YD_COL.rest}"/>`;
    if(x.s)return `<circle cx="${cx}" cy="${cy}" r="3.9" fill="${YD_COL[x.s]}"/>`;
    return `<circle cx="${cx}" cy="${cy}" r="3.4" class="${x.fut?'ydf':'ydb'}"/>`+(x.ds===t?`<circle cx="${cx}" cy="${cy}" r="4.4" class="ydt"/>`:'');}).join('');
  const mons=MON.map((m,i)=>{const d=new Date(Y.y,i,1),idx=Math.round((d-new Date(Y.y,0,1))/864e5),c=Math.floor((idx+Y.lead)/7);return `<button style="left:${(c/Y.cols*100).toFixed(2)}%" onclick="monthZoom(${Y.y},${i})">${m}</button>`;}).join('');
  return `<div class="ydwrap"><div class="ydm2">${mons}</div><button class="ydhit" data-y="${Y.y}" onclick="ydTap(event,${Y.y})" aria-label="${Y.y}: ${plural(Y.tr,'training day')}. Press and slide to see each day, swipe to change year."><svg viewBox="0 0 ${Y.cols*P} ${7*P}" preserveAspectRatio="none" aria-hidden="true">${dots}</svg></button>
    <div class="ydleg2"><span><i style="background:${YD_COL.tr}"></i>Trained</span><span><i style="background:${YD_COL.pr}"></i>PR</span><span><i style="background:${YD_COL.rest}"></i>Rest</span><span class="muted">Press and slide</span></div></div>`;}
/* a month up close: big dots, its numbers, and a recap to share */
let MZ=null;
function monthZoom(y,m){MZ={y,m};openSheet(sheetMonth,{noFocus:true});}
function sheetMonth(){if(!MZ)return null;const {y,m}=MZ,mk=y+'-'+String(m+1).padStart(2,'0'),len=new Date(y,m+1,0).getDate(),lead=(new Date(y,m,1).getDay()+6)%7,t=todayStr(),pbs=pbDays();
  const cells=Array.from({length:lead},()=>'<i></i>').join('')+Array.from({length:len},(_,k)=>{const d=mk+'-'+String(k+1).padStart(2,'0'),s=ydState(d),w=D.workouts[d],c=s==='tr'||s==='pr'?(w&&planDay(w.type)?typeCol(w.type):YD_COL.tr):s==='rest'?YD_COL.rest:'';
    return `<button class="mz${s?' '+s:''}${d>t?' fut':''}" style="${c?'--c:'+c:''}" ${d>t?'disabled':''} onclick="closeSheet(true);openDay('${d}')">${k+1}</button>`;}).join('');
  const s=monthStats(mk)||{sessions:0,volumeKg:0,prCount:0,studyHours:0};
  return {title:MONF[m]+' '+y,body:`<div class="mzg">${['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('')}${cells}</div>
    <div class="mzs"><div><b>${s.sessions}</b><span>training days</span></div><div><b>${kgn(s.volumeKg)}</b><span>${U()} moved</span></div><div><b>${s.prCount}</b><span>PRs</span></div><div><b>${s.studyHours}</b><span>study h</span></div></div>`,
    foot:`<button class="btn" onclick="closeSheet()">Close</button><button class="btn pri" onclick="closeSheet(true);shareMonth('${mk}')">${ic('share')} Recap card</button>`};}
function playRow(y){const ws=wrappedStats(y);if(!ws)return '';const m=+todayStr().slice(5,7),big=(m===12||m===1)&&(+y===+todayStr().slice(0,4)||(m===1&&+y===+todayStr().slice(0,4)-1));
  return big?`<section class="play big"><div class="play-t"><span>Your year in training</span><b>Play your ${y}</b></div><button class="dk-go" onclick="playWrapped()">${ic('play')} Play</button>
      <div class="play-s"><button onclick="shareYear()">${ic('share')} ${y} card</button><button onclick="shareMonth()">${ic('share')} ${MON[+prevMonthKey().slice(5)-1]} recap</button></div></section>`
    :`<section class="play"><button class="play-r" onclick="playWrapped()">${ic('play')}<span>Play your ${y}</span></button><button class="iconbtn flat" onclick="shareYear()" aria-label="Share ${y} card">${ic('share')}</button><button class="iconbtn flat" onclick="shareMonth()" aria-label="Share last month's recap">${ic('calendar')}</button></section>`;}
/* ---------- Life (inside Year): since you started ---------- */
let MOD_W=null;
function lifeHTML(){const L=lifeStats(),T2=L.tot,h=m=>Math.round(m/6)/10;
  const nums={vol:T2.vol,td:T2.ses,pb:[...pbDays()].length};
  const modRows=mods().map(m=>({id:m.id,n:m.name,c:m.c,v:L.mod[m.id]||0})),mx=Math.max(...modRows.map(x=>x.v),1),least=modRows.slice().sort((a,b)=>a.v-b.v)[0];
  const sb=modRows.some(x=>x.v)?`<div class="st">Study since you started<em>${h(T2.st)} h</em></div><div class="sbars">${modRows.map(x=>`<button class="sbar" style="--c:${x.c}" onclick="MOD_W=MOD_W==='${x.id}'?null:'${x.id}';refresh()" aria-pressed="${MOD_W===x.id}"><span class="sb-col"><i style="height:${Math.max(3,x.v/mx*100).toFixed(0)}%"></i></span><b>${h(x.v)}h</b><span>${esc(x.n)}</span></button>`).join('')}</div>
    ${least&&modRows.length>1?`<p class="sleast">Least studied: <b>${esc(least.n)}</b>, ${h(least.v)} h.</p>`:''}${MOD_W?modWeeks(MOD_W):''}`:'';
  return `<div class="st">Since you started</div>${clubsHTML(nums,true)}${sb}${tablesHTML(L)}`;}
function modWeeks(id){const m=modBy(id);if(!m)return '';const ws=weekStart(todayStr()),wk=Array.from({length:12},(_,i)=>{const w=shift(ws,-7*(11-i));return {w,v:studyWeekMin(w,id)};}),mx=Math.max(...wk.map(x=>x.v),1);
  return `<div class="mweeks" style="--c:${m.c}"><b>${esc(m.name)}, hours a week</b><div class="mw">${wk.map(x=>`<span title="${weekLabel(x.w)}"><i style="height:${(x.v/mx*100).toFixed(0)}%"></i><em>${x.v?Math.round(x.v/6)/10:''}</em></span>`).join('')}</div><div class="mw-l"><span>${nice(wk[0].w).a}</span><span>This week</span></div></div>`;}
function tablesHTML(L){const h=m=>Math.round(m/6)/10;let cols=[['ses','Gym',v=>v],['pb','PBs',v=>v],['st','Study h',h],['jr','Pages',v=>v],['vol','Tonnes',v=>Math.round(toU(v)/100)/10]];
  const yrs=Object.keys(L.ys).sort().reverse();
  cols=cols.filter(([k])=>yrs.some(y=>(L.ys[y]||{})[k]>0));
  /* every month from the first one to now, so empty months show as thin rows */
  const ks=Object.keys(L.ms).sort(),mons=[];if(ks.length){let [yy,mm]=ks[0].split('-').map(Number);const [ey,em]=todayStr().slice(0,7).split('-').map(Number);while(yy<ey||(yy===ey&&mm<=em)){mons.push(yy+'-'+String(mm).padStart(2,'0'));mm++;if(mm>12){mm=1;yy++;}}}
  const avg={},best={};cols.forEach(([k])=>{const vs=mons.map(m=>(L.ms[m]||{})[k]||0).filter(v=>v>0);avg[k]=vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:0;best[k]=Math.max(0,...mons.map(m=>(L.ms[m]||{})[k]||0));});
  const cell=(o,k,f,isM)=>{const v=(o||{})[k]||0,a=avg[k],sh=isM&&a?Math.max(0,Math.min(.5,(v/a-.6)*.35)):0,crown=isM&&v>0&&v===best[k];
    return `<td style="${sh?`background:rgba(244,244,242,${sh.toFixed(2)})`:''}">${v?f(v).toLocaleString('en-GB'):'<span class="z">0</span>'}${crown?'<i class="crown" aria-label="best month">♛</i>':''}</td>`;};
  const yrow=(y,i)=>{const o=L.ys[y],p=L.ys[String(+y-1)];const ch=k=>{if(!p||!p[k])return '';const d=Math.round(((o[k]||0)-p[k])/p[k]*100);return d?`<em class="${d>0?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}%</em>`:'';};
    return `<tr><td>${y}</td>${cols.map(([k,,f])=>`<td>${o[k]?f(o[k]).toLocaleString('en-GB'):'<span class="z">0</span>'}${ch(k)}</td>`).join('')}</tr>`;};
  const head=`<tr><th></th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr>`;
  return `<div class="st">Year by year</div><div class="ltab"><table>${head}${yrs.map(yrow).join('')}</table></div>
    <div class="st">Month by month<em>tap a month</em></div><div class="ltab"><table>${head}${mons.slice().reverse().map(m=>{const o=L.ms[m];return o?`<tr class="mrow-t" onclick="monthZoom(${+m.slice(0,4)},${+m.slice(5)-1})"><td>${MON[+m.slice(5)-1]} ${m.slice(2,4)}</td>${cols.map(([k,,f])=>cell(o,k,f,true)).join('')}</tr>`:`<tr class="mt-empty"><td>${MON[+m.slice(5)-1]} ${m.slice(2,4)}</td><td colspan="${cols.length}"></td></tr>`;}).join('')}</table></div>`;}
function vYear(){const ys=trainYears(),now=+todayStr().slice(0,4);
  if(!ys.length)return `<p class="mquiet" style="margin-top:20px">Your year fills in after your first training day.</p>`;
  if(!YIR_YEAR||!ys.includes(+YIR_YEAR))YIR_YEAR=String(ys.includes(now)?now:ys[ys.length-1]);
  const y=+YIR_YEAR,Y=ydYear(y),i=ys.indexOf(y),nm=yearNums(y);
  return `<div class="yswitch"><button class="iconbtn flat" onclick="yearStep(-1)" ${i<=0?'disabled style="opacity:.3"':''} aria-label="Previous year">${ic('left')}</button><b>${y}</b><button class="iconbtn flat" onclick="yearStep(1)" ${i>=ys.length-1?'disabled style="opacity:.3"':''} aria-label="Next year">${ic('right')}</button></div>
    <p class="ysum">${plural(nm.td,'training day')} · ${plural(nm.pb,'PR day')} · ${kgn(nm.vol)} ${U()} moved</p>
    ${ydGrid(Y)}${playRow(String(y))}${beatBlock(y)}
    ${proudHTML(y)}${lifeHTML()}`;}

/* ---------- History calendar: colour = session type, one extra mark at most ---------- */
function calCard(){
  const y=calY,m=calM,mk=monthKey(),len=new Date(y,m+1,0).getDate(),lead=(new Date(y,m,1).getDay()+6)%7,pbs=pbDays(),t=todayStr();
  let c='',ses=0,pbn=0;const seen={types:new Set(),grey:false,pr:false,rest:false,sick:false,note:false};
  for(let i=0;i<lead;i++)c+='<div class="cd blank" aria-hidden="true"></div>';
  for(let d=1;d<=len;d++){
    const ds=mk+'-'+String(d).padStart(2,'0'),w=D.workouts[ds],tr=dayTrained(ds),pb=pbs.has(ds),fut=ds>t,type=w&&w.type,typed=tr&&isTrainingType(type)&&planDay(type);
    const off=tr?null:dayOff(ds),mkk=markOf(ds);if(tr)ses++;if(pb)pbn++;
    if(typed)seen.types.add(type);else if(tr)seen.grey=true;if(pb)seen.pr=true;if(off==='rest')seen.rest=true;if(off==='sick')seen.sick=true;
    const col=tr?(typed?typeCol(type):'#8E8E88'):'';
    const lab=`${d} ${MONF[m]}${tr?', '+(tLabel(type)||'trained'):''}${off?', '+off+' day':''}${pb?', PR day':''}${mkk&&mkk.note?', note: '+mkk.note:''}`;
    c+=`<button class="cd2${tr?' tr':''}${pb?' pr':''}${ds===t?' now':''}${fut?' fut':''}"${col?` style="--c:${col}"`:''} ${fut?'disabled':''} onclick="openDay('${ds}')" aria-label="${esc(lab)}"><span>${d}</span>${off?`<i class="cd-off">${ic(off==='sick'?'cross':'bed')}</i>`:''}</button>`;
  }
  const isNow=t.startsWith(mk),tnote=monthTermNote(y,m);
  const leg=[...[...seen.types].map(id=>`<span><i style="background:${typeCol(id)}"></i>${esc((planDay(id)||{}).name||'')}</span>`),seen.grey?'<span><i style="background:#8E8E88"></i>Trained</span>':'',seen.pr?'<span><i class="lg-pr"></i>PR</span>':'',seen.rest?`<span>${ic('bed')}Rest</span>`:'',seen.sick?`<span>${ic('cross')}Sick</span>`:''].filter(Boolean).join('');
  return `<section class="calcard2">
    <div class="monthnav"><button class="iconbtn flat" onclick="calStep(-1)" aria-label="Previous month">${ic('left')}</button>
      <div style="text-align:center"><b>${MONF[m]} ${y}</b><div class="muted small">${plural(ses,'training day')}${pbn?' · '+plural(pbn,'PR day'):''}</div>${isNow?'':`<button class="lnk" style="min-height:40px;font-size:14px" onclick="calToday()">Back to today</button>`}</div>
      <button class="iconbtn flat" onclick="calStep(1)" aria-label="Next month" ${isNow?'disabled style="opacity:.3"':''}>${ic('right')}</button></div>
    ${tnote?`<div class="muted small termline">${ic('cap')}<span>${esc(tnote)}</span></div>`:''}
    <div class="cal2">${['M','T','W','T','F','S','S'].map(x=>`<div class="hd" aria-hidden="true">${x}</div>`).join('')}${c}</div>
    ${leg?`<div class="leg2">${leg}</div>`:''}</section>`;
}

/* ==== 22-train-hub.js ==== */
/* =====================================================================
   T2.4: Today gets a slim "Up next" bar; Train becomes the plan hub.
   ===================================================================== */
let UPNEXT=null;
function upNextId(){const ds=planDays();if(UPNEXT&&ds.some(d=>d.id===UPNEXT))return UPNEXT;return suggestedType(cur)||(ds[0]&&ds[0].id);}
function upNextBar(){const ds=planDays();
  if(!ds.length)return `<button class="upnext none" onclick="openPlan()"><span class="un-t"><span>Training</span><b>Build your plan</b></span><span class="un-go">${ic('plus')}</span></button>`;
  const id=upNextId(),pd=planDay(id),c=typeCol(id);
  return `<div class="upnext" style="--c:${c}"><button class="un-t" onclick="openDayPick()" aria-label="Up next: ${esc(pd.name)}. Change day"><span>Up next <span class="un-m">· about ${dayMins(pd,false)} min</span></span><b>${esc(pd.name)} ${ic('down')}</b></button>
    <button class="un-go" onclick="deckStart('${id}')">${ic('play')} Start</button></div>`;}
function openDayPick(){openSheet(sheetDayPick,{noFocus:true});}
function sheetDayPick(){const cur0=upNextId(),s=suggestedType(cur);
  return {title:'What are you training?',body:`<div class="dpick">${planDays().map(p=>{const l=lastOfType(p.id,cur);return `<button class="dp${p.id===cur0?' on':''}" style="--c:${typeCol(p.id)}" onclick="UPNEXT='${p.id}';closeSheet();refresh()"><i></i><span><b>${esc(p.name)}</b><span>${p.id===s?'Next in your plan · ':''}${l?'last '+nice(l).a:'not done yet'}</span></span>${p.id===cur0?ic('check'):''}</button>`;}).join('')}</div>
    <div class="dk-rare" style="margin-top:12px"><button onclick="closeSheet(true);startSession('free')">Empty session</button><button onclick="closeSheet(true);startSession('rest')">Rest day</button><button onclick="closeSheet(true);startSession('missed')">Missed it</button></div>`,foot:DONE_FOOT};}
/* Today's training part: the session if one is going, otherwise the slim bar */
function todayTrain(){const w=D.workouts[cur];
  if(w&&isTrainingType(w.type)&&((w.exercises||[]).length||w.start)){const st=sessionStats(cur),pbs=sessionPBs(cur),c=typeCol(w.type),done=w.end||(sessionHasWork(cur)&&!sessionLive(cur));
    return `<section class="dk now" style="--c:${c}"><div class="dk-tx"><span class="dk-k">${done?'Session done':'In progress'}</span><h2>${esc(tLabel(w.type,w))}</h2>
      <p>${done?`${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved${pbs.length?` · ${plural(pbs.length,'PR')}`:''}`:`${st.sets} of ${st.total} sets done`}</p></div>
      ${done?'':`<div class="dk-bar"><i style="width:${st.total?Math.round(st.sets/st.total*100):0}%"></i></div>`}
      <div class="dk-acts"><button class="dk-go" onclick="T('train')">${done?'View session':`${ic('play')} Continue`}</button>${done?`<button class="dk-ic" onclick="openShareSession()" aria-label="Share">${ic('share')}</button>`:''}</div></section>`;}
  if(w&&(w.type==='rest'||w.type==='missed'))return `<div class="dayoff">${ic(w.type==='rest'?'bed':'alert')}<span><b>${w.type==='rest'?'Rest day':'Missed session'}</b>${w.type==='rest'?'Rest days never break your weekly streak.':'Logged. The week is what counts.'}</span><button class="lnk" onclick="openSessionPicker()">Train instead</button></div>`;
  return upNextBar();}
/* Train hub: deck, the week day by day, the chosen day's exercises, plan tools, recent sessions */
function trainWeek(){const ws=weekStart(cur),t=todayStr();
  return `<div class="st">This week<em>${weekSessions(ws)} of ${weekTarget(ws)}</em></div><div class="tw">${weekDays(ws).map(d=>{const w=D.workouts[d],tr=dayTrained(d),off=!tr&&dayOff(d),fut=d>t;
    const name=tr?(w&&isTrainingType(w.type)?tLabel(w.type,w):'Trained'):off==='sick'?'Sick':off||(w&&w.type==='rest')?'Rest':w&&w.type==='missed'?'Missed':d===t?'Today':fut?'':'—';
    const c=tr&&w&&planDay(w.type)?typeCol(w.type):tr?'#8E8E88':'';
    return `<button class="twd${d===t?' now':''}${fut?' fut':''}" ${fut?'disabled':''} onclick="openDay('${d}')"><span class="twl">${DAYS[new Date(d+'T00:00:00').getDay()].slice(0,3)}<em>${+d.slice(8)}</em></span><span class="twn"${c?` style="--c:${c}"`:''}>${c?'<i></i>':''}${esc(name)}</span>${tr&&sessionHasWork(d)?`<span class="twv">${plural(sessionStats(d).sets,'set')}</span>`:''}</button>`;}).join('')}</div>`;}
function recentSessions(){const ds=Object.keys(D.workouts).filter(d=>d<=todayStr()&&sessionHasWork(d)).sort().reverse().slice(0,5);if(!ds.length)return '';
  return `<div class="st">Recent sessions<button class="lnk" onclick="T('history')">All</button></div><div class="rs">${ds.map(d=>{const w=D.workouts[d],st=sessionStats(d),pb=sessionPBs(d).length;
    return `<button class="rsr" style="--c:${planDay(w.type)?typeCol(w.type):'#8E8E88'}" onclick="openDay('${d}')"><i></i><span class="rst"><b>${esc(tLabel(w.type,w)||'Session')}</b><span>${nice(d).a} · ${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${pb?` · ${plural(pb,'PR')}`:''}</span></span>${ic('right','chev')}</button>`;}).join('')}</div>`;}
function trainPicker(){return `<header class="hdr"><div><h1>Train</h1><div class="sub">${longDate(cur)}</div></div></header>${pastPill()}${planDays().length?tipHTML('train'):''}${planLine()}${deckHTML('train')}
  ${trainWeek()}
  <div class="st">Your plan</div><div class="ptools"><button onclick="openPlan()">${ic('edit')} Edit plan</button><button onclick="openSettings('week')">${ic('target')} Weekly target</button>${Object.keys(D.templates||{}).length?`<button onclick="openSettings('week')">${ic('list')} Routines</button>`:''}</div>
  ${recentSessions()}${moEntry()}`;}

/* =====================================================================
   T2.4: focus lifts. Star up to three; they lead Progress → Lifts and can sit on Today.
   ===================================================================== */
function focusLifts(){return ((D.prefs||{}).focusLifts||[]).filter(n=>exerciseCounts()[n]).slice(0,3);}
function isFocus(n){return focusLifts().includes(n);}
function toggleFocus(n){let f=((D.prefs||{}).focusLifts||[]).filter(x=>x!==n);if(!isFocus(n)){if(f.length>=3){toast('Three at most','Unstar one first.');return;}f.push(n);}D.prefs=Object.assign({},D.prefs||{},{focusLifts:f});save();refresh();}
function starBtn(n){const on=isFocus(n),nm=JSON.stringify(n).replace(/"/g,'&quot;');return `<button class="star${on?' on':''}" onclick="event.stopPropagation();toggleFocus(${nm})" aria-pressed="${on}" aria-label="${on?'Unstar':'Star'} ${esc(n)}">${ic(on?'starfill':'star')}</button>`;}

function focusCard(){const f=focusLifts();if(!f.length)return '';return `<div class="st">Focus lifts<button class="lnk" onclick="T('progress');setPTab('lifts')">Lifts</button></div>${f.map(n=>focusRow(n,true)).join('')}`;}

/* =====================================================================
   T2.4 Body: every chart has 7 days / 30 days / 3 months / 6 months / 1 year / All,
   arrows or a swipe to go back through time. Long ranges average by week or month.
   ===================================================================== */
const RANGES=[['7d','7 days',7],['30d','30 days',30],['3m','3 months',91],['6m','6 months',182],['1y','1 year',365],['all','All',0]];
const BR={food:{r:'7d',o:0},steps:{r:'7d',o:0},sleep:{r:'7d',o:0},weight:{r:'3m',o:0}};
function brFirst(key){const src=key==='food'?D.nutrition:key==='steps'?allSteps():key==='sleep'?allSleep():D.weight;const ks=Object.keys(src||{}).filter(d=>DATE_RE.test(d)).sort();return ks[0]||todayStr();}
function brWin(key){const st=BR[key],R=RANGES.find(x=>x[0]===st.r)||RANGES[0],t=todayStr();
  let n=R[2];if(!n)n=Math.max(7,daysBetween(brFirst(key),t)+1);
  const to=shift(t,-n*st.o),from=shift(to,-(n-1)),gran=n<=31?'day':n<=190?'week':'month';
  const nice2=d=>+d.slice(8)+' '+MON[+d.slice(5,7)-1]+(d.slice(0,4)!==t.slice(0,4)?' '+d.slice(2,4):'');
  return {from,to,n,gran,label:st.o===0&&R[0]!=='all'?'Last '+R[1].toLowerCase():`${nice2(from)} – ${nice2(to)}`,older:from>brFirst(key),newer:st.o>0};}
function brSet(key,r){BR[key]={r,o:0};refresh();}
function brStep(key,d){const w=brWin(key);if(d>0&&!w.older)return;if(d<0&&!w.newer)return;BR[key].o+=d;refresh();}
function brCtl(key){const st=BR[key],w=brWin(key);
  return `<div class="brc"><div class="seg3" role="tablist" aria-label="Time range">${RANGES.map(([k,l])=>`<button class="${st.r===k?'on':''}" onclick="brSet('${key}','${k}')" aria-pressed="${st.r===k}">${k==='7d'?'7d':k==='30d'?'30d':k==='3m'?'3m':k==='6m'?'6m':k==='1y'?'1y':'All'}</button>`).join('')}</div>
    ${st.r==='all'?'':`<div class="brn"><button class="iconbtn flat" onclick="brStep('${key}',1)" ${w.older?'':'disabled'} aria-label="Earlier">${ic('left')}</button><span>${w.label}${w.gran!=='day'?` · ${w.gran}ly averages`:''}</span><button class="iconbtn flat" onclick="brStep('${key}',-1)" ${w.newer?'':'disabled'} aria-label="Later">${ic('right')}</button></div>`}</div>`;}
/* buckets: one per day, week or month inside the window; average over logged days only; empty = null */
function brBuckets(key,get){const w=brWin(key),out=[];let d=w.from;
  const keyOf=x=>w.gran==='day'?x:w.gran==='week'?weekStart(x):x.slice(0,7);
  const map=new Map();while(d<=w.to){const k=keyOf(d);if(!map.has(k)){map.set(k,{d:k,start:d,vals:[]});}const v=get(d);if(v!=null)map.get(k).vals.push(v);d=shift(d,1);}
  map.forEach(b=>out.push(b));return {w,b:out};}
function brLab(w,b){return w.gran==='day'?(w.n>10?String(+b.start.slice(8)):DAYS[new Date(b.start+'T00:00:00').getDay()].slice(0,1)):w.gran==='week'?(+b.start.slice(8)+' '+MON[+b.start.slice(5,7)-1]).replace(/ (\w{3})$/,' $1'):MON[+b.d.slice(5,7)-1].slice(0,1);}
/* swipe a chart sideways to go back or forward in time */
(function(){let s=null;document.addEventListener('pointerdown',e=>{const c=e.target.closest&&e.target.closest('[data-br]');if(!c)return;s={k:c.dataset.br,x:e.clientX,y:e.clientY};},{passive:true});
  document.addEventListener('pointerup',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y,k=s.k;s=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){BR_SW=Date.now();brStep(k,dx>0?1:-1);}},{passive:true});
  document.addEventListener('click',e=>{if(Date.now()-BR_SW<350&&e.target.closest&&e.target.closest('[data-br]')){e.stopPropagation();e.preventDefault();}},true);})();
let BR_SW=0;
/* one bar chart for steps and sleep: one colour, target line, faint empty slots */
function brBars(key,get,o){const {w,b}=brBuckets(key,get),vals=b.map(x=>x.vals.length?x.vals.reduce((a,c)=>a+c,0)/x.vals.length:null),has=vals.filter(v=>v!=null);
  if(!has.length)return `<p class="mquiet">${o.empty}</p>`;
  const W=340,H=160,B=22,T=12,n=b.length,step=W/n,bw=Math.max(3,Math.min(24,step*.66)),mx=Math.max(o.target?o.target*1.1:0,...has)*1.05,y=v=>H-B-(v/mx)*(H-B-T);
  const every=n>16?Math.ceil(n/8):1;
  const bars=b.map((x,i)=>{const v=vals[i],cx=i*step+step/2,X=(cx-bw/2).toFixed(1);
    return v==null?`<rect x="${X}" y="${T}" width="${bw.toFixed(1)}" height="${H-B-T}" rx="${Math.min(5,bw/2)}" class="nslot"/>`
      :`<rect x="${X}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,H-B-y(v)).toFixed(1)}" rx="${Math.min(5,bw/2)}" fill="${o.c}"><title>${x.start}: ${o.fmt(v)}</title></rect>`;}).join('');
  const labs=b.map((x,i)=>i%every===0||i===n-1?`<text x="${(i*step+step/2).toFixed(1)}" y="${H-5}" text-anchor="middle" font-size="10" fill="#7E7E79">${brLab(w,x)}</text>`:'').join('');
  const line=o.target?`<line x1="0" x2="${W}" y1="${y(o.target).toFixed(1)}" y2="${y(o.target).toFixed(1)}" stroke="#ECECE7" stroke-width="1.2" stroke-dasharray="3 4" opacity=".6"/><text x="${W-2}" y="${(y(o.target)-4).toFixed(1)}" text-anchor="end" font-size="10" fill="#B4B4AE">${o.tlabel}</text>`:'';
  const avg=has.reduce((a,c)=>a+c,0)/has.length;
  return `<div data-br="${key}"><svg class="nchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria}">${line}${bars}${labs}</svg></div>
    <div class="muted small" style="margin-top:4px">${o.avgText(avg,has.length,w.gran)}</div>`;}
function stepsBlock(){const g=+((D.macroGoals||{}).steps)||0,st=allSteps();
  const chart=brBars('steps',d=>{const v=+st[d];return v>0?v:null;},{c:'var(--blue)',target:g,tlabel:g?g.toLocaleString('en-GB')+' target':'',fmt:v=>Math.round(v).toLocaleString('en-GB'),aria:'Steps',
    empty:`No steps logged in this range. <button class="lnk" onclick="openLog('steps')">Log today</button>`,avgText:(a,n,gr)=>`Average ${Math.round(a).toLocaleString('en-GB')} a day${gr==='day'?` over ${plural(n,'day')}`:''}.`});
  /* monthly averages, all time, on a scale that shows the differences */
  const mon={};Object.keys(st).forEach(d=>{const v=+st[d];if(!DATE_RE.test(d)||!(v>0))return;(mon[d.slice(0,7)]=mon[d.slice(0,7)]||[]).push(v);});
  const mk=Object.keys(mon).sort().slice(-12),mav=mk.map(k=>Math.round(mon[k].reduce((a,b)=>a+b,0)/mon[k].length)),lo=Math.min(...mav),hi=Math.max(...mav),base=Math.max(0,lo-(hi-lo||lo*.1)*.6);
  const months=mk.length>1?`<div class="lab" style="margin-top:16px">Monthly average, all time</div><div class="smon">${mk.map((k,i)=>`<span title="${MONF[+k.slice(5)-1]}: ${mav[i].toLocaleString('en-GB')}"><i style="height:${Math.max(6,(mav[i]-base)/((hi-base)||1)*100).toFixed(0)}%${mav[i]===hi?';background:var(--blue)':''}"></i><em>${MON[+k.slice(5)-1].slice(0,1)}</em></span>`).join('')}</div>
    <div class="muted small">From ${lo.toLocaleString('en-GB')} to ${hi.toLocaleString('en-GB')} a day. Best: ${MONF[+mk[mav.indexOf(hi)].slice(5)-1]}.</div>`:'';
  return `<div class="st">Steps</div>${brCtl('steps')}${chart}${months}`;}
function sleepChart(){const sl=allSleep();
  return brBars('sleep',d=>sl[d]!=null&&+sl[d]>0?+sl[d]:null,{c:'var(--violet)',target:8,tlabel:'8h',fmt:v=>fmtH(Math.round(v*4)/4),aria:'Sleep hours',
    empty:`No sleep logged in this range. <button class="lnk" onclick="openLog('sleep')">Log last night</button>`,avgText:(a,n,gr)=>`Average ${fmtH(Math.round(a*4)/4)}${gr==='day'?` over ${plural(n,'night')}`:' a night'}.`});}

/* ==== 23-barbell-old.js ==== */
/* =====================================================================
   T2.5 Barbell: a side view with real plate colours and sizes.
   20 kg (45 lb) is the main plate; 25s only if "My gym has 25 kg plates" is on.
   Labelled the way lifters talk: 140 kg = "3 plates", 150 kg = "3 plates + 5".
   ===================================================================== */
const PLATE_DEF_KG=[[25,'#E0384B',1,15],[20,'#3C82E8',1,13],[15,'#F2C230',.88,11],[10,'#2FB457',.76,9],[5,'#F4F4F2',.52,7],[2.5,'#E0384B',.42,6],[1.25,'#B8B8B2',.34,5]];
const PLATE_DEF_LB=[[45,'#3C82E8',1,13],[35,'#F2C230',.88,11],[25,'#2FB457',.76,9],[10,'#F4F4F2',.52,7],[5,'#E0384B',.42,6],[2.5,'#B8B8B2',.34,5]];
function barKgSetting(){return +((D.prefs||{}).barKg)===15?15:20;}
function barInU(){return isLb()?45:(barKgSetting());}
function plateDefs(){return isLb()?PLATE_DEF_LB:PLATE_DEF_KG.filter(p=>p[0]!==25||(D.prefs||{}).plates25);}
function liftKind(name){const n=String(name||'').toLowerCase();if(isBarbell(name))return 'bar';if(/dumbbell|\bdb\b|hammer curl|lateral raise|kettlebell/.test(n))return 'db';return 'none';}
/* greedy load per side, in the unit the user sees; leftover is the "short" amount */
function loadBar(kgW){const W=Math.round(inU(+kgW)*100)/100,bar=barInU(),defs=plateDefs();let side=Math.max(0,(W-bar)/2);const plates=[];
  defs.forEach(p=>{while(side+1e-6>=p[0]){plates.push(p);side-=p[0];}});
  const loaded=bar+2*plates.reduce((a,p)=>a+p[0],0),short=Math.round((W-loaded)*100)/100;return {W,bar,plates,loaded,short,under:W<bar};}
function barLabel(L){if(L.under)return 'Less than the bar';const main=plateDefs()[0][0],n=L.plates.filter(p=>p[0]===main).length,rest=L.plates.filter(p=>p[0]!==main).map(p=>String(p[0]));
  let t=n?(main===20||main===45?`${n} plate${n>1?'s':''}`:`${n} × ${main}`)+(rest.length?' + '+rest.join(' + '):''):rest.length?rest.join(' + ')+' a side':'Empty bar';
  if(L.short>=0.25)t+=` · ${String(L.short).replace(/\.0+$/,'')} ${U()} short`;return t;}

/* ==== 24-journal.js ==== */
/* =====================================================================
   T2.5 Journal: a full-screen writing page and a plain timeline.
   ===================================================================== */
let J_Q='',J_NOP=new Set();
function jShownPrompt(d){const p=(D.jprompts||{})[d];if(p)return p;if(J_NOP.has(d)||(D.journal[d]&&String(D.journal[d]).trim()))return '';return jPrompt(d);}
function openJournal(d,usePrompt){J_D=d||cur;
  openSheet(sheetJournal,{noFocus:true,cls:'jfull',onClose:jFlush,after:()=>{const t=document.getElementById('jr-in');if(!t)return;jCount();jGrow(t);
    if(usePrompt||!D.journal[J_D]){try{t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length);}catch(e){}}}});}
function jGrow(t){t.style.height='auto';t.style.height=Math.max(t.scrollHeight,window.innerHeight*.45)+'px';}
function jKeepPrompt(d,v){if(v.trim()&&!(D.jprompts||{})[d]&&!J_NOP.has(d)){const p=jPrompt(d);D.jprompts=D.jprompts||{};D.jprompts[d]=p;}}
function journalInput(v){clearTimeout(_jT);const d=J_D||cur;_jT=setTimeout(()=>{_jT=null;jKeepPrompt(d,v);if(v.trim()==='')delete D.journal[d];else D.journal[d]=v;save();const s=document.getElementById('jr-saved');if(s)s.textContent='Saved';},500);
  const s=document.getElementById('jr-saved');if(s)s.textContent='Saving…';jCount();const t=document.getElementById('jr-in');if(t)jGrow(t);}
function jFlush(){const t=document.getElementById('jr-in');if(_jT){clearTimeout(_jT);_jT=null;}if(t){const d=J_D||cur,v=t.value;jKeepPrompt(d,v);if(v.trim()==='')delete D.journal[d];else D.journal[d]=v;save();}refresh();}
function jNoPrompt(){const d=J_D||cur;jKeep();J_NOP.add(d);jSetPrompt(d,null);renderSheet();}
function jNewPrompt(){const d=J_D||cur;jKeep();J_NOP.delete(d);J_OFF++;const has=(D.jprompts||{})[d];if(has||(D.journal[d]&&String(D.journal[d]).trim()))jSetPrompt(d,jPrompt(d));renderSheet();}
function sheetJournal(){const d=J_D||cur,ctx=jContext(d),has=!!(D.journal[d]&&String(D.journal[d]).trim()),pr=jShownPrompt(d),isT=d===todayStr();
  return {title:isT?'Today':longDate(d),cls:'jfull',noFocus:true,body:`
    <div class="jf-date">${isT?longDate(d):DAYS[new Date(d+'T12:00:00').getDay()]+' · '+d.slice(0,4)}</div>
    ${pr?`<h3 class="jf-q" style="--c:${jAccent(d)}">${esc(pr)}</h3>`:''}
    <div class="jf-tools"><button class="lnk" onclick="jNewPrompt()">${pr?'Different prompt':'Add a prompt'}</button>${pr?`<button class="lnk" onclick="jNoPrompt()">No prompt</button>`:''}</div>
    ${ctx?`<div class="jchips">${ctx}</div>`:''}
    <label class="sr-only" for="jr-in">Journal entry</label>
    <textarea id="jr-in" class="jf-in" placeholder="Start anywhere. Nobody reads this but you." oninput="journalInput(this.value)">${esc(D.journal[d]||'')}</textarea>
    <div class="jf-meta"><span id="jr-count">${plural(jWords(D.journal[d]),'word')}</span><span id="jr-saved">${has?'Saved':''}</span></div>
    ${has?`<button class="lnk jf-del hold" data-hold="jDelete()" aria-label="Hold to delete this page">${ic('trash')} Hold to delete page</button>`:''}`,
    foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`};}

/* ---------- timeline (History > Journal) ---------- */
function jFirst(t){return String(t).trim().split('\n').filter(x=>x.trim()).slice(0,2).join(' ');}
function jMatch(d,t){if(!J_Q)return true;const q=J_Q.toLowerCase();return String(t).toLowerCase().includes(q)||String((D.jprompts||{})[d]||'').toLowerCase().includes(q)||longDate(d).toLowerCase().includes(q);}
function jItem(d,t){const dt=new Date(d+'T12:00:00'),p=(D.jprompts||{})[d];
  return `<button class="jt-i" style="--c:${jAccent(d)}" onclick="openJournal('${d}')" aria-label="${esc(longDate(d))}: open this page"><span class="jt-d"><b>${+d.slice(8)}</b><span>${DAYS[dt.getDay()]}</span></span>
    <span class="jt-x">${p?`<em>${esc(p)}</em>`:''}<span class="jt-l">${esc(jFirst(t))}</span></span></button>`;}
function jPageName(){return nowHour()<17?"Today's page":"Tonight's page";}
/* today's page already sits at the top, so the list starts at the day before unless you are searching */
function jListHTML(){const ents=jEntries().filter(([d,t])=>jMatch(d,t)&&(J_Q||d!==todayStr()));if(!ents.length&&!J_Q&&jEntries().length)return '';if(!ents.length)return `<p class="muted jt-none">${J_Q?'No pages mention “'+esc(J_Q)+'”.':'No pages yet.'}</p>`;
  let html='',month='';const lim=J_Q?ents.length:J_N;
  ents.slice(0,lim).forEach(([d,x])=>{const mk=d.slice(0,7);if(mk!==month){month=mk;html+=`<div class="jmonth"><b>${MONF[+d.slice(5,7)-1]}</b> ${d.slice(0,4)}</div>`;}html+=jItem(d,x);});
  if(ents.length>lim)html+=`<button class="btn block" style="margin-top:14px" onclick="J_N+=24;jSearch(J_Q)">Older pages (${ents.length-lim} more)</button>`;return html;}
function jSearch(v){J_Q=String(v||'').trim();const el=document.getElementById('jlist');if(el)el.innerHTML=jListHTML();}
function vJournal(){
  const ents=jEntries(),t=todayStr(),today=D.journal[t]&&String(D.journal[t]).trim(),words=ents.reduce((a,[,x])=>a+jWords(x),0),mem=jMemory(),n=jStreak();
  const write=`<button class="jt-new" onclick="openJournal('${t}',true)"><span class="jt-pen">${ic('edit')}</span><span class="jt-x"><b>${today?"Keep writing today's page":jPageName()}</b><span class="jt-l">${esc(today?jFirst(D.journal[t]):jPrompt(t))}</span></span></button>`;
  if(!ents.length)return `<div class="jt-wrap">${write}<p class="muted jt-none">Your pages will line up here, newest first.</p></div>`;
  return `<div class="jt-wrap"><p class="jt-sum">${plural(ents.length,'page')} · ${n?n+'-day streak · ':''}${words>=1000?(Math.round(words/100)/10)+'k':words} words</p>
    <label class="jt-search">${ic('search')}<input type="search" placeholder="Search your pages" value="${esc(J_Q)}" oninput="jSearch(this.value)" aria-label="Search your journal"></label>
    ${write}
    ${mem&&!J_Q?`<button class="jt-new mem" onclick="openJournal('${mem.d}')"><span class="jt-pen">${ic('history')}</span><span class="jt-x"><b>${mem.l}</b><span class="jt-l">${esc(jFirst(D.journal[mem.d]))}</span></span></button>`:''}
    <div id="jlist">${jListHTML()}</div></div>`;
}

/* ==== 25-ranks.js ==== */
/* =====================================================================
   T2.5 Ranks: one entry per lift (all spellings of a lift pooled), free
   weights only, best ever set as the basis, and the set shown under it.
   Standards are Strength Level's tables for that exact lift; dumbbell
   lifts are per dumbbell.
   ===================================================================== */
const NO_RANK=new Set(['lat-pulldown','sled-leg-press','hack-squat','tricep-pushdown','leg-extension','lying-leg-curl','seated-leg-curl']);
LIFT_STANDARD.unshift([/(dumbbell|db) incline (bench )?press/,'incline-dumbbell-bench-press'],[/^(seated |standing )?(dumbbell|db) (overhead |military )?press$/,'dumbbell-shoulder-press'],[/^(barbell |bb )?bent ?over rows?$|^(barbell |bb )rows?$|^pendlay rows?$/,'bent-over-row']);
function normName(name){return String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\bdb\b/g,'dumbbell').replace(/\bbb\b/g,'barbell').replace(/(press|curl|row|raise|deadlift|squat|extension)es\b|(press|curl|row|raise|deadlift|squat|extension)s\b/g,(m,a,b)=>a||b).trim();}
function rankKey(name){const n=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),n2=normName(name),hit=LIFT_STANDARD.find(r=>r[0].test(n)||r[0].test(n2)),k=hit&&hit[1];
  return k&&!NO_RANK.has(k)&&typeof STANDARDS!=='undefined'&&STANDARDS&&STANDARDS.lifts&&STANDARDS.lifts[k]?k:null;}
function standardFor(name){const k=rankKey(name);return k?STANDARDS.lifts[k]:null;}
/* every logged name that is the same lift, with the most used spelling first */
function rankGroups(){return memo('rankGroups',()=>{const c=exerciseCounts(),g={};
  Object.keys(c).forEach(n=>{const k=rankKey(n);if(!k)return;(g[k]=g[k]||{key:k,names:[],count:0}).names.push(n);g[k].count+=c[n];});
  Object.values(g).forEach(x=>x.names.sort((a,b)=>c[b]-c[a]));return g;});}
function rankNames(name){const k=rankKey(name),g=k&&rankGroups()[k];return g?g.names:[name];}
/* best set ever for the lift: the estimated max is never below the heaviest weight lifted */
function liftBest(name,before){const ns=new Set(rankNames(name));let best=null;
  Object.keys(D.workouts).forEach(d=>{if(before&&d>=before)return;(D.workouts[d].exercises||[]).forEach(e=>{if(!ns.has(e.name)||e.skipped)return;
    prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(!(w>0)||!(r>0))return;const est=Math.max(w,e1rm(w,r));
      if(!best||est>best.est||(est===best.est&&d>best.d))best={est,w,r,d};});});});
  if(!best)return null;let heavy=0;
  Object.keys(D.workouts).forEach(d=>{if(before&&d>=before)return;(D.workouts[d].exercises||[]).forEach(e=>{if(ns.has(e.name)&&!e.skipped)prSets(e).forEach(s=>{if(+s.reps>0)heavy=Math.max(heavy,+s.weight||0);});});});
  best.est=Math.max(best.est,heavy);return best;}
function strengthRank(name){
  const S=standardFor(name),bw=currentBodyweight();if(!S||!bw)return null;
  const B=liftBest(name);if(!B)return null;const best=B.est;
  const {vals,capped}=interpRow(S,bw),pcts=[5,20,50,80,95],labels=['Beginner','Novice','Intermediate','Advanced','Elite'];
  let pct;
  if(best<vals[0])pct=5*best/vals[0];
  else if(best>=vals[4])pct=Math.min(99.5,95+4.5*Math.min(1,(best-vals[4])/(vals[4]*0.15)));
  else{for(let k=0;k<4;k++){if(best>=vals[k]&&best<vals[k+1]){pct=pcts[k]+(pcts[k+1]-pcts[k])*(best-vals[k])/(vals[k+1]-vals[k]);break;}}}
  const lvl=pcts.reduce((a,p,k)=>pct>=p?k:a,-1),nextK=Math.min(4,lvl+1),grid=Math.max(1,Math.min(20,Math.round((100-pct)/5)+1));
  const lo=lvl>=0?vals[lvl]:0,hiV=lvl<4?vals[lvl+1]:null,prog=hiV?Math.max(0.04,Math.min(1,(best-lo)/((hiV-lo)||1))):1;
  const g=rankGroups()[rankKey(name)],disp=g?g.names[0]:name;
  return {name:disp,key:rankKey(name),e1rm:Math.round(best),pct:Math.round(pct),grid,level:lvl>=0?labels[lvl]:'Beginner',next:lvl<4?{label:labels[nextK],kg:Math.max(0,Math.round(vals[nextK]-best))}:null,
    capped,perDumbbell:!!S.perDumbbell,prog,started:lvl>=0,basis:B};
}
function levelOf(name,best){const S=standardFor(name),bw=currentBodyweight();if(!S||!bw)return -1;const {vals}=interpRow(S,bw);let l=-1;vals.forEach((v,k)=>{if(best>=v)l=k;});return l;}
function checkLevelUp(name,w,reps){if(!standardFor(name))return;const B=liftBest(name,cur),before=B?B.est:0,now=Math.max(+w,e1rm(+w,+reps));if(!(now>before))return;
  const a=levelOf(name,before),b=levelOf(name,now),key='lv|'+rankKey(name)+'|'+b;if(b<=a||b<0||CELEBRATED.has(key))return;CELEBRATED.add(key);showLevelUp(name,b,+w);}
/* each lift once, most trained first */
function rankedLifts(){return Object.values(rankGroups()).sort((a,b)=>b.count-a.count).map(g=>g.names[0]);}
function basisLine(r){const b=r.basis;if(!b)return '';const dt=nice(b.d).a+(b.d.slice(0,4)!==todayStr().slice(0,4)?' '+b.d.slice(0,4):'');
  return `Based on ${kg(b.w)} ${U()}${r.perDumbbell?' each':''} × ${b.r} on ${dt}`;}
/* you against you: estimated best now vs your best three months ago */
function vsYou(name,now){const d0=shift(todayStr(),-91),old=liftBest(name,d0);if(!old||!(old.est>0)||!(now>0))return '';
  const p=Math.round((now-old.est)/old.est*100),m=MON[+d0.slice(5,7)-1];
  return p>0?`<span class="rk-vs up">Up ${p}% on you in ${m}</span>`:p<0?`<span class="rk-vs">${-p}% under your ${m} best</span>`:`<span class="rk-vs">Level with you in ${m}</span>`;}
function rankRow(r,big,star){const i=r.started?rankIdx(r.level):-1,pos=Math.max(0,Math.min(5,Math.max(0,i)+(r.next?r.prog:1)))/5,fc=forecast(r.name);
  const weeks=r.next&&fc&&fc.slopeWeek>0&&!fc.paused?Math.max(1,Math.ceil(r.next.kg/fc.slopeWeek)):null;
  return `<div class="rkr"><div class="rk-top">${rankBadge(Math.max(0,i),40,i<0)}<div class="rk-n"><b>${esc(r.name)}</b><span>${i<0?'Getting started':RANKS[i].l} · about ${kg(r.e1rm)} ${U()}${r.perDumbbell?' each':''} for 1 rep</span><span class="rk-basis">${esc(basisLine(r))}</span>${vsYou(r.name,r.basis?r.basis.est:r.e1rm)}</div>
      ${r.next?`<div class="rk-next">${rankBadge(rankIdx(r.next.label),30,true)}<span>${kg(r.next.kg)} ${U()} to unlock</span></div>`:''}${starBtn(r.name)}</div>
    <div class="rk-track">${RANKS.map(x=>`<i style="background:${x.c}"></i>`).join('')}<b class="rk-you" style="left:${(pos*100).toFixed(1)}%"><span>you</span></b></div>
    ${big&&r.next?`<div class="rk-pace">${weeks?`About ${plural(weeks,'week')} at your current pace`:'Holding steady lately'}</div>`:''}${big?moRankBtn(r):''}</div>`;}
function ranksHTML(hideClose){const lifts=rankedLifts(),bw=currentBodyweight(),ranks=lifts.map(strengthRank).filter(Boolean);
  if(!ranks.length){
    if(!bw&&lifts.length)return `<div class="rk-lock">${lifts.slice(0,3).map(n=>`<div class="rkr"><div class="rk-top">${rankBadge(0,40,true)}<div class="rk-n"><b>${esc(n)}</b><span>Rank locked</span></div></div><div class="rk-track grey">${RANKS.map(()=>'<i></i>').join('')}</div></div>`).join('')}
      <button class="btn block" onclick="openLog('weight')">${ic('scale')} Log one weigh-in to unlock</button><p class="mquiet" style="text-align:center">Ranks compare you with lifters your size. Your weight stays private.</p></div>`;
    return `<p class="mquiet">Log a few sessions of a barbell or dumbbell lift and your rank shows up here.</p>`;}
  const close=ranks.filter(r=>r.next).sort((a,b)=>(a.next.kg/(a.e1rm||1))-(b.next.kg/(b.e1rm||1))).slice(0,3),shown=new Set(close.map(r=>r.key));
  focusLifts().forEach(n=>{const k=rankKey(n);if(k)shown.add(k);});const rest=ranks.filter(r=>!shown.has(r.key));
  return `${hideClose?'':close.map(r=>rankRow(r,true)).join('')||'<p class="mquiet">Top rank reached on every lift.</p>'}
    ${rest.length?`<button class="tip-more" onclick="RANK_ALL=!RANK_ALL;refresh()">${RANK_ALL?'Hide other lifts':(hideClose?'All lifts':'Other lifts')+' ('+rest.length+')'}</button>${RANK_ALL?`<div class="rk-all">${rest.map(r=>rankRow(r,false)).join('')}</div>`:''}`:''}
    ${ranks.some(r=>r.started)?`<button class="btn block" style="margin:12px 0" onclick="shareRanks()">${ic('share')} Share my ranks</button>`:''}
    <p class="mquiet">Barbell and dumbbell lifts only. Machines and cables vary too much between gyms to rank fairly.</p>`;}
function focusRow(n,compact){const r=strengthRank(n),h=liftSeries(n,0),best=h.length?Math.max(...h.map(x=>x.v)):0;
  if(r)return rankRow(r,!compact,true);
  return `<div class="rk-top rk-plain">${starBtn(n)}<div class="rk-n"><b>${esc(n)}</b><span>${standardFor(n)?'Rank locked until you log a weigh-in':'Not ranked (machine or cable)'} · best est. max ${kg(Math.round(best))} ${U()}</span></div></div>`;}

/* ==== 26-data-body.js ==== */
/* =====================================================================
   T2.6 Body diagram. Path data from react-native-body-highlighter v3.2.0
   (github.com/HichamELBSI/react-native-body-highlighter), used under its
   MIT licence, reproduced here:

   MIT License
   Copyright (c) 2022 ELABBASSI Hicham
   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:
   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.

   Only the SVG path strings are used (each stored once, rounded to 0.1);
   no React or other code from the package.
   ===================================================================== */
const BH_P=["M272.91 422.84c-18.95-17.19-22-57-12.64-78.79 5.57-12.99 26.54-24.37 39.97-25.87q20.36-2.26 37.02.75c9.74 1.76 16.13 15.64 18.41 25.04 3.99 16.48 3.23 31.38 1.67 48.06q-1.35 14.35-2.05 16.89c-6.52 23.5-38.08 29.23-58.28 24.53-9.12-2.12-17.24-4.38-24.1-10.61z","M416.04 435c-15.12.11-34.46-6.78-41.37-21.48q-1.88-3.99-2.84-12.18c-2.89-24.41-5.9-53.65 8.44-74.79 4.26-6.26 10.49-7.93 18.36-8.56q11.66-.92 23.32-.35c10.58.53 18.02 2.74 26.62 7.87 12.81 7.65 19.73 14.52 22.67 29.75 4.94 25.57.24 64.14-28.21 74.97q-12.26 4.67-26.99 4.77z","M264.21 435.53c-4.88-3.13-5.75-12.11-5.39-17.36q.03-.53.51-.75 1.8-.84 3.43.85 10.05 10.45 22.57 16.9c3.64 1.89 5.54 3.62 4.79 7.8q-.42 2.35-2.82 1.87-12.45-2.49-23.09-9.31z","M287.33 452.44c-4.05 4.46-10.38 11.38-16.28 14.3a.84.83 51.1 01-.9-.1c-6.29-5.17-12.54-18.97-14.21-25.09q-.91-3.34.85-8.81.12-.39.35-.05c2.41 3.65 4.59 7.74 8.67 9.76q10.18 5.05 21.27 9.01a.61.61 0 01.25.98z","M297.3 487.82c-7.36-4.23-16.68-11.37-20.55-17.57q-.32-.5.09-.92 8.72-9.04 19.84-17.87 1.46-1.17 2.81-1.67a.44.44 0 01.59.43c-.28 10.08-.4 20.42.65 30.43q.34 3.26-.68 6.15a1.9 1.9 0 01-2.75 1.02z","M257.35 456.18l13.68 16.63a1.86 1.82 22.9 01.4.95c.59 5.4-2.02 12.71-3.8 17.56q-.3.84-.84.13-11.85-15.55-9.77-35.17.04-.45.33-.1z","M271.69 494.07a1.53 1.52-61.8 01-.49-1.64l4.2-13.58a.98.98 0 011.51-.5c3.2 2.32 21.89 14.05 22.26 16.7q1.15 8.32.66 16.79a.9.9 0 01-1.34.73q-14.24-8.05-26.8-18.5z","M299.35 544.62c-7.52-6.03-16.15-13.43-24.23-21.24-6.93-6.7-6-17.19-4.88-26.06a.44.44 0 01.72-.28q13.31 11.88 28.41 21.38.43.27.6.75c2.33 6.49.95 18.37-.07 25.23q-.09.59-.55.22z","M299.09 575.53c-7.98-3.65-27.57-15.86-28.06-26.2q-.57-11.91.46-24.3a.36.36 0 01.67-.15q.84 1.36 2.17 2.54 10.59 9.45 21.68 18.31c4.37 3.49 4.34 6.46 4.16 11.74q-.3 8.82-.42 17.64-.01.72-.66.42z","M308.17 657.58c-7.39-.13-12.41-4.13-17.14-9.39q-11.86-13.22-23.92-26.37-.33-.36-.33-.85.09-23.18 1.81-46.22.53-7.13 2.49-14.41a.71.71 0 011.2-.3q11.54 12.06 25.82 21.1 3.36 2.12 3.62 5.17 2.06 23.67 3.86 47.36c.58 7.62 2.31 13.36 4.43 20.82q.47 1.66-.96 2.79-.39.31-.88.3z","M438.7 444.36c-2.09-4.03-.13-6.83 3.63-8.81 10.22-5.36 16.79-11 24.23-18.07a1.71 1.71 0 012.89 1.12c.33 4.74-.81 14.39-5.53 17.22-4.68 2.82-18.74 10.02-24.39 9.14q-.57-.09-.83-.6z","M457.39 466.73c-3.72-1.02-13.2-10.29-16.5-14.49a.52.52 0 01.24-.81q10.94-3.75 21.31-9c3.96-2.01 6.3-5.98 8.57-9.58q.38-.59.55.09c.82 3.33 1.54 6.17.38 9.58-2.55 7.44-7.62 18.79-13.66 24.01a.96.96 0 01-.89.2z","M428.43 487.22c-1.01-1.79-.82-4.55-.71-6.72q.78-15.08.48-30.27-.01-.59.55-.4 1.72.59 3.02 1.64 11.58 9.37 18.82 16.95c3.86 4.05-16.2 17.42-19.56 19.48a1.87 1.86 59.6 01-2.6-.68z","M470.76 456.28a.25.25 0 01.44.13q2.03 19.67-9.8 35.22-.37.48-.6-.08c-1.37-3.29-5.86-16.13-3.51-18.91q6.3-7.47 13.47-16.36z","M452.27 478.5c1.13.49 4.28 12.47 4.78 14.38q.14.5-.23.88-1.29 1.35-2.65 2.41-10.44 8.12-21.76 14.97-1.49.9-2.91 1.33a.81.81 0 01-1.05-.71q-.73-8.62.67-17.15.08-.47.44-.8c1.74-1.6 21.96-15.73 22.34-15.51a.58.03 31 00.37.2z","M428.22 519.14q.11-.36.43-.56 15.3-9.66 28.83-21.69a.43.42-22.6 01.71.29c.51 8.26 2.25 18.67-4.46 25.4q-11.8 11.84-25.03 22.09-.43.34-.49-.2c-.75-6.82-1.97-18.92.01-25.33z","M456.54 524.55a.04.04 0 01.07.02q1.52 13.67.41 27.4-.04.47-.28.88c-4.97 8.3-18.23 19.62-27.88 22.63q-.57.17-.58-.43-.05-10.31-.27-20.53-.1-4.8 2.63-7.09c8.54-7.13 18.56-14.62 25.9-22.88z","M418.89 657.11q-1.12-1.67-.43-3.63 3.27-9.38 4.04-18.23 1.97-22.81 3.58-45.65c.16-2.32.72-6.41 2.84-7.71q14.97-9.23 27.16-21.93.41-.42.71.08 1.29 2.15 1.53 4.2 3.23 27.74 3.13 56.8a1.3 1.28-24.5 01-.33.86q-12.74 13.93-25.55 27.75c-4.8 5.17-9.09 7.87-15.73 7.96q-.61.01-.95-.5z","M311.02 531.71a.23.23 0 01-.19-.21q-.39-10.47 1.9-20.76c1.26-5.69 7.66-9.9 13.1-12.9 9.09-5.01 18.93-11.15 28.56-14.92a1.24 1.21-42.6 01.94.03c3.28 1.52 4.78 3.87 4.82 7.68q.13 13.16-.15 26.31c-.08 3.85.78 8.39-.87 13.1q-.17.46-.59.72-2.65 1.65-4.29 1.82-21.06 2.22-43.23-.87z","M321 577.76c-5.17-.33-8.71-.44-10-6.26q-3.2-14.44-.59-27.83.11-.53.64-.63c7.58-1.44 13.62-2.45 22.45-4.56q11.5-2.76 23.94-1.88c3.67.26 3.3 3.46 3.4 6.21q.46 12.55-.33 26.94-.25 4.41-1.81 8.08-.21.49-.73.6-1.39.28-3.22.29-16.89.14-33.75-.96z","M347.73 429.25c7.46-3.61 10.5 6.27 10.99 11.52.48 5.06 3.46 30.61-2.78 32.93q-4.17 1.55-6.89 3.33-17.56 11.54-35.88 21.46a1.6 1.59-21.9 01-2.3-.98c-2.87-10.41-10.59-43.96 1.66-50.95 11.3-6.45 23.96-11.86 35.2-17.31z","M350.35 712.81c-29.15-9.93-37.98-100.69-39.47-126.61a.99.99 0 01.33-.8c3.58-3.26 27.61-1.47 34.62-.93 4.41.34 15.27 1.31 15.26 7.53-.05 40.77.64 82.05-1.96 122.72a1.29 1.29 0 01-1.86 1.08c-2.3-1.14-4.12-2.04-6.92-2.99z","M371.94 473.31c-5.46-2.59-2.97-24.26-2.77-29.56.25-6.8 2.41-18.63 12.64-13.8q16.26 7.67 32.34 15.72 6.18 3.1 7.13 10.05c.58 4.26 1.35 8.49 1.07 12.72q-.84 12.55-4.33 26.56-.54 2.16-1.1 3.44-.25.58-.81.31c-15.78-7.29-30.79-19.08-44.17-25.44z","M382.57 533.27c-4.17-.18-9.56-.3-13.15-2.69q-.17-.11-.24-.31c-1.82-5.55-.86-11.17-.96-15.66-.18-8.4-.78-17.36.06-25.71.29-2.85 1.88-4.42 4.15-5.79q.42-.26.91-.19 1.71.25 3.21 1.03 12.48 6.44 24.75 13.26c4.96 2.75 12.21 7.02 13.72 12.41q2.93 10.56 2.39 21.49a.77.76-1.8 01-.67.71q-16.89 2.18-34.17 1.45z","M373.75 578.69c-2.47 0-4.31.22-5-2.7-1.8-7.7-3.05-34.29-.19-38.81q.27-.43.77-.47 13.14-1.24 25.77 1.83c8.41 2.04 14.51 3.01 21.85 4.36a1.29 1.28.6 011.05 1.07q2.16 14.12-.73 28.07c-1.08 5.24-5.22 5.26-10.36 5.63q-14.26 1.04-33.16 1.02z","M416.32 584.73q1.14.41 1.07 1.62c-1.62 26.44-9.96 116.68-40.43 126.74-2.27.75-4.15 2.12-6.35 2.73q-1.18.33-1.3-.89-.86-9.2-1.06-17.75c-.83-35.67-.91-71.2-1.01-106.88q0-.5.31-.89c4.95-6.46 41.69-7.25 48.77-4.68z","M189.52 492.51c-2.43.62-7.38.57-7.51-3.08-.56-16.01-.42-35.49 5.11-50.26 3.19-8.54 13.89-30.22 23.27-32.72 10.08-2.68 12.68 16.59 12.6 22.8-.22 15.98-7.51 34.79-15.05 48.71-4.29 7.94-9.95 12.38-18.42 14.55z","M526.69 486.31c-9.9-8.61-17.75-33.21-20.65-47.73-1.41-7.06-1.34-29.61 8.58-32.16 10.33-2.66 23.81 25.34 26.6 32.91q2.6 7.04 3.6 16.13 1.62 14.66 1.66 32.28c.03 11.04-16.45 1.48-19.79-1.43z","M206.2 514.2c-5.41-.67-6.55-7.29-4.69-11.42 11.08-24.55 22.84-50.62 30.54-75.51 1.37-4.41 3.08-8.59 3.95-12.45q2.94-13.12 5.79-26.26.42-1.98 1.82-3.39a.52.52 0 01.81.1q1.04 1.69 1.94 4.56 4.63 14.65 5.15 24.92c.57 11.36-5.11 24.55-8.65 35.5q-7.69 23.78-20.25 45.39c-2.45 4.23-11.51 19.18-16.41 18.56z","M517.69 512.06c-20.07-22.12-28.95-51.73-38.01-79.03-3.27-9.87-3.58-19.18-1.34-29.38 1.29-5.88 2.49-13.03 5.61-18.52q.32-.57.72-.06 1.35 1.67 1.79 3.69c2.67 12.33 5.14 24.49 9.07 36.52 8.25 25.28 18.58 49.8 31.1 77.2q1.42 3.1 1.05 5.33c-.81 4.89-5.46 9.25-9.99 4.25z","M362.65 290.52q-1.14-1.37-1.86-3.41-5.33-15.15-12.14-29.75c-2.37-5.06-1.07-9.07-7.92-10.99q-1.01-.28.02-.47c5.98-1.08 15.25.91 21.33 2q2.37.42 4.81-.09 10.09-2.13 20.45-2.12a.37.37 0 01.08.73c-6.34 1.46-5.45 5.64-7.57 10.21q-6.1 13.1-11 26.69-1.3 3.62-2.9 6.81a1.99 1.99 0 01-3.3.39z","M354.01 315.07q-3.49-3.65-5.9-8.23c-6.46-12.3-11.03-25.42-16.12-38.77-2.92-7.66-1.98-19.44-1.61-27.6q.03-.58.47-.21c9.06 7.39 11.33 17.46 15.67 27.62 5.4 12.61 15.4 33.31 9.11 46.92a1 .99 35.5 01-1.62.27z","M345.77 316c-4.12-1.96-12.78-6.76-15.07-11.38-4.29-8.65-2.69-16.02-2.28-25.25a1 1 0 011.95-.28c4.29 12.42 10.5 24.4 15.71 36.61q.23.55-.31.3z","M372.75 314.71c-5.78-9.67 1.71-31.17 6.17-40.68 5.95-12.68 8.21-24.68 18.35-33.9a.49.49 0 01.82.35c.28 8.68.84 19.39-1.97 27.72-5.26 15.58-11.39 33.46-21.42 46.62a1.18 1.18 0 01-1.95-.11z","M398.01 278.49a.5.49 35.5 01.87-.14c2.01 2.7 1.62 11.6 1.61 15.13-.04 12.42-8.2 17.45-17.9 22.58a.35.35 0 01-.48-.46c5.51-12.02 11.85-24.46 15.9-37.11z","M285.01 307.01a.89.89 0 01-.11-1.64q19.44-9.61 35.65-24.8 1.68-1.57 3.31-.31.4.32.45.82 1.25 12.61-1.57 25.41c-.74 3.32-2.55 4.23-5.9 4.48q-16.02 1.24-31.83-3.96z","M414 311.19c-5.24-.12-7.81-.64-8.9-6.27q-2.33-12.09-1.17-23.94.06-.61.61-.89 1.66-.85 3.65.99 16.12 14.87 33.97 23.63 3.65 1.79-.27 2.89-13.88 3.91-27.89 3.59z","M274.06 311.69q3.94 2.77 4.33 8.14.04.48-.38.73c-9.98 5.88-24.35 7.45-28.82 19.75-2.31 6.36-.97 17.35-1.43 23.68q-.55 7.51-5.73 14.07-10.37 13.11-13.81 16.67c-3.41 3.53-6.81 1.76-10.69-.47-15.42-8.87-24.95-25.45-22.52-43.22 2.05-14.92 12.71-25.79 24.06-35.02 16.99-13.82 35.58-17.99 54.99-4.33z","M450.39 320.75q-.95-.52-.7-1.58c1.57-6.61 5.8-9.1 12.14-11.9 24.99-11.03 43.76 3.33 60.17 20.74 20.73 21.99 11.81 56.44-14.82 68.19-4.41 1.94-6.79-1.03-9.81-4.51-5.81-6.7-13.46-14.12-15.99-22.8-3.93-13.43 4.32-27.54-9.64-37.62q-8.22-5.93-17.99-9.08-1.84-.59-3.36-1.44z","M280.26 647.4c11.65 10.74 22.18 21.04 31.02 34.3 15.82 23.72 27.55 49.72 34.01 77.58 1.34 5.79-6.14 20.34-12.62 20.22q-.52-.01-.72-.49-.67-1.59-1.21-3.13c-14.68-41.71-27.96-79.71-46.87-117.01-1.9-3.74-3.05-7.33-4.06-11.2a.27.27 0 01.45-.27z","M331.64 898.32q-.17.57-.23-.02c-2.23-25.01-8.47-50.09-14.25-74.53q-19.4-82.1-42.46-163.69-.58-2.08.33-.13c19.88 42.53 38.94 86.51 51.64 132.07 9.49 34.06 15.59 71.67 4.97 106.3z","M334.46 789.17c1.56-2.63 14.39-20.38 16.2-20.37a1.71 1.7-89.2 011.7 1.76q-1.12 34.88-7.4 68.95c-.38 2.06-1.41 4.27-2.16 6.23q-.24.62-.34-.04-3.68-25.45-8.44-50.7c-.34-1.79-.63-4 .44-5.83z","M395.47 779.4c-5.7 1.33-11.34-11.87-12.46-15.86q-.61-2.18-.02-4.65 10.17-42.64 35.06-78.81c9.47-13.77 18.83-22.36 29.85-32.56q.55-.5.4.22-1.12 5.7-3.73 10.83c-19.44 38.38-33.3 79.2-47.77 119.65a1.84 1.83-86.4 01-1.33 1.18z","M453.65 658.99q.67-1.43.23.09-26.73 93.75-48.63 189.74c-1.98 8.7-3.66 17.9-5.44 26.84q-2.19 11.05-2.78 22.43a.15.15 0 01-.3.04c-8.18-24.48-6.74-51.98-1.87-76.86 11.07-56.49 34.44-110.42 58.79-162.28z","M377.91 768.67c1.49.84 1.76 1.49 2.66 2.66q6.16 8.04 12.23 16.13c1.88 2.52 1.97 4.18 1.38 7.45q-4.57 25.23-8.43 50.57-.11.71-.4.05-1.89-4.29-2.54-8.09-5.57-32.28-6.98-65.01-.09-2 .81-3.44a.95.94 30.8 011.27-.32z","M292.42 935.6q-.95-.52-1.57-1.4-4.1-5.79-7-13.53-7.8-20.79-13.3-42.33c-9.06-35.53-19.33-71.36-25.03-107.59-5.33-33.86 4-74.19 20.7-103.37q.35-.62.53.07c14.44 55.57 39.03 107.94 41.45 165.34 1.11 26.34.66 52.96-3.6 79.03-.63 3.83-4.73 27.81-12.18 23.78z","M275.11 942.93q-2.42-2.18-3.57-5.24c-3.98-10.61-7.68-21.02-12.81-31.32-7.85-15.76-10.77-34.56-13.2-51.46-2.11-14.63-2.31-31.47-3.93-47.18-.22-2.16-1.04-12.78.46-13.79q1.36-.92 2.08.55c1.5 3.08 3.12 6.12 3.66 9.58q8.21 52.38 26.36 102.15c2.87 7.87 9.98 30.5 1.85 36.74a.71.7-42.5 01-.9-.03z","M322.69 945.72c-3.73 6.14-10.77-2.43-12.6-5.6-3.16-5.47-2.62-14.93-1.78-20.81 4.03-28.09 5.6-52.81 3.48-80.78q-.06-.79.28-.08 15.77 32.83 14.26 68.9c-.4 9.54-2.94 22.48-2.91 34.13q.01 3.02-.73 4.24z","M437.82 933.52c-8.9 14.18-15.15-26.74-15.46-29.25q-5.26-43.04-1.19-86.08c4.9-51.8 26.91-99.32 40.38-150.92q.18-.66.5-.06c17.25 31.67 25.39 68.28 20.54 104.36q-2.29 17.02-8.71 42.76-7.56 30.25-15.2 60.47-6.13 24.25-15.06 47.61-1.83 4.79-5.8 11.11z","M451.79 942.6c-9.95-10.01 4.97-42.91 8.94-55.41q12.55-39.53 19.27-80.47c.49-2.97 2.64-12.34 5.41-13.28a.83.83 0 011.09.64q.74 4 .45 7.92c-1.99 26.52-3.37 58.99-11.01 87.73q-2.53 9.5-7.46 18.8c-4.38 8.24-6.97 16.72-10.08 25.27q-1.66 4.54-4.55 8.63a1.35 1.35 0 01-2.06.17z","M406.69 946.81c-3.24-2.77-1.48-10.64-2.01-14.71q-2.23-17.18-2.57-22.16c-1.75-25.07 3.61-49.11 13.98-71.92q.23-.51.2.05c-1.2 19.15-1.28 38.18.83 57.38q1.68 15.4 3.39 30.8c.43 3.92-.31 9.71-2.09 13.33-1.62 3.28-7.58 10.77-11.73 7.23z","M297.69 1008.37c-7.27 7.29-16.34 3.42-19.64-5.18q-6.18-16.11-9.57-30.68c-1.99-8.6-2.24-19.68 9.72-19.91q13.12-.24 26.05 2.15 1.71.32 3.29 1.02a1.17 1.15 4.2 01.63.72c3.17 10.27 2.5 23.36.05 33.69q-2.37 10.01-10.53 18.19z","M288.03 1059.54c-6.99-5.81 13.75-46.43 17.3-53.91q7.3-15.38 10.9-32.01c.74-3.42 2-6.31 4.18-8.64a1.36 1.35 54.7 012.23.39c3.97 9.09 1.66 13.86-1.67 24.65q-10.23 33.19-27.2 63.57-1.8 3.23-4.2 5.84a1.13 1.12-49 01-1.54.11z","M430.44 1008.31c-12.92-12.62-14.34-33.49-10.92-50.31.31-1.53 1.09-2.53 2.73-2.86q11.44-2.25 23.08-2.59c14.13-.42 17.31 5.67 14.54 18.63q-3.13 14.69-9.12 30.37c-3.45 9.03-11.63 15.25-20.31 6.76z","M438.96 1059.52q-2.25-1.89-3.8-4.64-20.15-35.92-31.06-75.66-2.11-7.68 1.95-14.16a1.16 1.16 0 011.91-.08c2.26 3.06 3.4 5.4 4.26 9.37 3.98 18.54 10.94 32.53 20.07 51.09 3.51 7.14 11.38 26.16 8.5 33.61a1.16 1.16 0 01-1.83.47z","M263.52 973.59a.6.6 0 011.09-.14q1.38 2.22 1.83 5.06c7.87 49.97 18.01 99.59 25 149.68q4.63 33.19 4.31 67.55-.04 3.45-2.15 5.76-.4.44-.75-.03-1.89-2.58-3.08-5.51c-11.63-28.6-20.46-58.12-24.26-88.68q-4.96-39.97-5.72-69.53c-.13-5.27-.17-12.59.35-18.98q1.7-20.77 2.52-41.6c.04-1.16.52-2.43.86-3.58z","M463.39 973.68a.7.7 0 011.25-.1c.27.46.64 1.34.68 1.93q1.26 20.88 2.53 41.76.66 10.82.39 19.98-1.23 40.77-7.51 82.25c-3.91 25.87-12.19 51.55-21.96 75.76q-1.13 2.79-3.27 6.13-.29.44-.71.12c-2.68-2.06-2.32-6.7-2.29-10.32.26-31.03 2.71-55.52 8.76-91.4q9.27-55.06 18.94-110.05c.8-4.5.99-10.52 3.19-16.06z","M252.09 1032.57c.24-3.71 2.14-22.17 4.63-24.18a1.03 1.02-17.9 011.67.85c-.45 7.89-1.27 16-1.49 23.45q-.57 18.93-.66 37.88-.02 3.63.34 6.85c2.08 18.76 5.56 37.32 9.3 55.8 3.82 18.84 9.13 37.64 13.11 56.63q2.44 11.68 2.08 17.95c-.32 5.7-3.08 20.49-8.51 23.92a.62.62 0 01-.84-.16q-1.2-1.65-.95-3.55c.92-7.26 1.45-14.15-.3-21.52q-8.25-34.74-13.62-59.06c-1.86-8.44-3.17-17.18-3.93-26.3q-3.69-44.24-.83-88.56z","M315.01 1025.17a.16.16 0 01.32.02c4.06 25.75 8.98 52.72 8.71 77.81q-.13 12.06-5.74 26.31c-7.2 18.3-8.93 38.57-15.95 56.93q-.18.48-.21-.03c-1.87-34.47-5.67-65.91-8.56-103.28q-.97-12.49 4.44-23.14 7.47-14.69 15.14-29.29c.81-1.55 1.35-3.62 1.85-5.33z","M455.5 1231.67c-7.13-5.81-9.23-24.34-8.2-31.86 1.41-10.32 4.63-23.14 7.98-36.33q9.54-37.46 15.15-75.74c2.86-19.5 1.53-40.15.75-59.8-.22-5.67-.98-12.51-1.23-18.75a.97.97 0 011.87-.4c.35.86.92 1.76 1.12 2.68q2.96 14.31 3.31 20.53 2.37 43.28-.49 84.75-1.21 17.42-5.43 35.77-6.33 27.51-12.84 54.98-2.01 8.49-.11 18.36c.36 1.9.11 3.95-.68 5.55a.79.79 0 01-1.2.26z","M412.77 1025.44a.14.14 0 01.27-.04c4.88 11.62 10.93 22.01 17.28 34.78 4.07 8.19 4.71 14.41 4.1 24.25-2.13 34.3-6.27 68.85-8.45 101.59q-.05.69-.31.05-1.48-3.67-2.28-6.75c-4.34-16.75-8.78-38.38-16.39-57.57q-1.4-3.55-2.2-10.11c-1.78-14.73-.2-31.24 2.04-45.88q3.06-20.02 5.94-40.32z","M127.23 683.05c-4.07-2.12 1.27-27.07 2.25-31.57 4.98-23.03 9.17-46.17 13.91-69.25q1.53-7.47 2.13-15.13c.93-12.09.81-22.15 6.23-31.59 7.1-12.33 13.54-29.16 26.1-36.73a1.98 1.97 62.7 012.84.91c1.92 4.48 1.93 8.28 2.06 14.15.44 19.77-1.3 41.04-8.72 59.67-11 27.62-22.22 55.21-32.62 82.91-4.04 10.76-7.56 20.66-12.82 26.39q-.59.65-1.36.24z","M201.5 527.4a.84.84 0 01.67.65c3.98 17.15-2.93 39.36-10.95 54.41-4.6 8.63-13.06 20.43-18.21 31.33q-13.21 27.92-24.58 56.64-2.51 6.35-6.61 11.02a1.43 1.43 0 01-2.5-.81q-.36-3.78.84-7.17 10.31-29.18 21.57-57.99c6.32-16.18 14.55-31.65 20.66-47.87 3.69-9.82 5.36-22.36 7.32-30.62 1.49-6.27 4.19-11.06 11.79-9.59z","M207.33 540.4a.6.59-63.1 011.03-.34l5.38 6.02q.4.45.33 1.06-.52 4.1-1.29 5.84-6.91 15.65-13.69 31.35c-5.41 12.53-16.33 28.4-23.51 44.89-8.3 19.08-16.03 39.32-26.75 57.16a.36.36 0 01-.62 0l-.19-.32q-.17-.28-.06-.59 10.08-29.91 23.05-58.65 2.9-6.42 5.47-11.21c4.62-8.59 10.86-16.17 14.62-23.02q13.23-24.13 16.23-52.19z","M600.08 683.04c-5-4.14-8.97-15.46-11.29-21.56-5.82-15.25-11.38-30.55-17.58-45.7q-9.15-22.39-18.02-44.89c-5.58-14.19-7.32-31.42-7.99-46.57-.29-6.44-.68-19.43 2.67-25.02a1.71 1.71 0 012.25-.63c6.72 3.52 11.29 9.96 14.87 16.5q6.25 11.38 12.68 22.66c1.97 3.45 2.93 7.66 3.41 12.06 1.16 10.6 1.55 21.29 3.66 31.65 3.93 19.29 7.38 38.63 11.47 57.92 1.5 7.07 9.3 39.08 5.12 43.5a.91.91 0 01-1.25.08z","M586.58 681.46q-4.35-4.47-6.75-10.61-11.35-28.91-24.59-57.01c-5.72-12.13-14.32-22.86-19.97-35.1-7.1-15.36-12.9-33.32-9.27-50.31a1.44 1.43-87.1 011.23-1.12c7.47-.88 9.29 2.88 11.02 9.2 3.39 12.42 4.76 25.91 9.75 36.7 15.55 33.65 27.61 64.94 39.31 98.42 1.13 3.24 2.05 5.47 1.62 9.04a1.38 1.37 26.3 01-2.35.79z","M579.58 686.43q-3.92-5.77-6.87-12.13-8.05-17.34-19.75-44.5-2.68-6.24-6.46-13.62c-5.14-10.05-13.15-22.36-17.34-31.85q-9.55-21.68-13.66-31.36-1.09-2.58-1.33-5.87-.04-.61.37-1.07l5.24-5.85a.69.69 0 011.2.4q2.74 27.05 15.49 50.75 1.7 3.17 8.26 12.86 7.02 10.39 12.18 21.88 8.71 19.41 20.19 50.1 2.22 5.92 3.13 9.98a.36.36 0 01-.65.28z","M100.98 745.85c-9.03-6.62-15.78-13.18-13.3-24.59 2.67-12.29 15.01-20.6 25.37-26.21 7.76-4.21 18.22-1.68 26.15.97 7.14 2.39 11.11 6.16 11.1 13.86q-.04 18.51-4.75 36.37c-5.47 20.76-34.48 6.99-44.57-.4z","M53.81 746.32a.91.91 0 01-.74-.95c.14-2.49-.23-6.34 2.25-7.8 4.66-2.71 11.37-5.53 14.15-10.3q6.32-10.86 16.56-20.3 1.27-1.17.64.44c-1.45 3.73-2.86 7.21-3.87 11.59-2.76 11.9-14.62 30-28.99 27.32z","M87.21 745.05c1.44.46 8.14 2.66 8.61 4.55 1.26 5.12-4.42 8.54-7 12.25-7.73 11.1-15.12 23.38-24.25 33.28a1.22 1.22 0 01-2.11-.86c.11-3.93.38-7.1 2.43-10.65q10.27-17.71 19.31-36.11.32-.65 2.13-2.27.38-.35.88-.19z","M108.11 758.12a2.16 2.16 0 011.07 2.87q-10.49 22.55-19.92 45.81c-1.45 3.56-4.37 5.15-7.82 6.04a1.35 1.34-8.1 01-1.69-1.26c-.11-3.05.37-5.87 1.58-8.9q8.1-20.28 15.15-40.96c.41-1.2.62-3.33 1.69-4.85a1.21 1.21 0 01.91-.49q4.72-.21 9.03 1.74z","M134.09 799.9q-1.16-1.7-1.41-3.73-2.1-17.07-1.18-34.29.03-.6.61-.75l6.93-1.85q.68-.19.65.52-.51 10.9-.85 21.71c-.28 8.58.1 12.65-4.17 18.4a.36.36 0 01-.58-.01z","M108.13 814.65a1.48 1.48 0 01-1.62-1.47c-.02-2.83-.14-5.66.32-8.53q2.9-17.79 5.4-35.65.53-3.84 1.58-7.56a.66.66 0 01.76-.48l7.26 1.24a.97.97 0 01.78 1.14q-4.76 23.96-9.1 46.26-.9 4.64-5.38 5.05z","M591.31 755.99c-8.06-2.93-8.66-9.76-10.28-17.06q-3.22-14.42-3.1-29.3.04-4.06 1.46-6.55c4.34-7.57 18.16-9.91 25.63-10.35 8.75-.51 18.37 6.96 24.99 12.27q8.92 7.17 10.74 17.52c2.45 13.89-12.11 23.41-22.7 29.04-6.95 3.69-18.63 7.39-26.74 4.43z","M641.97 706.78q10.85 9.65 17.61 21.91c1.63 2.97 9.74 6.76 12.87 8.59 2.9 1.7 3.03 4.81 2.55 8.5q-.06.42-.48.49c-8.16 1.32-11.99-1.93-17.72-7.23-10.35-9.58-10.5-20.33-15.33-31.9q-.54-1.29.5-.36z","M638 760.07c-2.54-3.42-7.52-6.03-5.44-11.11q.18-.44.61-.63l7.41-3.3q1.29-.58 2.05.62 3.33 5.23 5.69 10.04 6.84 13.94 14.71 27.33c1.35 2.29 4.28 10.16 2.25 12.11a1.22 1.22 0 01-1.77-.08c-9.43-10.98-16.85-23.36-25.51-34.98z","M647.83 812.68c-4 .24-7.71-2.87-9.11-6.38q-9.28-23.27-19.74-45.33a2.05 2.05 0 01.92-2.71q4.5-2.28 9.62-1.7a1.09 1.07 83.8 01.89.73q7.5 23.06 16.57 45.5 1.8 4.46 1.5 9.24a.7.7 0 01-.65.65z","M596.17 761.18a.84.84 0 01.62.81c-.01 4.86.95 35.3-2.71 37.67q-.49.32-.82-.17-3.41-5.21-3.51-8.49-.45-15.62-1.16-31.23-.03-.72.66-.52l6.92 1.93z","M621.09 814.28c-4.35 1.91-5.92-3.77-6.5-6.56q-4.52-21.91-8.88-43.95a1.41 1.41 0 011.14-1.66l6.8-1.18a.92.92 0 011.06.76q2.79 16.32 5.09 32.91c.85 6.17 2.2 12.25 1.8 18.95q-.03.52-.51.73z","M291.88 1208.11c5.48-1.03 11.85 5.55 13.38 10.37q2.45 7.74 1.47 16.83-.09.83-.45.08c-4.31-9.05-8-16.99-15.39-23.88a1.98 1.98 0 01.99-3.4z","M275.88 1270.94c-4.41-3.87-7.4-7.17-4.91-13.37q4.78-11.92 5.49-21.32.62-8.27 6.22-12.84c9-7.33 20.8 15 23.1 22.1 2.55 7.91 4.83 16.36 4.49 24.5-.31 7.14-2.02 17.4-6.49 23.1q-.3.38-.53-.05c-5.67-10.74-18.6-14.41-27.37-22.12z","M430.92 1209.12c2.24-1.35 10.54-2.02 6.02 2.65q-9.99 10.32-14.82 23.8a.28.28 0 01-.55-.08c-.52-10.27-.48-20.45 9.35-26.37z","M445.01 1223.26c8.45 6.56 6.46 16.66 9.35 25.59q1.76 5.43 3.47 10.88c3.84 12.26-27.75 21.49-32.21 32.42q-1.02 2.51-2.17.05c-6.91-14.82-6.79-29.36-1.78-44.58q2.82-8.57 8.02-16.04c3.02-4.35 9.61-12.76 15.32-8.32z","M264.5 1334.5c-3.98-.34-18.59-4.25-19.04-9.44a1.4 1.4 0 01.27-.94c9.66-13.03 20.9-25.49 28.65-39.78q.25-.47.78-.37 9.76 1.78 17.73 7.65a1.19 1.18 43 01.07 1.86c-1.32 1.11-1.65 2.62-1.06 4.35 2.96 8.57-.92 16.55-4.81 25.34-1.79 4.06-1.76 8.99-2.81 13.62a1.56 1.56 0 01-1.99 1.14q-8.36-2.64-17.79-3.43z","M291.87 1340.12c-2.25-2.64-2.07-5.93-.78-9.35q3.34-8.88 4.02-18.35.43-6.02 1.25-8.74 1.32-4.37 3.45-8.22a.66.65 53.7 011.21.19q1.97 9.26 6.28 17.3c2.59 4.85-.82 11.49-2.92 16.14a1.81 1.78-35.8 00-.16.94q.42 4.3-1.9 7.94-.22.33-.61.43l-8.79 2.06a1.06 1.06 0 01-1.05-.34z","M444.66 1337.65q-1.08-1.3-1.28-3.09c-.52-4.48-.73-8.39-2.77-12.64-3.51-7.31-7.06-16.37-4.43-23.19.77-1.99.92-3.79-.76-5.13a1.29 1.28 46.4 01.04-2.04q7.96-5.76 17.59-7.64.46-.1.69.32c7.25 13.1 17.21 24.83 26.45 36.56q1.11 1.41 2.51 3.8a1.17 1.14-51 01.09.95c-1.75 5.01-12.93 7.89-17.77 8.55q-9.87 1.36-19.54 3.82a.82.8-26.2 01-.82-.27z","M426.94 1338.55c-2.01-.34-2.96-5.48-3-7.12-.15-6.02-6.29-11.65-3.12-17.89q4.35-8.53 6.34-17.75a.78.78 0 011.47-.17c2.12 4.52 4.18 9.08 4.35 14.33q.35 10.43 3.97 20.24c1.19 3.22 1.52 5.83.39 8.78a2.32 2.31 19.3 01-2.87 1.38q-3.44-1.09-7.53-1.8z","M 418.91 167.68 c 3.92 -1.77 6.58 0.47 7.06 4.32 c 1.48 11.93 -4.92 26.67 -11.75 36.45 c -2.21 3.17 -3.86 0.17 -4.74 -1.76 a 0.38 0.38 0 0 0 -0.73 0.16 c 0.02 8.31 1.01 17.01 -3.36 24.53 c -0.167 0.293 -4.39 4.62 -10.799 9.508 c -23.591 18.112 -41.591 16.112 -61.446 -0.797 c -4.736 -3.649 -5.925 -5.041 -8.805 -7.621 c -5.66 -5.07 -5.28 -17.38 -4.47 -24.92 c 0.05 -0.51 -0.468 -0.892 -0.933 -0.687 a 0.653 0.653 0 0 0 -0.357 0.397 c -0.57 1.69 -2.24 4.05 -4.07 1.48 c -6.2 -8.71 -16.02 -28.53 -11.19 -38.98 c 1.68 -3.627 3.733 -3.91 6.16 -0.85 a 182.853 182.853 0 0 1 3.78 23.29 a 1.02 1.02 0 0 0 1.56 0.77 c 2.79 -1.75 2.61 -18.93 2.63 -24.22 c 0.02 -4.53 1.12 -8.94 3.8 -13.1 c 4.36 -6.76 4.86 -11.51 5.57 -19.82 c 0.47 -5.53 4.34 -8.12 9.77 -8.21 c 6.39 -0.12 12.69 -0.07 19 -0.93 c 4.02 -0.55 7.4 -1.43 11.53 -0.75 c 6.7 1.1 13.44 1.64 20.22 1.62 c 4.607 -0.013 7.523 0.227 8.75 0.72 c 5.96 2.37 5.56 9.73 6.11 15.22 c 0.44 4.34 2.097 8.447 4.97 12.32 c 6.57 8.88 2.19 25.6 5.64 36.36 a 1.14 1.14 0 0 0 2.22 -0.23 c 0.887 -8.36 2.18 -16.45 3.88 -24.27 z z z z","M418.91 167.68q-2.55 11.73-3.88 24.27a1.14 1.14 0 01-2.22.23c-3.45-10.76.93-27.48-5.64-36.36q-4.31-5.81-4.97-12.32c-.55-5.49-.15-12.85-6.11-15.22q-1.84-.74-8.75-.72-10.17.03-20.22-1.62c-4.13-.68-7.51.2-11.53.75-6.31.86-12.61.81-19 .93-5.43.09-9.3 2.68-9.77 8.21-.71 8.31-1.21 13.06-5.57 19.82-2.68 4.16-3.78 8.57-3.8 13.1-.02 5.29.16 22.47-2.63 24.22a1.02 1.02 0 01-1.56-.77q-1.14-11.78-3.78-23.29-1.48-6.99-1.9-9.7c-2.49-15.94.13-40.13 13.53-51.15 9.39-7.72 28.53-11.63 40.37-11.51 4.2.05 8.74-.3 12.68.22 13.82 1.82 31.67 5.83 39.42 18.92 9.01 15.21 9.88 35.14 5.33 51.99z","M1022.74 290.63a.62.61 25.9 01-.36-1.03q1.71-1.83 4.11-3.11c8.19-4.35 19.4-8.3 23.38-17.48q8.48-19.57 8.22-40.85-.05-4.38.57-5.76c1.98-4.38 9.65-3.66 13.85-2.91 4.3.76 4.71 3.25 4.68 7.3q-.2 24.11-.88 48.2c-.12 4.25 1.6 15.84-4.88 16.32-14.57 1.08-32.6 1.81-48.69-.68z","M1095.75 291.46c-4.3-.25-4.9-3.99-4.95-7.71q-.46-29.47-1-58.94c-.13-7.39 11.74-6.23 15.99-4.85 4.2 1.36 3.01 6.89 2.88 10.79-.28 8.88 5.15 41.1 15.32 46.78q8.6 4.81 17.27 9.51 1.97 1.07 3.26 2.36a.8.79 63.6 01-.45 1.35c-16.12 2.17-33.78 1.56-48.32.71z","M1071.06 308.94c5.6 4.92 6.96 17.83 7.43 24.88q1.5 22.3.93 44.68-1.2 46.76-5.66 94a.57.56 3.7 01-.59.51q-.68-.03-.94-1.01-4.29-15.9-9.79-25.19c-10.24-17.31-18.8-31.84-25.59-49.4-10.19-26.38-15.6-54.28-26.46-80.58q-3.07-7.43-7.61-14.07-.3-.43.2-.6 12.47-4.28 25.48-4.85c5.54-.25 12.15.86 18.32 1.41 9.7.87 16.77 3.6 24.28 10.22z","M1163.98 302.12a.43.43 0 01.22.65q-7.08 10.77-11.41 23.37c-10.53 30.61-17.8 62.94-31.3 91.07-5.11 10.64-15.17 25.22-20.12 36.26q-4.08 9.08-6.59 18.83a.77.77 0 01-1.51-.12q-4.27-45.15-5.52-90.99c-.56-20.28-.74-39.92 2.75-60.43 1.04-6.13 2.77-9.98 7.85-13.85 9.8-7.48 18.02-7.73 30.1-9.11 12.02-1.39 23.92.4 35.53 4.32z","M980.66 319.58c.19.14.55.19.65.32a.8.8 0 01-.16 1.15c-6.78 4.75-15.26 9.77-20.03 15.58-6.41 7.78-8.76 16.96-9.44 27.04-.39 5.92-1.68 9.5-5.59 13.43-10.02 10.08-19.04 16.47-31.14 20.41q-.75.25-.75-.55.19-18.4-.09-36.3-.14-9.4 1.07-14.22c4.04-16.07 22.8-33.85 39.68-35.64 9.99-1.06 17.34 2.46 25.8 8.78z","M1227.3 316.44c14.62 9.44 25.48 21.03 25.46 39.51q-.02 20.56-.01 41.37a.37.37 0 01-.51.35c-5.08-2.06-10.41-3.98-14.9-6.97-7.84-5.24-21.14-14.95-21.77-24.95-.69-10.75-2.81-20.85-9.76-29.25-4.68-5.65-12.96-10.58-19.6-15.26q-1.23-.87.01-1.71c4.6-3.13 9.91-6.78 15.25-7.98q13.58-3.03 25.83 4.89z","M987.06 381.44c-8.48-5.06-14.14-13.28-18.82-22.92q-5.3-10.92-6.46-14.04c-1.49-4.01 35.14-19.22 39.61-20.97q2.75-1.08 4.33-.72c4.33.96 6.61 9.96 7.46 13.7q5.43 23.89 14.65 55.74.78 2.7-.88 4.39c-5.37 5.5-34.69-12.08-39.89-15.18z","M1017.44 583.31q-9.11-9.57-16.97-22.03-2.28-3.62-2.91-7.25c-3.28-18.82-5.77-38.04-10.52-56.55-3.53-13.73-4.74-25.19-6.61-41.43-.85-7.35-5.67-13.34-8.22-18.75q-4.93-10.47-6.44-22.88-.33-2.72 1.89-1.11c7.25 5.27 16.36 6.16 26.91 7.56 8.86 1.19 23.41-3.18 28.94-10.76 3.34-4.58 4.7-6.5 8.86-8.77a.67.66-26.4 01.92.3q10.02 21.8 19.93 43.78c2.56 5.69 12.11 15.88 10.77 21.83-3.65 16.09-9.88 31.96-16.24 47.13-9.72 23.21-18.61 46.72-27.2 70.36q-.24.67-.88.35-1.03-.52-2.23-1.78z","M1017.71 404.73c-23.86 13.25-54.31 7.11-60.45-22.75-1.2-5.81-2.5-15.84.64-20.55 3.63-5.44 7.17 4.18 8.17 6.14 7.71 15.14 31.62 29.16 48.2 31.13q1.84.21 5.26 2.06.4.21.26.64-.86 2.65-2.08 3.33z","M1141.45 397.63a2.17 2.14-3.6 01-1.88-1.64q-.71-2.97.18-5.95 8.74-29.19 11.75-43.29c1.73-8.11 3.07-16.77 6.94-22.08 1.92-2.62 4.28-2.27 7.19-1.15q20.52 7.9 39.09 18.77a1.37 1.36 25.9 01.58 1.67c-6.05 15.46-12.98 30.84-28.43 39.45-9.45 5.26-25.83 15.17-35.42 14.22z","M1149.69 404.8q-2.04-1.15-2.45-3.5-.09-.53.41-.75c4.64-2.04 9.78-2.51 14.63-3.87 11.01-3.1 22.03-10.83 30.34-18.57q6.33-5.89 7.58-8.93c1.02-2.49 3.79-9.5 7-9.46q.52.01.87.39 2.71 3.01 2.81 7.2c.33 13.77-2.24 26.93-13.26 35.95-13.88 11.36-33.12 9.94-47.93 1.54z","M1161.19 419.98c6.1 1.57 11.6.99 17.75.06 8.36-1.27 14.83-2.76 21.34-7.27a.54.53 74.1 01.84.47q-.64 11.88-5.76 22.85c-2.42 5.2-6.64 10.84-8.04 16.67q-1.02 4.24-1.43 8.92-1.64 18.72-6.34 37.47c-4.73 18.91-7.13 38.67-10.8 57.85q-.24 1.24-2.2 4.3c-4.57 7.14-12.22 19.43-19.34 23.88a.44.43-25.6 01-.64-.22c-8.26-22.57-16.6-45.11-25.91-67.23-6.67-15.85-13.27-32.14-17.27-48.42q-1.58-6.41 2.91-12.01 5.21-6.51 8.57-14.14 9.25-21 19.01-41.64a.47.47 0 01.65-.21q6.17 3.37 9.51 9.64c2.45 4.6 12.22 7.75 17.15 9.03z","M931.03 442.29c-2.01 2.57-6.52 9.71-10.12 9.17q-.52-.08-.8-.52-1.35-2.09-1.84-4.44c-2.25-10.87-3.28-22.88 1.35-33.38 5.45-12.33 18.27-23.68 29.61-31.2a.47.46 68.7 01.71.32l6.42 38.52q.09.54-.26.97c-.47.58-1.12 1.52-1.71 1.94q-9.11 6.58-18.08 13.36-2.9 2.2-5.28 5.26z","M958.15 427.11a.41.41 0 01.55.27q4.44 16.16-2.23 31.41-3.37 7.73-5.91 19.98c-1.51 7.28-8.93 12.21-11.81 18.82-2.42 5.56-2.41 12.5-3.51 16.66-2.14 8.06-8.51 14.15-13.91 20.13a.93.93 0 01-1.54-.25q-.57-1.3-.75-2.89c-1.93-16.91 2.52-33.52 5.71-49.99 2.16-11.21-1.54-24.15 9.68-34.59q9.54-8.86 19.55-17.23c1.3-1.08 2.7-1.72 4.17-2.32z","M903.57 519.67a1.84 1.82-5.4 01-1.12-.92q-3.54-6.97-3.68-15.19c-.37-21.2 3.8-42.53 9.5-63.44q.33-1.23.92-.1 4.64 8.78 8.6 18.67c2.88 7.21 4.19 12.98 1.88 20.57q-6.07 19.96-14.02 39.23-.65 1.58-2.08 1.18z","M1213.94 424.56q-2.02-1.5-3.08-3.02-.31-.46-.22-1 3.32-19.22 6.42-38.46.09-.56.56-.25 14.9 9.82 24.8 22.71c9.8 12.75 9.72 30.37 5.41 45.13a2.62 2.62 0 01-3.76 1.57c-3.26-1.77-6.22-6.71-8.62-9.67-5.24-6.46-14.75-12-21.51-17.01z","M1246.2 534.5q-.95-.3-1.75-1.22c-4.65-5.4-9.13-9.88-11.46-15.51-2.96-7.13-1.37-15.5-5.64-22.09-4.06-6.26-8.72-9.91-10.89-17.58-1.62-5.68-2.81-11.46-4.97-17.02-4.56-11.69-6.45-20.86-3.33-33.56a.59.58-74 01.75-.42q1.69.56 3.22 1.79 11.23 9.08 21.54 19.18c5.39 5.28 6.92 10.13 7.24 18.16.9 22.52 10.62 44.97 6.59 67.49a1.01 1 13.9 01-1.3.78z","M1258.43 439.96q2.01 5.38 3.1 10.68c3.58 17.36 7.13 34.77 6.89 52.61q-.11 8.3-3.94 15.61a1.61 1.6 33.4 01-2.44.5c-1.45-1.19-1.9-3.58-2.43-4.94q-9.23-23.41-13.19-38.15c-2.63-9.81 6.82-27.63 11.53-36.35q.28-.5.48.04z","M986.76 627.1c-3.13-13.13-7.31-49.77 7.27-58.07 2.4-1.37 4.8-.82 6.7 1.29 6.15 6.8 16.22 18.56 18.77 28.15a1.35 1.3 52.6 01-.11.98c-2.51 4.53-9.96 8.09-15.83 11.36q-5.47 3.06-11.33 10.52c-1.23 1.56-2.6 4.3-4.5 6.06a.59.58-28.2 01-.97-.29z","M1023.15 607.96a2.06 2.04-74.3 01-.94-1.69c-.17-10.98 5.04-24.58 8.79-34.9q15.61-42.83 36-83.59a1.11 1.1-62.5 011.51-.48c1.25.66 3.21 12.98 3.46 15.08q6.94 59.25 2.82 116.88-.62 8.66-3.1 19.37-.13.53-.59.24l-47.95-30.91z","M1090.76 581.75q.62-5.16 0-10.27.22-29.79 3.05-59.5 1.1-11.58 3.91-22.88.31-1.27.44-1.43 1.08-1.43 1.88.17 23.38 46.97 40.14 96.18c1.8 5.28 5.84 16.69 4.38 22.96a1.64 1.64 0 01-.71 1.01l-47.63 30.72q-1.12.72-1.34-.6-4.54-28-4.12-56.36z","M1151.19 603.31q-5.39-3.38-2.19-9.05 8.03-14.22 17.88-24.62c3.49-3.69 9.04.89 10.97 3.99q2.92 4.66 3.8 10.14 3.5 21.77-1.21 43.02a.96.96 0 01-1.77.28c-6.92-11.85-16.03-16.56-27.48-23.76z","M878.44 534.38a.15.15 0 01.18-.13c.47.12 6.68 15.77 7.07 17.22q6.66 24.73 5.52 50.29c-.4 8.9-3.45 17.35-6.64 25.55-7.94 20.38-17.41 41.88-29.59 60.09a1.04 1.02-54.2 01-1.49.25c-.34-.26.37-1.45.47-1.83q5.58-20.8 8.97-42.08 8.65-54.15 15.51-109.36z","M893 518.93a.39.38 24.6 01.69-.25q5.97 7.83 13.11 15.27c8.08 8.4 1.41 28.73-5.88 37.12a1.05 1.05 0 01-1.63-.05c-6.09-7.93-5.41-18.74-4.97-28.44.36-8.12-.76-15.7-1.32-23.65z","M869.06 547.19c2.16.36 1.67 6.21 1.57 7.8q-2.54 38.84-9.11 77.16c-3.04 17.71-8.47 41.3-22.09 54.09a.38.38 0 01-.62-.41c14.51-40.44 19-84.26 26.8-126.31q.9-4.88 1.48-10.82.18-1.81 1.97-1.51z","M864.24 682.58q15.09-28.18 25.12-58.55c8.14-24.63 13.67-42.4 20.79-60.35q3.31-8.37 12.08-9.63c1.35-.2 3.68-.75 4.86.21q1.13.93.61 2.3-5.8 15.45-12.04 29.88c-5.79 13.39-14.92 28.68-20.32 40.14-6.12 13-28.07 59.18-31.64 56.64a.21.21 0 01.03-.36q.15-.07.34-.13.12-.04.17-.15z","M1272.99 519.43c.27-.33.33-.75.75-1.05a.32.32 0 01.5.29c-.7 7.22-1.77 14.33-1.66 21.54.13 8.94 2.13 24-5.35 31.17q-.37.35-.73 0c-7.63-7.55-14.2-28.29-6.52-36.92q6.6-7.41 13.01-15.03z","M1312.82 688.04c-4.78-6.01-7.2-10.8-11.76-19.56q-12.39-23.79-21.03-47.53c-4.86-13.36-5.22-26.17-3.83-40.19q1.13-11.5 2.69-19.53 2.72-13.98 9.59-26.79a.17.17 0 01.32.06q7.26 63.12 17.22 120.49 2.43 14.04 7.03 30.55c.22.79.74 1.33.36 2.4a.34.34 0 01-.59.1z","M1296.52 558.51c-.22-2.94-1.44-10.25 2-12.04a.62.61-18.4 01.89.44q6.25 35.69 12.21 71.07c3.88 23 8.77 46.2 16.73 68.19a.29.29 0 01-.47.31c-11.67-10.67-18.09-31.15-20.89-45.98q-7.27-38.55-10.47-81.99z","M1303.5 683.6c-2.89-.66-10.16-13.21-12.11-17.02-8.8-17.21-16.92-34.81-25.84-51.89-5.36-10.27-10.98-20.49-15.39-30.95q-5.86-13.86-11.07-27.8a1.63 1.62 79.5 011.5-2.2c13.02-.16 15.5 7.18 19.65 18.81q9.04 25.33 17.43 50.89 9.65 29.37 23.82 56.84.87 1.69 2.13 3.12.24.28-.12.2z","M1045.06 626.19q1.42.61 4.11 4.4.27.39-.19.52c-14.47 4.12-26.13 7.4-38.13 15.77q-15.37 10.71-30.53 21.6a.55.54 74.9 01-.86-.5c1.19-13.13 10.35-35.23 20.46-45.06 9.14-8.88 34.99-1.11 45.14 3.27z","M1007.94 762.81c-16.94-16.64-29.37-37.66-31.47-61-2.06-22.84 15.63-34.95 32.18-45.71 8.2-5.33 46.51-27.32 54.37-17.65 5.92 7.29 13.38 15.84 15.44 25.21q3.01 13.63 2.44 27.6-.94 22.59-6.27 44.49c-2.43 9.96-2.9 17.16-2.59 26.75.47 14.83-18.52 17.18-29.12 14.07-6.38-1.87-13.79-4.83-21.35-6.25q-7.39-1.38-13.63-7.51z","M1117.94 631.04q-.13-.03-.27-.06-.12-.02-.06-.13 2.58-4.2 7.05-5.92 12.71-4.87 26.13-5.81c12.93-.91 17.1 3.08 23.28 13.06 5.71 9.22 13.32 24.7 13.44 36.06q.01.76-.61.32-16.65-11.74-33.2-23.51c-10.03-7.14-23.72-10.58-35.76-14.01z","M1124.12 776.61c-9.28 2.74-26.75 1.29-28.86-10.88-1.05-6.03.27-14.88-1.3-23.27q-.54-2.94-2.15-9.35c-3.2-12.81-4.02-23.33-5.08-35.27-1.07-12.03-.57-22 1.64-33.17q1.1-5.6 4.19-10.41 8.74-13.58 11.87-16.59c4.96-4.77 15.84.18 21.19 2.11q19.7 7.12 40.17 21.43c9.59 6.7 19.29 14.31 22.93 25.17 4.81 14.37-.65 33.88-7.42 46.87q-7.79 14.97-21.39 28.9-6.74 6.9-15.26 8.36c-7.07 1.21-13.68 4.08-20.53 6.1z","M1070.06 785.19c2.95 1.36 1.8 10.43 1.49 13.04q-3.98 33.27-14.66 64.61a.39.39 0 01-.76-.17c.9-7.05 2.31-14.29 2.16-20.92q-.68-30.14-18.71-54.52-.29-.39.18-.49c7.42-1.52 23.53-4.69 30.3-1.55z","M1127.24 787.66c-15.99 21.49-22.3 48.51-16.08 74.83a.47.46-63.2 01-.88.29q-1.99-4.69-3.65-10.24-8.29-27.75-11.6-56.54c-.65-5.71-1.1-11.77 6.87-11.9q13-.19 25.68 2.83a.31.24 41.2 01.1.53q-.12.01-.27.07-.1.04-.17.13z","M963.27 741.53a.71.7 31.7 011.19-.28q1.51 1.62 2.47 3.99c4.6 11.41 8.93 22.66 11.07 34.72 3.38 19.14 4.84 38.23 3.12 57.74q-1.68 19.06-2.99 38.15c-.51 7.55-.88 15.71.07 23.18q1.08 8.54 1.39 17.57a.52.52 0 01-.98.25q-1.03-2.07-1.8-4.62-5.13-16.92-7.25-34.49-5.01-41.45-6.86-83.17-1.09-24.75-.07-49.51.06-1.59.64-3.53z","M1030.2 791.53q.17-.36.38-.03c5.26 8.11 9.94 16.15 12.47 25.64 3.12 11.72 5.87 24.36 4.31 36.24q-.5 3.8-3.57 14.02c-10.75 35.81-12.83 74.2-18.5 111.1q-.82 5.4-2.55 10.55-.23.68-.59.07c-4.72-8.07-5.18-25.09-5.34-34.81-.7-43.69 1.92-87.82 6.38-131.28 1.41-13.74 1.99-21.15 7.01-31.5z","M998.81 761.94q14.07 14.17 20.1 33.62c.98 3.15-.78 9.61-.93 12.91q-1.3 27.63-2.3 55.27c-.55 15.31-1.54 30.27-5.12 45.26q-8.62 36.18-22.76 68.73-3.65 8.41-10.15 17.19-.45.61-.41-.14c.11-1.93.82-4.15.99-5.71q2.45-22.72 6.08-45.26c2.83-17.66 4.18-35.95 4.33-52.37.33-36.43-.75-73.34 1.47-109.68.33-5.32 1.07-16.16 4.7-20.25q.33-.36.81-.45 1.95-.37 3.19.88z","M1052.52 855.62a.04.04 0 01.08.01q1.07 9.9 2.17 19.87.33 3.04-2.37 14.18c-3.83 15.8-8.15 31.11-8.9 47.47-.99 21.61-3.11 45.66-9.92 66.3q-1.49 4.52-.87-.2 3.38-25.36 3.7-51.99c.05-3.74-.4-10.32.2-15.58 2.19-19.2 7.39-38.25 11.75-57.05 1.78-7.64 2.93-15.21 4.16-23.01z","M1183.25 947.53c2.57 14.85 4.32 31.11 6.22 46.14q.35 2.74-1.11.39c-14.67-23.67-23.34-52.15-30.55-79.32q-5.08-19.14-5.97-39.05-1.36-30.37-2.44-60.74c-.22-6.09-2.56-15.63-.55-21.57q5.87-17.35 18.96-31.07c10.77-11.28 10.17 46.55 10.16 48.97-.13 41.09-.45 74.18 1.91 110.07.57 8.75 1.88 17.53 3.37 26.18z","M1136.43 791.52q.27-.42.49.03c3.12 6.46 4.84 12.26 5.68 19.83 5.07 45.8 8.05 94.61 7.56 140.76-.13 11.8-.46 26.22-5.13 37.08a.44.44 0 01-.83-.06q-2.51-9.14-3.69-18.41-3.54-27.64-7.36-55.24c-2.49-18-5.47-35.67-11.09-52.26q-4.35-12.82-2.08-26.75c1.76-10.77 3.58-21.61 8.46-31.16q3.58-6.99 7.99-13.82z","M1115.03 856.73c2.03 18.72 7.11 37.44 11.47 55.77 2.25 9.46 3.94 19.51 3.95 30.11q.02 31.7 4.08 63.16.16 1.26-.29.07-2.7-7.15-4.19-14.6c-4.44-22.21-5.71-40.52-6.87-61.23-.24-4.24-1.19-9.64-2.23-13.92q-3.94-16.25-7.7-32.55c-2.09-9.04.08-18.69 1.6-27.66q.07-.38.32-.09.16.19.01.4-.19.24-.15.54z","M1202.61 741.08a.44.44 0 01.72.03c.52.82.9 1.86.95 2.91q.73 15.98.37 31.97-1.16 52.95-7.85 105.49-1.88 14.74-5.97 29.04-1 3.52-1.92 4.95-1.57 2.47-1.39-.37c.58-9.44 1.83-19.17 1.71-28.16-.32-24.52-4.94-49.11-3.95-72.75.69-16.54 2.5-33.51 7.54-49.38q2.99-9.4 6.61-18.6.74-1.88 3.18-5.13z","M982.69 1149.31c-3.07-2.23-3.98-6.24-5.24-11.03-7.19-27.14-7.88-53.18-6.67-82.78q1.03-25.29 9.23-47.45c4.77-12.89 15.33-24.77 23.79-36q.82-1.09.74.27c-1.37 22.86-2.72 45.67-3.11 68.49-.52 30.56-1.51 61.11-.42 91.68.24 6.83-2.77 16.29-10.08 18.37q-4.39 1.25-8.24-1.55z","M983.99 1163.56c7.15-5.59 16.16-.63 17 8.23q4.31 45.02 5.22 90.26c.16 8.25-.8 15.79-2.19 23.65q-.45 2.52-1.43 3.66-.95 1.11-1.22-.33c-5.03-26.7-8.28-53.49-11.87-80.36q-1.68-12.52-3.24-18.71-2.04-8.12-5.53-18.24c-1.03-3 .8-6.25 3.26-8.16z","M1013.69 1150.31c-4.8-2.61-4.66-16.17-4.36-20.75 2.34-36.49 3.44-73.94 1.04-110.45-1.03-15.55.02-31.49.62-47.06q.03-.66.25-.03c2.28 6.45 4.52 12.88 7.39 19.11 5.12 11.14 11.5 22.91 14.83 33.92q2.34 7.74 3.97 16.46 5.3 28.43 5.62 56.09c.2 18.32-7.9 40-22.63 51.79q-3.42 2.73-6.73.92z","M1014.14 1164.37c7-1.83 14.1 2.2 14.11 9.95q.06 29.04-5.62 57.41c-3.87 19.28-6.24 38.23-8.43 57.48a.37.37 0 01-.74-.01q-3.12-43.48-3.58-86.64-.15-14.16.76-28.3c.18-2.83.02-8.98 3.5-9.89z","M1172.94 1149.31c-6.06-4.56-6.94-11.4-6.8-19.4.96-52.67-.49-105.31-3.54-157.9q-.04-.72.41-.16 7.96 10.07 15.43 20.44c9.11 12.64 13.61 28.98 15.78 44.21 4.96 34.71 3.75 72.94-5.97 106.5-1.97 6.82-9.18 10.93-15.31 6.31z","M1144.41 1147.33q-17.19-17.37-20.08-40.86-.89-7.22-.13-19.97 1.18-20.06 4.69-41.33c2.33-14.1 5.8-25.22 12.41-38.61q8.19-16.59 14.35-34.15a.14.13-37.7 01.26.03q1.01 15.71 1.26 31.44c.18 11.61-1.34 24.91-1.58 36.43-.72 34.7 1.22 62.05 2.06 93.19.17 6.32-1.1 26.1-13.24 13.83z","M1173.74 1161.73c6.88-2 14.34 3.23 11.98 10.91-2.24 7.3-4.78 14.44-5.99 21.96-5.07 31.52-8.04 63.18-14.13 94.6a.72.71-61.9 01-1.21.37c-.14-.14-.35-.39-.4-.59q-3.53-13.58-3.19-28.23 1.04-44.67 5.06-87.04c.58-6.1 1.93-10.25 7.88-11.98z","M1154.32 1165a1.58 1.57-84.6 01.97 1.18c.79 4.42 1.42 8.78 1.57 13.4.96 29.17-.47 62.66-2.04 90.23q-.78 13.79-1.39 19.52a.23.23 0 01-.45 0c-2.79-21.25-5.41-41.99-9.64-63.03-3.44-17.08-4.29-34.91-4.68-52.3-.19-8.37 8.99-11.61 15.66-9z","M998.25 1320.52c-4.62.24-8.17-1.08-8.78-6.28-1.6-13.81-.75-28.85-2.16-42.41q-.39-3.74.24-7.03a.69.69 0 011.23-.28c2.35 3.15 4.22 5.75 5.14 9.66 1.54 6.57 1.91 22.57 9.97 24.09q13.33 2.5 15.93-10.47c.92-4.57 1-12.33 5.05-17.25q.42-.51.42.15c.11 14.39.4 30.86-3.08 44.54-.79 3.13-3.31 4.23-6.51 4.4q-8.73.45-17.45.88z","M1149.5 1319.51c-6.93-.63-6.82-18.08-7.14-23.7q-.73-12.53-.59-25.09.01-.71.45-.15 2.74 3.49 3.29 7.17c1.67 11.25 3.21 25.34 19.7 19.99 4.87-1.58 7.03-18.57 7.89-23.21.79-4.2 2.74-7 5.28-10.13a.56.56 0 01.98.22c1.12 4.6.04 12.39-.37 17.26-.92 10.77-.32 21.48-1.52 32.37q-.7 6.23-7.01 6.18-12.13-.11-20.96-.91z","M962.87 1327.38q-.62-.51-.05-1.07l1.99-1.99q.39-.39.93-.41 25.66-.82 51.26 1 1.34.1 4.43 1.47.46.2.69.64 1.84 3.5 2.87 7.23c2.32 8.38-6.63 7.24-12.23 6.68q-15.37-1.53-30.5-4.56c-8.21-1.65-13.33-3.95-19.39-8.99z","M1154.35 1341.35c-12.48 1.36-13.27-3.88-8.67-13.37 1.82-3.76 12.72-3.65 16.39-3.77q19.44-.63 38.9-.44c2.41.02 3.31 1 4.61 2.76q.32.44-.09.79c-5.43 4.67-10.52 7.17-17.95 8.74q-16.46 3.47-33.19 5.29z","M789.41 726.84c3.98-6.79 9.89-14.6 16.56-20.14a.31.31 0 01.48.35c-4.39 11.06-5.38 21.94-14.02 30.72-5.82 5.93-10.7 9.81-19.04 8.57q-.55-.08-.59-.63c-.24-3.07-.26-7.29 3.1-8.85 4.82-2.26 10.72-5.28 13.51-10.02z","M807.27 745.31c17.61 3.49 2.75 13.52-.73 18.99q-10.05 15.82-21.86 30.37-1.56 1.92-2.52-.58a2.41 2.33-55.4 01-.16-.96q.2-5.26 2.75-9.71c6.94-12.09 13.12-24.52 19.72-36.79q.91-1.7 2.8-1.32z","M819.3 744.82c-7.79-6.06-14.51-12.4-11.88-23.38 3.07-12.83 14.66-20.7 25.14-26.38 9.57-5.18 37.61-.75 37.6 13.68q-.01 16.24-3.67 31.99c-2.38 10.26-4.49 16.44-16.87 16.3-10.71-.13-21.93-5.7-30.32-12.21z","M827.99 758.27a2.08 2.07 26.6 01.91 2.73q-10.47 22.03-19.66 45.04-2.25 5.63-8.23 6.74a1.45 1.44 84.3 01-1.7-1.4q-.1-4.29 1.51-8.31 7.3-18.34 13.86-36.96c.74-2.1 1.53-6.08 2.97-8.96q.26-.5.82-.57 5.05-.64 9.52 1.69z","M841.68 762.32a.76.75-79.1 01.6.89q-4.51 23.14-9.28 45.87c-.73 3.49-2.09 5.73-5.85 5.43q-.52-.04-.61-.56-.74-4.54-.32-7.21 2.89-18.57 5.59-37.18.38-2.65 1.67-8.22.13-.54.68-.44l7.52 1.42z","M854.75 799.53a.78.78 0 01-1.37-.02q-.91-1.75-1.15-4.29-1.62-16.58-1.2-33.25a.84.84 0 01.61-.78l7.09-1.93q.59-.16.56.45-.58 14.77-1.12 29.56c-.14 4.06-1.54 6.86-3.42 10.26z","M1336.39 751.96c-8.72 4.49-29.38 10.28-33.61-3.6q-5.68-18.65-5.83-38.24c-.06-7.59 4.01-11.75 11.09-14.08 8.85-2.92 19.02-5.3 27.54-.35 8.74 5.09 18.39 11.28 22.45 21.01 3.05 7.3 3.34 13.66-1.78 20.01-5.21 6.47-12.49 11.45-19.86 15.25z","M1374.32 737.5c-8.05-8.14-9.61-19.67-13.85-30.75a.22.22 0 01.35-.24q10.3 8.96 17.1 20.77c2.57 4.47 9.08 7.59 13.57 9.79 3.11 1.52 2.96 5.9 2.71 8.73q-.05.52-.57.59c-8.87 1.17-13.48-2.98-19.31-8.89z","M1383.76 795.45c-.59-.21-.96-.17-1.39-.68-8.84-10.3-15.85-21.5-23.44-32.41-2.81-4.02-8.81-7.64-7.45-13.14q.15-.6.7-.84l7.85-3.44q.66-.29 1.13.25 2.36 2.73 4.17 6.49 7.36 15.23 16.89 31.47c2.33 3.96 3.04 7.59 2.32 11.85a.58.58 0 01-.78.45z","M1365.79 812.62c-2.7-.28-6.42-2.66-7.49-5.33q-8.74-21.76-19.85-45.74c-2.12-4.58 6.55-5.17 9.12-5.21 1.8-.03 1.93.71 2.38 2.18q5.72 18.34 15.35 42.12c.74 1.84 4.81 12.43.49 11.98z","M1308.16 759.17l7.44 2.1q.23.07.24.31.75 16.26-.86 32.41-.3 3-1.25 5.48a.79.79 0 01-1.42.12q-3.9-6.58-3.82-13.9.16-13.07-.83-26.11-.05-.57.5-.41z","M1340.07 814.35c-2.7.82-4.99-1.16-5.54-3.71q-5.06-23.49-9.82-47.47a.77.76-10.7 01.62-.9l7.52-1.38q.59-.11.73.47c2.08 8.53 3.26 19.85 4.22 25.75q2.09 12.92 3.19 21.14.34 2.54-.33 5.46a.86.84 88.4 01-.59.64z","M1028.14 166.45c1.03 5.06 1.36 9.61 6.41 11.53 13.06 4.95 16.74 15.51 23.52 27.48 1.387 2.447 3.863 3.623 7.43 3.53a910.025 910.025 0 0136.94-.25c6.23.09 9.27-7.55 11.48-12.3 4.31-9.27 10.37-15.83 20.28-18.94.333-.1.603-.287.81-.56 1.92-2.58 3.043-5.43 3.37-8.55l2.31-1.51a.977.977 0 01.99-.08c11.92 5.42-3.35 35.31-8.21 42.45-.761 1.11-2.423 1.028-3.06-.15l-1.26-2.32c-.133-.253-.32-.297-.56-.13-.34.24-.48.61-.42 1.11.86 7.64.75 16.87-2.96 23.31-.173.3.839.041-3.7 4.71-3.34 3.436-74.18 3.78-75.48-1.38a1.465 1.465 0 00-.55-.82c-4.15-2.97-6.07-7.95-6.16-12.39-.03-1.68.18-14.28-.53-14.63-.207-.1-.33-.037-.37.19-.3 1.553-1.183 2.597-2.65 3.13a.951.951 0 01-1.07-.32c-7.29-9.56-12.32-22.18-12.97-33.54-.34-6.04 1.797-9.23 6.41-9.57zm29.95 61.71c.173 14.187 18.967 14.703 19.1-1.37.03-4.05-.38-6.54-4.68-7.3-4.2-.75-11.87-1.47-13.85 2.91-.413.92-.603 2.84-.57 5.76zm31.71-3.35c.36 19.647 18.59 14.82 18.87 5.94.13-3.9 1.32-9.43-2.88-10.79-4.25-1.38-16.12-2.54-15.99 4.85z","M1138.38 168.39q-.49 4.68-3.37 8.55-.31.41-.81.56c-9.91 3.11-15.97 9.67-20.28 18.94-2.21 4.75-5.25 12.39-11.48 12.3q-18.46-.25-36.94.25-5.35.14-7.43-3.53c-6.78-11.97-10.46-22.53-23.52-27.48-5.05-1.92-5.38-6.47-6.41-11.53q-6.64-26.16 4.43-48.88c8.13-16.7 34.61-21.41 51.58-21.04 4.89.11 9.69-.11 14.42.85 18.79 3.8 33.17 8.5 39.34 28.66q6.38 20.88.47 42.35z","m 332.05,262.18 c -0.78,8.99 -5.96,18.06 -11.27,26.44 a 0.35,0.35 0 0 1 -0.59,0.01 q -6.05,-9.29 -9.58,-18.59 -1.68,-4.42 -1.62,-8.04 0.06,-3.36 4.03,-3.55 6.44,-0.31 14.09,-0.13 c 2.41,0.05 5.19,0.99 4.94,3.86 z","m 290.15,290.93 c 3.28,4.65 5.62,9.8 7.15,15.32 0.7,2.53 -1.37,5.04 -3.97,5.05 q -6.56,0.04 -11.88,-2.03 a 2.07,2.06 14.4 0 1 -1.3,-2.18 c 0.77,-5.99 4.87,-11.91 8.89,-16.23 a 0.72,0.71 -41.3 0 1 1.11,0.07 z","m 301.06,294.13 c -3.51,-6.07 -6.56,-12.38 -9.23,-18.87 q -1.42,-3.46 -1.56,-6.85 -0.36,-8.56 0.86,-17.74 a 0.44,0.44 0 0 1 0.53,-0.37 q 0.46,0.1 0.79,0.48 4.65,5.35 7.86,11.31 c 6.42,11.93 11.65,25.19 18.44,37.61 a 5.28,5.26 30.8 0 1 0.66,2.59 L 319.3,321 a 0.79,0.79 0 0 1 -0.79,0.79 c -1.83,0 -3.44,-1.1 -4.21,-2.73 q -5.68,-11.89 -13.24,-24.93 z","m 328.11,315.98 c -1.39,2.8 -1.85,5.31 -5.45,5.84 a 0.92,0.91 85.6 0 1 -1.04,-0.9 q -0.09,-9.72 -0.08,-18.23 0,-1.57 0.75,-3.05 6.71,-13.16 12.25,-25.58 c 3.49,-7.85 8.12,-17.17 14.42,-23.56 q 0.19,-0.18 0.45,-0.19 a 0.43,0.42 -3.6 0 1 0.44,0.38 q 0.95,7.84 0.93,15.61 -0.02,4.3 -1.34,7.91 -3.03,8.27 -7.56,16.2 -8.05,14.11 -13.77,25.57 z","m 343.58,306.54 c 1.42,-5.58 3.9,-10.86 7.19,-15.57 a 0.69,0.68 -50.1 0 1 1.04,-0.1 c 3.9,3.84 9.01,11.14 8.89,17.13 a 1.07,1.06 79.1 0 1 -0.65,0.97 q -5.44,2.34 -12.5,2.38 c -2.39,0.01 -4.57,-2.43 -3.97,-4.81 z","m 241.01,294.28 c 12.76,-8.28 25.21,-16.07 39.54,-21.44 2.58,-0.96 6.02,0.04 5.63,3.51 q -0.44,3.92 -1.62,5.3 c -6.48,7.58 -12.74,12.81 -19.24,19.14 -1.03,1.01 -1.87,1.15 -3.25,1.03 q -8.13,-0.69 -18.79,-2.97 -2.99,-0.65 -2.7,-3.86 0.05,-0.46 0.43,-0.71 z","m 366.31,275.29 c 12,4.97 22.67,11.96 33.55,18.94 q 0.51,0.33 0.54,0.94 c 0.08,1.63 -0.71,3.2 -2.44,3.59 q -9.65,2.18 -18.62,2.99 c -1.26,0.11 -2.4,0.24 -3.39,-0.7 q -5.03,-4.78 -10.97,-10.25 -6.53,-6.01 -8.56,-9.16 -1.87,-2.89 -1.63,-6.77 0.03,-0.49 0.35,-0.85 c 3.04,-3.4 7.94,-0.07 11.17,1.27 z","m 274.27,0 h 7.5 q 18.53,1.85 32.68,8.03 c 12.49,5.46 24.03,14.94 27.55,28.42 a 2.51,2.49 89.9 0 0 1.78,1.79 c 62.05,16.11 59.99,92.38 46.77,140.06 q -2.56,9.24 -6.49,17.96 c -2.53,5.64 -4.61,7.93 -10.53,9.62 l -0.26,-0.1 q -0.2,-0.09 -0.11,-0.29 3.73,-8.25 6.16,-16.1 a 1.18,1.17 -83.3 0 1 1.03,-0.82 c 9.73,-0.81 11.84,-26.25 11.81,-33.17 q 0,-2.26 -1.89,-3.46 -0.54,-0.35 -1.17,-0.24 -2.13,0.37 -4.08,0.23 c -5.7,-0.39 -8.68,-13.45 -9.55,-17.9 q -2.57,-13.24 -5.09,-28.6 -0.65,-3.97 -2.37,-7.72 a 2.7,2.65 86.8 0 0 -1.54,-1.4 C 357.04,93.05 347.03,89.65 337,88.5 q -7.76,-0.88 -14.28,3.52 c -7.75,5.24 -15.65,10.37 -23.95,14.33 q -15.27,7.3 -31.5,12.13 a 1.86,1.85 -0.3 0 0 -1.25,1.26 c -2.08,7.3 -3.02,14.59 -4.33,22.04 -0.77,4.35 -2.6,10.1 -8.02,10.27 q -1.4,0.05 -2.82,-0.07 -0.58,-0.04 -0.95,0.42 -1.31,1.64 -1.26,3.95 0.23,12.21 3.9,23.14 c 1.3,3.87 3.66,8.51 8.11,9.16 a 1.22,1.22 0 0 1 0.99,0.84 q 5.67,17.91 15.65,33.72 0.59,0.93 0.76,2 0.62,15.66 -0.31,31.34 -0.33,0.59 -0.86,1.05 -10.81,9.38 -25.26,12.16 -3.21,-0.66 -6.4,-1 -2.96,-0.31 -6.35,-1.14 -4.1,-0.99 -8.5,-0.85 -19.12,0.63 -38.2,1.5 -7.58,0.35 -14.57,-0.86 a 1.74,1.73 -87.9 0 1 -1.44,-1.56 c -0.81,-8.45 2.45,-17.97 5.45,-25.54 7.91,-19.94 16.52,-39.52 21.72,-59.8 q 3.8,-14.84 3.36,-29.24 -0.62,-20.32 -5.16,-56.52 -0.99,-7.83 -0.58,-13.57 1.97,-27.81 13.7,-48.73 C 220.38,22.24 229.09,15.56 238.9,9.81 Q 254.97,0.39 274.27,0 Z m 61.27,35.35 c -9.93,-7.61 -23.32,-7.23 -32.78,1.35 q -1.11,1.01 0.36,0.73 c 10.93,-2.09 20.77,-2.59 31.88,-0.82 q 2.75,0.43 0.54,-1.26 z","m 302.76,36.7 c 9.46,-8.58 22.85,-8.96 32.78,-1.35 q 2.21,1.69 -0.54,1.26 c -11.11,-1.77 -20.95,-1.27 -31.88,0.82 q -1.47,0.28 -0.36,-0.73 z","m 215.94,289.45 c -21.5,15.97 -35.81,41.69 -45.18,66.64 a 0.54,0.54 0 0 1 -0.75,0.3 c -1.36,-0.68 -2.91,-1.32 -2.88,-3.16 q 0.36,-18.38 4.6,-33.36 c 4.12,-14.55 12.32,-23.54 25.35,-31.51 5.06,-3.09 15.01,-5.79 18.99,0.41 a 0.51,0.51 0 0 1 -0.13,0.68 z","m 233,326.79 c -5.53,27.66 -26.78,45.52 -55.22,43.68 a 0.54,0.54 0 0 1 -0.5,-0.61 c 4.48,-32.74 28.09,-58.38 54.53,-76.41 q 2.3,-1.57 4.86,-0.86 a 1.61,1.61 0 0 1 1.18,1.72 Q 236,311.81 233,326.79 Z","M 470.13,355.96 C 463.5,338.45 454.92,322.09 443.6,307.63 q -8.16,-10.43 -18.47,-18.02 a 0.95,0.94 33.2 0 1 -0.26,-1.22 c 3.34,-5.94 13.06,-3.27 17.74,-0.68 13.57,7.5 23.02,17.38 27.32,32.28 q 3.99,13.8 4.29,33.5 0.02,0.68 -0.47,1.17 -1.06,1.07 -2.71,1.71 a 0.71,0.71 0 0 1 -0.91,-0.41 z","m 463.02,370.48 c -23.85,1.37 -44.22,-11.24 -52.35,-33.91 q -2.31,-6.45 -3.64,-14.34 -2.64,-15.63 -3.89,-27.26 -0.28,-2.56 2.36,-2.63 1.96,-0.05 4.36,1.61 c 25.95,18.03 49.33,43.22 53.78,75.78 q 0.1,0.71 -0.62,0.75 z","m 333.98559,84.905706 c 18.21278,1.634629 31.69605,8.136487 37.2945,12.907787 5.05164,4.305277 7.19576,45.031667 12.65256,51.693107 1.8636,2.27501 8.59028,-1.54865 8.92968,2.02054 0.963,10.12704 -1.13955,23.87461 -5.01774,34.09876 -2.76635,7.29296 -5.63968,2.08994 -7.32662,6.61326 -4.20041,11.26291 -13.37526,37.43537 -39.7435,47.10729 -18.23028,5.87857 -27.73171,4.95957 -42.38166,-0.61061 -10.53425,-7.41801 -26.32238,-15.61151 -35.48901,-45.82179 -2.15595,-7.10532 -5.07953,-2.63217 -8.24698,-7.1806 -8.2816,-11.89228 -6.24233,-24.37427 -6.11257,-33.09312 1.24002,-3.08768 8.39807,0.42491 9.86574,-4.98496 1.75809,-6.48033 5.74751,-21.52642 6.67934,-30.11758 42.80886,-10.2119 49.53647,-34.194904 68.89626,-32.632084 z","m 215.31,402.8 c 3.26,-19.61 9.28,-38.69 19.81,-54.85 q 13.83,-21.23 37.68,-27.16 c 4.19,-1.04 8.16,-1.75 12.65,-1.52 q 12.07,0.63 26.16,3.99 1.78,0.43 1.87,2.25 1.29,25.82 3.16,54.8 0.99,15.38 0.3,27.45 -0.37,6.41 -1.94,10.48 c -1.58,4.08 -6.16,7.97 -9.72,10.84 -4.33,3.5 -10.61,4.16 -16,3.9 q -10.92,-0.53 -23.26,-4.83 c -17.71,-6.16 -33.56,-14.26 -50.09,-24.02 a 1.31,1.29 20.5 0 1 -0.62,-1.33 z","m 363.91,319.81 c 13.87,2.63 26.6,9.35 35.84,20.13 14.46,16.89 22.21,40.73 25.93,63.05 q 0.11,0.67 -0.48,1.03 -23.28,13.86 -44.52,22.12 c -11.73,4.57 -25.54,8.27 -37.94,6.2 -5.84,-0.97 -14.69,-8.68 -16.85,-14.18 q -1.62,-4.13 -2.04,-13.18 -0.45,-9.71 0.29,-21.75 1.69,-27.64 3.41,-58.27 a 1.18,1.16 -22 0 1 0.33,-0.76 q 0.76,-0.78 1.88,-1.05 11.52,-2.78 22.73,-3.71 6.58,-0.54 11.42,0.37 z","m 155.35,437.19 c 0.88,-13.89 5.09,-26.01 11.66,-38.24 4.28,-7.95 13.01,-13.06 21.68,-14.64 q 5.04,-0.91 8.47,-1.31 c 3.81,-0.44 9.89,1.7 10.16,6.4 q 0.6,10.54 -0.27,19.31 c -1.87,18.75 -10.06,34.69 -22.69,48.75 q -8.64,9.63 -17.84,18.84 a 1.95,1.9 16.8 0 1 -0.98,0.51 q -3.19,0.6 -7.01,-0.16 c -1.52,-0.3 -2.45,-1.78 -2.7,-3.22 -0.63,-3.64 -1.32,-7.25 -1.31,-10.96 q 0.05,-12.9 0.83,-25.28 z","m 478.52,408.27 q 5.57,13 6.67,24.56 1.21,12.62 1.22,28.51 0,5.95 -1.27,12.12 c -0.81,3.98 -5.47,3.81 -8.54,3.62 q -1.7,-0.11 -3.27,-1.75 c -13.93,-14.57 -28.48,-28.44 -35.35,-48.06 -4.33,-12.36 -5.34,-25.85 -4.21,-39.01 q 0.06,-0.73 0.51,-1.3 c 2.72,-3.44 6.57,-4.44 11.44,-3.76 q 7.25,1.01 11.78,2.52 9.47,3.16 14.86,10.89 3.02,4.33 6.16,11.66 z","m 203.67,452.99 c -7.1,14.55 -18.61,30.01 -32.29,39.49 q -2.32,1.61 -4.85,0.35 l -0.31,-0.15 q -2.42,-1.22 -0.37,-2.98 c 17.2,-14.83 28.72,-32 37.23,-52.62 q 0.8,-1.93 2.34,-3.04 a 1.28,1.28 0 0 1 1.8,0.31 q 1.35,1.95 0.97,4.41 -1.1,7.22 -4.52,14.23 z","m 442.12,446.42 q 12.14,25.77 33.26,43.55 1.47,1.24 -0.14,2.3 l -0.63,0.42 a 4.39,4.37 45.8 0 1 -4.92,-0.08 q -8.08,-5.68 -15.21,-13.9 c -9.9,-11.44 -19.12,-25.17 -21.69,-39.38 q -0.62,-3.4 1.39,-5.43 0.44,-0.44 0.99,-0.15 1.54,0.81 2.17,2.22 2.35,5.31 4.78,10.45 z","m 234.32,446.92 c -0.55,-2.95 -0.73,-5.84 -1.94,-8.63 q -4.84,-11.24 -8.61,-21.89 -1.12,-3.17 1.19,-0.73 c 6.09,6.44 10.93,13.52 16.12,20.74 a 1.71,1.68 28.7 0 1 0.33,1.09 q -0.53,11.15 -1.88,22.64 -0.27,2.38 -1.24,0.18 -2.52,-5.75 -3.97,-13.4 z","m 242.67,456.5 c 3.65,1.14 7.61,3.78 10.54,6.08 q 2.32,1.82 2.25,4.78 l -0.21,8.13 q -0.04,1.79 -1.45,0.68 -5.7,-4.52 -10.18,-10.21 c -1.95,-2.48 -2.49,-5.57 -2.19,-8.64 a 0.96,0.96 0 0 1 1.24,-0.82 z","m 246.6,490.48 c -6.03,-4.05 -7.7,-15.15 -7.34,-21.92 a 0.29,0.29 0 0 1 0.5,-0.19 c 4.79,4.87 9.23,10.01 14.82,13.93 a 1.71,1.7 17.7 0 1 0.72,1.39 l -0.03,11.84 a 0.6,0.6 0 0 1 -0.96,0.47 q -4.04,-3.05 -7.71,-5.52 z","m 252.02,456.3 c -3.08,-1.43 -6.59,-6.27 -8.84,-9.51 q -1.03,-1.49 -0.89,-3.31 a 1.39,1.38 -88.2 0 1 1.35,-1.28 q 2.27,-0.04 4.18,0.73 4.36,1.77 9.23,3.14 0.54,0.15 0.58,0.71 0.4,6.12 -1.21,11.67 a 0.35,0.35 0 0 1 -0.56,0.18 q -1.73,-1.34 -3.84,-2.33 z","m 257.8,616.66 c -4.79,-0.24 -10.33,-3.88 -14.25,-6.47 -3.22,-2.12 -4.01,-14.52 -4.21,-18.14 q -0.65,-12.12 -0.53,-21.74 0.32,-25.23 0.51,-50.71 c 0.03,-4.43 0.42,-8.84 0.73,-13.1 q 0.3,-4 1.6,-7.53 0.76,-2.05 2.82,-1.27 c 12.29,4.68 12.69,15.09 12.12,26.28 q -0.16,3.03 0.13,5.86 2.02,19.75 1.8,41.33 -0.05,4.7 0.76,9.52 1.4,8.43 2.19,17.36 0.85,9.42 -2.51,17.86 a 1.18,1.17 -77.7 0 1 -1.16,0.75 z","m 259.53,441.27 c -6.09,-0.94 -15.24,-7.47 -17.83,-12.96 a 1.96,1.95 -46.6 0 1 -0.04,-1.54 c 0.68,-1.67 2.51,-1.45 3.82,-0.88 q 8.66,3.77 17.36,6.42 a 0.45,0.45 0 0 1 0.31,0.35 q 0.79,4.96 -2.71,8.32 -0.38,0.37 -0.91,0.29 z","m 384.22,445.83 c 4.32,-0.61 8.05,-3.04 12.37,-3.63 q 1.44,-0.19 1.87,1.19 0.52,1.66 -0.54,3.18 c -4.17,5.96 -7.23,9.14 -12.91,11.89 a 0.38,0.38 0 0 1 -0.53,-0.24 q -1.53,-5.28 -1.13,-11.45 a 1.03,1.01 88.3 0 1 0.87,-0.94 z","m 393.51,426.7 q 1.7,-0.72 3.57,-1.16 a 1.83,1.83 0 0 1 1.91,0.73 c 0.66,0.94 0.41,2.29 -0.25,3.15 q -6.32,8.23 -15.71,11.52 -3.03,1.06 -4.1,-1.97 -1.12,-3.14 -1.26,-3.53 -1.02,-2.87 1.9,-3.71 6.45,-1.87 13.94,-5.03 z","m 397.15,610.37 c -3.94,2.47 -9.2,6.06 -13.86,6.26 a 1.49,1.48 77.9 0 1 -1.43,-0.93 q -3.33,-8.47 -2.36,-18.41 0.73,-7.6 1.89,-14.77 1,-6.17 0.99,-11.23 c -0.02,-13.26 0.27,-26.67 1.74,-39.85 q 0.47,-4.28 0.19,-8.9 c -0.66,-10.78 0.81,-21.31 12.66,-24.94 a 1.78,1.77 69.5 0 1 2.14,0.98 q 1,2.27 1.34,4.92 1.19,9.27 1.26,20.24 0.16,23.43 0.38,48.3 c 0.09,11.08 -0.18,22.85 -2.37,33.89 -0.34,1.72 -0.99,3.45 -2.57,4.44 z","m 398.41,456.38 a 0.8,0.8 0 0 1 1.09,0.63 c 0.86,5.62 -1.96,9.16 -5.73,13.05 q -3.65,3.78 -7.3,6.56 a 0.41,0.41 0 0 1 -0.66,-0.3 q -0.29,-4.61 -0.24,-8.98 0.03,-3.34 2.9,-5.44 4.69,-3.42 9.94,-5.52 z","m 401.76,469.17 c 0.19,6.21 -1.1,14.25 -5.22,19.11 -2.62,3.1 -6.7,5.34 -10.07,7.78 q -0.73,0.53 -0.74,-0.38 l -0.07,-12.12 q 0,-0.59 0.46,-0.96 8.07,-6.31 14.53,-13.82 1.06,-1.24 1.11,0.39 z","m 417.44,415.21 c -2.14,7.47 -5.47,14.6 -8.52,22.06 q -1.36,3.31 -1.79,6.59 -1.11,8.53 -4.58,16.68 -0.79,1.86 -1.07,-0.14 -1.42,-10.38 -1.9,-22.98 a 1.58,1.57 -28.9 0 1 0.29,-1 q 6.57,-9.46 12.8,-17.21 1.87,-2.32 4.3,-4.31 0.73,-0.59 0.47,0.31 z","m 261.73,482.62 c 0.12,-10.88 -0.33,-22.8 7.93,-31.04 10.43,-10.39 25.75,-12.91 39.95,-10.63 q 0.47,0.08 0.45,0.54 l -0.87,24.33 a 0.96,0.95 88.3 0 1 -0.86,0.92 q -8.51,0.88 -17.53,2.35 c -11.22,1.83 -20.06,5.16 -28.09,13.92 q -1,1.08 -0.98,-0.39 z","m 263.89,560.38 c 18.37,-2.6 32.63,0.35 44.32,15.16 q 0.72,0.91 0.91,2.02 0.98,5.72 1.19,10.92 2.01,48.7 2.07,81.21 0.01,2.91 -2.63,5.03 c -2.77,2.21 -10.61,5.88 -13.52,2.38 -6.1,-7.32 -10.49,-16.08 -14.05,-25.36 q -14.5,-37.75 -18.65,-78.2 -0.6,-5.83 -0.33,-12.39 0.03,-0.68 0.69,-0.77 z","m 283.92,476.78 q 12.55,-5.43 25.84,-3.32 0.36,0.06 0.36,0.42 0.41,19.6 -0.86,38.86 a 0.91,0.91 0 0 1 -1,0.85 c -13.44,-1.32 -28.43,-1.82 -41.54,1.88 q -1.32,0.37 -1.93,-0.86 c -9,-18.41 3.35,-31 19.13,-37.83 z","m 300.31,556.68 q -4.15,-2.21 -8.98,-2.91 -13.66,-2 -27.37,-1.31 a 0.95,0.95 0 0 1 -0.97,-0.72 q -2.73,-10.93 -1.37,-23.2 0.2,-1.78 1.77,-2.92 c 6.36,-4.65 14.69,-8.3 22.33,-8.94 q 12.38,-1.05 23.44,4.26 a 2.06,2.06 0 0 1 1.17,1.89 q -0.3,18.75 -1.38,35.86 -0.03,0.52 -0.55,0.61 c -2.7,0.45 -5.69,-1.34 -8.09,-2.62 z","m 349.65,553.77 c -5.34,0.78 -9.22,3.16 -13.94,5.24 q -1.59,0.69 -3.28,0.24 a 0.64,0.63 -83.8 0 1 -0.47,-0.59 q -1.23,-19.64 -1.28,-36.09 a 1.7,1.68 -13.4 0 1 0.95,-1.53 c 15.64,-7.64 31.83,-5.42 45.86,4.48 0.94,0.67 1.65,1.44 1.78,2.61 q 1.39,12.16 -1.2,23.23 -0.25,1.07 -1.34,1.03 -13.86,-0.54 -27.08,1.38 z","m 354.08,475.63 c 16.7,6.15 32.39,19.94 21.71,39.55 a 0.9,0.9 0 0 1 -1.05,0.43 c -13.38,-3.92 -27.7,-3.22 -41.96,-2.05 a 0.9,0.9 0 0 1 -0.97,-0.78 c -1.62,-12.74 -1.1,-26.27 -1.03,-38.85 a 0.48,0.47 86.4 0 1 0.4,-0.46 q 11.86,-1.91 22.9,2.16 z","m 362.23,642.32 c -4.21,12.26 -9.35,24.52 -17.49,34.79 q -0.9,1.12 -2.2,1.22 -6.54,0.54 -11.69,-3.91 c -1.34,-1.16 -2.37,-2.61 -2.35,-4.44 q 0.27,-32.33 1.7,-73.01 0.36,-10.37 1.51,-19.31 0.12,-0.89 0.67,-1.6 c 11.52,-15 26.64,-18.71 44.72,-15.65 a 0.85,0.84 -86 0 1 0.71,0.83 q 0.06,12.43 -1.93,25.22 -4.56,29.34 -13.65,55.86 z","m 378.34,483.09 c -8.04,-8.87 -17.3,-12.26 -29.19,-14.16 q -8.48,-1.35 -16.49,-2.17 a 1.05,1.04 2.2 0 1 -0.93,-1 l -0.83,-24.24 q -0.02,-0.53 0.51,-0.61 18.35,-2.62 31.52,4.43 14.18,7.59 15.53,22.29 0.76,8.32 0.7,15.15 -0.01,1.2 -0.82,0.31 z","m 80.93,647.88 c 14.1,-28.26 32.44,-54.05 52.98,-78.01 6.28,-7.32 12.52,-13.04 22.3,-14.76 a 0.44,0.44 0 0 1 0.44,0.67 q -33.59,51.14 -75.12,92.53 -1.62,1.61 -0.6,-0.43 z","m 85.85,647.42 q 11.51,-11.53 23.19,-23.33 6.63,-6.71 16.74,-19.55 c 13.51,-17.18 26.63,-37.24 39.52,-56.02 a 1.08,1.08 0 0 1 1.85,0.11 q 0.51,0.96 0.26,2.09 c -1.73,8.15 -5.44,14.39 -10.55,22.73 q -11.14,18.18 -25.7,34.1 -18.98,20.74 -39.21,37.61 -2.7,2.25 -6.02,3.82 -0.28,0.13 -0.57,0.24 -1.42,0.54 -1.26,-0.09 0.03,-0.14 0.14,-0.23 0.8,-0.67 1.61,-1.48 z","m 158.49,493 c -4.72,28.27 -19.05,55.5 -36.58,78.04 q -10.8,13.89 -20.36,28.46 -4.33,6.6 -7.59,13.38 c -5.52,11.5 -11.24,22.8 -19.41,32.11 q -1.49,1.7 -0.81,-0.46 c 3.77,-11.82 9.38,-23.48 14.74,-35.02 3.82,-8.21 7.5,-17.64 10.42,-26.75 7.62,-23.71 16.99,-47.77 29.34,-68.38 7.41,-12.37 17.14,-24.67 29.9,-31.38 a 0.72,0.71 -14.7 0 1 1.05,0.61 q 0.12,4.42 -0.7,9.39 z","m 176.77,536.74 c -5.58,2.64 -11.34,4.68 -16.45,7.91 -5.83,3.68 -11.93,7.82 -18.84,8.99 a 1.21,1.21 0 0 1 -1.41,-1.13 c -0.29,-5.42 4.57,-12.34 7.66,-16.52 q 10.15,-13.75 23.71,-26.94 c 1.35,-1.32 3.26,-2.11 5.16,-1.83 a 1.02,1.02 0 0 1 0.86,0.86 q 2.03,13.42 -0.05,27.79 a 1.12,1.12 0 0 1 -0.64,0.87 z","m 478.46,543.49 c -4.04,-2.35 -8.89,-4.3 -13.28,-6.25 -2.13,-0.95 -1.9,-3.18 -2.11,-5.15 q -1.32,-12.65 0.43,-23.9 a 1.38,1.38 0 0 1 1.54,-1.16 c 1.68,0.21 3.26,0.93 4.5,2.12 q 12.39,11.96 22.31,25.05 c 2.67,3.51 10.26,13.94 8.99,18.38 a 1.51,1.51 0 0 1 -1.8,1.06 q -5.3,-1.25 -8.83,-3.31 -5.39,-3.14 -11.75,-6.84 z","m 480.72,568.04 c -3.26,-5.55 -5.96,-11.12 -7.24,-17.31 q -0.33,-1.61 0.58,-2.51 a 1.03,1.03 0 0 1 1.57,0.16 c 13.24,19.66 27,40.11 41.05,58.18 11.56,14.88 25.47,28 38.8,41.13 q 0.56,0.55 1.06,1.21 0.78,1.05 -0.44,0.58 -3.39,-1.29 -6.75,-4.08 -19.67,-16.3 -37.87,-35.97 -17.53,-18.94 -30.76,-41.39 z","m 484.61,555.07 c 11.21,1.91 17.39,8.95 24.45,17.26 18.64,21.97 34.4,44.56 47.76,69.37 q 1.9,3.52 3.32,6.62 0.61,1.33 -0.43,0.3 -42.24,-42.1 -75.48,-92.97 -0.48,-0.73 0.38,-0.58 z","m 540.63,578.72 c 5.89,18.68 13.76,35.38 21.55,52.65 q 2.61,5.79 4.88,12.9 0.81,2.52 -0.89,0.5 c -7.48,-8.88 -12.5,-17.92 -17.97,-29.24 q -6.73,-13.92 -15.23,-25.62 -8.17,-11.25 -17.48,-23.63 c -15.23,-20.26 -27.78,-45.5 -32.6,-70.62 q -1.21,-6.31 -1.13,-11.97 0.01,-1.19 1.06,-0.64 c 10.4,5.42 18.51,14.3 25.31,24.31 13.82,20.33 24.84,47.05 32.5,71.36 z","m 76.9,699.46 c -1.68,6.93 -4.86,14.23 -9.75,19.73 -3.68,4.16 -10.21,-0.6 -12.84,-3.77 q -4.85,-5.86 -10.18,-10.8 c -2.03,-1.88 -9.58,-5.18 -8.37,-9.02 2,-6.4 4.37,-11.1 8.21,-16.74 q 5.74,-8.42 12.12,-17.03 2.99,-4.03 5.79,-6.44 1.65,-1.41 4.25,-0.76 7.51,1.87 13.62,4.2 a 0.47,0.47 0 0 1 0.29,0.4 q 1.61,20.71 -3.14,40.23 z","m 22.64,686.61 q -4.35,2.68 -8.97,5.43 -2,1.2 -3.76,0.73 -2.04,-0.55 -3.53,-1.72 a 1.59,1.59 0 0 1 -0.52,-1.77 q 0.73,-2.04 2.74,-3 5.14,-2.46 10.34,-5.1 a 13.93,13.75 -80.7 0 0 3.47,-2.53 c 3.04,-3.03 6.28,-5.7 9.81,-8.15 q 6.86,-4.77 13.58,-9.74 c 1.68,-1.24 2.71,-1.36 4.54,-0.38 4.66,2.47 -4.59,11.2 -6.57,12.67 -6.61,4.92 -13.95,9.14 -21.13,13.56 z","m 32.82,715.26 q -5.43,14.93 -12.06,27.84 -1.98,3.85 -4.71,6.75 a 1.67,1.66 51.8 0 1 -2.66,-0.32 c -2.02,-3.56 1,-13.05 2.6,-16.84 q 6.53,-15.37 13.87,-30.34 1.12,-2.28 2.93,-0.51 l 2.38,2.35 q 1.73,1.69 0.66,3.87 -1.5,3.03 -3.01,7.2 z","m 32.18,751.27 q -3.61,7.78 -7.04,13.77 -0.8,1.41 -2.48,1.29 a 2.04,2.04 0 0 1 -1.82,-1.48 q -0.59,-2.11 -0.16,-4.36 1.46,-7.75 4.24,-15.75 5.55,-15.95 13.53,-31.52 a 0.92,0.91 -74.1 0 1 0.89,-0.5 c 2.55,0.22 5.63,1.06 5.19,4.36 q -0.48,3.64 -1.61,7.19 -3.97,12.44 -10.74,27 z","m 54.56,726.38 c -4.87,12.51 -10.55,24.74 -16.83,36.91 q -1.47,2.85 -4.02,0.9 -0.2,-0.16 -0.33,-0.36 -1.89,-2.86 -0.7,-5.81 c 4.9,-12.05 9.63,-24.27 15.68,-36.05 q 0.94,-1.84 2.66,-0.68 l 2.47,1.68 q 1.89,1.28 1.07,3.41 z","m 53.04,752.14 c 1.93,-10.58 3.66,-20.18 11.74,-27.88 a 0.88,0.88 0 0 1 1.43,0.33 q 0.18,0.48 0.07,0.95 -3.65,14.78 -9.97,27.42 -0.75,1.49 -1.97,2.17 a 1.06,1.06 0 0 1 -1.57,-1.02 q 0.09,-0.98 0.27,-1.97 z","m 572.57,717.95 c -4.99,-6.62 -7.75,-14.53 -9.42,-22.45 q -3.74,-17.75 -2.3,-36.07 0.04,-0.54 0.55,-0.72 6.91,-2.55 14.55,-4.31 a 3.01,2.98 -33.7 0 1 2.4,0.47 q 2.39,1.67 4.36,4.26 11.12,14.61 17.14,24.22 2.19,3.48 3.91,8.26 c 1.42,3.93 2.9,6.43 -1.05,8.84 -6.91,4.23 -11.6,9.71 -16.7,15.64 q -2.2,2.56 -5.58,4.02 -4.71,2.02 -7.86,-2.16 z","m 629.7,692.91 q -0.88,0.05 -1.63,-0.39 -16.99,-9.79 -30.39,-19.09 -5.44,-3.78 -8.34,-10.22 a 1.71,1.66 45.9 0 1 0,-1.38 c 0.82,-1.77 3.4,-2.74 5.14,-1.47 6.84,4.98 13.95,9.43 20.22,14.76 2.49,2.13 4.62,4.61 7.54,6.13 q 5.16,2.68 10.13,5.06 1.59,0.76 2.51,2.34 a 1.98,1.97 56.7 0 1 -0.53,2.58 q -2.03,1.52 -4.65,1.68 z","m 619.38,741.59 c -5.55,-10.95 -9.91,-22.4 -14.42,-34.16 q -0.76,-1.97 0.82,-3.38 1.39,-1.24 2.48,-2.21 1.76,-1.58 2.8,0.54 8.21,16.69 14.65,32.42 2.73,6.68 2.32,13.6 -0.1,1.72 -1.83,1.98 a 1.61,1.58 -24.2 0 1 -1.45,-0.54 q -2.91,-3.38 -5.37,-8.25 z","m 615.42,764.65 c -7.37,-14.18 -14.47,-29.6 -18.64,-45 q -0.59,-2.21 -0.29,-4.52 0.07,-0.54 0.54,-0.83 1.9,-1.18 4.13,-1.51 1,-0.15 1.46,0.75 7.03,13.62 12.86,29.78 3.2,8.87 4.64,16.66 0.36,1.96 0.12,4.04 c -0.34,2.92 -3.74,2.72 -4.82,0.63 z","M 603.2,763.32 C 597.32,751.95 590.92,738.6 586.42,726.4 q -0.8,-2.15 1.08,-3.48 l 2.22,-1.57 q 1.83,-1.29 2.86,0.69 c 6.13,11.73 10.79,24.28 15.74,36.17 q 1.16,2.78 -0.76,5.72 -0.12,0.18 -0.3,0.32 -2.58,1.93 -4.06,-0.93 z","m 585.43,754.04 c -5.15,-8.61 -8.65,-19.26 -10.81,-28.78 q -0.46,-2.03 1.32,-0.96 1.2,0.73 2.2,1.88 c 6.71,7.78 8.51,18.11 10.03,28.15 a 0.6,0.59 -12.9 0 1 -0.42,0.66 q -1.5,0.43 -2.32,-0.95 z","m 286.21,731.89 c 5.1,-12.47 11.15,-24.68 16.82,-36.79 a 1.17,1.17 0 0 1 1.84,-0.38 q 0.8,0.71 0.75,1.93 c -0.46,12.38 -1.19,24.44 -2.76,37.71 -1.13,9.56 -1.91,19.14 -3.49,28.56 -0.69,4.17 -2.41,8.04 -4.32,11.69 a 2.22,2.21 29.3 0 1 -3.12,0.87 q -1.32,-0.8 -1.28,-2.41 0.2,-8.82 0.13,-17.67 -0.01,-1.4 -0.62,-2.66 c -2.16,-4.44 -4.98,-9.87 -5.17,-14.91 q -0.11,-2.7 1.22,-5.94 z","m 292.87,682.52 c -3.12,14.57 -9.61,27.39 -18.76,39.63 q -0.68,0.91 -1.28,-0.05 c -2.93,-4.74 -4.21,-9.67 -4.63,-15.36 q -0.45,-5.9 -1.09,-8.14 -1.89,-6.56 -4.75,-13.01 c -2.76,-6.23 -4.28,-13.06 -7.14,-19.37 -7.35,-16.19 -16.26,-33.86 -22.42,-51.48 q -0.08,-0.21 -0.01,-0.42 a 0.26,0.26 0 0 1 0.46,-0.06 q 10.77,14.73 21.98,28.77 11.5,14.4 17.6,19.88 7.55,6.77 14.86,13.4 2.74,2.48 4.97,5.3 a 1.11,1.09 32.6 0 1 0.21,0.91 z","m 300.1,836.83 q 1.64,19.12 2.22,36.73 0.11,3.47 -0.89,0.14 -2.42,-8.03 -4.58,-16.34 c -4.22,-16.26 -9.63,-31.97 -14.75,-48.34 q -2.58,-8.25 -6.48,-18.58 -14.03,-37.14 -28.05,-75.59 -3.75,-10.3 -6.6,-19.52 -5.15,-16.64 -9.78,-32.48 c -4.96,-16.95 -8.01,-35.46 -8.1,-52.91 q -0.02,-2.71 0.71,-0.1 9.47,34.09 24.55,65.57 c 6.56,13.69 13.54,27.25 19.02,40.89 q 15.49,38.57 24.83,67.42 2.41,7.47 3.31,17.16 c 1.12,12.19 3.56,24.02 4.59,35.95 z","m 338.67,872.66 c 0.73,-20.39 1.92,-38.3 4.91,-57.16 1.83,-11.53 2.14,-23.33 6.03,-34.79 q 10.93,-32.22 23.86,-64.19 c 5.7,-14.09 12.7,-27.77 19.13,-41.2 q 15.32,-32.04 24.53,-65.61 0.65,-2.39 0.64,0.08 c -0.12,28.68 -7.98,55.21 -17.34,83.63 -1.78,5.41 -3.2,10.88 -5.19,16.32 -10.25,27.99 -20.2,55.76 -30.81,83.12 q -2.8,7.2 -4.91,13.95 -5.59,17.81 -11.19,35.6 c -3.34,10.63 -5.96,21.88 -9.13,32.74 q -0.27,0.92 -0.4,-0.03 -0.18,-1.22 -0.13,-2.46 z","m 394.37,647.3 c -4.46,9.4 -9.38,19.33 -12.44,29.17 q -1.3,4.17 -2.83,7.95 c -2.26,5.61 -4.97,10.94 -5.74,16.89 -0.99,7.53 -1.06,14.75 -5.53,21.2 a 0.5,0.5 0 0 1 -0.83,0.01 q -4.34,-6.22 -7.72,-11.72 -7.96,-12.97 -11.16,-28.21 a 1.61,1.61 0 0 1 0.35,-1.37 q 2.44,-2.82 5.14,-5.21 c 9.88,-8.72 18.7,-16.83 27.48,-27.39 q 13.43,-16.14 25.97,-33.56 0.32,-0.44 0.43,-0.49 0.87,-0.39 0.54,0.51 -5.81,15.68 -13.66,32.22 z","m 352.83,748.3 c -2.02,3.67 -2.95,6.58 -2.78,11.03 q 0.26,6.53 0.21,13.72 c -0.01,1.58 -1.13,2.86 -2.75,2.9 q -0.58,0.01 -0.9,-0.48 C 342.49,769 341.27,763.08 340.41,755 q -1.04,-9.79 -2.26,-19.97 c -1.6,-13.31 -2.43,-25.65 -2.79,-38.57 q -0.03,-1.03 0.53,-1.68 a 1.21,1.2 52.6 0 1 2.01,0.27 q 6.87,14.67 13.39,28.8 2.2,4.77 3.93,9.5 1.07,2.92 0.68,5.46 -0.83,5.42 -3.07,9.49 z","m 250.69,888.3 q -16.76,-40.15 -28.04,-78.67 -9.66,-32.96 -14.75,-66.84 c -6.22,-41.38 -6.25,-81.5 4.58,-120.54 q 0.12,-0.43 0.43,-0.11 0.42,0.42 0.59,0.99 22.71,76.86 50.06,155.88 0.82,2.37 1.12,4.78 4.02,31.91 4.89,65.81 c 0.88,34.39 -0.14,66.83 -3.55,99.57 -0.42,4.08 -1.48,7.64 -3.4,11.1 a 1.74,1.74 0 0 1 -1.36,0.9 c -3.47,0.33 -9.58,0.21 -9.46,-4.63 q 0.8,-32.72 -0.01,-63.12 -0.07,-2.67 -1.1,-5.12 z","m 237.75,955.7 c -18.56,-47.89 -33.57,-96.23 -39.84,-146.62 -3.58,-28.72 -3.69,-58.65 1.76,-86.95 q 0.62,-3.18 0.81,0.06 0.5,8.53 1.83,17.04 3.42,21.88 10.35,47.5 6.6,24.41 13.5,49.26 2.72,9.81 5.92,19.09 4.05,11.74 7.55,25.02 1.76,6.7 2.16,12.33 2,28.5 1.14,55.08 c -0.12,3.52 -0.98,6.35 -3.98,8.55 a 0.79,0.79 0 0 1 -1.2,-0.36 z","m 301.11,919.16 c -0.02,16.26 -1.13,34.39 -10.87,47.81 -1.99,2.73 -6.98,1.8 -10.02,1.14 -1.09,-0.24 -1.35,-1.1 -1.62,-2.04 -3.49,-11.83 -3.03,-24.65 -1.79,-37.03 q 1.41,-14.09 3.35,-26.37 1.6,-10.13 1.54,-18.61 -0.09,-12.6 -1.48,-24.36 c -1.65,-13.85 -3.88,-27.85 -2.4,-41.77 a 0.32,0.32 0 0 1 0.4,-0.28 q 0.4,0.1 0.57,0.48 c 14.17,32.12 22.37,65.88 22.32,101.03 z","m 390.96,886.41 q -1.98,4.65 -2.04,9.09 -0.45,33.06 0.22,61.74 c 0.09,3.94 -6.78,4.21 -9.43,3.95 a 1.8,1.79 -10.8 0 1 -1.44,-0.97 c -1.51,-2.91 -2.67,-5.71 -3.07,-9.04 q -1.93,-16.27 -2.84,-32.46 c -2.55,-44.99 -1.64,-90.5 3.77,-134.26 q 0.37,-2.95 1.26,-5.54 26.45,-76.29 50.24,-156.54 a 0.39,0.38 21.6 0 1 0.55,-0.23 q 0.31,0.16 0.41,0.51 c 10.18,37.82 10.57,76.54 5.14,115.55 q -4.46,32.04 -13.33,63.85 -12.28,44.03 -29.44,84.35 z","m 441.32,723.15 q 5.4,27.88 3.91,59.43 c -1.5,31.66 -7.16,62.78 -15.56,93.66 q -10.93,40.18 -26.56,79.46 a 0.8,0.8 0 0 1 -1.23,0.34 c -4.09,-3.18 -3.84,-7.55 -3.96,-12.09 q -0.59,-24.2 1.07,-50.23 0.42,-6.4 2.05,-12.77 3.38,-13.22 8.06,-26.98 3.21,-9.44 5.93,-19.09 c 7.96,-28.15 15.34,-53.97 20.99,-81.11 q 3.3,-15.87 4.53,-32.62 0.01,-0.1 0.11,-0.14 l 0.25,-0.09 q 0.11,-0.04 0.12,0.07 0.06,0.98 0.29,2.16 z","m 350.02,966.12 c -9.24,-14.15 -10.21,-31.4 -10.24,-48.19 -0.07,-33.99 8.51,-69.02 22.57,-100.06 a 0.51,0.49 -76.6 0 1 0.45,-0.29 q 0.28,0 0.31,0.28 c 0.83,7.48 0.62,15.88 -0.25,23.21 -1.72,14.59 -3.74,28.99 -3.61,44.11 q 0.06,8 1.44,16.9 1.82,11.87 3.26,24.93 c 1.49,13.54 2.18,28.24 -1.97,40.04 a 1.57,1.55 2.7 0 1 -1.11,1 q -3.84,0.9 -7.13,0.61 -2.19,-0.19 -3.72,-2.54 z","m 258.39,1012.52 q -5.64,-13.48 -7.66,-29.52 -0.05,-0.4 0.28,-0.64 10.7,-7.7 22.82,-4.11 c 5.29,1.57 4.59,5.57 4.3,9.79 -0.9,12.75 -3.27,25.99 -10.59,36.26 a 1.05,1.05 0 0 1 -1.64,0.09 q -4.73,-5.21 -7.51,-11.87 z","m 258.71,1030.63 c 3.61,6.97 7.98,15.68 6.95,23.65 a 0.48,0.48 0 0 1 -0.72,0.35 l -18.34,-11.02 q -0.38,-0.23 -0.55,-0.64 -1,-2.44 -1.32,-4.76 -3.61,-26.35 -4.29,-51.87 -0.06,-2.2 0.39,-0.04 c 3.24,15.52 10.35,29.77 17.88,44.33 z","m 288.4,985.22 q 1.73,22.58 1.26,41.7 -0.04,1.47 -0.76,3.07 -4.6,10.16 -10.25,24.15 c -2.27,5.6 -3.1,11.54 -5.89,17 q -0.2,0.39 -0.5,0.07 -0.38,-0.42 -0.45,-1 c -1.47,-12.75 1.68,-26.74 4.89,-38.94 4.36,-16.65 9.53,-33.85 10.59,-51.47 q 0.01,-0.22 0.19,-0.33 0.05,-0.02 0.1,-0.02 0.14,0.02 0.16,0.16 0.44,2.76 0.66,5.61 z","m 367.17,978.19 c 7.47,-2.33 16.25,-0.86 22.63,4.13 q 0.45,0.35 0.38,0.92 -1.87,15.08 -7.33,28.55 -2.94,7.24 -7.89,12.74 a 0.87,0.87 0 0 1 -1.34,-0.05 c -8.34,-10.84 -10.82,-27.73 -10.91,-41.25 -0.01,-2.65 2.18,-4.32 4.46,-5.04 z","m 369.06,1070.47 q -0.22,1.65 -1.01,0.18 c -2.79,-5.17 -3.42,-10.89 -5.57,-16.11 q -5.2,-12.65 -10.53,-24.91 c -0.38,-0.88 -0.8,-1.93 -0.81,-2.92 q -0.26,-23.13 1.85,-46.89 a 0.27,0.26 -77 0 1 0.36,-0.23 l 0.25,0.11 q 0.13,0.05 0.14,0.19 0.36,9.87 2.31,18.26 4.17,17.95 9.24,37.46 c 3.02,11.63 5.3,23.46 3.77,34.86 z","m 378.49,1038.47 q 5.25,-11 11.25,-23 6.8,-13.59 10.56,-29.93 0.03,-0.15 0.18,-0.19 0.05,-0.01 0.1,0 0.1,0.01 0.09,0.11 -0.84,19 -2.62,37.31 -1.13,11.63 -2.64,19.1 -0.25,1.26 -1.49,1.99 -10.01,5.93 -17.84,10.76 a 0.53,0.53 0 0 1 -0.8,-0.37 c -0.79,-5.16 1.07,-11.29 3.21,-15.78 z","m 260.21,1135.29 c 4.48,29.68 7.59,58.82 9.36,87.72 0.53,8.66 1.47,17.39 2.79,25.97 q 1.84,11.96 7.34,33.23 0.5,1.94 1.04,7.01 0.48,4.54 -2.34,7.74 a 0.6,0.6 0 0 1 -0.99,-0.15 q -1.61,-3.47 -2.33,-7.07 -5.47,-27.17 -8.25,-45.03 -4.18,-26.84 -7.6,-47.71 -0.97,-5.95 -2.27,-12 -7.08,-33.02 -14.69,-65.86 -1.12,-4.84 -2.44,-9.69 -1.98,-7.22 -2.28,-9.76 -2.41,-20.6 1.44,-43.08 0.25,-1.46 0.73,-0.06 7.12,20.57 13.32,44.54 4.83,18.73 7.17,34.2 z","m 367.02,1257.45 q 3.27,-15.94 4.47,-35.75 2.4,-39.61 7.94,-77.98 2.44,-16.87 5.47,-30.17 6.3,-27.69 16.13,-56.67 0.69,-2.03 1.04,0.08 2.43,14.55 2.2,31.01 -0.15,10.91 -2.78,20.08 -1.29,4.53 -2.34,9.1 -7.34,31.94 -13.88,61.81 -2.12,9.66 -3.56,18.43 c -4.93,29.99 -9.41,60.77 -15.76,91.85 q -0.74,3.61 -2.23,7.21 a 0.86,0.86 0 0 1 -1.48,0.19 q -2.35,-3.11 -2.05,-7.14 0.36,-4.83 1.56,-9.43 3.01,-11.58 5.27,-22.62 z","m 273.89,1099.95 c 3.37,-15.16 7.39,-30.47 12.61,-44.88 q 0.67,-1.85 1.28,0.01 4.41,13.38 7.29,29.13 3.29,18.03 6.8,44.66 2.68,20.36 2.76,35.74 0.04,6.36 -1.26,13.77 -3.67,20.9 -7.39,37.94 -6.52,29.95 -12.99,57.95 -0.31,1.31 -0.67,0.01 -3.32,-11.98 -5.27,-24.29 -5.82,-36.85 -4.93,-74.51 c 0.46,-19.33 0.09,-35.61 0.04,-57.98 q -0.03,-9.65 1.73,-17.55 z","m 272.32,1289.43 q 0.14,1.3 -0.7,0.3 -1.96,-2.32 -3.31,-4.94 -4.85,-9.47 -8.79,-20.24 -9.58,-26.21 -15.83,-53.09 -1,-4.3 -2.77,-8.19 c -8,-17.6 -12.77,-36.6 -13.83,-55.89 q -1.45,-26.23 4.89,-54.26 0.41,-1.85 1,-0.05 1.2,3.7 2.35,7.92 c 6.05,22.14 11.41,47.6 16.75,71.19 q 2.42,10.71 3.46,19.48 2.54,21.38 5.09,39.58 c 2.14,15.29 4.57,31.52 9.27,46.7 q 1.76,5.67 2.42,11.49 z","m 351.12,1061.47 q 0.86,-3.24 2.27,-6.95 a 0.37,0.37 0 0 1 0.67,-0.04 q 0.6,1.15 1.07,2.55 4.5,13.38 8.77,29.36 3.17,11.88 4.35,21.44 0.65,5.26 0.58,16.16 c -0.12,17.19 -0.49,33.53 -0.01,50.26 q 0.96,33.46 -3.97,69.04 -2.3,16.62 -6.18,31.23 -0.05,0.18 -0.19,0.29 a 0.25,0.25 0 0 1 -0.39,-0.14 c -7.63,-32.4 -14.66,-63.57 -20.38,-95.86 q -1.46,-8.28 -1.39,-15.2 0.13,-12.7 1.63,-25.36 c 2.86,-24.12 6.38,-51.37 13.17,-76.78 z","m 400.56,1202.06 c -1.03,2.29 -2.11,4.68 -2.7,7.11 -5.58,23.36 -12.43,46.15 -21.19,67.15 q -3.13,7.49 -7.08,13.12 -0.19,0.27 -0.47,0.44 -0.68,0.4 -0.57,-0.38 0.79,-5.61 2.43,-11.29 5.47,-18.91 8.27,-39.41 3.36,-24.7 6.32,-48.64 1.04,-8.33 3.58,-19.59 5.82,-25.8 11.4,-49.84 3.49,-14.99 7.21,-27.24 0.18,-0.58 0.63,-1.01 0.33,-0.31 0.43,0.13 c 8.56,36.96 7.32,74.95 -8.26,109.45 z","m 279.42,1326.07 q -2.66,-6.02 -11.2,-17.08 -1.56,-2.02 -1.72,-4 c -0.22,-2.73 1.78,-5.75 4.12,-7.13 q 0.49,-0.29 0.97,0.02 8.39,5.34 14.89,11.86 1.95,1.97 2.11,4.51 0.86,13.41 -1.46,27.53 a 0.31,0.31 0 0 1 -0.45,0.22 q -0.14,-0.08 -0.27,-0.19 -0.12,-0.1 -0.18,-0.24 -3.39,-7.76 -6.81,-15.5 z","m 284.58,1349.02 q 5.05,11.98 7,21.38 3.39,16.32 -0.69,32.76 a 0.43,0.43 0 0 1 -0.76,0.16 c -10.12,-13.11 -21.17,-25.72 -34.11,-35.39 a 1.63,1.62 16.1 0 1 -0.65,-1.17 q -0.75,-8.89 2.46,-14.38 0.98,-1.67 1.18,-3.55 1.38,-12.95 2.87,-26.6 a 0.7,0.7 0 0 1 0.91,-0.59 c 11.21,3.6 17.28,16.67 21.79,27.38 z","m 353.36,1339.65 q -1.77,-13.46 -1.06,-24.75 0.06,-0.96 0.22,-1.92 c 0.7,-4.2 12.74,-12.42 16.33,-14.86 q 1.07,-0.72 2.08,0.08 c 3.24,2.56 4.92,6.49 2.19,10.15 -5.11,6.84 -9.99,13.59 -13.3,21.5 q -2.27,5.41 -5.06,11.31 -0.76,1.62 -1.15,-0.12 -0.15,-0.68 -0.25,-1.39 z","m 379.01,1322.5 c 1.17,9.01 1.97,18.19 3.1,26.72 0.13,0.98 0.26,1.92 0.78,2.79 q 3.21,5.33 2.84,13.44 -0.1,2.05 -1.78,3.29 c -12.07,8.93 -22.71,21.31 -32.45,33.67 q -0.48,0.61 -1.15,0.95 a 0.24,0.24 0 0 1 -0.34,-0.16 q -5.23,-21.38 1.99,-42.64 2.82,-8.31 6.7,-16.77 c 4.2,-9.17 9.45,-18.49 19,-22.07 a 0.98,0.97 -14.1 0 1 1.31,0.78 z","m 268.26,1427.94 c -13.55,0.97 -28,-0.1 -40.94,-5.21 a 0.76,0.76 0 0 1 -0.35,-1.14 c 8.83,-12.76 18.97,-25.24 27.65,-37.39 q 0.72,-1 1.89,-0.61 11.12,3.76 18.81,14.19 c 1.66,2.25 0.2,9.63 -0.4,12.23 q -2.17,9.25 -5.67,17.23 a 1.19,1.17 -79.8 0 1 -0.99,0.7 z","m 279.15,1427.43 c -2.43,-4.43 -2.1,-22.42 2.82,-25.6 q 0.48,-0.31 0.93,0.02 c 4.5,3.21 11.09,10.03 10.33,15.88 q -0.43,3.39 -0.54,7.02 a 3.3,3.3 0 0 1 -3.32,3.21 l -9.41,-0.05 q -0.55,0 -0.81,-0.48 z","m 382.04,1384.42 q 1.51,-0.66 3.03,-0.87 0.57,-0.07 0.91,0.39 l 27.73,37.1 a 1.23,1.22 61 0 1 -0.53,1.87 c -12.37,4.87 -27.24,6.04 -40.29,5.05 a 1.5,1.49 81 0 1 -1.27,-0.93 c -3.14,-7.8 -6.11,-16.5 -6.82,-25.44 q -0.2,-2.47 0.96,-4.02 6.68,-8.97 16.28,-13.15 z","m 347.64,1416.45 c -0.34,-4.76 6.41,-11.73 10.12,-14.46 a 1.41,1.4 -37.2 0 1 1.94,0.26 c 2.44,3.09 2.86,7.16 3.19,10.93 q 0.6,6.77 -0.53,13.21 a 1.96,1.95 5.2 0 1 -1.95,1.62 l -9.39,-0.1 a 2.74,2.74 0 0 1 -2.7,-2.53 q -0.35,-4.33 -0.68,-8.93 z","m 1096.04,0 h 7.79 c 22.49,2.45 53.18,10.99 60.21,36.27 q 0.46,1.66 2,2.05 c 64.38,16.44 60.01,99.49 44.24,147.61 q -2.62,7.99 -6.55,14.81 -0.51,0.89 -1.22,1.68 -0.97,1.07 -1.52,1.32 -3.63,1.58 -6.55,2.8 -14.77,6.1 -29.14,11 -0.74,0.26 -0.59,1.19 -0.52,-0.76 -1.47,-0.46 -4.4,1.42 -10.86,2.97 -3.97,1 -6.62,1.12 -5.28,0.24 -12.66,-0.36 -5.76,-0.52 -11.15,-2.21 -0.54,-0.17 -0.85,-0.03 -0.45,0.2 -0.58,0.77 0.26,-1.02 -0.52,-1.24 -9.76,-2.78 -19.21,-7.04 a 0.46,0.46 0 0 0 -0.65,0.43 l 0.39,12.23 q 0.49,15.83 -0.42,30.63 l -0.91,9.16 a 2.42,2.42 0 0 1 -1.99,2.15 q -11.5,2.06 -22.86,2.63 -5.84,0.05 -10.69,-1.12 -4.96,-1.19 -7,-1.31 -3.7,-0.23 -7.48,-0.12 -17.27,0.5 -33.97,1.33 -7.72,0.38 -15.15,-0.74 a 2.13,2.12 0.2 0 1 -1.78,-1.78 c -1,-6.77 1.75,-15.8 4.22,-22.15 q 5.88,-15.15 12.89,-32.55 c 7.85,-19.49 14.27,-41.02 13.35,-61.3 q -1.03,-22.68 -5.37,-57.36 -0.67,-5.33 -0.4,-10.31 0.98,-18.63 7.84,-37.04 5.87,-15.78 15.35,-24.54 c 7.92,-7.32 19.98,-14.55 31.09,-17.67 q 9.1,-2.55 18.79,-2.82 z m 40.66,79.56 c 15.08,3.29 29.45,-7.8 30.48,-23.26 q 0.15,-2.22 -0.63,-0.14 -6.61,17.62 -24.72,17.97 c -5.78,0.12 -11.81,-2.36 -16.39,-6.42 -1.53,-1.35 -3.74,-3.16 -5.84,-2.98 a 0.62,0.62 0 0 0 -0.5,0.9 q 5.86,11.37 17.6,13.93 z","m 1167.18,56.3 c -1.03,15.46 -15.4,26.55 -30.48,23.26 Q 1124.96,77 1119.1,65.63 a 0.62,0.62 0 0 1 0.5,-0.9 c 2.1,-0.18 4.31,1.63 5.84,2.98 4.58,4.06 10.61,6.54 16.39,6.42 q 18.11,-0.35 24.72,-17.97 0.78,-2.08 0.63,0.14 z","m 1133.1,222 -1.89,61.8 q -0.02,0.66 -0.62,0.4 -22.28,-9.35 -45.91,-9.91 a 0.77,0.77 0 0 1 -0.6,-1.22 q 1.38,-1.89 3.31,-2.48 c 6.78,-2.07 12.31,-3.9 18.36,-8.33 q 5.08,-3.71 7.66,-8.78 c 5.15,-10.11 6.3,-21.91 7.11,-32.95 q 0.13,-0.57 0.58,-0.77 0.31,-0.14 0.85,0.03 5.39,1.69 11.15,2.21 z","m 1164.71,218.73 c 1.42,12.25 1.86,24.62 7.81,35.59 3.46,6.38 11.4,11.41 17.38,13.62 q 4.31,1.6 8.68,2.96 1.85,0.58 2.75,2.35 a 0.65,0.65 0 0 1 -0.56,0.94 q -23.87,0.79 -45.98,10.03 a 0.34,0.34 0 0 1 -0.47,-0.3 l -1.94,-62.68 q 6.46,-1.55 10.86,-2.97 0.95,-0.3 1.47,0.46 z","m 1135.46,406.92 c -18.92,-8.6 -32.13,-23.67 -41.02,-42.55 q -5.92,-12.58 -12.01,-29.57 c -8.17,-22.8 -18.79,-46.58 -45.58,-51.11 q -2.73,-0.46 -0.13,-1.41 4.88,-1.81 11.29,-2.14 31.93,-1.68 62.2,8.18 c 8.7,2.84 17.39,6.76 24.41,12.87 q 2.26,1.96 2.37,4.56 c 1.34,31.32 1.02,63.51 1.17,95.68 q 0.01,2.48 -0.9,4.77 -0.52,1.31 -1.8,0.72 z","m 1207.43,323.66 c -6.47,16.09 -12.05,33.31 -20.26,48.12 q -13.47,24.27 -37.07,35.13 a 1.54,1.53 -20.3 0 1 -2.12,-0.97 q -0.48,-1.66 -0.5,-3.37 -0.3,-43.8 0.71,-95.35 c 0.05,-2.69 0.7,-4.25 2.8,-6.09 q 6.04,-5.32 13.64,-8.64 c 21.78,-9.51 47.77,-13.62 71.23,-12.54 4.41,0.2 9.17,0.92 13.49,2.46 q 1.76,0.62 -0.05,1.06 c -2.97,0.73 -5.89,1.25 -8.8,2.31 -17.14,6.22 -26.43,21.36 -33.07,37.88 z","m 1015.26,291.32 c 13.82,-8.28 31.54,1.05 42.43,10.31 a 0.79,0.78 46.2 0 1 -0.02,1.22 c -24.49,19.25 -48.03,41.91 -64.52,68.41 q -0.81,1.29 -0.91,-0.22 c -0.55,-8.02 -1.66,-16.16 -1.47,-24.04 q 0.34,-14.94 4.17,-28.72 4.91,-17.72 20.32,-26.96 z","m 1269.98,290.8 c 13.79,8.38 20.48,19.55 22.26,34.89 1.11,9.5 1.29,18.77 0.46,28.54 q -0.73,8.56 -1.29,17.08 -0.08,1.29 -0.8,0.22 c -16.86,-25.21 -37.38,-47.58 -59.38,-68.88 q -0.46,-0.45 0,-0.88 c 9.46,-8.91 18.65,-15.05 32.34,-13.43 2.34,0.28 4.42,1.25 6.41,2.46 z","m 1076.09,338.19 q 6.08,14 8.04,30.55 0.06,0.58 -0.52,0.57 -11.77,-0.05 -23.32,-2.12 -15.59,-2.79 -31.04,-5.99 a 1.37,1.36 12.9 0 1 -1.05,-1.66 c 4.67,-18.66 16.53,-35.54 33.45,-45.02 a 0.84,0.83 59.5 0 1 1.11,0.29 c 4.8,7.66 9.75,15.13 13.33,23.38 z","m 1136.59,472.49 c -4.61,16.03 -15.02,30.53 -26.92,42.6 q -13.41,13.6 -29.37,25.62 -0.65,0.5 -0.73,-0.32 -5.92,-63.46 -22.92,-123.09 -4.96,-17.4 -9.99,-34.68 a 0.7,0.7 0 0 1 0.74,-0.89 q 8.92,0.83 16.32,1.52 10.81,1.01 19.97,-4.41 0.54,-0.32 1,0.1 1.78,1.59 3.48,3.41 22.52,24.07 30.7,32.06 7.98,7.79 16.19,14.02 0.79,0.6 1.05,1.52 6.33,22.2 0.48,42.54 z","m 1208.41,340.35 c 3.56,-8.92 9.08,-17.44 14.24,-25.41 a 0.92,0.91 29.5 0 1 1.18,-0.32 c 16.77,8.66 28.69,26.73 33.4,44.65 q 0.44,1.67 -1.25,2 c -18.03,3.6 -36.04,7.81 -54.02,8.1 q -0.68,0.01 -0.6,-0.67 1.86,-15.33 7.05,-28.35 z","m 1238.86,382.59 c -6.36,21.96 -12.97,44.37 -18.07,65.96 q -10.8,45.75 -14.79,91.85 a 0.46,0.46 0 0 1 -0.74,0.33 Q 1184.28,525.02 1169.34,508 c -8.23,-9.38 -15.46,-20.54 -19.54,-32.61 q -6.78,-20.06 -1.17,-43.01 c 0.49,-1.99 0.83,-3.24 2.53,-4.57 17.75,-13.89 33.26,-32.01 49.33,-48.67 q 0.64,-0.67 1.43,-0.19 9.01,5.38 20.51,4.24 7.75,-0.76 15.78,-1.39 a 0.62,0.62 0 0 1 0.65,0.79 z","m 1068.62,544.21 c 7.96,11.18 10.18,25.23 10.98,38.79 a 1.16,1.16 0 0 1 -0.56,1.06 l -18.13,10.62 a 0.4,0.39 -13.5 0 1 -0.6,-0.36 q 1.04,-16.62 2.69,-32.09 0.79,-7.45 2.8,-14.26 0.6,-2.03 1.74,-3.74 a 0.66,0.65 -45.9 0 1 1.08,-0.02 z","m 1133.23,596.5 c -0.34,6.54 -1.25,13 -1.82,19.57 q -0.07,0.85 -0.6,0.17 -3.62,-4.73 -6.59,-7.98 -9.72,-10.63 -18.63,-20.4 -12.89,-14.11 -23.33,-31.15 a 0.57,0.57 0 0 1 0.2,-0.78 q 7.87,-4.59 14.81,-11.15 c 12.33,-11.64 23.63,-24.56 35.33,-36.99 q 0.87,-0.93 0.88,0.34 c 0.19,29.32 1.27,58.9 -0.25,88.37 z","m 1199.62,562.36 c -10.91,16.62 -23.7,30.13 -37.46,44.84 q -3.74,4 -7.34,8.9 -0.68,0.93 -0.82,-0.22 c -1.8,-15.45 -2.6,-31.26 -2.53,-47.01 q 0.14,-30.97 0.58,-60.87 0.02,-1.16 0.8,-0.31 13.63,14.85 25.73,27.71 7.18,7.63 15.56,14.48 4.25,3.47 8.77,5.95 0.51,0.27 0.23,0.78 -1.61,2.85 -3.52,5.75 z","m 1205.91,583.12 c 0.67,-13.86 3,-27.66 11.11,-39.08 a 0.57,0.57 0 0 1 0.96,0.06 q 1.93,3.49 2.75,7.64 c 2.78,13.99 3.44,28.55 4.52,42.69 a 0.37,0.36 13.1 0 1 -0.55,0.34 l -18.27,-10.7 a 1.05,1.04 16.6 0 1 -0.52,-0.95 z","m 976.72,479.34 q -0.46,-17.73 -0.59,-32.11 c -0.22,-24.28 5.62,-47.43 19.17,-67.7 q 0.38,-0.55 0.24,0.1 -9.84,49.08 -17.78,99.12 a 0.83,0.82 -4 0 1 -0.58,0.66 l -0.25,0.08 q -0.21,0.06 -0.21,-0.15 z","m 990.45,481.03 c -2.39,-3.13 -3.03,-8.64 -3.15,-12.61 q -0.81,-26.18 5.96,-50.71 a 0.37,0.37 0 0 1 0.61,-0.17 q 0.16,0.15 0.19,0.37 c 2.18,16.06 4.1,31.34 3.14,46.56 -0.33,5.2 -1.01,12.19 -4.17,16.53 a 1.61,1.61 0 0 1 -2.58,0.03 z","m 1028.38,422.24 c 0.27,25.48 -7.52,49.09 -23.37,68.41 q -1.16,1.41 -0.93,-0.4 0.44,-3.53 0.41,-7.83 -0.06,-10.3 -1.3,-22.14 -2.2,-20.98 -3.39,-41.99 -0.61,-10.99 0.7,-23.78 c 1.65,-15.98 6.95,-30.6 19.9,-39.63 a 0.42,0.41 73.8 0 1 0.65,0.36 q -0.32,8.22 1.06,16.55 c 2.81,16.86 6.09,33.63 6.27,50.45 z","m 1281,491.32 c -15.93,-19.27 -23.98,-42.53 -23.89,-67.9 q 0.04,-11.8 1.5,-21.9 2.13,-14.76 4.78,-30.03 1.39,-8.03 1.05,-16.2 a 0.44,0.44 0 0 1 0.7,-0.38 c 15.59,11.17 19.78,29.71 20.57,48.58 q 0.43,10.46 -0.35,21.17 -1.37,18.51 -3.48,40.31 -1.27,13.12 -0.53,26.21 0.03,0.6 -0.35,0.14 z","m 1290.47,379.83 c 11.24,17.52 17.33,36.08 18.47,57.41 0.75,14.09 0.07,27.95 0.05,41.97 a 0.28,0.28 0 0 1 -0.41,0.24 l -0.26,-0.14 q -0.65,-0.34 -0.76,-1.06 -7.8,-49.99 -17.59,-98.21 -0.29,-1.43 0.5,-0.21 z","m 1291.39,418.15 q 0.03,-0.24 0.18,-0.46 0.48,-0.71 0.7,0.12 6.89,26.33 5.89,50.76 c -0.16,3.99 -0.69,8.84 -2.91,12.24 a 1.69,1.68 -51.8 0 1 -2.56,0.31 c -2.76,-2.6 -3.77,-9.43 -4.13,-13.42 -1.44,-16.19 0.36,-32.39 2.83,-49.55 z","m 930.6,575.85 q 12.51,-34.52 28.14,-65.44 0.43,-0.86 0.47,0.1 c 0.49,12.97 -1.54,25.43 -3.91,38.74 -2.51,14.09 -8.58,26.84 -13.42,40.42 q -1.72,4.85 -6.72,12.65 -6.65,10.39 -13.96,19.24 -0.97,1.19 -0.94,-0.34 0.15,-6.74 1.54,-13.78 3.2,-16.15 8.8,-31.59 z","m 941.59,538.06 c -10.38,28.73 -19.89,57.37 -27.03,86.93 q -2.23,9.27 -3.43,18.85 -0.08,0.65 -0.71,0.78 -2.96,0.63 -5.97,-0.23 c -6.64,-1.91 -6.12,-8.24 -4.18,-13.33 q 16.12,-42.22 33.46,-84.93 5.37,-13.2 12.03,-26.13 2.79,-5.42 6.2,-10.06 1.45,-1.95 0.5,0.29 -5.71,13.57 -10.87,27.83 z","m 975.21,499.01 c 1.84,-4.34 5.3,-10.94 10.55,-11.69 3.15,-0.45 8.93,-1.45 11.43,0.58 q 3.23,2.63 1.33,6.34 -3.58,7.04 -8.39,12.41 -7.93,8.86 -17.96,19.2 a 0.33,0.32 -34.8 0 1 -0.53,-0.09 q -1.15,-2.76 -1.06,-6.04 0.31,-10.51 4.63,-20.71 z","m 999.09,525.32 q -17.79,35.36 -41.48,67.79 c -7.52,10.28 -15.96,20.81 -26,28.74 a 0.38,0.38 0 0 1 -0.53,-0.06 q -0.12,-0.14 -0.06,-0.3 11.88,-29.53 23.3,-54.73 6.13,-13.51 13.08,-26.59 3.39,-6.37 7.64,-12.19 c 1.13,-1.54 2.35,-1.94 4.17,-1.93 q 4.02,0.02 8.07,0.22 c 3.63,0.18 9.88,-4.42 13.11,-6.8 0.2,-0.14 0.64,-0.23 0.88,-0.2 a 0.39,0.39 0 0 1 0.32,0.53 q -1.15,2.82 -2.5,5.52 z","m 1287.36,495.1 q -0.66,-1.22 -1,-2.61 c -0.91,-3.66 3.19,-5.9 6.21,-5.78 q 4.25,0.16 7.87,0.8 c 8.25,1.44 13.07,19.85 14.04,26.73 q 0.78,5.48 -0.26,11.26 a 0.58,0.57 -61.9 0 1 -0.98,0.3 q -8.13,-8.44 -16.02,-16.95 -5.71,-6.16 -9.86,-13.75 z","m 1374.91,644.61 a 0.63,0.62 -88.1 0 1 -0.49,-0.53 q -1.21,-9.55 -3.48,-19.07 c -6.9,-28.95 -17.02,-59.28 -27.49,-88.05 q -4.81,-13.23 -10.53,-26.85 -0.87,-2.08 0.48,-0.27 2.91,3.89 5.26,8.23 6.11,11.31 10.9,22.92 19.34,46.92 36.37,92.34 1.24,3.29 0.04,6.8 c -1.45,4.24 -7.09,5.35 -11.06,4.48 z","m 1326.82,510.35 c 12.89,26.28 24.62,53.47 32.98,80.83 q 4.59,15.02 5.5,30.08 0.09,1.54 -0.91,0.36 -9.8,-11.56 -17.28,-24.72 -2.96,-5.2 -5.36,-12.12 -2.76,-7.98 -6.01,-15.96 c -4.29,-10.55 -5.9,-21.36 -7.75,-32.59 q -2.18,-13.15 -1.71,-25.77 0.04,-1.12 0.54,-0.11 z","m 1354.08,620.73 q 0.96,2.42 -1,0.71 -9.65,-8.41 -17.52,-18.38 -24.99,-31.7 -45.4,-70.39 -3.25,-6.15 -6.17,-12.68 -0.09,-0.2 -0.03,-0.4 a 0.51,0.51 0 0 1 0.78,-0.29 c 4.23,2.88 9.9,7.54 15.41,6.95 q 3.07,-0.34 6.17,-0.24 c 1.9,0.05 3.28,0.57 4.42,2.2 7.5,10.74 13.36,23.21 18.79,35.06 q 12.91,28.18 24.55,57.46 z","m 848.29,759.36 c -5.06,1.08 -7.66,-1.55 -5.81,-6.56 6.01,-16.27 11.17,-30.37 18.43,-44.8 q 1.12,-2.22 3.5,-1.5 l 0.45,0.14 a 3.88,3.87 16.7 0 1 2.59,4.81 c -4.79,16.16 -11.42,31.25 -18.02,46.96 a 1.59,1.57 -84.6 0 1 -1.14,0.95 z","m 847.54,670.63 q 10.11,-7.1 20.43,-14.71 c 1.82,-1.34 3.93,-1.24 5.61,0.25 q 1.28,1.14 0.18,2.44 -14.63,17.34 -36.12,26.57 -2.85,1.23 -6.59,0.27 -0.66,-0.17 -1.22,-0.56 -2.78,-1.93 0.1,-3.71 c 5.74,-3.54 11.89,-6.53 17.61,-10.55 z","m 857.95,703.24 c -4.4,13.3 -9.63,25.8 -16.79,37.33 q -1.72,2.78 -4.23,4.64 a 1.09,1.09 0 0 1 -1.74,-0.77 c -1.48,-16.04 8.92,-33.06 16.88,-46.35 q 0.57,-0.95 1.66,-0.8 c 2.95,0.39 5.23,2.88 4.22,5.95 z","m 875.79,722.55 c -4.07,11.58 -8.41,22.82 -15.01,33 q -1.32,2.03 -3.6,3.48 -0.5,0.32 -0.97,-0.05 c -2.61,-2.08 -1.53,-6.69 -0.45,-9.36 q 5.27,-13.01 10.45,-25.43 1.81,-4.36 4.29,-8.03 0.62,-0.92 1.74,-0.88 c 4.7,0.15 4.82,3.66 3.55,7.27 z","m 887.56,727.64 q -3.99,9.72 -9.96,19.13 -0.8,1.27 -2.1,1.97 a 0.74,0.74 0 0 1 -1.08,-0.76 q 1.91,-12.47 8.14,-23.5 2.02,-3.58 4.82,-5.9 a 0.94,0.94 0 0 1 1.47,0.36 c 1.15,2.7 -0.24,6.15 -1.29,8.7 z","m 902.05,654.63 c 1.72,20.81 -0.74,43.2 -13.83,59.63 -1.5,1.87 -3.8,1.35 -5.78,0.55 q -7.06,-2.82 -10.22,-9.71 c -0.79,-1.73 -2.34,-3.24 -3.92,-4.25 q -5.99,-3.87 -10.35,-8.32 a 2.19,2.18 28.4 0 1 -0.59,-1.97 q 1.69,-8.62 7.46,-16.29 7.41,-9.85 18.48,-23.61 0.37,-0.46 0.96,-0.45 8.59,0.19 16.75,3.06 a 1.58,1.57 -82.5 0 1 1.04,1.36 z","m 1390.47,703.5 c -7.03,-15.23 -8.6,-32.38 -6.98,-49.44 a 0.84,0.84 0 0 1 0.55,-0.71 q 8.24,-2.9 16.94,-3.13 a 1.84,1.82 -19.6 0 1 1.51,0.71 q 7.66,9.84 15.58,19.76 7.56,9.46 9.92,18.85 c 0.44,1.72 -0.22,3.09 -1.51,4.23 q -4.73,4.18 -10.02,7.65 -2.13,1.39 -3.17,3.63 c -2.09,4.49 -5.23,7.65 -10.01,9.66 q -2.32,0.97 -4.45,0.69 -0.49,-0.06 -0.83,-0.42 -4.41,-4.73 -7.53,-11.48 z","m 1434.6,668.37 q 8.2,5.82 20.84,12.66 3.02,1.63 0.3,3.74 -0.49,0.38 -1.08,0.56 -3.68,1.1 -6.72,-0.17 -21.61,-9.06 -36.36,-26.82 -0.91,-1.09 0.16,-2.02 c 2.56,-2.23 4.17,-1.59 6.69,0.28 q 8.2,6.11 16.17,11.77 z","m 1440.18,733.51 c -5.02,-9.9 -10.12,-20.82 -13.01,-31.69 q -0.15,-0.58 0.1,-1.13 1.52,-3.24 4.84,-3.48 0.7,-0.05 1.06,0.55 c 8.34,13.8 18.29,30.28 17.05,46.84 a 0.97,0.97 0 0 1 -1.49,0.74 c -3.56,-2.27 -6.64,-8.06 -8.55,-11.83 z","m 1431.61,747.81 q -8.05,-18.9 -13.4,-35.42 -0.77,-2.34 0.9,-4.93 0.26,-0.41 0.73,-0.64 3.35,-1.63 4.67,0.91 3.49,6.76 6.36,13.86 6.23,15.39 12.52,32.24 c 1.04,2.81 0.09,4.43 -2.57,5.47 q -3.87,1.52 -5.42,-2.33 -1.86,-4.6 -3.79,-9.16 z","m 1409.03,720.33 c -1.15,-3.85 4.48,-7.35 6.5,-3.44 1.02,1.99 2.25,3.91 3.11,5.95 q 5.89,13.98 11.33,27.6 1.3,3.26 0.57,7.15 a 1.77,1.77 0 0 1 -2.76,1.12 c -3.33,-2.36 -6.22,-7.81 -8.08,-11.63 -4.21,-8.63 -7.92,-17.55 -10.67,-26.75 z","m 1407.92,746.8 c -4.19,-6.47 -7.65,-13.37 -10.63,-20.61 q -1.4,-3.4 -0.83,-7.06 a 0.95,0.94 -66.3 0 1 1.52,-0.6 q 2.67,2.14 4.37,5.02 6.61,11.16 8.73,24.5 a 0.6,0.6 0 0 1 -0.81,0.65 q -1.51,-0.6 -2.35,-1.9 z","m 1031.34,630.56 q 8.17,-17.96 22.15,-29.52 0.57,-0.47 1.35,-0.78 c 0.63,-0.25 1.17,-0.54 1.88,-0.51 14.27,0.79 25.72,4.26 35.26,15.37 q 6.45,7.51 12.43,13.9 a 0.36,0.36 0 0 1 -0.21,0.6 c -34.24,5.14 -63.6,20.7 -83.41,49.12 q -0.77,1.1 -0.69,-0.24 1.54,-26.6 11.24,-47.94 z","m 1092.12,758.09 q -11.32,3.91 -20.99,7.71 c -12.16,4.78 -21.24,13.16 -25.53,25.74 a 0.48,0.48 0 0 1 -0.84,0.14 c -13.74,-17.9 -25.37,-38.01 -28.48,-60.45 -4.82,-34.78 16.06,-62.1 45.13,-78.08 q 32.39,-17.79 71.37,-20.24 0.77,-0.05 0.81,0.72 0.34,5.98 0.51,12.21 0.73,27.38 0.54,74.62 0,0.87 -0.42,1.68 -13.36,26.01 -42.1,35.95 z","m 1186.16,755.14 q -22.34,-9.6 -34.37,-32.01 -0.93,-1.73 -0.95,-3.5 -0.44,-43.95 0.95,-86.05 a 0.58,0.58 0 0 1 0.61,-0.56 q 41.96,2.14 76.79,23.16 c 13.08,7.9 25.57,19.74 32.87,33.53 18.71,35.37 0.74,73.49 -21.32,101.95 a 0.51,0.51 0 0 1 -0.88,-0.15 c -5.18,-15.06 -16.82,-23.21 -31.43,-28.03 q -12.38,-4.09 -22.27,-8.34 z","m 1264.84,679.01 c -19.47,-28.27 -49.51,-44.62 -83.31,-49.28 a 0.48,0.48 0 0 1 -0.29,-0.79 q 6.39,-7.08 11.97,-13.48 c 9.56,-10.98 20.54,-14.92 34.76,-15.73 q 2.05,-0.11 3.56,1.07 c 22.85,17.9 32.44,49.93 33.85,78.03 q 0.06,1.04 -0.54,0.18 z","m 1105.13,759.58 c 5.8,-4.09 12.22,-8.33 18.77,-11.59 a 0.54,0.54 0 0 1 0.76,0.34 q 6.8,24.08 7.01,48.83 0.14,15.6 -0.3,31.35 -0.18,6.57 -1.58,13.23 -3.79,18 -7.08,34.37 -5.52,27.39 -7.25,53.63 -0.01,0.2 -0.21,0.19 h -0.01 q -0.21,0 -0.21,-0.21 0.06,-11.05 -1.13,-21.98 -3.47,-31.95 -10.99,-67.96 c -3.17,-15.15 -5.96,-29.39 -7.82,-44.53 q -1.41,-11.59 -0.64,-23.56 c 0.24,-3.74 7.85,-10.11 10.68,-12.11 z","m 1103.25,880.79 q 0.13,-2.03 0.52,-4.03 0.12,-0.59 0.23,0 6.54,34.5 9.4,71 1.16,14.9 0.83,30.46 c -0.35,16.42 -2.06,31.59 -8.52,45.43 q -0.65,1.38 -0.93,-0.12 -1.07,-5.81 -1.74,-12.63 c -4.13,-42 -2.61,-84.7 0.21,-130.11 z","m 1170.31,929.79 q -0.01,0.14 -0.14,0.14 h -0.01 q -0.15,0 -0.16,-0.15 c -1.65,-27.23 -6.7,-52.91 -12.71,-80.29 q -1.04,-4.77 -2.03,-9.9 -0.97,-5.04 -1.11,-10.04 -0.71,-25 0,-41.29 0.88,-20.1 6.78,-40.2 a 0.39,0.39 0 0 1 0.58,-0.23 c 9.66,5.72 22.47,11.93 28.7,21.66 q 0.95,1.49 1.03,4.47 c 0.23,9.46 -0.26,19.48 -1.78,29.2 q -3.09,19.91 -8.67,45.97 -4.33,20.25 -8.36,50.7 c -1.32,9.97 -1.83,19.78 -2.12,29.96 z","m 1182.66,888.38 c 3.02,46.17 3.96,90.2 -1.62,134.34 q -0.38,3.02 -1.62,0.24 -5.13,-11.5 -6.75,-24.8 -2.53,-20.86 -1.07,-43.33 2.55,-39.34 9.73,-77.33 0.48,-2.54 0.64,0.04 0.36,5.65 0.69,10.84 z","m 1016.46,760.39 c 9.44,12.24 16.13,25.63 21.41,40.04 q 0.82,2.23 0.84,4.98 0.07,11.27 -2.12,20.02 -2.75,11.03 -6.86,22.65 -0.52,1.46 -0.85,-0.05 -5.74,-25.82 -9.75,-52.59 -2.71,-18.1 -3.52,-34.73 -0.08,-1.52 0.85,-0.32 z","m 1070.52,797.23 c -11.68,27.55 -15.75,60.62 -14.27,91.04 q 0.39,8.01 2.12,18.82 4.13,25.86 6.66,45.29 c 2.03,15.61 1.65,31.91 -2.1,47.3 q -0.46,1.88 -0.63,-0.05 -1.63,-18.54 -5.82,-37.03 c -4.65,-20.57 -11.75,-43.58 -16.62,-63.37 -3.73,-15.15 -6.46,-30.31 -6.22,-45.8 q 0.49,-31.41 19.87,-55.13 c 2.88,-3.51 6.39,-5.98 9.88,-8.87 q 4.53,-3.74 10.3,-2.59 a 1.34,1.33 19.9 0 1 0.91,1.94 q -2.27,4.18 -4.08,8.45 z","m 1098.11,859.08 c 1.35,28.16 0.76,58.11 -0.79,88.31 q -0.29,5.81 -1.41,12.09 -3.22,18.13 0.59,38.78 0.25,1.36 -0.6,0.27 c -20.01,-25.52 -30.66,-57.27 -32.98,-89.64 -3.21,-44.66 6.94,-89.32 20.75,-132.24 q 0.55,-1.71 1.12,0 4.19,12.73 6.41,24.46 5.53,29.26 6.91,57.97 z","m 1219.83,958.26 c 1.6,-16.19 4.52,-34.12 7.27,-51.04 q 1.66,-10.21 2.07,-18.85 1.54,-32.19 -5.11,-62.59 -4.38,-20.02 -13.16,-37.05 -0.74,-1.43 0.83,-1.82 c 6.74,-1.68 10.82,2.92 15.54,6.72 q 2.63,2.11 4.95,4.97 22.46,27.73 19.33,65.93 c -1.28,15.6 -4.64,30.53 -8.67,45.57 q -4.34,16.19 -8.51,30.94 -8.04,28.43 -11.39,59.02 -0.17,1.55 -0.51,0.03 -4.7,-20.89 -2.64,-41.83 z","m 1222.33,911.18 c -2.52,31.89 -13.09,61.94 -32.73,87.27 q -0.72,0.94 -0.52,-0.23 2.27,-12.72 1.81,-27.27 -0.2,-6.27 -1.31,-11.44 -1.06,-4.94 -1.37,-9.68 -2.26,-34.73 -1.33,-78.46 0.82,-38.23 7.92,-73.18 2.24,-11.02 6.07,-21.84 0.39,-1.11 0.77,0.01 c 14.36,43.28 24.25,89.74 20.69,134.82 z","m 1252.18,789.16 c 4.38,-10.33 10.1,-20.26 17.11,-29.06 q 0.66,-0.83 0.64,0.22 -0.05,2.47 -0.26,5.11 c -2.25,28.2 -7.17,55.27 -13.07,82.76 q -0.28,1.33 -0.76,0.06 -5.28,-13.81 -7.95,-27.73 c -1.27,-6.66 -2.21,-15.94 0.54,-22.48 q 1.91,-4.56 3.75,-8.88 z","m 1058.29,1085.75 c 6.08,-36.26 10.83,-64.98 13.27,-97.84 a 0.64,0.63 12.9 0 1 0.87,-0.54 c 4.34,1.73 9.74,5.17 11.34,9.62 q 0.48,1.32 0.33,3.57 c -2.18,33.02 -2.33,66.33 -2.21,98.92 q 0.04,10.61 0.89,19.22 2.51,25.4 2.71,52.08 c 0.09,12.28 -0.31,25.64 -3.38,37.51 q -0.44,1.7 -1.2,3.04 a 1.46,1.45 41.5 0 1 -2.43,0.15 c -11.56,-15.48 -22.57,-30.58 -27.04,-49.16 -1.94,-8.07 -1.22,-16.06 -0.32,-24.08 q 3.25,-29.05 7.17,-52.49 z","m 1065.65,1205.72 q 0.18,-0.49 0.65,-0.28 0.57,0.24 0.99,0.74 c 7.66,9.08 12.41,22.27 15.49,34.01 q 4.92,18.73 7.73,38.56 5.06,35.68 6.15,72.03 0.14,4.75 0.25,9.3 0.09,3.29 -3.11,2.5 -0.29,-0.07 -0.59,-0.13 -3.27,-0.66 -3.31,-4 c -0.46,-33.25 -5.05,-66.1 -13.91,-98.69 q -4.29,-15.78 -9.2,-30.12 c -2.89,-8.45 -4,-15.96 -1.14,-23.92 z","m 1092.9,1005.49 c 6.21,14.55 10.89,30.05 15.1,45.29 q 10.42,37.71 15.89,75.17 c 2.5,17.09 4.13,34.52 2.57,51.57 -0.69,7.55 -2.44,16.36 -7.25,22.3 a 0.72,0.71 31.3 0 1 -0.84,0.2 q -15.39,-6.63 -22.38,-22.48 -0.37,-0.84 -0.47,-1.77 -7.84,-73.34 -8.63,-146.47 -0.15,-13.23 1,-26.05 0.18,-2.03 0.73,-4.04 a 0.43,0.43 0 0 1 0.78,-0.13 q 2.25,3.5 3.5,6.41 z","m 1105.01,1296.15 c 0.31,-3.79 0.81,-7.66 0.78,-11.4 -0.13,-20.92 -0.61,-43.07 2,-63.38 0.83,-6.47 2.37,-14.24 6.84,-19.26 a 0.48,0.48 0 0 1 0.83,0.26 q 2,15.5 0.91,32.56 -1.2,18.89 -3.49,38.19 -1.15,9.79 -1.38,19.57 -0.5,21.82 -2.41,44.66 -0.8,9.48 -2.65,18.21 a 0.62,0.61 -66.5 0 1 -0.96,0.38 q -3.82,-2.71 -4.14,-6.62 -0.59,-7.27 0.39,-17.04 1.85,-18.46 3.28,-36.13 z","m 1195.51,999.93 q 1.11,-2 1.54,0.25 0.83,4.43 1.06,9.07 0.79,16.08 0.37,32.68 -1.79,71.08 -8.41,133.14 c -0.54,5.01 -5.87,11.84 -9.39,15.76 -3.68,4.08 -8.74,6.74 -13.52,9.33 q -0.36,0.2 -0.63,-0.11 c -4.85,-5.52 -6.81,-14.78 -7.44,-21.9 -1.74,-19.58 0.51,-41.13 3.73,-60.68 q 6.55,-39.63 18.22,-79.21 3.88,-13.17 8.74,-26 2.41,-6.37 5.73,-12.33 z","m 1170.98,1202.22 q 2.43,2.66 3.69,6.26 c 3.13,8.93 4.01,18.89 4.48,28.32 q 1.05,21.18 0.46,40.21 -0.29,9.19 0.45,16.73 1.84,18.75 3.59,37.51 0.69,7.41 0.77,15.52 0.06,5.8 -4.1,9 a 0.89,0.89 0 0 1 -1.42,-0.54 q -2.23,-11.91 -3.17,-25.71 -1.35,-19.53 -1.75,-36.62 -0.22,-9.41 -1.32,-18.68 -2.7,-22.94 -3.76,-42.69 -0.78,-14.6 1.04,-28.98 a 0.6,0.6 0 0 1 1.04,-0.33 z","m 1209.54,1220.37 q 3.46,-8.19 9.41,-14.95 a 0.5,0.49 56.8 0 1 0.84,0.18 q 1.93,5.91 1.63,12.13 -0.21,4.19 -2.73,11.81 -8.63,26.04 -13.9,49.21 -8.52,37.45 -9.27,80.13 -0.04,2.72 -2.68,3.4 -0.94,0.24 -1.91,0.38 -2.41,0.33 -2.37,-2.1 0.65,-35.68 4.84,-70.31 c 2.84,-23.48 7.15,-48.63 16.14,-69.88 z","m 1234.23,1161.52 c -4.22,19.14 -15.78,34.23 -26.98,49.71 a 1.72,1.72 0 0 1 -3.01,-0.42 q -1.93,-5.29 -2.63,-11.11 -1.51,-12.55 -1.6,-22.65 -0.27,-28.3 2.59,-57.1 0.96,-9.64 1.02,-20.11 0.27,-52.48 -2.22,-101.41 c -0.04,-0.76 0.35,-1.89 0.76,-2.54 q 3.68,-5.85 11.13,-8.53 0.53,-0.19 0.58,0.37 2.93,37.23 10.25,79.5 c 4.59,26.56 9.04,54.75 11.1,81.03 q 0.51,6.47 -0.99,13.26 z","m 1079.17,1372.43 q 2.14,-5.13 4.33,-10.15 0.64,-1.46 0.77,0.13 0.19,2.38 0.04,5.19 -0.48,8.92 -1.17,17.73 c -0.55,6.98 -0.51,14.62 0.97,21.25 q 0.81,3.6 3.17,7.55 2.42,4.04 6.98,2.53 2.09,-0.69 2.69,-2.94 c 5.05,-18.81 8.53,-32.57 10.08,-47.69 q 0.17,-1.71 0.65,-0.06 c 4.88,16.71 7.77,34.11 9.71,51.52 a 2.81,2.81 0 0 1 -0.55,2.02 c -5.24,7.01 -14.76,8.75 -23.07,8.71 -8.31,-0.03 -16.89,-1.11 -24.67,-3.97 -3.23,-1.19 -5.27,-5.26 -4.38,-8.25 4.42,-14.8 8.65,-29.67 14.45,-43.57 z","m 1206.8,1373.7 q 8.72,22.21 13.81,42.33 0.94,3.7 -1.71,6.53 -1.44,1.54 -5.28,2.63 -14.71,4.18 -29.01,2.49 -9.46,-1.11 -14.96,-6.81 -1.68,-1.75 -1.46,-3.83 2.75,-26.35 9.42,-50.74 0.68,-2.5 0.89,0.09 0.63,7.86 2.59,16.87 2.96,13.59 7.32,30.23 0.79,2.98 3.86,3.47 3.52,0.56 5.1,-1.58 c 2.84,-3.86 4.42,-8.89 4.83,-13.69 0.96,-11.15 -0.35,-22.32 -1,-33 q -0.2,-3.25 0.17,-6.56 0.09,-0.79 0.42,-0.07 2.74,5.83 5.01,11.64 z"];
const BH={"mf":[["chest",[0,1]],["obliques",[2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17]],["abs",[18,19,20,21,22,23,24,25]],["biceps",[26,27]],["triceps",[28,29]],["neck",[30,31,32,33,34]],["trapezius",[35,36]],["deltoids",[37,38]],["adductors",[39,40,41,42,43,44]],["quadriceps",[45,46,47,48,49,50]],["knees",[51,52,53,54]],["tibialis",[55,56]],["calves",[57,58,59,60]],["forearm",[61,62,63,64,65,66]],["hands",[67,68,69,70,71,72,73,74,75,76,77,78]],["ankles",[79,80,81,82]],["feet",[83,84,85,86]],["head",[87]],["hair",[88]]],"mb":[["neck",[89,90]],["trapezius",[91,92]],["deltoids",[93,94]],["upper-back",[95,96,97,98,99,100]],["triceps",[101,102,103,104,105,106]],["lower-back",[107,108,109,110]],["forearm",[111,112,113,114,115,116,117,118]],["gluteal",[119,120,121,122]],["adductors",[123,124]],["hamstring",[125,126,127,128,129,130,131,132]],["calves",[133,134,135,136,137,138,139,140]],["ankles",[141,142]],["feet",[143,144]],["hands",[145,146,147,148,149,150,151,152,153,154,155,156]],["head",[157]],["hair",[158]]],"ff":[["neck",[159,160,161,162,163]],["trapezius",[164,165]],["hair",[166,167]],["deltoids",[168,169,170,171]],["head",[172]],["chest",[173,174]],["biceps",[175,176]],["triceps",[177,178]],["obliques",[179,180,181,182,183,184,185,186,187,188,189,190]],["abs",[191,192,193,194,195,196,197,198]],["forearm",[199,200,201,202,203,204,205,206]],["hands",[207,208,209,210,211,212,213,214,215,216,217,218]],["adductors",[219,220,221,222,223,224]],["quadriceps",[225,226,227,228,229,230]],["knees",[231,232,233,234,235,236]],["tibialis",[237,238]],["calves",[239,240,241,242]],["ankles",[243,244,245,246]],["feet",[247,248,249,250]]],"fb":[["hair",[251,252]],["neck",[253,254]],["trapezius",[255,256]],["deltoids",[257,258]],["upper-back",[259,260,261,262]],["lower-back",[263,264,265,266]],["triceps",[267,268,269,270,271,272]],["forearm",[273,274,275,276,277,278,279,280]],["hands",[281,282,283,284,285,286,287,288,289,290,291,292]],["gluteal",[293,294,295,296]],["adductors",[297,298,299,300]],["hamstring",[301,302,303,304,305,306]],["calves",[307,308,309,310,311,312,313,314]],["feet",[315,316]]]};
/* our muscle groups -> its slugs */
const BH_MAP={chest:['chest'],shoulders:['deltoids'],back:['upper-back','trapezius'],lats:['upper-back'],biceps:['biceps'],triceps:['triceps'],forearms:['forearm'],core:['abs','obliques'],glutes:['gluteal'],quads:['quadriceps'],hamstrings:['hamstring'],calves:['calves']};
const BH_SLUG_OF={};Object.entries(BH_MAP).forEach(([k,ss])=>ss.forEach(s=>(BH_SLUG_OF[s]=BH_SLUG_OF[s]||[]).push(k)));
function bhFemale(){return ((D&&D.body)||{}).sex==='f';}
function bhSet(side){return BH[(bhFemale()?'f':'m')+(side==='back'?'b':'f')];}
const BH_VB={front:'0 0 724 1448',back:'724 0 724 1448'};
function bhPaths(ids){return ids.map(i=>`<path d="${BH_P[i]}"/>`).join('');}
/* one muscle group's colour for a slug: the strongest of the groups that share it */
function bhPick(slug,colOf){let best=null;(BH_SLUG_OF[slug]||[]).forEach(k=>{const c=colOf(k);if(c&&(!best||c.w>best.w))best=c;});return best;}
/* the figure. colOf(k) -> {c:colour,w:weight,o:opacity} or null. opts: {cls, glow, interactive, sel, anim, label} */
function bhFigure(side,colOf,o){o=o||{};const parts=bhSet(side),gid='bhg'+(o.cls||'')+side;
  const base=[],light=[],lit=[];let n=0;
  parts.forEach(([slug,ids])=>{const P=bhPaths(ids);if(slug==='head'||slug==='hair'){light.push(P);return;}base.push(P);
    const c=bhPick(slug,colOf);if(!c)return;const k=(BH_SLUG_OF[slug]||[])[0];
    lit.push(o.interactive?`<g class="mg${o.sel&&(BH_SLUG_OF[slug]||[]).includes(o.sel)?' sel':''}" data-m="${k}" style="--d:${(n++)*60}ms" role="button" tabindex="0" aria-label="${muscleName(k)}" onclick="mapPick('${k}')"><g fill="${c.c}"${c.o!=null?` opacity="${c.o}"`:''}>${P}</g></g>`
      :`<g fill="${c.c}"${c.o!=null?` opacity="${c.o}"`:''}>${P}</g>`);});
  const sw=o.sw||1;
  return `<svg class="bh ${o.cls||''}" viewBox="${BH_VB[side]}" ${o.label?`role="img" aria-label="${o.label}"`:'aria-hidden="true"'}>
    ${o.glow?`<defs><filter id="${gid}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`:''}
    <g fill="#2A2D33" stroke="#08090B" stroke-width="${sw}" vector-effect="non-scaling-stroke" stroke-linejoin="round">${base.join('')}</g>
    <g fill="#3A3E46" stroke="#08090B" stroke-width="${sw}" vector-effect="non-scaling-stroke">${light.join('')}</g>
    <g class="mlit${o.anim?' anim':''}" stroke="#08090B" stroke-width="${sw}" vector-effect="non-scaling-stroke"${o.glow?` filter="url(#${gid})"`:''}>${lit.join('')}</g></svg>`;}

/* small front + back pair on Train cards: lit in the day's plate colour */
function tintCol(hex,t){const n=parseInt(String(hex).slice(1),16),r=n>>16&255,g=n>>8&255,b=n&255,m=v=>Math.round(v+(255-v)*t);return `rgb(${m(r)},${m(g)},${m(b)})`;}
function miniBody(ms,col){const f=k=>{const v=ms[k]||0;return v>=.5?{c:'#FFFFFF',w:v,o:v>=.9?1:.72}:null;};
  return `<div class="mbody">${bhFigure('front',f,{cls:'mini',sw:.5,glow:true})}${bhFigure('back',f,{cls:'mini',sw:.5,glow:true})}</div>`;}

/* Overview map: heat scale with a soft glow, tap a muscle to pick it */
function bodySvg(side,vals,anim){const f=k=>{const c=mapColour(k,vals[k]||0);return c?{c,w:MMODE==='rec'?1-(vals[k]||0):(vals[k]||0)}:null;};
  return bhFigure(side,f,{cls:'big',glow:true,interactive:true,sel:MAP_SEL,anim,sw:1.1,label:side==='front'?'Front of the body':'Back of the body'});}

/* ==== 27-pb-view.js ==== */
/* =====================================================================
   T2.6 PB view: a large sheet with a close-up of ONE loaded side of the bar
   (sleeve, collars and plates at true proportions, pictures rendered at build
   time) and a thin schematic of the whole bar above it.
   ===================================================================== */
function sideLabel(kgW){const L=loadBar(kgW),t=barLabel(L);return L.under||!L.plates.length?t:t.replace(/( · .*short)?$/,m=>' a side'+m);}
/* small plate dots for the session line */
function plateDots(kgW){const L=loadBar(kgW);return L.plates.map(p=>`<i class="pdot" style="--c:${p[1]};--s:${(6+8*p[2]).toFixed(1)}px"></i>`).join('');}

/* last sessions of a lift: best set each day */
function lastTops(name,n){const ns=new Set(typeof rankNames==='function'?rankNames(name):[name]),out=[];
  Object.keys(D.workouts).sort().reverse().some(d=>{let b=null;(D.workouts[d].exercises||[]).forEach(e=>{if(!ns.has(e.name))return;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(w>0&&(!b||w>b.top||(w===b.top&&r>b.reps)))b={d,top:w,reps:r};});});if(b)out.push(b);return out.length>=n;});
  return out;}
let PBV=null;
function openBarView(v){PBV=v;openSheet(sheetBarView,{cls:'pbv',noFocus:true,after:()=>barHydrate()});}
function openPBView(i){const c=pbCards()[i];if(!c)return;openBarView({name:c.name,w:c.best.top,reps:+c.best.reps||0,d:c.best.d,pb:true});
  if(!P().flipSeen){D.prefs=Object.assign({},D.prefs||{},{flipSeen:1});quietSave();}}
function sheetBarView(){const v=PBV;if(!v)return {title:'',body:''};const kd=liftKind(v.name),five=lastTops(v.name,5),nm=JSON.stringify(v.name).replace(/"/g,'&quot;'),wpx=Math.min(window.innerWidth-40,420);
  const vis=kd==='bar'?barCanvasHTML(v.w,{anim:true,ar:'5/4'}):kd==='db'?`<div class="pbv-db">${dumbbellHTML(v.w,{dbw:180})}</div>`:'';
  const line=kd==='bar'?`${kg(v.w)} ${U()} · ${esc(sideLabel(v.w))}`:kd==='db'?`${kg(v.w)} ${U()} dumbbell`:`${kg(v.w)} ${U()}`;
  return {title:esc(v.name),cls:'pbv',noFocus:true,body:`<div class="pbv-vis" onclick="closeSheet()">${vis}</div>
    <p class="pbv-line">${line}</p>
    ${v.pb?`<p class="pbv-sub">${v.reps?plural(v.reps,'rep')+' · ':''}best on ${nice(v.d).a} ${v.d.slice(0,4)}</p>`:''}
    ${five.length?`<div class="st">Last 5 sessions</div><div class="pbv-five">${five.map(x=>`<div class="hb-row"><span>${nice(x.d).a}</span><b>${kg(x.top)} ${U()}${x.reps?' × '+x.reps:''}</b></div>`).join('')}</div>`:''}${v.pb?moTestBtn(v.name)+prFixBtn(v):''}`,
    foot:`${v.pb?`<button class="btn" onclick="sharePB({exercise:${nm},weight:${v.w},reps:${v.reps||1},date:'${v.d}'})">${ic('share')} Share</button>`:''}<button class="btn" onclick="closeSheet(true);openLiftHistory(${nm})">See full history</button>`};}

function dumbbellHTML(kgW,o){o=o||{};const w=o.dbw||110,h=w*142/210;
  return `<div class="bb db" style="width:${w}px;height:${(h+6).toFixed(1)}px" role="img" aria-label="${esc(kg(+kgW))} ${U()} dumbbell"><i class="bb-sh" style="top:${(h-4).toFixed(1)}px"></i><img src="img/b/dumbbell.webp" alt="" style="left:0;top:0;width:${w}px;height:${h.toFixed(1)}px"></div>`;}

/* ==== 28-barbell.js ==== */
/* =====================================================================
   T2.6 Live barbell: drawn in canvas 2D from real dimensions with a small
   perspective projection (no 3D library). Bar along X, Y up, millimetres.
   Shaft 28 mm Ø between the inner collars (1310 mm), inner collars 28 mm
   wide, sleeves 50 mm Ø × 415 mm, total 2200 mm. Calibrated plates:
   450/450/400/325/228/190/160 mm Ø.
   ===================================================================== */
const LB_KG={25:[450,27,'#D7263D','#F4F4F2'],20:[450,22,'#1E6FD9','#F4F4F2'],15:[400,20,'#F2C230','#1A1A1A'],10:[325,17,'#2BA84A','#F4F4F2'],5:[228,14,'#ECECE8','#1A1A1A'],2.5:[190,12,'#232326','#E0384B'],1.25:[160,11,'#C8CBD0','#1A1A1A']};
const LB_LB={45:[450,24,'#1E6FD9','#F4F4F2'],35:[400,21,'#F2C230','#1A1A1A'],25:[325,18,'#2BA84A','#F4F4F2'],10:[228,14,'#ECECE8','#1A1A1A'],5:[190,12,'#D7263D','#F4F4F2'],2.5:[160,11,'#C8CBD0','#1A1A1A']};
const BARG={shaftR:14,shaftX:655,innerR:36,innerW:28,sleeveR:25,sleeveX0:683,sleeveL:415,collarR:38,collarW:30,gap:2.5};
function hexRGB(h){const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];}
function rgbS(c,k,add){add=add||0;return `rgb(${c.map(v=>Math.max(0,Math.min(255,Math.round(v*k+add)))).join(',')})`;}
/* the scene: a list of solids (cylinders along X) with what is drawn on their end faces */
function barScene(kgW,slide){const L=loadBar(kgW),T=isLb()?LB_LB:LB_KG,S=[],G=BARG;
  const steel=[196,199,204],dark=[150,153,158];
  S.push({x0:-G.shaftX,x1:G.shaftX,r:G.shaftR,col:steel,metal:1,seg:20});
  [-1,1].forEach(sd=>{S.push({x0:sd>0?G.shaftX:-G.sleeveX0,x1:sd>0?G.sleeveX0:-G.shaftX,r:G.innerR,col:steel,metal:1,seg:28});});
  // plates and collar on each side; the sleeve is split into the bits you can see between them
  const sideParts=[];let x=G.sleeveX0+G.gap;
  L.plates.forEach((p,i)=>{const d=T[p[0]]||[200,12,'#888','#fff'];sideParts.push({x0:x,x1:x+d[1],r:d[0]/2,col:hexRGB(d[2]),ink:d[3],label:String(p[0]),plate:1,i,chrome:d[2]==='#C8CBD0'});x+=d[1]+G.gap;});
  if(L.plates.length){sideParts.push({x0:x,x1:x+G.collarW,r:G.collarR,col:steel,metal:1,seg:28});x+=G.collarW;}
  const occ=sideParts.map(p=>[p.x0,p.x1]),end=G.sleeveX0+G.sleeveL,segs=[];let s0=G.sleeveX0;
  occ.forEach(([a,b])=>{if(a-s0>.5)segs.push([s0,a]);s0=b;});if(end-s0>.5)segs.push([s0,end]);
  [-1,1].forEach(sd=>{
    segs.forEach(([a,b])=>S.push({x0:sd>0?a:-b,x1:sd>0?b:-a,r:G.sleeveR,col:steel,metal:1,seg:22,capEnd:b===end}));
    sideParts.forEach(p=>{const off=slide?slide(p.i||0):0,o=p.plate?off:0;S.push({...p,x0:sd>0?p.x0+o:-(p.x1+o),x1:sd>0?p.x1+o:-(p.x0+o),side:sd});});});
  return {L,S,Rmax:Math.max(225,...sideParts.map(p=>p.r))};}
/* camera: three-quarter "product photo" view, perspective */
function barCam(){const o=window.BARCAM||{},az=(o.az||36)*Math.PI/180,el=(o.el||15)*Math.PI/180,dist=o.dist||4200,tx=o.tx!=null?o.tx:80;
  const pos=[tx+Math.sin(az)*Math.cos(el)*dist,Math.sin(el)*dist,Math.cos(az)*Math.cos(el)*dist],tgt=[tx,-20,0];
  const f=[tgt[0]-pos[0],tgt[1]-pos[1],tgt[2]-pos[2]],fl=Math.hypot(...f);f.forEach((v,i)=>f[i]=v/fl);
  let r=[f[1]*0-f[2]*1,f[2]*0-f[0]*0,f[0]*1-f[1]*0];const rl=Math.hypot(...r);r=r.map(v=>v/rl);
  const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  return {pos,f,r,u,F:1.9};}
function proj(c,p){const d=[p[0]-c.pos[0],p[1]-c.pos[1],p[2]-c.pos[2]],z=d[0]*c.f[0]+d[1]*c.f[1]+d[2]*c.f[2];
  return [(d[0]*c.r[0]+d[1]*c.r[1]+d[2]*c.r[2])/z*c.F,-(d[0]*c.u[0]+d[1]*c.u[1]+d[2]*c.u[2])/z*c.F,z];}
const LIGHT=(()=>{const v=[.35,.85,.55],l=Math.hypot(...v);return v.map(x=>x/l);})();
/* draw the whole loaded bar into a rectangle of a 2D context */
function drawBarbell(ctx,X,Y,W,H,kgW,opts){opts=opts||{};const cam=barCam(),sc=barScene(kgW,opts.slide),N=120;
  // fit: the empty bar plus the largest plate so every load sits in the same frame
  // frame = the space a full-size plate could take anywhere on either sleeve, plus the bar ends: the same for every load
  const ext=[];[[-1100,25],[-1050,225],[-683,225],[683,225],[1050,225],[1100,25]].forEach(([x,r])=>{for(let a=0;a<24;a++){const t=a/24*Math.PI*2;ext.push(proj(cam,[x,Math.cos(t)*r,Math.sin(t)*r]));}});
  const mnx=Math.min(...ext.map(p=>p[0])),mxx=Math.max(...ext.map(p=>p[0])),mny=Math.min(...ext.map(p=>p[1])),mxy=Math.max(...ext.map(p=>p[1]));
  const k=Math.min(W*.96/(mxx-mnx),H*.94/(mxy-mny)),ox=X+W/2-(mnx+mxx)/2*k,oy=Y+H/2-(mny+mxy)/2*k;
  const P=p=>{const q=proj(cam,p);return [ox+q[0]*k,oy+q[1]*k,q[2]];};
  ctx.save();
  // soft floor shadow under the bar, on the floor the biggest plates stand on
  const fy=-sc.Rmax;ctx.save();ctx.filter=`blur(${Math.max(4,W*.025)}px)`;ctx.fillStyle='rgba(0,0,0,0.55)';ctx.beginPath();
  [[-1080,-140],[1080,-140],[1080,140],[-1080,140]].forEach(([x,z],i)=>{const q=P([x,fy,z]);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.closePath();ctx.fill();ctx.restore();
  // far to near: each solid is convex and they do not overlap along the bar, so distance order is enough
  const solids=sc.S.map(s=>{const c=[(s.x0+s.x1)/2,0,0];return {...s,dz:Math.hypot(c[0]-cam.pos[0],cam.pos[1],cam.pos[2])};}).sort((a,b)=>b.dz-a.dz);
  solids.forEach(s=>drawSolid(ctx,P,cam,s,s.seg||N));
  ctx.restore();}
function shade(col,n,metal,hi){const d=Math.max(0,n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]);const k=metal?.55+.55*d:.5+.62*d;return [col,k,metal?Math.pow(d,6)*90*(hi||1):0];}
function drawSolid(ctx,P,cam,s,N){const ring=x=>{const a=[];for(let i=0;i<N;i++){const t=i/N*Math.PI*2;a.push([x,Math.cos(t)*s.r,Math.sin(t)*s.r]);}return a;};
  const A=ring(s.x0),B=ring(s.x1),PA=A.map(P),PB=B.map(P),toCam=p=>[cam.pos[0]-p[0],cam.pos[1]-p[1],cam.pos[2]-p[2]];
  // sides: only the quads that face the camera
  const vis=[];for(let i=0;i<N;i++){const j=(i+1)%N,t=(i+.5)/N*Math.PI*2,n=[0,Math.cos(t),Math.sin(t)],m=[(s.x0+s.x1)/2,n[1]*s.r,n[2]*s.r],v=toCam(m);
    if(n[1]*v[1]+n[2]*v[2]<=0)continue;let col=s.col,k=.9,add=0;
    if(s.plate){const rim=rgbS(s.col,.78);[col,k,add]=shade(s.chrome?[200,203,208]:s.col,n,s.chrome,1);k*=.82;}
    else{[col,k,add]=shade(s.col,n,1,1.4);}
    ctx.fillStyle=rgbS(col,k,add);ctx.beginPath();ctx.moveTo(PA[i][0],PA[i][1]);ctx.lineTo(PA[j][0],PA[j][1]);ctx.lineTo(PB[j][0],PB[j][1]);ctx.lineTo(PB[i][0],PB[i][1]);ctx.closePath();ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.lineJoin='round';ctx.stroke();vis.push(i);}
  // plates: one smooth dark line along the back edge so stacked plates separate cleanly
  if(s.plate&&vis.length){const set=new Set(vis);let st=vis.find(i=>!set.has((i-1+N)%N));if(st==null)st=0;
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=1.3;ctx.beginPath();
    for(let n=0,i=st;n<=vis.length;n++,i=(i+1)%N){const q=PA[i];n?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);if(!set.has(i))break;}ctx.stroke();ctx.restore();}
  // the end face that looks at the camera
  [[s.x1,PB,1],[s.x0,PA,-1]].forEach(([x,PP,sg])=>{const v=toCam([x,0,0]);if(v[0]*sg<=0)return;if(!s.plate&&!s.capEnd&&s.r<30&&!s.metal)return;
    const poly=(pts)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();};
    const disc=(r)=>ring(x).map(p=>P([x,p[1]*r/s.r,p[2]*r/s.r]));
    if(!s.plate){const [c,k,a]=shade(s.col,[sg,0,0],1,1.2);ctx.fillStyle=rgbS(c,k*.95,a);poly(PP);ctx.fill();return;}
    const [c,k]=shade(s.chrome?[200,203,208]:s.col,[sg,0,0],s.chrome,1),rimW=Math.max(9,s.r*.08),hub=Math.max(40,s.r*.24);
    ctx.fillStyle=rgbS(c,k*.8);poly(PP);ctx.fill();                                    // darker rim
    ctx.save();ctx.lineJoin='round';ctx.strokeStyle=rgbS(c,k*1.45,70);ctx.lineWidth=1.8;poly(PP);ctx.stroke();ctx.restore();               // edge highlight: identical plates stay countable
    const face=disc(s.r-rimW),g=ctx.createLinearGradient(face[0][0],face[0][1]-40,face[N/2][0],face[N/2][1]+40);
    g.addColorStop(0,rgbS(c,k*1.06,8));g.addColorStop(1,rgbS(c,k*.92));ctx.fillStyle=g;poly(face);ctx.fill();
    // stamped weight: lay the text flat on the face with a local affine map
    const cen=P([x,0,0]),q=P([x,s.r*.5,0]),up=[q[0]-cen[0],q[1]-cen[1]],qz=P([x,0,s.r*.5]),qz2=P([x,0,-s.r*.5]),zr=qz[0]>qz2[0]?1:-1,qr=P([x,0,zr*s.r*.5]),rt=[qr[0]-cen[0],qr[1]-cen[1]];
    ctx.save();ctx.transform(rt[0]/(s.r*.5),rt[1]/(s.r*.5),-up[0]/(s.r*.5),-up[1]/(s.r*.5),cen[0],cen[1]);
    const fs=s.r*(s.label.length>3?.34:s.label.length>2?.4:.46);ctx.fillStyle=s.ink;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`800 ${fs}px Saira, system-ui, sans-serif`;ctx.fillText(s.label,0,-(hub+(s.r-rimW-hub)*.48));
    ctx.font=`700 ${s.r*.13}px Saira, system-ui, sans-serif`;ctx.fillText(isLb()?'LB':'KG',0,hub+(s.r-rimW-hub)*.42);ctx.restore();
    // metal hub
    const [hc,hk,ha]=shade([200,203,208],[sg,0,0],1,1);ctx.fillStyle=rgbS(hc,hk,ha);poly(disc(hub));ctx.fill();
    ctx.fillStyle=rgbS([120,123,128],1);poly(disc(26));ctx.fill();});}

/* canvas element for the big view, share card, rank-up: draws itself once it is in the page */
function barCanvasHTML(kgW,o){o=o||{};return `<canvas class="barcv" data-kg="${+kgW}" data-anim="${o.anim?1:0}" style="width:100%;aspect-ratio:${o.ar||'16/9'}" role="img" aria-label="${esc(kg(+kgW))} ${U()} on the bar: ${esc(barLabel(loadBar(kgW)))}"></canvas>`;}
function barHydrate(root){(root||document).querySelectorAll('canvas.barcv:not([data-done])').forEach(cv=>{cv.dataset.done=1;const kgW=+cv.dataset.kg,dpr=Math.min(3,window.devicePixelRatio||1),w=cv.clientWidth||340,h=cv.clientHeight||w*9/16;
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const ctx=cv.getContext('2d'),draw=slide=>{ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);drawBarbell(ctx,0,0,w,h,kgW,{slide});};
  const go=()=>{if(cv.dataset.anim==='1'&&ANIM&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){const t0=performance.now(),n=loadBar(kgW).plates.length;
      const step=now=>{const t=(now-t0)/1000;let done=true;draw(i=>{const p=Math.max(0,Math.min(1,(t-.12-i*.11)/.42));if(p<1)done=false;return (1-(1-Math.pow(1-p,3)))*260;});if(!done&&cv.isConnected)requestAnimationFrame(step);};requestAnimationFrame(step);}
    else draw();};
  (document.fonts&&document.fonts.load?document.fonts.load('800 40px Saira').catch(()=>{}):Promise.resolve()).then(go);});}
new MutationObserver(()=>{if(document.querySelector('canvas.barcv:not([data-done])'))requestAnimationFrame(()=>barHydrate());}).observe(document.documentElement,{childList:true,subtree:true});

/* the big view and the rank-up use the live drawing; dumbbells keep their picture; machines get nothing */
function loadVisual(name,kgW,o){o=o||{};if(!(+kgW>0))return '';const kd=liftKind(name);
  if(kd==='bar')return `<div class="loadv">${barCanvasHTML(kgW,{anim:o.anim})}<span class="lv-l"><b>${kg(+kgW)} ${U()}</b> ${esc(sideLabel(kgW))}</span></div>`;
  if(kd==='db')return `<div class="loadv db">${dumbbellHTML(kgW,o)}<span class="lv-l"><b>${kg(+kgW)} ${U()}</b> dumbbell</span></div>`;
  return '';}
function barReady(){return document.fonts&&document.fonts.load?document.fonts.load('800 40px Saira').catch(()=>{}):Promise.resolve();}
function barForCard(name,kgW){if(liftKind(name)!=='bar'||!(+kgW>0))return null;return {label:sideLabel(kgW),kg:+kgW};}

/* ==== 29-tour.js ==== */
/* =====================================================================
   Boot.
   ===================================================================== */
function tickElapsed(){const el=document.getElementById('elapsed');if(!el||tab!=='train')return;const w=D&&D.workouts&&D.workouts[cur];if(!w||!w.start||w.end)return;
  const mins=Math.max(1,Math.round((Date.now()-w.start)/60000)),txt=mins+' min · ';if(el.textContent!==txt)el.textContent=txt;}
setInterval(tickElapsed,20000);

/* =====================================================================
   First-open tour, setup and feedback. The tour switches to the real tab
   behind it and rings the real button it is talking about.
   ===================================================================== */
const TOUR=[
  {tab:'today',hi:null,t:'Welcome to Log.',p:'One place for training, sleep, food and study. About a minute a day.',
   rows:[['grid','Four tabs along the bottom','Today, Train, Progress, History'],['gear','Settings','The gear, top left of Today'],['check','Nothing to set up first','Log one thing and the rest fills in']]},
  {tab:'today',hi:'tab0',t:'Today: log the day',p:'Everything for today, on one screen.',
   rows:[['today','Tiles','Sleep, food and steps to start with. Tap a tile to add it.'],
     ['body','Top of the page','Which muscles are fresh, and your sessions this week'],['calendar','Missed a day?','One card offers to fill in the last empty day. Dismiss it if you don\'t care.']]},
  {tab:'train',hi:'tab1',t:'Train: log a workout',p:'Set your plan once, tap Start, then log sets as you go.',
   rows:[['edit','Your plan','Answer a few questions and get one made for you, or build your own.'],['check','Log a set','Tap the tick, or swipe the row right. Swipe left to edit it.'],['grid','Number pad','Tap a weight or rep number to type it exactly'],
     ['up','Colours','Green beat last session, yellow matched it, red is below'],['trophy','Finish','Tap Finish at the bottom for the summary and any PBs']]},
  {tab:'progress',hi:'tab2',t:'Progress: see the trend',p:'Fills in after a few sessions.',
   rows:[['body','Body map','Which muscles you have trained lately. Tap one for detail.'],['trends','Charts','Each dot is a session. A line going up means stronger.'],
     ['goal','Forecasts','Where a lift is heading if the trend holds']]},
  {tab:'history',hi:'tab3',t:'History: any day, editable',p:'A calendar of everything you logged.',
   rows:[['calendar','Dots','Coloured by type. A dashed day has nothing logged.'],['edit','Tap a day','Opens its day page. Change anything, however old. Fill a missed day or add a workout after the fact.'],
     ['bed','Rest and sick days','Mark them on the day page. They never break a streak.'],['search','Search','The magnifier, top right.']]},
  {tab:'today',hi:'gear',t:'Make it yours',p:'Settings is the gear, top left of Today.',
   rows:[['grid','Customise Today','In Settings. Pick the sections and tiles you want, or go Minimal.'],['gear','Settings','Your goals, your plan, what shows on Today, and Save my data'],
     ['spark','How to use Log.','In Settings. Replays this tour.'],['copy','Send feedback','In Settings. Copies a note you can paste to whoever sent you this.']]},
  {tab:'today',hi:null,t:'Streaks and privacy',p:'Three things worth knowing.',
   rows:[['flame','Streaks are forgiving','A streak only breaks after a full extra day with nothing logged. Days you fill in later count in full.'],
     ['scale','Body weight stays hidden','Off Today unless you ask for the weight chart. Never on share cards or exports unless you tick the box.'],
     ['x','This device only','Nothing is uploaded. Clearing the browser\'s site data deletes it. Save my data in Settings makes a backup file.']]}
];
let TS=null;
function tourSeen(){try{return localStorage.getItem(KEY+':tour')==='1';}catch(e){return false;}}
function tourStart(first){if(SH)closeSheet(true);TS={i:0,first:!!first};tourPaint();}
function tourEnd(){try{localStorage.setItem(KEY+':tour','1');}catch(e){}TS=null;document.getElementById('tourRoot').innerHTML='';if(tab!=='today')T('today');}
function tourGo(n){if(!TS)return;TS.i=Math.max(0,TS.i+n);if(TS.i>TOUR.length){tourEnd();return;}tourPaint();}

function tourRing(hi){const r=document.getElementById('tourRing');if(!r)return;let el=null;
  if(hi&&hi.startsWith('tab'))el=document.querySelectorAll('nav.tabs button')[+hi.slice(3)];else if(hi==='gear')el=document.querySelector('[aria-label="Settings"]');
  if(!el){r.className='off';return;}const b=el.getBoundingClientRect(),p=5;r.className='';
  r.style.cssText=`left:${b.left-p}px;top:${b.top-p}px;width:${b.width+2*p}px;height:${b.height+2*p}px`;}
function tourPaint(){const root=document.getElementById('tourRoot');if(!root||!TS)return;const n=TOUR.length,i=TS.i;let body,foot,hi=null;
  const dots=`<div class="tdots" aria-hidden="true">${Array.from({length:n+1},(x,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>`;
  if(i<n){const s=TOUR[i];hi=s.hi;if(tab!==s.tab)T(s.tab);window.scrollTo(0,0);
    body=`<h2>${s.t}</h2><p class="tlead">${s.p}</p><div class="trows">${s.rows.map(r=>`<div class="trow"><span class="qi">${ic(r[0])}</span><span><b>${r[1]}</b><em>${r[2]}</em></span></div>`).join('')}</div>`;
    foot=`${i?`<button class="btn" onclick="tourGo(-1)">Back</button>`:`<button class="btn" onclick="tourEnd()">Skip tour</button>`}<button class="btn pri" onclick="tourGo(1)">Next</button>`;}
  else{if(tab!=='today')T('today');body=`<h2>Put it on your home screen</h2><p class="tlead">It then opens full screen, like an app.</p>
      <div class="trows"><div class="trow"><span class="qi">${ic('share')}</span><span><b>iPhone (Safari)</b><em>Tap Share, then Add to Home Screen.</em></span></div>
      <div class="trow"><span class="qi">${ic('grid')}</span><span><b>Android (Chrome)</b><em>Tap the ⋮ menu, then Add to Home screen.</em></span></div></div>
      <p class="tlead" style="margin-top:12px">Always open it the same way. Safari, Chrome and the home screen icon each keep their own separate data.</p>`;
    foot=`<button class="btn" onclick="tourGo(-1)">Back</button><button class="btn pri" onclick="tourEnd()">Done</button>`;}
  root.innerHTML=`<div class="tour${hi?'':' dim'}" role="dialog" aria-modal="true" aria-label="How to use Log."><div id="tourRing" class="off"></div>
    <div class="tcard${hi==='gear'?' low':''}"><div class="thead">${dots}${i<n&&i?`<button class="btn tskip" onclick="tourEnd()">Skip</button>`:''}</div><div class="tbody">${body}</div><div class="tfoot">${foot}</div></div></div>`;
  tourRing(hi);}
window.addEventListener('resize',()=>{if(TS&&TS.i<TOUR.length)tourRing(TOUR[TS.i].hi);});

function sendFeedback(){const w=window.innerWidth,h=window.innerHeight,dpr=Math.round((window.devicePixelRatio||1)*10)/10;
  const app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone?'home screen app':'browser tab';
  const scr=(TABS.find(t=>t[0]===tab)||[0,0,tab])[2]+(tab==='history'&&HDAY?' > day page':'')+(SH?' > Settings':'');
  const ua=navigator.userAgent||'',br=/CriOS|Chrome/.test(ua)&&!/Edg/.test(ua)?'Chrome':/Firefox|FxiOS/.test(ua)?'Firefox':/Safari/.test(ua)?'Safari':'Other',os=/iPhone|iPad/.test(ua)?'iOS':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Other';
  const note=`Log. feedback\nVersion: ${APP_V}\nScreen: ${scr}\nDevice: ${w} x ${h} at ${dpr}x, ${os} ${br}, ${app}\n\nWhat I was doing:\n\nWhat went wrong or felt off:\n`;
  const done=()=>toast('Feedback note copied','Paste it into a message and add what happened.','good');
  const old=()=>{try{const ta=document.createElement('textarea');ta.value=note;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,note.length);const ok=document.execCommand('copy');ta.remove();if(ok)done();else throw 0;}
    catch(e){openSheet(()=>({title:'Copy this note',body:`<textarea class="inp" style="min-height:200px;font-size:14px" readonly onclick="this.select()">${esc(note)}</textarea>`,foot:DONE_FOOT}));}};
  try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(note).then(done,old);else old();}catch(e){old();}}

/* ==== 30-migrate.js ==== */
/* =====================================================================
   Schema migration. Runs once when older data is opened by a newer
   version. It only ever adds: nothing is deleted or rewritten.
   ===================================================================== */
function migrate(from){let ch=false;
  if(from<2){
    /* v1 sessions had no name of their own: keep them readable, and turn the days already trained into a starting plan */
    Object.keys(D.workouts).forEach(d=>{const w=D.workouts[d];if(w&&isTrainingType(w.type)&&!w.label){w.label=prettyType(w.type);ch=true;}});
    if(!planDays().length){const seen={};Object.keys(D.workouts).sort().forEach(d=>{const w=D.workouts[d];if(w&&isTrainingType(w.type)&&(w.exercises||[]).length)seen[w.type]=w;});
      const ids=Object.keys(seen);
      if(ids.length){D.plan.days=ids.map(t=>({id:t,name:seen[t].label||prettyType(t),ex:seen[t].exercises.filter(e=>e&&e.name).map(e=>({name:e.name,sets:Math.max(1,Math.min(6,(e.sets||[]).length||2))}))}));ch=true;}}
  }
  if(from<3){
    /* people who already log keep everything they had on Today; only brand-new users start with the lighter default */
    if(!(D.prefs&&D.prefs.home)&&DATED.some(k=>Object.keys(D[k]||{}).length)){const h=homeAll();if(!(D.shelf||[]).length)h.off.reading=1;D.prefs=Object.assign({},D.prefs||{},{home:h});ch=true;}
  }
  return ch;}

/* ==== 31-plan.js ==== */
/* =====================================================================
   Training plan builder: the user's own days, exercises and set counts,
   with a running weekly total per muscle.
   ===================================================================== */
const PLAN_TPL=[
  {n:'Push / Pull / Legs',s:'Three days, in rotation',days:[
    ['Push',[['Bench press',3],['Incline dumbbell press',3],['Dumbbell shoulder press',3],['Lateral raise',3],['Tricep pushdown',3]]],
    ['Pull',[['Lat pulldown',3],['Seated cable row',3],['Face pull',2],['Dumbbell curl',3],['Hammer curl',2]]],
    ['Legs',[['Squat',3],['Romanian deadlift',3],['Leg press',3],['Seated leg curl',3],['Standing calf raise',3]]]]},
  {n:'Upper / Lower',s:'Two days, alternate',days:[
    ['Upper',[['Bench press',3],['Lat pulldown',3],['Dumbbell shoulder press',3],['Seated cable row',3],['Lateral raise',2],['Dumbbell curl',2],['Tricep pushdown',2]]],
    ['Lower',[['Squat',3],['Romanian deadlift',3],['Leg press',3],['Seated leg curl',3],['Standing calf raise',3],['Cable crunch',3]]]]},
  {n:'Full body',s:'One day, repeated',days:[
    ['Full body',[['Squat',3],['Bench press',3],['Lat pulldown',3],['Romanian deadlift',2],['Dumbbell shoulder press',2],['Dumbbell curl',2],['Tricep pushdown',2]]]]}
];
let PL=null;
/* p: the plan to edit (the one in use if left out); isNew: a blank one that joins My plans when saved */
function plFresh(p,isNew){p=isNew?{days:[]}:p||D.plan;const days=JSON.parse(JSON.stringify(p.days||[]));if(!isNew&&!p.pid)p.pid='q'+uid();
  return {pid:isNew?null:p.pid,isNew:!!isNew,name:p.name||'',wk:isNew?(P().weeklyTarget||4):planWk(p),step:days.length?'edit':'start',days,lo:+p.lo||10,hi:+p.hi||20,n:3,names:[],dirty:false,add:0,q:'',vg:null};}
function openPlan(){if(!PL||!PL.dirty)PL=plFresh();if(PL.step==='add')PL.step='edit';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function plGo(step){PL.step=step;swapSheet(sheetPlan,{noFocus:true});}
function plTemplate(k){const t=PLAN_TPL[k];if(!t)return;PL.days=t.days.map(([n,ex])=>({id:'p'+uid(),name:n,ex:ex.map(([name,sets])=>({name,sets}))}));if(!PL.name)PL.name=t.n;PL.dirty=true;PL.vg=null;plGo('edit');}
function plMake(){PL.days=Array.from({length:PL.n},(_,i)=>({id:'p'+uid(),name:String(PL.names[i]||'').trim().slice(0,24)||'Day '+(i+1),ex:[]}));PL.dirty=true;plGo('edit');}
function plAddDay(){if(PL.days.length>=7)return;PL.days.push({id:'p'+uid(),name:'Day '+(PL.days.length+1),ex:[]});PL.dirty=true;renderSheet();}
function plDelDay(i){PL.days.splice(i,1);PL.dirty=true;PL.vg=null;if(!PL.days.length){plGo('start');return;}renderSheet();}
function plSets(d,i,n){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;plEdit(()=>{e.sets=Math.max(1,Math.min(8,(+e.sets||1)+n));},n<0?e.name:null,d);}
/* tap Reps to open the choices under that exercise */
function repChips(e,fn){const r=repsTxt(e);return `<div class="chiprow repset" role="radiogroup" aria-label="Rep range for ${esc(e.name)}">${[null].concat(REP_RANGES).map(x=>{const t=x?x[0]+'–'+x[1]:'Auto',on=x?r===t:!r;return `<button class="chip sm${on?' on':''}" role="radio" aria-checked="${on}" onclick="${fn}${x?`${x[0]},${x[1]}`:'0,0'})">${t}</button>`;}).join('')}${r&&!REP_RANGES.some(x=>x[0]+'–'+x[1]===r)?`<button class="chip sm on" role="radio" aria-checked="true">${r}</button>`:''}</div>`;}
function setReps(e,lo,hi){if(lo){e.lo=lo;e.hi=hi;}else{delete e.lo;delete e.hi;}}
function plReps(d,i,lo,hi){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;setReps(e,lo,hi);PL.rp=null;PL.dirty=true;renderSheet();}
/* same muscle, same sets: the week stays where it was */
function plSwaps(e,di,ei){const L=pkSwapList(e.name,PL.days[di].ex.map(x=>x.name)).slice(0,5);return `<div class="gx-s"><span class="muted small">Same muscle, same sets, so your week stays the same.</span><div class="list">${L.map(x=>`<button class="li" onclick="plSwapTo(${di},${ei},${esc(JSON.stringify(x.name))})"><span class="lt"><b>${esc(x.name)}</b><span>${esc(x.why||exWhy(x.name)||'')}</span></span>${ic('swap','chev')}</button>`).join('')||'<p class="muted small">No swaps known for this one.</p>'}</div></div>`;}
function plSwapTo(d,i,n){const e=PL.days[d].ex[i];if(!e)return;PL.sw=null;const o=e.name;plEdit(()=>{e.name=n;},o,d);}
function plRepOpen(k){PL.sw=null;PL.rp=PL.rp===k?null:k;renderSheet();}
function plDelEx(d,i){const e=PL.days[d].ex[i];if(!e)return;PL.rp=null;plEdit(()=>PL.days[d].ex.splice(i,1),e.name,d);}
function plWeek(n){PL.wk=Math.max(1,Math.min(7,PL.wk+n));PL.dirty=true;PL.vg=null;renderSheet();}
function plMoveEx(d,i,n){const ex=PL.days[d].ex,j=i+n;if(j<0||j>=ex.length)return;[ex[i],ex[j]]=[ex[j],ex[i]];PL.dirty=true;renderSheet();}
function plWu(name){setWuPref(name,{auto:'on',on:'off',off:'auto'}[wuPref(name)]);save();renderSheet();}
function plAddOpen(d){PL.add=d;PL.q='';plGo('add');}
function plAddEx(name){name=String(name||'').trim().slice(0,60);const d=PL.days[PL.add];if(!name||!d)return;if(d.ex.some(e=>e.name.toLowerCase()===name.toLowerCase()))return;
  PL.q='';plEdit(()=>d.ex.push({name,sets:3}));}
function plRange(k,n){if(k==='lo')PL.lo=Math.max(1,Math.min(PL.hi-1,PL.lo+n));else PL.hi=Math.max(PL.lo+1,Math.min(40,PL.hi+n));PL.dirty=true;renderSheet();}
function plSave(){if(!PL.days.length){toast('Add a day first','A plan needs at least one training day.','bad');return;}
  const days=PL.days.map((d,i)=>({id:d.id,...(d.col?{col:d.col}:{}),name:String(d.name||'').trim().slice(0,24)||'Day '+(i+1),ex:d.ex.filter(e=>e&&e.name).map(e=>Object.assign({name:e.name,sets:Math.max(1,Math.min(8,+e.sets||1))},repsOf(e)?{lo:+e.lo,hi:+e.hi}:{}))}));
  const nm=String(PL.name||'').trim().slice(0,32),o={days,lo:PL.lo,hi:PL.hi,name:nm||undefined,wk:PL.wk},was=PL,first=!planDays().length;PL=null;
  if(!first&&(was.isNew||(was.pid&&was.pid!==D.plan.pid))){
    if(was.isNew){o.pid='q'+uid();D.plans=[o].concat(savedPlans());save();MP={fresh:true};planAsk(o.pid);return;}
    const p=savedPlans().find(x=>x.pid===was.pid);if(p)Object.assign(p,o);save();openPlans();toast('Plan saved',planName(p||o),'good');return;}
  D.plan=Object.assign({},first?{since:todayStr()}:D.plan,o,{pid:was.pid||D.plan.pid||'q'+uid()});delete D.plan.wk;D.prefs=Object.assign({},D.prefs||{},{weeklyTarget:was.wk});
  save();if(was.home)openPlans();else closeSheet();toast('Plan saved','Start your next session from Train.','good');}
function plDiscard(){const h=PL&&(PL.home||PL.isNew)&&planDays().length;PL=null;if(h)openPlans();else closeSheet();}
function plStep(k,v){return `<span class="stepper"><button onclick="plRange('${k}',-1)" aria-label="Lower">${ic('minus')}</button><b>${v}</b><button onclick="plRange('${k}',1)" aria-label="Higher">${ic('plus')}</button></span>`;}
function plMuscles(){const untag=PL.days.reduce((n,d)=>n+d.ex.filter(e=>!muscleOf(e.name)).length,0),any=PL.days.some(d=>d.ex.length),hv=heavyDays(PL.days);
  return `<div class="st" style="margin-top:22px">Weekly sets per muscle</div>
  <div class="prange"><span class="muted small">Target</span>${plStep('lo',PL.lo)}<span class="muted small">to</span>${plStep('hi',PL.hi)}</div>
    ${any?`<div class="vbs">${volTable(PL.days,PL.wk,PL.lo,PL.hi)}</div>`:'<div class="muted small" style="padding:8px 2px">Add exercises and the totals appear here.</div>'}
    ${hv.length?`<p class="small vnote">${ic('info')}<span>${hv.slice(0,2).join('. ')}. Past about ${SESSION_CAP} in one session, extra sets add little, so spread them over the week if you can.</span></p>`:''}
    ${untag?`<p class="small" style="color:var(--yellow);margin:10px 2px 0">${plural(untag,'exercise')} with no muscle set, so ${untag===1?'it is':'they are'} not counted. Tap "Tag muscle" on ${untag===1?'it':'each one'}.</p>`:''}
    <p class="muted small" style="margin:10px 2px 2px">The notch is your target. A main muscle counts a full set, a helper half. About 10 a week is a good base for growth, and more helps a little less each time.</p>`;}
function plExRow(e,di,ei,n){const pm=primaryMuscle(e.name),wp=wuPref(e.name),nm=JSON.stringify(e.name).replace(/"/g,'&quot;');
  return `<div class="pex" data-k="pex-${di}-${ei}"><div class="row"><span class="grow pexw"><b class="pexn">${esc(e.name)}</b>${exWhy(e.name)?`<em>${esc(exWhy(e.name))}</em>`:''}</span>
      ${ei>0?`<button class="iconbtn pib" onclick="plMoveEx(${di},${ei},-1)" aria-label="Move ${esc(e.name)} up">${ic('left','rot90')}</button>`:''}<button class="iconbtn pib" onclick="plDelEx(${di},${ei})" aria-label="Remove ${esc(e.name)}">${ic('x')}</button></div>
    <div class="pexc"><span class="stepper"><button onclick="plSets(${di},${ei},-1)" aria-label="One set fewer">${ic('minus')}</button><b>${e.sets} <small>${+e.sets===1?'set':'sets'}</small></b><button onclick="plSets(${di},${ei},1)" aria-label="One set more">${ic('plus')}</button></span>
      <button class="chip sm" onclick="plRepOpen('${di}-${ei}')" aria-expanded="${PL.rp===di+'-'+ei}" aria-label="Reps: ${repsTxt(e)||'automatic'}. Change">Reps: ${repsTxt(e)||'Auto'}</button>
      <button class="chip sm" onclick="PL.sw=PL.sw==='${di}-${ei}'?null:'${di}-${ei}';PL.rp=null;renderSheet()" aria-expanded="${PL.sw===di+'-'+ei}">${ic('swap')} Swap</button>
      <button class="chip sm${pm?'':' warn'}" onclick="openMuscleTag(${nm},'plan')" aria-label="${pm?'Muscle: '+esc(muscleName(pm))+'. Change':'Tag a muscle'}">${pm?esc(muscleName(pm)):ic('alert')+' Tag muscle'}</button>
      <button class="chip sm" onclick="plWu(${nm})" aria-label="Warm-up set: ${({auto:'automatic',on:'always',off:'never'})[wp]}. Tap to change">Warm-up: ${({auto:'Auto',on:'On',off:'Off'})[wp]}</button></div>${PL.sw===di+'-'+ei?plSwaps(e,di,ei):''}${PL.rp===di+'-'+ei?repChips(e,`plReps(${di},${ei},`)+'<p class="muted small repnote">Auto follows what you usually do. A range sets your targets: hit the top number on every set and the weight goes up.</p>':''}</div>`;}
function sheetPlan(){if(!PL)return null;
  if(PL.step==='gen'&&GEN)return sheetGen();
  if(PL.step==='add'){if(!PK||PK.mode!=='plan'||PK.day!==PL.add)pkInit('plan',{day:PL.add});return sheetPick();}
  if(PL.step==='start')return {title:PL.isNew&&planDays().length?'New plan':'Build your plan',noFocus:true,back:PL.isNew&&planDays().length?'PL=null;openPlans()':PL.days.length?"plGo('edit')":null,body:`${genEntry()}<p class="muted" style="margin-top:0">Or start from a template, or blank.</p>
    <div class="list">${PLAN_TPL.map((t,k)=>sessBtn(PLAN_COLS[k],'dumbbell',t.n,t.s,`plTemplate(${k})`)).join('')}
    ${sessBtn('var(--tx2)','plus','Start blank','Pick the number of days and name them',"plGo('days')")}</div>`};
  if(PL.step==='days')return {title:'Your training days',noFocus:true,back:planDays().length||PL.days.length?"plGo('edit')":"plGo('start')",body:`<div class="tlab" style="margin-top:0">How many different days?</div>
    <div class="chiprow">${[1,2,3,4,5,6].map(n=>`<button class="chip${PL.n===n?' on':''}" style="min-width:48px" aria-pressed="${PL.n===n}" onclick="PL.n=${n};renderSheet()">${n}</button>`).join('')}</div>
    <div class="tlab">Name them</div>${Array.from({length:PL.n},(_,i)=>`<input class="inp tmod" maxlength="24" aria-label="Name of day ${i+1}" placeholder="Day ${i+1}, e.g. ${['Push','Pull','Legs','Upper','Lower','Arms'][i]}" value="${esc(PL.names[i]||'')}" oninput="PL.names[${i}]=this.value">`).join('')}
    <p class="muted small">This is the order they rotate in. How many sessions you do each week is set in Your goals.</p>`,foot:`<button class="btn pri" onclick="plMake()">Next</button>`};
  return {title:PL.isNew?'New plan':'Edit plan',noFocus:true,back:PL.home?"PL.dirty?toast('Save or discard first','Your changes are not saved yet.','bad'):openPlans()":null,body:`<div class="field"><label for="pl-name">Plan name</label><input id="pl-name" class="inp" maxlength="32" value="${esc(PL.name)}" placeholder="${esc(planAuto(PL.days))}" oninput="PL.name=this.value;PL.dirty=true"></div>
    <div class="row plwk"><span class="grow"><b>Days a week</b><span class="muted small">${PL.wk===PL.days.length?'Each day once a week':PL.days.length?`${plural(PL.days.length,'day')} in rotation`:''}</span></span><span class="stepper"><button onclick="plWeek(-1)" aria-label="One day fewer">${ic('minus')}</button><b>${PL.wk}</b><button onclick="plWeek(1)" aria-label="One day more">${ic('plus')}</button></span></div>
    ${PL.dirty?`<p class="small" style="color:var(--yellow);margin:0 2px 10px">Not saved yet. Tap Save plan when you are happy.</p>`:''}
    ${PL.days.map((d,di)=>`<div class="pday" style="--c:${plateCol(d.col)||PLAN_COLS[di%PLAN_COLS.length]}" data-k="pday-${d.id}">
      <div class="pcols" role="radiogroup" aria-label="Colour for ${esc(d.name||'this day')}">${PLATE_COLS.map(([k,l,c],ci)=>{const on=(d.col||PLATE_COLS[di%PLATE_COLS.length][0])===k;return `<button role="radio" aria-checked="${on}" aria-label="${l}" class="pcol${on?' on':''}" style="--pc:${c}" onclick="PL.days[${di}].col='${k}';PL.dirty=true;renderSheet()"></button>`;}).join('')}</div>
      <div class="row"><input class="inp grow" aria-label="Name of day ${di+1}" maxlength="24" value="${esc(d.name)}" placeholder="Day ${di+1}" oninput="PL.days[${di}].name=this.value;PL.dirty=true"><button class="iconbtn hold" data-hold="plDelDay(${di})" aria-label="Hold to remove ${esc(d.name||'this day')}">${ic('trash')}</button></div>
      ${d.ex.map((e,ei)=>plExRow(e,di,ei,d.ex.length)).join('')||'<div class="muted small" style="padding:12px 2px 2px">No exercises yet.</div>'}
      <button class="btn block" style="margin-top:12px" onclick="plAddOpen(${di})">${ic('plus')} Add exercise</button></div>`).join('')}
    ${PL.days.length<7?`<button class="btn ghost block" onclick="plAddDay()">${ic('plus')} Add a day</button>`:''}
    ${plMuscles()}
    <button class="btn ghost block" style="margin-top:6px" onclick="plGo('start')">Start this one again from a template</button>`,
    foot:`${plGuard()}${PL.dirty?`<button class="btn hold" data-hold="plDiscard()" aria-label="Hold to discard changes">Hold to discard</button>`:''}<button class="btn pri" onclick="plSave()">Save plan</button>`};
}
/* tag any exercise with the muscle it trains, so custom names still count */
let MT=null;
function openMuscleTag(name,back){MT={name,back:back||''};const r=()=>sheetMuscleTag();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function mtDone(){const b=MT&&MT.back;MT=null;if(b==='plan'&&PL)swapSheet(sheetPlan,{noFocus:true});else closeSheet();}
function mtPick(k){if(!MT)return;const key=normExName(String(MT.name));if(k)D.exMuscle[key]=k;else delete D.exMuscle[key];save();mtDone();}
function sheetMuscleTag(){if(!MT)return null;const key=normExName(String(MT.name)),cur0=D.exMuscle[key]||null;const was=D.exMuscle[key];delete D.exMuscle[key];const auto=primaryMuscle(MT.name);if(was)D.exMuscle[key]=was;
  return {title:'Which muscle?',noFocus:true,back:'mtDone()',body:`<p class="muted" style="margin-top:0">Pick the main muscle <b>${esc(MT.name)}</b> trains. It is used for your weekly sets per muscle.</p>
    <div class="mtgrid">${MUSCLES.map(m=>`<button class="chip${cur0===m.k||(!cur0&&auto===m.k)?' on':''}" aria-pressed="${cur0===m.k||(!cur0&&auto===m.k)}" onclick="mtPick('${m.k}')">${m.n}</button>`).join('')}</div>
    ${cur0?`<button class="btn ghost block" style="margin-top:12px" onclick="mtPick('')">${auto?'Back to automatic ('+esc(muscleName(auto))+')':'Clear'}</button>`:''}`};}

/* ==== 31b-volume.js ==== */
/* =====================================================================
   Weekly volume: sets per muscle, what a change does to it, and how to
   make it up. A main muscle counts a full set, a helper half (the way
   the 2025-26 volume reviews count sets). Used by the plan builder, the
   Train tab and the session in progress.
   ===================================================================== */
const SESSION_CAP=11;   /* past about 11 sets for one muscle in one session, more adds little */
function setShare(f){return f>=.9?1:f>=.4?.5:0;}
function addVol(t,name,sets){const m=muscleOf(name);if(!m)return false;Object.entries(m).forEach(([k,f])=>{const c=setShare(f);if(c)t[k]=(t[k]||0)+c*sets;});return true;}
function planVol(days,wk){const t={},mult=wk/(days.length||1);days.forEach(d=>(d.ex||[]).forEach(e=>addVol(t,e.name,(+e.sets||0)*mult)));return t;}
/* how many times a week each muscle is a main target */
function planFreq(days,wk){const t={},mult=wk/(days.length||1);days.forEach(d=>{const s=new Set();(d.ex||[]).forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{if(f>=.75)s.add(k);}));s.forEach(k=>{t[k]=(t[k]||0)+mult;});});return t;}
function r5(v){return Math.round((v||0)*2)/2;}
function timesTxt(v){const n=Math.round(v*2)/2;return n<=0?'':n===1?'once a week':n+'× a week';}
/* one muscle's bar. was = where it stood before, shown as a ghost; the notch is the target */
function volBar(m,now,was,lo,hi,sub){now=r5(now);was=was==null?null:r5(was);const mx=Math.max(hi||20,now,was||0)*1.05,p=v=>(Math.min(1,v/mx)*100).toFixed(1)+'%',cls=now<lo?'under':now>(hi||99)?'over':'ok';
  return `<div class="vb ${cls}" data-k="vb-${m}"><div class="vb-t"><b>${muscleName(m)}</b><span>${was!=null&&was!==now?`${was} <i aria-label="to">→</i> `:''}<strong>${now}</strong> ${sub||''}</span></div>
    <div class="vb-r" role="img" aria-label="${muscleName(m)}: ${now} sets, target ${lo}">${was!=null&&was>now?`<i class="g" style="width:${p(was)}"></i>`:''}<i class="n" style="width:${p(now)}"></i><s style="left:${p(lo)}"></s></div></div>`;}
/* muscles that dropped between two totals, worst first; low = now under target because of it */
/* low: it was on target and now is not, or it is the main muscle of what you took out and it was already short */
function volDrops(a,b,lo,name){const pm=name?primaryMuscle(name):null;return MUSCLES.map(m=>({m:m.k,a:r5(a[m.k]),b:r5(b[m.k])})).filter(x=>x.a-x.b>=.5).map(x=>Object.assign(x,{low:x.b<lo&&(x.a>=lo||(x.m===pm&&x.a-x.b>=1.5))})).sort((x,y)=>(y.low-x.low)||((y.a-y.b)-(x.a-x.b)));}

/* ---------- the plan builder ---------- */
/* run an edit, then show what it did to the week. The first untouched copy is kept, so Undo goes all the way back. */
function plEdit(fn,name,di){const before=planVol(PL.days,PL.wk),snap=JSON.stringify(PL.days);fn();PL.dirty=true;
  const now=planVol(PL.days,PL.wk),g=PL.vg&&PL.vg.low?PL.vg:null,nm=name||(g&&g.name),dr=volDrops(g?g.base:before,now,PL.lo,nm);
  if(!dr.length){PL.vg=null;}
  else PL.vg={base:g?g.base:before,snap:g?g.snap:snap,ms:dr.filter(x=>x.low||!dr.some(y=>y.low)).map(x=>x.m).slice(0,3),low:dr.some(x=>x.low),name:name||(g&&g.name),di:di==null&&g?g.di:di};
  renderSheet();}
function plKeep(){PL.vg=null;renderSheet();}
function plUndo(){if(!PL.vg)return;PL.days=JSON.parse(PL.vg.snap);PL.vg=null;renderSheet();}
/* what to get back to: the target, or where it stood if that was lower */
function backTo(lo,was){return Math.min(lo,r5(was));}
/* ways to put sets back on a muscle: more of what is there, or something new */
function volFixes(days,wk,m,lo,gone,di){const mult=wk/(days.length||1),short=lo-(planVol(days,wk)[m]||0);if(short<=0)return [];
  const need=Math.max(1,Math.ceil(short/mult)),out=[],names=[];
  days.forEach((d,i)=>(d.ex||[]).forEach((e,j)=>{names.push(e.name);if(setShare((muscleOf(e.name)||{})[m]||0)===1&&(+e.sets||0)<5&&e.name!==gone)out.push({t:'sets',d:i,j,name:e.name,n:Math.min(need,2,5-e.sets),day:d.name,s:+e.sets});}));
  out.sort((a,b)=>a.s-b.s);out.splice(1);
  const at=di!=null&&days[di]?di:Math.max(0,days.findIndex(d=>(d.ex||[]).some(e=>((muscleOf(e.name)||{})[m]||0)>=.75))),seen=new Set(names.concat(gone||[]));
  const list=(gone&&primaryMuscle(gone)===m?pkSwapList(gone,names).map(x=>x.name):[]).concat(EXCAT.filter(e=>catPrimary(e)===m&&gymOK(e)&&e.t!==2).sort((a,b)=>a.t-b.t).map(preferName));
  for(const n of list){if(out.length>=3)break;if(seen.has(n))continue;seen.add(n);out.push({t:'add',d:at,name:n,n:Math.max(2,Math.min(4,need)),day:days[at]?days[at].name:''});}
  return out;}
function plFixes(){const g=PL.vg;if(!g||!g.low)return [];const now=planVol(PL.days,PL.wk),m=g.ms.find(k=>r5(now[k])<backTo(PL.lo,g.base[k]));return m?volFixes(PL.days,PL.wk,m,backTo(PL.lo,g.base[m]),g.name,g.di):[];}
function plFix(i){const x=plFixes()[i];if(!x)return;plEdit(()=>{if(x.t==='sets')PL.days[x.d].ex[x.j].sets+=x.n;else PL.days[x.d].ex.push({name:x.name,sets:x.n});});}
function fixBtn(x,fn){return `<button class="chip sm" onclick="${fn}">${ic('plus')} ${x.t==='sets'?`${plural(x.n,'set')} on ${esc(x.name)}`:`${esc(x.name)}, ${plural(x.n,'set')}`}</button>`;}
function plGuard(){const g=PL&&PL.vg;if(!g)return '';const now=planVol(PL.days,PL.wk);
  if(!g.low)return `<div class="vg quiet" role="status">${ic('check')}<span>${g.ms.slice(0,2).map(m=>`${muscleName(m)} ${r5(g.base[m])} → ${r5(now[m])}`).join(' · ')} sets a week. Still on target.</span><button class="lnk" onclick="plUndo()">Undo</button></div>`;
  const bad=g.ms.filter(m=>r5(now[m])<PL.lo&&r5(g.base[m])>r5(now[m])),fx=plFixes();
  return `<div class="vg" role="status"><b class="vg-h">${muscleName(bad[0]||g.ms[0])} ${r5(g.base[bad[0]||g.ms[0]])>=PL.lo?`falls under your ${PL.lo} sets a week`:'gets less than before'}</b>${bad.slice(0,2).map(m=>volBar(m,now[m],g.base[m],PL.lo,PL.hi,'sets')).join('')}
    ${fx.length?`<span class="vg-s">Make it up with</span><div class="chiprow">${fx.map((x,i)=>fixBtn(x,`plFix(${i})`)).join('')}</div>`:''}
    <div class="vg-b"><button class="btn" onclick="plUndo()">Undo</button><button class="btn" onclick="plKeep()">Keep it like this</button></div></div>`;}
/* the whole week, one bar per muscle */
function volTable(days,wk,lo,hi){const t=planVol(days,wk),f=planFreq(days,wk);return MUSCLES.map(m=>volBar(m.k,t[m.k]||0,null,lo,hi,f[m.k]?`<em>${timesTxt(f[m.k])}</em>`:`<em>${t[m.k]?'helper only':'not trained'}</em>`)).join('');}
function heavyDays(days){const out=[];days.forEach(d=>{const t={};(d.ex||[]).forEach(e=>addVol(t,e.name,+e.sets||0));Object.entries(t).forEach(([k,v])=>{if(v>SESSION_CAP)out.push(`${muscleName(k)} gets ${r5(v)} sets on ${esc(d.name||'one day')}`);});});return out;}

/* ---------- a session in progress ---------- */
/* where this week is heading: sets done, what is left in this session, and the plan days still to come */
function weekProj(){const t={},ws=weekStart(cur),w=D.workouts[cur];
  Object.keys(D.workouts).forEach(d=>{if(d<ws||d>=shift(ws,7)||d===cur||!sessionHasWork(d))return;D.workouts[d].exercises.forEach(e=>{if(!e.skipped)addVol(t,e.name,doneSets(e).length);});});
  if(w&&isTrainingType(w.type))w.exercises.forEach(e=>{if(!e.skipped)addVol(t,e.name,(e.sets||[]).filter(s=>isDone(s)||(!w.end&&!s.skip)).length);});
  const days=planDays();if(days.length){const daysLeft=6-daysBetween(ws,cur);let left=Math.min(daysLeft,weekTarget(ws)-weekDays(ws).filter(d=>d!==cur&&dayTrained(d)).length-1),i=w?days.findIndex(p=>p.id===w.type):-1;
    if(i<0){const s=suggestedType(cur);i=Math.max(0,days.findIndex(p=>p.id===s))-1;}
    for(let k=1;k<=left;k++)days[(i+k+days.length)%days.length].ex.forEach(e=>addVol(t,e.name,+e.sets||0));}
  return t;}
function volLo(){return +D.plan.lo||10;}
let SG=null;
/* run a change to the session; if it costs a muscle its weekly target, offer ways to make it up. Never for pain. */
function sessEdit(fn,o){o=o||{};const live=cur===todayStr()&&!((D.workouts[cur]||{}).end)&&!['deload','ret','maintain'].includes((D.workouts[cur]||{}).mode);
  const a=live?weekProj():null;fn();if(!live||o.pain){SG=null;return;}
  const g=SG&&SG.d===cur?SG:null,base=g?g.base:a,nm=o.name||(g&&g.name),dr=volDrops(base,weekProj(),volLo(),nm).filter(x=>x.low);
  SG=dr.length?{d:cur,base,ms:dr.map(x=>x.m).slice(0,2),name:o.name||(g&&g.name),eq:o.eq||(g&&g.eq)}:null;}
function sgShort(now,g){g=g||SG;return m=>r5(now[m])<backTo(volLo(),g.base[m]);}
function sgFixes(){if(!SG||SG.d!==cur)return [];const now=weekProj(),m=SG.ms.find(sgShort(now)),w=D.workouts[cur];if(!m||!w)return [];
  const need=Math.max(1,Math.ceil(backTo(volLo(),SG.base[m])-(now[m]||0))),out=[],names=w.exercises.map(e=>e.name);
  w.exercises.forEach((e,i)=>{if(!e.skipped&&setShare((muscleOf(e.name)||{})[m]||0)===1&&e.sets.length<6)out.push({t:'sets',i,name:e.name,n:Math.min(2,need)});});out.splice(1);
  const L=(SG.name&&primaryMuscle(SG.name)===m?pkSwapList(SG.name,names).filter(x=>!SG.eq||!x.e||x.e.eq!==SG.eq).map(x=>x.name):[]).concat(EXCAT.filter(e=>catPrimary(e)===m&&gymOK(e)&&e.t!==2).map(preferName)),seen=new Set(names);
  for(const n of L){if(out.length>=3)break;if(seen.has(n))continue;seen.add(n);out.push({t:'add',name:n,n:Math.max(2,Math.min(3,need))});}
  return out;}
function sgFix(k){const x=sgFixes()[k],w=D.workouts[cur];if(!x||!w)return;const g=SG;
  if(x.t==='sets')for(let j=0;j<x.n;j++)addSetTo(x.i);else{addExercise(x.name);const e=w.exercises[w.exercises.length-1];while(e.sets.length<x.n)addSetTo(w.exercises.length-1);}
  const now=weekProj(),still=g.ms.filter(sgShort(now,g));SG=still.length?g:null;if(!still.length)toast(`${muscleName(g.ms[0])} is back ${r5(now[g.ms[0]])>=volLo()?'on target':'where it was'}`,`${r5(now[g.ms[0]])} sets this week`,'good');refresh();}
function sgHTML(){if(!SG||SG.d!==cur)return '';const now=weekProj(),ms=SG.ms.filter(sgShort(now));if(!ms.length)return '';
  return `<div class="vg in" role="note"><div class="vg-x"><b class="vg-h">This week, if you leave it there</b><button class="iconbtn flat" onclick="SG=null;refresh()" aria-label="Dismiss">${ic('x')}</button></div>${ms.map(m=>volBar(m,now[m],SG.base[m],volLo(),+D.plan.hi||20,'sets')).join('')}
    <span class="vg-s">Make it up now</span><div class="chiprow">${sgFixes().map((x,i)=>fixBtn(x,`sgFix(${i})`)).join('')}</div></div>`;}
/* what one exercise is worth to the week, shown while you decide */
function sessCost(i){const w=D.workouts[cur],e=w.exercises[i],m=primaryMuscle(e.name);if(!m||cur!==todayStr())return '';const a=weekProj(),was=e.skipped;e.skipped=true;const b=weekProj();e.skipped=was;return volBar(m,b[m],a[m],volLo(),+D.plan.hi||20,'sets this week');}

/* ==== 31c-my-plans.js ==== */
/* =====================================================================
   My plans: keep several, run one. D.plan is the one in use, D.plans the
   others. Sessions, PRs and ranks belong to you, not to a plan.
   ===================================================================== */
function savedPlans(){return (D&&Array.isArray(D.plans))?D.plans:[];}
function allPlans(){return (planDays().length?[D.plan]:[]).concat(savedPlans());}
function planById(id){return allPlans().find(p=>p.pid===id)||null;}
/* any day of any plan, so old sessions keep their name and colour after a switch */
function anyDay(id){for(const p of allPlans()){const i=p.days.findIndex(d=>d.id===id);if(i>-1)return {p,d:p.days[i],i};}return null;}
function planAuto(days){const n=[...new Set((days||[]).map(d=>String(d.name||'').replace(/ [A-F]$/,'').trim()).filter(Boolean))];return n.slice(0,3).join(' / ').slice(0,32)||'My plan';}
function planName(p){return p.name||planAuto(p.days);}
function planWk(p){return p===D.plan?(P().weeklyTarget||4):(+p.wk||P().weeklyTarget||4);}
function planRuns(p){const ids=new Set(p.days.map(d=>d.id));return Object.keys(D.workouts).filter(d=>ids.has(D.workouts[d].type)&&sessionHasWork(d)).sort();}
function planWeek(p){const s=p.since||planRuns(p)[0];return s?Math.max(1,Math.floor(daysBetween(s,todayStr())/7)+1):0;}
function planMus(p){const m={};p.days.forEach(d=>Object.entries(dayMuscles(d)).forEach(([k,f])=>{m[k]=Math.max(m[k]||0,f);}));return m;}
function planHit(p){const t=planVol(p.days,planWk(p)),lo=+p.lo||10,big=['chest','shoulders','back','lats','biceps','triceps','quads','hamstrings','glutes','calves'];return {n:big.filter(k=>(t[k]||0)>=lo).length,of:big.length};}
function planDots(p){return `<span class="mp-days">${p.days.map((d,i)=>`<i style="--c:${plateCol(d.col)||PLAN_COLS[i%PLAN_COLS.length]}">${esc(d.name)}</i>`).join('')}</span>`;}

let MP=null;
function openPlans(){MP={};const r=()=>sheetPlans();if(DR)drClose();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function planCard(p){const on=p===D.plan,w=planWeek(p),n=planRuns(p).length,h=planHit(p),more=MP.more===p.pid;
  return `<section class="mp${on?' on':''}" data-k="mp-${p.pid}"><div class="mp-top"><div class="mp-tx">${on?`<span class="mp-on">${ic('check')} In use${w?' · week '+w:''}</span>`:''}<h3>${esc(planName(p))}</h3>
      <p>${planWk(p)} days a week · ${plural(n,'session')} done</p>${planDots(p)}<p>${h.n===h.of?'Every main muscle on target':`${h.n} of ${h.of} main muscles on target`}</p></div>${miniBody(planMus(p),'#fff')}</div>
    <div class="mp-b">${on?`<button class="btn" onclick="planEdit('${p.pid}')">${ic('edit')} Edit</button>`:`<button class="btn pri" onclick="planAsk('${p.pid}')">${ic('swap')} Switch to this</button>`}
      <button class="iconbtn" onclick="MP.more=${more?'null':`'${p.pid}'`};renderSheet()" aria-expanded="${more}" aria-label="More for ${esc(planName(p))}">${ic('more')}</button></div>
    ${more?`<div class="chiprow mp-m">${on?'':`<button class="chip" onclick="planEdit('${p.pid}')">${ic('edit')} Edit</button>`}<button class="chip" onclick="planCopy('${p.pid}')">${ic('copy')} Copy</button>${on?'<p class="muted small" style="margin:0">To delete this one, switch to another plan first.</p>':`<button class="chip hold" style="color:var(--red)" data-hold="planDelete('${p.pid}')" aria-label="Hold to delete ${esc(planName(p))}">${ic('trash')} Hold to delete</button>`}</div>`:''}</section>`;}
function sheetPlans(){if(!MP)MP={};planIds();const L=allPlans();
  return {title:'My plans',noFocus:true,body:`${L.length?`<p class="muted" style="margin-top:0">Run one at a time, keep the rest. Your history, PRs and ranks carry across all of them.</p>`:'<p class="muted" style="margin-top:0">No plans yet. Make your first one.</p>'}
    ${L.map(planCard).join('')}`,foot:`<button class="btn pri block" onclick="planNew()">${ic('plus')} New plan</button>`};}
function planIds(){let ch=false;allPlans().forEach(p=>{if(!p.pid){p.pid='q'+uid();ch=true;}});if(ch)quietSave();}
function planNew(){PL=plFresh(null,true);swapSheet(sheetPlan,{noFocus:true});}
function planEdit(id){const p=planById(id);if(!p)return;if(!(PL&&PL.dirty&&PL.pid===id))PL=plFresh(p);PL.home=true;if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function planCopy(id){const p=planById(id);if(!p)return;const c=JSON.parse(JSON.stringify(p));c.pid='q'+uid();c.name=(planName(p)+' copy').slice(0,32);c.wk=planWk(p);delete c.since;c.days.forEach(d=>{d.id='p'+uid();});D.plans=[c].concat(savedPlans());MP={};save();renderSheet();toast('Copied',planName(c),'good');}
function planDelete(id){const p=savedPlans().find(x=>x.pid===id);if(!p)return;histCommit();HIST_LABEL='Plan deleted';D.plans=savedPlans().filter(x=>x!==p);MP={};save();histCommit();renderSheet();refresh();toast('Plan deleted','Settings > Your data > Restore last change brings it back.');}

/* ---------- switching: see what changes, then one tap ---------- */
function planAsk(id){MP=Object.assign(MP||{},{ask:id});const r=()=>sheetSwitch();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetSwitch(){const p=planById(MP&&MP.ask);if(!p)return sheetPlans();const has=planDays().length>0,o=D.plan,a=has?planVol(o.days,planWk(o)):{},b=planVol(p.days,planWk(p)),lo=+p.lo||10;
  const ch=MUSCLES.map(m=>({m:m.k,a:r5(a[m.k]),b:r5(b[m.k])})).filter(x=>Math.abs(x.a-x.b)>=2).sort((x,y)=>Math.abs(y.a-y.b)-Math.abs(x.a-x.b)).slice(0,5);
  const wk=has?planWeek(o):0,early=has&&wk>0&&wk<5&&planRuns(o).length>0,runs=planRuns(p),days=p.days,k=runs.length?days.findIndex(d=>d.id===D.workouts[runs[runs.length-1]].type):-1,nx=days[(k+1)%days.length];
  const row=(l,x,y)=>`<div class="sw-r"><span>${l}</span><b>${has&&x!==''&&String(x)!==String(y)?`<em>${x}</em>`:''}${y}</b></div>`;
  return {title:`Switch to ${esc(planName(p))}?`,noFocus:true,back:"MP.ask=null;openPlans()",body:`
    ${early?`<p class="sw-early">${ic('info')}<span>You are in week ${wk} of ${esc(planName(o))}. Plans need a few weeks before you can tell if they work, so only switch if you mean to.</span></p>`:''}
    <div class="sw">${row('Days a week',has?planWk(o):'',planWk(p))}${row('Sessions',has?o.days.map(d=>esc(d.name)).join(', '):'',days.map(d=>esc(d.name)).join(', '))}${row('Up next','',esc(nx?nx.name:''))}</div>
    ${has&&ch.length?`<div class="lab" style="margin:18px 0 2px">What changes most, sets a week</div>${ch.map(x=>volBar(x.m,x.b,x.a,lo,+p.hi||20,'')).join('')}`:''}
    <p class="muted small" style="margin-top:14px">${has?`${esc(planName(o))} stays in My plans, ready to pick up where you left it. `:''}History, PRs and ranks don't change.${D.workouts[cur]&&isTrainingType(D.workouts[cur].type)&&!D.workouts[cur].end?" Today's session stays as it is.":''}</p>`,
    foot:`<button class="btn" onclick="MP.ask=null;openPlans()">${MP.fresh?'Keep for later':'Not now'}</button><button class="btn pri" onclick="planUse('${p.pid}')">Switch</button>`};}
function planUse(id){const p=savedPlans().find(x=>x.pid===id);if(!p)return;histCommit();HIST_LABEL='Plan switched';
  const o=D.plan;o.wk=planWk(o);if(!o.pid)o.pid='q'+uid();delete o.since;
  D.plans=(o.days.length?[o]:[]).concat(savedPlans().filter(x=>x!==p));p.since=todayStr();D.plan=p;D.prefs=Object.assign({},D.prefs||{},{weeklyTarget:Math.max(1,Math.min(7,+p.wk||P().weeklyTarget||4))});
  UPNEXT=null;DECK_I.today=0;DECK_I.train=0;MP=null;SG=null;save();histCommit();closeSheet(true);refresh();showUndo('Now on '+planName(p),HIST.length?HIST[HIST.length-1].t:Date.now());}
/* the line on Train that says which plan you are on */
function planLine(){if(!planDays().length)return '';const w=planWeek(D.plan),n=savedPlans().length;
  return `<button class="mp-line" onclick="openPlans()"><span><b>${esc(planName(D.plan))}</b><span>${w?'Week '+w+' · ':''}${P().weeklyTarget||4} days a week</span></span><span class="mp-sw">${ic('swap')} ${n?'Switch':'My plans'}</span></button>`;}

/* ==== 32-goals.js ==== */
/* =====================================================================
   First-open page and "Your goals" in Settings. Every step is optional
   and nothing is saved until the summary is confirmed.
   ===================================================================== */
let OB=null;
function obSeen(){try{return localStorage.getItem(KEY+':ob')==='1';}catch(e){return true;}}
function obMark(){try{localStorage.setItem(KEY+':ob','1');}catch(e){}}
function obMaybe(){if(!tourSeen()&&!obSeen())obStart('first');}
function obKg(v){const n=obNum(v,0,2000);if(n==null)return null;const k=fromU(n);return k<25||k>350?null:k;}
function obCm(v){const n=obNum(v,0,400);if(n==null)return null;const c=isLb()?n*2.54:n;return c<100||c>250?null:Math.round(c*10)/10;}
function obNum(v,lo,hi){const n=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(n)||n<lo||n>hi?null:n;}
function obStart(from){if(SH)closeSheet(true);const ks=Object.keys(D.weight).sort(),g=D.goals||{},b=D.body||{},mg=D.macroGoals||{},p=P();
  OB=null;const lb=p.unit==='lb';
  OB={i:0,from,unit:p.unit||'kg',home:from==='first'?'mid':null,name:p.name||'',w:ks.length?inU(D.weight[ks[ks.length-1]]):'',h:b.h?String(lb?Math.round(b.h/2.54*10)/10:b.h):'',gw:g.target!=null?inU(g.target):'',age:b.age?String(b.age):'',sex:b.sex||null,
    phase:g.mode==='cut'?'cut':g.mode==='bulk'?'bulk':g.mode==='maintenance'?'maintain':'',rate:g.rate||null,cal:mg.cal?String(mg.cal):'',protein:mg.protein?String(mg.protein):'',
    macros:(mg.cal||mg.protein)?'yes':null,touched:!!(mg.cal||mg.protein),chart:from==='settings'?!!p.weightHome:null,tgt:p.weeklyTarget,err:''};
  obPaint();}
/* first open is five short screens; the rest waits for the place it belongs to */
function obSteps(){if(OB.from==='first')return ['you','phase','sessions','safe','start'];const s=['you','phase'];if(OB.phase==='cut'||OB.phase==='bulk')s.push('rate');s.push('macros','chart','sessions','home','summary');return s;}
/* Mifflin-St Jeor resting energy, a modest activity factor, about 7,700 kcal per kg of body weight, then a clamp */
function macroEstimate(o){const w=+o.w,h=+o.h;if(!(w>0&&h>0))return null;const age=o.age>0?+o.age:30;
  const bmr=10*w+6.25*h-5*age+(o.sex==='m'?5:o.sex==='f'?-161:-78),tdee=bmr*1.4;
  let cal=tdee,capped=false;
  if(o.phase==='cut'){const want=tdee-(o.rate||0.5)*7700/7,floor=Math.max(o.sex==='f'?1200:1500,tdee*0.75);cal=Math.max(want,floor);capped=want<floor;}
  else if(o.phase==='bulk'){const want=tdee+(o.rate||0.25)*7700/7,ceil=tdee*1.2;cal=Math.min(want,ceil);capped=want>ceil;}
  const ref=o.phase==='cut'&&o.gw>0&&o.gw<w?Math.max(+o.gw,w*0.75):w;
  return {cal:Math.round(cal/50)*50,protein:Math.max(80,Math.min(220,Math.round(1.8*ref/5)*5)),tdee:Math.round(tdee/50)*50,capped};}
function obEst(){return macroEstimate({w:obKg(OB.w),h:obCm(OB.h),age:obNum(OB.age,13,100),sex:OB.sex,phase:OB.phase,rate:OB.rate,gw:obKg(OB.gw)});}
function obCheck(){const has=v=>String(v||'').trim()!=='';
  if(has(OB.w)&&obKg(OB.w)==null)return `Check your current weight (in ${U()}).`;if(has(OB.h)&&obCm(OB.h)==null)return `Check your height (in ${isLb()?'inches':'cm'}).`;
  if(has(OB.gw)&&obKg(OB.gw)==null)return `Check your goal weight (in ${U()}).`;if(has(OB.age)&&obNum(OB.age,13,100)==null)return 'Check your age.';return '';}
function obGo(n){if(!OB)return;const st=obSteps(),k=st[OB.i];
  if(n>0&&k==='you'){OB.err=obCheck();if(OB.err){obPaint();return;}}
  if(n>0&&k==='macros'){const c=obNum(OB.cal,800,7000),p=obNum(OB.protein,20,400);OB.macros=(c||p)?'yes':'no';}
  OB.err='';OB.i=Math.max(0,Math.min(obSteps().length-1,OB.i+n));obPaint();const b=document.querySelector('#tourRoot .tbody');if(b)b.scrollTop=0;}
function obSkipMacros(){OB.macros='no';OB.err='';OB.i++;obPaint();}
function obEnd(doSave,then){if(!OB)return;const from=OB.from;if(doSave)obSave();if(from==='first'){D.prefs=Object.assign({},D.prefs||{},{tipsOn:true});quietSave();try{localStorage.setItem(KEY+':tour','1');}catch(e){}}
  obMark();OB=null;document.getElementById('tourRoot').innerHTML='';refresh();
  if(from!=='first'){if(doSave)toast('Goals updated','','good');return;}
  if(then==='gen')genOpen();else if(then==='own')openPlan();else if(then==='import')openImport();}
function obSave(){const w=obKg(OB.w),h=obCm(OB.h),gw=obKg(OB.gw),age=obNum(OB.age,13,100),ks=Object.keys(D.weight).sort(),g=D.goals||{};
  D.prefs=Object.assign({},D.prefs||{},{name:String(OB.name||'').trim().slice(0,24),weeklyTarget:OB.tgt,weightHome:OB.chart===true,unit:OB.unit==='lb'?'lb':'kg'},OB.home?{homeMin:OB.home==='min',home:OB.home==='all'?homeAll():OB.home==='mid'?homeDefault():(D.prefs||{}).home}:{});
  if(w!=null&&(!ks.length||Math.abs(D.weight[ks[ks.length-1]]-w)>0.05))D.weight[todayStr()]=Math.round(w*100)/100;
  D.body=Object.assign({},D.body||{});if(h!=null)D.body.h=h;if(age!=null)D.body.age=age;if(OB.sex)D.body.sex=OB.sex;
  if(OB.phase||gw!=null||w!=null)D.goals=Object.assign({},g,{mode:OB.phase==='cut'?'cut':OB.phase==='bulk'?'bulk':OB.phase==='maintain'?'maintenance':g.mode||null,
    start:g.start!=null&&OB.from==='settings'?g.start:(w!=null?w:g.start!=null?g.start:null),target:gw!=null?gw:(g.target!=null?g.target:null),rate:OB.phase==='maintain'?null:(OB.rate||null)});
  if(OB.macros==='yes'){const c=obNum(OB.cal,800,7000),p=obNum(OB.protein,20,400);D.macroGoals=Object.assign({},D.macroGoals||{});if(c)D.macroGoals.cal=Math.round(c);if(p)D.macroGoals.protein=Math.round(p);}
  quietSave();}
function obField(k,label,unit,ph,mode){return `<div class="field"><label for="ob-${k}">${label}</label><div class="obin"><input id="ob-${k}" class="inp num" type="text" inputmode="${mode||'decimal'}" autocomplete="off" maxlength="6" placeholder="${ph||''}" value="${esc(OB[k]||'')}" oninput="OB.${k}=this.value">${unit?`<span>${unit}</span>`:''}</div></div>`;}
function obPick(on,c,icn,t,s,fn){return `<button class="li obsel${on?' on':''}" style="--c:${c}" aria-pressed="${!!on}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${on?ic('check','chev'):''}</button>`;}
function obRate(){const cut=OB.phase==='cut',lbm=isLb(),opts=(lbm?(cut?[0.5,1,1.5,2]:[0.25,0.5,1]):(cut?[0.25,0.5,0.75,1]:[0.1,0.25,0.5])).map(v=>({v,k:lbm?Math.round(v/LB_PER_KG*10000)/10000:v}));
  return `<div class="tlab">How much to ${cut?'lose':'gain'} each week</div>
    <div class="chiprow">${opts.map(r=>`<button class="chip${OB.rate===r.k?' on':''}" aria-pressed="${OB.rate===r.k}" onclick="OB.rate=${r.k};obPaint()">${r.v} ${U()}</button>`).join('')}</div>
    <p class="muted small" style="margin-top:10px">${cut?`Around ${isLb()?'1 lb':'0.5 kg'} a week is a steady pace most people can keep up.`:`Around ${isLb()?'0.5 lb':'0.25 kg'} a week keeps most of the gain as muscle.`}</p>`;}
function obPaint(){const root=document.getElementById('tourRoot');if(!root||!OB)return;const st=obSteps(),k=st[OB.i],last=OB.i===st.length-1;let body='';
  const first=OB.from==='first',nums=`<div class="obgrid">${obField('w','Current weight',U(),'')}${obField('gw','Goal weight',U(),'')}${obField('h','Height',isLb()?'in':'cm','')}${obField('age','Age','','','numeric')}</div>`,priv=`<p class="muted small" style="margin-top:12px;display:flex;gap:10px;align-items:flex-start">${ic('eyeoff')}<span>Weight and height stay on this device and stay hidden. They are only used to suggest calories, rank your lifts and track your goal.</span></p>`;
  if(k==='you')body=`<h2>${first?'Welcome to Log.':'Your goals'}</h2><p class="tlead">${first?'Training, sleep and food in one place. Every question is optional.':'Every step is optional. Leave anything blank.'}</p>
    <div class="field" style="margin-top:14px"><label for="ob-name">Your first name</label><input id="ob-name" class="inp" maxlength="24" autocomplete="given-name" value="${esc(OB.name)}" oninput="OB.name=this.value"></div>
    <div class="tlab">Weight unit</div><div class="chiprow">${[['kg','Kilograms'],['lb','Pounds']].map(([u,l])=>`<button class="chip${OB.unit===u?' on':''}" aria-pressed="${OB.unit===u}" onclick="OB.unit='${u}';OB.rate=null;obPaint()">${l}</button>`).join('')}</div>
    ${first?'':nums}
    <div class="tlab">Sex <span class="muted" style="font-weight:500">(for strength levels, the body map and calories)</span></div>
    <div class="chiprow">${[['m','Male'],['f','Female'],['x','Rather not say']].map(([v,l])=>`<button class="chip${OB.sex===v?' on':''}" aria-pressed="${OB.sex===v}" onclick="OB.sex='${v}';obPaint()">${l}</button>`).join('')}</div>
    ${first?(OB.more?`<div class="tlab">Your numbers</div>${nums}${priv}`:`<button class="btn ghost block" style="margin-top:14px" onclick="OB.more=true;obPaint()">${ic('plus')} Add weight and height</button><p class="muted small" style="margin:6px 2px 0">Unlocks strength ranks and a calorie estimate. You can do it later.</p>`):priv}`;
  else if(k==='phase')body=`<h2>What are you aiming for?</h2><p class="tlead">Pick the one that fits right now. You can change it later.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.phase==='cut','var(--blue)','down','Cutting','Losing weight',"OB.phase='cut';OB.rate=null;obPaint()")}
    ${obPick(OB.phase==='bulk','var(--papaya)','up','Bulking','Gaining weight',"OB.phase='bulk';OB.rate=null;obPaint()")}
    ${obPick(OB.phase==='maintain','var(--green)','target','Maintaining','Staying about the same',"OB.phase='maintain';OB.rate=null;obPaint()")}</div>${first&&(OB.phase==='cut'||OB.phase==='bulk')?obRate():''}`;
  else if(k==='safe'){const app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone,ios=/iPhone|iPad/.test(navigator.userAgent||''),and=/Android/.test(navigator.userAgent||''),row=(i,t,s)=>`<div class="trow"><span class="qi">${ic(i)}</span><span><b>${t}</b><em>${s}</em></span></div>`;
    body=`<h2>${app?'Your data is yours':'Keep it on your phone'}</h2><p class="tlead">No account, nothing uploaded.</p><div class="trows" style="margin-top:8px">
      ${app?'':(and?'':row('share','Add it to your home screen','iPhone: open it in Safari, tap Share, then Add to Home Screen.'))+(ios?'':row('grid','Add it to your home screen','Android: tap the ⋮ menu in Chrome, then Add to Home screen.'))}
      ${app?'':row('info','Then always open it from there','The icon and the browser keep separate data, so do this before you log anything.')}
      ${row('eyeoff','Body weight stays hidden','Off Today, share cards and exports unless you turn it on.')}
      ${row('download','Back it up now and then','Save my data in Settings makes a file. Clearing the browser deletes what is here.')}</div>`;}
  else if(k==='start'){const li=(c,icn,t,s,w)=>`<button class="li" style="--c:${c}" onclick="obEnd(true,'${w}')"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${ic('right','chev')}</button>`;
    body=`<h2>Where do you want to start?</h2><p class="tlead">All of these are in the app later too.</p><div class="list" style="margin-top:8px">
      ${li('var(--papaya)','spark','Make a plan for me','A few quick questions','gen')}${li('var(--blue)','edit','Build my own plan','Pick a template or start blank','own')}${li('var(--green)','download','Bring my history over','From Strong, Hevy or a spreadsheet','import')}</div>`;}
  else if(k==='rate')body=`<h2>How fast?</h2>${obRate()}`;
  else if(k==='macros'){const e=obEst();if(e&&!OB.touched){OB.cal=String(e.cal);OB.protein=String(e.protein);}
    body=`<h2>Daily food targets</h2><p class="tlead">Optional. ${e?'A starting estimate from your answers. Change either number.':'Type your own, or skip this.'}</p>
    <div class="obgrid" style="margin-top:14px"><div class="field"><label for="ob-cal">Calories</label><div class="obin"><input id="ob-cal" class="inp num" type="text" inputmode="numeric" maxlength="5" value="${esc(OB.cal)}" oninput="OB.cal=this.value;OB.touched=true"><span>kcal</span></div></div>
      <div class="field"><label for="ob-protein">Protein</label><div class="obin"><input id="ob-protein" class="inp num" type="text" inputmode="numeric" maxlength="4" value="${esc(OB.protein)}" oninput="OB.protein=this.value;OB.touched=true"><span>g</span></div></div></div>
    ${e?`<p class="muted small" style="margin-top:12px"><b>Estimate only.</b> Uses the Mifflin-St Jeor formula with light activity (about ${e.tdee.toLocaleString('en-GB')} kcal a day to stay the same) and roughly 7,700 kcal per kg.${e.capped?' The number is capped so the change stays sensible, so expect a slower rate than you picked.':''} Adjust after a couple of weeks if it feels off.</p>
      ${OB.touched?`<button class="btn ghost block" onclick="OB.touched=false;obPaint()">Use the estimate again</button>`:''}`
     :`<p class="muted small" style="margin-top:12px">For an estimate, go back and add your current weight and height.</p>`}
    <button class="btn block" style="margin-top:10px" onclick="obSkipMacros()">Skip, I'll set this later</button>`;}
  else if(k==='chart')body=`<h2>Weight chart on your main screen?</h2><p class="tlead">It shows how far ${OB.phase==='bulk'?'up':OB.phase==='maintain'?'from your start':OB.phase==='cut'?'down':'up or down'} you have ${OB.phase==='maintain'?'drifted':'gone'}${OB.phase==='maintain'?', so you can see how close you are staying':''}. If you say no, weight stays completely out of sight.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.chart===true,'var(--green)','trends','Yes, show it','A small chart on Today',"OB.chart=true;obPaint()")}
    ${obPick(OB.chart===false,'var(--tx2)','eyeoff','No, keep weight hidden','You can still log it privately',"OB.chart=false;obPaint()")}</div>`;
  else if(k==='sessions')body=`<h2>Sessions a week</h2><p class="tlead">How many times you aim to train each week.</p>
    <div class="chiprow" style="margin-top:14px">${[2,3,4,5,6].map(n=>`<button class="chip${OB.tgt===n?' on':''}" style="min-width:52px" aria-pressed="${OB.tgt===n}" onclick="OB.tgt=${n};obPaint()">${n}</button>`).join('')}</div>
    <p class="muted small" style="margin-top:12px">A missed week only breaks your streak if you don't pause it.</p>`;
  else if(k==='home')body=`<h2>Your main screen</h2><p class="tlead">How much do you want on Today? Fine-tune it later in Settings, under Customise Today.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.home==='min','var(--tx2)','minus','Minimal','Training, sleep and food only',"OB.home='min';obPaint()")}
    ${obPick(OB.home==='mid','var(--papaya)','today','Balanced','Adds steps and a journal',"OB.home='mid';obPaint()")}
    ${obPick(OB.home==='all','var(--blue)','grid','Everything','Adds study, reading and creatine too',"OB.home='all';obPaint()")}</div>
    ${OB.from==='settings'&&!OB.home?'<p class="muted small" style="margin-top:12px">Leave this as it is to keep your current main screen.</p>':''}`;
  else{const c=OB.macros==='yes'?obNum(OB.cal,800,7000):null,p=OB.macros==='yes'?obNum(OB.protein,20,400):null,ph={cut:'Cutting',bulk:'Bulking',maintain:'Maintaining'}[OB.phase];
    const row=(i,t,v)=>`<div class="trow"><span class="qi">${ic(i)}</span><span><b>${v}</b><em>${t}</em></span></div>`;
    body=`<h2>Your starting plan</h2><p class="tlead">Nothing is saved until you confirm.</p><div class="trows" style="margin-top:8px">
      ${row('food','Calories a day',c?Math.round(c).toLocaleString('en-GB')+' kcal':'Not set')}${row('bowl','Protein a day',p?Math.round(p)+' g':'Not set')}
      ${row('dumbbell','Sessions a week',OB.tgt)}${ph?row('target','Phase',ph+(OB.rate&&OB.phase!=='maintain'?` · ${kg(OB.rate)} ${U()} a week`:'')):''}
      ${row(OB.chart?'trends':'eyeoff','Weight chart on Today',OB.chart?'On':'Off, weight stays hidden')}${OB.home?row('today','Main screen',{min:'Minimal',mid:'Balanced',all:'Everything'}[OB.home]):''}</div>
    <p class="muted small" style="margin-top:12px">Change any of this later in Settings, under Your goals.</p>`;}
  const dots=`<div class="tdots" aria-hidden="true">${st.map((x,j)=>`<i class="${j===OB.i?'on':''}"></i>`).join('')}</div>`;
  root.innerHTML=`<div class="tour dim" role="dialog" aria-modal="true" aria-label="${OB.from==='first'?'Set up Log.':'Your goals'}"><div class="tcard ob">
    <div class="thead">${dots}<button class="btn tskip" onclick="obEnd(false)">${OB.from==='first'?'Skip all':'Close'}</button></div>
    <div class="tbody">${body}${OB.err?`<p class="small" role="alert" style="color:var(--red);margin-top:10px">${esc(OB.err)}</p>`:''}</div>
    <div class="tfoot">${OB.i?`<button class="btn" onclick="obGo(-1)">Back</button>`:''}${last?`<button class="btn pri" onclick="obEnd(true)">${OB.from==='first'?'Look around':'Confirm'}</button>`:`<button class="btn pri" onclick="obGo(1)">Next</button>`}</div></div></div>`;}

/* ---------- food goals: asked once, on the first tap of Food, if they were skipped ---------- */
let MA=null;
function needMacroAsk(){const g=D.macroGoals||{};return !g.cal&&!g.protein&&!P().macroAsked;}
function openMacroAsk(){const ks=Object.keys(D.weight).sort(),g=D.goals||{},b=D.body||{};
  const e=macroEstimate({w:ks.length?D.weight[ks[ks.length-1]]:null,h:b.h,age:b.age,sex:b.sex,phase:g.mode==='maintenance'?'maintain':g.mode,rate:g.rate,gw:g.target});
  MA={cal:e?String(e.cal):'',protein:e?String(e.protein):'',est:e};openSheet(sheetMacroAsk,{noFocus:true});}
function maDone(doSave){if(doSave&&MA){const c=obNum(MA.cal,800,7000),p=obNum(MA.protein,20,400);D.macroGoals=Object.assign({},D.macroGoals||{});if(c)D.macroGoals.cal=Math.round(c);if(p)D.macroGoals.protein=Math.round(p);}
  D.prefs=Object.assign({},D.prefs||{},{macroAsked:true});MA=null;save();swapSheet(sheetFood,{noFocus:true});}
function sheetMacroAsk(){if(!MA)return null;return {title:'Set daily food targets?',noFocus:true,body:`<p class="muted" style="margin-top:0">Optional. With a target, the food tile shows how far through the day you are.</p>
  <div class="obgrid"><div class="field"><label for="ma-cal">Calories</label><div class="obin"><input id="ma-cal" class="inp num" type="text" inputmode="numeric" maxlength="5" value="${esc(MA.cal)}" oninput="MA.cal=this.value"><span>kcal</span></div></div>
    <div class="field"><label for="ma-pro">Protein</label><div class="obin"><input id="ma-pro" class="inp num" type="text" inputmode="numeric" maxlength="4" value="${esc(MA.protein)}" oninput="MA.protein=this.value"><span>g</span></div></div></div>
  <p class="muted small" style="margin-top:12px">${MA.est?'<b>Estimate only</b>, from your weight, height and goal. Change either number.':'For a suggested number, add your weight and height in Settings, under Your goals.'}</p>`,
  foot:`<button class="btn" onclick="maDone(false)">Not now</button><button class="btn pri" onclick="maDone(true)">Save</button>`};}

/* ---------- weight chart on Today: only if the user asked for it. Shows change, never the number itself ---------- */
function weightHomeCard(){if(!P().weightHome||cur!==todayStr())return '';const ks=Object.keys(D.weight).sort(),g=D.goals||{};
  if(!ks.length)return `<section class="card tight wh"><div class="row"><div class="grow"><b>Weight chart</b><div class="muted small">Log a weigh-in to start it.</div></div><button class="btn sm" style="flex:0 0 auto" onclick="openLog('weight')">${ic('scale')} Weigh in</button></div></section>`;
  const now=D.weight[ks[ks.length-1]],start=g.start!=null?g.start:D.weight[ks[0]],d=Math.round((now-start)*10)/10,ad=Math.abs(d),mode=g.mode;
  const head=mode==='maintenance'?(ad<0.05?'Right on your start':`Within ${kg(ad)} ${U()} of your start`):d<0?`Down ${kg(ad)} ${U()}`:d>0?`Up ${kg(ad)} ${U()}`:'Level with your start';
  let sub=`${plural(ks.length,'weigh-in')} · last ${nice(ks[ks.length-1]).a}`;
  if(mode!=='maintenance'&&g.target!=null){const left=Math.round(Math.abs(g.target-now)*10)/10,reached=(g.target<=start&&now<=g.target)||(g.target>start&&now>=g.target);sub=(reached?'Goal reached':`${kg(left)} ${U()} to go`)+' · '+sub;}
  const pts=ks.slice(-30).map(k=>D.weight[k]),mn=Math.min(...pts),mx=Math.max(...pts),sp=mx-mn||1;
  const line=pts.length>1?`<svg class="whs" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--green)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts.map((v,i)=>`${(i/(pts.length-1)*100).toFixed(1)},${(29-(v-mn)/sp*26).toFixed(1)}`).join(' ')}"/></svg>`:'';
  return `<section class="card tight wh" aria-label="Weight chart"><div class="row"><div class="grow"><div class="muted small">Weight</div><b class="whb">${head}</b><div class="muted small">${sub}</div></div>
    <button class="btn sm" style="flex:0 0 auto" onclick="openLog('weight')">${ic('scale')} Weigh in</button></div>${line}</section>`;}

/* save without an Undo toast or a history entry: for setup and settings that are not day edits */
function quietSave(){histCommit();HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();}

/* ==== 32b-tips.js ==== */
/* =====================================================================
   One-time tips: what the long tour used to say, told in the place it is
   about, the first time someone gets there. Only for people who joined
   after the short intro; everything is also in Settings > About.
   ===================================================================== */
const TIPS={
  today:['today','This is today','Tap a circle to log it, or hold it to log your usual. The gear, top left, changes what shows here.'],
  train:['dumbbell','Your next session is first','Tap Start when you are ready. Swipe the cards to pick another day, and tap an exercise below to change its sets.'],
  session:['check','Log as you lift','Tap the tick to log a set, or tap a number to change it. Swipe a row left for more. Green beat last time, yellow matched it, red is below.'],
  progress:['trends','This fills in as you train','Give it a few sessions. Tap a muscle on the body to see what has trained it.'],
  history:['calendar','Every day stays open','Tap any day to see or fix it, however old. Rest and sick days never break a streak.']};
function tipHTML(k){const p=P(),t=TIPS[k];if(!p.tipsOn||!t||(p.tips||{})[k]||cur!==todayStr())return '';
  return `<aside class="tip1" data-k="tip-${k}"><span class="ti">${ic(t[0])}</span><span class="grow"><b>${t[1]}</b><span>${t[2]}</span></span><button class="iconbtn flat" onclick="tipOff('${k}')" aria-label="Got it, hide this tip">${ic('x')}</button></aside>`;}
function tipOff(k){D.prefs=Object.assign({},D.prefs||{},{tips:Object.assign({},(D.prefs||{}).tips||{},{[k]:1})});quietSave();refresh();}

/* ==== 33-home.js ==== */
/* =====================================================================
   Today, the way the user wants it: which sections and tiles show, in
   what order, plus a one-tap Minimal mode. Stored in prefs.home.
   ===================================================================== */
const HOME_CARDS=[['train','Training','Your next session'],['ready','This week','Your week and which muscles are fresh'],['left',"What's left",'What is still open today'],['tiles','Log tiles','The tiles you pick below'],['focus','Focus lifts','Your starred lifts and their ranks'],['journal','Journal','A few lines about the day'],['year','Year in dots','Every day this year at a glance']];
const HOME_TILES=[['sleep','Sleep',''],['food','Food',''],['steps','Steps',''],['study','Study','Modules, focus timer, deadlines'],['reading','Reading','Books and pages'],['creatine','Creatine','A daily tick']];
const HOME_KEYS=new Set([...HOME_CARDS,...HOME_TILES].map(x=>x[0])),HOME_MIN=new Set(['train','tiles','sleep','food']);
function homeDefault(){const off={study:1,creatine:1,year:1,focus:1};if(!((D&&D.shelf)||[]).length)off.reading=1;return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off};}
function homeAll(){return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off:{year:1}};}
function homeCfg(){return HOME_TMP||memo('homeCfg',()=>{const h=(D.prefs||{}).home,d=homeDefault();if(!h||typeof h!=='object')return d;
  const fix=(arr,all)=>{const a=(Array.isArray(arr)?arr:[]).filter(k=>all.includes(k));all.forEach(k=>{if(!a.includes(k))a.push(k);});return a;};
  const off=Object.assign({},h.off||{});if(!(Array.isArray(h.c)&&h.c.includes('year')))off.year=1;if(!(Array.isArray(h.c)&&h.c.includes('focus')))off.focus=1;return {c:fix(h.c,d.c),t:fix(h.t,d.t),off};});}
function homeOn(k){if(!k||!HOME_KEYS.has(k))return true;if(P().homeMin)return HOME_MIN.has(k);return !homeCfg().off[k];}
function homeSet(h){D.prefs=Object.assign({},D.prefs||{},{home:h});quietSave();refresh();}
function homeToggle(k){const h=homeCfg();homeSay(k,h.off[k]?`${homeName(k)} is on Today`:`${homeName(k)} is hidden`);homeToggle2(k);}
function homeToggle2(k){const h=homeCfg(),off=Object.assign({},h.off);if(off[k])delete off[k];else off[k]=1;homeSet({c:h.c,t:h.t,off});}
function homeMove(list,k,n){const h=homeCfg(),a=h[list].slice(),i=a.indexOf(k),j=i+n;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];homeSet({c:list==='c'?a:h.c,t:list==='t'?a:h.t,off:h.off});}
function homeMinSet(on){homeSay('tiles',on?'Minimal: just training, sleep and food':'Back to your own layout');D.prefs=Object.assign({},D.prefs||{},{homeMin:!!on});quietSave();refresh();}
function homeWeight(on){homeSay('train',on?'Weight chart is on Today':'Weight chart is hidden');D.prefs=Object.assign({},D.prefs||{},{weightHome:!!on});quietSave();refresh();}
function homeEmpty(order){return order.length?'':`<section class="card">${emptyState('page','Today is empty','Every section is switched off. Turn on the ones you want.','Customise Today','openHome()')}</section>`;}
function openHome(){drOpen(1,'home');}
function homeRow(list,def){const [k,l,sub]=def,on=!homeCfg().off[k];
  return `<div class="li hrow${on?'':' offr'}" data-k="h-${k}" data-hk="${k}"><button class="hgrip" data-list="${list}" aria-label="Move ${l}. Drag, or use the arrow keys">${ic('grip')}</button><span class="lt"><b>${l}</b>${sub?`<span>${sub}</span>`:''}</span>
    ${tglBtn(on,`homeToggle('${k}')`,'Show '+l)}</div>`;}
/* ---------- a small live copy of Today that follows every change ---------- */
let PV=false,HOME_TMP=null,HP=null;
function homePvInner(){PV=true;let h='';const t=tab;try{h=vToday();}catch(e){}PV=false;return h.replace(/ id="[^"]*"/g,'').replace(/ data-k="/g,' data-pk="').replace(/ on[a-z]+="[^"]*"/g,'').replace(/ for="[^"]*"/g,'');}
function homePv(){return `<div class="pv"><div class="pv-f" aria-hidden="true"><div class="pv-w" id="pvw" inert><div class="pv-in">${homePvInner()}</div></div></div><p class="pv-c" role="status">${HP&&HP.msg?esc(HP.msg):'Your Today, live. Try a switch.'}</p></div>`;}
function homeSay(k,msg){HP={k:HOME_TILES.some(t=>t[0]===k)?'tiles':k,msg,at:Date.now()};}
function homeName(k){const x=[...HOME_CARDS,...HOME_TILES].find(y=>y[0]===k);return x?x[1]:'';}
/* bring the part that changed into view and let it glow */
function homePvShow(){const w=document.getElementById('pvw');if(!w||!HP||HP.done)return;HP.done=true;const el=w.querySelector(`[data-sec="${HP.k}"]`);
  if(el&&!el.offsetHeight){const c=document.querySelector('.pv-c');HP.msg=`${homeName(HP.k)} is on, and shows once it has something in it`;if(c)c.textContent=HP.msg;}
  if(!el||!el.offsetHeight){w.animate&&!REDUCED&&w.animate([{opacity:.55},{opacity:1}],{duration:260});return;}
  w.scrollTo({top:Math.max(0,w.scrollTop+el.getBoundingClientRect().top-w.getBoundingClientRect().top-w.clientHeight/3),behavior:REDUCED?'auto':'smooth'});
  if(!REDUCED&&el.animate)el.animate([{opacity:.2,transform:'scale(.94)',outline:'6px solid var(--papaya)'},{opacity:1,transform:'none',outline:'6px solid transparent'}],{duration:700,easing:'cubic-bezier(.32,.72,0,1)'});}
/* drag to reorder */
(function(){let G=null;const rows=()=>[...G.row.parentNode.querySelectorAll('.hrow')];
  const paint=y=>{const d=y-G.y;G.row.style.transform=`translateY(${d}px) scale(1.02)`;const h=G.h,to=Math.max(0,Math.min(G.n-1,G.i+Math.round(d/h)));if(to===G.to)return;G.to=to;
    G.rs.forEach((r,j)=>{if(r===G.row)return;r.style.transform=j>G.i&&j<=to?`translateY(${-h}px)`:j<G.i&&j>=to?`translateY(${h}px)`:'';});
    const c=homeCfg(),o=G.keys.slice();o.splice(to,0,o.splice(G.i,1)[0]);HOME_TMP={c:G.list==='c'?o:c.c,t:G.list==='t'?o:c.t,off:c.off};G.o=o;const pin=document.querySelector('#pvw .pv-in');if(pin){const t=document.createElement('div');t.innerHTML=homePvInner();morphChildren(pin,t);}try{navigator.vibrate&&navigator.vibrate(8);}catch(e){}};
  document.addEventListener('pointerdown',e=>{const g=e.target.closest&&e.target.closest('.hgrip');if(!g||G)return;e.preventDefault();const row=g.closest('.hrow');G={row,list:g.dataset.list,y:e.clientY,id:e.pointerId};G.rs=rows();G.i=G.to=G.rs.indexOf(row);G.n=G.rs.length;G.h=row.getBoundingClientRect().height;G.keys=G.rs.map(r=>r.dataset.hk);row.classList.add('drag');G.rs.forEach(r=>{if(r!==row)r.classList.add('slide');});try{g.setPointerCapture(e.pointerId);}catch(x){}});
  document.addEventListener('pointermove',e=>{if(G&&e.pointerId===G.id){e.preventDefault();paint(e.clientY);}},{passive:false});
  const end=e=>{if(!G||e.pointerId!==G.id)return;const g=G;G=null;HOME_TMP=null;g.rs.forEach(r=>{r.style.transform='';r.classList.remove('drag','slide');});
    if(g.o&&g.to!==g.i){const c=homeCfg(),k=g.keys[g.i];homeSay(k,`${homeName(k)} moved ${g.to<g.i?'up':'down'}`);homeSet({c:g.list==='c'?g.o:c.c,t:g.list==='t'?g.o:c.t,off:c.off});}else if(g.o)renderDrawer();};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.hgrip');if(!g||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const k=g.closest('.hrow').dataset.hk;homeSay(k,`${homeName(k)} moved ${e.key==='ArrowUp'?'up':'down'}`);homeMove(g.dataset.list,k,e.key==='ArrowUp'?-1:1);});
})();

/* ---------- sleep: a short explainer the first few times the sleep sheet is opened ---------- */
let SLT=false;
function sleepTipSeen(){const n=+(P().sleepTip||0);SLT=n<3;if(SLT){D.prefs=Object.assign({},D.prefs||{},{sleepTip:n+1});quietSave();}}
function sleepTipOff(){SLT=false;D.prefs=Object.assign({},D.prefs||{},{sleepTip:3});quietSave();renderSheet();}
function sleepTip(){if(!SLT)return '';return `<div class="tipcard" role="note"><b>Roughly is fine</b>
  <p>Log roughly when you went to bed and woke up. It doesn't need to be exact.</p>
  <button class="btn sm" onclick="sleepTipOff()">Got it</button></div>`;}

/* ==== 34-backup.js ==== */
/* =====================================================================
   Save my data / Restore my data: one JSON file, and a gentle reminder.
   ===================================================================== */
function bkpGet(){try{const v=JSON.parse(localStorage.getItem(KEY+':bk')||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function bkpSet(o){try{localStorage.setItem(KEY+':bk',JSON.stringify(Object.assign(bkpGet(),o)));}catch(e){}}
function rsMsg(ok,msg){const el=document.getElementById('restoreOut');if(!el){toast(ok?'Done':'Not restored',msg,ok?'good':'bad');return;}el.style.display='block';el.innerHTML=`<div class="hint" role="alert" style="text-align:left;padding:4px;color:${ok?'var(--good)':'var(--red)'}">${esc(msg)}</div>`;}
function backupLine(){const b=bkpGet();return (b.last?`Last saved ${nice(b.last).a}.`:'Not saved yet.')+' On iPhone, choose Save to Files or send the file to yourself. The file holds everything you have logged, body weight included, so keep it private.';}
function saveData(){if(_flushT)_flush();const name=`log-backup-${todayStr()}.json`,body=JSON.stringify({app:'Log.',kind:'backup',version:APP_V,schema:SCHEMA,saved:new Date().toISOString(),data:D});
  const done=()=>{bkpSet({last:todayStr(),snooze:null});toast('Data saved',name,'good');refresh();};
  const dl=()=>{try{dlBlob(name,new Blob([body],{type:'application/json'}));done();}catch(e){const el=document.getElementById('exportOut');
    if(el){el.style.display='block';el.innerHTML=`<div class="hint" style="text-align:left;padding:0 0 6px">Saving a file didn't work here. Copy this text and keep it somewhere safe:</div><textarea class="inp" style="min-height:140px;font-size:12px" readonly onclick="this.select()">${esc(body)}</textarea>`;}}};
  try{const touch=window.matchMedia&&window.matchMedia('(pointer:coarse)').matches,f=new File([body],name,{type:'application/json'});
    if(touch&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Log. backup'}).then(done,e=>{if(e&&e.name==='AbortError')return;dl();});return;}}catch(e){}
  dl();}
let RS=null;
function restorePick(inp){const f=inp&&inp.files&&inp.files[0];if(inp)inp.value='';if(!f)return;const r=new FileReader();
  r.onload=()=>{let o=null;try{o=JSON.parse(r.result);}catch(e){}const wrapped=!!(o&&o.kind==='backup'&&o.data),d=wrapped?o.data:o;
    if(!d||typeof d!=='object'||Array.isArray(d)||!d.workouts||typeof d.workouts!=='object'){rsMsg(false,"That file isn't a Log. backup. Pick the file that Save my data made.");return;}
    const sv=wrapped?(+o.schema||1):1;
    if(sv>SCHEMA){rsMsg(false,'That file was saved by a newer version of Log. Close the app, open it again to update, then restore.');return;}
    RS={d,sv,name:f.name,saved:wrapped&&o.saved?String(o.saved).slice(0,10):null};swapSheet(sheetRestore,{noFocus:true});};
  r.onerror=()=>rsMsg(false,"Couldn't read that file.");r.readAsText(f);}
function sheetRestore(){if(!RS)return null;const n=o=>Object.keys((o&&o.workouts)||{}).filter(d=>{const w=o.workouts[d];return w&&(w.exercises||[]).some(e=>e&&!e.skipped&&(e.sets||[]).some(isDone));}).length;
  return {title:'Restore my data',noFocus:true,back:"RS=null;closeSheet()",body:`<p style="margin-top:0;font-size:17px"><b>This will replace what's on this device. Continue?</b></p>
    <div class="list"><div class="li" style="--c:var(--green)"><span class="qi">${ic('upload')}</span><span class="lt"><b>From the file</b><span>${esc(RS.name)}${RS.saved&&DATE_RE.test(RS.saved)?' · saved '+nice(RS.saved).a:''} · ${plural(n(RS.d),'session')}</span></span></div>
    <div class="li" style="--c:var(--red)"><span class="qi">${ic('trash')}</span><span class="lt"><b>On this device now</b><span>${plural(n(D),'session')}. This is what gets replaced.</span></span></div></div>
    <p class="muted small" style="margin-top:12px">If you want to keep what is here, go back and tap Save my data first.</p>`,
    foot:`<button class="btn" onclick="RS=null;closeSheet()">Cancel</button><button class="btn pri hold" data-hold="restoreGo()" aria-label="Hold to replace your data with this backup">Hold to replace</button>`};}
function restoreGo(){const r=RS;RS=null;if(!r)return;clearTimeout(HIST_T);HIST_T=null;
  D=r.d;_fixShape();if(!D.since)D.since=todayStr();if(r.sv<SCHEMA)migrate(r.sv);_fixShape();
  HIST=[];histStore();HIST_MUTE=true;save();HIST_MUTE=false;_flush();HIST_BASE=_snapshot();bkpSet({last:todayStr(),snooze:null});
  PL=null;cur=todayStr();HDAY=null;trMonth=defaultTrMonth();closeSheet(true);tab='today';draw();toast('Data restored',`${plural(Object.keys(D.workouts).filter(sessionHasWork).length,'session')} on this device now`,'good');}
/* once a week, and only once there is something worth keeping */
function backupNudge(){if(cur!==todayStr()||!LOADED)return '';const t=todayStr(),b=bkpGet();
  const n=memo('loggedDays',()=>new Set(DATED.flatMap(k=>Object.keys(D[k]||{}))).size);if(n<5)return '';
  const ref=[b.last,b.snooze,D.since].filter(x=>x&&DATE_RE.test(x)).sort().pop()||t;if(daysBetween(ref,t)<7)return '';
  return `<div class="catchup one" role="note"><span>Back up your data?</span><button class="btn sm" onclick="saveData()">Save</button><button class="iconbtn" onclick="bkpSet({snooze:todayStr()});refresh()" aria-label="Remind me next week">${ic('x')}</button></div>`;}

/* ==== 35-year-dots.js ==== */
/* =====================================================================
   Year in dots: one dot per day, weeks as columns, Monday on top.
   Four states only: blank, rest, training, PR. A blank day is just blank.
   ===================================================================== */
const YD_COL={tr:'var(--papaya)',pr:'var(--pb)',rest:'#6F86A6'};
let YD_D=null;
function ydState(d){if(dayTrained(d))return pbDays().has(d)?'pr':'tr';return dayOff(d)?'rest':'';}
function ydYears(){return memo('ydYears',()=>{const now=+todayStr().slice(0,4);let min=now;
  const see=d=>{const y=+String(d).slice(0,4);if(y>1990&&y<min)min=y;};
  Object.keys(D.workouts||{}).forEach(see);Object.keys(D.marks||{}).forEach(see);
  Object.keys(D.habits||{}).forEach(d=>{if(D.habits[d]&&D.habits[d].gym==='y')see(d);});
  const out=[];for(let y=now;y>=min;y--)out.push(y);return out;});}
function ydYear(y){return memo('yd:'+y,()=>{const t=todayStr(),j1=new Date(y,0,1),lead=(j1.getDay()+6)%7,len=(new Date(y,1,29).getMonth()===1)?366:365;
  const days=[];let tr=0,pr=0,rest=0;
  for(let i=0;i<len;i++){const dt=new Date(y,0,1+i),ds=fmt(dt),fut=ds>t,s=fut?'':ydState(ds);
    if(s==='tr')tr++;else if(s==='pr'){tr++;pr++;}else if(s==='rest')rest++;
    days.push({ds,s,fut,c:Math.floor((i+lead)/7),r:(i+lead)%7});}
  return {y,lead,len,cols:Math.ceil((len+lead)/7),days,tr,pr,rest};});}
function ydSvg(Y){const t=todayStr(),P=10;
  const dots=Y.days.map(x=>{const cx=x.c*P+P/2,cy=x.r*P+P/2;
    if(x.s==='rest')return `<circle cx="${cx}" cy="${cy}" r="3.1" fill="none" stroke="${YD_COL.rest}" stroke-width="1.6"/>`;
    if(x.s)return `<circle cx="${cx}" cy="${cy}" r="3.9" fill="${YD_COL[x.s]}"/>`;
    return `<circle cx="${cx}" cy="${cy}" r="3.4" class="${x.fut?'ydf':'ydb'}"/>`+(x.ds===t?`<circle cx="${cx}" cy="${cy}" r="4.4" class="ydt"/>`:'');}).join('');
  const now=t.slice(0,4)===String(Y.y);
  const mons=MON.map((m,i)=>{const d=new Date(Y.y,i,1),idx=Math.round((d-new Date(Y.y,0,1))/864e5),c=Math.floor((idx+Y.lead)/7);
    return `<span style="left:${(c/Y.cols*100).toFixed(2)}%">${m}</span>`;}).join('');
  const lab=`${Y.y}: ${plural(Y.tr,'training day')}, ${plural(Y.pr,'PR day')}, ${plural(Y.rest,'rest day')}. Tap a dot to see that day.`;
  return `<div class="ydm" aria-hidden="true">${mons}</div>
    <button class="ydhit" onclick="ydTap(event,${Y.y})" aria-label="${esc(lab)}"><svg viewBox="0 0 ${Y.cols*P} ${7*P}" preserveAspectRatio="none" aria-hidden="true">${dots}</svg></button>`;}
function ydLegend(){return `<div class="ydleg"><span><i class="ydb"></i>Blank</span><span><i class="ydr"></i>Rest</span><span><i style="background:${YD_COL.tr}"></i>Training</span><span><i style="background:${YD_COL.pr}"></i>PR</span></div>`;}
function ydBlock(Y,head){return `<div class="ydy">${head?`<div class="ydh"><b>${Y.y}</b><span class="muted small">${Y.tr||Y.rest?[Y.tr?plural(Y.tr,'training day'):'',Y.pr?plural(Y.pr,'PR day'):'',Y.rest?plural(Y.rest,'rest day'):''].filter(Boolean).join(' · '):''}</span></div>`:''}${ydSvg(Y)}</div>`;}
function yearDots(){const ys=ydYears().map(ydYear),any=ys.some(Y=>Y.tr||Y.rest);
  return `<section class="card ydcard">${ys.map(Y=>ydBlock(Y,true)).join('')}
    ${any?'':'<p class="muted small" style="margin:10px 0 0">This fills in as you log sessions and rest days.</p>'}${ydLegend()}</section>`;}
function yearDotsToday(){const Y=ydYear(+todayStr().slice(0,4));
  return `<div class="st">Your year<button class="lnk" onclick="PTAB='year';T('progress')">See all</button></div>
    <section class="card ydcard">${ydBlock(Y,false)}${Y.tr||Y.rest?'':'<p class="muted small" style="margin:10px 0 0">This fills in as you log sessions and rest days.</p>'}${ydLegend()}</section>`;}
function ydTap(ev,y){const Y=ydYear(y),el=ev.currentTarget,r=el.getBoundingClientRect();let ds;
  if(ev.detail===0||!ev.clientX&&!ev.clientY){const t=todayStr();ds=t.startsWith(y+'')?t:Y.days[Y.days.length-1].ds;}
  else{const c=Math.max(0,Math.min(Y.cols-1,Math.floor((ev.clientX-r.left)/r.width*Y.cols))),row=Math.max(0,Math.min(6,Math.floor((ev.clientY-r.top)/r.height*7)));
    let i=c*7+row-Y.lead;i=Math.max(0,Math.min(Y.len-1,i));ds=Y.days[i].ds;}
  if(ds>todayStr())ds=todayStr();YD_D=ds;openSheet(ydSheet);}
function ydGo(n){const d=shift(YD_D,n);if(d>todayStr())return;YD_D=d;swapSheet(ydSheet);}
function ydSheet(){const d=YD_D,s=ydState(d),w=D.workouts[d],off=dayOff(d),t=todayStr();
  const dt=new Date(d+'T00:00:00'),title=dt.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  const name=w&&isTrainingType(w.type)?(tLabel(w.type,w)||'Session'):'Trained';
  const nm=w&&isTrainingType(w.type)?' · '+esc(name):'';
  const line=s==='pr'?`PR day${nm}`:s==='tr'?`Training${nm}`:s==='rest'?(off==='sick'?'Rest · sick day':'Rest day'):'Nothing logged for training';
  const pbs=s==='pr'?sessionPBs(d):[];
  return {title,body:`<div class="ydst"><i style="${s&&s!=='rest'?`background:${YD_COL[s]}`:''}" class="${s==='rest'?'ydr':s?'':'ydb'}"></i><b>${line}</b></div>
    ${pbs.length?`<div class="factors" style="margin-top:10px">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${p.label?PR_SHORT[p.type]+': ':''}${esc(p.exercise)} ${kg(p.weight)} ${U()}${p.reps?' × '+p.reps:''}</span>`).join('')}</div>`:''}
    <div class="row" style="margin-top:16px;gap:10px"><button class="btn" style="min-width:52px" onclick="ydGo(-1)" aria-label="Previous day">${ic('left')}</button>
      <button class="btn pri grow" onclick="openDay('${d}')">Open this day</button>
      <button class="btn" style="min-width:52px" ${d>=t?'disabled':''} onclick="ydGo(1)" aria-label="Next day">${ic('right')}</button></div>`};}

/* ==== 36-import.js ==== */
/* =====================================================================
   T2.9 Bring in your history: Strong CSV, Hevy CSV or a plain spreadsheet.
   Everything happens on the phone. An import only ever ADDS days that are
   empty here, is tagged with its own id, and can be undone in one tap.
   ===================================================================== */
let IMP=null;
const IMP_EQUIP={barbell:'',bodyweight:'',dumbbell:'Dumbbell',cable:'Cable',machine:'Machine','smith machine':'Smith machine',kettlebell:'Kettlebell',band:'Band','ez bar':'EZ bar',assisted:'Assisted','weighted':'Weighted','trap bar':'Trap bar',plate:'Plate'};
function impCSV(txt){txt=String(txt||'').replace(/^\uFEFF/,'');const first=txt.split(/\r?\n/,1)[0]||'';
  const cnt=c=>first.split(c).length;const sep=cnt('\t')>cnt(',')&&cnt('\t')>cnt(';')?'\t':cnt(';')>cnt(',')?';':',';
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const c=txt[i];
    if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;continue;}
    if(c==='"')q=true;else if(c===sep){row.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[];}else f+=c;}
  row.push(f);if(row.some(x=>x.trim()!==''))rows.push(row);return rows;}
const IMP_MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
/* -> {d:'YYYY-MM-DD', ms} or null */
function impDate(s){s=String(s||'').trim();if(!s)return null;const p=n=>String(n).padStart(2,'0');let y,m,d,h=0,mi=0,mt;
  if((mt=s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d?):(\d\d))?/))){y=+mt[1];m=+mt[2];d=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})(?:,?\s+(\d\d?):(\d\d))?/))){d=+mt[1];m=IMP_MON[mt[2].slice(0,3).toLowerCase()];y=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d\d?):(\d\d))?/))){m=IMP_MON[mt[1].slice(0,3).toLowerCase()];d=+mt[2];y=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})(?:,?\s+(\d\d?):(\d\d))?/))){let a=+mt[1],b=+mt[2];y=+mt[3];if(y<100)y+=2000;if(a>12){d=a;m=b;}else if(b>12){m=a;d=b;}else{d=a;m=b;}h=+(mt[4]||0);mi=+(mt[5]||0);}
  else return null;
  if(!y||!m||!d||m>12||d>31||y<1990||y>2100)return null;const ds=`${y}-${p(m)}-${p(d)}`;if(ds>todayStr())return null;
  return {d:ds,ms:new Date(y,m-1,d,h,mi).getTime()};}
function impNum(v){if(v==null)return NaN;const s=String(v).trim().replace(/\s/g,'');if(!s)return NaN;return parseFloat(s.indexOf(',')>-1&&s.indexOf('.')<0?s.replace(',','.'):s);}
function impDur(s){s=String(s||'').trim();if(!s)return 0;let mt;
  if((mt=s.match(/^(\d+):(\d\d)(?::(\d\d))?$/)))return mt[3]!=null?(+mt[1]*3600+ +mt[2]*60+ +mt[3]):(+mt[1]*60+ +mt[2]);
  let t=0;(s.match(/(\d+)\s*([hms])/g)||[]).forEach(x=>{const n=parseInt(x),u=x.slice(-1);t+=u==='h'?n*3600:u==='m'?n*60:n;});return t;}
/* "Bench Press (Barbell)" -> "Bench press", "Lateral Raise (Dumbbell)" -> "Dumbbell lateral raise" */
function impName(raw){let n=String(raw||'').trim().replace(/\s+/g,' ');if(!n)return '';let pre='';
  n=n.replace(/\s*\(([^)]*)\)\s*$/,(m,eq)=>{const k=eq.trim().toLowerCase();if(k in IMP_EQUIP){pre=IMP_EQUIP[k];return '';}return ' ('+eq.trim()+')';});
  let out=(pre?pre+' ':'')+n.trim().toLowerCase();out=out.replace(/\bez\b/g,'EZ').replace(/\brdl\b/g,'RDL').replace(/\bohp\b/g,'OHP');
  return out.charAt(0).toUpperCase()+out.slice(1);}
function impKey(n){let w=String(n||'').toLowerCase().replace(/[()]/g,' ').replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(Boolean);
  const drop=new Set(['barbell','bb','bodyweight','bw','cable','the','of','a']);
  if(w.includes('incline')||w.includes('decline'))drop.add('bench');
  if(w.includes('squat'))drop.add('back');if(w.includes('row')){drop.add('bent');drop.add('over');}drop.add('flat');
  w=w.filter(x=>!drop.has(x)).map(x=>x==='db'?'dumbbell':x==='chin'?'chin':x.length>2&&x.endsWith('s')&&!x.endsWith('ss')?x.slice(0,-1):x).map(x=>x==='pullup'?'pull up':x==='pushup'?'push up':x==='chinup'?'chin up':x).join(' ').split(' ');
  return Array.from(new Set(w)).sort().join(' ');}
/* names this device already knows: logged, planned, suggested */
function impKnown(){const s=new Set(Object.keys(exerciseCounts()));planDays().forEach(p=>(p.ex||[]).forEach(e=>e&&e.name&&s.add(e.name)));
  Object.values(ALT_LIBRARY).forEach(l=>l.forEach(n=>s.add(n)));return Array.from(s).sort((a,b)=>a.localeCompare(b));}
function impParse(txt,fname){const rows=impCSV(txt);if(rows.length<2)return {err:"That file has no rows in it."};
  const H=rows[0].map(h=>h.trim().toLowerCase()),col=(...ns)=>{for(const n of ns){const i=H.indexOf(n);if(i>-1)return i;}return -1;};
  const colRe=re=>H.findIndex(h=>re.test(h));
  let src,C;
  if(col('exercise_title')>-1&&col('start_time')>-1){src='Hevy';
    const wk=col('weight_kg'),wl=col('weight_lbs');
    C={date:col('start_time'),end:col('end_time'),title:col('title'),ex:col('exercise_title'),set:col('set_index'),type:col('set_type'),w:wk>-1?wk:wl,unit:wk>-1?'kg':wl>-1?'lb':null,reps:col('reps'),rpe:col('rpe')};}
  else if(col('exercise name')>-1&&col('date')>-1){src='Strong';
    const wi=colRe(/^weight/);const wh=wi>-1?H[wi]:'';
    C={date:col('date'),title:col('workout name'),dur:col('duration'),ex:col('exercise name'),set:col('set order'),w:wi,unit:/lb/.test(wh)?'lb':/kg/.test(wh)?'kg':null,reps:col('reps'),rpe:col('rpe')};}
  else{const d=colRe(/^(date|day|when)/),e=colRe(/exercise|lift|movement/),r=colRe(/^reps?\b|^rep count/),wi=colRe(/^(weight|load|kg|lbs?)\b/);
    if(d<0||e<0||r<0)return {err:"Couldn't read that file. It needs columns for date, exercise and reps, like the template."};
    src='Spreadsheet';const wh=wi>-1?H[wi]:'';
    C={date:d,title:colRe(/^(workout|session|routine)/),ex:e,set:colRe(/^set/),w:wi,unit:/lb/.test(wh)?'lb':/kg/.test(wh)?'kg':null,reps:r,rpe:colRe(/^rpe/)};}
  const days={},names={};let sets=0,skipped=0,bad=0;
  for(let i=1;i<rows.length;i++){const r=rows[i],g=k=>C[k]>-1&&C[k]!=null?(r[C[k]]||'').trim():'';
    const dt=impDate(g('date'));const raw=g('ex');if(!dt||!raw){bad++;continue;}
    const reps=impNum(g('reps'));if(!(reps>0)){skipped++;continue;}
    const wv=impNum(g('w')),setTag=g('set').toLowerCase(),typ=g('type').toLowerCase();
    const warm=typ==='warmup'||setTag==='w',drop=typ==='dropset'||setTag==='d';
    const key=raw;if(!names[key])names[key]={raw,to:null,n:0,sets:0};
    const day=days[dt.d]||(days[dt.d]={titles:[],start:null,end:null,dur:0,order:[],ex:{}});
    const t=g('title');if(t&&!day.titles.includes(t))day.titles.push(t);
    if(dt.ms&&(day.start==null||dt.ms<day.start))day.start=dt.ms;
    if(C.end!=null&&C.end>-1){const e=impDate(g('end'));if(e&&e.ms&&(!day.end||e.ms>day.end))day.end=e.ms;}
    if(C.dur!=null&&C.dur>-1){const s=impDur(g('dur'));if(s>day.dur)day.dur=s;}
    if(!day.ex[key]){day.ex[key]={warm:[],sets:[]};day.order.push(key);names[key].n++;}
    const s={reps:Math.round(reps),weight:isNaN(wv)||wv<=0?'':wv};
    const rpe=impNum(g('rpe'));if(rpe>=5&&rpe<=10)s.rpe=rpe;if(drop)s.drop=true;
    (warm?day.ex[key].warm:day.ex[key].sets).push(s);if(!warm){sets++;names[key].sets++;}}
  const ds=Object.keys(days).filter(d=>day0(days[d])).sort();
  function day0(x){return x.order.some(k=>x.ex[k].sets.length);}
  if(!ds.length)return {err:bad?"Couldn't read the dates in that file.":"No lifting sets found in that file."};
  const known=impKnown(),kmap={};known.forEach(n=>{const k=impKey(n);if(!kmap[k])kmap[k]=n;});
  Object.values(names).forEach(o=>{const nice=impName(o.raw),hit=kmap[impKey(o.raw)]||kmap[impKey(nice)];o.nice=nice;o.to=hit||nice;o.hit=!!hit;});
  const clash=ds.filter(d=>sessionHasWork(d)).length;
  return {src,fname,days,ds,names,sets,skipped,bad,clash,unit:C.unit,unitPick:C.unit||(isLb()?'lb':'kg'),known};}
function openImport(){IMP=null;const r=()=>sheetImport();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetImport(){if(IMP&&IMP.ds)return sheetImportCheck();
  return {title:'Bring in your history',noFocus:true,body:`<p class="muted" style="margin-top:0">Moving from another app? Bring your sets, reps and weights with you. Your history, PRs and charts fill in straight away. Nothing leaves your phone.</p>
    <ul class="imp-how"><li><b>Strong</b><span>Settings, Export Data, CSV. Save it to Files.</span></li>
    <li><b>Hevy</b><span>Profile, Settings, Export &amp; Import Data, Export Workouts.</span></li>
    <li><b>Spreadsheet</b><span>One row per set: date, exercise, weight, reps. <button class="lnk" onclick="impTemplate()">Get the template</button></span></li></ul>
    <label class="btn pri big block" style="margin-top:18px;cursor:pointer">${ic('upload')} Choose the file<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" class="sr-only" onchange="impPick(this)"></label>
    <div id="impOut" style="display:none;margin-top:10px"></div>
    <p class="muted small" style="margin-top:12px">Only days with nothing logged here get filled. You can undo the whole import in one tap.</p>`};}
function impMsg(msg){const el=document.getElementById('impOut');if(!el){toast('Not imported',msg,'bad');return;}el.style.display='block';el.innerHTML=`<div class="hint" role="alert" style="text-align:left;padding:4px;color:var(--red)">${esc(msg)}</div>`;}
function impPick(inp){const f=inp&&inp.files&&inp.files[0];if(inp)inp.value='';if(!f)return;
  if(f.size>8e6){impMsg('That file is too big to read here.');return;}
  const r=new FileReader();r.onload=()=>{let o;try{o=impParse(r.result,f.name);}catch(e){o={err:"Couldn't read that file."};}
    if(o.err){impMsg(o.err);return;}IMP=o;swapSheet(sheetImport,{noFocus:true});};
  r.onerror=()=>impMsg("Couldn't read that file.");r.readAsText(f);}
function impTemplate(){const body='Date,Workout,Exercise,Weight (kg),Reps\n2026-01-05,Push,Bench press,80,8\n2026-01-05,Push,Bench press,80,7\n2026-01-05,Push,Dumbbell shoulder press,24,10\n2026-01-07,Legs,Squat,100,5\n';
  try{dlBlob('log-import-template.csv',new Blob([body],{type:'text/csv'}));toast('Template saved','log-import-template.csv','good');}catch(e){toast('Not saved',"Saving a file didn't work here.",'bad');}}
function impSet(key,val){if(!IMP||!IMP.names[key])return;IMP.names[key].to=val;IMP.names[key].hit=IMP.known.includes(val);renderSheet();}
function impUnit(u){if(!IMP)return;IMP.unitPick=u;renderSheet();}
function sheetImportCheck(){const I=IMP,keys=Object.keys(I.names).sort((a,b)=>I.names[b].sets-I.names[a].sets),add=I.ds.length-I.clash;
  const y0=I.ds[0].slice(0,4),y1=I.ds[I.ds.length-1].slice(0,4),bk=bkpGet().last===todayStr();
  const opts=k=>{const o=I.names[k],list=Array.from(new Set([o.nice].concat(I.known)));
    return list.map(n=>`<option value="${esc(n)}"${n===o.to?' selected':''}>${n===o.nice&&!I.known.includes(n)?'New: ':''}${esc(n)}</option>`).join('');};
  return {title:`From ${I.src}`,noFocus:true,back:'openImport()',body:`<div class="imp-sum"><div><b>${add}</b><span>${add===1?'session':'sessions'} to add</span></div><div><b>${keys.length}</b><span>exercises</span></div><div><b>${y0===y1?y0:y0+'–'+y1.slice(2)}</b><span>${y0===y1?'year':'years'}</span></div></div>
    ${I.clash?`<p class="imp-warn">${plural(I.clash,'day')} already ${I.clash===1?'has':'have'} a session here. ${I.clash===1?'It stays':'They stay'} as ${I.clash===1?'it is':'they are'}.</p>`:''}
    ${I.unit?'':`<div class="lab" style="margin:12px 0 6px">The file doesn't say. Weights are in</div><div class="seg2" role="group" aria-label="Weight unit"><button class="${I.unitPick==='kg'?'on':''}" onclick="impUnit('kg')">kg</button><button class="${I.unitPick==='lb'?'on':''}" onclick="impUnit('lb')">lb</button></div>`}
    <div class="lab" style="margin:16px 0 2px">Exercise names</div><p class="muted small" style="margin:0 0 4px">Green means it joins an exercise you already have, so its history and PRs line up.</p>
    <div class="imp-map">${keys.map(k=>{const o=I.names[k];return `<div class="imp-row"><span class="nm"><b>${esc(o.raw)}</b><span>${plural(o.sets,'set')} · ${plural(o.n,'session')}</span></span>
      <select class="${o.hit?'same':''}" aria-label="Save ${esc(o.raw)} as" onchange="impSet(${esc(JSON.stringify(k))},this.value)">${opts(k)}</select></div>`;}).join('')}</div>
    ${I.skipped||I.bad?`<p class="imp-warn">${[I.skipped?plural(I.skipped,'row')+' with no reps (cardio or timed sets)':'',I.bad?plural(I.bad,'row')+' with no date or exercise':''].filter(Boolean).join(' and ')} left out.</p>`:''}
    ${bk?'':`<p class="imp-warn">Want a copy of what's here first? <button class="lnk" onclick="saveData()">Save my data</button></p>`}`,
    foot:`<button class="btn" onclick="IMP=null;closeSheet()">Cancel</button><button class="btn pri" ${add?'':'disabled'} onclick="impGo()">${ic('check')} Add ${plural(add,'session')}</button>`};}
async function impGo(){const I=IMP;if(!I)return;const id='imp'+Date.now().toString(36),f=I.unitPick==='lb'?0.45359237:1,added=[];
  const pmap={};planDays().forEach(p=>{pmap[String(p.name||'').trim().toLowerCase()]=p.id;});
  I.ds.forEach(d=>{if(sessionHasWork(d))return;const x=I.days[d];
    const exs=[],seen={};x.order.forEach(k=>{const e=x.ex[k];if(!e.sets.length)return;const name=(I.names[k].to||I.names[k].nice).trim();
      const cv=s=>{const o={reps:s.reps,weight:s.weight===''?'':Math.round(s.weight*f*100)/100};if(s.rpe)o.rpe=s.rpe;if(s.drop)o.drop=true;return o;};
      if(seen[name]){seen[name].sets.push(...e.sets.map(cv));return;}
      const w0=e.warm.slice().sort((a,b)=>(+b.weight||0)-(+a.weight||0))[0];
      const ex={name,warmup:w0?{reps:w0.reps,weight:w0.weight===''?'':Math.round(w0.weight*f*100)/100}:null,sets:e.sets.map(cv),skipped:false,reason:''};
      seen[name]=ex;exs.push(ex);});
    if(!exs.length)return;const title=x.titles.join(' + ')||'Session',pid=pmap[title.toLowerCase()];
    const w={type:pid||'free',label:title,note:(D.workouts[d]&&D.workouts[d].note)||'',exercises:exs,back:true,imp:id};
    if(x.start){w.start=x.start;w.end=x.end&&x.end>x.start?x.end:x.dur?x.start+x.dur*1000:x.start+3600e3;}
    D.workouts[d]=w;added.push(d);});
  if(!added.length){toast('Nothing added','Every day in the file already has a session here.');return;}
  if(!D.imports||!Array.isArray(D.imports))D.imports=[];
  D.imports.push({id,src:I.src,at:todayStr(),n:added.length,from:added[0],to:added[added.length-1]});
  if(!D.since||added[0]<D.since)D.since=added[0];
  IMP=null;clearTimeout(HIST_T);HIST_T=null;HIST_MUTE=true;save();HIST_MUTE=false;const kept=await _flush();HIST_BASE=_snapshot();
  if(!kept&&STORE_STATE==='full'){impUndo(id,true);toast('Not imported','This browser ran out of room. Nothing was added.','bad');return;}
  closeSheet(true);draw();toast(`${plural(added.length,'session')} added`,`From ${I.src}, ${nice(added[0]).a} ${added[0].slice(0,4)} on`,'good');}
function impUndo(id,quiet){const it=(D.imports||[]).find(x=>x.id===id);let n=0;
  Object.keys(D.workouts).forEach(d=>{if(D.workouts[d]&&D.workouts[d].imp===id){delete D.workouts[d];n++;}});
  D.imports=(D.imports||[]).filter(x=>x.id!==id);clearTimeout(HIST_T);HIST_T=null;HIST_MUTE=true;save();HIST_MUTE=false;_flush();HIST_BASE=_snapshot();
  if(!quiet){refresh();toast('Import undone',`${plural(n,'session')} removed`);}
  return it;}
function impList(){const L=(D.imports||[]).slice().reverse();if(!L.length)return '';
  return drGroup('Imports',L.map(x=>`<div class="dr-cell"><span class="dr-rt"><b>${esc(x.src)} · ${plural(x.n,'session')}</b><span>${MON[+x.from.slice(5,7)-1]} ${x.from.slice(0,4)} to ${MON[+x.to.slice(5,7)-1]} ${x.to.slice(0,4)} · added ${nice(x.at).a}</span></span>
    <button class="btn sm hold" data-hold="impUndo('${x.id}')" aria-label="Hold to undo the ${esc(x.src)} import">Hold to undo</button></div>`).join(''));}

/* ==== 37-challenge.js ==== */
/* =====================================================================
   T2.11 Challenge a mate. A link (or code) carries your top lifts as
   estimated one-rep bests. No body weight, no dates, no server.
   ===================================================================== */
let CHAL=null;
function chKey(n){return rankKey(n)||impKey(n);}
function chMine(){const c=exerciseCounts(),seen=new Set(),out=[];
  Object.keys(c).sort((a,b)=>c[b]-c[a]).forEach(n=>{const k=chKey(n);if(!k||seen.has(k))return;const b=liftBest(n);if(!b||!(b.est>0))return;seen.add(k);
    const g=rankKey(n)&&rankGroups()[rankKey(n)];out.push({n:g?g.names[0]:n,k,e:Math.round(b.est)});});return out;}
function chEncode(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function chDecode(code){try{let s=String(code||'').trim();const m=s.match(/#c=([A-Za-z0-9_-]+)/);if(m)s=m[1];s=s.replace(/[^A-Za-z0-9_-]/g,'');
  const o=JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))));
  if(!o||o.v!==1||!Array.isArray(o.l))return null;
  o.l=o.l.filter(x=>Array.isArray(x)&&x.length>=3&&typeof x[0]==='string'&&+x[2]>0).slice(0,8).map(x=>({n:String(x[0]).slice(0,40),k:String(x[1]||'').slice(0,60),e:+x[2]}));
  o.name=String(o.name||'').slice(0,24);return o.l.length?o:null;}catch(e){return null;}}
function chLink(){const mine=chMine().slice(0,6);if(!mine.length)return null;
  const code=chEncode({v:1,name:P().name||'',l:mine.map(x=>[x.n,x.k,x.e])});return location.origin+location.pathname+'#c='+code;}
function openChallenge(){const r=()=>sheetChallenge();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetChallenge(){const mine=chMine().slice(0,6);
  if(CHAL)return sheetVs();
  return {title:'Challenge a mate',noFocus:true,body:`${rvCard()}<p class="muted" style="margin-top:0">Send your top lifts. When they open the link, Log. puts their numbers next to yours, lift by lift. Only your estimated one-rep bests go: no body weight, no dates.</p>
    ${mine.length?`<div class="ch-tbl"><div class="ch-row h"><span>Your top lifts</span><span></span><span class="v">1-rep est.</span></div>${mine.map(x=>`<div class="ch-row"><b>${esc(x.n)}</b><span></span><span class="v">${kg(x.e)} ${U()}</span></div>`).join('')}</div>`:'<p class="mquiet">Log a few sessions first. Your best lifts go here.</p>'}
    <div class="lab" style="margin:18px 0 6px">Got a challenge from someone?</div>
    <div style="display:flex;gap:8px"><input class="inp" id="chIn" placeholder="Paste their link" autocomplete="off" style="flex:1"><button class="btn" onclick="chPaste()">Compare</button></div>
    <div id="chOut" style="display:none;margin-top:8px"></div>`,
    foot:mine.length?`<button class="btn pri block" onclick="chSend()">${ic('share')} Send my lifts</button>`:''};}
function chSend(){const url=chLink();if(!url)return;const txt=`Beat my lifts on Log.: ${url}`;
  try{if(navigator.share){navigator.share({title:'Log. challenge',text:'Beat my lifts on Log.',url}).catch(()=>{});return;}}catch(e){}
  try{navigator.clipboard.writeText(txt).then(()=>toast('Link copied','Paste it to your mate','good'),()=>toast('Copy this link',url));}catch(e){toast('Copy this link',url);}}
function chPaste(){const v=(document.getElementById('chIn')||{}).value,o=chDecode(v),el=document.getElementById('chOut');
  if(!o){if(el){el.style.display='block';el.innerHTML='<div class="hint" role="alert" style="text-align:left;padding:4px;color:var(--red)">That isn\'t a Log. challenge link.</div>';}return;}
  CHAL=o;swapSheet(sheetChallenge,{noFocus:true});}
function sheetVs(){const o=CHAL,mine=chMine(),byK={};mine.forEach(x=>{byK[x.k]=x;});const who=o.name||'Them';let w=0,l=0,eq=0,miss=0;
  const rows=o.l.map(t=>{const m=byK[t.k];if(m){if(m.e>t.e)w++;else if(m.e<t.e)l++;else eq++;}else miss++;return {t,m};});
  const any=rows.some(r=>r.m);
  return {title:`${esc(who)} vs you`,noFocus:true,back:'CHAL=null;openChallenge()',body:`${any?`<div class="ch-score"><b>${w}–${l}</b><span>${w>l?'You lead':w<l?`${esc(who)} leads`:'All square'}${eq?` · ${eq} level`:''}${miss?` · ${miss} you haven't logged`:''}</span></div>`:'<p class="muted" style="margin-top:0">None of these lifts are on this device yet. Log them and come back to this link.</p>'}
    <div class="ch-tbl"><div class="ch-row h"><span>Lift, 1-rep est.</span><span class="v">${esc(who)}</span><span class="v">You</span></div>
    ${rows.map(({t,m})=>`<div class="ch-row"><b>${esc(t.n)}</b><span class="v${m&&t.e>m.e?' win':''}">${kg(t.e)}</span><span class="v${m&&m.e>t.e?' win':''}">${m?kg(m.e):'–'}</span></div>`).join('')}</div>
    <p class="mquiet small" style="margin-top:10px">In ${U()}. Estimated from each person's best set. Opened in Safari? Your logs live in the home screen app: open it there and paste the link under Challenge a mate.</p>`,
    foot:rvBtn()+(mine.length?`<button class="btn pri block" onclick="CHAL=null;chSend()">${ic('share')} Send yours back</button>`:'')};}
/* a link opened with #c=... */
function chFromHash(){if(!LOADED)return;const h=location.hash||'';if(!/^#c=/.test(h))return;const o=chDecode(h);try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  if(!o)return;CHAL=o;setTimeout(()=>openChallenge(),400);}

addEventListener('hashchange',chFromHash);

/* ==== 38-feel.js ==== */
(function(){
  const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* ---------- what was tapped last ---------- */
  let TAP=null;
  const pick=t=>t&&t.closest&&t.closest('button,[onclick],.tile,label.btn,[role=button]');
  document.addEventListener('pointerup',e=>{const el=pick(e.target);if(!el)return;const r=el.getBoundingClientRect();
    TAP={el,at:performance.now(),r,id:el.id,k:el.getAttribute('data-k'),lab:el.getAttribute('aria-label'),oc:el.getAttribute('onclick'),txt:(el.textContent||'').trim().slice(0,40),cls:el.className&&el.className.baseVal===undefined?String(el.className):''};},true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const el=pick(e.target);if(el)TAP={el,at:performance.now(),r:el.getBoundingClientRect(),oc:el.getAttribute('onclick'),lab:el.getAttribute('aria-label'),txt:(el.textContent||'').trim().slice(0,40)};}},true);
  function find(T){if(T.el&&T.el.isConnected)return T.el;
    if(T.id){const x=document.getElementById(T.id);if(x)return x;}
    const all=[...document.querySelectorAll('button,[onclick],.tile,[role=button]')];
    return all.find(x=>T.k&&x.getAttribute('data-k')===T.k)||all.find(x=>T.oc&&x.getAttribute('onclick')===T.oc&&(x.textContent||'').trim().slice(0,40)===T.txt)||all.find(x=>T.lab&&x.getAttribute('aria-label')===T.lab)||all.find(x=>T.oc&&x.getAttribute('onclick')===T.oc)||null;}
  window.tapRect=()=>TAP&&performance.now()-TAP.at<600?TAP.r:null;
  /* a whole screen opening: it unfolds from what you tapped */
  window.growFrom=(r,el)=>{el=el||document.getElementById('v');if(RM||!r||!r.width||!el||!el.animate)return;const b=el.getBoundingClientRect(),H=innerHeight,t=Math.max(0,r.top-b.top),bot=Math.max(0,b.bottom-r.bottom);
    el.classList.remove('enter');
    try{el.animate([{clipPath:`inset(${t}px ${Math.max(0,b.right-r.right)}px ${bot}px ${Math.max(0,r.left-b.left)}px round 18px)`,opacity:.5},{clipPath:`inset(0px 0px ${Math.max(0,b.bottom-H)}px 0px round 0px)`,opacity:1}],{duration:380,easing:'cubic-bezier(.32,.72,0,1)'});}catch(e){}};
  /* ---------- 1. pulse when a tap saved something ---------- */
  const NO_PULSE='.tin button,.seg button,.seg2 button,.seg3 button,.hold,.danger,.iconbtn[aria-label="Close"],.iconbtn[aria-label="Back"],.lnk';
  let pending=0;
  const _save=window.save;
  window.save=function(){const r=_save.apply(this,arguments);
    if(!RM&&TAP&&performance.now()-TAP.at<700&&!(TAP.el.matches&&TAP.el.matches(NO_PULSE))&&!pending){const T=TAP;TAP=null;pending=1;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{pending=0;const el=find(T);if(!el||el.closest('.sheet-wrap.closing'))return;
        const r=el.getBoundingClientRect();if(!r.width||r.width>window.innerWidth*0.98&&r.height>200)return;
        el.classList.remove('okp');void el.offsetWidth;el.classList.add('okp');setTimeout(()=>el.classList.remove('okp'),520);}));}
    return r;};
  /* ---------- 2. sheets grow out of what you tapped, and shrink back into it ---------- */
  let ORIGIN=null;
  const _open=window.openSheet;
  window.openSheet=function(render,opts){const first=!SH;const T=TAP&&performance.now()-TAP.at<600?TAP:null;
    const r=_open.apply(this,arguments);
    if(!first||RM||!T)return r;const sh=document.querySelector('#sheetRoot .sheet');if(!sh)return r;
    const o=T.r;if(!o||o.width<36||o.height<28||T.el.closest('#sheetRoot'))return r;
    ORIGIN={r:o,el:T.el};
    sh.style.animation='none';sh.style.transformOrigin='50% 50%';const s=sh.getBoundingClientRect();if(!s.width)return r;
    const sx=Math.max(.08,o.width/s.width),sy=Math.max(.04,o.height/s.height),dx=(o.left+o.width/2)-(s.left+s.width/2),dy=(o.top+o.height/2)-(s.top+s.height/2);
    try{sh.animate([{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,borderRadius:'18px',opacity:.6},{transform:'none',borderRadius:'28px 28px 0 0',opacity:1}],{duration:420,easing:'cubic-bezier(.32,.72,0,1)'});
      [...sh.children].forEach(c=>c.animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:380,easing:'ease-out'}));}catch(e){}
    return r;};
  const _close=window.closeSheet;
  window.closeSheet=function(now){const sh=document.querySelector('#sheetRoot .sheet'),O=ORIGIN;ORIGIN=null;const had=!!SH;
    const s=sh?sh.getBoundingClientRect():null;
    const r=_close.apply(this,arguments);
    if(!had||now||RM||!O||!sh||!sh.isConnected||!s)return r;
    const el=O.el&&O.el.isConnected?O.el:null,o=el?el.getBoundingClientRect():O.r;if(!o||!o.width||o.bottom<0||o.top>innerHeight)return r;
    const sx=Math.max(.08,o.width/s.width),sy=Math.max(.04,o.height/s.height),dx=(o.left+o.width/2)-(s.left+s.width/2),dy=(o.top+o.height/2)-(s.top+s.height/2);
    sh.style.animation='none';
    try{sh.animate([{transform:'none',opacity:1,borderRadius:'28px 28px 0 0'},{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,opacity:0,borderRadius:'18px'}],{duration:210,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
      [...sh.children].forEach(c=>c.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}));}catch(e){}
    return r;};
  const _swap=window.swapSheet;if(typeof _swap==='function')window.swapSheet=function(){ORIGIN=null;return _swap.apply(this,arguments);};
  /* ---------- 5. level up: tap anywhere to close ---------- */
  document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('.lvup');if(l&&!e.target.closest('.lvup-bar'))l.remove();});
})();

/* ==== 39-picker.js ==== */
const EXCAT_RAW=[["Bench press",["barbell bench","flat bench","bb bench"],{"chest":1.0,"triceps":0.5,"shoulders":0.4},"hpress","bb",1,[],"The main chest builder. Easy to load and track.","Shoulder blades pinned, bar to lower chest."],["Dumbbell bench press",["db bench","flat dumbbell press"],{"chest":1.0,"triceps":0.4,"shoulders":0.4},"hpress","db",1,["stretch"],"Deeper stretch than the bar and each side works alone.","Elbows about 45° from your body, lower to a deep stretch."],["Incline bench press",["incline barbell press","incline bench"],{"chest":1.0,"shoulders":0.6,"triceps":0.4},"ipress","bb",1,[],"Shifts work to the upper chest.","Bench at 30°, bar to upper chest."],["Incline dumbbell press",["incline db press","incline dumbbell bench press"],{"chest":1.0,"shoulders":0.6,"triceps":0.4},"ipress","db",1,["stretch"],"Upper chest with a long stretch at the bottom.","30° bench, let the dumbbells sink to a stretch."],["Machine chest press",["chest press","seated chest press"],{"chest":1.0,"triceps":0.4,"shoulders":0.3},"hpress","machine",1,["stable","joint"],"Stable, so you can push close to failure safely.","Handles at mid-chest, don't let the shoulders roll forward."],["Smith machine bench press",["smith bench"],{"chest":1.0,"triceps":0.5,"shoulders":0.4},"hpress","smith",2,["stable"],"Fixed path lets you focus on the chest, not balance.","Set the bench so the bar lands on lower chest."],["Smith machine incline press",["smith incline"],{"chest":1.0,"shoulders":0.6,"triceps":0.4},"ipress","smith",3,["stable","stretch"],"A stable upper-chest press you can take close to failure.","Low incline, lower slowly to a deep stretch."],["Decline bench press",["decline press"],{"chest":1.0,"triceps":0.5},"hpress","bb",2,[],"Lower chest focus and often kinder on shoulders.","Feet locked, bar to lower chest."],["Close-grip bench press",["close grip bench","cgbp"],{"triceps":1.0,"chest":0.6,"shoulders":0.3},"hpress","bb",1,[],"Heavy triceps work that still trains the chest.","Hands shoulder-width, elbows tucked."],["Spoto press",["spoto"],{"chest":1.0,"triceps":0.5,"shoulders":0.4},"hpress","bb",2,[],"Pausing just above the chest builds strength off the bottom.","Stop the bar an inch above your chest for a second."],["Larsen press",["larsen"],{"chest":1.0,"triceps":0.5,"shoulders":0.4},"hpress","bb",2,[],"Legs up takes away leg drive, so the chest does more.","Legs straight out, keep the arch small."],["Floor press",["barbell floor press"],{"triceps":0.9,"chest":0.8,"shoulders":0.3},"hpress","bb",2,["joint"],"Short range, easy on shoulders, strong lockout.","Elbows touch the floor, then press."],["Dumbbell floor press",["db floor press"],{"chest":0.9,"triceps":0.8},"hpress","db",2,["joint","home"],"A shoulder-friendly press when you have no bench.","Pause with elbows on the floor."],["Push-ups",["push up","pushup","press up","press-ups"],{"chest":1.0,"triceps":0.5,"shoulders":0.4,"core":0.3},"hpress","bw",1,["home"],"Chest work anywhere. Add a band or plate to load it.","Body in one line, chest to the floor."],["Deficit push-ups",["deficit push up"],{"chest":1.0,"triceps":0.5,"shoulders":0.4},"hpress","bw",3,["stretch","home"],"Hands raised gives a longer stretch on the chest.","Hands on plates or handles, sink below them."],["Dips",["chest dips","parallel bar dips"],{"chest":1.0,"triceps":0.7,"shoulders":0.4},"dip","bw",1,["stretch"],"Big stretch on the lower chest and triceps.","Lean forward slightly, go down to a stretch."],["Weighted dips",["weighted dip"],{"chest":1.0,"triceps":0.7,"shoulders":0.4},"dip","bw",2,["stretch"],"Progressive load on one of the best chest moves.","Belt or dumbbell between the feet."],["Cable chest fly",["cable fly","cable flye","cable crossover"],{"chest":1.0,"shoulders":0.2},"fly","cable",1,["stretch"],"Tension all the way through, best in the stretch.","Soft elbows, hug a big tree."],["Low-to-high cable fly",["low to high fly","upper chest fly"],{"chest":1.0,"shoulders":0.3},"fly","cable",2,["stretch"],"Targets the upper chest fibres.","Cables low, sweep up to eye level."],["High-to-low cable fly",["high to low fly"],{"chest":1.0},"fly","cable",2,["stretch"],"Lower chest focus with constant tension.","Cables high, bring hands down to your hips."],["Seated cable fly",["seated fly"],{"chest":1.0},"fly","cable",3,["stretch","stable"],"Seated and braced so only the chest moves.","Lean back on the pad, deep stretch every rep."],["Dumbbell fly",["db fly","flat fly","dumbbell flye"],{"chest":1.0,"shoulders":0.2},"fly","db",2,["stretch"],"Heavy stretch on the chest at the bottom.","Slight bend in elbows, stop at a deep stretch."],["Incline dumbbell fly",["incline fly"],{"chest":1.0,"shoulders":0.3},"fly","db",2,["stretch"],"Upper chest stretch.","30° bench, open wide and slow."],["Pec deck",["pec fly machine","machine fly","butterfly"],{"chest":1.0},"fly","machine",1,["stable"],"Easy to learn and very stable for chest isolation.","Handles at chest height, squeeze in the middle."],["Svend press",["svend"],{"chest":0.7,"shoulders":0.3},"fly","plate",2,["home"],"Light squeeze-focused chest finisher.","Squeeze plates together and push out."],["Landmine press",["landmine chest press"],{"chest":0.7,"shoulders":0.7,"triceps":0.4},"ipress","plate",2,["joint","uni"],"Shoulder-friendly angle between bench and overhead.","Press up and slightly forward."],["Overhead press",["ohp","military press","standing press","barbell overhead press"],{"shoulders":1.0,"triceps":0.5,"core":0.3},"vpress","bb",1,[],"Builds front delts and a strong lockout.","Squeeze glutes, bar travels close to your face."],["Seated dumbbell shoulder press",["dumbbell shoulder press","db shoulder press","seated db press"],{"shoulders":1.0,"triceps":0.4},"vpress","db",1,[],"Each arm works alone with a natural path.","Bench almost upright, press up and slightly in."],["Machine shoulder press",["shoulder press machine"],{"shoulders":1.0,"triceps":0.4},"vpress","machine",1,["stable","joint"],"Stable, so you can push hard without balancing.","Handles start at shoulder height."],["Arnold press",["arnold"],{"shoulders":1.0,"triceps":0.4},"vpress","db",2,[],"Rotation adds more front and side delt range.","Palms face you at the bottom, rotate out as you press."],["Push press",["push press"],{"shoulders":1.0,"triceps":0.5,"quads":0.3},"vpress","bb",2,[],"Leg drive lets you handle more weight overhead.","Short dip, drive hard, lock out."],["Z press",["z-press"],{"shoulders":1.0,"triceps":0.5,"core":0.5},"vpress","bb",2,[],"Seated on the floor, no help from your legs or back.","Legs straight, torso tall."],["Smith machine shoulder press",["smith press"],{"shoulders":1.0,"triceps":0.4},"vpress","smith",2,["stable"],"Fixed path, easy to push close to failure.","Bar just in front of your face."],["Dumbbell lateral raise",["lateral raise","side raise","lat raise","db lateral raise"],{"shoulders":1.0},"lateral","db",1,[],"The main side delt builder for wider shoulders.","Lead with elbows, stop at shoulder height."],["Cable lateral raise",["cable lateral"],{"shoulders":1.0},"lateral","cable",1,["stretch","uni"],"Tension at the bottom where dumbbells go slack.","Cable behind you, sweep out and up."],["Cuffed cable lateral raise",["cuffed lateral raise","cable y raise"],{"shoulders":1.0},"lateral","cable",3,["stretch","uni"],"Cuff at the wrist takes the grip out and loads the stretch.","Strap above the wrist, arm across your body to start."],["Machine lateral raise",["lateral raise machine"],{"shoulders":1.0},"lateral","machine",2,["stable"],"Stable side delt work you can take to failure.","Pads on the outside of the elbows."],["Lean-away lateral raise",["lean away lateral"],{"shoulders":1.0},"lateral","db",3,["stretch","uni"],"Leaning out loads the side delt in its stretched range.","Hold a post, lean out, raise to shoulder height."],["Lying incline lateral raise",["incline y raise","lying lateral"],{"shoulders":1.0},"lateral","db",3,["stretch"],"Chest on an incline bench keeps tension low in the range.","Chest supported, raise to the side."],["Upright row",["barbell upright row","cable upright row"],{"shoulders":1.0,"back":0.5},"lateral","bb",2,[],"Hits side delts and traps together.","Wide grip, elbows lead, stop at chest height."],["Dumbbell front raise",["front raise"],{"shoulders":1.0},"frontraise","db",2,[],"Front delt isolation.","Raise to eye level, no swing."],["Reverse pec deck",["reverse fly machine","rear delt machine"],{"shoulders":1.0,"back":0.5},"reardelt","machine",1,["stable"],"Easiest way to train rear delts hard.","Arms long, sweep back, pinkies lead."],["Face pull",["face pulls","rope face pull"],{"shoulders":1.0,"back":0.5},"reardelt","cable",1,["joint"],"Rear delts and upper back, good for shoulder health.","Rope to your forehead, elbows high."],["Rear delt dumbbell fly",["bent over reverse fly","rear delt fly","reverse dumbbell fly"],{"shoulders":1.0,"back":0.4},"reardelt","db",1,["home"],"Rear delt work with just dumbbells.","Hinge forward, sweep wide, light weight."],["Cable rear delt fly",["cable reverse fly"],{"shoulders":1.0,"back":0.4},"reardelt","cable",2,["stretch"],"Constant tension on the rear delts.","Cross the cables, pull wide at shoulder height."],["Lat pulldown",["pulldown","wide grip pulldown","lat pull down"],{"lats":1.0,"biceps":0.5,"back":0.3},"vpull","cable",1,[],"The main lat builder you can load easily.","Chest up, pull elbows down to your sides."],["Close-grip lat pulldown",["close grip pulldown","v bar pulldown"],{"lats":1.0,"biceps":0.5,"back":0.3},"vpull","cable",1,[],"Longer range for the lats.","Lean back slightly, elbows to hips."],["Single-arm lat pulldown",["one arm pulldown","unilateral pulldown"],{"lats":1.0,"biceps":0.4},"vpull","cable",3,["stretch","uni"],"One arm at a time gives a longer stretch at the top.","Let the arm reach up fully, drive the elbow to your hip."],["Pull-ups",["pull up","pullup"],{"lats":1.0,"biceps":0.5,"back":0.3,"core":0.2},"vpull","bw",1,["home"],"Bodyweight king for the lats.","Dead hang to chin over the bar."],["Weighted pull-ups",["weighted pull up"],{"lats":1.0,"biceps":0.5,"back":0.3},"vpull","bw",2,[],"Keeps pull-ups heavy once bodyweight is easy.","Belt or dumbbell between the feet."],["Chin-ups",["chin up","chinup"],{"lats":1.0,"biceps":0.7,"back":0.3},"vpull","bw",1,["home"],"Palms facing you adds more biceps.","Full hang, chest to the bar."],["Assisted pull-ups",["assisted pull up","machine assisted pull up"],{"lats":1.0,"biceps":0.5,"back":0.3},"vpull","machine",1,["stable"],"Builds up to full pull-ups.","Use less help over time."],["Straight-arm pulldown",["straight arm pulldown","lat pushdown","cable pullover"],{"lats":1.0,"core":0.2},"pullover","cable",2,["stretch"],"Trains the lats without the biceps getting tired first.","Arms long, sweep the bar to your thighs."],["Dumbbell pullover",["db pullover"],{"lats":0.8,"chest":0.6},"pullover","db",2,["stretch"],"Big stretch for lats and chest.","Hips low, lower behind your head slowly."],["Machine pullover",["pullover machine","nautilus pullover"],{"lats":1.0},"pullover","machine",3,["stretch","stable"],"Isolates the lats through a long range.","Let the arms rise to a full stretch."],["Barbell row",["bent over row","bent-over row","bb row"],{"back":1.0,"lats":0.7,"biceps":0.4,"shoulders":0.25},"hrow","bb",1,[],"Heavy upper back and lat builder.","Hinge to about 45°, bar to lower chest."],["Pendlay row",["pendlay"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","bb",2,[],"Each rep starts from the floor, so no cheating with momentum.","Flat back, explode up, reset each rep."],["Seal row",["seal rows"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","db",2,["back","stable"],"Chest on a bench: no lower back, no cheating.","Lie face down, row to the bench."],["Chest-supported dumbbell row",["chest supported row","incline dumbbell row"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","db",1,["back","stable"],"Upper back work that spares the lower back.","Chest on a 30° bench, row elbows back."],["Single-arm dumbbell row",["one arm row","db row","dumbbell row"],{"lats":1.0,"back":0.7,"biceps":0.4},"hrow","db",1,["uni","stretch"],"Long range and each side works alone.","Hand on bench, pull the elbow to your hip."],["Meadows row",["meadows"],{"lats":1.0,"back":0.7,"biceps":0.4},"hrow","plate",2,["uni","stretch"],"Landmine angle gives a big lat stretch.","Stand side-on to the bar, pull with the elbow high."],["Kroc row",["kroc rows"],{"lats":1.0,"back":0.7,"biceps":0.5,"forearms":0.4},"hrow","db",2,["uni"],"Heavy high-rep rows for upper back size and grip.","Allow a little body English, still control the bottom."],["T-bar row",["t bar row","landmine row"],{"back":1.0,"lats":0.7,"biceps":0.4},"hrow","plate",1,[],"Heavy rowing with a neutral grip.","Chest up, pull to the belly."],["Chest-supported T-bar row",["supported t bar row"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","machine",2,["back","stable"],"All the T-bar load with no lower back strain.","Chest on the pad, drive elbows back."],["Seated cable row",["cable row","seated row","low row"],{"back":1.0,"lats":0.7,"biceps":0.4},"hrow","cable",1,["stretch"],"Smooth tension through the whole pull.","Reach forward to stretch, row to the belly."],["Machine row",["seated machine row","hammer strength row"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","machine",1,["stable","back"],"Stable rowing, easy to push hard.","Chest on the pad, elbows back."],["Single-arm cable row",["one arm cable row"],{"lats":1.0,"back":0.6,"biceps":0.4},"hrow","cable",3,["stretch","uni"],"Long stretch and a line of pull that suits the lats.","Rotate slightly forward to stretch, pull to the hip."],["Inverted row",["bodyweight row","australian pull up"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","bw",2,["home"],"Bodyweight rowing, scalable by foot position.","Body straight, chest to the bar."],["Barbell shrug",["shrug","shrugs"],{"back":1.0,"forearms":0.3},"shrug","bb",1,[],"Builds the traps.","Straight up, hold a second at the top."],["Dumbbell shrug",["db shrug"],{"back":1.0,"forearms":0.3},"shrug","db",1,["home"],"Traps with a freer path than the bar.","Arms long, shoulders to ears."],["Barbell curl",["bb curl","straight bar curl"],{"biceps":1.0,"forearms":0.3},"curl","bb",1,[],"Heavy biceps work with simple progress.","Elbows pinned, no swing."],["EZ bar curl",["ez curl","ez-bar curl"],{"biceps":1.0,"forearms":0.3},"curl","ez",1,["joint"],"Angled grip is kinder on the wrists.","Elbows still, squeeze at the top."],["Dumbbell curl",["db curl","bicep curl","biceps curl"],{"biceps":1.0,"forearms":0.25},"curl","db",1,["home"],"Simple biceps builder.","Turn the palm up as you curl."],["Hammer curl",["hammer curls","neutral grip curl"],{"biceps":0.8,"forearms":0.6},"curl","db",1,["home"],"Biceps plus the brachialis and forearm.","Thumbs up the whole way."],["Incline dumbbell curl",["incline curl"],{"biceps":1.0},"curl","db",3,["stretch"],"Arm behind the body trains biceps in the stretch.","Lie back at 45°, let arms hang straight down."],["Bayesian cable curl",["bayesian curl","behind the body cable curl"],{"biceps":1.0},"curl","cable",3,["stretch","uni"],"Cable from behind loads the biceps at full stretch.","Face away from the cable, arm behind you, curl."],["Preacher curl",["ez preacher curl","preacher"],{"biceps":1.0},"curl","ez",1,["stable"],"Locks the arm so the biceps can't cheat.","Lower all the way, don't bounce."],["Machine preacher curl",["preacher curl machine","machine curl"],{"biceps":1.0},"curl","machine",2,["stable"],"Stable and easy to take to failure.","Full stretch at the bottom."],["Spider curl",["spider curls"],{"biceps":1.0},"curl","db",2,["stable"],"Chest on an incline, strong peak contraction.","Lie face down on an incline, curl straight up."],["Cable curl",["cable bicep curl","straight bar cable curl"],{"biceps":1.0,"forearms":0.2},"curl","cable",1,[],"Constant tension through the whole curl.","Elbows by your sides."],["Concentration curl",["concentration curls"],{"biceps":1.0},"curl","db",2,["uni","stable"],"Strict one-arm biceps work.","Elbow on inner thigh, slow lower."],["Drag curl",["barbell drag curl"],{"biceps":1.0},"curl","bb",2,[],"Elbows back takes the front delt out.","Bar drags up your body."],["Reverse curl",["reverse grip curl","reverse ez curl"],{"forearms":0.8,"biceps":0.5},"curl","ez",2,["joint"],"Builds forearms and the brachialis.","Palms down, elbows still."],["Cable rope hammer curl",["rope hammer curl"],{"biceps":0.8,"forearms":0.6},"curl","cable",2,[],"Hammer curl with constant tension.","Thumbs up, pull the rope apart at the top."],["Tricep pushdown",["cable pushdown","triceps pushdown","straight bar pushdown","pushdown"],{"triceps":1.0},"triext","cable",1,[],"Easy to learn triceps staple.","Elbows pinned, lock out fully."],["Rope pushdown",["rope tricep pushdown","triceps rope pushdown"],{"triceps":1.0},"triext","cable",1,[],"Spread the rope at the bottom for a hard squeeze.","Split the rope apart at lockout."],["Overhead cable triceps extension",["overhead cable extension","overhead rope extension","cable overhead extension"],{"triceps":1.0},"triext","cable",3,["stretch"],"Arms overhead trains the long head at full stretch.","Face away, elbows by ears, let the rope go deep behind."],["Overhead dumbbell extension",["overhead db extension","seated tricep extension","french press"],{"triceps":1.0},"triext","db",2,["stretch","home"],"Long-head stretch with one dumbbell.","Elbows narrow, lower behind your head."],["Skull crusher",["lying triceps extension","skullcrusher","skull crushers","lying tricep extension","ez skull crusher","skulls"],{"triceps":1.0},"triext","ez",1,["stretch"],"A staple for triceps size.","Lower to the forehead or just behind."],["JM press",["jm"],{"triceps":1.0,"chest":0.3},"triext","bb",2,[],"A cross between close-grip bench and skull crusher, very heavy for triceps.","Lower the bar towards your chin, elbows forward."],["Dumbbell kickback",["kickback","tricep kickback"],{"triceps":1.0},"triext","db",2,["home"],"Strong squeeze at full lockout.","Upper arm still and parallel to the floor."],["Cable kickback (triceps)",["cable tricep kickback"],{"triceps":1.0},"triext","cable",2,["uni"],"Tension stays on at lockout.","Hinge forward, arm still, extend back."],["Close-grip push-ups",["diamond push up","close grip push up"],{"triceps":1.0,"chest":0.6},"hpress","bw",2,["home"],"Triceps work with no kit.","Hands under the chest, elbows tight."],["Bench dips",["bench dip","tricep dips"],{"triceps":1.0,"shoulders":0.3},"dip","bw",2,["home"],"Simple bodyweight triceps finisher.","Hips close to the bench, elbows back."],["Machine triceps extension",["tricep extension machine","machine dip"],{"triceps":1.0},"triext","machine",2,["stable"],"Stable triceps you can push to failure.","Elbows on the pad, full lockout."],["Tate press",["tate"],{"triceps":1.0},"triext","db",2,[],"Old-school press that hits the triceps near lockout.","Elbows out, dumbbells touch the chest."],["Back squat",["squat","barbell squat","high bar squat","low bar squat"],{"quads":1.0,"glutes":0.6,"hamstrings":0.2,"core":0.3},"squat","bb",1,[],"The classic lower body builder.","Brace, sit between your heels, knees track toes."],["Front squat",["front squats"],{"quads":1.0,"glutes":0.5,"core":0.4},"squat","bb",1,[],"More upright, more quads, less lower back.","Elbows high, sit straight down."],["Safety bar squat",["ssb squat","safety squat bar"],{"quads":1.0,"glutes":0.6,"back":0.3},"squat","bb",2,["joint"],"Easier on shoulders, still heavy for legs.","Hold the handles, stay upright."],["Pause squat",["paused squat"],{"quads":1.0,"glutes":0.6},"squat","bb",2,[],"Builds strength out of the bottom.","Pause 2 seconds at the bottom, stay tight."],["Hack squat",["machine hack squat"],{"quads":1.0,"glutes":0.5},"squat","machine",1,["stable","back"],"Heavy quads with your back supported.","Feet low on the plate for more quads."],["Pendulum squat",["pendulum"],{"quads":1.0,"glutes":0.5},"squat","machine",3,["stable","stretch"],"Deep, stable knee bend that hammers the quads.","Go as deep as you can control."],["Belt squat",["belt squat machine"],{"quads":1.0,"glutes":0.6},"squat","machine",3,["back","stable"],"Loads the legs with zero spine load.","Stay upright, sit straight down."],["Smith machine squat",["smith squat"],{"quads":1.0,"glutes":0.5},"squat","smith",2,["stable"],"Fixed path lets you push the legs hard.","Feet slightly forward of the bar."],["Leg press",["45 degree leg press","sled leg press","leg press machine"],{"quads":1.0,"glutes":0.5,"hamstrings":0.2},"squat","machine",1,["stable","back"],"Loads the legs heavily with little skill needed.","Lower until your hips start to curl, then press."],["Single-leg leg press",["one leg leg press"],{"quads":1.0,"glutes":0.5},"squat","machine",2,["stable","uni"],"Fixes left-right differences.","One foot centred, controlled depth."],["Goblet squat",["goblet"],{"quads":1.0,"glutes":0.5,"core":0.3},"squat","db",1,["home","joint"],"Easy squat to learn, good for depth.","Hold the dumbbell at your chest, elbows inside knees."],["Heel-elevated goblet squat",["cyclist squat","heels elevated squat"],{"quads":1.0,"glutes":0.3},"squat","db",3,["stretch","home"],"Heels up lets the knees travel and hits the quads harder.","Heels on a plate, stay upright, go deep."],["Bulgarian split squat",["bss","rear foot elevated split squat"],{"quads":1.0,"glutes":0.8,"hamstrings":0.2},"lunge","db",1,["uni","stretch"],"Brutal single-leg work for quads and glutes.","Back foot on a bench, drop straight down."],["Deficit Bulgarian split squat",["deficit bss"],{"quads":1.0,"glutes":0.9},"lunge","db",3,["uni","stretch"],"Front foot raised adds range and glute stretch.","Front foot on a plate, sink deep."],["Walking lunge",["walking lunges","lunges","lunge"],{"quads":1.0,"glutes":0.8,"hamstrings":0.2},"lunge","db",1,["uni"],"Legs and balance in one.","Long steps, back knee to the floor."],["Reverse lunge",["reverse lunges"],{"quads":0.9,"glutes":0.9},"lunge","db",1,["uni","joint"],"Easier on the knees than forward lunges.","Step back, front shin stays vertical."],["Step-up",["step ups","dumbbell step up"],{"quads":1.0,"glutes":0.8},"lunge","db",2,["uni","home"],"Single-leg strength that carries over to sport.","Drive through the top foot, don't push off the back."],["Leg extension",["leg extensions","quad extension"],{"quads":1.0},"kneeext","machine",1,["stable"],"The only move that isolates the quads fully.","Pause at the top, control the drop."],["Single-leg extension",["one leg extension"],{"quads":1.0},"kneeext","machine",2,["stable","uni"],"Fixes a weaker leg.","Full lockout each rep."],["Sissy squat",["sissy squats"],{"quads":1.0},"kneeext","bw",2,["stretch","home"],"Quad stretch under load with no machine.","Lean back, knees forward, hold something for balance."],["Reverse Nordic",["reverse nordics"],{"quads":1.0},"kneeext","bw",3,["stretch","home"],"Trains the quads long, needs no kit.","Kneel tall, lean back slowly in one line."],["Romanian deadlift",["rdl","barbell rdl","romanian deadlifts"],{"hamstrings":1.0,"glutes":0.8,"back":0.4},"hinge","bb",1,["stretch"],"Big hamstring stretch under load.","Push hips back, bar close to the legs, stop at a stretch."],["Dumbbell Romanian deadlift",["db rdl","dumbbell rdl"],{"hamstrings":1.0,"glutes":0.8,"back":0.3},"hinge","db",1,["stretch","home"],"RDL with a freer path.","Dumbbells slide down the front of the legs."],["Single-leg Romanian deadlift",["single leg rdl","one leg rdl"],{"hamstrings":1.0,"glutes":0.9,"core":0.3},"hinge","db",2,["uni","stretch"],"Each side alone plus balance work.","Square hips, back leg in line with your body."],["Stiff-leg deadlift",["stiff leg deadlift","sldl"],{"hamstrings":1.0,"glutes":0.7,"back":0.5},"hinge","bb",2,["stretch"],"Starts from the floor with straight legs for a big stretch.","Legs nearly straight, hinge from the hips."],["Deadlift",["conventional deadlift","barbell deadlift"],{"hamstrings":0.8,"glutes":0.9,"back":1.0,"quads":0.4,"forearms":0.4},"hinge","bb",1,[],"Whole posterior chain and grip, heaviest lift you'll do.","Bar over mid-foot, push the floor away."],["Sumo deadlift",["sumo"],{"glutes":1.0,"quads":0.6,"hamstrings":0.6,"back":0.7},"hinge","bb",2,[],"Wider stance, more hips and quads, more upright.","Knees out, chest up."],["Trap bar deadlift",["hex bar deadlift"],{"quads":0.7,"glutes":0.9,"hamstrings":0.6,"back":0.7},"hinge","bb",1,["back"],"Easier on the lower back, very strong position.","Stand in the middle, push through the floor."],["Deficit deadlift",["deficit deadlifts"],{"hamstrings":0.9,"glutes":0.9,"back":1.0,"quads":0.5},"hinge","bb",2,[],"Extra range builds strength off the floor.","Stand on a plate, keep the back flat."],["Good morning",["good mornings"],{"hamstrings":1.0,"glutes":0.6,"back":0.6},"hinge","bb",2,["stretch"],"Hamstrings and lower back with the bar on your back.","Soft knees, hips back, stop at a stretch."],["Back extension",["45 degree back extension","hyperextension","hyper"],{"glutes":0.8,"hamstrings":0.7,"back":0.6},"hinge","bw",1,["home"],"Posterior chain with little load on the spine.","Round slightly over the pad, squeeze glutes at the top."],["Glute-focused back extension",["glute back extension"],{"glutes":1.0,"hamstrings":0.5},"hinge","bw",3,[],"Rounding the upper back shifts work to the glutes.","Chin tucked, toes out, drive with the glutes."],["Seated leg curl",["seated hamstring curl"],{"hamstrings":1.0},"kneeflex","machine",3,["stretch","stable"],"Seated puts the hamstrings longer: better for growth than lying.","Lean forward slightly, pull all the way."],["Lying leg curl",["lying hamstring curl","prone leg curl"],{"hamstrings":1.0,"calves":0.2},"kneeflex","machine",1,["stable"],"Classic hamstring isolation.","Hips down on the pad, control the drop."],["Single-leg curl",["standing leg curl","one leg curl"],{"hamstrings":1.0},"kneeflex","machine",2,["uni","stable"],"Each side alone.","Pause at full squeeze."],["Nordic curl",["nordic","nordics","nordic hamstring curl"],{"hamstrings":1.0},"kneeflex","bw",3,["home"],"Very strong eccentric work, protects hamstrings.","Lower as slowly as you can, push back up with hands."],["Glute-ham raise",["ghr","glute ham raise"],{"hamstrings":1.0,"glutes":0.5},"kneeflex","machine",2,[],"Knee and hip work for the hamstrings together.","Body straight, curl up with the hamstrings."],["Hip thrust",["barbell hip thrust","hip thrusts"],{"glutes":1.0,"hamstrings":0.3},"hipext","bb",1,[],"Heaviest way to load the glutes directly.","Chin tucked, shins vertical at the top."],["Machine hip thrust",["hip thrust machine"],{"glutes":1.0,"hamstrings":0.3},"hipext","machine",2,["stable"],"Same as the barbell with easier setup.","Pause one second at the top."],["Glute bridge",["barbell glute bridge","bridge"],{"glutes":1.0,"hamstrings":0.3},"hipext","bb",1,["home"],"Short-range glute lockout work.","Drive through the heels, squeeze hard."],["Single-leg hip thrust",["single leg glute bridge"],{"glutes":1.0,"hamstrings":0.3},"hipext","bw",2,["uni","home"],"Each glute alone, no kit.","Hips square, full lockout."],["Cable kickback",["glute kickback","cable glute kickback"],{"glutes":1.0},"hipext","cable",1,["uni"],"Isolates each glute.","Small lean forward, kick back and slightly out."],["Cable pull-through",["pull through"],{"glutes":1.0,"hamstrings":0.6},"hinge","cable",2,["back"],"Hip hinge with no spine load.","Face away, hips back, snap forward."],["Hip abduction machine",["abductor machine","hip abduction","seated abduction"],{"glutes":1.0},"abduct","machine",1,["stable"],"Upper glute (glute medius) work.","Lean forward slightly to hit more glute."],["Cable hip abduction",["standing abduction"],{"glutes":1.0},"abduct","cable",2,["uni"],"Glute medius one side at a time.","Strap on the ankle, sweep out."],["Hip adduction machine",["adductor machine","adduction"],{"quads":0.4,"glutes":0.3},"adduct","machine",1,["stable"],"Inner thighs, helps squat strength.","Control the stretch on the way out."],["Copenhagen plank",["copenhagen"],{"core":0.6,"quads":0.3},"adduct","bw",3,["home"],"Strong adductor work, good for injury prevention.","Top leg on the bench, lift the hips."],["Standing calf raise",["calf raise","standing calf raises","machine calf raise"],{"calves":1.0},"calf","machine",1,["stretch"],"Straight knee trains the big calf muscle.","Pause at the bottom stretch, rise high."],["Seated calf raise",["seated calf"],{"calves":1.0},"calf","machine",1,["stable"],"Bent knee targets the soleus.","Pause in the stretch every rep."],["Leg press calf raise",["calf press"],{"calves":1.0},"calf","machine",1,["stable","stretch"],"Heavy calves on the leg press.","Balls of the feet on the edge, full stretch."],["Smith machine calf raise",["smith calf raise"],{"calves":1.0},"calf","smith",2,["stable"],"Standing calves without a calf machine.","Step under, stand on a plate edge."],["Single-leg calf raise",["one leg calf raise"],{"calves":1.0},"calf","db",2,["home","uni","stretch"],"Hard calf work with just a step.","Hold a dumbbell, full range on a step."],["Tibialis raise",["tib raise","tibialis raises"],{"calves":0.5},"calf","bw",3,["home"],"Trains the shin muscle, helps knees and ankles.","Back against a wall, lift your toes."],["Cable crunch",["kneeling cable crunch","rope crunch"],{"core":1.0},"coreflex","cable",1,[],"Loadable abs work you can progress.","Hips still, curl your ribs to your hips."],["Hanging leg raise",["leg raises","hanging knee raise"],{"core":1.0,"forearms":0.3},"coreflex","bw",1,[],"Hard lower abs and grip.","No swing, curl the pelvis up."],["Captain's chair leg raise",["captains chair","knee raise"],{"core":1.0},"coreflex","machine",1,["stable"],"Easier hanging raise with back support.","Knees to chest, slow down."],["Ab wheel rollout",["ab wheel","rollout"],{"core":1.0,"lats":0.3},"coreanti","bw",2,["home"],"Strong anti-extension work.","Ribs down, roll only as far as you can keep a flat back."],["Plank",["front plank"],{"core":1.0},"coreanti","bw",1,["home"],"Simple core strength.","Squeeze glutes, ribs down."],["Pallof press",["pallof"],{"core":1.0},"coreanti","cable",2,[],"Trains your core to resist twisting.","Stand side-on, press out and hold."],["Decline sit-up",["decline situps","sit ups","sit-up"],{"core":1.0},"coreflex","bw",1,["home"],"Classic abs with load.","Hold a plate, curl up."],["Machine crunch",["ab crunch machine"],{"core":1.0},"coreflex","machine",1,["stable"],"Easy to load abs.","Exhale and curl down."],["Dead bug",["deadbug"],{"core":1.0},"coreanti","bw",2,["home","joint"],"Gentle core control.","Low back stays pressed to the floor."],["Russian twist",["russian twists"],{"core":1.0},"coreflex","plate",2,["home"],"Obliques.","Turn the ribs, not just the arms."],["Side plank",["side planks"],{"core":1.0},"coreanti","bw",1,["home"],"Obliques and hip stability.","Hips high, body straight."],["Farmer's carry",["farmers walk","farmer carry"],{"forearms":1.0,"back":0.6,"core":0.6},"carry","db",2,[],"Grip, traps and core in one.","Tall posture, short quick steps."],["Suitcase carry",["suitcase"],{"core":1.0,"forearms":0.7},"carry","db",3,["uni"],"One side loaded trains the core against leaning.","Stay perfectly upright."],["Wrist curl",["wrist curls","forearm curl"],{"forearms":1.0},"forearm","db",1,["home"],"Builds the forearm flexors.","Forearms on your thighs, roll the weight up."],["Reverse wrist curl",["wrist extension"],{"forearms":1.0},"forearm","db",2,["home"],"Back of the forearm.","Palms down, light weight."],["Dead hang",["bar hang"],{"forearms":1.0,"lats":0.3},"forearm","bw",2,["home"],"Grip and shoulder health.","Relax the shoulders, hold."],["Plate pinch",["plate pinches"],{"forearms":1.0},"forearm","plate",3,["home"],"Thumb and pinch grip strength.","Pinch two plates smooth side out."],["Guillotine press",["neck press"],{"chest":1.0,"shoulders":0.5,"triceps":0.3},"hpress","bb",2,["stretch"],"Bar to the neck gives a big upper-chest stretch. Go light.","Elbows flared, very controlled, use a spotter or Smith."],["Hex press",["crush press","squeeze press"],{"chest":1.0,"triceps":0.6},"hpress","db",2,["home"],"Squeezing the dumbbells together loads the inner chest.","Press dumbbells together the whole rep."],["Machine incline press",["incline chest press machine"],{"chest":1.0,"shoulders":0.6,"triceps":0.4},"ipress","machine",2,["stable","joint"],"Stable upper chest pressing.","Seat low enough that handles line up with upper chest."],["Cable press-around",["press around"],{"chest":1.0},"fly","cable",3,["uni"],"Brings the arm across the body for a strong inner squeeze.","One arm, push across the midline."],["Plate-loaded chest press",["hammer strength chest press","iso lateral chest press"],{"chest":1.0,"triceps":0.4,"shoulders":0.3},"hpress","machine",2,["stable","uni"],"Each arm moves separately on a stable path.","Full stretch at the back."],["Behind-the-neck press",["btn press"],{"shoulders":1.0,"triceps":0.4},"vpress","bb",2,[],"Side and front delts together. Needs good shoulder mobility.","Light, smooth, only as low as is comfortable."],["Viking press",["landmine shoulder press machine"],{"shoulders":1.0,"triceps":0.5},"vpress","machine",2,["stable","joint"],"Neutral grip overhead pressing.","Press up and slightly forward."],["Single-arm landmine press",["one arm landmine press"],{"shoulders":0.9,"chest":0.5,"triceps":0.4},"vpress","plate",2,["joint","uni"],"Shoulder-friendly pressing angle.","Kneel or stand, press up and across."],["Lu raise",["lu raises"],{"shoulders":1.0,"back":0.3},"lateral","plate",2,[],"Raises past shoulder height for side delts and traps.","Thumbs up, raise to overhead with light plates."],["Y-raise",["incline y raise","cable y raise"],{"shoulders":1.0,"back":0.5},"lateral","db",3,["joint"],"Hits lower traps and side delts, good for shoulder health.","Chest on incline, raise in a Y shape."],["Behind-the-back cable lateral raise",["behind back cable lateral"],{"shoulders":1.0},"lateral","cable",3,["stretch","uni"],"Cable behind you loads the side delt in its stretch.","Handle behind your back, sweep out."],["Super ROM lateral raise",["super rom lateral","full rom lateral"],{"shoulders":1.0,"back":0.3},"lateral","db",2,[],"Full range, raises all the way overhead.","Light weight, controlled to the top."],["Prone rear delt raise",["chest supported rear delt raise"],{"shoulders":1.0,"back":0.3},"reardelt","db",2,["stable"],"Chest on a bench, no swinging.","Arms wide, lead with the pinkies."],["Cross-body cable rear delt fly",["cross cable rear delt"],{"shoulders":1.0},"reardelt","cable",3,["stretch"],"Crossed cables load the rear delts in the stretch.","Pull across and wide at shoulder height."],["Kelso shrug",["chest supported shrug"],{"back":1.0},"shrug","db",2,["stable"],"Trains the middle traps.","Chest on incline, squeeze the shoulder blades back."],["Lat prayer",["cable lat prayer"],{"lats":1.0},"pullover","cable",3,["stretch"],"Kneeling straight-arm pulldown with a big lat stretch.","Kneel, arms overhead, pull to your head."],["Half-kneeling single-arm pulldown",["kneeling one arm pulldown"],{"lats":1.0,"biceps":0.3},"vpull","cable",3,["stretch","uni"],"Long range and a line of pull that matches the lat fibres.","Pull the elbow to your hip."],["Lengthened partial lat pulldown",["lengthened partials pulldown","lpp pulldown"],{"lats":1.0,"biceps":0.3},"vpull","cable",3,["stretch"],"Reps in the stretched half of the range, an approach with good early evidence for growth.","Only pull the top half, let it stretch fully."],["Neutral-grip pulldown",["neutral grip lat pulldown","parallel grip pulldown"],{"lats":1.0,"biceps":0.5,"back":0.3},"vpull","cable",1,[],"Comfortable grip that lets you pull heavy.","Elbows down and in."],["Lat pulldown machine (plate-loaded)",["iso lateral pulldown","hammer strength pulldown"],{"lats":1.0,"biceps":0.4},"vpull","machine",2,["stable","uni"],"Each side moves on its own.","Full stretch at the top."],["Rack pull",["rack pulls","block pull"],{"back":1.0,"glutes":0.6,"hamstrings":0.4,"forearms":0.5},"hinge","bb",2,[],"Heavy top-half deadlift for traps and back.","Bar just below the knees, lock out hard."],["Yates row",["underhand barbell row"],{"back":1.0,"lats":0.7,"biceps":0.6},"hrow","bb",2,[],"More upright, underhand row that allows heavy loads.","Torso at about 70°, row to the belly."],["Helms row",["chest-supported dumbbell row standing"],{"back":1.0,"lats":0.5,"biceps":0.4},"hrow","db",3,["back","stable"],"Chest on a bench while standing, very strict.","Chest stays on the pad."],["Wide-grip seated cable row",["wide cable row"],{"back":1.0,"shoulders":0.4},"hrow","cable",2,[],"Elbows out shifts work to the upper back and rear delts.","Wide grip, pull to the chest."],["Bent-over dumbbell row",["two arm dumbbell row"],{"back":1.0,"lats":0.6,"biceps":0.4},"hrow","db",1,["home"],"Upper back with just dumbbells.","Hinge forward, pull both elbows back."],["Waiter curl",["waiter curls"],{"biceps":1.0},"curl","db",2,["home"],"Holding the plate end of a dumbbell gives a hard peak squeeze.","Cup the top of the dumbbell, curl with no wrist bend."],["Zottman curl",["zottman"],{"biceps":0.8,"forearms":0.7},"curl","db",2,["home"],"Biceps up, forearms on the way down.","Palms up to curl, turn down to lower slowly."],["Cross-body hammer curl",["pinwheel curl"],{"biceps":0.8,"forearms":0.6},"curl","db",2,["home"],"Hits the brachialis for thicker arms.","Curl across your body to the chest."],["Face-away cable curl",["behind body cable curl both arms"],{"biceps":1.0},"curl","cable",3,["stretch"],"Both arms trained in the stretched position.","Step forward so arms are behind you."],["Lying cable curl",["lying curl"],{"biceps":1.0},"curl","cable",2,["stable"],"Body flat stops cheating completely.","Lie down, curl to the forehead."],["Cable overhead curl",["double biceps cable curl","high cable curl"],{"biceps":1.0},"curl","cable",2,[],"Arms high trains the biceps peak.","Arms out at shoulder height, curl to your head."],["Katana extension",["cable cross body extension","single arm overhead cable extension"],{"triceps":1.0},"triext","cable",3,["stretch","uni"],"Cross-body overhead line gives a huge long-head stretch.","Cable low on the opposite side, extend up and out."],["Dumbbell skull crusher",["db skull crusher","db lying extension"],{"triceps":1.0},"triext","db",2,["stretch","joint"],"Easier on elbows than a straight bar.","Lower beside your head, elbows narrow."],["Incline skull crusher",["incline lying triceps extension"],{"triceps":1.0},"triext","ez",3,["stretch"],"Incline puts the long head in a longer stretch.","Bench at 30°, lower behind the head."],["Cross-body cable extension",["cross cable pushdown"],{"triceps":1.0},"triext","cable",2,["uni"],"Lateral head focus.","Pull across your body, lock out."],["Smith machine JM press",["smith jm press"],{"triceps":1.0,"chest":0.3},"triext","smith",3,["stable"],"JM press on a fixed path, easier to load safely.","Lower towards your chin, elbows forward."],["Bodyweight triceps extension",["bodyweight skull crusher"],{"triceps":1.0},"triext","bw",2,["home"],"Triceps on a bar or bench with no weights.","Body straight, lower your forehead to the bar."],["Spanish squat",["spanish squats"],{"quads":1.0},"squat","band",3,["home","joint"],"Band behind the knees keeps shins upright, kind to sore knees.","Sit back into the band, stay upright."],["Leg press (feet low)",["low feet leg press"],{"quads":1.0,"glutes":0.3},"squat","machine",3,["stable"],"Feet low on the plate makes it a quads exercise.","Feet low and narrow, deep knee bend."],["Zercher squat",["zercher"],{"quads":1.0,"glutes":0.6,"core":0.6,"back":0.4},"squat","bb",2,[],"Bar in the elbows builds a very strong upper back and core.","Bar in elbow crease, stay tall."],["Landmine squat",["landmine goblet squat"],{"quads":1.0,"glutes":0.5},"squat","plate",2,["joint"],"Easy-to-learn loaded squat.","Hold the bar end at your chest."],["Box squat",["box squats"],{"quads":0.8,"glutes":0.8,"hamstrings":0.4},"squat","bb",2,[],"Teaches sitting back and builds hip strength.","Sit on the box, stay tight, drive up."],["Curtsy lunge",["curtsy lunges"],{"glutes":1.0,"quads":0.7},"lunge","db",2,["uni","home"],"Hits the side glutes.","Step back and across."],["Front-foot elevated split squat",["ffe split squat"],{"quads":1.0,"glutes":0.8},"lunge","db",3,["uni","stretch"],"Front foot raised adds depth and stretch.","Sink until the back knee nearly touches."],["Smith machine lunge",["smith split squat"],{"quads":1.0,"glutes":0.7},"lunge","smith",2,["uni","stable"],"Balance taken out so the legs do all the work.","Upright torso, straight down."],["Hip airplane",["hip airplanes"],{"glutes":0.8,"core":0.4},"abduct","bw",2,["home","uni"],"Hip control and glute strength.","Stand on one leg, rotate the hips open and closed."],["Kas glute bridge",["kas bridge"],{"glutes":1.0},"hipext","bb",3,[],"Short range keeps all the tension on the glutes.","Only the top half, pause at lockout."],["B-stance hip thrust",["b stance hip thrust","kickstand hip thrust"],{"glutes":1.0,"hamstrings":0.3},"hipext","bb",3,["uni"],"Mostly one leg, but stable and heavy.","Back foot on toes for balance only."],["45° hip extension (glute)",["45 degree hip extension"],{"glutes":1.0,"hamstrings":0.6},"hinge","bw",2,["home"],"Strong glute work on a back extension bench.","Toes out, round slightly, squeeze at the top."],["Sliding leg curl",["slider leg curl","swiss ball leg curl"],{"hamstrings":1.0,"glutes":0.4},"kneeflex","bw",2,["home"],"Hamstrings at home with towels or a ball.","Hips up, pull heels in."],["Jefferson curl",["jefferson"],{"hamstrings":0.6,"back":0.6},"hinge","db",2,["stretch"],"Loaded spine flexion for mobility. Go very light.","Roll down one vertebra at a time."],["Single-leg hip thrust (Smith)",["smith single leg hip thrust"],{"glutes":1.0},"hipext","smith",3,["uni","stable"],"Heavy one-side glute work on a stable bar.","Pause at the top."],["Donkey calf raise",["donkey calf"],{"calves":1.0},"calf","machine",2,["stretch"],"Bent forward loads the calves in a deep stretch.","Hips hinged, full range."],["Bent-knee calf raise (Smith)",["smith seated calf raise"],{"calves":1.0},"calf","smith",2,["stable"],"Soleus work without a seated machine.","Knees bent, bar on thighs."],["Hanging knee raise",["knee raises"],{"core":1.0},"coreflex","bw",1,["home"],"Easier version of the leg raise.","Curl the knees up to the chest."],["Weighted plank",["plank with plate"],{"core":1.0},"coreanti","plate",2,["home"],"Progressive core work.","Plate on the upper back, ribs down."],["Hollow body hold",["hollow hold"],{"core":1.0},"coreanti","bw",2,["home"],"Gymnastics core strength.","Low back flat on the floor."],["Cable woodchop",["woodchopper","wood chop"],{"core":1.0},"coreflex","cable",2,[],"Obliques with rotation.","Turn from the hips and ribs, arms long."],["Dragon flag",["dragon flags"],{"core":1.0},"coreanti","bw",2,[],"Very hard anti-extension.","Body straight, lower slowly."],["Behind-the-back wrist curl",["behind back wrist curl"],{"forearms":1.0},"forearm","bb",2,[],"Lets you load the forearms heavier.","Bar behind you, curl with the fingers and wrists."],["Wrist roller",["forearm roller"],{"forearms":1.0},"forearm","plate",2,["home"],"Burns the whole forearm.","Arms out, roll up and down."],["Neck curl",["neck flexion"],{"back":0.4},"neck","plate",3,["home"],"Neck training for a stronger, thicker neck. Start very light.","Lie on a bench, plate on the forehead with a towel."],["Neck extension",["neck harness"],{"back":0.5},"neck","plate",3,["home"],"Back of the neck and upper traps.","Use a harness or plate, slow and light."]];
/* =====================================================================
   T2.13 Exercise catalogue and picker. One picker for Add exercise,
   the plan builder and Swap. Muscles come from the catalogue first.
   ===================================================================== */
const EXCAT=EXCAT_RAW.map(r=>({n:r[0],al:r[1],m:r[2],p:r[3],eq:r[4],t:r[5],tg:r[6],why:r[7],cue:r[8]}));
const EQ_NAME={bb:'Barbell',db:'Dumbbells',cable:'Cable',machine:'Machine',bw:'Bodyweight',smith:'Smith machine',ez:'EZ bar',plate:'Plates',band:'Band'};
const TIER_NAME=['','Staples','Worth trying','Science picks'];
const TAG_NAME={stretch:'Long stretch',stable:'Stable',joint:'Joint-friendly',back:'Easy on lower back',home:'Home-friendly',uni:'One side at a time'};
const GYMS=[['full','Full gym',null],['db','Dumbbells only',['db','bw','band','plate']],['home','Home',['bw','band','db']]];
function catKey(n){return String(n||'').toLowerCase().replace(/[()]/g,' ').replace(/-/g,' ').replace(/[^a-z0-9 ]+/g,'').split(/\s+/).filter(Boolean)
  .filter(w=>!['barbell','bb','the','a','of','with'].includes(w)).map(w=>w==='db'?'dumbbell':w==='tricep'?'triceps':w==='bicep'?'biceps':w.length>3&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w).sort().join(' ');}
let _CATIX=null;
function catIndex(){if(_CATIX)return _CATIX;const m=new Map();
  EXCAT.forEach(e=>{[e.n].concat(e.al).forEach(a=>{const k=catKey(a);if(k&&!m.has(k))m.set(k,e);});});return _CATIX=m;}
const _EXC=new Map();function exCat(name){if(!name)return null;let v=_EXC.get(name);if(v===undefined){v=catIndex().get(catKey(name))||null;_EXC.set(name,v);}return v;}
function catPrimary(e){return Object.entries(e.m).sort((a,b)=>b[1]-a[1])[0][0];}
/* the name you already log for this exercise, so history stays in one place */
function preferName(e){const m=memo('prefName',()=>{const c=exerciseCounts(),out=new Map();Object.keys(c).forEach(n=>{const x=exCat(n);if(x&&(!out.has(x)||c[n]>c[out.get(x)]))out.set(x,n);});return out;});return m.get(e)||e.n;}
function gymOK(e){const g=GYMS.find(x=>x[0]===(P().gym||'full'));return !g||!g[2]||g[2].includes(e.eq);}

/* which muscles a session is about */
const SESS_WORDS=[[/push|chest/,['chest','shoulders','triceps']],[/pull|back/,['back','lats','biceps']],[/leg|lower/,['quads','hamstrings','glutes','calves']],[/upper/,['chest','back','lats','shoulders','biceps','triceps']],
  [/arm/,['biceps','triceps','forearms']],[/shoulder|delt/,['shoulders']],[/glute/,['glutes','hamstrings']],[/full|total/,['chest','back','lats','quads','hamstrings','shoulders']],[/core|abs/,['core']]];
function sessMuscles(label,names){const s=new Set(),l=String(label||'').toLowerCase();SESS_WORDS.forEach(([re,ms])=>{if(re.test(l))ms.forEach(m=>s.add(m));});
  (names||[]).forEach(n=>{const m=muscleOf(n);if(m)Object.entries(m).forEach(([k,v])=>{if(v>=.75)s.add(k);});});return [...s];}
function pkSuggest(label,names,exclude){const ms=sessMuscles(label,names);if(!ms.length)return [];
  const wk=muscleSetsAt(todayStr(),7),lo=(D.plan&&D.plan.lo)||10,c=exerciseCounts(),out=[],used=new Set(exclude);
  ms.slice().sort((a,b)=>wk[a]-wk[b]).forEach(m=>{if(out.length>=5)return;let k=0;
    const why=`${muscleName(m)}: ${Math.round(wk[m])} of ${lo} sets this week`;
    const mine=Object.keys(c).filter(n=>!used.has(n)&&primaryMuscle(n)===m).sort((a,b)=>c[b]-c[a]);
    const cat=EXCAT.filter(e=>catPrimary(e)===m&&gymOK(e)&&!used.has(preferName(e))).sort((a,b)=>(a.t===2)-(b.t===2)||a.t-b.t);
    [...mine.map(n=>({name:n,e:exCat(n)})),...cat.map(e=>({name:preferName(e),e}))].forEach(x=>{if(k>=(wk[m]<lo?2:1)||out.length>=5||used.has(x.name))return;used.add(x.name);out.push(Object.assign(x,{why}));k++;});});
  return out;}
/* swap: same movement and main muscle first */
function pkDiff(a,b){if(!a||!b)return '';const n=[];['stable','back','stretch','joint','uni'].forEach(t=>{if(a.tg.includes(t)&&!b.tg.includes(t))n.push(TAG_NAME[t]);});
  return n.slice(0,2).join(' · ');}
function pkSwapList(name,exclude){const o=exCat(name),pm=o?catPrimary(o):primaryMuscle(name),c=exerciseCounts(),used=new Set(exclude.concat([name])),out=[];
  if(!pm)return out;
  const same=EXCAT.filter(e=>e!==o&&gymOK(e)&&catPrimary(e)===pm&&(!o||e.p===o.p)),near=EXCAT.filter(e=>e!==o&&gymOK(e)&&catPrimary(e)===pm&&o&&e.p!==o.p);
  const add=(e,nm)=>{nm=nm||preferName(e);if(used.has(nm))return;used.add(nm);out.push({name:nm,e,mine:c[nm]||0,why:pkDiff(e,o)});};
  same.filter(e=>c[preferName(e)]).forEach(e=>add(e));Object.keys(c).filter(n=>primaryMuscle(n)===pm&&!exCat(n)).forEach(n=>{if(!used.has(n)){used.add(n);out.push({name:n,e:null,mine:c[n],why:''});}});
  same.sort((a,b)=>a.t-b.t).forEach(e=>add(e));near.sort((a,b)=>a.t-b.t).slice(0,6).forEach(e=>add(e));return out;}

/* why you are swapping changes what comes first: other equipment if it is taken, joint-friendly moves if it hurts */
function swapWhy(){const e=D.workouts[cur]&&D.workouts[cur].exercises[PK.i],m=e&&primaryMuscle(e.name),a=m&&cur===todayStr()?weekProj():null;
  return `<div class="chiprow swy" role="radiogroup" aria-label="Why are you swapping?">${[['taken','Machine taken'],['prefer','Prefer another'],['pain','It hurts']].map(([k,l])=>`<button class="chip sm${PK.why===k?' on':''}" role="radio" aria-checked="${PK.why===k}" onclick="PK.why=PK.why==='${k}'?null:'${k}';PK.open=null;renderSheet()">${l}</button>`).join('')}</div>
    ${PK.why==='pain'?'<p class="muted small swn">Sharp pain is a reason to stop, not to push on. If it keeps coming back, see a physio or your GP. No set targets to make up here.</p>':a?`${volBar(m,a[m],null,volLo(),+D.plan.hi||20,'sets this week')}<p class="muted small swn">Any of these keeps your ${muscleName(m).toLowerCase()} sets where they are.</p>`:''}`;}
function swapOrder(L){const o=exCat(PK.from);if(PK.why==='taken'&&o)return L.slice().sort((a,b)=>((a.e&&a.e.eq===o.eq)?1:0)-((b.e&&b.e.eq===o.eq)?1:0));
  if(PK.why==='pain'){const s=x=>!x.e?0:(x.e.tg.includes('joint')?3:0)+(x.e.tg.includes('stable')?1:0)+(x.e.tg.includes('back')?1:0)-(o&&x.e.p===o.p&&x.e.eq===o.eq?2:0)-(Object.values(GEN_BAD).some(r=>r.test(x.name))?4:0);return L.slice().sort((a,b)=>s(b)-s(a)).slice(0,8);}
  return L;}
/* ---------- the picker ---------- */
let PK=null;
function pkInit(mode,o){PK=Object.assign({mode,q:'',mus:null,open:null,items:[]},o||{});}
function pkCurNames(){if(PK.mode==='plan'){const d=PL&&PL.days[PL.add];return d?d.ex.map(e=>e.name):[];}return ((D.workouts[cur]||{}).exercises||[]).map(e=>e.name);}
function pkLabel(){if(PK.mode==='plan'){const d=PL&&PL.days[PL.add];return d?d.name:'';}const w=D.workouts[cur]||{};return tLabel(w.type,w);}
function pkRow(x,i){const e=x.e,ms=musclesLine(x.name)||'',open=PK.open===i,c=exerciseCounts()[x.name]||0;
  const sub=[x.why||ms,e?EQ_NAME[e.eq]:''].filter(Boolean).join(' · ');
  return `<div class="pk-row${open?' open':''}" data-k="pk-${esc(x.name)}"><div class="pk-top"><button class="pk-main" onclick="pkPick(${i})"><b>${esc(x.name)}</b><span>${esc(sub)}</span>
      ${c||e&&e.t===3?`<span class="pk-tags">${c?`<i class="mine">Done ${c}×</i>`:''}${e&&e.t===3?'<i class="sci">Science pick</i>':''}</span>`:''}</button>
    <button class="pk-info" onclick="pkInfo(${i})" aria-expanded="${open}" aria-label="${open?'Hide':'About'} ${esc(x.name)}">${ic(open?'x':'info')}</button></div>
    ${open?pkDetail(x,i):''}</div>`;}
function pkDetail(x,i){const e=x.e||exCat(x.name),m=muscleOf(x.name)||{},f=k=>{const v=m[k]||0;return v>=.75?{c:'#FFFFFF',w:v,o:1}:v>0?{c:'#FFFFFF',w:v,o:.42}:null;};
  const mus=Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="tag"${v>=.75?' style="background:var(--papaya-soft);color:var(--papaya-hi)"':''}>${muscleName(k)}${v>=.75?'':' (helper)'}</span>`).join('');
  return `<div class="pk-det"><div class="pk-fig">${bhFigure('front',f,{cls:'pkf',sw:.6,glow:true})}${bhFigure('back',f,{cls:'pkf',sw:.6,glow:true})}</div>
    <div class="pk-txt">${mus?`<div class="factors">${mus}</div>`:''}${e?`<p><b>Why:</b> ${esc(e.why)}</p><p><b>How:</b> ${esc(e.cue)}</p><p class="muted small">${[EQ_NAME[e.eq],...e.tg.map(t=>TAG_NAME[t])].filter(Boolean).join(' · ')}${e.eq==='db'?' · weight is per dumbbell':''}</p>`:'<p class="muted small">Your own exercise.</p>'}</div>
    <button class="btn pri block" onclick="pkPick(${i})">${ic(PK.mode==='swap'?'swap':'plus')} ${PK.mode==='swap'?'Swap to this':'Add'}</button></div>`;}
function pkPick(i){const x=PK&&PK.items[i];if(!x)return;const n=x.name;
  if(PK.mode==='add'){addExercise(n);closeSheet();toast('Added',n,'good');}
  else if(PK.mode==='plan'){plAddEx(n);}
  else if(PK.mode==='swap'){const pn=PK.why==='pain',fr=PK.from,i=PK.i,o=exCat(fr);sessEdit(()=>{swapExercise(i,n);if(pn){const w=D.workouts[cur];w.hurt=[...new Set((w.hurt||[]).concat(fr))];save();}},{pain:pn,name:fr,eq:PK.why==='taken'&&o?o.eq:null});refresh();closeSheet();toast('Swapped in',n,'good');}}
function pkInfo(i){PK.open=PK.open===i?null:i;renderSheet();}
function pkMus(k){PK.mus=PK.mus===k?null:k;PK.open=null;renderSheet();}
function pkGym(){const i=GYMS.findIndex(g=>g[0]===(P().gym||'full'));setPref('gym',GYMS[(i+1)%GYMS.length][0]);renderSheet();}
function pkNew(){const v=(PK.q||'').trim().slice(0,60);if(!v)return;PK.items=[{name:v,e:null}];pkPick(0);}
function pkSearch(q){const c=exerciseCounts(),ex=new Set(pkCurNames()),words=q.toLowerCase().replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(Boolean).map(w=>w.length>3&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w),hit=s=>{const t=s.toLowerCase().replace(/-/g,' ');return words.every(w=>t.includes(w));};
  const out=[],seen=new Set();
  Object.keys(c).filter(n=>!ex.has(n)&&hit(n)).sort((a,b)=>c[b]-c[a]).forEach(n=>{seen.add(n);out.push({name:n,e:exCat(n)});});
  EXCAT.filter(e=>[e.n].concat(e.al).some(hit)).sort((a,b)=>(b.n.toLowerCase().startsWith(words[0])-a.n.toLowerCase().startsWith(words[0]))||a.t-b.t).forEach(e=>{const nm=preferName(e);if(seen.has(nm)||ex.has(nm))return;seen.add(nm);out.push({name:nm,e});});
  return out.slice(0,30);}
function sheetPick(){if(!PK)return null;const q=PK.q.trim(),ex=pkCurNames(),items=[];let html='';
  const sec=(t,list)=>{if(!list.length)return '';const s=items.length;list.forEach(x=>items.push(x));return `<div class="pk-h">${t}</div>${list.map((x,j)=>pkRow(x,s+j)).join('')}`;};
  const g=GYMS.find(x=>x[0]===(P().gym||'full'))||GYMS[0];
  if(q){const r=pkSearch(q);html=sec(r.length?'Results':'',r);
    if(!r.some(x=>x.name.toLowerCase()===q.toLowerCase()))html=`<button class="btn block pk-new" onclick="pkNew()">${ic('plus')} Add "${esc(q)}" as your own</button>`+html;}
  else if(PK.mode==='swap'){html=(PK.i!=null?swapWhy():'')+sec(PK.why==='pain'?'Kinder on the joints':`Instead of ${esc(PK.from)}`,swapOrder(pkSwapList(PK.from,ex)));}
  else{const c=exerciseCounts(),label=pkLabel();
    html+=sec(label?`Suggested for ${esc(label)}`:'Suggested',pkSuggest(label,ex,ex));
    const sug=new Set(items.map(x=>x.name));
    if(!PK.mus)html+=sec('Yours',Object.keys(c).filter(n=>!ex.includes(n)&&!sug.has(n)).sort((a,b)=>c[b]-c[a]).slice(0,6).map(n=>({name:n,e:exCat(n)})));
    html+=`<div class="pk-h">Browse by muscle</div><div class="chiprow pk-mus">${MUSCLES.map(m=>`<button class="chip${PK.mus===m.k?' on':''}" aria-pressed="${PK.mus===m.k}" onclick="pkMus('${m.k}')">${m.n}</button>`).join('')}</div>`;
    if(PK.mus){[1,2,3].forEach(t=>{html+=sec(TIER_NAME[t],EXCAT.filter(e=>e.t===t&&catPrimary(e)===PK.mus&&gymOK(e)).map(e=>({name:preferName(e),e})).filter(x=>!ex.includes(x.name)&&!sug.has(x.name)));});}}
  PK.items=items;
  const title=PK.mode==='swap'?`Swap ${esc(PK.from)}`:PK.mode==='plan'?`Add to ${esc(pkLabel()||'day')}`:'Add exercise';
  return {title,noFocus:true,back:PK.mode==='plan'?"plGo('edit')":null,
    body:`<div class="pk-search"><div class="search"><span>${ic('search')}</span><input id="pk-q" class="inp" placeholder="Search or type your own" value="${esc(PK.q)}" oninput="PK.q=this.value;PK.open=null;renderSheet()" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
      <button class="chip sm pk-gym" onclick="pkGym()" aria-label="Equipment: ${g[1]}. Tap to change">${ic('dumbbell')} ${g[1]}</button></div>
      ${PK.mode==='swap'?'<p class="muted small" style="margin:6px 2px 0">Your completed sets stay as they are.</p>':''}
      ${PK.mode==='plan'&&ex.length?`<p class="muted small" style="margin:6px 2px 0">In this day: ${ex.map(esc).join(', ')}</p>`:''}${html}`,
    foot:PK.mode==='plan'?`${plGuard()}<button class="btn pri" onclick="plGo('edit')">Done</button>`:''};}
/* ---------- keep sheets above the keyboard ---------- */
(function(){const vv=window.visualViewport;if(!vv)return;const r=document.documentElement;
  const fit=()=>{r.style.setProperty('--vvh',vv.height+'px');r.style.setProperty('--vvt',vv.offsetTop+'px');};
  vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);fit();
  document.addEventListener('focusin',e=>{const t=e.target;if(!t.matches||!t.matches('input,textarea'))return;if(!t.closest('#sheetRoot,#drawerRoot'))return;
    setTimeout(()=>{fit();if(t.closest('.pk-search'))return;try{t.scrollIntoView({block:'center',behavior:'smooth'});}catch(x){}},320);});})();

/* ==== 40-machine-settings.js ==== */
/* =====================================================================
   T2.14 Machine settings (seat, pad, pin, handles, incline) per exercise,
   and your best weight at every rep count.
   ===================================================================== */
const ES_F=[['seat','Seat','Height notch',1,1,20],['pad','Back pad','Notch',1,1,20],['pin','Pin or arm','Start position',1,1,20],['incline','Incline','Bench angle, degrees',15,0,90]];
const ES_H=['Narrow','Mid','Wide'];
function esKey(n){return String(n||'').trim().toLowerCase();}
function esGet(n){return ((D.exSet||{})[esKey(n)])||null;}
function esLine(o){if(!o)return '';const p=[];if(o.seat!=null)p.push('Seat '+o.seat);if(o.pad!=null)p.push('Pad '+o.pad);if(o.pin!=null)p.push('Pin '+o.pin);if(o.incline!=null)p.push(o.incline+'°');if(o.handles)p.push(o.handles+' handles');if(o.note)p.push(o.note);return p.join(' · ');}
function esMachine(n){const e=exCat(n);if(e)return ['machine','cable','smith'].includes(e.eq);return /machine|cable|smith|press machine|pulldown|pec deck|leg press|hack/i.test(n);}
let ES_SEEN=new Set(),ES=null;
function esHTML(e,i){const o=esGet(e.name),ln=esLine(o);
  if(ln){const k=cur+'|'+esKey(e.name),fresh=!ES_SEEN.has(k);ES_SEEN.add(k);
    return `<button class="exset${fresh?' fresh':''}" onclick="openExSet(${i})" aria-label="Machine settings: ${esc(ln)}. Tap to change">${ic('gear')}<span>${esc(ln)}</span></button>`;}
  const p=P(),no=(p.esNo||[]);if(p.esOff||no.length>=3||no.includes(esKey(e.name))||!esMachine(e.name)||!doneSets(e).length)return '';
  return `<div class="exset-ask"><span>Save your seat and pin settings? Next time you won't have to guess.</span><button class="btn sm" onclick="openExSet(${i})">Add</button><button class="iconbtn" onclick="esNo(${i})" aria-label="Not now">${ic('x')}</button></div>`;}
function esNo(i){const e=D.workouts[cur].exercises[i];if(!e)return;const p=P(),no=(p.esNo||[]).concat([esKey(e.name)]);D.prefs=Object.assign({},D.prefs||{},{esNo:no});quietSave();refresh();}
function openExSet(i){const e=D.workouts[cur]&&D.workouts[cur].exercises[i];if(!e)return;esOpen(e.name);}
function esOpen(name){ES={name,o:Object.assign({},esGet(name)||{})};const r=()=>sheetExSet();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function esStep(k,d){const f=ES_F.find(x=>x[0]===k),v=ES.o[k];if(v==null){ES.o[k]=k==='incline'?30:f[4]||1;}else{const n=v+d*f[3];if(n<f[4]){delete ES.o[k];}else ES.o[k]=Math.min(f[5],n);}renderSheet();}
function sheetExSet(){if(!ES)return null;const o=ES.o;
  return {title:'Settings',noFocus:true,body:`<p class="muted" style="margin-top:0">For <b>${esc(ES.name)}</b>. Shows above the exercise every time it comes up. Leave anything you don't use blank.</p>
    <div class="es-grid">${ES_F.map(([k,l,s])=>`<div class="es-row"><span><b>${l}</b><small>${s}</small></span><span class="es-step"><button onclick="esStep('${k}',-1)" aria-label="${l} down">${ic('minus')}</button><output class="${o[k]==null?'off':''}" aria-live="polite">${o[k]==null?'—':o[k]+(k==='incline'?'°':'')}</output><button onclick="esStep('${k}',1)" aria-label="${l} up">${ic('plus')}</button></span></div>`).join('')}
    <div class="es-row"><b>Handles</b><span class="chiprow">${ES_H.map(h=>`<button class="chip${o.handles===h?' on':''}" aria-pressed="${o.handles===h}" onclick="ES.o.handles=ES.o.handles==='${h}'?null:'${h}';renderSheet()">${h}</button>`).join('')}</span></div>
    <div class="field"><label for="es-n">Anything else</label><input id="es-n" class="inp" maxlength="40" placeholder="e.g. foot plate low, red band" value="${esc(o.note||'')}" oninput="ES.o.note=this.value"></div></div>`,
    foot:`${esGet(ES.name)?`<button class="btn" onclick="esSave(true)">Clear</button>`:''}<button class="btn pri" onclick="esSave()">${ic('check')} Save</button>`};}
function esSave(clear){if(!ES)return;if(!D.exSet||typeof D.exSet!=='object')D.exSet={};const k=esKey(ES.name),o={};
  if(!clear){Object.keys(ES.o).forEach(x=>{const v=ES.o[x];if(v!=null&&v!==''&&!(typeof v==='string'&&!v.trim()))o[x]=typeof v==='string'?v.trim().slice(0,40):v;});}
  if(Object.keys(o).length)D.exSet[k]=o;else delete D.exSet[k];ES=null;save();closeSheet();toast(clear?'Settings cleared':'Settings saved','','good');}
/* ---------- best weight at each rep count ---------- */
function repBests(name){return memo('rb:'+name,()=>{const ns=new Set(rankNames(name)),b={};
  Object.keys(D.workouts).forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped||!ns.has(e.name))return;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(!(w>0)||!(r>=1)||r>12)return;if(!b[r]||w>b[r].w||(w===b[r].w&&d<b[r].d))b[r]={w,d};});});});
  /* a heavier weight for more reps also beats fewer reps */
  for(let r=11;r>=1;r--){if(b[r+1]&&(!b[r]||b[r+1].w>b[r].w))b[r]=Object.assign({inf:true},b[r+1]);}
  return b;});}
function repBestsHTML(name){const b=repBests(name),ks=Object.keys(b).map(Number).filter(r=>!b[r].inf).sort((a,x)=>a-x);if(!ks.length)return '';
  return `<div class="lab" style="margin:16px 0 2px">Best at each rep count</div><div class="rp-grid">${ks.map(r=>`<div class="rp-c"><span>${r} ${r===1?'rep':'reps'}</span><b>${kg(b[r].w)} ${U()}</b><i>${nice(b[r].d).a}${b[r].d.slice(0,4)!==todayStr().slice(0,4)?' '+b[r].d.slice(2,4):''}</i></div>`).join('')}</div>`;}
function esBtn(name){const ln=esLine(esGet(name));return `<button class="exset" style="margin-top:10px" onclick="esOpen(${esc(JSON.stringify(name))})">${ic('gear')}<span>${ln?esc(ln):'Add seat, pin or incline settings'}</span></button>`;}

/* ==== 41-calculator.js ==== */
/* =====================================================================
   T2.15 Bodyweight lifts show added weight, and a 1RM / % calculator.
   ===================================================================== */
function isBW(name){const e=exCat(name);if(e)return e.eq==='bw';return /pull ?-?ups?|chin ?-?ups?|\bdips?\b|push ?-?ups?|muscle ?-?ups?/i.test(String(name));}
function roundLoad(v){const st=isLb()?5/2.20462:2.5;return Math.round(v/st)*st;}
function pctHTML(max){if(!(max>0))return '';const ps=[95,90,85,80,75,70,65,60];
  return `<div class="pct">${ps.map(p=>`<div><b>${kg(roundLoad(max*p/100))}</b><span>${p}%</span></div>`).join('')}</div>`;}
function workingHTML(name){const b=liftBest(name);if(!b||!(b.est>0)||isBW(name))return '';
  return `<div class="lab" style="margin:16px 0 2px">Your max is about ${kg(Math.round(b.est))} ${U()}</div><p class="muted small" style="margin:0">Estimated from ${kg(b.w)} × ${b.r}. Working weights by percentage:</p>${pctHTML(b.est)}`;}
let CALC={w:'',r:''};
function openCalc(){const r=()=>sheetCalc();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function calcSet(k,v){CALC[k]=v;const o=document.getElementById('calcOut');if(o)o.innerHTML=calcOut();}
function calcOut(){const w=parseFloat(String(CALC.w).replace(',','.')),r=parseInt(CALC.r,10);if(!(w>0)||!(r>=1))return '<p class="muted">Enter a weight and the reps you did.</p>';
  if(r>12)return '<p class="muted">Use a set of 12 reps or fewer. Past that the estimate gets unreliable.</p>';
  const kgW=isLb()?w/2.20462:w,m=r===1?kgW:e1rm(kgW,r);
  return `<div class="calc-big"><b>${kg(Math.round(m*10)/10)}</b><span>${U()} estimated 1-rep max</span></div>${pctHTML(m)}<p class="muted small" style="margin-top:10px">Rounded to the nearest ${isLb()?'5 lb':'2.5 kg'}. An estimate, not a test: real maxes vary by a few per cent.</p>`;}
function sheetCalc(){return {title:'1RM calculator',noFocus:true,body:`<div class="calc-in"><div class="field"><label for="cw">Weight (${U()})</label><input id="cw" class="inp" inputmode="decimal" value="${esc(CALC.w)}" oninput="calcSet('w',this.value)"></div>
  <div class="field"><label for="cr">Reps</label><input id="cr" class="inp" inputmode="numeric" value="${esc(CALC.r)}" oninput="calcSet('r',this.value)"></div></div><div id="calcOut">${calcOut()}</div>`};}

/* ==== 42-rival.js ==== */
/* =====================================================================
   T2.16 Rival: keep one mate's challenge and see the gap on your PB cards.
   ===================================================================== */
function rvGap(name){const R=D.rival;if(!R||!Array.isArray(R.l))return null;const k=chKey(name),t=R.l.find(x=>x.k===k);if(!t)return null;const b=liftBest(name);if(!b)return null;
  return {who:R.name||'Rival',them:t.e,me:Math.round(b.est),d:Math.round(b.est)-t.e};}
function rvSave(){if(!CHAL)return;D.rival={name:CHAL.name||'Rival',l:CHAL.l,at:todayStr()};save();toast(`${CHAL.name||'Rival'} is your rival`,'Their numbers show on your PB cards','good');renderSheet();}
function rvDrop(){const n=D.rival&&D.rival.name;delete D.rival;save();toast('Rival removed',n||'');renderSheet();refresh();}
function rvTag(name){const g=rvGap(name);if(!g)return '';
  const t=g.d>=0?`${g.d===0?'Level with':'Ahead of'} ${esc(g.who)}${g.d>0?' by '+kg(g.d)+' '+U():''}`:`${esc(g.who)} ${kg(g.them)} · ${kg(-g.d)} ${U()} to beat`;
  return `<div class="hf-rival${g.d>=0?' ahead':''}">${ic('target')}${t}</div>`;}
function rvBtn(){const same=D.rival&&D.rival.name===(CHAL.name||'Rival')&&JSON.stringify(D.rival.l)===JSON.stringify(CHAL.l);
  return same?`<button class="btn" onclick="rvDrop()">Stop the rivalry</button>`:`<button class="btn" onclick="rvSave()">${ic('target')} Make ${esc(CHAL.name||'them')} my rival</button>`;}
function rvCard(){return D.rival?`<div class="rv-card">${ic('target')}<b>Your rival: ${esc(D.rival.name)}</b><button class="btn sm" onclick="CHAL={name:D.rival.name,l:D.rival.l};renderSheet()">See the gap</button></div>`:'';}

/* ==== 43-max-out.js ==== */
/* =====================================================================
   T2.17 Max-out day: pick a lift and a target, warm up step by step,
   then attempts with the bar drawn for you. Saved into today's session.
   ===================================================================== */
let MO=null;
function moLifts(){const c=exerciseCounts();return Object.keys(c).filter(n=>{const e=exCat(n);return (e?['bb','db','smith','machine'].includes(e.eq):isBarbell(n))&&liftBest(n);}).sort((a,b)=>c[b]-c[a]).slice(0,12);}
function moTarget(name,n){const b=liftBest(name);if(!b)return null;const goal=b.est+(isLb()?2.27:2.5);let w=n===1?goal:goal/(1+n/30);return roundLoad(w);}
function openMaxOut(name){const L=moLifts();MO={step:'setup',name:name&&L.includes(name)?name:(name||L[0]||null),n:1,t:null,plan:[],k:0,log:[]};if(MO.name)MO.t=moTarget(MO.name,1);
  const r=()=>sheetMO();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function moPick(n){MO.name=n;MO.t=moTarget(n,MO.n);renderSheet();}
function moN(n){MO.n=n;MO.t=moTarget(MO.name,n);renderSheet();}
function moT(d){MO.t=Math.max(2.5,Math.round((MO.t+d*(isLb()?2.27:2.5))*100)/100);renderSheet();}
function moBuild(){const T=MO.t,bar=isBarbell(MO.name)?20:0,steps=[];
  const ramp=MO.n===1?[[.5,5],[.7,3],[.8,2],[.9,1]]:MO.n===3?[[.5,5],[.7,3],[.85,1]]:[[.5,5],[.7,3],[.85,1]];
  if(bar&&T*0.5>bar+10)steps.push({w:bar,r:10,kind:'warm'});
  ramp.forEach(([p,r])=>{const w=roundLoad(T*p);if(w>0&&!steps.some(s=>s.w===w))steps.push({w,r,kind:'warm'});});
  if(MO.n===1){const op=roundLoad(T*.95);if(op<T)steps.push({w:op,r:1,kind:'att',label:'Opener'});}
  steps.push({w:T,r:MO.n,kind:'att',label:'Target',target:true});return steps;}
function moStart(){if(!MO||!MO.name||!(MO.t>0))return;MO.plan=moBuild();MO.k=0;MO.log=[];MO.step='run';
  let w=D.workouts[cur];if(!w||!isTrainingType(w.type)){w=D.workouts[cur]={type:'free',label:'Max-out day',note:'',exercises:[],start:Date.now()};}
  if(!w.start)w.start=Date.now();w.maxout={lift:MO.name,n:MO.n,t:MO.t};
  let i=w.exercises.findIndex(e=>e.name===MO.name&&!e.skipped);if(i<0){w.exercises.push({name:MO.name,warmup:null,sets:[],skipped:false,reason:''});i=w.exercises.length-1;}
  MO.i=i;save();renderSheet();}
function moLog(made){const s=MO.plan[MO.k],e=D.workouts[cur].exercises[MO.i];if(!s||!e)return;
  if(s.kind==='warm'){if(!e.warmup&&MO.k===0)e.warmup={reps:s.r,weight:s.w};else e.sets.push({reps:s.r,weight:s.w,mo:'warm'});}
  else e.sets.push(made?{reps:s.r,weight:s.w,mo:'att'}:{reps:'',weight:s.w,mo:'miss',skip:true});
  MO.log.push({w:s.w,r:s.r,kind:s.kind,made});
  if(s.kind==='att'&&made&&s.target){MO.step='won';save();try{burst();}catch(x){}try{checkLevelUp(MO.name,s.w,s.r);}catch(x){}renderSheet();return;}
  if(s.kind==='att'&&!made){MO.step='missed';save();renderSheet();return;}
  MO.k++;save();try{startRest(s.kind==='warm'?(MO.k>=MO.plan.length-2?150:90):240,'Next: '+kg(MO.plan[MO.k].w)+' '+U(),MO.name);}catch(x){}renderSheet();}
function moAgain(d){const T=roundLoad(MO.t+d*(isLb()?2.27:2.5));MO.t=T;MO.plan=MO.plan.slice(0,MO.k+1).concat([{w:T,r:MO.n,kind:'att',label:d>0?'Third attempt':'Next attempt',target:true}]);MO.k++;MO.step='run';
  try{startRest(240,'Next: '+kg(T)+' '+U(),MO.name);}catch(x){}renderSheet();}
function moDone(){const won=MO&&MO.log.some(l=>l.kind==='att'&&l.made);MO=null;closeSheet();refresh();toast(won?'Max-out saved':'Session saved','In today\'s session. Add more work or finish it.',won?'good':'');}
function moLogHTML(){return MO.log.length?`<div class="mo-log">${MO.log.map(l=>`<div><span>${l.kind==='warm'?'Warm-up':l.made?'Attempt':'Missed'}</span><b>${kg(l.w)} ${U()} × ${l.r}</b></div>`).join('')}</div>`:'';}
function sheetMO(){if(!MO)return null;const nm=MO.name;
  if(MO.step==='setup'){const L=moLifts();
    if(!L.length)return {title:'Max-out day',body:'<p class="muted">Log a few sessions of a barbell or dumbbell lift first. Your target is built from your best sets.</p>'};
    const b=liftBest(nm);
    return {title:'Max-out day',noFocus:true,body:`<p class="muted" style="margin-top:0">Pick a lift and a target. The app builds your warm-ups, then you go for it.</p>
      <div class="lab" style="margin:12px 0 6px">Lift</div><div class="chiprow">${L.map(n=>`<button class="chip${n===nm?' on':''}" aria-pressed="${n===nm}" onclick='moPick(${esc(JSON.stringify(n))})'>${esc(n)}</button>`).join('')}</div>
      <div class="lab" style="margin:16px 0 6px">Test</div><div class="seg2" role="group" aria-label="Rep max">${[1,3,5].map(n=>`<button class="${MO.n===n?'on':''}" onclick="moN(${n})">${n} rep${n>1?'s':''}</button>`).join('')}</div>
      <div class="lab" style="margin:16px 0 2px">Target</div>
      <div class="es-step" style="justify-content:space-between"><button onclick="moT(-1)" aria-label="Lighter">${ic('minus')}</button><output style="font-size:40px;font-weight:900;flex:1">${kg(MO.t)} <small style="font-size:16px;color:var(--tx2)">${U()} × ${MO.n}</small></output><button onclick="moT(1)" aria-label="Heavier">${ic('plus')}</button></div>
      <p class="muted small">Your best now: about ${kg(Math.round(b.est))} ${U()} for 1. Use a spotter or safety arms for heavy attempts.</p>`,
      foot:`<button class="btn pri block" onclick="moStart()">${ic('play')} Start warm-ups</button>`};}
  const total=MO.plan.length,s=MO.plan[MO.k];
  const dots=`<div class="mo-steps" aria-hidden="true">${MO.plan.map((p,j)=>`<i class="${j<MO.k?'d':j===MO.k?'n':p.kind==='att'?'a':''}"></i>`).join('')}</div>`;
  if(MO.step==='won'){const l=MO.log[MO.log.length-1];
    return {title:'New max',noFocus:true,body:`${dots}<div style="text-align:center"><div class="mo-k">${esc(nm)}</div><div class="mo-w">${kg(l.w)}<small>${U()}</small></div><div class="mo-r">× ${l.r} · you hit it</div><div class="mo-bar">${loadVisual(nm,l.w,{w:300,h:100,anim:true})}</div></div>${moLogHTML()}`,
      foot:`<button class="btn" onclick="moDone()">Finish</button>${MO.n===1?`<button class="btn pri" onclick="moAgain(1)">Try ${kg(roundLoad(MO.t+(isLb()?2.27:2.5)))}</button>`:''}`};}
  if(MO.step==='missed'){return {title:'Not this time',noFocus:true,body:`${dots}<p style="font-size:17px;margin-top:0">That counts for nothing against you. Strength isn't lost on a miss.</p>${moLogHTML()}`,
    foot:`<button class="btn" onclick="moDone()">Call it there</button><button class="btn pri" onclick="moAgain(-1)">Try ${kg(roundLoad(MO.t-(isLb()?2.27:2.5)))}</button>`};}
  const att=s.kind==='att';
  return {title:att?(s.label||'Attempt'):'Warm-up',noFocus:true,body:`${dots}<div style="text-align:center"><div class="mo-k">${esc(nm)} · ${att?(s.label||'Attempt'):'Warm-up '+(MO.k+1)+' of '+MO.plan.filter(p=>p.kind==='warm').length}</div>
    <div class="mo-w">${kg(s.w)}<small>${U()}</small></div><div class="mo-r">× ${s.r} ${s.r===1?'rep':'reps'}</div><div class="mo-bar">${loadVisual(nm,s.w,{w:300,h:100})}</div></div>${moLogHTML()}`,
    foot:att?`<div class="mo-acts" style="width:100%"><button class="btn" onclick="moLog(false)">Missed</button><button class="btn mo-made" onclick="moLog(true)">${ic('check')} Made it</button></div>`:`<button class="btn pri block" style="min-height:64px;font-size:18px" onclick="moLog(true)">${ic('check')} Done</button>`};}
/* ways in: the Train tab, a PB, and a rank that is nearly there */
function moEntry(){return moLifts().length?`<button class="mo-entry" onclick="openMaxOut()">${ic('trophy')}<span style="flex:1"><b>Max-out day</b><span>Test a 1, 3 or 5 rep max with warm-ups built for you</span></span>${ic('right','chev')}</button>`:'';}
function moTestBtn(name){return moLifts().includes(name)?`<button class="btn block mo-test" onclick='openMaxOut(${esc(JSON.stringify(name))})'>${ic('trophy')} Test your max</button>`:'';}
function moRankBtn(r){return r.next&&moLifts().includes(r.name)&&r.next.kg<=Math.max(2.5,r.e1rm*.025)?`<button class="btn sm mo-test" onclick='openMaxOut(${esc(JSON.stringify(r.name))})'>${ic('trophy')} ${kg(r.next.kg)} ${U()} to ${esc(r.next.label)}. Test it?</button>`:'';}

/* ==== 44-plan-maker.js ==== */
/* =====================================================================
   Make a plan for me: a few quick questions, a suggested plan built from
   the catalogue, then use it, edit it or build your own.
   What the rules rest on:
   - about 10 hard sets a muscle a week for growth, everything twice a week (ACSM position stand, 2026)
   - more sets help, each one a little less; helpers count half (Pelland et al., Sports Medicine 2026)
   - past about 11 sets for a muscle in one session, little extra (Remmert et al., 2025)
   - strength likes heavy sets and practising the lift often (ACSM 2026; Pelland 2026)
   - size likes sets taken close to failure, strength less so (Robinson et al., 2024)
   - 2-3 exercises a muscle, 7-12 reps, muscles twice a week is what physique competitors do (Frontiers 2025)
   ===================================================================== */
let GEN=null;
const GEN_Q=['days','mins','goal','freq','per','focus','equip','level'];
/* days a week, then how often each muscle comes round */
const GEN_SPLIT={
  2:{1:[['Upper','UA'],['Lower','LA']],2:[['Full body A','FA'],['Full body B','FB']]},
  3:{1:[['Push','PU'],['Pull','PL'],['Legs','LG']],2:[['Upper','UA'],['Lower','LA'],['Full body','FC']],3:[['Full body A','FA'],['Full body B','FB'],['Full body C','FC']]},
  4:{1:[['Chest and triceps','CT'],['Back and biceps','BB'],['Legs','LG'],['Shoulders and arms','SA']],2:[['Upper A','UA'],['Lower A','LA'],['Upper B','UB'],['Lower B','LB']],3:[['Full body A','FA'],['Upper','UB'],['Lower','LB'],['Full body B','FC']]},
  5:{1:[['Chest','CH'],['Back','BK'],['Legs','LG'],['Shoulders','SH'],['Arms','AR']],2:[['Upper','UA'],['Lower','LA'],['Push','PU2'],['Pull','PL2'],['Legs','LB']],3:[['Upper A','UA'],['Lower A','LA'],['Full body','FC'],['Upper B','UB'],['Lower B','LB']]},
  6:{2:[['Push A','PU'],['Pull A','PL'],['Legs A','LG'],['Push B','PU2'],['Pull B','PL2'],['Legs B','LB']],3:[['Upper A','UA'],['Lower A','LA'],['Upper B','UB'],['Lower B','LB'],['Upper C','UC'],['Lower C','LG']]}};
function genFreq(a){const o=GEN_SPLIT[a.days]||GEN_SPLIT[4],want=+a.freq||(a.days===3&&a.level==='new'?3:2);return o[want]?want:Object.keys(o).map(Number).sort((x,y)=>Math.abs(x-want)-Math.abs(y-want))[0];}
const GEN_SLOTS={
  PU:[['hpress','chest',1],['ipress','chest'],['vpress','shoulders'],['lateral','shoulders'],['triext','triceps'],['fly','chest']],
  PU2:[['ipress','chest',1],['hpress','chest'],['lateral','shoulders'],['vpress','shoulders'],['triext','triceps','stretch'],['dip','chest']],
  PL:[['hrow','back',1],['vpull','lats'],['hrow','lats'],['reardelt','shoulders'],['curl','biceps'],['curl','biceps','hammer']],
  PL2:[['vpull','lats',1],['hrow','back','stable'],['pullover','lats'],['reardelt','shoulders'],['curl','biceps','stretch'],['shrug','back']],
  LG:[['squat','quads',1],['hinge','hamstrings'],['squat','quads','stable'],['kneeflex','hamstrings'],['calf','calves'],['coreflex','core']],
  LB:[['hinge','hamstrings',1],['lunge','quads'],['kneeext','quads'],['kneeflex','hamstrings'],['hipext','glutes'],['calf','calves']],
  UA:[['hpress','chest',1],['hrow','back'],['vpress','shoulders'],['vpull','lats'],['lateral','shoulders'],['curl','biceps'],['triext','triceps']],
  UB:[['ipress','chest',1],['vpull','lats'],['hrow','back','stable'],['fly','chest'],['reardelt','shoulders'],['curl','biceps','stretch'],['triext','triceps','stretch']],
  LA:[['squat','quads',1],['hinge','hamstrings'],['kneeflex','hamstrings'],['calf','calves'],['coreanti','core']],
  UC:[['vpress','shoulders',1],['hpress','chest','stretch'],['hrow','back'],['vpull','lats','uni'],['lateral','shoulders'],['curl','biceps','hammer'],['triext','triceps']],
  CT:[['hpress','chest',1],['ipress','chest'],['fly','chest'],['dip','chest'],['triext','triceps','stretch'],['triext','triceps']],
  BB:[['hrow','back',1],['vpull','lats'],['hrow','back','stable'],['pullover','lats'],['curl','biceps','stretch'],['curl','biceps','hammer']],
  SA:[['vpress','shoulders',1],['lateral','shoulders'],['reardelt','shoulders'],['curl','biceps'],['triext','triceps'],['curl','biceps','hammer'],['triext','triceps','stretch']],
  CH:[['hpress','chest',1],['ipress','chest'],['fly','chest'],['dip','chest']],
  BK:[['hrow','back',1],['vpull','lats'],['hrow','lats','uni'],['pullover','lats'],['reardelt','shoulders'],['shrug','back']],
  SH:[['vpress','shoulders',1],['lateral','shoulders'],['reardelt','shoulders'],['lateral','shoulders','stretch'],['coreflex','core']],
  AR:[['curl','biceps',1],['triext','triceps',1],['curl','biceps','hammer'],['triext','triceps','stretch'],['forearm','forearms']],
  FC:[['ipress','chest',1],['squat','quads','stable'],['vpull','lats'],['kneeflex','hamstrings'],['hrow','back'],['lateral','shoulders'],['triext','triceps','stretch'],['curl','biceps','stretch']],
  FA:[['squat','quads',1],['hpress','chest'],['hrow','back'],['hinge','hamstrings'],['lateral','shoulders'],['curl','biceps']],
  FB:[['hinge','hamstrings',1],['ipress','chest'],['vpull','lats'],['lunge','quads'],['triext','triceps'],['calf','calves']]};
const GEN_FOCUS=[['arms','Arms',['biceps','triceps']],['shoulders','Shoulders',['shoulders']],['chest','Chest',['chest']],['back','Back',['back','lats']],['glutes','Glutes',['glutes']],['legs','Legs',['quads','hamstrings']]];
const GEN_ISO={biceps:'curl',triceps:'triext',shoulders:'lateral',chest:'fly',back:'hrow',lats:'vpull',glutes:'hipext',quads:'kneeext',hamstrings:'kneeflex'};
function genOpen(){GEN={k:0,a:{days:Math.min(6,Math.max(2,+P().weeklyTarget||4)),mins:60,goal:'both',focus:[],equip:P().gym||'full',level:'mid',avoid:[],freq:0,per:0}};if(!PL)PL=plFresh(null,true);PL.step='gen';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function genSet(k,v){if(k==='focus'||k==='avoid'){const a=GEN.a[k],i=a.indexOf(v);if(i>-1)a.splice(i,1);else{if(k==='focus'&&a.length>=2)a.shift();a.push(v);}renderSheet();return;}GEN.a[k]=v;if(k!=='level'){GEN.k++;}renderSheet();}
function genNext(){if(GEN.k<GEN_Q.length-1)GEN.k++;else{GEN.res=genBuild(GEN.a);GEN.k=GEN_Q.length;}renderSheet();}
function genBack(){if(GEN.k>0){GEN.k--;renderSheet();}else{GEN=null;plGo(PL.days.length?'edit':'start');}}
const GEN_BAD={back:/deadlift(?!.*trap)|good morning|pendlay|barbell row|yates|jefferson|rack pull|zercher|stiff|kroc|t-bar row$/i,shoulders:/behind-the-neck|guillotine|upright row|\bdips\b|weighted dips|bench dips|lu raise|super rom/i,knees:/sissy|reverse nordic|deficit|pendulum|spanish/i};
/* held for time or not worth a slot in a made plan */
const GEN_NOT=/plank|\bhold\b|dead hang|carry|tibialis|hip airplane|neck/i;
function genPick(slot,a,used,seen){if(slot[2]===1&&slot[0]==='ipress'&&a.goal==='strength')slot=['hpress','chest',1];const [p,m,flag]=slot,gym=GYMS.find(g=>g[0]===a.equip)||GYMS[0],c=exerciseCounts();
  const ok=e=>e.p===p&&(!m||catPrimary(e)===m||(p==='hinge'&&flag===1&&a.goal==='strength'))&&!GEN_NOT.test(e.n)&&(!gym[2]||gym[2].includes(e.eq))&&!a.avoid.some(k=>GEN_BAD[k]&&GEN_BAD[k].test(e.n))&&!used.has(e.n);
  const L=EXCAT.filter(ok);if(!L.length)return null;
  const sc=e=>{let s=0;if(e.t===1)s+=a.level==='new'?6:3;if(e.t===3)s+=a.level==='new'?-4:a.level==='adv'?3:2;if(e.t===2)s+=a.level==='adv'?1:-3;
    if(slot[2]===1&&a.goal==='strength'&&['bb'].includes(e.eq)&&e.t===1)s+=6;if(slot[2]===1&&a.goal==='strength'&&a.level!=='new'&&/^(Bench press|Back squat|Deadlift|Overhead press)$/.test(e.n))s+=5;if(slot[2]===1&&a.goal==='both'&&a.level!=='new'&&e.eq==='bb'&&e.t===1)s+=2;if(slot[2]===1&&['bb','db'].includes(e.eq))s+=a.goal==='size'?1:3;if(a.level==='new'&&e.tg.includes('stable'))s+=2;
    if(flag&&flag!==1&&(e.tg.includes(flag)||e.n.toLowerCase().includes(flag)))s+=4;if(a.avoid.length&&(e.tg.includes('joint')||e.tg.includes('back')))s+=2;
    if(c[preferName(e)])s+=3;if(e.tg.includes('stretch'))s+=1;if(seen&&seen.get(e.n)&&!(a.goal==='strength'&&slot[2]===1))s-=4*seen.get(e.n);if(flag==='hammer'||!/hammer|reverse/i.test(e.n));else s-=2;return s;};
  return L.sort((x,y)=>sc(y)-sc(x))[0];}
const GEN_BIG=new Set(['hpress','ipress','vpress','hrow','vpull','squat','hinge','lunge','dip']);
function genReps(a,x){if(x.main&&(!x.e||x.e.eq!=='bb'))return {strength:[5,8],size:[8,12],both:[6,10]}[a.goal];const k=x.main?0:GEN_BIG.has(x.p)?1:2;return {strength:[[3,6],[5,8],[8,12]],size:[[6,10],[8,12],[10,15]],both:[[4,8],[8,12],[10,15]]}[a.goal][k];}
const GEN_MORE={chest:['hpress','ipress','fly','dip'],back:['hrow','shrug'],lats:['vpull','pullover','hrow'],shoulders:['lateral','vpress','reardelt'],quads:['squat','kneeext','lunge'],hamstrings:['hinge','kneeflex'],glutes:['hipext','abduct'],biceps:['curl'],triceps:['triext'],calves:['calf'],core:['coreflex','coreanti']};
const GEN_BIGM=['chest','back','lats','shoulders','quads','hamstrings'],GEN_KEEP=['biceps','triceps','calves'];
function genLo(a){return {new:8,mid:10,adv:12}[a.level];}
/* minutes a set takes with its rest: heavy work rests longer */
function genPace(a){return {strength:3.2,both:2.9,size:2.6}[a.goal];}
function genCap(a){return Math.max(8,Math.min(26,Math.round((a.mins-5)/genPace(a))));}
/* pick the exercises, then hand out sets to whichever muscle is furthest from its weekly target */
function genBuild(a){const fq=genFreq(a),split=(GEN_SPLIT[a.days]||GEN_SPLIT[4])[fq],cap=genCap(a),focusM=new Set(a.focus.flatMap(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,,[]])[2])),seen=new Map(),lo=genLo(a),notes=[];
  const FITS={PU:['chest','shoulders','triceps'],PU2:['chest','shoulders','triceps'],CT:['chest','triceps'],CH:['chest'],PL:['back','lats','biceps','shoulders'],PL2:['back','lats','biceps','shoulders'],BB:['back','lats','biceps'],BK:['back','lats','shoulders'],SA:['shoulders','biceps','triceps'],SH:['shoulders'],AR:['biceps','triceps'],
    LG:['quads','hamstrings','glutes','calves'],LB:['quads','hamstrings','glutes','calves'],LA:['quads','hamstrings','glutes','calves'],UA:['chest','back','lats','shoulders','biceps','triceps'],UB:['chest','back','lats','shoulders','biceps','triceps'],UC:['chest','back','lats','shoulders','biceps','triceps'],FA:null,FB:null,FC:null};
  const days=split.map(([name,code])=>{const used=new Set(),ex=[],fits=FITS[code];
    const put=(slot,o)=>{const e=genPick(slot,a,used,seen);if(!e)return null;used.add(e.n);const x=Object.assign({name:preferName(e),n:e.n,e,p:e.p,m:catPrimary(e),main:slot[2]===1,sets:slot[2]===1?3:2},o);ex.push(x);return x;};
    (GEN_SLOTS[code]||[]).forEach((slot,i)=>put(slot,{rank:i}));
    focusM.forEach(m=>{if(fits&&!fits.includes(m))return;if(ex.some(x=>x.m===m)||!GEN_ISO[m])return;put([GEN_ISO[m],m],{fx:true,rank:2});});
    /* how many exercises a muscle gets each time, if they said */
    const n=+a.per?Math.max(+a.per,fits&&fits.length===1?2:1):0,cnt=m=>ex.filter(x=>x.m===m).length;
    if(n){[...new Set(ex.map(x=>x.m))].forEach(m=>{while(cnt(m)>n){const k=ex.map((x,i)=>i).reverse().find(i=>ex[i].m===m&&!ex[i].main);if(k==null)break;ex.splice(k,1);}});
      const want=[...new Set(ex.map(x=>x.m))].filter(m=>GEN_BIGM.includes(m)||(focusM.has(m)&&n>1)).sort((x,y)=>focusM.has(y)-focusM.has(x));
      for(let q=2;q<=n;q++)want.forEach(m=>{if(cnt(m)>=q||(ex.length+1)*2>cap||ex.length>=(a.mins>60?9:8))return;for(const pt of GEN_MORE[m]||[]){if(ex.some(x=>x.m===m&&x.p===pt)&&(GEN_MORE[m].length>1))continue;if(put([pt,m],{rank:10+q}))break;}});
      const short=want.filter(m=>cnt(m)<n);if(short.length&&!notes.length)notes.push(`There isn't time for ${n} exercises on everything at ${a.mins} minutes, so some muscles get fewer.`);}
    /* too long: drop extras, last in first out, but keep one for each small muscle if there is room */
    while(ex.length*2+ex.filter(x=>x.main).length>cap&&ex.length>3){const L=ex.map((x,i)=>({x,i})).filter(o=>!o.x.main&&!o.x.fx),dup=L.filter(o=>cnt(o.x.m)>1),pool=dup.length?dup:L;if(!pool.length)break;pool.sort((p,q)=>q.x.rank-p.x.rank);ex.splice(pool[0].i,1);}
    ex.sort((p,q)=>(q.main?1:0)-(p.main?1:0));
    ex.forEach(x=>seen.set(x.n,(seen.get(x.n)||0)+1));
    return {id:'p'+uid(),name,ex};});
  const target=m=>(GEN_BIGM.includes(m)?lo+2:GEN_KEEP.includes(m)?lo:lo*.6)+(focusM.has(m)?4:0),tot=d=>d.ex.reduce((t,x)=>t+x.sets,0),inDay=(d,m)=>{const t={};d.ex.forEach(x=>addVol(t,x.name,x.sets));return t[m]||0;};
  if(a.goal!=='size')days.forEach(d=>d.ex.forEach(x=>{if(x.main&&tot(d)<cap)x.sets=4;}));
  for(let g=0;g<200;g++){const v=planVol(days,a.days);let best=null;
    days.forEach(d=>{if(tot(d)>=cap)return;d.ex.forEach(x=>{const top=focusM.has(x.m)||x.main?4:a.level==='new'?3:4;if(x.sets>=top||inDay(d,x.m)>=SESSION_CAP)return;const need=(target(x.m)-(v[x.m]||0))/target(x.m)*(GEN_BIGM.includes(x.m)||focusM.has(x.m)?1:.7)-(x.sets-2)*.04-(cap-tot(d)<3&&!focusM.has(x.m)?.02:0);if(need>0&&(!best||need>best.need))best={x,need};});});
    if(!best)break;best.x.sets++;}
  const out=days.map(d=>({id:d.id,name:d.name,ex:d.ex.map(x=>{const [rl,rh]=genReps(a,x);return {name:x.name,sets:x.sets,lo:rl,hi:rh};})}));
  return {days:out,fq,why:genWhy(a,out,fq).concat(notes)};}
/* one line on why this exercise is here */
function exWhy(name,main){const e=exCat(name);if(!e)return main?'Your main lift. First, while you are fresh.':'';return (main?'Main lift, first while you are fresh. ':'')+e.why;}
function genWhy(a,days,fq){const names=days.map(d=>d.name.replace(/ [ABC]$/,'')),kind=[...new Set(names)].join(', ').toLowerCase();
  const lines=[`${a.days} days: ${kind}. Each main muscle comes round about ${fq===1?'once':fq===2?'twice':'three times'} a week.`];
  if(a.freq&&a.freq!==fq)lines.push(`You asked for ${a.freq===1?'once':a.freq+' times'}, but ${a.days} days fits ${fq===1?'once':fq===2?'twice':'three times'} best.`);
  else if(fq===1&&a.days>2)lines.push('Once a week can work if the sets add up, but twice makes them easier to fit and recover from.');
  if(a.goal==='strength')lines.push('Main lifts get 4 heavy sets of 3–6. Heavy practice matters more here than going to failure.');else if(a.goal==='size')lines.push('Mostly 8–15 reps. Finish sets with about 0–3 reps left in you.');else lines.push('A heavy main lift first (4–8 reps), then 8–15 with about 0–3 reps left in you.');
  if(a.focus.length)lines.push(`Extra sets for ${a.focus.map(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,f])[1].toLowerCase()).join(' and ')}.`);
  if(a.avoid.length)lines.push(`Left out moves that load your ${a.avoid.map(x=>x==='back'?'lower back':x).join(' and ')} heavily.`);
  const v=planVol(days,a.days),lo=genLo(a),sh=GEN_BIGM.filter(m=>(v[m]||0)<lo-1);
  if(sh.length)lines.push(`${sh.slice(0,3).map(muscleName).join(', ')} ${sh.length===1?'lands':'land'} under ${lo} sets because of the time. Still enough to progress on; longer sessions or another day would close it.`);
  return lines;}
/* results: open a lift for its reason and three swaps */
function genTap(k){GEN.op=GEN.op===k?null:k;renderSheet();}
function genSwap(d,i,n){const e=GEN.res.days[d].ex[i];e.name=n;GEN.op=null;renderSheet();}
function genEx(e,d,i){const k=d+'-'+i,op=GEN.op===k,all=GEN.res.days[d].ex.map(x=>x.name);
  return `<div class="gx${op?' op':''}" data-k="gx-${k}"><button class="gx-t" onclick="genTap('${k}')" aria-expanded="${op}"><span><b>${esc(e.name)}</b><em>${esc(exWhy(e.name,i===0))}</em></span><strong>${setsTxt(e)}</strong></button>
    ${op?`<div class="gx-s"><span class="muted small">Swap for</span><div class="chiprow">${genAlts(e.name,all).map(n=>`<button class="chip sm" onclick="genSwap(${d},${i},${esc(JSON.stringify(n))})">${esc(n)}</button>`).join('')||'<span class="muted small">Nothing close with your equipment.</span>'}</div></div>`:''}</div>`;}
function genAlts(name,all){const g=GYMS.find(x=>x[0]===GEN.a.equip)||GYMS[0],o=exCat(name);if(!o)return [];const m=catPrimary(o);
  return EXCAT.filter(e=>e!==o&&catPrimary(e)===m&&(!g[2]||g[2].includes(e.eq))&&!all.includes(preferName(e))&&!GEN.a.avoid.some(k=>GEN_BAD[k]&&GEN_BAD[k].test(e.n))).sort((x,y)=>((y.p===o.p)-(x.p===o.p))||((x.t===2)-(y.t===2))||x.t-y.t).slice(0,4).map(preferName);}
const GEN_SRC=['ACSM position stand on resistance training, 2026: about 10 sets a muscle a week for size, heavy sets of 2–3 per exercise for strength, everything twice a week.','Pelland and others, Sports Medicine, 2026: more weekly sets help, each one a little less. Strength also gains from training a lift more often.','Remmert and others, 2025: past about 11 sets for a muscle in one session, extra sets add little.','Robinson and others, 2024: size gains improve as sets end closer to failure. Strength gains barely change.','Survey of competitive physique athletes, Frontiers, 2025: most split their training and hit each muscle twice a week.'];
function genUse(edit){const r=GEN&&GEN.res;if(!r)return;PL.days=JSON.parse(JSON.stringify(r.days));PL.lo=genLo(GEN.a);PL.hi=GEN.a.level==='new'?16:20;PL.dirty=true;
  setPref('gym',GEN.a.equip);PL.wk=GEN.a.days;PL.vg=null;if(!PL.name)PL.name=planAuto(r.days);GEN=null;
  if(edit){plGo('edit');return;}plSave();}
function sheetGen(){const a=GEN.a,k=GEN.k,dots=`<div class="gen-dots" aria-hidden="true">${GEN_Q.map((q,j)=>`<i class="${j<=k?'d':''}"></i>`).join('')}</div>`;
  const ch=(key,opts,two)=>`<div class="gen-ch${two?' two':''}">${opts.map(([v,l,s])=>{const on=Array.isArray(a[key])?a[key].includes(v):a[key]===v;return `<button class="${on?'on':''}" aria-pressed="${on}" onclick='genSet("${key}",${JSON.stringify(v)})'><b>${l}</b>${s?`<span>${s}</span>`:''}</button>`;}).join('')}</div>`;
  if(k>=GEN_Q.length&&GEN.res){const r=GEN.res,lo=genLo(a);
    return {title:'Suggested plan',noFocus:true,back:'GEN.k=GEN_Q.length-1;GEN.res=null;GEN.op=null;renderSheet()',body:`<p class="gen-why">${r.why.map((l,i)=>i===0?`<b>${esc(l)}</b>`:esc(l)).join(' ')}</p>
      <p class="muted small">Tap any exercise to swap it.</p>
      ${r.days.map((d,i)=>`<div class="gen-day" style="--c:${PLAN_COLS[i%PLAN_COLS.length]}"><h3>${esc(d.name)}<span>${plural(d.ex.reduce((t,e)=>t+e.sets,0),'set')} · about ${Math.round((d.ex.reduce((t,e)=>t+e.sets,0)*genPace(a)+5)/5)*5} min</span></h3>${d.ex.map((e,j)=>genEx(e,i,j)).join('')}</div>`).join('')}
      <div class="lab" style="margin:4px 0 2px">Sets per muscle each week</div>${volTable(r.days,a.days,lo,20)}
      <button class="btn ghost block" style="margin-top:14px" onclick="GEN.src=!GEN.src;renderSheet()" aria-expanded="${!!GEN.src}">${ic('info')} Where these numbers come from</button>
      ${GEN.src?`<ul class="gen-src">${GEN_SRC.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
      <button class="btn ghost block" style="margin-top:6px" onclick="GEN=null;plGo('start')">Build my own instead</button>`,
      foot:`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%"><button class="btn" onclick="genUse(true)">${ic('edit')} Edit it</button><button class="btn pri" onclick="genUse(false)">${ic('check')} Use it</button></div>`};}
  const Q={days:['How many days a week can you train?',ch('days',[[2,'2 days'],[3,'3 days'],[4,'4 days'],[5,'5 days'],[6,'6 days']],true)],
    mins:['How long is a session?',ch('mins',[[30,'30 min'],[45,'45 min'],[60,'60 min'],[75,'75 min or more']],true)],
    goal:['What are you training for?',ch('goal',[['size','Size','Build muscle'],['strength','Strength','Lift heavier'],['both','Both','Bigger and stronger']])],
    freq:['How often do you want to hit each muscle?',ch('freq',[[0,'Not sure, pick for me','Usually twice, which suits most people'],[1,'Once a week','A big day for each muscle'],[2,'Twice a week','Same work, split over two days'],[3,'Three times a week','Shorter hits, more practice on the lifts']])],
    per:['How many exercises per muscle each time?',ch('per',[[0,'Not sure, pick for me','Fits your time and your weekly target'],[1,'One','Quick, more sets on each'],[2,'Two','A press and a fly, for example'],[3,'Three','More angles, longer sessions']])],
    focus:['Anything you want to bring up?',`<p class="muted small" style="margin-top:-8px">Pick up to two, or none.</p>`+ch('focus',GEN_FOCUS.map(([v,l])=>[v,l]),true)],
    equip:['What do you train with?',ch('equip',[['full','Full gym','Barbells, machines, cables'],['db','Dumbbells only','Dumbbells and a bench'],['home','Home','Bodyweight, bands, a few dumbbells']])],
    level:['How long have you been lifting?',ch('level',[['new','Under a year'],['mid','1 to 3 years'],['adv','Over 3 years']])+`<div class="lab" style="margin:18px 0 6px">Anything to go easy on?</div>`+ch('avoid',[['back','Lower back'],['shoulders','Shoulders'],['knees','Knees']],true)]};
  const q=Q[GEN_Q[k]],multi=['focus','level'].includes(GEN_Q[k]);
  return {title:'Make a plan for me',noFocus:true,back:'genBack()',body:`${dots}<div class="gen-q">${q[0]}</div>${q[1]}`,foot:multi?`<button class="btn pri block" onclick="genNext()">${k===GEN_Q.length-1?ic('spark')+' Build my plan':'Next'}</button>`:''};}
function genEntry(){return `<button class="gen-make" onclick="genOpen()">${ic('spark')}<span style="flex:1"><b>Make one for me</b><span>A few quick questions, a plan built around you</span></span>${ic('right','chev')}</button>`;}

/* ==== 45-pr-wall.js ==== */
/* =====================================================================
   T2.19 PR wall, fixing wrong PRs, and a typo check on old sets.
   A wrong set can be edited, kept but not counted, or deleted.
   ===================================================================== */
function allPRs(){return memo('allPRs',()=>{const out=[];Object.keys(exerciseCounts()).forEach(n=>{const t=prTimeline(n);Object.keys(t).forEach(d=>{const p=t[d];out.push(Object.assign({},p,{name:n,d}));});});
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.e1-a.e1);});}
/* find the actual set behind a PR */
function findSet(d,name,w,r){const W=D.workouts[d];if(!W)return null;for(let i=0;i<(W.exercises||[]).length;i++){const e=W.exercises[i];if(e.name!==name||e.skipped)continue;
  for(let j=0;j<(e.sets||[]).length;j++){const s=e.sets[j];if(isDone(s)&&+s.weight===+w&&+s.reps===+r)return {d,i,j,e,s};}}return null;}
/* sets far beyond everything else you've done on that lift */
function typoSets(){return memo('typos',()=>{const by={};Object.keys(D.workouts).filter(d=>DATE_RE.test(d)).forEach(d=>{(D.workouts[d].exercises||[]).forEach((e,i)=>{if(e.skipped)return;(e.sets||[]).forEach((s,j)=>{
    if(!isDone(s)||s.checked||s.xpr||!(+s.weight>0))return;(by[e.name]=by[e.name]||[]).push({d,i,j,name:e.name,w:+s.weight,r:+s.reps,e1:e1rm(+s.weight,+s.reps)});});});});
  const out=[];Object.keys(by).forEach(n=>{const L=by[n],days=[...new Set(L.map(x=>x.d))];if(days.length<4)return;
    const tops=days.map(d=>Math.max(...L.filter(x=>x.d===d).map(x=>x.w))).sort((a,b)=>a-b),med=tops[Math.floor(tops.length/2)];
    L.forEach(x=>{const others=L.filter(y=>y.d!==x.d),bestE=Math.max(...others.map(y=>y.e1));if(x.w>med*1.6&&x.e1>bestE*1.3)out.push(Object.assign({usual:med},x));});});
  return out.sort((a,b)=>b.w/b.usual-a.w/a.usual);});}
let PRW={f:'all'},PRF=null;
function openPRWall(){PRW={f:'all'};const r=()=>sheetPRWall();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function prwF(f){PRW.f=f;renderSheet();}
const PLATE_MS=[[60,'1-plate'],[100,'2-plate'],[140,'3-plate'],[180,'4-plate'],[220,'5-plate']];
function sheetPRWall(){const all=allPRs(),y=todayStr().slice(0,4),thisY=all.filter(p=>p.d.slice(0,4)===y).length,byM={};all.forEach(p=>{const k=p.d.slice(0,7);byM[k]=(byM[k]||0)+1;});
  const bm=Object.keys(byM).sort((a,b)=>byM[b]-byM[a])[0],lifts=[...new Set(all.map(p=>p.name))].slice(0,10);
  let L=all;if(PRW.f==='heavy')L=all.filter(p=>p.type==='heavy');else if(PRW.f==='reps')L=all.filter(p=>p.type!=='heavy');else if(PRW.f!=='all')L=all.filter(p=>p.name===PRW.f);
  /* milestones: count from the oldest */
  const chron=all.slice().reverse(),ms={},seenPl={};chron.forEach((p,k)=>{const n=k+1;if([10,25,50,100,150,200,300,500].includes(n))(ms[p.d+'|'+p.name]=ms[p.d+'|'+p.name]||[]).push(`Your ${n}${n%10===1&&n!==11?'st':'th'} PR`);
    if(p.type==='heavy'&&isBarbell(p.name)){PLATE_MS.forEach(([kgv,lab])=>{const key=rankKey(p.name)||p.name;if(p.weight>=kgv&&p.prev<kgv&&!seenPl[key+kgv]){seenPl[key+kgv]=1;(ms[p.d+'|'+p.name]=ms[p.d+'|'+p.name]||[]).push(`First ${lab} ${p.name.toLowerCase()}`);}});}});
  const T=typoSets();
  const typo=T.length?`<div class="prw-typo" role="note"><h4>${T.length===1?'1 set looks like a typo':T.length+' sets look like typos'}</h4>${T.slice(0,5).map((x,k)=>`<div class="tr"><span><b>${esc(x.name)}</b> ${kg(x.w)} ${U()} × ${x.r}<i>${nice(x.d).a} ${x.d.slice(0,4)} · your usual top set is about ${kg(x.usual)} ${U()}</i></span>
      <button class="btn sm" onclick="prFixOpen(${esc(JSON.stringify({d:x.d,name:x.name,w:x.w,r:x.r}))})">Fix</button><button class="btn sm" onclick="typoOK(${k})">It's right</button></div>`).join('')}</div>`:'';
  return {title:'PR wall',noFocus:true,body:`${typo}<div class="prw-head"><div><b>${all.length}</b><span>PRs ever</span></div><div><b>${thisY}</b><span>this year</span></div><div><b>${bm?MON[+bm.slice(5,7)-1]:'–'}</b><span>${bm?'best month ('+byM[bm]+')':'best month'}</span></div></div>
    <div class="chiprow prw-f">${[['all','All'],['heavy','Heaviest'],['reps','Reps and max']].concat(lifts.map(n=>[n,n])).map(([k,l])=>`<button class="chip${PRW.f===k?' on':''}" aria-pressed="${PRW.f===k}" onclick='prwF(${esc(JSON.stringify(k))})'>${esc(l)}</button>`).join('')}</div>
    ${L.length?L.slice(0,150).map(p=>{const m=ms[p.d+'|'+p.name],gain=p.type==='heavy'&&p.prev>0?'+'+kg(Math.round((p.weight-p.prev)*100)/100)+' '+U():p.type==='reps'?'+'+(p.reps-p.prevReps)+' reps':p.prevE1>0?'+'+kg(Math.round((p.e1-p.prevE1)*10)/10)+' max':'';
      return `${m&&PRW.f==='all'?m.map(t=>`<div class="prw-ms">${ic('trophy')}<b>${esc(t)}</b>${p.type==='heavy'&&isBarbell(p.name)?`<span class="pdots">${plateDots(p.weight)}</span>`:''}</div>`).join(''):''}
      <button class="prw-row" onclick="prFixOpen(${esc(JSON.stringify({d:p.d,name:p.name,w:p.weight,r:p.reps,gain}))})"><span><b>${esc(p.name)}</b><span class="s" style="display:block">${PR_SHORT[p.type]} · ${nice(p.d).a} ${p.d.slice(0,4)}</span></span><span><span class="w" style="display:block">${kg(p.weight)} ${U()} × ${p.reps}</span>${gain?`<span class="g" style="display:block">${gain}</span>`:''}</span></button>`;}).join(''):'<p class="mquiet">No PRs here yet. They start counting from your second session of a lift.</p>'}${xprHTML()}`};}
function xprList(){const out=[];Object.keys(D.workouts).forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{(e.sets||[]).forEach(s=>{if(s.xpr)out.push({d,name:e.name,w:+s.weight,r:+s.reps});});});});return out.sort((a,b)=>a.d<b.d?1:-1);}
function xprHTML(){const L=xprList();if(!L.length)return '';return `<div class="lab" style="margin:20px 0 4px">Not counted (${L.length})</div>${L.map((x,k)=>`<div class="prw-row" style="cursor:default"><span><b>${esc(x.name)}</b><span class="s" style="display:block">${nice(x.d).a} ${x.d.slice(0,4)}</span></span><span style="display:flex;align-items:center;gap:8px"><span class="w">${kg(x.w)} × ${x.r}</span><button class="btn sm" onclick="xprBack(${k})">Count it</button></span></div>`).join('')}`;}
function xprBack(k){const x=xprList()[k];if(!x)return;const W=D.workouts[x.d];(W.exercises||[]).forEach(e=>{if(e.name!==x.name)return;(e.sets||[]).forEach(s=>{if(s.xpr&&+s.weight===x.w&&+s.reps===x.r){delete s.xpr;delete s.unsure;s.checked=true;}});});prRecalc();save();renderSheet();}
function typoOK(k){const x=typoSets()[k];if(!x)return;const W=D.workouts[x.d],s=W&&W.exercises[x.i]&&W.exercises[x.i].sets[x.j];if(s){s.checked=true;save();}renderSheet();}
/* ---------- fixing one PR ---------- */
function prFixOpen(o){PRF=Object.assign({mode:null},o);const f=findSet(o.d,o.name,o.w,o.r);PRF.ok=!!f;PRF.ew=String(kg(o.w)).replace(/,/g,'');PRF.er=String(o.r);
  const r=()=>sheetPRFix();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetPRFix(){const o=PRF;if(!o)return null;const back=SH&&SH.render===sheetPRWall?null:null;
  if(o.mode==='edit')return {title:'Edit the set',noFocus:true,back:"PRF.mode=null;renderSheet()",body:`<p class="muted" style="margin-top:0">${esc(o.name)} · ${nice(o.d).a} ${o.d.slice(0,4)}</p>
    <div class="prf-in"><div class="field"><label for="pfw">Weight (${U()})</label><input id="pfw" class="inp" inputmode="decimal" value="${esc(o.ew)}" oninput="PRF.ew=this.value"></div><div class="field"><label for="pfr">Reps</label><input id="pfr" class="inp" inputmode="numeric" value="${esc(o.er)}" oninput="PRF.er=this.value"></div></div>`,
    foot:`<button class="btn pri block" onclick="prFixSave()">${ic('check')} Save</button>`};
  return {title:'This PR',noFocus:true,back:'openPRWall()',body:`<div class="muted">${esc(o.name)} · ${nice(o.d).a} ${o.d.slice(0,4)}</div><div class="prf-big">${kg(o.w)} ${U()} × ${o.r}</div>${o.gain?`<div style="color:#7FDC9C;font-weight:700">${esc(o.gain)} on the old best</div>`:''}
    <div class="list" style="margin-top:14px"><button class="li" style="--c:var(--blue)" onclick="openDay('${o.d}');closeSheet(true)"><span class="qi">${ic('calendar')}</span><span class="lt"><b>Open that day</b></span></button></div>
    <div class="lab" style="margin:18px 0 6px">Not right?</div>
    ${o.ok?`<div class="list"><button class="li" style="--c:var(--tx2)" onclick="PRF.mode='edit';renderSheet()"><span class="qi">${ic('edit')}</span><span class="lt"><b>Edit the set</b><span>Fix a typo in the weight or reps</span></span></button>
      <button class="li" style="--c:var(--yellow)" onclick="prExclude()"><span class="qi">${ic('eyeoff')}</span><span class="lt"><b>Not a real PR</b><span>Keeps the set, stops it counting for PRs, ranks and your max</span></span></button>
      <button class="li hold" style="--c:var(--red)" data-hold="prDelete()" aria-label="Hold to delete the set"><span class="qi">${ic('trash')}</span><span class="lt"><b>Hold to delete the set</b><span>Removes it from that day</span></span></button></div>`:'<p class="muted small">This set has changed since, so there is nothing to fix here.</p>'}`};}
function prRecalc(){_MEMO.clear&&_MEMO.clear();DATA_V++;}
function prFixSave(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f){toast('Not saved','That set has changed.','bad');return;}
  let w=parseFloat(String(o.ew).replace(',','.')),r=parseInt(o.er,10);if(!(w>=0)||!(r>=1)){toast('Check the numbers','Weight and reps need to be numbers.','bad');return;}
  if(isLb())w=Math.round(w/2.20462*100)/100;snapUndo('Set');f.s.weight=w;f.s.reps=r;f.s.checked=true;delete f.s.unsure;delete f.s.xpr;prRecalc();save();toast('Set fixed',`${o.name}: ${kg(w)} ${U()} × ${r}`,'good');openPRWall();}
function prExclude(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f)return;(D.workouts[o.d].exercises||[]).forEach(e=>{if(e.name!==o.name)return;(e.sets||[]).forEach(s=>{if(isDone(s)&&+s.weight===+o.w&&+s.reps===+o.r){s.unsure=true;s.xpr=true;}});});prRecalc();save();toast('No longer counts as a PR',`${o.name} ${kg(o.w)} × ${o.r}. Bring it back at the bottom of the PR wall.`);openPRWall();}
function prDelete(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f)return;snapUndo('Set');f.e.sets.splice(f.j,1);prRecalc();save();if(findSet(o.d,o.name,o.w,o.r))toast('Set deleted',`Another ${kg(o.w)} × ${o.r} that day still counts`);openPRWall();}
function prwBtn(){const n=typoSets().length;return `<button class="prw-btn" onclick="openPRWall()">${ic('trophy')} PR wall${n?' ·  check '+n:''}</button>`;}
function prFixBtn(v){return `<button class="btn ghost block" style="margin-top:8px" onclick='prFixOpen(${esc(JSON.stringify({d:v.d,name:v.name,w:v.w,r:v.reps||0}))})'>Not right? Fix this PR</button>`;}

/* ==== 46-done-by.js ==== */
/* =====================================================================
   T2.20 Done by: how long the session has left at your own pace,
   and a way out when you're running late.
   ===================================================================== */
function paceMin(){return memo('pace',()=>{const ds=Object.keys(D.workouts).filter(d=>d<todayStr()&&sessionHasWork(d)).sort().slice(-12),v=[];
  ds.forEach(d=>{const w=D.workouts[d];if(!w.start||!w.end)return;const n=w.exercises.reduce((a,e)=>a+(e.skipped?0:doneSets(e).length),0);const m=(w.end-w.start)/60000;if(n>=4&&m>8&&m<240)v.push(m/n);});
  if(v.length<2)return 2.6;v.sort((a,b)=>a-b);return Math.max(1.5,Math.min(5,v[Math.floor(v.length/2)]));});}
function usualMins(){return memo('usualMins',()=>{const ds=Object.keys(D.workouts).filter(d=>d<todayStr()&&sessionHasWork(d)).sort().slice(-12),v=[];
  ds.forEach(d=>{const w=D.workouts[d];if(w.start&&w.end){const m=(w.end-w.start)/60000;if(m>8&&m<240)v.push(m);}});if(v.length<3)return null;v.sort((a,b)=>a-b);return v[Math.floor(v.length/2)];});}
function hhmm(ms){const t=new Date(ms),h=t.getHours(),m=t.getMinutes();return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');}
function etaInfo(){const w=D.workouts[cur];if(!w||!isTrainingType(w.type)||w.end||cur!==todayStr())return null;
  const left=w.exercises.reduce((a,e)=>a+(e.skipped?0:e.sets.filter(s=>!isDone(s)&&!s.skip).length+(e.warmup&&!isDone(e.warmup)?0:0)),0),p=paceMin();
  const now=Date.now(),start=w.start||now,el=(now-start)/60000,rem=left*p;return {left,rem,el,doneBy:now+rem*60000,total:el+rem};}
function etaHTML(){const x=etaInfo();if(!x)return '';if(!x.left)return `<div class="eta">All sets logged · <b>finish when ready</b></div>`;
  return `<div class="eta">About <b>${Math.max(1,Math.round(x.rem))} min</b> left · done by <b>${hhmm(x.doneBy)}</b></div>`;}
function lateHTML(){const x=etaInfo(),u=usualMins();if(!x||!x.left||!u||x.el<u+10)return '';const w=D.workouts[cur];
  const cand=w.exercises.map((e,i)=>({e,i})).filter(o=>!o.e.skipped&&!doneSets(o.e).length);if(!cand.length)return '';
  const last=cand[cand.length-1],cut=last.e.sets.length*paceMin(),by=hhmm(x.doneBy-cut*60000);
  return `<div class="late" role="note"><p><b>Running ${Math.round(x.el-u)} min over your usual.</b> Want to finish sooner?</p><div class="row">
    <button class="btn sm" onclick="sk(${last.i},true);toast('Dropped for today',${esc(JSON.stringify(last.e.name))})">Drop ${esc(last.e.name)} · done by ${by}</button>${!w.short&&cand.length>1?'<button class="btn sm" onclick="rebuildSession(true)">Switch to short version</button>':''}</div></div>`;}
/* keep the clock honest while a session runs */
setInterval(()=>{if(document.hidden||tab!=='train')return;const el=document.querySelector('.eta');if(!el)return;const n=etaHTML();if(n){const t=document.createElement('div');t.innerHTML=n;if(t.firstChild&&t.firstChild.innerHTML!==el.innerHTML)el.innerHTML=t.firstChild.innerHTML;}},30000);

/* ==== 47-look.js ==== */
/* =====================================================================
   T2.21 Look: pick an accent and a background. Data colours (PR purple,
   plan-day plates, good and bad) never change, so meaning stays clear.
   ===================================================================== */
const LOOK_ACC=[['white','White','#F4F4F2'],['red','Red','#E0384B'],['blue','Blue','#3C82E8'],['yellow','Yellow','#F2C230'],['green','Green','#2FB457'],['purple','Purple','#A45CFF'],['orange','Orange','#FF8A4C']];
function lookApply(){const p=P(),b=document.body;if(!b)return;const a=p.acc&&p.acc!=='white'?p.acc:null;if(a)b.setAttribute('data-acc',a);else b.removeAttribute('data-acc');
  if(p.bgk==='black')b.setAttribute('data-bg','black');else b.removeAttribute('data-bg');
  const m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',p.bgk==='black'?'#000000':'#0D0D0E');
  document.querySelectorAll('.hasind').forEach(c=>{c.classList.remove('hasind');c._indLook=null;});try{syncInd();}catch(e){}}
function lookSet(k,v){D.prefs=Object.assign({},D.prefs||{},{[k]:v});save();lookApply();renderDrawer();}
function lookPage(){const p=P(),acc=p.acc||'white',bg=p.bgk||'dark';
  return drGroup('Accent',`<div class="dr-pad"><div class="look-sw" role="radiogroup" aria-label="Accent colour">${LOOK_ACC.map(([v,l,c])=>`<button role="radio" aria-checked="${acc===v}" aria-label="${l}" class="${acc===v?'on':''}" style="--c:${c}" onclick="lookSet('acc','${v}')"></button>`).join('')}</div>
      <div class="look-prev" aria-hidden="true"><div class="row"><span class="btn pri" style="flex:1;pointer-events:none">${ic('play')} Start</span><span class="tgl on" style="pointer-events:none"></span></div><div class="bar"><i></i></div><div class="chiprow"><span class="chip on">Selected</span><span class="chip">Other</span></div></div></div>`,
      'Buttons, switches, tabs and progress bars take this colour. PRs stay purple and your plan days keep their plate colours.')+
    drGroup('Background',`<div class="dr-pad"><div class="look-bg" role="radiogroup" aria-label="Background">${[['dark','Dark','Current'],['black','True black','Saves battery on OLED iPhones']].map(([v,l,s])=>`<button role="radio" aria-checked="${bg===v}" class="${bg===v?'on':''}" style="background:${v==='black'?'#000':'#0D0D0E'}" onclick="lookSet('bgk','${v}')">${l}<span>${s}</span></button>`).join('')}</div></div>`);}

/* ==== 48-micro.js ==== */
/* ===== T2.7 micro-interactions ===== */
(function(){
  const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- stretchy tab indicator ---------- */
  const IND=new Map();
  const GROUPS='.tin,.seg,.seg2,.seg3';
  function gkey(c){
    const where=c.closest('#sheetRoot')?'s':c.closest('#drawerRoot')?'d':c.classList.contains('tin')?'t':'v';
    return where+'|'+c.className.replace(/\b(hasind|ind-[a-z]|noanim)\b/g,'').trim()+'|'+[...c.children].map(b=>(b.textContent||'').trim()).join('|');
  }
  function look(c,on){
    const a=getComputedStyle(on,'::after'),s=getComputedStyle(on);
    const ah=parseFloat(a.height)||0;
    if(a.content&&a.content!=='none'&&ah>0&&ah<6){
      const bw=on.getBoundingClientRect().width||1,al=parseFloat(a.left)||0,ar=parseFloat(a.right);
      const aw=parseFloat(a.width)||(bw-al-(isNaN(ar)?al:ar));
      return {u:1,bg:a.backgroundColor,h:ah,inL:al/bw,inR:(bw-al-aw)/bw,rad:a.borderRadius};
    }
    const bg=s.backgroundColor,sh=s.boxShadow;
    if((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&(!sh||sh==='none'))return null;
    return {u:0,bg,sh,rad:s.borderRadius};
  }
  function place(c,p){c.style.setProperty('--il',p.l+'px');c.style.setProperty('--ir',p.r+'px');c.style.setProperty('--it',p.t+'px');c.style.setProperty('--ih',p.h+'px');}
  function syncGroup(c){
    const on=c.querySelector(':scope>button.on');
    if(!on){c.classList.remove('hasind');return;}
    let L=c._indLook;
    if(!L||!c.classList.contains('hasind')){
      c.classList.remove('hasind','ind-r','ind-l');
      L=look(c,on);c._indLook=L;
      if(!L)return;
      c.style.setProperty('--ibg',L.bg);c.style.setProperty('--ish',L.sh||'none');c.style.setProperty('--irad',L.rad||'0');
    }
    const cr=c.getBoundingClientRect(),br=on.getBoundingClientRect();
    if(!br.width)return;
    let l=br.left-cr.left-c.clientLeft+c.scrollLeft,w=br.width,t=br.top-cr.top-c.clientTop,h=br.height;
    if(L.u){l+=w*L.inL;w=w*(1-L.inL-L.inR);t=t+br.height-L.h+1;h=L.h;}
    const p={l:Math.round(l*10)/10,r:Math.round((c.clientWidth-(l+w))*10)/10,t:Math.round(t*10)/10,h:Math.round(h*10)/10};
    const k=gkey(c),prev=IND.get(k);IND.set(k,p);
    const had=c.classList.contains('hasind');
    const cur={l:parseFloat(c.style.getPropertyValue('--il')),r:parseFloat(c.style.getPropertyValue('--ir'))};
    if(had&&cur.l===p.l&&cur.r===p.r)return;
    if(!prev||RM||(prev.l===p.l&&prev.r===p.r)){
      c.classList.add('noanim','hasind');place(c,p);void c.offsetWidth;c.classList.remove('noanim');return;
    }
    if(!had){c.classList.add('noanim','hasind');place(c,prev);void c.offsetWidth;c.classList.remove('noanim');}
    c.classList.remove('ind-r','ind-l');c.classList.add(p.l>prev.l?'ind-r':'ind-l');
    place(c,p);
  }
  function syncInd(){document.querySelectorAll(GROUPS).forEach(c=>{try{syncGroup(c);}catch(e){}});}

  /* ---------- squish toggle: keep the slide even when a screen re-draws the switch ---------- */
  let TG=null;
  const tsel=el=>el.closest('.tgl,.dk-sw');
  const tid=el=>el.getAttribute('aria-label')||el.getAttribute('onclick')||'';
  document.addEventListener('click',e=>{const t=tsel(e.target);if(t)TG={node:t,id:tid(t),cls:t.classList.contains('tgl')?'tgl':'dk-sw',was:t.classList.contains('on'),at:performance.now()};},true);
  function replayToggle(){
    if(!TG||RM)return;if(performance.now()-TG.at>800){TG=null;return;}
    if(TG.node.isConnected)return;
    const el=[...document.querySelectorAll('.'+TG.cls)].find(x=>tid(x)===TG.id);
    if(!el)return;const now=el.classList.contains('on');if(now===TG.was){TG=null;return;}
    el.classList.add('noanim');el.classList.toggle('on',TG.was);void el.offsetWidth;el.classList.remove('noanim');el.classList.toggle('on',now);
    TG=null;
  }

  function after(){replayToggle();syncInd();}
  ['renderView','refresh','renderSheet','renderTabs','renderDrawer','closeSheet'].forEach(n=>{
    const f=window[n];if(typeof f!=='function')return;
    window[n]=function(){const r=f.apply(this,arguments);try{after();}catch(e){}return r;};
  });
  let rz=0;addEventListener('resize',()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{document.querySelectorAll('.hasind').forEach(c=>c.classList.add('noanim'));IND.clear();syncInd();requestAnimationFrame(()=>document.querySelectorAll('.hasind').forEach(c=>c.classList.remove('noanim')));});});
  /* a tab group can also change by a click that only flips classes */
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest(GROUPS))requestAnimationFrame(syncInd);});
  if(document.readyState!=='loading')setTimeout(syncInd,0);else addEventListener('DOMContentLoaded',()=>setTimeout(syncInd,0));
  window.syncInd=syncInd;

  /* ---------- hold to confirm ---------- */
  const HOLD_MS=900,DRAIN_MS=300;
  let H=null;
  function setP(b,p){b.style.setProperty('--hp',p.toFixed(4));}
  function run(b){const code=b.getAttribute('data-hold');if(!code)return;try{(new Function(code)).call(b);}catch(e){console.error(e);}}
  function start(b){
    if(H)return;
    b.classList.add('held');
    const p0=parseFloat(b.style.getPropertyValue('--hp'))||0;
    const t0=performance.now()-p0*HOLD_MS;
    H={b,raf:0,done:false};
    const step=t=>{if(!H||H.b!==b)return;const p=Math.min(1,(t-t0)/HOLD_MS);setP(b,p);
      if(p>=1){H.done=true;b.classList.remove('held');const bb=b;H=null;setTimeout(()=>{setP(bb,0);run(bb);},60);return;}
      H.raf=requestAnimationFrame(step);};
    H.raf=requestAnimationFrame(step);
  }
  function release(){
    if(!H)return;const b=H.b;cancelAnimationFrame(H.raf);H=null;b.classList.remove('held');
    const p0=parseFloat(b.style.getPropertyValue('--hp'))||0;if(!p0)return;
    if(RM){setP(b,0);return;}
    const t0=performance.now();
    const step=t=>{const k=Math.min(1,(t-t0)/DRAIN_MS);setP(b,p0*(1-k)*(1-k));if(k<1&&!H)requestAnimationFrame(step);else if(k>=1)setP(b,0);};
    requestAnimationFrame(step);
  }
  let lastPtr=0;
  document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||b.disabled)return;lastPtr=performance.now();try{b.setPointerCapture(e.pointerId);}catch(x){}start(b);},true);
  ['pointerup','pointercancel'].forEach(ev=>document.addEventListener(ev,release,true));
  document.addEventListener('pointerleave',e=>{if(H&&e.target===H.b)release();},true);
  document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('.hold'))e.preventDefault();},true);
  document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();if(!e.repeat){lastPtr=performance.now();start(b);}},true);
  document.addEventListener('keyup',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();release();},true);
  /* a screen reader or switch control "clicks" with no press: ask plainly instead */
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b)return;e.preventDefault();e.stopPropagation();
    if(performance.now()-lastPtr<1500)return;
    const msg=(b.getAttribute('aria-label')||b.textContent||'').replace(/^\s*Hold to\s*/i,'').trim();
    if(window.confirm((msg.charAt(0).toUpperCase()+msg.slice(1))+'?'))run(b);},true);
})();

/* ==== 99-boot.js ==== */
/* Runs last, once every function exists: remember slow results between draws, then start. */
['exerciseCounts','pbDays','prTracker','allSleep','allNutrition','allSteps','milestoneData','pbCards','achievements','possibleDupExercises','stalledExercises','deloadFlag','mealTiming','availableYears'].forEach(n=>{const f=window[n];if(typeof f==='function'&&!f.length)window[n]=()=>memo(n,f);});
load();
