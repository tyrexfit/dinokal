/* Dinokal Premium dans l'appli iPhone / Android : abonnement Apple / Google Play, géré par RevenueCat.
   - Tant que les clés RevenueCat sont vides (ou sur le web), ABO est faux : rien ne change, Premium reste ouvert à tous (test).
   - Le droit « premium » de RevenueCat décide de Premium. Les offres (mensuel, annuel) et leurs prix viennent du store,
     dans la monnaie du pays : rien n'est écrit en dur ici.
   - Offres du store reconnues : annuel, mensuel, « à vie » (paquet LIFETIME) et Duo (paquet personnalisé nommé « duo », avec aussi le droit « duo »).
     Celles qui n'existent pas dans RevenueCat ne s'affichent pas. Mois offerts, Duo et places à vie : js/offres.js.
   - Avec un compte Dinokal, l'abonné RevenueCat porte l'identifiant du compte : l'abonnement suit sur un nouveau téléphone. */
const RC_KEYS = { ios: 'appl_bahSOqbpiFsciQsiWovPRXLDgBw', android: '' }; // clés publiques « SDK » de RevenueCat (appl_… / goog_…), faites pour être dans l'appli. Android : à coller quand Google sera réglé
const RC_ENT = 'premium', PREM = 'palier.premium';
const LEGAL = { // obligatoires sur l'écran d'abonnement (Apple 3.1.2). Pages légales à publier sur dinokal.com avant l'envoi aux stores.
  get cgu() { return OS === 'ios' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : pageLegale('conditions'); },
  get vie() { return pageLegale('confidentialite'); },
  gerer: OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions',
};
const ABO = NATIF && !!RC_KEYS[OS];
let abonne = null, duoPaye = false; // ce que la personne paie elle-même : son droit Premium chez RevenueCat, et si c'est un Duo
let abo = false, aboOffre = null, aboPick = 'ANNUAL', aboBusy = false, aboFirst = false, aboT0 = 0, essaiOk = {}, rcUser;
const ABO_ASK = 'palier.aboask', ABO_DEPART = 'palier.abodepart', ESSAI_ID = 52; // offre montrée une fois après une réussite, et une fois à la fin du questionnaire ; id du rappel de fin d'essai : jamais un de IDS (js/natif.js), que rappelPlan efface à chaque passage
const STORE = () => OS === 'ios' ? 'Apple' : 'Google Play';
if (ABO) premium = localStorage.getItem(PREM) === '1'; // dernier état connu, en attendant RevenueCat (marche hors ligne)

function aboSet(info) {
  const act = info?.entitlements?.active || {};
  abonne = act[RC_ENT] || null; duoPaye = !!abonne && !!act.duo;
  aboEssai(abonne).catch(() => {});
  if (aVie()) vieNoter(info).catch(() => {});
  premiumMaj();
  return !!abonne;
}
/* Acheté « à vie » : un droit sans date de fin. */
const aVie = () => !!abonne && !abonne.expirationDate;
/* Premium = payé, ou offert (parrainage, Duo d'une autre personne). */
function premiumMaj() {
  const on = !!abonne || offertFin() > Date.now();
  localStorage.setItem(PREM, on ? '1' : '0');
  if (on === premium) return;
  premium = on;
  if (state) { if (on) save(); pushStats().catch(() => {}); render(false); } // les œufs du jour doublent tout de suite ; la couronne et le look suivent chez les amis
}
async function aboRefresh() { // au lancement et à chaque retour dans l'appli
  if (!ABO) return;
  const uid = Cloud.session()?.uid || null;
  if (rcUser === undefined) { await nat('Purchases', 'configure', { apiKey: RC_KEYS[OS], ...(uid ? { appUserID: uid } : {}) }); rcUser = uid; }
  else if (uid !== rcUser) { // connexion / déconnexion du compte Dinokal depuis le dernier passage
    const r = uid ? await nat('Purchases', 'logIn', { appUserID: uid }) : await nat('Purchases', 'logOut').catch(() => null);
    rcUser = uid; if (r?.customerInfo) { aboSet(r.customerInfo); return offresMaj(true); }
  }
  nat('Purchases', 'getStorefront').then(r => localStorage.setItem(MAGASIN, r?.countryCode || '')).catch(() => {}); // le pays du compte Apple ou Google : les œufs de Premium (js/oeufs.js)
  aboSet((await nat('Purchases', 'getCustomerInfo')).customerInfo);
  offresMaj().catch(() => {});
}

