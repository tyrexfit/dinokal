/* ---------- Amis : défi de pas ----------
   Mes amis ne voient que mon prénom et des scores (pas, séances, badges), jamais mon poids ni mes repas. */
const FON = 'palier.amis', FSENT = 'palier.amis.envoi', INV = 'palier.invite', INVVU = 'palier.invitevu';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHA[b % 32]).join('');
/* Ce que voient mes amis : les scores, plus mon dino et si je suis VIP (Premium). */
const shared = () => ({ ...Calc.friendStats(state, today()), dino: myDino(), vip: !!premium });
/* Le lien porte le code, le prénom choisi pour les amis et le look de Rex (js/lien.js). La page i/ existe dans chaque langue : l'aperçu du message suit celle de qui invite. */
const inviteUrl = (code, nom) => `${NATIF ? 'https://dinokal.com/' : location.origin + location.pathname}i/${lang === 'fr' ? '' : lang + '/'}#${lienEcrire({ c: code, n: nom, d: myDino() })}`; // l'appli n'a pas d'adresse web à elle
/* L'invitation reçue : gardée sur ce téléphone jusqu'à ce que la personne rejoigne le défi ou dise non. */
const invite = () => lienLire(localStorage.getItem(INV));
const inviteFin = () => { localStorage.removeItem(INV); localStorage.removeItem(INVVU); };
function inviteGarde(t) { // un lien touché, ouvert par le téléphone, ou collé
  const i = lienLire(t); if (!i) return false;
  try { localStorage.setItem(INV, lienEcrire(i)); localStorage.removeItem(INVVU); } catch { return false; }
  rejoint = false; return true;
}
/* L'appli est déjà ouverte quand le lien arrive : on montre l'invitation, sauf si quelque chose est en train d'être rempli. */
function inviteOuvre() {
  if (!pret) return; // lien reçu pendant le démarrage : start.js s'en occupe
  if (state ? draft || login || food || gym || touring || $('#dlg').open : draft?.vu || login) return toast(tx('Invitation gardée : tu la retrouveras juste après.'), 3500);
  if (state) { abo = info = false; tab = 'profil'; pview = null; aview = false; fview = true; }
  render();
}
const lienRecu = url => { if (inviteGarde(url)) inviteOuvre(); };
let pret = false; // premier affichage fait (start.js)
let rejoint = false; // vrai dès que la personne a touché « Rejoindre le défi » : on ne le redemande pas après la création du compte
const inviteQui = i => i?.n || tx('Un ami');
const inviteDuo = i => `<div class="duoart" aria-hidden="true">${dinoSvg({ ...(i.d || MINA), m: '' }, { xmas: false })}${dinoSvg({ ...myDino(), m: '' }, { xmas: false, cls: 'mina' })}</div>`;
/* Sur Jour, tant que l'invitation attend : une carte, qu'on peut refuser. */
function inviteCard(i) {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="invc" style="margin-bottom:16px"><b>${tx('{n} t’attend dans son défi de pas', { n: esc(inviteQui(i)) })}</b><p class="small" style="margin:4px 0 12px">${tx('Un classement de la semaine entre vous, du lundi au dimanche. Seulement les pas, jamais le poids.')}</p><button class="btn" id="invY">${tx('Rejoindre le défi')}</button><button class="btn ghost" id="invN">${tx('Non merci')}</button></section>`);
  $('#invY').onclick = () => { tab = 'profil'; pview = null; fview = true; render(); };
  $('#invN').onclick = () => { inviteFin(); $('#invc').remove(); };
}
async function inviter(code, nom) {
  const msg = parrainOn() ? tx('Rejoins-moi sur Dinokal et fais le défi de pas avec moi ! Mon code d’ami : {c}. Au bout de 7 jours, on gagne chacun un mois de Premium.', { c: code }) : tx('Défi de pas sur Dinokal ! Ouvre ce lien pour qu’on soit amis (code {c}) :', { c: code });
  try { await giveText(`${msg} ${inviteUrl(code, nom)}`); mesure('invite'); }
  catch (e) { if (e?.name !== 'AbortError') toast(tx('Ton code : {c}', { c: code }), 4000); }
}
async function pushStats(force) { // envoyé seulement quand ça change
  if (!localStorage.getItem(FON) || !Cloud.session() || !state) return;
  const st = shared(), j = JSON.stringify(st);
  if (!force && localStorage.getItem(FSENT) === j) return;
  await Cloud.friendStats(st); localStorage.setItem(FSENT, j);
}
async function amis() {
  const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${noel ? tx('Défi des fêtes') : tx('Défi de pas')}</h1></div>`;
  const back = () => { fview = false; render(); };
  const s = Cloud.session(), inv = invite();
  if (inv) localStorage.setItem(INVVU, '1');
  if (!s && inv) {
    view.innerHTML = `${head}${inviteDuo(inv)}<h2 style="text-align:center">${tx('{n} t’attend dans son défi de pas', { n: esc(inviteQui(inv)) })}</h2>
      <p style="text-align:center">${tx('Un classement de la semaine entre vous, du lundi au dimanche. Seulement les pas, jamais le poids.')}</p>
      <p class="small mut" style="text-align:center;margin-top:8px">${tx('Il faut un compte gratuit pour relier vos deux téléphones : ton e-mail, un code, et c’est fait.')}</p>
      <button class="btn" id="lin" style="margin-top:20px">${tx('Rejoindre le défi')}</button><button class="btn ghost" id="inon" style="margin-top:12px">${tx('Plus tard')}</button>`;
    $('#fb').onclick = back; $('#lin').onclick = () => { rejoint = true; login = { step: 'email' }; render(); };
    $('#inon').onclick = () => { fview = false; tab = 'jour'; render(); toast(tx('Invitation gardée : tu la retrouves sur Jour.'), 3500); }; return;
  }
  if (!s) {
    view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>${tx('Pour défier tes amis, il te faut un compte. Il sauvegarde aussi tes données automatiquement.')}</p><button class="btn" id="lin" style="margin-top:20px">${tx('Créer mon compte')}</button></div>`;
    $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
  }
  view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">${tx('Chargement…')}</p>`; $('#fb').onclick = back;
  let all;
  try { await pushStats(); all = await Cloud.friends(); }
  catch (e) {
    if (!fview || tab !== 'profil') return;
    view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? tx('Pas de connexion : le classement a besoin d’internet.') : e.kind === 'signedout' ? tx('Ta session a expiré. Reconnecte-toi depuis le Profil.') : tx('Le serveur ne répond pas. Réessaie dans un instant.')}</p><button class="btn ghost" id="fr">${tx('Réessayer')}</button>`;
    $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
  }
  if (!fview || tab !== 'profil') return;
  const me = all.find(r => r.user_id === s.uid);
  if (!me) return amisStart(head, back, inv);
  await defiRecu(all).catch(() => {}); if (!fview || tab !== 'profil') return; // semaine finie : le résultat (js/defi.js)
  localStorage.setItem(FON, '1');
  if (localStorage.getItem(FSENT) === null) await pushStats(true).catch(() => {});
  const deja = inv && (inv.c === me.code || all.some(r => r.code === inv.c)), attend = inv && !deja ? inv : null;
  if (deja) inviteFin();
  if (attend && rejoint) { rejoint = false; return addCode(attend.c, attend); }
  const t = today(), wk = Calc.monday(t), mine = Calc.friendStats(state, t);
  // Les stats d'un ami viennent de son téléphone : on n'en garde qu'un nombre, jamais du texte à afficher.
  const val = r => { const st = r.user_id === s.uid ? mine : r.stats || {}; return fwhen === 'jour' ? (st.day === t ? Calc.pasOk(st.today) : 0) : Calc.pasSemaine(st, wk).v; };
  const rows = all.map(r => ({ r, v: val(r), you: r.user_id === s.uid })).sort((a, b) => b.v - a.v || a.r.name.localeCompare(b.r.name)), max = Math.max(1, ...rows.map(x => x.v)), moi = rows.find(x => x.you).v;
  const p = defiPlace(all), res = defiCache()?.res, faits = state.defis || [];
  const ecart = x => x.you || rows.length < 2 ? '' : `<small class="ecart">${x.v > moi ? tx('{e} pas devant toi', { e: nf(x.v - moi) }) : x.v < moi ? tx('{e} pas derrière toi', { e: nf(moi - x.v) }) : tx('à égalité avec toi')}</small>`;
  const medal = i => picto(['or', 'argent', 'bronze'][i]) || `<span class="mut">${i + 1}</span>`;
  const left = 6 - ((new Date().getDay() + 6) % 7);
  view.innerHTML = `${head}${attend ? `<section class="card" id="invc" style="margin-bottom:16px">${inviteDuo(attend)}<b>${tx('{n} te propose un défi de pas', { n: esc(inviteQui(attend)) })}</b><p class="small" style="margin:4px 0 12px">${tx('Vous verrez vos prénoms, vos dinos et vos pas. Jamais le poids ni les repas.')}</p><button class="btn" id="invY">${tx('Rejoindre le défi')}</button><button class="btn ghost" id="invN">${tx('Non merci')}</button></section>` : ''}${res && !res.vu ? defiResultat(res) : ''}${p ? defiRex(p) : ''}<div class="seg" style="margin-top:0" role="group" aria-label="${tx('Période')}">${[['semaine', 'Cette semaine'], ['jour', 'Aujourd’hui']].map(([v, l]) => `<button data-fw="${v}" aria-pressed="${fwhen === v}">${tx(l)}</button>`).join('')}</div>
    <p class="mut small" style="margin-bottom:12px">${fwhen === 'jour' ? tx('Les pas notés aujourd’hui.') : `${tx('Du lundi au dimanche.')} ${left ? txn(left, 'Fin du défi dans {n} jour.', 'Fin du défi dans {n} jours.') : tx('Dernier jour du défi !')}`}</p>
    <section class="card list rank">${rows.map((x, i) => `<${x.you ? 'div' : `button data-fr="${x.r.user_id}"`} class="frow${x.you ? ' you' : ''}"><span class="pos" aria-hidden="true">${medal(i)}</span>${x.you ? dinoAvatar(myDino(), premium) : dinoAvatar(x.r.stats?.dino, x.r.stats?.vip === true)}<span class="who">${esc(x.r.name)}${x.you ? ` <small>${tx('toi')}</small>` : ''}<i class="meter"><i style="width:${x.v / max * 100}%"></i></i>${ecart(x)}</span><b>${nf(x.v)}<small> ${tx('pas')}</small></b></${x.you ? 'div' : 'button'}>`).join('')}</section>
    ${rows.length < 2 ? `<p class="mut small" style="margin-top:12px">${tx('Pour l’instant tu es seul : invite tes potes avec ton lien ci-dessous.')}</p>` : `<p class="mut small" style="margin-top:8px">${tx('Touche un ami pour voir votre face-à-face. Tes pas se notent sur l’écran Jour.')}</p>${defiRappel()}`}
    ${faits.length ? defiHisto(faits) : ''}
    <h2>${tx('Inviter un ami')}</h2><section class="card">${parrainOn() ? `<p style="margin-bottom:12px"><b>${tx('Un mois de Premium pour vous deux')}</b><br><span class="small mut">${tx('Quand ton ami a utilisé Dinokal 7 jours.')} <button class="link small" id="fpar" style="padding:0">${tx('Comment ça marche')}</button></span></p>` : state.acquis?.includes('defi1') ? '' : `<div class="cadeau"><span class="dpic" aria-hidden="true">${dinoSvg({ ...myDino(), k: 'defi' }, { xmas: false, vb: DINO_VB.k, only: 'k' })}</span><p class="small"><b>${tx('Une médaille pour vos deux dinos')}</b><br>${tx('Finissez une semaine de défi ensemble : vous gagnez chacun la Médaille du défi.')}</p></div>`}<p class="small mut">${tx('Ton code d’ami')}</p><p class="code">${me.code}</p><button class="btn" id="fshare" style="margin-top:12px">${tx('Envoyer mon lien')}</button><button class="btn ghost" id="fqr">${tx('Montrer mon QR code')}</button></section>
    <form novalidate id="fadd"><div class="q"><label for="fc">${tx('Ajouter avec le lien ou le code d’un ami')}</label><div class="field"><input id="fc" autocomplete="off" autocapitalize="characters" maxlength="400" placeholder="ABCD2345" spellcheck="false"></div></div><p class="err" id="fe" role="alert"></p><button class="btn ghost">${tx('Ajouter')}</button></form>
    ${rows.length > 1 && ABO && !premium && localStorage.getItem(DUODISPO) ? `<button class="btn link" id="fduo" style="background:none;margin-top:8px">${tx('Premium à deux avec un ami : voir le Duo')}</button>` : ''}
    <h2>${tx('Ce que voient tes amis')}</h2><p class="small mut">${tx('Ton prénom, ton dino, tes pas de cette semaine et de la précédente, ton nombre de séances de la semaine et de trophées. Jamais ton poids ni tes repas.')}</p>
    <button class="btn link" id="fname" style="background:none;margin-top:8px">${tx('Changer mon prénom ({n})', { n: esc(me.name) })}</button><button class="btn link danger" id="fleave" style="background:none">${tx('Ne plus partager')}</button>`;
  $('#fb').onclick = back;
  view.querySelectorAll('[data-fw]').forEach(b => b.onclick = () => { fwhen = b.dataset.fw; render(false); });
  view.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { const r = all.find(x => x.user_id === b.dataset.fr); duelFiche(r, () => ask(tx('Retirer {n} de tes amis ? Vous ne verrez plus vos pas l’un et l’autre.', { n: r.name }), tx('Retirer'), async () => { try { await Cloud.removeFriend(r.user_id); toast(tx('{n} retiré', { n: r.name })); } catch { toast(tx('Impossible pour l’instant. Réessaie.')); } render(false); })); });
  defiBind(res);
  if ($('#invY')) { $('#invY').onclick = () => addCode(attend.c, attend); $('#invN').onclick = () => { inviteFin(); $('#invc').remove(); }; }
  $('#fshare').onclick = () => inviter(me.code, me.name); $('#fqr').onclick = () => qrFiche(me.code, me.name);
  if ($('#fduo')) $('#fduo').onclick = () => { aboOpen(); aboPick = 'DUO'; render(false); };
  if ($('#fpar')) $('#fpar').onclick = () => { fview = false; pview = 'parrain'; render(); };
  $('#fadd').onsubmit = e => { e.preventDefault(); const i = lienLire($('#fc').value); if (!i) { $('#fe').textContent = tx('Un code d’ami a 8 caractères, par exemple ABCD2345.'); return $('#fc').focus(); } addCode(i.c, i); };
  $('#fname').onclick = () => { const n = prompt(tx('Ton prénom pour tes amis'), me.name)?.trim(); if (!n || n === me.name) return; if (n.length < 2 || n.length > 24) return toast(tx('Entre de 2 à 24 caractères.')); Cloud.friendName(n).then(() => { toast(tx('Prénom changé')); render(false); }, () => toast(tx('Impossible pour l’instant. Réessaie.'))); };
  $('#fleave').onclick = () => ask(tx('Ne plus partager ? Tu quittes le défi : tes amis ne verront plus tes pas, et tu devras les réinviter pour revenir.'), tx('Ne plus partager'), async () => {
    try { await Cloud.leaveFriends(); localStorage.removeItem(FON); localStorage.removeItem(FSENT); localStorage.removeItem(DEFIL); localStorage.removeItem(DEFI); toast(tx('Tu ne partages plus rien')); fview = false; } catch { toast(tx('Impossible pour l’instant. Réessaie.')); }
    render(false);
  });
}
async function addCode(c, i) { // i : l'invitation (prénom et dino), si on la connaît. Elle n'est oubliée qu'une fois le serveur d'accord : une coupure ne la perd pas.
  const WHY = { inconnu: 'Aucun ami avec ce code. Vérifie les 8 caractères.', soi: 'C’est ton propre code.', max: 'Tu as déjà 50 amis, le maximum.', profil: 'Active d’abord les amis.' };
  try {
    const r = await Cloud.addFriend(c); if (r?.why !== 'profil') inviteFin();
    if (!r?.ok) toast(tx(WHY[r?.why] || 'Ajout impossible.'), 3500);
    else {
      mesure('defi');
      const pas = pasPossible(); if (pas) localStorage.setItem(PASASK, '1'); // les pas automatiques servent ici : proposés maintenant, pas une deuxième fois plus tard
      if (i?.n || pas) fete({ act: 'joy', icon: picto('pas'), title: tx('Le défi est lancé !'), text: i?.n ? tx('{n} et toi, du lundi au dimanche. Que le meilleur gagne.', { n: i.n }) : tx('Ami ajouté ! Que le meilleur gagne.'), ...(pas ? { btn: tx('Compter mes pas automatiquement'), onOk: pasOn, alt: tx('Plus tard') } : {}) });
      else toast(tx('Ami ajouté ! Que le meilleur gagne.'), 3000);
    }
  }
  catch (e) { toast(e.kind === 'offline' ? tx('Pas de connexion.') : tx('Ajout impossible pour l’instant. Réessaie.'), 3500); }
  render(false);
}
function amisStart(head, back, inv) {
  view.innerHTML = `${head}${inv ? inviteDuo(inv) : rex('hi')}<p>${inv ? tx('Dernière étape avant de rejoindre {n}.', { n: `<b>${esc(inviteQui(inv))}</b>` }) : tx('Lance un défi de pas avec tes potes : un classement de la semaine, du lundi au dimanche, et un du jour.')}</p>
    <form novalidate><div class="q"><label for="fn">${tx('Ton prénom, tel que tes amis le verront')}</label><div class="field"><input id="fn" autocomplete="given-name" maxlength="24" placeholder="${tx('Prénom ou surnom')}"></div></div><p class="err" id="fe" role="alert"></p>
    <p class="small mut" style="margin-top:12px">${tx('Tes amis verront ton prénom, ton dino, tes pas de cette semaine et de la précédente, ton nombre de séances de la semaine et de trophées. Jamais ton poids ni tes repas. Tu peux arrêter quand tu veux.')}</p>
    <div class="foot"><button class="btn">${inv ? tx('Rejoindre le défi') : tx('Activer le défi')}</button></div></form>`;
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const n = $('#fn').value.trim();
    if (n.length < 2) { $('#fe').textContent = tx('Entre au moins 2 caractères.'); return $('#fn').focus(); }
    const btn = view.querySelector('form .btn'); btn.disabled = true;
    try {
      for (let i = 0; i < 4; i++) if (await Cloud.friendCreate(n, newCode(), shared())) { localStorage.setItem(FON, '1'); localStorage.removeItem(FSENT); if (inv) rejoint = true; else toast(tx('Défi activé')); return render(false); }
      throw new Error('code');
    } catch (er) { btn.disabled = false; $('#fe').textContent = er.kind === 'offline' ? tx('Pas de connexion internet.') : tx('Activation impossible pour l’instant. Réessaie.'); }
  };
}
