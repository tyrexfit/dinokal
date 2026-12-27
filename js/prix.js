/* ---------- Les récompenses de Rex ----------
   Sept accessoires qui se gagnent en utilisant l'appli (Calc.PRIX) : jamais vendus, jamais repris, et sans rapport avec le poids perdu ou les calories.
   Ce qui est gagné est rangé dans state.acquis, avec le reste du suivi : il suit la personne d'un téléphone à l'autre. */
const PRIX_DIT = { // ce que dit Rex quand il reçoit l'accessoire
  repas1: 'Premier repas noté : me voilà en cuisine !', jours7: '7 jours ensemble : ça commence à chauffer !', defi1: 'Un défi mené jusqu’au bout, ça mérite une médaille.',
  jours30: '30 jours de suivi : on est devenus des stars.', pas100k: '100 000 pas ! Avec ce sac, je te suis partout.', jours100: '100 jours. Celle-là, très peu de dinos la portent.', record1: 'Ton premier record ! Je lève la coupe pour toi.'
};
const prixNom = b => tx(DINO_ACC[b.prix[0]][b.prix[1]]);
const prixPorte = b => myDino()[b.prix[0]] === b.prix[1];
const PRIX_ICO = '<svg class="gain" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v6c0 4-2 6.5-5 6.5S7 13 7 9z" fill="#f5c542" stroke="#a87a12" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 5H3.500c0 4 1.500 5.500 4 5.800M17 5h3.500c0 4-1.500 5.500-4 5.800" fill="none" stroke="#a87a12" stroke-width="1.6"/><path d="M12 15.500V19M8 21h8" stroke="#a87a12" stroke-width="2.200" stroke-linecap="round"/></svg>'.replace(/(\.\d)00/g, '$1');
const lesPrix = () => { const B = Calc.badges(state, today()); return Object.keys(Calc.PRIX).map(id => B.find(b => b.id === id)); };
/* La récompense la plus proche, pour montrer où on en est. Rien de commencé : la première de la liste. */
const prixProchain = () => lesPrix().filter(b => !b.ok).sort((a, b) => b.n / b.of - a.n / a.of)[0] || null;

/* Avant chaque enregistrement (save, dans core.js) : ce qui vient d'être gagné entre dans state.acquis. Renvoie ce qu'il faut fêter. */
function acquisMaj() {
  const ok = Calc.badges(state, today()).filter(b => b.ok), eu = state.acquis, dit = L => { try { localStorage.setItem('palier.badges', JSON.stringify(L)); } catch { /* stockage plein */ } }; // ce que ce téléphone a déjà annoncé
  if (eu) { const neufs = ok.filter(b => !eu.includes(b.id)); if (neufs.length) dit(state.acquis = [...eu, ...neufs.map(b => b.id)]); return { neufs, total: ok.length }; }
  // Première fois (suivi d'avant les récompenses, ou tout neuf) : tout est attribué, on ne fête que ce qui n'a jamais été annoncé.
  state.acquis = ok.map(b => b.id);
  let vus = null; try { vus = JSON.parse(localStorage.getItem('palier.badges') || 'null'); } catch { /* ancienne liste abîmée */ }
  if (!Array.isArray(vus)) vus = null;
  dit([...new Set([...vus || [], ...state.acquis])]);
  return { neufs: ok.filter(b => vus ? !vus.includes(b.id) : b.prix), total: ok.length };
}
function rexPorte(b, dit = true) {
  state.dino = { ...myDino(), [b.prix[0]]: b.prix[1] }; save(); mesure('rex'); pushStats().catch(() => {});
  if (dit) toast(tx('Rex porte : {x}', { x: prixNom(b) }));
}
/* Une seule fête, même si plusieurs trophées tombent ensemble. */
function acquisFete({ neufs, total }) {
  if (!neufs.length) return;
  if (total >= 3) avisAsk(); // un nouveau trophée : bon moment pour demander un avis
  const P = neufs.filter(b => b.prix), noms = L => L.slice(0, 4).map(b => b.prix ? prixNom(b) : bName(b)).join(', ') + (L.length > 4 ? '…' : '');
  const collection = () => { tab = 'profil'; pview = 'trophees'; abo = fview = false; food = gym = null; render(); };
  setTimeout(() => {
    if (P.length === 1) {
      const b = P[0], autres = neufs.filter(x => x !== b);
      fete({ d: { ...myDino(), [b.prix[0]]: b.prix[1] }, neuf: b.prix[0], act: 'joy', sur: tx('Récompense débloquée'), title: prixNom(b), text: tx(PRIX_DIT[b.id]) + (autres.length ? ` ${tx('Et aussi : {x}.', { x: noms(autres) })}` : ''),
        btn: tx('Mettre à Rex'), onOk: () => { rexPorte(b); render(false); }, plus: tx('Partager'), onPlus: () => carteOuvre('trophee', b.id), alt: tx('Plus tard') });
    } else if (P.length) {
      const d = { ...myDino() }; for (const b of P) d[b.prix[0]] = b.prix[1];
      fete({ d, act: 'joy', sur: tx('Récompenses débloquées'), title: txn(P.length, '{n} accessoire pour Rex', '{n} accessoires pour Rex'), text: tx('{x}. Tout ça est à toi pour toujours.', { x: P.map(prixNom).join(', ') }), btn: tx('Voir ma collection'), onOk: collection, alt: tx('Plus tard') });
    } else if (neufs.length === 1) fete({ icon: neufs[0].icon, title: tx('Trophée débloqué !'), text: `${bName(neufs[0])}. ${bHow(neufs[0])}`, ...(neufs[0].k === 'kg' ? {} : { plus: tx('Partager'), onPlus: () => carteOuvre('trophee', neufs[0].id) }) });
    else fete({ icon: neufs[0].icon, title: txn(neufs.length, '{n} trophée débloqué !', '{n} trophées débloqués !'), text: noms(neufs) });
  }, 1300);
}

