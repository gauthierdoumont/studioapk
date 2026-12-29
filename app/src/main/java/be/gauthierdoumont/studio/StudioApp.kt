// Studio (Android) — point de départ de l'appli. Créé par Gauthier Doumont
package be.gauthierdoumont.studio

import android.app.Application

class StudioApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Reglages.init(this)
        Reseau.init(this)
        Fichiers.init(this)
    }
}
