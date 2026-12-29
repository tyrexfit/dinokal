/* ---------- Jour ---------- */
function put(d, field, v) {
  const before = state.entries[d], e = { ...before };
  if (v === null) delete e[field]; else e[field] = v;
  if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
  if (save()) return true;
  if (before) state.entries[d] = before; else delete state.entries[d];
  return false;
}
function updateCard() { // plan calculé avec d'anciens réglages : on propose, on n'impose pas
  const w = Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()); if (!w) return;
  // Depuis la version 2, les calories n'ont pas changé, seulement la répartition : on garde les calories (déjà ajustées par les bilans) et la date du plan.
  const o0 = state.plan, split = o0.cv >= 2, np = split ? { ...o0, ...Calc.macros(o0.kcal, state.profile, w), cv: Calc.CALC_VERSION } : Calc.computePlan(state.profile, w), old = o0.kcal;
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="upd" style="margin-bottom:16px"><b>${split ? tx('Protéines, lipides, glucides : nouveaux repères') : tx('Les calculs ont été vérifiés')}</b><p class="small" style="margin:4px 0 12px">${split ? tx('Je te conseille {p} g de protéines, {f} g de lipides et {c} g de glucides, au lieu de {p0}, {f0} et {c0}. Tes calories ne changent pas.', { p: np.p, f: np.f, c: np.c, p0: o0.p, f0: o0.f, c0: o0.c }) : tx('Ton objectif recalculé est de {k} kcal et {p} g de protéines, au lieu de {k0} kcal et {p0} g.', { k: nf(np.kcal), p: np.p, k0: nf(old), p0: state.plan.p })}</p><button class="btn" id="updY">${tx('Mettre à jour')}</button><button class="btn ghost" id="updN">${tx('Garder mon plan')}</button></section>`);
  const apply = (plan, planDate) => { const o = state; state = { ...state, plan, planDate }; if (save()) render(false); else state = o; };
  $('#updY').onclick = () => apply(np, split ? state.planDate : today());
  $('#updN').onclick = () => apply({ ...state.plan, cv: Calc.CALC_VERSION }, state.planDate);
}
/* Objectif atteint : la moyenne sur 7 jours passe la cible. Une seule fête par objectif ; ensuite, on propose la suite. */
const CIBLE = 'palier.cible';
function cibleFete() {
  const p = state.profile, a = Calc.avg7(state.entries, today());
  if (p.goal === 'recomp' || a === null || !(p.goal === 'perte' ? a <= p.target : a >= p.target) || localStorage.getItem(CIBLE) === String(p.target)) return false;
  try { localStorage.setItem(CIBLE, String(p.target)); } catch { return false; }
  fete({ act: 'joy', icon: picto('drapeau'), title: tx('Objectif atteint !'), text: tx('Ta moyenne sur 7 jours est à {w}. Tu l’as fait, et ça, personne ne te l’enlève.', { w: wt(a) }),
    btn: tx('Choisir la suite'), onOk: () => { tab = 'profil'; pview = null; startEdit(); }, alt: tx('Profiter du moment') });
  return true;
}
/* Profils d'avant les deux questions d'activité : on propose d'y répondre, le nouveau plan s'affiche avant d'être appliqué. */
const ACTASK = 'palier.actask', SAVEASK = 'palier.saveask', BILSEEN = 'palier.bilan';
/* Bilan de la semaine : carte sur Jour jusqu'à ce qu'on l'ait vue, une fois par semaine (à partir du lundi). */
const weekKey = () => { const t = today(); return Calc.addDays(t, -((new Date(t + 'T12:00').getDay() + 6) % 7)); };
const bilanDue = () => { if (localStorage.getItem(BILSEEN) === weekKey()) return null; const b = Calc.weekly(state, today()); return ['ok', 'ajuster', 'plancher'].includes(b.status) ? b : null; };
function bilanCard(b) {
  const V = verdictOf(b), seen = () => { try { localStorage.setItem(BILSEEN, weekKey()); } catch { /* stockage plein */ } };
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="bilc" style="margin-bottom:16px"><b>${tx('Ton bilan de la semaine')}</b><p class="small" style="margin:4px 0 12px"><b>${V[0]}.</b> ${b.status === 'ajuster' ? (lockAdj() ? tx('Ton objectif mérite un ajustement. Premium le fait pour toi chaque semaine.') : tx('Je te propose de passer à {k} kcal par jour.', { k: nf(b.newKcal) })) : V[1]}</p>${b.status === 'ajuster' && lockAdj() ? `<button class="btn" id="bilP">${CROWN} ${tx('Ajuster avec Premium')}</button><button class="btn ghost" id="bilY">${tx('Voir le détail')}</button><button class="btn ghost" id="bilN">OK</button>` : `<button class="btn" id="bilY">${b.status === 'ajuster' ? tx('Voir l’ajustement') : tx('Voir le détail')}</button><button class="btn ghost" id="bilN">OK</button>`}${carteOk() ? `<button class="btn link" id="bilS" style="background:none;margin-top:4px">${tx('Partager ma semaine avec Rex')}</button>` : ''}</section>`);
  if ($('#bilS')) $('#bilS').onclick = () => { seen(); carteOuvre('semaine'); };
  if ($('#bilP')) $('#bilP').onclick = () => { seen(); aboOpen(); };
  $('#bilY').onclick = () => { seen(); tab = 'profil'; pview = 'bilan'; render(); };
  $('#bilN').onclick = () => { seen(); $('#bilc').remove(); if (b.status === 'ok') avisAsk(); }; // semaine dans le rythme : bon moment pour un avis
}
const saveDue = () => {
  if (Cloud.session() || Cloud.meta().uid || localStorage.getItem(SAVEASK)) return 0;
  const ds = Object.keys(state.entries).sort(), n = Calc.joursNotes(state);
  return ds.length && Calc.diffDays(ds[0], today()) >= 3 && n >= 3 ? n : 0;
};
function saveCard(n) {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="savec" style="margin-bottom:16px"><b>${tx('Ne perds pas tes progrès')}</b><p class="small" style="margin:4px 0 12px">${tx('Tu as déjà {n} jours notés. Pour l’instant, ils ne sont que sur ce téléphone : sauvegarde-les en ligne avec ton e-mail, en 1 minute.', { n })}</p><button class="btn" id="saveY">${tx('Sauvegarder')}</button><button class="btn ghost" id="saveN">${tx('Plus tard')}</button></section>`);
  $('#saveY').onclick = () => { login = { step: 'email', ask: true }; render(); };
  $('#saveN').onclick = () => { try { localStorage.setItem(SAVEASK, today()); } catch { /* stockage plein */ } $('#savec').remove(); toast(tx('Tu pourras le faire dans Profil → Compte et sauvegarde.'), 3500); };
}
function actCard() {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="act" style="margin-bottom:16px"><b>${tx('Tes calories peuvent être plus justes')}</b><p class="small" style="margin:4px 0 12px">${tx('Ton activité se décrit maintenant en deux questions : ton quotidien, puis tes sports de la semaine. Ça prend 30 secondes, et tu vois ton nouveau plan avant de l’appliquer.')}</p><button class="btn" id="actY">${tx('Répondre')}</button><button class="btn ghost" id="actN">${tx('Plus tard')}</button></section>`);
  $('#actY').onclick = () => startEdit(2);
  $('#actN').onclick = () => { try { localStorage.setItem(ACTASK, '1'); } catch { /* stockage plein */ } $('#act').remove(); toast(tx('Tu pourras le faire dans Profil → Modifier mon objectif.'), 3500); };
}
/* Sous la moyenne, aujourd'hui seulement : la date estimée d'arrivée à l'objectif (tendance des 2 dernières semaines). */
function projText(d) {
  if (d !== today()) return '';
  const pr = Calc.projection(state, d), p = state.profile;
  return pr?.date ? `<br><span class="mut">${tx('À ce rythme, {w} vers le {d}', { w: wt(p.target), d: pr.date.slice(0, 4) === d.slice(0, 4) ? dt(pr.date) : dLong(pr.date) })}</span>` : pr?.done ? `<br><span class="mut">${tx('Objectif de {w} atteint', { w: wt(p.target) })}</span>` : '';
}
function trendText(d) {
  const a = Calc.avg7(state.entries, d), b = Calc.avg7(state.entries, Calc.addDays(d, -7));
  if (a === null) { const n = 3 - Calc.values(state.entries, d, 'w').length; return txn(n, 'Encore {n} pesée pour voir ta moyenne', 'Encore {n} pesées pour voir ta moyenne'); }
  return `${tx('Moyenne sur 7 jours :')} <b>${wt(a)}</b>${b === null ? '' : `<br><span class="mut">${tx('{w} en une semaine', { w: sw(a - b) })}</span>`}`;
}
function dayNav() {
  const t = today(), name = day === t ? tx('Aujourd’hui') : day === Calc.addDays(t, -1) ? tx('Hier') : dt(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="day"><span class="dg">${day === t ? misPuce() : ''}</span><h1>${name}</h1><span class="dd"><button id="prev" aria-label="${tx('Jour précédent')}">‹</button><button id="next" aria-label="${tx('Jour suivant')}" ${day >= t ? 'disabled' : ''}>›</button></span></div>`;
}
function bindNav() {
  misBind();
  $('#prev').onclick = () => { day = Calc.addDays(day, -1); render(false); };
  $('#next').onclick = () => { day = Calc.addDays(day, 1); render(false); };
}
/* Objectifs du jour : calories et protéines viennent des repas et passent en premier (visibles sans défiler, même sur un petit téléphone) ; pas et sommeil se notent ici. */
const ST = { bad: 'À améliorer', ok: 'Bien', top: 'Très bien', wip: 'En cours' }; // traduits à l'affichage
const hours = v => { const h = Math.floor(v + 1e-9), m = Math.round((v - h) * 60); return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`; };
const parseHours = s => { // 7,5 ou 7h30 ou 7 h 30
  const t = String(s).trim().toLowerCase().replace(/\s/g, ''), m = t.match(/^(\d{1,2})h(\d{1,2})?$/);
  return m ? +m[1] + (+(m[2] || 0)) / 60 : parse(t);
};
function goals(e, pl) {
  const isT = day === today();
  const row = (kind, label, goalTxt, valHtml, v, goal, to, plus = '') => {
    const st = Calc.goalStatus(kind, v, goal, isT), pct = !Number.isFinite(v) ? 0 : kind === 'z' ? Math.min(100, v / 9 * 100) : Math.min(100, v / goal * 100);
    const tag = `${to ? 'button type="button" data-to="repas"' : 'div'} class="goal" data-st="${st || ''}"`;
    return `<${tag}><span class="gl"><b>${label}</b><small>${goalTxt}${st ? `<span class="tag">${tx(ST[st])}</span>` : ''}</small></span>${valHtml}<span class="meter"><i style="width:${pct}%"></i></span>${plus}</${to ? 'button' : 'div'}>`;
  };
  const input = (f, val, unit, mode) => `<span class="field"><input id="i-${f}" data-f="${f}" inputmode="${mode}" autocomplete="off" value="${val}" placeholder="–" aria-label="${f === 's' ? tx('Pas') : tx('Heures de sommeil')}"><span>${unit}</span></span>`;
  const shown = (v, unit) => `<span class="gv">${Number.isFinite(v) && v > 0 ? `<b>${nf(v)}</b> ${unit}` : '<span class="mut">–</span>'}<span class="go" aria-hidden="true">›</span></span>`;
  return row('k', tx('Calories'), tx('Objectif {x}', { x: `${nf(pl.kcal)} kcal` }) + (pl.day ? ` · ${pl.day === 'train' ? tx('séance') : tx('repos')}` : ''), shown(e.k, 'kcal'), e.k, pl.kcal, true)
    + row('p', tx('Protéines'), tx('Objectif {x}', { x: `${pl.p} g` }), shown(e.p, 'g'), e.p, pl.p, true)
    + row('s', tx('Pas'), `${tx('Objectif {x}', { x: nf(pl.steps) })}${pasAuto() ? ' · auto' : ''}`, input('s', e.s ?? '', tx('pas'), 'numeric'), e.s, pl.steps, false,
      isT && pasPossible() ? `<button type="button" class="link" id="pason">${tx('Compter mes pas automatiquement')}</button>` : '')
    + row('z', tx('Sommeil'), tx('Objectif 7 à 9 h'), input('z', e.z === undefined ? '' : hours(e.z).replace(/ /g, ''), '', 'text'), e.z, 8);
}
function bindGoals() {
  view.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { tab = 'repas'; food = null; render(); });
  if ($('#pason')) $('#pason').onclick = pasOn;
  view.querySelectorAll('[data-f]').forEach(i => {
    const f = i.dataset.f;
    i.onfocus = () => i.select();
    i.onchange = () => {
      const empty = !i.value.trim();
      const v = f === 'z' ? Math.round(parseHours(i.value) * 4) / 4 : Math.round(parse(i.value));
      const ok = f === 'z' ? v >= 0 && v <= 16 : v >= 0 && v <= 150000;
      if (!empty && !ok) { toast(f === 'z' ? tx('Entre tes heures de sommeil, par exemple 7,5 ou 7h30.') : tx('Entre un nombre de pas de 0 à 150 000.'), 3500); return renderGoals(); }
      const was = state.entries[day]?.[f] ?? 0, goal = state.plan?.steps;
      if (put(day, f, empty ? null : v)) { toast(tx('Enregistré')); renderGoals(); misMaj(); if (f === 's' && goal && !empty && v >= goal && was < goal) dinoReact('dance'); }
    };
    i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); };
  });
}
function renderGoals() { const g = $('.goals'); if (!g) return; g.innerHTML = goals(state.entries[day] || {}, Calc.dayPlan(state, day)); bindGoals(); }
function jour() {
  const e = state.entries[day] || {}, t = today(), pl = Calc.dayPlan(state, day);
  let val = e.w ?? Calc.lastWeight(state.entries, day) ?? Calc.lastWeight(state.entries, t) ?? 75;
  const lo = Math.ceil(toW(35)), hi = Math.floor(toW(300)); // bornes dans l'unité affichée
  const toKg = u => imperial ? Math.round(fromW(u) * 100) / 100 : u; // en livres, 2 décimales pour retrouver le même nombre
  view.innerHTML = `${dayNav()}${day === t ? feuBande() : ''}
    <section class="weigh"><label for="w" class="mut" id="hint"></label><div class="big"><input id="w" inputmode="decimal" autocomplete="off" maxlength="5"><span>${wU()}</span></div>
    <div class="ruler"><div class="track" tabindex="0" role="slider" aria-label="${tx('Régler le poids')}" aria-valuemin="${lo}" aria-valuemax="${hi}"><div class="ticks"></div></div></div>
    <button class="btn" id="ok"></button></section><p class="trend">${trendText(day)}${projText(day)}</p>
    <h2>${tx('Objectifs du jour')}</h2><section class="card goals">${goals(e, pl)}</section>
    <p class="small mut legend" aria-hidden="true">${['bad', 'ok', 'top'].map(k => `<span data-st="${k}"><i></i>${tx(ST[k])}</span>`).join('')}</p>${day === t ? defiLigne() : ''}`;
  if (day === t) { feuBind(); defiLigneBind(); defiMaj(); }
  if (!state.profile.daily && !localStorage.getItem(ACTASK)) actCard(); else if (pl.cv !== Calc.CALC_VERSION && !pl.own) updateCard(); else if (day === today() && moisPret()) moisAnnonce(moisPret()); else if (day === today() && bilanDue()) bilanCard(bilanDue()); else if (day === today() && saveDue()) saveCard(saveDue());
  if (day === today() && oeufCarte(true)) { $('.day').insertAdjacentHTML('afterend', oeufCarte(true)); oeufBind(); } // un œuf à ouvrir : tout en haut, on ne peut pas le rater
  if (day === today() && invite()) inviteCard(invite()); // l'ami qui attend passe avant les autres cartes
  const inp = $('#w'), track = $('.track'), ticks = $('.ticks'), ok = $('#ok'), PX = 9;
  let base, valid = true, u = Calc.r1(toW(val)); // u : valeur affichée
  const label = () => {
    inp.classList.toggle('long', inp.value.length > 4); // « 205.0 » en livres : un chiffre de plus
    const saved = state.entries[day]?.w, same = saved !== undefined && valid && Math.abs(Calc.r1(toW(saved)) - u) < 0.05; // comparé dans l'unité affichée
    ok.disabled = same || !valid; ok.textContent = same ? tx('Poids enregistré') : saved !== undefined ? tx('Modifier le poids') : tx('Enregistrer le poids');
    $('#hint').textContent = !valid ? tx('Entre un poids de {a} à {b} {u}', { a: lo, b: hi, u: wU() }) : same ? tx('Ton poids') : tx('Glisse la règle ou tape ton poids');
    track.setAttribute('aria-valuenow', u); track.setAttribute('aria-valuetext', `${nf(u, 1)} ${wU()}`);
  };
  const build = () => { // règle de 10 unités de part et d'autre de la valeur
    base = Math.max(lo * 10, Math.round(u * 10) - 100); const end = Math.min(hi * 10, base + 200), half = track.clientWidth / 2;
    let h = ''; for (let i = base; i <= end; i++) { const x = half + (i - base) * PX; h += `<i class="${i % 10 ? i % 5 ? '' : 'm' : 'k'}" style="left:${x}px"></i>${i % 10 ? '' : `<b style="left:${x}px">${i / 10}</b>`}`; }
    ticks.style.width = (end - base) * PX + half * 2 + 'px'; ticks.innerHTML = h; place();
  };
  const place = () => { track.scrollLeft = (Math.round(u * 10) - base) * PX; };
  const set = x => { u = Calc.r1(Math.min(hi, Math.max(lo, x))); val = toKg(u); valid = true; inp.value = nf(u, 1); label(); };
  set(u); build();
  track.onscroll = () => { if (!track.isConnected || document.activeElement === inp) return; const x = (base + Math.round(track.scrollLeft / PX)) / 10; if (x !== u || !valid) set(x); };
  track.onkeydown = ev => { const d = { ArrowRight: .1, ArrowUp: .1, ArrowLeft: -.1, ArrowDown: -.1 }[ev.key]; if (d) { ev.preventDefault(); set(u + d); build(); } };
  track.onpointerdown = () => inp.blur();
  inp.onfocus = () => inp.select();
  inp.oninput = () => { const x = parse(inp.value); valid = x >= lo && x <= hi; if (valid) { u = Calc.r1(x); val = toKg(u); } label(); };
  inp.onblur = () => { if (!inp.isConnected) return; if (valid) set(u); else set(toW(state.entries[day]?.w ?? Calc.lastWeight(state.entries, today()) ?? 75)); build(); };
  inp.onkeydown = ev => { if (ev.key === 'Enter' && valid) { inp.blur(); ok.click(); } };
  ok.onclick = () => { if (put(day, 'w', val)) { label(); $('.trend').innerHTML = trendText(day) + projText(day); misMaj(); toast(tx('Poids enregistré')); if (!cibleFete()) dinoReact('joy'); } };
  bindGoals();
  bindNav();
}
