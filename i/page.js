/* Page d'invitation (dinokal.com/i/…), fabriquée par outils/invitation.mjs. Le code, le prénom et le look de Rex sont lus dans l'adresse,
   après le « # » : rien n'est envoyé, rien n'est enregistré, aucune mesure. Les textes sont dans la page (data-…), une page par langue. */
{
  const $ = q => document.querySelector(q), T = document.body.dataset, racine = new URL('..', document.currentScript.src).href, i = lienLire(location.hash.slice(1));
  // La page s'ouvre dans la langue de qui invite : si le téléphone parle une autre langue disponible, on y passe (le « # » suit).
  const ici = document.documentElement.lang, dispo = T.langues.split(' '), veut = (navigator.languages || [navigator.language]).map(l => dispo.find(x => x.toLowerCase() === l.toLowerCase()) || dispo.find(x => x === l.slice(0, 2).toLowerCase())).find(Boolean);
  if (veut && veut !== ici && !location.search.includes('fixe')) location.replace(`${racine}i/${veut === 'fr' ? '' : veut + '/'}${location.hash}`);
  const os = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : '';
  const REX = { c: 'vert', h: '', y: '', k: '', m: '' }, dino = (d, cls) => dinoSvg({ ...d, m: '' }, { xmas: false, dodo: false, cls });
  $('#duo').innerHTML = dino(i?.d || MINA, '') + dino(REX, 'mina');
  const suite = i ? lienEcrire(i) : '', web = racine + (suite ? '#ami=' + suite : ''), go = $('#go'), lien = os && BOUTIQUE[os], navi = () => { if (!siteFerme()) { $('#web').hidden = false; $('#web').href = web; } }; // « Continuer dans le navigateur » : seulement si le site est ouvert
  if (i) {
    if (i.n) $('h1').textContent = T.titre.replace('{n}', i.n);
    $('#code').textContent = i.c; $('#bloc').hidden = false;
    $('#copie').onclick = async e => { try { await navigator.clipboard.writeText(i.c); e.target.textContent = T.copie; } catch { getSelection().selectAllChildren($('#code')); } };
  } else { $('h1').textContent = T.bienvenue; $('#quoi').textContent = T.abime; }
  if (!lien) { go.textContent = i ? T.rejoindre : T.decouvrir; go.href = web; } // pas encore dans la boutique, ou sur un ordinateur : Dinokal marche dans le navigateur
  else if (os === 'android') { // un seul bouton : Chrome ouvre l'appli si elle est là, sinon Google Play
    go.textContent = i ? T.rejoindre : T.installer; go.href = suite ? `intent://i/${suite}#Intent;scheme=dinokal;package=com.dinokal.app;S.browser_fallback_url=${encodeURIComponent(lien)};end` : lien;
    navi(); if (i) $('#apres').hidden = false;
  } else { // iPhone : la page ne peut pas savoir si l'appli est installée. Le lien l'ouvre tout seul quand elle l'est ; ici, on installe puis on revient.
    go.textContent = T.installer; go.href = lien; navi();
    if (i) {
      const o = $('#ouvre'); o.hidden = $('#apres').hidden = false; o.href = 'dinokal://i/' + suite;
      go.addEventListener('click', () => document.addEventListener('visibilitychange', () => { if (!document.hidden) { o.className = 'btn'; go.className = 'btn ghost'; o.after(go); } })); // de retour de l'App Store : « Ouvrir » passe devant
    }
  }
}
