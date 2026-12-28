/* La boutique : ce qu'on peut avoir avec ses os. Un œuf de plus, ou des couleurs et des accessoires qui ne se trouvent que là. Les prix sont dans Calc (OEUF_PRIX, BOUTIQUE).
   Les os viennent des doubles, et de rien d'autre : ils ne se vendent pas, et Premium n'en donne pas. Un œuf reste une surprise, alors ses chances sont écrites avant l'achat.
   Ce fichier dessine l'onglet et ses fiches ; c'est jeu.js qui l'ouvre et qui enregistre (met, rafraichit, ouvre). */
const Boutique = (() => {
  const reste = 1 - NIVEAUX.reduce((a, N) => a + (N.sur ? 1 / N.sur : 0), 0); // Caillou : tout ce qui n'est pas plus rare
  const chance = n => propre(tx('1 sur {n}', { n: pont.nf(Math.round(n ? NIVEAUX[n].sur : 1 / reste)) }));
  const prix = n => `<span class="prix">${pont.os}${propre(pont.nf(n))}</span>`, manque = n => propre(txn(n, 'Il te manque 1 os.', 'Il te manque {n} os.'));
  function page() {
    const { os } = pont.compte(), eus = pont.eus();
    return `<div class="bourse">${pont.os}<b>${propre(pont.osDit(os))}</b><p>${propre(tx('Un double se change en os. Ils se gagnent, ils ne s’achètent pas avec de l’argent.'))}</p></div>
<button type="button" class="ligne" data-a="oeuf" aria-label="${propre(`${tx('Un œuf de plus')}, ${pont.osDit(pont.oeufPrix)}`)}">${pont.oeuf}<span><b>${propre(tx('Un œuf de plus'))}</b><small>${propre(tx('Voir les chances'))}</small></span>${prix(pont.oeufPrix)}</button>
<h3 style="background:${ENSEIGNE.c};color:${ENSEIGNE.encre}"><b>${propre(tx('Rien qu’ici'))}</b><span>${propre(tx('{a} sur {b}', { a: RAYON.filter(i => eus.includes(i)).length, b: RAYON.length }))}</span></h3>
<div class="grille">${RAYON.map(i => { const s = SKINS[i], p = pont.boutique[i], la = eus.includes(i); return `<button type="button" ${la ? `data-s="${i}" aria-pressed="${pont.porte(s.s, s.v)}"` : `data-a="${i}"`} aria-label="${propre(`${s.nom}, ${la ? tx('À toi') : pont.osDit(p)}`)}">${face(s, false, la ? tx('À toi') : p)}</button>`; }).join('')}</div>`;
  }
  /* la fiche : on voit l'objet sur son propre Rex, ou ce qu'il y a dans un œuf ; puis on achète, ou on lit combien il manque */
  let d = null;
  const ferme = () => { if (!d) return false; const f = d; d = null; f.classList.add('out'); setTimeout(() => f.remove(), Fx.calme ? 0 : 180); return true; };
  function ouvre(id, { met, rafraichit, oeuf }) {
    const s = SKINS[id], p = s ? pont.boutique[id] : pont.oeufPrix; let os = pont.compte().os, eu = false; ferme();
    const f = d = document.createElement('dialog'); f.className = 'fiche'; f.style.setProperty('--mb', document.getElementById('album').style.getPropertyValue('--mb'));
    const tableau = () => `<table><thead><tr><td></td><th scope="col">${propre(tx('Chance'))}</th><th scope="col">${propre(tx('Double'))}</th></tr></thead><tbody>${NIVEAUX.map((N, n) => `<tr><th scope="row"><span style="background:${N.c};color:${N.encre}">${propre(tx(N.nom))}</span></th><td>${chance(n)}</td><td>${pont.os}${propre(pont.nf(DOUBLON[n]))}</td></tr>`).join('')}</tbody></table><p>${propre(tx('Une carte que tu n’as pas sort plus souvent qu’un double.'))}</p>`;
    const rex = () => `<div class="montre" style="background:${s.fond}"><i style="background:${s.rond}"></i>${dinoSvg(dinoAvec(pont.dino(), s.s, s.v), { xmas: false, act: eu ? 'joy' : '', neuf: eu && s.s !== 'c' ? s.v : '', cls: eu ? 'joy' : '' })}</div>`;
    const pose = () => {
      f.setAttribute('aria-label', eu ? tx('C’est à toi !') : s ? s.nom : tx('Un œuf de plus'));
      f.innerHTML = `<div class="grab" aria-hidden="true"></div>${s ? rex() : ''}<h2>${propre(eu ? tx('C’est à toi !') : s ? s.nom : tx('Un œuf de plus'))}</h2>${s ? '' : tableau()}${eu || os >= p ? '' : `<p class="manque">${manque(p - os)}</p>`}
<div class="choix">${eu ? `<button type="button" class="b" data-met>${propre(tx('Mettre à Rex'))}</button>` : os >= p ? `<button type="button" class="b" data-oui aria-label="${propre(`${tx('Acheter')}, ${pont.osDit(p)}`)}">${propre(tx('Acheter'))}${prix(p)}</button>` : ''}<button type="button" class="b clair" data-non>${propre(tx('Fermer'))}</button></div>`;
    };
    pose(); document.getElementById('tel').append(f); f.showModal(); f.scrollTop = 0; // une fiche plus haute que l'écran s'ouvre par le haut
    f.onclick = v => {
      if (d !== f) return; // elle se referme : un deuxième appui n'achète pas deux fois
      const b = v.target.closest('button'); if (v.target === f || b?.matches('[data-non]')) { ferme(); return; } if (!b) return;
      if (b.matches('[data-met]')) { met(s); ferme(); rafraichit(); return; }
      if (!pont.achete(id)) { os = pont.compte().os; pose(); return; } // plus assez d'os, ou la mémoire du téléphone est pleine (l'appli l'a dit) : rien n'est parti
      Son.ouvre(); Son.nomme(6); Son.joue('carte', .5); pont.vibre([20, 30, 40]);
      if (!s) { ferme(); oeuf(); return; } eu = true; os -= p; pose(); f.querySelector('[data-met]').focus({ preventScroll: true }); rafraichit();
    };
    f.oncancel = v => { v.preventDefault(); ferme(); };
  }
  return { page, ouvre, ferme };
})();
