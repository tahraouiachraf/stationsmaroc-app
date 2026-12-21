# Phase 02 — Sécurité et authentification

**État :** corrections de code appliquées; validation finale partielle.  
**Avancement estimé : 85 %** (implémentation terminée sur les points contrôlables localement; les validations de build, d’appareil et de backend restent nécessaires).

## Anomalies traitées

- **S-01 — Permissions Android :** `RECORD_AUDIO` et `SYSTEM_ALERT_WINDOW` sont bloquées via `android.blockedPermissions` dans la configuration source Expo; elles ne figurent pas dans le manifeste principal local. La caméra et la galerie sont réellement utilisées; les permissions ajoutées par Image Picker sont donc conservées. Les permissions de stockage historiques du manifeste natif généré restent bornées (lecture jusqu’à API 32, écriture jusqu’à API 28). Le manifeste Release fusionné reste à vérifier.
- **S-02 — Sauvegarde :** `allowBackup` désactivé dans `app.json` et dans le manifeste Android. Pas de test de restauration sur appareil disponible.
- **S-03 — Journaux :** ajout de `src/services/logger.js`; remplacement des logs d’erreurs bruts par une journalisation limitée au statut/code/type, active uniquement en développement. Aucun corps de réponse API ni donnée métier n’est journalisé par ce helper.
- **S-04 — Session et stockage :** le token mobile reste dans `expo-secure-store`; au démarrage, l’horodatage est validé puis le profil est rechargé depuis l’API avant d’ouvrir la partie privée. Les caches historiques `userData` et `userId` sont purgés; la déconnexion nettoie token, horodatage et caches.
- **T-01 — Routes :** Login seul est enregistré en mode visiteur; les routes métier ne sont enregistrées qu’une fois authentifié. Le navigator est recréé à la transition d’authentification.
- **T-02 — HTTP 401 :** un intercepteur unique expire la session pour les requêtes privées, ignore le 401 de `/login` et déduplique les expirations concurrentes. Les redirections 401 propres aux services ont été retirées.

## Fichiers modifiés

- `app.json`
- `src/services/authService.js`
- `src/services/profileService.js`
- `src/services/logger.js` (créé)
- `src/context/AuthContext.tsx`
- `src/navigation/AppNavigator.tsx`
- Services et écrans appelant auparavant `console.error` avec payloads : `balanceService`, `borneService`, `categorieService`, `chargeService`, `customerService`, `paymentService`, `productService`, `purchaseService`, `roleService`, `saleService`, `statisticService`, `stockService`, `subCategoryService`, `supplierService`, `transactionService`, `transferService`, `userService`, `InvoiceModal`, `PaymentFormScreen`, `RoleFormScreen`, `SettingScreen`, `UserFormScreen`.

`src/services/tokenStorage.js` a été audité mais n’a pas été modifié : le stockage natif SecureStore et la migration du token historique sont conservés.

Le manifeste `android/app/src/main/AndroidManifest.xml` local reflète les bornes de permissions et `allowBackup=false`, mais `/android` est ignoré par Git; `app.json` est la configuration persistante à livrer.

## Vérifications exécutées

- `npx tsc --noEmit` : réussi.
- `npx expo config --type public` : réussi; configuration Expo valide, sauvegardes Android désactivées et permissions bloquées visibles.
- `npx expo export --platform android --no-bytecode` : bundle Android réussi (1 233 modules). L’option évite l’écriture Hermes dans un répertoire temporaire refusé par l’environnement; ce n’est pas un binaire Release.
- `npx expo export --platform ios --no-bytecode` : bundle iOS réussi (1 227 modules).
- `npm test --if-present` : terminé sans erreur; aucun script de test n’est déclaré, donc aucun test automatisé métier n’a été exécuté.
- `:app:processReleaseMainManifest` : **non exécuté jusqu’au bout**; Gradle échoue faute de SDK Android (`ANDROID_HOME`/`sdk.dir` absent). Le manifeste fusionné de production n’est donc pas certifié.
- Revue statique : les usages de caméra/galerie ont été conservés; la recherche de logs et de routes confirme la centralisation prévue. Aucun test iOS/Android réel ou test backend n’a été possible.

## Anomalies restantes et blocages

- **Identifiant Android bloquant :** `app.json` déclare `com.stationsmaroc.app`, tandis que `android/app/build.gradle` déclare `com.anonymous.stationsmarocapp`. Aucun des deux n’a été modifié, conformément à la consigne d’attendre la confirmation de l’identifiant réellement enregistré dans Google Play Console. La divergence doit être résolue avant tout nouveau build de diffusion.
- Les numéros `android.versionCode` et `ios.buildNumber` sont encore `1`; il faut comparer aux dernières versions des consoles avant incrément.
- L’isolation station/utilisateur/partenaire, les contrôles de permissions et la révocation effective des tokens ne sont pas vérifiables sans backend et comptes de test. Les contrôles d’accès serveur doivent rester l’autorité.
- Il faut vérifier sur appareil la restauration de sauvegarde, l’expiration réelle et le nettoyage après déconnexion; confirmer les règles de SecureStore sur iOS et Android.
- La commande Gradle indique également des avertissements liés aux futures incompatibilités Gradle 9; aucune migration n’a été entreprise dans cette phase.

## Recommandations complémentaires

1. Confirmer par écrit le `applicationId` existant dans Play Console avant de modifier Gradle ou Expo.
2. Configurer Android SDK dans l’environnement puis construire le manifeste Release et vérifier les permissions fusionnées, notamment celles provenant d’Expo Image Picker.
3. Tester login, démarrage à froid, session expirée/401, profil retiré, déconnexion et restauration sur appareils iOS et Android avec un backend de test.
4. Faire vérifier côté backend chaque endpoint et les règles d’isolation par station et partenaire.
5. Comparer les numéros de build aux consoles App Store Connect et Google Play avant une nouvelle soumission.

**Conclusion :** les corrections statiques de sécurité et d’authentification sont en place, mais la Phase 02 n’est pas déclarée entièrement terminée tant que l’identifiant Android, le manifeste Release, l’isolation backend et les scénarios sur appareils ne sont pas confirmés.
