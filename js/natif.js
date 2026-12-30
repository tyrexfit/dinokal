/* Dinokal dans l'appli iPhone / Android (coque Capacitor, dossier natif/). Sur le web, NATIF est faux et rien ici ne tourne.
   Pas de bundler : on parle aux extensions natives par le pont de Capacitor (Capacitor.nativePromise / addListener).
   - Pas automatiques : lus dans Santé (iPhone) ou Health Connect (Android), à la place du Raccourci du web.
   - Poids et cardio automatiques : le poids d'une balance connectée et les séances de cardio d'une montre, lus au même endroit.
   - Rappels : le soir si rien n'est noté, le matin sans pesée (au choix), un seul message de retour après quelques jours.
   - Bouton retour d'Android : revient en arrière dans l'app au lieu de la fermer. */
const SANTE = 'palier.sante', SANTE_PLUS = 'palier.santeplus', SANTE_IDS = 'palier.santeids', RAPPEL = 'palier.rappel', RAPPEL_H = 20;
const nat = (plugin, method, options = {}) => Capacitor.nativePromise(plugin, method, options);
/* Recherche de marques. Le moteur d'Open Food Facts n'accepte que les pages web (http, https) : une appli iPhone (capacitor://) est refusée.
   Sur iPhone, c'est donc l'appli elle-même qui fait la demande, pas la page. Partout ailleurs, un fetch normal. */
async function marquesJson(url, signal) {
  if (OS !== 'ios') { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(r.status); return r.json(); }
  const stop = new Promise((_, non) => signal.addEventListener('abort', () => non(signal.reason), { once: true }));
  const r = await Promise.race([nat('CapacitorHttp', 'request', { url, method: 'GET', responseType: 'json', connectTimeout: 12000, readTimeout: 12000 }), stop]);
  if (r.status !== 200) throw new Error(r.status);
  return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
}
const pasAuto = () => !!localStorage.getItem(NATIF ? SANTE : APAS);

/* ---------- Copie de secours sur le téléphone ----------
   Le téléphone peut vider la mémoire d'une page web quand il manque de place : sans compte, le suivi serait perdu.
   L'appli en garde donc une copie dans un fichier à elle (extension Secours) : écrite après chaque changement et quand on quitte
   l'appli, relue au démarrage si la mémoire est vide. Rien ne part en ligne ni dans iCloud, et « Tout effacer » l'efface aussi.
   Dans la copie : le suivi et les réglages. Jamais la connexion (on note seulement qu'il y avait un compte, pour proposer de se reconnecter),
   ni ce que le serveur renvoie de toute façon. */
const SECOURS_K = ['v1', 'gym', 'lang', 'units', 'mode', 'balade', 'noel', 'macmode', 'badges', 'tour', 'debut', 'avis', 'cible', 'bilan', 'moisvu', 'actask', 'saveask', 'aboask', 'abodepart', 'rapask', 'rappel', 'matin',
  'sante', 'santeplus', 'santeids', 'santeask', 'demande', 'invite', 'invitevu', 'mesure', 'mesurenon', 'iafait', 'progf', 'repos', 'consent', 'iaok', 'iaoffert', 'essaiia', 'vie', 'offresvu', 'defino', 'rapdefi', 'cuisine', 'flamme'].map(k => 'palier.' + k), SECOURS_C = 'palier.sync';
const secoursOk = () => NATIF && !!Capacitor.isPluginAvailable?.('Secours');
let secoursT, secoursVu = null, secoursBloque = false;
function secours() { if (secoursOk()) { clearTimeout(secoursT); secoursT = setTimeout(secoursEcrit, 1500); } }
async function secoursEcrit() {
  clearTimeout(secoursT);
  if (!secoursOk() || secoursBloque || !localStorage.getItem(KEY)) return;
  const o = {}; for (const k of SECOURS_K) { const v = localStorage.getItem(k); if (v !== null) o[k] = v; }
  if (Cloud.meta().uid) o[SECOURS_C] = JSON.stringify({ uid: Cloud.meta().uid });
  const json = JSON.stringify(o); if (json === secoursVu) return;
  secoursVu = json; await nat('Secours', 'ecrire', { json }).catch(() => { secoursVu = null; }); // raté : réessayé au prochain changement
}
/* Pas de suivi en mémoire alors qu'il y en a un dans la copie : on le remet, et la page se relance avec. Vrai si c'est fait. */
async function secoursReprend() {
  if (!secoursOk() || sessionStorage.getItem('palier.retour') === 'secours') return false; // déjà fait à l'instant : jamais deux fois de suite
  secoursBloque = true; // tant que la copie n'est pas lue (téléphone encore verrouillé…), on n'écrit rien par-dessus ; nouvel essai au retour dans l'appli
  let o; try { o = JSON.parse((await nat('Secours', 'lire'))?.json || 'null'); } catch { return false; }
  let bon = false; try { bon = !!Calc.sanitize(JSON.parse(o[KEY])); } catch { /* pas de copie, ou abîmée */ }
  if (!bon) { secoursBloque = false; return false; }
  try { for (const k of [...SECOURS_K, SECOURS_C]) if (typeof o[k] === 'string') localStorage.setItem(k, o[k]); sessionStorage.setItem('palier.retour', 'secours'); } catch { return false; }
  location.reload(); return true;
}
async function secoursEfface() { // faux si la copie est encore là
  if (!secoursOk()) return true;
  clearTimeout(secoursT); secoursVu = null;
  return nat('Secours', 'effacer').then(() => { secoursBloque = false; return true; }, () => false);
}

