# Audit global de l’application Stations Maroc

**Périmètre :** application mobile React Native / Expo, sources `src/`, configuration Expo et manifeste Android présents dans le dépôt consulté. Audit statique initial du 16 décembre 2026, actualisé le 17 décembre 2026 après les corrections documentées en Phase 02.

## Résumé exécutif

L’application couvre un périmètre métier riche : authentification, ventes, achats, paiements, stock/inventaire, charges, clients, transferts, rôles/permissions, partenaires, sessions et statistiques. L’architecture comporte des services API dédiés, des composants de listes/formulaires réutilisables, un thème Light/Dark persistant, deux langues (français/anglais) et le stockage natif du jeton via Expo SecureStore.

Les corrections de Phase 02 ont renforcé la séparation des routes privées, le traitement central des sessions 401, la validation du profil au démarrage, la réduction des logs et la configuration des sauvegardes/permissions Android. La compilation du manifeste Release reste bloquée par l’absence du SDK Android; l’identifiant Android diverge entre Expo et Gradle et doit être confirmé dans Google Play Console avant correction. La validation de l’isolation entre stations et partenaires requiert le backend et des comptes représentatifs. Les Phases 03 à 05 ont commencé, mais l’harmonisation visuelle exhaustive des écrans n’est pas déclarée achevée.

## Méthode et limites

- Inspection statique des écrans, composants, services, contextes, navigation, configurations Expo/Android et traductions; modifications Phase 02 détaillées dans `PHASE-02-SECURITE-AUTHENTIFICATION.md`.
- Vérifications actualisées : `npx tsc --noEmit` (réussi), `npx expo config --type public` (réussi), `npm test --if-present` (pas de script de tests déclaré).
- Le projet ne déclare pas de scripts de tests ou de lint dans `package.json`; aucun test automatique correspondant n’a donc été exécuté.
- Aucun appareil/simulateur iOS ou Android, backend de test ni compte à rôles différents n’était disponible. La tâche Gradle `:app:processReleaseMainManifest` échoue car aucun Android SDK n’est configuré; les permissions finales après build restent à vérifier.
- Les URL légales sont centralisées dans `src/constants/legalLinks.js`; leur accessibilité publique n’a pas pu être confirmée par l’outil de consultation externe.

## Inventaire fonctionnel

Les écrans trouvés comprennent : Login, tableau de bord, ventes, achats et paiements, charges, soldes, transferts, transactions/crédits, clients, produits, catégories/sous-catégories, bornes, stocks/inventaires, fournisseurs, utilisateurs, rôles/permissions, partenaires, sessions et statistiques. Les services API correspondants existent sous `src/services/`. Le menu expose ces modules selon des permissions côté interface. Les liens de politique de confidentialité et de conditions sont présents dans Login et Menu.

### Constats fonctionnels

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| F-01 | P1 | Les règles de calcul des ventes, crédits, TPE et stocks sont importantes financièrement, mais aucun test automatisé n’est déclaré. L’exactitude métier n’est donc pas garantie par les contrôles exécutés ici. | `src/screens/sale/SaleFormScreen.jsx:160`, `:1095-1185`; `package.json` | Ajouter des tests unitaires pour totaux, signes, arrondis, paiements et répartition par produit/borne, puis des tests d’intégration contre une API de test. | M |
| F-02 | P2 | Les listes appliquent recherche, filtres et tri localement après chargement; par exemple les ventes sont récupérées via `GET /sales` sans paramètres, puis filtrées côté client. Le volume et la fraîcheur des résultats dépendront de la taille des données renvoyées par le serveur. | `src/services/saleService.js:183-185`; `src/screens/sale/SaleScreen.jsx:147-171`; même motif dans plusieurs services de listes | Définir un contrat API paginé (page, taille, filtres, tri) et conserver le filtrage local uniquement pour la page courante. | M/L |
| F-03 | P2 | Les réponses de services et leur gestion d’erreurs ne sont pas homogènes : certains services relancent une exception, tandis que `transferService` retourne des objets `{success, message}`. Cela peut produire des états d’erreur différents selon le module. | `src/services/transferService.js:3-32`, `:55-82`; `src/services/saleService.js:68-83` | Unifier le format de résultat/erreur et documenter les états attendus par les écrans. | M |

