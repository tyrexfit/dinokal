/* ---------- Bilan du mois ----------
   Ce qui a été fait dans le mois, raconté par Rex. Gratuit pour tout le monde.
   Ni poids, ni calories, ni repas : ils restent dans Mes stats. La comparaison avec le mois d'avant ne s'affiche que si elle fait plaisir. */
const MOISVU = 'palier.moisvu', MOIS_MIN = 7, MOIS_JOURS = 10; // 7 jours notés pour un vrai bilan ; la carte sur Jour attend jusqu'au 10
let moisQ = null; // le mois affiché
const moisNom = m => { const s = new Date(m + '-15T12:00').toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }); return s[0].toLocaleUpperCase(LOC()) + s.slice(1); };
const moisTexte = c => txn(c.days, '{m} : {n} jour noté', '{m} : {n} jours notés', { m: moisNom(c.m) });
const moisCard = m => Calc.monthCard(state, m, today());
const moisOk = m => Calc.moisJours(state, m, today()) >= MOIS_MIN;
/* Le mois à montrer d'abord : celui qui vient de finir pendant les premiers jours du suivant, sinon le mois en cours, sinon le dernier qui a quelque chose à raconter. */
function moisDefaut() {
  const t = today(), m = t.slice(0, 7), av = Calc.moisPlus(m, -1), L = Calc.moisNotes(state, t);
  if (+t.slice(8) <= MOIS_JOURS && moisOk(av)) return av;
  return moisOk(m) ? m : [...L].reverse().find(moisOk) || L.at(-1) || null;
}
/* Le mois terminé, pas encore regardé : annoncé sur Jour. */
const moisPret = () => { const t = today(), m = Calc.moisPlus(t.slice(0, 7), -1); return +t.slice(8) <= MOIS_JOURS && localStorage.getItem(MOISVU) !== m && moisOk(m) ? m : null; };
const moisLu = m => { if (m !== Calc.moisPlus(today().slice(0, 7), -1)) return; try { localStorage.setItem(MOISVU, m); } catch { /* stockage plein */ } };
/* { id, n : chiffre, t : ce que c'est, f : à quel point c'est fort }. Ce qui n'a pas eu lieu n'est pas montré : pas de zéro.
   Mois sans trou : la série dirait la même chose que les jours notés. */