/* ---------- Pas depuis Santé / Health Connect ---------- */
const pasPossible = () => NATIF && !pasAuto() && !!Capacitor.isPluginAvailable?.('Health'); // proposé sur Jour tant que ce n'est pas activé
async function pasOn() { // depuis Jour, une question de Rex ou Réglages
  const ok = await santeOn().catch(() => null);
  if (ok) toast(tx('Pas automatiques activés')); else if (ok === false) toast(tx(OS === 'ios' ? 'Santé n’est pas disponible sur cet appareil.' : 'Installe Health Connect pour lire tes pas.'), 5000);
  if (tab === 'jour') renderGoals();
  return !!ok;
}
async function santeOn() { // vrai si l'accès est demandé, faux si Santé manque, null si on a refusé ; l'iPhone ne dit jamais si on a refusé : on lit, et 0 pas si non
  const a = await nat('Health', 'isAvailable').catch(() => ({}));
  if (!a.available) return false;
  const r = await nat('Health', 'requestAuthorization', { read: ['steps'], write: [] });
  if (OS === 'android' && r?.readDenied?.includes('steps')) return null;
  localStorage.setItem(SANTE, '1');
  santePull().catch(() => {});
  return true;
}
async function santePull() { // 14 derniers jours, on garde la plus grande valeur (comme les pas envoyés par le Raccourci)
  if (!NATIF || !localStorage.getItem(SANTE) || !state) return 0;
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 13);
  const r = await nat('Health', 'queryAggregated', { dataType: 'steps', startDate: start.toISOString(), endDate: new Date().toISOString(), bucket: 'day', aggregation: 'sum' });
  let n = 0;
  for (const s of r.samples || []) {
    const d = Calc.iso(new Date(s.startDate)), v = Math.round(s.value);
    if (Number.isFinite(v) && v > (state.entries[d]?.s || 0)) { state.entries[d] = { ...state.entries[d], s: v }; n++; }
  }
  if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) renderGoals();
  return n;
}
/* Poids et cardio depuis Santé / Health Connect. Ce que la personne note elle-même passe toujours en premier :
   le poids ne remplit que les jours vides, et une séance déjà notée (même cardio, même durée à 2 min près) n'est pas doublée.
   La muscu de la montre n'est pas reprise : elle doublerait les séances notées exercice par exercice dans Dinokal.
   Les calories actives ne sont pas lues : la dépense réelle vient déjà de l'évolution du poids, on compterait le sport deux fois. */
const CARDIO = { running: 'Course|Running', runningTreadmill: 'Course sur tapis|Treadmill run', walking: 'Marche|Walk', hiking: 'Marche|Walk',
  cycling: 'Vélo|Bike', bikingStationary: 'Vélo d’appartement|Stationary bike', rowing: 'Rameur|Rowing machine', rowingMachine: 'Rameur|Rowing machine',
  elliptical: 'Elliptique|Elliptical', stairClimbing: 'Escaliers|Stair climber', stairs: 'Escaliers|Stair climber', stairClimbingMachine: 'Escaliers|Stair climber',
  jumpRope: 'Corde à sauter|Jump rope', swimming: 'Natation|Swimming', swimmingPool: 'Natation|Swimming', swimmingOpenWater: 'Natation|Swimming',
  dance: 'Danse|Dance', cardioDance: 'Danse|Dance', socialDance: 'Danse|Dance', dancing: 'Danse|Dance',
  highIntensityIntervalTraining: 'HIIT|HIIT', mixedCardio: 'HIIT|HIIT' };
