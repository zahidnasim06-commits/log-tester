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