function moisStats(c) {
  return [
    { id: 'jours', n: `${c.days}/${c.n}`, t: tx('jours notés'), f: c.days / c.n },
    c.steps >= 1000 && { id: 'pas', n: nf(Math.floor(c.steps / 100) * 100), t: tx('pas'), f: c.steps / 3e5 },
    c.sessions && { id: 'seances', n: nf(c.sessions), t: txn(c.sessions, 'séance de sport', 'séances de sport'), f: c.sessions / 16 },
    c.streak >= 3 && c.streak < c.n && { id: 'serie', n: nf(c.streak), t: tx('jours de suite'), f: c.streak / 30 },
    c.rec.length && { id: 'records', n: nf(c.rec.length), t: txn(c.rec.length, 'record battu', 'records battus'), f: c.rec.length / 6 },
    c.badges.length && { id: 'trophees', n: nf(c.badges.length), t: txn(c.badges.length, 'trophée gagné', 'trophées gagnés'), f: c.badges.length / 8 }
  ].filter(Boolean);
}
/* Ce que dit Rex : [titre, phrase]. */
function moisMot(c) {
  if (!c.fini) return [tx('Ton mois prend forme'), tx('Il se remplit au fil des jours. Le bilan complet arrive le 1er du mois prochain.')];
  const plein = c.days === c.n && c.n >= 28, titre = plein ? tx('Un mois complet !') : c.days / c.n >= 0.6 ? tx('Quel beau mois !') : tx('Un mois de plus ensemble !');
  if (plein) return [titre, tx('Pas un seul jour oublié. Je suis bluffé.')];
  const a = moisCard(Calc.moisPlus(c.m, -1)), G = a && a.days >= MOIS_MIN ? [ // la plus belle progression, en proportion
    [Math.floor((c.steps - a.steps) / 100) * 100, a.steps, 1000, n => tx('{n} pas de plus que le mois d’avant. Mes pattes l’ont senti !', { n: nf(n) })],
    [c.sessions - a.sessions, a.sessions, 1, n => txn(n, '{n} séance de plus que le mois d’avant. On devient costauds !', '{n} séances de plus que le mois d’avant. On devient costauds !')],
    [c.days - a.days, a.days, 1, n => txn(n, '{n} jour noté de plus que le mois d’avant. Belle régularité !', '{n} jours notés de plus que le mois d’avant. Belle régularité !')]
  ].filter(x => x[0] >= x[2]).sort((x, y) => y[0] / Math.max(1, y[1]) - x[0] / Math.max(1, x[1]))[0] : null;
  return [titre, G ? G[3](G[0]) : tx('Voilà tout ce que tu as fait, jour après jour.')];
}
function moisView() {
  const L = Calc.moisNotes(state, today()); if (!L.includes(moisQ)) moisQ = moisDefaut();
  const c = moisQ && moisCard(moisQ), tete = subHead(tx('Bilan du mois'));
  if (!c) { view.innerHTML = `${tete}<section class="verdict">${rex('side')}<h1>${tx('Ton premier bilan arrive')}</h1><p>${tx('Note une pesée, un repas ou une séance, et je m’occupe du reste.')}</p></section>`; $('#pb').onclick = () => { pview = null; render(); }; return; }
  const i = L.indexOf(moisQ), S = moisStats(c), M = moisMot(c), B = Calc.badges(state, today()).filter(b => c.badges.includes(b.id)), P = k => wt(k, imperial ? 0 : k % 1 ? 1 : 0);
  const fait = [
    c.best && `<div class="frow"><span>${tx('Ta plus grosse journée de marche')}<small>${dt(c.best.d)}</small></span><b>${nf(c.best.s)} ${tx('pas')}</b></div>`,
    ...c.rec.slice(0, 3).map(r => `<div class="frow"><span>${esc(exLbl(r.n))}<small>${tx('Record battu le {d}', { d: dt(r.d) })}</small></span><b>${r.r} × ${P(r.k)}</b></div>`),
    c.defis.n && `<div class="frow"><span>${tx('Défi de pas')}<small>${txn(c.defis.n, '{n} défi terminé', '{n} défis terminés')}</small></span>${c.defis.v ? `<b>${txn(c.defis.v, '{n} victoire', '{n} victoires')}</b>` : ''}</div>`,
    B.length && `<button class="frow" id="mtro"><span>${tx('Trophées')}<small class="medals">${B.map(b => badgeSvg(b.id)).join('')}</small></span><b aria-hidden="true">›</b></button>`
  ].filter(Boolean);
  view.innerHTML = `${tete}<div class="row between day"><button id="mprev" aria-label="${tx('Mois précédent')}" ${i > 0 ? '' : 'disabled'}>‹</button><h2 class="mnom">${moisNom(c.m)}</h2><button id="mnext" aria-label="${tx('Mois suivant')}" ${i < L.length - 1 ? '' : 'disabled'}>›</button></div>
    <section class="verdict">${rex('side')}<h1>${M[0]}</h1><p>${M[1]}</p></section>
    <section class="mtiles">${S.map(s => `<div class="card"><b>${s.n}</b><small>${s.t}</small></div>`).join('')}</section>
    ${c.days >= MOIS_MIN ? `<button class="btn" id="mcar">${tx('Partager mon mois avec Rex')}</button>` : `<p class="small mut">${txn(MOIS_MIN - c.days, 'Encore {n} jour noté pour créer ta carte à partager.', 'Encore {n} jours notés pour créer ta carte à partager.')}</p>`}
    ${fait.length ? `<h2>${tx('Tes temps forts')}</h2><section class="card list">${fait.join('')}</section>` : ''}
    <section class="card list" style="margin-top:24px"><button class="frow" id="mst"><span>${tx('Mes stats')}${lockAdj() ? ` ${CROWN}` : ''}<small>${tx('Ton poids et tes calories, mois par mois')}</small></span><b aria-hidden="true">›</b></button></section>`;
  moisLu(c.m); // regardé : plus d'annonce sur Jour
  $('#pb').onclick = () => { pview = moisQ = null; render(); };
  $('#mprev').onclick = () => { moisQ = L[i - 1]; render(); }; $('#mnext').onclick = () => { moisQ = L[i + 1]; render(); };
  if ($('#mcar')) $('#mcar').onclick = () => carteOuvre('mois', c.m);
  if ($('#mtro')) $('#mtro').onclick = () => { pview = 'trophees'; render(); };
  $('#mst').onclick = () => { pview = 'stats'; render(); };
}
/* L'annonce sur Jour, une fois par mois. */
function moisAnnonce(m) {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="moisc" style="margin-bottom:16px"><b>${tx('Ton bilan du mois est prêt')}</b><p class="small" style="margin:4px 0 12px">${moisTexte(moisCard(m))}</p><button class="btn" id="moisY">${tx('Voir mon mois')}</button><button class="btn ghost" id="moisN">${tx('Plus tard')}</button></section>`);
  $('#moisY').onclick = () => { moisQ = m; tab = 'profil'; pview = 'mois'; render(); };
  $('#moisN').onclick = () => { moisLu(m); $('#moisc').remove(); toast(tx('Tu le retrouveras dans ton Profil.')); };
}
