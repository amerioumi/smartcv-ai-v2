/* Rendu du CV, éditeur en direct et score ATS simulé. */
(function () {
  const { $, $$, esc, icon, ring, toast } = window.UI;
  const state = JSON.parse(JSON.stringify(window.DATA.cv));
  const view = { template: 'colonne', accent: '#1f5fd6', zoom: 1, tab: 'identite' };

  const lines = s => s.split('\n').filter(l => l.trim());
  const skillList = s => s.split(',').map(x => x.trim()).filter(Boolean);

  function html(cv, template, accent) {
    const contact = `<div class="contact"><span>${esc(cv.email)}</span><span>${esc(cv.phone)}</span><span>${esc(cv.city)}</span></div>`;
    const head = `<h1>${esc(cv.name) || 'Votre nom'}</h1><div class="role">${esc(cv.title)}</div>${contact}`;
    const profile = `<h4>Profil</h4><p>${esc(cv.summary)}</p>`;
    const xp = `<h4>Expériences</h4>${cv.experiences.map(x => `<div class="xp"><header>${esc(x.role)}<span>${esc(x.period)}</span></header><div class="co">${esc(x.company)}</div><ul>${lines(x.bullets).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}`;
    const edu = `<h4>Formation</h4>${cv.education.map(x => `<div class="xp"><header>${esc(x.degree)}<span>${esc(x.period)}</span></header><div class="co">${esc(x.school)}</div></div>`).join('')}`;
    const skills = `<h4>Compétences</h4><div class="tags">${skillList(cv.skills).map(s => `<span>${esc(s)}</span>`).join('')}</div>`;
    const body = template === 'lateral'
      ? `<aside>${head}${skills}</aside><main>${profile}${xp}${edu}</main>`
      : `<div class="head">${head}</div>${profile}${xp}${edu}${skills}`;
    return `<div class="cv t-${template}" style="--cv:${accent}">${body}</div>`;
  }

  const observer = new ResizeObserver(entries => entries.forEach(e => e.target.style.setProperty('--k', e.contentRect.width / 794)));
  function mount(el, template, accent) {
    el.classList.add('cv-fit');
    el.innerHTML = html(state, template, accent);
    observer.observe(el);
    el.style.setProperty('--k', el.clientWidth / 794);
  }

  function score() {
    const s = state;
    const structure = 60 + [s.name, s.title, s.email, s.phone, s.city, s.education.length].filter(Boolean).length * 5;
    const len = s.summary.length;
    const contenu = Math.min(96, 30 + Math.min(40, len / 6) + s.experiences.length * 12);
    const mots = Math.min(96, 22 + skillList(s.skills).length * 9);
    const bullets = s.experiences.flatMap(x => lines(x.bullets));
    const chiffres = bullets.filter(b => /\d/.test(b)).length;
    const impact = Math.min(96, 46 + chiffres * 15);
    const parts = [['Structure', Math.min(95, Math.round(structure))], ['Contenu', Math.round(contenu)], ['Mots-clés', Math.round(mots)], ['Impact', Math.round(impact)]];
    return { total: Math.round(parts.reduce((a, p) => a + p[1], 0) / 4), parts };
  }

  const suggestions = [
    { id: 'chiffres', title: 'Chiffrer un résultat', text: 'Exemple à remplacer par votre vraie mesure : « abandon réduit de 18 % ».',
      apply: () => { const x = state.experiences[0]; if (x) { const l = lines(x.bullets); l[0] = "Refonte du parcours d'inscription : abandon réduit de 18 %"; x.bullets = l.join('\n'); } } },
    { id: 'mots', title: 'Ajouter deux mots-clés', text: '« Tests utilisateurs » et « Accessibilité », si vous les pratiquez.',
      apply: () => { state.skills = [...new Set([...skillList(state.skills), 'Tests utilisateurs', 'Accessibilité'])].join(', '); } },
    { id: 'profil', title: 'Préciser votre profil', text: 'Ajouter votre objectif en une phrase.',
      apply: () => { state.summary = state.summary.trim() + ' Je vise un poste de designer produit senior où mener la recherche utilisateur de bout en bout.'; } }
  ];
  const applied = new Set();

  const field = (label, path, value, area) => `<label class="field">${label}${area ? `<textarea rows="${area}" data-path="${path}">${esc(value)}</textarea>` : `<input data-path="${path}" value="${esc(value)}">`}</label>`;

  const SECTIONS = [
    { id: 'identite', icon: 'user', name: 'Identité', body: () => `<div class="pair">${field('Nom complet', 'name', state.name)}${field('Poste visé', 'title', state.title)}</div>${field('Adresse e-mail', 'email', state.email)}<div class="pair">${field('Téléphone', 'phone', state.phone)}${field('Ville', 'city', state.city)}</div>` },
    { id: 'profil', icon: 'edit', name: 'Profil', body: () => field('Résumé', 'summary', state.summary, 5) },
    { id: 'experiences', icon: 'layers', name: 'Expériences', body: () => state.experiences.map((x, i) => `<div class="entry"><div class="pair">${field('Poste', `experiences.${i}.role`, x.role)}${field('Entreprise', `experiences.${i}.company`, x.company)}</div>${field('Période', `experiences.${i}.period`, x.period)}${field('Réalisations (une par ligne)', `experiences.${i}.bullets`, x.bullets, 3)}<button class="btn btn-ghost btn-sm" data-remove="${i}" style="align-self:flex-start">Retirer</button></div>`).join('') + `<button class="btn btn-ghost btn-sm" data-add>${icon('plus')}Ajouter une expérience</button>` },
    { id: 'formation', icon: 'file', name: 'Formation', body: () => state.education.map((x, i) => `<div class="entry">${field('Diplôme', `education.${i}.degree`, x.degree)}<div class="pair">${field('Établissement', `education.${i}.school`, x.school)}${field('Période', `education.${i}.period`, x.period)}</div></div>`).join('') },
    { id: 'competences', icon: 'grid', name: 'Compétences', body: () => field('Séparées par des virgules', 'skills', state.skills, 3) }
  ];

  const open = new Set(['identite', 'experiences']);
  function renderEditor() {
    $$('[data-editor]').forEach(el => {
      el.classList.add('editor');
      if (el.dataset.editor === 'tabs') {
        const cur = SECTIONS.find(s => s.id === view.tab);
        el.innerHTML = `<div class="tabs-sec" role="tablist">${SECTIONS.map(s => `<button role="tab" data-tab="${s.id}" aria-selected="${s.id === view.tab}">${s.name}</button>`).join('')}</div><div class="editor" role="tabpanel">${cur.body()}</div>`;
      } else {
        el.innerHTML = SECTIONS.map(s => `<details class="acc" data-sec="${s.id}"${open.has(s.id) ? ' open' : ''}><summary>${icon(s.icon)}${s.name}${icon('chev', 'chev')}</summary><div class="acc-body">${s.body()}</div></details>`).join('');
        $$('.acc', el).forEach(d => d.addEventListener('toggle', () => d.open ? open.add(d.dataset.sec) : open.delete(d.dataset.sec)));
      }
    });
  }

  function refresh() {
    $$('[data-cv-live]').forEach(el => mount(el, view.template, view.accent));
    const r = score();
    $$('[data-ats-ring]').forEach(el => { el.dataset.ring = r.total; ring(el); });
    $$('[data-ats-text]').forEach(el => el.textContent = r.total);
    $$('[data-ats-bars]').forEach(el => {
      if (!el.firstElementChild) el.innerHTML = `<div class="hbars">${r.parts.map(p => `<div class="hbar" tabindex="0"><span>${p[0]}</span><span class="t"><i></i></span><b class="num"></b></div>`).join('')}</div>`;
      $$('.hbar', el).forEach((row, i) => { row.title = `${r.parts[i][0]} : ${r.parts[i][1]} sur 100`; $('i', row).style.setProperty('--w', r.parts[i][1] + '%'); $('b', row).textContent = r.parts[i][1]; });
    });
  }

  function renderSuggestions() {
    $$('[data-suggestions]').forEach(el => {
      el.classList.add('sugg');
      const left = suggestions.filter(s => !applied.has(s.id));
      el.innerHTML = left.length ? left.map(s => `<article class="inner"><h4>${s.title}</h4><p>${s.text}</p><button class="btn btn-primary btn-sm" data-apply="${s.id}">${icon('wand')}Appliquer</button></article>`).join('')
        : `<article class="inner"><h4>Tout est appliqué</h4><p style="margin:0">Relisez le CV : chaque formulation doit rester vraie.</p></article>`;
    });
  }

  function init() {
    $$('[data-cv-thumb]').forEach(el => mount(el, el.dataset.cvThumb, el.dataset.accent || '#1f5fd6'));
    renderEditor(); renderSuggestions(); refresh();

    document.addEventListener('input', e => {
      const path = e.target.dataset && e.target.dataset.path;
      if (!path) return;
      const keys = path.split('.'), last = keys.pop();
      keys.reduce((o, k) => o[k], state)[last] = e.target.value;
      refresh();
    });

    document.addEventListener('click', e => {
      const t = s => e.target.closest(s);
      let b;
      if ((b = t('[data-tab]'))) { view.tab = b.dataset.tab; renderEditor(); }
      if (t('[data-add]')) { state.experiences.push({ role: 'Nouveau poste', company: 'Entreprise', period: 'Année', bullets: '' }); renderEditor(); refresh(); }
      if ((b = t('[data-remove]'))) { state.experiences.splice(+b.dataset.remove, 1); renderEditor(); refresh(); }
      if ((b = t('[data-apply]'))) {
        suggestions.find(s => s.id === b.dataset.apply).apply();
        applied.add(b.dataset.apply);
        renderEditor(); renderSuggestions(); refresh();
        toast('Suggestion appliquée au CV (simulation).');
      }
      if ((b = t('[data-template]'))) { view.template = b.dataset.template; $$('[data-template]').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); }
      if ((b = t('[data-accent-btn]'))) { view.accent = b.dataset.accentBtn; $$('[data-accent-btn]').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); }
      if ((b = t('[data-zoom]'))) {
        view.zoom = Math.max(.6, Math.min(1.6, view.zoom + +b.dataset.zoom));
        $$('.stage').forEach(s => s.style.setProperty('--zoom', view.zoom));
        $$('[data-zoom-value]').forEach(v => v.textContent = Math.round(view.zoom * 100) + ' %');
      }
      if ((b = t('[data-view-btn]'))) {
        $('.creator').dataset.view = b.dataset.viewBtn;
        $$('[data-view-btn]').forEach(x => x.setAttribute('aria-pressed', x === b));
      }
      if (t('[data-export]')) toast('Maquette : l’export PDF arrivera avec l’application.');
    });

    /* Barre d'outils du créateur */
    $$('[data-templates]').forEach(el => el.innerHTML = `<div class="seg" role="group" aria-label="Modèle">${[['colonne', 'Colonne'], ['classique', 'Classique'], ['lateral', 'Latéral']].map(x => `<button data-template="${x[0]}" aria-pressed="${x[0] === view.template}">${x[1]}</button>`).join('')}</div>`);
    $$('[data-swatches]').forEach(el => el.innerHTML = `<div class="swatches" role="group" aria-label="Couleur du CV">${[['#1f5fd6', 'Bleu'], ['#243043', 'Ardoise'], ['#0f6b5c', 'Sapin'], ['#8a2f4a', 'Grenat']].map(c => `<button class="swatch" style="--c:${c[0]}" data-accent-btn="${c[0]}" aria-label="${c[1]}" title="${c[1]}" aria-pressed="${c[0] === view.accent}"></button>`).join('')}</div>`);
    $$('[data-zoombar]').forEach(el => el.innerHTML = `<div class="zoom"><button class="iconbtn" data-zoom="-0.1" aria-label="Réduire">${icon('minus')}</button><span class="num" data-zoom-value>100 %</span><button class="iconbtn" data-zoom="0.1" aria-label="Agrandir">${icon('plus')}</button></div>`);
  }

  window.CVKit = { init, thumbs: () => $$('[data-cv-thumb]').forEach(el => mount(el, el.dataset.cvThumb, el.dataset.accent || '#1f5fd6')) };
})();
