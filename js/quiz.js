/* Étape « Ton activité » : liste des sports choisis, avec fois par semaine et durée ; niveau en musculation seulement si muscu. */
function sportStep() {
  const list = () => {
    $('#spl').innerHTML = draft.sports.map(x => `<div class="card sprow" data-row="${x.s}"><b>${tx(SPORTS[x.s])}</b><div class="pair"><div><label for="n-${x.s}">${tx('Fois par semaine')}</label><div class="field"><input id="n-${x.s}" data-k="n" inputmode="numeric" autocomplete="off" maxlength="2" value="${Number.isFinite(x.n) ? x.n : ''}"><span>×</span></div></div><div><label for="d-${x.s}">${tx('Durée')}</label><div class="field"><input id="d-${x.s}" data-k="d" inputmode="numeric" autocomplete="off" maxlength="3" value="${Number.isFinite(x.d) ? x.d : ''}"><span>min</span></div></div></div></div>`).join('');
    $('#spl').querySelectorAll('input').forEach(i => { i.onfocus = i.onclick = () => i.select(); i.oninput = () => { const x = draft.sports.find(y => y.s === i.closest('[data-row]').dataset.row); x[i.dataset.k] = parse(i.value); $('#e-sports').textContent = ''; }; });
    const muscu = draft.sports.some(x => x.s === 'muscu');
    if (!muscu) $('#lvl').innerHTML = '';
    else if (!$('#lvl').innerHTML) { $('#lvl').innerHTML = opts('mlevel', LEVELS, tx('Ton niveau en musculation')); }
  };
  view.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => {
    const k = b.dataset.sp, on = draft.sports.some(x => x.s === k);
    draft.sports = on ? draft.sports.filter(x => x.s !== k) : [...draft.sports, { s: k, n: k === 'muscu' ? 4 : 2, d: 60 }];
    b.setAttribute('aria-pressed', !on); $('#e-sports').textContent = ''; list();
    if (!on) $(`#n-${k}`)?.focus();
  });
  list();
}

/* ---------- Questionnaire ---------- */
const GOALS = { perte: ['Perdre du poids', 'Sécher en gardant un max de muscle'], prise: ['Prendre du poids', 'Construire du muscle sans trop de gras'], recomp: ['Recomposition', 'Garder un poids stable, plus de muscle et moins de gras'], forme: ['Rester en forme', 'Manger mieux et suivre tes repas, sans poids à atteindre'] };
const LEVELS = { debutant: ['Débutant', 'Moins d’1 an de pratique régulière'], intermediaire: ['Intermédiaire', '1 à 3 ans'], avance: ['Avancé', 'Plus de 3 ans'], nsp: ['Je ne sais pas', 'On part sur débutant'] };
const DAILY = { assis: ['Surtout assis', 'Bureau, études, voiture'], debout: ['Souvent debout', 'Vente, service, cours, tu marches pas mal'], physique: ['Métier physique', 'Chantier, manutention, livraison à pied'] };
const SPORTS = { muscu: 'Musculation', course: 'Course à pied', velo: 'Vélo', natation: 'Natation', foot: 'Foot', collectif: 'Basket, hand, volley', combat: 'Sports de combat', raquette: 'Tennis, padel, badminton', fitness: 'Fitness, cardio, HIIT', danse: 'Danse', autre: 'Autre sport' };
const JEUNE = 'Avant 18 ans, ton corps grandit encore : ces chiffres sont des ordres de grandeur. Ne te prive pas et, au moindre doute, parles-en à un médecin.';
const ACT_DAILY = { faible: 'assis', moyen: 'assis', actif: 'debout', tres: 'physique' }; // anciens profils
// Les libellés des listes (GOALS, LEVELS…) restent en français dans le code et sont traduits ici.
const opts = (name, map, title, cls = '') => `<fieldset><legend>${title}</legend><div class="opts ${cls}">${Object.entries(map).map(([v, [a, b]]) =>
  `<label class="opt"><input type="radio" name="${name}" value="${v}" ${draft[name] === v ? 'checked' : ''}><span>${tx(a)}${b ? `<small>${tx(b)}</small>` : ''}</span></label>`).join('')}</div><p class="err" id="e-${name}"></p></fieldset>`;
