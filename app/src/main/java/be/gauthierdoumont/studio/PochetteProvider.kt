// Studio (Android) — pochettes pour Android Auto et l'écran verrouillé. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import okhttp3.Request
import java.io.File
import java.io.FileNotFoundException

/** Android Auto ne peut pas se connecter au NAS : il demande l'image ici, et l'appli va la chercher (puis la garde). */
class PochetteProvider : ContentProvider() {
    companion object {
        const val AUTORITE = BuildConfig.APPLICATION_ID + ".pochettes"
        private val SITES = listOf("ytimg.com", "googleusercontent.com", "ggpht.com")
        private const val MAX = 150L * 1024 * 1024

        fun uri(id: String): Uri? = if (id.isEmpty()) null
            else Uri.Builder().scheme("content").authority(AUTORITE).appendPath("p").appendPath(id).build()

        /** Adresse réelle de l'image ; null si elle vient d'un site inconnu. */
        fun source(id: String): String? {
            if (!id.contains("://")) return "${Reglages.adresse}/api/cover?id=${Reseau.enc(id)}&size=600"
            val u = Uri.parse(id)
            val h = u.host?.lowercase() ?: return null
            return id.takeIf { u.scheme == "https" && SITES.any { s -> h == s || h.endsWith(".$s") } }
        }
    }

    override fun onCreate() = true
    override fun getType(uri: Uri) = "image/jpeg"

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
        if (mode != "r" || uri.pathSegments.size != 2 || uri.pathSegments[0] != "p") throw FileNotFoundException()
        val id = uri.pathSegments[1]
        val rep = File(context!!.cacheDir, "pochettes").apply { mkdirs() }
        val f = File(rep, Reseau.sha(id))
        if (f.length() == 0L) {
            val src = source(id) ?: throw FileNotFoundException()
            val part = File.createTempFile("pochette", ".part", rep)
            try {
                Reseau.client.newCall(Request.Builder().url(src).build()).execute().use { r ->
                    if (!r.isSuccessful || r.body?.contentType()?.type != "image") throw FileNotFoundException()
                    part.outputStream().use { r.body!!.byteStream().copyTo(it) }
                }
                if (!part.renameTo(f)) throw FileNotFoundException()
                menage(rep)
            } catch (e: Exception) {
                part.delete()
                throw FileNotFoundException(e.message)
            }
        }
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY)
    }

    private fun menage(rep: File) {
        val fs = rep.listFiles() ?: return
        var total = fs.sumOf { it.length() }
        if (total < MAX) return
        for (f in fs.sortedBy { it.lastModified() }) { if (total < MAX / 2) break; total -= f.length(); f.delete() }
    }

    override fun query(u: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?): Cursor? = null
    override fun insert(u: Uri, v: ContentValues?): Uri? = null
    override fun delete(u: Uri, s: String?, a: Array<String>?) = 0
    override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<String>?) = 0
}