/* Rappel 2 jours avant la fin de l'essai gratuit, pour ne pas être prélevé par surprise. */
async function aboEssai(ent) {
  if (!NATIF) return;
  await nat('LocalNotifications', 'cancel', { notifications: [{ id: ESSAI_ID }] }).catch(() => {});
  if (!ent || ent.periodType !== 'TRIAL' || ent.willRenew === false || !ent.expirationDate) return;
  const at = new Date(new Date(ent.expirationDate).getTime() - 2 * 864e5);
  if (!(at > new Date())) return;
  const p = await nat('LocalNotifications', 'checkPermissions').catch(() => ({}));
  if (p.display !== 'granted') return;
  await nat('LocalNotifications', 'schedule', { notifications: [{ id: ESSAI_ID, title: 'Dinokal Premium', body: tx('Ton essai gratuit se termine dans 2 jours. Pour ne rien payer, arrête-le dans les réglages de ton compte {s}.', { s: STORE() }), schedule: { at, allowWhileIdle: true }, isExactNotification: false }] });
}
/* Jours d'essai gratuit proposés par le store pour ce produit (0 s'il n'y en a pas, ou si la personne l'a déjà utilisé :
   Google ne propose alors plus l'offre, Apple la laisse affichée et c'est à nous de demander, voir essaiOk). */
const DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
function essai(pr) {
  const ip = pr?.introPrice; // Apple (et Google, que RevenueCat ramène au même format)
  if (ip && ip.price === 0) return OS === 'ios' && essaiOk[pr.identifier]?.status !== 2 ? 0 : (ip.periodNumberOfUnits || 0) * (DAYS[ip.periodUnit] || 0);
  const fp = pr?.defaultOption?.freePhase?.billingPeriod; // Google : phase gratuite de l'offre par défaut
  return fp ? (fp.value || 0) * (DAYS[fp.unit] || 0) : 0;
}

/* ---------- Écran d'abonnement ---------- */
function aboOpen(first) { if (!ABO) return; abo = true; aboFirst = first === true || first === 'plan' ? first : false; aboT0 = Date.now(); mesure('premium'); aboPick = abonne ? 'DUO' : 'ANNUAL'; render(); aboLoad(); } // les prix déjà connus s'affichent tout de suite, puis se rafraîchissent
/* Présenté de lui-même deux fois au plus, avec un « Plus tard » bien visible, puis plus jamais :
   à la fin du questionnaire, quand le plan est prêt (aboDepart) ; et un autre jour, après une vraie réussite : un premier repas reconnu par l'IA, ou 3 jours notés (aboOffer). */
const IAFAIT = 'palier.iafait'; // un repas reconnu par l'IA a été ajouté
const aboMoment = () => localStorage.getItem(IAFAIT) ? 'ia' : Calc.joursNotes(state) >= 3 ? 'jours' : '';
const aboMot = () => aboMoment() === 'ia' ? tx('Ton repas est noté en quelques secondes. Avec Premium, continue avec l’IA, et ton plan est recalé chaque semaine.')
  : txn(Calc.joursNotes(state), '{n} jour noté, bravo ! Premium s’en sert pour recaler ton plan chaque semaine.', '{n} jours notés, bravo ! Premium s’en sert pour recaler ton plan chaque semaine.');
