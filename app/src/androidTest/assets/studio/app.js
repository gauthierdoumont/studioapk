// Studio — logique de l'interface. Créé par Gauthier Doumont
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = { playlists: [], selected: "__none", selected2: "__new", selected3: "__none", inspected: null, status: null, importToken: null,
  me: null, libProfile: null, pendingShare: null };

// ---------- API ----------
async function api(path, opts = {}) {
  const init = { method: opts.method || (opts.body || opts.form ? "POST" : "GET"), headers: {} };
  if (opts.body) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(opts.body); }
  if (opts.form) init.body = opts.form;
  let r, timer = null;
  if (opts.timeout) { const ctl = new AbortController(); init.signal = ctl.signal; timer = setTimeout(() => ctl.abort(), opts.timeout); }
  try { r = await fetch(path, init); }
  catch (_) { const e = new Error("Hors connexion : le NAS est injoignable"); e.offline = true; throw e; }
  finally { clearTimeout(timer); }
  if (r.status === 401 && !opts.quiet401) { showGate(); throw new Error("Choisis ton profil"); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Erreur ${r.status}`);
  return data;
}

let toastTimer;
function toast(msg, isErr = false) {
  const t = $("#toast");
  t.textContent = msg; t.className = "toast" + (isErr ? " err" : ""); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), isErr ? 6000 : 3200);
}

// ---------- Navigation ----------
// Lecteur : accueil, recherche, bibliothèque, pages (album/…) — Studio : ajouter, file, import, corriger, stats…
const VIEWS = ["accueil", "recherche", "biblio", "page", "ajouter", "titres", "file", "spotify", "stats", "reglages", "profil"];
const PAGE_ROUTES = ["album", "artiste", "playlist", "likes", "radio"];
const STUDIO_TOOLS = ["ajouter", "file", "spotify", "titres"];
const scrollMemory = {};
function showView(route) {
  route = route || "accueil";
  const [name, ...rest] = route.split("/");
  let view = PAGE_ROUTES.includes(name) ? "page" : name;
  if (!VIEWS.includes(view) || view === "page" && !PAGE_ROUTES.includes(name)) { view = "accueil"; route = "accueil"; }
  if (state.route !== undefined) scrollMemory[state.route] = window.scrollY;
  const changed = state.route !== route;
  state.route = route;
  VIEWS.forEach((v) => ($("#view-" + v).hidden = v !== view));
  $$(".tabs a").forEach((a) => {
    a.classList.toggle("active", a.dataset.tab === view);
    a.classList.toggle("sub-active", a.dataset.tab === "ajouter" && STUDIO_TOOLS.includes(view));
  });
  $("#subnav").hidden = !STUDIO_TOOLS.includes(view);
  $$("#subnav a").forEach((a) => a.classList.toggle("active", a.dataset.sub === view));
  if (changed) window.scrollTo(0, scrollMemory[route] || 0);
  if (window.Player) Player.route(view, name, decodeURIComponent(rest.join("/")));
  const name_ = view;
  if (name_ === "file") loadJobs();
  if (name_ === "titres") loadLibrary();
  if (name_ === "spotify") loadFollows();
  if (name_ === "stats") loadStats();
  if (name_ === "reglages") { loadSettings(); loadTidy(); }
  if (name_ === "profil") loadProfile();
}
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));

// ---------- Lien vers Navidrome ----------
function serviceUrl(which) {
  const fixed = state.status?.links?.[which];
  if (fixed) return fixed;
  const h = location.hostname;
  return location.protocol === "https:" ? `https://${h}` : `http://${h}:4533`;
}

// ---------- État ----------
async function refreshStatus() {
  if (state.statusBusy) return;   // pas de requêtes empilées si le NAS est lent
  state.statusBusy = true;
  try {
    const s = await api("/api/status");
    state.status = s;
    const el = $("#meBtn");
    el.classList.toggle("ok", !!s.navidrome.ok);
    el.classList.toggle("ko", !s.navidrome.ok);
    el.title = s.navidrome.ok ? `Navidrome connecté (${s.navidrome.version || ""})` : s.navidrome.error;
    if (s.profile) setMe(s.profile);
    const bb = $("#botBanner");
    bb.hidden = !s.bot_pause_until;
    if (s.bot_pause_until) $("#botUntil").textContent = new Date(s.bot_pause_until * 1000).toLocaleTimeString("fr-BE", { hour: "2-digit", minute: "2-digit" });
    const pending = (s.counts.queued || 0) + (s.counts.running || 0);
    const b = $("#queueBadge"); b.hidden = !pending; b.textContent = pending;
  } catch (e) { /* hors ligne */ }
  finally { state.statusBusy = false; }
}

// ---------- Playlists (puces) ----------
async function loadPlaylists() {
  try { state.playlists = await api("/api/playlists"); }
  catch (e) { state.playlists = []; toast(e.message, true); }
  renderChips("#plChips", "selected", "#newPlaylist", true);
  renderChips("#plChips2", "selected2", "#newPlaylist2", false);
  renderChips("#plChips3", "selected3", "#newPlaylist3", true);
}

function renderChips(sel, key, newSel, allowNone) {
  const box = $(sel);
  const items = [];
  if (allowNone) items.push({ id: "__none", label: "Aucune" });
  state.playlists.forEach((p) => items.push({ id: p.id, label: p.name, n: p.songCount }));
  items.push({ id: "__new", label: "+ Nouvelle" });
  if (!items.some((i) => i.id === state[key])) state[key] = items[0].id;
  box.innerHTML = items.map((i) =>
    `<button type="button" class="chip" role="radio" aria-checked="${i.id === state[key]}" data-id="${esc(i.id)}">${esc(i.label)}${i.n != null ? `<small>${i.n}</small>` : ""}</button>`).join("");
  $(newSel).hidden = state[key] !== "__new";
  box.onclick = (e) => {
    const c = e.target.closest(".chip"); if (!c) return;
    state[key] = c.dataset.id;
    try { localStorage.setItem(`studio.${key}.${state.me?.id}`, state[key]); } catch (_) {}
    renderChips(sel, key, newSel, allowNone);
    if (state[key] === "__new") $(newSel).focus();
  };
}

function playlistPayload(key, newSel) {
  const v = state[key];
  if (v === "__new") return { new_playlist: $(newSel).value.trim() || null };
  if (v === "__none") return {};
  return { playlist_id: v };
}

// ---------- Ajouter par lien ----------
$("#pasteBtn").onclick = async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { $("#linkInput").value = t.trim(); inspect(); }
  } catch (_) { toast("Le navigateur bloque le presse-papiers : colle avec un appui long", true); }
};

$("#linkForm").onsubmit = (e) => { e.preventDefault(); inspect(); };

