/* ---------- Mes micros (gratuit) ----------
   Fibres, sucres, sel, minéraux et vitamines des aliments notés, face aux repères officiels (Calc.microRef).
   La table (micros-xx.js) se charge seulement à l'ouverture de la page. Un aliment sans valeur n'est jamais compté comme zéro :
   la page dit combien d'aliments sont pris en compte, et « ≥ » quand il en manque. */
let microsP = null, microT = null, micSpan = 1, micOpen = null;
const MICROS_FILES = lang === 'fr-CA' ? ['fr', 'fr-CA'] : [lang];
function loadMicros() {
  return microsP ||= Promise.all(MICROS_FILES.map(l => self.MICROS?.[l] ? null : new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = `micros-${l}.js`; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error('micros')); }; document.head.append(s);
  }))).then(() => { microT = Calc.microTable(...MICROS_FILES.map(l => self.MICROS[l])); }).catch(e => { microsP = null; throw e; });
}
// [clé, nom, unité, décimales, où en trouver]
const MIC = [
  ['À surveiller', [
    ['fi', 'Fibres', 'g', 1, 'Légumineuses, pain complet, flocons d’avoine, framboises, légumes.'],
    ['sa', 'Sel', 'g', 1, 'Le pain, le fromage, la charcuterie et les plats préparés en apportent le plus. Le sel ajouté à table compte seulement si tu le notes.'],
    ['su', 'Sucres', 'g', 0, 'Tous les sucres, même ceux des fruits et du lait : ce total n’a pas de repère officiel.']]],
  ['Minéraux', [
    ['ca', 'Calcium', 'mg', 0, 'Lait, yaourt, fromage, amandes, eaux riches en calcium.'],
    ['fe', 'Fer', 'mg', 1, 'Viande rouge, moules, lentilles, haricots, tofu.'],
    ['mg', 'Magnésium', 'mg', 0, 'Noix et graines, chocolat noir, légumineuses, céréales complètes.'],
    ['po', 'Potassium', 'mg', 0, 'Pommes de terre, légumineuses, banane, fruits secs, légumes.'],
    ['zn', 'Zinc', 'mg', 1, 'Viande, fruits de mer, fromage, graines de courge, légumineuses.']]],
  ['Vitamines', [
    ['va', 'Vitamine A', 'µg', 0, 'Carottes, patate douce, épinards, œufs, beurre.'],
    ['vc', 'Vitamine C', 'mg', 0, 'Poivron, kiwi, agrumes, fraises, brocoli.'],
    ['vd', 'Vitamine D', 'µg', 1, 'Poissons gras, œufs, produits enrichis. Le soleil en apporte aussi : ce repère vaut quand on s’expose peu.'],
    ['ve', 'Vitamine E', 'mg', 1, 'Huile de tournesol, amandes, noisettes, avocat.'],
    ['b9', 'Vitamine B9', 'µg', 0, 'Légumes verts, légumineuses, agrumes, œufs.'],
    ['b12', 'Vitamine B12', 'µg', 1, 'Viande, poisson, œufs, produits laitiers. Sans aucun produit animal, il faut un complément : demande à ton médecin.']]]
];
function microsView() {
  const head = subHead(tx('Mes micros'), 'fb'), back = () => { $('#fb').onclick = () => { food = null; render(); }; };
  if (!microT) {
    view.innerHTML = `${head}<p class="mut" role="status" style="padding:20px 0;text-align:center">${tx('Chargement des aliments…')}</p>`; back();
    const here = $('#fb');
    loadMicros().then(() => { if (here.isConnected) render(false); }, () => {
      if (!here.isConnected) return;
      view.innerHTML = `${head}<p role="status" style="padding:20px 0 12px;text-align:center">${tx('Les aliments n’ont pas pu se charger. Vérifie ta connexion.')}</p><button class="btn ghost" id="fre">${tx('Réessayer')}</button>`; back();
      $('#fre').onclick = () => render(false);
    });
    return;
  }
  const S = Calc.microDays(state, day, microT, micSpan), R = Calc.microRef(state.profile), all = MIC.flatMap(g => g[1]);
  const val = (v, u, d) => `${nf(v, d && v >= 0.05 && v < 100 ? d : 0)} ${u}`, seen = (a, b) => tx('Aliments pris en compte : {a} sur {b}.', { a: nf(a), b: nf(b) });
  const row = ([k, name, u, d, where]) => {
    const x = S[k], ref = R[k], pct = ref ? x.v / ref * 100 : null, max = k === 'sa';
    return `<details class="mic" data-k="${k}"${micOpen === k ? ' open' : ''}><summary><span class="row between"><b>${tx(name)}</b><span>${x.n ? `<b>${x.ok ? '' : '≥ '}${val(x.v, u, d)}</b>` : `<b>–</b>`}${ref ? ` <small>/ ${max ? tx('max {n}', { n: val(ref, u, 0) }) : val(ref, u, ref % 1 ? 1 : 0)}</small>` : ''}</span></span>${ref ? `<span class="meter${max ? pct > 100 ? ' over' : '' : pct >= 100 ? ' full' : ''}"><i style="width:${Math.min(100, pct)}%"></i></span>` : ''}</summary>
      <div class="small">${pct != null && x.n ? `<p>${tx('{n} % du repère par jour.', { n: nf(pct) })}${max ? ` ${tx('Soit {n} mg de sodium.', { n: nf(x.v * 400) })}` : ''}</p>` : ''}${x.top.length ? `<p>${tx('Surtout :')} ${x.top.map(t => `${esc(nom(t[0]))} (${val(t[1], u, d)})`).join(' · ')}</p>` : ''}<p>${max || k === 'su' ? '' : `${tx('Où en trouver :')} `}${tx(where)}</p>${x.n < S.n ? `<p>${seen(x.n, S.n)}</p>` : ''}</div></details>`;
  };
  const miss = [...new Set((() => { const L = []; for (let i = 0; i < micSpan; i++) L.push(...Calc.dayFoods(state.entries[Calc.addDays(day, -i)])); return L; })().filter(it => !Object.keys(Calc.microItem(it, microT, state.recipes)).length).map(it => it.n))];
  // Les plus bas : seulement sur la semaine, et pour ce qui est connu dans presque tous les aliments
  const low = micSpan > 1 && S.days >= 3 ? all.filter(([k]) => R[k] && !['sa', 'vd'].includes(k) && S[k].n >= S.n * 0.8 && S[k].v < R[k] * 0.7).sort((a, b) => S[a[0]].v / R[a[0]] - S[b[0]].v / R[b[0]]).slice(0, 3) : [];
  const t = today(), when = day === t ? tx('Aujourd’hui') : day === Calc.addDays(t, -1) ? tx('Hier') : dt(day, { weekday: 'short', day: 'numeric', month: 'short' });
  view.innerHTML = `${head}<div class="seg" style="margin-top:0"><button data-sp="1" aria-pressed="${micSpan === 1}">${esc(when)}</button><button data-sp="7" aria-pressed="${micSpan === 7}">${tx('7 jours')}</button></div>`
    + (!S.n ? `<p class="mut" style="padding:20px 0;text-align:center">${tx('Note un aliment pour voir tes micros.')}</p>` : `<section class="card"><p>${micSpan > 1 ? `${txn(S.days, 'Moyenne par jour, sur {n} jour noté.', 'Moyenne par jour, sur {n} jours notés.')} ` : ''}${seen(S.connus, S.n)}</p>
      ${miss.length ? `<p class="small mut" style="margin-top:6px">${tx('Sans données : {l}. Les vrais totaux sont donc plus hauts.', { l: esc(miss.slice(0, 4).map(n => nom(n)).join(', ')) + (miss.length > 4 ? ` (+${miss.length - 4})` : '') })}</p>` : ''}
      ${low.length ? `<p style="margin-top:6px">${tx('Les plus loin du repère : {l}. Touche une ligne pour savoir où en trouver.', { l: low.map(x => tx(x[1])).join(', ') })}</p>` : ''}
      ${all.some(([k]) => S[k].n && !S[k].ok) ? `<p class="small mut" style="margin-top:6px">${tx('« ≥ » veut dire « au moins » : la valeur manque pour certains aliments.')}</p>` : ''}</section>
      ${MIC.map(([g, L]) => `<h2>${tx(g)}</h2><section class="card list">${L.map(row).join('')}</section>`).join('')}`)
    + `<p class="mut small" style="margin-top:20px">${tx('Ce sont des estimations, pas un bilan de santé : être sous un repère quelques jours ne veut pas dire que tu manques de quelque chose. Les compléments ne sont pas comptés.')}</p>
      <p class="mut small" style="margin-top:8px">${tx('Repères pour un adulte de ton âge et de ton sexe (EFSA 2017, et OMS pour le sel). Ils changent pendant une grossesse, un allaitement ou une maladie. Dans ce cas, demande à ton médecin.')}</p>
      <p class="mut small" style="margin-top:8px">${tx('Valeurs des aliments : Ciqual 2025 (Anses), USDA FoodData Central, base suisse des valeurs nutritives (OSAV). Produits scannés : Open Food Facts.')}</p>`;
  back();
  view.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { micSpan = +b.dataset.sp; render(false); });
  view.querySelectorAll('.mic').forEach(d => d.ontoggle = () => { if (d.open) { micOpen = d.dataset.k; view.querySelectorAll('.mic[open]').forEach(o => { if (o !== d) o.open = false; }); } else if (micOpen === d.dataset.k) micOpen = null; });
}