/* Les prix sont demandés pendant le questionnaire (quiz.js). S'ils ne sont pas arrivés, on n'accueille personne avec un écran vide : il reste la deuxième fois. */
function aboDepart() {
  if (!ABO || premium || mineur || localStorage.getItem(ABO_DEPART) || !aboListe()?.length) return false;
  localStorage.setItem(ABO_DEPART, today()); aboOpen('plan'); return true;
}
function aboOffer() {
  if (!ABO || premium || localStorage.getItem(ABO_ASK) || localStorage.getItem(ABO_DEPART) === today() || !aboMoment()) return false;
  localStorage.setItem(ABO_ASK, '1'); aboOpen(true); return true;
}
/* D'abord ce que tout le monde a, puis ce que Premium ajoute. */
const CMP = [['Poids, repas, séances et pas', '✓', '✓'], ['Fibres et vitamines', '✓', '✓'], ['Bilan de la semaine', '✓', '✓'], ['Analyse des repas par l’IA', '10 offertes', '✓'], ['Œufs de Rex par jour', '3', '6'],
  ['Plan recalé chaque semaine', '–', '✓'], ['Macros au gramme près', '–', '✓'], ['Programmes tout prêts', '–', '✓'], ['Stats et records', '–', '✓'], ['Plus de tenues pour Rex', '–', '✓'], ['Export en tableur', '–', '✓']];
/* Les raisons, dites comme un résultat et pas comme une fonction ; le tableau complet est plus bas. [icône, couleur, titre] */
const AVANT = [['photo', 'lilas', 'Ton repas noté en une photo'], ['courbe', 'jaune', 'Un plan qui s’adapte à ton corps, chaque semaine'], ['seances', 'vif', 'Des séances déjà prêtes, à la salle ou à la maison'], ['barres', 'btn', 'Tes progrès et tes records, mois par mois'], ['oeuf', 'jaune', '6 œufs de Rex par jour, au lieu de 3']];
/* La démonstration, à côté de Rex : l'appareil photo regarde l'assiette, puis les calories tombent. C'est un dessin, mais les chiffres sont ceux de la table
   (150 g de poulet grillé, 150 g de riz cuit, 100 g de brocoli). Sans animation, on voit directement le résultat. */
const ASSIETTE = [[212, 30, 46], [233, 132, 50], [30, 38, 106]];
const assiette = () => `<svg class="ascene" viewBox="0 0 160 160" aria-hidden="true" focusable="false">
  <circle cx="80" cy="76" r="60" fill="#fbf1de"/><circle cx="80" cy="76" r="48" fill="none" stroke="#e8dabb" stroke-width="2.5"/>
  <path d="M92 38c19-3 35 13 33 33-1 13-11 19-22 16-14-4-24-17-24-31 0-10 4-17 13-18z" fill="#ffc93c"/><path d="M96 48l5 3M108 50l1 6M93 60l6 1M106 66l5-3M116 62l1 6M99 74l4-4M112 77l4-3" stroke="#fbf1de" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M44 44c13-10 31-6 34 6 3 13-6 28-20 35-11 5-22 1-24-10-2-12 1-24 10-31z" fill="#ff6a3d"/><path d="M42 58l20-13M40 70l31-20M46 79l27-18" stroke="#16092b" stroke-opacity=".28" stroke-width="4" stroke-linecap="round"/>
  <path d="M78 110l5-14h9l3 12c-5 4-12 5-17 2z" fill="#8fdcb8"/><circle cx="73" cy="95" r="10" fill="#2fb98a"/><circle cx="87" cy="90" r="12" fill="#2fb98a"/><circle cx="101" cy="97" r="9.5" fill="#2fb98a"/><path d="M69 93h.01M77 98h.01M84 87h.01M91 93h.01M100 96h.01" stroke="#1b7f5c" stroke-width="4" stroke-linecap="round"/>
  <path d="M10 36V22a12 12 0 0 1 12-12h14M124 10h14a12 12 0 0 1 12 12v14M150 116v14a12 12 0 0 1-12 12h-14M36 142H22a12 12 0 0 1-12-12v-14" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/>
  <rect class="trait" x="16" y="16" width="128" height="4" rx="2" fill="#ffc93c"/>
  ${ASSIETTE.map(([k, x, y], i) => `<g class="et" style="--i:${i}"><rect x="${x - 17}" y="${y - 10}" width="34" height="20" rx="10" fill="#16092b"/><text x="${x}" y="${y + 4.6}">${nf(k)}</text></g>`).join('')}
  <g class="et tot" style="--i:4"><rect x="25" y="126" width="110" height="32" rx="16" fill="#ffc93c"/><text x="80" y="147.5">≈ ${nf(ASSIETTE.reduce((a, [k]) => a + k, 0))} kcal</text></g></svg>`;