/* La fiche d'une récompense : Rex qui la porte, la condition, où on en est, et de quoi l'équiper. */
function prixFiche(b, apres = () => {}) {
  const d = document.createElement('dialog'), porte = b.ok && prixPorte(b), reste = b.of - b.n; d.className = 'sheet essai'; d.setAttribute('aria-label', prixNom(b));
  d.innerHTML = `<div class="grab" aria-hidden="true"></div>${dinoSvg({ ...myDino(), [b.prix[0]]: b.prix[1] }, { xmas: false, cls: 'big' })}<b>${prixNom(b)}</b><p class="small mut">${b.ok ? tx(PRIX_DIT[b.id]) : tx(b.how)}</p>
    ${b.ok ? `<button class="btn" data-porte>${porte ? tx('Enlever') : tx('Mettre à Rex')}</button><button class="btn ghost" data-part>${tx('Partager')}</button>`
      : `<div class="avance"><span class="meter"><i style="width:${b.n / b.of * 100}%"></i></span><small>${tx('{a} sur {b}', { a: nf(b.n), b: nf(b.of) })}${b.of > 1 && b.n ? ` · ${tx('encore {n}', { n: nf(reste) })}` : ''}</small></div><p class="small mut">${tx('À gagner en utilisant l’appli, pas à acheter. Une fois gagnée, une récompense reste à toi, même si tu fais une pause.')}</p><button class="btn ghost" data-non>${tx('Fermer')}</button>`}`;
  document.body.append(d); d.showModal();
  const close = f => { d.classList.add('out'); setTimeout(() => { d.remove(); f?.(); }, 200); };
  d.onclick = e => {
    if (e.target.closest('[data-porte]')) { if (porte) { state.dino = { ...myDino(), [b.prix[0]]: '' }; save(); pushStats().catch(() => {}); } else rexPorte(b, false); close(apres); }
    else if (e.target.closest('[data-part]')) close(() => carteOuvre('trophee', b.id));
    else if (e.target === d || e.target.closest('[data-non]')) close();
  };
  d.oncancel = e => { e.preventDefault(); close(); };
}
/* Les sept récompenses, en haut de la page Trophées. */
function prixGrille() {
  const L = lesPrix(), n = L.filter(b => b.ok).length;
  return `<h2 style="margin-top:0">${tx('Les récompenses de Rex')}</h2><p class="mut small">${n === L.length ? tx('Tu les as toutes. Respect.') : tx('{a} sur {b}. Des accessoires qui se gagnent, et qui ne s’achètent pas.', { a: n, b: L.length })}</p>
    <div class="dtiles prix">${L.map((b, i) => `<button type="button" class="dtile${b.ok ? '' : ' agagner'}" data-prix="${i}" aria-label="${prixNom(b)}, ${b.ok ? prixPorte(b) ? tx('porté') : tx('débloqué') : tx('{a} sur {b}', { a: nf(b.n), b: nf(b.of) })}"><span class="dpic">${dinoSvg({ ...myDino(), [b.prix[0]]: b.prix[1] }, { xmas: false, vb: DINO_VB[b.prix[1]] || DINO_VB[b.prix[0]], only: b.prix[0] })}</span><small>${prixNom(b)}</small>${b.ok ? `<small class="gagne">${prixPorte(b) ? tx('Porté') : tx('Débloqué')}</small>` : `<span class="meter"><i style="width:${b.n / b.of * 100}%"></i></span><small class="mut">${big(b.n)} / ${big(b.of)}</small>`}</button>`).join('')}</div>`;
}
const prixBind = apres => view.querySelectorAll('[data-prix]').forEach(x => x.onclick = () => prixFiche(lesPrix()[+x.dataset.prix], apres));
