/* Calculs de l'app : aucune dépendance, aucun accès à l'écran ni au stockage. */
const Calc = (() => {
  const KCAL_PER_KG = 7700;
  const ACTIVITY = { faible: 1.4, moyen: 1.55, actif: 1.7, tres: 1.9 }; // FAO/OMS : léger 1,40-1,69, modéré 1,70-1,99
  const GAIN_CAP = { debutant: 0.005, intermediaire: 0.005, avance: 0.0025 }; // part du poids par semaine, Iraki 2019 : 0,25-0,5 %, bas de la fourchette si avancé
  const LOSS_CAP = 0.01; // Helms 2014 : 0,5-1 % par semaine
  const MAX_DEFICIT = 0.25; // part de la dépense estimée (choix prudent de l'app)
  const MAX_DEFICIT_KCAL = 750; // AHA/ACC/TOS 2013 : 500 à 750 kcal par jour
  const CALC_VERSION = 3;
  const FLOOR = { h: 1500, f: 1200 }; // bas des fourchettes AHA/ACC/TOS 2013
  /* 16 et 17 ans : le corps grandit encore. Pas d'objectif de perte de poids, jamais de déficit, et les besoins viennent de la formule de la FAO, de l'OMS et de l'ONU
     pour les 10 à 18 ans (Schofield, 1985), sans descendre sous Mifflin. Poids plafonné comme pour les protéines : elle surestime en cas de surpoids important. */
  const AGE_MIN = 16, jeune = p => !!p && p.age < 18;
  const LIMITES = { kg: KCAL_PER_KG, deficit: MAX_DEFICIT_KCAL, ...FLOOR }; // montrées dans « Comment c'est calculé »

  const round = (n, step) => Math.round(n / step) * step;
  const r1 = n => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const toUTC = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const addDays = (s, n) => new Date(toUTC(s) + n * 864e5).toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
  /* Semaine légère : après 6 semaines d'entraînement d'affilée, une semaine plus légère pour récupérer, puis on recommence.
     dates : jours de séance (triés). Une pause de plus de 10 jours remet le compteur à zéro. */
  const lightWeek = (dates, t) => {
    const D = dates.filter(d => d <= t); if (!D.length || diffDays(D.at(-1), t) > 10) return null;
    let start = D[0]; for (let k = 1; k < D.length; k++) if (diffDays(D[k - 1], D[k]) > 10) start = D[k];
    const day = diffDays(start, t) % 49; return day >= 42 ? { end: addDays(t, 48 - day) } : null;
  };
  const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(toUTC(s)) && addDays(s, 0) === s;
  const bmi = (kg, cm) => kg / (cm / 100) ** 2;
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  /* Valeurs d'un champ (w, k, p, s) sur `days` jours finissant à `end` inclus. */
  function values(entries, end, field, days = 7) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const v = entries[addDays(end, -i)]?.[field];
      if (Number.isFinite(v)) out.push(v);
    }
    return out;
  }
  /* Moyenne du poids sur 7 jours ; null s'il y a moins de `min` pesées. */
  function avg7(entries, end, min = 3) {
    const v = values(entries, end, 'w');
    return v.length >= min ? mean(v) : null;
  }
  function lastWeight(entries, until) {
    const d = Object.keys(entries).filter(x => x <= until && Number.isFinite(entries[x].w)).sort().pop();
    return d ? entries[d].w : null;
  }

  const fr = (n, d = 1) => n.toFixed(d).replace('.', ',');
  /* Activité en deux parties : le quotidien (niveau d'activité physique hors sport, FAO/OMS/UNU 2004 : sédentaire 1,40-1,69)
     plus le sport, en MET (Compendium of Physical Activities, Herrmann et al., 2024). Dépense du sport au-dessus du repos :
     (MET - 1) x kg x heures, répartie sur la semaine. Les anciens profils gardent leur niveau d'activité unique. */
  const DAILY = { assis: 1.4, debout: 1.55, physique: 1.75 };
  const SPORT_MET = { muscu: 4.5, course: 9, velo: 7, natation: 7, foot: 7, collectif: 6.5, combat: 7.5, raquette: 6.5, fitness: 7, danse: 5.5, autre: 6 };
  const mifflin = (p, w) => 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'h' ? 5 : -161);
  const bmr = (p, w) => jeune(p) ? Math.max(mifflin(p, w), p.sex === 'h' ? 17.686 * refWeight(p, w) + 658.2 : 13.384 * refWeight(p, w) + 692.6) : mifflin(p, w);
  function cleanSports(a) {
    if (!Array.isArray(a)) return [];
    const seen = new Set();
    return a.filter(x => x && Object.hasOwn(SPORT_MET, x.s) && !seen.has(x.s) && seen.add(x.s) && Number.isInteger(x.n) && x.n >= 1 && x.n <= 14 && Number.isInteger(x.d) && x.d >= 10 && x.d <= 300)
      .slice(0, 10).map(({ s, n, d }) => ({ s, n, d }));
  }
  function pal(p, w) {
    if (!Object.hasOwn(DAILY, p.daily)) return ACTIVITY[p.activity];
    const sport = cleanSports(p.sports).reduce((a, x) => a + (SPORT_MET[x.s] - 1) * w * x.n * x.d / 60, 0) / 7;
    return Math.min(2.4, DAILY[p.daily] + sport / bmr(p, w));
  }
  // Ancienne case d'activité la plus proche (gardée pour la compatibilité des sauvegardes).
  const actOf = (p, w) => { const v = pal(p, w); return Object.entries(ACTIVITY).reduce((b, x) => Math.abs(x[1] - v) < Math.abs(b[1] - v) ? x : b)[0]; };
  // Mifflin-St Jeor x activité
  const expend = (p, w) => bmr(p, w) * pal(p, w);
  const leanMin = (p, w) => Math.ceil(w * (1 - p.bf / 100) / (1 - (p.sex === 'h' ? 0.08 : 0.16)) * 10) / 10;

  /* Fourchette de poids conseillée. Avec la masse grasse : à masse maigre constante. Sinon : d'après la taille. */
  function advice(p, w) {
    const h2 = (p.height / 100) ** 2, lvl = ['debutant', 'intermediaire', 'avance'].indexOf(p.level), man = p.sex === 'h';
    const half = n => Math.round(n * 2) / 2;
    let lo, hi, flag = null;
    if (p.goal === 'prise') {
      const [a, b] = [[0.04, 0.08], [0.03, 0.06], [0.02, 0.04]][lvl];
      lo = w * (1 + a); hi = w * (1 + b);
      if (p.bf ? p.bf > (man ? 25 : 32) : w / h2 >= 30) flag = 'gras';
      return { lo: half(lo), hi: half(hi), suggest: half((lo + hi) / 2), flag };
    }
    if (p.bf) {
      const lean = w * (1 - p.bf / 100), [a, b] = man ? [0.14, 0.17] : [0.21, 0.24];
      lo = lean / (1 - a); hi = lean / (1 - b);
    } else { lo = (man ? 22 : 20.5) * h2 + lvl * h2; hi = (man ? 25 : 24) * h2 + lvl * h2; }
    lo = Math.ceil(Math.max(lo, 18.5 * h2) * 2) / 2; hi = half(Math.min(hi, w));
    if (hi <= lo) return { lo: null, hi: null, suggest: null, flag: 'sec' };
    const first = w * 0.9; // un palier à la fois : 10 % du poids au maximum
    if (first > hi) flag = 'palier';
    return { lo, hi, suggest: Math.min(Math.max(lo, half(Math.max((lo + hi) / 2, first))), r1(w - 0.5)), flag };
  }

  /* Repères de rythme en kg par semaine : zone conseillée, maximum accepté, bout du curseur. */
  function paceZones(p, w) {
    const down = n => Math.floor(n * 20 + 1e-9) / 20;
    let lo, hi, max, end;
    if (p.goal === 'prise') { const c = GAIN_CAP[p.level] * w; lo = c / 2; hi = c; max = c * 1.5; end = c * 2.5; }
    else {
      const t = expend(p, w), room = Math.min(t * MAX_DEFICIT, MAX_DEFICIT_KCAL, t - FLOOR[p.sex]) * 7 / KCAL_PER_KG;
      max = Math.min(LOSS_CAP * w, room); hi = Math.min(0.0075 * w, max); lo = Math.min(0.005 * w, hi * 0.7); end = 0.015 * w;
    }
    max = Math.max(0.1, down(max)); hi = Math.min(max, Math.max(0.1, down(hi))); lo = Math.min(hi, Math.max(0.05, down(lo)));
    return { lo, hi, max, end: Math.max(max + 0.1, down(end)), suggest: Math.max(0.05, Math.round((lo + hi) / 2 * 20) / 20) };
  }
  function paceLevel(p, w) {
    const z = paceZones(p, w), v = p.pace + 1e-9;
    return v < z.lo ? 'doux' : p.pace <= z.hi + 1e-9 ? 'bien' : p.pace <= z.max + 1e-9 ? 'rapide' : 'trop';
  }

  /* Renvoie { champ: message } ; vide si tout est bon. */
  function validate(p, weight) {
    const e = {};
    const within = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
    if (!within(p.age, AGE_MIN, 90)) e.age = 'Entre un âge de 16 à 90 ans.';
    if (!within(p.height, 130, 220)) e.height = ['Entre une taille de {h1} à {h2}.', { h1: 130, h2: 220 }];
    if (!within(weight, 35, 300)) e.weight = ['Entre un poids de {w1} à {w2}.', { w1: 35, w2: 300 }];
    if (p.bf != null && !within(p.bf, 4, 60)) e.bf = 'Entre un pourcentage de 4 à 60, ou coche « Je ne sais pas ».';
    if (Object.keys(e).length) return e;
    if (stable(p)) return e;
    if (jeune(p) && p.goal === 'perte') return { goal: 'Avant 18 ans, ton corps grandit encore : Dinokal ne propose pas de perte de poids.' };
    if (!within(p.target, 35, 300)) e.target = ['Entre un poids de {w1} à {w2}.', { w1: 35, w2: 300 }];
    else if (p.goal === 'perte' && p.target >= weight) e.target = 'Pour une perte, vise moins que ton poids actuel.';
    else if (p.goal === 'prise' && p.target <= weight) e.target = 'Pour une prise, vise plus que ton poids actuel.';
    else if (p.goal === 'perte' && bmi(p.target, p.height) < 18.5)
      e.target = ['Trop bas pour ta taille. Le minimum accepté est {w}.', { w: Math.ceil(18.5 * (p.height / 100) ** 2 * 10) / 10 }];
    else if (p.goal === 'perte' && p.bf && p.target < leanMin(p, weight))
      e.target = ['Trop bas : il te resterait trop peu de masse grasse. Vise au moins {w}.', { w: Math.round(leanMin(p, weight) * 10) / 10 }];
    const z = paceZones(p, weight);
    if (!within(p.pace, 0.05, 5)) e.pace = 'Choisis un rythme.';
    else if (p.pace > z.max + 1e-9) e.pace = ['Trop rapide pour toi. Reste à {r} par semaine ou moins.', { r: z.max }];
    return e;
  }

  /* Quatrième objectif, « Rester en forme » : gardé comme une recomposition avec forme = true. Une version plus ancienne de l'app
     sur un autre téléphone ne connaît que trois objectifs : elle refuserait la sauvegarde en ligne, puis l'écraserait. */
  const goalOf = p => p.goal === 'recomp' && p.forme ? 'forme' : p.goal;
  const stable = p => p.goal === 'recomp' || p.goal === 'forme'; // pas de poids visé ni de rythme
  const refWeight = (p, w) => Math.min(w, 27 * (p.height / 100) ** 2);
  function macros(kcal, p, weight) {
    // Protéines : 1,6-2,2 g/kg (Morton 2018, Iraki 2019). Lipides : 0,5-1,5 g/kg (Iraki 2019).
    // Poids de référence plafonné : évite des protéines démesurées en cas de surpoids important.
    // [protéines mini, protéines visées, lipides] en g/kg, puis part maximum des lipides dans les calories. On vise le deuxième chiffre tant que les protéines restent sous
    // 35 % des calories ; avec peu de calories, on descend au plus bas au premier, pour laisser de la place aux glucides.
    const ref = refWeight(p, weight), [lo, hi, fk, fmax] = { perte: [2, 2.2, 1, 0.32], recomp: [2, 2.2, 1.1, 0.35], prise: [2.1, 2.1, 1.3, 0.35], forme: [1.6, 1.6, 1.2, 0.35] }[jeune(p) ? 'forme' : goalOf(p)];
    const prot = round(Math.max(ref * lo, Math.min(ref * hi, kcal * 0.35 / 4)), 5);
    const fat = round(Math.min(ref * fk, kcal * fmax / 9), 5);
    return { p: prot, f: fat, c: Math.max(0, round((kcal - prot * 4 - fat * 9) / 4, 5)) };
  }

  /* Même plan, autres calories. Macros réglées à la main (plan.own) : protéines et lipides ne bougent pas, les glucides font la différence
     (et les lipides s'il n'y a plus assez de glucides). Sinon : nouvelle répartition conseillée. */
  function withKcal(plan, kcal, p, w) {
    if (!plan.own) return { ...plan, kcal, ...macros(kcal, p, w) };
    // Arrondi au gramme du dessus : jamais sous les calories demandées, donc jamais sous le plancher
    const c = Math.max(0, Math.ceil((kcal - plan.p * 4 - plan.f * 9) / 4)), f = c ? plan.f : Math.max(0, Math.min(plan.f, Math.ceil((kcal - plan.p * 4) / 9)));
    return { ...plan, kcal: plan.p * 4 + f * 9 + c * 4, f, c };
  }
  /* Macros tapées à la main : { p, f, c, kcal, rate (kg par semaine attendus), err, min, warn: [quoi, repère en g] }.
     Refusées sous le plancher de calories, ou si le déficit dépasse celui que l'app s'autorise (sauf si le plan en cours y est déjà). */
  function checkMacros(m, p, w, plan) {
    const v = [m.p, m.f, m.c]; if (!v.every(x => Number.isFinite(x) && x >= 0)) return { err: 'vide' };
    const [P, F, C] = v.map(Math.round), kcal = P * 4 + F * 9 + C * 4, ref = refWeight(p, w), near = x => round(x, 5), { tdee } = plan;
    const min = jeune(p) ? round(tdee * 0.95, 10) // la marge des arrondis, pas un déficit
      : Math.max(FLOOR[p.sex], Math.min(plan.kcal, round(tdee - Math.min(tdee * MAX_DEFICIT, MAX_DEFICIT_KCAL), 10)));
    const err = P > 600 || F > 500 || C > 1500 || kcal > 8000 ? 'trop' : kcal < min ? 'bas' : null;
    const warn = F < ref * 0.5 ? ['f', Math.ceil(ref * 0.5 / 5) * 5] : P < ref * 1.2 ? ['p', near(ref * 1.6)] : P > ref * 2.6 ? ['P', near(ref * 2.2)] : null;
    return { p: P, f: F, c: C, kcal, rate: (kcal - tdee) * 7 / KCAL_PER_KG, err, min, warn };
  }
  /* Le plan que l'app conseille aujourd'hui : calé sur la dépense réelle quand on la connaît, sinon calculé d'après le profil. */
  function advised(state, t, w) {
    const { own, ...plan } = state.plan;
    return { ...(recal({ ...state, plan }, t) ?? computePlan(state.profile, w)), cv: CALC_VERSION };
  }

  function computePlan(p, weight) {
    const tdee = expend(p, weight), floor = FLOOR[p.sex];
    let kcal, rate = 0;
    if (stable(p) || jeune(p) && p.goal === 'perte') kcal = goalOf(p) === 'forme' || jeune(p) || bmi(weight, p.height) < 20 ? tdee : tdee * 0.95;
    else {
      rate = Math.min(p.pace, paceZones(p, weight).max) * (p.goal === 'perte' ? -1 : 1);
      kcal = tdee + rate * KCAL_PER_KG / 7;
    }
    kcal = Math.max(floor, round(kcal, 10));
    const weeks = rate ? Math.max(1, Math.round((p.target - weight) / rate)) : null;
    return { kcal, ...macros(kcal, p, weight), steps: p.age >= 60 ? 7000 : 8000, cv: CALC_VERSION, rate, tdee: round(tdee, 10), weeks };
  }

  /* Jours d'entraînement (state.tdays : 0 = lundi … 6 = dimanche). Un jour prévu, ou un jour où une séance est notée.
     Les jours de séance ont plus de glucides, les jours de repos moins ; protéines et lipides ne bougent pas.
     L'écart entre les deux vaut 20 % des calories (400 kcal au plus), réparti pour que la moyenne de la semaine
     reste celle du plan : avec n jours de séance, +écart × (7 − n) / 7 les jours de séance, −écart × n / 7 les autres. */
  const weekday = d => (new Date(d + 'T12:00').getDay() + 6) % 7;
  const trainDay = (state, d) => !!state.tdays?.length && (state.tdays.includes(weekday(d)) || daySessions(state.entries?.[d] || {}).length > 0);
  function dayPlan(state, d) {
    const pl = state.plan, n = state.tdays?.length || 0;
    if (!pl || !n || n >= 7) return { ...pl, day: null };
    const swing = Math.min(400, pl.kcal * 0.2), train = trainDay(state, d);
    const want = train ? swing * (7 - n) / 7 : -swing * n / 7;
    // Jamais sous le plancher de calories, jamais des glucides négatifs
    const low = Math.max(-pl.c, (jeune(state.profile) ? Math.min(pl.kcal, pl.tdee * 0.9) : FLOOR[state.profile?.sex] ?? 0) - pl.kcal) / 4;
    const dc = Math.max(Math.ceil(low / 5) * 5, round(want / 4, 5));
    return { ...pl, kcal: pl.kcal + dc * 4, c: pl.c + dc, day: train ? 'train' : 'rest' };
  }
  const cleanTdays = v => Array.isArray(v) ? [...new Set(v.filter(x => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : null;

  /* Bilan des 7 jours terminés hier (aujourd'hui est incomplet). */
  function weekly(state, today) {
    const end = addDays(today, -1), { entries: en, plan, profile: p } = state;
    const w = values(en, end, 'w'), wp = values(en, addDays(end, -7), 'w');
    const k = values(en, end, 'k'), pr = values(en, end, 'p'), s = values(en, end, 's');
    const out = {
      from: addDays(end, -6), end, avg: mean(w), prev: mean(wp), nW: w.length, nWPrev: wp.length,
      nK: k.length, kcal: mean(k), nP: pr.length, pHit: pr.filter(v => v >= plan.p * 0.9).length,
      nS: s.length, steps: mean(s), change: null, status: 'attente', delta: 0, newKcal: plan.kcal
    };
    if (w.length >= 4 && wp.length >= 4) out.change = out.avg - out.prev;
    if (w.length < 4) return { ...out, reason: 'pesees' };
    if (wp.length < 4) return { ...out, reason: 'precedente' };
    if (diffDays(state.planDate, today) < 14) return { ...out, reason: 'recent' };
    // Moins de 5 jours de repas notés : on juge sur le poids seul, plus prudemment
    // (tendance sur 2 semaines, écart d'au moins 0,3 kg par semaine, 100 kcal à la fois).
    const weightOnly = k.length < 5;
    let trend = out.change;
    if (weightOnly) {
      const a = avg7(en, end), b = avg7(en, addDays(end, -14));
      if (a === null || b === null) return { ...out, reason: 'calories' };
      trend = (a - b) / 2;
    } else if (Math.abs(out.kcal - plan.kcal) > plan.kcal * 0.1) return { ...out, reason: 'ecart' };
    const dev = trend - plan.rate;
    if (Math.abs(dev) < (weightOnly ? 0.3 : 0.2)) return { ...out, status: 'ok', weightOnly, trend };
    const step = weightOnly ? 100 : clamp(round(Math.abs(dev) * KCAL_PER_KG / 7 * 0.5, 50), 100, 200);
    const next = Math.max(jeune(p) ? Math.min(plan.kcal, round(expend(p, out.avg), 10)) : FLOOR[p.sex], plan.kcal - Math.sign(dev) * step);
    if (jeune(p) && next <= plan.kcal && (stable(p) || next === plan.kcal)) return { ...out, status: 'ok', weightOnly, trend }; // prendre du poids en grandissant est normal
    if (next === plan.kcal) return { ...out, status: 'plancher', weightOnly, trend };
    return { ...out, status: 'ajuster', delta: next - plan.kcal, newKcal: next, weightOnly, trend };
  }

  /* Date estimée d'arrivée au rythme des 14 derniers jours. */
  function projection(state, today) {
    const p = state.profile;
    if (p.goal === 'recomp') return null;
    const a = avg7(state.entries, today), b = avg7(state.entries, addDays(today, -14));
    if (a === null || b === null) return null;
    const left = p.target - a, rate = (a - b) / 2;
    if (p.goal === 'perte' ? left >= 0 : left <= 0) return { done: true };
    if (Math.abs(rate) < 0.05 || Math.sign(rate) !== Math.sign(left)) return { away: true };
    const days = Math.ceil(left / rate * 7);
    return days > 730 ? { away: true } : { date: addDays(today, days) };
  }

  /* ---------- Aliments ----------
     item : { n, g, k, p, c?, f? }. c glucides, f lipides (facultatifs : absents des anciens aliments).
     Avec g (grammes), k, p, c et f valent pour 100 g ; sans g, ce sont des totaux. */
  const norm = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  // Racine d'un mot : sans s ni x final. En anglais, aussi « strawberry » = « strawberries », « peach » = « peaches », « tomato » = « tomatoes », « cookie » = « cookies »
  let EN = false; const stem = w => w.length < 4 ? w : !EN ? w.replace(/[sx]$/, '')
    : w.length > 4 && /(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : w.length > 5 && /[^aeiou]oes?$/.test(w) ? w.replace(/es?$/, '')
    : w.length > 5 && /ies?$/.test(w) ? w.replace(/es?$/, '') : w.length > 4 && /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'i' : w.replace(/[sx]$/, '');
  const itemTotal = it => { const r = it.g == null ? 1 : it.g / 100, x = v => v == null ? null : v * r; return { k: it.k * r, p: it.p * r, c: x(it.c), f: x(it.f) }; };
  /* Totaux ; nc = nombre d'aliments sans glucides ou lipides connus (non comptés). */
  function foodTotal(items) {
    const t = items.map(itemTotal), s = key => Math.round(t.reduce((a, x) => a + (x[key] || 0), 0));
    return { k: s('k'), p: s('p'), c: s('c'), f: s('f'), nc: t.filter(x => x.c == null || x.f == null).length };
  }
  /* Aliments absents des tables officielles mais très cherchés (valeurs moyennes du commerce, pour 100 g ou 100 ml). */
  const EXTRA = [
    ["Skyr nature", 60, 10.5, 4, 0.2],
    ["Protéine en poudre (whey)", 380, 75, 8, 6],
    ["Tacos français (viande, frites, sauce fromagère)", 230, 10, 24, 10.5, "Tacos français"],
    // barre : moyenne du commerce ; Big Mac : USDA ; poke bowl et ramen : recettes types calculées avec la table Ciqual
    ["Barre protéinée (aliment moyen)", 370, 33, 35, 12, "Barre protéinée"],
    ["Big Mac (McDonald's)", 257, 11.8, 20.1, 15, "Big Mac"],
    ["Poke bowl au saumon (riz, saumon, avocat, crudités)", 152, 6.4, 15.5, 6.9, "Poke bowl au saumon"],
    ["Ramen (bouillon, nouilles, porc, œuf)", 72, 5.1, 6.3, 2.8, "Ramen"]
  ];
  /* Mots qu'on tape mais qui ne sont pas dans le nom officiel (marques, surnoms). */
  const TAGS = {
    "Pâte à tartiner chocolat et noisette": "nutella",
    "Cola, sucré": "coca coke soda", "Cola, sans sucres ajoutés, avec édulcorants": "coca coke soda zero light",
    "Protéine en poudre (whey)": "proteine"
  };
  /* Ce que les gens tapent -> l'aliment à montrer en premier, quand le nom officiel est autre (« ketchup » : Catsup) ou que la table
     met d'abord une forme rare (« café » : du café moulu à 341 kcal). { nom exact de la table: 'mot|autre mot' } */
  const FIRST = {
    "Pétales de céréales, nature, sans sucres ajoutés, non enrichies en vitamines et minéraux": "céréales",
    "Pétales de maïs nature, non enrichis en vitamines et minéraux": "corn flakes|cornflakes",
    "Pâtes sèches, standard, cuites, sans sel ajouté": "pâtes|spaghetti|macaroni|penne|coquillettes|tagliatelles|fusilli|farfalle|torsades",
    "Pâtes à la bolognaise (spaghetti, tagliatelles…), préemballées": "bolognaise|pâtes bolognaise|spaghetti bolognaise",
    "Pain de tradition française (par ex. : baguette, boule…)": "pain",
    "Sauce tomate aux oignons, préemballée": "sauce tomate",
    "Porc, rôti cuit": "porc|rôti de porc|rôti",
    "Canard, magret grillé/poêlé": "canard|magret|magret de canard",
    "Café, non instantané, sans sucres ajoutés, prêt à boire": "café|café noir",
    "Café expresso, non instantané, sans sucres ajoutés, prêt à boire": "expresso|espresso",
    "Café décaféiné, non instantané, sans sucres ajoutés, prêt à boire": "déca",
    "Café au lait, café crème ou cappuccino, instantané ou non, sans sucres ajoutés, prêt à boire": "café au lait|cappuccino|café crème|latte",
    "Thé infusé, sans sucres ajoutés": "thé",
    "Eau du robinet": "eau|eau plate",
    "Eau de source gazeuse ou plate": "eau gazeuse|eau pétillante",
    "Boisson à l'avoine, nature, sans sucres ajoutés, non enrichie, préemballée": "lait d'avoine",
    "Boisson à l'amande, préemballée (aliment moyen)": "lait d'amande",
    "Boisson au thé, aromatisée, sucrée": "ice tea|thé glacé|lipton",
    "Boisson énergisante, sucrée": "red bull|monster|boisson énergisante",
    "Pastis": "ricard",
    "Boisson gazeuse aux fruits (teneur en fruits >= 10% et < 50%), sucrée": "orangina",
    "Boisson gazeuse aux fruits (teneur en fruits < 10%), sucrée": "fanta",
    "Boisson gazeuse aromatisée, sans fruit, sucrée": "sprite",
    "Cola, sucré": "pepsi",
    "Cola, sans sucres ajoutés, avec édulcorants": "coca light",
    "Boulgour de blé, cuit, sans sel ajouté": "boulgour",
    "Blé dur (grains entiers), précuit, cuit, sans sel ajouté": "blé|ebly",
    "Pain au chocolat, artisanal": "chocolatine|pain au chocolat",
    "Crêpe, nature, préemballée, rayon frais": "crêpe",
    "Pancake (petite crêpe épaisse), sucrée, préemballée": "pancake",
    "Flocons d'avoine bouillis/cuits à l'eau": "porridge",
    "Muesli croustillant aux fruits à coque et/ou graines uniquement, non enrichi en vitamines et minéraux": "granola",
    "Poulet, filet sans peau grillé/poêlé": "poulet|blanc de poulet|escalope de poulet|filet de poulet",
    "Poulet, cuisse, viande et peau rôtie/cuite au four": "cuisse de poulet|poulet rôti|cuisse",
    "Boeuf, steak haché 15% MG cuit": "viande hachée|steak|boeuf haché",
    "Jambon cuit, supérieur, découenné dégraissé": "jambon|jambon blanc",
    "Saucisse (aliment moyen)": "saucisse",
    "Saucisse de Strasbourg ou knack, à cuire": "knacki",
    "Foie gras, canard, bloc (aliment moyen)": "foie gras",
    "Agneau, gigot rôti/cuit au four": "agneau",
    "Nuggets ou croquette panée de poulet, préemballé": "nuggets",
    "Thon, au naturel, appertisé, égoutté": "thon en boîte",
    "Surimi, bâtonnets, tranche ou râpé saveur crabe": "surimi",
    "Fromage frais type petit suisse, nature, 4% MG environ": "petit suisse",
    "Crème 30% MG, épaisse, rayon frais": "crème fraîche|crème",
    "Emmental ou emmenthal": "fromage|gruyère râpé|fromage râpé",
    "Fromage de chèvre bûche": "chèvre|fromage de chèvre",
    "Raisin cru (aliment moyen)": "raisin",
    "Poire, chair, crue (aliment moyen)": "poire",
    "Noix, cerneau, séchée": "noix",
    "Maïs doux, appertisé, égoutté": "maïs",
    "Salade verte, crue, sans assaisonnement": "salade|salade verte",
    "Chou vert, cuit": "chou",
    "Concombre, chair et peau, cru": "concombre",
    "Tortilla souple (à garnir), à base de blé": "tortilla",
    "Pizza aux fromages, préemballée": "pizza 4 fromages",
    "Pizza au fromage ou pizza margherita, préemballée": "pizza margherita",
    "Hamburger, de restauration rapide": "burger",
    "Big Mac (McDonald's)": "big mac|mcdo",
    "Nouilles asiatiques cuisinées (boeuf, poulet, légumes…) non instantanées": "nouilles",
    "Paëlla, préemballée": "paella",
    "Quenelle nature, à cuire": "quenelle",
    "Falafel ou boulette de pois-chiche et/ou fève, préemballé": "falafel|fallafel",
    "Sucre blanc": "sucre",
    "Confiture ou marmelade ou gelée, tout type de fruits, non allégée en sucres (aliment moyen)": "confiture",
    "Cacao, sans sucres ajoutés, poudre soluble": "cacao|cacao en poudre",
    "Tarte ou tartelette aux pommes": "tarte",
    "Muffin, au chocolat, préemballé": "muffin",
    "Éclair": "éclair au chocolat",
    "Glace ou crème glacée, bac ou pot (aliment moyen)": "glace vanille|glace|crème glacée",
    "Céleri branche, cru": "céleri",
    "Bonbon gélifié": "bonbons|haribo",
    "Cacahuète, grillée, salée": "cacahuètes",
    "Pop-corn ou maïs éclaté, à l'huile, salé": "popcorn|pop corn",
    "Biscuit sec petit beurre": "biscuit|gâteau sec",
    "Biscuit au chocolat fourré (\"sandwiché\") parfum vanille, rond, noir et blanc": "oreo",
    "Barre ou confiserie chocolatée au lait": "kinder",
    "Gaufrette fourrée et/ou enrobée de chocolat": "kinder bueno",
    "Barre chocolatée biscuitée": "kit kat|twix",
    "Barre chocolatée aux fruits secs": "snickers",
    "Barre chocolatée non biscuitée enrobée": "mars",
    "Beignet ou donut fourré aux fruits (fourrage type confiture), préemballé": "donut",
    "Galette des rois feuilletée, fourrée frangipane, et Pithiviers": "galette des rois",
    "Barre protéinée (aliment moyen)": "barre protéinée",
    "Galette ou pavé au blé et soja (convient aux véganes ou végétaliens), préemballé": "steak végétal|steak de soja",
    "Huile d'olive vierge extra": "huile",
    "Chips de pommes de terre nature ou aromatisées": "chips",
    "Chips de maïs ou tortilla chips, nature": "tortilla chips|doritos|nachos",
    "Champignon de Paris ou champignon de couche, sauté/poêlé, sans matière grasse": "champignon|champignon de paris",
    "Lasagnes ou canellonis à la viande (bolognaise), préemballés": "lasagnes|cannelloni",
    "Couscous au poulet": "couscous",
    "Purée de pomme de terre (aliment moyen)": "purée|purée de pomme de terre",
    "Rillettes pur porc": "rillettes",
    "Pâté ou terrine de campagne": "pâté|terrine",
    "Mousse au chocolat (base laitière), rayon frais": "mousse au chocolat|mousse",
    "Sandwich grec ou kebab, pita, crudités": "kebab|grec|döner",
    "Bière \"coeur de marché\" (4-5° alcool)": "bière|bière blonde|heineken|kronenbourg",
    "Betterave rouge, cuite": "betterave",
    "Petits pois, appertisés, égouttés": "petits pois",
    "Épinard, cuit": "épinards",
    "Aubergine, cuite": "aubergine",
    "Poivron, vert, jaune ou rouge, cuit (aliment moyen)": "poivron",
    "Moule, bouillie/cuite à l'eau": "moules",
    "Sardine, à l'huile, appertisée, égouttée": "sardines"
  };
  /* Aliments courants : remontés en tête de recherche, avec leurs portions toutes prêtes [libellé, grammes]. */
  const COMMON = {
    "Skyr nature": [["1 pot", 150]],
    "Protéine en poudre (whey)": [["1 dose", 30]],
    "Barre protéinée (aliment moyen)": [["1 barre", 50]],
    "Big Mac (McDonald's)": [["1 Big Mac", 219]],
    "Poke bowl au saumon (riz, saumon, avocat, crudités)": [["1 bol", 400]],
    "Ramen (bouillon, nouilles, porc, œuf)": [["1 bol", 525]],
    "Café, non instantané, sans sucres ajoutés, prêt à boire": [["1 tasse", 100], ["1 mug", 200]],
    "Café expresso, non instantané, sans sucres ajoutés, prêt à boire": [["1 expresso", 40]],
    "Thé infusé, sans sucres ajoutés": [["1 tasse", 200]],
    "Cola, sucré": [["1 canette", 330], ["1 verre", 200]],
    "Cola, sans sucres ajoutés, avec édulcorants": [["1 canette", 330], ["1 verre", 200]],
    "Tacos français (viande, frites, sauce fromagère)": [["1 tacos M", 450], ["1 tacos L", 650]],
    "Pâte à tartiner chocolat et noisette": [["1 c. à café", 6], ["1 c. à soupe", 16], ["1 tartine", 20]],
    "Riz blanc, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz basmati, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz complet, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz blanc, cru": [["1 portion",  70]],
    "Pâtes sèches, standard, cuites, sans sel ajouté": [["1 assiette",  220]],
    "Pâtes sèches, standard, crues": [["1 portion",  80]],
    "Pâtes sèches, au blé complet, cuites, sans sel ajouté": [["1 assiette",  220]],
    "Pâtes fraîches, aux oeufs, cuites, sans sel ajouté": [["1 assiette",  200]],
    "Semoule ou graine de couscous, cuite, sans sel ajouté": [["1 assiette",  200]],
    "Quinoa, bouilli/cuit à l'eau, sans sel ajouté": [["1 assiette",  180]],
    "Flocons d'avoine": [["1 bol",  50], ["1 c. à soupe",  10]],
    "Pain de tradition française (par ex. : baguette, boule…)": [["1/4 de baguette",  65], ["1 tranche",  30]],
    "Pain complet ou intégral (à la farine T150)": [["1 tranche",  35]],
    "Pain de mie complet, préemballé": [["1 tranche",  25]],
    "Muesli (aliment moyen)": [["1 bol",  50]],
    "Pomme, chair et peau, crue": [["1 pomme",  150]],
    "Pomme de terre, bouillie/cuite à l'eau": [["1 pomme de terre",  150]],
    "Pomme de terre, rôtie/cuite au four": [["1 pomme de terre",  150]],
    "Patate douce, cuite": [["1 patate douce",  150]],
    "Poulet, filet sans peau grillé/poêlé": [["1 filet",  110]],
    "Poulet, filet sans peau cru": [["1 filet",  150]],
    "Dinde, escalope grillée/poêlée": [["1 escalope",  110]],
    "Dinde, escalope crue": [["1 escalope",  130]],
    "Boeuf, steak haché 5% MG cuit": [["1 steak",  80]],
    "Boeuf, steak haché 5% MG cru": [["1 steak",  100]],
    "Boeuf, steak haché 15% MG cuit": [["1 steak",  80]],
    "Boeuf, steak haché 15% MG cru": [["1 steak",  100]],
    "Jambon cuit, supérieur, découenné dégraissé": [["1 tranche",  45]],
    "Oeuf dur": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Oeuf au plat, sans matière grasse": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Oeuf cru": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Omelette nature, faite maison": [["2 œufs",  120], ["3 œufs",  180]],
    "Thon, au naturel, appertisé, égoutté": [["1 petite boîte",  100]],
    "Saumon, cuit, sans précision (aliment moyen)": [["1 pavé",  120]],
    "Saumon, élevage, cru": [["1 pavé",  130]],
    "Saumon fumé": [["1 tranche",  25]],
    "Cabillaud, cuit, sans précision (aliment moyen)": [["1 filet",  130]],
    "Crevette, cuite": [["1 poignée",  50]],
    "Lentille, bouillie/cuite à l'eau (aliment moyen)": [["1 assiette",  200]],
    "Pois chiche, appertisé, égoutté": [["1/2 boîte",  130]],
    "Haricot rouge, appertisé, égoutté": [["1/2 boîte",  130]],
    "Tofu nature, préemballé": [["1/2 bloc",  100]],
    "Fromage blanc, nature, 0% MG": [["1 pot",  100], ["1 bol",  200]],
    "Fromage blanc, nature, 2-3% MG": [["1 pot",  100], ["1 bol",  200]],
    "Yaourt ou lait fermenté, nature": [["1 pot",  125]],
    "Yaourt à la grecque nature": [["1 pot",  125]],
    "Lait demi-écrémé, UHT": [["1 verre",  200], ["1 bol",  250]],
    "Lait écrémé, UHT": [["1 verre",  200], ["1 bol",  250]],
    "Emmental ou emmenthal": [["1 portion",  30]],
    "Mozzarella au lait de vache": [["1 boule",  125]],
    "Comté": [["1 portion",  30]],
    "Parmesan": [["1 c. à soupe râpé",  7]],
    "Banane, chair sans peau, crue": [["1 banane",  120]],
    "Orange, chair sans peau, sans pépins, crue": [["1 orange",  150]],
    "Brocoli, cuit (aliment moyen)": [["1 assiette",  150]],
    "Haricot vert, cuit": [["1 assiette",  150]],
    "Courgette, chair et peau, cuite": [["1 assiette",  150]],
    "Carotte, crue": [["1 carotte",  80]],
    "Tomate ronde, crue": [["1 tomate",  120]],
    "Avocat, chair sans peau, sans noyau, cru": [["1/2 avocat",  70]],
    "Huile d'olive vierge extra": [["1 c. à soupe",  14], ["1 c. à café",  5]],
    "Beurre à 80% MG minimum, doux": [["1 noisette",  10]],
    "Beurre de cacahuète ou pâte d'arachide": [["1 c. à soupe",  15]],
    "Amande, avec peau, sans sel ajouté": [["1 poignée",  30]],
    "Miel": [["1 c. à café",  7], ["1 c. à soupe",  20]],
    "Chocolat noir 70 % de cacao environ, de dégustation, tablette": [["1 carré",  10]]
  };
  /* Cuillères pour tout ce qui se dose à la cuillère : huiles, beurres, sucres, sauces froides, poudres, graines.
     Marche aussi pour les produits de marque (« Huile d'olive, Puget »), d'après le début du nom.
     [règle, g pour 1 c. à soupe, g pour 1 c. à café, la petite cuillère d'abord ?] ; la première règle qui colle gagne. */
  const HOT = 'tomate|poivre vert|bolognaise|carbonara|béchamel|fromage|champignon|crème|chaude|basquaise|vin |madère|chasseur|indienne|tandoori|légumes|viande|armoricaine|veneur|bourguignonne|oseille|échalote|au beurre|roquefort|pasta|spaghetti|alfredo|marinara|cheese|gravy|mix';
  const SPOON = [
    [/^huile/iu, 14, 5],
    [/^(beurre d[e'’] ?(cacahu|amande|arachide|cajou|noisette)|pâte à tartiner|nutella|purée d[e'’] ?(amande|arachide|cajou|noisette|sésame)|tahin)/iu, 16, 6],
    [/^(beurre|margarine|matière grasse|graisse|saindoux|ghee)/iu, 15, 5],
    [/^(sucre|cassonade)/iu, 12, 4, true],
    [/^(miel|confiture|gelée d|marmelade|sirop d[e'’] ?(érable|agave)|crème de marron)/iu, 20, 7],
    [new RegExp(`^(mayonnaise|ketchup|moutarde|vinaigrette|vinaigre|pesto|tapenade|houmous|guacamole|crème \\d|crème d'isigny|crème fraîche|crème ou spécialité|crème légère|crème chantilly|sauce(?!.*(${HOT})))`, 'iu'), 15, 5],
    [/^(farine|cacao|chapelure|levure|maïzena|fécule)/iu, 8, 3],
    [/^(chia|graine de (lin|chia|courge|tournesol)|lin,|sésame, graine)/iu, 10, 3]
  ];
  /* En anglais, le mot qui compte finit le nom (« Walnut oil ») ; les aliments de la liste simple ont déjà leurs portions. */
  const SPOON_EN = [['oil', 14, 5], ['butter|margarine|shortening|lard|ghee', 14, 5], ['sugar', 12, 4, true], ['honey|jam|jelly|marmalade|syrup|molasses', 20, 7], ['dressing|mayonnaise|ketchup|mustard|vinegar|relish|dip|gravy|(?<!ice )cream|sauce', 15, 5], ['flour|cocoa|cornstarch|starch', 8, 3], ['seeds?', 10, 3]]
    .map(([w, ...x]) => [new RegExp(`^(?!.* (?:in|with|and) )[a-z0-9' &.-]*\\b(?:${w})(?=,| \\(|$)`, 'i'), ...x]);
  let FR = true; // table française (Ciqual) : portions par famille, et pas les règles anglaises
  const spoon = n => { for (const [r, s, c, small] of FR || LOCAL[n] ? SPOON : [...SPOON, ...SPOON_EN]) if (r.test(n)) { const L = [['1 c. à soupe', s], ['1 c. à café', c], ['2 c. à soupe', 2 * s]]; return small ? [L[1], L[0], L[2]] : L; } return null; };
  /* Portions françaises par famille : le « + » de la recherche ajoute la première, elle doit donc être réaliste (100 g de noix ou une demi-bouteille
     de vin, non). « début du nom = portion et poids ; autre portion » ; la première ligne qui colle gagne. Poids usuels, à ajuster sur la fiche. */
  const PARTS = `
.*(déshydraté|lyophilisé|poudre|instantanée? non reconstitué)(?!.*reconstitué) = 1 c. à soupe 10
.*(dès \d|infantile|pour bébé|1er âge|2e âge) = 1 petit pot 130
fruits de mer = 1 portion 100
fondue de poireau = 1 portion 150
pêche melba|poire belle hélène = 1 coupe 180
(omelette norvégienne|tortilla espagnole) = 1 part 120
viande en sauce|chop suey|tripes|lapin à la|meloukhia|langue de boeuf sauce|palette à la diable = 1 assiette 250
salade.*crue = 1 bol 50
confit de canard = 1 cuisse 150
pâte (brisée|feuilletée|sablée|à pizza|phyllo) = 1/4 de pâte 60
petit pain grillé suédois = 2 pains 20
maïs.*épi = 1 épi 150
crème anglaise = 4 c. à soupe 60
boulette d'avesne = 1 portion 30
caramel liquide = 1 c. à soupe 20
foie gras|foie de morue = 1 tranche 40
chicorée (rouge|verte|frisée) = 1 bol 50
boisson concentrée|apéritif anisé.*diluer = 1 dose 20
eau de vie|vodka|whisky|rhum|gin|liqueur|alcool|saké|crème de cassis = 1 verre 40
eau = 1 verre 200 ; 1 bouteille 500
pastis = 1 dose 20
vin|champagne|pétillant|kir|marsala|sangria|apéritif = 1 verre 125
cidre|cocktail = 1 verre 150
bière|panaché = 1 demi 250 ; 1 canette 330 ; 1 pinte 500
café.*(moulu|grain)|thé.*feuille|chicorée(?!.*(boisson|prête|reconstitué)) = 1 c. à café 2
café expresso = 1 tasse 40
café|chicorée = 1 tasse 150 ; 1 mug 250
thé|infusion|tisane|chocolat chaud|boisson cacaotée = 1 tasse 200 ; 1 bol 300
boisson énergisante = 1 canette 250 ; 1 grande canette 500
boisson.*(soja|amande|avoine|riz|noisette|coco|châtaigne|épeautre|végétal|lactée|cacao|chocolat) = 1 verre 200 ; 1 bol 250
boisson|cola|limonade|tonic|diabolo|citronnade|kombucha = 1 canette 330 ; 1 verre 200
jus de citron|jus de lime|spécialité à diluer = 1 c. à soupe 15 ; 1 citron 40
lait concentré = 1 c. à soupe 20
lait de coco|crème de coco|lait ou crème de coco = 1/2 brique 100
jus|nectar|smoothie|milkshake|kéfir|lait = 1 verre 200 ; 1 bol 250
sirop(?!.*(érable|agave)) = 1 dose 20
soupe|velouté|bouillon|court-bouillon = 1 bol 250 ; 1 assiette 300
pâtes fraîches farcies = 1 assiette 200
pâtes (à la|au|aux) = 1 assiette 300
(flocons.*(bouilli|cuit)|porridge) = 1 bol 250
riz soufflé = 1 bol 35
riz au lait|semoule au lait|gâteau de (riz|semoule) = 1 pot 120
riz cantonais|riz.*(cuisiné|pilaf|garni)|risotto|paëlla|nouilles|pad = 1 assiette 300
(riz|pâtes|vermicelles?|semoule|quinoa|boulgour|blé|épeautre|orge|millet|mil|sarrasin|polenta|sorgho|amarante|frik|tapioca)(?!.*(soufflé|galette|à cuire|farce|sauce|farci)).*(cuit|bouilli|vapeur) = 1 assiette 200 ; 1 bol 150
(riz|pâtes|vermicelles?|semoule|quinoa|boulgour|blé|épeautre|orge|millet|mil|sarrasin|polenta|sorgho|amarante|frik|tapioca|grains) = 1 portion 70
frites|potatoes|pomme de terre (noisette|duchesse|dauphine|rissolée|sautée)|pommes? (noisette|duchesse|dauphine)|rostis = 1 portion 150
purée de pomme|aligot = 1 assiette 200
gnocchi = 1 assiette 200
salade de pommes? de terre = 1 assiette 200
(pomme de terre|patate)(?!.*chips) = 1 pomme de terre 150
(igname|manioc|taro|topinambour|rutabaga) = 1 portion 150
(lentille|pois (chiche|cassé)|haricots? (rouge|blanc|noir|mungo|flageolet|coco|de lima)s?|flageolet|fève|soja|lupin).*(cuit|bouilli|appertisé|sauce tomate) = 1 assiette 200
(lentille|pois (chiche|cassé)|haricot (rouge|blanc|noir|mungo|flageolet)|flageolet|fève|soja|lupin) = 1 portion 60
pain au chocolat|pain au choc = 1 pain au chocolat 70
pain aux raisins = 1 pain aux raisins 100
pain (au lait|viennois|brioché) = 1 pain 40
pain (pour|panini|pita|bagnat|naan) = 1 pain 70
pain d'épices? = 1 tranche 25
pain (de mie|grillé|suédois|azyme|croustillant) = 1 tranche 25
pain perdu = 1 tranche 70
pain = 1 tranche 30 ; 1/4 de baguette 65
biscotte|gressin|cracotte|tartine|toast|craquelin|croûton|galette de .*soufflé = 2 pièces 18
croissant au jambon|croissant aux amandes = 1 croissant 100
chausson = 1 chausson 100
viennoiserie = 1 pièce 70
croissant = 1 croissant 60
brioche|panettone|kouign|pogne|couronne = 1 tranche 45
crêpe dentelle = 2 crêpes 12
crêpe fourrée = 1 crêpe 70
crêpe ou galette|galette de sarrasin.*garni|galette complète = 1 galette 150
crêpe|galette de sarrasin|blinis = 1 crêpe 45
gaufre = 1 gaufre 60
pancake = 1 pancake 40
tortilla = 1 tortilla 60
wrap|burritos|fajita = 1 wrap 180
muesli|céréales|flocons|avoine|pétales|son = 1 bol 45
omelette = 2 œufs 120 ; 3 œufs 180
oeufs? brouillé = 2 œufs 120
oeufs?.*blanc = 1 blanc 33
oeufs?.*jaune = 1 jaune 18
oeufs? de caille = 5 œufs 50
oeufs? de (lompe|saumon|cabillaud|truite)|caviar(?! d'aubergine) = 1 c. à soupe 15
oeufs? au lait = 1 pot 110
oeufs? de|oeufs? d'oie = 1 œuf 80
oeuf = 1 œuf 55 ; 2 œufs 110 ; 3 œufs 165
.*(cordon bleu) = 1 cordon bleu 100
nuggets = 5 nuggets 100 ; 1 nugget 20
steak haché|boeuf, steak haché|haché = 1 steak 100
burger|hamburger|cheeseburger|double cheeseburger = 1 burger 200 ; 1 petit burger 110
(boeuf|veau|cheval|autruche|cerf|chevreuil|sanglier|gibier|mouton|agneau)(?!.*(tripes|foie|rognon|langue)).*(escalope|steak|entrecôte|faux-filet|rumsteck|bavette|onglet|hampe|tournedos|filet|merlan|macreuse) = 1 pièce 150
agneau.*côte = 2 côtelettes 100
(porc|veau).*côte = 1 côte 130
(poulet|pintade|canard|dinde|lapin).*cuisse = 1 cuisse 130
poulet.*pilon = 1 pilon 60
poulet.*(aile|manchon) = 2 ailes 60
(porc|boeuf|veau|dinde|poulet|dindonneau).*rôti = 2 tranches 100
canard, magret = 1/2 magret 170
escalope panée = 1 escalope 130
(poulet|dinde|pintade|canard|lapin|caille|pigeon|faisan|oie|chapon|coq|poule|porc|boeuf|veau|agneau|mouton|cheval|chevreau|sanglier|cerf|chevreuil|autruche|gibier|viande|volaille|foie|rognon|coeur|langue|ris|cervelle|tripes|gésier)(?!.*(sauce|curry|préemballé|basquaise|bourguignon)) = 1 portion 120
lardon|poitrine|pancetta|lard|dés = 1 poignée 40
(filet de )?bacon = 2 tranches 25
jambon (cru|sec|de bayonne|serrano)|coppa|bresaola|speck = 2 tranches 35
jambon|jambonneau|épaule de porc|rond de jambon|rôti de volaille|corned-beef|dinde.*tranche|poitrine de dinde|filet de (dinde|poulet) = 1 tranche 45
saucisse.*(strasbourg|knack|francfort|cocktail)|knack = 2 saucisses 70
merguez|chipolata|diot = 2 saucisses 100
saucisse|andouillette|boudin|cervelas|chair à saucisse|crépinette = 1 pièce 120
saucisson|rosette|salami|chorizo|mortadelle|andouille = 5 tranches 30
rillettes|cretons = 1 tartine 30
pâté|terrine|galantine|mousse de (canard|foie)|museau|fromage de tête|tête|roulade|confit de foie = 1 tranche 50
poisson pané|pané|croquette.*poisson = 2 bâtonnets 60 ; 1 tranche 100
surimi = 4 bâtonnets 65
crevette|gambas|langoustine|écrevisse|moules?|coque|bulot|bigorneau|calmar|encornet|seiche|poulpe|crabe|homard|langouste|pétoncle|coquille|noix de saint-jacques|clam = 1 portion 100
huître = 6 huîtres 60 ; 12 huîtres 120
sardine.*(appertisé|huile)|maquereau.*(appertisé|moutarde|sauce|marinade)|thon.*appertisé|anchois|hareng = 1 petite boîte 90
saumon fumé|truite fumée|truite.*fumé|haddock = 1 tranche 30
(saumon|cabillaud|colin|lieu|merlu|merlan|sole|bar|dorade|daurade|truite|thon|limande|carrelet|turbot|lotte|raie|espadon|perche|pangas|tilapia|églefin|morue|flétan|hoki|mulet|rouget|sébaste|julienne|lingue|brochet|carpe|sandre|maquereau|sardine|poisson|loup|roussette|rascasse) = 1 filet 130
fromage frais type petit suisse|petits? suisses? = 1 petit-suisse 60 ; 2 petits-suisses 120
(yaourt|skyr|fromage blanc|faisselle|lait fermenté|spécialité laitière|dessert|crème dessert|crème brûlée|crème caramel|crème aux oeufs|flan|entremets|liégeois|mousse|panna|ile flottante|petit pot|tiramisu|café liégeois) = 1 pot 110
(mozzarella|burrata) = 1 boule 125
raclette = 5 tranches 150 ; 1 tranche 30
fondue(?! au chocolat) = 1 repas 200
fromage pour|fromage fondu en tranche = 1 tranche 20
(fromage|mont d'or|spécialité (fromagère|végétale)|abondance|beaufort|bleu|brie|brousse|camembert|cancoillotte|cantal|carré|chabichou|chaource|cheddar|chevrot|comté|coulommiers|crottin|edam|emmental|époisses|feta|fontina|fourme|gorgonzola|gouda|grana|gruyère|laguiole|langres|livarot|maroilles|mimolette|morbier|munster|neufchâtel|ossau|parmesan|pavé|pecorino|pélardon|picodon|pont|pouligny|provolone|reblochon|rocamadour|roquefort|saint-(nectaire|félicien|marcellin|paulin)|sainte-maure|salers|selles|tomme|tome|vacherin|valençay|asiago|ricotta|mascarpone|bûche de chèvre|chèvre) = 1 portion 30
fruits? à coque|(courge|tournesol|pavot|lin|fenugrec).*graine|raisin.*(sec|séché)|canneberge|fruits? (secs?|séché|confit)|banane.*sèche|mélange apéritif|baie = 1 poignée 30
fruit de la passion = 2 fruits 40
datte|pruneau|abricot.*sec = 3 fruits 25
(figue|pêche|poire|pomme).*sèche = 2 fruits 40
(clémentine|mandarine) = 1 clémentine 70 ; 2 clémentines 140
kiwi = 1 kiwi 75
abricot.*(sirop)|pêche.*sirop|poire.*sirop|ananas.*sirop|salade de fruits|cocktail de fruits|fruits? au sirop = 1 bol 150
abricot = 2 abricots 90
prune|quetsche|mirabelle = 3 prunes 90
figue = 2 figues 80
(pêche|nectarine|brugnon) = 1 pêche 130
poire = 1 poire 160
pomme = 1 pomme 150
(fraise|framboise|myrtille|mûre|groseille|cassis|cerise|litchi)(?!.*(confiture|nectar)) = 1 bol 125
raisin = 1 petite grappe 120
mangue|papaye|grenade|pamplemousse|pomelo = 1/2 fruit 130
melon = 1/4 de melon 150
pastèque = 1 tranche 200
ananas = 2 tranches 120
(compote|purée de fruits|spécialité de fruits) = 1 pot 100
citron|combava = 1/2 citron 40
(banane|orange|goyave|kaki|anone|coing|carambole|fruit) = 1 fruit 130
ail = 1 gousse 4
échalote = 1 échalote 25
oignon = 1/2 oignon 50
(persil|basilic|ciboulette|coriandre|menthe|aneth|estragon|cerfeuil|thym|romarin|laurier|sauge|origan|herbes|fines herbes|épice|poivre|cannelle|curry|curcuma|cumin|paprika|gingembre|sel|safran|muscade|piment|levure|édulcorant|vanille|spiruline|algue|nori|wakamé|kombu|dulse) = 1 pincée 2
(salade verte|laitue|mâche|roquette|batavia|scarole|mesclun|cresson|endive, crue|épinard.*cru|chou (blanc|rouge|vert|frisé|chinois).*cru|pissenlit) = 1 bol 50
salade.*(césar|composée|grecque|niçoise|préemballée|sauce|riz|pâtes|thon|poulet)|taboulé|macédoine|piémontaise|céleri.*(rémoulade|mayonnaise)|carotte.*(râpée|vinaigrette) = 1 assiette 200
olive|cornichon = 10 pièces 35
concombre|betterave|radis|fenouil.*cru|céleri.*cru = 1 portion 100
tomate cerise = 8 tomates 100
tomate(?!.*(concentré|coulis|sauce|purée|pulpe|séchée)) = 1 tomate 120
avocat = 1/2 avocat 70
maïs.*appertisé = 1/2 boîte 140 ; 3 c. à soupe 45
(sauce|coulis|tomate) = 4 c. à soupe 60
(houmous|tzatziki|guacamole|caviar d'aubergine|tarama|ktipiti) = 2 c. à soupe 40
(haricot vert|petits pois|brocoli|carotte|courgette|chou|épinard|aubergine|poivron|poireau|courge|potiron|potimarron|butternut|champignon|asperge|artichaut|navet|céleri|blette|bette|salsifis|légume|ratatouille|poêlée|artichaut|fenouil|panais|citrouille|gombo|coeur de palmier|mélange de légumes|jardinière|julienne|haricots? beurre|haricots? plat|pois|germe|pousse) = 1 assiette 150
pizza kebab|pizza = 1/2 pizza 200 ; 1 pizza 400
sandwich panini|panini = 1 panini 220
sandwich grec|kebab = 1 kebab 350
sandwich baguette|pan bagnat = 1 sandwich 220
focaccia|fougasse|ficelle picarde = 1 part 130
sandwich = 1 sandwich 170
croque|hot-dog|hot dog = 1 pièce 150
(quiche|tarte (ou quiche|au saumon|aux légumes|ou tourte|à l'oignon|à la (provençale|tomate)|épinard|au fromage|au maroilles|aux noix)|tourte|pissaladière|flammenkueche|tielle|pastilla) = 1 part 150
(nem|samou?ssa|accra|brick|croquette|rouleau de printemps|bouchée à la vapeur|spécialité chinoise) = 2 pièces 100
sushi = 6 pièces 180
falafel|boulettes? = 4 pièces 100
feuilleté|friand|bouchées? à la reine|vol-au-vent|quenelle|paupiette|brochette|yakitori|tomate farcie = 1 pièce 125
(galette|palet) .*(soja|blé|légume|lentille|céréale)|tofu|tempeh|seitan|bouchées ou émincé = 1 portion 100
(lasagnes|cannelloni|ravioli|pâtes|hachis|parmentier|gratin|tartiflette|couscous|cassoulet|choucroute|chili|curry|moussaka|blanquette|navarin|pot-au-feu|potée|tajine|osso|boeuf|poulet|porc|veau|agneau|dinde|canard|saumon|poisson|plat|poêlée|sauté|colombo|axoa|petit salé|endive|chou farci|piperade|soufflé) = 1 assiette 300
galette des rois|pithiviers = 1 part 120
(tarte|clafoutis|crumble|far|cheesecake|flan pâtissier|mille-feuille|charlotte|fraisier|forêt|baba|bûche|fondue au chocolat|gâteau.*(basque|moka|mousse|paris)|pâtisserie|entremets|profiteroles?|pavlova) = 1 part 120
éclair|religieuse|chou à la crème|chou.*crème = 1 éclair 90
macaron = 2 macarons 40
(gâteau|biscuit de savoie|cake|quatre|brownie|fondant|muffin|donut|beignet) = 1 part 60
madeleine|financier|canelé|chouquette|meringue|cookie|calisson|baklava|corne|rocher = 1 pièce 30
goûter|biscuit au chocolat fourré|palet = 2 biscuits 35
biscuit ou cracker|cracker|chips|bretzel|tortillas? chips|snack = 1 poignée 30
(biscuit|sablé|spéculoos|gaufrette|petit beurre|florentin) = 3 biscuits 30
barre glacée = 1 bâtonnet 60
barre = 1 barre 35
(chocolat|bouchée|praline) = 2 carrés 20 ; 1 barre 40
(glace|sorbet|cône|crème glacée|dessert glacé|coupe) = 2 boules 100 ; 1 boule 50
bonbon|caramel|nougat|guimauve|dragée|pâte de fruits|réglisse|chewing-gum|sucette = 5 bonbons 25
(cacahuète|noix|noisette|amande|pistache|pignon|mélange|macadamia|châtaigne|marron|graine) = 1 poignée 30
pop-corn = 1 bol 25
marmelade|confiture = 1 c. à soupe 20`;
  let parts;
  const partOf = n => (parts ||= PARTS.trim().split('\n').map(l => { const i = l.lastIndexOf(' = '); return [new RegExp(`^(?:${l.slice(0, i)})e?s?(?!\\p{L})`, 'iu'), l.slice(i + 3).split(' ; ').map(x => { const j = x.lastIndexOf(' '); return [x.slice(0, j), +x.slice(j + 1)]; })]; })).find(([r]) => r.test(n))?.[1] || [];
  // Portions toutes prêtes ; les cuillères s'ajoutent si l'aliment n'en a pas déjà.
  let LOCAL = {}, LTAGS = {}, LFIRST = {}, LML = new Set(); const setCommon = (o, t, f, fr = true, ml, en = false) => { LOCAL = o || {}; LTAGS = t || {}; LFIRST = f || {}; FR = fr; LML = new Set(ml); EN = en; };
  const portions = n => { const s = spoon(n), a = LOCAL[n] || COMMON[n] || (FR && !s ? partOf(n) : []); return !s || a.some(([l]) => /c\. à|tbsp|tsp|cuchar/.test(l)) ? a : [...a, ...s]; };
  const spoony = n => !!spoon(n);

  /* Tous les mots doivent correspondre à un début de mot.
     `index` : [{ n, s (nom affiché, quand il est plus court), z (le même sans « (moyenne) »), t (mots), h (nombre de mots ajoutés devant : surnoms), o (place du premier mot officiel),
     l (longueur comptée), b (bonus) }], avec index.first : ce qu'on tape -> aliments à mettre devant.
     Avec un nom affiché, on cherche dans ses mots puis dans ceux du nom officiel qu'il n'a pas : « blanc de poulet » et « poulet filet » trouvent le même aliment. */
  const SMALL = ['de', 'du', 'la', 'le', 'les', 'au', 'aux', 'a', 'd', 'l', 'et', 'en', 'del', 'el', 'los', 'las', 'y'];
  const tri = L => [...L].sort().join(' ');
  const words = q => norm(q).split(' ').filter(w => w && !SMALL.includes(w)).map(stem);
  const foodIndex = (rows, common = Object.keys(COMMON), off = []) => { // off : mots cachés de chaque ligne (anglais : le nom officiel de l'USDA), trouvés mais jamais montrés
    const pas = Math.min(0.1, 60 / common.length), top = new Map(common.map((n, i) => [n, i * pas])); // bonus de 100 au premier, au moins 40 au dernier
    const mots = x => norm(x).split(' ').map(stem), nu = x => x.replace(/ \(moyenne\)$/, ''); // « Sauce (moyenne) » : la réponse la plus simple à « sauce »
    const ix = rows.map(([n, k, p, c, f, s], i) => {
      const tag = [TAGS[n], LTAGS[n]].filter(Boolean).join(' '), h = tag ? norm(tag).split(' ').length : 0, offi = mots(n), z = s && s !== n ? nu(s) : null, aff = z && mots(z);
      const t = [...(tag ? mots(tag) : []), ...(aff || offi)], l = t.length; if (aff || off[i]) for (const w of [...offi, ...mots(s || ''), ...mots(off[i] || '')]) if (w && !t.includes(w)) t.push(w);
      return { n, ...(aff ? { s, z } : {}), k, p, ...(c == null ? {} : { c }), ...(f == null ? {} : { f }), t, h, o: aff ? t.indexOf(offi[0], h) : h, l, b: top.has(n) ? 100 - top.get(n) + (aff || offi).length : 0 };
    });
    const by = new Map(ix.map(f => [f.n, f])); ix.first = new Map();
    for (const [n, keys] of [...Object.entries(LFIRST), ...Object.entries(FIRST)]) if (by.has(n)) for (const k of keys.split('|')) { const [m, r] = k.split('#'), w = words(m).join(' '), L = ix.first.get(w) || []; ix.first.set(w, [...L.filter(x => x[0].n !== n), [by.get(n), +r || 0]]); } // « mot#1 » : deuxième pour ce mot ; les choix du pays passent devant
    for (const [w, L] of ix.first) ix.first.set(w, L.sort((a, b) => a[1] - b[1]).map(x => x[0]));
    ix.tri = new Map([...ix.first].filter(([w]) => w.includes(' ')).map(([w, L]) => [tri(w.split(' ')), L])); // « chicken breast grilled » = « grilled chicken breast »
    return ix;
  };
  const bare = s => norm(s).split(' ').filter(w => w && !STOP.includes(w)).map(stem).join(' '); // nom sans petits mots, pour comparer deux noms
  // Calculé une fois par aliment, à la première recherche : ses noms sans petits mots, forme rare, version allégée
  const fiche = f => f.e ||= (n => ({ noms: new Set([f.n, ...(f.s ? [f.z, f.s] : [])].map(bare)), melange: new Set([f.n, ...(f.s ? [f.z] : [])].map(x => tri(bare(x).split(' ')))), late: LATE.test(n), diet: DIET.test(n.replace(/\bnon alleg\w+/g, '')) }))(norm(f.n));
  const ecrit = f => (f.s ? `${f.s} ${f.n}` : f.n).toLowerCase(); // les deux noms comptent
  // Formes rares, qui passent après si on ne les demande pas : abats, poudres, versions allégées, aliments pour bébé
  const DIET = /\b(allegee?s?|hypocalorique|teneur reduite|reduced|low|lowfat|nonfat|fat free|light|diet|imitation|infant|babyfood|unprepared|dry mix|concentrate)\b/;
  function searchFoods(index, query, limit = 12) {
    const q = words(query);
    if (!q.length) return [];
    let L = rankFoods(index, q, query);
    if (!L.length) { const r = respell(index, q); if (r) L = rankFoods(index, r, r.join(' ')); } // rien : faute de frappe probable
    return L.slice(0, limit);
  }
  function rankFoods(index, q, query) {
    const out = [], whole = bare(query), nq = norm(query), late = LATE.test(nq), diet = DIET.test(nq);
    // Accents tapés : « pâté » n'est pas « pâtes », « thé » n'est pas « the »
    const marks = String(query).toLowerCase().split(/[\s'’,]+/).filter(w => /[\u0300-\u036f]/.test(w.normalize('NFD'))).map(w => w.normalize('NFC').replace(/(?<=.{3})[sx]$/, ''));
    const first = index.first?.get(q.join(' ')) || [], raw1 = String(query).trim().toLowerCase().split(/[\s'’,]+/)[0].replace(/(?<=.{3})[sx]$/, '');
    for (const f of index) {
      let score = -f.l, head = false;
      for (const w of q) {
        let i = f.t.indexOf(w); const full = i >= 0; // le mot entier d'abord (« sucre » avant « sucrerie »), sinon un début de mot
        if (!full) i = f.t.findIndex(t => t.startsWith(w));
        if (i < 0) { score = null; break; }
        if (i <= f.h || i === f.o) head = true;
        score += (full ? 20 : 0) + (i === 0 || i === f.h || i === f.o ? 15 : 0) - Math.min(i, 8) - (i < f.l ? 0 : EN ? 40 : 12); // mot du nom officiel qu'on ne voit pas à l'écran : après les autres (« sauce » : pas le pesto)
      }
      const pin = marks.length && norm(marks[0]) === norm(raw1) && !ecrit(f).includes(marks[0]) ? -1 : first.indexOf(f); // « pâté » : pas les pâtes
      if (score === null && pin < 0) continue;
      if (pin >= 0) { out.push([1000 - pin, f]); continue; }
      score += head ? f.b : f.b / 10; // un aliment courant ne passe devant que si son nom commence par ce qu'on cherche (« sucre » : pas le cola sucré)
      const e = fiche(f); if (e.noms.has(whole)) score += q.length > 1 ? 120 : 40; // nom exact : devant (« cerveza » avant « cerveza sin alcohol »)
      if (!late && e.late) score -= 40;
      if (!diet && e.diet) score -= 15;
      if (marks.length) { const l = ecrit(f); if (marks.some(m => !l.includes(m))) score -= 150; }
      out.push([score, f]);
    }
    return out.sort((a, b) => b[0] - a[0] || (a[1].z || a[1].n).length - (b[1].z || b[1].n).length || (a[1].s || '').length - (b[1].s || '').length).map(x => x[1]);
  }
  /* Faute de frappe (« brocolli », « mozarella », « spagetti ») : chaque mot inconnu est remplacé par le mot de la table le plus proche. */
  const vocab = new WeakMap();
  function near(a, b, max) { // distance d'édition (une inversion de deux lettres compte pour 1), abandonnée au-delà de max
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        low = Math.min(low, c[j]);
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }
  function respell(index, q) {
    let V = vocab.get(index);
    if (!V) { V = new Map(); for (const f of index) for (const t of f.t) V.set(t, (V.get(t) || 0) + 1 + f.b / 10); for (const k of index.first?.keys() || []) for (const t of k.split(' ')) V.set(t, (V.get(t) || 0) + 5); vocab.set(index, V); }
    let changed = false;
    const r = q.map(w => {
      if (w.length < 4) return w;
      for (const t of V.keys()) if (t.startsWith(w)) return w; // mot connu, ou en train d'être tapé
      const max = w.length < 8 ? 1 : 2; let best = null, bd = max + 1, bn = 0;
      for (const [t, n] of V) { if (t.length < 4) continue; const d = near(w, t, max); if (d < bd || (d === bd && d <= max && n > bn)) { best = t; bd = d; bn = n; } }
      if (best) changed = true;
      return best || w;
    });
    return changed ? r : null;
  }
  /* Correspondance d'un nom donné par l'IA avec la table, pour la saisie rapide.
     1. Recherche stricte (tous les mots) ; sinon recherche souple : les mots rares (poulet) comptent plus que les mots courants (blanc, cuit).
     2. Abats et poudres passent après, sauf si le nom les demande.
     3. Avec l'estimation de l'IA (est = { k } pour 100 g) : un aliment aux calories invraisemblables passe après. */
  const STOP = ['de', 'du', 'la', 'le', 'les', 'au', 'aux', 'a', 'd', 'l', 'et', 'en', 'avec', 'sans', 'of', 'the', 'with', 'and', 'in', 'del', 'el', 'los', 'las', 'y', 'con', 'sin', 'al'];
  const SYN = [[/\b(blanc|escalope|aiguillette|supreme)s? (de |d )?(poulet|volaille)\b/g, 'poulet filet'], [/\b(blanc|aiguillette)s? (de |d )?dinde\b/g, 'dinde escalope'],
    [/\bcreme fraiche allegee\b/g, 'creme fraiche legere'], [/\bcreme fraiche\b(?!( epaisse)? legere)( epaisse)?/g, 'creme fraiche epaisse 30'], [/\bchips\b(?! (de )?mais| tortilla| crevette)/g, 'chips pommes terre'], [/\bporridge\b/g, 'flocons avoine cuits'], [/\bgranola\b/g, 'muesli croustillant']];
  const LATE = /\b((?:foie|coeur|gesier|rognon|langue|abat|cervelle|tripe)s?|liver|heart|gizzard|kidney|tongue|giblets)\b|poudre|deshydrat|lyophilis|powder|dehydrated|dry mix/;
  // Mots de cuisson (débuts de mots) et mots du cru ou du sec, dans les 11 langues
  const COOK = /^(cuit|grille|roti|poele|vapeur|bouilli|frit|cooked|grilled|roasted|baked|boiled|fried|steamed|broiled|cocid|cocinad|asad|plancha|hervid|guisad|cozid|grelhad|assad|cott[aoie]$|grigli|bollit|less[aoie]$|gekocht|gebraten|gegrill?[dt]|gebacken|gedunstet|gedampft|gekookt|gebakken|gestoomd|gotowan|pieczon|smazon|grillowan|duszon|haslan|izgara|kizart|kizarmis|pismis|firin)/;
  const RAW = /\b(crue?s?|raw|crud[oaie]s?|cruas?|roh|rohe[nrs]?|rauwe?|surow[aeyi]|cig|secc[oaie])\b/, MADE = /\b(nuggets?|breaded|panee?s?|empanizad[oa]s?|empanad[oa]s?|impanat[oaie]|paniert|gepaneerd[e]?|panierowan[aeyi]|aufschnitt|vleeswaren)\b/;
  const isCooked = n => n.split(' ').some(w => COOK.test(w));
  const idf = new WeakMap();
  function looseSearch(index, q, limit) {
    let df = idf.get(index);
    if (!df) { df = new Map(); for (const f of index) for (const t of new Set(f.t)) df.set(t, (df.get(t) || 0) + 1); idf.set(index, df); }
    const N = index.length, wt = w => { let c = 0; for (const [t, n] of df) if (t.startsWith(w)) c += n; return Math.log(1 + N / (1 + c)); };
    const W = q.map(w => [w, wt(w)]), total = W.reduce((x, [, v]) => x + v, 0), out = [];
    for (const f of index) {
      let got = 0, pos = 0;
      for (const [w, v] of W) { const i = f.t.findIndex(t => t.startsWith(w)); if (i >= 0) { got += v; pos += Math.min(i, 8); } }
      if (got >= total * 0.5) out.push([got * 10 - pos - f.l * 0.5 + f.b / 20, f]);
    }
    return out.sort((x, y) => y[0] - x[0] || (x[1].z || x[1].n).length - (y[1].z || y[1].n).length).slice(0, limit).map(x => x[1]);
  }
  function matchFood(index, name, est = null, limit = 6) {
    // Quantités oubliées dans le nom (« 200 grammes de poulet ») : on les retire, sauf les pourcentages (steak haché 5 %)
    let q = ' ' + norm(name).replace(/\b\d+([.,]\d+)? ?(g|gr|grammes?|kg|kilos?|ml|cl|l|litres?|oz|lbs?|pounds?|cups?|tasses?|tranches?|slices?|portions?|servings?|pieces?|morceaux?)\b/g, ' ').replace(/(^| )\d+([.,]\d+)?(?= |$)(?! ?%)/g, ' ') + ' ';
    if (FR) for (const [r, v] of SYN) q = q.replace(r, v);
    if (EN) q = q.replace(/\b(pan|deep|oven|air) (?=(fried|baked|roasted|seared|cooked|grilled|broiled)\b)/g, '').replace(/\b(seared|sauteed|braised|stewed|microwaved|barbecued)\b/g, 'cooked');
    const W = q.trim().split(' ').filter(w => w && !STOP.includes(w)).map(stem);
    if (!W.length) return [];
    let L = rankFoods(index, W, W.join(' ')).slice(0, 10);
    if (!L.length) { const w = W.filter(x => !COOK.test(x)); if (w.length && w.length < W.length) L = rankFoods(index, w, w.join(' ')).slice(0, 10); } // le bon aliment avant la bonne cuisson
    const sur = L.length > 0; if (!sur) L = looseSearch(index, W, 10);
    const cle = tri(W), n1 = W.length > 1, pins = index.first?.get(W.join(' ')) || [], mis = n1 && index.tri?.get(cle) || []; if (mis.length) L = [...mis, ...L.filter(f => !mis.includes(f))];
    // « cherries raw » : nos premiers choix pour « cherries », s'ils existent crus
    const nu = W.filter(w => !COOK.test(w) && !RAW.test(w)), base = nu.length && nu.length < W.length && sur ? (index.first?.get(nu.join(' ')) || index.tri?.get(tri(nu)) || []).filter(f => L.includes(f)) : [];
    if (base.length) L = [...base, ...L.filter(f => !base.includes(f))];
    const late = f => LATE.test(norm(f.n)) && !LATE.test(q);
    // « cuit », « grillé »… : le cru passe après ; le nom qui commence par le premier mot passe devant (« frites » avant le tacos aux frites)
    const cooked = isCooked(q) && !RAW.test(q), whole = W.join(' ');
    const raw = f => { const n = norm(f.n); return cooked && RAW.test(n) && !isCooked(n); }, made = f => MADE.test(norm(f.n)) && !MADE.test(q);
    // Devant : le nom exact ; puis le nom qui commence par ces mots (« chocolate milk » n'est pas « milk chocolate »), ou les mêmes mots dans un autre ordre (« egg scrambled ») ;
    // puis nos premiers choix et le premier mot de l'aliment, seul ou au pluriel (« ham » n'est pas le « hamburger », « Wein » n'est pas « Weintrauben ») ;
    // puis le premier mot d'un nom qui a aussi un surnom, puis un mot du surnom (« soja » : le soja cuit avant la « sauce de soja »)
    const debut = (t = '', w) => t.startsWith(w) && t.length - w.length <= 2;
    const head = f => {
      const e = fiche(f); if (e.noms.has(whole)) return -2;
      const vu = f.t.slice(f.h, f.l); if (n1 && sur && !e.melange.has(cle) && nu.length && vu.every(t => W.includes(t)) && nu.every(w => vu.includes(w))) return -1.5; // ce qui est demandé, à la cuisson près (« oranges raw » : « Orange », pas « Oranges, raw, with peel »)
      if (n1 && (pins.includes(f) || mis.includes(f) || base.includes(f) || e.melange.has(cle) || [...e.noms].some(x => x.startsWith(whole + ' ')))) return -1;
      return pins.includes(f) || debut(f.t[0], W[0]) ? 0 : debut(f.t[f.o], W[0]) ? (n1 ? 0 : 0.25) : f.t.slice(0, f.h).includes(W[0]) ? 0.5 : 1;
    };
    const odd = f => est && est.k > 0 && Math.abs(f.k - est.k) > 40 && (f.k / est.k > 1.8 || f.k / est.k < 0.55);
    const rank = f => (late(f) ? 8 : 0) + (odd(f) ? 4 : 0) + (raw(f) ? 2 : 0) + (made(f) ? 1 : 0) + head(f);
    return L.map((f, i) => [rank(f), i, f]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]).slice(0, limit);
  }
  /* Le premier résultat est-il crédible face à l'estimation de l'IA ? */
  const plausible = (f, est) => !est || !(est.k > 0) || !(Math.abs(f.k - est.k) > 40 && (f.k / est.k > 1.8 || f.k / est.k < 0.55));
  /* Produit Open Food Facts -> item, ou null si les valeurs manquent ou sont impossibles. */
  function offItem(h, l = 'fr') {
    const x = h?.nutriments || {}, n100 = k => typeof x[k] === 'number' && isFinite(x[k]) ? x[k] : null;
    const kj = n100('energy-kj_100g'), k = n100('energy-kcal_100g') ?? (kj === null ? null : kj / 4.184), p = n100('proteins_100g');
    const name = String(h?.['product_name_' + l] || h?.product_name || '').trim().slice(0, 90);
    if (!name || k === null || p === null || k < 0 || k > 905 || p < 0 || p > 100 || p * 4 > k * 1.2 + 10) return null;
    const c = n100('carbohydrates_100g'), f = n100('fat_100g');
    const est = c === null || f === null ? null : c * 4 + p * 4 + f * 9;
    const brand = String([].concat(h.brands || [])[0] || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim().slice(0, 30);
    const sq = Number(h.serving_quantity);
    const in100 = v => v !== null && v >= 0 && v <= 100, mi = offMi(x);
    return { ...(mi ? { mi } : {}), n: brand && !norm(name).includes(norm(brand)) ? `${name}, ${brand}` : name, k: Math.round(k), p: r1(p), ...(in100(c) ? { c: r1(c) } : {}), ...(in100(f) ? { f: r1(f) } : {}), g: sq > 0 && sq <= 1000 ? Math.round(sq) : null,
      doubt: est !== null && Math.abs(est - k) > Math.max(25, k * 0.2) };
  }
  function cleanItem(i) {
    const ok = (v, b) => typeof v === 'number' && v >= 0 && v <= b;
    if (!i || typeof i.n !== 'string' || !i.n.trim()) return null;
    const n = i.n.trim().slice(0, 200); // le plus long nom de Ciqual a 191 lettres : coupé, il n'aurait plus ses vitamines
    const m = [0, 1, 2, 3].includes(i.m) ? { m: i.m } : {}; // repas : petit-déj, déjeuner, dîner, collation
    const mac = {}; // glucides et lipides : facultatifs, mais refusés s'ils sont impossibles
    for (const key of ['c', 'f']) if (i[key] != null) { if (!ok(i[key], i.g == null ? 2000 : 100)) return null; mac[key] = i[key]; }
    if (i.g == null) return ok(i.k, 15000) && ok(i.p, 1000) ? { n, g: null, k: i.k, p: i.p, ...mac, ...m } : null;
    const u = i.u === 'ml' ? { u: 'ml' } : {}, mi = cleanMi(i.mi); if (mi) u.mi = mi;
    return ok(i.g, 5000) && i.g > 0 && ok(i.k, 905) && ok(i.p, 100) ? { n, g: i.g, k: i.k, p: i.p, ...mac, ...u, ...m } : null;
  }
  /* Recettes maison : { n, g: poids total une fois cuit, s: portions (facultatif), items: ingrédients pesés crus }.
     Devient un aliment « pour 100 g » ; g de l'aliment = 1 portion si les portions sont connues. */
  function cleanRecipe(r) {
    const n = String(r?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), items = cleanItems(r?.items, 40).filter(i => i.g != null).map(({ m, ...i }) => i);
    const g = typeof r?.g === 'number' && r.g >= 1 && r.g <= 20000 ? Math.round(r.g) : null;
    if (!n || !items.length || !g) return null;
    return { n, g, ...(Number.isInteger(r.s) && r.s >= 1 && r.s <= 50 ? { s: r.s } : {}), items };
  }
  function recipeFood(r) {
    const T = foodTotal(r.items), per = v => r1(v * 100 / r.g);
    if (T.k * 100 / r.g > 905 || T.p * 100 / r.g > 100) return null; // poids cuit trop petit pour ces ingrédients
    return { n: r.n, k: Math.round(T.k * 100 / r.g), p: per(T.p), ...(T.nc ? {} : { c: per(T.c), f: per(T.f) }), g: r.s ? Math.round(r.g / r.s) : null, rec: true };
  }
  /* Objectifs du jour : 'top' très bien, 'ok' bien, 'bad' à améliorer, 'wip' journée en cours, null rien de noté.
     Sommeil : 7 à 9 h conseillées chez l'adulte, 6 h ou 10 h encore acceptables (National Sleep Foundation, 2015). */
  function goalStatus(kind, v, goal, isToday) {
    if (!Number.isFinite(v) || (kind !== 'z' && v <= 0)) return null;
    const low = st => st === 'bad' && isToday ? 'wip' : st;
    if (kind === 'z') return v >= 7 && v <= 9 ? 'top' : v >= 6 && v <= 10 ? 'ok' : 'bad';
    if (kind === 'k') { const d = (v - goal) / goal; return Math.abs(d) <= 0.05 ? 'top' : Math.abs(d) <= 0.12 ? 'ok' : d > 0 ? 'bad' : low('bad'); }
    return v >= goal ? 'top' : v >= goal * (kind === 's' ? 0.7 : 0.8) ? 'ok' : low('bad');
  }
  /* Boissons et liquides : quantité proposée en ml par défaut (1 ml compté comme 1 g). */
  const word = L => new RegExp(`(?<!\\p{L})(${L})(?!\\p{L})`, 'iu');
  const DRINK = new RegExp('^(eau|eaux|boisson|jus|nectar|lait|café|thé|soda|cola|coca|ice tea|limonade|citronnade|diabolo|panaché|bière|vin|cidre|kir|apéritif|sirop|smoothie|kéfir|bouillon|soupe|velouté|cocktail|infusion|tisane|chicorée|milkshake|drink|champagne|pétillant|sangria|saké|vodka|whisky|rhum|gin|pastis|liqueur|tonic|kombucha|chocolat chaud, boisson)(?!\\p{L})', 'iu');
  const NOT_DRINK = word('poudre|lyophilisé|soluble|fromage|yaourt|dessert|crème glacée|glace|chocolat|biscuit|gâteau|pâtisserie|confiture|riz au lait|sauce|cuit|cuite|cuits|bouilli|bouillie|égoutté|égouttée|appertisé|appertisée|salade|au sirop|à l’eau|à l\'eau|en conserve|pané|panée|gratin|purée|tiramisu|flan|mousse|crêpe|pain|quiche|tarte|cake|semoule|bouchée|pizza|cru|crue|à diluer');
  const isDrink = n => LML.has(n) || DRINK.test(n) && (!NOT_DRINK.test(n) || /^chocolat chaud/i.test(n)) && !(/déshydraté/i.test(n) && !/reconstitué/i.test(n));
  /* ---------- Micros : fibres, sucres, sel, minéraux et vitamines ----------
     Table (micros-xx.js, chargée à la demande) : une ligne par aliment, « clé du nom:valeurs pour 100 g », vide = inconnu.
     Repères par jour : EFSA, « Dietary Reference Values for nutrients », 2017, adultes (calcium et fer selon l'âge et le sexe ;
     zinc pour 600 mg de phytates par jour ; vitamine A en équivalent rétinol, B9 en équivalent folates) ; sel : moins de 5 g, OMS. */
  const MICROS = ['fi', 'su', 'sa', 'ca', 'fe', 'mg', 'po', 'zn', 'va', 'vc', 'vd', 've', 'b9', 'b12'];
  const MICRO_MAX = { fi: 100, su: 100, sa: 100, ca: 8000, fe: 130, mg: 3000, po: 17000, zn: 100, va: 30000, vc: 2500, vd: 260, ve: 150, b9: 6000, b12: 100 }; // au-delà, pour 100 g : erreur de saisie
  const microRef = p => { const h = p.sex === 'h'; if (jeune(p)) return { fi: 21, sa: 5, ca: 1150, fe: h ? 11 : 13, mg: h ? 300 : 250, po: 3500, zn: h ? 14.2 : 11.9, va: h ? 750 : 650, vc: h ? 100 : 90, vd: 15, ve: h ? 13 : 11, b9: 330, b12: 4 }; // 15 à 17 ans
    return { fi: 25, sa: 5, ca: p.age < 25 ? 1000 : 950, fe: h || p.age > 50 ? 11 : 16, mg: h ? 350 : 300, po: 3500, zn: h ? 11.7 : 9.3, va: h ? 750 : 650, vc: h ? 110 : 95, vd: 15, ve: h ? 13 : 11, b9: 330, b12: 4 }; };
  const microKey = n => { let h = 2166136261; for (const ch of String(n)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const microTable = (...txt) => { const m = new Map(); for (const t of txt) for (const l of String(t || '').split('\n')) { const i = l.indexOf(':'); if (i > 0) m.set(l.slice(0, i), l.slice(i + 1)); } return m; };
  /* Un aliment mangé -> { fi: [quantité, sûr], … } ; absent = inconnu. sûr = false : une partie des ingrédients de la recette est inconnue. */
  function microItem(it, T, recipes = [], deep = 0) {
    const o = {}; if (it.g == null) return o;
    const row = it.mi ? null : T.get(microKey(it.n)), k = it.g / 100;
    if (it.mi) for (const x of MICROS) { if (it.mi[x] != null) o[x] = [it.mi[x] * k, true]; }
    else if (row) row.split('|').forEach((v, i) => { if (v !== '' && MICROS[i]) o[MICROS[i]] = [+v * k, true]; });
    else if (!deep) { const r = recipes.find(r => r.n === it.n); if (r) { const S = microSum(r.items, T, [], 1); for (const x of MICROS) if (S[x].n) o[x] = [S[x].v * it.g / r.g, S[x].n === S.n && S[x].ok]; } }
    return o;
  }
  /* Total : { n: aliments, connus: aliments avec au moins une valeur, fi: { v, n: aliments comptés, ok, top: [[nom, quantité]…] }, … } */
  function microSum(items, T, recipes, deep) {
    const S = { n: items.length, connus: 0 }; for (const x of MICROS) S[x] = { v: 0, n: 0, ok: true, top: [] };
    for (const it of items) { const o = microItem(it, T, recipes, deep); if (Object.keys(o).length) S.connus++;
      for (const x in o) { S[x].v += o[x][0]; S[x].n++; if (!o[x][1]) S[x].ok = false; const a = S[x].top.find(y => y[0] === it.n); if (a) a[1] += o[x][0]; else S[x].top.push([it.n, o[x][0]]); } }
    for (const x of MICROS) { S[x].ok &&= S[x].n === S.n; S[x].top = S[x].top.filter(y => y[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3); }
    return S;
  }
  /* Moyenne par jour sur les jours notés parmi les `days` derniers. */
  function microDays(state, end, T, days = 1) {
    const L = []; for (let i = 0; i < days; i++) { const f = state.entries[addDays(end, -i)]?.f; if (f?.length) L.push(f); }
    const S = microSum(L.flat(), T, state.recipes), d = L.length || 1; for (const x of MICROS) { S[x].v /= d; S[x].top.forEach(y => { y[1] /= d; }); }
    return { ...S, days: L.length };
  }
  const cleanMi = m => { if (!m || typeof m !== 'object') return null; const o = {}; for (const x of MICROS) if (typeof m[x] === 'number' && m[x] >= 0 && m[x] <= MICRO_MAX[x]) o[x] = m[x]; return Object.keys(o).length ? o : null; };
  /* Open Food Facts donne tout en grammes pour 100 g. */
  const OFF_MI = { fi: ['fiber', 1], su: ['sugars', 1], sa: ['salt', 1], ca: ['calcium', 1e3], fe: ['iron', 1e3], mg: ['magnesium', 1e3], po: ['potassium', 1e3], zn: ['zinc', 1e3], va: ['vitamin-a', 1e6], vc: ['vitamin-c', 1e3], vd: ['vitamin-d', 1e6], ve: ['vitamin-e', 1e3], b9: ['vitamin-b9', 1e6], b12: ['vitamin-b12', 1e6] };
  const offMi = x => cleanMi(Object.fromEntries(Object.entries(OFF_MI).map(([k, [n, f]]) => { const v = x[n + '_100g']; return [k, typeof v === 'number' && isFinite(v) ? Math.round(v * f * 100) / 100 : null]; })));

  /* Aliments d'un jour ; un total tapé à la main dans une ancienne version devient une ligne. */
  const dayFoods = e => e?.f || (e?.k || e?.p ? [{ n: 'Déjà noté', g: null, k: e.k || 0, p: e.p || 0 }] : []);
  const cleanItems = (a, max) => Array.isArray(a) ? a.map(cleanItem).filter(Boolean).slice(0, max) : [];

  /* Masse grasse, méthode US Navy (Hodgdon et Beckett, 1984), en cm. Erreur type : 3,5 points (hommes), 3,7 (femmes).
     t : taille, c : cou, h : hanches. null si les mesures manquent ou donnent un résultat impossible. */
  function bodyFat(sex, height, { t, c, h }) {
    const x = sex === 'h' ? t - c : t + h - c, L = Math.log10;
    if (!(x > 0) || !(height > 0)) return null;
    const density = sex === 'h' ? 1.0324 - 0.19077 * L(x) + 0.15456 * L(height) : 1.29579 - 0.35004 * L(x) + 0.221 * L(height);
    const bf = 495 / density - 450;
    return bf >= 3 && bf <= 60 ? r1(bf) : null;
  }
  /* Estimation à une date : taille du jour, cou et hanches du jour ou d'une mesure de moins de 31 jours. */
  function navy(state, date) {
    const en = state.entries, t = en[date]?.t, { sex, height } = state.profile;
    if (!Number.isFinite(t)) return null;
    const near = f => { for (let i = 0; i <= 31; i++) { const v = en[addDays(date, -i)]?.[f]; if (Number.isFinite(v)) return v; } return NaN; };
    return bodyFat(sex, height, { t, c: near('c'), h: sex === 'f' ? near('h') : 0 });
  }

  /* Tour de taille : dernière mesure, rapport à la taille (NICE NG246), évolution sur 3 semaines ou plus. */
  function waist(state, today) {
    const days = Object.keys(state.entries).filter(d => d <= today && Number.isFinite(state.entries[d].t)).sort();
    if (!days.length) return null;
    const last = days.at(-1), cm = state.entries[last].t, ratio = cm / state.profile.height, r = Math.floor(ratio * 100 + 1e-9) / 100;
    const from = days.filter(d => diffDays(d, last) >= 21).at(-1) ?? null;
    const w = avg7(state.entries, last) ?? lastWeight(state.entries, last);
    const level = w && bmi(w, state.profile.height) >= 35 ? 'imc' : r < 0.4 ? 'bas' : r < 0.5 ? 'ok' : r < 0.6 ? 'plus' : 'haut';
    const change = from ? cm - state.entries[from].t : null;
    const a = avg7(state.entries, last), b = from ? avg7(state.entries, from) : null;
    return { last, cm, ratio: r, level, from, change, recomp: change !== null && change <= -1 && a !== null && b !== null && Math.abs(a - b) < 1 };
  }

  /* Vérifie et nettoie une sauvegarde importée. Renvoie null si elle est inutilisable. */
  /* Réunit deux sauvegardes (ce téléphone d'abord) : rien n'est perdu, et pour un même jour
     les valeurs de ce téléphone l'emportent. Profil et plan : ceux de ce téléphone. */
  /* Les 3 derniers jours, tels que la copie en ligne et cet appareil les avaient à leur dernière synchro : gardés avec le numéro de version. */
  const baseJours = (entries, t) => Object.fromEntries([0, 1, 2].map(i => addDays(t, -i)).map(d => { const e = entries[d] || {}; return [d, e.f ? { ...e, f: cleanItems(e.f, 100) } : { ...e }]; }));
  /* Un même jour noté sur deux appareils : a (celui-ci), b (l'autre), o (ce que les deux avaient). Chaque chose garde la version qui a changé.
     Si les deux ont noté des aliments, on garde ce que chacun a ajouté, et ce que l'un a retiré reste retiré. */
  const BLOCS = [['f', 'k', 'p'], ['x', 'xt', 'x2']]; // ce qui va ensemble : les aliments et leurs totaux, les séances
  function jour3(a = {}, b = {}, o = {}) {
    const x = {}, s = JSON.stringify, seuls = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !BLOCS.flat().includes(k)).map(k => [k]);
    for (const L of [...BLOCS, ...seuls]) {
      const de = e => Object.fromEntries(L.filter(k => e[k] !== undefined).map(k => [k, k === 'f' ? cleanItems(e.f, 100) : e[k]])), A = de(a), B = de(b), O = de(o);
      let r = s(A) === s(O) ? B : s(B) === s(O) ? A : Object.keys(A).length ? A : B;
      const deux = s(A) !== s(B) && s(A) !== s(O) && s(B) !== s(O); // changé des deux côtés
      if (deux && L[0] === 'x') { // une séance notée sur chaque appareil : les deux restent
        const [SA, SB, SO] = [A, B, O].map(daySessions), dans = (M, g) => M.some(h => s(h) === s(g));
        r = setSessions({}, [...SA.filter(g => !dans(SO, g) || dans(SB, g)), ...SB.filter(g => !dans(SA, g) && !dans(SO, g))].slice(0, 10));
      }
      if (deux && L[0] === 'f' && (A.f || !A.k) && (B.f || !B.k)) { // les deux ont changé leur liste (un total tapé à la main, lui, remplace la liste)
        const id = i => s([i.n, i.g, i.k, i.p, i.m, i.u]), n = (M, k) => (M.f || []).filter(i => id(i) === k).length, reste = new Map(), f = []; // sans les glucides et lipides, que l'appli complète toute seule
        for (const k of new Set([...(A.f || []), ...(B.f || [])].map(id))) { const na = n(A, k), nb = n(B, k), no = n(O, k); reste.set(k, na === no ? nb : nb === no ? na : na > no && nb > no ? Math.max(na, nb) : Math.max(0, na + nb - no)); }
        for (const i of [...(A.f || []), ...(B.f || [])]) { const k = id(i); if (reste.get(k)) { reste.set(k, reste.get(k) - 1); f.push(i); } }
        const T = foodTotal(f); r = f.length ? { f, k: T.k, p: T.p } : {};
      }
      Object.assign(x, r);
    }
    return x;
  }
  function merge(a, b, base) { // base : { jour: ce que les deux avaient } (baseJours), si on la connaît
    if (!a || !b) return a || b;
    const entries = { ...b.entries }, haut = Object.keys(base || {}).sort().at(-1), commun = d => haut && (base[d] || (d > haut ? {} : null)); // après la dernière synchro, les deux partaient d'un jour vide
    for (const d of new Set(haut ? [...Object.keys(base), ...Object.keys(a.entries), ...Object.keys(b.entries)] : [])) if (commun(d)) { const x = jour3(a.entries[d], b.entries[d], commun(d)); if (Object.keys(x).length) entries[d] = x; else delete entries[d]; }
    for (const [d, e] of Object.entries(a.entries)) {
      if (commun(d)) continue;
      const x = { ...entries[d], ...e };
      if (!e.f && entries[d]?.f && (e.k !== undefined || e.p !== undefined)) delete x.f; // un total remplace la liste
      if (e.x) { delete x.xt; delete x.x2; Object.assign(x, e); } // les séances du jour viennent d'un seul appareil
      entries[d] = x;
    }
    const uniq = (L, key, n) => { const seen = new Set(); return L.filter(x => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n); };
    return sanitize({ ...a, entries,
      recents: uniq([...a.recents, ...b.recents], x => x.n + '|' + x.g + (x.u || ''), 40),
      meals: uniq([...a.meals, ...b.meals], x => x.n, 50),
      recipes: uniq([...a.recipes, ...b.recipes], x => x.n.toLowerCase(), 50),
      ...(a.exo || b.exo ? { exo: uniq([...a.exo || [], ...b.exo || []], x => norm(x.n), 200) } : {}),
      ...(a.tpl || b.tpl ? { tpl: uniq([...a.tpl || [], ...b.tpl || []], x => x.n.toLowerCase(), 30) } : {}),
      ...(a.dino || b.dino ? { dino: a.dino || b.dino } : {}),
      ...(a.tdays || b.tdays ? { tdays: a.tdays || b.tdays } : {}),
      ...(a.acquis || b.acquis ? { acquis: [...a.acquis || [], ...b.acquis || []] } : {}), // un trophée gagné sur un des deux téléphones reste gagné
      ...(a.oeufs || b.oeufs ? { oeufs: oeufsReunis(a, b) } : {}), // rien de perdu, et jamais deux fois les mêmes œufs
      ...(a.flamme || b.flamme ? { flamme: Math.max(a.flamme || 0, b.flamme || 0) } : {}),
      ...(a.eus || b.eus ? { eus: [...a.eus || [], ...b.eus || []] } : {}),
      defis: uniq([...a.defis || [], ...b.defis || []], x => x.wk, 200),
      backupAt: [a.backupAt, b.backupAt].filter(Boolean).sort().at(-1) || null });
  }

  /* Séances : [{ n: exercice, m: mode, s: [[a, b], …] }].
     Mode absent = répétitions : [répétitions, kg] (0 kg = poids du corps) ; 't' = durée : [secondes, kg] ; 'c' = cardio : [minutes, km] (0 km = pas noté). */
  const EX_LIM = { r: [[1, 100], [0, 500]], t: [[1, 3600], [0, 500]], c: [[1, 600], [0, 300]] };
  const exMode = m => m === 't' || m === 'c' ? m : 'r';
  /* Muscles : p = travaillés surtout, s = travaillés aussi (une série compte 1 pour p, ½ pour s). */
  const MUSCLES = ['pec', 'dos', 'epa', 'bic', 'tri', 'avb', 'qua', 'isc', 'fes', 'mol', 'abs'];
  /* Volume par muscle entre deux dates (incluses) : chaque série compte 1 pour les muscles travaillés surtout, ½ pour les autres.
     musOf(nom) donne { p, s } ; le cardio ne compte pas ; unknown = exercices dont on ne connaît pas les muscles. */
  function muscleVolume(entries, from, to, musOf) {
    const v = {}, unknown = new Set();
    for (const [d, e] of Object.entries(entries || {})) {
      if (d < from || d > to) continue;
      for (const g of daySessions(e)) for (const o of g.x) {
        if (o.m === 'c') continue;
        const i = musOf(o.n); if (!i?.p?.length) { unknown.add(norm(o.n)); continue; }
        const n = o.s.length; for (const k of i.p) v[k] = (v[k] || 0) + n; for (const k of i.s || []) v[k] = (v[k] || 0) + n / 2;
      }
    }
    return { v, unknown: unknown.size };
  }
  // Exercices créés ou précisés par l'utilisateur : [{ n, m, p: [muscles], s: [muscles] }].
  function cleanExo(L) {
    const mus = v => [...new Set((Array.isArray(v) ? v : []).filter(k => MUSCLES.includes(k)))];
    const seen = new Set();
    return (Array.isArray(L) ? L : []).map(o => { const n = String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), m = exMode(o?.m), p = m === 'c' ? [] : mus(o?.p);
      return { n, ...(m === 'r' ? {} : { m }), p, s: m === 'c' ? [] : mus(o?.s).filter(k => !p.includes(k)) }; })
      .filter(o => { const k = norm(o.n); if (!k || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 200);
  }
  function cleanEx(L) {
    const ok = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    return (Array.isArray(L) ? L : []).slice(0, 30).map(o => { const m = exMode(o?.m), [A, B] = EX_LIM[m];
      return { n: String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), ...(m === 'r' ? {} : { m }),
        s: (Array.isArray(o?.s) ? o.s : []).filter(z => Array.isArray(z) && ok(z[0], ...A) && ok(z[1], ...B)).slice(0, 20).map(([a, b]) => [Math.round(a), Math.round(b * 100) / 100]) }; })
      .filter(o => o.n && o.s.length);
  }
  /* Plusieurs séances par jour : la première dans x / xt (comme avant), les suivantes dans x2 = [{ t, x }]. */
  const daySessions = e => !e?.x?.length ? [] : [{ t: e.xt || '', x: e.x }, ...(Array.isArray(e.x2) ? e.x2 : []).map(g => ({ t: g.t || '', x: g.x }))];
  function setSessions(e, L) {
    delete e.x; delete e.xt; delete e.x2;
    L = L.filter(g => g.x?.length); if (!L.length) return e;
    e.x = L[0].x; if (L[0].t) e.xt = L[0].t;
    if (L.length > 1) e.x2 = L.slice(1).map(g => ({ ...(g.t ? { t: g.t } : {}), x: g.x }));
    return e;
  }
  /* Séances types : [{ n: nom, ex: [{ n: exercice, k: nombre de séries }] }]. */
  const okRange = r => Array.isArray(r) && r.length === 2 && r.every(v => Number.isInteger(v) && v >= 1 && v <= 100) && r[0] <= r[1];
  const cleanTpl = L => { const seen = new Set(); return (Array.isArray(L) ? L : []).slice(0, 30).map(t => ({ n: String(t?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
    ex: (Array.isArray(t?.ex) ? t.ex : []).slice(0, 30).map(o => ({ n: String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), k: Number.isInteger(o?.k) && o.k >= 1 && o.k <= 20 ? o.k : 3, ...(exMode(o?.m) === 'r' ? {} : { m: o.m }), ...(okRange(o?.r) ? { r: [o.r[0], o.r[1]] } : {}) })).filter(o => o.n) }))
    .filter(t => t.n && t.ex.length && !seen.has(t.n.toLowerCase()) && seen.add(t.n.toLowerCase())); };
  /* Dernière fois qu'un exercice a été fait, avant la séance i du jour donné (par défaut : avant ce jour). */
  function lastEx(entries, name, before, i = 0, key = n => norm(n.trim())) { // key : même exercice sous un autre nom (français / anglais)
    const k = key(name); if (!k) return null;
    for (const d of Object.keys(entries).filter(d => d <= before).sort().reverse()) {
      const L = daySessions(entries[d]);
      for (let j = (d === before ? Math.min(i, L.length) : L.length) - 1; j >= 0; j--) { const x = L[j].x.find(o => key(o.n) === k); if (x) return { d, i: j, s: x.s, ...(x.m ? { m: x.m } : {}) }; }
    }
    return null;
  }
  /* ---------- Badges et stats partagées avec les amis ---------- */
  const BADGES = [
    ['repas1', '🍳', 'Premier repas', 'Note ton premier repas.', 'meals', 1],
    ['jours7', '🗓️', '7 jours de suivi', 'Note quelque chose 7 jours : un repas, une séance ou une pesée. Pas besoin qu’ils se suivent.', 'days', 7],
    ['defi1', '🏅', 'Premier défi terminé', 'Va au bout d’une semaine de défi de pas avec un ami, peu importe ta place.', 'defis', 1],
    ['jours30', '📆', '30 jours de suivi', 'Note quelque chose 30 jours. Pas besoin qu’ils se suivent.', 'days', 30],
    ['pas100k', '🥾', '100 000 pas en tout', 'Cumule 100 000 pas, à ton rythme.', 'stepsAll', 100000],
    ['jours100', '💎', '100 jours de suivi', 'Note quelque chose 100 jours. Pas besoin qu’ils se suivent.', 'days', 100],
    ['pesee1', '⚖️', 'Première pesée', 'Note ton poids une première fois.', 'weigh', 1],
    ['serie7', '🔥', '7 jours de suite', 'Pèse-toi 7 jours d’affilée.', 'streak', 7],
    ['serie30', '🌋', '30 jours de suite', 'Pèse-toi 30 jours d’affilée.', 'streak', 30],
    ['repas7', '🍽️', 'Repas notés 7 jours', 'Note tes repas 7 jours.', 'meals', 7],
    ['repas30', '🥗', 'Repas notés 30 jours', 'Note tes repas 30 jours.', 'meals', 30],
    ['prot7', '🥩', 'Protéines tenues 7 fois', 'Atteins ton objectif de protéines 7 jours.', 'prot', 7],
    ['prot30', '💪', 'Protéines tenues 30 fois', 'Atteins ton objectif de protéines 30 jours.', 'prot', 30],
    ['pas10k', '👟', '10 000 pas', 'Fais 10 000 pas en une journée.', 'stepsDay', 10000],
    ['pas70k', '🏃', '70 000 pas en une semaine', 'Cumule 70 000 pas du lundi au dimanche.', 'stepsWeek', 70000],
    ['dodo7', '😴', '7 bonnes nuits', 'Dors entre 7 et 9 h, 7 nuits.', 'sleep', 7],
    ['seance1', '🏋️', 'Première séance', 'Note une séance de muscu.', 'sessions', 1],
    ['seance10', '🦖', '10 séances', 'Note 10 séances.', 'sessions', 10],
    ['seance50', '👑', '50 séances', 'Note 50 séances.', 'sessions', 50],
    ['record1', '📈', 'Premier record', 'Bats ta meilleure performance sur un exercice.', 'records', 1],
    ['record10', '🏆', '10 records', 'Bats 10 fois une meilleure performance.', 'records', 10],
    ['kg2', '🎯', '2 kg de progrès', 'Avance de 2 kg vers ton objectif (moyenne sur 7 jours).', 'kg', 2],
    ['kg5', '🥇', '5 kg de progrès', 'Avance de 5 kg vers ton objectif.', 'kg', 5],
    ['kg10', '🦕', '10 kg de progrès', 'Avance de 10 kg vers ton objectif.', 'kg', 10],
    ['noel', '🎄', 'Pas de Noël', 'Fais 10 000 pas un 25 décembre.', 'xmas', 1]
  ].map(([id, icon, name, how, k, of]) => ({ id, icon, name, how, k, of }));
  /* Les récompenses de Rex : un accessoire par trophée, gagné en utilisant l'appli, jamais vendu et jamais repris.
     Aucune ne dépend du poids perdu, des calories ni d'une série sans interruption. */
  const PRIX = { repas1: ['h', 'toque'], jours7: ['k', 'fusee'], defi1: ['k', 'cape'], jours30: ['y', 'pixel'], pas100k: ['k', 'sac'], jours100: ['h', 'royale'], record1: ['m', 'epee'] };
  const prixDe = (s, v) => Object.keys(PRIX).find(id => PRIX[id][0] === s && PRIX[id][1] === v) || null; // le trophée qui donne cet accessoire
  const monday = d => { const w = (new Date(d + 'T12:00').getDay() + 6) % 7; return addDays(d, -w); };
  const e1rm = ([r, k]) => k * (1 + r / 30); // force estimée (Epley), pour comparer 8 × 60 et 5 × 70
  function counts(state, t) {
    const en = state.entries, days = Object.keys(en).filter(d => d <= t).sort(), pl = state.plan;
    const c = { weigh: 0, streak: 0, meals: 0, prot: 0, stepsDay: 0, stepsWeek: 0, stepsAll: 0, days: 0, defis: state.defis?.length || 0, sleep: 0, sessions: 0, records: 0, kg: 0, xmas: 0 };
    let run = 0, prev = null; const weeks = {}, best = {};
    for (const d of days) {
      const e = en[d];
      if (Number.isFinite(e.w)) { c.weigh++; run = prev && addDays(prev, 1) === d ? run + 1 : 1; prev = d; c.streak = Math.max(c.streak, run); }
      if (e.f?.length || Number.isFinite(e.k)) c.meals++;
      if (note(e)) c.days++;
      if (e.p >= pl.p) c.prot++;
      if (e.s >= 10000 && d.endsWith('-12-25')) c.xmas = 1;
      if (e.s > 0) { c.stepsAll += e.s; c.stepsDay = Math.max(c.stepsDay, e.s); const m = monday(d); weeks[m] = (weeks[m] || 0) + e.s; }
      if (e.z >= 7 && e.z <= 9) c.sleep++;
      for (const g of daySessions(e)) { c.sessions++; for (const o of g.x.filter(o => !o.m)) { /* records : exercices en répétitions seulement */ const k = norm(o.n), v = Math.max(...o.s.map(e1rm)); if (best[k] !== undefined && v > best[k] + 1e-9) c.records++; best[k] = Math.max(best[k] ?? 0, v); } }
    }
    c.stepsWeek = Math.max(0, ...Object.values(weeks));
    const ws = days.filter(d => Number.isFinite(en[d].w)), dir = state.profile.goal === 'prise' ? 1 : state.profile.goal === 'perte' ? -1 : 0;
    if (dir && ws.length >= 3) { const first = mean(ws.slice(0, 3).map(d => en[d].w)), now = avg7(en, t); if (now !== null) c.kg = r1(Math.max(0, (now - first) * dir)); }
    return c;
  }
  /* ---------- Stats avancées ----------
     Dépense réelle : calories notées en moyenne sur 28 jours, corrigées de l'évolution du poids
     (moyennes sur 7 jours, à 21 jours d'écart ; 7 700 kcal par kg). Il faut 20 jours de repas notés. */
  function realTdee(state, t) {
    const end = addDays(t, -1), en = state.entries, k = values(en, end, 'k', 28).filter(v => v > 0);
    const a = avg7(en, end, 4), b = avg7(en, addDays(end, -21), 4);
    if (k.length < 20 || a === null || b === null) return { n: k.length, ok: false, wOk: a !== null && b !== null };
    const intake = mean(k), perWeek = (a - b) / 3;
    return { ok: true, n: k.length, intake: round(intake, 10), perWeek, kcal: round(intake - (a - b) * KCAL_PER_KG / 21, 10) };
  }
  /* Premium : plan recalé d'un coup sur la dépense réelle, en gardant le rythme visé (plancher conservé). */
  function recal(state, t) {
    const R = realTdee(state, t), pl = state.plan, p = state.profile, w = avg7(state.entries, t) ?? lastWeight(state.entries, t);
    if (!R.ok || !w) return null;
    const besoin = jeune(p) ? Math.max(R.kcal, round(expend(p, w), 10)) : R.kcal; // avant 18 ans, des repas oubliés dans le suivi ne font jamais baisser le plan
    let kcal = stable(p) ? (goalOf(p) === 'forme' || jeune(p) || bmi(w, p.height) < 20 ? besoin : besoin * 0.95) : besoin + (pl.rate || 0) * KCAL_PER_KG / 7;
    kcal = Math.max(FLOOR[p.sex], round(kcal, 10));
    return { ...withKcal(pl, kcal, p, w), tdee: besoin };
  }
  const volOf = e => daySessions(e).reduce((a, g) => a + g.x.filter(o => !o.m).reduce((b, o) => b + o.s.reduce((c, [r, k]) => c + r * k, 0), 0), 0);
  /* Mois par mois (les `n` derniers mois ayant des données, du plus récent au plus ancien). */
  function months(state, t, n = 6) {
    const en = state.entries, by = {};
    for (const d of Object.keys(en).filter(d => d <= t)) {
      const m = d.slice(0, 7), e = en[d], o = by[m] ||= { m, w: [], k: [], p: [], s: [], ses: 0, vol: 0 };
      if (Number.isFinite(e.w)) o.w.push(e.w);
      if (e.k > 0) o.k.push(e.k);
      if (e.k > 0 && Number.isFinite(e.p)) o.p.push(e.p);
      if (e.s > 0) o.s.push(e.s);
      o.ses += daySessions(e).length; o.vol += volOf(e);
    }
    const L = Object.values(by).filter(o => o.w.length || o.k.length || o.s.length || o.ses).sort((x, y) => x.m < y.m ? 1 : -1).slice(0, n + 1);
    return L.slice(0, n).map((o, i) => ({ m: o.m, w: mean(o.w), nW: o.w.length, k: mean(o.k), nK: o.k.length, p: mean(o.p), s: mean(o.s), ses: o.ses, vol: Math.round(o.vol),
      dw: L[i + 1]?.w.length && o.w.length ? mean(o.w) - mean(L[i + 1].w) : null }));
  }
  /* Régularité sur les 30 derniers jours, aujourd'hui compris. */
  function regularity(state, t) {
    const L = Array.from({ length: 30 }, (_, i) => state.entries[addDays(t, -i)] || {});
    return { w: L.filter(e => Number.isFinite(e.w)).length, k: L.filter(e => e.k > 0).length, ses: L.reduce((a, e) => a + daySessions(e).length, 0),
      s: mean(L.filter(e => e.s > 0).map(e => e.s)) };
  }
  /* Meilleure série de chaque exercice en répétitions avec charge (force estimée), les plus pratiqués d'abord. */
  function records(state, t, n = 8) {
    const R = {};
    for (const d of Object.keys(state.entries).filter(d => d <= t).sort())
      for (const g of daySessions(state.entries[d])) for (const o of g.x.filter(o => !o.m)) {
        const r = R[norm(o.n)] ||= { n: o.n, times: 0, best: null, d: null }; r.times++;
        for (const st of o.s) if (st[1] > 0 && st[0] > 0 && (!r.best || e1rm(st) > e1rm(r.best) + 1e-9)) { r.best = st; r.d = d; }
      }
    return Object.values(R).filter(r => r.best).sort((a, b) => b.times - a.times || (a.n < b.n ? -1 : 1)).slice(0, n)
      .map(r => ({ n: r.n, r: r.best[0], k: r.best[1], d: r.d, e: Math.round(e1rm(r.best)) }));
  }
  /* Le dernier record battu (répétitions avec charge) : { n, r, k, d, avant : la meilleure série d'avant }. null s'il n'y en a pas encore. */
  function battus(state, t) {
    const best = {}, R = [];
    for (const d of Object.keys(state.entries).filter(d => d <= t).sort()) for (const g of daySessions(state.entries[d])) for (const o of g.x.filter(o => !o.m)) {
      const top = o.s.filter(z => z[1] > 0).sort((a, b) => e1rm(b) - e1rm(a))[0], k = norm(o.n); if (!top) continue;
      if (best[k] && e1rm(top) > e1rm(best[k]) + 1e-9) R.push({ n: o.n, r: top[0], k: top[1], d, avant: best[k] });
      if (!best[k] || e1rm(top) > e1rm(best[k])) best[k] = top;
    }
    return R;
  }
  const dernierRecord = (state, t) => battus(state, t).at(-1) || null;
  /* Tableur : une ligne par jour noté. o = { sep, dec, head, w(kg), l(cm) } ; les nombres suivent le séparateur décimal choisi. */
  function csv(state, t, o) {
    const en = state.entries, q = v => /[";\n,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    const num = (v, d = 1) => v == null || !Number.isFinite(v) ? '' : String(Math.round(v * 10 ** d) / 10 ** d).replace('.', o.dec);
    const rows = Object.keys(en).filter(d => d <= t && isDate(d)).sort().map(d => {
      const e = en[d], F = e.f?.length ? foodTotal(e.f) : null, S = daySessions(e), vol = volOf(e);
      return [d, num(Number.isFinite(e.w) ? o.w(e.w) : null), num(e.k > 0 ? e.k : null, 0), num(Number.isFinite(e.p) && e.k > 0 ? e.p : null, 0),
        num(F && !F.nc ? F.c : null, 0), num(F && !F.nc ? F.f : null, 0), num(e.s > 0 ? e.s : null, 0),
        num(Number.isFinite(e.t) ? o.l(e.t) : null), num(Number.isFinite(e.c) ? o.l(e.c) : null), num(Number.isFinite(e.h) ? o.l(e.h) : null),
        q(S.map(g => g.t).filter(Boolean).join(' + ')), num(S.reduce((a, g) => a + g.x.reduce((b, x) => b + x.s.length, 0), 0) || null, 0), num(vol ? o.w(vol) : null, 0)];
    }).filter(r => r.slice(1).some(Boolean));
    return '﻿' + [o.head.map(q), ...rows].map(r => r.join(o.sep)).join('\r\n') + '\r\n';
  }
  function badges(state, t) {
    const c = counts(state, t), dir = state.profile.goal !== 'recomp';
    const eu = new Set(state.acquis || []); // déjà gagné : gagné pour toujours, même si une journée est effacée ou le suivi arrêté
    return BADGES.filter(b => dir || b.k !== 'kg' || eu.has(b.id)).map(b => { const ok = eu.has(b.id) || c[b.k] >= b.of; return { ...b, n: ok ? b.of : Math.min(c[b.k], b.of), ok, ...(PRIX[b.id] ? { prix: PRIX[b.id] } : {}) }; });
  }
  /* Un jour compte dès que quelque chose est noté : une pesée, un repas ou une séance. */
  const note = e => !!e && (Number.isFinite(e.w) || e.f?.length > 0 || Number.isFinite(e.k) || daySessions(e).length > 0);
  /* Jours notés d'affilée. Aujourd'hui pas encore noté : la série d'hier tient toujours. */
  function serie(state, t) { const en = state.entries; let n = 0; for (let d = note(en[t]) ? t : addDays(t, -1); note(en[d]); d = addDays(d, -1)) n++; return n; }
  /* ---------- La flamme de Rex ----------
     Elle grandit d'un jour chaque fois que quelque chose est noté. Un jour oublié n'éteint rien tant qu'il reste une bûche : Rex la met au feu, le jour ne compte pas mais la flamme continue.
     Une bûche au départ, une de plus tous les 7 jours notés, 2 au plus. Tout se lit dans le suivi : noter hier après coup répare la flamme.
     Seul le record est gardé (state.flamme), pour ne jamais reprendre ce qui est gagné : à chaque palier passé pour la première fois, un œuf. Rien ne dépend du poids ni des calories. */
  const PALIERS = [7, 14, 30, 50, 100, 200, 365], BUCHES = 2;
  function flamme(state, t) {
    const L = Object.keys(state.entries).filter(d => d <= t && note(state.entries[d])).sort(), gel = [];
    let n = 0, b = 0, best = 0, prev = null, debut = null;
    const manque = d => prev ? diffDays(prev, d) - 1 : 0, feu = k => { for (let i = 1; i <= k; i++) gel.push(addDays(prev, i)); b -= k; };
    for (const d of L) {
      const k = manque(d);
      if (!prev || k > b) { n = 0; b = 1; debut = d; } else feu(k);
      n++; prev = d; if (n % 7 === 0) b = Math.min(BUCHES, b + 1); best = Math.max(best, n);
    }
    const jour = prev === t;
    if (prev && !jour) { const k = manque(t); if (k > b) { n = 0; b = 0; debut = null; } else feu(k); } // aujourd'hui n'est pas fini : il ne compte pas encore comme oublié
    const record = Math.max(best, state.flamme || 0);
    return { n, b, jour, gel, debut, dernier: prev, record, forme: [1, 7, 30, 100, 365].filter(x => n >= x).length, prochain: PALIERS.find(x => x > record) || null };
  }
  /* Carte de la semaine à partager : les 7 mêmes jours que le bilan (jusqu'à hier). Jamais le poids lui-même, seulement son évolution. */
  function weekCard(state, t) {
    const b = weekly(state, t), en = state.entries, L = Array.from({ length: 7 }, (_, i) => en[addDays(b.from, i)] || {}), end = b.end;
    return { from: b.from, end, days: L.filter(note).length, steps: L.reduce((a, e) => a + (e.s || 0), 0), sessions: L.reduce((a, e) => a + daySessions(e).length, 0),
      prot: L.filter(e => e.p >= state.plan.p * 0.9).length, streak: serie(state, t), change: b.change };
  }
  /* ---------- Bilan du mois ---------- */
  const moisPlus = (m, n) => { const k = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; };
  /* Les mois où quelque chose a été noté, du plus ancien au plus récent. */
  const moisNotes = (state, t) => [...new Set(Object.keys(state.entries).filter(d => d <= t && note(state.entries[d])).map(d => d.slice(0, 7)))].sort();
  const moisJours = (state, m, t) => Object.keys(state.entries).filter(d => d.startsWith(m) && d <= t && note(state.entries[d])).length;
  /* Le mois m (« 2026-12 ») : jours notés, pas, séances, plus longue série, plus grosse journée de marche, records, défis et trophées. Ni poids, ni calories, ni repas.
     Mois en cours : jusqu'à aujourd'hui s'il est noté, sinon hier. Tout premier mois : compté à partir du premier jour noté. null : rien de noté ce mois-là. */
  function monthCard(state, m, t) {
    const en = state.entries, premier = Object.keys(en).filter(d => note(en[d])).sort()[0], fin = addDays(moisPlus(m, 1) + '-01', -1), fini = fin < t, end = fini ? fin : note(en[t]) ? t : addDays(t, -1);
    const from = premier > m + '-01' ? premier : m + '-01'; if (!premier || m > t.slice(0, 7) || from > end) return null;
    const c = { m, from, end, fini, n: diffDays(from, end) + 1, days: 0, steps: 0, sessions: 0, streak: 0, best: null }; let suite = 0;
    for (let d = from; d <= end; d = addDays(d, 1)) {
      const e = en[d] || {}; if (note(e)) { c.days++; c.streak = Math.max(c.streak, ++suite); } else suite = 0;
      if (e.s > 0) { c.steps += e.s; if (e.s > (c.best?.s || 0)) c.best = { d, s: e.s }; } c.sessions += daySessions(e).length;
    }
    if (!c.days) return null;
    const defis = (state.defis || []).map(x => ({ ...x, fin: addDays(x.wk, 6) })), gagnes = d => badges({ ...state, acquis: undefined, defis: defis.filter(x => x.fin <= d) }, d).filter(b => b.ok && b.k !== 'kg').map(b => b.id), avant = new Set(gagnes(addDays(from, -1)));
    const D = defis.filter(x => x.fin >= from && x.fin <= end);
    return { ...c, rec: [...new Map(battus(state, end).filter(r => r.d >= from).map(r => [norm(r.n), r])).values()].sort((a, b) => a.d < b.d ? 1 : -1), // un par exercice : le meilleur
      defis: { n: D.length, v: D.filter(x => x.r === 1).length }, badges: gagnes(end).filter(id => !avant.has(id)) };
  }
  /* Ce que reçoivent les amis : mes pas (jour, semaine, et semaine d'avant pour finir le défi), le nombre de séances de la semaine et de trophées. Rien d'autre ne quitte le téléphone :
     ni poids, ni repas, ni nombre de pesées, ni protéines, ni série. */
  function friendStats(state, t) {
    const wk = monday(t), en = state.entries, sem = de => Array.from({ length: 7 }, (_, i) => addDays(de, i)).filter(d => d <= t).map(d => en[d] || {}), L = sem(wk);
    return { wk, day: t, today: en[t]?.s || 0, prev: sem(addDays(wk, -7)).reduce((a, e) => a + (e.s || 0), 0), steps: L.reduce((a, e) => a + (e.s || 0), 0), sessions: L.reduce((a, e) => a + daySessions(e).length, 0), nb: badges(state, t).filter(b => b.ok).length };
  }
  /* ---------- Le défi de pas : scores, écarts et résultat de la semaine ----------
     rows : ce que renvoie le serveur, { user_id, name, stats }. Les chiffres viennent d'autres téléphones : on n'en garde que des nombres possibles. */
  const pasOk = v => { v = Number(v); return Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), 1e7) : 0; };
  /* Pas de la semaine wk (son lundi) : ceux de cette semaine, ou « prev » si le téléphone est déjà passé à la suivante. fini : ce total ne bougera plus. */
  function pasSemaine(st, wk) {
    if (st?.wk === wk) return { v: pasOk(st.steps), fini: false };
    return st?.wk === addDays(wk, 7) ? { v: pasOk(st.prev), fini: true } : { v: 0, fini: true };
  }
  /* Résultat d'une semaine terminée. depuis : { ami: date où on est devenus amis } ; un ami ajouté après la semaine n'y participait pas. null : pas de défi cette semaine-là. */
  function defiBilan(rows, uid, wk, depuis) {
    const fin = addDays(wk, 6), L = rows.filter(r => r.user_id === uid || (depuis[r.user_id] || '9999') <= fin)
      .map(r => ({ id: r.user_id, name: r.name, dino: r.stats?.dino, vip: r.stats?.vip === true, ...pasSemaine(r.stats, wk) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
    const moi = L.find(r => r.id === uid); if (!moi || L.length < 2) return null;
    return { wk, n: L.length, r: 1 + L.filter(r => r.v > moi.v).length, s: moi.v, L, fini: L.every(r => r.fini) };
  }
  /* Résultats gardés avec le suivi : la semaine, ma place, combien on était, mes pas. Aucun prénom d'ami. */
  const cleanDefis = L => { const vu = new Set(), ent = (v, a, b) => Number.isInteger(v) && v >= a && v <= b; return (Array.isArray(L) ? L : []).filter(x => x && isDate(x.wk) && ent(x.n, 2, 51) && ent(x.r, 1, x.n) && ent(x.s, 1, 1e7) && !vu.has(x.wk) && vu.add(x.wk)).map(({ wk, r, n, s }) => ({ wk, r, n, s })).sort((a, b) => a.wk < b.wk ? 1 : -1).slice(0, 200); };
  const noteJour = (state, d) => note(state.entries[d]);
  /* Combien de jours ont quelque chose de noté (poids, repas ou séance). */
  const joursNotes = state => Object.values(state.entries).filter(note).length;
  /* Mon dino : seules ces clés existent (le dessin vient de tables, jamais de texte reçu). */
  const DINO = { c: ['vert', 'bleu', 'orange', 'violet', 'rose', 'rouge', 'jaune', 'turquoise', 'chocolat', 'gris', 'nuit', 'neige', 'citron', 'lavande', 'peche', 'bordeaux', 'massif'],
    h: ['', 'bandeau', 'casquette', 'envers', 'bonnet', 'couronne', 'cowboy', 'casque', 'aureole', 'toque', 'feu', 'cristal', 'royale', 'haut', 'fete'], y: ['', 'soleil', 'rondes', 'coeur', 'etoile', 'pixel', 'pirate', 'masque'],
    k: ['', 'medaille', 'chaine', 'noeud', 'echarpe', 'ceinture', 'defi', 'sac', 'cape', 'fusee', 'cravate', 'diamants', 'ailesdragon', 'ailes', 'bouee', 'baudruche'],
    m: ['haltere', '', 'eau', 'pomme', 'kettle', 'shaker', 'banane', 'ballon', 'or', 'coupe', 'fleur', 'epee', 'glace', 'crayon', 'baguette'],
    p: ['', 'tigre', 'requin', 'pasteque', 'dragon', 'lave', 'univers', 'ocean', 'amethyste', 'robot', 'ultime',
      'girafe', 'vache', 'fraise', 'ananas', 'glace', 'couchant', 'papa', 'arcenciel', 'tricot', 'disco', 'vitrail', 'origami', 'aquarium', 'eruption', 'pixel', 'meteorite', 'alien', 'trouNoir', 'soleil', 'lune', 'momie'] }; // p : un skin entier
  /* Le nouveau dessin de Rex n'a plus ces accessoires : un look déjà enregistré ou un lien déjà envoyé reçoit le plus proche. */
  const DINO_NEUF = { h: { bonnet: 'casquette', cowboy: 'casquette', feu: 'bandeau', cristal: 'royale' }, y: { etoile: 'pixel' }, k: { defi: 'cape' }, m: { pomme: 'eau', shaker: 'eau', kettle: 'haltere', banane: 'eau', ballon: 'haltere', or: 'haltere', coupe: 'epee' } };
  const DINO_FREE = { c: ['vert', 'bleu', 'orange'], h: ['', 'bandeau', 'casquette'], y: [''], k: [''], m: ['haltere', '', 'eau', 'pomme'], p: [''] };
  const DINO_DEF = { c: 'vert', h: '', y: '', k: '', m: '', p: '' }; // Rex tout simple : chacun l'habille ensuite
  /* ---------- Les œufs ----------
     Un œuf de bienvenue, puis un par mission du jour faite, trois par jour au plus (deux fois plus avec Premium), et un à chaque palier de la flamme. Un double se change en os, et les os se dépensent à la boutique : un œuf de plus, ou ce qui ne se trouve que là.
     Ni les œufs ni les os ne se vendent à l'unité. C'est noter qui donne un œuf : le poids lu sur la balance et ce qu'on a mangé n'y changent rien.
     OEUFS : ce qu'on peut y trouver, par rareté (0 Caillou, 1 Squelette, 2 Ambre, 3 Fossile, 4 Cristal, 5 Volcan, 6 Météorite, 7 Big Bang, 8 Extinction). Les skins (p) ne se trouvent que là. BOUTIQUE : le reste, avec son prix en os.
     state.oeufs = { o : œufs ouverts, q : os gagnés, d : os dépensés, a : œufs achetés avec des os, g : œufs gagnés par les missions, jour par jour, b : jours notés qui ne comptent plus } ; state.eus = ce qu'on a trouvé ou acheté, « p:tigre ».
     Avant les missions (v58), un œuf venait tous les 3 jours notés : tant que g manque, c'est encore cette règle ; au premier œuf de mission, ceux-là passent dans a et leurs jours dans b (oeufsJour). */
  const OEUFS = [
    ['c:violet', 'c:rose', 'c:rouge', 'c:jaune', 'c:turquoise', 'c:chocolat', 'h:envers', 'h:fete', 'y:rondes', 'k:echarpe', 'k:noeud', 'k:cravate', 'm:fleur', 'm:crayon'],
    ['c:gris', 'c:neige', 'h:couronne', 'h:casque', 'y:soleil', 'y:coeur', 'k:medaille', 'k:ceinture', 'm:glace'],
    ['h:aureole', 'k:chaine', 'p:tigre', 'p:requin', 'p:pasteque', 'p:girafe', 'p:vache', 'p:fraise', 'p:ananas'],
    ['c:nuit', 'p:ocean', 'p:glace', 'p:couchant', 'p:papa', 'p:arcenciel', 'p:tricot'],
    ['k:diamants', 'p:amethyste', 'p:disco', 'p:vitrail', 'p:origami', 'p:aquarium'],
    ['k:ailesdragon', 'p:dragon', 'p:lave', 'p:eruption'], ['p:robot', 'p:meteorite', 'p:pixel', 'p:alien'], ['p:univers', 'p:trouNoir', 'p:soleil', 'p:lune'], ['p:ultime', 'p:momie']
  ], OEUFS_JOUR = 3, OEUF_PRIX = 30, dansOeuf = OEUFS.flat();
  /* Une chance sur combien, à chaque œuf et par rareté (0 : tout le reste, un peu plus d'une sur deux). Elles sont écrites à la boutique, et sur l'écran Premium puisqu'il donne plus d'œufs (règles d'Apple et de Google). */
  const CHANCES = [0, 4, 8, 18, 40, 100, 250, 1000, 6000]; CHANCES[0] = 1 / (1 - CHANCES.reduce((a, n) => a + (n ? 1 / n : 0), 0));
  const BOUTIQUE = { 'y:pirate': 25, 'c:citron': 40, 'h:haut': 40, 'k:bouee': 60, 'c:lavande': 60, 'k:baudruche': 80, 'c:peche': 80, 'y:masque': 100, 'c:bordeaux': 120, 'm:baguette': 150, 'k:ailes': 250, 'c:massif': 400 };
  const aSoi = x => dansOeuf.includes(x) || Object.hasOwn(BOUTIQUE, x);
  const cleanOeufs = x => {
    const ent = v => Number.isInteger(v) && v >= 0 && v <= 1e7; if (!x || !ent(x.o) || !ent(x.q) || !ent(x.b)) return null;
    const a = ent(x.a) ? x.a : Math.floor(x.q / 20), d = ent(x.d) ? x.d : a * 20; // avant la boutique, 20 coquilles donnaient un œuf : ceux-là restent donnés, le reste devient des os
    const g = x.g && typeof x.g === 'object' && Object.fromEntries(Object.entries(x.g).filter(([j, n]) => isDate(j) && ent(n) && n > 0 && n <= 2 * OEUFS_JOUR));
    return { o: x.o, q: x.q, b: x.b, a, d, ...(g ? { g } : {}) };
  };
  /* Les missions d'un jour, et si elles sont faites. Un jour de repos ne demande pas de séance, mais une séance faite compte. */
  function missions(state, d) {
    const e = state.entries[d] || {}, pas = dayPlan(state, d).steps, seance = daySessions(e).length > 0;
    return [['poids', e.w !== undefined], ['repas', e.f?.length > 0 || e.k > 0], ...(seance || trainDay(state, d) ? [['seance', seance]] : []), ...(pas ? [['pas', e.s >= pas]] : [])].map(([id, ok]) => ({ id, ok }));
  }
  /* Ce qui est gardé, avec la règle d'avant si aucune mission n'a encore donné d'œuf. Suivi commencé avant les œufs : trois au plus pour commencer. */
  function panier(state) {
    const j = joursNotes(state), x = cleanOeufs(state.oeufs) || { o: 0, q: 0, b: Math.max(0, j - 6), a: 0, d: 0 };
    return x.g ? x : { ...x, a: x.a + Math.floor(Math.max(0, j - x.b) / 3), b: Math.max(x.b, j), g: {} };
  }
  /* dispo : œufs à ouvrir ; os : ce qu'on peut dépenser ; n : ce qu'on a trouvé dans les œufs, sur « sur ». */
  function oeufs(state) {
    const x = panier(state), eus = 1 + x.a + Object.values(x.g).reduce((a, n) => a + n, 0) + PALIERS.filter(p => p <= (state.flamme || 0)).length;
    return { ...x, dispo: Math.max(0, eus - x.o), os: Math.max(0, x.q - x.d), n: dansOeuf.filter(i => (state.eus || []).includes(i)).length, sur: dansOeuf.length };
  }
  const garde = ({ o, q, b, a, d, g }) => ({ o, q, b, a, d, g });
  /* Deux appareils : le plus grand de chaque compte, et de chaque jour. Si un seul connaît les missions, l'autre passe d'abord à la nouvelle règle. */
  function oeufsReunis(a, b) {
    const neuf = !!(a.oeufs?.g || b.oeufs?.g), [x, y] = [a, b].map(s => s.oeufs && neuf ? panier(s) : cleanOeufs(s.oeufs)), max = (u, v, L) => Object.fromEntries(L.map(k => [k, Math.max(u?.[k] || 0, v?.[k] || 0)]));
    return { ...max(x, y, ['o', 'q', 'b', 'a', 'd']), ...(neuf ? { g: max(x?.g, y?.g, [...new Set([...Object.keys(x?.g || {}), ...Object.keys(y?.g || {})])].sort()) } : {}) };
  }
  /* Les missions faites donnent leurs œufs, fois : 1, ou 2 avec Premium. Celles d'aujourd'hui, et celles d'hier (des pas reçus après minuit, un dîner noté le lendemain).
     Ce qui est gagné reste gagné, même si on corrige la saisie ou si Premium s'arrête. Rend le nouveau panier, ou null si rien n'a changé. */
  function oeufsJour(state, t, fois = 1) {
    const x = panier(state), g = { ...x.g };
    for (const d of cleanOeufs(state.oeufs)?.g ? [addDays(t, -1), t] : [t]) { const n = fois * Math.min(OEUFS_JOUR, missions(state, d).filter(m => m.ok).length); if (n > (g[d] || 0)) g[d] = n; }
    return JSON.stringify(g) === JSON.stringify(x.g) ? null : garde({ ...x, g });
  }
  /* Un œuf ouvert : ce qu'il donne est rangé tout de suite, avant la fin de l'animation. */
  function oeufOuvre(state, eus, os) { const x = oeufs(state); return { ...state, oeufs: garde({ ...x, o: x.o + 1, q: x.q + os }), eus: [...new Set([...state.eus || [], ...eus])].filter(aSoi) }; }
  /* Acheter avec ses os : « oeuf », ou une clé de BOUTIQUE. Pas assez d'os, ou déjà à soi : null, et rien ne change. */
  function achete(state, quoi) {
    const x = oeufs(state), eus = state.eus || [], oeuf = quoi === 'oeuf', prix = oeuf ? OEUF_PRIX : Object.hasOwn(BOUTIQUE, quoi) && !eus.includes(quoi) ? BOUTIQUE[quoi] : Infinity;
    return x.os < prix ? null : { ...state, oeufs: garde({ ...x, a: x.a + (oeuf ? 1 : 0), d: x.d + prix }), ...(oeuf ? {} : { eus: [...eus, quoi] }) };
  }
  /* eus : ce qu'on a trouvé dans les œufs ou acheté avec ses os, à soi avec ou sans Premium. Sans Premium, un choix Premium redevient celui de base ; un skin ou un objet de la boutique, lui, n'est dans aucune offre. Une récompense se porte avec ou sans Premium : l'écran « Mon dino » ne propose que celles qu'on a gagnées.
     eus = null : on ne vérifie que les noms (le look d'un ami, déjà vérifié par son appli, ou ce qui est enregistré). */
  function cleanDino(d, vip = true, eus = vip ? null : []) {
    if (!d || typeof d !== 'object') return null;
    const o = {};
    for (const s in DINO) if (DINO[s].includes(d[s])) { const v = DINO_NEUF[s]?.[d[s]] ?? d[s], x = s + ':' + v; o[s] = !eus || DINO_FREE[s].includes(v) || prixDe(s, v) || eus.includes(x) || vip && s !== 'p' && !Object.hasOwn(BOUTIQUE, x) ? v : DINO_DEF[s]; }
    return Object.keys(o).length ? o : null;
  }
  function sanitize(raw) {
    const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    if (!raw || raw.app !== 'palier' || raw.v !== 1) return null;
    const p = raw.profile, t = raw.plan;
    if (!p || !t || !['perte', 'prise', 'recomp'].includes(p.goal) || !['h', 'f'].includes(p.sex)
      || !Object.hasOwn(ACTIVITY, p.activity) || !Object.hasOwn(GAIN_CAP, p.level)
      || !num(p.age, AGE_MIN, 90) || !num(p.height, 130, 220) || !isDate(raw.planDate)) return null;
    if (p.goal !== 'recomp' && !num(p.target, 35, 300)) return null;
    if (!num(t.kcal, 1200, 10000) || !num(t.rate, -5, 5) || !['p', 'f', 'c', 'steps', 'tdee'].every(x => num(t[x], 0, 50000))) return null;
    const entries = {}, lim = { w: [35, 300], k: [0, 15000], p: [0, 1000], s: [0, 150000], t: [40, 200], c: [20, 70], h: [50, 200], z: [0, 16] };
    for (const [d, e] of Object.entries(raw.entries || {})) {
      if (!isDate(d) || !e) continue;
      const c = {};
      for (const f in lim) if (num(e[f], ...lim[f])) c[f] = e[f];
      const f = cleanItems(e.f, 100);
      if (f.length) { const T = foodTotal(f); Object.assign(c, { f, k: T.k, p: T.p }); } // c de l'entrée = tour de cou : on n'y met pas les glucides
      const tt = t => typeof t === 'string' ? t.trim().slice(0, 40) : '';
      setSessions(c, [{ t: tt(e.xt), x: cleanEx(e.x) }, ...(Array.isArray(e.x2) ? e.x2.slice(0, 9) : []).map(g => ({ t: tt(g?.t), x: cleanEx(g?.x) }))]);
      if (Object.keys(c).length) entries[d] = c;
    }
    const { goal, sex, activity, level, age, height, target } = p;
    const base = { goal, sex, activity, level, age, height, bf: num(p.bf, 4, 60) ? p.bf : null, ...(Object.hasOwn(DAILY, p.daily) ? { daily: p.daily, sports: cleanSports(p.sports) } : {}) };
    // Les premières versions avaient une date à la place du rythme : on reprend le rythme du plan.
    const pace = num(p.pace, 0.05, 5) ? p.pace : Math.max(0.05, Math.round(Math.abs(t.rate) * 20) / 20);
    return {
      app: 'palier', v: 1, entries, planDate: raw.planDate,
      recents: cleanItems(raw.recents, 40),
      meals: (Array.isArray(raw.meals) ? raw.meals : []).slice(0, 50).map(m => ({ n: String(m?.n ?? '').trim().slice(0, 60), ...([0, 1, 2, 3].includes(m?.m) ? { m: m.m } : {}), items: cleanItems(m?.items, 30) })).filter(m => m.n && m.items.length),
      recipes: (Array.isArray(raw.recipes) ? raw.recipes : []).slice(0, 50).map(cleanRecipe).filter(Boolean),
      ...(Array.isArray(raw.exo) && raw.exo.length ? { exo: cleanExo(raw.exo) } : {}),
      ...(Array.isArray(raw.tpl) ? { tpl: cleanTpl(raw.tpl) } : {}), // absent tant que les séances types n'ont jamais été créées
      profile: goal === 'recomp' ? { ...base, ...(p.forme === true ? { forme: true } : {}) } : { ...base, target, pace },
      plan: { kcal: t.kcal, p: t.p, f: t.f, c: t.c, steps: t.steps, tdee: t.tdee, rate: t.rate, weeks: num(t.weeks, 1, 5000) ? t.weeks : null, ...(t.own === true ? { own: true } : {}), cv: num(t.cv, 1, CALC_VERSION) ? t.cv : 1 },
      ...(cleanDino(raw.dino) ? { dino: cleanDino(raw.dino) } : {}),
      ...(cleanTdays(raw.tdays) ? { tdays: cleanTdays(raw.tdays) } : {}),
      ...(Array.isArray(raw.acquis) ? { acquis: BADGES.map(b => b.id).filter(id => raw.acquis.includes(id)) } : {}), // absent tant que rien n'a été compté
      ...(cleanOeufs(raw.oeufs) ? { oeufs: cleanOeufs(raw.oeufs) } : {}), // absent tant qu'aucun œuf n'a été ouvert
      ...(num(raw.flamme, 1, 20000) ? { flamme: Math.floor(raw.flamme) } : {}), // le record de la flamme
      ...(Array.isArray(raw.eus) && raw.eus.length ? { eus: [...dansOeuf, ...Object.keys(BOUTIQUE)].filter(x => raw.eus.includes(x)) } : {}),
      ...(cleanDefis(raw.defis).length ? { defis: cleanDefis(raw.defis) } : {}),
      backupAt: isDate(raw.backupAt) ? raw.backupAt : null
    };
  }

  return { LIMITES, jeune, MICROS, MICRO_MAX, microRef, microKey, microTable, microItem, microSum, microDays, goalOf, withKcal, checkMacros, advised, FIRST, setCommon, dayPlan, trainDay, DINO, DINO_FREE, cleanDino, OEUFS, OEUFS_JOUR, OEUF_PRIX, CHANCES, BOUTIQUE, PALIERS, flamme, noteJour, missions, oeufs, oeufsJour, oeufOuvre, achete, matchFood, plausible, realTdee, recal, months, lightWeek, regularity, records, monthCard, moisPlus, moisNotes, moisJours, dernierRecord, csv, e1rm, exMode, EX_LIM, MUSCLES, cleanExo, muscleVolume, daySessions, setSessions, cleanTpl, EXTRA, portions, spoony, cleanRecipe, recipeFood, pal, actOf, cleanSports, SPORT_MET, goalStatus, isDrink, merge, baseJours, bodyFat, navy, dayFoods, COMMON, norm, itemTotal, foodTotal, foodIndex, searchFoods, offItem, cleanItem, CALC_VERSION, refWeight, waist, iso, addDays, diffDays, isDate, r1, mean, values, avg7, lastWeight, validate, macros, advice, paceZones, paceLevel, computePlan, weekly, projection, sanitize , cleanEx, lastEx, badges, friendStats, joursNotes, note, serie, weekCard, monday, BADGES, PRIX, prixDe, pasOk, pasSemaine, defiBilan};
})();
if (typeof module !== 'undefined') module.exports = Calc;
