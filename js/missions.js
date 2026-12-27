/* ---------- Les missions du jour ----------
   En haut à gauche de Jour et de Repas : une pastille avec l'œuf et le compte (2/4). On la touche : la petite liste se déroule, et chaque ligne mène au bon endroit.
   Rien à enregistrer en plus : tout est lu dans le suivi. Ces mêmes gestes font compter le jour, et les jours donnent les œufs (Calc.oeufs). */
function missions() {
  const t = today(), e = state.entries[t] || {}, pl = Calc.dayPlan(state, t), rep = new Set((e.f || []).map(x => x.m ?? 'x')).size, se = Calc.daySessions(e).length;
  return [
    { id: 'poids', ico: 'mesures', ok: e.w !== undefined, nom: tx('Noter ton poids'), dit: e.w !== undefined ? wt(e.w) : '' },
    { id: 'repas', ico: 'repas', ok: rep > 0 || e.k > 0, nom: tx('Noter un repas'), dit: rep ? txn(rep, '{n} repas noté', '{n} repas notés') : e.k > 0 ? `${nf(e.k)} kcal` : '' },
    ...(Calc.trainDay(state, t) || se ? [{ id: 'seance', ico: 'seances', ok: se > 0, nom: tx('Faire ta séance'), dit: '' }] : []), // un jour de repos n'a pas de séance à faire
    ...(pl.steps ? [{ id: 'pas', ico: '', ok: e.s >= pl.steps, nom: tx('Faire {n} pas', { n: nf(pl.steps) }), dit: e.s ? `${nf(e.s)} ${tx('pas')}` : '' }] : [])
  ];
}
/* La pastille : l'œuf se dandine quand il y en a un à ouvrir. */
function misPuce() {
  const L = missions(), a = L.filter(m => m.ok).length, n = Calc.oeufs(state).dispo;
  return `<button type="button" class="mpuce${n ? ' pret' : ''}" id="mis" aria-haspopup="dialog" aria-label="${tx('Missions du jour')}, ${tx('{a} sur {b}', { a, b: L.length })}${n ? `, ${txn(n, '{n} œuf à ouvrir', '{n} œufs à ouvrir')}` : ''}">${OEUF_ICO}<b>${a}/${L.length}</b></button>`;
}
function misBind() { const b = $('#mis'); if (b) b.onclick = misOuvre; }
/* Après une saisie qui ne redessine pas la page (poids, pas, sommeil) : le compte suit. */
function misMaj() { const b = $('#mis'); if (!b) return; const v = document.activeElement === b; b.outerHTML = misPuce(); misBind(); if (v) $('#mis').focus({ preventScroll: true }); }
function misOuvre() {
  const L = missions(), o = Calc.oeufs(state), r = $('#mis').getBoundingClientRect(), d = document.createElement('dialog'), reste = L.filter(m => !m.ok).length, J = Calc.OEUF_JOURS, plein = J - o.dans;
  const ligne = (id, dessin, nom, dit, cl) => `<button type="button" class="mi ${cl}" data-mi="${id}"><i class="mr" aria-hidden="true">${dessin}</i><span>${nom}${dit ? `<small>${dit}</small>` : ''}</span>${cl === 'fait' ? `<b class="lu">${tx('Fait')}</b>` : '<b class="mv" aria-hidden="true">›</b>'}</button>`;
  d.className = 'missions'; d.tabIndex = -1; d.autofocus = true; d.setAttribute('aria-labelledby', 'mist'); d.style.top = `${Math.round(r.bottom + 8)}px`; d.style.left = `${Math.round(r.left)}px`;
  d.innerHTML = `<h2 id="mist">${tx('Missions du jour')}</h2>${o.dispo ? ligne('oeuf', OEUF_ICO, txn(o.dispo, '{n} œuf à ouvrir', '{n} œufs à ouvrir'), tx('Trois cartes dedans, et parfois un skin rare.'), 'mo') : ''}
    ${L.map(m => ligne(m.id, m.ok ? '<svg viewBox="0 0 24 24"><path d="M5.500 12.500l4.300 4.300 8.700-9.300"/></svg>' : m.ico ? ico(m.ico) : picto('pas'), m.nom, m.dit, m.ok ? 'fait' : '')).join('')}
    ${o.dispo ? '' : `<div class="mp"><span aria-hidden="true">${Array.from({ length: J }, (_, i) => OEUF_ICO.replace('oeufi', `oeufi${i < plein ? '' : ' vide'}`)).join('')}</span><p>${oeufDansDit(o.dans)}</p></div>`}`;
  if (!reste) d.querySelector('h2').insertAdjacentHTML('afterend', `<p class="mf">${tx('Tout est fait pour aujourd’hui.')}</p>`);
  document.body.append(d); d.showModal(); d.focus({ preventScroll: true }); buzz();
  const close = () => { if (d.classList.contains('out')) return; d.classList.add('out'); setTimeout(() => d.remove(), 150); };
  d.oncancel = e => { e.preventDefault(); close(); };
  d.onclick = e => {
    const b = e.target.closest('[data-mi]'); if (!b) { if (e.target === d) { const q = d.getBoundingClientRect(); if (e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom) close(); } return; }
    d.remove(); const id = b.dataset.mi; if (id === 'oeuf') return oeufOuvrir();
    day = today(); food = gym = null; tab = { repas: 'repas', seance: 'seances' }[id] || 'jour'; render(); scrollTo(0, 0);
    if (id === 'poids' || id === 'pas') misMontre(id === 'pas' ? $('#i-s')?.closest('.goal') : $('.weigh'), id === 'pas');
  };
}
/* Arrivé sur la page Jour, on voit tout de suite où c'est. */
function misMontre(e, milieu) { if (!e) return; if (milieu) e.scrollIntoView({ block: 'center' }); e.classList.add('ici'); setTimeout(() => e.classList.remove('ici'), 900); }
