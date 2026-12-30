/* ---------- Mon dino : Rex dessiné par l'app, aux couleurs et accessoires de chacun ----------
   Les animations (respiration, clignement, saut de joie) sont pour tout le monde ; Premium débloque
   les couleurs et accessoires en plus. Les clés valides sont dans Calc.DINO (contrôlées à la sauvegarde). */
/* Le mien : sans Premium, un choix Premium redevient celui de base, sauf ce que j'ai trouvé dans les œufs ou acheté avec mes os. Celui d'un ami arrive déjà vérifié par son appli. */
const dinoOf = (d, vip = true, eus) => ({ ...DINO_DEF, ...Calc.cleanDino(d, vip, eus) });
const myDino = () => dinoOf(state?.dino || draft?.dino, premium, state?.eus || []); // draft : la couleur choisie dès le premier écran, avant le plan
/* Rex partout dans l'app : le dino de l'utilisateur, animé. */
const rex = (cls = '', dodo = false) => dinoSvg(myDino(), { cls, dodo });
/* Saut de joie (objectif atteint, nouveau look) : sur le dino visible à l'écran. */
function dinoHop(el = view.querySelector('.rex')) { if (!el) return; el.classList.remove('hop'); void el.getBoundingClientRect(); el.classList.add('hop'); }
/* Le dino entre en marchant en bas de l'écran, fait son geste (manger, soulever, sauter de joie,
   danser, coucou), se retourne et repart. En « court » (deuxième repas du jour et suivants), il passe juste la tête et croque.
   Jamais devant une saisie : il est sous le message et ne capte aucun toucher. */
