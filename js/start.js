/* Démarrage : écouteurs globaux, mise à jour de l'app, puis premier affichage. Chargé en dernier. */
document.addEventListener('visibilitychange', () => { // passage à minuit, app restée ouverte
  if (document.hidden || seen === today()) return;
  if (food) return; // ne pas perdre une saisie en cours
  if (day === seen) day = today(); seen = today(); if (state && !draft && !login) render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && Cloud.session()) queueSync(0); });
let parti = 0; document.addEventListener('visibilitychange', () => { // de retour après une demi-heure : Rex dit bonjour, comme à l'ouverture
  if (document.hidden) { parti = Date.now(); return; }
  if (parti && Date.now() - parti > 18e5 && baladeOn()) setTimeout(() => { if (!document.hidden && !food && !$('#dlg').open) rexSalut(); }, 600);
});
addEventListener('focus', () => { if (Cloud.session() && Date.now() - (sync.at?.getTime() || 0) > 30e3) queueSync(0); }); // ordinateur : la page est restée visible derrière une autre fenêtre, on relit ce que le téléphone a noté
addEventListener('online', () => { if (Cloud.session()) queueSync(0); });
let lastW = innerWidth, plein = innerHeight; addEventListener('resize', () => {
  if (innerWidth !== lastW) { lastW = innerWidth; plein = 0; if (state && !draft && !login && !food && document.activeElement.tagName !== 'INPUT') render(false); }
  // Android : le clavier raccourcit la page, et la barre d'onglets remonterait juste au-dessus de lui. Cachée, elle laisse la place aux résultats.
  plein = Math.max(plein, innerHeight); document.body.classList.toggle('clavier', plein - innerHeight > 150 && !!document.activeElement?.matches('input,textarea'));
});
if (!NATIF && 'serviceWorker' in navigator) { // l'appli embarque ses fichiers : pas de service worker // nouvelle version : vérifiée à chaque retour dans l'app, appliquée dès qu'on n'est pas en train d'écrire
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  let fresh = false;
  const reload = () => { if (!fresh) return; const a = document.activeElement; if (a?.matches('input,textarea') || $('#dlg').open || oeufPont) return setTimeout(reload, 3000); location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; reload(); } });
}
if (location.hash.startsWith('#ami=')) { inviteGarde(location.hash); history.replaceState(null, '', location.pathname + location.search); } // lien d'invitation : …#ami=CODE.look.Prénom
noelApply();
langLoad().then(async () => { // la langue d'abord, pour que le premier écran soit dans la bonne langue
  load(); const repris = abimeReprend(); if (!state && await secoursReprend()) return; // mémoire vidée par le téléphone : la copie de secours revient, la page se relance
  tStatic(); brouillonReprend();
  gymRestore(); let retour = null; try { retour = sessionStorage.getItem('palier.retour'); sessionStorage.removeItem('palier.retour'); } catch { /* navigation privée */ }
  if (state && retour === 'reglages') { tab = 'profil'; pview = 'reglages'; } // on vient de changer de langue : on reste dans Réglages
  else if (state && invite() && !localStorage.getItem(INVVU)) { tab = 'profil'; fview = true; } // montrée une fois ; ensuite, une carte sur Jour
  pret = true; render(); if (Cloud.session()) queueSync(0);
  const avant = state && !state.acquis && (save(), state.acquis.length > 0); // suivi d'avant les récompenses de Rex : celles déjà méritées sont attribuées et fêtées
  if (state) { secours(); if (retour === 'secours' || repris) toast(tx('Données récupérées') + (Cloud.meta().uid && !Cloud.session() ? `. ${tx('Session expirée : reconnecte-toi.')}` : ''), 4000); }
  setTimeout(() => { // Rex arrive sur la barre, et parle si on vient d'ouvrir l'appli
    balade.lance(); if (!state || avant || retour || !localStorage.getItem(TOUR) || draft || login || mineur || $('#tour') || document.hidden || fview) return;
    if (baladeOn()) rexSalut(); else dinoReact('wave');
  }, 700);
  if (NATIF && !Cloud.session()) connexions(); // boutons Apple et Google : prêts avant l'écran de connexion
  if (NATIF) { ageVerif().catch(() => {}); santeSync().catch(() => {}); rappelPlan().catch(() => {}); aboRefresh().catch(() => {}); }
  mesureJour();
  setTimeout(() => loadFoods().catch(() => { /* hors ligne sans copie : réessayé à la recherche */ }), 1500);
});
