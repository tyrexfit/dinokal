/* ---------- Cartes à partager ----------
   Des images au format story (1080 × 1920), dessinées sur le téléphone : rien ne part sur un serveur.
   Jamais de poids, de calories, de repas ni de mesures. L'évolution du poids et les protéines s'ajoutent seulement si la personne le demande.
   Jamais de prénom ni de code d'ami non plus : l'invitation s'envoie à part, à des proches. */
const CARTE_MIN = 3; // jours notés sur 7 : en dessous, il n'y a pas grand-chose à montrer
const carteOk = () => Calc.weekCard(state, today()).days >= CARTE_MIN;
let carteQ = { type: 'semaine' }, cartePoids = false, carteGrand = null, carteFile = null, moisCote = null; // moisCote : les cases choisies pour la carte du mois ; null, les 3 plus fortes
const carteSans = new Set(['prot']); // statistiques cachées sur la carte de la semaine
/* « 19–25 décembre » : chaque langue a sa façon d'écrire une période, le téléphone la connaît. */
function periode(a, b) {
  const D = s => new Date(s + 'T12:00'), o = { day: 'numeric', month: 'long', ...(b.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) };
  try { return new Intl.DateTimeFormat(LOC(), o).formatRange(D(a), D(b)); } catch { return tx('Du {a} au {b}', { a: dt(a), b: dt(b) }); }
}
/* Les statistiques de la semaine : { id, n : chiffre, t : ce que c'est, f : à quel point c'est fort (la plus forte passe en grand) }. */
function carteStats(c) {
  return [
    { id: 'jours', n: `${c.days}/7`, t: tx('jours notés'), f: c.days / 7 },
    c.sessions && { id: 'seances', n: nf(c.sessions), t: txn(c.sessions, 'séance de sport', 'séances de sport'), f: c.sessions / 4 },
    c.steps >= 1000 && { id: 'pas', n: nf(Math.floor(c.steps / 100) * 100), t: tx('pas'), f: c.steps / 70000 },
    c.streak > 7 && { id: 'serie', n: nf(c.streak), t: tx('jours de suite'), f: c.streak / 30 },
    c.prot >= 3 && { id: 'prot', n: `${c.prot}/7`, t: tx('jours avec assez de protéines'), f: 0 }
  ].filter(Boolean);
}
/* Ce qu'il faut dessiner, selon la carte. grand : la réussite en gros ; petits : 3 cases au plus ; fete : confettis et Rex rieur. */
const CARTES = {
  semaine: { nom: 'Ma semaine', ok: carteOk, fait() {
    const c = Calc.weekCard(state, today()), L = carteStats(c), g = L.find(s => s.id === carteGrand) || [...L].sort((a, b) => Math.min(1, b.f) - Math.min(1, a.f))[0];
    const petits = L.filter(s => s !== g && !carteSans.has(s.id)); if (cartePoids && c.change !== null) petits.unshift({ n: sw(c.change), t: tx('en une semaine') });
    return { titre: tx('Ma semaine avec Rex'), sous: periode(c.from, c.end), grand: g, petits, L, change: c.change, fete: c.days === 7, fin: c.end };
  } },
  mois: { nom: 'Mon mois', ok: () => moisOk(moisDefaut() || '0'), fait() {
    const c = moisCard(moisOk(carteQ.arg || '0') ? carteQ.arg : moisDefaut()), L = moisStats(c), F = [...L].sort((a, b) => Math.min(1, b.f) - Math.min(1, a.f)), g = L.find(s => s.id === carteGrand) || F[0], R = F.filter(s => s !== g);
    const petits = moisCote ? moisCote.map(id => R.find(s => s.id === id)).filter(Boolean) : R.slice(0, 3);
    return { titre: tx('Mon mois avec Rex'), sous: c.fini && c.from.endsWith('-01') ? moisNom(c.m) : periode(c.from, c.end), grand: g, petits, L, fete: c.fini, fin: c.m };
  } },
  defi: { nom: 'Mon défi', ok: () => !!state.defis?.length, fait() {
    const x = state.defis.find(y => y.wk === carteQ.arg) || state.defis[0], fin = Calc.addDays(x.wk, 6);
    return { titre: x.r === 1 ? tx('J’ai gagné le défi de pas !') : tx('Défi de pas terminé !'), sous: periode(x.wk, fin), grand: { n: nf(x.s), t: tx('pas en une semaine') }, petits: [{ n: tx('{a} sur {b}', { a: x.r, b: x.n }), t: tx('au classement') }], d: { k: 'defi' }, fete: x.r === 1, fin };
  } },
  record: { nom: 'Mon record', ok: () => !!Calc.dernierRecord(state, today()), fait() {
    const r = Calc.dernierRecord(state, today()), P = k => wt(k, imperial ? 0 : k % 1 ? 1 : 0);
    return { titre: tx('Nouveau record !'), sous: dt(r.d), grand: { n: P(r.k), t: exLbl(r.n) }, petits: [{ n: `× ${r.r}`, t: txn(r.r, 'répétition', 'répétitions') }, ...(r.k > r.avant[1] ? [{ n: `+${P(r.k - r.avant[1])}`, t: tx('de mieux qu’avant') }] : r.k === r.avant[1] ? [{ n: `+${nf(r.r - r.avant[0])}`, t: tx('de mieux qu’avant') }] : [])], d: { m: 'coupe' }, fete: true, fin: r.d };
  } },
  trophee: { nom: 'Trophée', ok: () => carteTrophees().length > 0, fait() {
    const L = carteTrophees(), b = L.find(x => x.id === carteQ.arg) || L[0];
    return { titre: b.prix ? tx('Récompense débloquée !') : tx('Trophée débloqué !'), sous: '', grand: { mot: b.prix ? prixNom(b) : bName(b), t: b.prix ? bName(b) : '' }, petits: [], icone: b.prix ? '' : b.id, d: b.prix ? { [b.prix[0]]: b.prix[1] } : {}, fete: true, b, tous: L };
  } },
  serie: { nom: 'Ma série', ok: () => Calc.serie(state, today()) >= 7, fait() {
    const n = Calc.serie(state, today()), t = today(), fin = Calc.serie({ entries: { ...state.entries, [t]: undefined } }, t) === n ? Calc.addDays(t, -1) : t;
    return { titre: tx('Ma série avec Rex'), sous: tx('Depuis le {d}', { d: dt(Calc.addDays(fin, 1 - n)) }), grand: { n: nf(n), t: tx('jours de suite') }, petits: [], fete: true, fin };
  } },
  rex: { nom: 'Mon Rex', ok: () => true, fait: () => ({ titre: tx('Voici mon Rex'), sous: '', grand: null, petits: [], seul: true, appel: tx('Et le tien, il ressemble à quoi ?') }) }
};
const carteTrophees = () => { const B = Calc.badges(state, today()).filter(b => b.ok && b.k !== 'kg'); return [...state.acquis || []].reverse().map(id => B.find(b => b.id === id)).filter(Boolean); }; // du plus récent au plus ancien ; les kilos ne se partagent pas
function carteOuvre(type, arg) { carteQ = { type, arg, retour: { tab, pview: pview === 'carte' ? null : pview, fview } }; tab = 'profil'; pview = 'carte'; abo = info = aview = fview = false; food = null; render(); }