const W_FIELDS = ['weight', 'target']; // poids : affichés et saisis dans l'unité choisie, gardés en kg
const shownVal = (name, v) => !Number.isFinite(v) ? '' : W_FIELDS.includes(name) ? nf(Calc.r1(toW(v)), toW(v) % 1 ? 1 : 0).replace(/\s/g, '') : String(v).replace('.', DEC());
const num = (name, label, unit, mode = 'numeric') => `<div class="q"><label for="f-${name}">${label}</label><div class="field"><input id="f-${name}" name="${name}" inputmode="${mode}" autocomplete="off" value="${shownVal(name, draft[name])}" aria-describedby="e-${name}"><span>${unit}</span></div><p class="err" id="e-${name}"></p></div>`;
/* Taille : un champ en cm, ou deux champs pieds + pouces. */
const heightField = () => {
  if (!imperial) return num('height', tx('Taille'), 'cm');
  const i = Number.isFinite(draft.height) ? Math.round(draft.height / IN) : null;
  return `<div class="q"><label for="f-height">${tx('Taille')}</label><div class="pair"><div class="field"><input id="f-height" name="height" inputmode="numeric" autocomplete="off" maxlength="1" value="${i === null ? '' : Math.floor(i / 12)}" aria-describedby="e-height"><span>ft</span></div><div class="field"><input id="f-hin" name="hin" inputmode="numeric" autocomplete="off" maxlength="2" value="${i === null ? '' : i % 12}" aria-label="${tx('Pouces')}"><span>in</span></div></div><p class="err" id="e-height"></p></div>`;
};
const heightNow = () => imperial ? (parse($('#f-height').value) * 12 + (parse($('#f-hin')?.value || '0') || 0)) * IN : parse($('#f-height').value);

const sig = d => [d.goal, d.weight, d.bf, d.sex, d.age, d.height, d.daily, JSON.stringify(d.sports || []), d.level].join();
const span = w => w < 9 ? txn(w, '{n} semaine', '{n} semaines') : txn(Math.round(w / 4.345), '{n} mois', '{n} mois');
const ADVICE = {
  sec: 'Une perte n’est pas conseillée à ton poids. La recomposition te correspond mieux.',
  palier: 'C’est encore loin : avance palier par palier. Je te propose une première étape.',
  gras: 'Avec ta masse grasse actuelle, une perte ou une recomposition d’abord serait plus efficace.'
};
const PACE = {
  perte: { doux: ['Très doux', 'Facile à tenir, mais les résultats se voient lentement.'], bien: ['Bon rythme', 'Le meilleur équilibre pour garder ton muscle et ta force.'], rapide: ['Rapide', 'Plus de faim et plus de risque de perdre du muscle. À garder pour une courte période.'], trop: ['Trop rapide', 'Il faudrait manger trop peu pour y arriver.'] },
  prise: { doux: ['Très doux', 'Très peu de gras, mais une progression lente.'], bien: ['Bon rythme', 'Assez pour construire du muscle sans trop de gras.'], rapide: ['Rapide', 'Une bonne partie du poids pris sera du gras.'], trop: ['Trop rapide', 'Tu prendrais surtout du gras.'] }
};

/* Tout premier écran : ce que fait Dinokal, en trois lignes, avant la première question. On peut déjà choisir la couleur de Rex,
   essayer l'IA sur une photo (si l'essai sans compte est ouvert), et répondre à l'invitation d'un ami. Aucun compte demandé ici. */