/* Ce que Rex dit pendant ses réactions : une phrase au hasard, jamais deux fois la même d'affilée. */
const SAY = {
  wave: ['Salut ! Content de te revoir 🦖', 'Coucou ! On attaque ?', 'Te revoilà ! On fait quoi aujourd’hui ?'],
  joy: ['Pesée notée, bravo !', 'C’est noté ! La régularité paie.', 'Une pesée de plus dans la courbe 📈', 'Top, à demain sur la balance !'],
  eat: ['Miam, noté !', 'Bien vu, c’est dans le carnet.', 'Noté ! Bon appétit 😋', 'Et hop, repas noté !'],
  lift: ['Encore une de faite 💪', 'Séance notée, quelle machine !', 'Tes muscles te disent merci.', 'Quelle séance, bravo !'],
  dance: ['Objectif atteint, on danse !', 'Trop fort ! 🎉', 'Ça, c’est une belle journée !'],
  // à l'ouverture de l'appli (balade.js) : la première fois de la journée…
  matin: ['Bien dormi ?', 'Bonjour ! Comment ça va ?', 'Déjà debout ? Trop bien !'],
  midi: ['Comment ça va aujourd’hui ?', 'Te voilà ! Ça va ?', 'Salut ! Ta journée se passe bien ?'],
  soir: ['Alors, cette journée ?', 'Bonsoir ! Comment ça va ?', 'Te voilà ! Tu me racontes ?'],
  // …puis ce qu'il reste à noter
  pesee: ['Un petit tour sur la balance ?', 'Et ta pesée du matin ?'],
  plat: ['N’oublie pas de noter ton plat !', 'Tu manges quoi ? Raconte-moi.', 'Pense à noter ton repas 😋'],
  tard: ['Il est tard, non ? Au lit !', 'Moi, je vais bientôt dormir…'],
  oeuf: ['Un œuf t’attend ! On l’ouvre ?'],
  // quand on le touche
  touche: ['Hé, ça chatouille !', 'Encore !', 'Oui, c’est moi !', 'On fait la course ?'],
  // ses gags
  boum: ['Même pas mal !', 'Il était là, ce mur ?', 'Tu n’as rien vu.'], pompes: ['98… 99… 100 !'], atchoum: ['Atchoum !'], lance: ['Wouhou !', 'Encore, encore !', 'Je vole !']
};
function pickSay(act) {
  const L = SAY[act]; if (!L) return '';
  let i = Math.floor(Math.random() * L.length);
  if (L.length > 1 && i === pickSay[act]) i = (i + 1) % L.length;
  pickSay[act] = i; return tx(L[i]);
}
/* Petite vibration dans l'appli iPhone / Android : légère pour un geste, « réussite » pour une fête. Rien sur le web. */
function buzz(kind = 'light') {
  if (!NATIF) return;
  (kind === 'success' ? nat('Haptics', 'notification', { type: 'SUCCESS' }) : nat('Haptics', 'impact', { style: 'LIGHT' })).catch(() => {});
}
/* Écran Premium : Rex s'en va tout de suite, il cacherait le prix. */
function dinoStop() { balade.stop(); clearTimeout(dinoReact.t); clearTimeout(dinoReact.g); const el = $('#dreact'); if (el) { el.className = ''; el.innerHTML = ''; } }
function dinoReact(act, say, court) {
  if (abo || food?.z?.p === 'quiz' || balade.reagit(act, court ? '' : say ?? pickSay(act))) return; // dans les questions du menu, il cacherait « Continuer ». Ailleurs, il est déjà là, sur la barre : c'est lui qui réagit (balade.js). Sinon, il entre en marchant.
  const d = myDino(), m = { eat: 'fourchette', lift: 'haltere', wave: '' }[act] ?? d.m;
  let el = $('#dreact');
  if (!el) { el = document.createElement('div'); el.id = 'dreact'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  clearTimeout(dinoReact.t); clearTimeout(dinoReact.g);
  const words = court ? '' : say ?? pickSay(act), fin = ms => { dinoReact.t = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, ms); };
  el.innerHTML = `<span class="dw">${dinoSvg({ ...d, m }, { cls: court ? 'act' : 'act walk', act })}</span>${words ? `<b class="dsay">${esc(words)}</b>` : ''}`;
  el.className = ''; void el.offsetWidth; el.className = court ? 'tete' : 'in';
  const r = el.querySelector('.rex');
  dinoReact.g = setTimeout(() => { r.classList.remove('walk'); r.classList.add(act, 'go'); el.classList.add('talk'); if (act !== 'wave') buzz(); }, court ? 250 : 1000); // le geste, une fois arrivé
  if (court) return fin(1900);
  dinoReact.t = setTimeout(() => { r.classList.remove(act, 'go'); r.classList.add('walk'); el.className = 'out'; fin(1300); }, words ? 4600 : 4000);
}

/* ---------- Les fêtes : trophée, record, objectif atteint ----------
   Une carte au centre, des confettis, et Rex : il danse (trophée), soulève son haltère (record) ou saute de joie (objectif). Une à la fois : les suivantes attendent leur tour. */
