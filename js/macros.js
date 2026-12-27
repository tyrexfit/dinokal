/* ---------- Régler mes macros (Premium) ----------
   Protéines, lipides et glucides au gramme près ; les calories sont leur somme. Gardé dans plan.own = true :
   le bilan de la semaine et le recalage changent alors les calories par les glucides, sans toucher au reste (Calc.withKcal). */
const MAC = [['p', 'Protéines', 4], ['f', 'Lipides', 9], ['c', 'Glucides', 4]];
const macTxt = m => tx('{p} g de protéines, {f} g de lipides, {c} g de glucides', { p: nf(m.p), f: nf(m.f), c: nf(m.c) });
function macrosView() {
  const t = today(), p = state.profile, pl = state.plan, w = Calc.avg7(state.entries, t) ?? Calc.lastWeight(state.entries, t) ?? 75, adv = Calc.advised(state, t, w);
  // Les plans conseillés sont arrondis à 5 g : on part de glucides qui donnent exactement les calories du plan
  const cur = pl.own ? pl : { ...pl, c: Math.max(0, Math.ceil((pl.kcal - pl.p * 4 - pl.f * 9) / 4)) };
  view.innerHTML = `${subHead(tx('Mes macros'))}<div class="hero"><span id="mk"></span> <small>${tx('kcal par jour')}</small></div><p class="mut" id="mr" aria-live="polite" style="margin:4px 0 0"></p>
    <form novalidate>${MAC.map(([k, l]) => `<div class="q"><label for="m-${k}">${tx(l)}</label><div class="field"><input id="m-${k}" inputmode="numeric" autocomplete="off" maxlength="4" value="${Math.round(cur[k])}" aria-describedby="mp-${k}"><span>g</span></div><p class="small mut" id="mp-${k}" style="margin-top:4px"></p></div>`).join('')}
    <p class="card small" id="mw" style="margin-top:16px" hidden></p><p class="err" id="e-mac" role="alert"></p>
    <div class="foot"><button class="btn">${tx('Enregistrer mes macros')}</button>${pl.own ? `<button type="button" class="btn ghost" id="madv">${tx('Revenir au plan conseillé')}</button>` : ''}</div></form>
    <p class="mut small" style="margin-top:16px">${tx('Plan conseillé : {k} kcal.', { k: nf(adv.kcal) })} ${macTxt(adv)}.</p>
    ${state.tdays?.length > 0 && state.tdays.length < 7 ? `<p class="mut small" style="margin-top:8px">${tx('Ce sont tes moyennes : les glucides montent les jours de séance et baissent les jours de repos.')}</p>` : ''}`;
  const read = () => Object.fromEntries(MAC.map(([k]) => [k, parse($(`#m-${k}`).value)]));
  const live = () => {
    const m = read(), c = Calc.checkMacros(m, p, w, pl), per = imperial ? w * LB : w;
    $('#mk').textContent = Number.isFinite(c.kcal) ? nf(c.kcal) : '–';
    for (const [k, , e] of MAC) $(`#mp-${k}`).textContent = c.kcal > 0 && Number.isFinite(m[k]) ? tx(imperial ? '{x} g par livre de poids, {n} % des calories' : '{x} g par kilo de poids, {n} % des calories', { x: nf(m[k] / per, imperial ? 2 : 1), n: Math.round(m[k] * e / c.kcal * 100) }) : '';
    $('#mr').textContent = !Number.isFinite(c.rate) ? '' : Math.abs(c.rate) < 0.05 ? tx('D’après ta dépense estimée : un poids à peu près stable.') : tx('D’après ta dépense estimée : environ {w} par semaine.', { w: sw(c.rate, 2) });
    const W = c.warn && tx({ f: 'Peu de lipides : vise au moins {n} g pour rester dans la fourchette conseillée.', p: 'Peu de protéines : pour garder ton muscle, vise au moins {n} g.', P: 'Beaucoup de protéines : au-delà de {n} g, le gain n’est pas clair.' }[c.warn[0]], { n: c.warn[1] });
    $('#mw').hidden = !W; $('#mw').textContent = W || '';
    return c;
  };
  live();
  const put = (plan, msg) => { const o = state; state = { ...state, plan, planDate: t }; if (save()) { pview = null; render(); toast(msg); } else state = o; };
  $('#pb').onclick = () => { pview = null; render(); };
  view.querySelectorAll('input').forEach(i => i.onfocus = () => i.select());
  view.querySelector('form').oninput = () => { $('#e-mac').textContent = ''; live(); };
  view.querySelector('form').onsubmit = e => {
    e.preventDefault(); if (lockAdj()) return aboOpen(); // Premium terminé : on peut encore revenir au plan conseillé
    const c = live();
    if (c.err) { $('#e-mac').textContent = c.err === 'vide' ? tx('Entre un nombre de grammes pour chaque ligne.') : c.err === 'trop' ? tx('Ces chiffres sont trop hauts : vérifie-les.') : tx('Trop peu de calories pour toi : reste à {k} kcal ou plus.', { k: nf(c.min) }); return $('#m-c').focus(); }
    put({ ...pl, kcal: c.kcal, p: c.p, f: c.f, c: c.c, own: true, cv: Calc.CALC_VERSION }, tx('Macros enregistrées'));
  };
  if ($('#madv')) $('#madv').onclick = () => put(adv, tx('Plan conseillé remis'));
}