const looksLikeUrl = (t) => /https?:\/\/|^(www\.|m\.|music\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*/i.test(t.trim());

async function inspect() {
  const url = $("#linkInput").value.trim();
  if (!url) return;
  const btn = $("#inspectBtn");
  btn.disabled = true; btn.textContent = looksLikeUrl(url) ? "Analyse…" : "Recherche…";
  $("#preview").hidden = true; $("#plPreview").hidden = true; $("#results").hidden = true;
  if (!looksLikeUrl(url)) {
    try { const d = await api("/api/search", { body: { q: url } }); renderResults(d.results, d.albums); }
    catch (e) { toast(e.message, true); }
    finally { btn.disabled = false; btn.textContent = "Chercher"; }
    return;
  }
  try {
    const d = await api("/api/inspect", { body: { url } });
    if (d.type === "album") { window.openYtAlbum?.(d.browse_id, d); return; }   // lien d'album → ajout comme album
    state.inspected = d;
    if (d.type === "playlist") {
      $("#plTitle").textContent = d.title;
      $("#plCount").textContent = `${d.entries.length} titre${d.entries.length > 1 ? "s" : ""}${d.site && d.site !== "YouTube" ? ` (${d.site})` : ""} seront ajoutés un par un.`;
      state.selected2 = "__new"; $("#newPlaylist2").value = d.title;
      renderChips("#plChips2", "selected2", "#newPlaylist2", false);
      $("#plPreview").hidden = false;
    } else {
      $("#pvCover").src = d.thumbnail || "";
      $("#pvTitle").value = d.title || "";
      $("#pvArtist").value = d.artist || "";
      $("#pvAlbum").value = d.album || "";
      const auto = d.type === "file-link";
      $("#pvTitle").placeholder = auto ? "Automatique" : "";
      $("#pvArtist").placeholder = auto ? "Automatique (lu dans le fichier)" : "";
      $("#pvAlbum").placeholder = auto ? "Automatique" : "";
      $("#pvSource").textContent = auto
        ? `Fichier : « ${d.raw_title} » — ${d.channel || ""}. Laisse les champs vides : titre, artiste et pochette seront lus dans le fichier${d.hint?.title ? ` (sinon : ${d.hint.artist ? d.hint.artist + " — " : ""}${d.hint.title})` : ""}.`
        : `${d.site && d.site !== "YouTube" ? d.site : "Vidéo"} : « ${d.raw_title} » — ${d.channel || ""}${d.duration ? " — " + fmtDur(d.duration) : ""}`;
      $("#pvAlready").hidden = !d.already;
      $("#addWholePl").hidden = !d.has_playlist;
      $("#preview").hidden = false;
      $("#pvTitle").focus({ preventScroll: true });
    }
  } catch (e) { toast(e.message, true); }
  finally { btn.disabled = false; btn.textContent = "Chercher"; }
}

function renderResults(list, albums = []) {
  const ul = $("#results");
  if (!list.length && !albums.length) { ul.innerHTML = `<li class="empty">Aucun résultat. Essaie avec l'artiste et le titre, ou colle un lien.</li>`; ul.hidden = false; return; }
  state.results = list;
  // Albums d'abord (un clic → liste des titres → « Ajouter l'album »), puis les titres
  ul.innerHTML = albums.slice(0, 3).map((a) => `<li><button type="button" data-ytalbum="${esc(a.browse_id)}">
      <img src="${esc(a.thumbnail || "")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="meta"><div class="t">${esc(a.title)}</div><div class="a">${esc(a.artist)}${a.year ? " — " + a.year : ""}</div></span>
      <span class="tag album">${esc(a.kind || "Album")}</span></button></li>`).join("") +
    list.map((r, i) => `<li><button type="button" data-i="${i}">
      <img src="${esc(r.thumbnail)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="meta"><div class="t">${esc(r.title)}</div><div class="a">${esc(r.artist)}${r.album ? " — " + esc(r.album) : ""}${r.duration ? " — " + fmtDur(r.duration) : ""}</div></span>
      <span class="tag ${r.already ? "have" : ""}">${r.already ? "Déjà là" : r.kind === "song" ? "Titre" : "Clip"}</span></button></li>`).join("");
  ul.hidden = false;
}

$("#results").onclick = (e) => {
  const b = e.target.closest("button[data-i]"); if (!b) return;
  const r = state.results[+b.dataset.i];
  state.inspected = { type: "video", url: r.url, video_id: r.video_id, thumbnail: r.thumbnail };
  ["#pvTitle", "#pvArtist", "#pvAlbum"].forEach((sel) => ($(sel).placeholder = ""));
  $("#pvCover").src = r.thumbnail || "";
  $("#pvTitle").value = r.title; $("#pvArtist").value = r.artist; $("#pvAlbum").value = r.album || r.title;
  $("#pvSource").textContent = `${r.kind === "song" ? "Titre officiel YouTube Music" : "Clip YouTube"}${r.duration ? " — " + fmtDur(r.duration) : ""}`;
  $("#pvAlready").hidden = !r.already; $("#addWholePl").hidden = true;
  $("#results").hidden = true; $("#preview").hidden = false;
  $("#preview").scrollIntoView({ behavior: "smooth", block: "start" });
};

$("#addBtn").onclick = async () => {
  const d = state.inspected; if (!d) return;
  const pl = playlistPayload("selected", "#newPlaylist");
  if (state.selected === "__new" && !pl.new_playlist) { toast("Donne un nom à la nouvelle playlist", true); return; }
  try {
    await api("/api/add", { body: { url: d.url, title: $("#pvTitle").value, artist: $("#pvArtist").value,
      album: $("#pvAlbum").value, thumbnail: d.thumbnail, ...pl } });
    toast(`« ${$("#pvTitle").value || d.raw_title || "Le morceau"} » ajouté à la file`);
    resetAdd();
    if (state.selected === "__new") { await loadPlaylists(); }
    loadRecent(); refreshStatus();
  } catch (e) { toast(e.message, true); }
};

$("#addWholePl").onclick = () => {
  const d = state.inspected; if (!d) return;
  $("#linkInput").value = d.url.includes("list=") ? d.url : $("#linkInput").value;
  const m = $("#linkInput").value.match(/list=([\w-]+)/);
  if (m) { $("#linkInput").value = `https://www.youtube.com/playlist?list=${m[1]}`; inspect(); }
};

$("#addPlBtn").onclick = async () => {
  const pl = playlistPayload("selected2", "#newPlaylist2");
  try {
    const follow = $("#followPl").checked;
    const r = await api("/api/add-playlist", { body: { url: $("#linkInput").value.trim(), follow, ...pl } });
    toast(`${r.queued} morceaux ajoutés à la file${follow ? " — playlist suivie" : ""}`);
    $("#followPl").checked = false;
    resetAdd(); loadPlaylists(); loadRecent(); refreshStatus();
  } catch (e) { toast(e.message, true); }
};

// ---------- Envoyer des fichiers (téléphone, PC) ----------
const AUDIO_EXT = /\.(mp3|m4a|flac|ogg|opus|wav|aac|wma|aif|aiff|alac|ape|wv|m4b|mka|webm|mp4|mov|mkv|3gp|amr|caf|oga|mp2|ac3)$/i;
const upload = { queue: [], busy: false, done: 0, failed: 0 };

$("#pickFolder").onclick = () => $("#folderInput").click();
$("#dropZone").onclick = () => $("#fileInput").click();
$("#dropZone").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#fileInput").click(); } };
$("#fileInput").onchange = (e) => { queueFiles([...e.target.files]); e.target.value = ""; };
$("#folderInput").onchange = (e) => { queueFiles([...e.target.files]); e.target.value = ""; };
["dragenter", "dragover"].forEach((ev) => $("#dropZone").addEventListener(ev, (e) => { e.preventDefault(); $("#dropZone").classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => $("#dropZone").addEventListener(ev, () => $("#dropZone").classList.remove("over")));
$("#dropZone").addEventListener("drop", async (e) => {
  e.preventDefault();
  const items = [...(e.dataTransfer.items || [])].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (items.length) queueFiles(await readEntries(items));
  else queueFiles([...e.dataTransfer.files]);
});
// Dossier glissé : on parcourt ses sous-dossiers
async function readEntries(entries) {
  const out = [];
  const walk = async (en) => {
    if (en.isFile) { out.push(await new Promise((ok) => en.file(ok, () => ok(null)))); return; }
    if (!en.isDirectory) return;
    const reader = en.createReader();
    let batch;
    do { batch = await new Promise((ok) => reader.readEntries(ok, () => ok([]))); for (const c of batch) await walk(c); } while (batch.length);
  };
  for (const en of entries) await walk(en);
  return out.filter(Boolean);
}

function queueFiles(files) {
  const ok = files.filter((f) => AUDIO_EXT.test(f.name));
  const skipped = files.length - ok.length;
  if (!ok.length) { toast(skipped ? "Aucun fichier audio dans ta sélection" : "Aucun fichier choisi", true); return; }
  const pl = playlistPayload("selected3", "#newPlaylist3");
  if (state.selected3 === "__new" && !pl.new_playlist) { toast("Donne un nom à la nouvelle playlist", true); return; }
  for (const f of ok) upload.queue.push({ file: f, pl, id: Math.random().toString(36).slice(2), pct: 0, st: "wait" });
  if (skipped) toast(`${skipped} fichier${skipped > 1 ? "s" : ""} ignoré${skipped > 1 ? "s" : ""} (pas de l'audio)`);
  renderUploads(); pumpUploads();
}

function renderUploads() {
  const ul = $("#uploadList");
  const items = upload.queue.slice(-200);
  ul.hidden = !items.length;
  ul.innerHTML = items.map((u) => `<li class="up ${u.st}" data-up="${u.id}"><div class="meta"><div class="t">${esc(u.file.name)}</div>
      <div class="s">${u.st === "wait" ? "En attente" : u.st === "send" ? `Envoi… ${u.pct} %` : u.st === "ok" ? "Envoyé → traitement dans la file d'attente" : esc(u.err || "Échec")}</div>
      <div class="bar"><i style="width:${u.st === "ok" ? 100 : u.pct}%"></i></div></div>
      ${u.st === "err" ? `<button type="button" data-upretry="${u.id}">Réessayer</button>` : ""}</li>`).join("");
}
$("#uploadList").onclick = (e) => {
  const b = e.target.closest("[data-upretry]"); if (!b) return;
  const u = upload.queue.find((x) => x.id === b.dataset.upretry); if (!u) return;
  u.st = "wait"; u.pct = 0; u.err = null; renderUploads(); pumpUploads();
};

function sendOne(u) {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/upload");
    x.setRequestHeader("X-Filename", encodeURIComponent(u.file.name));
    if (u.pl.playlist_id) x.setRequestHeader("X-Playlist-Id", encodeURIComponent(u.pl.playlist_id));
    if (u.pl.new_playlist) x.setRequestHeader("X-New-Playlist", encodeURIComponent(u.pl.new_playlist));
    x.setRequestHeader("Content-Type", "application/octet-stream");
    let last = 0;
    x.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      u.pct = Math.round((e.loaded / e.total) * 100);
      if (Date.now() - last > 300) { last = Date.now(); renderUploads(); }
    };
    x.onload = () => {
      let d = {}; try { d = JSON.parse(x.responseText); } catch (_) {}
      if (x.status === 401) { showGate(); u.st = "err"; u.err = "Choisis ton profil puis réessaie"; }
      else if (x.status >= 200 && x.status < 300) { u.st = "ok"; }
      else { u.st = "err"; u.err = typeof d.detail === "string" ? d.detail : `Erreur ${x.status}`; }
      resolve();
    };
    x.onerror = () => { u.st = "err"; u.err = "Connexion au NAS perdue — réessaie"; resolve(); };
    u.st = "send"; renderUploads();
    x.send(u.file);                      // le fichier brut : le NAS l'écrit au fil de l'eau
  });
}

