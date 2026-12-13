/* Commun aux écrans complémentaires : en-têtes, fenêtres modales et petits composants. Tout est simulé. */
(function () {
  const { $, $$, esc, icon, toast } = window.UI;

  /* En-tête : titre et actions de la page, identiques aux écrans validés */
  function shell() {
    const head = $('header[data-title]');
    if (head) {
      const actions = head.innerHTML;
      head.className = 'apphead';
      head.innerHTML = `<div class="hello glass rise"><h1>${head.dataset.title}</h1><span class="muted small">${head.dataset.sub || ''}</span></div><div class="tools glass lens rise" data-tools>${actions}</div>`;
    }
    const bar = $('header.auth-bar');
    if (bar) bar.innerHTML = '<a class="brand" href="index.html" data-logo></a><div class="tools" data-tools></div>';
  }

  function modal(title, body, wide) {
    const d = document.createElement('dialog');
    d.className = 'modal glass' + (wide ? ' wide' : '');
    d.innerHTML = `<div class="row-between" style="margin-bottom:14px"><h2 style="font-size:18px">${title}</h2><button class="btn btn-ghost btn-sm" data-close>Fermer</button></div>${body}`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.showModal();
    return d;
  }

  const field = (label, attrs, value = '') => `<label class="field">${label}<input ${attrs} value="${esc(value)}"></label>`;
  const toggle = (title, text, on, attrs = '') => `<label class="switch"><span><b>${title}</b><small>${text}</small></span><input type="checkbox" role="switch"${on ? ' checked' : ''} ${attrs}></label>`;
  const copy = text => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
    .then(() => toast('Copié dans le presse-papiers.'), () => toast('Copie impossible ici : sélectionnez le texte.'));

  /* Mot de passe visible ou masqué */
  function passwordToggles() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-reveal]');
      if (!b) return;
      const input = b.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.textContent = show ? 'Masquer' : 'Afficher';
    });
  }

  /* Créateur : modèle et couleur choisis dans la bibliothèque */
  function creator() {
    const q = new URLSearchParams(location.search), model = q.get('modele'), accent = q.get('accent');
    if (!model && !accent) return;
    const variant = ['bandeau', 'filet', 'compact'].includes(model) ? model : '';
    $(`[data-template="${variant ? 'colonne' : model}"]`)?.click();
    $$('[data-accent-btn]').find(b => b.dataset.accentBtn === accent)?.click();
    if (!variant) return;
    const host = $('[data-cv-live]');
    const apply = () => host.firstElementChild?.classList.add('v-' + variant);
    const watch = new MutationObserver(apply);
    watch.observe(host, { childList: true });
    apply();
    document.addEventListener('click', e => { if (e.target.closest('[data-template]')) { watch.disconnect(); host.firstElementChild?.classList.remove('v-' + variant); } }, true);
  }

  window.Pages = { shell, modal, field, toggle, copy, passwordToggles, creator };
})();
