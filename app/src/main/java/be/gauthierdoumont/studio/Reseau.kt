// Studio (Android) — dialogue avec le NAS. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.content.Context
import android.net.Uri
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

class NonConnecte : IOException("Choisis ton profil dans Studio")

object Reseau {
    private lateinit var memoire: File
    private val JSON = "application/json".toMediaType()

    /** La session n'est envoyée qu'au NAS, jamais à un autre site (vérifié à chaque requête, redirections comprises). */
    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS)
        .addNetworkInterceptor { ch ->
            val r = ch.request()
            val nas = Reglages.adresse.toHttpUrlOrNull()
            val cookie = Reglages.cookie
            val chezNous = nas != null && r.url.host == nas.host && r.url.port == nas.port && r.url.scheme == nas.scheme
            ch.proceed(if (chezNous && cookie.isNotEmpty()) r.newBuilder().header("Cookie", cookie).build() else r)
        }.build()
    private val patient = client.newBuilder().readTimeout(120, TimeUnit.SECONDS).build()   // préparation d'un aperçu YouTube

    fun init(c: Context) { memoire = File(c.filesDir, "api").apply { mkdirs() } }

    fun sha(s: String): String = MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
    fun enc(s: String): String = Uri.encode(s)

    /** Lit une page de l'API ; si le NAS est injoignable, rend la dernière copie connue (Android Auto sans réseau). */
    fun lire(chemin: String, garder: Boolean = true): JSONObject {
        val copie = File(memoire, sha("${Reglages.adresse}|${Reglages.profil}|$chemin"))
        try {
            client.newCall(Request.Builder().url(Reglages.adresse + chemin).build()).execute().use { r ->
                if (r.code == 401) throw NonConnecte()
                if (!r.isSuccessful) throw IOException("Erreur ${r.code}")
                val txt = r.body!!.string()
                val j = try { JSONObject(txt) } catch (e: Exception) { throw IOException("Réponse illisible", e) }
                if (garder) runCatching { copie.writeText(txt) }
                return j
            }
        } catch (e: NonConnecte) { throw e
        } catch (e: IOException) {
            if (garder && copie.exists()) runCatching { return JSONObject(copie.readText()) }
            throw e
        }
    }

    fun envoyer(chemin: String, corps: JSONObject = JSONObject(), longtemps: Boolean = false): JSONObject {
        val req = Request.Builder().url(Reglages.adresse + chemin).post(corps.toString().toRequestBody(JSON)).build()
        (if (longtemps) patient else client).newCall(req).execute().use { r ->
            val txt = r.body?.string().orEmpty()
            if (r.code == 401) throw NonConnecte()
            if (!r.isSuccessful) throw IOException(runCatching { JSONObject(txt).texte("detail") }.getOrNull()?.ifEmpty { null } ?: "Erreur ${r.code}")
            return runCatching { JSONObject(txt) }.getOrDefault(JSONObject())
        }
    }

    /** L'adresse mène-t-elle bien à Studio ? */
    fun tester(adresse: String): Boolean =
        client.newCall(Request.Builder().url("$adresse/api/health").build()).execute().use { r ->
            r.isSuccessful && runCatching { JSONObject(r.body!!.string()).optBoolean("ok") }.getOrDefault(false)
        }

    fun oublier() { memoire.listFiles()?.forEach { it.delete() } }
}