async function santePlusOn() {
  const a = await nat('Health', 'isAvailable').catch(() => ({}));
  if (!a.available) return false;
  await nat('Health', 'requestAuthorization', { read: ['weight', 'workouts'], write: [] });
  localStorage.setItem(SANTE_PLUS, '1');
  santePlusPull().catch(() => {});
  return true;
}
async function santePlusPull() { // 14 derniers jours
  if (!NATIF || !localStorage.getItem(SANTE_PLUS) || !state) return 0;
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 13);
  const span = { startDate: start.toISOString(), endDate: new Date().toISOString() };
  let n = 0;
  // Poids : la première pesée du jour (le matin, comme conseillé), seulement les jours où rien n'est noté
  const w = await nat('Health', 'readSamples', { dataType: 'weight', ...span, limit: 200, ascending: true }).catch(() => ({}));
  for (const x of w.samples || []) {
    const d = Calc.iso(new Date(x.startDate)), v = Math.round((x.unit === 'gram' ? x.value / 1000 : x.value) * 10) / 10;
    if (Number.isFinite(v) && v >= 35 && v <= 300 && state.entries[d]?.w == null) { state.entries[d] = { ...state.entries[d], w: v }; n++; }
  }
  // Cardio : une séance par entraînement de la montre ; une séance supprimée dans Dinokal ne revient pas
  const ids = new Set(JSON.parse(localStorage.getItem(SANTE_IDS) || '[]'));
  const r = await nat('Health', 'queryWorkouts', { ...span, limit: 100, ascending: true }).catch(() => ({}));
  for (const o of r.workouts || []) {
    const id = o.platformId || o.startDate + o.workoutType, ex = CARDIO[o.workoutType], min = Math.min(600, Math.round(o.duration / 60));
    if (!ex || ids.has(id) || !(min >= 1)) continue;
    ids.add(id);
    const name = lx(...ex.split('|')), km = o.totalDistance > 0 ? Math.min(300, Math.round(o.totalDistance / 10) / 100) : 0;
    const d = Calc.iso(new Date(o.startDate)), e = { ...state.entries[d] }, L = Calc.daySessions(e);
    if (L.length >= 10 || L.some(g => g.x.some(x => x.m === 'c' && Calc.norm(x.n) === Calc.norm(name) && Math.abs((x.s[0]?.[0] || 0) - min) <= 2))) continue;
    state.entries[d] = Calc.setSessions(e, [...L, { t: tx('Cardio'), x: [{ n: name, m: 'c', s: [[min, km]] }] }]);
    n++;
  }
  localStorage.setItem(SANTE_IDS, JSON.stringify([...ids].slice(-300)));
  if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) render(false);
  return n;
}
const santeSync = () => Promise.all([santePull(), santePlusPull()]);

/* ---------- Rappels ----------
   Soir (20 h) : les jours où rien n'est noté. Matin (8 h, au choix) : les jours sans pesée.
   Sans nouvelles de la personne : 3 jours de rappels au plus, puis un seul message gentil de Rex au 5e soir, puis plus rien.
   Tout est reprogrammé à chaque fois que l'appli passe en arrière-plan : revenir remet le compteur à zéro. */
const MATIN = 'palier.matin', MATIN_H = 8, RAPASK = 'palier.rapask', DEFI = 'palier.defi', IDS = [1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 30, 40, 50, 51];
/* Plusieurs phrases par rappel, qui tournent d'un jour à l'autre : la même tous les soirs, plus personne ne la lit. */
const SOIR_L = ['Tu as noté ta journée ? Rex t’attend 🦖', 'Deux minutes pour noter ta journée ? Rex garde le carnet ouvert 📒', 'Petit point du soir avec Rex ? Ta journée compte, même imparfaite.',
  'Rex fait les comptes de la journée… il ne manque que toi 🦖', 'Avant de te poser, un petit tour sur Dinokal ?', 'Ta courbe aime la régularité. On note la journée ?'];
