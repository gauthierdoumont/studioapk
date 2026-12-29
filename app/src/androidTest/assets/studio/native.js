// Studio — pont avec l'appli Android : lecteur du téléphone, thèmes et page « Personnaliser ».
// Dans un navigateur, ce fichier ne fait rien : le site reste exactement le même.
// Créé par Gauthier Doumont
"use strict";

(function () {
  const pont = window.StudioNatif;
  if (!pont || typeof pont.postMessage !== "function") return;      // navigateur : rien à faire

  // ======================================================================
  //  Lecteur du téléphone, vu par player.js comme une balise <audio>
  // ======================================================================
  let ordre = 0;
  const envoyer = (t, d = {}) => { pont.postMessage(JSON.stringify({ t, ...d })); };
  const ordonner = (t, d = {}) => envoyer(t, { ...d, n: ++ordre });

  class Son extends EventTarget {
    constructor() {
      super();
      Object.assign(this, { src: "", paused: true, ended: false, duration: NaN, playbackRate: 1, volume: 1, preload: "", error: null,
        _pos: 0, _quand: 0, _joue: false, _charge: false });
      setInterval(() => { if (this._joue && !document.hidden) this.dire("timeupdate"); }, 250);
    }
    dire(n) { this.dispatchEvent(new Event(n)); }
    get currentTime() {
      const t = this._pos + (this._joue ? (performance.now() - this._quand) / 1000 : 0);
      return isFinite(this.duration) ? Math.min(t, this.duration) : t;
    }
    set currentTime(t) {
      this._pos = Math.max(0, t || 0); this._quand = performance.now(); this.ended = false;
      this.dire("seeking"); ordonner("position", { a: this._pos }); this.dire("timeupdate");
    }
    play() { this.paused = false; this.ended = false; ordonner("lire"); this.dire("play"); return Promise.resolve(); }
    pause() {
      if (this.paused) return;
      this._pos = this.currentTime; this._joue = false; this.paused = true; ordonner("pause"); this.dire("pause");
    }
    load() {}
    getAttribute() { return null; }
    removeAttribute(n) { if (n === "src") { this.src = ""; this._joue = false; this.paused = true; this._pos = 0; this.duration = NaN; } }
    // Titre envoyé au téléphone : l'affichage suit tout de suite, sans attendre sa réponse
    partir(duree, at, jouer) {
      Object.assign(this, { src: "natif", ended: false, duration: duree || NaN, _pos: at || 0, _quand: performance.now(), _joue: false, _charge: jouer, paused: !jouer });
      this.dire(jouer ? "play" : "pause"); if (jouer) this.dire("waiting");
    }
    recevoir(e) {
      this.src = e.i >= 0 ? "natif" : "";
      this.duration = e.duree || NaN; this._pos = e.pos || 0; this._quand = performance.now();
      const pause = !e.veut, avant = this.paused, chargeait = this._charge, jouait = this._joue;
      this.ended = !!e.fini; this._joue = !!e.joue; this._charge = !!e.charge; this.paused = pause;
      if (pause !== avant) this.dire(pause ? "pause" : "play");
      if (this._charge && !chargeait) this.dire("waiting");
      if (this._joue && (!jouait || chargeait)) this.dire("playing");
      this.dire("timeupdate");
    }
  }

  const N = window.Natif = {
    audio: new Son(), version: "", reglages: null, fichiers: new Set(), derniere: [], modesVus: "", attentes: new Map(),
    // branchés par player.js
    surRang() {}, surFile() {}, surMinuterie() {},
    _prets: [], pret: null,

    paquet(PL) {
      const rang = new Map(PL.queue.map((s, i) => [s, i]));
      const u = PL.unshuffled ? PL.unshuffled.map((s) => rang.get(s)).filter((i) => i !== undefined) : null;
      return { q: PL.queue, i: PL.pos, ctx: PL.ctx, melange: PL.shuffle, u };
    },
    marque: "",
    _marque: (c, melange) => `${c?.type}:${c?.id}:${!!melange}`,
    meme(PL) { return this.marque === this._marque(PL.ctx, PL.shuffle) && PL.queue.length === this.derniere.length && PL.queue.every((s, i) => s.id === this.derniere[i]); },
    noter(q, ctx, melange) { this.derniere = q.map((s) => s.id); this.marque = this._marque(ctx, melange); },
    charger(PL, jouer, at) {
      const s = PL.cur();
      this.modes(PL.repeat);
      if (this.meme(PL)) ordonner("aller", { i: PL.pos, a: at || 0, jouer });
      else { this.noter(PL.queue, PL.ctx, PL.shuffle); ordonner("charger", { ...this.paquet(PL), a: at || 0, jouer }); }
      this.audio.partir(s.duration, at, jouer);
    },
    synchro(PL) {
      this.modes(PL.repeat);
      if (!PL.queue.length || this.meme(PL)) return;
      this.noter(PL.queue, PL.ctx, PL.shuffle); ordonner("file", this.paquet(PL));
    },
    modes(repeter) {
      const lu = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
      const m = { repeter, volume: lu("studio.volume", 1), normaliser: lu("studio.normalize", true), enchainer: lu("studio.autoplay", true) };
      const txt = JSON.stringify(m);
      if (txt !== this.modesVus) { this.modesVus = txt; ordonner("modes", m); }
    },
    suivant() { ordonner("suivant"); },
    arreter() { this.derniere = []; ordonner("arreter"); },
    profil(id) { envoyer("profil", { id }); },
    dodo(v) { envoyer("dodo", { min: typeof v === "number" ? v : 0, titre: v === "track" }); },
    aime(id, oui) { envoyer("aime", { id, oui }); },
    telecharger(s) {
      return new Promise((ok, non) => { this.attentes.set(s.id, { ok, non }); envoyer("telecharger", { titre: s }); });
    },
    supprimer(id) { this.fichiers.delete(id); envoyer("supprimer", { id }); },
  };
  N.pret = new Promise((ok) => N._prets.push(ok));

  pont.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
    if (m.t === "bonjour") {
      N.version = m.version; N.reglages = m.reglages; N.fichiers = new Set(m.fichiers); N._prets.splice(0).forEach((f) => f());
    } else if (m.t === "etat") {
      if ((m.n || 0) < ordre) return;                 // réponse à un ordre déjà dépassé
      N.surRang(m.i, m.id); N.audio.recevoir(m);
    } else if (m.t === "file") {
      if ((m.n || 0) < ordre) return;
      const f = m.file;
      N.noter(f.q, f.ctx, f.melange); N.modesVus = "";
      N.surFile({ queue: f.q, unshuffled: f.u ? f.u.map((i) => f.q[i]).filter(Boolean) : null, pos: m.etat.i, ctx: f.ctx || null,
        shuffle: !!f.melange, repeat: m.etat.repeter }, { at: m.dodo || 0, endOfTrack: !!m.finDeTitre });
      N.audio.recevoir(m.etat);
    } else if (m.t === "telecharge") {
      const a = N.attentes.get(m.id); N.attentes.delete(m.id);
      if (m.erreur) a?.non(new Error(m.erreur)); else { N.fichiers.add(m.id); a?.ok(m.taille); }
    } else if (m.t === "dodo") { N.surMinuterie(); }
    else if (m.t === "message") { if (typeof toast === "function") toast(m.texte, m.erreur); }
    else if (m.t === "reglages") { N.reglages = m.reglages; dessinerAppli(); }
  };
  envoyer("bonjour");

  // ======================================================================
  //  Apparence (dans l'appli seulement)
  // ======================================================================
  const THEMES = {
    taverne: { nom: "Taverne", fond: "#1B1714", police: "Cinzel" }, clairiere: { nom: "Clairière", fond: "#121A16", police: "Fredoka" },
    arcade: { nom: "Arcade", fond: "#141428", police: "Baloo 2" }, minimal: { nom: "Minimal nuit", fond: "#0F1115", police: "Inter" },
  };
  const ACCENTS = ["", "#E8A33D", "#7BD389", "#FFC233", "#8B9CFF", "#FF8FA3", "#5CD6C0", "#F07F4F"];
  const SECTIONS = [["quick", "Raccourcis"], ["mix", "Tes mix et radios"], ["recents", "Écoutés récemment"], ["playlists", "Tes playlists"],
    ["artistes", "Tes artistes"], ["decouvrir", "À découvrir"], ["ajouts", "Derniers ajouts"], ["plus", "Les plus écoutés"]];
  const BOUTONS = [["lyrics", "Paroles"], ["queue", "File"], ["addpl", "Playlist"], ["radio", "Radio"]];
  const DEFAUT = { theme: "taverne", accent: "", accueil: SECTIONS.map(([k]) => k), caches: [], pochette: "arrondie", fondLecteur: "pochette",
    ouvrir: "art", boutons: BOUTONS.map(([k]) => k) };
  const CLE = "studio.perso.v1";
  const S = (() => {
    let d = {}; try { d = JSON.parse(localStorage.getItem(CLE)) || {}; } catch (_) {}
    const r = { ...DEFAUT, ...d };
    if (!THEMES[r.theme]) r.theme = DEFAUT.theme;
    for (const k of ["accueil", "caches", "boutons"]) if (!Array.isArray(r[k])) r[k] = DEFAUT[k].slice();
    if (!ACCENTS.includes(r.accent)) r.accent = "";
    r.accueil = r.accueil.filter((k) => DEFAUT.accueil.includes(k));
    for (const k of DEFAUT.accueil) if (!r.accueil.includes(k)) r.accueil.push(k);
    return r;
  })();
  N.perso = S;
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (_) {} };
  const html = document.documentElement;
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };

  let fondEnvoye = "";
  function appliquer() {
    const th = THEMES[S.theme];
    html.classList.add("natif");
    Object.assign(html.dataset, { theme: S.theme, pochette: S.pochette, fondlecteur: S.fondLecteur });
    if (S.accent) { html.style.setProperty("--amber", S.accent); html.style.setProperty("--amber-ink", lum(S.accent) > 0.2 ? "#17120E" : "#FFFFFF"); }
    else { html.style.removeProperty("--amber"); html.style.removeProperty("--amber-ink"); }
    for (const [k] of BOUTONS) html.classList.toggle(`sans-${k}`, !S.boutons.includes(k));
    if (fondEnvoye !== th.fond) { fondEnvoye = th.fond; envoyer("reglages", { fond: th.fond }); }
    rangerAccueil();
  }
  const css = document.createElement("link");
  css.rel = "stylesheet"; css.href = "/static/native.css" + (document.currentScript?.src.match(/\?.*$/)?.[0] || "");
  document.head.append(css);

  // Accueil : chaque bloc est reconnu par son titre, puis placé dans l'ordre choisi
  const TITRES = { "Tes mix et radios": "mix", "Écoutés récemment": "recents", "Tes playlists": "playlists", "Tes artistes": "artistes",
    "À découvrir": "decouvrir", "Derniers ajouts": "ajouts", "Les plus écoutés": "plus" };
  function rangerAccueil() {
    const box = document.getElementById("homeBody"); if (!box) return;
    for (const el of box.children) {
      const k = el.classList.contains("quick") ? "quick" : TITRES[el.querySelector("h2")?.textContent.trim()];
      if (!k) continue;
      el.style.order = S.accueil.indexOf(k);
      el.classList.toggle("perso-cache", S.caches.includes(k));
    }
  }

  // ======================================================================
  //  Page « Personnaliser »
  // ======================================================================
  const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let boite = null;
  const choix = (nom, valeurs, actif) => `<div class="p-choix" role="radiogroup" aria-label="${e(nom)}">${valeurs.map(([k, l]) =>
    `<button type="button" role="radio" aria-checked="${k === actif}" data-r="${nom}" data-v="${e(k)}">${e(l)}</button>`).join("")}</div>`;
  const lignes = (liste, noms, coche, type) => `<ul class="p-liste">${liste.map((k, i) => `<li>
      <label><input type="checkbox" data-c="${type}" data-k="${e(k)}"${coche(k) ? " checked" : ""}><span>${e(noms[k])}</span></label>
      <button type="button" data-m="${type}" data-k="${e(k)}" data-d="-1" aria-label="Monter ${e(noms[k])}"${i === 0 ? " disabled" : ""}>↑</button>
      <button type="button" data-m="${type}" data-k="${e(k)}" data-d="1" aria-label="Descendre ${e(noms[k])}"${i === liste.length - 1 ? " disabled" : ""}>↓</button></li>`).join("")}</ul>`;

  let ordreAuto = null;
  function dessiner() {
    boite.querySelector(".p-corps").innerHTML = `
      <h2>Style</h2>
      <div class="p-themes" role="radiogroup" aria-label="Style">${Object.entries(THEMES).map(([k, t]) =>
        `<button type="button" role="radio" aria-checked="${S.theme === k}" class="p-theme" data-theme="${k}" data-r="theme" data-v="${k}"><i></i><b>${t.nom}</b></button>`).join("")}</div>
      <h3>Couleur principale</h3>
      <div class="p-couleurs" role="radiogroup" aria-label="Couleur principale">${ACCENTS.map((c) =>
        `<button type="button" role="radio" aria-checked="${S.accent === c}" data-r="accent" data-v="${c}" aria-label="${c ? "Couleur " + c : "Couleur du style"}" style="${c ? `background:${c}` : ""}">${c ? "" : "Auto"}</button>`).join("")}</div>
      <h2>Écran d'accueil</h2><p class="muted small">Coche ce que tu veux voir et change l'ordre.</p>
      ${lignes(S.accueil, Object.fromEntries(SECTIONS), (k) => !S.caches.includes(k), "accueil")}
      <h2>Lecteur</h2>
      <h3>Pochette</h3>${choix("pochette", [["carree", "Carrée"], ["arrondie", "Arrondie"], ["vinyle", "Vinyle"]], S.pochette)}
      <h3>Fond</h3>${choix("fondLecteur", [["pochette", "Couleur de la pochette"], ["uni", "Couleur du style"]], S.fondLecteur)}
      <h3>À l'ouverture</h3>${choix("ouvrir", [["art", "Pochette"], ["lyrics", "Paroles"], ["queue", "File"]], S.ouvrir)}
      <h3>Boutons du bas</h3><div class="p-cases">${BOUTONS.map(([k, l]) =>
        `<label><input type="checkbox" data-c="boutons" data-k="${k}"${S.boutons.includes(k) ? " checked" : ""}><span>${l}</span></label>`).join("")}</div>
      <div id="pAppli"></div>
      <button type="button" class="ghost wide" data-a="defaut">Remettre le style d'origine</button>
      <p class="credit">Studio pour Android ${e(N.version)} · Créé par Gauthier Doumont</p>`;
    dessinerAppli();
  }
  function dessinerAppli() {
    const zone = boite?.querySelector("#pAppli"), r = N.reglages; if (!zone || !r) return;
    const noms = Object.fromEntries(r.possibles.map((o) => [o.id, o.nom]));
    if (!ordreAuto) ordreAuto = [...r.onglets, ...r.possibles.map((o) => o.id).filter((k) => !r.onglets.includes(k))];
    zone.innerHTML = `<h2>Android Auto</h2><p class="muted small">Les onglets affichés dans la voiture (4 au maximum).</p>
      ${lignes(ordreAuto, noms, (k) => r.onglets.includes(k), "auto")}
      <label class="p-bascule"><input type="checkbox" data-c="autoVoiture"${r.autoVoiture ? " checked" : ""}><span>Lancer la musique dès que la voiture est connectée</span></label>
      <h2>Téléphone</h2>
      <button type="button" class="ghost wide" data-a="batterie">${r.batterie ? "Batterie : déjà autorisé ✓" : "Ne jamais couper la musique (batterie)"}</button>
      <button type="button" class="ghost wide" data-a="adresse">Changer l'adresse du NAS</button>`;
  }
  const deplacer = (l, k, d) => { const i = l.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; };
  const envoyerAuto = () => envoyer("reglages", { onglets: ordreAuto.filter((k) => N.reglages.onglets.includes(k)) });

  function ouvrir() {
    if (!boite) {
      boite = document.createElement("div");
      boite.id = "perso"; boite.hidden = true; boite.setAttribute("role", "dialog"); boite.setAttribute("aria-label", "Personnaliser");
      boite.innerHTML = `<div class="p-tete"><h1>Personnaliser</h1><button type="button" class="primary" data-a="fermer">Terminé</button></div><div class="p-corps"></div>`;
      document.body.append(boite);
      boite.addEventListener("click", (ev) => {
        const b = ev.target.closest("button"); if (!b) return;
        if (b.dataset.a === "fermer") { history.back(); return; }
        if (b.dataset.a === "batterie") { envoyer("batterie"); return; }
        if (b.dataset.a === "adresse") { envoyer("adresse"); return; }
        if (b.dataset.a === "defaut") { Object.assign(S, JSON.parse(JSON.stringify(DEFAUT))); }
        if (b.dataset.r) S[b.dataset.r] = b.dataset.v;
        if (b.dataset.m === "accueil") deplacer(S.accueil, b.dataset.k, +b.dataset.d);
        if (b.dataset.m === "auto") { deplacer(ordreAuto, b.dataset.k, +b.dataset.d); envoyerAuto(); }
        redessiner(b);
      });
      boite.addEventListener("change", (ev) => {
        const c = ev.target, k = c.dataset.k, bascule = (l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]);
        if (c.dataset.c === "accueil") S.caches = bascule(S.caches);
        if (c.dataset.c === "boutons") S.boutons = bascule(S.boutons);
        if (c.dataset.c === "autoVoiture") envoyer("reglages", { autoVoiture: c.checked });
        if (c.dataset.c === "auto") {
          const o = N.reglages.onglets;
          if (c.checked && o.length >= 4) { c.checked = false; toast("Android Auto affiche 4 onglets au maximum : décoche-en un d'abord", true); return; }
          if (!c.checked && o.length <= 1) { c.checked = true; toast("Garde au moins un onglet", true); return; }
          N.reglages.onglets = bascule(o); envoyerAuto();
        }
        garder(); appliquer();
      });
    }
    ordreAuto = null; dessiner(); boite.hidden = false; document.body.classList.add("perso-ouvert");
    boite.scrollTop = 0; history.pushState({ perso: 1 }, "");
    boite.querySelector("[data-a=fermer]").focus({ preventScroll: true });
  }
  function redessiner(b) {
    garder(); appliquer();
    const y = boite.scrollTop, sel = ["r", "v", "m", "k", "d", "a"].filter((k) => b.dataset[k] !== undefined).map((k) => `[data-${k}="${CSS.escape(b.dataset[k])}"]`).join("");
    dessiner(); boite.scrollTop = y;
    boite.querySelector("button" + sel)?.focus({ preventScroll: true });
  }
  window.addEventListener("popstate", () => { if (boite && !boite.hidden) { boite.hidden = true; document.body.classList.remove("perso-ouvert"); } });

  document.addEventListener("DOMContentLoaded", () => {
    // Bouton dans la barre du haut + entrée dans « Mon profil »
    const b = document.createElement("button");
    b.type = "button"; b.className = "icon-btn perso-btn"; b.setAttribute("aria-label", "Personnaliser l'appli");
    b.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4"/></svg>`;
    b.onclick = ouvrir;
    document.getElementById("meBtn").before(b);
    const p = document.createElement("button");
    p.type = "button"; p.className = "primary"; p.textContent = "Personnaliser l'appli"; p.onclick = ouvrir;
    document.getElementById("switchBtn").before(p);
    new MutationObserver(rangerAccueil).observe(document.getElementById("homeBody"), { childList: true });
    rangerAccueil();
  });
  N.ouvrirPerso = ouvrir;
  appliquer();
})();
