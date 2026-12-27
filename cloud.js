/* Compte et sauvegarde en ligne (Supabase), sans bibliothèque.
   La clé ci-dessous est la clé publique du projet : elle est faite pour être dans une app.
   Chaque compte ne peut lire et modifier que sa propre ligne (règle RLS côté serveur). */
const Cloud = (() => {
  const BASE = 'https://cgvmlcwdcbvrrddnomoz.supabase.co', KEY = 'sb_publishable_tle-5zWO7dmFc348XVK5Eg_rSVdJaLs';
  const DEMO = 'demo@dinokal.com'; // compte des équipes de validation d'Apple et de Google : elles ne reçoivent pas nos e-mails, leur code est le mot de passe (10 chiffres) choisi dans Supabase. Données d'essai seulement.
  const AUTH = 'palier.auth', META = 'palier.sync', ESSAI = 'palier.essai';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein */ } };

  class CloudError extends Error { constructor(kind, status) { super(kind); this.kind = kind; this.status = status; } }

  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    let r;
    try {
      r = await fetch(BASE + path, {
        method, body: body === undefined ? undefined : JSON.stringify(body),
        headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(prefer ? { Prefer: prefer } : {}) }
      });
    } catch { throw new CloudError('offline'); }
    const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* réponse vide */ }
    if (!r.ok) throw Object.assign(new CloudError(r.status === 429 ? 'rate' : r.status === 402 ? 'premium' : r.status === 401 || r.status === 403 ? 'auth' : 'http', r.status), { why: data?.error || data?.error_code });
    return data;
  }

  const session = () => { const s = read(AUTH); return s?.rt && s.uid ? s : null; };
  function keep(d) {
    const s = { at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, uid: d.user?.id, email: d.user?.email, ...(d.user?.app_metadata?.providers?.includes('apple') ? { apple: 1 } : {}) }; // apple : à la suppression du compte, il faut aussi couper le lien chez Apple
    write(AUTH, s); return s;
  }
  let refresh = null; // un seul renouvellement à la fois : deux demandes en même temps se gêneraient
  async function token() {
    const s = session(); if (!s) throw new CloudError('signedout');
    if (s.exp - Date.now() > 60e3) return s.at;
    return refresh ||= (async () => {
      try { return keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.rt } })).at; }
      catch (e) { // seul un vrai refus du serveur déconnecte ; une panne (5xx), une surcharge (429) ou une coupure réseau, non
        if ([400, 401, 403].includes(e.status)) { if (session()?.rt === s.rt) write(AUTH, null); throw new CloudError('signedout'); }
        throw e;
      }
    })().finally(() => { refresh = null; });
  }

  /* Essai de l'IA sans compte : une session anonyme de Supabase, rangée à part. Elle ne sert qu'à la fonction « repas »
     (3 analyses, comptées par le serveur) : aucune donnée du suivi n'y est rattachée, et le serveur l'efface après 30 jours.
     Possible seulement si « Anonymous sign-ins » est activé dans Supabase : on le demande au serveur, sinon on propose le compte. */
  /* Les façons de se connecter ouvertes dans Supabase (Apple, Google, sans compte). Demandé une seule fois ; une panne n'est pas gardée. */
  let regl = null;
  const reglages = () => regl ||= call('/auth/v1/settings').then(r => r?.external || {}, e => { regl = null; throw e; });
  let essaiOk = null;
  const canTry = async () => { if (read(ESSAI)?.rt) return true; if (essaiOk === null) essaiOk = !!(await reglages().catch(() => null))?.anonymous_users; return essaiOk; };
  async function essaiToken() {
    const s = read(ESSAI);
    if (s && s.exp - Date.now() > 60e3) return s.at;
    let d = null;
    if (s) try { d = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.rt } }); } catch (e) { if (![400, 401, 403].includes(e.status)) throw e; }
    d ||= await call('/auth/v1/signup', { method: 'POST', body: { data: {} } });
    if (!d?.refresh_token) throw new CloudError('signedout');
    write(ESSAI, { at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000 });
    return d.access_token;
  }

  const langMail = lang => lang === 'es-MX' ? 'es' : lang; // langue des e-mails, gardée avec le compte ; l'e-mail espagnol sert aussi au Mexique

  return {
    CloudError, session, canTry, reglages,
    meta: () => read(META) || {},
    setMeta: m => write(META, m),
    sendCode: async (email, lang = 'fr') => email === DEMO ? null : call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true, data: { lang: langMail(lang) } } }),
    async verify(email, code) {
      let d;
      if (email === DEMO) d = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: code } });
      else try { d = await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: code } }); }
      catch (e) { if (e.kind === 'offline' || e.kind === 'rate') throw e; d = await call('/auth/v1/verify', { method: 'POST', body: { type: 'signup', email, token: code } }); }
      if (!d?.refresh_token) throw new CloudError('http');
      return keep(d);
    },
    /* Continuer avec Apple ou Google. r vient du téléphone (extension Connexion) : la preuve signée par Apple ou Google, que Supabase vérifie.
       Même adresse e-mail qu'un compte déjà créé par code : Supabase ouvre ce compte-là. */
    async entrer(provider, r, lang = 'fr') {
      const d = await call('/auth/v1/token?grant_type=id_token', { method: 'POST', body: { provider, id_token: r.token, nonce: r.nonce, ...(r.acces ? { access_token: r.acces } : {}) } });
      if (!d?.refresh_token) throw new CloudError('http');
      if (!d.user?.user_metadata?.lang) call('/auth/v1/user', { method: 'PUT', token: d.access_token, body: { data: { lang: langMail(lang) } } }).catch(() => {});
      return keep(d);
    },
    /* E-mail caché par Apple : la personne ajoute sa vraie adresse, pour retrouver son compte sur un Android. */
    emailChange: async email => { await call('/auth/v1/user', { method: 'PUT', token: await token(), body: { email } }); },
    async emailConfirme(email, code) { // faux : Supabase attend aussi le code envoyé à l'autre adresse
      const d = await call('/auth/v1/verify', { method: 'POST', body: { type: 'email_change', email, token: code } });
      if (!d?.refresh_token) return false;
      keep(d); return true;
    },
    /* Coupe le lien chez Apple avant de supprimer le compte (supabase/functions/apple) : Apple l'exige. */
    coupeApple: async code => call('/functions/v1/apple', { method: 'POST', token: await token(), body: { code } }),
    async signOut() { const s = session(); write(AUTH, null); write(META, null); if (s) call('/auth/v1/logout', { method: 'POST', token: s.at }).catch(() => {}); },
    /* Données du compte : { data, rev } ou null s'il n'y a encore rien. */
    async pull() { const rows = await call('/rest/v1/palier_data?select=data,rev', { token: await token() }); return rows?.[0] || null; },
    /* Seulement le numéro de version de la copie (quelques octets) : sert à savoir si elle a changé, sans la relire en entier. null s'il n'y a rien. */
    async rev() { const rows = await call('/rest/v1/palier_data?select=rev', { token: await token() }); return rows?.[0]?.rev ?? null; },
    /* Première copie. Faux si une copie existe déjà (créée ailleurs entre-temps). */
    async insert(data) {
      try { await call('/rest/v1/palier_data', { method: 'POST', token: await token(), body: { data, rev: 1 }, prefer: 'return=minimal' }); return true; }
      catch (e) { if (e.status === 409) return false; throw e; }
    },
    /* Remplace la copie seulement si personne ne l'a changée depuis la version rev. */
    async update(data, rev) {
      const rows = await call(`/rest/v1/palier_data?rev=eq.${rev}&select=rev`, { method: 'PATCH', token: await token(), body: { data, rev: rev + 1, updated_at: new Date().toISOString() }, prefer: 'return=representation' });
      return Array.isArray(rows) && rows.length > 0;
    },
    /* Amis : mon profil et ceux de mes amis (la règle du serveur ne renvoie rien d'autre). */
    async friends() { return await call('/rest/v1/palier_friend_profile?select=user_id,name,code,stats', { token: await token() }) || []; },
    /* Depuis quand on est amis : { ami: 'AAAA-MM-JJ' }. Demandé une fois par semaine, pour régler le défi. */
    async friendsSince() { return Object.fromEntries((await call('/rest/v1/palier_friendship?select=b,created_at', { token: await token() }) || []).map(r => [r.b, String(r.created_at).slice(0, 10)])); },
    async friendCreate(name, code, stats) {
      try { await call('/rest/v1/palier_friend_profile', { method: 'POST', token: await token(), body: { name, code, stats }, prefer: 'return=minimal' }); return true; }
      catch (e) { if (e.status === 409) return false; throw e; }
    },
    async friendStats(stats) { const s = session(); await call(`/rest/v1/palier_friend_profile?user_id=eq.${s.uid}`, { method: 'PATCH', token: await token(), body: { stats, updated_at: new Date().toISOString() }, prefer: 'return=minimal' }); },
    async friendName(name) { const s = session(); await call(`/rest/v1/palier_friend_profile?user_id=eq.${s.uid}`, { method: 'PATCH', token: await token(), body: { name }, prefer: 'return=minimal' }); },
    addFriend: async code => call('/rest/v1/rpc/add_friend', { method: 'POST', token: await token(), body: { friend_code: code } }),
    removeFriend: async uid => call('/rest/v1/rpc/remove_friend', { method: 'POST', token: await token(), body: { friend: uid } }),
    leaveFriends: async () => call('/rest/v1/rpc/leave_friends', { method: 'POST', token: await token(), body: {} }),
    /* Pas automatiques (Raccourci iPhone) : mon jeton, l'arrêt, et les pas reçus depuis une date. */
    stepToken: async (fresh = false) => call('/rest/v1/rpc/step_token', { method: 'POST', token: await token(), body: { fresh } }),
    stepStop: async () => call('/rest/v1/rpc/step_stop', { method: 'POST', token: await token(), body: {} }),
    stepsSince: async day => await call(`/rest/v1/palier_steps?select=day,steps&day=gte.${day}`, { token: await token() }) || [],
    /* Saisie rapide : la fonction « repas » découpe le texte en aliments + grammes (voir supabase/functions/repas). Sans compte : l'essai. */
    mealText: async (text, lang, image) => (await call('/functions/v1/repas', { method: 'POST', token: await (session() ? token() : essaiToken()), body: { text, ...(lang === 'es-MX' ? { lang: 'es', v: lang } : { lang }), ...(image ? { image } : {}) } }))?.items || [],
    stepUrl: tok => { let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* vieux navigateur : Paris */ } return `${BASE}/functions/v1/pas?t=${tok}${z ? '&z=' + encodeURIComponent(z) : ''}&n=`; },
    /* Mois offerts, Duo, offre à vie (supabase/offres.sql et functions/offres). « vie » et « infos » marchent sans compte. */
    offres: async (body, compte = true) => call('/functions/v1/offres', { method: 'POST', token: compte ? await token() : undefined, body }),
    offresInfos: () => call('/rest/v1/rpc/offres_infos', { method: 'POST', body: {} }),
    parrainActif: async () => call('/rest/v1/rpc/parrainage_actif', { method: 'POST', token: await token(), body: {} }), // « un jour de plus », rien d'autre
    bonusActiver: async () => call('/rest/v1/rpc/bonus_activer', { method: 'POST', token: await token(), body: {} }),
    duoQuitter: async () => call('/rest/v1/rpc/duo_quitter', { method: 'POST', token: await token(), body: {} }),
    /* Compteurs anonymes (js/mesure.js, supabase/mesure.sql) : sans jeton, donc sans lien avec un compte. */
    compte: (evts, os, lang) => call('/rest/v1/rpc/mesure', { method: 'POST', body: { evts, sys: os, langue: lang } }),
    async deleteAccount() { await call('/rest/v1/rpc/delete_me', { method: 'POST', token: await token(), body: {} }); write(AUTH, null); write(META, null); }
  };
})();
