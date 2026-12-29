# Studio pour Android
- Appli native Kotlin + Media3. La page affichée est Studio, servie par le NAS (projet musique-nas) : c'est voulu.
- Ne jamais changer l'applicationId ni la clé de signature (mises à jour impossibles sinon).
- Aucune adresse du NAS, aucun mot de passe, aucune clé dans le dépôt.
- Le web de Studio doit rester identique dans un navigateur : tout ce qui est propre à l'appli passe par `window.Natif`.
- Si player.js, native.js, native.css, app.js ou index.html changent sur le NAS, recopier dans `app/src/androidTest/assets/studio/`.
- Incrémenter `VERSION` à chaque livraison. Mention discrète « Créé par Gauthier Doumont » dans chaque fichier.