const MATIN_L = ['Bonjour ! Une petite pesée à jeun avant le petit-déj ? 🦖', 'Debout ! La balance t’attend avant le café ☕', 'Pesée du matin ? Rex s’occupe de la moyenne, toi juste de monter dessus.', 'Nouveau jour, nouvelle pesée. Rex est prêt 🦖'];
/* Quand la flamme brûle depuis 3 jours ou plus (js/flamme.js) : on parle d'elle, jamais de ce qui serait perdu. */
const FEU_L = ['Ta flamme de {n} jours brûle encore. Un mot sur ta journée et elle grandit 🔥', 'Rex veille sur ta flamme de {n} jours. Il ne manque que ta journée 🔥', 'Un repas ou une pesée à noter, et ta flamme de {n} jours en gagne un de plus 🔥'];
/* Le rappel de ce soir, d'après ce qui est déjà noté aujourd'hui. Rien à dire : pas de rappel. */
function soirDuJour(e, t, pick) {
  if (!Calc.noteJour(state, t)) { const f = Calc.flamme(state, t); return f.n >= 3 ? feuSoir(f.n, t) : pick(SOIR_L, 0); } // des pas arrivés tout seuls ne font pas une journée notée
  if (!e.f?.length) return e.w != null ? tx('Ta pesée est notée, il ne manque que tes repas 🦖') : null;
  const gap = Calc.dayPlan(state, t).p - (e.p || 0);
  if (gap > 60) return pick(SOIR_L, 0); // trop loin pour un soir : on ne culpabilise pas
  if (gap >= 20) return tx('Encore {g} g de protéines pour finir la journée en beauté 💪', { g: nf(Math.round(gap / 5) * 5) });
  const b = e.w != null && Calc.badges(state, t).find(x => !x.ok && ['weigh', 'streak'].includes(x.k) && x.of - x.n === 1);
  return b ? tx('Demain matin, une pesée et tu décroches le trophée « {b} » 🏆', { b: bName(b) }) : null;
}
const feuSoir = (n, t) => { const s = FEU_L[Calc.diffDays('2026-01-01', t) % FEU_L.length]; return txn(n, s, s); };
/* Demain soir, si la personne n'est pas revenue d'ici là : la flamme tient encore si aujourd'hui est noté, ou s'il reste une bûche pour aujourd'hui. */
function soirDemain(t, pick) {
  const f = Calc.flamme(state, t); if (f.n < 3 || !f.jour && !f.b) return pick(SOIR_L, 1);
  return f.jour ? feuSoir(f.n, Calc.addDays(t, 1)) : txn(f.n, 'Rex a mis une bûche : ta flamme de {n} jours tient toujours. Une note et elle repart 🔥', 'Rex a mis une bûche : ta flamme de {n} jours tient toujours. Une note et elle repart 🔥');
}
/* Au plus un message par rappel activé et par jour, pour les 3 prochains jours. Le matin : la pesée, ou le lundi « ton bilan est prêt ».
   Le soir : le rappel adapté à ce qui manque, la fin du défi de pas le dimanche, ou le bilan le lundi si le rappel du matin est coupé.
   Sans nouvelles : un seul message de retour au 5e soir, puis plus rien. Tout est refait à chaque passage en arrière-plan. */