async function pumpUploads() {
  if (upload.busy) return;
  upload.busy = true;
  let sent = 0;
  try {
    for (;;) {
      const u = upload.queue.find((x) => x.st === "wait");
      if (!u) break;
      await sendOne(u);
      renderUploads();
      if (u.st === "ok") { sent++; refreshStatus(); }
    }
  } finally { upload.busy = false; }
  if (sent) {
    toast(`${sent} fichier${sent > 1 ? "s" : ""} envoyé${sent > 1 ? "s" : ""} : ils arrivent dans ta musique`);
    loadRecent();
    if (state.selected3 === "__new") { state.selected3 = "__none"; $("#newPlaylist3").value = ""; loadPlaylists(); }
  }
}

// ---------- Importer une playlist YouTube / YouTube Music ----------
const ytp = { data: null, url: null };
// « watch?v=…&list=… », lien YouTube Music, lien raccourci : on garde la playlist entière
function playlistUrl(text) {
  const t = (text || "").trim();
  const m = t.match(/[?&]list=([\w-]+)/);
  if (!m) return null;
  const host = /music\.youtube\.com/i.test(t) ? "music.youtube.com" : "www.youtube.com";
  return `https://${host}/playlist?list=${m[1]}`;
}
$("#ytpPaste").onclick = async () => {
  try { const t = await navigator.clipboard.readText(); if (t) { $("#ytpInput").value = t.trim(); ytpAnalyse(); } }
  catch (_) { toast("Le navigateur bloque le presse-papiers : colle avec un appui long", true); }
};
$("#ytpForm").onsubmit = (e) => { e.preventDefault(); ytpAnalyse(); };
$("#ytpCancel").onclick = () => { ytp.data = null; $("#ytpPreview").hidden = true; };
$("#ytpPlName").oninput = () => {
  const n = $("#ytpPlName").value.trim().toLowerCase();
  $("#ytpExistsNote").hidden = !n || !state.playlists.some((p) => p.name.toLowerCase() === n);
};

