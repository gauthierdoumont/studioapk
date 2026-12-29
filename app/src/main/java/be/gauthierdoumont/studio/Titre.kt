// Studio (Android) — un titre, exactement comme Studio l'envoie. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import org.json.JSONArray
import org.json.JSONObject

class Titre(val json: JSONObject) {
    val id: String = json.optString("id")
    val titre: String get() = json.optString("title", "Sans titre")
    val artiste: String get() = json.texte("artist")
    val album: String get() = json.texte("album")
    val duree: Int get() = json.optInt("duration")
    val pochette: String get() = json.texte("coverArt")
    val taille: Long get() = json.optLong("size", 0)
    val apercu: String? get() = json.texte("yt").ifEmpty { null }   // recommandation pas encore dans la bibliothèque
    val gain: Double? get() = if (json.isNull("rg")) null else json.optDouble("rg").takeIf { !it.isNaN() }
    var aime: Boolean
        get() = json.optBoolean("starred")
        set(v) { json.put("starred", v) }

    /** Adresse interne : résolue au dernier moment (fichier du téléphone, sinon NAS). */
    val adresse: Uri
        get() = Uri.Builder().scheme("studio").authority(if (apercu != null) "apercu" else "titre")
            .appendPath(apercu ?: id).appendQueryParameter("v", taille.toString()).build()

    fun meta(sousTitre: String? = null): MediaMetadata = MediaMetadata.Builder()
        .setTitle(titre).setDisplayTitle(titre)
        .setArtist(artiste).setSubtitle(sousTitre ?: artiste).setAlbumTitle(album)
        .setArtworkUri(PochetteProvider.uri(pochette))
        .setIsPlayable(true).setIsBrowsable(false)
        .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
        .apply { if (duree > 0) setDurationMs(duree * 1000L) }
        .build()

    fun pourLecteur(): MediaItem = MediaItem.Builder().setMediaId(id).setUri(adresse).setTag(this).setMediaMetadata(meta()).build()

    fun pourListe(mediaId: String): MediaItem = MediaItem.Builder().setMediaId(mediaId).setMediaMetadata(meta()).build()
}

/** optString renvoie le texte « null » pour une valeur nulle : on veut une chaîne vide. */
fun JSONObject.texte(cle: String): String = if (isNull(cle)) "" else optString(cle)
fun JSONArray?.objets(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
fun JSONArray?.titres(): List<Titre> = objets().map { Titre(it) }.filter { it.id.isNotEmpty() }
val MediaItem.titre: Titre? get() = localConfiguration?.tag as? Titre

fun dossier(id: String, nom: String, sous: String? = null, pochette: String? = null, extras: Bundle? = null): MediaItem =
    MediaItem.Builder().setMediaId(id).setMediaMetadata(
        MediaMetadata.Builder().setTitle(nom).setDisplayTitle(nom).setSubtitle(sous).setArtist(sous)
            .setIsBrowsable(true).setIsPlayable(false).setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_MIXED)
            .apply { if (!pochette.isNullOrEmpty()) setArtworkUri(PochetteProvider.uri(pochette)); if (extras != null) setExtras(extras) }
            .build()).build()

fun bouton(id: String, nom: String, sous: String? = null, pochette: String? = null): MediaItem =
    MediaItem.Builder().setMediaId(id).setMediaMetadata(
        MediaMetadata.Builder().setTitle(nom).setDisplayTitle(nom).setSubtitle(sous).setArtist(sous)
            .setIsBrowsable(false).setIsPlayable(true).setMediaType(MediaMetadata.MEDIA_TYPE_PLAYLIST)
            .apply { if (!pochette.isNullOrEmpty()) setArtworkUri(PochetteProvider.uri(pochette)) }
            .build()).build()
