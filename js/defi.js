/* ---------- Le défi de pas, côté vie ----------
   Résultat de la semaine, écarts, face à face, revanche, ligne sur Jour. amis.js garde l'écran lui-même : compte, invitations, classement.
   Les prénoms et les scores reçus restent sur ce téléphone (DEFIL) ; dans le suivi, seulement ma place et mes pas (state.defis). */
const DEFIL = 'palier.defiamis', DEFINO = 'palier.defino', RAPDEFI = 'palier.rapdefi', DEFI_MIN = 30; // minutes entre deux demandes au serveur depuis Jour
const defiCache = () => { try { const c = JSON.parse(localStorage.getItem(DEFIL) || 'null'); return c && c.uid === Cloud.session()?.uid && Array.isArray(c.rows) ? c : null; } catch { return null; } };
const defiGarde = c => { try { localStorage.setItem(DEFIL, JSON.stringify(c)); } catch { /* stockage plein */ } };
/* Mes chiffres viennent de ce téléphone, toujours à jour ; ceux des amis, du dernier échange. */
const defiRows = rows => { const me = Cloud.session()?.uid; return rows.map(r => r.user_id === me ? { ...r, stats: { ...Calc.friendStats(state, today()), dino: myDino(), vip: !!premium } } : r); };
/* Où j'en suis cette semaine : ma place, qui est juste devant, qui est juste derrière, et l'écart. null : personne d'autre. */
function defiPlace(rows) {
  const me = Cloud.session()?.uid, wk = Calc.monday(today()), L = defiRows(rows).map(r => ({ id: r.user_id, name: String(r.name || ''), dino: r.stats?.dino, vip: r.stats?.vip === true, v: Calc.pasSemaine(r.stats, wk).v })).sort((a, b) => b.v - a.v || (a.id === me ? -1 : b.id === me ? 1 : a.name.localeCompare(b.name)));
  const i = L.findIndex(r => r.id === me); if (i < 0 || L.length < 2) return null;
  const moi = L[i], dev = L.filter(r => r.v > moi.v).at(-1), der = L.find(r => r.id !== me && r.v <= moi.v);
  return { L, moi, r: 1 + L.filter(r => r.v > moi.v).length, n: L.length, devant: dev && { ...dev, ecart: dev.v - moi.v }, derriere: der && { ...der, ecart: moi.v - der.v } };
}
/* Une phrase courte pour Jour, et celle de Rex sur l'écran du défi. Toujours encourageante : être dernier n'est pas une faute. */
function defiMot(p) {
  if (!p.moi.v && !p.devant) return { court: tx('Personne n’a encore marché cette semaine'), rex: tx('Le départ est donné. Une petite balade pour ouvrir le bal ?') };
  if (!p.devant) return p.derriere.ecart ? { court: tx('Tu mènes, {e} pas devant {n}', { e: nf(p.derriere.ecart), n: p.derriere.name }), rex: tx('Tête de course ! Je bombe le torse pour toi.') } : { court: tx('À égalité avec {n}', { n: p.derriere.name }), rex: tx('Égalité parfaite ! Le premier qui sort chercher le pain prend la tête.') };
  const court = tx('À {e} pas de {n}', { e: nf(p.devant.ecart), n: p.devant.name });
  if (!p.moi.v) return { court, rex: tx('Le défi est ouvert, il n’attend plus que tes baskets.') };
  if (p.devant.ecart <= 3000) return { court, rex: tx('Plus que {e} pas. {n} est à portée de griffes !', { e: nf(p.devant.ecart), n: p.devant.name }) };
  return { court, rex: tx('Chaque pas compte pour toi avant tout. On y va à ton rythme.') };
}
/* Les scores viennent d'arriver du serveur : on les garde, on note qui mène (rappel du dimanche), et on règle la semaine finie. */
async function defiRecu(all) {
  const uid = Cloud.session()?.uid, vieux = defiCache(); if (!uid) return;
  const c = { uid, at: Date.now(), rows: all.map(r => ({ user_id: r.user_id, name: String(r.name || '').slice(0, 30), stats: r.stats })), res: vieux?.res };
  const wk = Calc.monday(today()), p = defiPlace(c.rows);
  if (p) localStorage.setItem(DEFI, JSON.stringify({ wk, lead: p.devant ? p.L[0].name : '' })); else localStorage.removeItem(DEFI);
  defiGarde(c); // déjà gardé avant de régler : une coupure pendant la suite ne perd rien
  const avant = Calc.addDays(wk, -7); if (c.res && c.res.wk < avant) delete c.res;
  if (!state.defis?.some(x => x.wk === avant) && Calc.defiBilan(defiRows(all), uid, avant, Object.fromEntries(all.map(r => [r.user_id, '0'])))) {
    const b = Calc.defiBilan(defiRows(all), uid, avant, await Cloud.friendsSince()); // un ami arrivé après la semaine n'y participait pas
    if (b) {
      const sur = b.fini || today() > wk; // le lundi, un ami qui n'a pas rouvert l'appli peut encore avoir des pas du dimanche à envoyer
      c.res = { wk: avant, r: b.r, n: b.n, s: b.s, sur, vu: false, L: b.L.slice(0, 3).map(x => ({ name: String(x.name || '').slice(0, 30), v: x.v, dino: x.dino, vip: x.vip, toi: x.id === uid })) };
      if (sur && state) {
        state.defis = [{ wk: avant, r: b.r, n: b.n, s: b.s }, ...state.defis || []]; save();
        if (b.r === 1) fete({ act: 'dance', icon: picto('couronne'), title: tx('Tu as gagné le défi !'), text: tx('{s} pas la semaine dernière. Personne n’a fait mieux.', { s: nf(b.s) }), plus: tx('Partager ma victoire'), onPlus: () => carteOuvre('defi', avant) });
      }
    }
  }
  defiGarde(c);
}
/* Depuis Jour : on redemande les scores de temps en temps, sans rien montrer si ça échoue. */
let defiEssai = 0;
function defiMaj() {
  if (!Cloud.session() || !localStorage.getItem(FON) || !state || touring || navigator.onLine === false) return;
  if (Date.now() - Math.max(defiCache()?.at || 0, defiEssai) < DEFI_MIN * 6e4) return;
  defiEssai = Date.now();
  pushStats().catch(() => {}).then(() => Cloud.friends()).then(defiRecu).then(() => { const b = $('#djour'); if (b && tab === 'jour') { b.outerHTML = defiLigne(); defiLigneBind(); } }).catch(() => {});
}
/* La ligne du défi sur Jour : ma place, l'écart, ou le résultat de la semaine. Sans amis : une proposition, qu'on peut enlever. */
function defiLigne() {
  const c = localStorage.getItem(FON) && defiCache(), p = c && defiPlace(c.rows), res = c?.res, titre = noel ? tx('Défi des fêtes') : tx('Défi de pas');
  if (res && !res.vu && res.sur) return `<button class="card defil" id="djour"><span class="gros" aria-hidden="true">${picto(['or', 'argent', 'bronze'][res.r - 1] || 'drapeau')}</span><span><b>${res.r === 1 ? tx('Tu as gagné le défi !') : tx('Le défi est terminé')}</b><small>${tx('Place {a} sur {b}. Voir le podium.', { a: res.r, b: res.n })}</small></span><i aria-hidden="true">›</i></button>`;
  if (p) { const x = p.devant || p.derriere; return `<button class="card defil" id="djour">${dinoAvatar(x.dino, x.vip)}<span><b>${titre} · ${tx('{a} sur {b}', { a: p.r, b: p.n })}</b><small>${esc(defiMot(p).court)}</small></span><i aria-hidden="true">›</i></button>`; }
  if (invite() || localStorage.getItem(DEFINO) || Calc.joursNotes(state) < 2) return '';
  return `<div class="card defil" id="djour"><button class="ouvre"><span class="gros" aria-hidden="true">${picto('pas')}</span><span><b>${titre}</b><small>${tx('Qui marche le plus cette semaine, toi ou un ami ?')}</small></span></button><button class="ferme" aria-label="${tx('Ne plus proposer')}">×</button></div>`;
}
function defiLigneBind() {
  const b = $('#djour'); if (!b) return; const va = () => { tab = 'profil'; pview = null; aview = false; fview = true; render(); };
  if (b.matches('button')) b.onclick = va;
  else { b.querySelector('.ouvre').onclick = va; b.querySelector('.ferme').onclick = () => { localStorage.setItem(DEFINO, '1'); b.remove(); toast(tx('D’accord. Le défi reste dans ton Profil.')); }; }
}

