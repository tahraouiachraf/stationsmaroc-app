# Phase 05 — Composants et expérience utilisateur

**État : en cours — 35 %**

## Corrections réalisées

- `ThemedCard` s’appuie maintenant sur les tokens et l’ombre du thème global.
- Audit des primitives partagées : layouts liste/formulaire/détail, footer de formulaire, skeletons et composants communs existent déjà; 23 écrans référencent les layouts ou composants recensés, tandis que les autres gardent une structure métier spécifique.
- Aucun comportement métier ni contrat API n’a été modifié.

## Fichiers modifiés

- `src/components/ThemedCard.tsx`
- `src/context/ThemeContext.tsx` (suppression de la source parallèle qui alimentait les composants historiques)
- `src/screens/category/CategoryScreen.jsx` (import manquant de `MaterialCommunityIcons` pour l’état vide)
- `src/components/charts/PieChartCard.jsx` (référence responsive `isTablet` non définie remplacée par `isWide`)

## Vérifications

- `npx tsc --noEmit` réussi.
- Bundles Expo iOS et Android réussis avec `--no-bytecode`.
- `npm test --if-present` sans erreur, mais aucun script de test n’est configuré.
- Aucune revue visuelle sur appareil ni matrice complète des états hors ligne/erreur/vide/retry exécutée.

## Restant

- Harmoniser les structures répétées de liste, détail et formulaire sur tous les modules sans supprimer leurs différences métier utiles.
- Vérifier loading, empty, error/retry, confirmation, double soumission, clavier/Safe Areas, tailles tactiles et traductions en français/anglais.
- Tester sur iOS et Android, Light/Dark et plusieurs dimensions d’écran.

**La Phase 05 n’est pas terminée.**
