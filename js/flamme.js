/* ---------- La flamme de Rex ----------
   Un petit feu qui grandit d'un jour chaque fois qu'on note quelque chose. Le matin, elle dort ; la première note du jour la réveille, avec des étincelles.
   Un oubli : Rex met une bûche, et elle continue. Plus de bûche : elle s'endort, sans reproche, et le record reste. Les règles sont dans Calc.flamme.
   Elle change de couleur en grandissant (7, 30, 100, 365 jours), et chaque palier passé pour la première fois donne un œuf. */
const FLAMME = 'palier.flamme'; // { d : dernier jour où l'allumage a été montré, m : dernier palier fêté } sur ce téléphone
const FEU = [['#9DB8AB', '#C6D8CE', '#5F7A6E'], ['#FF6A3D', '#FFC93C'], ['#EE3E22', '#FFB02E'], ['#7A5CF0', '#FF9EDB'], ['#1F74F2', '#8FE6FF'], ['#17A06B', '#E4FF8A']]; // endormie, puis une paire par forme
const feuSvg = (forme, eveil = true, cls = '') => {
  const [a, b, x = '#16092B'] = FEU[eveil ? Math.max(1, forme) : 0];
  const yeux = eveil ? `<g class="fy" fill="${x}"><ellipse cx="13" cy="21.6" rx="1.35" ry="1.8"/><ellipse cx="19" cy="21.6" rx="1.35" ry="1.8"/></g><path d="M14.2 24.9a2 2 0 0 0 3.6 0z" fill="${x}"/>`
    : `<path d="M11.5 21.8q1.5 1.3 3 0M17.5 21.8q1.5 1.3 3 0" fill="none" stroke="${x}" stroke-width="1.2" stroke-linecap="round"/>`;
  return `<svg class="feu${eveil ? ' vif' : ''}${cls ? ' ' + cls : ''}" viewBox="0 0 32 32" aria-hidden="true"><path class="fa" fill="${a}" d="M17.5 1.5C18.5 7.5 27 11 27 20A11 11 0 0 1 5 20C5 15.7 7.2 13 8.8 10.2C9.6 12.2 10.5 13.3 12 13.9C11.5 9.2 13.5 4.6 17.5 1.5Z"/><path class="fb" fill="${b}" d="M16.5 13.2C17 16.2 22.4 17.7 22.4 23A6.4 6.4 0 0 1 9.6 23C9.6 20.2 11.6 19 12.3 16.9C13.3 17.4 13.9 18 14.3 18.7C14.7 16.7 15.2 14.8 16.5 13.2Z"/>${yeux}</svg>`;
};
const BUCHE = '<svg class="buche" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7.5" width="17" height="9" rx="4.5" fill="#8a5a34"/><path d="M7 10.7h6M9.5 13.5h5" stroke="#6b4325" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="18" cy="12" rx="3.5" ry="4.5" fill="#e8bd86"/><ellipse cx="18" cy="12" rx="1.5" ry="2.1" fill="none" stroke="#a8753f" stroke-width="1.1"/></svg>';
const feuJours = n => txn(n, '{n} jour de flamme', '{n} jours de flamme');
const feuVu = () => { try { return JSON.parse(localStorage.getItem(FLAMME)) || {}; } catch { return {}; } };
const feuGarde = o => { try { localStorage.setItem(FLAMME, JSON.stringify({ ...feuVu(), ...o })); } catch { /* stockage plein */ } };
/* Un rond par jour : allumé, gardé par une bûche, ou vide. */
const feuRond = (f, d) => { const t = today(), on = Calc.noteJour(state, d); return `<i class="${on ? 'on' : f.gel.includes(d) ? 'gel' : d === t ? 'att' : ''}${d === t ? ' auj' : ''}">${!on && f.gel.includes(d) ? BUCHE : ''}</i>`; };
const feuDit = f => f.jour ? (f.prochain && f.prochain - f.n <= 14 ? txn(f.prochain - f.n, 'Encore {n} jour et un œuf t’attend', 'Encore {n} jours et un œuf t’attend') : tx('Allumée pour aujourd’hui'))
  : f.n ? tx('Note ta journée et elle se rallume') : f.record ? tx('Elle dort. Une note et elle repart.') : tx('Un repas, une pesée ou une séance suffit');

