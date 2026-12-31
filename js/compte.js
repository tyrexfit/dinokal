/* ---------- Compte et sauvegarde en ligne ---------- */
const sync = { st: 'busy', at: null }; let syncing = null, again = false, syncT;
const SYNC_TXT = {
  ok: () => sync.at ? tx('À jour, à {h}', { h: sync.at.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }) }) : tx('À jour'),
  busy: () => tx('Envoi en cours…'), off: () => tx('Pas de réseau : tes données attendent sur ce téléphone.'),
  out: () => tx('Session expirée : reconnecte-toi.'), err: () => tx('Problème passager, nouvel essai bientôt.')
};
function syncShow(st) { sync.st = st; if (st === 'ok') { sync.at = new Date(); rates = 0; } const el = $('#syncst'); if (el) el.textContent = SYNC_TXT[st](); return st; }
function queueSync(ms = 1500) { clearTimeout(syncT); syncT = setTimeout(runSync, ms); }
let rates = 0; // essais ratés d'affilée : on attend 30 s, puis 1 min, 2 min… et 10 min au plus, pour ne pas en rajouter quand le serveur souffre
const plusTard = () => queueSync(Math.min(30e3 * 2 ** rates++, 6e5));
function adopt(s) { // données venues du compte : pas de nouvel envoi
  state = s; try { localStorage.setItem(KEY, JSON.stringify(s)); secours(); } catch { /* plein */ }
  if (!draft && !login && !food && document.activeElement?.tagName !== 'INPUT') render(false);
}
function runSync() {
  if (syncing) { again = true; return syncing; }
  return syncing = doSync().then(() => pullSteps().catch(() => {})).then(() => pushStats().catch(() => {})).finally(() => { syncing = null; if (again) { again = false; queueSync(300); } });
}
async function doSync() {
  const s = Cloud.session(); if (!s) return;
  // base : les derniers jours tels qu'ils sont en ligne. Si un autre appareil note le même jour, Calc.merge sait ainsi qui a ajouté ou retiré quoi.
  const base = e => Calc.baseJours(e, today()), copie = x => JSON.parse(JSON.stringify(x)); // copie : la personne peut noter quelque chose pendant l'envoi
  const done = (rev, mark, envoi) => { const cur = Cloud.meta().dirty; Cloud.setMeta({ uid: s.uid, rev, dirty: cur && cur !== mark ? cur : 0, base: base(envoi.entries) }); return syncShow('ok'); };
  syncShow('busy');
  try {
    for (let i = 0; i < 3; i++) {
      const m = Cloud.meta();
      if (state && m.uid === s.uid && m.rev && await Cloud.rev() === m.rev) { // rien de neuf en ligne : inutile de tout relire
        if (!m.dirty) return syncShow('ok');
        const envoi = copie(state); if (await Cloud.update(envoi, m.rev)) return done(m.rev + 1, m.dirty, envoi); continue;
      }
      const r = await Cloud.pull();
      if (!state) { const rem = r && Calc.sanitize(r.data); if (rem) { adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0, base: base(rem.entries) }); } return syncShow('ok'); }
      if (!r) { const envoi = copie(state); if (await Cloud.insert(envoi)) return done(1, m.dirty, envoi); continue; }
      if (m.uid === s.uid && r.rev === m.rev) {
        if (!m.dirty) return syncShow('ok');
        const envoi = copie(state); if (await Cloud.update(envoi, r.rev)) return done(r.rev + 1, m.dirty, envoi); continue;
      }
      const rem = Calc.sanitize(r.data); // la copie en ligne a changé sur un autre appareil
      if (!rem || m.dirty) {
        const next = rem ? Calc.merge(state, rem, m.uid === s.uid ? m.base : null) : state;
        if (rem) { adopt(next); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: m.dirty, base: base(rem.entries) }); } // ce téléphone part maintenant de la copie en ligne
        const envoi = copie(next); if (await Cloud.update(envoi, r.rev)) return done(r.rev + 1, m.dirty, envoi); continue;
      }
      adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0, base: base(rem.entries) }); return syncShow('ok');
    }
    syncShow('err'); plusTard();
  } catch (e) {
    syncShow(e.kind === 'offline' ? 'off' : e.kind === 'signedout' ? 'out' : 'err');
    if (e.kind === 'signedout' && tab === 'profil' && state && !draft && !login && !food) render(false);
    else if (e.kind !== 'offline' && e.kind !== 'signedout') plusTard();
  }
}
function account() {
  const s = Cloud.session();
  if (s) return `<h2>${tx('Ton compte')}</h2><section class="card"><dl><dt>${tx('E-mail')}</dt><dd class="small mail">${esc(s.email || '')}</dd><dt>${tx('Sauvegarde')}</dt><dd id="syncst" class="small">${SYNC_TXT[sync.st]()}</dd></dl>${emailCache(s) ? `<p class="small mut" style="margin-top:12px">${tx('Ton e-mail est caché par Apple. Pour retrouver ton compte sur un Android, ajoute ton adresse.')}</p><button class="link" id="lmail">${tx('Ajouter mon e-mail')}</button>` : ''}</section>
    <button class="btn ghost" id="lout" style="margin-top:12px">${tx('Me déconnecter')}</button><button class="btn link danger" id="ldel" style="background:none">${tx('Supprimer mon compte')}</button>`;
  const was = Cloud.meta().uid;
  return `<h2>${tx('Sauvegarde automatique')}</h2><section class="card"><p>${was ? tx('Ta session a expiré. Reconnecte-toi pour reprendre la sauvegarde : rien n’est perdu.') : tx('Crée un compte gratuit : tes données seront copiées en ligne, et tu les retrouveras si tu changes de téléphone.')}</p><button class="btn" id="lin" style="margin-top:12px">${was ? tx('Me reconnecter') : tx('Créer mon compte')}</button></section>`;
}
function bindAccount() {
  if ($('#lin')) $('#lin').onclick = () => { login = { step: 'email' }; render(); };
  if ($('#lout')) $('#lout').onclick = () => ask(tx('Te déconnecter ? Tes données restent sur ce téléphone, mais elles ne seront plus sauvegardées en ligne.'), tx('Me déconnecter'), async () => { await runSync(); Cloud.signOut(); render(false); toast(tx('Déconnecté')); });
  if ($('#lmail')) $('#lmail').onclick = () => { login = { step: 'ajout' }; render(); };
  if ($('#ldel')) $('#ldel').onclick = () => {
    const lien = !!Cloud.session()?.apple, feuille = lien && OS === 'ios' && connexionOk();
    const efface = async coupe => { // coupe : le lien avec Apple est coupé (ou il n'y en a pas)
      try { await Cloud.deleteAccount(); toast(coupe ? tx('Compte supprimé. Tes données restent sur ce téléphone.') : tx('Compte supprimé. Pour couper aussi le lien avec Apple : Réglages de l’iPhone, ton nom, Connexion avec Apple.'), coupe ? 3500 : 8000); }
      catch (e) { toast(e.kind === 'offline' ? tx('Pas de connexion internet.') : tx('Suppression impossible pour l’instant. Réessaie plus tard.'), 3500); }
      render(false);
    };
    const confirme = () => ask(tx('Supprimer ton compte et ta copie en ligne ? Tes données restent sur ce téléphone. C’est définitif.') + (feuille ? ' ' + tx('Apple va te demander de confirmer, pour couper aussi le lien avec ton compte Apple.') : ''), tx('Supprimer'), async () => {
      if (!feuille) return efface(!lien);
      const r = await nat('Connexion', 'apple').catch(() => null);
      if (r?.annule) return setTimeout(() => ask(tx('Supprimer quand même ? Le lien avec Apple restera : tu pourras l’enlever dans les réglages de ton iPhone.'), tx('Supprimer'), () => efface(false)));
      efface(!!r?.code && await Cloud.coupeApple(r.code).then(() => true, () => false)); // une panne chez Apple n'empêche jamais de supprimer
    });
    // Un abonnement continue d'être facturé même sans compte : Apple demande de le dire et de proposer de l'annuler avant (règle 5.1.1(v))
    if (abonne && !aVie()) ask(tx('Ton abonnement Premium ne s’arrête pas avec ton compte : {s} continuera de te le facturer. Si tu n’en veux plus, annule-le d’abord.', { s: STORE() }), tx('Gérer mon abonnement'), () => window.open(LEGAL.gerer, '_blank'), tx('Supprimer quand même'), confirme);
    else confirme();
  };
  if (Cloud.session() && sync.st !== 'busy') queueSync(0);
}