async function ytpAnalyse() {
  const raw = $("#ytpInput").value.trim();
  const found = (raw.match(/https?:\/\/\S+/) || [raw])[0];
  const url = playlistUrl(found) || found;
  if (!/^https?:\/\//i.test(url)) { toast("Colle le lien de la playlist (il commence par https://)", true); return; }
  if (/[?&]list=RD(?!CLAK)/.test(url)) {     // « Mix » automatique (RD…) ≠ playlist ; RDCLAK… = vraie playlist YouTube Music
    toast("C'est un « Mix » créé automatiquement par YouTube, pas une vraie playlist : enregistre d'abord ses titres dans une playlist YouTube (bouton Enregistrer), puis colle le lien de cette playlist", true);
    return;
  }
  const b = $("#ytpGo"); b.disabled = true; b.textContent = "Analyse…";
  $("#ytpPreview").hidden = true;
  try {
    const d = await api("/api/inspect", { body: { url } });
    if (d.type !== "playlist") { toast("Ce lien est un seul titre, pas une playlist : ajoute-le depuis « Ajouter »", true); return; }
    if (!d.entries.length) { toast("Playlist vide ou privée (elle doit être « publique » ou « non répertoriée »)", true); return; }
    ytp.data = d; ytp.url = url;
    $("#ytpName").textContent = d.title;
    $("#ytpCount").textContent = `${d.entries.length} titre${d.entries.length > 1 ? "s" : ""}${d.site && d.site !== "YouTube" ? " · " + d.site : ""}`;
    $("#ytpCover").src = d.entries[0]?.thumbnail || "";
    $("#ytpSample").innerHTML = d.entries.slice(0, 6).map((e) => `<li><b>${esc(e.title || "?")}</b><span>${esc(e.channel || "")}${e.duration ? " · " + fmtDur(e.duration) : ""}</span></li>`).join("")
      + (d.entries.length > 6 ? `<li class="muted">… et ${d.entries.length - 6} autres</li>` : "");
    await loadPlaylists();
    $("#ytpExisting").innerHTML = state.playlists.map((p) => `<option value="${esc(p.name)}">`).join("");
    $("#ytpPlName").value = d.title; $("#ytpPlName").oninput();
    $("#ytpFollow").checked = false;
    $("#ytpStart").textContent = `Importer ${d.entries.length} titre${d.entries.length > 1 ? "s" : ""}`;
    $("#ytpPreview").hidden = false;
    $("#ytpPreview").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (e) { toast(e.message, true); }
  finally { b.disabled = false; b.textContent = "Analyser"; }
}

$("#ytpStart").onclick = async () => {
  if (!ytp.data) return;
  const name = $("#ytpPlName").value.trim();
  if (!name) { toast("Donne un nom à la playlist", true); return; }
  const b = $("#ytpStart"); b.disabled = true;
  try {
    const follow = $("#ytpFollow").checked;
    const r = await api("/api/add-playlist", { body: { url: ytp.url, new_playlist: name, follow } });
    toast(`${r.queued} titres en route vers « ${name} »${follow ? " — playlist suivie" : ""} : le NAS s'en occupe, tu peux fermer l'appli`);
    ytp.data = null; $("#ytpPreview").hidden = true; $("#ytpInput").value = "";
    refreshStatus(); loadFollows(); loadPlaylists();
  } catch (e) { toast(e.message, true); }
  finally { b.disabled = false; }
};

// ---------- Importer une liste Excel / CSV ----------
const listState = { token: null };
$("#listDrop").onclick = () => $("#listInput").click();
$("#listDrop").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#listInput").click(); } };
$("#listInput").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) parseList(f); };
["dragenter", "dragover"].forEach((ev) => $("#listDrop").addEventListener(ev, (e) => { e.preventDefault(); $("#listDrop").classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => $("#listDrop").addEventListener(ev, () => $("#listDrop").classList.remove("over")));
$("#listDrop").addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) parseList(f); });
$("#listInPl").onchange = () => { $("#listPlName").hidden = !$("#listInPl").checked; if ($("#listInPl").checked) $("#listPlName").focus(); };
$("#listCancel").onclick = () => { listState.token = null; $("#listPreview").hidden = true; };

async function parseList(file) {
  const fd = new FormData(); fd.append("file", file, file.name);
  $("#listDrop").classList.add("busy"); $("#listDrop").querySelector("b").textContent = "Lecture du fichier…";
  try {
    const d = await api("/api/import-list/parse", { form: fd });
    listState.token = d.token;
    $("#listSummary").textContent = `${d.count} morceau${d.count > 1 ? "x" : ""} à télécharger`;
    $("#listSample").innerHTML = d.sample.map((t) => `<li><b>${esc(t.title || "(titre lu sur YouTube)")}</b>
        <span>${esc(t.artist || "")}${t.url ? ` · <i class="src-ok">lien</i>` : ` · <i class="src-search">recherche</i>`}</span></li>`).join("")
      + (d.count > d.sample.length ? `<li class="muted">… et ${d.count - d.sample.length} autres</li>` : "");
    const notes = [];
    if (d.with_link) notes.push(`${d.with_link} avec un lien (téléchargés tels quels)`);
    if (d.without_link) notes.push(`${d.without_link} sans lien (cherchés sur YouTube avec le titre et le chanteur)`);
    if (d.duplicates) notes.push(`${d.duplicates} doublon${d.duplicates > 1 ? "s" : ""} retiré${d.duplicates > 1 ? "s" : ""}`);
    if (d.skipped) notes.push(`${d.skipped} ligne${d.skipped > 1 ? "s" : ""} ignorée${d.skipped > 1 ? "s" : ""} (vide, sans titre ni lien, ou lien de playlist entière)`);
    notes.push("Les morceaux déjà dans ta musique ne sont pas retéléchargés.");
    $("#listNotes").textContent = notes.join(" · ");
    $("#listInPl").checked = false; $("#listPlName").hidden = true; $("#listPlName").value = d.name;
    $("#listPreview").hidden = false;
    $("#listPreview").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (e) { toast(e.message, true); }
  finally { $("#listDrop").classList.remove("busy"); $("#listDrop").querySelector("b").textContent = "Choisir le fichier Excel"; }
}

$("#listStart").onclick = async () => {
  if (!listState.token) return;
  const body = { token: listState.token };
  if ($("#listInPl").checked) {
    const name = $("#listPlName").value.trim();
    if (!name) { toast("Donne un nom à la playlist, ou décoche la case", true); return; }
    body.new_playlist = name;
  }
  const b = $("#listStart"); b.disabled = true;
  try {
    const r = await api("/api/import-list/start", { body });
    toast(`${r.queued} morceaux ajoutés à la file d'attente : le NAS s'en occupe, tu peux fermer l'appli`);
    listState.token = null; $("#listPreview").hidden = true;
    loadRecent(); refreshStatus();
    if (body.new_playlist) loadPlaylists();
  } catch (e) { toast(e.message, true); }
  finally { b.disabled = false; }
};

function resetAdd() {
  $("#linkInput").value = ""; $("#preview").hidden = true; $("#plPreview").hidden = true; $("#results").hidden = true;
  $("#newPlaylist").value = ""; state.inspected = null;
}

const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

// ---------- File d'attente ----------
const STATUS_LABEL = { queued: "En attente", running: "En cours", done: "Terminé", error: "Erreur", cancelled: "Annulé" };

function jobRow(j) {
  const src = j.song_id ? `/api/cover?id=${encodeURIComponent(j.song_id)}&size=96` : j.thumbnail;
  const img = src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : `<div class="ph"></div>`;
  const step = j.status === "error" ? j.error : (j.step || STATUS_LABEL[j.status]);
  const target = j.playlist_name ? ` → ${esc(j.playlist_name)}` : "";
  let action = "";
  if (j.status === "error") action = `<button data-retry="${j.id}">Réessayer</button>`;
  else if (j.status === "queued") action = `<button data-cancel="${j.id}" aria-label="Annuler">✕</button>`;
  return `<li class="job ${j.status}">${img}<div class="meta">
      <div class="t">${esc(j.title || j.source_url || "…")}</div>
      <div class="a">${esc(j.artist || "")}${target}</div>
      <div class="s">${esc(step)}</div></div>${action}</li>`;
}

function bindJobButtons(root) {
  root.onclick = async (e) => {
    const r = e.target.closest("[data-retry]"), c = e.target.closest("[data-cancel]");
    try {
      if (r) { await api(`/api/jobs/${r.dataset.retry}/retry`, { method: "POST" }); }
      if (c) { await api(`/api/jobs/${c.dataset.cancel}/cancel`, { method: "POST" }); }
      if (r || c) { loadJobs(); loadRecent(); }
    } catch (err) { toast(err.message, true); }
  };
}

async function loadJobs() {
  try {
    const d = await api("/api/jobs");
    const c = d.counts;
    $("#queueSummary").textContent =
      `${c.running ? "1 en cours, " : ""}${c.queued || 0} en attente, ${c.done || 0} terminés, ${c.error || 0} en erreur. ${c.library} morceaux téléchargés au total.`;
    $("#allJobs").innerHTML = d.jobs.length ? d.jobs.map(jobRow).join("") : `<li class="empty">Rien dans la file. Ajoute un lien ou importe tes playlists Spotify.</li>`;
  } catch (e) { /* ignore */ }
}

async function loadRecent() {
  try {
    const d = await api("/api/jobs?limit=6");
    $("#recentJobs").innerHTML = d.jobs.length ? d.jobs.map(jobRow).join("") : `<li class="empty">Ton premier morceau apparaîtra ici.</li>`;
  } catch (e) { /* ignore */ }
}

$(".toolbar").onclick = async (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  try {
    const r = await api(`/api/jobs/${b.dataset.act}`, { method: "POST" });
    toast(`${r.count} tâche(s) concernée(s)`); loadJobs(); refreshStatus();
  } catch (err) { toast(err.message, true); }
};

// ---------- Import Spotify ----------
const drop = $("#drop");
["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("over")));
drop.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) sendImport(e.dataTransfer.files[0]); });
$("#importFile").onchange = (e) => e.target.files[0] && sendImport(e.target.files[0]);

