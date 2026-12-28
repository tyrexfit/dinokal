/* Mode jour ou mode nuit : comme le téléphone (auto), ou au choix de la personne (Profil → Réglages).
   Chargé dans le <head>, avant tout le reste : la page s'ouvre directement dans la bonne couleur. */
const MODE = 'palier.mode', FOND = { jour: '#c6efd8', nuit: '#08291f' }; // les mêmes que --bg (style.css)
const modeNuit = matchMedia('(prefers-color-scheme: dark)');
const modeChoix = () => { try { const v = localStorage.getItem(MODE); return v === 'jour' || v === 'nuit' ? v : 'auto'; } catch { return 'auto'; } };
function modeApply() {
  const c = modeChoix(), m = c === 'auto' ? modeNuit.matches ? 'nuit' : 'jour' : c;
  document.documentElement.dataset.mode = m;
  document.querySelectorAll('meta[name="theme-color"]').forEach(x => { x.content = FOND[m]; });
  // Dans l'appli : l'heure et la batterie se lisent sur le fond choisi, même s'il n'est pas celui du téléphone.
  const C = window.Capacitor; if (C?.isNativePlatform?.() && C.isPluginAvailable?.('StatusBar')) C.nativePromise('StatusBar', 'setStyle', { style: c === 'auto' ? 'DEFAULT' : m === 'nuit' ? 'DARK' : 'LIGHT' }).catch(() => {});
}
modeApply(); modeNuit.addEventListener?.('change', modeApply);

/* Le cadre autour du bouton choisi ne sert qu'au clavier. Sur iPhone, Safari l'affiche aussi quand une fiche s'ouvre après un simple toucher : la classe « doigt » le retire (style.css, oeuf/oeuf.css).
   w : la page à suivre, l'appli ou celle de l'œuf ; oui : on touche l'écran (ou la souris), jusqu'à la première touche du clavier. */
function suitDoigt(w, oui) {
  const met = x => w.document.documentElement.classList.toggle('doigt', x); met(oui);
  w.addEventListener('pointerdown', () => met(true), true);
  w.addEventListener('keydown', e => { if (e.key === 'Tab' || !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) met(false); }, true); // écrire dans un champ n'est pas se déplacer au clavier
}
suitDoigt(window, matchMedia('(pointer: coarse)').matches);
