// Studio (Android) — titres téléchargés sur le téléphone. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.content.Context
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors

object Fichiers {
    private lateinit var dossier: File
    private val equipe = Executors.newFixedThreadPool(2)

    fun init(c: Context) {
        dossier = File(c.filesDir, "titres").apply { mkdirs() }
        dossier.listFiles { f -> f.name.endsWith(".part") }?.forEach { it.delete() }   // téléchargements interrompus
    }

    private fun audio(id: String) = File(dossier, Reseau.sha(id) + ".audio")
    private fun fiche(id: String) = File(dossier, Reseau.sha(id) + ".json")

    fun chercher(id: String): File? = audio(id).takeIf { it.length() > 0 }

    fun liste(): List<Titre> = (dossier.listFiles { f -> f.name.endsWith(".json") } ?: emptyArray())
        .sortedByDescending { it.lastModified() }
        .mapNotNull { f -> runCatching { Titre(JSONObject(f.readText())) }.getOrNull() }
        .filter { chercher(it.id) != null }

    fun telecharger(t: Titre, fini: (taille: Long, erreur: String?) -> Unit) {
        equipe.execute {
            val part = File(dossier, Reseau.sha(t.id) + ".part")
            try {
                val url = "${Reglages.adresse}/api/p/stream/${Reseau.enc(t.id)}"
                Reseau.client.newCall(Request.Builder().url(url).build()).execute().use { r ->
                    if (!r.isSuccessful) throw IOException("Erreur ${r.code}")
                    val corps = r.body!!
                    if (corps.contentType()?.type != "audio") throw IOException("Ce n'est pas un fichier audio")
                    part.outputStream().use { corps.byteStream().copyTo(it, 64 * 1024) }
                    val attendu = corps.contentLength()
                    if (attendu > 0 && part.length() != attendu) throw IOException("Téléchargement incomplet")
                }
                val but = audio(t.id)
                but.delete()
                if (!part.renameTo(but)) throw IOException("Enregistrement impossible")
                fiche(t.id).writeText(t.json.toString())
                fini(but.length(), null)
            } catch (e: Exception) {
                part.delete()
                fini(0, e.message ?: "Échec")
            }
        }
    }

    fun supprimer(id: String) { audio(id).delete(); fiche(id).delete() }
}