## Audit technique et navigation

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| T-01 | P2 | **Traité dans le client :** `AppNavigator` n’enregistre Login qu’en mode visiteur et les routes métier uniquement après authentification. Cela ne remplace pas les contrôles d’accès serveur. | `src/navigation/AppNavigator.tsx` | Confirmer le refus d’accès à chaque endpoint côté backend. | M |
| T-02 | P2 | **Traité dans le client :** intercepteur Axios central, exclusion du 401 de Login, traitement idempotent/dédupliqué de l’expiration; les redirections propres aux services ont été retirées. | `src/services/authService.js`; `src/context/AuthContext.tsx` | Tester sur appareil avec backend de test, notamment expiration simultanée et retour d’arrière-plan. | M |
| T-03 | P2 | Le projet mélange JavaScript et TypeScript; la navigation inclut plusieurs paramètres `any`. La vérification TypeScript passe, mais ne valide pas les contrats des modules JavaScript et une partie des paramètres de navigation reste non vérifiée. | `src/navigation/AppNavigator.tsx:14-105`; `tsconfig.json` | Typage progressif des paramètres, services et modèles métier, sans migration globale immédiate. | M/L |
| T-04 | P2 | L’URL API est fixée à la production, ce qui rend les environnements staging/test difficiles à isoler et augmente le risque de test involontaire sur les données réelles. | `src/constants/index.js:1` | Rendre la base URL configurable par profil Expo/EAS, avec validation des valeurs de production. | S/M |

## Sécurité et conformité

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| S-01 | P1 | **Partiellement traité :** `RECORD_AUDIO` et `SYSTEM_ALERT_WINDOW` sont bloquées dans la configuration Expo; les permissions imagepicker sont conservées avec des bornes d’API adaptées à leurs usages caméra/galerie. Le manifeste fusionné Release n’a pas pu être généré faute d’Android SDK. | `app.json`; `android/app/src/main/AndroidManifest.xml`; manifeste Expo Image Picker | Configurer Android SDK et contrôler le manifeste fusionné de production avant publication. | S |
| S-02 | P1 | **Traité côté configuration :** `allowBackup` est désactivé dans Expo et le manifeste Android; les objets de profil historiques sont purgés et seuls token (SecureStore) et horodatage de session demeurent nécessaires. Restauration non testée sur appareil. | `app.json`; manifeste Android; `src/services/authService.js`; `src/services/tokenStorage.js` | Tester les sauvegardes/restaurations natives sur appareil et vérifier les autres stores locaux. | M |
| S-03 | P2 | **Traité dans le code :** logs applicatifs routés via un helper développement qui n’expose pas les corps de réponses; seules les métadonnées techniques statut/code/type sont retenues. | `src/services/logger.js` et appelants sous `src/` | Rechercher à chaque release les nouveaux logs bruts et intégrer un test/lint statique. | S |
| S-04 | P2 | **Traité côté client :** token natif SecureStore, validation du timestamp et rechargement du profil depuis `/profile` au démarrage; cache utilisateur legacy effacé. Les autorisations serveur et l’isolation restent à vérifier côté backend. | `src/services/tokenStorage.js`; `src/services/authService.js`; `src/services/profileService.js`; `src/context/AuthContext.tsx` | Vérifier les règles backend sur les endpoints et réaliser des tests avec comptes multi-stations/partenaires. | M |

## Design System, UI/UX, thèmes et langues

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| U-01 | P2 | Un jeu de tokens Light/Dark et des composants de layout existent, mais de nombreuses couleurs et chaînes restent définies directement dans les écrans. Cela peut créer des écarts de contraste, de terminologie et de style. Exemples : `#059669` dans les transactions et couleurs de boutons/états dans les formulaires. | `src/theme/theme.tsx:31-106`; `src/screens/transaction/TransactionScreen.jsx:15-17`; `src/screens/sale/SaleFormScreen.jsx` | Migrer les valeurs sémantiques (succès, danger, accent, texte inversé) vers les tokens et réutiliser les composants communs par module. | M |
| U-02 | P1 | La prise en charge déclarée est français/anglais, mais de nombreux libellés métier restent écrits directement en français dans les écrans. Des utilisateurs en anglais peuvent donc voir une interface partiellement traduite. | `src/i18n/index.js:8-15`; ex. `src/screens/sale/SaleScreen.jsx:469-520`, `src/screens/transfer/TransferFormScreen.jsx:289-290` | Externaliser les chaînes visibles, compléter les deux catalogues et tester les parcours complets dans chaque langue. | M/L |
| U-03 | P2 | Les libellés légaux présents ne correspondent pas encore partout à la terminologie demandée : les clés actuelles sont « Terms » / « Conditions d’utilisation », alors que le libellé souhaité est « Terms and conditions » / « Conditions générales d’utilisation ». | `src/i18n/locales/en.json:12`; `src/i18n/locales/fr.json:12`; `src/screens/setting/SettingScreen.jsx:79-81`; `src/screens/auth/LoginScreen.jsx:210-221` | Harmoniser la clé et les traductions. Vérifier visuellement que les deux liens Login tiennent sur une ligne, avec « · », sans réduire l’accessibilité au clavier/lecteur d’écran. | S |
| U-04 | P2 | **Traité côté architecture :** le contexte historique délègue maintenant au fournisseur unique `src/theme/theme.tsx`; `ThemedCard` consomme directement ses couleurs, rayons et ombres. Rendu sur appareils pas encore vérifié. | `src/theme/theme.tsx`; `src/context/ThemeContext.tsx`; `src/components/ThemedCard.tsx` | Valider le changement de thème et les surfaces sur appareils iOS/Android. | S/M |
| U-05 | P2 | Les thèmes suivent le système par défaut et acceptent un choix manuel stocké dans AsyncStorage. Le provider attend la lecture de préférence avec une temporisation de secours de 1,2 s; les scénarios de démarrage lent/échec de stockage et la persistance après déconnexion n’ont pas été testés sur appareil. | `src/theme/theme.tsx:138-169`; `App.tsx:11-18` | Vérifier le rendu à froid avec préférences existantes, erreur de stockage et changement de thème pendant les écrans métier. | S |
| U-06 | P2 | Les composants tactiles ne sont pas tous traduits et étiquetés de manière homogène; les écrans de vente ont plusieurs labels d’accessibilité, mais la couverture n’est pas systématique à l’échelle des formulaires et listes. | Exemples de contrôles : `src/screens/sale/SaleScreen.jsx:382-393`; `src/screens/setting/SettingScreen.jsx:229-230` | Faire un passage VoiceOver/TalkBack, compléter rôles/labels/états, vérifier taille de police système et zones tactiles. | M |