async function rappelPlan() {
  if (!NATIF) return;
  await nat('LocalNotifications', 'cancel', { notifications: IDS.map(id => ({ id })) }).catch(() => {});
  const soir = !!localStorage.getItem(RAPPEL), matin = !!localStorage.getItem(MATIN), duel = !!localStorage.getItem(RAPDEFI) && defiCache()?.rows.length > 1;
  if (!(soir || matin || duel) || !state || mineur) return;
  const t = today(), e = state.entries[t] || {}, list = [], now = new Date(), seed = Calc.diffDays('2026-01-01', t);
  const pick = (L, n) => tx(L[(seed + n) % L.length]);
  const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x; };
  const add = (id, when, body) => { if (body && when > now) list.push({ id, title: 'Dinokal', body, schedule: { at: when, allowWhileIdle: true }, isExactNotification: false }); };
  const bilanOk = Calc.values(state.entries, t, 'w').filter(Number.isFinite).length >= 3, bilan = tx('Ton bilan de la semaine est prêt 🦖 Viens voir ce que Rex en pense.'), moisBon = moisOk(t.slice(0, 7)), mois = tx('Ton bilan du mois est prêt 🦖 Viens voir tout ce que vous avez fait, Rex et toi.');
  let defi = null; try { defi = JSON.parse(localStorage.getItem(DEFI) || 'null'); } catch { /* rien */ }
  for (let d = 0; d < 3; d++) {
    const wd = (at(d, 12).getDay() + 6) % 7, pret = d > 0 && moisBon && at(d, 12).getDate() === 1 ? mois : d > 0 && wd === 0 && bilanOk ? bilan : ''; // wd : 0 = lundi. Le 1er, le bilan du mois passe avant celui de la semaine
    if (matin && (d > 0 || e.w == null)) add(11 + d, at(d, MATIN_H), pret || pick(MATIN_L, d));
    if (!soir) continue;
    if (wd === 6 && defi?.wk === Calc.monday(Calc.addDays(t, d))) add(1 + d, at(d, 18), defi.lead ? tx('{n} est devant toi au défi de pas. Dernier jour pour reprendre la tête 👀', { n: defi.lead }) : tx('Tu mènes le défi de pas ! Dernier jour pour garder la tête 👑'));
    else add(1 + d, at(d, RAPPEL_H), pret && !matin ? pret : d === 0 ? soirDuJour(e, t, pick) : d === 1 ? soirDemain(t, pick) : pick(SOIR_L, d));
  }
  if (duel) for (let d = 0; d < 7; d++) { // les rappels du défi : le dimanche (sauf si celui du soir en parle déjà) et le lundi midi
    const wd = (at(d, 12).getDay() + 6) % 7;
    if (wd === 6 && !(soir && d < 3 && defi?.wk === Calc.monday(Calc.addDays(t, d)))) add(50, at(d, 17), tx('Dernier jour du défi de pas ! Une petite balade avant ce soir ? 👟'));
    if (wd === 0) add(51, at(d, 12), tx('Le défi de la semaine est terminé. Viens voir le podium 🏁'));
  }
  if (soir || matin) list.push({ id: 30, title: 'Dinokal', body: tx('Rex garde ta place au chaud. Reviens quand tu veux, même une journée imparfaite compte 🦖'), schedule: { at: at(4, RAPPEL_H), allowWhileIdle: true }, isExactNotification: false });
  if (list.length) await nat('LocalNotifications', 'schedule', { notifications: list });
}
async function notifOk() {
  let p = await nat('LocalNotifications', 'checkPermissions').catch(() => ({}));
  if (p.display !== 'granted') p = await nat('LocalNotifications', 'requestPermissions').catch(() => ({}));
  return p.display === 'granted';
}
async function rappelOn(k = RAPPEL) { if (!(await notifOk())) return false; localStorage.setItem(k, '1'); await rappelPlan(); return true; }
async function rappelOff(k = RAPPEL) { localStorage.removeItem(k); await rappelPlan(); }
/* Les questions de Rex, sur Jour, une seule fois chacune et jamais deux le même jour (demandes(), dans core.js) : le rappel du soir
   une fois un premier repas noté, les pas automatiques à partir du lendemain. Demandées là plutôt que cachées dans Réglages,
   et avant la fenêtre du téléphone, pour que la personne sache pourquoi. */
const PASASK = 'palier.santeask';
function rexAsk() {
  if (!NATIF || !state || touring || abo || !localStorage.getItem(TOUR) || $('#dlg').open) return;
  if (!localStorage.getItem(RAPASK) && !localStorage.getItem(RAPPEL)) { rappelAsk(); return true; }
  if (localStorage.getItem(PASASK) || !pasPossible() || (localStorage.getItem(DEBUT) || today()) >= today()) return;
  localStorage.setItem(PASASK, '1');
  setTimeout(() => ask(tx('Je compte tes pas à ta place ? Ils arrivent tout seuls depuis ton téléphone, tu n’as plus rien à noter.'), tx('Oui, compte-les'), pasOn, tx('Non merci')), 600);
  return true;
}
function rappelAsk() {
  localStorage.setItem(RAPASK, '1');
  setTimeout(() => ask(tx('Je te fais signe à 20 h, seulement les jours où tu as oublié de noter ? Tu pourras changer ça dans Réglages.'), tx('Oui, préviens-moi'), async () => {
    if (await rappelOn()) { toast(tx('Rappel du soir activé')); dinoReact('dance'); }
    else toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000);
  }, tx('Non merci')), 600);
}

/* ---------- Avis sur le store ----------
   La fenêtre officielle d'Apple / Google, sans question maison avant (Apple interdit de trier les gens contents).
   Seulement après un bon moment : un bilan de semaine « dans le rythme », ou un nouveau trophée à partir du 3e.
   Jamais la première semaine, au plus une fois tous les 4 mois, 3 fois en tout ; le store décide ensuite s'il l'affiche. */