const FETE_COLS = ['#2fb98a', '#ffc93c', '#8c82f2', '#ff6a3d', '#ee3e54'];
const feteQ = [];
function fete(o) { feteQ.push(o); feteShow(); }
function feteShow() {
  const o = feteQ[0]; if (!o || oeufPont || abo || $('#fete')) return; // un œuf ou l'écran Premium est ouvert : la fête attend qu'on en sorte (oeufs.js, render), elle les cacherait
  const el = document.createElement('div'); el.id = 'fete';
  const R = (a, b) => (a + Math.random() * (b - a)).toFixed(2), act = o.act || 'dance'; // chaque confetti a sa place, sa vitesse et son vent
  const conf = Array.from({ length: 34 }, (_, i) => `<i style="left:${R(-4, 100)}%;width:${R(6, 11)}px;height:${R(8, 15)}px;background:${FETE_COLS[i % 5]};border-radius:${i % 4 ? 2 : 9}px;animation-duration:${R(1.9, 3.6)}s;animation-delay:${R(0, 0.9)}s;--x:${R(-70, 70)}px;--r:${R(-900, 900)}deg"></i>`).join('');
  el.innerHTML = `<div class="fconf" aria-hidden="true">${conf}</div><div class="fcard" role="dialog" aria-modal="true" aria-labelledby="ftitle">
    <div class="ftop${o.neuf ? ' brille' : ''}${o.icon ? ' avec' : ''}">${dinoSvg(o.d || { ...myDino(), m: act === 'lift' ? 'haltere' : '' }, { cls: `act ${act} go fdino`, act, neuf: o.neuf, ...(o.d ? { xmas: false } : {}) })}${o.icon ? `<span class="ficon" aria-hidden="true">${o.icon}</span>` : ''}</div>
    ${o.sur ? `<p class="fsur">${esc(o.sur)}</p>` : ''}<h2 id="ftitle">${esc(o.title)}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}
    <button class="btn" id="fok">${esc(o.btn || tx('Super !'))}</button>${o.plus ? `<button class="btn ghost" id="fplus">${esc(o.plus)}</button>` : ''}${o.alt ? `<button class="btn ghost" id="falt">${esc(o.alt)}</button>` : ''}</div>`;
  document.body.appendChild(el);
  const close = then => { el.classList.add('out'); setTimeout(() => { el.remove(); feteQ.shift(); then?.(); feteShow(); }, 250); };
  el.querySelector('#fok').onclick = () => close(o.onOk);
  if (o.alt) el.querySelector('#falt').onclick = () => close(o.onAlt);
  if (o.plus) el.querySelector('#fplus').onclick = () => close(o.onPlus);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('#fok').focus({ preventScroll: true });
  buzz('success');
}

/* Pastille d'un ami : son dino dans un rond, contour doré si VIP. */
const dinoAvatar = (d, vip) => `<span class="dav${vip ? ' vip' : ''}">${dinoSvg({ ...dinoOf(d), m: '' }, { xmas: false, cls: 'fixe', vue: DINO_VB.ami })}${vip ? `<i>${tx('VIP')}</i>` : ''}</span>`;

