// Studio (Android) — l'écran : Studio tel quel, relié au lecteur du téléphone. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import org.json.JSONArray
import org.json.JSONObject
import kotlin.concurrent.thread

class MainActivity : ComponentActivity(), Ecouteur {
    private lateinit var cadre: FrameLayout
    private var web: WebView? = null
    internal val pageWeb: WebView? get() = web            // pour les essais automatiques
    private var page: JavaScriptReplyProxy? = null
    private var controleur: ListenableFuture<MediaController>? = null
    private val main = Handler(Looper.getMainLooper())
    private var choixFichiers: ValueCallback<Array<Uri>>? = null
    private var visible = false
    private var dernierOrdre = 0                 // numéro du dernier ordre reçu de la page
    private var connue = false                   // la page a-t-elle reconnu l'appli (Studio v26 ou plus récent) ?

    private val fichiers = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        choixFichiers?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data)
            ?: r.data?.clipData?.let { c -> Array(c.itemCount) { c.getItemAt(it).uri } })
        choixFichiers = null
    }

    override fun onCreate(etat: Bundle?) {
        super.onCreate(etat)
        enableEdgeToEdge()
        cadre = FrameLayout(this)
        setContentView(cadre)
        ViewCompat.setOnApplyWindowInsetsListener(cadre) { v, i ->
            val b = i.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        colorer(Reglages.couleurFond)
        onBackPressedDispatcher.addCallback(this) {
            val w = web
            if (w != null && w.canGoBack()) w.goBack() else moveTaskToBack(true)     // la musique continue
        }
        // Lien permanent avec le lecteur tant que l'écran existe
        controleur = MediaController.Builder(this, SessionToken(this, ComponentName(this, LectureService::class.java))).buildAsync().also {
            it.addListener({ LectureService.actuel?.ecouteur = this; envoyerFile(); surEtat() }, MoreExecutors.directExecutor())
        }
        if (Reglages.adresse.isEmpty()) ecranAdresse(null) else ouvrir(lienPartage(intent))
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        setIntent(i)
        lienPartage(i)?.let { if (Reglages.adresse.isNotEmpty()) { if (web == null) ouvrir(it) else web?.loadUrl(it) } }
    }

    override fun onStart() { super.onStart(); visible = true; surEtat() }
    override fun onStop() { visible = false; super.onStop() }          // volontairement pas de webView.onPause() ici

    override fun onDestroy() {
        LectureService.actuel?.let { if (it.ecouteur === this) it.ecouteur = null }
        controleur?.let { MediaController.releaseFuture(it) }
        main.removeCallbacksAndMessages(null)
        web?.destroy(); web = null
        super.onDestroy()
    }

    /** YouTube → Partager → Studio : ouvre la page « Ajouter » avec le lien. */
    private fun lienPartage(i: Intent?): String? {
        if (i?.action != Intent.ACTION_SEND) return null
        val t = i.getStringExtra(Intent.EXTRA_TEXT)?.take(2000) ?: return null
        i.action = null
        return "${Reglages.adresse}/share?text=${Uri.encode(t)}"
    }

    // ------------------------------------------------------------------ la page Studio
    @SuppressLint("SetJavaScriptEnabled")
    private fun ouvrir(url: String? = null) {
        web?.let { cadre.removeView(it); it.destroy() }
        cadre.removeAllViews()
        connue = false; page = null
        val w = WebView(this)
        web = w
        w.setBackgroundColor(Reglages.couleurFond)
        w.overScrollMode = View.OVER_SCROLL_NEVER
        w.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportZoom(false)
            userAgentString = "$userAgentString StudioApp/${BuildConfig.VERSION_NAME}"
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        CookieManager.getInstance().setAcceptCookie(true)
        // Le pont n'existe que pour l'adresse du NAS : aucun autre site ne peut commander le lecteur
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(w, "StudioNatif", setOf(Reglages.adresse)) { _, msg, _, cadrePrincipal, reponse ->
                if (!cadrePrincipal) return@addWebMessageListener
                page = reponse
                runCatching { recevoir(JSONObject(msg.data ?: return@addWebMessageListener)) }
            }
        } else Toast.makeText(this, "Mets à jour « Android System WebView » dans le Play Store", Toast.LENGTH_LONG).show()
        w.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                val u = r.url
                val nas = Uri.parse(Reglages.adresse)
                if (u.scheme == nas.scheme && u.authority == nas.authority) return false
                if (u.scheme in listOf("http", "https", "mailto")) try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: ActivityNotFoundException) {}
                return true
            }
            override fun onPageFinished(v: WebView, url: String) {
                garderSession()
                main.postDelayed({
                    if (web === v && !connue && url.startsWith(Reglages.adresse))
                        Toast.makeText(this@MainActivity, "Mets à jour Studio sur le NAS (version 26 ou plus) pour activer le lecteur de l'appli", Toast.LENGTH_LONG).show()
                }, 8000)
            }
            override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) { if (r.isForMainFrame) ecranPanne() }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { if (web === v) ouvrir(); return true }
        }
        w.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                choixFichiers?.onReceiveValue(null)
                choixFichiers = cb
                val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                return try { fichiers.launch(i); true } catch (_: ActivityNotFoundException) { choixFichiers = null; false }
            }
        }
        cadre.addView(w, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        w.loadUrl(url ?: (Reglages.adresse + "/"))
    }

    /** La session ouverte avec ton PIN sert aussi au lecteur et à Android Auto. */
    private fun garderSession() {
        val c = CookieManager.getInstance().getCookie(Reglages.adresse).orEmpty()
        if (c != Reglages.cookie) { Reglages.cookie = c; Catalogue.oublier() }
        CookieManager.getInstance().flush()
    }

    // ------------------------------------------------------------------ messages page → lecteur
    private fun recevoir(m: JSONObject) {
        connue = true
        if (m.has("n")) dernierOrdre = m.optInt("n")
        val s = LectureService.actuel
        when (m.optString("t")) {
            "bonjour" -> { garderSession(); envoyer(JSONObject().put("t", "bonjour").put("version", BuildConfig.VERSION_NAME).put("reglages", reglages())
                .put("fichiers", JSONArray(Fichiers.liste().map { it.id }))) }
            "profil" -> {
                garderSession()
                val id = m.optInt("id")
                if (Reglages.profil != id) { Reglages.profil = id; Reseau.oublier(); Catalogue.oublier(); s?.vider() }
                envoyerFile(); surEtat()
            }
            "charger" -> s?.charger(m.optJSONArray("q").titres(), m.optInt("i"), sec(m, "a"), m.optBoolean("jouer"), m.optJSONObject("ctx"), m.optBoolean("melange"), origine(m))
            "file" -> s?.modifier(m.optJSONArray("q").titres(), m.optInt("i"), m.optJSONObject("ctx"), m.optBoolean("melange"), origine(m))
            "aller" -> s?.allerA(m.optInt("i"), sec(m, "a"), m.optBoolean("jouer"))
            "lire" -> s?.lecteur?.run { if (playbackState == androidx.media3.common.Player.STATE_IDLE) prepare(); play() }
            "pause" -> s?.lecteur?.pause()
            "suivant" -> s?.suivantAuto()
            "position" -> s?.lecteur?.seekTo(sec(m, "a"))
            "arreter" -> { s?.vider(); Reglages.cookie = "" }
            "modes" -> {
                Reglages.volume = m.optDouble("volume", 1.0).toFloat(); Reglages.normaliser = m.optBoolean("normaliser", true)
                Reglages.enchainer = m.optBoolean("enchainer", true)
                s?.lecteur?.repeatMode = when (m.optString("repeter")) {
                    "one" -> androidx.media3.common.Player.REPEAT_MODE_ONE; "all" -> androidx.media3.common.Player.REPEAT_MODE_ALL
                    else -> androidx.media3.common.Player.REPEAT_MODE_OFF }
                s?.gain()
            }
            "dodo" -> { s?.minuterie(m.optInt("min").takeIf { it > 0 }, m.optBoolean("titre")) }
            "aime" -> { s?.aimer(m.optString("id"), m.optBoolean("oui")); Catalogue.oublier() }
            "telecharger" -> m.optJSONObject("titre")?.let { Titre(it) }?.takeIf { it.id.isNotEmpty() }?.let { t ->
                Fichiers.telecharger(t) { taille, err -> main.post {
                    Catalogue.oublier(); envoyer(JSONObject().put("t", "telecharge").put("id", t.id).put("taille", taille).put("erreur", err ?: JSONObject.NULL)) } } }
            "supprimer" -> { Fichiers.supprimer(m.optString("id")); Catalogue.oublier() }
            "reglages" -> {
                m.optJSONArray("onglets")?.let { a -> Reglages.onglets = (0 until a.length()).map { a.optString(it) }; s?.menusChanges() }
                if (m.has("autoVoiture")) Reglages.autoVoiture = m.optBoolean("autoVoiture")
                m.optString("fond").takeIf { it.isNotEmpty() }?.let { c -> runCatching { Color.parseColor(c) }.getOrNull()?.let { Reglages.couleurFond = it; colorer(it) } }
                envoyer(JSONObject().put("t", "reglages").put("reglages", reglages()))
            }
            "batterie" -> batterie()
            "adresse" -> ecranAdresse(null)
        }
    }
    private fun sec(m: JSONObject, k: String) = (m.optDouble(k, 0.0).takeIf { it.isFinite() && it > 0 } ?: 0.0).times(1000).toLong()
    private fun origine(m: JSONObject): List<Titre>? {
        val u = m.optJSONArray("u") ?: return null
        val q = m.optJSONArray("q").titres()
        return (0 until u.length()).mapNotNull { q.getOrNull(u.optInt(it, -1)) }
    }
    private fun reglages() = JSONObject()
        .put("onglets", JSONArray(Reglages.onglets))
        .put("possibles", JSONArray(Reglages.ONGLETS.map { (k, v) -> JSONObject().put("id", k).put("nom", v) }))
        .put("autoVoiture", Reglages.autoVoiture).put("adresse", Reglages.adresse)
        .put("batterie", getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName))

    @SuppressLint("BatteryLife")
    private fun batterie() {
        val pm = getSystemService(PowerManager::class.java)
        val i = if (!pm.isIgnoringBatteryOptimizations(packageName))
            Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))
        else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
        try { startActivity(i) } catch (_: Exception) {}
    }

    // ------------------------------------------------------------------ messages lecteur → page
    private fun envoyer(j: JSONObject) { runCatching { page?.postMessage(j.toString()) } }
    override fun surEtat() {
        val s = LectureService.actuel ?: return
        if (visible) envoyer(s.etat().put("t", "etat").put("n", dernierOrdre))
    }
    override fun surFile() = envoyerFile()
    private fun envoyerFile() {
        val s = LectureService.actuel ?: return
        envoyer(JSONObject().put("t", "file").put("n", dernierOrdre).put("file", s.fileJson()).put("etat", s.etat())
            .put("dodo", s.dodo).put("finDeTitre", s.finDeTitre))
    }
    override fun surMinuterie(finie: Boolean) = envoyer(JSONObject().put("t", "dodo"))
    override fun surMessage(texte: String, erreur: Boolean) = envoyer(JSONObject().put("t", "message").put("texte", texte).put("erreur", erreur))

    // ------------------------------------------------------------------ écrans de l'appli (adresse, panne)
    private fun colorer(c: Int) {
        cadre.setBackgroundColor(c); window.decorView.setBackgroundColor(c)
        val clair = androidx.core.graphics.ColorUtils.calculateLuminance(c) > 0.5
        WindowCompat.getInsetsController(window, cadre).apply { isAppearanceLightStatusBars = clair; isAppearanceLightNavigationBars = clair }
    }
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun fondArrondi(couleur: Int, trait: Int? = null) = GradientDrawable().apply {
        setColor(couleur); cornerRadius = dp(10).toFloat(); if (trait != null) setStroke(dp(1), trait) }

    private fun panneau(titre: String, texte: String): LinearLayout {
        web?.let { cadre.removeView(it); it.destroy() }; web = null; page = null
        cadre.removeAllViews(); colorer(getColor(R.color.fond))
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(24), dp(56), dp(24), dp(24)) }
        col.addView(ImageView(this).apply { setImageResource(R.drawable.ic_disque) }, LinearLayout.LayoutParams(dp(120), dp(120)).apply { gravity = Gravity.CENTER_HORIZONTAL })
        fun txt(s: String, taille: Float, c: Int) = TextView(this).apply { text = s; textSize = taille; setTextColor(getColor(c)); gravity = Gravity.CENTER }
        col.addView(txt(titre, 24f, R.color.texte))
        col.addView(txt(texte, 16f, R.color.texte_doux).apply { setPadding(0, dp(10), 0, dp(22)) })
        cadre.addView(ScrollView(this).apply { addView(LinearLayout(context).apply {
            gravity = Gravity.CENTER_HORIZONTAL; addView(col, LinearLayout.LayoutParams(minOf(resources.displayMetrics.widthPixels, dp(480)), WRAP_CONTENT)) },
            FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)) }, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        return col
    }
    private fun gros(texte: String, plein: Boolean, action: (Button) -> Unit) = Button(this).apply {
        text = texte; isAllCaps = false; textSize = 16f; minHeight = dp(52); stateListAnimator = null
        setTextColor(getColor(if (plein) R.color.fond else R.color.texte))
        background = if (plein) fondArrondi(getColor(R.color.accent)) else fondArrondi(getColor(R.color.surface), getColor(R.color.texte_doux))
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(12) }
        setOnClickListener { action(this) }
    }

    private fun ecranAdresse(erreur: String?) {
        val col = panneau("Adresse de ton Studio", "Celle que tu ouvres dans Chrome, par exemple\nhttps://musique.….ts.net:8443\n(Tailscale doit être allumé)")
        val champ = EditText(this).apply {
            setText(Reglages.adresse); hint = "https://…"; textSize = 16f; setSingleLine()
            inputType = EditorInfo.TYPE_CLASS_TEXT or EditorInfo.TYPE_TEXT_VARIATION_URI
            imeOptions = EditorInfo.IME_ACTION_GO
            setTextColor(getColor(R.color.texte)); setHintTextColor(getColor(R.color.texte_doux))
            background = fondArrondi(getColor(R.color.surface), getColor(R.color.accent)); setPadding(dp(14), dp(14), dp(14), dp(14))
        }
        col.addView(champ, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        val etat = TextView(this).apply { textSize = 15f; setTextColor(getColor(R.color.accent)); setPadding(0, dp(12), 0, 0); text = erreur.orEmpty()
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
        val aller = gros("Se connecter", true) { b ->
            val a = Reglages.nettoyer(champ.text.toString())
            if (a == null) { etat.text = "Adresse incorrecte : elle doit commencer par https:// (ou être l'adresse 192.168… de la maison)"; return@gros }
            b.isEnabled = false; etat.text = "Connexion…"
            thread {
                val r = runCatching { Reseau.tester(a) }
                runOnUiThread {
                    b.isEnabled = true
                    if (isDestroyed) return@runOnUiThread
                    when {
                        r.getOrDefault(false) -> { if (a != Reglages.adresse) { Reglages.adresse = a; Reglages.cookie = ""; Reseau.oublier(); Catalogue.oublier() }; ouvrir() }
                        r.isSuccess -> etat.text = "Il y a bien un site ici, mais ce n'est pas Studio. As-tu oublié « :8443 » ?"
                        else -> etat.text = "Pas de réponse. Vérifie que Tailscale est allumé et que le NAS fonctionne."
                    }
                }
            }
        }
        champ.setOnEditorActionListener { _, _, _ -> aller.performClick(); true }
        col.addView(aller); col.addView(etat)
        if (Reglages.adresse.isNotEmpty()) col.addView(gros("Retour", false) { ouvrir() })
        col.addView(TextView(this).apply { text = "Studio ${BuildConfig.VERSION_NAME} · Créé par Gauthier Doumont"; textSize = 12f
            setTextColor(getColor(R.color.texte_doux)); gravity = Gravity.CENTER; setPadding(0, dp(28), 0, 0) })
    }

    private fun ecranPanne() {
        val col = panneau("NAS injoignable", "Vérifie que Tailscale est allumé et que le NAS fonctionne.")
        col.addView(gros("Réessayer", true) { ouvrir() })
        if (Fichiers.liste().isNotEmpty()) col.addView(gros("Écouter mes titres téléchargés", false) {
            val l = Fichiers.liste().shuffled()
            LectureService.actuel?.charger(l, 0, 0, true, JSONObject().put("type", "offline").put("id", "all").put("name", "Téléchargés").put("label", "Téléchargés"), false, null)
        })
        col.addView(gros("Changer l'adresse", false) { ecranAdresse(null) })
    }
}
