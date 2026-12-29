// Studio (Android) — faux NAS pour les essais automatiques. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import androidx.test.platform.app.InstrumentationRegistry
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okio.Buffer
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.math.PI
import kotlin.math.sin

class FauxNas {
    val serveur = MockWebServer()
    val ecoutes = CopyOnWriteArrayList<JSONObject>()
    val aimes = CopyOnWriteArrayList<JSONObject>()
    val sansCookie = CopyOnWriteArrayList<String>()
    val adresse: String get() = "http://127.0.0.1:${serveur.port}"

    fun titre(n: Int, secondes: Int = 4) = JSONObject().put("id", "t$n").put("title", "Titre $n").put("artist", "Artiste $n").put("artistId", "a$n")
        .put("album", "Album").put("albumId", "al1").put("duration", secondes).put("coverArt", "mf-t$n").put("starred", false).put("plays", 0)
        .put("rg", -6.0).put("size", 1000 + n)
    private fun titres(vararg n: Int) = JSONArray(n.map { titre(it) })

    private fun son(n: Int, secondes: Int = 4): ByteArray {
        val hz = 8000; val c = hz * secondes
        val b = ByteBuffer.allocate(44 + c * 2).order(ByteOrder.LITTLE_ENDIAN)
        b.put("RIFF".toByteArray()).putInt(36 + c * 2).put("WAVEfmt ".toByteArray()).putInt(16).putShort(1).putShort(1)
            .putInt(hz).putInt(hz * 2).putShort(2).putShort(16).put("data".toByteArray()).putInt(c * 2)
        for (i in 0 until c) b.putShort((sin(2 * PI * (300 + 60 * n) * i / hz) * 6000).toInt().toShort())
        return b.array()
    }
    private val image: ByteArray = java.io.ByteArrayOutputStream().also { o ->
        android.graphics.Bitmap.createBitmap(300, 300, android.graphics.Bitmap.Config.ARGB_8888).apply { eraseColor(0xFF8A4B2A.toInt()) }
            .compress(android.graphics.Bitmap.CompressFormat.PNG, 100, o)
    }.toByteArray()
    private fun json(j: JSONObject) = MockResponse().setHeader("Content-Type", "application/json").setBody(j.toString())
    private fun octets(b: ByteArray, type: String) = MockResponse().setHeader("Content-Type", type).setBody(Buffer().write(b))

    fun demarrer() {
        val pl = JSONObject().put("id", "p1").put("name", "Route").put("songCount", 3).put("coverArt", "pl-p1").put("smart", false).put("editable", true)
        serveur.dispatcher = object : Dispatcher() {
            override fun dispatch(r: RecordedRequest): MockResponse {
                val u = r.requestUrl!!; val p = u.encodedPath
                if (p == "/api/health") return json(JSONObject().put("ok", true))
                if (!p.startsWith("/api/")) return statique(if (p == "/") "index.html" else p.removePrefix("/static/").removePrefix("/"))
                if (r.getHeader("Cookie")?.contains("studio=essai") != true) sansCookie += p
                val profil = JSONObject().put("id", 1).put("name", "Gauthier").put("initial", "G").put("color", "#FFB547").put("is_admin", false).put("slot", 1)
                return when {
                    p == "/api/me" -> json(JSONObject().put("profile", profil)).setHeader("Set-Cookie", "studio=essai; Path=/; HttpOnly")
                    p == "/api/p/home" -> json(JSONObject().put("playlists", JSONArray().put(pl)).put("mixes", JSONArray()
                        .put(JSONObject().put("kind", "random").put("title", "Au hasard").put("subtitle", "50 titres"))).put("recent", JSONArray())
                        .put("newest", JSONArray()).put("frequent", JSONArray()).put("top_artists", JSONArray()).put("recent_songs", titres(1)).put("count", 3))
                    p == "/api/p/playlists" -> json(JSONObject().put("playlists", JSONArray().put(pl)).put("hidden", JSONArray()))
                    p == "/api/p/playlist/p1" -> json(JSONObject().put("playlist", pl).put("songs", titres(1, 2, 3)))
                    p == "/api/p/likes" -> json(JSONObject().put("songs", titres(2, 3)))
                    p == "/api/p/radio" -> json(JSONObject().put("title", "Radio").put("songs", titres(3, 7, 8)))
                    p == "/api/p/search" -> json(JSONObject().put("songs", titres(2)).put("albums", JSONArray()).put("artists", JSONArray()))
                    p == "/api/p/scrobble" -> { ecoutes += JSONObject(r.body.readUtf8()); json(JSONObject().put("ok", true)) }
                    p == "/api/p/star" -> { aimes += JSONObject(r.body.readUtf8()); json(JSONObject().put("ok", true)) }
                    p == "/api/p/stream/absent" -> MockResponse().setResponseCode(404)
                    p.startsWith("/api/p/stream/t") -> octets(son(p.removePrefix("/api/p/stream/t").toInt()), "audio/wav")
                    p == "/api/cover" -> octets(image, "image/png")
                    else -> json(JSONObject())
                }
            }
        }
        serveur.start()
    }

    private fun statique(nom: String): MockResponse {
        val type = when (nom.substringAfterLast('.')) { "html" -> "text/html"; "js" -> "application/javascript"; "css" -> "text/css"; "svg" -> "image/svg+xml"; "woff2" -> "font/woff2"; else -> "application/octet-stream" }
        return try {
            octets(InstrumentationRegistry.getInstrumentation().context.assets.open("studio/$nom").use { it.readBytes() }, type)
        } catch (_: Exception) { MockResponse().setResponseCode(404) }
    }
}