const AVIS = 'palier.avis', DEBUT = 'palier.debut';
if (NATIF && !localStorage.getItem(DEBUT)) localStorage.setItem(DEBUT, today());
function avisAsk() {
  if (!NATIF) return;
  try {
    const a = JSON.parse(localStorage.getItem(AVIS) || '[]'), t = today();
    if (Calc.diffDays(localStorage.getItem(DEBUT) || t, t) < 7 || a.length >= 3 || (a.length && Calc.diffDays(a.at(-1), t) < 120)) return;
    localStorage.setItem(AVIS, JSON.stringify([...a, t]));
  } catch { return; }
  setTimeout(() => nat('InAppReview', 'requestReview').catch(() => {}), 2500);
}

/* Réglages : interrupteurs propres à l'appli (appelés depuis profil.js). */
function natifReglages() {
  return `<label class="switch" style="margin-top:14px"><span><b>${tx('Poids et cardio automatiques')}</b><small>${tx(OS === 'ios' ? 'Lus dans l’app Santé : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.' : 'Lus dans Health Connect : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.')}</small></span><input type="checkbox" role="switch" id="asplus" ${localStorage.getItem(SANTE_PLUS) ? 'checked' : ''}></label><label class="switch" style="margin-top:14px"><span><b>${tx('Rappel du soir')}</b><small>${tx('À 20 h, les jours où tu n’as encore rien noté.')}</small></span><input type="checkbox" role="switch" id="rappel" ${localStorage.getItem(RAPPEL) ? 'checked' : ''}></label><label class="switch" style="margin-top:14px"><span><b>${tx('Rappel de pesée')}</b><small>${tx('À 8 h, les jours sans pesée.')}</small></span><input type="checkbox" role="switch" id="matin" ${localStorage.getItem(MATIN) ? 'checked' : ''}></label>`;
}
function natifBind() {
  const sp = $('#asplus');
  if (sp) sp.onchange = async e => {
    if (!e.target.checked) { localStorage.removeItem(SANTE_PLUS); return toast(tx('Poids et cardio automatiques arrêtés')); }
    if (await santePlusOn()) return toast(tx('Poids et cardio automatiques activés'));
    e.target.checked = false; toast(tx(OS === 'ios' ? 'Santé n’est pas disponible sur cet appareil.' : 'Installe Health Connect pour lire ton poids et tes séances.'), 5000);
  };
  const sw = (id, k, on, off) => { const r = $(id); if (r) r.onchange = async e => {
    if (!e.target.checked) { await rappelOff(k); return toast(tx(off)); }
    if (await rappelOn(k)) toast(tx(on));
    else { e.target.checked = false; toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000); }
  }; };
  sw('#rappel', RAPPEL, 'Rappel du soir activé', 'Rappel du soir arrêté');
  sw('#matin', MATIN, 'Rappel de pesée activé', 'Rappel de pesée arrêté');
}

/* ---------- Apple Watch et widgets ---------- */
/* La montre et les widgets de l'écran d'accueil reçoivent les chiffres du jour avec leurs textes déjà traduits.
   Sur iPhone, un seul envoi sert aux deux ; la montre renvoie les pesées faites à la molette. */