async function sendImport(file) {
  $("#dropText").textContent = `Lecture de ${file.name}…`;
  const form = new FormData(); form.append("file", file);
  try {
    const d = await api("/api/import/parse", { form });
    state.importToken = d.token;
    const total = d.playlists.reduce((a, p) => a + p.count, 0);
    $("#dropText").textContent = `${file.name} : ${d.playlists.length} playlist(s), ${total} titres`;
    $("#importList").innerHTML = d.playlists.map((p) => `
      <div class="imp"><input type="checkbox" checked data-index="${p.index}" aria-label="Importer ${esc(p.name)}">
        <input type="text" value="${esc(p.name)}" data-name="${p.index}" aria-label="Nom de la playlist">
        <p>${p.count} titres — ${esc(p.sample.join(", "))}${p.count > 4 ? "…" : ""}</p></div>`).join("");
    $("#importStart").disabled = false;
  } catch (e) { $("#dropText").textContent = "Choisis un fichier .zip, .csv ou .json"; toast(e.message, true); }
}

$("#importStart").onclick = async () => {
  const selections = $$("#importList input[type=checkbox]:checked").map((c) => ({
    index: +c.dataset.index, name: $(`[data-name="${c.dataset.index}"]`).value }));
  if (!selections.length) { toast("Coche au moins une playlist", true); return; }
  try {
    const r = await api("/api/import/start", { body: { token: state.importToken, selections } });
    toast(`${r.queued} titres ajoutés à la file`);
    $("#importStart").disabled = true; $("#importList").innerHTML = `<p class="muted">Import lancé. Suis l'avancement dans l'onglet File.</p>`;
    $("#dropText").textContent = "Choisis un fichier .zip, .csv ou .json";
    refreshStatus(); location.hash = "#file";
  } catch (e) { toast(e.message, true); }
};

// ---------- Bibliothèque ----------
let libTimer;
$("#libSearch").oninput = () => { clearTimeout(libTimer); libTimer = setTimeout(loadLibrary, 250); };

const libParam = () => (state.libProfile && state.libProfile !== state.me?.id ? `profile_id=${state.libProfile}` : "");
const withLib = (url) => { const p = libParam(); return p ? url + (url.includes("?") ? "&" : "?") + p : url; };

async function renderLibProfiles() {
  if (!state.me?.is_admin) return;
  try {
    const d = await api("/api/profiles");
    if (!state.libProfile) state.libProfile = state.me.id;
    $("#libProfiles").innerHTML = d.profiles.length > 1 ? d.profiles.map((p) => `
      <button type="button" class="chip" role="radio" aria-checked="${p.id === state.libProfile}" data-pid="${p.id}">
        <span class="avatar" style="--c:${esc(p.color)}">${esc(p.initial)}</span>${esc(p.name)}</button>`).join("") : "";
  } catch (_) { /* ignore */ }
}
$("#libProfiles").onclick = (e) => {
  const c = e.target.closest("[data-pid]"); if (!c) return;
  state.libProfile = +c.dataset.pid; renderLibProfiles(); loadLibrary();
};

async function loadLibrary() {
  renderLibProfiles();
  try {
    const d = await api(withLib(`/api/tracks?q=${encodeURIComponent($("#libSearch").value.trim())}`));
    state.tracks = d.tracks;
    $("#libList").innerHTML = d.tracks.length ? d.tracks.map((t, i) => {
      const src = t.song_id ? `/api/cover?id=${encodeURIComponent(t.song_id)}&size=96` : `https://i.ytimg.com/vi/${t.video_id}/hqdefault.jpg`;
      const yt = `https://i.ytimg.com/vi/${t.video_id}/hqdefault.jpg`;
      return `<li class="job clickable" data-i="${i}" tabindex="0"><img src="${esc(src)}" alt="" loading="lazy" onerror="if(this.src!=='${yt}'){this.src='${yt}'}else{this.style.visibility='hidden'}">
        <div class="meta"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)} — ${esc(t.album)}</div></div><span class="tag">Modifier</span></li>`;
    }).join("") : `<li class="empty">Aucun titre${$("#libSearch").value ? " ne correspond" : " pour l'instant"}.</li>`;
  } catch (e) { toast(e.message, true); }
}