/* ---------- Morceaux de l'écran du défi ---------- */
const defiRex = p => `<div class="rexdit">${dinoSvg(myDino(), { xmas: noel })}<p>${esc(defiMot(p).rex)}</p></div>`;
const defiRang = r => picto(['or', 'argent', 'bronze'][r - 1]) || `<span class="mut">${r}</span>`;
/* Le résultat de la semaine passée : podium, gagnant, revanche. */
function defiResultat(res) {
  const tete = res.L.filter(x => x.v === res.L[0].v), titre = !res.sur ? tx('Résultat provisoire') : res.r === 1 ? tete.length > 1 ? tx('Égalité en tête !') : tx('Tu as gagné le défi !') : tete.length > 1 ? tx('Égalité en tête !') : tx('{n} gagne le défi', { n: esc(res.L[0].name) });
  const ordre = [1, 0, 2].filter(i => res.L[i]); // le premier au milieu, comme sur un vrai podium
  return `<section class="card podium" id="dres"><b>${titre}</b><p class="small mut">${periode(res.wk, Calc.addDays(res.wk, 6))}${res.sur ? '' : ` · ${tx('Tes amis n’ont pas tous ouvert l’appli depuis dimanche. Ce sera définitif demain.')}`}</p>
    <div class="pods">${ordre.map(i => { const x = res.L[i], r = 1 + res.L.filter(y => y.v > x.v).length; return `<div class="pod p${i + 1}">${dinoSvg(x.toi ? myDino() : dinoOf(x.dino), { xmas: false })}<span class="marche"><i aria-hidden="true">${picto(['or', 'argent', 'bronze'][r - 1])}</i><b>${x.toi ? tx('Toi') : esc(x.name)}</b><small>${nf(x.v)}</small></span></div>`; }).join('')}</div>
    ${res.r > 3 ? `<p class="small" style="margin-top:10px">${tx('Toi : place {a} sur {b}, {s} pas.', { a: res.r, b: res.n, s: nf(res.s) })}</p>` : ''}
    ${res.sur ? `<button class="btn" id="drev">${tx('Proposer une revanche')}</button><button class="btn ghost" id="dpar">${res.r === 1 ? tx('Partager ma victoire') : tx('Partager mon résultat')}</button><button class="btn link" id="dok" style="background:none">${tx('Ranger le résultat')}</button>` : ''}</section>`;
}
const defiHisto = L => { const v = L.filter(x => x.r === 1).length; return `<h2>${tx('Semaines passées')}</h2>${v ? `<p class="small mut">${txn(v, '{n} victoire', '{n} victoires')} · ${txn(L.length, '{n} défi terminé', '{n} défis terminés')}</p>` : ''}<section class="card list">${L.slice(0, 6).map(x => `<button class="frow" data-dw="${x.wk}"><span>${periode(x.wk, Calc.addDays(x.wk, 6))}<small>${tx('{n} pas', { n: nf(x.s) })}</small></span><b>${x.r < 4 ? defiRang(x.r) + ' ' : ''}${tx('{a} sur {b}', { a: x.r, b: x.n })}</b></button>`).join('')}</section>`; };
const defiRappel = () => NATIF ? `<section class="card" style="margin-top:12px"><label class="switch"><span><b>${tx('Rappels du défi')}</b><small>${tx('Deux par semaine au plus : le dimanche pour la dernière ligne droite, le lundi pour le résultat.')}</small></span><input type="checkbox" role="switch" id="drap" ${localStorage.getItem(RAPDEFI) ? 'checked' : ''}></label></section>` : '';
function defiBind(res) {
  if (res && $('#drev')) {
    $('#drev').onclick = () => giveText(res.r === 1 ? tx('J’ai gagné le défi de pas de la semaine dernière sur Dinokal. Tu prends ta revanche cette semaine ?') : tx('Bien joué pour la semaine dernière ! Je veux ma revanche au défi de pas sur Dinokal, tu es partant ?')).catch(() => {});
    $('#dpar').onclick = () => carteOuvre('defi', res.wk);
    $('#dok').onclick = () => { const c = defiCache(); if (c?.res) { c.res.vu = true; defiGarde(c); } $('#dres').remove(); };
  }
  view.querySelectorAll('[data-dw]').forEach(b => b.onclick = () => carteOuvre('defi', b.dataset.dw));
  if ($('#drap')) $('#drap').onchange = async e => {
    if (!e.target.checked) { await rappelOff(RAPDEFI); return toast(tx('Rappels du défi arrêtés')); }
    if (await rappelOn(RAPDEFI)) return toast(tx('Rappels du défi activés'));
    e.target.checked = false; toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000);
  };
}
/* Un ami touché dans le classement : nos deux dinos, nos chiffres côte à côte, un mot à lui envoyer. */
function duelFiche(r, retire) {
  const t = today(), wk = Calc.monday(t), avant = Calc.addDays(wk, -7), moi = Calc.friendStats(state, t), lui = r.stats || {}, d = document.createElement('dialog');
  const S = (st, w) => Calc.pasSemaine(st, w).v, ent = v => Math.min(Calc.pasOk(v), 999), deux = [[tx('Cette semaine'), S(moi, wk), S(lui, wk)], [tx('Semaine dernière'), S(moi, avant), S(lui, avant)], [tx('Séances cette semaine'), moi.sessions, lui.wk === wk ? ent(lui.sessions) : 0], [tx('Trophées'), moi.nb, ent(lui.nb)]];
  const e = deux[0][1] - deux[0][2];
  d.className = 'sheet duel'; d.setAttribute('aria-label', tx('Toi et {n}', { n: r.name }));
  d.innerHTML = `<div class="grab" aria-hidden="true"></div><div class="duoart" aria-hidden="true">${dinoSvg(myDino(), { xmas: false })}${dinoSvg(dinoOf(lui.dino), { xmas: false, cls: 'mina' })}</div>
    <table><thead><tr><th scope="col">${tx('Toi')}</th><td></td><th scope="col">${esc(r.name)}</th></tr></thead><tbody>${deux.map(([l, a, b]) => `<tr><td class="${a > b ? 'top' : ''}">${nf(a)}</td><th scope="row">${l}</th><td class="${b > a ? 'top' : ''}">${nf(b)}</td></tr>`).join('')}</tbody></table>
    <button class="btn" data-mot>${tx('Lui envoyer un message')}</button><button class="btn ghost" data-non>${tx('Fermer')}</button><button class="btn link danger" data-retire style="background:none">${tx('Retirer de mes amis')}</button>`;
  document.body.append(d); d.showModal();
  const close = f => { d.classList.add('out'); setTimeout(() => { d.remove(); f?.(); }, 200); };
  d.onclick = ev => {
    if (ev.target.closest('[data-mot]')) giveText(e < 0 ? tx('Plus que {e} pas entre nous au défi Dinokal. J’arrive ! 👀', { e: nf(-e) }) : e > 0 ? tx('Je suis devant au défi de pas Dinokal, de {e} pas. Tu viens me chercher ? 😄', { e: nf(e) }) : tx('On est à égalité au défi de pas Dinokal. Qui prend la tête ? 😄')).then(() => close(), () => {});
    else if (ev.target.closest('[data-retire]')) close(retire);
    else if (ev.target === d || ev.target.closest('[data-non]')) close();
  };
  d.oncancel = ev => { ev.preventDefault(); close(); };
}
/* Mon QR code, pour un ami à côté de moi : il le vise avec son appareil photo. */
function qrFiche(code, nom) {
  const d = document.createElement('dialog'); d.className = 'sheet essai'; d.setAttribute('aria-label', tx('Mon QR code'));
  d.innerHTML = `<div class="grab" aria-hidden="true"></div><b>${tx('Mon QR code')}</b><p class="small mut">${tx('Ton ami le vise avec l’appareil photo de son téléphone, et vous êtes dans le même défi.')}</p>${QR.svg(inviteUrl(code, nom), tx('Mon QR code'))}<p class="small mut">${tx('Montre-le seulement à quelqu’un que tu connais.')}</p><button class="btn ghost" data-non>${tx('Fermer')}</button>`;
  document.body.append(d); d.showModal(); mesure('invite');
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-non]')) close(); }; d.oncancel = e => { e.preventDefault(); close(); };
}