const KIND = ['ANNUAL', 'DUO', 'MONTHLY', 'LIFETIME']; // dans l'ordre d'affichage
const kind = p => p.packageType === 'CUSTOM' && p.identifier === 'duo' ? 'DUO' : p.packageType;
async function aboLoad() {
  const lire = async () => {
    const L = (await nat('Purchases', 'getOfferings')).current?.availablePackages?.filter(p => KIND.includes(kind(p))) || [];
    if (OS === 'ios' && L.length) essaiOk = await nat('Purchases', 'checkTrialOrIntroductoryPriceEligibility', { productIdentifiers: L.map(p => p.product.identifier) }).catch(() => null) || {};
    return L;
  };
  [aboOffre] = await Promise.all([lire().catch(() => []), infosMaj().catch(() => {})]);
  aboOffre.sort((a, b) => KIND.indexOf(kind(a)) - KIND.indexOf(kind(b)));
  localStorage.setItem(DUODISPO, aboOffre.some(p => kind(p) === 'DUO') ? '1' : '');
  if (abo) render(false);
}
/* Déjà abonné : seul le passage au Duo est proposé. L'offre à vie disparaît quand il n'y a plus de place. */
const aboListe = () => aboOffre && aboOffre.filter(p => abonne ? kind(p) === 'DUO' : kind(p) !== 'LIFETIME' || infos?.reste > 0);
/* Où va la personne : son poids d'aujourd'hui, sa cible et la date, au rythme choisi dans le questionnaire.
   Rien si l'objectif est déjà atteint, trop loin (plus de 2 ans) ou sans plan. */