function openEditor(t) {
  state.editing = t;
  $("#edCover").src = t.song_id ? `/api/cover?id=${encodeURIComponent(t.song_id)}&size=150` : `https://i.ytimg.com/vi/${t.video_id}/hqdefault.jpg`;
  $("#edHead").textContent = `${t.artist} — ${t.title}`;
  $("#edPath").textContent = t.file_path.replace(/^.*?\/music\//, "music/");
  $("#edTitle").value = t.title; $("#edArtist").value = t.artist; $("#edAlbum").value = t.album; $("#edGenre").value = ""; $("#edUrl").value = "";
  $("#editDlg").showModal();
}
$("#libList").onclick = (e) => { const li = e.target.closest("[data-i]"); if (li) openEditor(state.tracks[+li.dataset.i]); };
$("#libList").onkeydown = (e) => { if (e.key === "Enter") { const li = e.target.closest("[data-i]"); if (li) openEditor(state.tracks[+li.dataset.i]); } };
$("#edClose").onclick = () => $("#editDlg").close();
$("#edSave").onclick = async () => {
  const t = state.editing;
  try {
    await api(withLib(`/api/tracks/${encodeURIComponent(t.video_id)}`), { method: "PATCH",
      body: { title: $("#edTitle").value, artist: $("#edArtist").value, album: $("#edAlbum").value, genre: $("#edGenre").value } });
    toast("Corrigé. Navidrome se met à jour en quelques secondes."); $("#editDlg").close(); loadLibrary();
  } catch (e) { toast(e.message, true); }
};
$("#edReplace").onclick = async () => {
  const t = state.editing, url = $("#edUrl").value.trim();
  if (!url) { toast("Colle d'abord le lien de la bonne vidéo", true); return; }
  try {
    await api(withLib(`/api/tracks/${encodeURIComponent(t.video_id)}/replace`), { body: { url } });
    toast("Remplacement lancé (onglet File)"); $("#editDlg").close(); refreshStatus();
  } catch (e) { toast(e.message, true); }
};
$("#edDelete").onclick = async () => {
  const t = state.editing;
  if (!confirm(`Supprimer « ${t.title} » de la bibliothèque ? Il disparaîtra aussi des playlists de ce profil.`)) return;
  try { await api(withLib(`/api/tracks/${encodeURIComponent(t.video_id)}`), { method: "DELETE" }); toast("Supprimé"); $("#editDlg").close(); loadLibrary(); }
  catch (e) { toast(e.message, true); }
};

// ---------- Playlists suivies ----------
const ago = (ts) => { if (!ts) return "jamais"; const m = Math.round((Date.now() / 1000 - ts) / 60);
  return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`; };

async function loadFollows() {
  try {
    const d = await api("/api/follows");
    $("#followList").innerHTML = d.follows.length ? d.follows.map((f) => `
      <li class="job"><div class="ph"></div><div class="meta"><div class="t">${esc(f.title || f.url)}</div>
        <div class="a">→ ${esc(f.playlist_name || "playlist choisie")} — ${f.seen} vidéos vues</div>
        <div class="s">${f.last_error ? esc(f.last_error) : "Vérifiée " + ago(f.last_check)}</div></div>
        <span class="row"><button data-sync="${f.id}">Vérifier</button><button data-unfollow="${f.id}" aria-label="Ne plus suivre">✕</button></span></li>`).join("")
      : `<li class="empty">Aucune playlist suivie.</li>`;
  } catch (e) { /* ignore */ }
}
$("#followList").onclick = async (e) => {
  const s = e.target.closest("[data-sync]"), u = e.target.closest("[data-unfollow]");
  try {
    if (s) { s.disabled = true; const r = await api(`/api/follows/${s.dataset.sync}/sync`, { method: "POST" }); toast(r.queued ? `${r.queued} nouveauté(s) ajoutée(s)` : "Rien de nouveau"); }
    if (u && confirm("Ne plus suivre cette playlist ? (les titres déjà ajoutés restent)")) { await api(`/api/follows/${u.dataset.unfollow}`, { method: "DELETE" }); }
    loadFollows(); refreshStatus();
  } catch (err) { toast(err.message, true); }
};

// ---------- Stats ----------
function shelf(sel, albums, showPlays) {
  $(sel).innerHTML = albums.length ? albums.map((a) => `
    <div class="album"><img src="${a.coverArt ? `/api/cover?id=${encodeURIComponent(a.coverArt)}&size=264` : ""}" alt="" loading="lazy">
      <b>${esc(a.name)}</b><span>${esc(a.artist)}${showPlays && a.playCount ? ` — ${a.playCount} écoute${a.playCount > 1 ? "s" : ""}` : ""}</span></div>`).join("")
    : `<p class="empty">Pas encore de données. Écoute un peu de musique !</p>`;
}

const fmtNum = (n) => new Intl.NumberFormat("fr-BE").format(n);

async function loadStats() {
  try {
    const d = await api("/api/stats");
    const t = d.totals;
    $("#figures").innerHTML = `
      <div class="fig"><b>${fmtNum(t.plays)}</b><span>écoutes</span></div>
      <div class="fig"><b>${fmtNum(t.hours)}</b><span>heures de musique</span></div>
      <div class="fig"><b>${fmtNum(t.songs)}</b><span>titres dans ta bibliothèque</span></div>
      <div class="fig"><b>${fmtNum(t.artists_heard)}</b><span>artistes écoutés</span></div>`;
    $("#statLinks").innerHTML = `
      <a href="#accueil">Ouvrir le lecteur</a>`;
    $("#topSongs").innerHTML = d.top_songs.length ? d.top_songs.map((s) => `<li>
        <img src="/api/cover?id=${encodeURIComponent(s.coverArt)}&size=80" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <span class="meta"><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist)}</div></span>
        <span class="n">${s.plays}×</span></li>`).join("") : `<li class="empty">Écoute quelques titres : ton top apparaîtra ici.</li>`;
    $("#topArtists").innerHTML = d.top_artists.length ? d.top_artists.map((a) => `<li>
        <span class="meta"><div class="t">${esc(a.name)}</div></span><span class="n">${a.plays} écoute${a.plays > 1 ? "s" : ""}</span></li>`).join("")
      : `<li class="empty">Pas encore d'artiste préféré.</li>`;
    $("#topArtists").classList.add("noimg");
    shelf("#shelfFrequent", d.frequent, true);
    shelf("#shelfRecent", d.recent, false);
    shelf("#shelfNewest", d.newest, false);
  } catch (e) { toast(e.message, true); }
}

// ---------- Réglages ----------
async function loadSettings() {
  await refreshStatus();
  const s = state.status; if (!s) return;
  $("#kv").innerHTML = `
    <dt>Navidrome</dt><dd>${s.navidrome.ok ? `connecté (v${esc(s.navidrome.version)})` : esc(s.navidrome.error)}</dd>
    <dt>yt-dlp</dt><dd>${esc(s.ytdlp || "?")}${s.engine_message ? ` <span class="muted">— ${esc(s.engine_message)}</span>` : ""}</dd>
    <dt>Format</dt><dd>${esc(s.format.toUpperCase())}</dd>
    <dt>Cookies</dt><dd>${s.cookies ? "présents" : "aucun"}</dd>
    <dt>Anti-blocage</dt><dd>${s.pot ? "jetons PO actifs ✓" : "désactivé"}${s.bot_pause_until ? " — pause en cours" : ""}</dd>
    <dt>Bonus</dt><dd>Paroles ${s.features.lyrics ? "✓" : "✗"} — Volume homogène ${s.features.replaygain ? "✓" : "✗"} — Playlists intelligentes ${s.features.smart_playlists ? "✓" : "✗"}</dd>
    <dt>Lecteur</dt><dd><a href="${serviceUrl("navidrome")}" target="_blank" rel="noopener">${esc(serviceUrl("navidrome"))}</a></dd>`;
  $("#cookiesDel").hidden = !s.cookies;
  $("#bookmarklet").href = `javascript:void(window.open('${location.origin}/share?url='+encodeURIComponent(location.href),'_blank'))`;
}

$("#minAlbum").onchange = async (e) => {
  try { await api("/api/me/min-album", { body: { value: +e.target.value } }); toast("Réglage enregistré"); }
  catch (err) { toast(err.message, true); }
};

// ---------- Rangement automatique ----------
async function loadTidy() {
  if (!state.me?.is_admin) return;
  try {
    const d = await api("/api/rangement");
    $("#tidyState").textContent = d.running ? `En cours : ${d.done} / ${d.total} vérifications (${d.changed} titres corrigés)`
      : (d.message || (d.changes.length ? `${d.changes.length} correction(s) dans le journal` : "Aucune correction pour l'instant"));
    $("#tidyRun").disabled = d.running;
    $("#tidyUndo").hidden = d.running || !d.changes.length;
    $("#tidyBox").hidden = !d.changes.length;
    const names = { title: "Titre", artist: "Artiste", album: "Album", genre: "Genre", date: "Année" };
    $("#tidyList").innerHTML = d.changes.map((c) => {
      const lines = Object.keys(names).filter((k) => k in c.after)
        .map((k) => `<div class="a">${names[k]} : ${esc(c.before[k] || "—")} → ${esc(c.after[k])}</div>`).join("");
      return `<li class="job"><div class="meta"><div class="t">${esc(c.file)}</div>${lines}</div></li>`;
    }).join("");
    if (d.running && !$("#view-reglages").hidden) setTimeout(loadTidy, 3000);
  } catch (e) { toast(e.message, true); }
}
$("#tidyRun").onclick = async () => {
  try { await api("/api/rangement/run", { method: "POST" }); toast("Rangement lancé"); setTimeout(loadTidy, 1000); }
  catch (e) { toast(e.message, true); }
};
$("#tidyUndo").onclick = async () => {
  if (!confirm("Annuler le dernier rangement et remettre les anciennes infos ?")) return;
  try { const d = await api("/api/rangement/undo", { method: "POST" }); toast(`${d.restored} titre(s) remis comme avant`); loadTidy(); }
  catch (e) { toast(e.message, true); }
};

