/* ---------- Mois offerts, Duo et places « à vie » ----------
   Seulement dans l'appli des stores, une fois les paiements branchés (ABO). Le serveur décide de tout (supabase/offres.sql,
   functions/offres) ; ici on affiche, et on garde le dernier état connu pour que Premium offert marche aussi hors ligne.
   Parrainage : la récompense vient de 7 jours d'utilisation, jamais d'un avis ni d'une simple installation. */
const OFFRES = 'palier.offres', OFFVU = 'palier.offresvu', VIEOK = 'palier.vie', DUODISPO = 'palier.duodispo', INFOS = 'palier.offresinfos';
const lisJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
let offrEtat = lisJ(OFFRES), infos = lisJ(INFOS), offrVu = 0;
/* Mon état, s'il est bien celui du compte connecté. */
const offr = () => { const u = Cloud.session()?.uid; return ABO && u && offrEtat?.moi === u ? offrEtat : null; };
const quand = s => Date.parse(s || '') || 0;
const duoInvite = () => { const o = offr(), d = o?.duo; return d && d.invite === o.moi && quand(d.fin) > Date.now() ? d : null; };
const offertFin = () => Math.max(quand(offr()?.fin), quand(duoInvite()?.fin));
/* Le mois offert par ami est fermé dans l'appli elle-même : Apple interdit les fonctions « en sommeil » qu'on allume à distance (règle 2.5.19).
   Le réglage du serveur ne suffit donc plus. Pour l'ouvrir : mettre true ici et envoyer une mise à jour qui le dit à Apple et Google. */
const PARRAINAGE = false;
const parrainOn = () => PARRAINAGE && ABO && (offr() ? offr().parrainage === true : infos?.parrainage === true);

async function infosMaj() { // public : places « à vie » qui restent, parrainage ouvert ou non
  const r = await Cloud.offresInfos(), n = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  infos = { reste: n(r?.reste), max: n(r?.max), parrainage: r?.parrainage === true }; localStorage.setItem(INFOS, JSON.stringify(infos));
}
async function offresMaj(tout) { // au lancement et au retour dans l'appli, une fois par heure au plus
  if (!ABO || (!tout && Date.now() - offrVu < 36e5)) return;
  offrVu = Date.now();
  if (aboOffre === null) aboLoad().catch(() => {}); // prix et places prêts avant d'ouvrir l'écran
  if (!Cloud.session()) return premiumMaj();
  offresNote(await Cloud.offres({ do: 'etat' })); parrainJour();
}
function offresNote(o) {
  if (!o?.moi) return;
  const avant = offr(), n = Number(o.mois) || 0, vu = +localStorage.getItem(OFFVU) || 0;
  offrEtat = { ...o, mois: n }; localStorage.setItem(OFFRES, JSON.stringify(offrEtat)); localStorage.setItem(OFFVU, String(n));
  if (n > vu) fete({ icon: picto('cadeau'), title: tx('Un mois Premium gagné !'), text: abonne ? tx('Tu as déjà un abonnement : le mois reste en réserve, sans date limite.') : tx('Merci d’avoir fait le défi à deux. Active-le quand tu veux, il ne se perd pas.'), ...(abonne ? {} : { btn: tx('Activer maintenant'), onOk: bonusActiver, alt: tx('Plus tard') }) });
  premiumMaj();
  if (JSON.stringify(avant) !== JSON.stringify(offr()) && state && tab === 'profil' && ['parrain', 'duo', null].includes(pview) && !fview && !abo) render(false);
}
/* J'ai été invité, et les 7 jours ne sont pas finis : le jour compte quand j'ai noté quelque chose (Calc.note). Ouvrir l'appli ou marcher ne suffit pas. */
const PARJOUR = 'palier.parrainjour'; let parjourT;
function parrainJour() {
  const o = offr(), t = today(); if (!Number.isFinite(o?.jours) || !state || localStorage.getItem(PARJOUR) === t || !Calc.note(state.entries[t])) return;
  clearTimeout(parjourT); parjourT = setTimeout(async () => { try { const gagne = await Cloud.parrainActif(); localStorage.setItem(PARJOUR, t); if (gagne) await offresMaj(true); else offresNote({ ...o, jours: o.jours + 1 }); } catch { /* retenté au prochain enregistrement */ } }, 3000);
}
async function bonusActiver() {
  try {
    const fin = await Cloud.bonusActiver(); if (!quand(fin)) throw new Error('rien');
    offresNote({ ...offrEtat, mois: Math.max(0, offrEtat.mois - 1), fin });
    toast(tx('Premium activé jusqu’au {d} 👑', { d: dt(Calc.iso(new Date(fin))) }), 4000); dinoReact('dance');
  } catch { toast(tx('Impossible pour l’instant. Réessaie.'), 3500); }
}
async function vieNoter(info) { // une place de moins, vérifiée par le serveur chez RevenueCat
  if (localStorage.getItem(VIEOK) || !info?.originalAppUserId) return;
  if ((await Cloud.offres({ do: 'vie', client: info.originalAppUserId }, false))?.ok) localStorage.setItem(VIEOK, '1');
}
const duoArt = () => `<div class="duoart" aria-hidden="true">${dinoSvg({ ...myDino(), m: '' }, { xmas: false })}${dinoSvg(MINA, { xmas: false, cls: 'mina' })}</div>`;