function aboCap() {
  const p = state?.profile, pl = state?.plan, t = today();
  if (!p || !pl?.weeks || p.goal === 'recomp') return null;
  const w0 = Calc.avg7(state.entries, t) ?? Calc.lastWeight(state.entries, t), end = Calc.addDays(state.planDate, pl.weeks * 7), left = Calc.diffDays(t, end);
  return !w0 || left < 7 || left > 730 || (p.goal === 'perte' ? w0 <= p.target : w0 >= p.target) ? null : { w0, end };
}
/* Son plan, dessiné : une estimation, dite comme telle, et ce que Premium y change. */
function aboPlan() {
  const p = state?.profile, pl = state?.plan;
  if (!p || !pl) return '';
  if (p.goal === 'recomp' || !pl.weeks) return `<section class="card aproj"><b>${tx('Ton plan : {k} kcal et {p} g de protéines par jour', { k: nf(pl.kcal), p: nf(pl.p) })}</b><p class="small mut">${tx('Premium suit ce que ton corps dépense vraiment et recale ton plan chaque semaine.')}</p></section>`;
  const cap = aboCap(); if (!cap) return '';
  const { w0, end } = cap;
  // Courbe qui ralentit vers la fin (comme le poids réel), de w0 aujourd'hui à la cible à la date prévue
  const W = 300, H = 96, y = v => // plus lourd = plus haut : la courbe descend pour une perte, monte pour une prise
    14 + (v - Math.min(w0, p.target)) / Math.abs(w0 - p.target) * (H - 28);
  const pts = Array.from({ length: 21 }, (_, i) => { const f = i / 20, v = w0 + (p.target - w0) * (1 - (1 - f) ** 1.6); return `${(10 + f * (W - 20)).toFixed(1)},${(H - y(v)).toFixed(1)}`; });
  return `<section class="card aproj"><b>${tx('Ton objectif : {w} vers le {d}', { w: wt(p.target), d: dt(end) })}</b>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${tx('De {a} aujourd’hui à {b} le {d}', { a: wt(w0), b: wt(p.target), d: dt(end) })}"><polyline points="${pts.join(' ')}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[0].split(',')[0]}" cy="${pts[0].split(',')[1]}" r="5" fill="var(--card)" stroke="var(--acc)" stroke-width="3"/><circle cx="${pts[20].split(',')[0]}" cy="${pts[20].split(',')[1]}" r="6" fill="var(--acc)"/></svg>
    <div class="row aprojl"><span>${wt(w0)}<small>${tx('Aujourd’hui')}</small></span><span>${wt(p.target)}<small>${dt(end)}</small></span></div>
    <p class="small">${tx('Premium recale ton plan chaque semaine pour garder le cap.')}</p><p class="small mut">${tx('Estimation au rythme que tu as choisi.')}</p></section>`;
}
const money = (v, cur, d) => { try { return v.toLocaleString(LOC(), { style: 'currency', currency: cur, ...(d === undefined ? {} : { minimumFractionDigits: d, maximumFractionDigits: d }) }); } catch { return ''; } };
/* Un prix calculé (par mois, sur un an), écrit comme le magasin écrit les siens : « $44.99 » donne « $3.75 », « 34,99 € » donne « 2,92 € », même si l'appli est dans une autre langue.
   On retrouve l'écriture en comparant le texte au vrai montant ; si ça ne colle pas, on garde l'écriture de la langue. */
