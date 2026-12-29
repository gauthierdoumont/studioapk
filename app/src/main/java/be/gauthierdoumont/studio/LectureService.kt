// Studio (Android) — lecteur : écran éteint, écran verrouillé, casque, Android Auto. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.app.PendingIntent
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.HttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.session.CommandButton
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionCommand
import androidx.media3.session.SessionError
import androidx.media3.session.SessionResult
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.guava.future
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** Ce que la page Studio veut savoir du lecteur. Toujours appelé sur le fil principal. */
interface Ecouteur {
    fun surEtat()
    fun surFile()
    fun surMinuterie(finie: Boolean)
    fun surMessage(texte: String, erreur: Boolean)
}

@OptIn(UnstableApi::class)
class LectureService : MediaLibraryService() {
    companion object {
        /** Même processus que l'écran : pas besoin de messages entre applis. Fil principal uniquement. */
        var actuel: LectureService? = null
            private set
        private const val AIMER = "studio.aimer"
        private const val MELANGER = "studio.melanger"
        private const val REPETER = "studio.repeter"
        private var cache: SimpleCache? = null
        private const val GARDE = 400          // titres gardés autour du titre en cours pour la reprise
    }

    lateinit var lecteur: ExoPlayer
        private set
    private lateinit var session: MediaLibrarySession
    private val main = Handler(Looper.getMainLooper())
    private val fil = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val ecriture = Dispatchers.IO.limitedParallelism(1)
    var ecouteur: Ecouteur? = null

    // La file elle-même vit dans le lecteur (chaque élément porte son Titre) ; ici, ce qui va avec.
    var ctx: JSONObject? = null; private set
    var melange = false; private set
    var origine: List<Titre>? = null; private set        // ordre d'avant le mélange

    fun file(): List<Titre> = (0 until lecteur.mediaItemCount).mapNotNull { lecteur.getMediaItemAt(it).titre }
    fun courant(): Titre? = lecteur.currentMediaItem?.titre

