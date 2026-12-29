// Studio (Android) — essais automatiques sur un Android virtuel. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.media.browse.MediaBrowser as AncienNavigateur
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.session.MediaBrowser
import androidx.media3.session.SessionToken
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class LecteurTest {
    private val inst = InstrumentationRegistry.getInstrumentation()
    private val app: Context = ApplicationProvider.getApplicationContext()
    private val nas = FauxNas()
    private var nav: MediaBrowser? = null

    private fun <T> ici(f: () -> T): T { var r: Result<T>? = null; inst.runOnMainSync { r = runCatching(f) }; return r!!.getOrThrow() }
    private fun attendre(quoi: String, s: Int = 25, f: () -> Boolean) {
        val fin = System.currentTimeMillis() + s * 1000
        while (System.currentTimeMillis() < fin) { if (ici(f)) return; Thread.sleep(150) }
        throw AssertionError("Toujours pas : $quoi — ${ici { LectureService.actuel?.etat()?.toString() }}")
    }
    private fun ecran(allume: Boolean) = inst.uiAutomation.executeShellCommand("input keyevent " + if (allume) "KEYCODE_WAKEUP" else "KEYCODE_SLEEP").close()

    @Before fun avant() {
        nas.demarrer()
        Reglages.adresse = nas.adresse; Reglages.cookie = "studio=essai"; Reglages.profil = 1
        Reglages.onglets = listOf("accueil", "playlists", "albums", "telecharges"); Reglages.ecoutesEnAttente = "[]"
        Reseau.oublier(); Catalogue.oublier(); Fichiers.liste().forEach { Fichiers.supprimer(it.id) }
        val jeton = SessionToken(app, ComponentName(app, LectureService::class.java))
        nav = ici { MediaBrowser.Builder(app, jeton).buildAsync() }.get(20, TimeUnit.SECONDS)
        ici { LectureService.actuel!!.vider() }
    }
    @After fun apres() { ecran(true); ici { LectureService.actuel?.vider(); nav?.release() }; nas.serveur.shutdown() }

    private fun enfants(id: String) = ici { nav!!.getChildren(id, 0, 100, null) }.get(15, TimeUnit.SECONDS).value!!

    @Test fun menusEtLectureEcranEteint() {
        assertEquals(listOf("Accueil", "Playlists", "Albums", "Téléchargés"), enfants("racine").map { it.mediaMetadata.title.toString() })
        assertEquals(listOf("Titres likés", "Route"), enfants("onglet/playlists").map { it.mediaMetadata.title.toString() })
        val l = enfants("liste/playlist/p1")
        assertEquals(listOf("Lecture aléatoire", "Titre 1", "Titre 2", "Titre 3"), l.map { it.mediaMetadata.title.toString() })

        ici { nav!!.setMediaItem(l[1]); nav!!.prepare(); nav!!.play() }
        attendre("le titre 1 joue") { nav!!.isPlaying && nav!!.mediaMetadata.title == "Titre 1" }
        assertEquals(3, ici { nav!!.mediaItemCount })
        ecran(false)
        attendre("le titre 2 s'enchaîne écran éteint") { nav!!.isPlaying && nav!!.mediaMetadata.title == "Titre 2" }
        attendre("le titre 3 s'enchaîne écran éteint") { nav!!.isPlaying && nav!!.mediaMetadata.title == "Titre 3" }
        attendre("la radio prolonge la file (sans doublon)") { nav!!.isPlaying && nav!!.mediaMetadata.title == "Titre 7" }
        ici { nav!!.seekToPreviousMediaItem() }
        attendre("précédent") { nav!!.mediaMetadata.title == "Titre 3" }
        ici { nav!!.seekToNextMediaItem() }
        attendre("suivant") { nav!!.mediaMetadata.title == "Titre 7" }
        attendre("écoutes comptées") { nas.ecoutes.count { it.optBoolean("submission") } >= 3 }
        assertTrue("requêtes sans session : ${nas.sansCookie}", nas.sansCookie.isEmpty())
    }

    @Test fun ancienneConnexionCommeLaVoiture() {
        val pret = CountDownLatch(1); val recu = CountDownLatch(1); var noms = emptyList<String>()
        lateinit var a: AncienNavigateur
        ici {
            a = AncienNavigateur(app, ComponentName(app, LectureService::class.java), object : AncienNavigateur.ConnectionCallback() {
                override fun onConnected() { pret.countDown() }
            }, null); a.connect()
        }
        assertTrue(pret.await(15, TimeUnit.SECONDS))
        ici { a.subscribe(a.root, object : AncienNavigateur.SubscriptionCallback() {
            override fun onChildrenLoaded(p: String, c: MutableList<AncienNavigateur.MediaItem>) { noms = c.map { it.description.title.toString() }; recu.countDown() }
        }) }
        assertTrue(recu.await(15, TimeUnit.SECONDS))
        assertEquals(listOf("Accueil", "Playlists", "Albums", "Téléchargés"), noms)
        val ctl = ici { android.media.session.MediaController(app, a.sessionToken) }
        ici { ctl.transportControls.playFromMediaId("titre/1/playlist/p1", null) }
        attendre("la voiture lance le titre 2") { LectureService.actuel!!.lecteur.isPlaying && LectureService.actuel!!.courant()?.id == "t2" }
        ici { ctl.transportControls.skipToNext() }
        attendre("bouton suivant de la voiture") { LectureService.actuel!!.courant()?.id == "t3" }
        ici { ctl.transportControls.playFromSearch("titre 2", null) }
        attendre("« Ok Google, joue titre 2 »") { LectureService.actuel!!.lecteur.isPlaying && LectureService.actuel!!.courant()?.id == "t2" }
        ici { ctl.transportControls.playFromSearch("route", null) }
        attendre("« joue route » lance la playlist") { LectureService.actuel!!.lecteur.mediaItemCount == 3 && LectureService.actuel!!.courant()?.id == "t1" }
        ici { a.disconnect() }
    }

    @Test fun telechargeSansReseau() {
        val fini = CountDownLatch(1); var err: String? = "?"
        Fichiers.telecharger(Titre(nas.titre(2))) { _, e -> err = e; fini.countDown() }
        assertTrue(fini.await(15, TimeUnit.SECONDS)); assertNull(err)
        enfants("liste/playlist/p1")
        nas.serveur.shutdown()                                     // plus de NAS du tout
        Catalogue.oublier()
        assertEquals(listOf("Lecture aléatoire", "Titre 2"), enfants("onglet/telecharges").map { it.mediaMetadata.title.toString() })
        assertEquals("menus gardés en mémoire", 4, enfants("liste/playlist/p1").size)
        ici { LectureService.actuel!!.charger(listOf(Titre(nas.titre(1)), Titre(nas.titre(2))), 0, 0, true, null, false, null) }
        attendre("saute au titre téléchargé", 90) { LectureService.actuel!!.lecteur.isPlaying && LectureService.actuel!!.courant()?.id == "t2" }
    }

    @Test fun titreDisparuMelangeEtMinuterie() {
        val s = ici { LectureService.actuel!! }
        val absent = Titre(nas.titre(9).put("id", "absent"))
        ici { s.charger(listOf(absent, Titre(nas.titre(1)), Titre(nas.titre(2)), Titre(nas.titre(3))), 0, 0, true, null, false, null) }
        attendre("titre supprimé du NAS : on passe au suivant") { s.lecteur.isPlaying && s.courant()?.id == "t1" }
        ici { s.melanger(true) }
        assertEquals("t1", ici { s.courant()!!.id }); assertEquals(4, ici { s.file().size })
        ici { s.melanger(false) }
        assertEquals(listOf("absent", "t1", "t2", "t3"), ici { s.file().map { it.id } })
        ici { s.minuterie(null, titre = true) }
        attendre("arrêt à la fin du titre") { !s.lecteur.playWhenReady && !s.finDeTitre }
    }

    @Test fun pochette() {
        app.contentResolver.openInputStream(PochetteProvider.uri("mf-t1")!!)!!.use { assertNotNull(BitmapFactory.decodeStream(it)) }
        assertNull(PochetteProvider.source("https://exemple.com/x.png")); assertNull(PochetteProvider.source("http://i.ytimg.com/x.png"))
        assertNotNull(PochetteProvider.source("https://i.ytimg.com/vi/x/hqdefault.jpg"))
    }

    @Test fun adresses() {
        assertEquals("https://musique.x.ts.net:8443", Reglages.nettoyer(" musique.x.ts.net:8443/ "))
        assertEquals("http://192.168.0.156:8090", Reglages.nettoyer("192.168.0.156:8090"))
        assertNull(Reglages.nettoyer("http://exemple.com")); assertNull(Reglages.nettoyer("")); assertNull(Reglages.nettoyer("https://a@b.com"))
    }

    /** La vraie page de Studio dans l'appli : toucher une playlist, le téléphone joue, la page suit. */
    @Test fun vraiePageStudio() {
        Reglages.cookie = ""; nas.sansCookie.clear()
        ActivityScenario.launch<MainActivity>(Intent(app, MainActivity::class.java)).use { sc ->
            fun js(code: String): String {
                val l = CountDownLatch(1); var r = ""
                sc.onActivity { a -> a.pageWeb!!.evaluateJavascript(code) { r = it; l.countDown() } }
                assertTrue("page muette", l.await(15, TimeUnit.SECONDS)); return r
            }
            fun page(quoi: String, code: String, s: Int = 30) {
                val fin = System.currentTimeMillis() + s * 1000
                while (System.currentTimeMillis() < fin) { if (js(code) == "true") return; Thread.sleep(250) }
                throw AssertionError("Toujours pas : $quoi — " + js("JSON.stringify([location.href, document.title, window.Player && Player.state(), document.body.innerText.slice(0,300)])"))
            }
            page("accueil affiché", "document.documentElement.classList.contains('natif') && !!document.querySelector('#homeBody .quick')")
            assertTrue("session reprise par le lecteur", Reglages.cookie.contains("studio=essai"))
            js("location.hash = '#playlist/p1'")
            page("playlist affichée", "document.querySelectorAll('#pageBody .trk').length === 3")
            photo("playlist")
            js("document.querySelector('#pageBody .play-big').click()")
            attendre("le téléphone joue") { LectureService.actuel!!.lecteur.isPlaying && LectureService.actuel!!.courant()?.id == "t1" }
            page("la page montre pause", "document.querySelector('#pbar [data-pa=toggle]').getAttribute('aria-label') === 'Pause'")
            attendre("titre 2") { LectureService.actuel!!.courant()?.id == "t2" }
            page("la page suit le titre 2", "document.querySelector('#pbarTitle').textContent === 'Titre 2'", 6)
            js("document.querySelector('#pbar [data-pa=toggle]').click()")
            attendre("pause depuis la page") { !LectureService.actuel!!.lecteur.playWhenReady }
            js("Natif.ouvrirPerso()"); Thread.sleep(800); photo("personnaliser")
            js("history.back()"); page("retour ferme Personnaliser", "document.querySelector('#perso').hidden", 6); js("document.querySelector('#pbarOpen').click()"); Thread.sleep(1200); photo("lecteur")
        }
    }

    private fun photo(nom: String) {
        val b = inst.uiAutomation.takeScreenshot() ?: return
        java.io.File(app.getExternalFilesDir(null), "$nom.png").outputStream().use { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 90, it) }
    }
}