function accueil() {
  const inv = invite(), store = !NATIF && !inv && BOUTIQUE[telephone()]; // store : sur le site, une fois l'appli sortie, on propose d'abord de l'installer
  const li = [['barres', 'Tes calories et tes protéines, selon ton corps et ton sport'], ['photo', 'Tes repas notés vite : recherche, code-barres ou photo'], ['courbe', 'Un bilan chaque semaine, d’après ton vrai poids']];
  view.innerHTML = `<div class="hello">${inv ? inviteDuo(inv) : dinoSvg({ ...myDino(), m: '' }, { cls: 'hi wave', act: 'wave' })}
    <div class="pal" role="group" aria-label="${tx('Couleur de ton dino')}">${Calc.DINO_FREE.c.map(c => `<button type="button" data-pc="${c}" aria-pressed="${myDino().c === c}" aria-label="${tx(DINO_COL[c][0])}"><i style="background:${DINO_COL[c][1]}"></i></button>`).join('')}</div>
    <h1>${inv ? tx('{n} te lance un défi de pas !', { n: esc(inviteQui(inv)) }) : tx('Bienvenue sur Dinokal')}</h1><p>${inv ? tx('Qui marchera le plus cette semaine ? D’abord quelques questions pour ton plan, puis tu rejoins le défi.') : tx('Moi c’est Rex ! Je t’aide à perdre du poids, à en prendre ou juste à mieux manger, avec des chiffres calculés pour toi.')}</p>
    <ul class="card">${li.map(([d, t]) => `<li>${ico(d)}<span>${tx(t)}</span></li>`).join('')}</ul>
    ${store ? `<a class="btn" href="${store}" style="display:grid;place-items:center;text-decoration:none;margin-bottom:12px">${tx('Installer Dinokal')}</a>` : ''}<button class="btn${store ? ' ghost' : ''}" id="go0">${inv ? tx('Relever le défi') : store ? tx('Continuer dans le navigateur') : tx('C’est parti')}</button><button type="button" class="btn ghost" id="ia0" style="margin-top:12px" hidden>${tx('Essayer d’abord sur mon repas')}</button><p class="mut small">${tx('Gratuit pour commencer. Sans pub.')}</p>
    <button type="button" class="link" id="login0">${tx('J’ai déjà un compte')}</button>${inv ? '' : `<button type="button" class="link" id="inv0">${tx('J’ai une invitation')}</button>`}<button type="button" class="link" id="restore">${tx('J’ai un fichier de sauvegarde')}</button><p>${infoLink()}</p></div>`;
  view.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { draft.dino = { ...DINO_DEF, c: b.dataset.pc }; mesure('rex'); render(false); dinoHop(inv ? view.querySelector('.mina') : undefined); });
  if (aiOn && essaiLeft()) Cloud.canTry().catch(() => false).then(ok => { const b = $('#ia0'); if (ok && b) { b.hidden = false; b.onclick = () => { day = today(); food = { v: 'write', essai: true }; render(); }; } });
  if ($('#inv0')) $('#inv0').onclick = () => { const v = prompt(tx('Colle ici le lien ou le code de ton ami')); if (v == null) return; inviteGarde(v) ? render() : toast(tx('Un code d’ami a 8 caractères, par exemple ABCD2345.'), 3500); };
  $('#go0').onclick = () => { draft.vu = true; render(); };
  $('#login0').onclick = () => { login = { step: 'email' }; render(); }; $('#restore').onclick = restore; bindInfo();
}

/* Questionnaire du début interrompu (le téléphone a fermé l'appli pendant qu'on regardait sa balance…) : on reprend où on en était, pendant 24 h.
   Gardé seulement sur ce téléphone, effacé dès que le plan est enregistré. */
