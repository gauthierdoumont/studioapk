// Studio — le lecteur façon Spotify : lecture, pages, recherche, téléchargements hors connexion.
// Créé par Gauthier Doumont
"use strict";

(function () {
  // ======================================================================
  //  Petites aides
  // ======================================================================
  const ICONS = {
    play: "M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z",
    pause: "M7 4h3.5v16H7zM13.5 4H17v16h-3.5z",
    next: "M5 5.5v13a1 1 0 0 0 1.6.8L15 13v5.5h3v-13h-3V11L6.6 4.7A1 1 0 0 0 5 5.5z",
    prev: "M19 5.5v13a1 1 0 0 1-1.6.8L9 13v5.5H6v-13h3V11l8.4-6.3a1 1 0 0 1 1.6.8z",
    shuffle: "M16 4h4v4M4 20 20 4M20 16v4h-4M15 15l5 5M4 4l5 5",
    repeat: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4",
    heart: "M12 20.5s-7.6-4.6-9.6-9.3C1.1 8.1 3.2 4.5 6.9 4.5c2 0 3.6 1.1 4.4 2.6h1.4c.8-1.5 2.4-2.6 4.4-2.6 3.7 0 5.8 3.6 4.5 6.7-2 4.7-9.6 9.3-9.6 9.3z",
    more: "M12 5.5h.01M12 12h.01M12 18.5h.01",
    down: "M6 9l6 6 6-6",
    back: "M15 5l-7 7 7 7",
    dl: "M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14",
    dlok: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM8 12.5l3 3 5-6",
    lyrics: "M12 14.5a3 3 0 0 0 3-3v-6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM18.5 11.5a6.5 6.5 0 0 1-13 0M12 18v3",
    queue: "M4 6h13M4 11h13M4 16h7M16 14v7l5-3.5z",
    addpl: "M4 6h13M4 11h13M4 16h7M18 13v8M14 17h8",
    radio: "M3.5 9.5h17v11h-17zM7.5 9.5l9-6M8 15h.01M13 13.5h4M13 17h4",
    album: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    artist: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0",
    plus: "M12 5v14M5 12h14",
    check: "M5 12.5l4.5 4.5L19 7",
    close: "M6 6l12 12M18 6 6 18",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
    next2: "M4 12h12M12 6l6 6-6 6",
    vol: "M4 9.5h3.5L12 5v14l-4.5-4.5H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11",
    mute: "M4 9.5h3.5L12 5v14l-4.5-4.5H4zM16 9.5l5 5M21 9.5l-5 5",
    yt: "M4 7.5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM10 9v6l5-3z",
    note: "M9 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM9 18.5V5l11-2v13M20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
    alert: "M12 8v5M12 16.5h.01M12 3 2 20h20z",
    spin: "M12 3a9 9 0 1 0 9 9",
    moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  };
  const FILLED = new Set(["play", "pause", "next", "prev"]);
  const ico = (n, cls = "") =>
    `<svg class="i${FILLED.has(n) ? " f" : ""}${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
  const enc = encodeURIComponent;
  const cover = (id, size) => (!id ? "" : /^https?:\/\//.test(id) ? id : `/api/cover?id=${enc(id)}&size=${size}`);
  const absUrl = (u) => (/^https?:\/\//.test(u) ? u : location.origin + u);
  const img = (id, size, cls = "") => id
    ? `<img class="${cls}" src="${esc(cover(id, size))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
    : `<span class="${cls} ph-ico">${ico("note")}</span>`;
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const fmtLong = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m || (s ? 1 : 0)} min`; };
  const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
  const shuffleArr = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  };

  const P = {
    me: null, offline: false, inited: false, lists: new Map(), listSeq: 0, pageToken: 0,
    pageCache: new Map(), playlists: null, yt: new Map(), ytPoll: null, libTab: "playlists",
    libSort: { albums: "newest", titres: "title" }, search: { q: "", token: 0 },
  };

  // Une liste de titres affichée = une entrée du registre (pour lire/ouvrir le menu au clic)
  function regList(songs, ctx) {
    const key = "l" + (++P.listSeq);
    P.lists.set(key, { songs, ctx });
    if (P.lists.size > 80) P.lists.delete(P.lists.keys().next().value);
    return key;
  }
  function regYt(items) {
    const key = "y" + (++P.listSeq);
    P.lists.set(key, { yt: items });
    return key;
  }

  // ======================================================================
  //  Moteur de lecture
  // ======================================================================
  // Dans l'appli Android, le son est joué par le téléphone lui-même (native.js) ; ailleurs, par la page.
  const NAT = window.Natif || null;
  const audio = NAT ? NAT.audio : $("#audio");
  const PL = {
    queue: [], pos: -1, shuffle: false, unshuffled: null, repeat: "off", ctx: null,
    loadedId: null, resumeAt: 0, errors: 0, scr: null, buffering: false, lastSave: 0, waitingFor: 0,
    loadToken: 0, pre: null, curBlob: null, preBusy: false, autoDone: new Set(), autoPending: null, gen: 0,
    preCtl: null, preFailed: new Set(), source: null,
    cur() { return this.queue[this.pos] || null; },
  };
  // Titre recommandé (pas encore dans ta musique) → objet « titre » écoutable par le lecteur
  const ytSong = (r) => r.song_id
    ? { id: r.song_id, title: r.title, artist: r.artist || "", album: r.album || "", duration: r.duration || 0, coverArt: `mf-${r.song_id}` }
    : { id: `yt:${r.video_id}`, yt: r.video_id, title: r.title, artist: r.artist || "", album: r.album || "",
        duration: r.duration || 0, coverArt: r.thumbnail || `https://i.ytimg.com/vi/${r.video_id}/hqdefault.jpg`,
        url: r.url || `https://music.youtube.com/watch?v=${r.video_id}` };
  const asYt = (s) => ({ video_id: s.yt, title: s.title, artist: s.artist, album: s.album, duration: s.duration,
    thumbnail: s.coverArt, url: s.url });
  const isPlaying = () => !audio.paused && !audio.ended && !!audio.src;
  const playable = (s) => !P.offline || OFF.hasSong(s.id);

  function playList(songs, start = 0, ctx = null, opts = {}) {
    let list = songs.filter(Boolean);
    if (P.offline) {
      const first = list[start];
      if (first && !playable(first)) { toast("Ce titre n'est pas téléchargé sur cet appareil", true); return; }
      list = list.filter(playable);
      start = Math.max(0, list.indexOf(first));
      if (!list.length) { toast("Rien de téléchargé ici sur cet appareil", true); return; }
    }
    if (!list.length) return;
    if (opts.shuffle !== undefined) PL.shuffle = opts.shuffle;
    PL.ctx = ctx; PL.unshuffled = null; PL.gen++;     // nouvelle file : les préparations en cours sont périmées
    if (PL.shuffle) {
      const firstIdx = opts.randomStart ? Math.floor(Math.random() * list.length) : start;
      const first = list[firstIdx];
      const rest = shuffleArr(list.filter((_, k) => k !== firstIdx));
      PL.unshuffled = list.slice();
      PL.queue = [first, ...rest]; PL.pos = 0;
    } else { PL.queue = list.slice(); PL.pos = start; }
    loadCurrent(true);
  }

  function setSource(url, autoplay) {
    PL.waitingFor = 0;                             // plus en préparation
    audio.preload = "auto";
    audio.src = url;
    applyGain();
    if (autoplay) {
      audio.play().catch(onPlayReject);
      try { navigator.mediaSession.playbackState = "playing"; } catch (_) {}
    }
  }
  function loadCurrent(autoplay, at = 0) {
    const s = PL.cur();
    if (!s) return;
    const token = ++PL.loadToken;
    if (NAT) {                                     // appli Android : la file entière part au lecteur du téléphone
      PL.waitingFor = 0; PL.loadedId = s.id; PL.resumeAt = 0; PL.scr = null;
      PL.source = natSource(s);
      NAT.charger(PL, autoplay, at);
      renderPlayer(); markPlaying(); save(true);
      if (!$("#npLyrics").hidden) showLyrics();
      if (!$("#npQueue").hidden) renderQueue();
      return;
    }
    if (autoplay && document.hidden) bridgeStart();
    PL.loadedId = s.id;
    PL.resumeAt = at;
    if (PL.preCtl && PL.pre && PL.pre.id !== s.id && PL.queue[nextIndex()]?.id !== PL.pre.id) {
      PL.preCtl.abort(); PL.preCtl = null;
    }
    const pre = PL.pre && PL.pre.id === s.id && PL.pre.url ? PL.pre : null;
    const oldBlob = PL.curBlob;
    PL.curBlob = pre ? pre.url : null;
    if (pre) PL.pre = null;
    if (pre) { PL.source = pre.source || "nas"; setSource(pre.url, autoplay); }   // déjà en mémoire : enchaînement immédiat
    else if (OFF.hasSong(s.id)) {                  // téléchargé sur ce téléphone : lu d'ici, sans passer par le NAS
      PL.source = "phone";
      // Le lecteur n'est PAS vidé pendant la préparation (sinon Android peut endormir Studio écran éteint)
      audio.pause(); PL.waitingFor = token;
      PL.buffering = true;
      localUrl(s).then((url) => {
        if (token !== PL.loadToken) { if (url) URL.revokeObjectURL(url); return; }
        if (url) { PL.curBlob = url; setSource(url, autoplay); return; }
        PL.source = P.offline ? null : "nas";       // copie introuvable (effacée par le téléphone) : le NAS prend le relais
        if (P.offline) skipBroken(s, "plus disponible sur cet appareil");
        else setSource(`/api/p/stream/${enc(s.id)}`, autoplay);
        renderSource();
      });
    }
    else if (s.yt) {                               // recommandation : le NAS la prépare (quelques secondes)
      PL.source = "preview";
      audio.pause(); PL.waitingFor = token;
      PL.buffering = true;
      srcFor(s).then((url) => { if (token === PL.loadToken) setSource(url, autoplay); })
        .catch((err) => { if (token === PL.loadToken) skipBroken(s, err.message); });
    } else { PL.source = "nas"; setSource(`/api/p/stream/${enc(s.id)}`, autoplay); }
    if (oldBlob && oldBlob !== PL.curBlob) setTimeout(() => URL.revokeObjectURL(oldBlob), 5000);
    if (s.yt) PL.scr = null; else startScrobble(s);
    renderPlayer(); markPlaying(); save(true);
    if (!$("#npLyrics").hidden) showLyrics();
    if (!$("#npQueue").hidden) renderQueue();
  }

  // --- Appli Android : le téléphone enchaîne tout seul (écran éteint, voiture), la page suit ---
  const natSource = (s) => (s.yt ? "preview" : NAT.fichiers.has(s.id) ? "phone" : "nas");
  function natShown() {
    const s = PL.cur();
    PL.loadedId = s ? s.id : null; PL.source = s ? natSource(s) : null; PL.resumeAt = 0; PL.waitingFor = 0;
    renderPlayer(); markPlaying(); renderQueueIfOpen();
    if (s && !$("#npLyrics").hidden) showLyrics();
  }
  if (NAT) {
    NAT.surRang = (i, id) => {
      if (i < 0 || !PL.queue[i] || PL.queue[i].id !== id || (PL.pos === i && PL.loadedId === id)) return;
      PL.pos = i; natShown(); save(true);
    };
    NAT.surFile = (d, sleep) => {
      if (!P.me || (!d.queue.length && !PL.loadedId)) return;      // rien dans le téléphone : on garde ce que la page connaît
      Object.assign(PL, d); PL.gen++;
      Object.assign(SLEEP, sleep);
      natShown(); save(true);
    };
    NAT.surMinuterie = () => { SLEEP.at = 0; SLEEP.endOfTrack = false; toast("Minuterie : musique arrêtée. Bonne nuit !"); };
    const joue = () => document.body.classList.toggle("joue", isPlaying());
    audio.addEventListener("play", joue); audio.addEventListener("pause", joue);
  }

  // Titre téléchargé : lu directement depuis le stockage de l'appli (aucun réseau, aucun service worker)
  async function localUrl(s) {
    try {
      await OFF.ready;
      const cache = await caches.open(AUDIO_CACHE);
      const hit = await cache.match(`/api/p/stream/${enc(s.id)}`);
      if (!hit) { OFF.drop(s.id).then(() => { OFF.changed(); OFF.resume(); }).catch(() => {}); return null; }
      return URL.createObjectURL(await hit.blob());
    } catch (_) { return null; }
  }
  function renderSource() {
    const el = $("#npSrc");
    const label = { phone: "Lu depuis le téléphone", nas: "Lu depuis le NAS", preview: "Écoute avant ajout" }[PL.source];
    el.hidden = !label || !PL.cur();
    if (label) { el.textContent = label; el.dataset.src = PL.source; el.title = PL.source === "phone"
      ? "Ce titre est téléchargé sur cet appareil : il démarre tout de suite, même sans réseau"
      : PL.source === "nas" ? "Ce titre vient du NAS (télécharge la playlist pour l'écouter sans réseau)" : ""; }
  }

  // Adresse audio d'un titre ; pour une recommandation, le NAS la prépare d'abord
  async function srcFor(s, signal) {
    if (!s.yt) return `/api/p/stream/${enc(s.id)}`;
    const r = await fetch(`/api/p/preview/${enc(s.yt)}`, { method: "POST", signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "Écoute impossible pour le moment");
    return d.url;
  }

  function skipBroken(s, msg) {
    PL.buffering = false; renderPlayState();
    toast(`« ${s.title} » : ${msg}`, true);
    PL.errors++;
    const i = nextIndex();
    if (PL.errors < 4 && i >= 0 && i !== PL.pos) { PL.pos = i; loadCurrent(true); } else PL.errors = 0;
  }

  // Index du titre qui suivra (‑1 s'il n'y en a pas)
  function nextIndex() {
    if (!PL.queue.length) return -1;
    let i = PL.pos + 1;
    while (i < PL.queue.length && !playable(PL.queue[i])) i++;
    if (i < PL.queue.length) return i;
    if (PL.repeat === "all") return PL.queue.findIndex(playable);
    return -1;
  }

  // ----------------------------------------------------------------------
  //  Enchaînement fiable écran verrouillé : ~40 s avant la fin, le titre suivant est
  //  téléchargé dans la mémoire du téléphone. Au moment de changer, plus besoin du réseau
  //  (qu'Android ralentit quand l'écran est éteint). Si la file se termine, la lecture
  //  automatique ajoute des titres dans le même esprit, comme Spotify.
  // ----------------------------------------------------------------------
  const autoplayOn = () => store.get("studio.autoplay", true);
  async function prepareAhead() {
    const s = PL.cur();
    if (!s || PL.preBusy || NAT) return;
    const left = (audio.duration || s.duration || 0) - audio.currentTime;
    if (!isFinite(left) || left > 40) return;
    if (PL.repeat === "one") return;
    PL.preBusy = true;
    try {
      let i = nextIndex();
      if (i < 0 && autoplayOn() && PL.repeat === "off" && !P.offline && !s.yt && !PL.autoDone.has(s.id)) {
        PL.autoDone.add(s.id);
        await extendWithRadio(s);
        i = nextIndex();
      } else if (i < 0 && PL.autoPending) { await PL.autoPending; i = nextIndex(); }
      if (i < 0) return;
      const n = PL.queue[i];
      if (PL.pre && PL.pre.id === n.id || PL.preFailed.has(n.id)) return;
      if (PL.pre?.url) URL.revokeObjectURL(PL.pre.url);
      PL.pre = { id: n.id, url: null };
      if (n.size && n.size > MAX_PRELOAD) return;           // très gros fichier (FLAC long) : lu en direct
      if (OFF.hasSong(n.id)) {                       // déjà sur le téléphone : copie locale, aucun réseau
        const url = await localUrl(n);
        if (url && PL.pre && PL.pre.id === n.id && PL.cur() !== n) { PL.pre.url = url; PL.pre.source = "phone"; }
        else { if (url) URL.revokeObjectURL(url); if (PL.pre && PL.pre.id === n.id && !PL.pre.url) PL.pre = null; }
        return;
      }
      const ctl = new AbortController();
      PL.preCtl = ctl;
      try {
        const url = await srcFor(n, ctl.signal);
        const r = await fetch(url, { signal: ctl.signal });
        if (!r.ok) throw new Error();
        if (+r.headers.get("content-length") > MAX_PRELOAD) { ctl.abort(); return; }
        const blob = await r.blob();
        if (PL.pre && PL.pre.id === n.id && PL.cur() !== n) { PL.pre.url = URL.createObjectURL(blob); PL.pre.source = n.yt ? "preview" : "nas"; }
      } catch (err) {
        if (!ctl.signal.aborted) PL.preFailed.add(n.id);   // échec : pas de nouvel essai en boucle (lu en direct)
        if (PL.pre && PL.pre.id === n.id && !PL.pre.url) PL.pre = null;
      } finally { if (PL.preCtl === ctl) PL.preCtl = null; }
    } finally { PL.preBusy = false; }
  }
  const MAX_PRELOAD = 80 * 1024 * 1024;

  function extendWithRadio(s) {
    if (PL.autoPending) return PL.autoPending;
    const gen = PL.gen;
    PL.autoPending = fetchRadio(s, gen).finally(() => { PL.autoPending = null; });
    return PL.autoPending;
  }
  async function fetchRadio(s, gen) {
    try {
      const d = await api(`/api/p/radio?song=${enc(s.id)}`);
      if (gen !== PL.gen || PL.cur()?.id !== s.id) return;     // tu as lancé autre chose entre-temps
      const recent = new Set(PL.queue.slice(Math.max(0, PL.pos - 60)).map((x) => x.id));
      const add = (d.songs || []).filter((x) => !recent.has(x.id)).slice(0, 25).map((x) => ({ ...x, _auto: 1 }));
      if (!add.length) return;
      PL.queue.push(...add);
      if (PL.unshuffled) PL.unshuffled.push(...add);
      save(true); renderQueueIfOpen();
    } catch (_) {}
  }

  function onPlayReject(err) {
    if (err && err.name === "NotAllowedError") { renderPlayState(); return; }
    if (err && err.name === "AbortError") return;
  }

  const preparing = () => !!PL.waitingFor && PL.waitingFor === PL.loadToken && !!PL.cur();
  function toggle() {
    const s = PL.cur();
    if (!s || preparing()) return;              // recommandation en préparation : elle démarrera toute seule
    if (PL.loadedId !== s.id) { loadCurrent(true, PL.resumeAt); return; }
    if (audio.paused) audio.play().catch(onPlayReject); else audio.pause();
  }

  function next(auto = false) {
    if (!PL.queue.length) return;
    if (auto && PL.repeat === "one") { audio.currentTime = 0; audio.play().catch(onPlayReject); if (!PL.cur()?.yt) startScrobble(PL.cur()); return; }
    const i = nextIndex();
    if (i >= 0) { PL.pos = i; loadCurrent(true); return; }
    if (NAT && PL.repeat === "off" && !P.offline) { NAT.suivant(); return; }
    const s = PL.cur();
    const pending = PL.autoPending;                // lecture automatique en cours de préparation
    if (pending || (autoplayOn() && PL.repeat === "off" && !P.offline && s && !s.yt && !PL.autoDone.has(s.id))) {
      if (s) PL.autoDone.add(s.id);                // pas encore préparé (titre très court) : on complète maintenant
      const was = PL.pos, gen = PL.gen;
      (pending || extendWithRadio(s)).then(() => {
        if (PL.pos !== was || PL.gen !== gen) return;   // l'utilisateur a déjà choisi autre chose
        const j = nextIndex(); if (j >= 0) { PL.pos = j; loadCurrent(true); } else if (auto) stopAtEnd();
      });
      return;
    }
    if (auto) stopAtEnd();
    else toast("C'était le dernier titre de la file");
  }
  function stopAtEnd() { bridgeStop(); audio.pause(); audio.currentTime = 0; renderPlayState(); }

  // ----------------------------------------------------------------------
  //  Anti-coupure écran verrouillé (Android récent) — Créé par Gauthier Doumont
  //  À la fin d'un titre, Chrome coupe le service qui autorise le son en arrière-plan et ne peut plus
  //  le relancer écran verrouillé : le titre suivant reste muet. Un second lecteur joue donc du silence
  //  à partir de quelques secondes avant la fin, jusqu'à ce que le titre suivant joue vraiment.
  // ----------------------------------------------------------------------
  const BRIDGE = { el: null, t: null, on: false };
  const ANDROID = /Android/i.test(navigator.userAgent);
  const bridgeOn = () => ANDROID && !NAT && store.get("studio.bridge", true);
  function silentWav(seconds) {                    // silence pur fabriqué sur place (8 kHz, 8 bits, mono)
    const n = 8000 * seconds, v = new DataView(new ArrayBuffer(44 + n));
    const txt = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
    txt(0, "RIFF"); v.setUint32(4, 36 + n, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
    v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, "data"); v.setUint32(40, n, true);
    new Uint8Array(v.buffer, 44).fill(128);
    return URL.createObjectURL(new Blob([v.buffer], { type: "audio/wav" }));
  }
  function bridgeStart() {
    if (!bridgeOn()) return;
    if (!BRIDGE.el) {                              // 30 s : Chrome ignore les sons de moins de 5 s
      BRIDGE.el = new Audio(silentWav(30)); BRIDGE.el.loop = true;
    }
    clearTimeout(BRIDGE.t);
    BRIDGE.t = setTimeout(() => { if (!isPlaying()) bridgeStop(); }, 45000);   // rien n'est venu : on arrête
    if (BRIDGE.on) return;
    BRIDGE.on = true;
    BRIDGE.el.play().catch(() => { BRIDGE.on = false; });
  }
  function bridgeStop() {
    clearTimeout(BRIDGE.t);
    if (!BRIDGE.on) return;
    BRIDGE.on = false;
    BRIDGE.el.pause();
  }
  function bridgeTick() {
    if (audio.paused) return;
    const d = audio.duration;
    if (!isFinite(d) || !d) return;
    const left = d - audio.currentTime;
    const more = PL.repeat === "one" || nextIndex() >= 0 || !!PL.autoPending;
    if (left <= 8 && more && !SLEEP.endOfTrack) bridgeStart();
    else if (audio.currentTime > 1) bridgeStop();   // le titre suivant joue : le silence n'est plus utile
  }
  audio.addEventListener("timeupdate", bridgeTick);
  // Pause demandée (bouton, appel, casque débranché…) : le silence s'arrête aussi.
  // Pas à la fin d'un titre ni pendant la préparation du suivant.
  audio.addEventListener("pause", () => { if (audio.paused && !audio.ended && !preparing()) bridgeStop(); });

  // Minuterie de sommeil : arrête la musique après X minutes ou à la fin du titre — Gauthier Doumont
  const SLEEP = { at: 0, endOfTrack: false, t: null };
  function setSleep(v) {
    clearTimeout(SLEEP.t); SLEEP.at = 0; SLEEP.endOfTrack = v === "track";
    if (NAT) { NAT.dodo(v); if (typeof v === "number") SLEEP.at = Date.now() + v * 60000; return; }
    if (typeof v === "number") { SLEEP.at = Date.now() + v * 60000; SLEEP.t = setTimeout(sleepNow, v * 60000); }
  }
  function sleepNow() { setSleep(null); bridgeStop(); if (!audio.paused) { audio.pause(); renderPlayState(); } toast("Minuterie : musique arrêtée. Bonne nuit !"); }
  function sleepLabel() {
    if (SLEEP.endOfTrack) return "Minuterie : fin du titre";
    if (SLEEP.at) return `Minuterie : encore ${Math.max(1, Math.round((SLEEP.at - Date.now()) / 60000))} min`;
    return "Minuterie de sommeil";
  }
  function sleepMenu() {
    const pick = (v, msg) => () => { setSleep(v); toast(msg); };
    openMenu(`<span class="mh-cover"><span class="ph-ico">${ico("moon")}</span></span><div><b>Minuterie de sommeil</b><span>${esc(sleepLabel())}</span></div>`, [
      ...[15, 30, 45, 60, 90].map((m) => ({ icon: "moon", label: `Dans ${m} min`, run: pick(m, `La musique s'arrêtera dans ${m} min`) })),
      { icon: "moon", label: "À la fin du titre", run: pick("track", "La musique s'arrêtera à la fin de ce titre") },
      (SLEEP.at || SLEEP.endOfTrack) && { icon: "close", label: "Désactiver la minuterie", run: pick(null, "Minuterie désactivée") },
    ]);
  }

  function prev() {
    if (!PL.queue.length) return;
    if (audio.currentTime > 3 || PL.pos === 0) { audio.currentTime = 0; return; }
    let i = PL.pos - 1;
    while (i > 0 && !playable(PL.queue[i])) i--;
    PL.pos = i; loadCurrent(true);
  }

  function jumpTo(i) {
    if (i < 0 || i >= PL.queue.length) return;
    PL.pos = i; loadCurrent(true);
  }

  // « Dans ta file » = les titres ajoutés à la main (marqués _m) juste après le titre en cours
  function manualEnd() {
    let i = PL.pos + 1;
    while (i < PL.queue.length && PL.queue[i]._m) i++;
    return i;
  }
  function insertManual(songs, at) {
    if (!PL.queue.length || !PL.cur()) { playList(songs, 0, null); return false; }
    const items = songs.map((s) => ({ ...s, _m: 1 }));
    PL.queue.splice(at, 0, ...items);
    if (PL.unshuffled) {
      const k = PL.unshuffled.findIndex((s) => s.id === PL.cur().id);
      PL.unshuffled.splice(k + 1, 0, ...items);
    }
    save(true); renderQueueIfOpen();
    return true;
  }
  function playNext(songs) {
    if (insertManual(songs, PL.pos + 1)) toast(songs.length > 1 ? `${songs.length} titres seront lus ensuite` : `« ${songs[0].title} » sera lu ensuite`);
  }
  function addToQueue(songs) {
    if (insertManual(songs, manualEnd())) toast(songs.length > 1 ? `${songs.length} titres ajoutés à la file` : `« ${songs[0].title} » ajouté à la file`);
  }
  function removeFromQueue(i) {
    if (i === PL.pos || i < 0 || i >= PL.queue.length) return;
    const [s] = PL.queue.splice(i, 1);
    if (i < PL.pos) PL.pos--;
    if (PL.unshuffled) { const k = PL.unshuffled.indexOf(s); if (k >= 0) PL.unshuffled.splice(k, 1); }
    save(true); renderQueue();
  }
  function clearUpcoming() {
    PL.queue = PL.queue.slice(0, PL.pos + 1); PL.unshuffled = null;
    save(true); renderQueue();
  }

  function setShuffle(on) {
    if (on === PL.shuffle) return;
    PL.shuffle = on;
    const cur = PL.cur();
    if (on) {
      PL.unshuffled = PL.queue.slice();
      const end = manualEnd();
      PL.queue = PL.queue.slice(0, end).concat(shuffleArr(PL.queue.slice(end)));
    } else if (PL.unshuffled) {
      const k = PL.unshuffled.indexOf(cur);
      if (k >= 0) { PL.queue = PL.unshuffled.slice(); PL.pos = k; }
      PL.unshuffled = null;
    }
    toast(on ? "Lecture aléatoire activée" : "Lecture aléatoire désactivée");
    save(true); renderPlayer(); renderQueueIfOpen();
  }
  function cycleRepeat() {
    PL.repeat = { off: "all", all: "one", one: "off" }[PL.repeat];
    toast({ off: "Répétition désactivée", all: "Répéter la file", one: "Répéter ce titre" }[PL.repeat]);
    save(true); renderPlayer();
  }

  // Volume homogène (ReplayGain) : les titres très forts sont baissés pour égaliser
  function applyGain() {
    if (NAT) { NAT.modes(PL.repeat); return; }
    const s = PL.cur();
    const base = store.get("studio.volume", 1);
    let f = 1;
    if (store.get("studio.normalize", true) && s && typeof s.rg === "number") f = Math.min(1, Math.max(0.35, Math.pow(10, s.rg / 20)));
    audio.volume = Math.max(0, Math.min(1, base * f));
  }

  // --- Mémoire : la file et la position reprennent là où tu t'étais arrêté ---
  const saveKey = () => `studio.player.${P.me?.id}`;
  function save(force = false) {
    if (!P.me) return;
    const now = Date.now();
    if (!force && now - PL.lastSave < 5000) return;
    PL.lastSave = now;
    if (NAT && force && PL.loadedId) NAT.synchro(PL);
    const from = Math.max(0, PL.pos - 100);
    store.set(saveKey(), {
      q: PL.queue.slice(from, PL.pos + 400), pos: PL.pos - from,
      t: Math.floor(PL.loadedId ? audio.currentTime || 0 : PL.resumeAt || 0),
      shuffle: PL.shuffle, repeat: PL.repeat, ctx: PL.ctx,
    });
  }
  function restore() {
    const d = store.get(saveKey());
    Object.assign(PL, { queue: [], pos: -1, unshuffled: null, ctx: null, loadedId: null, resumeAt: 0, source: null });
    if (d && Array.isArray(d.q) && d.q.length) {
      PL.queue = d.q; PL.pos = Math.min(Math.max(0, d.pos || 0), d.q.length - 1);
      PL.shuffle = !!d.shuffle; PL.repeat = d.repeat || "off"; PL.ctx = d.ctx || null; PL.resumeAt = d.t || 0;
    }
    renderPlayer();
  }

  // --- Écoutes : comptées dans tes stats ---
  function startScrobble(s) { PL.scr = { id: s.id, start: Date.now(), listened: 0, last: null, now: false, done: false, dur: s.duration }; }
  function trackScrobble() {
    const sc = PL.scr;
    if (!sc || sc.id !== PL.loadedId) return;
    const t = audio.currentTime;
    if (sc.last !== null) { const d = t - sc.last; if (d > 0 && d < 2.5) sc.listened += d; }
    sc.last = t;
    const need = Math.min(240, Math.max(1, (audio.duration || sc.dur || 0) * 0.5));
    if (!sc.done && sc.listened >= need) { sc.done = true; sendScrobble(sc.id, true, sc.start); }
  }
  const scrobbleKey = () => `studio.scrobbles.${P.me?.id}`;
  async function sendScrobble(id, submission, time) {
    if (!P.me) return;
    try {
      const r = await fetch("/api/p/scrobble", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, submission, time }) });
      if (!r.ok && r.status !== 401) throw new Error();
    } catch (_) {
      if (!submission) return;
      const pending = store.get(scrobbleKey(), []);
      pending.push({ id, time }); store.set(scrobbleKey(), pending.slice(-500));
    }
  }
  async function flushScrobbles() {
    const pending = store.get(scrobbleKey(), []);
    if (!pending.length || P.offline) return;
    store.set(scrobbleKey(), []);
    for (const s of pending) await sendScrobble(s.id, true, s.time);
  }

  // --- Événements audio ---
  const msState = (st) => { if (NAT) return; try { navigator.mediaSession.playbackState = st; } catch (_) {} };
  audio.addEventListener("play", () => { msState("playing"); renderPlayState(); });
  audio.addEventListener("pause", () => { if (!audio.ended) msState("paused"); renderPlayState(); save(true); });
  audio.addEventListener("playing", () => {
    PL.errors = 0; PL.buffering = false; renderPlayState();
    if (PL.scr && !PL.scr.now && !P.offline) { PL.scr.now = true; sendScrobble(PL.scr.id, false); }
    const n = PL.queue[nextIndex()];                // recommandation suivante : le NAS la prépare déjà
    if (n?.yt && !P.offline) fetch(`/api/p/preview/${enc(n.yt)}`, { method: "POST" }).catch(() => {});
  });
  audio.addEventListener("waiting", () => { PL.buffering = true; renderPlayState(); armStall(); });
  audio.addEventListener("stalled", armStall);
  audio.addEventListener("playing", clearStall);
  audio.addEventListener("pause", clearStall);
  audio.addEventListener("ended", clearStall);

  // Flux bloqué (réseau coupé quelques secondes écran verrouillé, Wi-Fi qui s'endort…) : après 8 s sans
  // avancer, on relance le même titre à la même seconde (3 essais), puis on passe au suivant.
  // Créé par Gauthier Doumont
  const STALL = { t: null, at: 0, id: null, tries: 0 };
  function armStall() {
    clearTimeout(STALL.t);
    if (audio.paused || preparing() || !audio.getAttribute("src")) return;
    STALL.at = audio.currentTime;
    STALL.t = setTimeout(recoverStall, 8000);
  }
  function clearStall() { clearTimeout(STALL.t); STALL.t = null; }
  function recoverStall() {
    STALL.t = null;
    const s = PL.cur();
    if (!s || audio.paused || preparing() || PL.loadedId !== s.id) return;
    if (audio.currentTime > STALL.at + 0.5) return;       // ça avance : fausse alerte
    if (STALL.id !== s.id) { STALL.id = s.id; STALL.tries = 0; }
    if (++STALL.tries > 3) {
      STALL.tries = 0;
      toast(`« ${s.title} » ne se charge plus : titre suivant`, true);
      const i = nextIndex(); if (i >= 0 && i !== PL.pos) { PL.pos = i; loadCurrent(true); }
      return;
    }
    reloadSame(audio.currentTime);
  }
  function reloadSame(at) {
    const src = audio.getAttribute("src");
    if (!src) return;
    PL.resumeAt = at;                              // repris à la même seconde (voir « loadedmetadata »)
    audio.src = src;
    audio.play().catch(onPlayReject);
    armStall();
  }
  audio.addEventListener("loadedmetadata", () => {
    if (PL.resumeAt > 0 && PL.resumeAt < (audio.duration || 0) - 1) audio.currentTime = PL.resumeAt;
    PL.resumeAt = 0; renderTime();
  });
  audio.addEventListener("timeupdate", () => { renderTime(); trackScrobble(); syncLyrics(); save(); prepareAhead(); });
  audio.addEventListener("seeking", () => { if (PL.scr) PL.scr.last = null; });
  audio.addEventListener("ended", () => {
    if (SLEEP.endOfTrack) { setSleep(null); stopAtEnd(); toast("Minuterie : musique arrêtée à la fin du titre"); return; }
    next(true);
  });
  audio.addEventListener("timeupdate", () => { if (!NAT && SLEEP.at && Date.now() >= SLEEP.at) sleepNow(); });
  audio.addEventListener("error", () => {
    if (!audio.src || !PL.loadedId) return;
    const s = PL.cur();
    // Coupure réseau (code 2) sur un titre du NAS : on relance le même titre avant de l'abandonner
    if (audio.error?.code === 2 && !P.offline && s && PL.loadedId === s.id && !audio.src.startsWith("blob:")) {
      if (STALL.id !== s.id) { STALL.id = s.id; STALL.tries = 0; }
      if (++STALL.tries <= 3) { const at = audio.currentTime || PL.resumeAt; setTimeout(() => { if (PL.loadedId === s.id) reloadSame(at); }, 1500); return; }
      STALL.tries = 0;
    }
    PL.errors++;
    toast(P.offline || !navigator.onLine ? `« ${s?.title || "Ce titre"} » n'est pas disponible hors connexion`
                                          : `Lecture impossible : « ${s?.title || "?"} »`, true);
    const broken = PL.loadedId;
    if (PL.errors < 4 && PL.pos < PL.queue.length - 1) {
      setTimeout(() => {
        if (PL.loadedId !== broken) return;          // l'utilisateur a déjà choisi autre chose
        let i = PL.pos + 1;
        while (i < PL.queue.length && !playable(PL.queue[i])) i++;
        if (i < PL.queue.length) { PL.pos = i; loadCurrent(true); }
      }, 900);
    } else { PL.errors = 0; renderPlayState(); }
  });

  // --- Commandes de l'écran verrouillé, du casque Bluetooth, de la montre… ---
  function setMediaSession(s) {
    if (NAT || !("mediaSession" in navigator) || !s) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: s.title, artist: s.artist, album: s.album,
        artwork: [96, 300, 600].map((n) => ({ src: absUrl(cover(s.coverArt, n)), sizes: `${n}x${n}` })),
      });
    } catch (_) {}
  }
  if (!NAT && "mediaSession" in navigator) {
    const ms = navigator.mediaSession;
    const h = {
      play: () => { if (audio.paused || PL.loadedId !== PL.cur()?.id) toggle(); }, pause: () => { bridgeStop(); audio.pause(); }, previoustrack: prev, nexttrack: () => next(),
      seekto: (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; },
      seekbackward: (d) => { audio.currentTime = Math.max(0, audio.currentTime - (d.seekOffset || 10)); },
      seekforward: (d) => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + (d.seekOffset || 10)); },
    };
    for (const [k, fn] of Object.entries(h)) { try { ms.setActionHandler(k, fn); } catch (_) {} }
  }

  // ======================================================================
  //  Affichage du lecteur (barre du bas + plein écran)
  // ======================================================================
  function renderPlayer() {
    const s = PL.cur();
    const bar = $("#pbar");
    bar.hidden = !s;
    document.body.classList.toggle("has-player", !!s);
    if (!s) { if (!$("#np").hidden) closeNP(); return; }
    $("#pbarCover").src = cover(s.coverArt, 96);
    $("#pbarTitle").textContent = s.title;
    $("#pbarArtist").textContent = s.artist;
    $("#npTitle").textContent = s.title;
    $("#npArtist").textContent = s.artist;
    $("#npArtist").href = s.artistId ? `#artiste/${enc(s.artistId)}` : "#recherche";
    const big = cover(s.coverArt, 600);
    if ($("#npCover").dataset.src !== big) { $("#npCover").dataset.src = big; $("#npCover").src = big; }
    $("#npCtx").textContent = PL.ctx?.name || "Ta file d'attente";
    $("#npCtxLabel").textContent = PL.ctx?.label ? `En lecture depuis : ${PL.ctx.label}` : "En lecture";
    renderLike();
    $$('[data-pa="shuffle"]').forEach((b) => { b.classList.toggle("on", PL.shuffle); b.setAttribute("aria-pressed", PL.shuffle); });
    $$('[data-pa="repeat"]').forEach((b) => {
      b.classList.toggle("on", PL.repeat !== "off"); b.classList.toggle("one", PL.repeat === "one");
      b.setAttribute("aria-label", { off: "Répéter : non", all: "Répéter : la file", one: "Répéter : ce titre" }[PL.repeat]);
    });
    document.title = `${s.title} · ${s.artist}`;
    setMediaSession(s); renderSource();
    renderPlayState(); renderTime();
  }

  function renderLike() {
    const s = PL.cur();
    const st = s?.yt ? (P.yt.get(s.yt) || { state: "idle" }) : null;
    for (const b of [$("#pbarLike"), $("#npLike")]) {
      if (st) {
        const busy = st.state === "queued" || st.state === "running";
        b.innerHTML = ico(st.state === "done" ? "check" : busy ? "spin" : "plus", busy ? "spin" : "");
        b.classList.toggle("on", st.state === "done");
        b.setAttribute("aria-pressed", st.state === "done");
        b.setAttribute("aria-label", st.state === "done" ? "Dans ta musique" : busy ? "Ajout en cours" : "Ajouter à ma musique");
        continue;
      }
      b.innerHTML = ico("heart");
      b.classList.toggle("on", !!s?.starred);
      b.setAttribute("aria-pressed", !!s?.starred);
      b.setAttribute("aria-label", s?.starred ? "Retirer des titres likés" : "Ajouter aux titres likés");
    }
  }

  function renderPlayState() {
    const playing = isPlaying();
    $$('[data-pa="toggle"]').forEach((b) => {
      b.innerHTML = ico(playing ? "pause" : "play");
      b.setAttribute("aria-label", playing ? "Pause" : "Lecture");
      b.classList.toggle("loading", PL.buffering && (playing || preparing()));
    });
    $$("[data-ctxplay]").forEach(updateCtxButton);
    // Entre deux titres (fin → suivant), on reste « en lecture » pour qu'Android garde la main au lecteur
    const between = audio.ended || (PL.buffering && !audio.src);
    if (!NAT && "mediaSession" in navigator && !between) { try { navigator.mediaSession.playbackState = playing ? "playing" : "paused"; } catch (_) {} }
  }

  let seeking = false;
  function renderTime() {
    const s = PL.cur();
    const loaded = PL.loadedId === s?.id;
    const d = (loaded && isFinite(audio.duration) && audio.duration) || s?.duration || 0;
    const t = loaded ? audio.currentTime : PL.resumeAt || 0;
    const pct = d ? Math.min(1, t / d) : 0;
    $("#pbarFill").style.width = `${pct * 100}%`;
    if (!seeking) { $("#npSeek").value = Math.round(pct * 1000); $("#pbarSeek").value = Math.round(pct * 1000); }
    for (const el of [$("#npSeek"), $("#pbarSeek")]) el.style.setProperty("--p", `${pct * 100}%`);
    $("#npCur").textContent = $("#pbarCur").textContent = fmt(t);
    $("#npDur").textContent = $("#pbarDur").textContent = fmt(d);
    if (!NAT && "mediaSession" in navigator && loaded && d && navigator.mediaSession.setPositionState) {
      try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(t, d), playbackRate: audio.playbackRate || 1 }); } catch (_) {}
    }
  }

  for (const el of [$("#npSeek"), $("#pbarSeek")]) {
    el.addEventListener("input", () => {
      seeking = true;
      const s = PL.cur(); const d = (isFinite(audio.duration) && audio.duration) || s?.duration || 0;
      const t = (el.value / 1000) * d;
      $("#npCur").textContent = $("#pbarCur").textContent = fmt(t);
      el.style.setProperty("--p", `${el.value / 10}%`);
    });
    el.addEventListener("change", () => {
      const s = PL.cur(); if (!s) { seeking = false; return; }
      const d = (isFinite(audio.duration) && audio.duration) || s.duration || 0;
      const t = (el.value / 1000) * d;
      if (PL.loadedId !== s.id) loadCurrent(true, t); else audio.currentTime = t;
      seeking = false;
    });
  }

  // Le titre en cours est mis en valeur partout où il apparaît
  function markPlaying() {
    const id = PL.cur()?.id;
    $$(".trk.playing").forEach((r) => r.classList.remove("playing"));
    if (id) $$(`.trk[data-sid="${CSS.escape(id)}"]`).forEach((r) => r.classList.add("playing"));
  }

  function updateCtxButton(b) {
    const mine = PL.ctx && b.dataset.ctxplay === `${PL.ctx.type}:${PL.ctx.id}`;
    const on = mine && isPlaying();
    b.innerHTML = ico(on ? "pause" : "play");
    b.setAttribute("aria-label", on ? "Pause" : "Lecture");
  }

  // --- Volume (ordinateur) ---
  function renderVolume() {
    const v = store.get("studio.volume", 1);
    $("#volume").value = Math.round(v * 100);
    $("#volBtn").innerHTML = ico(v === 0 ? "mute" : "vol");
  }
  $("#volume").addEventListener("input", (e) => { store.set("studio.volume", e.target.value / 100); applyGain(); renderVolume(); });
  $("#volBtn").addEventListener("click", () => {
    const v = store.get("studio.volume", 1);
    if (v > 0) { store.set("studio.volumeBefore", v); store.set("studio.volume", 0); }
    else store.set("studio.volume", store.get("studio.volumeBefore", 1) || 1);
    applyGain(); renderVolume();
  });

  // --- Plein écran ---
  let npPushed = false;
  function openNP(panel = "art") {
    if (!PL.cur()) return;
    const np = $("#np");
    if (np.hidden) {
      np.hidden = false; document.body.classList.add("np-open");
      history.pushState({ np: 1 }, ""); npPushed = true;
    }
    showPanel(panel);
  }
  function closeNP(fromHistory = false) {
    const np = $("#np");
    if (np.hidden) return;
    np.hidden = true; document.body.classList.remove("np-open");
    if (npPushed && !fromHistory) { npPushed = false; history.back(); }
    npPushed = false;
  }
  window.addEventListener("popstate", () => { if (!$("#np").hidden) closeNP(true); });
  // Quitter le plein écran pour aller sur une autre page (sans revenir en arrière dans l'historique)
  function leaveNP() {
    if ($("#np").hidden) return;
    $("#np").hidden = true; document.body.classList.remove("np-open");
    if (npPushed) { try { history.replaceState(null, ""); } catch (_) {} }
    npPushed = false;
  }
  // Aller sur une page depuis le plein écran : on remplace son entrée d'historique (le bouton retour reste naturel)
  function go(hash) {
    const pushed = !$("#np").hidden && npPushed;
    leaveNP();
    if (pushed) location.replace(hash); else location.hash = hash;
  }

  function showPanel(panel) {
    $("#npArt").hidden = panel !== "art";
    $("#npLyrics").hidden = panel !== "lyrics";
    $("#npQueue").hidden = panel !== "queue";
    $$('#np [data-pa="lyrics"], #np [data-pa="queue"]').forEach((b) => b.classList.toggle("on", b.dataset.pa === panel));
    if (panel === "lyrics") showLyrics();
    if (panel === "queue") renderQueue();
  }

  // Couleur dominante de la pochette → fond du lecteur (comme Spotify)
  function dominantColor(imgEl) {
    try {
      const c = document.createElement("canvas"); c.width = c.height = 12;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(imgEl, 0, 0, 12, 12);
      const d = x.getImageData(0, 0, 12, 12).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        const w = 1 + (mx - mn) / 40;            // les couleurs vives comptent plus que les gris
        r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w;
      }
      r /= n; g /= n; b /= n;
      const k = 0.62;                              // assombri pour que le texte blanc reste lisible
      return `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
    } catch (_) { return null; }
  }
  $("#npCover").addEventListener("load", (e) => {
    const c = dominantColor(e.target);
    if (c) { $("#np").style.setProperty("--np-c", c); $("#pbar").style.setProperty("--np-c", c); }
  });
  $("#npCover").addEventListener("error", (e) => { e.target.removeAttribute("src"); });

  // ======================================================================
  //  Paroles synchronisées
  // ======================================================================
  const lyricsCache = new Map();
  let lyr = { id: null, lines: [], idx: -1, userScroll: 0 };
  async function getLyrics(id) {
    if (lyricsCache.has(id)) return lyricsCache.get(id);
    let d = null;
    if (!P.offline) { try { d = await api(`/api/p/lyrics/${enc(id)}`); } catch (_) { d = null; } }
    if (!d) d = OFF.lyrics(id);
    if (d) lyricsCache.set(id, d);
    return d || { synced: false, lines: [], plain: null, missing: true };
  }
  async function showLyrics() {
    const s = PL.cur(); const box = $("#npLyrics");
    if (!s) return;
    if (lyr.id === s.id && box.dataset.id === s.id) return;
    box.dataset.id = s.id;
    if (s.yt) {
      lyr = { id: s.id, lines: [], idx: -1, userScroll: 0 };
      box.innerHTML = `<div class="lyr-none">${ico("lyrics")}<p>Ajoute ce titre à ta musique pour avoir ses paroles.</p></div>`;
      return;
    }
    box.innerHTML = `<p class="lyr-wait">Recherche des paroles…</p>`;
    const d = await getLyrics(s.id);
    if (PL.cur()?.id !== s.id) return;
    lyr = { id: s.id, lines: d.synced ? d.lines : [], idx: -1, userScroll: 0 };
    if (d.synced && d.lines.length) {
      box.innerHTML = `<div class="lyr">${d.lines.map((l, i) =>
        `<p data-li="${i}" data-t="${l.t}">${esc(l.text) || "♪"}</p>`).join("")}</div>
        ${d.source === "LRCLIB" ? `<p class="lyr-src">Paroles : LRCLIB</p>` : ""}`;
      syncLyrics(true);
    } else if (d.plain) {
      box.innerHTML = `<div class="lyr plain">${esc(d.plain).replace(/\n/g, "<br>")}</div>
        <p class="lyr-src">Paroles non synchronisées</p>`;
    } else {
      box.innerHTML = `<div class="lyr-none">${ico("lyrics")}<p>Pas de paroles pour ce titre.</p>
        <p class="small">${P.offline ? "Les paroles s'affichent hors connexion si le titre a été téléchargé avec." : "Studio les cherche sur LRCLIB ; certains titres n'en ont pas."}</p></div>`;
    }
  }
  function syncLyrics(force = false) {
    const box = $("#npLyrics");
    if (box.hidden || !lyr.lines.length || lyr.id !== PL.loadedId) return;
    const ms = audio.currentTime * 1000 + 250;
    let i = -1;
    for (let k = 0; k < lyr.lines.length; k++) { if (lyr.lines[k].t <= ms) i = k; else break; }
    if (i === lyr.idx && !force) return;
    lyr.idx = i;
    $$("p[data-li]", box).forEach((p) => {
      const k = +p.dataset.li;
      p.classList.toggle("on", k === i); p.classList.toggle("past", k < i);
    });
    const cur = $(`p[data-li="${Math.max(0, i)}"]`, box);
    if (cur && Date.now() - lyr.userScroll > 4000) {
      box.scrollTo({ top: cur.offsetTop - box.clientHeight * 0.35, behavior: force ? "auto" : "smooth" });
    }
  }
  $("#npLyrics").addEventListener("wheel", () => { lyr.userScroll = Date.now(); }, { passive: true });
  $("#npLyrics").addEventListener("touchmove", () => { lyr.userScroll = Date.now(); }, { passive: true });
  $("#npLyrics").addEventListener("click", (e) => {
    const p = e.target.closest("p[data-t]"); if (!p) return;
    const s = PL.cur(); if (!s) return;
    lyr.userScroll = 0;
    if (PL.loadedId !== s.id) loadCurrent(true, +p.dataset.t / 1000); else audio.currentTime = +p.dataset.t / 1000;
    if (audio.paused) audio.play().catch(onPlayReject);
  });

  // ======================================================================
  //  File de lecture (dans le plein écran)
  // ======================================================================
  function renderQueueIfOpen() { if (!$("#npQueue").hidden) renderQueue(); }
  function renderQueue() {
    const box = $("#npQueue");
    const s = PL.cur();
    if (!s) { box.innerHTML = ""; return; }
    const row = (x, i, removable) => `<li class="trk q${i === PL.pos ? " playing" : ""}" data-q="${i}" data-sid="${esc(x.id)}">
        ${img(x.coverArt, 96)}<span class="meta"><b>${esc(x.title)}</b><span>${esc(x.artist)}</span></span>
        ${removable ? `<button type="button" class="icon-btn" data-qrm="${i}" aria-label="Retirer de la file">${ico("close")}</button>` : "<span></span>"}</li>`;
    const end = manualEnd();
    const manual = PL.queue.slice(PL.pos + 1, end);
    let autoAt = PL.queue.findIndex((x, k) => k >= end && x._auto);
    if (autoAt < 0) autoAt = PL.queue.length;
    const rest = PL.queue.slice(end, Math.min(autoAt, end + 80));
    const auto = PL.queue.slice(Math.max(autoAt, end), Math.max(autoAt, end) + 40);
    box.innerHTML = `<h3>En cours de lecture</h3><ul class="tracks">${row(s, PL.pos, false)}</ul>
      ${manual.length ? `<h3>Dans ta file</h3><ul class="tracks">${manual.map((x, k) => row(x, PL.pos + 1 + k, true)).join("")}</ul>` : ""}
      ${rest.length ? `<h3>Ensuite${PL.ctx?.name ? ` depuis : ${esc(PL.ctx.name)}` : ""}</h3>
        <ul class="tracks">${rest.map((x, k) => row(x, end + k, true)).join("")}</ul>` : ""}
      ${auto.length ? `<h3>Lecture automatique · dans le même esprit</h3>
        <ul class="tracks">${auto.map((x, k) => row(x, Math.max(autoAt, end) + k, true)).join("")}</ul>` : ""}
      ${manual.length + rest.length + auto.length ? `<button type="button" class="pill-btn" data-qclear>Vider la suite</button>`
        : `<p class="muted-w">${autoplayOn() && !s.yt ? "À la fin de ce titre, la lecture automatique enchaîne des titres dans le même esprit."
                                                      : "Rien ensuite. Lance une playlist ou une radio."}</p>`}`;
  }
  $("#npQueue").addEventListener("click", (e) => {
    const rm = e.target.closest("[data-qrm]");
    if (rm) { removeFromQueue(+rm.dataset.qrm); return; }
    if (e.target.closest("[data-qclear]")) { clearUpcoming(); return; }
    const li = e.target.closest("[data-q]");
    if (li && +li.dataset.q !== PL.pos) jumpTo(+li.dataset.q);
  });

  // ======================================================================
  //  Boutons du lecteur
  // ======================================================================
  (function paintIcons() {
    const map = { shuffle: "shuffle", prev: "prev", next: "next", repeat: "repeat", lyrics: "lyrics", queue: "queue", addpl: "addpl", radio: "radio" };
    $$("[data-pa]").forEach((b) => {
      const n = map[b.dataset.pa]; if (!n) return;
      if (b.classList.contains("pill-btn")) b.insertAdjacentHTML("afterbegin", ico(n)); else b.innerHTML = ico(n);
    });
    $("#pbarLike").innerHTML = $("#npLike").innerHTML = ico("heart");
    $('[data-np="close"]').innerHTML = ico("down");
    $('[data-np="menu"]').innerHTML = ico("more");
  })();
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pa]");
    if (!b) return;
    const a = b.dataset.pa, s = PL.cur();
    if (a === "toggle") toggle();
    else if (a === "next") next();
    else if (a === "prev") prev();
    else if (a === "shuffle") setShuffle(!PL.shuffle);
    else if (a === "repeat") cycleRepeat();
    else if (a === "lyrics" || a === "queue") {
      const np = $("#np");
      if (np.hidden) openNP(a);
      else showPanel(b.classList.contains("on") ? "art" : a);
    }
    else if (a === "addpl" && s?.yt) ytMenu(asYt(s));
    else if (a === "addpl" && s) addToPlaylistFlow([s]);
    else if (a === "radio" && s?.yt) toast("Ajoute d'abord ce titre à ta musique pour lancer sa radio");
    else if (a === "radio" && s) go(`#radio/song/${enc(s.id)}`);
  });
  $("#pbarOpen").addEventListener("click", () => openNP(NAT ? NAT.perso.ouvrir : "art"));
  $("#np").addEventListener("click", (e) => {
    const b = e.target.closest("[data-np]"); if (!b) return;
    if (b.dataset.np === "close") closeNP();
    if (b.dataset.np === "menu" && PL.cur()) openSongMenu(PL.cur(), { fromPlayer: true });
  });
  $("#npArtist").addEventListener("click", (e) => { e.preventDefault(); go($("#npArtist").getAttribute("href")); });
  for (const b of [$("#pbarLike"), $("#npLike")]) b.addEventListener("click", () => {
    const s = PL.cur(); if (!s) return;
    if (s.yt) { const st = P.yt.get(s.yt); if (!st || st.state === "idle" || st.state === "error") ytAdd(asYt(s)); return; }
    toggleLike(s);
  });

  // Glisser vers le bas pour fermer le plein écran (téléphone)
  (() => {
    let y0 = null;
    const np = $("#np");
    np.addEventListener("touchstart", (e) => {
      if (e.target.closest(".np-lyrics, .np-queue, input")) { y0 = null; return; }
      y0 = e.touches[0].clientY;
    }, { passive: true });
    np.addEventListener("touchend", (e) => {
      if (y0 !== null && e.changedTouches[0].clientY - y0 > 110) closeNP();
      y0 = null;
    }, { passive: true });
  })();

  // Clavier (ordinateur) : espace = lecture/pause, flèches = avancer/reculer
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select, button, [contenteditable]") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$("#gate").hidden || !PL.cur()) return;
    if (e.code === "Space") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowRight" && e.shiftKey) next();
    else if (e.key === "ArrowLeft" && e.shiftKey) prev();
    else if (e.key === "ArrowRight") audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
    else if (e.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 10);
    else if (e.key === "Escape" && !$("#np").hidden) closeNP();
  });

  // ======================================================================
  //  J'aime, playlists
  // ======================================================================
  async function toggleLike(s) {
    if (P.offline) { toast("Hors connexion : impossible pour l'instant", true); return; }
    const on = !s.starred;
    try {
      await api("/api/p/star", { body: { id: s.id, on } });
      for (const { songs } of P.lists.values()) (songs || []).forEach((x) => { if (x.id === s.id) x.starred = on; });
      PL.queue.forEach((x) => { if (x.id === s.id) x.starred = on; });
      s.starred = on;
      if (NAT) NAT.aime(s.id, on);
      renderLike(); save(true);
      $$(`.trk[data-sid="${CSS.escape(s.id)}"]`).forEach((r) => r.classList.toggle("liked", on));
      toast(on ? "Ajouté aux titres likés" : "Retiré des titres likés");
      P.pageCache.delete("likes");
      if (OFF.coll("likes", "likes")) OFF.sync(true);
    } catch (err) { toast(err.message, true); }
  }

  async function loadPlaylists(force = false) {
    if (P.playlists && !force) return P.playlists;
    try { const d = await api("/api/p/playlists"); P.playlists = d.playlists; P.hiddenPlaylists = d.hidden || []; }
    catch (_) { P.playlists = P.playlists || []; }
    renderSidePlaylists();
    return P.playlists;
  }
  function renderSidePlaylists() {
    const pls = P.playlists || [];
    $("#sidePlaylists").innerHTML = `<li><a href="#likes" data-side="likes"><span class="likes-ico small">${ico("heart")}</span>Titres likés</a></li>` +
      pls.map((p) => `<li><a href="#playlist/${enc(p.id)}" data-side="playlist/${esc(p.id)}">${img(p.coverArt, 96)}<span>${esc(p.name)}</span></a></li>`).join("");
    markSide();
  }
  function markSide() {
    const r = location.hash.slice(1);
    $$("#sidePlaylists a").forEach((a) => a.classList.toggle("active", a.dataset.side === decodeURIComponent(r)));
  }

  // Petite fenêtre « nom » (créer / renommer une playlist)
  function askText(title, value = "", okLabel = "OK") {
    return new Promise((resolve) => {
      let dlg = $("#askDlg");
      if (!dlg) {
        dlg = document.createElement("dialog"); dlg.id = "askDlg"; dlg.className = "sheet menu";
        dlg.innerHTML = `<form method="dialog" class="stack"><h2 class="dlg-title"></h2>
          <input maxlength="100" required aria-label="Nom"><div class="row">
          <button class="primary" value="ok"></button><button type="button" class="ghost" data-cancel>Annuler</button></div></form>`;
        document.body.appendChild(dlg);
      }
      $("h2", dlg).textContent = title;
      const input = $("input", dlg); input.value = value;
      $("button.primary", dlg).textContent = okLabel;
      const done = (v) => { dlg.close(); resolve(v); };
      $("form", dlg).onsubmit = (e) => { e.preventDefault(); const v = input.value.trim(); if (v) done(v); };
      $("[data-cancel]", dlg).onclick = () => done(null);
      dlg.oncancel = () => resolve(null);
      dlg.showModal(); input.focus(); input.select();
    });
  }

  async function createPlaylist(songs = [], go = true) {
    if (P.offline) { toast("Hors connexion : impossible pour l'instant", true); return null; }
    const name = await askText("Nouvelle playlist", songs.length === 1 ? songs[0].title : "", "Créer");
    if (!name) return null;
    try {
      const r = await api("/api/p/playlists", { body: { name, song_ids: songs.map((s) => s.id) } });
      await loadPlaylists(true);
      toast(`Playlist « ${name} » créée`);
      if (go) location.hash = `#playlist/${enc(r.id)}`;
      return r.id;
    } catch (err) { toast(err.message, true); return null; }
  }

  // Choisir une playlist : renvoie {id, name} ou {newName} ou null
  function pickPlaylist(title) {
    return new Promise(async (resolve) => {
      const dlg = $("#plDlg");
      $("#plDlgTitle").textContent = title;
      $("#plDlgName").value = "";
      $("#plDlgList").innerHTML = `<p class="muted">Chargement…</p>`;
      let done = false;
      const finish = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
      $("#plDlgNew").onsubmit = (e) => { e.preventDefault(); const n = $("#plDlgName").value.trim(); if (n) finish({ newName: n }); };
      $("#plDlgClose").onclick = () => finish(null);
      dlg.oncancel = () => finish(null);
      dlg.showModal();
      const pls = (await loadPlaylists(true)).filter((p) => p.editable);
      $("#plDlgList").innerHTML = pls.length ? pls.map((p) => `<button type="button" class="menu-item" data-pl="${esc(p.id)}">
          ${img(p.coverArt, 96, "mi-cover")}<span><b>${esc(p.name)}</b><small>${plural(p.songCount, "titre")}</small></span></button>`).join("")
        : `<p class="muted">Aucune playlist pour l'instant : crée-la ci-dessus.</p>`;
      $("#plDlgList").onclick = (e) => {
        const b = e.target.closest("[data-pl]"); if (!b) return;
        const p = pls.find((x) => x.id === b.dataset.pl); finish({ id: p.id, name: p.name });
      };
    });
  }

  async function addToPlaylistFlow(songs) {
    if (P.offline) { toast("Hors connexion : impossible pour l'instant", true); return; }
    if (!songs.length) return;
    const choice = await pickPlaylist(songs.length > 1 ? `Ajouter ${songs.length} titres à…` : `Ajouter « ${songs[0].title} » à…`);
    if (!choice) return;
    try {
      if (choice.newName) {
        await api("/api/p/playlists", { body: { name: choice.newName, song_ids: songs.map((s) => s.id) } });
        toast(`Playlist « ${choice.newName} » créée`);
      } else {
        const r = await api(`/api/p/playlist/${enc(choice.id)}/add`, { body: { song_ids: songs.map((s) => s.id) } });
        toast(r.added ? `Ajouté à « ${choice.name} »${r.skipped ? ` (${r.skipped} déjà dedans)` : ""}` : `Déjà dans « ${choice.name} »`);
        P.pageCache.delete(`playlist:${choice.id}`);
        if (OFF.coll("playlist", choice.id)) OFF.sync(true);
      }
      loadPlaylists(true);
    } catch (err) { toast(err.message, true); }
  }

  // ======================================================================
  //  Menus (⋮)
  // ======================================================================
  let menuActions = [];
  function openMenu(headHTML, items) {
    menuActions = items.filter(Boolean);
    $("#menuHead").innerHTML = headHTML;
    $("#menuList").innerHTML = menuActions.map((it, i) =>
      `<button type="button" class="menu-item${it.danger ? " danger" : ""}" data-mi="${i}">${ico(it.icon)}<span>${esc(it.label)}</span></button>`).join("");
    $("#menuDlg").showModal();
  }
  $("#menuList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mi]"); if (!b) return;
    const it = menuActions[+b.dataset.mi];
    $("#menuDlg").close();
    if (it) it.run();
  });
  $("#menuClose").addEventListener("click", () => $("#menuDlg").close());
  for (const id of ["#menuDlg", "#plDlg"]) {
    $(id).addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });   // clic à côté = fermer
  }

  function songHead(s) {
    return `${img(s.coverArt, 96, "mh-cover")}<div><b>${esc(s.title)}</b><span>${esc(s.artist)}${s.album ? " · " + esc(s.album) : ""}</span></div>`;
  }

  function openSongMenu(s, opt = {}) {
    if (s.yt) { ytMenu(asYt(s)); return; }
    const ctx = opt.ctx || null;
    const online = !P.offline;
    const saved = OFF.coll("song", s.id);
    openMenu(songHead(s), [
      !opt.fromPlayer && { icon: "next2", label: "Lire ensuite", run: () => playNext([s]) },
      !opt.fromPlayer && { icon: "queue", label: "Ajouter à la file", run: () => addToQueue([s]) },
      online && { icon: "addpl", label: "Ajouter à une playlist", run: () => addToPlaylistFlow([s]) },
      online && { icon: "heart", label: s.starred ? "Retirer des titres likés" : "Ajouter aux titres likés", run: () => toggleLike(s) },
      online && ctx?.type === "playlist" && ctx.editable && opt.index != null &&
        { icon: "close", label: "Retirer de cette playlist", run: () => removeFromPlaylist(ctx, opt.index, s) },
      online && { icon: "radio", label: "Radio à partir de ce titre", run: () => go(`#radio/song/${enc(s.id)}`) },
      s.albumId && { icon: "album", label: "Voir l'album", run: () => go(`#album/${enc(s.albumId)}`) },
      s.artistId && { icon: "artist", label: "Voir l'artiste", run: () => go(`#artiste/${enc(s.artistId)}`) },
      OFF.supported && online && !saved && { icon: "dl", label: "Télécharger sur cet appareil",
        run: () => OFF.save({ type: "song", id: s.id, name: s.title, sub: s.artist, coverArt: s.coverArt }, [s]) },
      OFF.supported && saved && { icon: "trash", label: "Retirer de cet appareil", run: () => OFF.remove("song", s.id) },
      opt.fromPlayer && { icon: "moon", label: sleepLabel(), run: () => setTimeout(sleepMenu, 50) },
      opt.fromPlayer && ANDROID && !NAT && { icon: "vol", label: bridgeOn() ? "Anti-coupure écran verrouillé : activé" : "Anti-coupure écran verrouillé : désactivé",
        run: () => { store.set("studio.bridge", !bridgeOn()); if (!bridgeOn()) bridgeStop();
          toast(bridgeOn() ? "Anti-coupure activé" : "Anti-coupure désactivé"); } },
      opt.fromPlayer && { icon: "radio", label: autoplayOn() ? "Lecture automatique : activée" : "Lecture automatique : désactivée",
        run: () => { store.set("studio.autoplay", !autoplayOn()); if (NAT) NAT.modes(PL.repeat);
          toast(autoplayOn() ? "Lecture automatique activée : à la fin de la file, des titres dans le même esprit s'enchaînent"
                             : "Lecture automatique désactivée : la musique s'arrête à la fin de la file"); } },
      online && opt.fromPlayer && { icon: "check", label: store.get("studio.normalize", true) ? "Volume homogène : activé" : "Volume homogène : désactivé",
        run: () => { store.set("studio.normalize", !store.get("studio.normalize", true)); applyGain();
          toast(store.get("studio.normalize", true) ? "Volume homogène activé" : "Volume homogène désactivé"); } },
      online && { icon: "edit", label: "Corriger ou remplacer (Studio)", run: () => editInStudio(s) },
    ]);
  }

  async function editInStudio(s) {
    try {
      const d = await api(`/api/p/song/${enc(s.id)}`);
      if (!d.studio) { toast("Ce titre n'a pas été ajouté par Studio : corrige-le depuis Navidrome", true); return; }
      closeNP();
      openEditor(d.studio);            // fenêtre « Corriger » existante de Studio
    } catch (err) { toast(err.message, true); }
  }

  async function removeFromPlaylist(ctx, index, s) {
    try {
      await api(`/api/p/playlist/${enc(ctx.id)}/remove`, { body: { indexes: [index], song_ids: [s.id] } });
      toast(`« ${s.title} » retiré de la playlist`);
      P.pageCache.delete(`playlist:${ctx.id}`);
      if (OFF.coll("playlist", ctx.id)) OFF.sync(true);
      loadPlaylists(true);
      if (location.hash === `#playlist/${enc(ctx.id)}`) loadPage("playlist", ctx.id, true);
    } catch (err) { toast(err.message, true); }
  }

  // ======================================================================
  //  Lignes de titres et cartes
  // ======================================================================
  function trackList(songs, ctx, opts = {}) {
    if (!songs.length) return `<p class="empty">${opts.empty || "Aucun titre."}</p>`;
    const key = regList(songs, ctx);
    const cur = PL.cur()?.id;
    return `<ul class="tracks">${songs.map((s, i) => `<li class="trk${s.id === cur ? " playing" : ""}${s.starred ? " liked" : ""}${P.offline && !OFF.hasSong(s.id) ? " unavailable" : ""}"
        data-l="${key}" data-i="${i}" data-sid="${esc(s.id)}" tabindex="0">
        ${opts.num ? `<span class="num">${i + 1}</span>` : img(s.coverArt, 96)}
        <span class="meta"><b>${esc(s.title)}</b><span>${OFF.hasSong(s.id) ? `<i class="dl-mark" title="Téléchargé">${ico("dl")}</i>` : ""}${esc(s.artist)}${opts.album && s.album ? " · " + esc(s.album) : ""}</span></span>
        <span class="dur">${fmt(s.duration)}</span>
        <button type="button" class="icon-btn more" data-menu aria-label="Plus d'options pour ${esc(s.title)}">${ico("more")}</button></li>`).join("")}</ul>`;
  }

  function card({ href, cov, title, sub, round = false, likes = false, grad = null }) {
    const art = likes ? `<span class="likes-ico">${ico("heart")}</span>`
      : grad ? `<span class="mix-cv" style="--c:${grad.c}">${ico(grad.icon)}<em>${esc(title)}</em></span>` : img(cov, 300);
    return `<a class="card${round ? " round" : ""}" href="${href}">
      <span class="cv">${art}</span>
      <b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</a>`;
  }
  const albumCard = (a) => card({ href: `#album/${enc(a.id)}`, cov: a.coverArt, title: a.name, sub: a.artist });
  const AVATAR_COLORS = ["#7C5CFF", "#E8590C", "#0B8A6F", "#C2255C", "#1971C2", "#8F6B00", "#5F3DC4", "#2B8A3E"];
  const initials = (name) => {
    let h = 0; for (const ch of name || "?") h = (h * 31 + ch.codePointAt(0)) >>> 0;
    const letter = [...(name || "?").trim()][0]?.toUpperCase() || "?";
    return `<span class="ph-ico initials" style="--c:${AVATAR_COLORS[h % AVATAR_COLORS.length]}">${esc(letter)}</span>`;
  };
  const artistImg = (a, size, cls = "") => a.coverArt ? img(a.coverArt, size, cls) : initials(a.name);
  const artistCard = (a) => `<a class="card round" href="#artiste/${enc(a.id)}"><span class="cv">${artistImg(a, 300)}</span>
      <b>${esc(a.name)}</b><span>Artiste</span></a>`;
  const playlistCard = (p) => card({ href: `#playlist/${enc(p.id)}`, cov: p.coverArt, title: p.name,
    sub: p.smart ? (p.comment || "Playlist automatique") : plural(p.songCount, "titre") });
  const shelf = (title, inner, more = "") => inner ? `<section class="sec"><div class="sec-head"><h2>${title}</h2>${more}</div><div class="row-scroll">${inner}</div></section>` : "";

  // Résultats YouTube (recherche, « À découvrir », radios) : + pour télécharger dans ta musique
  function ytList(items, opts = {}) {
    if (!items.length) return "";
    const key = regYt(items);
    const cur = PL.cur()?.id;
    return `<ul class="tracks yt-list">${items.map((r, i) => `<li class="trk yt${ytSong(r).id === cur ? " playing" : ""}" data-y="${key}" data-i="${i}" data-vid="${esc(r.video_id)}" data-sid="${esc(ytSong(r).id)}" tabindex="0" title="Touche pour écouter, ＋ pour l'ajouter à ta musique">
        <img src="${esc(r.thumbnail || "")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <span class="meta"><b>${esc(r.title)}</b><span><i class="src-tag">${r.kind === "video" ? "Clip" : "YouTube"}</i>${esc(r.artist || "")}${r.duration ? " · " + fmt(r.duration) : ""}</span></span>
        <span class="yt-act">${ytButton(r)}</span>
        ${opts.noMenu ? "" : `<button type="button" class="icon-btn more" data-ymenu aria-label="Plus d'options">${ico("more")}</button>`}</li>`).join("")}</ul>`;
  }
  function ytState(r) {
    const st = P.yt.get(r.video_id);
    if (st) return st;
    if (r.song_id || r.already) return { state: "done", songId: r.song_id };
    return { state: "idle" };
  }
  function ytButton(r) {
    const st = ytState(r);
    if (st.state === "done") return `<button type="button" class="yt-btn ok" data-yplay aria-label="Écouter ${esc(r.title)}">${ico("play")}</button>`;
    if (st.state === "queued" || st.state === "running")
      return `<span class="yt-busy" title="${esc(st.step || "")}">${ico("spin", "spin")}<small>${st.state === "queued" ? "En attente" : "Ajout…"}</small></span>`;
    if (st.state === "error") return `<button type="button" class="yt-btn err" data-yadd title="${esc(st.error || "")}" aria-label="Réessayer">${ico("alert")}</button>`;
    return `<button type="button" class="yt-btn" data-yadd aria-label="Ajouter ${esc(r.title)} à ma musique">${ico("plus")}</button>`;
  }
  function refreshYt(vid) {
    $$(`.trk.yt[data-vid="${CSS.escape(vid)}"]`).forEach((li) => {
      const entry = P.lists.get(li.dataset.y); if (!entry) return;
      li.querySelector(".yt-act").innerHTML = ytButton(entry.yt[+li.dataset.i]);
    });
    if (PL.cur()?.yt === vid) renderLike();
  }

  async function ytAdd(r, extra = {}) {
    if (P.offline) { toast("Hors connexion : impossible pour l'instant", true); return; }
    P.yt.set(r.video_id, { state: "queued" }); refreshYt(r.video_id);
    try {
      const d = await api("/api/add", { body: { url: r.url || `https://music.youtube.com/watch?v=${r.video_id}`,
        title: r.title, artist: r.artist, album: r.album || r.title, thumbnail: r.thumbnail, ...extra } });
      P.yt.set(r.video_id, { state: "queued", jobId: d.job_id });
      toast(`« ${r.title} » arrive dans ta musique…`);
      pollYt(); refreshStatus();
    } catch (err) { P.yt.set(r.video_id, { state: "error", error: err.message }); refreshYt(r.video_id); toast(err.message, true); }
  }
  function pollYt() {
    if (P.ytPoll) return;
    P.ytPoll = setInterval(async () => {
      const pending = [...P.yt.entries()].filter(([, v]) => (v.state === "queued" || v.state === "running") && v.jobId);
      if (!pending.length) { clearInterval(P.ytPoll); P.ytPoll = null; return; }
      try {
        const d = await api(`/api/jobs/status?ids=${pending.map(([, v]) => v.jobId).join(",")}`);
        for (const j of d.jobs) {
          const entry = pending.find(([, v]) => v.jobId === j.id); if (!entry) continue;
          const [vid, prevSt] = entry;
          const st = j.status === "done" ? { state: "done", songId: j.song_id }
            : j.status === "error" || j.status === "cancelled" ? { state: "error", error: j.error || "Annulé" }
            : { state: j.status, step: j.step, jobId: j.id };
          P.yt.set(vid, st);
          if (st.state !== prevSt.state || st.step !== prevSt.step) refreshYt(vid);
          if (st.state === "done" && prevSt.state !== "done") {
            toast(`« ${j.title || "Le titre"} » est dans ta musique ▶`);
            P.pageCache.clear();
          }
          if (st.state === "error" && prevSt.state !== "error") toast(`Échec : ${st.error}`, true);
        }
      } catch (_) {}
    }, 2500);
  }
  async function ytPlay(r) {
    const st = ytState(r);
    let id = st.songId || r.song_id;
    try {
      if (!id) { toast("Le titre est presque prêt, encore un instant…"); return; }
      const d = await api(`/api/p/song/${enc(id)}`);
      playList([d.song], 0, null);
    } catch (err) { toast(err.message, true); }
  }
  function ytMenu(r) {
    const st = ytState(r);
    openMenu(`<img class="mh-cover" src="${esc(r.thumbnail || "")}" alt=""><div><b>${esc(r.title)}</b><span>${esc(r.artist || "")}</span></div>`, [
      st.state === "idle" || st.state === "error" ? { icon: "plus", label: "Ajouter à ma musique", run: () => ytAdd(r) } : null,
      st.state === "idle" || st.state === "error" ? { icon: "addpl", label: "Ajouter dans une playlist…", run: async () => {
        const c = await pickPlaylist(`Ajouter « ${r.title} » dans…`);
        if (c) ytAdd(r, c.newName ? { new_playlist: c.newName } : { playlist_id: c.id });
      } } : null,
      st.state === "done" ? { icon: "play", label: "Écouter", run: () => ytPlay(r) } : null,
      { icon: "yt", label: "Voir sur YouTube", run: () => window.open(`https://www.youtube.com/watch?v=${enc(r.video_id)}`, "_blank", "noopener") },
      { icon: "edit", label: "Modifier le titre avant d'ajouter", run: () => {
        location.hash = "#ajouter"; $("#linkInput").value = `https://www.youtube.com/watch?v=${r.video_id}`; inspect();
      } },
    ]);
  }

  // ======================================================================
  //  Albums YouTube Music : ajout d'un album entier, rangé comme un vrai album (pas en playlist)
  //  Créé par Gauthier Doumont
  // ======================================================================
  const ytAlbumCard = (a) => `<a class="card" href="#" data-ytalbum="${esc(a.browse_id)}"><span class="cv"><img src="${esc(a.thumbnail || "")}" alt="" loading="lazy"></span>
      <b>${esc(a.title)}</b><span>${esc([a.kind, a.artist, a.year].filter(Boolean).join(" · "))}</span></a>`;
  function ytAlbumShelf(albums) {
    return albums && albums.length ? shelf("Albums sur YouTube", albums.map(ytAlbumCard).join("")) : "";
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-ytalbum]"); if (!a) return;
    e.preventDefault(); openYtAlbum(a.dataset.ytalbum);
  });
  async function openYtAlbum(ref, data = null) {
    let dlg = $("#ytAlbumDlg");
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "ytAlbumDlg"; dlg.className = "sheet menu yt-album";
      dlg.innerHTML = `<div class="ya-body"></div>`;
      dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-yaclose]")) dlg.close(); });
      document.body.appendChild(dlg);
    }
    const body = $(".ya-body", dlg);
    body.innerHTML = `<p class="muted">Chargement de l'album…</p>`;
    if (!dlg.open) dlg.showModal();
    let a;
    try { a = data || await api("/api/album/inspect", { body: { ref } }); }
    catch (err) {
      body.innerHTML = `<p class="empty">${esc(err.message)}</p><div class="row"><button type="button" class="ghost" data-yaclose>Fermer</button></div>`;
      return;
    }
    const avail = a.tracks.filter((t) => t.available).length;
    const dur = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");
    body.innerHTML = `<div class="menu-head"><img src="${esc(a.thumbnail || "")}" alt=""><div><b>${esc(a.title)}</b>
        <span>${esc([a.kind, a.artist, a.year].filter(Boolean).join(" · "))} · ${plural(a.count, "titre")}</span></div></div>
      <ol class="ya-tracks">${a.tracks.map((t) => `<li class="${t.available ? "" : "off"}"><span class="n">${t.track}</span>
        <span class="t">${esc(t.title)}${t.artist && t.artist !== a.artist ? `<small>${esc(t.artist)}</small>` : ""}</span>
        <span class="d">${t.already ? `<span class="ya-ok" title="Déjà dans ta musique">${ico("check")}</span>` : ""}${t.available ? dur(t.duration) : "indispo."}</span></li>`).join("")}</ol>
      <p class="muted small">Rangé comme un album (pochette, année, numéros de piste), sans créer de playlist.${a.owned ? ` ${plural(a.owned, "titre")} déjà chez toi : ${a.owned > 1 ? "ils seront rangés" : "il sera rangé"} aussi dans l'album.` : ""}</p>
      <div class="row"><button type="button" class="primary" data-yaadd ${avail ? "" : "disabled"}>Ajouter l'album (${plural(avail, "titre")})</button>
        <button type="button" class="ghost" data-yaclose>Fermer</button></div>`;
    $("[data-yaadd]", body).onclick = async (e) => {
      e.target.disabled = true;
      try {
        const r = await api("/api/album/add", { body: { ref: a.browse_id } });
        dlg.close();
        toast(`« ${r.title} » : ${plural(r.queued, "titre")} dans la file de téléchargement${r.missing ? ` (${r.missing} indisponible${r.missing > 1 ? "s" : ""})` : ""}`);
        if (typeof loadJobs === "function") loadJobs();
      } catch (err) { toast(err.message, true); e.target.disabled = false; }
    };
  }
  window.openYtAlbum = openYtAlbum;

  // Clics dans les listes (délégation : marche pour toutes les pages)
  document.addEventListener("click", (e) => {
    const li = e.target.closest(".trk[data-l]");
    if (li) {
      const entry = P.lists.get(li.dataset.l); if (!entry) return;
      const i = +li.dataset.i, s = entry.songs[i];
      if (SEL.justLong) { SEL.justLong = false; e.preventDefault(); return; }   // le « clic » qui termine un appui long
      if (SEL.key === li.dataset.l) { e.preventDefault(); toggleSel(i, e.shiftKey); return; }
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); enterSel(li.dataset.l, i); return; }   // ordinateur : Ctrl+clic
      if (SEL.key) exitSel();
      if (e.target.closest("[data-menu]")) { openSongMenu(s, { ctx: entry.ctx, index: i }); return; }
      if (PL.cur()?.id === s.id && PL.ctx && entry.ctx && PL.ctx.type === entry.ctx.type && PL.ctx.id === entry.ctx.id) { toggle(); return; }
      playList(entry.songs, i, entry.ctx);
      return;
    }
    const yl = e.target.closest(".trk.yt[data-y]");
    if (yl) {
      const entry = P.lists.get(yl.dataset.y); if (!entry) return;
      const r = entry.yt[+yl.dataset.i];
      if (e.target.closest("[data-ymenu]")) { ytMenu(r); return; }
      const st = ytState(r);
      if (e.target.closest("[data-yadd]")) { ytAdd(r); return; }
      if (e.target.closest("[data-yplay]") || st.state === "done") { ytPlay(r); return; }
      ytListen(entry.yt, +yl.dataset.i);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const li = e.target.closest(".trk[data-l], .trk.yt[data-y]");
    if (li && e.target === li) li.click();
  });

  // ======================================================================
  //  Sélection multiple : appui long sur un titre, puis on coche les autres
  // ======================================================================
  const SEL = { key: null, set: new Set(), anchor: null, justLong: false, pushed: false, timer: null, start: null, longAt: 0 };
  const selSongs = () => {
    const entry = SEL.key && P.lists.get(SEL.key);
    return entry ? [...SEL.set].sort((a, b) => a - b).map((i) => entry.songs[i]).filter(Boolean) : [];
  };
  function enterSel(key, i) {
    if (SEL.key && SEL.key !== key) $$(".trk.sel").forEach((r) => r.classList.remove("sel"));   // autre liste : on repart de zéro
    SEL.key = key; SEL.set = new Set([i]); SEL.anchor = i;
    document.body.classList.add("selecting");
    if (!SEL.pushed) { try { history.pushState({ sel: 1 }, ""); SEL.pushed = true; } catch (_) {} }
    watchSel();
    try { navigator.vibrate && navigator.vibrate(12); } catch (_) {}
    renderSel();
  }
  function exitSel(fromHistory = false) {
    if (!SEL.key) return;
    SEL.key = null; SEL.set.clear(); SEL.anchor = null;
    document.body.classList.remove("selecting");
    $$(".trk.sel").forEach((r) => r.classList.remove("sel"));
    $("#selBar").hidden = true;
    if (SEL.obs) { SEL.obs.disconnect(); SEL.obs = null; }
    if (SEL.pushed && !fromHistory) { SEL.pushed = false; history.back(); }
    SEL.pushed = false;
  }
  function watchSel() {
    if (SEL.obs || !("MutationObserver" in window)) return;
    let t = null;
    SEL.obs = new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => { if (SEL.key && !document.querySelector(`.trk[data-l="${SEL.key}"]`)) exitSel(); }, 60);
    });
    SEL.obs.observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
  }
  function toggleSel(i, range = false) {
    if (range && SEL.anchor !== null) {
      const [a, b] = [Math.min(SEL.anchor, i), Math.max(SEL.anchor, i)];
      for (let k = a; k <= b; k++) SEL.set.add(k);
    } else if (SEL.set.has(i)) SEL.set.delete(i);
    else SEL.set.add(i);
    SEL.anchor = i;
    if (!SEL.set.size) { exitSel(); return; }
    renderSel();
  }
  function renderSel() {
    const entry = SEL.key && P.lists.get(SEL.key);
    if (!entry) { exitSel(); return; }
    $$(".trk[data-l]").forEach((r) => r.classList.toggle("sel", r.dataset.l === SEL.key && SEL.set.has(+r.dataset.i)));
    const songs = selSongs(), n = songs.length;
    $("#selCount").textContent = `${n} titre${n > 1 ? "s" : ""} sélectionné${n > 1 ? "s" : ""}`;
    const allLiked = n && songs.every((x) => x.starred);
    const like = $('[data-sa="like"]');
    like.querySelector(".sa-ico").innerHTML = ico("heart");
    like.classList.toggle("on", !!allLiked);
    like.querySelector("small").textContent = allLiked ? "Je n'aime plus" : "J'aime";
    const visible = $$(`.trk[data-l="${SEL.key}"]`).filter((r) => r.offsetParent !== null);
    $('[data-sa="all"]').textContent = visible.length && visible.every((r) => SEL.set.has(+r.dataset.i)) ? "Aucun" : "Tout";
    const icons = { addpl: "addpl", queue: "queue", dl: "dl", more: "more", close: "close" };
    for (const [k, n2] of Object.entries(icons)) {
      const b = $(`[data-sa="${k}"]`); const slot = b.querySelector(".sa-ico") || b;
      if (!slot.firstChild) slot.innerHTML = ico(n2);
    }
    $('[data-sa="dl"]').hidden = !OFF.supported;
    $("#selBar").hidden = false;
  }
  async function selAction(a) {
    const songs = selSongs(), entry = SEL.key && P.lists.get(SEL.key), ctx = entry?.ctx;
    if (a === "close") { exitSel(); return; }
    if (a === "all") {
      if (!entry) return;
      const visible = $$(`.trk[data-l="${SEL.key}"]`).filter((r) => r.offsetParent !== null).map((r) => +r.dataset.i);
      if (visible.every((k) => SEL.set.has(k))) { exitSel(); return; }
      visible.forEach((k) => SEL.set.add(k)); renderSel(); return;
    }
    if (!songs.length) return;
    const online = !P.offline;
    const needOnline = () => { if (!online) toast("Hors connexion : impossible pour l'instant", true); return online; };
    if (a === "like") {
      if (!needOnline()) return;
      const on = !songs.every((x) => x.starred);
      try {
        await api("/api/p/star", { body: { ids: songs.map((x) => x.id), on } });
        const ids = new Set(songs.map((x) => x.id));
        for (const { songs: l } of P.lists.values()) (l || []).forEach((x) => { if (ids.has(x.id)) x.starred = on; });
        PL.queue.forEach((x) => { if (ids.has(x.id)) x.starred = on; });
        $$(".trk[data-sid]").forEach((r) => { if (ids.has(r.dataset.sid)) r.classList.toggle("liked", on); });
        renderLike(); save(true);
        P.pageCache.delete("likes");
        if (OFF.coll("likes", "likes")) OFF.sync(true);
        toast(on ? `${plural(songs.length, "titre")} ajouté${songs.length > 1 ? "s" : ""} aux titres likés`
                 : `${plural(songs.length, "titre")} retiré${songs.length > 1 ? "s" : ""} des titres likés`);
        exitSel();
        if (location.hash === "#likes") loadPage("likes", "", true);
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (a === "addpl") { if (!needOnline()) return; exitSel(); await addToPlaylistFlow(songs); return; }
    if (a === "queue") { exitSel(); addToQueue(songs); return; }
    if (a === "dl") { if (!needOnline()) return; exitSel(); OFF.saveMany(songs); return; }
    if (a === "more") {
      const canRemove = online && ctx?.type === "playlist" && ctx.editable && !ctx.smart;
      const idx = [...SEL.set].sort((x, y) => x - y);
      openMenu(`<span class="mh-cover"><span class="ph-ico">${ico("check")}</span></span><div><b>${plural(songs.length, "titre")}</b><span>Sélection</span></div>`, [
        { icon: "play", label: "Lire maintenant", run: () => { exitSel(); playList(songs, 0, { type: "selection", id: String(Date.now()), name: ctx?.name ? `${ctx.name} (sélection)` : "Sélection", label: "ta sélection" }); } },
        { icon: "next2", label: "Lire ensuite", run: () => { exitSel(); playNext(songs); } },
        { icon: "queue", label: "Ajouter à la file", run: () => { exitSel(); addToQueue(songs); } },
        online && { icon: "plus", label: "Créer une playlist avec ces titres", run: async () => { exitSel(); await createPlaylist(songs, true); } },
        canRemove && { icon: "close", label: `Retirer de « ${ctx.name} »`, danger: true, run: async () => {
          try {
            await api(`/api/p/playlist/${enc(ctx.id)}/remove`, { body: { indexes: idx, song_ids: songs.map((x) => x.id) } });
            toast(`${plural(songs.length, "titre")} retiré${songs.length > 1 ? "s" : ""} de la playlist`);
            exitSel();
            P.pageCache.delete(`playlist:${ctx.id}`);
            if (OFF.coll("playlist", ctx.id)) OFF.sync(true);
            loadPlaylists(true);
            if (location.hash === `#playlist/${enc(ctx.id)}`) loadPage("playlist", ctx.id, true);
          } catch (err) { toast(err.message, true); }
        } },
      ]);
    }
  }
  $("#selBar").addEventListener("click", (e) => { const b = e.target.closest("[data-sa]"); if (b) selAction(b.dataset.sa); });
  window.addEventListener("popstate", () => {
    if (SEL.key) { SEL.pushed = false; exitSel(true); return; }
    if (history.state?.sel && $("#np").hidden) history.back();     // entrée laissée par une sélection quittée en changeant de page
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && SEL.key) { e.stopPropagation(); exitSel(); } }, true);

  // Appui long (téléphone) ou clic droit (ordinateur) sur un titre → sélection
  document.addEventListener("pointerdown", (e) => {
    const li = e.target.closest(".trk[data-l]");
    SEL.justLong = false;                          // nouveau geste : l'appui long précédent est terminé
    if (!li || e.target.closest("[data-menu]") || (e.pointerType === "mouse" && e.button !== 0)) return;
    clearTimeout(SEL.timer);
    SEL.start = { x: e.clientX, y: e.clientY, li };
    SEL.timer = setTimeout(() => {
      if (!SEL.start || SEL.start.li !== li || !li.isConnected) return;
      SEL.justLong = true; SEL.longAt = Date.now();
      const key = li.dataset.l, i = +li.dataset.i;
      if (SEL.key === key) toggleSel(i); else enterSel(key, i);
    }, 480);
  }, { passive: true });
  const cancelLong = () => { clearTimeout(SEL.timer); SEL.start = null; };
  document.addEventListener("pointermove", (e) => {
    if (SEL.start && Math.hypot(e.clientX - SEL.start.x, e.clientY - SEL.start.y) > 10) cancelLong();
  }, { passive: true });
  document.addEventListener("pointerup", () => { clearTimeout(SEL.timer); SEL.start = null; }, { passive: true });
  document.addEventListener("pointercancel", cancelLong, { passive: true });
  document.addEventListener("scroll", cancelLong, { passive: true, capture: true });
  document.addEventListener("contextmenu", (e) => {
    const li = e.target.closest(".trk[data-l]");
    if (!li) return;
    e.preventDefault();                              // pas de menu du navigateur sur un titre
    const pending = !!SEL.start;                     // Android : le menu arrive avant la fin de l'appui long
    cancelLong();
    if (!pending && Date.now() - SEL.longAt < 1000) return;   // déjà géré par l'appui long
    SEL.justLong = pending; SEL.longAt = Date.now();          // clic droit (ordinateur) : aucun clic ne suit
    const key = li.dataset.l, i = +li.dataset.i;
    if (SEL.key === key) toggleSel(i); else enterSel(key, i);
  });

  // Écouter une recommandation sans l'ajouter : toute la liste devient la file (comme une radio)
  function ytListen(items, i) {
    if (P.offline) { toast("Hors connexion : impossible pour l'instant", true); return; }
    const songs = items.map(ytSong);
    const cur = PL.cur();
    if (cur && cur.id === songs[i].id && PL.ctx?.type === "yt") { toggle(); return; }
    toast(songs[i].yt ? `Préparation de « ${songs[i].title} »… (quelques secondes)` : `« ${songs[i].title} »`);
    playList(songs, i, { type: "yt", id: "decouvertes", name: "Recommandations", label: "À découvrir" });
  }

  // ======================================================================
  //  Pages : accueil
  // ======================================================================
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Bonne nuit" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir"; };
  const skeleton = (n = 6) => `<div class="sk-wrap">${"<div class=\"sk\"></div>".repeat(n)}</div>`;
  const offlineBox = (what) => `<div class="empty-state">${ico("dl")}<h2>Hors connexion</h2>
    <p>${what}</p><a class="primary-link" href="#biblio/telecharges">Voir mes titres téléchargés</a></div>`;

  async function loadHome() {
    $("#greet").textContent = `${greeting()}${P.me ? ", " + P.me.name : ""}`;
    const box = $("#homeBody");
    if (P.offline) { box.innerHTML = offlineBox("L'accueil revient dès que le NAS est joignable. Tes titres téléchargés restent disponibles."); return; }
    if (!box.innerHTML) box.innerHTML = skeleton();
    const token = ++P.pageToken;
    let d;
    try { d = await api("/api/p/home"); }
    catch (err) { if (token === P.pageToken) box.innerHTML = err.offline ? offlineBox("Le NAS est injoignable pour l'instant.") : `<p class="empty">${esc(err.message)}</p>`; return; }
    if (token !== P.pageToken) return;
    P.playlists = d.playlists; renderSidePlaylists();
    if (!d.count) {
      box.innerHTML = `<div class="empty-state">${ico("note")}<h2>Ta bibliothèque est vide</h2>
        <p>Cherche un titre et touche ＋ : il arrive dans ta musique en une minute. Ou récupère tes playlists Spotify.</p>
        <div class="row center"><a class="primary-link" href="#recherche">Rechercher un titre</a><a class="ghost-link" href="#spotify">Importer Spotify</a></div></div>`;
      return;
    }
    const quick = [{ href: "#likes", title: "Titres likés", likes: true }]
      .concat(d.playlists.filter((p) => !p.smart).slice(0, 3).map((p) => ({ href: `#playlist/${enc(p.id)}`, title: p.name, cov: p.coverArt })))
      .concat(d.playlists.filter((p) => p.smart && /mix|top/i.test(p.name)).map((p) => ({ href: `#playlist/${enc(p.id)}`, title: p.name, cov: p.coverArt })))
      .concat(d.recent.map((a) => ({ href: `#album/${enc(a.id)}`, title: a.name, cov: a.coverArt })))
      .slice(0, 8);
    const mixes = d.mixes.map((m) => card({
      href: m.kind === "artist" ? `#radio/artist/${enc(m.id)}` : `#radio/${m.kind}`,
      cov: m.coverArt, title: m.title, sub: m.subtitle,
      grad: m.kind === "rediscover" ? { c: "#0B8A6F", icon: "repeat" } : m.kind === "random" ? { c: "#E8590C", icon: "shuffle" } : null,
    })).join("") + d.playlists.filter((p) => p.smart).map(playlistCard).join("");
    box.innerHTML = `
      <div class="quick">${quick.map((q) => `<a class="qt" href="${q.href}">${q.likes ? `<span class="likes-ico">${ico("heart")}</span>` : img(q.cov, 96)}<b>${esc(q.title)}</b></a>`).join("")}</div>
      ${shelf("Tes mix et radios", mixes)}
      ${shelf("Écoutés récemment", d.recent.map(albumCard).join(""))}
      ${shelf("Tes playlists", d.playlists.filter((p) => !p.smart).map(playlistCard).join(""),
        `<button type="button" class="link-btn" data-newpl>Créer</button>`)}
      ${shelf("Tes artistes", d.top_artists.map((a) => artistCard(a)).join(""))}
      <section class="sec" id="homeDiscover" hidden><div class="sec-head"><h2>À découvrir</h2><span class="muted small">Proche de ce que tu écoutes — touche un titre pour l'écouter, ＋ pour le garder</span></div><div id="homeDiscoverList"></div></section>
      ${shelf("Derniers ajouts", d.newest.map(albumCard).join(""))}
      ${shelf("Les plus écoutés", d.frequent.map(albumCard).join(""))}`;
    loadDiscover(token);
  }
  async function loadDiscover(token) {
    try {
      const d = await api("/api/p/discover");
      if (token !== P.pageToken || !d.tracks.length || !$("#homeDiscover")) return;
      $("#homeDiscoverList").innerHTML = ytList(d.tracks.slice(0, 10));
      $("#homeDiscover").hidden = false;
    } catch (_) {}
  }

  // ======================================================================
  //  Pages : recherche
  // ======================================================================
  const BROWSE = [
    { href: "#likes", t: "Titres likés", c: "#7C5CFF" }, { href: "#radio/random", t: "Au hasard", c: "#E8590C" },
    { href: "#radio/rediscover", t: "Redécouvertes", c: "#0B8A6F" }, { href: "#biblio/titres", t: "Tous mes titres", c: "#C2255C" },
    { href: "#spotify", t: "Importer Spotify", c: "#1A9E4B" }, { href: "#ajouter", t: "Coller un lien YouTube", c: "#B42318" },
    { href: "#biblio/telecharges", t: "Téléchargés", c: "#1971C2" }, { href: "#stats", t: "Mes stats", c: "#8F6B00" },
  ];
  function renderBrowse() {
    const recent = store.get(`studio.searches.${P.me?.id}`, []);
    $("#searchBody").innerHTML = `
      ${recent.length ? `<section class="sec"><div class="sec-head"><h2>Recherches récentes</h2><button type="button" class="link-btn" data-clearsearch>Effacer</button></div>
        <div class="chips">${recent.map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div></section>` : ""}
      <section class="sec"><h2>Parcourir</h2><div class="browse">${BROWSE.map((b) =>
        `<a class="tile" href="${b.href}" style="--c:${b.c}"><b>${esc(b.t)}</b></a>`).join("")}</div></section>`;
  }
  function rememberSearch(q) {
    const k = `studio.searches.${P.me?.id}`;
    store.set(k, [q, ...store.get(k, []).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8));
  }
  let searchTimer, ytTimer;
  $("#searchInput").addEventListener("input", () => {
    clearTimeout(searchTimer); clearTimeout(ytTimer);
    const q = $("#searchInput").value.trim();
    if (!q) { P.search.q = ""; renderBrowse(); return; }
    searchTimer = setTimeout(() => runSearch(q), 220);
    if (q.length >= 2 && !P.offline) ytTimer = setTimeout(() => runYtSearch(q), 900);
  });
  $("#searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("#searchInput").value.trim(); if (!q) return;
    clearTimeout(searchTimer); clearTimeout(ytTimer);
    rememberSearch(q); runSearch(q); if (!P.offline) runYtSearch(q);
    $("#searchInput").blur();
  });
  $("#searchBody").addEventListener("click", (e) => {
    const c = e.target.closest("[data-q]");
    if (c) { $("#searchInput").value = c.dataset.q; $("#searchForm").requestSubmit(); return; }
    if (e.target.closest("[data-clearsearch]")) { store.set(`studio.searches.${P.me?.id}`, []); renderBrowse(); }
    if (e.target.closest("[data-moresongs]")) { $("#searchSongs").classList.add("all"); e.target.closest("[data-moresongs]").remove(); }
  });

  async function runSearch(q) {
    const token = ++P.search.token;
    P.search.q = q;
    let d;
    if (P.offline) {
      const n = q.toLowerCase();
      const songs = OFF.allSongs().filter((s) => `${s.title} ${s.artist} ${s.album}`.toLowerCase().includes(n));
      d = { songs, albums: [], artists: [] };
    } else {
      try { d = await api(`/api/p/search?q=${enc(q)}`); }
      catch (err) {
        if (token !== P.search.token) return;
        if (!err.offline) { $("#searchBody").innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
        const n = q.toLowerCase();       // NAS injoignable : on cherche dans les titres téléchargés
        d = { songs: OFF.allSongs().filter((s) => `${s.title} ${s.artist} ${s.album}`.toLowerCase().includes(n)), albums: [], artists: [] };
      }
    }
    if (token !== P.search.token) return;
    const ytInner = P.search.ytq === q ? P.search.ythtml : `<p class="muted">${q.length >= 2 ? "Recherche…" : "Tape au moins 2 lettres."}</p>`;
    const keepYt = `<section class="sec" id="ytResults" ${P.offline ? "hidden" : ""}>
      <div class="sec-head"><h2>Sur YouTube</h2><span class="muted small">Touche un titre pour l'écouter, ＋ pour l'ajouter à ta musique</span></div>
      <div id="ytList">${ytInner}</div></section>`;
    const none = !d.songs.length && !d.albums.length && !d.artists.length;
    $("#searchBody").innerHTML = `
      ${none ? `<p class="empty">Rien dans ta bibliothèque pour « ${esc(q)} ».${P.offline ? "" : " Regarde sur YouTube juste en dessous ↓"}</p>` : ""}
      ${d.songs.length ? `<section class="sec"><h2>Titres</h2><div id="searchSongs" class="limit">${trackList(d.songs, { type: "search", id: q, name: `Recherche « ${q} »`, label: "une recherche" }, { album: true })}</div>
        ${d.songs.length > 5 ? `<button type="button" class="link-btn" data-moresongs>Voir les ${d.songs.length} titres</button>` : ""}</section>` : ""}
      ${shelf("Artistes", d.artists.map(artistCard).join(""))}
      ${shelf("Albums", d.albums.map(albumCard).join(""))}
      ${keepYt}`;
  }
  async function runYtSearch(q) {
    try {
      const d = await api("/api/search", { body: { q } });
      P.search.ytq = q;
      P.search.ythtml = ytAlbumShelf(d.albums) + (ytList(d.results) || (d.albums?.length ? "" : `<p class="muted">Rien trouvé sur YouTube.</p>`));
    } catch (err) {
      P.search.ytq = q;
      P.search.ythtml = `<p class="muted">${esc(err.message)}</p>`;
    }
    if (P.search.q === q && $("#ytList")) $("#ytList").innerHTML = P.search.ythtml;
  }

  // ======================================================================
  //  Pages : bibliothèque
  // ======================================================================
  $("#libTabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-lt]"); if (!b) return;
    location.hash = `#biblio/${b.dataset.lt}`;
  });
  for (const id of ["#libNewPl", "#sideNewPl"]) $(id).addEventListener("click", () => createPlaylist());
  document.addEventListener("click", (e) => { if (e.target.closest("[data-newpl]")) createPlaylist(); });

  async function loadLib(tab) {
    tab = ["playlists", "albums", "artistes", "titres", "telecharges"].includes(tab) ? tab : (P.offline ? "telecharges" : P.libTab);
    P.libTab = tab;
    $$("#libTabs [data-lt]").forEach((b) => b.setAttribute("aria-selected", b.dataset.lt === tab));
    const box = $("#libBody");
    const token = ++P.pageToken;
    if (tab === "telecharges") { renderDownloads(token); return; }
    if (P.offline) { box.innerHTML = offlineBox("Ta bibliothèque complète revient dès que le NAS est joignable."); return; }
    box.innerHTML = skeleton(4);
    try {
      if (tab === "playlists") {
        const pls = await loadPlaylists(true);
        if (token !== P.pageToken) return;
        box.innerHTML = `<ul class="rows">
          <li><a class="row-link" href="#likes"><span class="likes-ico">${ico("heart")}</span><span><b>Titres likés</b><small>Playlist · ♥</small></span></a></li>
          ${pls.map((p) => `<li><a class="row-link" href="#playlist/${enc(p.id)}">${img(p.coverArt, 96)}<span><b>${esc(p.name)}</b>
            <small>${p.smart ? "Automatique" : "Playlist"} · ${plural(p.songCount, "titre")}</small></span>
            ${OFF.coll("playlist", p.id) ? `<i class="dl-mark big">${ico("dl")}</i>` : ""}</a></li>`).join("")}</ul>
          <button type="button" class="ghost" data-newpl>${ico("plus")} Créer une playlist</button>
          ${hiddenPlaylistsBox()}`;
      } else if (tab === "albums") {
        const sort = P.libSort.albums;
        const d = await api(`/api/p/albums?sort=${sort}&size=500`);
        if (token !== P.pageToken) return;
        box.innerHTML = `<div class="chips sorts" data-sort="albums">${[["newest", "Ajoutés récemment"], ["alpha", "A → Z"], ["artist", "Par artiste"], ["frequent", "Plus écoutés"]]
          .map(([k, l]) => `<button type="button" class="chip" aria-checked="${k === sort}" data-s="${k}">${l}</button>`).join("")}</div>
          <div class="grid">${d.albums.map(albumCard).join("") || `<p class="empty">Aucun album.</p>`}</div>`;
      } else if (tab === "artistes") {
        const d = await api("/api/p/artists");
        if (token !== P.pageToken) return;
        box.innerHTML = `<ul class="rows">${d.artists.map((a) => `<li><a class="row-link" href="#artiste/${enc(a.id)}">${artistImg(a, 96, "round")}
          <span><b>${esc(a.name)}</b><small>Artiste</small></span></a></li>`).join("") || `<li class="empty">Aucun artiste.</li>`}</ul>`;
      } else if (tab === "titres") {
        await renderAllSongs(token, 0);
      }
    } catch (err) { if (token === P.pageToken) box.innerHTML = err.offline ? offlineBox("Le NAS est injoignable pour l'instant.") : `<p class="empty">${esc(err.message)}</p>`; }
  }
  // Playlists qui portent juste le nom d'un chanteur : masquées, mais jamais effacées (un clic pour en garder une)
  function hiddenPlaylistsBox() {
    const h = P.hiddenPlaylists || [];
    if (!h.length) return "";
    return `<details class="hidden-pls"><summary>${plural(h.length, "playlist")} au nom d'un chanteur ${h.length > 1 ? "masquées" : "masquée"}</summary>
      <ul class="rows">${h.map((p) => `<li class="row-keep"><a class="row-link" href="#playlist/${enc(p.id)}">${img(p.coverArt, 96)}<span><b>${esc(p.name)}</b>
        <small>Masquée · ${plural(p.songCount, "titre")}</small></span></a>
        <button type="button" class="link-btn" data-keeppl="${esc(p.id)}">Afficher</button></li>`).join("")}</ul></details>`;
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-keeppl]");
    if (!b) return;
    try {
      await api(`/api/p/playlist/${enc(b.dataset.keeppl)}/keep`, { body: { keep: true } });
      toast("Playlist affichée avec les tiennes");
      await loadPlaylists(true);
      if (P.libTab === "playlists" && !$("#view-biblio").hidden) loadLib("playlists");
    } catch (err) { toast(err.message, true); }
  });

  async function renderAllSongs(token, offset) {
    const sort = P.libSort.titres;
    const d = await api(`/api/p/songs?sort=${sort}&offset=${offset}&size=300`);
    if (token !== P.pageToken) return;
    const box = $("#libBody");
    if (offset === 0) {
      P.allSongs = d.songs;
      box.innerHTML = `<div class="chips sorts" data-sort="titres">${[["title", "A → Z"], ["recent", "Ajoutés récemment"], ["artist", "Par artiste"], ["plays", "Plus écoutés"]]
        .map(([k, l]) => `<button type="button" class="chip" aria-checked="${k === sort}" data-s="${k}">${l}</button>`).join("")}</div>
        <div class="actions small-actions"><button type="button" class="play-big sm" data-allplay aria-label="Tout lire">${ico("play")}</button>
          <button type="button" class="icon-btn" data-allshuffle aria-label="Tout lire en aléatoire">${ico("shuffle")}</button>
          <span class="muted small">${plural(d.total, "titre")}</span></div>
        <div id="allSongs"></div>`;
    } else P.allSongs = P.allSongs.concat(d.songs);
    $("#allSongs").innerHTML = trackList(P.allSongs, { type: "all", id: "all", name: "Tous mes titres", label: "ta bibliothèque" }, { album: true })
      + (P.allSongs.length < d.total ? `<button type="button" class="ghost wide" data-moreall="${P.allSongs.length}">Afficher plus</button>` : "");
  }
  $("#libBody").addEventListener("click", async (e) => {
    const s = e.target.closest(".sorts [data-s]");
    if (s) { P.libSort[s.closest(".sorts").dataset.sort] = s.dataset.s; loadLib(P.libTab); return; }
    const m = e.target.closest("[data-moreall]");
    if (m) { m.disabled = true; try { await renderAllSongs(P.pageToken, +m.dataset.moreall); } catch (err) { toast(err.message, true); } return; }
    if (e.target.closest("[data-allplay], [data-allshuffle]")) {
      const shuffle = !!e.target.closest("[data-allshuffle]");
      try {
        const d = await api(`/api/p/songs?sort=title&size=5000`);
        playList(d.songs, 0, { type: "all", id: "all", name: "Tous mes titres", label: "ta bibliothèque" }, { shuffle, randomStart: shuffle });
      } catch (err) { toast(err.message, true); }
    }
  });

  // ======================================================================
  //  Pages : album, artiste, playlist, titres likés, radio
  // ======================================================================
  function hero({ label, title, sub, cov, round = false, likes = false }) {
    return `<header class="hero">
      <div class="hero-cv${round ? " round" : ""}">${likes ? `<span class="likes-ico xl">${ico("heart")}</span>` : !cov && round ? initials(title) : cov ? `<img src="${esc(cover(cov, 600))}" alt="" crossorigin="anonymous" data-hero onerror="this.style.visibility='hidden'">` : `<span class="ph-ico">${ico("radio")}</span>`}</div>
      <div class="hero-txt"><small>${esc(label)}</small><h1>${esc(title)}</h1><p>${sub}</p></div></header>`;
  }
  function actions(ctx, { dl = false, menu = true } = {}) {
    const key = `${ctx.type}:${ctx.id}`;
    return `<div class="actions">
      <button type="button" class="play-big" data-ctxplay="${esc(key)}" aria-label="Lecture">${ico("play")}</button>
      <button type="button" class="icon-btn big${PL.shuffle ? " on" : ""}" data-cshuffle aria-label="Lecture aléatoire">${ico("shuffle")}</button>
      ${dl && OFF.supported ? `<button type="button" class="icon-btn big dl-btn" data-dl="${esc(key)}" aria-label="Télécharger sur cet appareil"></button>` : ""}
      ${menu ? `<button type="button" class="icon-btn big" data-cmenu aria-label="Plus d'options">${ico("more")}</button>` : ""}
    </div>`;
  }
  function renderDlButtons() {
    $$("[data-dl]").forEach((b) => {
      const [type, ...rest] = b.dataset.dl.split(":"); const id = rest.join(":");
      const st = OFF.status(type, id);
      b.classList.toggle("on", st.saved && st.done >= st.total);
      b.classList.toggle("busy", st.saved && st.done < st.total);
      b.style.setProperty("--p", st.total ? `${Math.round((st.done / st.total) * 100)}%` : "0%");
      b.innerHTML = st.saved && st.done >= st.total ? ico("dlok") : ico("dl");
      b.title = !st.saved ? "Télécharger sur cet appareil" : st.done < st.total ? `Téléchargement : ${st.done}/${st.total}` : "Téléchargé — touche pour retirer";
      b.setAttribute("aria-label", b.title);
    });
    $$(".trk[data-sid]").forEach((li) => {
      const has = OFF.hasSong(li.dataset.sid);
      const meta = li.querySelector(".meta span");
      if (!meta) return;
      const mark = meta.querySelector(".dl-mark");
      if (has && !mark) meta.insertAdjacentHTML("afterbegin", `<i class="dl-mark" title="Téléchargé">${ico("dl")}</i>`);
      if (!has && mark) mark.remove();
    });
  }

  let page = null;   // ce qui est affiché dans la page (pour les boutons Lecture / Télécharger / ⋮)
  async function loadPage(kind, arg, force = false) {
    const box = $("#pageBody");
    const cacheKey = kind === "likes" ? "likes" : `${kind}:${arg}`;
    const token = ++P.pageToken;
    let d = !force && P.pageCache.get(cacheKey);
    if (d && Date.now() - d.at > (kind === "radio" ? 15 * 60e3 : 60e3)) d = null;
    if (!d) {
      box.innerHTML = `<div class="hero sk-hero"><div class="hero-cv sk"></div><div class="hero-txt"><div class="sk line"></div><div class="sk line short"></div></div></div>${skeleton(5)}`;
      try {
        d = await fetchPage(kind, arg);
        d.at = Date.now();
        if (!d.offline) P.pageCache.set(cacheKey, d);
      } catch (err) {
        if (token !== P.pageToken) return;
        box.innerHTML = err.offline ? offlineBox("Cette page n'est pas téléchargée sur cet appareil.") : `<div class="empty-state">${ico("alert")}<h2>Oups</h2><p>${esc(err.message)}</p></div>`;
        return;
      }
    }
    if (token !== P.pageToken) return;
    page = d;
    const ctx = d.ctx;
    box.innerHTML = hero(d.hero) + actions(ctx, { dl: d.downloadable }) + (d.before || "")
      + trackList(d.songs, ctx, { num: kind === "album", album: kind !== "album", empty: d.empty })
      + (d.after || "");
    const h = $("img[data-hero]", box);
    if (h) {
      const paint = () => { const c = dominantColor(h); if (c) box.querySelector(".hero").style.setProperty("--hero-c", c); };
      if (h.complete && h.naturalWidth) paint(); else h.addEventListener("load", paint, { once: true });
    }
    renderPlayState(); renderDlButtons();
  }

  async function fetchPage(kind, arg) {
    const offlineFallback = (type, id) => {
      const c = OFF.coll(type, id);
      if (!c) return null;
      const songs = c.songs.filter((s) => OFF.hasSong(s.id));
      return { offline: true, songs, ctx: { type, id, name: c.name, label: c.sub || c.name, editable: false }, downloadable: true,
        hero: { label: "Téléchargé", title: c.name, sub: `${esc(c.sub || "")} · ${plural(songs.length, "titre")}`, cov: c.coverArt, likes: type === "likes" } };
    };
    const tryApi = async (url, type, id) => {
      if (P.offline) { const f = offlineFallback(type, id); if (f) return { offlineData: f }; const e = new Error("Hors connexion"); e.offline = true; throw e; }
      try { return await api(url); }
      catch (err) { if (err.offline) { const f = offlineFallback(type, id); if (f) return { offlineData: f }; } throw err; }
    };
    if (kind === "album") {
      const d = await tryApi(`/api/p/album/${enc(arg)}`, "album", arg);
      if (d.offlineData) return d.offlineData;
      const a = d.album, dur = d.songs.reduce((t, s) => t + s.duration, 0);
      return { songs: d.songs, downloadable: true,
        ctx: { type: "album", id: a.id, name: a.name, label: a.name, artistId: a.artistId },
        hero: { label: "Album", title: a.name, cov: a.coverArt,
          sub: `${a.artistId ? `<a href="#artiste/${enc(a.artistId)}">${esc(a.artist)}</a>` : esc(a.artist)}${a.year ? " · " + a.year : ""} · ${plural(d.songs.length, "titre")}, ${fmtLong(dur)}` } };
    }
    if (kind === "playlist") {
      const d = await tryApi(`/api/p/playlist/${enc(arg)}`, "playlist", arg);
      if (d.offlineData) return d.offlineData;
      const p = d.playlist, dur = d.songs.reduce((t, s) => t + s.duration, 0);
      return { songs: d.songs, downloadable: true, empty: p.smart ? "Cette playlist automatique est encore vide : écoute un peu de musique !" : "Playlist vide. Ajoute des titres avec ⋮ → « Ajouter à une playlist ».",
        ctx: { type: "playlist", id: p.id, name: p.name, label: p.name, editable: p.editable, smart: p.smart },
        hero: { label: p.smart ? "Playlist automatique" : "Playlist", title: p.name, cov: p.coverArt,
          sub: `${p.comment ? esc(p.comment) + " · " : ""}${esc(P.me?.name || "")} · ${plural(d.songs.length, "titre")}, ${fmtLong(dur)}` } };
    }
    if (kind === "likes") {
      const d = await tryApi("/api/p/likes", "likes", "likes");
      if (d.offlineData) return d.offlineData;
      return { songs: d.songs, downloadable: true, empty: "Touche ♥ sur un titre pour le retrouver ici.",
        ctx: { type: "likes", id: "likes", name: "Titres likés", label: "Titres likés" },
        hero: { label: "Playlist", title: "Titres likés", likes: true, sub: `${esc(P.me?.name || "")} · ${plural(d.songs.length, "titre")}` } };
    }
    if (kind === "artiste") {
      const d = await tryApi(`/api/p/artist/${enc(arg)}`, "artist", arg);
      const a = d.artist;
      const top = d.songs.slice(0, 5);
      return { songs: d.songs, downloadable: false,
        ctx: { type: "artist", id: a.id, name: a.name, label: a.name },
        hero: { label: "Artiste", title: a.name, cov: a.coverArt, round: true, sub: `${plural(d.songs.length, "titre")} dans ta bibliothèque` },
        before: `<div class="row-actions"><a class="pill-link" href="#radio/artist/${enc(a.id)}">${ico("radio")} Radio ${esc(a.name)}</a></div><h2 class="list-title">Titres</h2>`,
        after: shelf("Albums", d.albums.map(albumCard).join("")),
        topCount: top.length };
    }
    if (kind === "radio") {
      if (P.offline) { const e = new Error("Hors connexion"); e.offline = true; throw e; }
      const [mode, id] = arg.split("/");
      const q = mode === "song" ? `song=${enc(id)}` : mode === "artist" ? `artist=${enc(id)}` : `kind=${enc(mode)}`;
      const d = await api(`/api/p/radio?${q}`);
      const seed = d.songs[0];
      return { songs: d.songs, downloadable: false,
        ctx: { type: "radio", id: arg, name: d.title, label: d.title },
        hero: { label: mode === "random" || mode === "rediscover" ? "Mix" : "Radio", title: d.title, sub: esc(d.subtitle || ""),
          cov: seed?.coverArt },
        after: d.suggestions?.length ? `<section class="sec"><div class="sec-head"><h2>À découvrir</h2><span class="muted small">Dans le même esprit, pas encore chez toi — touche pour écouter, ＋ pour garder</span></div>${ytList(d.suggestions)}</section>` : "" };
    }
    throw new Error("Page introuvable");
  }

  $("#pageBody").addEventListener("click", async (e) => {
    if (!page) return;
    const ctx = page.ctx;
    const play = e.target.closest("[data-ctxplay]");
    if (play) {
      const mine = PL.ctx && `${PL.ctx.type}:${PL.ctx.id}` === play.dataset.ctxplay;
      if (mine && PL.cur()) { toggle(); return; }
      announceLocal(page.songs);
      playList(page.songs, 0, ctx, { randomStart: PL.shuffle });
      return;
    }
    if (e.target.closest("[data-cshuffle]")) {
      announceLocal(page.songs);
      playList(page.songs, 0, ctx, { shuffle: true, randomStart: true });
      $$("[data-cshuffle]").forEach((b) => b.classList.add("on"));
      return;
    }
    const dl = e.target.closest("[data-dl]");
    if (dl) {
      const st = OFF.status(ctx.type, ctx.id);
      if (st.saved) {
        if (confirm(`Retirer « ${ctx.name} » de cet appareil ? (rien n'est supprimé sur le NAS)`)) OFF.remove(ctx.type, ctx.id);
      } else if (P.offline) toast("Hors connexion : impossible pour l'instant", true);
      else OFF.save({ type: ctx.type, id: ctx.id, name: ctx.name, sub: page.hero.label, coverArt: page.hero.cov }, page.songs);
      return;
    }
    if (e.target.closest("[data-cmenu]")) collectionMenu();
  });

  // Au lancement d'une playlist : combien de titres sont déjà sur le téléphone (lus sans le NAS)
  function announceLocal(songs) {
    if (!OFF.supported || P.offline || !songs.length) return;
    const n = songs.filter((x) => OFF.hasSong(x.id)).length;
    if (!n) return;
    toast(n === songs.length ? "Toute la playlist est sur ton téléphone : lecture sans passer par le NAS"
                             : `${n} titre${n > 1 ? "s" : ""} sur ${songs.length} lu${n > 1 ? "s" : ""} depuis ton téléphone, le reste depuis le NAS`);
  }

  function collectionMenu() {
    const ctx = page.ctx, songs = page.songs, online = !P.offline;
    const head = `<span class="mh-cover">${page.hero.likes ? `<span class="likes-ico">${ico("heart")}</span>` : img(page.hero.cov, 96)}</span><div><b>${esc(page.hero.title)}</b><span>${esc(page.hero.label)}</span></div>`;
    openMenu(head, [
      songs.length && { icon: "next2", label: "Lire ensuite", run: () => playNext(songs) },
      songs.length && { icon: "queue", label: "Ajouter à la file", run: () => addToQueue(songs) },
      online && songs.length && { icon: "addpl", label: "Ajouter à une playlist", run: () => addToPlaylistFlow(songs) },
      online && ctx.type === "radio" && songs.length && { icon: "plus", label: "Enregistrer comme playlist", run: async () => {
        const name = await askText("Nom de la playlist", ctx.name, "Créer");
        if (!name) return;
        try { const r = await api("/api/p/playlists", { body: { name, song_ids: songs.map((s) => s.id) } }); loadPlaylists(true); toast(`Playlist « ${name} » créée`); location.hash = `#playlist/${enc(r.id)}`; }
        catch (err) { toast(err.message, true); }
      } },
      online && ctx.type === "radio" && { icon: "radio", label: "Nouvelle radio (autres titres)", run: () => loadPage("radio", ctx.id, true) },
      ctx.artistId && { icon: "artist", label: "Voir l'artiste", run: () => { location.hash = `#artiste/${enc(ctx.artistId)}`; } },
      online && ctx.type === "playlist" && ctx.editable && { icon: "edit", label: "Renommer", run: async () => {
        const name = await askText("Renommer la playlist", ctx.name, "Renommer");
        if (!name) return;
        try { await api(`/api/p/playlist/${enc(ctx.id)}`, { method: "PATCH", body: { name } }); toast("Playlist renommée"); P.pageCache.delete(`playlist:${ctx.id}`); loadPlaylists(true); loadPage("playlist", ctx.id, true); }
        catch (err) { toast(err.message, true); }
      } },
      online && ctx.type === "playlist" && ctx.editable && { icon: "trash", label: "Supprimer la playlist", danger: true, run: async () => {
        if (!confirm(`Supprimer la playlist « ${ctx.name} » ? Les titres restent dans ta bibliothèque.`)) return;
        try { await api(`/api/p/playlist/${enc(ctx.id)}`, { method: "DELETE" }); OFF.remove("playlist", ctx.id); toast("Playlist supprimée"); loadPlaylists(true); location.hash = "#biblio/playlists"; }
        catch (err) { toast(err.message, true); }
      } },
    ]);
  }

  // ======================================================================
  //  Téléchargements sur l'appareil (hors connexion)
  // ======================================================================
  const AUDIO_CACHE = "studio-audio-v1", COVER_CACHE = "studio-covers-v1";
  const OFF = {
    supported: !!(window.isSecureContext && "caches" in window && "indexedDB" in window && "serviceWorker" in navigator),
    db: null, pid: null, songs: new Map(), colls: new Map(), queue: [], queued: new Set(), busy: 0, lastSync: 0, ready: Promise.resolve(),

    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        const r = indexedDB.open("studio-offline", 1);
        r.onupgradeneeded = () => {
          const db = r.result;
          db.createObjectStore("songs", { keyPath: "k" }).createIndex("pid", "pid");
          db.createObjectStore("colls", { keyPath: "k" }).createIndex("pid", "pid");
        };
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    tx(storeName, mode, fn) {
      return this.open().then((db) => new Promise((res, rej) => {
        const t = db.transaction(storeName, mode); const st = t.objectStore(storeName);
        const out = fn(st);
        t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error("Stockage plein ou refusé"));
      }));
    },
    init(pid) {
      this.pid = pid; this.songs.clear(); this.colls.clear(); this.queue = []; this.queued.clear();
      if (!this.supported) { this.ready = Promise.resolve(); return this.ready; }
      this.ready = (async () => {
        try {
          const [songs, colls] = await Promise.all([
            this.tx("songs", "readonly", (st) => st.index("pid").getAll(pid)),
            this.tx("colls", "readonly", (st) => st.index("pid").getAll(pid)),
          ]);
          if (this.pid !== pid) return;
          if (NAT) await NAT.pret;                  // appli Android : seuls comptent les fichiers vraiment sur le téléphone
          if (this.pid !== pid) return;
          for (const s of songs || []) if (!NAT || NAT.fichiers.has(s.id)) this.songs.set(s.id, s);
          for (const c of colls || []) this.colls.set(`${c.type}:${c.id}`, c);
          this.resume();
        } catch (e) { console.warn("Téléchargements indisponibles", e); this.supported = false; }
      })();
      return this.ready;
    },
    hasSong(id) { return this.songs.has(id); },
    coll(type, id) { return this.colls.get(`${type}:${id}`) || null; },
    lyrics(id) { return this.songs.get(id)?.lyrics || null; },
    allSongs() {
      const seen = new Set(), out = [];
      for (const c of this.colls.values()) for (const s of c.songs) if (this.songs.has(s.id) && !seen.has(s.id)) { seen.add(s.id); out.push(s); }
      return out;
    },
    status(type, id) {
      const c = this.coll(type, id);
      if (!c) return { saved: false, total: 0, done: 0 };
      return { saved: true, total: c.songIds.length, done: c.songIds.filter((x) => this.songs.has(x)).length };
    },
    async save(meta, songs) {
      if (!this.supported) { toast("Ouvre Studio par son adresse https (Tailscale) pour télécharger sur cet appareil", true); return; }
      if (!songs.length) { toast("Rien à télécharger", true); return; }
      try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch (_) {}
      const c = { k: `${this.pid}:${meta.type}:${meta.id}`, pid: this.pid, type: meta.type, id: meta.id, name: meta.name,
        sub: meta.sub || "", coverArt: meta.coverArt || null, songIds: songs.map((s) => s.id), songs, at: Date.now() };
      await this.tx("colls", "readwrite", (st) => st.put(c));
      this.colls.set(`${c.type}:${c.id}`, c);
      if (c.coverArt) this.cacheCover(c.coverArt, [96, 300, 600]);
      toast(songs.length > 1 ? `Téléchargement de ${songs.length} titres sur cet appareil…` : `Téléchargement de « ${songs[0].title} »…`);
      this.enqueue(songs); this.changed();
    },
    async saveMany(songs) {
      if (!this.supported) { toast("Ouvre Studio par son adresse https (Tailscale) pour télécharger sur cet appareil", true); return; }
      if (!songs.length) return;
      try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch (_) {}
      for (const s of songs) {
        const c = { k: `${this.pid}:song:${s.id}`, pid: this.pid, type: "song", id: s.id, name: s.title, sub: s.artist,
          coverArt: s.coverArt || null, songIds: [s.id], songs: [s], at: Date.now() };
        await this.tx("colls", "readwrite", (st) => st.put(c));
        this.colls.set(`song:${s.id}`, c);
      }
      const todo = songs.filter((s) => !this.songs.has(s.id));
      toast(todo.length ? `Téléchargement de ${plural(todo.length, "titre")} sur cet appareil…` : "Déjà sur cet appareil ✓");
      this.enqueue(songs); this.changed();
    },
    async remove(type, id) {
      const c = this.coll(type, id); if (!c) return;
      await this.tx("colls", "readwrite", (st) => st.delete(c.k));
      this.colls.delete(`${type}:${id}`);
      await this.gc();
      toast(`« ${c.name} » retiré de cet appareil`); this.changed();
    },
    enqueue(songs) {
      for (const s of songs) {
        if (this.songs.has(s.id) || this.queued.has(s.id)) continue;
        this.queued.add(s.id); this.queue.push(s);
      }
      this.pump();
    },
    resume() {   // téléchargements interrompus (appli fermée) : on reprend
      if (P.offline) return;
      for (const c of this.colls.values()) this.enqueue(c.songs.filter((s) => !this.songs.has(s.id)));
    },
    pump() {
      while (this.busy < 2 && this.queue.length && !P.offline) {
        const s = this.queue.shift(); this.busy++;
        this.download(s).catch((e) => { console.warn("téléchargement", s.title, e); this.failed = (this.failed || 0) + 1; })
          .finally(() => { this.busy--; this.queued.delete(s.id); this.changed(); this.pump(); if (!this.busy && !this.queue.length) this.finished(); });
      }
    },
    finished() {
      if (!P.me) { this.failed = 0; return; }
      if (this.failed) { toast(`${plural(this.failed, "titre")} n'a pas pu être téléchargé (réessaie plus tard)`, true); this.failed = 0; }
      else toast("Téléchargements terminés ✓");
    },
    async download(s) {
      const pid = this.pid;
      const url = `/api/p/stream/${enc(s.id)}`;
      let size;
      if (NAT) size = await NAT.telecharger(s);    // appli Android : vrai fichier, lisible par la voiture
      else {
        const r = await fetch(url, { credentials: "same-origin" });
        const type = r.headers.get("content-type") || "";
        if (!r.ok || !type.startsWith("audio")) throw new Error(`HTTP ${r.status}`);
        const blob = await r.blob();
        const cache = await caches.open(AUDIO_CACHE);
        await cache.put(url, new Response(blob, { headers: { "Content-Type": type, "Content-Length": String(blob.size) } }));
        size = blob.size;
      }
      await this.cacheCover(s.coverArt, [96, 600]);
      let lyrics = null;
      try { lyrics = await api(`/api/p/lyrics/${enc(s.id)}`); } catch (_) {}
      if (pid === null || this.pid !== pid) return;          // profil changé entre-temps
      const rec = { k: `${pid}:${s.id}`, pid, id: s.id, song: s, lyrics, size, at: Date.now() };
      await this.tx("songs", "readwrite", (st) => st.put(rec));
      if (this.pid === pid) this.songs.set(s.id, rec);
    },
    async cacheCover(id, sizes) {
      if (!id) return;
      try {
        const cache = await caches.open(COVER_CACHE);
        for (const n of sizes) {
          const u = cover(id, n);
          if (await cache.match(u)) continue;
          const r = await fetch(u); if (r.ok) await cache.put(u, r);
        }
      } catch (_) {}
    },
    async gc() {
      const keep = new Set();
      for (const c of this.colls.values()) c.songIds.forEach((x) => keep.add(x));
      const audioCache = await caches.open(AUDIO_CACHE);
      for (const [id, rec] of [...this.songs]) {
        if (keep.has(id)) continue;
        if (NAT) NAT.supprimer(id); else await audioCache.delete(`/api/p/stream/${enc(id)}`);
        await this.tx("songs", "readwrite", (st) => st.delete(rec.k));
        this.songs.delete(id);
      }
      this.queue = this.queue.filter((s) => keep.has(s.id));
      for (const id of [...this.queued]) if (!keep.has(id)) this.queued.delete(id);
    },
    async drop(id) {   // fichier remplacé sur le NAS : on jette la copie de l'appareil
      const rec = this.songs.get(id); if (!rec) return;
      if (NAT) NAT.supprimer(id); else await (await caches.open(AUDIO_CACHE)).delete(`/api/p/stream/${enc(id)}`);
      await this.tx("songs", "readwrite", (st) => st.delete(rec.k));
      this.songs.delete(id);
    },
    halt() { this.queue = []; this.queued.clear(); this.pid = null; this.songs.clear(); this.colls.clear(); },
    // Playlists téléchargées : les nouveaux titres arrivent tout seuls, les retirés s'en vont
    async sync(force = false) {
      if (!this.supported || P.offline || !this.colls.size) return;
      if (!force && Date.now() - this.lastSync < 10 * 60e3) return;
      this.lastSync = Date.now();
      for (const c of [...this.colls.values()]) {
        let songs = null;
        try {
          if (c.type === "playlist") songs = (await api(`/api/p/playlist/${enc(c.id)}`)).songs;
          else if (c.type === "album") songs = (await api(`/api/p/album/${enc(c.id)}`)).songs;
          else if (c.type === "likes") songs = (await api("/api/p/likes")).songs;
          else if (c.type === "song") songs = (await api("/api/p/songs/lookup", { body: { song_ids: [c.id] } })).songs;
          else continue;
        } catch (e) { if (!e.offline && /introuvable|404/i.test(e.message)) songs = []; else continue; }
        if (c.type === "song" && !songs.length) continue;      // titre isolé : on le garde tel quel
        for (const s of songs) {
          const old = this.songs.get(s.id)?.song;
          if (old && s.size && old.size && s.size !== old.size) await this.drop(s.id);
        }
        c.songs = songs; c.songIds = songs.map((s) => s.id); c.at = Date.now();
        await this.tx("colls", "readwrite", (st) => st.put(c));
        this.enqueue(songs);
      }
      await this.gc(); this.changed();
    },
    async usage() {
      let bytes = 0; for (const s of this.songs.values()) bytes += s.size || 0;
      let quota = null;
      try { const e = await navigator.storage.estimate(); quota = e.quota; } catch (_) {}
      return { bytes, quota };
    },
    async clearAll() {
      for (const c of [...this.colls.values()]) { await this.tx("colls", "readwrite", (st) => st.delete(c.k)); this.colls.delete(`${c.type}:${c.id}`); }
      await this.gc(); this.changed();
    },
    changed() {
      clearTimeout(this._t);
      this._t = setTimeout(() => {
        renderDlButtons();
        if (!$("#view-biblio").hidden && P.libTab === "telecharges") renderDownloads();
      }, 120);
    },
  };

  const fmtBytes = (b) => b > 1e9 ? `${(b / 1e9).toFixed(1).replace(".", ",")} Go` : `${Math.round(b / 1e6)} Mo`;
  async function renderDownloads(token = P.pageToken) {
    const box = $("#libBody");
    if (!OFF.supported) {
      box.innerHTML = `<div class="empty-state">${ico("dl")}<h2>Télécharger pour écouter sans réseau</h2>
        <p>Les téléchargements marchent quand Studio est ouvert par son adresse <b>https</b> (celle de Tailscale, par exemple <code>https://musique.….ts.net:8443</code>), pas par l'adresse 192.168… de la maison.</p></div>`;
      return;
    }
    await OFF.ready;
    const colls = [...OFF.colls.values()].sort((a, b) => b.at - a.at);
    const u = await OFF.usage();
    if (token !== P.pageToken) return;
    const busy = OFF.queue.length + OFF.busy;
    if (!colls.length) {
      box.innerHTML = `<div class="empty-state">${ico("dl")}<h2>Rien de téléchargé</h2>
        <p>Sur une playlist ou un album, touche ${ico("dl", "inline")} : les titres sont gardés sur cet appareil et s'écoutent même sans réseau (train, avion…).</p></div>`;
      return;
    }
    const all = OFF.allSongs();
    box.innerHTML = `<div class="dl-summary"><b>${plural(OFF.songs.size, "titre")} · ${fmtBytes(u.bytes)}</b>
        <span class="muted small">${busy ? `Téléchargement en cours : encore ${busy}…` : "Tout est à jour"}${u.quota ? ` · place disponible ≈ ${fmtBytes(u.quota)}` : ""}</span></div>
      <div class="actions small-actions"><button type="button" class="play-big sm" data-offplay aria-label="Tout lire">${ico("play")}</button>
        <button type="button" class="icon-btn" data-offshuffle aria-label="Tout lire en aléatoire">${ico("shuffle")}</button>
        <button type="button" class="link-btn danger" data-offclear>Tout retirer de l'appareil</button></div>
      <ul class="rows">${colls.map((c) => {
        const st = OFF.status(c.type, c.id);
        const href = c.type === "playlist" ? `#playlist/${enc(c.id)}` : c.type === "album" ? `#album/${enc(c.id)}` : c.type === "likes" ? "#likes" : null;
        const label = { playlist: "Playlist", album: "Album", likes: "Playlist", song: "Titre" }[c.type] || "";
        const inner = `${c.type === "likes" ? `<span class="likes-ico">${ico("heart")}</span>` : img(c.coverArt, 96)}
          <span><b>${esc(c.name)}</b><small>${label} · ${st.done < st.total ? `${st.done}/${st.total} téléchargés` : plural(st.total, "titre")}</small></span>
          <button type="button" class="icon-btn" data-offrm="${esc(c.type)}:${esc(c.id)}" aria-label="Retirer de l'appareil">${ico("close")}</button>`;
        return `<li>${href ? `<a class="row-link" href="${href}">${inner}</a>` : `<div class="row-link" data-offsong="${esc(c.id)}">${inner}</div>`}</li>`;
      }).join("")}</ul>`;
    P.offAll = all;
  }
  $("#libBody").addEventListener("click", async (e) => {
    const rm = e.target.closest("[data-offrm]");
    if (rm) { e.preventDefault(); e.stopPropagation(); const [t, ...r] = rm.dataset.offrm.split(":"); OFF.remove(t, r.join(":")); return; }
    const one = e.target.closest("[data-offsong]");
    if (one) { const c = OFF.coll("song", one.dataset.offsong); if (c) playList(c.songs, 0, { type: "offline", id: "song", name: c.name, label: "Téléchargés" }); return; }
    if (e.target.closest("[data-offplay], [data-offshuffle]")) {
      const shuffle = !!e.target.closest("[data-offshuffle]");
      playList(OFF.allSongs(), 0, { type: "offline", id: "all", name: "Téléchargés", label: "Téléchargés" }, { shuffle, randomStart: shuffle });
    }
    if (e.target.closest("[data-offclear]") && confirm("Retirer tous les titres téléchargés de cet appareil ? (rien n'est supprimé sur le NAS)")) OFF.clearAll();
  });

  // ======================================================================
  //  Connexion perdue / retrouvée
  // ======================================================================
  function renderOnline() {
    $("#offlinePill").hidden = navigator.onLine && !P.offline;
  }
  window.addEventListener("offline", () => {
    renderOnline();
    if (!P.me || P.offline) return;
    P.offline = true;                      // plus de réseau : on passe en mode « téléchargés »
    document.body.classList.add("offline-mode");
    clearInterval(P.recover); P.recover = setInterval(tryReconnect, 30000);
    toast("Hors connexion : tes titres téléchargés restent disponibles");
    showView(location.hash.slice(1));
  });
  window.addEventListener("online", async () => {
    renderOnline();
    if (!P.me) return;
    if (P.offline) tryReconnect();          // on était parti hors connexion : on rebranche tout
    else { flushScrobbles(); OFF.resume(); OFF.sync(); }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(true); });
  window.addEventListener("pagehide", () => save(true));

  // ======================================================================
  //  Interface publique (utilisée par app.js)
  // ======================================================================
  async function tryReconnect() {
    if (!P.offline || !P.me || P.reconnecting) return;
    P.reconnecting = true;
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      if (r.ok) { const d = await r.json(); if (d.profile) { P.offline = false; startApp(d.profile); toast("Connexion au NAS retrouvée"); } }
    } catch (_) {} finally { P.reconnecting = false; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") tryReconnect(); });

  window.Player = {
    state: () => ({ queue: PL.queue.length, pos: PL.pos, cur: PL.cur()?.title, src: audio.src.slice(0, 60),
      paused: audio.paused, pre: PL.pre && { id: PL.pre.id, ready: !!PL.pre.url }, autoplay: autoplayOn() }),
    start(profile, opts = {}) {
      const same = P.me && P.me.id === profile.id;
      P.me = profile; P.offline = !!opts.offline;
      clearInterval(P.recover); P.recover = P.offline ? setInterval(tryReconnect, 30000) : null;
      document.body.classList.toggle("offline-mode", P.offline);
      renderOnline(); renderVolume();
      if (!same) {
        P.pageCache.clear(); P.playlists = null; lyricsCache.clear(); P.yt.clear();
        restore();
        if (NAT) NAT.profil(profile.id);
        OFF.init(profile.id).then(() => { renderDlButtons(); if (!P.offline) OFF.sync(true); });
      }
      if (!P.offline) { flushScrobbles(); loadPlaylists(true); }
    },
    stop() {
      if (SEL.key) exitSel(true);
      save(true);
      if (NAT && P.me) NAT.arreter();
      audio.pause(); audio.removeAttribute("src"); try { audio.load(); } catch (_) {}
      for (const u of [PL.pre?.url, PL.curBlob]) if (u) URL.revokeObjectURL(u);
      Object.assign(PL, { queue: [], pos: -1, unshuffled: null, ctx: null, loadedId: null, resumeAt: 0, pre: null, curBlob: null, source: null });
      PL.loadToken++;
      closeNP(); renderPlayer(); document.title = "Studio";
      P.me = null; $("#sidePlaylists").innerHTML = ""; OFF.halt();
      clearInterval(P.recover); P.recover = null;
    },
    route(view, name, arg) {
      leaveNP();
      if (SEL.key) { SEL.pushed = false; exitSel(true); }
      markSide();
      if (view === "accueil") loadHome();
      else if (view === "recherche") {
        if (!P.search.q) renderBrowse();
        if (window.matchMedia("(min-width: 900px)").matches) setTimeout(() => $("#searchInput").focus(), 50);
      }
      else if (view === "biblio") OFF.ready.then(() => loadLib(arg));
      else if (view === "page") OFF.ready.then(() => loadPage(name, arg));
    },
  };
})();