## Performances et états applicatifs

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| P-01 | P2 | Les listes utilisent bien `FlatList` pour la virtualisation, mais les services chargent les collections sans paramètres de page (ventes, clients, achats, charges, utilisateurs, transferts, entre autres). La virtualisation ne réduit donc pas le transfert réseau ni la mémoire des données chargées. | `src/services/saleService.js:183-185`; `src/services/customerService.js:11-13`; `src/services/purchaseService.js:14-16`; `src/services/chargeService.js:16-18` | Ajouter pagination serveur, chargement incrémental et bornes par défaut côté API. | M/L |
| P-02 | P2 | Les composants skeleton et layouts de listes/formulaires existent, ce qui constitue une bonne base. La cohérence des états vide, erreur, hors ligne, nouvelle tentative et double soumission n’a toutefois pas été testée transversalement. | `src/components/ListSkeleton.jsx`; `src/components/FormSkeleton.jsx`; `src/components/layout/` | Définir une matrice d’états commune et tester les parcours réseau dégradé et double-tap. | M |

## Publication

| ID | Priorité | Constat et impact | Référence | Recommandation | Complexité |
| --- | --- | --- | --- | --- | --- |
| R-01 | P1 | La version Expo est `1.0.1`, mais `android.versionCode` et `ios.buildNumber` sont tous deux à `1`. Pour une nouvelle soumission après une version déjà publiée, les numéros natifs doivent être incrémentés selon les règles des stores. | `app.json:5`, `:19`, `:50` | Vérifier les numéros déjà utilisés dans Play Console/App Store Connect et incrémenter avant le prochain binaire. | S |
| R-02 | P2 | `package.json` indique `1.0.0`, en divergence avec `app.json` (`1.0.1`). Le nom affiché est cohérent (« Station Maroc »), mais ces versions discordantes peuvent semer la confusion dans les scripts et outils. | `package.json:3`; `app.json:5` | Choisir une source de version faisant autorité ou synchroniser les valeurs. | S |
| R-03 | P2 | Le manifeste source Android comporte des permissions sensibles; la configuration de production doit être examinée à partir du manifeste fusionné, pas seulement d’Expo. Aucun résultat de build signé/release n’a été obtenu dans cet audit. | `android/app/src/main/AndroidManifest.xml:2-6`; `app.json` | Vérifier le manifeste final, les permissions déclarées par les dépendances et les paramètres de signature EAS avant diffusion. | M |

## Notes positives

- Jeton stocké via `expo-secure-store` sur iOS/Android, avec migration du jeton historique AsyncStorage (`src/services/tokenStorage.js`).
- HTTPS utilisé pour l’API (`src/constants/index.js`).
- Services API séparés par domaine et layouts communs pour listes/formulaires/détails.
- Thèmes clair/sombre avec tokens, préférence persistée, et fichiers de traduction français/anglais.
- Les entrées de menu vérifient des permissions côté interface; cette vérification doit compléter, jamais remplacer, les autorisations backend.
- Les liens légaux ont des URL centralisées et sont disponibles sur l’écran Login ainsi que dans le menu du compte.