const BROUILLON = 'palier.brouillon';
let quizLit = null; // lit ce qui est tapé dans l'étape affichée
function brouillonGarde() {
  try { !state && draft && (draft.vu || step) ? localStorage.setItem(BROUILLON, JSON.stringify({ at: Date.now(), step, draft })) : localStorage.removeItem(BROUILLON); } catch { /* stockage plein */ }
}
function brouillonReprend() {
  let b = null; try { b = JSON.parse(localStorage.getItem(BROUILLON)); } catch { /* abîmé */ }
  if (state || !b?.draft || !Object.hasOwn(GOALS, b.draft.goal) || !Number.isInteger(b.step) || b.step < 0 || b.step > 4 || !(Date.now() - b.at < 864e5)) return localStorage.removeItem(BROUILLON);
  for (const k in b.draft) if (b.draft[k] === null && k !== 'bf') delete b.draft[k]; // un nombre pas encore tapé
  draft = b.draft; step = b.step;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !state && draft && $('#back')) { quizLit?.(); brouillonGarde(); } });

/* dinokal.com tant que le site est fermé (SITE_OUVERT, js/lien.js) : l'appli arrive dans les boutiques. Rien à remplir ici. L'adresse e-mail et les pages légales restent là :
   Apple et Google les demandent. Le jour de la sortie, l'adresse de l'App Store (BOUTIQUE.ios) change le titre et ajoute le bouton. */
