// Studio (Android) — réglages gardés sur le téléphone. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri

object Reglages {
    private lateinit var p: SharedPreferences
    val ONGLETS = linkedMapOf(
        "accueil" to "Accueil", "playlists" to "Playlists", "albums" to "Albums",
        "artistes" to "Artistes", "recents" to "Récents", "telecharges" to "Téléchargés",
    )

    fun init(c: Context) { p = c.getSharedPreferences("studio", Context.MODE_PRIVATE) }

    var adresse: String
        get() = p.getString("adresse", "") ?: ""
        set(v) = p.edit().putString("adresse", v).apply()
    var cookie: String
        get() = p.getString("cookie", "") ?: ""
        set(v) = p.edit().putString("cookie", v).apply()
    var profil: Int
        get() = p.getInt("profil", 0)
        set(v) = p.edit().putInt("profil", v).apply()
    /** Onglets d'Android Auto, dans l'ordre choisi (4 maximum : limite d'Android Auto). */
    var onglets: List<String>
        get() = (p.getString("onglets", null) ?: "accueil,playlists,albums,telecharges").split(",").filter { it in ONGLETS }.take(4)
            .ifEmpty { listOf("playlists") }
        set(v) = p.edit().putString("onglets", v.filter { it in ONGLETS }.take(4).joinToString(",")).apply()
    var autoVoiture: Boolean
        get() = p.getBoolean("autoVoiture", true)
        set(v) = p.edit().putBoolean("autoVoiture", v).apply()
    var enchainer: Boolean
        get() = p.getBoolean("enchainer", true)
        set(v) = p.edit().putBoolean("enchainer", v).apply()
    var normaliser: Boolean
        get() = p.getBoolean("normaliser", true)
        set(v) = p.edit().putBoolean("normaliser", v).apply()
    var volume: Float
        get() = p.getFloat("volume", 1f)
        set(v) = p.edit().putFloat("volume", v.coerceIn(0f, 1f)).apply()
    var couleurFond: Int
        get() = p.getInt("couleurFond", 0xFF1B1714.toInt())
        set(v) = p.edit().putInt("couleurFond", v).apply()
    var position: Long
        get() = p.getLong("position", 0)
        set(v) = p.edit().putLong("position", v).apply()
    var rang: Int
        get() = p.getInt("rang", 0)
        set(v) = p.edit().putInt("rang", v).apply()
    var ecoutesEnAttente: String
        get() = p.getString("ecoutes", "[]") ?: "[]"
        set(v) = p.edit().putString("ecoutes", v).apply()

    /** Adresse tapée → adresse propre, ou null si elle n'est pas acceptable. http est réservé au réseau de la maison. */
    fun nettoyer(saisie: String): String? {
        var s = saisie.trim().trimEnd('/')
        if (s.isEmpty() || s.any { it.isWhitespace() }) return null
        if (!s.contains("://")) s = (if (estLocale(s.substringBefore('/').substringBefore(':'))) "http://" else "https://") + s
        val u = Uri.parse(s)
        val hote = u.host ?: return null
        val schema = u.scheme?.lowercase()
        if (schema != "https" && !(schema == "http" && estLocale(hote))) return null
        if (u.userInfo != null) return null
        return "$schema://${hote.lowercase()}" + (if (u.port > 0) ":${u.port}" else "")
    }

    fun estLocale(h: String): Boolean {
        if (h == "localhost") return true
        val n = h.split(".").map { it.toIntOrNull() ?: return false }
        if (n.size != 4 || n.any { it !in 0..255 }) return false
        return n[0] == 10 || n[0] == 127 || (n[0] == 192 && n[1] == 168) || (n[0] == 172 && n[1] in 16..31) ||
            (n[0] == 100 && n[1] in 64..127)          // 100.64…127 : adresses Tailscale (déjà chiffrées)
    }
}
