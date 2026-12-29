// Studio (Android) — menus d'Android Auto et recherche vocale. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.os.Bundle
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaConstants
import org.json.JSONObject

/** Une liste de titres et son origine (même forme que « ctx » dans Studio). */
class Liste(val titres: List<Titre>, val ctx: JSONObject)

/** Tout ici lit le réseau : à n'appeler que hors du fil principal. */
@OptIn(UnstableApi::class)
object Catalogue {
    const val RACINE = "racine"
    private const val MAX = 300                       // au-delà, Android Auto devient lent
    private val recentes = object : LinkedHashMap<String, Pair<Long, Liste>>(16, .75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<String, Pair<Long, Liste>>) = size > 8
    }

    private fun style(grille: Boolean) = Bundle().apply {
        putInt(MediaConstants.EXTRAS_KEY_CONTENT_STYLE_BROWSABLE,
            if (grille) MediaConstants.EXTRAS_VALUE_CONTENT_STYLE_GRID_ITEM else MediaConstants.EXTRAS_VALUE_CONTENT_STYLE_LIST_ITEM)
        putInt(MediaConstants.EXTRAS_KEY_CONTENT_STYLE_PLAYABLE,
            if (grille) MediaConstants.EXTRAS_VALUE_CONTENT_STYLE_GRID_ITEM else MediaConstants.EXTRAS_VALUE_CONTENT_STYLE_LIST_ITEM)
    }

    fun racine(): MediaItem = dossier(RACINE, "Studio", extras = style(false))

    private fun n(v: Int, mot: String) = "$v $mot${if (v > 1) "s" else ""}"

    fun enfants(id: String): List<MediaItem> {
        if (id == RACINE) return Reglages.onglets.map { dossier("onglet/$it", Reglages.ONGLETS.getValue(it),
            extras = style(it == "accueil" || it == "albums")) }
        if (Reglages.adresse.isEmpty() || Reglages.cookie.isEmpty())
            return listOf(dossier("aide", "Ouvre Studio sur ton téléphone", "Choisis d'abord ton profil"))
        val p = id.split("/")
        return when (p[0]) {
            "onglet" -> onglet(p.getOrElse(1) { "" })
            "liste" -> {
                val (type, cle) = p[1] to p.drop(2).joinToString("/")
                val l = liste(type, cle)
                if (l.titres.isEmpty()) return emptyList()
                listOf(bouton("melange/$type/$cle", "Lecture aléatoire", n(l.titres.size, "titre"))) + titres(l, type, cle)
            }
            else -> emptyList()
        }
    }

    private fun titres(l: Liste, type: String, cle: String) =
        l.titres.take(MAX).mapIndexed { i, t -> t.pourListe("titre/$i/$type/$cle") }

    private fun onglet(nom: String): List<MediaItem> = when (nom) {
        "accueil" -> {
            val d = Reseau.lire("/api/p/home")
            val pls = d.optJSONArray("playlists").objets()
            buildList {
                add(bouton("melange/likes/likes", "Titres likés", "Lecture aléatoire"))
                pls.filter { it.optBoolean("smart") }.forEach { add(playlist(it)) }
                d.optJSONArray("mixes").objets().forEach { m ->
                    val genre = m.texte("kind")
                    add(bouton("lire/radio/" + if (genre == "artist") "artist/${m.texte("id")}" else genre,
                        m.texte("title"), m.texte("subtitle"), m.texte("coverArt")))
                }
                d.optJSONArray("recent").objets().take(8).forEach { add(album(it)) }
            }
        }
        "playlists" -> {
            val d = Reseau.lire("/api/p/playlists")
            listOf(dossier("liste/likes/likes", "Titres likés")) + d.optJSONArray("playlists").objets().map { playlist(it) }
        }
        "albums" -> Reseau.lire("/api/p/albums?sort=newest&size=200").optJSONArray("albums").objets().map { album(it) }
        "artistes" -> Reseau.lire("/api/p/artists").optJSONArray("artists").objets().take(500)
            .map { dossier("liste/artist/${it.texte("id")}", it.texte("name"), null, it.texte("coverArt")) }
        "recents", "telecharges" -> enfants("liste/$nom/$nom")
        else -> emptyList()
    }

    private fun playlist(p: JSONObject) =
        dossier("liste/playlist/${p.texte("id")}", p.texte("name"), n(p.optInt("songCount"), "titre"), p.texte("coverArt"))
    private fun album(a: JSONObject) =
        dossier("liste/album/${a.texte("id")}", a.texte("name"), a.texte("artist"), a.texte("coverArt"))

    private fun ctx(type: String, cle: String, nom: String) =
        JSONObject().put("type", type).put("id", cle).put("name", nom).put("label", nom)

    /** Les titres d'une playlist, d'un album, d'un artiste, d'une radio… */
    fun liste(type: String, cle: String): Liste {
        val k = "$type/$cle"
        synchronized(recentes) { recentes[k] }?.let { (quand, l) ->
            if (System.currentTimeMillis() - quand < 5 * 60_000 && type != "telecharges") return l
        }
        val e = Reseau.enc(cle)
        val l = when (type) {
            "likes" -> Liste(Reseau.lire("/api/p/likes").optJSONArray("songs").titres(), ctx("likes", "likes", "Titres likés"))
            "playlist" -> Reseau.lire("/api/p/playlist/$e").let { d ->
                Liste(d.optJSONArray("songs").titres(), ctx(type, cle, d.optJSONObject("playlist")?.texte("name") ?: "Playlist")) }
            "album" -> Reseau.lire("/api/p/album/$e").let { d ->
                Liste(d.optJSONArray("songs").titres(), ctx(type, cle, d.optJSONObject("album")?.texte("name") ?: "Album")) }
            "artist" -> Reseau.lire("/api/p/artist/$e").let { d ->
                Liste(d.optJSONArray("songs").titres(), ctx(type, cle, d.optJSONObject("artist")?.texte("name") ?: "Artiste")) }
            "radio" -> {
                val m = cle.substringBefore("/"); val a = Reseau.enc(cle.substringAfter("/", ""))
                val q = when (m) { "song" -> "song=$a"; "artist" -> "artist=$a"; else -> "kind=${Reseau.enc(m)}" }
                Reseau.lire("/api/p/radio?$q").let { d -> Liste(d.optJSONArray("songs").titres(), ctx(type, cle, d.texte("title"))) }
            }
            "recents" -> Liste(Reseau.lire("/api/p/home").optJSONArray("recent_songs").titres(), ctx("recents", "recents", "Écoutés récemment"))
            "telecharges" -> Liste(Fichiers.liste(), ctx("offline", "all", "Téléchargés"))
            "recherche" -> recherche(cle)
            else -> Liste(emptyList(), ctx(type, cle, "Studio"))
        }
        synchronized(recentes) { recentes[k] = System.currentTimeMillis() to l }
        return l
    }

    fun oublier() = synchronized(recentes) { recentes.clear() }

    private fun simple(s: String) = java.text.Normalizer.normalize(s.lowercase(), java.text.Normalizer.Form.NFD)
        .replace(Regex("\\p{M}+"), "").replace(Regex("[^a-z0-9]+"), " ").trim()

    /** « Joue … » : une playlist du même nom d'abord, puis un artiste, un album, et enfin les titres. */
    fun recherche(q: String): Liste {
        val v = simple(q)
        if (v.isEmpty()) return liste("likes", "likes")
        val pls = runCatching { Reseau.lire("/api/p/playlists").optJSONArray("playlists").objets() }.getOrDefault(emptyList())
        pls.firstOrNull { simple(it.texte("name")) == v.removePrefix("playlist ").removePrefix("ma playlist ") }
            ?.let { return liste("playlist", it.texte("id")) }
        val d = try { Reseau.lire("/api/p/search?q=" + Reseau.enc(q), garder = false) }
        catch (e: NonConnecte) { throw e }
        catch (e: java.io.IOException) {                       // sans réseau : on cherche dans les titres du téléphone
            val mots = v.split(" ")
            return Liste(Fichiers.liste().filter { t -> val x = simple("${t.titre} ${t.artiste} ${t.album}"); mots.all { it in x } },
                ctx("search", q, "Recherche : $q"))
        }
        d.optJSONArray("artists").objets().firstOrNull { simple(it.texte("name")) == v }?.let { return liste("artist", it.texte("id")) }
        d.optJSONArray("albums").objets().firstOrNull { simple(it.texte("name")) == v }?.let { return liste("album", it.texte("id")) }
        return Liste(d.optJSONArray("songs").titres(), ctx("search", q, "Recherche : $q"))
    }

    fun resultats(q: String): List<MediaItem> {
        val l = liste("recherche", q)
        return titres(l, "recherche", q)
    }
}