function attente() {
  const la = BOUTIQUE.ios, mail = `<a href="mailto:${CONTACT}">${CONTACT}</a>`, P = [['mentions-legales', 'Mentions légales'], ['conditions', 'Conditions générales'], ['confidentialite', 'Politique de confidentialité']];
  view.innerHTML = `<div class="hello attente">${dinoSvg({ ...DINO_DEF, m: '' }, { cls: 'hi wave', act: 'wave' })}
    <h1>${(la ? tx('Dinokal est sur iPhone') : tx('Dinokal arrive sur iPhone')).replace(/Dinokal|iPhone/g, m => `<span lang="en">${m}</span>`)}</h1><p>${tx('Prends ton repas en photo, Rex le note.')}</p>
    ${la ? `<a class="btn" href="${la}">${tx('Installer Dinokal')}</a>` : `<p class="mut">${tx('Bientôt dans l’App Store. Android suivra.')}</p>`}
    <button type="button" class="link" id="login0">${tx('J’ai déjà un compte')}</button>
    <footer class="small mut"><p>${tx('Une question ? {c}', { c: mail })}</p><p>${P.map(([f, t]) => `<a href="${pageLegale(f)}">${tx(t)}</a>`).join('&nbsp;· ')}&nbsp;· <a href="https://dinokal.com/supprimer-compte.html">${tx('Supprimer mon compte')}</a></p></footer></div>`;
  $('#login0').onclick = () => { login = { step: 'email' }; render(); };
}
function quiz() {
  if (!state && siteFerme()) return attente();
  if (!state) brouillonGarde();
  if (!state && !step && !draft.vu) return accueil();
  if (!state && step && ABO && !aboOffre?.length) aboLoad(); // les prix, pour l'offre de la fin
  const edit = !!state, forme = draft.goal === 'forme', recomp = forme || draft.goal === 'recomp'; // recomp : sans poids visé ni rythme
  const seq = recomp ? ['goal', 'toi', 'sport', 'plan'] : ['goal', 'toi', 'sport', 'cible', 'plan'];
  if (!draft.sports) { draft.daily ||= ACT_DAILY[draft.activity]; draft.sports = []; draft.mlevel = edit ? draft.level : undefined; } // anciens profils
  const s = seq[step];
  const bar = `<div class="steps" role="img" aria-label="${tx('Étape {a} sur {b}', { a: step + 1, b: seq.length })}">${seq.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (s === 'cible') { // conseils recalculés seulement si le profil a changé
    const g = sig(draft);
    if (draft.sig !== g) { draft.target = Calc.advice(draft, draft.weight).suggest ?? NaN; draft.pace = Calc.paceZones(draft, draft.weight).suggest; draft.sig = g; }
  }
  const back = `<button type="button" class="btn ghost" id="back">${step || !edit ? tx('Retour') : tx('Annuler')}</button>`;
  let body, next = tx('Continuer');
  if (s === 'goal') body = `<h1>${tx('Quel est ton objectif ?')}</h1>${opts('goal', GOALS, `<span class="mut small">${tx('Tu pourras en changer plus tard.')}</span>`)}`;
  if (s === 'toi') body = `<h1>${tx('Parle-moi de toi')}</h1><p class="mut">${tx('Ça sert à estimer tes calories. Sans compte, tout reste sur ton téléphone.')}</p>
    ${opts('sex', { h: ['Homme'], f: ['Femme'] }, tx('Sexe'), 'two')}${num('age', tx('Âge'), tx('ans'))}${heightField()}
    ${edit ? '' : num('weight', tx('Poids actuel'), wU(), 'decimal')}
    <details id="bfd" ${draft.bf ? 'open' : ''}><summary>${tx('Masse grasse, à peu près')}&nbsp;<span class="mut small">${tx('facultatif')}</span></summary>
    <div class="q" style="margin-top:12px"><div class="field"><input id="f-bf" name="bf" inputmode="decimal" autocomplete="off" value="${draft.bf ? String(draft.bf).replace('.', DEC()) : ''}" aria-label="${tx('Masse grasse, à peu près')}" aria-describedby="e-bf"><span>%</span></div><p class="err" id="e-bf"></p>
    <details id="test"><summary>${tx('M’estimer avec un mètre')}</summary><div class="card"><p class="small mut">${tx('Choisis d’abord ton sexe et entre ta taille.')}</p><div id="tf"></div><p id="tr" aria-live="polite" style="margin-top:12px"></p><button type="button" class="btn ghost" id="tu" hidden></button></div></details></div></details>`;
  if (s === 'sport') body = `<h1>${tx('Ton activité')}</h1><p class="mut">${tx('Pour estimer ce que tu dépenses chaque jour.')}</p>
    ${opts('daily', DAILY, tx('Au quotidien'))}
    <fieldset><legend>${tx('Tes sports')} <span class="mut small" style="font-weight:400">${tx('facultatif')}</span></legend><p class="small mut" style="margin:-4px 0 10px">${tx('Touche ceux que tu pratiques chaque semaine.')}</p>
    <div class="chips" id="spc" style="margin:0">${Object.entries(SPORTS).map(([k, l]) => `<button type="button" data-sp="${k}" aria-pressed="${draft.sports.some(x => x.s === k)}">${tx(l)}</button>`).join('')}</div>
    <div id="spl"></div><p class="err" id="e-sports"></p></fieldset><div id="lvl"></div>`;
  if (s === 'cible') {
    const a = Calc.advice(draft, draft.weight), z = Calc.paceZones(draft, draft.weight), pc = v => `calc(15px + ${((v - .05) / (z.end - .05)).toFixed(4)} * (100% - 30px))`;
    const w0 = x => nf(toW(x), toW(x) % 1 ? 1 : 0);
    body = `<h1>${draft.goal === 'perte' ? tx('Combien veux-tu perdre ?') : tx('Combien veux-tu prendre ?')}</h1><p class="mut">${tx('Ton poids actuel : {w}', { w: wt(draft.weight) })}</p>
      <section class="card tip">${a.lo === null ? `<p>${tx(ADVICE.sec)}</p><button type="button" class="link" id="torecomp">${tx('Passer en recomposition')}</button>`
        : `<p class="mut small">${tx('Poids conseillé')}</p><p class="range">${tx('{a} à {b}', { a: w0(a.lo), b: `${w0(a.hi)} ${wU()}` })}</p><p class="small">${a.flag ? tx(ADVICE[a.flag]) + ' ' : ''}<span class="mut">${draft.goal === 'prise' ? tx('Selon ton niveau en musculation.') : draft.bf ? tx('D’après tes {n} % de masse grasse, en gardant ton muscle.', { n: nf(draft.bf) }) : tx('D’après ta taille et ton niveau. C’est moins précis sans ta masse grasse, surtout si tu es très musclé.')}</span></p>`}</section>
      ${num('target', tx('Ton cap'), wU(), 'decimal')}
      <div class="q"><label for="f-pace">${tx('Rythme par semaine')}</label><section class="card pace"><div class="hero"><span id="pv"></span> <small>${wU()}</small></div>
      <input type="range" id="f-pace" name="pace" min="0.05" max="${z.end}" step="0.05" value="${draft.pace}" aria-describedby="pd" style="--a:${pc(z.lo)};--b:${pc(z.hi)}">
      <div class="row between small mut"><span>${tx('Plus doux')}</span><span><i></i>${tx('Conseillé')}</span><span>${tx('Plus rapide')}</span></div>
      <div id="pd" aria-live="polite"><h2 id="pt"></h2><p id="px"></p></div></section><p class="err" id="e-pace"></p></div>`;
  }
  if (s === 'plan') {
    const p = Calc.computePlan(draft, draft.weight); draft.plan = p;
    const pace = recomp ? tx('Poids stable') : tx('{w} par semaine', { w: sw(p.rate, 2) });
    const note = forme ? tx('Pas de poids à atteindre : tu notes ce que tu manges et tu compares avec ces repères, calculés pour garder un poids stable.') : recomp ? tx('Le miroir et tes charges à la salle compteront plus que la balance.') : tx('Pour aller vers {w}, en {d} environ si tu tiens le rythme.', { w: wt(draft.target), d: span(p.weeks) });
    body = `<h1>${tx('Ton plan de départ')}</h1><div class="hero">${nf(p.kcal)} <small>${tx('kcal par jour')}</small></div><p style="margin:8px 0 20px">${note}</p>
      <div class="card"><dl><dt>${tx('Protéines')}</dt><dd>${p.p} g</dd><dt>${tx('Glucides')}</dt><dd>${p.c} g</dd><dt>${tx('Lipides')}</dt><dd>${p.f} g</dd>${forme ? '' : `<dt>${tx('Rythme')}</dt><dd>${pace}</dd>`}<dt>${tx('Dépense estimée')}</dt><dd>${nf(p.tdee)} kcal</dd></dl></div>
      <p class="mut small" style="margin-top:16px">${tx('C’est une estimation : le bilan la corrige selon ton poids réel. Enceinte, suivi médical ou antécédent de trouble alimentaire : vois d’abord un professionnel de santé.')}</p>${Calc.jeune(draft) ? `<p class="mut small" style="margin-top:8px">${tx(JEUNE)}</p>` : ''}${infoLink(tx('D’où viennent ces chiffres ?'), 'calcul')}${edit && state.plan.own ? `<p class="mut small" style="margin-top:8px">${tx('Ce plan remplacera les macros que tu as réglées toi-même.')}</p>` : ''}`;
    next = edit ? tx('Appliquer ce plan') : tx('Commencer');
  }
  view.innerHTML = `${bar}<form novalidate>${body}<div class="foot"><button class="btn">${next}</button>${back}</div></form>`;
  const f = view.querySelector('form');
  const read = () => {
    new FormData(f).forEach((v, k) => { if (k !== 'hin') draft[k] = k === 'pace' ? +v : ['age', 'height', 'weight', 'target', 'bf'].includes(k) ? parse(v) : v; });
    if ($('#f-height')) draft.height = Math.round(heightNow() * 10) / 10;
    W_FIELDS.forEach(k => { if (imperial && Number.isFinite(draft[k]) && $(`#f-${k}`)) draft[k] = Math.round(fromW(draft[k]) * 100) / 100; });
    if ($('#f-bf') && !$('#f-bf').value.trim()) draft.bf = null; // vide : on fait sans
  };
  quizLit = read;
  if ($('#test')) {
    const tours = draft.tours ||= {}; let est = null;
    const calc = () => {
      const sex = view.querySelector('[name=sex]:checked')?.value, h = heightNow();
      est = sex && h >= 130 && h <= 220 ? Calc.bodyFat(sex, h, { t: tours.t, c: tours.c, h: sex === 'f' ? tours.h : 0 }) : null;
      const full = sex && HOW[sex].every(([k]) => Number.isFinite(tours[k]));
      $('#tr').textContent = est !== null ? `${tx('Environ {n} %.', { n: nf(est) })} ${tx(BFNOTE)}` : full ? tx('Ces mesures ne donnent pas de résultat possible. Vérifie-les, ainsi que ta taille.') : '';
      $('#tu').hidden = est === null; if (est !== null) $('#tu').textContent = tx('Utiliser {n} %', { n: nf(est) });
    };
    const fields = () => {
      const sex = view.querySelector('[name=sex]:checked')?.value;
      $('#tf').innerHTML = sex ? HOW[sex].map(([k, l, how]) => tourField(k, l, how, Number.isFinite(tours[k]) ? num1(toL(tours[k])) : null)).join('') : '';
      $('#tf').querySelectorAll('[data-t]').forEach(i => i.oninput = () => { const v = fromL(parse(i.value)), [a, b] = LIM[i.dataset.t]; tours[i.dataset.t] = v >= a && v <= b ? Calc.r1(v) : NaN; calc(); });
      calc();
    };
    fields();
    view.querySelectorAll('[name=sex]').forEach(r => r.addEventListener('change', fields));
    $('#f-height').addEventListener('input', calc); $('#f-hin')?.addEventListener('input', calc);
    $('#tu').onclick = () => { $('#f-bf').value = nf(est).replace(/\s/g, ''); $('#e-bf').textContent = ''; $('#test').open = false; $('#f-bf').scrollIntoView({ block: 'center' }); };
  }
  if (s === 'sport') sportStep();
  if ($('#torecomp')) $('#torecomp').onclick = () => { draft.goal = 'recomp'; render(); };
  const live = () => { // le curseur réagit tout de suite
    const pace = +$('#f-pace').value, d = { ...draft, pace, target: fromW(parse($('#f-target').value)) }, lv = Calc.paceLevel(d, d.weight), [pt, x] = PACE[d.goal][lv].map(s => tx(s));
    const plan = Calc.computePlan(d, d.weight), okT = !Calc.validate(d, d.weight).target;
    $('#pv').textContent = nf(toW(pace), 2); $('#pt').textContent = pt;
    $('#px').textContent = x + ' ' + (lv === 'trop' ? tx('Ton maximum : {r}.', { r: `${nf(toW(Calc.paceZones(d, d.weight).max), 2)} ${wU()}` }) : (okT ? tx('Environ {k} kcal par jour, {d} jusqu’à ton cap.', { k: nf(plan.kcal), d: span(plan.weeks) }) : tx('Environ {k} kcal par jour.', { k: nf(plan.kcal) })) + (d.goal === 'perte' && plan.tdee - plan.kcal > 500 ? ' ' + tx('À plus de 500 kcal de déficit, tu peux garder ta force, mais prendre du muscle devient difficile.') : ''));
    $('#f-pace').setAttribute('aria-valuetext', `${tx('{w} par semaine', { w: `${nf(toW(pace), 2)} ${wU()}` })}, ${pt}`);
  };
  if (s === 'cible') live();
  if (s === 'plan') bindInfo();
  $('#back').onclick = () => { if (step) { read(); step--; } else if (edit) draft = null; else { read(); draft.vu = false; } render(); };
  f.oninput = e => { const x = view.querySelector('#e-' + e.target.name); if (x) x.textContent = ''; if (s === 'cible') live(); };
  f.onsubmit = e => {
    e.preventDefault(); read();
    const errs = {}, all = Calc.validate(draft, draft.weight);
    if (s === 'toi') {
      ['sex'].forEach(k => { if (!draft[k]) errs[k] = tx('Choisis une réponse.'); });
      ['age', 'height', 'weight', 'bf'].forEach(k => { if (all[k]) errs[k] = vmsg(all[k]); });
    }
    if (s === 'toi' && !Object.keys(errs).length && Calc.jeune(draft) && draft.goal === 'perte') // 16 et 17 ans : pas de perte de poids (calc.js)
      return ask(`${tx('Avant 18 ans, ton corps grandit encore : Dinokal ne propose pas de perte de poids.')} ${tx('Une question sur ton poids ou ton alimentation ? Parles-en à un adulte de confiance ou à un médecin.')}`,
        tx('Rester en forme'), () => { draft.goal = 'forme'; step++; render(); }, tx('Changer d’objectif'), () => { step = 0; render(); });
    if (s === 'sport') {
      if (!draft.daily) errs.daily = tx('Choisis une réponse.');
      const bad = draft.sports.find(x => !(Number.isInteger(x.n) && x.n >= 1 && x.n <= 14) || !(Number.isInteger(x.d) && x.d >= 10 && x.d <= 300));
      if (bad) errs.sports = tx('{s} : entre de 1 à 14 fois par semaine, et de 10 à 300 minutes.', { s: tx(SPORTS[bad.s]) });
      else if (draft.sports.reduce((a, x) => a + x.n * x.d, 0) > 30 * 60) errs.sports = tx('Plus de 30 heures de sport par semaine : vérifie tes chiffres.');
      const muscu = draft.sports.some(x => x.s === 'muscu');
      if (muscu && !draft.mlevel) errs.mlevel = tx('Choisis une réponse.');
      draft.level = muscu && LEVELS[draft.mlevel] && draft.mlevel !== 'nsp' ? draft.mlevel : 'debutant';
      draft.activity = Calc.actOf(draft, draft.weight);
    }
    if (s === 'cible') for (const [k, m] of Object.entries(all)) errs[k] = vmsg(m);
    view.querySelectorAll('.err').forEach(x => x.textContent = errs[x.id.slice(2)] || '');
    const first = Object.keys(errs).map(k => view.querySelector(`[name="${k}"]`)).filter(Boolean).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0];
    const stop = first || (Object.keys(errs).length ? view.querySelector('#spl input') || view.querySelector('#spc button') : null);
    if (stop) { stop.focus(); stop.closest('.q,fieldset').scrollIntoView({ block: 'center' }); return; }
    if (s !== 'plan') { step++; return render(); }
    const { goal, sex, age, height, activity, level, bf, target, pace, plan, daily, sports } = draft;
    const profile = { goal: forme ? 'recomp' : goal, ...(forme ? { forme: true } : {}), sex, age, height, activity, level, bf, daily, sports: Calc.cleanSports(sports), ...(recomp ? {} : { target, pace }) };
    const old = state;
    const repas = !old && draft.repas?.length ? draft.repas : null, T = repas && Calc.foodTotal(repas); // le repas analysé avant le plan
    state = { app: 'palier', v: 1, backupAt: null, ...(state || { ...(draft.dino ? { dino: draft.dino } : {}), entries: { [today()]: { w: imperial ? draft.weight : Calc.r1(draft.weight), ...(repas ? { f: repas, k: T.k, p: T.p } : {}) } } }), profile, plan, planDate: today() };
    const tv = Object.fromEntries(HOW[sex].map(([k]) => [k, draft.tours?.[k]]).filter(x => Number.isFinite(x[1])));
    if (Object.keys(tv).length) state.entries = { ...state.entries, [today()]: { ...state.entries[today()], ...tv } };
    if (!save()) { state = old; return; }
    navigator.storage?.persist?.();
    draft = null; step = 0; tab = repas ? 'repas' : 'jour'; day = today(); brouillonGarde();
    if (!old) {
      mesure('plan'); if (repas) mesure('repas');
      if (invite()) { tab = 'profil'; pview = null; fview = true; } // invité par un ami : le défi tout de suite. Le compte n'est pas demandé ici : il est proposé après 3 jours notés (saveCard), ou quand il sert
      else if (aboDepart()) return; // le plan est prêt : l'offre Premium, une seule fois (abo.js)
    }
    render(); if (repas && !fview) toast(tx('Ton repas est noté, avec tes objectifs en face.'), 3500);
  };
}