const carteImg = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
/* Rex en image, en entier : le cadre s'agrandit quand sa tenue dépasse (crête en flammes, haut-de-forme, feuilles d'ananas). On le dessine d'abord en petit, pour voir jusqu'où elle va. */
async function carteRex(d, o) {
  const image = (x, y, l, n) => carteImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dinoSvg(d, { ...o, vb: `${x} ${y} ${l} ${l}` }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="200" height="200"', `width="${n}" height="${n}"`)));
  const N = 140, c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = N; q.drawImage(await image(-241, -482, 1400, N), 0, 0, N, N); // un point = 10 unités du dessin, le bas du cadre reste à 918
  const a = q.getImageData(0, 0, N, N).data; let g = N, dr = 0, h = N; for (let i = 0; i < N * N; i++) if (a[i * 4 + 3] > 24) { const x = i % N; if (x < g) g = x; if (x > dr) dr = x; h = Math.min(h, Math.floor(i / N)); }
  const x0 = g * 10 - 251, x1 = dr * 10 - 221, l = Math.max(970, 928 - (h * 10 - 482), x1 - x0); // de quoi tout voir, jamais plus serré que d'habitude
  return image(Math.round(Math.min(x0, Math.max(x1 - l, -26 - (l - 970) / 2))), Math.round(918 - l), Math.round(l), 1400);
}
async function carteDessine(c) {
  const W = 1080, H = 1920, M = W / 2, cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = W; cv.height = H;
  await Promise.all(['800 80px Rex', '400 40px RexT', '700 40px RexT'].map(f => document.fonts.load(f, 'Aé5'))).catch(() => {}); // la police de Rex, pour les titres et les grands chiffres (w = 'rex')
  const F = (n, w = 700) => `${w === 'rex' ? 800 : w} ${n}px ${w === 'rex' ? 'Rex' : 'RexT'}, -apple-system, system-ui, "Segoe UI", Roboto, sans-serif`;
  // Écrit en réduisant la taille si le texte est trop long (certaines langues le sont)
  const ecris = (t, px, py, n, w, max, col, al = 'center') => { do x.font = F(n, w); while (x.measureText(t).width > max && (n -= 2) > 20); x.fillStyle = col; x.textAlign = al; x.fillText(t, px, py); return x.measureText(t).width; };
  // Le même, sur deux lignes si ça aide. Renvoie la hauteur prise.
  const ecris2 = (t, px, py, n, w, max, col, min = n * 0.62) => {
    const mots = t.split(' '); x.font = F(n, w); if (x.measureText(t).width <= max || mots.length < 2) { ecris(t, px, py, n, w, max, col); return 0; }
    let best = null; for (let i = 1; i < mots.length; i++) { const a = mots.slice(0, i).join(' '), b = mots.slice(i).join(' '), l = Math.max(x.measureText(a).width, x.measureText(b).width); if (!best || l < best.l) best = { a, b, l }; }
    const s = Math.max(min, Math.min(n, n * max / best.l)); ecris(best.a, px, py, s, w, max, col); ecris(best.b, px, py + s * 1.12, s, w, max, col); return s * 1.12;
  };
  x.fillStyle = '#0e5b43'; x.fillRect(0, 0, W, H); // le vert de l'icône, à plat
  if (c.fete) { // confettis : toujours aux mêmes places, jamais sur les chiffres
    let s = 7; const R = (a, b) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
    for (let i = 0; i < 70; i++) { const y = i < 16 ? R(30, 240) : R(240, 1130), pres = y > 360 && y < 580, cote = i % 2 ? R(20, pres ? 60 : 230) : R(pres ? 1020 : 850, 1060); x.save(); x.translate(i < 16 ? R(30, 1050) : cote, y); x.rotate(R(0, 6)); x.globalAlpha = R(0.55, 0.95); x.fillStyle = FETE_COLS[i % 5]; const l = R(14, 24); x.beginPath(); x.roundRect(-l / 2, -l / 3, l, l * 0.62, i % 4 ? 4 : 12); x.fill(); x.restore(); }
  }
  /* Tout ce qui compte tient entre 270 et 1580 : le haut et le bas d'une story sont cachés par le nom du compte et la zone de réponse. */
  x.font = F(62, 'rex'); const lw = x.measureText('Dinokal').width, lx0 = M - (lw + 92) / 2, logo = await carteImg('icon-192.png').catch(() => null);
  if (logo) { x.save(); x.beginPath(); x.roundRect(lx0, 270, 72, 72, 18); x.clip(); x.drawImage(logo, lx0, 270, 72, 72); x.restore(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.beginPath(); x.roundRect(lx0, 270, 72, 72, 18); x.stroke(); }
  ecris('Dinokal', lx0 + (logo ? 92 : 46), 327, 62, 'rex', 500, '#fffaf0', 'left');
  const bas = ecris2(c.titre, M, 466, 122, 'rex', 940, '#fffaf0', 78); if (c.sous) ecris(c.sous, M, 526 + bas, 42, 500, 900, '#bfe3d2');
  // Rex prend la place qui reste au-dessus de la réussite
  const petits = c.petits.slice(0, 3), haut = (c.sous ? 544 : 486) + bas, sol = c.seul ? 1370 : petits.length ? 985 : 1130, T = Math.min(c.seul ? 860 : 620, sol - haut);
  const rx = await carteRex({ ...myDino(), ...c.d }, { dodo: false, xmas: c.d && Object.keys(c.d).length ? false : noel, joie: !!c.fete });
  const dx = c.icone ? T * 0.2 : 0; // avec un badge, Rex se pousse : rien ne cache son museau
  x.fillStyle = 'rgba(0,0,0,.26)'; x.beginPath(); x.ellipse(M - dx, sol - T * 0.045, T * 0.36, T * 0.045, 0, 0, 7); x.fill();
  x.drawImage(rx, M - T / 2 + T * 0.01 - dx, sol - T, T, T);
  if (c.icone) { const b = await badgeImg(c.icone), l = 250; x.drawImage(b, Math.min(M - dx + T * 0.44, W - 60 - l), sol - T * 0.8 - l / 2, l, l); }
  if (c.grand?.mot) { const y = 1268, b = ecris2(c.grand.mot, M, y, 116, 'rex', 900, '#ffc93c'); if (c.grand.t) ecris(c.grand.t, M, y + b + 72, 50, 600, 900, '#fffaf0'); }
  else if (c.grand) { const y = petits.length ? 1145 : 1320; ecris(c.grand.n, M, y, petits.length ? 200 : 260, 'rex', 920, '#ffc93c'); ecris(c.grand.t, M, y + 88, 52, 700, 900, '#fffaf0'); }
  if (petits.length) {
    const n = petits.length, e = 20, w = n === 1 ? 420 : (W - 200 - e * (n - 1)) / n, x0 = M - (w * n + e * (n - 1)) / 2;
    petits.forEach((s, i) => { const px = x0 + i * (w + e); x.fillStyle = 'rgba(255,255,255,.11)'; x.beginPath(); x.roundRect(px, 1272, w, 164, 32); x.fill(); ecris(s.n, px + w / 2, 1344, 66, 'rex', w - 36, '#fffaf0'); ecris2(s.t, px + w / 2, 1386, 32, 600, w - 32, '#bfe3d2'); });
  }
  ecris(c.appel || tx('Rejoins-moi sur Dinokal'), M, c.seul ? 1472 : 1510, c.seul ? 54 : 46, 700, 920, '#fffaf0'); ecris('dinokal.com', M, c.seul ? 1536 : 1566, 40, 600, 600, '#7be8c1');
  const blob = await new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image')), 'image/png'));
  return new File([blob], `dinokal-${carteQ.type}${c.fin ? '-' + c.fin : ''}.png`, { type: 'image/png' });
}
/* Le lien d'invitation, à part de la carte : il contient le code d'ami. */
async function inviterVite(b) {
  const s = Cloud.session(); if (!s || !localStorage.getItem(FON)) { tab = 'profil'; pview = null; fview = true; return render(); } // compte, puis prénom : l'écran du défi les demande
  b.disabled = true;
  try { const me = (await Cloud.friends()).find(r => r.user_id === s.uid); if (me) await inviter(me.code, me.name); else { pview = null; fview = true; render(); } }
  catch { toast(tx('Impossible pour l’instant. Réessaie.')); }
  b.disabled = false;
}
function carteView() {
  if (!CARTES[carteQ.type]?.ok()) carteQ = { ...carteQ, type: carteOk() ? 'semaine' : 'rex', arg: null };
  const T = carteQ.type, dispo = Object.keys(CARTES).filter(k => CARTES[k].ok()), c = CARTES[T].fait();
  const puce = (k, v, l, on) => `<button type="button" class="puce" data-${k}="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
  const choix = c.L ? `<p class="small mut puct">${tx('En grand')}</p><div class="puces" role="group" aria-label="${tx('En grand')}">${c.L.map(s => puce('grand', s.id, s.t, s === c.grand)).join('')}</div>
      <p class="small mut puct">${tx('À côté')}</p><div class="puces" role="group" aria-label="${tx('À côté')}">${c.L.filter(s => s !== c.grand).map(s => puce('cote', s.id, s.t, T === 'mois' ? c.petits.includes(s) : !carteSans.has(s.id))).join('')}</div>
      ${(c.change ?? null) === null ? '' : `<section class="card" style="margin-top:14px"><label class="switch"><span><b>${tx('Montrer l’évolution de mon poids')}</b><small>${tx('Seulement la différence sur la semaine, jamais ton poids.')}</small></span><input type="checkbox" role="switch" id="cpoids" ${cartePoids ? 'checked' : ''}></label></section>`}`
    : T === 'trophee' && c.tous.length > 1 ? `<div class="puces" role="group" aria-label="${tx('Trophées')}" style="margin-top:14px">${c.tous.slice(0, 12).map(b => puce('tro', b.id, b.prix ? prixNom(b) : bName(b), b === c.b)).join('')}</div>` : '';
  view.innerHTML = `${subHead(tx('Partager'))}<div class="puces defile" role="group" aria-label="${tx('Choisir une carte')}">${dispo.map(k => puce('carte', k, tx(CARTES[k].nom), k === T)).join('')}</div>
    <div class="cartev"><p class="mut" role="status">${tx('Chargement…')}</p></div>
    <button class="btn" id="cgo" style="margin-top:14px" disabled>${tx('Partager')}</button>
    <p class="mut small" style="margin-top:10px;text-align:center">${tx('En story ou dans un message. L’image est créée sur ton téléphone : rien n’est envoyé à Dinokal.')}</p>${choix}
    <section class="card" style="margin-top:16px"><b>${tx('Tu veux défier un ami ?')}</b><p class="small mut" style="margin:4px 0 12px">${tx('Le lien d’invitation contient ton code d’ami. Envoie-le à tes proches plutôt que dans une story publique.')}</p><button class="btn ghost" id="cinv">${tx('Envoyer mon lien')}</button></section>`;
  $('#pb').onclick = () => { const r = carteQ.retour; carteQ = { type: 'semaine' }; if (r) ({ tab, pview, fview } = r); else pview = 'bilan'; render(); };
  const box = view.querySelector('.cartev'), go = $('#cgo');
  (async () => {
    carteFile = null;
    try {
      const f = await carteDessine(c); if (!box.isConnected) return;
      const im = new Image(), g = c.grand; im.alt = [c.titre, c.sous, g ? `${g.mot || g.n} ${g.t}`.trim() : '', ...c.petits.slice(0, 3).map(s => `${s.n} ${s.t}`)].filter(Boolean).join(', '); im.src = URL.createObjectURL(f); im.onload = () => URL.revokeObjectURL(im.src);
      box.replaceChildren(im); carteFile = f; go.disabled = false; mesure('carte'); // prête avant l'appui : le partage doit partir tout de suite après le doigt
    } catch { if (box.isConnected) box.innerHTML = `<p>${tx('L’image n’a pas pu être créée. Réessaie dans un instant.')}</p>`; }
  })();
  const redo = () => { const y = scrollY; carteView(); scrollTo(0, y); };
  if ($('#cpoids')) $('#cpoids').onchange = e => { cartePoids = e.target.checked; redo(); };
  view.querySelectorAll('.puce').forEach(b => b.onclick = () => {
    const o = b.dataset;
    if (o.carte) { carteQ = { ...carteQ, type: o.carte, arg: null }; return redo(); }
    if (o.tro) { carteQ.arg = o.tro; return redo(); }
    if (o.grand) carteGrand = o.grand; else if (T === 'mois') { const on = c.petits.map(s => s.id); moisCote = on.includes(o.cote) ? on.filter(x => x !== o.cote) : [...on, o.cote].slice(-3); } else if (carteSans.has(o.cote)) carteSans.delete(o.cote); else carteSans.add(o.cote);
    redo();
  });
  $('#cinv').onclick = e => inviterVite(e.currentTarget);
  go.onclick = () => carteFile && giveFile(carteFile).then(ok => { if (ok) mesure('partage'); });
}
