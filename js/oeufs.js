/* ---------- Les œufs de Rex ----------
   Un œuf à casser, une carte dedans : des couleurs, des accessoires et les skins, qui ne se trouvent que là. Un double se change en os, à dépenser à la boutique. Les règles, le contenu et les prix sont dans Calc (OEUFS, BOUTIQUE, oeufs, oeufOuvre, achete).
   L'œuf a sa propre page (oeuf/), ouverte par-dessus l'appli en plein écran et retirée après : elle ne pèse rien le reste du temps. Elle passe par oeufPont pour tout ce qui touche au suivi. */
const OEUF_ICO = '<svg class="oeufi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c4.300 0 8 6.300 8 11.600C20 18.500 16.500 22 12 22s-8-3.500-8-8.400C4 8.300 7.700 2 12 2z" fill="#2fb98a" stroke="#157a56" stroke-width="1.6"/><g fill="#157a56"><circle cx="9" cy="9.500" r="1.700"/><circle cx="14.800" cy="12.500" r="2.100"/><circle cx="9.300" cy="16.300" r="1.900"/></g></svg>';
/* L'os de la boutique : deux passages, le trait d'abord, pour que le tour soit net. */
const OS_ICO = (d => `<svg class="osi" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-38 12 12)"><g fill="#16092b" stroke="#16092b" stroke-width="3.2">${d}</g><g fill="#fff4d8">${d}</g></g></svg>`)('<rect x="6" y="9.900" width="12" height="4.200"/><circle cx="5.200" cy="9.500" r="2.700"/><circle cx="5.200" cy="14.500" r="2.700"/><circle cx="18.800" cy="9.500" r="2.700"/><circle cx="18.800" cy="14.500" r="2.700"/>');
const osDit = n => n === 1 ? tx('1 os') : tx('{n} os', { n: nf(n) }); // en français, un os et des os : le même mot
const oeufA = (s, v) => (state?.eus || []).includes(s + ':' + v); // trouvé dans un œuf, ou acheté avec ses os : à soi, avec ou sans Premium
const osPrix = (s, v) => oeufA(s, v) ? 0 : Calc.BOUTIQUE[s + ':' + v] || 0; // son prix à la boutique, tant qu'on ne l'a pas
const oeufDans = (s, v) => Calc.OEUFS.some(L => L.includes(s + ':' + v));
/* Les 9 raretés, de la plus courante à la plus rare, dans l'ordre de Calc.OEUFS : leur nom, leur couleur et celle du texte dessus. */
const RARETES = [['Caillou', '#A3B5AC'], ['Squelette', '#FFFBF0'], ['Ambre', '#FFB21F'], ['Fossile', '#5B97F5'], ['Cristal', '#8250E0', '#FFF'], ['Volcan', '#D9341A', '#FFF'], ['Météorite', '#2A1A78', '#FFF'], ['Big Bang', '#FF5FA0'], ['Extinction', '#0B0614', '#FFF1D6']].map(([nom, c, encre = '#16092B']) => ({ nom, c, encre }));
const rareteDe = (s, v) => RARETES[Calc.OEUFS.findIndex(L => L.includes(s + ':' + v))];
const BOUTIQUE_NOM = { nom: 'Boutique', c: '#2FB98A', encre: '#16092B' }; // ce qui ne se trouve que là a sa propre couleur de carte
const rareteDit = (s, v) => (r => r ? `<em class="rar" style="background:${r.c};color:${r.encre}">${tx(r.nom)}</em>` : '')(rareteDe(s, v) || Calc.BOUTIQUE[s + ':' + v] && BOUTIQUE_NOM);
let oeufPont = null;
function oeufOuvrir(depart = '') {
  if (oeufPont) return;
  balade.stop(); buzz();
  const f = document.createElement('iframe'), avant = document.activeElement; f.id = 'oeuf'; f.title = tx('L’œuf de Rex'); f.allow = 'autoplay';
  const css = getComputedStyle(document.documentElement), nuit = css.colorScheme === 'dark';
  oeufPont = window.oeufPont = {
    depart, contenu: Calc.OEUFS, raretes: RARETES, boutique: Calc.BOUTIQUE, enseigne: BOUTIQUE_NOM, oeufPrix: Calc.OEUF_PRIX, tx, txn, nf, osDit, os: OS_ICO, oeuf: OEUF_ICO, langue: () => lang, force: () => window.oeufEssai ?? -1, essai: !!window.oeufLent, // les deux derniers : pour les contrôles (une rareté, 0 à 8, ou une carte, « p:ocean »)
    couleurs: () => ({ nuit, ...Object.fromEntries(['bg', 'card', 'ink', 'mut', 'btn', 'on', 'wash'].map(k => [k, css.getPropertyValue('--' + k).trim()])) }),
    marges: () => { const s = document.createElement('div'); s.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)'; document.body.append(s); const c = getComputedStyle(s), m = { haut: parseFloat(c.paddingTop) || 0, bas: parseFloat(c.paddingBottom) || 0 }; s.remove(); return m; },
    compte: () => Calc.oeufs(state), eus: () => state.eus || [], dino: () => myDino(), doigt: w => suitDoigt(w, document.documentElement.classList.contains('doigt')),
    ouvert(eus, os) { const o = state; state = Calc.oeufOuvre(state, eus, os); if (save()) return true; state = o; return false; },
    achete(quoi) { const o = state, n = Calc.achete(state, quoi); if (!n) return false; state = n; if (save()) return true; state = o; return false; },
    porte: (s, v) => dinoMet(myDino(), s, v),
    met(s, v) { // seulement quand on touche une carte de la collection : un skin gagné est rangé, jamais mis tout seul
       state.dino = dinoAvec(myDino(), s, oeufPont.porte(s, v) ? DINO_DEF[s] : v); save(); mesure('rex'); return myDino(); },
    vibre(m) { if (NATIF) buzz(Array.isArray(m) ? 'success' : 'light'); else try { navigator.vibrate?.(m); } catch { /* pas de vibreur */ } },
    ferme() {
      if (!oeufPont) return; oeufPont = window.oeufPont = null; f.classList.add('out'); document.body.classList.remove('oeuf'); setTimeout(() => { f.remove(); feteShow(); }, 220); oeufVu = Calc.oeufs(state).dispo; // un œuf acheté et gardé pour plus tard n'est pas une nouvelle
      pushStats().catch(() => {}); render(false); avant?.focus?.({ preventScroll: true }); // les amis voient le nouveau look
    }
  };
  f.onload = () => f.focus(); f.src = 'oeuf/index.html'; document.body.classList.add('oeuf'); document.body.append(f);
}
const oeufDansDit = n => txn(n, 'Prochain œuf dans {n} jour noté.', 'Prochain œuf dans {n} jours notés.');
let oeufVu = null; // combien d'œufs attendaient au dernier passage
/* La carte des œufs : en haut de « Mon dino », et sur Jour quand un œuf attend. */
function oeufCarte(jour) {
  const o = Calc.oeufs(state); oeufVu ??= o.dispo; if (jour && !o.dispo) return '';
  return `<section class="card oeufc${o.dispo ? ' pret' : ''}" id="oeufc"><svg class="oeufg" viewBox="0 0 24 24" aria-hidden="true">${OEUF_ICO.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><div><b class="ot">${o.dispo ? txn(o.dispo, '{n} œuf à ouvrir', '{n} œufs à ouvrir') : tx('Les œufs de Rex')}</b><p class="small mut">${o.dispo ? tx('Une carte dedans, et parfois un skin rare.') : `${oeufDansDit(o.dans)} ${tx('Un poids, un repas ou une séance, et le jour compte.')}`}</p>
    <div class="oeufb">${o.dispo ? `<button class="btn" data-oeuf>${tx('Ouvrir')}</button>` : ''}${jour ? '' : `<button class="btn ghost" data-coll>${tx('Collection')}, ${tx('{a} sur {b}', { a: o.n, b: o.sur })}</button><button class="btn ghost" data-bout>${tx('Boutique')}, ${osDit(o.os)}</button>`}</div></div></section>`;
}
function oeufBind() { view.querySelectorAll('[data-oeuf]').forEach(b => b.onclick = () => oeufOuvrir()); view.querySelectorAll('[data-coll]').forEach(b => b.onclick = () => oeufOuvrir('collection')); view.querySelectorAll('[data-bout]').forEach(b => b.onclick = () => oeufOuvrir('boutique')); }
/* Un skin pas encore trouvé, ou un objet de la boutique, montré sur son propre Rex : le premier se trouve dans un œuf, le second s'achète avec des os. */
function oeufFiche(s, v) {
  const nom = tx(s === 'c' ? DINO_COL[v][0] : DINO_ACC[s][v]), prix = osPrix(s, v), o = Calc.oeufs(state), d = document.createElement('dialog'); d.className = 'sheet essai'; d.setAttribute('aria-label', nom);
  d.innerHTML = `<div class="grab" aria-hidden="true"></div>${dinoSvg(dinoAvec(myDino(), s, v), { xmas: false, cls: 'big' })}<b>${nom}</b>${rareteDit(s, v)}<p class="small mut">${prix ? tx('Il est à la boutique, pour {n}. Les os viennent de tes doubles.', { n: osDit(prix) }) : `${tx('Ce skin se trouve dans les œufs. Il ne s’achète pas.')} ${o.dispo ? '' : oeufDansDit(o.dans)}`}</p>${prix ? `<button class="btn" data-oui>${tx('Voir la boutique')}</button>` : o.dispo ? `<button class="btn" data-oui>${tx('Ouvrir un œuf')}</button>` : ''}<button class="btn ghost" data-non>${tx('Fermer')}</button>`;
  document.body.append(d); d.showModal();
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-non]')) close(); else if (e.target.closest('[data-oui]')) { d.remove(); oeufOuvrir(prix ? 'boutique' : ''); } };
  d.oncancel = e => { e.preventDefault(); close(); };
}
/* Après un enregistrement : un œuf vient d'arriver ? On le dit une fois, sans rien ouvrir. */
function oeufArrive() {
  const n = Calc.oeufs(state).dispo, avant = oeufVu; oeufVu = n;
  if (avant !== null && n > avant && !oeufPont) setTimeout(() => { if (!oeufPont && !abo && state) toast(tx('Un œuf t’attend !'), 5000, [tx('Ouvrir'), () => oeufOuvrir()]); }, 2600);
}
