/* Page dinokal.com/app/, fabriquée par outils/telecharger.mjs : envoie chaque téléphone vers sa boutique. Rien n'est envoyé ni mesuré ;
   un seul repère, effacé en fermant l'onglet, évite de repartir vers la boutique quand la personne revient en arrière. */
{
  const $ = q => document.querySelector(q), MOTS = JSON.parse(document.body.dataset.mots), dispo = Object.keys(MOTS);
  const l = (navigator.languages || [navigator.language]).map(x => dispo.find(y => y.toLowerCase() === x.toLowerCase()) || dispo.find(y => y === x.slice(0, 2).toLowerCase())).find(Boolean) || 'en', T = MOTS[l];
  const os = telephone(), lien = os && BOUTIQUE[os], montre = (q, t) => { $(q).textContent = t; $(q).hidden = false; };
  const bouton = (nom, href, cls = 'btn') => { const a = document.createElement('a'); a.className = cls; a.href = href; a.textContent = nom; $('#boutons').append(a); };
  document.documentElement.lang = l; $('h1').textContent = T.promesse; $('#pied').textContent = T.pied;
  $('#duo').innerHTML = dinoSvg({ c: 'vert', h: '', y: '', k: '', m: '' }, { cls: 'hi wave', act: 'wave', xmas: false, dodo: false });
  if (lien) {
    bouton(T.installer, lien); montre('#aide', T.cherche);
    let deja = false; try { deja = sessionStorage.getItem('dinokal.parti'); sessionStorage.setItem('dinokal.parti', '1'); } catch { /* stockage refusé */ }
    if (!deja) setTimeout(() => { location.href = lien; }, 350); // le temps de voir Rex ; si le navigateur refuse, le bouton est là
  } else if (!os && (BOUTIQUE.ios || BOUTIQUE.android)) { // ordinateur
    if (BOUTIQUE.ios) bouton('App Store', BOUTIQUE.ios); if (BOUTIQUE.android) bouton('Google Play', BOUTIQUE.android);
    $('#qr').innerHTML = QR.svg('https://dinokal.com/app/', 'QR'); $('#qr').hidden = false; montre('#aide', T.scan);
  } else montre('#bientot', T.bientot);
  if (!siteFerme()) montre('#web', T.web);
}