/* ---------- Continuer avec Apple ou Google (dans l'appli) ----------
   Un bouton n'apparaît que si la connexion est ouverte dans Supabase (Authentication → Providers) : on peut donc le retirer sans mettre l'appli à jour.
   Sur iPhone, jamais Google sans Apple (règle 4.8 de l'App Store). Sur Android, Google seulement.
   GOOGLE_ID : identifiants publics créés dans Google Cloud. iPhone : client « iOS ». Android : client « Web » (c'est lui que Google demande).
   Vides : pas de bouton Google. Les mêmes identifiants vont dans Supabase, dans la liste « Client IDs » de Google. */
const GOOGLE_ID = { ios: '407993985068-4qpr5c6ogpe9cr0si5hpji6ko97mkjdg.apps.googleusercontent.com', android: '407993985068-0jv7uq275un6p78unk9kgigvpu2fdubl.apps.googleusercontent.com' };
const connexionOk = () => NATIF && !!Capacitor.isPluginAvailable?.('Connexion');
let boutons = [];
async function connexions() {
  if (!connexionOk()) return boutons = [];
  const x = await Cloud.reglages().catch(() => null); if (!x) return boutons;
  const g = x.google && GOOGLE_ID[OS] ? ['google'] : [];
  return boutons = OS === 'ios' ? (x.apple ? ['apple', ...g] : []) : g;
}
const emailCache = s => /@privaterelay\.appleid\.com$/i.test(s?.email || '');
const LOGOS = {
  apple: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>',
  google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>'
};
/* Une fois connecté, par code, Apple ou Google : on fusionne avec la copie en ligne. */
async function entre() {
  login = null;
  Cloud.setMeta({ uid: Cloud.session().uid, dirty: state ? Date.now() : 0 }); // tout est fusionné, rien n'est écrasé
  const had = !!state;
  await runSync();
  if (!state && siteFerme() && sync.st === 'ok') { Cloud.signOut(); render(); return toast(tx('Pas encore de suivi sur ce compte.'), 3500); } // site fermé : on ne commence pas ici
  if (!had && state) { draft = null; step = 0; tab = 'jour'; day = today(); if (invite()) { tab = 'profil'; fview = true; } }
  render(); if (!(had && fview && invite())) toast(!had && state ? tx('Données récupérées') : had ? tx('Sauvegarde automatique activée') : tx('Connecté. Remplis ton profil, il sera sauvegardé.'), 3500);
}
/* E-mail caché par Apple : ajouter sa vraie adresse. Supabase peut demander un code à la nouvelle adresse, puis un autre à l'ancienne. */
function emailView() {
  const L = login, code = L.step === 'ajoutcode', ou = L.ancien ? Cloud.session()?.email : L.email;
  const why = e => e.kind === 'offline' ? tx('Pas de connexion internet. Réessaie quand tu as du réseau.') : e.kind === 'rate' ? tx('Trop de demandes d’affilée. Attends une minute et réessaie.') : null;
  view.innerHTML = `<div class="row day" style="margin-bottom:16px"><button id="lb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${code ? tx('Entre ton code') : tx('Ajouter mon e-mail')}</h1></div>
    <p>${code ? (L.ancien ? tx('Par sécurité, il faut aussi confirmer ton ancienne adresse.') + ' ' : '') + tx('Un code à 6 chiffres a été envoyé à {m}. Il peut mettre une minute à arriver : regarde aussi dans les spams.', { m: `<b>${esc(ou)}</b>` }) : tx('Entre l’adresse où tu veux recevoir tes codes de connexion.')}</p>
    <form novalidate class="card" style="margin-top:16px"><label for="li" class="small mut">${code ? tx('Code reçu par e-mail') : tx('Ton e-mail')}</label>
      <div class="field mail${code ? ' code' : ''}">${code ? '<input id="li" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456">' : `<input id="li" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="${tx('toi@exemple.fr')}">`}</div>
      <p class="err" id="lerr" role="alert"></p><button class="btn" style="margin-top:12px">${code ? tx('Valider') : tx('Recevoir un code')}</button></form>`;
  const inp = $('#li'), btn = view.querySelector('form .btn'), err = m => { $('#lerr').textContent = m; btn.disabled = false; };
  inp.focus(); inp.oninput = () => { $('#lerr').textContent = ''; }; $('#lb').onclick = () => { login = null; render(); };
  view.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const v = inp.value.trim().toLowerCase(), c = v.replace(/\D/g, '');
    if (!code && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return err(tx('Cette adresse e-mail n’a pas l’air valide.'));
    if (code && c.length < 6) return err(tx('Entre les chiffres reçus par e-mail.'));
    btn.disabled = true;
    try {
      if (!code) { await Cloud.emailChange(v); if (login === L) { login = { step: 'ajoutcode', email: v }; render(); } return; }
      const fini = await Cloud.emailConfirme(ou, c); if (login !== L) return;
      login = fini || L.ancien ? null : { ...L, ancien: true }; render(); if (!login) toast(tx('E-mail ajouté'));
    } catch (x) { if (login === L) err(why(x) || (code ? tx('Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.') : x.why === 'email_exists' ? tx('Cette adresse a déjà un compte Dinokal.') : tx('L’envoi a échoué. Vérifie ton adresse et réessaie.'))); }
  };
}
function loginView() {
  if (login.step.startsWith('ajout')) return emailView();
  const L = login, code = L.step === 'code', B = code ? [] : boutons;
  const err = m => { $('#lerr').textContent = m; };
  // Trop de codes demandés : par cette personne à l'instant, ou par tout le monde (limite d'e-mails). Dans ce cas, l'appli continue sans compte.
  const why = e => e.kind === 'offline' ? tx('Pas de connexion internet. Réessaie quand tu as du réseau.') : e.kind !== 'rate' ? null : L.sent && Date.now() - L.sent < 90e3 ? tx('Trop de demandes d’affilée. Attends une minute et réessaie.') : tx('Beaucoup de demandes en ce moment. Réessaie dans quelques minutes : en attendant, tout marche sans compte sur ce téléphone.');
  const accord = code || localStorage.getItem(CONSENT) ? '' : `<label class="check" style="margin-top:12px"><input type="checkbox" id="lok"><span>${tx('J’accepte que mes données, dont mon poids, mes mesures et mes repas, soient gardées en ligne pour ma sauvegarde.')} ${infoLink(tx('En savoir plus'))}</span></label>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:16px"><button id="lb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${code ? tx('Entre ton code') : L.ask ? tx('Sauvegarde tes progrès') : tx('Connexion ou inscription')}</h1></div>
    ${code ? `<p>${tx('Un code à 6 chiffres a été envoyé à {m}. Il peut mettre une minute à arriver : regarde aussi dans les spams.', { m: `<b>${esc(L.email)}</b>` })}</p>`
      : B.length ? `<p>${tx('Crée ton compte ou connecte-toi : tes progrès sont sauvegardés en ligne, et tu les retrouves même si tu changes de téléphone.')}</p>`
      : `<p>${tx('Crée ton compte ou connecte-toi avec ton e-mail : tu reçois un code, sans mot de passe. Tes progrès sont sauvegardés en ligne, et tu les retrouves même si tu changes de téléphone.')}</p>`}
    ${B.length ? `<section class="card conn" style="margin-top:16px">${accord}${B.map(b => `<button type="button" class="btn ${b}" data-c="${b}">${LOGOS[b]}<span>${b === 'apple' ? tx('Continuer avec Apple') : tx('Continuer avec Google')}</span></button>`).join('')}<p class="err" id="berr" role="alert"></p></section><p class="ou small mut">${tx('ou avec ton e-mail')}</p>` : ''}
    <form novalidate class="card" style="margin-top:16px"><label for="li" class="small mut">${code ? tx('Code reçu par e-mail') : tx('Ton e-mail')}</label>
      <div class="field mail${code ? ' code' : ''}">${code ? '<input id="li" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456">'
        : `<input id="li" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="${tx('toi@exemple.fr')}" value="${esc(L.email || '')}">`}</div>
      ${B.length ? '' : accord}
      <p class="err" id="lerr" role="alert"></p><button class="btn" style="margin-top:12px">${code ? tx('Valider') : tx('Recevoir un code')}</button></form>
    ${!code && L.ask ? `<button class="btn ghost" id="llater" style="margin-top:12px">${tx('Plus tard')}</button>` : ''}
    ${code ? `<button class="btn link" id="lr" style="background:none">${tx('Renvoyer le code')}</button><button class="btn link" id="lm" style="background:none">${tx('Changer d’e-mail')}</button>`
      : `<p class="mut small" style="margin-top:16px">${tx('Tes données sont stockées dans l’Union européenne, chez Supabase. Les autres personnes qui utilisent Dinokal ne peuvent pas les voir, mais l’administrateur de l’app pourrait techniquement y accéder. Tu peux supprimer ton compte à tout moment, dans Profil.')}</p>`}`;
  const inp = $('#li'), btn = view.querySelector('form .btn');
  if (!B.length) inp.focus(); // le clavier cacherait les boutons Apple et Google
  if (!code && !B.length) connexions().then(b => { if (b.length && login === L && !inp.value) render(); }); // pas encore su au démarrage (réseau)
  const berr = m => { if ($('#berr')) $('#berr').textContent = m; };
  inp.oninput = () => err(''); bindInfo(); if ($('#lok')) $('#lok').onchange = () => { err(''); berr(''); };
  const garde = () => { if ($('#lok')) try { localStorage.setItem(CONSENT, today()); } catch { /* stockage plein */ } };
  const tous = off => view.querySelectorAll('.conn .btn,form .btn').forEach(b => { b.disabled = off; });
  view.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => {
    err(''); berr('');
    if ($('#lok') && !$('#lok').checked) return berr(tx('Coche la case pour accepter la sauvegarde en ligne.'));
    tous(true); const qui = b.dataset.c;
    try {
      const r = await nat('Connexion', qui, qui === 'google' ? { client: GOOGLE_ID[OS] } : {});
      if (r?.annule) return tous(false); // la personne a fermé la fenêtre
      garde(); await Cloud.entrer(qui, r, lang);
    } catch (e) { tous(false); return berr(why(e) || tx('La connexion a échoué. Réessaie, ou utilise ton e-mail.')); }
    entre();
  });
  $('#lb').onclick = () => { login = code ? { ...L, step: 'email' } : null; render(); };
  if ($('#llater')) $('#llater').onclick = () => { login = null; render(); toast(tx('Tu pourras le faire dans Profil → Compte et sauvegarde.'), 3500); };
  const send = async email => {
    btn.disabled = true;
    try { await Cloud.sendCode(email, lang); login = { step: 'code', email, sent: Date.now() }; render(); toast(tx('Code envoyé')); }
    catch (e) { btn.disabled = false; err(why(e) || tx('L’envoi a échoué. Vérifie ton adresse et réessaie.')); }
  };
  view.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (!code) {
      const email = inp.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err(tx('Cette adresse e-mail n’a pas l’air valide.'));
      if ($('#lok') && !$('#lok').checked) return err(tx('Coche la case pour accepter la sauvegarde en ligne.'));
      garde();
      return send(email);
    }
    const c = inp.value.replace(/\D/g, '');
    if (c.length < 6) return err(tx('Entre les chiffres reçus par e-mail.'));
    btn.disabled = true;
    try { await Cloud.verify(L.email, c); }
    catch (x) { btn.disabled = false; return err(why(x) || tx('Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.')); }
    entre();
  };
  if (code) {
    $('#lm').onclick = () => { login = { step: 'email', email: L.email }; render(); };
    $('#lr').onclick = () => { const w = Math.ceil((L.sent + 60e3 - Date.now()) / 1000); if (w > 0) return err(tx('Attends encore {w} s avant de redemander un code.', { w })); send(L.email); };
  }
}