const montreOk = () => NATIF && OS === 'ios' && Capacitor.isPluginAvailable?.('Watch');
const widgetOk = () => NATIF && OS === 'android' && Capacitor.isPluginAvailable?.('Widget');
let montreT;
function montre() {
  if (!(montreOk() || widgetOk()) || !state?.plan) return;
  clearTimeout(montreT);
  montreT = setTimeout(() => {
    const t = today(), en = state.entries, e = en[t] || {}, pl = Calc.dayPlan(state, t), pn = Calc.dayPlan(state, Calc.addDays(t, 1));
    const wd = Object.keys(en).filter(d => d <= t && Number.isFinite(en[d].w)).sort().pop() || null, st = Calc.flamme(state, t).n;
    const data = { v: 1, d: t, lc: document.documentElement.lang || 'fr', u: imperial ? 'lb' : 'kg', k: Math.round(e.k || 0), kg: pl.kcal, p: Math.round(e.p || 0), pg: pl.p, s: e.s || 0, sg: pl.steps || 0,
      kn: pn.kcal, pn: pn.p, w: wd ? en[wd].w : null, wd, a: Calc.avg7(en, t), st: st >= 2 ? txn(st, '{n} jour', '{n} jours') : null, zt: Number.isFinite(e.z) && e.z > 0 ? hours(e.z) : null,
      L: { today: tx('Aujourd’hui'), kcal: tx('kcal restantes'), over: tx('kcal au-dessus de l’objectif'), prot: tx('Protéines'), steps: tx('Pas'), sleep: tx('Sommeil'), wt: tx('Poids'),
        weigh: tx('Pesée'), save: tx('Enregistrer le poids'), saved: tx('Poids enregistré'), edit: tx('Modifier le poids'), avg: tx('Moyenne 7 jours'),
        rest: tx('Temps de repos'), go: tx('Série suivante !'), stop: tx('Stop'), restDone: tx('Repos terminé, place à la série suivante 💪') } };
    nat(montreOk() ? 'Watch' : 'Widget', 'update', { json: JSON.stringify(data) }).catch(() => {});
  }, 600);
}
/* « Tout effacer » : les widgets et la montre oublient aussi les chiffres du jour. */
function montreVide() { clearTimeout(montreT); if (montreOk() || widgetOk()) nat(montreOk() ? 'Watch' : 'Widget', 'update', { json: '' }).catch(() => {}); }
async function montrePull() { // pesées faites sur la montre, gardées par l'iPhone jusqu'ici
  if (!montreOk() || !state) return;
  const r = await nat('Watch', 'pending').catch(() => ({})), ids = [], t = today();
  let n = 0;
  for (const x of r.items || []) {
    ids.push(String(x.id));
    const v = Math.round(+x.w * 100) / 100;
    if (Calc.isDate(x.d) && x.d <= t && v >= 35 && v <= 300) { state.entries[x.d] = { ...state.entries[x.d], w: v }; n++; }
  }
  if (n && save()) {
    if (tab === 'jour' && !document.activeElement?.matches('input')) render(false);
    toast(tx('Pesée de ta montre enregistrée'));
  }
  if (ids.length) nat('Watch', 'ack', { ids }).catch(() => {});
  montre();
}

/* ---------- L'âge, là où la loi l'exige (Texas, Brésil, Californie…) ----------
   L'appli est réservée aux 18 ans et plus, et le questionnaire le demande partout. Dans quelques endroits, la loi veut en plus que l'appli
   interroge Apple ou Google : c'est le téléphone qui dit si on est concerné (extension Age). Ailleurs, comme en France, rien n'est demandé.
   Gardé sur ce téléphone seulement : « ok » (18 ans ou plus, plus jamais demandé), « non » (moins de 18 ans, l'appli reste fermée) ou le jour
   d'une demande sans réponse (pas redemandé avant le lendemain). La tranche d'âge elle-même n'est ni gardée, ni envoyée, ni utilisée ailleurs. */
const AGE = 'palier.age';
let mineur = NATIF && localStorage.getItem(AGE) === 'non', ageRetour = false;
const ageDit = r => !r?.demande ? 'libre' : r.bas >= 18 ? 'adulte' : Number.isFinite(r.haut) && r.haut <= 18 ? 'mineur' : r.magasin ? 'magasin' : 'inconnu';
async function ageVerif(force = false) {
  if (!NATIF || (!force && [today(), 'ok', 'non'].includes(localStorage.getItem(AGE)))) return;
  const d = ageDit(await nat('Age', 'verifie', { force })), avant = mineur;
  if (d === 'libre') return d;
  mineur = d === 'mineur' || (mineur && d !== 'adulte'); // refus ou pas de réponse : la question d'âge du questionnaire suffit, mais n'ouvre pas une appli déjà fermée
  try { localStorage.setItem(AGE, d === 'adulte' ? 'ok' : mineur ? 'non' : today()); } catch { /* stockage plein : redemandé la prochaine fois */ }
  if (mineur !== avant) { if (mineur) await rappelPlan().catch(() => {}); location.reload(); } // l'appli repart de zéro, fermée ou ouverte ; le suivi n'est pas touché
  else if (d === 'magasin' && !force && !$('#dlg').open) ask(tx('Dans ta région, la loi demande à Google de vérifier ton âge. Ça se fait dans le Play Store.'), tx('Ouvrir le Play Store'), () => { ageRetour = true; open('https://play.google.com/store/apps/details?id=com.dinokal.app'); }, tx('Plus tard'));
  return d;
}
function ageView() {
  const m = OS === 'ios' ? 'Apple' : 'Google', p = (t, c = '') => `<p${c && ` class="${c}"`} style="margin-top:12px">${t}</p>`;
  view.innerHTML = `<div class="hello">${dinoSvg({ ...myDino(), m: '' }, { cls: 'hi', xmas: false })}<h1>${tx('Dinokal est faite pour les adultes')}</h1>
    ${p(tx('D’après ton compte {m}, tu as moins de 18 ans. Les calculs de Dinokal sont prévus pour un corps adulte : pendant la croissance, ils ne te conviendraient pas.', { m }))}
    ${p(tx('Une question sur ton poids ou ton alimentation ? Parles-en à un adulte de confiance ou à un médecin.'))}${state ? p(tx('Ton suivi n’est pas effacé : il reste sur ce téléphone.')) : ''}
    ${p(tx('C’est une erreur ? Corrige ta date de naissance dans ton compte {m}, puis vérifie à nouveau.', { m }), 'mut small')}
    <button class="btn" id="agev" style="margin-top:20px">${tx('Vérifier à nouveau')}</button><p>${infoLink()}</p></div>`;
  bindInfo();
  $('#agev').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; const d = await ageVerif(true).catch(() => null); b.disabled = false;
    if (d !== 'adulte') toast(d === 'mineur' ? tx('Ton compte {m} indique toujours moins de 18 ans.', { m }) : tx('Impossible pour l’instant. Réessaie.'), 3500);
  };
}