## Notes par catégorie

Notes provisoires sur le périmètre examiné; elles reflètent la couverture de code et de tests observée, pas une certification de production.

| Catégorie | Note /10 | Justification |
| --- | ---: | --- |
| Fonctionnel | 6 | Large couverture métier visible; règles et API non validées de bout en bout faute de backend/test métier automatisé. |
| Design System | 7 | Tokens et layouts communs présents; couleurs et composants encore partiellement codés en dur. |
| Light/Dark | 6 | Thème principal persistant, mais contexte parallèle et validation appareil manquante. |
| UI/UX | 7 | Écrans structurés, safe areas, listes virtualisées et formulaires communs; accessibilité et états restent à vérifier. |
| Navigation | 6 | Routes centralisées, mais le navigator ne sépare pas les routes publiques/privées. |
| Multilingue | 4 | Infrastructure fr/en opérationnelle, mais beaucoup de chaînes restent françaises en dur. |
| Données/règles métier | 5 | Calculs présents dans les formulaires; exactitude, isolation partenaire et cohérence API non démontrées par tests. |
| Technique/architecture | 6 | Découpage par domaines convenable; mix JS/TS, `any` et services aux contrats hétérogènes. |
| Sécurité | 6 | HTTPS et stockage sécurisé natif du token; permissions Android, sauvegardes, logs et contrôles backend à confirmer. |
| Performances | 5 | `FlatList` utilisée, mais endpoints de liste sans pagination serveur observée. |
| États applicatifs | 6 | Skeletons et certains états d’erreur présents; couverture uniforme et réseau dégradé non testés. |
| Accessibilité | 5 | Certains éléments sont étiquetés; audit lecteur d’écran et agrandissement typographique non réalisé. |
| Publication | 5 | Configuration Expo présente; versions de build, permissions finales et binaire signé à vérifier avant nouvelle soumission. |

## Plan d’action proposé

1. **Phase 01 – Audit et inventaire :** compléter la revue des parcours sur appareil et les contrôles backend, puis confirmer les constats dépendant de l’environnement.
2. **Phase 02 – Sécurité et anomalies critiques (P0/P1) :** examiner les permissions Android finales, la sauvegarde, les contrôles API et l’isolation station/partenaire; incrémenter les numéros natifs après vérification des stores.
3. **Phase 03 – Design System, couleurs et typographie :** supprimer les écarts évitables de couleurs codées en dur et harmoniser les tokens sémantiques.
4. **Phase 04 – Harmonisation Light et Dark :** unifier les contextes de thème et vérifier le démarrage/restauration des préférences.
5. **Phase 05 – Composants et expérience utilisateur :** améliorer les états communs (chargement, vide, erreur, réessai) et les retours d’action.
6. **Phase 06 – Navigation et multilingue :** protéger les routes privées, centraliser les 401, externaliser les chaînes et harmoniser le vocabulaire français/anglais.
7. **Phase 07 – Fonctionnalités et règles métier :** couvrir par tests les ventes/crédits/TPE, achats/paiements, transferts et stocks.
8. **Phase 08 – Architecture et qualité du code :** réduire les contrats de service hétérogènes et typer progressivement navigation, services et modèles.
9. **Phase 09 – Performances :** définir la pagination API et le chargement incrémental des grandes collections.
10. **Phase 10 – Tests et préparation à la production :** tests automatisés/intégration, vérification des manifests fusionnés, builds signés iOS/Android et scénarios sur appareils avant soumission.

## État des phases au 17 décembre 2026

| Phase | Avancement | État / critères manquants |
| --- | ---: | --- |
| 02 — Sécurité et authentification | 85 % | Corrections client faites; manifeste Release, tests sur appareils, isolation backend et confirmation Play Console restent bloquants. Voir `PHASE-02-SECURITE-AUTHENTIFICATION.md`. |
| 03 — Design System, couleurs et typographie | 25 % | Tokens et layouts existants sont conservés; les styles littéraux des écrans métier n’ont pas encore tous été migrés. |
| 04 — Harmonisation Light/Dark | 70 % | Tous les écrans audités utilisent `useAppTheme`; l’ancien contexte délègue au fournisseur principal. Validation de tous les écrans sur appareils et cas de stockage en attente. |
| 05 — Composants et expérience utilisateur | 35 % | Deux défauts d’affichage/exécution repérés pendant l’export ont été corrigés; états et composants restent à examiner dans tous les modules. |

Les pourcentages indiquent l’avancement du code et des vérifications locales, non une certification de publication. Les phases 03 à 05 ne sont pas déclarées terminées tant qu’une revue transversale et les validations Light/Dark sur appareils ne sont pas réalisées.