/* ---------- Écran « Un mois offert par ami » ---------- */
function parrainView() {
  const o = offr(), s = Cloud.session(), max = o?.max || 12, fin = quand(o?.fin);
  const f = o?.filleuls || [], on = parrainOn();
  view.innerHTML = `${subHead(tx('Un mois offert par ami'))}
    ${o?.mois ? `<section class="card"><b>${txn(o.mois, 'Tu as un mois Premium en réserve', 'Tu as {n} mois Premium en réserve')}</b><p class="small mut" style="margin:4px 0 0">${abonne ? tx('Tu as déjà un abonnement : le mois reste en réserve, sans date limite.') : tx('Rien à payer, rien à annuler : à la fin du mois, tu reviens à la version gratuite.')}</p>${abonne ? '' : `<button class="btn" id="bon" style="margin-top:12px">${tx('Activer un mois')}</button>`}</section>` : ''}
    ${fin > Date.now() ? `<p class="mut" style="margin:12px 4px 0">${tx('Premium offert jusqu’au {d}.', { d: dt(Calc.iso(new Date(fin))) })}</p>` : ''}
    ${on ? `<div class="aboh" style="margin-top:12px">${duoArt()}</div>
    <p style="text-align:center;margin:8px 0 16px">${tx('Invite un ami au défi de pas. Quand il a utilisé Dinokal 7 jours, vous gagnez chacun un mois de Premium.')}</p>
    <button class="btn" id="pinv">${s ? tx('Envoyer mon lien') : tx('Créer mon compte')}</button>` : ''}
    ${Number.isFinite(o?.jours) && on ? `<section class="card" style="margin-top:16px"><b>${tx('Ton mois à toi')}</b><p class="small mut" style="margin-top:4px">${txn(Math.max(1, 7 - o.jours), 'Encore {n} jour d’utilisation et il est gagné.', 'Encore {n} jours d’utilisation et il est gagné.')}</p></section>` : ''}
    ${f.length ? `<h2>${tx('Tes invités')}</h2><section class="card list">${f.map(x => `<div class="frow"><span>${esc(x.n || tx('Un ami'))}</span><b>${x.ok ? tx('Mois gagné') : tx('{a} jours sur {b}', { a: Math.min(7, Math.max(0, Math.floor(+x.j) || 0)), b: 7 })}</b></div>`).join('')}</section>` : ''}
    ${on ? `<p class="mut small" style="margin-top:14px">${tx('Ton ami doit être nouveau sur Dinokal et ajouter ton code dans les 7 jours après son inscription. {n} mois au plus par personne.', { n: max })}</p>` : ''}`;
  $('#pb').onclick = () => { pview = null; render(); };
  if ($('#bon')) $('#bon').onclick = bonusActiver;
  if ($('#pinv')) $('#pinv').onclick = async () => {
    if (!s) { login = { step: 'email' }; return render(); }
    const b = $('#pinv'); b.disabled = true;
    try {
      const me = (await Cloud.friends()).find(r => r.user_id === s.uid);
      if (me) await inviter(me.code); else { pview = null; fview = true; render(); } // pas encore de prénom ni de code : l'écran du défi les demande
    } catch { toast(tx('Impossible pour l’instant. Réessaie.')); }
    b.disabled = false;
  };
}