if (NATIF) {
  document.documentElement.classList.add('natif', 'natif-' + OS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { secoursEcrit(); rappelPlan().catch(() => {}); } // on vient de noter quelque chose : ce soir, pas de rappel inutile
    else { if (!state && secoursBloque) secoursReprend(); santeSync().catch(() => {}); montrePull().catch(() => {}); if (ageRetour) { ageRetour = false; ageVerif(true).catch(() => {}); } }
  });
  if (montreOk()) { Capacitor.addListener('Watch', 'weigh', () => montrePull().catch(() => {})); setTimeout(() => montrePull().catch(() => {}), 1500); }
  else setTimeout(montre, 1500); // Android : les widgets ont les chiffres dès l'ouverture
  Capacitor.addListener('App', 'appUrlOpen', e => { lienRecu(e?.url); }); // lien d'invitation touché : l'appli s'ouvre dessus (dinokal.com/i/… ou dinokal://i/…)
  if (OS === 'android') nat('App', 'getLaunchUrl').then(r => { // Android, appli fermée : le lien est dans l'ouverture elle-même
    if (!r?.url || sessionStorage.getItem('palier.lienlu') === r.url) return; sessionStorage.setItem('palier.lienlu', r.url); lienRecu(r.url); // déjà lu : la page a juste été rechargée (changement de langue)
  }).catch(() => {});
  Capacitor.addListener('App', 'backButton', () => { // Android
    if (oeufPont) return $('#oeuf').contentWindow.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); // un œuf ouvert : retour ferme la collection, puis l'œuf
    if ($('#dlg').open) return $('#dlg').close();
    const fiche = [...document.querySelectorAll('dialog.sheet[open], dialog.missions[open]')].at(-1); if (fiche) return fiche.dispatchEvent(new Event('cancel', { cancelable: true })); // une fiche qui monte du bas : retour la ferme
    if ($('#fete')) return $('#fete').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); // une fête ouverte : retour la ferme
    if (fleche()) return fleche().click();
    if (tab !== 'jour') return $('#tabs [data-tab="jour"]').click();
    nat('App', 'exitApp').catch(() => {});
  });
  if (OS === 'ios') glisse();
}
/* La flèche ‹ de l'écran ouvert, s'il y en a une. #back : le questionnaire (étape d'avant, sans perdre ses réponses). */
const fleche = () => view.querySelector(`#pb, #fb, #back, [aria-label="${tx('Retour')}"]`);
/* iPhone : glisser le doigt depuis le bord gauche revient en arrière, comme dans les autres applis. Rien ne se passe sur un écran sans flèche ‹,
   sous une question ou une fiche ouverte, ni sur une bande qui défile de côté. */
function glisse() {
  let x0 = null, y0 = 0;
  const bande = e => { for (; e && e !== document.body; e = e.parentElement) if (e.scrollLeft > 0) return true; return false; };
  document.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = e.touches.length === 1 && t.clientX < 24 && !document.querySelector('dialog[open], #fete, #tour') && !bande(e.target) ? t.clientX : null; y0 = t.clientY; }, { passive: true });
  document.addEventListener('touchend', e => { const t = e.changedTouches[0], ok = x0 !== null && t.clientX - x0 > 70 && Math.abs(t.clientY - y0) < 50; x0 = null; if (ok) fleche()?.click(); }, { passive: true });
}