$("#updateBtn").onclick = async () => {
  try { const r = await api("/api/ytdlp/update", { method: "POST" }); toast(r.message); setTimeout(loadSettings, 90000); }
  catch (e) { toast(e.message, true); }
};
$("#cookiesFile").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const form = new FormData(); form.append("file", f);
  try {
    const r = await api("/api/cookies", { form });
    toast(r.requeued ? `Cookies enregistrés : ${r.requeued} titre(s) bloqué(s) relancé(s)` : "Cookies enregistrés : les téléchargements reprennent");
    loadSettings();
  }
  catch (err) { toast(err.message, true); }
  e.target.value = "";
};
$("#botRetry").onclick = async () => {
  try { const r = await api("/api/youtube/resume", { method: "POST" }); toast(r.requeued ? `${r.requeued} titre(s) relancé(s)` : "Pause levée : les téléchargements reprennent"); refreshStatus(); }
  catch (e) { toast(e.message, true); }
};
$("#cookiesDel").onclick = async () => {
  try { await api("/api/cookies", { method: "DELETE" }); toast("Cookies supprimés"); loadSettings(); }
  catch (err) { toast(err.message, true); }
};

// ---------- Mon profil ----------
const COLORS = ["#FFB547", "#5CD6C0", "#FF7A9C", "#9C8CFF", "#7FC4FF", "#B9E46B", "#FF9B6A", "#E58CFF"];
const avatar = (p, cls = "") => `<span class="avatar ${cls}" style="--c:${esc(p.color)}">${esc(p.initial || p.name[0])}</span>`;

function setMe(p) {
  state.me = p;
  try {   // pour démarrer hors connexion (titres téléchargés) sur cet appareil
    localStorage.setItem("studio.lastProfile", JSON.stringify({ id: p.id, name: p.name, color: p.color,
      initial: p.initial, is_admin: p.is_admin }));
  } catch (_) {}
  document.body.classList.toggle("is-admin", !!p.is_admin);
  const a = $("#meAvatar"); a.textContent = p.initial; a.style.setProperty("--c", p.color);
  $("#meName").textContent = p.name;
}

async function loadProfile() {
  try {
    const { profile: p } = await api("/api/me");
    setMe(p);
    $("#pfAvatar").textContent = p.initial; $("#pfAvatar").style.setProperty("--c", p.color);
    $("#pfName").textContent = p.name;
    $("#pfRole").textContent = p.is_admin ? "Administrateur de Studio" : "Profil de la famille";
    $("#crServer").textContent = serviceUrl("navidrome");
    $("#crUser").textContent = p.nd_user;
    $("#crPass").textContent = "••••••••••"; $("#crPass").dataset.pw = p.nd_password; $("#crShow").textContent = "Afficher";
    $("#pfNameInput").value = p.name;
    $("#minAlbum").value = p.min_album || 0;
    state.pfColor = p.color; renderSwatches();
    if (p.is_admin) loadFamily();
  } catch (e) { /* 401 géré par api() */ }
}

function renderSwatches() {
  $("#pfColors").innerHTML = COLORS.map((c) => `<button type="button" role="radio" aria-label="Couleur ${c}"
    aria-checked="${c === state.pfColor}" data-c="${c}" style="--c:${c}"></button>`).join("");
}
$("#pfColors").onclick = (e) => { const b = e.target.closest("[data-c]"); if (b) { state.pfColor = b.dataset.c; renderSwatches(); } };
$("#pfForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await api(`/api/profiles/${state.me.id}`, { method: "PATCH", body: { name: $("#pfNameInput").value, color: state.pfColor } });
    setMe(r.profile); loadProfile(); toast("Profil enregistré");
  } catch (err) { toast(err.message, true); }
};
$("#crShow").onclick = () => {
  const c = $("#crPass"), shown = c.textContent !== "••••••••••";
  c.textContent = shown ? "••••••••••" : c.dataset.pw; $("#crShow").textContent = shown ? "Afficher" : "Masquer";
};
$("#crCopy").onclick = async () => {
  try { await navigator.clipboard.writeText($("#crPass").dataset.pw); toast("Mot de passe copié"); }
  catch (_) { toast("Copie impossible : touche « Afficher » et recopie-le", true); }
};
$("#crReset").onclick = async () => {
  if (!confirm("Créer un nouveau mot de passe pour les applis ? Il faudra le retaper dans Symfonium.")) return;
  try { await api(`/api/profiles/${state.me.id}/app-password`, { method: "POST" }); await loadProfile(); $("#crShow").click(); toast("Nouveau mot de passe créé"); }
  catch (err) { toast(err.message, true); }
};
$("#pinForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api(`/api/profiles/${state.me.id}/pin`, { body: { current_pin: $("#pinOld").value, pin: $("#pinNew").value } });
    $("#pinOld").value = $("#pinNew").value = ""; toast("Code PIN changé");
  } catch (err) { toast(err.message, true); }
};
$("#switchBtn").onclick = async () => {
  try { await api("/api/logout", { method: "POST" }); } catch (_) {}
  if (window.Player) Player.stop();
  try { localStorage.removeItem("studio.lastProfile"); } catch (_) {}
  state.me = null; document.body.classList.remove("is-admin"); showGate();
};

// ---------- Profils de la famille (administrateur) ----------
async function loadFamily() {
  try {
    const d = await api("/api/profiles");
    state.family = d.profiles;
    $("#famCount").textContent = `(${d.profiles.length}/${d.max})`;
    $("#famAdd").hidden = d.profiles.length >= d.max;
    $("#famList").innerHTML = d.profiles.map((p) => `<li data-pid="${p.id}">
        ${avatar(p, "lg")}
        <div><div class="who-name">${esc(p.name)}${p.is_admin ? " <span class=\"tag\">admin</span>" : ""}</div>
          <div class="who-sub">Applis : <code>${esc(p.nd_user)}</code> / <code>${esc(p.nd_password)}</code></div></div>
        ${p.id === state.me.id ? "" : `<div class="acts">
          <button type="button" data-act="pin">Nouveau code PIN</button>
          <button type="button" data-act="pw">Nouveau mot de passe applis</button>
          <button type="button" data-act="del" class="danger">Supprimer</button>
          <div class="row" hidden><input inputmode="numeric" maxlength="4" placeholder="Nouveau code (4 chiffres)" aria-label="Nouveau code PIN">
            <button type="button" data-act="pin-ok">OK</button></div></div>`}
      </li>`).join("");
  } catch (e) { toast(e.message, true); }
}
$("#famList").onclick = async (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const li = b.closest("[data-pid]"), pid = +li.dataset.pid, p = state.family.find((x) => x.id === pid);
  try {
    if (b.dataset.act === "pin") { const row = li.querySelector(".row"); row.hidden = !row.hidden; row.querySelector("input").focus(); return; }
    if (b.dataset.act === "pin-ok") {
      await api(`/api/profiles/${pid}/pin`, { body: { pin: li.querySelector(".row input").value } });
      toast(`Code de ${p.name} changé`);
    }
    if (b.dataset.act === "pw") {
      if (!confirm(`Nouveau mot de passe des applis pour ${p.name} ?`)) return;
      await api(`/api/profiles/${pid}/app-password`, { method: "POST" }); toast("Nouveau mot de passe créé");
    }
    if (b.dataset.act === "del") {
      if (!confirm(`Supprimer le profil de ${p.name} ? Sa musique n'est pas effacée : elle est rangée dans le dossier music/_archives du NAS.`)) return;
      const r = await api(`/api/profiles/${pid}`, { method: "DELETE" });
      toast(r.archived ? `Profil supprimé — musique gardée dans music/${r.archived}` : "Profil supprimé");
    }
    loadFamily();
  } catch (err) { toast(err.message, true); }
};
$("#famAdd").onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.submitter; if (btn) btn.disabled = true;
  try {
    const r = await api("/api/profiles", { body: { name: $("#faName").value, pin: $("#faPin").value } });
    $("#faName").value = $("#faPin").value = "";
    toast(`Profil de ${r.profile.name} créé`); loadFamily();
  } catch (err) { toast(err.message, true); }
  finally { if (btn) btn.disabled = false; }
};

