# Phase 03 — Design System, couleurs et typographie

**État : en cours — 25 %**

## Travaux réalisés

- Inventaire des 40 écrans et des styles sémantiques codés en dur; confirmation qu’ils consomment tous `useAppTheme`, avec toutefois de nombreuses valeurs de couleur locales (accents, tableaux, badges et textes inversés).
- Les tokens de marque, surfaces, textes, bordures, espacements, rayons, tailles de composants et échelle typographique déjà présents dans `src/theme/theme.tsx` sont conservés comme référence; pas de nouvelle identité ni de palette arbitraire introduite.

## Fichiers modifiés

- Aucun fichier de code spécifique à la Phase 03 dans cette passe. Les tokens préexistants sont documentés comme base; les migrations exhaustives des couleurs de chaque écran ne sont pas terminées.

## Vérifications

- `npx tsc --noEmit` réussi.
- Revue statique des 40 écrans; pas de validation visuelle sur appareils.

## Restant

- Migrer les couleurs sémantiques dispersées vers des tokens, y compris les badges et séries de graphiques; conserver les couleurs fonctionnelles nécessaires aux données.
- Revoir typographie, contrastes et tableaux/listes sur chaque module, en Light/Dark, téléphone et tablette.
- Exécuter tests d’accessibilité et d’agrandissement de texte.

**La Phase 03 n’est pas terminée.**