/* Profil → Mon dino : aperçu en direct, couleurs et accessoires. */
const CROWN = `<svg class="crown" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 4 4l5 5 3-7 3 7 5-5 2 12z" fill="#ffc93c" stroke="#e9a81f" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="1.8" fill="#ee3e54"/></svg>`;
/* Une couleur ou un accessoire Premium, montré sur son propre Rex avant toute offre. Rien n'est enregistré. */
function dinoEssai(s, v) {
  const nom = tx(s === 'c' ? DINO_COL[v][0] : DINO_ACC[s][v]), d = document.createElement('dialog'); d.className = 'sheet essai'; d.setAttribute('aria-label', nom);
  d.innerHTML = `<div class="grab" aria-hidden="true"></div>${dinoSvg(dinoAvec(myDino(), s, v), { xmas: false, cls: 'big' })}<b>${nom}</b>${rareteDit(s, v)}<p class="small mut">${tx('Voilà Rex avec. Toutes les couleurs et tous les accessoires à couronne font partie de Premium.')}${oeufDans(s, v) ? ` ${tx('Tu peux aussi le trouver dans un œuf.')}` : ''}</p><button class="btn" data-oui>${tx('Découvrir Premium')}</button><button class="btn ghost" data-non>${tx('Garder mon Rex comme ça')}</button>`;
  document.body.append(d); d.showModal();
  const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-non]')) close(); else if (e.target.closest('[data-oui]')) { d.remove(); aboOpen(); } };
  d.oncancel = e => { e.preventDefault(); close(); };
}
function dinoView() {
  const d = myDino(), B = lesPrix(), prix = (s, v) => B.find(b => b.id === Calc.prixDe(s, v)), lock = (s, v) => !premium && !Calc.DINO_FREE[s].includes(v) && !prix(s, v) && !oeufA(s, v), cache = (s, v) => s === 'p' && v && !oeufA(s, v) || !!osPrix(s, v);
  const tile = (s, v, l, pic) => { const g = prix(s, v), o = cache(s, v), p = !g && !o && !Calc.DINO_FREE[s].includes(v) && !oeufA(s, v); return `<button type="button" class="dtile${p && !premium ? ' locked' : o && !osPrix(s, v) || g && !g.ok ? ' agagner' : ''}" data-ds="${s}" data-dv="${v}" aria-pressed="${dinoMet(d, s, v)}" aria-label="${tx(l)}${(r => r ? `, ${tx(r.nom)}` : '')(rareteDe(s, v))}${p ? `, ${tx('Premium')}` : osPrix(s, v) ? `, ${tx('Boutique')}, ${osDit(osPrix(s, v))}` : o ? `, ${tx('dans les œufs')}` : g && !g.ok ? `, ${tx('à gagner')}` : ''}">${pic}<small>${tx(l)}</small>${rareteDit(s, v)}${p ? CROWN : osPrix(s, v) ? OS_ICO : o ? OEUF_ICO : g ? PRIX_ICO : ''}</button>`; };
  const group = (s, title) => `<h2>${tx(title)}</h2><div class="dtiles" role="group" aria-label="${tx(title)}">${Object.entries(DINO_ACC[s]).filter(([v]) => !(cache(s, v) && Calc.OEUFS.slice(7).flat().includes('p:' + v))).sort(([a], [b]) => cache(s, a) - cache(s, b)).map(([v, l]) => tile(s, v, l, `<span class="dpic">${v ? dinoSvg({ ...DINO_DEF, c: d.c, h: '', m: '', [s]: v }, { xmas: false, vue: vueDe(s, v) }) : NONE}</span>`)).join('')}</div>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:12px"><button id="db" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Mon dino')}</h1></div>
    <div class="dstage">${dinoSvg(d, { xmas: false, cls: 'big' })}</div>
    <p class="mut small" style="text-align:center;text-wrap:balance;margin-top:8px">${tx('Tes amis le voient à côté de ton prénom dans le défi de pas.')}</p>
    <button class="btn ghost" id="dpart" style="margin-top:4px">${tx('Partager mon Rex')}</button>
    ${oeufCarte()}
    <h2>${tx('Couleur')}</h2><div class="dtiles dcols" role="group" aria-label="${tx('Couleur')}">${Object.entries(DINO_COL).map(([v, [l, b, e]]) => tile('c', v, l, `<i class="dsw" style="background:linear-gradient(${b} 66%,${e} 66%)"></i>`)).join('')}</div>
    ${group('p', 'Skins')}${group('h', 'Sur la tête')}${group('y', 'Sur les yeux')}${group('k', 'Au cou et au dos')}${group('m', 'Dans la main')}
    <p class="mut small dnote">${OEUF_ICO} ${tx('L’œuf marque les skins : ils se trouvent dans les œufs, ils ne s’achètent pas.')}</p>
    <p class="mut small dnote">${OS_ICO} ${tx('L’os marque ce qui s’achète à la boutique, avec les os de tes doubles.')}</p>
    <p class="mut small dnote">${PRIX_ICO} ${tx('La coupe marque les récompenses : elles se gagnent, elles ne s’achètent pas.')}</p>
    ${premium ? '' : `<p class="mut small dnote">${CROWN} ${tx('La couronne marque les couleurs et accessoires Premium.')}</p>`}`;
  oeufBind(); $('#dpart').onclick = () => carteOuvre('rex');
  $('#db').onclick = () => { pview = null; render(); };
  view.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => {
    const s = b.dataset.ds, v = b.dataset.dv, g = prix(s, v);
    if (g && !g.ok) return prixFiche(g);
    if (cache(s, v)) return oeufFiche(s, v);
    if (lock(s, v)) return ABO ? dinoEssai(s, v) : toast(tx('Réservé à Premium'));
    state.dino = dinoAvec(myDino(), s, v); save(); mesure('rex');
    pushStats().catch(() => {}); // tes amis voient le nouveau look
    dinoView(); dinoHop();
  });
}
