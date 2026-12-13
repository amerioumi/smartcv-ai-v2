/* Icônes, graphiques, listes et interactions communes. */
(function () {
  const D = window.DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const P = {
    home: 'M4 11 12 4l8 7M6 10v10h12V10',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    target: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8',
    mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-4 4-6 8-6s7 2 8 6',
    upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
    scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M3 12h18',
    check: 'M5 12.5 10 17 19 7',
    alert: 'M12 4 3 20h18zM12 10v4M12 17v.5',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    down: 'M12 4v12M7 11l5 5 5-5M5 20h14',
    chev: 'M7 10l5 5 5-5',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.500 17.5 19 19M19 5l-1.500 1.5M6.500 17.5 5 19',
    moon: 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500',
    layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5',
    wand: 'M4 20 15 9M14 4v3M19 9h3M18 5l2-2M19 14v2'
  };
  const icon = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.file}"/></svg>`;
  const logo = '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="2" width="17" height="22" rx="5" fill="var(--accent)" opacity=".85"/><rect x="9" y="6" width="16" height="20" rx="5" fill="rgba(255,255,255,.28)" stroke="var(--silver)" stroke-width="1.2"/><path d="M13 13h8M13 17h8M13 21h5" stroke="var(--silver)" stroke-width="1.6" stroke-linecap="round"/></svg>';

  /* Anneau de score */
  function ring(el) {
    const v = +el.dataset.ring, size = +(el.dataset.size || 150), sw = +(el.dataset.stroke || 10);
    const r = 50 - (sw * 100 / size) / 2, c = 2 * Math.PI * r, w = sw * 100 / size;
    el.classList.add('ring');
    el.style.setProperty('--size', size + 'px');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${el.dataset.label || 'Score'} : ${v} sur 100`);
    if (!el.firstElementChild) {
      el.innerHTML = `<svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="${r}" stroke-width="${w}"/><circle class="value" cx="50" cy="50" r="${r}" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${c}"/></svg><div class="ring-label"><b class="num"></b><span>${el.dataset.label || ''}</span></div>`;
    }
    $('b', el).textContent = v;
    const arc = $('.value', el);
    arc.getBoundingClientRect();
    arc.style.strokeDashoffset = c * (1 - v / 100);
  }

  /* Courbe de progression (une seule série) avec réticule et infobulle */
  function lineChart(el) {
    const data = D.progress, W = Math.max(280, el.clientWidth), H = +(el.dataset.height || 200);
    const m = { l: 28, r: 34, t: 14, b: 24 }, min = 40, max = 80;
    const x = i => m.l + i * (W - m.l - m.r) / (data.length - 1);
    const y = v => m.t + (max - v) / (max - min) * (H - m.t - m.b);
    const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.v)}`).join('');
    const last = data.length - 1;
    el.classList.add('chart');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Score ATS sur 8 semaines, de ${data[0].v} à ${data[last].v}">
      <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".34"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      ${[40, 60, 80].map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="0" y="${y(v) + 4}">${v}</text>`).join('')}
      ${data.map((d, i) => (W > 440 || i % 2 === 1) ? `<text x="${x(i)}" y="${H - 4}" text-anchor="middle">${d.l}</text>` : '').join('')}
      <path d="${line}L${x(last)} ${H - m.b}L${x(0)} ${H - m.b}Z" fill="url(#fill)"/>
      <path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
      <line class="cross" y1="${m.t}" y2="${H - m.b}" stroke="var(--silver)" stroke-dasharray="3 3" opacity="0"/>
      <circle class="dot" r="5" cx="${x(last)}" cy="${y(data[last].v)}" fill="var(--accent)" stroke="var(--solid)" stroke-width="2"/>
      <text x="${x(last) + 10}" y="${y(data[last].v) + 4}" style="fill:var(--text);font-weight:700;font-size:13px">${data[last].v}</text>
    </svg><div class="tip"></div>
    <details class="table"><summary>Voir les données</summary><table class="data"><tr><th>Semaine</th><th>Score</th></tr>${data.map(d => `<tr><td>${d.l}</td><td>${d.v}</td></tr>`).join('')}</table></details>`;
    const svg = $('svg', el), tip = $('.tip', el), cross = $('.cross', el), dot = $('.dot', el);
    svg.addEventListener('pointermove', e => {
      const b = svg.getBoundingClientRect(), k = b.width / W;
      const i = Math.max(0, Math.min(last, Math.round(((e.clientX - b.left) / k - m.l) / ((W - m.l - m.r) / last))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1);
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(data[i].v));
      tip.innerHTML = `<b class="num">${data[i].v} / 100</b>${data[i].l}`;
      tip.style.left = x(i) * k + 'px'; tip.style.top = y(data[i].v) * k + 'px';
      tip.classList.add('on');
    });
    svg.addEventListener('pointerleave', () => {
      tip.classList.remove('on'); cross.setAttribute('opacity', 0);
      dot.setAttribute('cx', x(last)); dot.setAttribute('cy', y(data[last].v));
    });
  }

  const lists = {
    docs: () => `<ul class="list">${D.docs.map(d => `<li><a class="row" href="createur.html"><span class="tile-ico">${icon(d.icon)}</span><span class="grow"><b>${d.name}</b><span>${d.meta}</span></span>${d.score ? `<span class="chip num">ATS ${d.score}</span>` : '<span class="chip">Lettre</span>'}</a></li>`).join('')}</ul>`,
    recos: () => `<ul class="list">${D.recos.map(r => `<li class="row"><span class="chip ${r.kind}">${icon(r.kind === 'good' ? 'check' : 'alert')}${r.kind === 'good' ? 'Acquis' : 'À faire'}</span><span class="grow"><b style="white-space:normal">${r.title}</b><span>${r.text}</span></span></li>`).join('')}</ul>`,
    actions: () => `<div class="actions">${[['plus', 'Créer un CV', 'createur.html'], ['upload', 'Importer un CV'], ['target', 'Adapter à une offre'], ['mail', 'Écrire une lettre']].map(a => a[2] ? `<a class="action inner" href="${a[2]}"><span class="tile-ico">${icon(a[0])}</span>${a[1]}</a>` : `<button class="action inner" data-soon="${a[1]}"><span class="tile-ico">${icon(a[0])}</span>${a[1]}</button>`).join('')}</div>`,
    breakdown: () => `<div class="hbars">${D.breakdown.map(b => `<div class="hbar" tabindex="0" title="${b[0]} : ${b[1]} sur 100"><span>${b[0]}</span><span class="t"><i style="--w:${b[1]}%"></i></span><b class="num">${b[1]}</b></div>`).join('')}</div>`,
    pipeline: () => {
      const max = Math.max(...D.pipeline.map(p => p[1]));
      return `<div class="pipeline">${D.pipeline.map(p => `<div class="pipe" tabindex="0" title="${p[0]} : ${p[1]} candidature(s)"><b class="num">${p[1]}</b><i style="--h:${p[1] / max * 90}px"></i>${p[0]}</div>`).join('')}</div>`;
    },
    steps: () => `<div class="steps">${D.steps.map((s, i) => `<article class="step glass"><span class="n">Étape ${i + 1}</span><h3>${s[0]}</h3><p class="muted">${s[1]}</p></article>`).join('')}</div>`,
    plans: () => `<div class="plans">${D.plans.map(p => `<article class="plan glass${p.featured ? ' featured' : ''}"><div style="display:flex;justify-content:space-between;align-items:center"><h3>${p.name}</h3>${p.featured ? '<span class="chip">Recommandé</span>' : ''}</div><div class="price">${p.price} <small>${p.per}</small></div><ul>${p.items.map(i => `<li>${icon('check')}${i}</li>`).join('')}</ul><a class="btn ${p.featured ? 'btn-primary' : 'btn-ghost'}" href="dashboard.html">${p.cta}</a></article>`).join('')}</div>`,
    faq: () => `<div class="faq">${D.faq.map((f, i) => `<details class="glass"${i ? '' : ' open'}><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</div>`
  };

  const NAV = [['home', 'Tableau de bord', 'dashboard.html'], ['edit', 'Créateur de CV', 'createur.html'], ['target', 'Analyse ATS'], ['mail', 'Lettres'], ['layers', 'Documents'], ['user', 'Profil']];
  function sidebar(el) {
    const page = document.body.dataset.page;
    el.setAttribute('aria-label', 'Navigation principale');
    el.innerHTML = `<a class="side-extra" href="index.html" title="Accueil SmartCV AI"><span class="brand">${logo}</span><span class="lbl">SmartCV AI</span></a>` +
      NAV.map((n, i) => {
        const inner = `${icon(n[0])}<span class="lbl">${n[1]}</span>`;
        const current = n[2] === page + '.html' ? ' aria-current="page"' : '';
        return n[2] ? `<a style="--i:${i}" href="${n[2]}" title="${n[1]}" aria-label="${n[1]}"${current}>${inner}</a>`
          : `<button style="--i:${i}" data-soon="${n[1]}" title="${n[1]}" aria-label="${n[1]}"${i > 3 ? ' class="side-extra"' : ''}>${inner}</button>`;
      }).join('');
  }

  /* Préférences : thème et transparence */
  const params = new URLSearchParams(location.search);
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  };
  function setTheme(t, save) {
    document.documentElement.dataset.theme = t;
    if (save) store.set('smartcv-theme', t);
    $$('[data-theme-btn]').forEach(b => { b.innerHTML = icon(t === 'light' ? 'moon' : 'sun'); b.setAttribute('aria-label', t === 'light' ? 'Passer au mode sombre' : 'Passer au mode clair'); });
    window.dispatchEvent(new CustomEvent('themechange'));
  }
  function setOpaque(on) {
    document.documentElement.classList.toggle('opaque', on);
    store.set('smartcv-opaque', on ? '1' : '0');
    $$('[data-opaque-btn]').forEach(b => b.setAttribute('aria-pressed', on));
  }

  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast glass'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add('on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
  }

  function init() {
    if (!$('#grain')) document.body.insertAdjacentHTML('afterbegin', '<div id="grain"></div>');
    $$('[data-logo]').forEach(e => e.innerHTML = logo + 'SmartCV AI');
    $$('[data-tools]').forEach(e => e.insertAdjacentHTML('afterbegin', `<button class="iconbtn" data-opaque-btn aria-pressed="false" aria-label="Réduire la transparence" title="Réduire la transparence">${icon('layers')}</button><button class="iconbtn" data-theme-btn title="Mode clair ou sombre"></button>`));
    $$('[data-side]').forEach(sidebar);
    $$('[data-list]').forEach(e => e.innerHTML = lists[e.dataset.list]());
    $$('[data-icon]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon)));
    $$('[data-ring]').forEach(ring);
    $$('[data-chart=progress]').forEach(lineChart);

    setTheme(params.get('theme') || store.get('smartcv-theme') || 'dark');
    setOpaque(store.get('smartcv-opaque') === '1');

    document.addEventListener('click', e => {
      if (e.target.closest('[data-theme-btn]')) setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
      if (e.target.closest('[data-opaque-btn]')) setOpaque(!document.documentElement.classList.contains('opaque'));
      const soon = e.target.closest('[data-soon]');
      if (soon) toast(`« ${soon.dataset.soon} » : écran prévu après le choix de la variante.`);
    });
    window.addEventListener('message', e => { if (e.data && e.data.theme) setTheme(e.data.theme); });

    let w = window.innerWidth, rz;
    window.addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { if (window.innerWidth !== w) { w = window.innerWidth; $$('[data-chart=progress]').forEach(lineChart); } }, 150);
    });

    /* Parallaxe douce et lumière qui suit le curseur */
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calm) {
      let raf = 0;
      window.addEventListener('pointermove', e => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const s = document.documentElement.style;
          s.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3));
          s.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3));
          const card = e.target.closest && e.target.closest('.spot');
          if (card) { const b = card.getBoundingClientRect(); card.style.setProperty('--mx', e.clientX - b.left + 'px'); card.style.setProperty('--my', e.clientY - b.top + 'px'); }
        });
      }, { passive: true });
    }
  }

  window.UI = { $, $$, esc, icon, ring, toast, init };
})();