/* La bande de la page Jour. */
function feuBande() {
  const f = Calc.flamme(state, today()), t = today();
  return `<button type="button" class="feub" id="feub" aria-haspopup="dialog" data-forme="${f.forme}">${feuSvg(f.forme, f.jour)}<span class="fbt"><b>${f.n ? feuJours(f.n) : tx(f.record ? 'Ta flamme dort' : 'Allume ta flamme')}</b><small>${feuDit(f)}</small></span><span class="fbj" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => feuRond(f, Calc.addDays(t, i - 6))).join('')}</span></button>`;
}
function feuBind() { const b = $('#feub'); if (b) b.onclick = feuOuvre; }
/* Après une note qui ne redessine pas la page : la bande suit. */
function feuMaj() { const b = $('#feub'); if (!b) return; const v = document.activeElement === b; b.outerHTML = feuBande(); feuBind(); if (v) $('#feub').focus({ preventScroll: true }); }

/* La fiche : les quatre dernières semaines, les bûches, le record et la suite. */
function feuOuvre() {
  const t = today(), f = Calc.flamme(state, t), d = document.createElement('dialog'), lundi = Calc.addDays(Calc.monday(t), -21), J = [...Array(7)].map((_, i) => dt(Calc.addDays(lundi, i), { weekday: 'narrow' }));
  const avant = [0, ...Calc.PALIERS].filter(x => x <= f.record).at(-1), pct = f.prochain ? Math.min(100, Math.max(0, f.n / f.prochain * 100)) : 100;
  d.className = 'sheet feuf'; d.tabIndex = -1; d.setAttribute('aria-labelledby', 'feut');
  d.innerHTML = `<div class="grab" aria-hidden="true"></div>${feuSvg(f.forme, f.jour, 'big')}<h2 id="feut">${f.n ? feuJours(f.n) : tx(f.record ? 'Ta flamme dort' : 'Allume ta flamme')}</h2>
    <p class="mut">${f.jour ? tx('Allumée pour aujourd’hui. Rex veille dessus.') : f.n ? tx('Note un repas, une pesée ou une séance, et elle grandit d’un jour.') : f.record ? tx('Rien n’est perdu : ton record reste à toi. Une note et elle repart.') : tx('Note un repas, une pesée ou une séance, et elle s’allume.')}</p>
    <div class="feug" role="img" aria-label="${tx('Les 4 dernières semaines')}">${J.map(x => `<small>${x}</small>`).join('')}${Array.from({ length: 28 }, (_, i) => { const j = Calc.addDays(lundi, i); return j > t ? '<i class="ap"></i>' : feuRond(f, j); }).join('')}</div>
    <div class="feul"><span>${BUCHE}<b>${nf(f.b)}</b><small>${txn(f.b, 'bûche en réserve', 'bûches en réserve')}</small></span><span>${feuSvg(Math.max(1, [1, 7, 30, 100, 365].filter(x => f.record >= x).length))}<b>${nf(f.record)}</b><small>${tx('Ton record')}</small></span></div>
    <p class="small mut">${tx('Tu oublies un jour ? Rex met une bûche et ta flamme continue. Tu en gagnes une tous les 7 jours notés, 2 au plus.')}</p>
    ${f.prochain ? `<div class="feun">${OEUF_ICO}<div><b>${tx('À {n} jours, un œuf de plus', { n: nf(f.prochain) })}</b><span class="meter"><i style="width:${pct}%"></i></span></div></div>` : ''}
    ${NATIF && !localStorage.getItem(RAPPEL) ? `<button class="btn ghost" data-rap>${tx('Me prévenir le soir si j’oublie')}</button>` : ''}${f.n >= 7 ? `<button class="btn ghost" data-part>${tx('Partager ma flamme')}</button>` : ''}<button class="btn" data-ok>${tx('Fermer')}</button>`;
  document.body.append(d); d.showModal(); d.focus({ preventScroll: true }); buzz();
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = async e => {
    if (e.target === d || e.target.closest('[data-ok]')) return close();
    if (e.target.closest('[data-part]')) { d.remove(); return carteOuvre('serie'); }
    if (e.target.closest('[data-rap]')) { const b = e.target.closest('[data-rap]'); if (await rappelOn()) { localStorage.setItem(RAPASK, '1'); b.remove(); toast(tx('Rappel du soir activé')); } else toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000); }
  };
  d.oncancel = e => { e.preventDefault(); close(); };
}