// ---------- Écran « Qui écoute ? », code PIN, première installation ----------
const gateScreens = ["whoScreen", "pinScreen", "setupScreen"];
function gateShow(id) { gateScreens.forEach((s) => ($("#" + s).hidden = s !== id)); $("#gate").hidden = false; markReady(); }

async function showGate() {
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
  let d;
  try { d = await api("/api/profiles/public", { timeout: 12000 }); }
  catch (e) {
    if (e.offline && startOffline()) return;
    // Jamais d'écran vide : on explique et on propose de réessayer
    if (window.__studioRescue) window.__studioRescue(e.offline
      ? "Le NAS ne répond pas. Vérifie que Tailscale est allumé (hors de la maison) et que le NAS fonctionne."
      : `Studio a répondu par une erreur (${e.message}). Il redémarre peut-être : réessaie dans une minute.`);
    return;
  }
  if (d.setup_needed) { gateShow("setupScreen"); $("#suName").focus(); return; }
  state.publicProfiles = d.profiles;
  $("#whoList").innerHTML = d.profiles.map((p) => `<button type="button" data-pid="${p.id}">
      ${avatar(p)}<span>${esc(p.name)}</span>${p.is_admin ? "<small>admin</small>" : ""}</button>`).join("");
  gateShow("whoScreen");
}

$("#whoList").onclick = (e) => {
  const b = e.target.closest("[data-pid]"); if (!b) return;
  const p = state.publicProfiles.find((x) => x.id === +b.dataset.pid);
  state.pinProfile = p; state.pin = "";
  $("#pinAvatar").textContent = p.initial; $("#pinAvatar").style.setProperty("--c", p.color);
  $("#pinName").textContent = p.name; $("#pinErr").textContent = "";
  drawPin(); gateShow("pinScreen");
};
$("#pinBack").onclick = () => showGate();

function drawPin() { $$("#pinDots i").forEach((d, i) => d.classList.toggle("on", i < state.pin.length)); }

async function pressKey(k) {
  if ($("#pinScreen").hidden || state.pinBusy) return;
  if (k === "del") state.pin = state.pin.slice(0, -1);
  else if (state.pin.length < 4) state.pin += k;
  drawPin();
  if (state.pin.length < 4) return;
  state.pinBusy = true; $$("#keypad button").forEach((b) => (b.disabled = true));
  try {
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_id: state.pinProfile.id, pin: state.pin }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.detail || "Code incorrect");
    if (window.Player) Player.stop();       // un autre profil était peut-être en train d'écouter
    $("#gate").hidden = true; startApp(data.profile);
  } catch (err) {
    $("#pinErr").textContent = err.message;
    $("#pinDots").classList.remove("shake"); void $("#pinDots").offsetWidth; $("#pinDots").classList.add("shake");
  } finally {
    state.pin = ""; drawPin(); state.pinBusy = false; $$("#keypad button").forEach((b) => (b.disabled = false));
  }
}
$("#keypad").onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) pressKey(b.dataset.k); };
document.addEventListener("keydown", (e) => {
  if ($("#pinScreen").hidden || $("#gate").hidden) return;
  if (/^\d$/.test(e.key)) pressKey(e.key);
  else if (e.key === "Backspace") pressKey("del");
  else if (e.key === "Escape") showGate();
});

$("#setupForm").onsubmit = async (e) => {
  e.preventDefault();
  if ($("#suPin").value !== $("#suPin2").value) { toast("Les deux codes ne sont pas identiques", true); return; }
  const btn = e.submitter; if (btn) { btn.disabled = true; btn.textContent = "Création…"; }
  try {
    const r = await fetch("/api/setup", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: $("#suName").value, pin: $("#suPin").value, navidrome_password: $("#suNd").value }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.detail || "Création impossible");
    $("#gate").hidden = true; location.hash = "#profil"; startApp(data.profile);
    toast("Profil créé ! Ajoute maintenant les autres personnes de la famille.");
  } catch (err) { toast(err.message, true); }
  finally { if (btn) { btn.disabled = false; btn.textContent = "Créer mon profil"; } }
};

// ---------- Démarrage ----------
function startApp(profile) {
  markReady();
  setMe(profile);
  state.libProfile = profile.id;
  try { state.selected = localStorage.getItem(`studio.selected.${profile.id}`) || "__none"; } catch (_) { state.selected = "__none"; }
  document.body.classList.remove("offline-mode");
  if (window.Player) Player.start(profile);
  showView(location.hash.slice(1) || "accueil");
  loadPlaylists(); loadRecent(); refreshStatus();
  // Lien reçu via « Partager » sur Android
  if (state.pendingShare) {
    const link = state.pendingShare; state.pendingShare = null;
    if (/[?&]list=/.test(link) && !/[?&]v=/.test(link) && /youtu/i.test(link)) {   // playlist partagée → import de playlist
      location.hash = "#spotify"; showView("spotify"); $("#ytpInput").value = link; ytpAnalyse();
    } else { location.hash = "#ajouter"; showView("ajouter"); $("#linkInput").value = link; inspect(); }
  }
  if (state.timer) return;
  state.timer = setInterval(() => {
    if (document.hidden || !state.me) return;
    refreshStatus();
    if (!$("#view-file").hidden) loadJobs();
    if (!$("#view-ajouter").hidden) loadRecent();
  }, 3000);
}

// Hors connexion : on ouvre directement le dernier profil utilisé sur cet appareil (titres téléchargés)
// L'appli a bien démarré : l'écran de secours n'a plus lieu d'être
function markReady() { window.__studioReady = true; const r = document.getElementById("rescue"); if (r) r.remove(); }

function startOffline() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem("studio.lastProfile") || "null"); } catch (_) {}
  if (!p || !window.Player) return false;
  state.me = p; document.body.classList.toggle("is-admin", !!p.is_admin);
  const a = $("#meAvatar"); a.textContent = p.initial; a.style.setProperty("--c", p.color);
  $("#meName").textContent = p.name;
  $("#gate").hidden = true;
  markReady();
  document.body.classList.add("offline-mode");
  Player.start(p, { offline: true });
  showView(location.hash.slice(1) || "biblio/telecharges");
  return true;
}

async function boot() {
  bindJobButtons($("#allJobs")); bindJobButtons($("#recentJobs"));
  const shared = new URLSearchParams(location.search).get("share");
  if (shared) { state.pendingShare = shared; history.replaceState(null, "", "/#ajouter"); }
  try {
    const d = await api("/api/me", { quiet401: true, timeout: 12000 });
    if (d.profile) { startApp(d.profile); return; }
  } catch (e) {
    if (e.offline && startOffline()) return;
  }
  showGate();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
document.addEventListener("DOMContentLoaded", boot);

$("#bookmarklet").addEventListener("click", (e) => { e.preventDefault(); toast("Fais glisser ce bouton dans ta barre de favoris"); });
