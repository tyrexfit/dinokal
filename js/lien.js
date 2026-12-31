/* ---------- Lien d'invitation au défi de pas ----------
   dinokal.com/i/#CODE.look.Prénom   (anciens liens, toujours acceptés : dinokal.com/#ami=CODE)
   Tout ce qui suit le « # » reste dans le téléphone : le navigateur ne l'envoie pas au serveur. Le code, le prénom choisi pour les amis
   et le look de Rex voyagent donc dans le lien, sans rien demander à la base avant que la personne accepte.
   Fichier partagé par l'appli et par la page i/ : aucune variable des autres fichiers. */
/* Les adresses des boutiques, à remplir le jour de la sortie avec outils/liens.mjs. Vides : la page ouvre Dinokal dans le navigateur. */
const BOUTIQUE = { ios: '', android: '' };
/* Le téléphone qui lit la page : 'ios', 'android', ou '' pour un ordinateur. */
const telephone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : '';
/* false : le site est fermé aux nouvelles personnes. dinokal.com montre alors une page d'attente (attente, js/quiz.js) et les pages légales ; qui a déjà un suivi dans ce
   navigateur, ou un compte, le retrouve comme avant. Fermé quelques heures le 30 décembre 2026 (v60), rouvert le soir même (v61). Pour changer : une nouvelle version.
   Jamais fermé dans l'appli, ni sur l'ordinateur où on la prépare (127.0.0.1). */
const SITE_OUVERT = true;
const siteFerme = () => !SITE_OUVERT && !globalThis.Capacitor?.isNativePlatform?.() && /(^|\.)dinokal\.(com|fr)$|\.github\.io$/.test(location.hostname);
/* Le look tient en 6 signes (5 dans les anciens liens) : la place de chaque valeur dans ces listes. Elles suivent Calc.DINO (vérifié par tests/lien.test.js) ;
   le 6e n'est écrit que s'il sert, pour que les versions déjà installées lisent encore nos liens. Une nouveauté s'ajoute à la fin, sinon les liens déjà envoyés montreraient un autre dino. 36 valeurs au plus par liste : un seul signe chacune. */
const LOOK = {
  c: ['vert', 'bleu', 'orange', 'violet', 'rose', 'rouge', 'jaune', 'turquoise', 'chocolat', 'gris', 'nuit', 'neige', 'citron', 'lavande', 'peche', 'bordeaux', 'massif'],
  h: ['', 'bandeau', 'casquette', 'envers', 'bonnet', 'couronne', 'cowboy', 'casque', 'aureole', 'toque', 'feu', 'cristal', 'royale', 'haut', 'fete'], y: ['', 'soleil', 'rondes', 'coeur', 'etoile', 'pixel', 'pirate', 'masque'],
  k: ['', 'medaille', 'chaine', 'noeud', 'echarpe', 'ceinture', 'defi', 'sac', 'cape', 'fusee', 'cravate', 'diamants', 'ailesdragon', 'ailes', 'bouee', 'baudruche'],
  m: ['haltere', '', 'eau', 'pomme', 'kettle', 'shaker', 'banane', 'ballon', 'or', 'coupe', 'fleur', 'epee', 'glace', 'crayon', 'baguette'],
  p: ['', 'tigre', 'requin', 'pasteque', 'dragon', 'lave', 'univers', 'ocean', 'amethyste', 'robot', 'ultime',
    'girafe', 'vache', 'fraise', 'ananas', 'glace', 'couchant', 'papa', 'arcenciel', 'tricot', 'disco', 'vitrail', 'origami', 'aquarium', 'eruption', 'pixel', 'meteorite', 'alien', 'trouNoir', 'soleil', 'lune', 'momie']
};
const lienNom = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
/* { c : code, n : prénom, d : dino } → « ABCD2345.13200.L%C3%A9a » */
const lienEcrire = ({ c, n, d }) => { const nom = lienNom(n); return c + (d || nom ? '.' + Object.keys(LOOK).map(k => Math.max(0, LOOK[k].indexOf(d?.[k] ?? '')).toString(36)).join('').replace(/^(.{5})0$/, '$1') : '') + (nom ? '.' + encodeURIComponent(nom).replace(/'/g, '%27') : ''); };
/* Lit un lien, un code seul, ou tout le message reçu. Rien de valable : null. Le prénom reste du texte, le look ne sort jamais des listes. */
function lienLire(t) {
  t = String(t || '').trim();
  const code = '[A-HJ-NP-Z2-9]{8}', suite = '(?:\\.([0-9a-z]{5,6})(?:\\.([^\\s#&?]*))?)?(?![0-9a-z])';
  const m = t.match(new RegExp(`(?:#ami=|/i/(?:[a-z]{2}(?:-[a-z]{2})?/)?#?)(${code})${suite}`, 'i')) || t.match(new RegExp(`^(${code})${suite}$`, 'i'))
    || t.replace(/[\s-]/g, '').match(new RegExp(`^(${code})$`, 'i')) || t.match(new RegExp(`(?:^|[^A-Z0-9])(${code})(?![A-Z0-9])`));
  if (!m) return null;
  let n = ''; try { n = lienNom(decodeURIComponent(m[3] || '')); } catch { /* prénom abîmé : on s'en passe */ }
  const d = m[2] && Object.fromEntries(Object.keys(LOOK).map((k, i) => [k, LOOK[k][parseInt(m[2][i], 36)] ?? LOOK[k][0]]));
  return { c: m[1].toUpperCase(), n, d: d || null };
}