/* Avant chaque enregistrement (save, dans core.js) : le record monte. Renvoie ce qu'il y a à montrer. */
function flammeMaj() {
  const f = Calc.flamme(state, today()), vu = feuVu(), passe = Calc.PALIERS.filter(x => x <= f.record && x > (vu.m || 0)).at(-1) || 0;
  if (f.record > (state.flamme || 0)) state.flamme = f.record;
  return { f, palier: passe, allume: f.jour && vu.d !== today() };
}
/* Après : l'allumage du jour, ou la fête d'un palier. autre : une autre fête vient de partir (un trophée), le palier se dit alors dans l'allumage. */
function flammeFete({ f, palier, allume }, autre) {
  feuMaj(); if (!palier && !allume) return;
  feuGarde({ ...(allume ? { d: today() } : {}), ...(palier ? { m: palier } : {}) });
  if (!palier || autre) return feuAllume(f, palier);
  oeufVu = Calc.oeufs(state).dispo; // l'œuf est annoncé dans la fête
  setTimeout(() => fete({ icon: feuSvg([1, 7, 30, 100, 365].filter(x => palier >= x).length), act: 'joy', title: feuJours(palier), text: tx([30, 100, 365].includes(palier) ? 'Ta flamme change de couleur, et Rex t’a trouvé un œuf.' : 'Ta flamme grandit, et Rex t’a trouvé un œuf.'),
    btn: tx('Ouvrir l’œuf'), onOk: () => oeufOuvrir(), ...(f.n >= 7 ? { plus: tx('Partager'), onPlus: () => carteOuvre('serie') } : {}), alt: tx('Plus tard') }), 900);
}
/* L'allumage : une pastille descend du haut, la flamme ouvre les yeux, des étincelles partent et le compte monte d'un. Elle attend que l'écran soit libre et ne bloque rien. */
let feuT;
function feuAllume(f, palier) {
  clearTimeout(feuT); const fin = Date.now() + 9e4;
  const libre = () => state && !touring && !food && !abo && !draft && !login && !document.hidden && !oeufPont && !$('#fete') && !document.querySelector('dialog[open]');
  const essai = () => {
    if (!libre()) { if (Date.now() < fin) feuT = setTimeout(essai, 400); return; }
    $('#feua')?.remove(); const el = document.createElement('div'), hier = f.gel.includes(Calc.addDays(today(), -1)); el.id = 'feua'; el.setAttribute('role', 'status');
    el.innerHTML = `<span class="fav" aria-hidden="true">${feuSvg(f.forme, false, 'dort')}${feuSvg(f.forme, true, 'leve')}${Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36 + 8}deg;--l:${26 + i % 3 * 9}px;--c:${FEU[f.forme][i % 2]}"></i>`).join('')}</span><span><b>${feuJours(f.n)}</b><small>${palier ? tx('Et un œuf de plus pour toi !') : f.n === 1 ? tx(f.record > 1 ? 'Ta flamme est repartie !' : 'Ta flamme est allumée !') : hier ? tx('Rex avait mis une bûche. Elle continue !') : tx('Elle brûle pour aujourd’hui')}</small></span>`;
    document.body.append(el); setTimeout(() => buzz('success'), 450); $('#feub .feu')?.classList.add('saute');
    feuT = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3000);
  };
  feuT = setTimeout(essai, 700);
}