/* ---------- Écran « Mon Duo » ---------- */
async function duoView() {
  const o = offr(), s = Cloud.session(), inv = duoInvite(), d = !inv && o?.duo?.invite && o.duo.payeur === o.moi ? o.duo : null;
  const head = `${subHead(tx('Mon Duo'))}<div class="aboh">${duoArt()}</div>`, date = x => dt(Calc.iso(new Date(quand(x.fin))));
  const bind = () => { $('#pb').onclick = () => { pview = null; render(); }; };
  const quitter = (q, oui, fait) => ask(q, oui, async () => { try { await Cloud.duoQuitter(); offresNote({ ...offrEtat, duo: null }); toast(fait); render(); } catch { toast(tx('Impossible pour l’instant. Réessaie.')); } });
  if (inv || d) {
    const n = esc((inv || d).n || tx('Un ami'));
    view.innerHTML = `${head}<p style="text-align:center;margin:12px 0 20px">${inv ? tx('{n} partage son Duo avec toi : tu as Premium jusqu’au {d}, sans rien payer.', { n, d: date(inv) }) : tx('{n} a Premium grâce à toi.', { n })}</p>
      <button class="btn ghost" id="dq">${inv ? tx('Quitter ce Duo') : tx('Changer de personne')}</button><p class="mut small" style="margin-top:12px;text-align:center">${tx('Chacun garde son suivi pour lui : ni poids, ni repas, ni mesures ne sont partagés.')}</p>`;
    bind(); const nom = (inv || d).n || tx('Un ami');
    $('#dq').onclick = () => inv ? quitter(tx('Quitter ce Duo ? Tu perds Premium tout de suite.'), tx('Quitter'), tx('Tu as quitté le Duo')) : quitter(tx('Retirer {n} du Duo ? Il faudra attendre 30 jours après ton dernier choix pour prendre quelqu’un d’autre.', { n: nom }), tx('Retirer'), tx('{n} retiré', { n: nom }));
    return;
  }
  if (!duoPaye || !s) { pview = null; return render(); }
  view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:24px 0">${tx('Chargement…')}</p>`; bind();
  let L;
  try { L = await Cloud.friends(); } catch { L = null; }
  if (pview !== 'duo' || tab !== 'profil' || !view.querySelector('.duoart')) return;
  const moi = L?.some(r => r.user_id === s.uid), amis = (L || []).filter(r => r.user_id !== s.uid).sort((a, b) => a.name.localeCompare(b.name));
  view.innerHTML = head + (!L ? `<p style="text-align:center;padding:16px 0">${tx('Le serveur ne répond pas. Réessaie dans un instant.')}</p><button class="btn ghost" id="dr">${tx('Réessayer')}</button>`
    : amis.length ? `<h2>${tx('Avec qui partager ton Duo ?')}</h2><section class="card list">${amis.map((r, i) => `<button class="frow duorow" data-duo="${i}">${dinoAvatar(r.stats?.dino, r.stats?.vip === true)}<span class="who">${esc(r.name)}</span><b aria-hidden="true">›</b></button>`).join('')}</section><button class="btn ghost" id="di" style="margin-top:12px">${tx('Inviter quelqu’un d’autre')}</button>`
    : `<p style="text-align:center;margin:12px 0 20px">${tx('Ajoute d’abord la personne à tes amis Dinokal, avec ton lien. Ensuite, reviens ici pour la choisir.')}</p><button class="btn" id="di">${tx('Inviter un ami')}</button>`);
  bind();
  if ($('#dr')) $('#dr').onclick = () => render(false);
  if ($('#di')) $('#di').onclick = () => { pview = null; fview = true; render(); };
  const NON = { attends: 'Tu as déjà choisi quelqu’un il y a moins de 30 jours. Réessaie un peu plus tard.', deja: 'Cette personne a déjà un Duo.', pas_ami: 'Cette personne n’est plus dans tes amis.', pas_duo: 'Ton abonnement Duo n’est pas encore visible. Réessaie dans une minute.' };
  view.querySelectorAll('[data-duo]').forEach(b => b.onclick = () => { const a = amis[+b.dataset.duo]; ask(tx('Partager ton Duo avec {n} ? Tu pourras changer de personne dans 30 jours.', { n: a.name }), tx('Partager'), async () => {
    try {
      const r = await Cloud.offres({ do: 'duo', ami: a.user_id });
      if (!r?.ok) return toast(tx(NON[r?.why] || 'Impossible pour l’instant. Réessaie.'), 4500);
      offresNote(r); render(); toast(tx('C’est fait : {n} a Premium.', { n: a.name }), 3500); dinoReact('dance');
    } catch { toast(tx('Impossible pour l’instant. Réessaie.'), 3500); }
  }); });
}