    // ------------------------------------------------------------------ démarrage
    override fun onCreate() {
        super.onCreate()
        lecteur = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(source(), DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true))
                .setLoadErrorHandlingPolicy(object : DefaultLoadErrorHandlingPolicy(6) {
                    // Titre supprimé du NAS (404…) : inutile d'insister, on passe au suivant tout de suite
                    override fun getRetryDelayMsFor(i: LoadErrorHandlingPolicy.LoadErrorInfo): Long =
                        if ((i.exception as? HttpDataSource.InvalidResponseCodeException)?.responseCode in 400..499) C.TIME_UNSET
                        else super.getRetryDelayMsFor(i)
                }))
            // Jusqu'à 10 min de musique d'avance : tunnels et zones sans réseau passent inaperçus
            .setLoadControl(DefaultLoadControl.Builder().setBufferDurationsMs(120_000, 600_000, 1_000, 2_000)
                .setTargetBufferBytes(48 * 1024 * 1024).build())
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
            .setHandleAudioBecomingNoisy(true)             // casque débranché : pause
            .setWakeMode(C.WAKE_MODE_NETWORK)              // écran éteint : processeur et Wi-Fi restent éveillés
            .build()
        lecteur.addListener(suivi)
        val ouvrir = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        session = MediaLibrarySession.Builder(this, lecteur, commandes).setSessionActivity(ouvrir).build()
        setMediaNotificationProvider(DefaultMediaNotificationProvider.Builder(this).build().apply { setSmallIcon(R.drawable.ic_notif) })
        setListener(object : Listener {
            override fun onForegroundServiceStartNotAllowedException() { /* Android refuse le démarrage caché : on reste en pause */ }
        })
        restaurer()
        majBoutons()
        actuel = this
    }

    override fun onGetSession(c: MediaSession.ControllerInfo) = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (!lecteur.playWhenReady || lecteur.mediaItemCount == 0) { memoriser(); pauseAllPlayersAndStopSelf() }
    }

    override fun onDestroy() {
        memoriser()
        actuel = null
        arreterAttente()
        main.removeCallbacksAndMessages(null)
        session.release(); lecteur.release()
        clearListener()
        fil.cancel()
        super.onDestroy()
    }

    /** studio://titre/ID → fichier du téléphone, sinon NAS ; studio://apercu/ID → le NAS prépare la vidéo d'abord. */
    private fun source(): DataSource.Factory {
        val c = cache ?: SimpleCache(File(cacheDir, "ecoute"), LeastRecentlyUsedCacheEvictor(1024L * 1024 * 1024),
            StandaloneDatabaseProvider(applicationContext)).also { cache = it }
        val nas = CacheDataSource.Factory().setCache(c).setUpstreamDataSourceFactory(OkHttpDataSource.Factory(Reseau.client))
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
        return ResolvingDataSource.Factory(DefaultDataSource.Factory(this, nas)) { spec ->
            val u = spec.uri
            if (u.scheme != "studio") return@Factory spec
            val id = u.lastPathSegment ?: throw IOException("Titre sans identifiant")
            if (u.authority == "apercu") {
                val chemin = Reseau.envoyer("/api/p/preview/${Reseau.enc(id)}", longtemps = true).texte("url")
                if (!chemin.startsWith("/")) throw IOException("Écoute impossible pour le moment")
                spec.buildUpon().setUri(Uri.parse(Reglages.adresse + chemin)).setKey("yt|$id").build()
            } else {
                val local = Fichiers.chercher(id)
                if (local != null) spec.buildUpon().setUri(Uri.fromFile(local)).build()
                else spec.buildUpon().setUri(Uri.parse("${Reglages.adresse}/api/p/stream/${Reseau.enc(id)}"))
                    .setKey("$id|${u.getQueryParameter("v")}").build()
            }
        }
    }

    // ------------------------------------------------------------------ file de lecture
    /** Remplace la file (ou va simplement au bon titre si c'est déjà la même). */
    fun charger(titres: List<Titre>, rang: Int, ou: Long, jouer: Boolean, c: JSONObject?, mel: Boolean, orig: List<Titre>?) {
        if (titres.isEmpty()) return
        ctx = c; melange = mel; origine = orig
        arreterAttente(); erreurs = 0
        val i = rang.coerceIn(0, titres.size - 1)
        lecteur.setMediaItems(titres.map { it.pourLecteur() }, i, ou)
        lecteur.prepare()
        lecteur.playWhenReady = jouer
        fileChangee(false)
    }

    /** File modifiée (ajout, retrait, mélange) sans couper le titre en cours. */
    fun modifier(titres: List<Titre>, rang: Int, c: JSONObject?, mel: Boolean, orig: List<Titre>?) {
        ctx = c; melange = mel; origine = orig
        val cur = courant()
        // Le titre a pu changer pendant que la page envoyait sa file : on se recale sur celui qui joue vraiment
        val k = if (cur == null) -1 else if (titres.getOrNull(rang)?.id == cur.id) rang else titres.indexOfFirst { it.id == cur.id }
        if (k < 0) {
            if (titres.isEmpty()) return
            lecteur.setMediaItems(titres.map { it.pourLecteur() }, rang.coerceIn(0, titres.size - 1), 0)
        } else remplacerAutour(titres, k)
        fileChangee(false)
    }

    private fun remplacerAutour(titres: List<Titre>, rang: Int) {
        val avant = titres.subList(0, rang); val apres = titres.subList(rang + 1, titres.size)
        val i = lecteur.currentMediaItemIndex
        val f = file()
        if (f.drop(i + 1).map { it.id } != apres.map { it.id }) {
            if (i + 1 < lecteur.mediaItemCount) lecteur.removeMediaItems(i + 1, lecteur.mediaItemCount)
            lecteur.addMediaItems(apres.map { it.pourLecteur() })
        }
        if (f.take(i).map { it.id } != avant.map { it.id }) {
            if (i > 0) lecteur.removeMediaItems(0, i)
            lecteur.addMediaItems(0, avant.map { it.pourLecteur() })
        }
    }

    fun allerA(rang: Int, ou: Long, jouer: Boolean) {
        if (rang !in 0 until lecteur.mediaItemCount) return
        arreterAttente(); erreurs = 0
        lecteur.seekTo(rang, ou)
        lecteur.prepare()
        lecteur.playWhenReady = jouer
    }

    fun melanger(oui: Boolean) {
        val f = file(); val i = lecteur.currentMediaItemIndex
        if (f.isEmpty() || oui == melange) return
        if (oui) {
            origine = f; melange = true
            remplacerAutour(f.take(i + 1) + f.drop(i + 1).shuffled(), i)
        } else {
            val cur = courant()
            val o = origine
            melange = false; origine = null
            val k = o?.indexOfFirst { it.id == cur?.id } ?: -1
            if (o != null && k >= 0) remplacerAutour(o, k)
        }
        fileChangee(true)
    }

    fun vider() {
        lecteur.stop(); lecteur.clearMediaItems()
        ctx = null; melange = false; origine = null
        minuterie(null)
        Reglages.rang = 0; Reglages.position = 0
        fil.launch(ecriture) { fichierFile().delete() }
        fileChangee(true)
    }

    private fun fileChangee(prevenir: Boolean) {
        majBoutons(); enregistrerFile()
        if (prevenir) ecouteur?.surFile()
    }

    // ------------------------------------------------------------------ « lecture automatique » en fin de file
    private var radio: Job? = null
    private var radioPour: String? = null
    private fun prolonger(ensuite: ((Boolean) -> Unit)? = null) {
        val t = courant()
        if (t == null || t.apercu != null || !Reglages.enchainer || lecteur.repeatMode != Player.REPEAT_MODE_OFF) { ensuite?.invoke(false); return }
        if (radio?.isActive == true || (radioPour == t.id && ensuite == null)) { if (ensuite != null) fil.launch { radio?.join(); ensuite(lecteur.hasNextMediaItem()) }; return }
        radioPour = t.id
        radio = fil.launch {
            val plus = withContext(Dispatchers.IO) {
                runCatching { Reseau.lire("/api/p/radio?song=${Reseau.enc(t.id)}", garder = false).optJSONArray("songs").titres() }.getOrDefault(emptyList())
            }
            if (courant()?.id == t.id && !lecteur.hasNextMediaItem()) {
                val deja = file().takeLast(60).map { it.id }.toSet()
                val ajout = plus.filter { it.id !in deja }.take(25).onEach { it.json.put("_auto", 1) }
                if (ajout.isNotEmpty()) {
                    lecteur.addMediaItems(ajout.map { it.pourLecteur() })
                    origine = origine?.plus(ajout)
                    fileChangee(true)
                } else radioPour = null
            }
            ensuite?.invoke(lecteur.hasNextMediaItem())
        }
    }

    /** « Suivant » sur le dernier titre. */
    fun suivantAuto() {
        if (lecteur.hasNextMediaItem()) { lecteur.seekToNextMediaItem(); lecteur.prepare(); lecteur.play(); return }
        prolonger { ok ->
            if (ok) { lecteur.seekToNextMediaItem(); lecteur.prepare(); lecteur.play() }
            else ecouteur?.surMessage("C'était le dernier titre de la file", false)
        }
    }

    // ------------------------------------------------------------------ suivi de la lecture
    private var erreurs = 0
    private val suivi = object : Player.Listener {
        override fun onMediaItemTransition(item: MediaItem?, raison: Int) {
            gain(); nouvelleEcoute(); majBoutons(); memoriser()
            if (!lecteur.hasNextMediaItem()) prolonger()
        }
        override fun onTimelineChanged(t: androidx.media3.common.Timeline, raison: Int) {
            if (raison == Player.TIMELINE_CHANGE_REASON_PLAYLIST_CHANGED) enregistrerFile()
        }
        override fun onIsPlayingChanged(joue: Boolean) {
            if (joue) { erreurs = 0; arreterAttente(); dernierTic = SystemClock.elapsedRealtime(); main.removeCallbacks(tic); main.post(tic) }
            else { compter(); main.removeCallbacks(tic); memoriser() }
        }
        override fun onPlayWhenReadyChanged(oui: Boolean, raison: Int) {
            // 1 demandé · 2 une autre appli a pris le son · 3 casque débranché · 5 fin du titre (minuterie)
            Log.i("Studio", "lecture=$oui raison=$raison")
            if (raison == Player.PLAY_WHEN_READY_CHANGE_REASON_END_OF_MEDIA_ITEM) finMinuterie()
        }
        override fun onRepeatModeChanged(mode: Int) { majBoutons(); enregistrerFile(); if (!lecteur.hasNextMediaItem()) prolonger() }
        override fun onPlayerError(e: PlaybackException) = panne(e)
        override fun onEvents(p: Player, ev: Player.Events) { ecouteur?.surEtat() }
    }

    /** Un titre ne passe pas : réseau coupé → titre téléchargé suivant, sinon on attend le réseau ; fichier abîmé → suivant. */
    private fun panne(e: PlaybackException) {
        val reseau = e.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED ||
            e.errorCode == PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT
        if (!lecteur.playWhenReady) return
        val f = file(); val i = lecteur.currentMediaItemIndex
        if (reseau) {
            val k = (i + 1 until f.size).firstOrNull { Fichiers.chercher(f[it].id) != null }
            if (k != null) {
                ecouteur?.surMessage("Réseau coupé : je continue avec tes titres téléchargés", false)
                lecteur.seekTo(k, 0); lecteur.prepare()
            } else { ecouteur?.surMessage("NAS injoignable : la musique reprendra avec le réseau", true); attendreReseau() }
            return
        }
        ecouteur?.surMessage("Lecture impossible : « ${courant()?.titre ?: "?"} »", true)
        if (++erreurs < 4 && lecteur.hasNextMediaItem()) { lecteur.seekToNextMediaItem(); lecteur.prepare() }
        else { erreurs = 0; lecteur.pause() }
    }

    private var attente: ConnectivityManager.NetworkCallback? = null
    private val reessai = object : Runnable {
        override fun run() { if (attente == null) return; if (lecteur.playbackState == Player.STATE_IDLE && lecteur.playWhenReady) lecteur.prepare() }
    }
    private fun attendreReseau() {
        if (attente != null) { main.removeCallbacks(reessai); main.postDelayed(reessai, 30_000); return }
        attente = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(n: Network) { main.removeCallbacks(reessai); main.postDelayed(reessai, 2_500) }
        }.also { runCatching { getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(it) } }
        main.postDelayed(reessai, 30_000)
    }
    private fun arreterAttente() {
        main.removeCallbacks(reessai)
        attente?.let { a -> runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(a) } }
        attente = null
    }

    /** Volume homogène, comme dans Studio. */
    fun gain() {
        val g = courant()?.gain
        val f = if (Reglages.normaliser && g != null) 10.0.pow(g / 20).coerceIn(0.35, 1.0).toFloat() else 1f
        lecteur.volume = Reglages.volume * f
    }

    // ------------------------------------------------------------------ écoutes (statistiques)
    private var ecoute: String? = null
    private var debut = 0L
    private var entendu = 0L
    private var comptee = false
    private var dernierTic = 0L
    private var derniereSauvegarde = 0L
    private val tic = object : Runnable {
        override fun run() {
            compter()
            val now = SystemClock.elapsedRealtime()
            if (now - derniereSauvegarde > 10_000) { derniereSauvegarde = now; memoriser() }
            main.postDelayed(this, 1000)
        }
    }
    private fun nouvelleEcoute() {
        val t = courant()
        ecoute = t?.takeIf { it.apercu == null }?.id
        debut = System.currentTimeMillis(); entendu = 0; comptee = false; annoncee = false
        dernierTic = SystemClock.elapsedRealtime()
    }
    private var annoncee = false
    private fun compter() {
        val now = SystemClock.elapsedRealtime(); val d = now - dernierTic; dernierTic = now
        val id = ecoute ?: return
        if (d in 1..5000) entendu += d
        if (!annoncee && lecteur.isPlaying) { annoncee = true; signaler(id, false, debut) }
        val duree = lecteur.duration.takeIf { it > 0 } ?: ((courant()?.duree ?: 0) * 1000L)
        val seuil = min(240_000L, max(1_000L, duree / 2))
        if (!comptee && duree > 0 && entendu >= seuil) { comptee = true; signaler(id, true, debut) }
    }
    private fun signaler(id: String, faite: Boolean, quand: Long) {
        fil.launch(ecriture) {
            fun corps(i: String, q: Long, s: Boolean) = JSONObject().put("id", i).put("submission", s).put("time", q)
            try {
                Reseau.envoyer("/api/p/scrobble", corps(id, quand, faite))
                val reste = JSONArray(Reglages.ecoutesEnAttente).objets().toMutableList()
                if (reste.isEmpty()) return@launch
                while (reste.isNotEmpty()) {
                    val e = reste.first()
                    Reseau.envoyer("/api/p/scrobble", corps(e.texte("id"), e.optLong("time"), true)); reste.removeAt(0)
                    Reglages.ecoutesEnAttente = JSONArray(reste).toString()
                }
            } catch (e: Exception) {                         // hors connexion : comptée plus tard
                if (!faite) return@launch
                val a = JSONArray(Reglages.ecoutesEnAttente).objets().takeLast(499) + JSONObject().put("id", id).put("time", quand)
                Reglages.ecoutesEnAttente = JSONArray(a).toString()
            }
        }
    }

    // ------------------------------------------------------------------ minuterie de sommeil
    var dodo = 0L; private set                       // heure d'arrêt (0 = aucune)
    val finDeTitre: Boolean get() = lecteur.pauseAtEndOfMediaItems
    private val couper = Runnable { lecteur.pause(); finMinuterie() }
    fun minuterie(minutes: Int?, titre: Boolean = false) {
        main.removeCallbacks(couper); dodo = 0
        lecteur.pauseAtEndOfMediaItems = titre
        if (minutes != null && minutes > 0) { dodo = System.currentTimeMillis() + minutes * 60_000L; main.postDelayed(couper, minutes * 60_000L) }
    }
    private fun finMinuterie() { minuterie(null); ecouteur?.surMinuterie(true) }

    // ------------------------------------------------------------------ reprise là où tu t'étais arrêté
    private fun fichierFile() = File(filesDir, "file.json")
    private fun memoriser() {
        if (lecteur.mediaItemCount == 0) return
        val i = lecteur.currentMediaItemIndex
        Reglages.rang = i - max(0, baseFile); Reglages.position = lecteur.currentPosition
        if (i < baseFile || i > baseFile + 2 * GARDE - 50) enregistrerFile()
    }
    private var baseFile = 0
    private val ecrire = Runnable {
        val f = file(); if (f.isEmpty()) return@Runnable
        val i = lecteur.currentMediaItemIndex
        val de = max(0, i - 100); val a = min(f.size, de + 2 * GARDE)
        baseFile = de
        val part = f.subList(de, a)
        val rangs = part.withIndex().associate { (k, t) -> t.id to k }
        val j = JSONObject().put("q", JSONArray(part.map { it.json })).put("ctx", ctx).put("profil", Reglages.profil)
            .put("melange", melange).put("repeter", lecteur.repeatMode)
        origine?.let { o -> j.put("u", JSONArray(o.mapNotNull { rangs[it.id] })) }
        val txt = j.toString()                                // copie faite ici ; seule l'écriture part en arrière-plan
        Reglages.rang = i - de; Reglages.position = lecteur.currentPosition
        fil.launch(ecriture) { runCatching {
            val tmp = File(filesDir, "file.tmp"); tmp.writeText(txt); tmp.renameTo(fichierFile())
        } }
    }
    private fun enregistrerFile() { main.removeCallbacks(ecrire); main.postDelayed(ecrire, 400) }

    private fun restaurer() {
        val j = runCatching { JSONObject(fichierFile().readText()) }.getOrNull() ?: return
        val q = j.optJSONArray("q").titres()
        if (q.isEmpty() || j.optInt("profil") != Reglages.profil) return
        ctx = j.optJSONObject("ctx"); melange = j.optBoolean("melange")
        origine = j.optJSONArray("u")?.let { u -> (0 until u.length()).mapNotNull { q.getOrNull(u.optInt(it)) } }
        lecteur.repeatMode = j.optInt("repeter")
        lecteur.setMediaItems(q.map { it.pourLecteur() }, Reglages.rang.coerceIn(0, q.size - 1), max(0, Reglages.position))
        gain(); nouvelleEcoute()
    }

    // ------------------------------------------------------------------ j'aime
    fun aimer(id: String, oui: Boolean) {                     // déjà enregistré par la page : on met juste à jour l'affichage
        file().forEach { if (it.id == id) it.aime = oui }
        origine?.forEach { if (it.id == id) it.aime = oui }
        majBoutons()
    }
    private suspend fun basculerAime(): Boolean {
        val t = courant() ?: return false
        if (t.apercu != null) return false
        val oui = !t.aime
        val ok = withContext(Dispatchers.IO) { runCatching { Reseau.envoyer("/api/p/star", JSONObject().put("id", t.id).put("on", oui)) }.isSuccess }
        if (ok) { aimer(t.id, oui); Catalogue.oublier(); ecouteur?.surFile() }
        return ok
    }

    // ------------------------------------------------------------------ boutons (voiture, écran verrouillé)
    private fun cmd(a: String) = SessionCommand(a, Bundle.EMPTY)
    private fun majBoutons() {
        if (!::session.isInitialized) return
        val aime = courant()?.aime == true
        session.setMediaButtonPreferences(listOf(
            CommandButton.Builder(if (aime) CommandButton.ICON_HEART_FILLED else CommandButton.ICON_HEART_UNFILLED)
                .setDisplayName(if (aime) "Retirer des titres likés" else "J'aime").setSessionCommand(cmd(AIMER)).build(),
            CommandButton.Builder(if (melange) CommandButton.ICON_SHUFFLE_ON else CommandButton.ICON_SHUFFLE_OFF)
                .setDisplayName("Lecture aléatoire").setSessionCommand(cmd(MELANGER)).build(),
            CommandButton.Builder(when (lecteur.repeatMode) {
                Player.REPEAT_MODE_ONE -> CommandButton.ICON_REPEAT_ONE
                Player.REPEAT_MODE_ALL -> CommandButton.ICON_REPEAT_ALL
                else -> CommandButton.ICON_REPEAT_OFF
            }).setDisplayName("Répéter").setSessionCommand(cmd(REPETER)).build(),
        ))
    }

    // ------------------------------------------------------------------ ce que demandent Android Auto, le casque, l'assistant…
    private var voiture = 0L
    private val commandes = object : MediaLibrarySession.Callback {
        override fun onConnect(s: MediaSession, c: MediaSession.ControllerInfo): MediaSession.ConnectionResult {
            val sc = MediaSession.ConnectionResult.DEFAULT_SESSION_AND_LIBRARY_COMMANDS.buildUpon()
                .add(cmd(AIMER)).add(cmd(MELANGER)).add(cmd(REPETER)).build()
            val pc = MediaSession.ConnectionResult.DEFAULT_PLAYER_COMMANDS.buildUpon().remove(Player.COMMAND_SET_SHUFFLE_MODE).build()
            return MediaSession.ConnectionResult.AcceptedResultBuilder(s).setAvailableSessionCommands(sc).setAvailablePlayerCommands(pc).build()
        }

        override fun onPostConnect(s: MediaSession, c: MediaSession.ControllerInfo) {
            if (!s.isAutoCompanionController(c) || !Reglages.autoVoiture) return
            val now = SystemClock.elapsedRealtime()
            if (voiture != 0L && now - voiture < 60_000) return       // la voiture ouvre plusieurs connexions d'affilée
            voiture = now
            main.postDelayed({
                if (!lecteur.isPlaying && lecteur.mediaItemCount > 0) { lecteur.prepare(); lecteur.play() }
            }, 1500)
        }

        override fun onCustomCommand(s: MediaSession, c: MediaSession.ControllerInfo, k: SessionCommand, args: Bundle): ListenableFuture<SessionResult> = fil.future {
            when (k.customAction) {
                AIMER -> SessionResult(if (basculerAime()) SessionResult.RESULT_SUCCESS else SessionError.ERROR_IO)
                MELANGER -> { melanger(!melange); SessionResult(SessionResult.RESULT_SUCCESS) }
                REPETER -> {
                    lecteur.repeatMode = when (lecteur.repeatMode) {
                        Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                        Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                        else -> Player.REPEAT_MODE_OFF
                    }
                    ecouteur?.surFile(); SessionResult(SessionResult.RESULT_SUCCESS)
                }
                else -> SessionResult(SessionError.ERROR_NOT_SUPPORTED)
            }
        }

        override fun onGetLibraryRoot(s: MediaLibrarySession, b: MediaSession.ControllerInfo, p: LibraryParams?): ListenableFuture<LibraryResult<MediaItem>> =
            Futures.immediateFuture(LibraryResult.ofItem(Catalogue.racine(), p))

        override fun onGetItem(s: MediaLibrarySession, b: MediaSession.ControllerInfo, id: String): ListenableFuture<LibraryResult<MediaItem>> =
            Futures.immediateFuture(if (id == Catalogue.RACINE) LibraryResult.ofItem(Catalogue.racine(), null)
                                    else LibraryResult.ofItem(dossier(id, "Studio"), null))

        override fun onGetChildren(s: MediaLibrarySession, b: MediaSession.ControllerInfo, parent: String, page: Int, taille: Int, p: LibraryParams?):
            ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> = fil.future(Dispatchers.IO) {
            try { LibraryResult.ofItemList(ImmutableList.copyOf(decouper(Catalogue.enfants(parent), page, taille)), p) }
            catch (e: NonConnecte) { LibraryResult.ofItemList(ImmutableList.of(dossier("aide", "Ouvre Studio sur ton téléphone", "Choisis d'abord ton profil")), p) }
            catch (e: IOException) { LibraryResult.ofItemList(ImmutableList.of(dossier("aide", "NAS injoignable", "Tes titres téléchargés restent disponibles")), p) }
            catch (e: Exception) { LibraryResult.ofError<ImmutableList<MediaItem>>(SessionError.ERROR_UNKNOWN) }
        }

        override fun onSearch(s: MediaLibrarySession, b: MediaSession.ControllerInfo, q: String, p: LibraryParams?): ListenableFuture<LibraryResult<Void>> {
            fil.launch {
                val n = withContext(Dispatchers.IO) { runCatching { Catalogue.resultats(q).size }.getOrDefault(0) }
                session.notifySearchResultChanged(b, q, n, p)
            }
            return Futures.immediateFuture(LibraryResult.ofVoid())
        }

        override fun onGetSearchResult(s: MediaLibrarySession, b: MediaSession.ControllerInfo, q: String, page: Int, taille: Int, p: LibraryParams?):
            ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> = fil.future(Dispatchers.IO) {
            LibraryResult.ofItemList(ImmutableList.copyOf(decouper(runCatching { Catalogue.resultats(q) }.getOrDefault(emptyList()), page, taille)), p)
        }

        private fun <T> decouper(l: List<T>, page: Int, taille: Int): List<T> {
            if (taille <= 0 || taille == Int.MAX_VALUE) return if (page == 0) l else emptyList()
            val de = page.toLong() * taille
            return if (de >= l.size) emptyList() else l.subList(de.toInt(), min(l.size.toLong(), de + taille).toInt())
        }

        /** Un titre touché dans la voiture lance toute sa playlist, à partir de ce titre. */
        override fun onSetMediaItems(s: MediaSession, c: MediaSession.ControllerInfo, items: List<MediaItem>, rang: Int, ou: Long):
            ListenableFuture<MediaSession.MediaItemsWithStartPosition> = fil.future {
            val it = items.firstOrNull() ?: throw IllegalArgumentException("Rien à lire")
            val q = it.requestMetadata.searchQuery
            val p = it.mediaId.split("/")
            var au = 0; var mel = false
            val l = withContext(Dispatchers.IO) {
                when {
                    it.mediaId.isEmpty() -> Catalogue.recherche(q.orEmpty())
                    p[0] == "titre" -> { au = p[1].toInt(); Catalogue.liste(p[2], p.drop(3).joinToString("/")) }
                    p[0] == "melange" -> { mel = true; Catalogue.liste(p[1], p.drop(2).joinToString("/")) }
                    p[0] == "lire" || p[0] == "liste" -> Catalogue.liste(p[1], p.drop(2).joinToString("/"))
                    else -> Catalogue.recherche(it.mediaId)
                }
            }
            if (it.mediaId.isEmpty() && q.isNullOrBlank()) mel = true       // « mets de la musique » : titres likés au hasard
            if (l.titres.isEmpty()) throw IOException("Aucun titre")
            ctx = l.ctx; melange = mel; origine = if (mel) l.titres else null
            arreterAttente(); erreurs = 0
            main.post { fileChangee(true) }
            MediaSession.MediaItemsWithStartPosition((if (mel) l.titres.shuffled() else l.titres).map { t -> t.pourLecteur() },
                au.coerceIn(0, l.titres.size - 1), if (ou == C.TIME_UNSET) 0 else ou)
        }

        override fun onAddMediaItems(s: MediaSession, c: MediaSession.ControllerInfo, items: List<MediaItem>): ListenableFuture<List<MediaItem>> = fil.future {
            withContext(Dispatchers.IO) {
                items.mapNotNull { i ->
                    val p = i.mediaId.split("/")
                    if (p[0] != "titre") null
                    else runCatching { Catalogue.liste(p[2], p.drop(3).joinToString("/")).titres.getOrNull(p[1].toInt())?.pourLecteur() }.getOrNull()
                }
            }
        }

        /** Bouton lecture du casque ou de la voiture alors que l'appli était fermée. */
        override fun onPlaybackResumption(s: MediaSession, c: MediaSession.ControllerInfo, pourLire: Boolean):
            ListenableFuture<MediaSession.MediaItemsWithStartPosition> = fil.future {
            val f = file()
            if (f.isNotEmpty()) return@future MediaSession.MediaItemsWithStartPosition(f.map { it.pourLecteur() }, lecteur.currentMediaItemIndex, lecteur.currentPosition)
            val l = withContext(Dispatchers.IO) { Catalogue.liste("likes", "likes").titres.ifEmpty { Fichiers.liste() } }
            if (l.isEmpty()) throw IOException("Rien à reprendre")
            MediaSession.MediaItemsWithStartPosition(l.shuffled().map { it.pourLecteur() }, 0, 0)
        }
    }

    /** Onglets d'Android Auto modifiés dans « Personnaliser ». */
    fun menusChanges() = session.notifyChildrenChanged(Catalogue.RACINE, Reglages.onglets.size, null)

    // ------------------------------------------------------------------ état envoyé à la page
    fun etat(): JSONObject = JSONObject()
        .put("i", if (lecteur.mediaItemCount == 0) -1 else lecteur.currentMediaItemIndex)
        .put("id", courant()?.id).put("joue", lecteur.isPlaying)
        .put("veut", lecteur.playWhenReady && lecteur.playbackState != Player.STATE_ENDED && lecteur.playbackState != Player.STATE_IDLE)
        .put("charge", lecteur.playbackState == Player.STATE_BUFFERING && lecteur.playWhenReady)
        .put("fini", lecteur.playbackState == Player.STATE_ENDED)
        .put("pos", lecteur.currentPosition / 1000.0)
        .put("duree", lecteur.duration.takeIf { it > 0 }?.let { it / 1000.0 } ?: 0)
        .put("repeter", when (lecteur.repeatMode) { Player.REPEAT_MODE_ONE -> "one"; Player.REPEAT_MODE_ALL -> "all"; else -> "off" })

    fun fileJson(): JSONObject {
        val f = file(); val rangs = f.withIndex().associate { (k, t) -> t.id to k }
        return JSONObject().put("q", JSONArray(f.map { it.json })).put("ctx", ctx).put("melange", melange)
            .put("u", origine?.let { o -> JSONArray(o.mapNotNull { rangs[it.id] }) } ?: JSONObject.NULL)
    }
}