function prixComme(v, pr, d) {
  const m = pr.priceString.match(/\d(?:[\d.,\s'’]*\d)?/)?.[0], n = m?.replace(/\D/g, ''), k = m?.match(/[.,](\d+)$/)?.[1].length || 0;
  const dec = k && Math.abs(n / 10 ** k - pr.price) < 1e-6 ? k : 0; if (!m || Math.abs(n / 10 ** dec - pr.price) > 1e-6) return money(v, pr.currencyCode, d);
  const sep = dec ? m.at(-dec - 1) : '', loc = (12345).toLocaleString(LOC()).replace(/\d/g, ''), mille = m.slice(0, dec ? -dec - 1 : undefined).match(/\D/)?.[0] || (sep === '.' ? ',' : loc && loc !== sep ? loc : '\u00a0');
  const [e, f] = v.toFixed(d ?? dec).split('.');
  return pr.priceString.replace(m, () => e.replace(/\B(?=(\d{3})+$)/g, mille) + (f ? sep + f : ''));
}
function aboView() {
  dinoStop();
  const list = aboListe(), store = STORE(), choix = list?.length > 2;
  // Toutes les cartes sur le même modèle : le prix par mois en gras, puis le total en petit. Choix du 30/12/2026, en sachant qu'Apple et Google veulent le montant vraiment payé le plus en vue :
  // il est donc aussi en gras sous le bouton, toujours visible (.achat). S'ils refusent l'écran, remettre ce montant en gras et en plus gros dans la carte (commit 0e42b38).
  const prix = (p, v = p.product.priceString) => tx({ LIFETIME: '{p} une seule fois', MONTHLY: '{p} par mois' }[kind(p)] || '{p} par an', { p: v });
  const auMilieu = p => { const s = prix(p, '{p}'); return (s[0] === '{' ? s : s[0].toLocaleLowerCase(LOC()) + s.slice(1)).replace('{p}', () => p.product.priceString); }; // au milieu d'une phrase (en turc, « Yılda … » perd sa majuscule)
  const prod = k => list.find(x => kind(x) === k)?.product;
  const plan = p => { const k = kind(p), pr = p.product, e = essai(pr), par = v => prixComme(v, pr), autre = prod({ ANNUAL: 'MONTHLY', MONTHLY: 'ANNUAL' }[k]), meme = autre?.currencyCode === pr.currencyCode;
    const eco = k === 'ANNUAL' && meme ? Math.floor((1 - pr.price / (autre.price * 12)) * 100) : 0, an = k === 'ANNUAL' || k === 'DUO', gros = `<b>${pr.priceString}</b>`;
    const haut = k === 'LIFETIME' ? prix(p, gros) : tx('{p} par mois', { p: an ? `<b>${par(pr.price / 12)}</b>` : gros }), total = an ? tx('{p}, payé en une fois', { p: prix(p) }) : '';
    const sous = { MONTHLY: () => meme ? tx('soit {p} sur un an', { p: par(pr.price * 12) }) : '', DUO: () => tx('Deux comptes, soit {p} par personne', { p: par(pr.price / 2) }), LIFETIME: () => txn(infos.reste, 'Il reste {n} place sur {m}', 'Il reste {n} places sur {m}', { m: infos.max }) }[k]?.();
    const mot = { ANNUAL: e ? tx('{n} jours gratuits', { n: e }) : choix ? tx('Conseillé') : tx('Le meilleur prix'), DUO: tx('À deux'), LIFETIME: tx('À vie') }[k];
    return `<button type="button" class="card aplan" data-pk="${k}" aria-pressed="${pick === p}"><i class="arond" aria-hidden="true"></i><span><span class="aprix">${haut}${eco > 4 ? ` <em>${(-eco / 100).toLocaleString(LOC(), { style: 'percent' }).replace('-', '−')}</em>` : ''}</span>${[total, sous].filter(Boolean).map(t => ` <small>${t}</small>`).join('')}</span>${mot && !abonne ? ` <i class="pbadge">${mot}</i>` : ''}</button>`; };
  const pick = list?.find(p => kind(p) === aboPick) || list?.[0], quoi = pick && kind(pick), e = abonne ? 0 : essai(pick?.product);
  const later = aboFirst ? `<button type="button" class="link" id="alater">${tx('Plus tard')}</button>` : '';
  const cmp = `<div class="card acmpc"><table class="acmp"><thead><tr><th></th><th>${tx('Gratuit')}</th><th>${CROWN}<br>Premium</th></tr></thead><tbody>${CMP.filter(l => l[1] !== '3' || oeufPlus()).map(([t, a, b]) => `<tr><td>${tx(t)}</td><td>${a.length > 1 ? tx(a) : a}</td><td>${b.length > 1 ? tx(b) : b}</td></tr>`).join('')}</tbody></table></div>`;
  const retour = `<button id="fb" aria-label="${tx('Retour')}">‹</button>`;
  const raisons = `<ul class="card araisons">${AVANT.filter(l => l[0] !== 'oeuf' || oeufPlus()).map(([i, c, t]) => `<li><i style="background:var(--${c})">${i === 'oeuf' ? OEUF_ICO : ico(i)}</i><span><b>${tx(t)}</b>${i === 'oeuf' ? `<button type="button" class="link" id="achan">${tx('Voir les chances')}</button>` : ''}</span></li>`).join('')}</ul>`;
  view.innerHTML = `${abonne ? `<div class="row day" style="margin-bottom:4px">${retour}</div><div class="aboh">${duoArt()}<h1>${tx('Passe au Duo')}</h1></div><p style="text-align:center;margin:4px 0 10px">${tx('Premium pour toi et pour la personne de ton choix, avec un seul abonnement.')}</p>`
      : `<header class="ahero" style="--t:${(aboT0 - Date.now()) / 1000}s">${retour}<div class="ademo">${dinoSvg(dinoOf({ ...state?.dino, h: 'couronne' }), { xmas: false, cls: 'mini' })}${assiette()}</div>
      <h1 lang="en">Dinokal <em>Premium</em></h1><p>${aboFirst === 'plan' ? `<b>${tx('Ton plan est prêt !')}</b> ${tx('Prends ton repas en photo, Rex le note.')}` : aboFirst ? aboMot() : `${aboCap() ? `<b>${tx('Cap sur {w} !', { w: wt(state.profile.target).replace(/[.,]0(?=\D|$)/, '') })}</b> ` : ''}${tx('Prends ton repas en photo, Rex le note.')}`}</p></header>`}
    ${list === null ? `<p class="mut" style="text-align:center;margin:24px 0">${tx('Chargement…')}</p>`
      : !list.length ? `<p class="mut" style="margin:16px 0">${tx('Les offres ne se chargent pas. Vérifie ta connexion et réessaie.')}</p><button class="btn ghost" id="aretry">${tx('Réessayer')}</button>`
      : `<div class="aplans">${list.map(plan).join('')}</div>${quoi === 'DUO' ? `<p class="small" style="margin-top:10px;text-align:center">${tx('Tu choisis la personne parmi tes amis Dinokal. Chacun garde son suivi pour lui.')}</p>` : ''}`}
    ${abonne ? '' : raisons + aboPlan() + cmp}
    ${list?.length ? `<div class="achat"><button class="btn" id="abuy" ${aboBusy ? 'disabled' : ''}>${abonne ? tx('Passer au Duo') : quoi === 'LIFETIME' ? tx('Acheter') : e ? tx('Essayer {n} jours gratuits', { n: e }) : tx('S’abonner')}</button>
          <p>${e ? tx('{z} aujourd’hui, puis {p} après {n} jours', { z: `<b>${prixComme(0, pick.product, 0)}</b>`, p: `<b>${auMilieu(pick)}</b>`, n: e })
            : !abonne && quoi === 'MONTHLY' ? tx('{p}, sans engagement', { p: `<b>${prix(pick)}</b>` }) : !abonne && quoi === 'ANNUAL' ? tx('{p}, payé en une fois', { p: `<b>${prix(pick)}</b>` }) : `<b>${prix(pick)}</b>`}</p>${later}</div>` : later}
    <p class="mut small" style="margin-top:14px">${quoi === 'LIFETIME' ? tx('Un seul paiement, rien à renouveler. « À vie » veut dire tant que Dinokal existe.') : `${abonne ? tx('Ton abonnement actuel est remplacé, et {s} tient compte de ce que tu as déjà payé.', { s: store }) + ' ' : ''}${tx('L’abonnement se renouvelle tout seul. Tu peux l’arrêter quand tu veux dans les réglages de ton compte {s}, au plus tard 24 h avant la fin de la période en cours.', { s: store })}`}</p>${Calc.jeune(state?.profile) ? `<p class="small" style="margin-top:8px"><b>${tx('Tu as moins de 18 ans : demande l’accord d’un parent avant d’acheter.')}</b></p>` : ''}
    <div class="row" style="justify-content:center;flex-wrap:wrap;gap:4px 14px;margin-top:8px"><button class="link" id="arest">${tx('Restaurer mes achats')}</button><button class="link" data-url="cgu">${tx('Conditions d’utilisation')}</button><button class="link" data-url="vie">${tx('Confidentialité')}</button></div>`;
  $('#fb').onclick = () => { abo = false; render(); };
  if ($('#alater')) $('#alater').onclick = $('#fb').onclick;
  view.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { aboPick = b.dataset.pk; aboView(); });
  view.querySelectorAll('[data-url]').forEach(b => b.onclick = () => window.open(LEGAL[b.dataset.url], '_blank'));
  if ($('#achan')) $('#achan').onclick = oeufChances;
  if ($('#aretry')) $('#aretry').onclick = () => { aboOffre = null; aboView(); aboLoad(); };
  if ($('#abuy')) $('#abuy').onclick = () => aboBuy(pick);
  $('#arest').onclick = aboRestore;
}
async function aboBuy(pk) {
  if (aboBusy) return;
  const duo = kind(pk) === 'DUO', avant = abonne;
  if (duo && !Cloud.session()) return ask(tx('Le Duo relie deux comptes Dinokal. Crée d’abord ton compte gratuit, puis reviens ici.'), tx('Créer mon compte'), () => { abo = false; login = { step: 'email' }; render(); });
  aboBusy = true; aboView();
  try {
    // Google Play : sans l'ancien produit, la personne paierait les deux abonnements. Apple le fait tout seul (même groupe d'abonnements).
    const r = await nat('Purchases', 'purchasePackage', { aPackage: pk, ...(avant && OS === 'android' ? { storeProductChangeInfo: { oldProductIdentifier: avant.productIdentifier, replacementMode: 'WITH_TIME_PRORATION' } } : {}) });
    if (duo && aboSet(r.customerInfo)) { abo = false; tab = 'profil'; pview = 'duo'; render(); return toast(tx('Ton Duo est prêt : choisis avec qui le partager.'), 4000); }
    if (essai(pk.product)) await nat('LocalNotifications', 'requestPermissions').catch(() => {}); // pour le rappel de fin d'essai, programmé par aboSet
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Bienvenue dans Premium ! 👑'), 4000); dinoReact('dance'); }
  } catch (e) {
    if (!(e?.data?.userCancelled || e?.code === '1')) toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); // 1 : annulé par toi, rien à dire
  } finally { aboBusy = false; if (abo) aboView(); }
}
async function aboRestore() {
  try {
    const r = await nat('Purchases', 'restorePurchases');
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Achats restaurés')); }
    else toast(tx('Aucun abonnement à restaurer avec ce compte {s}.', { s: STORE() }), 4000);
  } catch { toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); }
}
/* Lignes du Profil : où en est Premium, le Duo et les mois offerts. */
function aboRow() {
  if (!ABO) return '';
  const o = offr(), fin = offertFin(), row = (id, t, s) => `<button class="frow" id="${id}"><span>${t}<small>${s}</small></span><b aria-hidden="true">›</b></button>`, d = duoInvite();
  const etat = aVie() ? tx('Actif, à vie') : abonne ? tx('Actif. Gérer mon abonnement') : d ? tx('Offert par le Duo de {n}', { n: esc(d.n || '?') }) : fin > Date.now() ? tx('Offert jusqu’au {d}', { d: dt(Calc.iso(new Date(fin))) }) : tx('Repas en photo, plan ajusté, programmes');
  const duo = duoPaye ? row('pduo', tx('Mon Duo'), o?.duo?.invite ? tx('Avec {n}', { n: esc(o.duo.n || '?') }) : tx('Choisis avec qui le partager')) : abonne && !aVie() && localStorage.getItem(DUODISPO) ? row('pduo', tx('Passer au Duo'), tx('Premium pour deux, un seul abonnement')) : '';
  const parrain = parrainOn() || o?.mois ? row('ppar', tx('Un mois offert par ami'), o?.mois ? txn(o.mois, 'Un mois en réserve : à activer', '{n} mois en réserve : à activer') : tx('Invite un ami : vous gagnez chacun un mois de Premium')) : '';
  return `<section class="card list" style="margin-top:12px">${row('pabo', 'Dinokal Premium', etat)}${duo}${parrain}</section>`;
}
function aboRowBind() {
  const aller = v => () => { pview = v; render(); };
  if ($('#pabo')) $('#pabo').onclick = () => aVie() ? toast(tx('Ton achat est à vie : rien à gérer, rien à renouveler.'), 3500) : abonne ? window.open(LEGAL.gerer, '_blank') : duoInvite() ? aller('duo')() : aboOpen();
  if ($('#pduo')) $('#pduo').onclick = duoPaye ? aller('duo') : aboOpen;
  if ($('#ppar')) $('#ppar').onclick = aller('parrain');
}

if (ABO) document.addEventListener('visibilitychange', () => { if (!document.hidden) aboRefresh().catch(() => {}); });
