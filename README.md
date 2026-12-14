# Station Maroc (application mobile)

Station Maroc est l'application de gestion des stations-service au Maroc. Elle tourne sur iOS et Android avec Expo / React Native.

Elle se connecte au back-office Laravel `https://stationsmaroc.com/api/v2` (authentification Sanctum). Elle couvre les modules suivants :

- les achats, les ventes et les bornes ;
- le stock, les produits et les catégories ;
- les clients et les crédits ;
- les charges, la balance et les transferts ;
- les statistiques, les utilisateurs et les rôles.

## Stack

| Élément | Version |
|---|---|
| Expo SDK | 54 |
| React Native | 0.81 |
| React | 19.1 |
| Navigation | React Navigation 7 (native-stack) |
| HTTP | axios (intercepteur 401 → déconnexion) |
| Stockage du token | `expo-secure-store` |
| Langues | i18next (FR par défaut) |
| Build / publication | EAS Build + EAS Submit |

## Structure

```
App.tsx                 Point d'entrée
src/
  navigation/           AppNavigator (pile des écrans)
  context/              AuthContext, ThemeContext, LanguageContext
  services/             Un service par module API (saleService, purchaseService…)
                        + tokenStorage, imagePicker, protectedMedia
  screens/              Un dossier par module (sale, purchase, borne, user…)
  components/           Composants partagés (modals, cartes, formulaires, graphiques)
  i18n/                 Traductions
  theme/                Thème clair / sombre
```

## Démarrer en local

```bash
npm ci
npx expo start
```

Ensuite, appuyez sur `i` pour lancer le simulateur iOS, ou sur `a` pour l'émulateur Android.

Pour vérifier le projet :

```bash
npx expo-doctor
```

## Profils EAS

| Profil | Usage |
|---|---|
| `development` | Build avec dev client, distribution interne |
| `preview` | APK Android interne |
| `production` | Build App Store / Play Store (numéro de build auto-incrémenté) |
| `simulator` | Build iOS pour le simulateur |

## Publier sur l'App Store

Compte Apple : équipe `PUK32TWT2W`. App Store Connect app ID : `6820175096`. Bundle : `com.stationsmaroc.app`.

```bash
eas build -p ios --profile production
eas submit -p ios --latest
```

Le build apparaît ensuite dans App Store Connect → TestFlight (environ 10 à 20 min de traitement). Ensuite :

1. Distribution → version → section « Build » : choisir le nouveau build.
2. Vérifier les notes pour App Review. Le compte démo est `demo@stationmaroc.com`. Il doit rester actif et contenir des données d'exemple.
3. Cliquer sur « Ajouter pour vérification », puis sur « Envoyer pour vérification ».

Pour une nouvelle version, augmentez `version` dans `app.json` et `package.json` (par ex. 1.0.2). Le numéro de build est géré par EAS (`appVersionSource: remote`).

### TestFlight

Pour faire tester l'app avant la publication :

1. Dans App Store Connect → TestFlight → groupe interne « Team (Expo) » ou « Test », ajoutez le testeur avec son Apple ID.
2. Le testeur installe l'app **TestFlight** sur son iPhone.
3. Il ouvre l'e-mail d'invitation et touche « View in TestFlight », puis « Accepter » et « Installer ».

## Points importants pour Apple Review

- **Pas d'inscription publique.** Les comptes sont créés et supprimés par l'administrateur dans l'écran « Utilisateurs ».
- **Politique de confidentialité.** Elle est accessible depuis l'écran de connexion et depuis Paramètres. Voir [PRIVACY_POLICY.md](PRIVACY_POLICY.md).
- **Caméra et photothèque.** Elles servent uniquement à joindre des reçus, tickets ou photos de produits.
- **Aucun service tiers.** Pas d'analytics, de publicité, de paiement ni d'IA. L'app ne communique qu'avec l'API Station Maroc.
- **Le compte démo doit toujours fonctionner.** Les routes API doivent répondre sans erreur 500, en particulier `/api/v2/sales`.

La checklist détaillée est dans [APP_STORE_SUBMISSION.md](APP_STORE_SUBMISSION.md).

## Historique de la soumission

| Date | Étape |
|---|---|
| 5 déc. 2026 | Version 1.0.1 (build 6) soumise |
| 6 déc. 2026 | Apple demande des informations (Guideline 2.1) : vidéo sur iPhone réel et 7 réponses |
| 10 déc. 2026 | Réponse envoyée avec la vidéo, app soumise à nouveau, statut « En attente de vérification » |
