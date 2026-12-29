# Studio pour Android

Ta musique du NAS dans une vraie appli : lecture écran éteint, Android Auto, titres téléchargés, style au choix.
La version web de Studio reste en place, avec les mêmes musiques et playlists.

**Il faut Studio v26 ou plus récent sur le NAS.**

## 1. Signature (une seule fois)
Dans ce dépôt : **Settings → Secrets and variables → Actions → New repository secret**. Ajoute ces 4 secrets :

| Nom | Valeur |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | le long texte de ta clé |
| `ANDROID_KEYSTORE_PASSWORD` | le mot de passe |
| `ANDROID_KEY_ALIAS` | l'alias (`gauthier`) |
| `ANDROID_KEY_PASSWORD` | le même mot de passe |

Puis **Actions → Construire l'appli → Run workflow**. L'APK arrive dans **Releases** environ 15 min plus tard.

## 2. Installer avec Obtainium
Obtainium → **Ajouter une appli** → adresse de ce dépôt → **Installer**.
Si le dépôt est privé, Obtainium a besoin d'un jeton GitHub (Obtainium → Paramètres → GitHub).

## 3. Premier lancement
1. Allume Tailscale.
2. Tape l'adresse de Studio (celle ouverte dans Chrome, avec `:8443`).
3. Choisis ton profil et tape ton code.
4. Bouton de réglages en haut → **Ne jamais couper la musique (batterie)** → Autoriser.

## 4. Android Auto
1. Paramètres du téléphone → cherche **Android Auto** → touche 10 fois **Version**.
2. ⋮ → **Paramètres pour les développeurs** → coche **Sources inconnues**.
3. Android Auto → **Personnaliser le lanceur** → coche **Studio**.
4. Android Auto → active le **démarrage automatique de la musique**.
5. Sans fil : Tailscale → ton avatar → **App split tunneling** → exclus **Android Auto** (pas Studio).

## Pour développer
- `app/` : appli Kotlin (Media3). `LectureService.kt` = lecteur, `Catalogue.kt` = menus de la voiture, `MainActivity.kt` = page Studio.
- La page et l'écran « Personnaliser » viennent du NAS (`native.js`, `native.css`).
- Nouvelle version : augmenter `VERSION`, puis pousser sur `main`.

*Créé par Gauthier Doumont*
