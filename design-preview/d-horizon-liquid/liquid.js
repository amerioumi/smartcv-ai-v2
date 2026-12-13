/* Propre à la variante D : rail de navigation, réfraction du verre, compteurs. */
(function () {
  const { $$, icon } = window.UI;

  /* Icônes duotones dessinées pour ce rail : un aplat translucide et un trait */
  const ICONS = {
    home: ['M6 11v8h12v-8l-6-5z', 'M3.500 11.500 12 4.500l8.500 7M6 10.500V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8.500M10 20v-5h4v5'],
    cv: ['M6 4h9l3 3v13H6z', 'M7 3h8l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M9.500 9.500h5M9.500 13h5M9.500 16.500h3'],
    ats: ['M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14', 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8.500 12.500l2.500 2.500 4.500-5'],
    mail: ['M4 7h16l-8 6z', 'M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17V7A1.500 1.500 0 0 1 5 5.500M4 7l8 6 8-6'],
    docs: ['M12 3 3.500 7.500 12 12l8.500-4.500z', 'M12 3 3.500 7.500 12 12l8.500-4.500zM3.500 12 12 16.500l8.500-4.500M3.500 16.500 12 21l8.500-4.500'],
    user: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.500 20c1-3.500 4-5.500 7.500-5.500s6.500 2 7.500 5.500'],
    adapt: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l8-8M16 4h4v4'],
    jobs: ['M4 8h16v11H4z', 'M5 8h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16'],
    mic: ['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z', 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6'],
    grid: ['M4 4h7v9H4zM13 11h7v9h-7z', 'M4 4h7v9H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 16h7v4H4z'],
    more: ['M5 5h14v14H5z', 'M6 12h.010M12 12h.010M18 12h.010']
  };
  /* [icône, libellé, page, visible dans la barre mobile] */
  const NAV = [['home', 'Tableau de bord', 'dashboard', 1], ['cv', 'Créateur de CV', 'createur', 1], ['docs', 'Mes documents', 'documents', 1], ['ats', 'Analyse ATS', 'ats', 1],
    ['adapt', 'Adaptation à une offre', 'adaptation'], ['mail', 'Lettres', 'lettres'], ['jobs', 'Candidatures', 'candidatures'], ['mic', 'Entretiens', 'entretiens'], ['grid', 'Modèles', 'modeles'], ['user', 'Profil et paramètres', 'profil']];
  /* Les actions « à venir » des écrans validés mènent désormais à leur page */
  const GO = { 'Documents': 'documents', 'Importer un CV': 'documents#import', 'Analyse ATS': 'ats', 'Adapter à une offre': 'adaptation', 'Adaptation à une offre': 'adaptation',
    'Écrire une lettre': 'lettres', 'Lettres de motivation': 'lettres', 'Préparation d’entretien': 'entretiens', 'Notifications': 'profil#notifications', 'Recherche': 'documents' };
  const url = target => { const [page, hash] = target.split('#'); return page + '.html' + (hash ? '#' + hash : ''); };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="${ICONS[k][0]}"/><path d="${ICONS[k][1]}"/></svg>`;

  function rail() {
    const page = document.body.dataset.page;
    $$('[data-rail]').forEach(el => {
      el.setAttribute('aria-label', 'Navigation principale');
      const link = (n, cls) => `<a href="${n[2]}.html" aria-label="${n[1]}"${cls}${n[2] === page ? ' aria-current="page"' : ''}>${svg(n[0])}<span class="lbl">${n[1]}</span></a>`;
      el.innerHTML = `<a class="home-mark" href="index.html" aria-label="Accueil SmartCV AI"><span class="brand" data-mark></span><span class="lbl">SmartCV AI</span></a>` +
        NAV.map(n => link(n, n[3] ? '' : ' class="extra"')).join('') +
        `<button class="more" data-more aria-label="Plus de pages">${svg('more')}</button>`;
      el.querySelector('[data-more]').addEventListener('click', () => sheet(page));
      /* Reprend le logo commun sans son libellé */
      const tmp = document.createElement('div');
      tmp.innerHTML = '<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="2" width="17" height="22" rx="5" fill="#2f7bff" opacity=".9"/><rect x="9" y="6" width="16" height="20" rx="5" fill="rgba(255,255,255,.3)" stroke="var(--text)" stroke-width="1.2"/><path d="M13 13h8M13 17h8M13 21h5" stroke="var(--text)" stroke-width="1.6" stroke-linecap="round"/></svg>';
      el.querySelector('[data-mark]').append(tmp.firstChild);
    });
  }

  /* Sur mobile : toutes les pages dans un panneau */
  function sheet(page) {
    const d = document.createElement('dialog');
    d.className = 'modal glass';
    d.innerHTML = `<div class="row-between"><h3>Toutes les pages</h3><button class="btn btn-ghost btn-sm" data-close>Fermer</button></div><nav class="sheet-nav">${NAV.map(n => `<a class="inner" href="${n[2]}.html"${n[2] === page ? ' aria-current="page"' : ''}>${svg(n[0])}${n[1]}</a>`).join('')}</nav>`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.showModal();
  }

  function wire() {
    $$('[data-soon]').forEach(el => {
      const target = GO[el.dataset.soon];
      if (!target) return;
      el.removeAttribute('data-soon');
      el.addEventListener('click', e => { e.preventDefault(); location.href = url(target); });
    });
    /* Le thème suit la navigation, et le comparateur sait quelle page est affichée */
    const keep = () => { try { localStorage.setItem('smartcv-theme', document.documentElement.dataset.theme); } catch (e) { /* stockage indisponible */ } };
    keep();
    window.addEventListener('themechange', keep);
    if (window.parent !== window) window.parent.postMessage({ smartcvPage: document.body.dataset.page }, '*');
  }

  /* Réfraction « liquide » aux bords : carte de déplacement générée à la taille de l'élément.
     Seuls les navigateurs Chromium l'appliquent au décor ; les autres gardent le flou. */
  function displacement(w, h, radius, bezel) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const r = Math.min(radius, w / 2, h / 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = Math.abs(x + .5 - w / 2) - (w / 2 - r), qy = Math.abs(y + .5 - h / 2) - (h / 2 - r);
      let nx = 0, ny = 0, dist;
      if (qx > 0 && qy > 0) { const len = Math.hypot(qx, qy) || 1; nx = qx / len; ny = qy / len; dist = r - len; }
      else if (qx > qy) { nx = 1; dist = r - qx; }
      else { ny = 1; dist = r - qy; }
      const k = dist < bezel ? Math.pow(1 - Math.max(0, dist) / bezel, 2) : 0;
      const i = (y * w + x) * 4;
      d[i] = 128 - Math.sign(x + .5 - w / 2) * nx * k * 127;
      d[i + 1] = 128 - Math.sign(y + .5 - h / 2) * ny * k * 127;
      d[i + 2] = 128; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function lenses() {
    if (!window.chrome) return;
    const NS = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.setAttribute('aria-hidden', 'true');
    defs.style.position = 'absolute';
    document.body.append(defs);
    const sizes = new Map();
    const ro = new ResizeObserver(entries => entries.forEach(e => {
      const el = e.target, w = el.offsetWidth, h = el.offsetHeight, id = el.dataset.lensId;
      if (!w || !h || sizes.get(id) === w + 'x' + h) return;
      sizes.set(id, w + 'x' + h);
      defs.querySelector('#' + id)?.remove();
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 30;
      const f = document.createElementNS(NS, 'filter');
      Object.entries({ id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }).forEach(a => f.setAttribute(a[0], a[1]));
      f.innerHTML = `<feImage x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="52" xChannelSelector="R" yChannelSelector="G"/>`;
      f.firstChild.setAttribute('href', displacement(w, h, radius, 24));
      defs.append(f);
      el.style.setProperty('--lens', `url(#${id})`);
      el.classList.add('lensed');
    }));
    $$('.lens').forEach((el, i) => { el.dataset.lensId = 'lens-' + i; ro.observe(el); });
  }

  /* Les grands chiffres montent jusqu'à leur valeur à l'arrivée */
  function counters() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('[data-count]').forEach(el => {
      const end = +el.textContent, start = performance.now();
      const step = now => {
        const p = Math.min(1, (now - start) / 900);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  window.Liquid = { init() { rail(); wire(); lenses(); counters(); } };
})();