/* Partage le fichier sur téléphone, le télécharge sinon. Faux si annulé ou en échec.
   Dans l'appli : la feuille de partage du téléphone, par notre extension (une page web n'y a pas toujours droit, surtout sur Android). */
const partageOk = () => NATIF && !!Capacitor.isPluginAvailable?.('Partage');
async function giveFile(file) {
  if (partageOk()) {
    try {
      const u8 = new Uint8Array(await file.arrayBuffer()); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
      return (await nat('Partage', 'fichier', { name: file.name, type: file.type, data: btoa(s) })).ok !== false;
    } catch { toast(tx('Le partage a échoué, réessaie.')); return false; }
  }
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast(tx('Le partage a échoué, réessaie.')); return false; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }
  return true;
}
/* Partage un message (lien d'invitation) ; le copie si le téléphone ne sait pas partager. */
async function giveText(text) {
  if (partageOk()) return void await nat('Partage', 'texte', { text });
  if (navigator.share) return void await navigator.share({ title: 'Dinokal', text });
  await navigator.clipboard.writeText(text); toast(tx('C’est copié : colle-le dans un message.'));
}
async function backup() {
  const data = { ...state, backupAt: today() }, name = `dinokal-${today()}.json`;
  if (!await giveFile(new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' }))) return;
  state.backupAt = today(); if (save()) { toast(tx('Sauvegarde créée')); if (tab === 'profil') render(false); }
}
function restore() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    let s = null; try { s = Calc.sanitize(JSON.parse(await i.files[0].text())); } catch { /* fichier illisible */ }
    if (!s) return toast(tx('Ce fichier n’est pas une sauvegarde Dinokal.'), 4000);
    const go = () => { const old = state; state = s; if (save()) { draft = null; step = 0; tab = 'jour'; day = today(); render(); toast(tx('Données restaurées')); } else state = old; };
    state ? ask(tx('Remplacer les données de ce téléphone par celles de la sauvegarde ?'), tx('Remplacer'), go) : go();
  };
  i.click();
}

