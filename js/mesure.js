/* ---------- Mesure anonyme ---------- ÉTEINTE tant que MESURE est faux : rien n'est compté, rien n'est envoyé, rien ne s'affiche.
   Le but : savoir si les gens arrivent au bout du premier parcours, sans savoir qui ils sont.
   - Des compteurs par jour, rien d'autre : « 12 plans terminés aujourd'hui sur iPhone, en français ». Aucun identifiant, aucun compte,
     aucune adresse IP rangée, et jamais un poids, un repas, une photo ou un mot écrit.
   - Chaque événement compte une seule fois par téléphone. Ce qui est déjà compté est noté ici, sur le téléphone, et n'en sort pas.
   - Le retour après 1, 7 et 30 jours : c'est le téléphone qui sait depuis quand il est là, il envoie juste « j7 ».
   - On peut l'arrêter dans Réglages. Serveur : supabase/mesure.sql (la liste des événements y est fermée).
   Avant de l'allumer : accord de l'éditeur, SQL passé, page de confidentialité et fiches des stores mises à jour (README, « Mesure »). */
const MESURE = false;
const MES = 'palier.mesure', MES_NON = 'palier.mesurenon';
const MES_EVTS = ['plan', 'repas', 'ia', 'rex', 'invite', 'defi', 'carte', 'partage', 'premium', 'j1', 'j7', 'j30'];
const mesureOk = () => MESURE && !localStorage.getItem(MES_NON);
const mesLis = () => { try { const o = JSON.parse(localStorage.getItem(MES)); return o && Array.isArray(o.fait) && Array.isArray(o.file) ? o : null; } catch { return null; } };
let mesT;
function mesure(evt) {
  if (!mesureOk() || !MES_EVTS.includes(evt)) return;
  const o = mesLis() || { debut: today(), fait: [], file: [] }; if (o.fait.includes(evt)) return;
  o.fait.push(evt); o.file.push(evt); try { localStorage.setItem(MES, JSON.stringify(o)); } catch { return; }
  clearTimeout(mesT); mesT = setTimeout(mesureEnvoie, 4000); // plusieurs d'un coup : un seul envoi
}
/* À l'ouverture : est-on revenu le lendemain, au 7e, au 30e jour ? Une ouverture entre deux ne compte pas pour le jour manqué. */
function mesureJour() {
  if (!mesureOk()) return;
  const o = mesLis(); if (!o) { try { localStorage.setItem(MES, JSON.stringify({ debut: today(), fait: [], file: [] })); } catch { /* plein */ } return; }
  const n = Calc.diffDays(o.debut, today()); if (n === 1 || n === 7 || n === 30) mesure('j' + n); else if (o.file.length) mesureEnvoie();
}
async function mesureEnvoie() {
  const o = mesLis(); if (!mesureOk() || !o?.file.length) return;
  const file = o.file;
  try { await Cloud.compte(file, OS, lang); } catch { return; } // pas de réseau : à la prochaine ouverture
  const p = mesLis(); if (p) { p.file = p.file.filter(x => !file.includes(x)); localStorage.setItem(MES, JSON.stringify(p)); }
}
/* Réglages : l'interrupteur, seulement si la mesure est allumée. */
const mesureReglage = () => !MESURE ? '' : `<label class="switch" style="margin-top:14px"><span><b>${tx('Statistiques anonymes')}</b><small>${tx('Des compteurs sans nom ni identifiant, pour améliorer Dinokal. Jamais ton poids ni tes repas.')}</small></span><input type="checkbox" role="switch" id="mes" ${mesureOk() ? 'checked' : ''}></label>`;
function mesureBind() { const b = $('#mes'); if (b) b.onchange = () => { if (b.checked) localStorage.removeItem(MES_NON); else { localStorage.setItem(MES_NON, '1'); localStorage.removeItem(MES); } }; }
