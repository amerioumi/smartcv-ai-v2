/* Décors dessinés en code : horizon (crépuscule), obsidienne (studio), prisme (lumière). */
(function () {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const kind = document.body.dataset.scene;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, raf;

  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const light = () => document.documentElement.dataset.theme === 'light';
  function grad(x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    return g;
  }
  function glow(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function ridge(base, amp, seed, color) {
    const rand = rng(seed);
    let pts = [[0, base - amp * rand()], [W, base - amp * rand()]];
    for (let d = amp; d > 2; d *= .55) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        next.push([(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2 + (rand() - .5) * d], pts[i]);
      }
      pts = next;
    }
    ctx.beginPath(); ctx.moveTo(0, base + 40);
    pts.forEach(p => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(W, base + 40); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
  }

  function horizon() {
    const l = light(), hz = H * .68;
    ctx.fillStyle = grad(0, 0, 0, hz, l ? [[0, '#a9c4ee'], [.6, '#dbe6f8'], [1, '#ffe4d2']] : [[0, '#050a18'], [.5, '#132b55'], [.82, '#3b5c94'], [1, '#d79a86']]);
    ctx.fillRect(0, 0, W, hz);
    if (!l) {
      const r = rng(7);
      for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(220,232,255,${r() * .7})`; ctx.fillRect(r() * W, r() * hz * .6, r() * 1.6 + .3, r() * 1.6 + .3); }
    }
    glow(W * .7, hz - 30, W * .36, l ? 'rgba(255,214,170,.9)' : 'rgba(255,188,150,.55)');
    const c = l ? ['#93abd6', '#6f88bb', '#4a618f'] : ['#2b4470', '#172b4e', '#0a1530'];
    ridge(hz - H * .08, H * .2, 11, c[0]);
    ctx.fillStyle = grad(0, hz - H * .12, 0, hz, [[0, 'rgba(0,0,0,0)'], [1, l ? 'rgba(255,255,255,.65)' : 'rgba(150,175,225,.34)']]);
    ctx.fillRect(0, hz - H * .12, W, H * .12);
    ridge(hz - H * .035, H * .13, 23, c[1]);
    ridge(hz - 6, H * .055, 41, c[2]);
    /* Reflet : la scène retournée, découpée en lamelles ondulées */
    ctx.fillStyle = l ? '#c3d3ee' : '#0b1830'; ctx.fillRect(0, hz, W, H - hz);
    const k = canvas.width / W, r = rng(5);
    for (let y = 0; y < H - hz; y += 3) {
      const src = hz - y * 1.35 - 3;
      if (src < 0) break;
      const off = Math.sin(y * .23) * (1 + y * .035) + (r() - .5) * y * .05;
      ctx.globalAlpha = Math.max(.12, .85 - y / (H - hz));
      ctx.drawImage(canvas, 0, src * k, canvas.width, 3 * k, off - 16, hz + y, W + 32, 3);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 130; i++) {
      const y = hz + Math.pow(r(), 1.6) * (H - hz), w = 12 + r() * 70;
      ctx.fillStyle = `rgba(200,220,255,${r() * (l ? .5 : .16)})`;
      ctx.fillRect(W * .7 + (r() - .5) * W * (.15 + (y - hz) / H * 2) - w / 2, y, w, 1);
    }
  }

  function obsidienne() {
    const l = light(), floor = H * .7;
    ctx.fillStyle = grad(0, 0, 0, H, l ? [[0, '#eef1f6'], [.7, '#dde2ea'], [1, '#c6ccd7']] : [[0, '#0b0d12'], [.7, '#07080b'], [1, '#030305']]);
    ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.filter = 'blur(40px)';
    ctx.beginPath(); ctx.moveTo(W * .56, -80); ctx.lineTo(W * .66, -80); ctx.lineTo(W * .95, floor + 60); ctx.lineTo(W * .28, floor + 60); ctx.closePath();
    ctx.fillStyle = grad(0, 0, 0, floor, l ? [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,.3)']] : [[0, 'rgba(170,190,230,.3)'], [1, 'rgba(90,120,190,.04)']]);
    ctx.fill(); ctx.restore();
    glow(W * .12, H * .2, W * .35, l ? 'rgba(120,160,255,.28)' : 'rgba(47,107,255,.2)');
    /* Sol réfléchissant et lignes de fuite */
    ctx.strokeStyle = l ? 'rgba(40,60,100,.09)' : 'rgba(180,195,225,.07)'; ctx.lineWidth = 1;
    for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(W * .5 + i * W * .03, floor); ctx.lineTo(W * .5 + i * W * .17, H); ctx.stroke(); }
    for (let i = 1, y = floor; y < H; i++) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); y += i * i * 3; }
    /* Sphère chromée et monolithe : de la matière à flouter derrière le verre */
    const s = Math.min(W, H) * .17, cx = W * .8, cy = floor - s * .85;
    const chrome = ctx.createRadialGradient(cx - s * .35, cy - s * .45, s * .05, cx, cy, s);
    (l ? [[0, '#fff'], [.3, '#cfd6e2'], [.7, '#7d8799'], [1, '#b7bfce']] : [[0, '#f4f7ff'], [.18, '#8d98ad'], [.6, '#171b25'], [.92, '#06070a'], [1, '#3d67c9']]).forEach(x => chrome.addColorStop(x[0], x[1]));
    ctx.fillStyle = chrome; ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); ctx.fill();
    glow(cx, floor + s * .35, s * 1.2, l ? 'rgba(70,90,130,.2)' : 'rgba(120,150,220,.16)');
    const mx = W * .17, mw = s * .75, mh = s * 2.9;
    ctx.fillStyle = grad(mx, 0, mx + mw, 0, l ? [[0, '#aab3c3'], [.1, '#fff'], [.5, '#c9d0dc'], [1, '#98a2b4']] : [[0, '#1b2030'], [.08, '#c2ccdf'], [.14, '#232a3b'], [1, '#07090e']]);
    ctx.fillRect(mx, floor - mh, mw, mh);
    ctx.globalAlpha = .16; ctx.fillRect(mx, floor, mw, mh * .5); ctx.globalAlpha = 1;
  }

  function prisme(t) {
    const l = light();
    ctx.fillStyle = grad(0, 0, W, H, l ? [[0, '#eaf3ff'], [.5, '#dfe7fb'], [1, '#f3eefb']] : [[0, '#030713'], [.55, '#08132e'], [1, '#05081a']]);
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = l ? 'multiply' : 'screen';
    const ox = W * .62, oy = H * .34;
    const beam = (angle, width, color, len) => {
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(angle);
      ctx.fillStyle = grad(0, 0, len, 0, [[0, color], [1, 'rgba(0,0,0,0)']]);
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(len, -width); ctx.lineTo(len, width); ctx.lineTo(0, 2); ctx.fill(); ctx.restore();
    };
    ctx.filter = 'blur(10px)';
    const s = Math.sin(t / 4200) * .05, len = Math.max(W, H) * 1.1;
    beam(Math.PI + .28 + s, 60, l ? 'rgba(90,150,255,.55)' : 'rgba(210,232,255,.75)', len);
    [['rgba(31,162,255,.8)', -.12], ['rgba(61,110,255,.75)', .12], ['rgba(130,90,255,.55)', .36], ['rgba(60,220,255,.55)', -.36]]
      .forEach((c, i) => beam(c[1] + Math.sin(t / 3600 + i) * .045 + .12, 70 + i * 14, c[0], len));
    ctx.filter = 'none';
    glow(ox, oy, W * .22, l ? 'rgba(120,170,255,.5)' : 'rgba(90,170,255,.55)');
    ctx.globalCompositeOperation = 'source-over';
    /* Prisme de verre */
    const a = Math.min(W, H) * .2, rot = Math.sin(t / 6000) * .12;
    ctx.translate(ox, oy); ctx.rotate(rot);
    const tri = () => { ctx.beginPath(); for (let i = 0; i < 3; i++) { const q = -Math.PI / 2 + i * Math.PI * 2 / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * a, Math.sin(q) * a); } ctx.closePath(); };
    tri(); ctx.fillStyle = grad(-a, -a, a, a, [[0, 'rgba(255,255,255,.34)'], [.5, 'rgba(120,180,255,.07)'], [1, 'rgba(150,110,255,.25)']]); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = grad(-a, -a, a, a, [[0, '#fff'], [.5, 'rgba(80,170,255,.8)'], [1, 'rgba(170,120,255,.8)']]); ctx.stroke();
    ctx.restore();
    const r = rng(9);
    for (let i = 0; i < 90; i++) {
      const x = r() * W, y = (r() * H - t * (.004 + r() * .008)) % H;
      ctx.fillStyle = l ? `rgba(40,90,200,${r() * .35})` : `rgba(190,225,255,${r() * .65})`;
      ctx.beginPath(); ctx.arc(x, y < 0 ? y + H : y, r() * 1.6 + .3, 0, 7); ctx.fill();
    }
  }

  let last = 0;
  function loop(t) {
    if (t - last > 40) { last = t; prisme(t); }
    raf = requestAnimationFrame(loop);
  }
  function draw() {
    cancelAnimationFrame(raf);
    W = canvas.clientWidth; H = canvas.clientHeight;
    const k = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = W * k; canvas.height = H * k;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (kind === 'horizon') horizon();
    else if (kind === 'obsidienne') obsidienne();
    else { prisme(0); if (!calm) raf = requestAnimationFrame(loop); }
  }
  let timer;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (canvas.clientWidth !== W || Math.abs(canvas.clientHeight - H) > 90) draw(); }, 150); });
  window.addEventListener('themechange', draw);
  draw();
})();