/* ---------- Vie privée et infos ---------- */
const CONTACT = 'contact@dinokal.com', CONSENT = 'palier.consent';
// k : 'calcul' ouvre « Comment c'est calculé » (js/bilan.js) au lieu de la page générale ; infoDe : d'où on vient, pour le retour
const infoLink = (t = tx('Vie privée et infos'), k = '') => `<button type="button" class="link small infol" data-info="${k}" style="padding:0">${t}</button>`;
let infoDe = false;
const bindInfo = () => view.querySelectorAll('.infol').forEach(b => b.onclick = e => { e.preventDefault(); infoDe = info; info = b.dataset.info || true; render(); });
/* Écrire à Dinokal : un e-mail prérempli avec la version, le téléphone et la dernière erreur. Tout est montré avant, rien du suivi n'y est.
   La vraie version du téléphone et son modèle viennent de l'appli elle-même (greffon Partage), et seulement quand on ouvre cette page :
   le navigateur répond « Android 10 » ou « iOS 18 » sur tous les téléphones récents. */
let telInfo = null;
function appareil() { // « iOS 27.3, iPhone18,3 », « Android 17, Pixel 10 », « web · iPhone · Safari 27 »
  if (NATIF) return [{ ios: 'iOS', android: 'Android' }[OS], telInfo?.version].filter(Boolean).join(' ') + (telInfo?.modele ? ', ' + telInfo.modele : '');
  const u = navigator.userAgent, n = [['Edg(?:A|iOS)?', 'Edge'], ['OPR', 'Opera'], ['SamsungBrowser', 'Samsung Internet'], ['Firefox|FxiOS', 'Firefox'], ['Chrome|CriOS', 'Chrome'], ['Version', 'Safari']].map(([k, l]) => [l, new RegExp(`(?:${k})/(\\d+)`).exec(u)?.[1]]).find(x => x[1]);
  return ['web', ['iPhone', 'iPad', 'Android', 'Windows', 'Mac', 'Linux'].find(x => u.includes(x)), n?.join(' ')].filter(Boolean).join(' · ');
}
function ecrireView() {
  if (NATIF && !telInfo) { telInfo = {}; nat('Partage', 'telephone').then(t => { telInfo = t || {}; if (info === 'ecrire') render(false); }).catch(() => { /* on fait sans */ }); }
  const L = [`Dinokal ${VERSION} · ${appareil()} · ${lang}`, ...(panne ? [tx('Dernière erreur : {e}', { e: panne })] : [])];
  view.innerHTML = `${subHead(tx('Écrire à Dinokal'), 'ib')}<p>${tx('Raconte ce qui ne va pas, pose ta question ou donne ton idée, par e-mail.')}</p>
    <a class="btn" id="mel" style="margin:16px 0 24px" href="mailto:${CONTACT}?subject=${encodeURIComponent('Dinokal ' + VERSION)}&body=${encodeURIComponent('\r\n\r\n\r\n—\r\n' + L.join('\r\n'))}">${tx('Écrire un e-mail')}</a>
    <p class="mut small">${tx('Ceci s’ajoute à la fin de ton message, pour trouver le problème plus vite :')}</p><section class="card" style="margin:8px 0">${L.map(l => `<p class="small" style="overflow-wrap:anywhere">${esc(l)}</p>`).join('')}</section>
    <p class="mut small">${tx('Rien d’autre n’est joint : ni ton poids, ni tes repas. Tu peux effacer ces lignes avant d’envoyer.')}</p>
    <p class="mut small" style="margin-top:16px">${tx('Si rien ne s’ouvre, écris à {c}.', { c: `<b style="user-select:all;-webkit-user-select:all">${CONTACT}</b>` })}</p>`;
  $('#ib').onclick = () => { info = false; render(); };
}
function infoView() {
  if (info === 'calcul') return calculView();
  if (info === 'ecrire') return ecrireView();
  // Chaque paragraphe passe par tx() ; {c} = lien de contact. En anglais, la base citée est USDA FoodData Central.
  const sec = (t, ps) => `<h2>${tx(t)}</h2><section class="card info">${ps.map(x => `<p>${tx(x, { c: `<a href="mailto:${CONTACT}">${CONTACT}</a>`, m: OS === 'ios' ? 'Apple' : 'Google' })}</p>`).join('')}</section>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:12px"><button id="ib" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Vie privée et infos')}</h1></div>
    ${sec('Ce que Dinokal garde', ['<b>Sans compte, ton suivi reste sur ton téléphone</b> : profil, pesées, mesures, repas, séances. Il n’est envoyé nulle part.',
      '<b>Avec un compte</b>, une copie de tes données est gardée en ligne chez Supabase, sur des serveurs en Suède (Union européenne), pour la sauvegarde et pour les retrouver sur un autre téléphone. Ton e-mail sert seulement à t’envoyer le code de connexion, par Brevo, un service français.',
      ...(boutons.length ? [OS === 'ios' ? '<b>Continuer avec Apple ou Google</b> : Dinokal reçoit ton e-mail et un identifiant de compte. Apple ou Google sait que tu utilises Dinokal, mais ne reçoit rien de ton suivi.' : '<b>Continuer avec Google</b> : Dinokal reçoit ton e-mail, ton nom et le lien de ta photo de profil, mais ne se sert que de l’e-mail. Google sait que tu utilises Dinokal, mais ne reçoit rien de ton suivi.'] : []),
      'Ton poids, tes mesures et tes repas sont des <b>données de santé</b> : elles ne partent en ligne qu’avec ton accord, donné en créant ton compte.',
      'Les autres utilisateurs ne voient pas tes données. L’administrateur de l’app pourrait techniquement y accéder, mais ne les consulte pas.',
      ...(NATIF ? [OS === 'ios' ? '<b>Santé</b> : avec ton accord, Dinokal lit seulement tes pas et, si tu l’actives, ton poids et tes séances de cardio dans l’app Santé. Rien n’y est écrit. Ces données sont rangées avec les autres, comme si tu les avais notées.' : '<b>Health Connect</b> : avec ton accord, Dinokal lit seulement tes pas et, si tu l’actives, ton poids et tes séances de cardio dans Health Connect. Rien n’y est écrit. Ces données sont rangées avec les autres, comme si tu les avais notées.'] : []),
      ...(NATIF ? ['<b>Ton âge</b> : seulement là où la loi l’exige, comme au Texas ou au Brésil, ton compte {m} dit à Dinokal si tu as 16 ans ou plus. Cette réponse sert uniquement à vérifier que l’appli est pour toi et ne quitte pas ton téléphone.'] : []),
      ...(CUISINE_L[lang] ? [CUISINE_L[lang][6]] : [])])}
    ${sec('Ce qui est partagé', ['<b>Défi entre potes</b> : seulement avec les amis que tu as ajoutés, ton prénom, ton dino, tes pas de cette semaine et de la précédente, ton nombre de séances de la semaine et de trophées. Jamais ton poids, tes repas ni tes mesures.',
      '<b>Recherche et scan d’aliments</b> : le mot cherché ou le code-barres est envoyé à Open Food Facts, rien d’autre.',
      '<b>Décrire ou prendre en photo un repas</b> : ton texte ou ta photo passe par le serveur Dinokal jusqu’à l’IA Claude d’Anthropic, qui renvoie la liste des aliments. Dinokal ne garde ni le texte ni la photo. Anthropic ne s’en sert pas pour entraîner son IA et les efface sous 30 jours.',
      '<b>Essayer l’IA sans compte</b> : le serveur ouvre une session anonyme, sans nom ni e-mail, effacée au bout de 30 jours.',
      ...(ABO ? [OS === 'ios' ? '<b>Abonnement Premium</b> : le paiement passe par Apple. RevenueCat, qui gère les abonnements pour Dinokal, reçoit un identifiant de compte et l’état de ton abonnement, jamais ta carte bancaire.' : '<b>Abonnement Premium</b> : le paiement passe par Google Play. RevenueCat, qui gère les abonnements pour Dinokal, reçoit un identifiant de compte et l’état de ton abonnement, jamais ta carte bancaire.',
        PARRAINAGE ? '<b>Parrainage et Duo</b> : Dinokal garde qui a invité qui, le nombre de jours d’utilisation de l’ami invité et avec qui tu partages un Duo, pour donner le Premium offert. L’autre personne ne voit que ton prénom.'
          : '<b>Duo</b> : Dinokal garde avec qui tu partages un Duo, pour lui donner Premium. L’autre personne ne voit que ton prénom.'] : []),
      ...(MESURE ? ['<b>Statistiques anonymes</b> : Dinokal compte des étapes (« 12 plans terminés aujourd’hui »), sans nom, sans identifiant et sans lien avec ton suivi. Tu peux les couper dans Réglages.'] : []),
      'Pas de publicité, pas de pisteur, rien n’est revendu.'])}
    ${sec('Tes droits', ['<b>Récupérer tes données</b> : Profil, Compte et sauvegarde, « Sauvegarder mes données ».',
      '<b>Tout effacer</b> : au même endroit, « Supprimer mon compte » efface ta copie en ligne, et « Tout effacer » vide ce téléphone. Ta copie en ligne est gardée tant que ton compte existe.',
      'Un compte qui ne sert plus pendant 3 ans est supprimé automatiquement, avec sa copie en ligne. Tes données restent sur ton téléphone.',
      'Une question ou une demande : {c}. Tu peux aussi saisir la CNIL.'])}
    ${sec('Ta santé', ['Dinokal donne des <b>estimations</b>, pas un avis médical. Elle est réservée aux 16 ans et plus.',
      'Enceinte, maladie, traitement ou antécédent de trouble alimentaire : vois d’abord un médecin ou un diététicien.'])}
    ${sec('Sources', [isFr() ? 'Valeurs nutritionnelles : table <b>Ciqual</b> de l’Anses (Licence Ouverte) et <b>Open Food Facts</b> (licence ODbL), la base collaborative des produits alimentaires.'
      : 'Valeurs nutritionnelles : <b>USDA FoodData Central</b> (domaine public) et <b>Open Food Facts</b> (licence ODbL), la base collaborative des produits alimentaires.',
      ...(CUISINE_L[lang]?.[7] ? [CUISINE_L[lang][7]] : []), 'Lecture des codes-barres : ZXing (licence Apache 2.0).'])}
    <section class="card list" style="margin-top:12px"><button type="button" class="frow infol" data-info="calcul"><span>${tx('Comment c’est calculé')}</span><b aria-hidden="true">›</b></button></section>
    ${sec('Qui publie Dinokal', ['Dinokal est édité par une micro-entreprise française. Contact : {c}.',
      'Hébergement : l’app chez GitHub Pages (GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, États-Unis) ; les comptes et sauvegardes chez Supabase (serveurs dans l’Union européenne).'])}
    ${ABO ? `<section class="card list" style="margin-top:12px">${[['mentions-legales', 'Mentions légales'], ['conditions', 'Conditions générales'], ['confidentialite', 'Politique de confidentialité']].map(([f, l]) => `<a class="frow" href="${pageLegale(f)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span>${tx(l)}</span><b aria-hidden="true">›</b></a>`).join('')}</section>` : ''}`;
  $('#ib').onclick = () => { info = false; render(); }; bindInfo();
}
